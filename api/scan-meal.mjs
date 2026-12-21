import crypto from "node:crypto";

const FIREBASE_PROJECT_ID = "nutritrack-9ppe3";
const JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"];
const RETRYABLE_STATUSES = new Set([404, 429, 500, 502, 503, 504]);
const MIN_IMAGE_BASE64_LENGTH = 64;
const MAX_IMAGE_BASE64_LENGTH = 4_500_000;
const MAX_INGREDIENTS = 12;

function createApiError(message, { retryable = true, clientStatus = null } = {}) {
  const err = new Error(message);
  err.retryable = retryable;
  if (clientStatus) err.clientStatus = clientStatus;
  return err;
}

function cleanText(value, maxLen, fallback = "") {
  if (typeof value !== "string") return fallback;
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function sanitizeNumber(value, { max, decimals = 1, nullable = false }) {
  if (value === null || value === undefined || typeof value === "boolean") {
    return nullable ? null : 0;
  }
  if (typeof value === "string" && value.trim() === "") {
    return nullable ? null : 0;
  }
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) {
    return nullable ? null : 0;
  }
  const clamped = Math.max(0, Math.min(max, num));
  if (decimals === 0) return Math.round(clamped);
  const factor = 10 ** decimals;
  return Math.round(clamped * factor) / factor;
}

function sanitizeIngredients(value) {
  if (!Array.isArray(value)) return [];
  const list = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const name = cleanText(item.name, 80);
    if (!name) continue;
    list.push({
      name,
      amount: cleanText(item.amount, 60),
      note: cleanText(item.note, 160)
    });
    if (list.length >= MAX_INGREDIENTS) break;
  }
  return list;
}

function sanitizeNutritionResult(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return null;
  }
  if (parsed.not_food === true) {
    return {
      not_food: true,
      reason: cleanText(parsed.reason, 240, "This image does not appear to show food or drink.")
    };
  }
  return {
    name: cleanText(parsed.name, 120, "Scanned Meal"),
    serving: cleanText(parsed.serving, 120, "1 serving"),
    calories: sanitizeNumber(parsed.calories, { max: 10000, decimals: 0 }),
    protein: sanitizeNumber(parsed.protein, { max: 500, decimals: 1 }),
    carbs: sanitizeNumber(parsed.carbs, { max: 1000, decimals: 1 }),
    fat: sanitizeNumber(parsed.fat, { max: 500, decimals: 1 }),
    fiber: sanitizeNumber(parsed.fiber, { max: 200, decimals: 1, nullable: true }),
    sugar: sanitizeNumber(parsed.sugar, { max: 500, decimals: 1, nullable: true }),
    sodium: sanitizeNumber(parsed.sodium, { max: 20000, decimals: 0, nullable: true }),
    saturatedFat: sanitizeNumber(parsed.saturatedFat, { max: 250, decimals: 1, nullable: true }),
    cholesterol: sanitizeNumber(parsed.cholesterol, { max: 5000, decimals: 0, nullable: true }),
    vitaminC: sanitizeNumber(parsed.vitaminC, { max: 5000, decimals: 1, nullable: true }),
    iron: sanitizeNumber(parsed.iron, { max: 200, decimals: 1, nullable: true }),
    calcium: sanitizeNumber(parsed.calcium, { max: 5000, decimals: 0, nullable: true }),
    insight: cleanText(parsed.insight, 500),
    ingredients: sanitizeIngredients(parsed.ingredients)
  };
}

let cachedJwks = null;
let cachedJwksExpires = 0;

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === "https://nutritrac.in" || origin === "https://www.nutritrac.in") return true;
  if (/^https:\/\/nutritrac(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const allow = isAllowedOrigin(origin) ? origin : "https://nutritrac.in";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(origin)
    }
  });
}

function base64UrlToBuffer(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return Buffer.from(padded, "base64");
}

async function getFirebaseJwks() {
  const now = Date.now();
  if (cachedJwks && now < cachedJwksExpires) {
    return cachedJwks;
  }
  const res = await fetch(JWKS_URL);
  if (!res.ok) {
    throw new Error(`Unable to fetch Firebase JWKS (${res.status})`);
  }
  const cc = res.headers.get("cache-control") || "";
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;
  const data = await res.json();
  cachedJwks = data.keys || [];
  cachedJwksExpires = now + ttlMs;
  return cachedJwks;
}

async function verifyFirebaseIdToken(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) throw new Error("Malformed token");

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString("utf8"));
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString("utf8"));

  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token algorithm");

  const keys = await getFirebaseJwks();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("Signing key not found");

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
  const signature = base64UrlToBuffer(sigB64);

  const valid = crypto.verify("RSA-SHA256", signingInput, publicKey, signature);
  if (!valid) throw new Error("Invalid token signature");

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) throw new Error("Invalid token audience");
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error("Invalid token issuer");
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) throw new Error("Token expired");
  if (!payload.sub || typeof payload.sub !== "string") throw new Error("Missing subject");

  return payload;
}

async function callGemini(apiKey, mimeType, imageBase64, hint) {
  const cleanHint = String(hint || "").trim().slice(0, 200);
  const prompt = `You are a professional nutritionist and food recognition AI.
STEP 1 — Is this actually food or a drink meant for human consumption?
If the image shows clothing, furniture, objects, animals, people, scenery, text, or ANYTHING that is not edible food/drink, you MUST return ONLY this JSON:
{"not_food":true,"reason":"Brief description of what the image actually shows."}
STEP 2 — If it IS food/drink, examine this image${cleanHint ? ` (described as: "${cleanHint}")` : ""}.
Identify the food and provide complete nutrition and ingredient info for the visible/typical serving.
Return ONLY valid JSON — no markdown, no explanation:
{"name":"Food name","serving":"Serving size e.g. 1 bowl ~350g","calories":450,"protein":32,"carbs":38,"fat":14,"fiber":4,"sugar":6,"sodium":620,"saturatedFat":4,"cholesterol":85,"vitaminC":12,"iron":2.5,"calcium":80,"insight":"2 concise sentences about nutrition and how it fits a balanced diet.","ingredients":[{"name":"Ingredient","amount":"approx amount","note":"health note"}]}
All numeric values must be plain numbers. List 4-10 main ingredients.`;

  const body = JSON.stringify({
    contents: [
      {
        parts: [
          { inlineData: { mimeType, data: imageBase64 } },
          { text: prompt }
        ]
      }
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
      maxOutputTokens: 1000
    }
  });

  let lastError = "Gemini scan request failed.";
  for (const model of GEMINI_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        lastError = data?.error?.message || `HTTP ${res.status} from ${model}`;
        if (RETRYABLE_STATUSES.has(res.status)) continue;
        throw createApiError(lastError, { retryable: false });
      }
      if (data?.error) {
        const errCode = Number(data.error.code);
        lastError = data.error.message || `Error from ${model}`;
        if (RETRYABLE_STATUSES.has(errCode)) continue;
        throw createApiError(lastError, { retryable: false });
      }
      const candidate = data?.candidates?.[0];
      if (data?.promptFeedback?.blockReason || candidate?.finishReason === "SAFETY") {
        throw createApiError(
          "This image could not be analyzed due to safety filters. Please try a different food photo.",
          { retryable: false, clientStatus: 422 }
        );
      }
      const raw = (candidate?.content?.parts || []).map((b) => b.text || "").join("");
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) {
        lastError = "Model did not return valid nutrition JSON.";
        continue;
      }
      let parsed;
      try {
        parsed = JSON.parse(match[0]);
      } catch {
        lastError = "Model did not return valid nutrition JSON.";
        continue;
      }
      const sanitized = sanitizeNutritionResult(parsed);
      if (!sanitized) {
        lastError = "Model did not return valid nutrition JSON.";
        continue;
      }
      return sanitized;
    } catch (err) {
      if (err && err.retryable === false) {
        throw err;
      }
      lastError = err?.message || lastError;
    }
  }
  throw createApiError(lastError, { retryable: false });
}

export default {
  async fetch(request) {
    const origin = request.headers.get("origin") || "";

    if (request.method === "OPTIONS") {
      if (origin && !isAllowedOrigin(origin)) {
        return new Response(null, { status: 403 });
      }
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed" }, 405, origin);
    }

    if (origin && !isAllowedOrigin(origin)) {
      return jsonResponse({ error: "Origin not allowed" }, 403, origin);
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY is not configured on the server");
      return jsonResponse({ error: "Meal scanner is not configured on the server." }, 503, origin);
    }

    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return jsonResponse({ error: "Sign in to analyze food photos." }, 401, origin);
    }

    try {
      await verifyFirebaseIdToken(match[1]);
    } catch (err) {
      console.error("Auth token verification failed:", err.message);
      return jsonResponse({ error: "Session expired or invalid. Please sign in again." }, 401, origin);
    }

    let payload;
    try {
      payload = await request.json();
    } catch {
      return jsonResponse({ error: "Invalid JSON request body." }, 400, origin);
    }

    const { imageBase64, mimeType, hint } = payload || {};
    if (!imageBase64 || typeof imageBase64 !== "string") {
      return jsonResponse({ error: "Missing food image payload." }, 400, origin);
    }
    if (imageBase64.length > MAX_IMAGE_BASE64_LENGTH) {
      return jsonResponse({ error: "Image is too large. Please upload a smaller photo." }, 413, origin);
    }
    const cleanImage = imageBase64.trim();
    if (cleanImage.length < MIN_IMAGE_BASE64_LENGTH) {
      return jsonResponse(
        { error: "Image payload is empty or too small. Please upload a valid food photo." },
        400,
        origin
      );
    }

    const normalizedMime = typeof mimeType === "string" ? mimeType.trim().toLowerCase() : "";
    const cleanMime = ALLOWED_MIME.has(normalizedMime) ? normalizedMime : "image/jpeg";

    try {
      const result = await callGemini(apiKey, cleanMime, cleanImage, hint);
      return jsonResponse(result, 200, origin);
    } catch (err) {
      console.error("Gemini scan error:", err.message);
      const status = err?.clientStatus || 502;
      return jsonResponse({ error: err.message || "Food analysis failed." }, status, origin);
    }
  }
};
