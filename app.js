/* NutriTrac Daily Nutrition Workspace (app.js)
 * Connects app.html, shared.js (window.NT), stats.js (window.NTStats),
 * lazy-loaded onboarding.js/css, and Firebase Auth + Firestore.
 */
(function () {
  "use strict";

  const NT = window.NT || {};
  const GLASS_SIZES = [250, 500, 750, 1000];
  const MAX_WATER_LITRES = 20;
  const MAX_SCAN_FILE_BYTES = 15 * 1024 * 1024;
  const EMPTY_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E";
  const VALID_TABS = ["today", "history", "stats", "scanner", "profile"];
  const SCAN_API_URL = location.hostname.endsWith("vercel.app")
    ? "/api/scan-meal"
    : "https://nutritrac-ashy.vercel.app/api/scan-meal";

  const urlParams = new URLSearchParams(window.location.search);
  const isDemoMode = urlParams.get("demo") === "1";

  // App state
  let CU = null;
  let _authUser = null;
  let _meals = [];
  let _scans = [];
  let _goals = { cal: 2000, prot: 150, carb: 250, fat: 65 };
  let _waterByDate = {};
  let _onboarding = null;
  let _onboardingCompleted = false;
  let _weightLogs = [];

  // In-memory hydration preferences (used strictly in Demo Mode & mirrored when signed in)
  let _waterGlassMl = 250;
  let _waterGoalLitres = 1.5;
  let _waterGoalGlasses = 6;
  let _todayWaterCount = 0;

  // UI state
  let currentTab = "today";
  let selectedMealType = "Breakfast";
  let selectedScanMealType = "Lunch";
  let editingMealId = null;
  let editingWeightDate = null;
  let historyFilterType = "All";
  let bmiUnit = "metric";

  // Scanner state
  let imgB64 = null;
  let imgMime = "image/jpeg";
  let imgThumbDataUrl = "";
  let camStream = null;
  let lastScanResult = null;
  let _scanHistExpanded = false;
  let _onboardingPromise = null;
  let _isBooting = false;

  const TODAY = () => (typeof NT.localToday === "function" ? NT.localToday() : new Date().toISOString().slice(0, 10));
  const esc = (s) => (typeof NT.escapeHtml === "function" ? NT.escapeHtml(s) : String(s == null ? "" : s));
  const cap = (s) => (typeof NT.cap === "function" ? NT.cap(s) : String(s || "").replace(/^./, (c) => c.toUpperCase()));
  const clamp = (v, min, max) => (typeof NT.clamp === "function" ? NT.clamp(v, min, max) : Math.max(min, Math.min(max, Number(v) || min)));
  const round = (v, d) => (typeof NT.round === "function" ? NT.round(v, d) : Number((Number(v) || 0).toFixed(d || 0)));
  const fmtLitres = (l) => (typeof NT.fmtLitres === "function" ? NT.fmtLitres(l) : String(round(l, 2)) + "L");
  const fmtGlassMl = (ml) => (typeof NT.fmtGlassMl === "function" ? NT.fmtGlassMl(ml) : (Number(ml) === 1000 ? "1L" : `${ml}ml`));
  const fmtNum = (val, decimals) => {
    const n = Number(val);
    return Number.isFinite(n) ? round(n, decimals || 0) : null;
  };
  const isImp = () => Boolean(_onboarding && _onboarding.unitSystem === "imperial");
  const fmtW = (kg) => {
    const n = Number(kg);
    if (!Number.isFinite(n) || kg == null) return "--";
    return isImp() ? `${round(n * 2.20462, 1)} lbs` : `${round(n, 1)} kg`;
  };
  const fmtH = (cm) => {
    const n = Number(cm);
    if (!Number.isFinite(n) || cm == null) return "--";
    if (isImp()) {
      const total = Math.round(n / 2.54);
      return `${Math.floor(total / 12)}'${total % 12}"`;
    }
    return `${Math.round(n)} cm`;
  };

  const getGoal = () => Math.max(1, Number(_goals.cal) || 2000);
  const getProt = () => Math.max(1, Number(_goals.prot) || 150);
  const getCarb = () => Math.max(0, Number(_goals.carb) || 0);
  const getFat = () => Math.max(0, Number(_goals.fat) || 0);
  const maxServingsForMl = (ml) => Math.max(1, Math.floor((MAX_WATER_LITRES * 1000) / ml));
  const getWaterGlassMl = () => (GLASS_SIZES.includes(_waterGlassMl) ? _waterGlassMl : 250);
  const getWaterGoalLitres = () => clamp(_waterGoalLitres || 1.5, 0.5, MAX_WATER_LITRES);
  const getWaterGoalGlasses = () => clamp(_waterGoalGlasses || 6, 1, maxServingsForMl(getWaterGlassMl()));

  function safeStorageGet(store, key) {
    try { return store.getItem(key); } catch (_) { return null; }
  }
  function safeStorageSet(store, key, val) {
    if (isDemoMode) return;
    try { store.setItem(key, String(val)); } catch (_) {}
  }
  function safeStorageRemove(store, key) {
    try { store.removeItem(key); } catch (_) {}
  }

  function hydrateLocalWaterCache() {
    if (isDemoMode) return;
    const savedMl = parseInt(safeStorageGet(localStorage, "nt_water_glass_ml") || "", 10);
    if (GLASS_SIZES.includes(savedMl)) _waterGlassMl = savedMl;
    const savedL = parseFloat(safeStorageGet(localStorage, "nt_water_litres") || "");
    if (Number.isFinite(savedL) && savedL > 0) _waterGoalLitres = clamp(savedL, 0.5, MAX_WATER_LITRES);
    const savedG = parseInt(safeStorageGet(localStorage, "nt_water_glasses") || "", 10);
    if (Number.isFinite(savedG) && savedG > 0) _waterGoalGlasses = clamp(savedG, 1, maxServingsForMl(_waterGlassMl));
    const savedToday = safeStorageGet(localStorage, "nt_water_" + TODAY());
    if (savedToday !== null) {
      const n = parseInt(savedToday, 10);
      if (Number.isFinite(n) && n >= 0) _todayWaterCount = n;
    }
  }

  function writeWaterLocal(glasses, litres, glassMl, todayCount) {
    _waterGlassMl = GLASS_SIZES.includes(Number(glassMl)) ? Number(glassMl) : 250;
    _waterGoalLitres = clamp(Number(litres) || 1.5, 0.5, MAX_WATER_LITRES);
    _waterGoalGlasses = clamp(Number(glasses) || Math.round((_waterGoalLitres * 1000) / _waterGlassMl), 1, maxServingsForMl(_waterGlassMl));
    if (todayCount !== undefined) _todayWaterCount = Math.max(0, Math.min(_waterGoalGlasses, Number(todayCount) || 0));
    if (isDemoMode) return;
    safeStorageSet(localStorage, "nt_water_glass_ml", _waterGlassMl);
    safeStorageSet(localStorage, "nt_water_litres", _waterGoalLitres);
    safeStorageSet(localStorage, "nt_water_glasses", _waterGoalGlasses);
    safeStorageSet(localStorage, "nt_water_" + TODAY(), _todayWaterCount);
  }

  function $(id) { return document.getElementById(id); }

  function hydrateStaticIcons() {
    const icons = NT.icons || {};
    document.querySelectorAll("[data-icon]").forEach((el) => {
      const name = el.getAttribute("data-icon");
      if (name && icons[name]) el.innerHTML = icons[name];
    });
  }

  function setError(id, msg) {
    const el = $(id);
    if (!el) return;
    el.textContent = msg || "";
  }

  function setBtnLoading(btn, isLoading, busyLabel) {
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
      btn.disabled = true;
      btn.classList.add("is-loading");
      if (busyLabel) btn.textContent = busyLabel;
    } else {
      btn.disabled = false;
      btn.classList.remove("is-loading");
      if (btn.dataset.origLabel) {
        btn.textContent = btn.dataset.origLabel;
        delete btn.dataset.origLabel;
      }
    }
  }

  /* ------------------------------------------------------------------------
     Theme & Disclaimer
     ------------------------------------------------------------------------ */

  function syncThemeUI(theme) {
    const isDark = theme === "dark";
    const tb = $("themeBtn");
    const tIcon = $("themeBtnIcon");
    if (tb) {
      tb.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
      tb.title = isDark ? "Switch to light theme" : "Switch to dark theme";
    }
    if (tIcon && NT.icons) {
      tIcon.innerHTML = isDark ? NT.icons.sun : NT.icons.moon;
    }
    const pb = $("profThemeBtn");
    if (pb) pb.textContent = isDark ? "Switch to Light" : "Switch to Dark";
  }

  function initTheme() {
    const paramTheme = urlParams.get("theme");
    const initial = paramTheme === "dark" || paramTheme === "light"
      ? paramTheme
      : (typeof NT.getTheme === "function" ? NT.getTheme() : "light");
    if (paramTheme === "dark" || paramTheme === "light") {
      if (typeof NT.saveTheme === "function") NT.saveTheme(initial);
    }
    if (typeof NT.applyTheme === "function") NT.applyTheme(initial);
    syncThemeUI(initial);
  }

  function handleToggleTheme() {
    const next = typeof NT.toggleTheme === "function" ? NT.toggleTheme() : "light";
    syncThemeUI(next);
  }

  function syncDisclaimerBanner() {
    const banner = $("disclaimerBanner");
    if (!banner) return;
    const dismissed = !isDemoMode && safeStorageGet(sessionStorage, "nt_disc_dismissed") === "1";
    banner.style.display = dismissed ? "none" : "flex";
  }

  function dismissDisclaimer() {
    const banner = $("disclaimerBanner");
    if (banner) banner.style.display = "none";
    if (!isDemoMode) {
      safeStorageSet(sessionStorage, "nt_disc_dismissed", "1");
    }
  }

  /* ------------------------------------------------------------------------
     Lazy-Loading Onboarding Wizard
     ------------------------------------------------------------------------ */

  function ensureOnboarding() {
    if (typeof window.ntOpenOnboarding === "function" && typeof window.ntComputePlan === "function") {
      return Promise.resolve();
    }
    if (_onboardingPromise) return _onboardingPromise;
    _onboardingPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-ob-css="1"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "onboarding.css";
        link.setAttribute("data-ob-css", "1");
        document.head.appendChild(link);
      }
      const existing = document.querySelector('script[data-ob-js="1"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Could not load setup wizard.")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "onboarding.js";
      script.async = true;
      script.setAttribute("data-ob-js", "1");
      script.onload = () => resolve();
      script.onerror = () => {
        _onboardingPromise = null;
        reject(new Error("Could not load setup wizard."));
      };
      document.head.appendChild(script);
    });
    return _onboardingPromise;
  }

  /* ------------------------------------------------------------------------
     Firestore Persistence (strictly throws on error so UI can roll back)
     ------------------------------------------------------------------------ */

  function userDocRef() {
    if (!CU || !CU.uid || isDemoMode || !window.ntDb) return null;
    return window.ntDb.collection("users").doc(CU.uid);
  }

  async function persistMeals(nextMeals) {
    const ref = userDocRef();
    if (!ref) return;
    await ref.set({ meals: nextMeals }, { merge: true });
  }

  async function persistScans(nextScans) {
    const ref = userDocRef();
    if (!ref) return;
    const lean = nextScans.map((entry) => {
      const copy = Object.assign({}, entry);
      delete copy.thumb;
      return copy;
    });
    await ref.set({ scans: lean }, { merge: true });
  }

  async function persistGoals(nextGoals) {
    const ref = userDocRef();
    if (!ref) return;
    await ref.set({ goals: nextGoals }, { merge: true });
  }

  async function persistWater(dateKey, glasses) {
    const ref = userDocRef();
    if (!ref) return;
    await ref.set(
      {
        waterByDate: _waterByDate,
        waterGlassMl: getWaterGlassMl(),
        waterGoalLitres: getWaterGoalLitres(),
        waterGoalGlasses: getWaterGoalGlasses()
      },
      { merge: true }
    );
  }

  async function persistWeightLogs(nextLogs, nextOnboarding) {
    const ref = userDocRef();
    if (!ref) return;
    const payload = { weightLogs: nextLogs };
    if (nextOnboarding) payload.onboarding = nextOnboarding;
    await ref.set(payload, { merge: true });
  }

  function hydrateUserData(data) {
    const d = data && typeof data === "object" ? data : {};
    _meals = Array.isArray(d.meals) ? d.meals : [];
    _scans = Array.isArray(d.scans) ? d.scans : [];
    _goals = d.goals && typeof d.goals === "object"
      ? {
          cal: Number(d.goals.cal) > 0 ? Number(d.goals.cal) : 2000,
          prot: Number(d.goals.prot) >= 0 ? Number(d.goals.prot) : 150,
          carb: Number(d.goals.carb) >= 0 ? Number(d.goals.carb) : 250,
          fat: Number(d.goals.fat) >= 0 ? Number(d.goals.fat) : 65
        }
      : { cal: 2000, prot: 150, carb: 250, fat: 65 };
    _waterByDate = d.waterByDate && typeof d.waterByDate === "object" ? Object.assign({}, d.waterByDate) : {};
    _onboarding = d.onboarding && typeof d.onboarding === "object" ? Object.assign({}, d.onboarding) : null;
    _onboardingCompleted = Boolean(d.onboardingCompleted);
    _weightLogs = Array.isArray(d.weightLogs) ? d.weightLogs.slice() : [];

    const glassMl = GLASS_SIZES.includes(Number(d.waterGlassMl)) ? Number(d.waterGlassMl) : _waterGlassMl;
    const litres = Number(d.waterGoalLitres) > 0 ? clamp(Number(d.waterGoalLitres), 0.5, MAX_WATER_LITRES) : _waterGoalLitres;
    const glasses = Number(d.waterGoalGlasses) > 0
      ? clamp(Number(d.waterGoalGlasses), 1, maxServingsForMl(glassMl))
      : clamp(Math.round((litres * 1000) / glassMl), 1, maxServingsForMl(glassMl));
    const todayVal = Object.prototype.hasOwnProperty.call(_waterByDate, TODAY()) ? Number(_waterByDate[TODAY()]) : _todayWaterCount;
    writeWaterLocal(glasses, litres, glassMl, Number.isFinite(todayVal) && todayVal >= 0 ? todayVal : 0);

    bmiUnit = isImp() ? "imperial" : "metric";
  }

  function showWorkspaceLoading(show) {
    const ld = $("workspaceLoading");
    const ct = $("todayContent");
    if (ld) ld.style.display = show ? "block" : "none";
    if (ct) ct.style.display = show ? "none" : "block";
  }

  function showWorkspaceError(msg) {
    const box = $("workspaceError");
    const txt = $("workspaceErrorMsg");
    if (txt) txt.textContent = msg || "Could not load your NutriTrac data from the cloud.";
    if (box) box.style.display = "flex";
  }

  function hideWorkspaceError() {
    const box = $("workspaceError");
    if (box) box.style.display = "none";
  }

  /* ------------------------------------------------------------------------
     Auth Boot & Single Firestore Read
     ------------------------------------------------------------------------ */

  async function loginSuccess(firebaseUser) {
    if (_isBooting) return;
    _isBooting = true;
    _authUser = firebaseUser;
    hideWorkspaceError();
    showWorkspaceLoading(true);
    hydrateLocalWaterCache();

    const email = firebaseUser.email || "";
    const displayName = firebaseUser.displayName || (email ? email.split("@")[0] : "User");
    const parts = displayName.trim().split(/\s+/);
    let profile = {
      firstName: parts[0] || "User",
      lastName: parts.slice(1).join(" ") || "",
      email: email,
      joined: new Date().toISOString()
    };

    try {
      if (!window.ntDb) throw new Error("Cloud database is unavailable.");
      const ref = window.ntDb.collection("users").doc(firebaseUser.uid);
      const snap = await ref.get();
      if (snap.exists) {
        profile = snap.data() || profile;
      } else {
        await ref.set(profile, { merge: true });
      }
      CU = Object.assign({}, profile, { uid: firebaseUser.uid, email: email });
      hydrateUserData(profile);
    } catch (err) {
      console.warn("Firestore load error:", err);
      CU = Object.assign({}, profile, { uid: firebaseUser.uid, email: email });
      showWorkspaceLoading(false);
      showWorkspaceError("Could not load your account data (" + (err && err.message ? err.message : "network error") + "). Check your connection and retry.");
      initApp();
      _isBooting = false;
      return;
    }

    showWorkspaceLoading(false);

    // Check pending completed onboarding draft before forcing wizard
    const rawDraft = safeStorageGet(localStorage, "nt_onboarding_draft");
    if (!_onboardingCompleted && rawDraft) {
      try {
        const draft = JSON.parse(rawDraft);
        if (draft && draft.completedAt) {
          await ensureOnboarding();
          if (typeof window.ntComputePlan === "function") {
            await applyOnboardingPlan(draft, window.ntComputePlan(draft));
          }
        }
      } catch (err) {
        console.warn("Draft apply error:", err);
      }
    }

    initApp();

    if (!_onboardingCompleted) {
      try {
        await ensureOnboarding();
        if (typeof window.ntOpenOnboarding === "function") {
          window.ntOpenOnboarding({
            allowClose: false,
            finishLabel: "Save Plan & Start Tracking",
            onComplete: async (payload, plan) => {
              await applyOnboardingPlan(payload, plan);
              initApp();
              NT.toast("Your NutriTrac plan is live", { type: "ok" });
            }
          });
        }
      } catch (err) {
        NT.toast("Could not load setup wizard. Tap Re-run Setup in Profile to retry.", { type: "err" });
      }
    }
    _isBooting = false;
  }

  /* ------------------------------------------------------------------------
     Onboarding Integration
     ------------------------------------------------------------------------ */

  async function applyOnboardingPlan(payload, computedPlan) {
    const plan = computedPlan || (typeof window.ntComputePlan === "function" ? window.ntComputePlan(payload) : null);
    if (!plan) return;
    _onboarding = Object.assign({}, payload);
    _onboardingCompleted = true;
    _goals = { cal: plan.cal, prot: plan.prot, carb: plan.carb, fat: plan.fat };
    writeWaterLocal(plan.waterGlasses, plan.waterLitres, plan.waterGlassMl || 250);
    bmiUnit = isImp() ? "imperial" : "metric";

    if (payload.weightKg) {
      const todayStr = TODAY();
      const lastW = _weightLogs.length ? _weightLogs[_weightLogs.length - 1].weightKg : null;
      if (!_weightLogs.length) {
        _weightLogs = [{ date: todayStr, weightKg: payload.weightKg, note: "Starting weight" }];
      } else if (lastW !== payload.weightKg) {
        const nextLogs = _weightLogs.filter((w) => w.date !== todayStr);
        nextLogs.push({ date: todayStr, weightKg: payload.weightKg, note: "Updated setup" });
        nextLogs.sort((a, b) => a.date.localeCompare(b.date));
        _weightLogs = nextLogs;
      }
    }

    const ref = userDocRef();
    if (ref) {
      try {
        await ref.set(
          {
            onboardingCompleted: true,
            onboarding: _onboarding,
            goals: _goals,
            waterGlassMl: plan.waterGlassMl || 250,
            waterGoalLitres: plan.waterLitres,
            waterGoalGlasses: plan.waterGlasses,
            weightLogs: _weightLogs
          },
          { merge: true }
        );
      } catch (err) {
        console.warn("Onboarding save error:", err);
        NT.toast("Plan applied locally, but cloud sync failed: " + (err.message || "network error"), { type: "err" });
      }
    }
    if (typeof window.ntClearOnboardingDraft === "function") window.ntClearOnboardingDraft();
  }

  async function openEditOnboarding() {
    try {
      await ensureOnboarding();
    } catch (err) {
      NT.toast("Could not load setup wizard. Please try again.", { type: "err" });
      return;
    }
    if (typeof window.ntOpenOnboarding !== "function") return;
    window.ntOpenOnboarding({
      allowClose: true,
      initialData: _onboarding || undefined,
      initialCal: getGoal(),
      initialProt: getProt(),
      initialCarb: getCarb(),
      initialFat: getFat(),
      finishLabel: "Save Updated Plan",
      onComplete: async (payload, plan) => {
        await applyOnboardingPlan(payload, plan);
        initApp();
        NT.toast("Personal blueprint updated", { type: "ok" });
      }
    });
  }

  /* ------------------------------------------------------------------------
     Deterministic 12-Month Demo Dataset (zero real localStorage writes)
     ------------------------------------------------------------------------ */

  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function initDemoData() {
    const todayKey = TODAY();
    const rng = createRng(20261221);
    const startKey = NT.addDays(todayKey, -305);

    CU = {
      uid: "demo",
      firstName: "Alex",
      lastName: "Patel",
      email: "alex@example.com",
      joined: new Date(NT.parseDateKey(startKey)).toISOString()
    };

    _goals = { cal: 1950, prot: 130, carb: 225, fat: 59 };
    _onboarding = {
      age: 28,
      heightCm: 174,
      weightKg: 69.4,
      startWeightKg: 74.5,
      targetWeightKg: 68,
      unitSystem: "metric",
      dietType: "non-veg",
      nonVegFrequency: "3-5",
      experienceLevel: "intermediate",
      goalType: "cut",
      activityLevel: "moderate",
      weeklyPaceKg: -0.5,
      monthlyPaceKg: -2,
      dailyWaterLitres: 3,
      waterGlassMl: 500,
      customMacros: false,
      completedAt: new Date(NT.parseDateKey(startKey)).toISOString()
    };
    _onboardingCompleted = true;
    bmiUnit = "metric";

    // In-memory water setup (3L goal, 500ml bottle -> 6 servings, 4 logged today)
    _waterGlassMl = 500;
    _waterGoalLitres = 3;
    _waterGoalGlasses = 6;
    _todayWaterCount = 4;

    const breakfasts = [
      { name: "Masala Dosa & Sambar", serving: "1 plate (~340g)", cal: 420, prot: 12, carb: 68, fat: 11 },
      { name: "Overnight Oats & Whey", serving: "1 jar (~360g)", cal: 445, prot: 34, carb: 56, fat: 9 },
      { name: "Egg Bhurji & 2 Whole Wheat Toast", serving: "1 plate (~280g)", cal: 390, prot: 24, carb: 34, fat: 17 },
      { name: "Idli, Sambar & Coconut Chutney", serving: "3 idlis (~320g)", cal: 365, prot: 11, carb: 62, fat: 8 },
      { name: "Avocado Toast & Poached Eggs", serving: "2 slices (~250g)", cal: 430, prot: 18, carb: 36, fat: 24 }
    ];
    const lunches = [
      { name: "Grilled Chicken & Quinoa Bowl", serving: "1 bowl (~390g)", cal: 610, prot: 46, carb: 58, fat: 19 },
      { name: "Dal Tadka, Jeera Rice & Raita", serving: "1 thali (~440g)", cal: 585, prot: 20, carb: 88, fat: 15 },
      { name: "Paneer Tikka Whole Wheat Wrap", serving: "1 large wrap (~320g)", cal: 540, prot: 28, carb: 52, fat: 24 },
      { name: "Tandoori Chicken & Cucumber Salad", serving: "1 bowl (~360g)", cal: 495, prot: 48, carb: 26, fat: 21 },
      { name: "Chickpea & Roasted Veg Grain Bowl", serving: "1 bowl (~410g)", cal: 530, prot: 19, carb: 76, fat: 16 }
    ];
    const dinners = [
      { name: "Baked Salmon & Greens", serving: "1 plate (~350g)", cal: 540, prot: 42, carb: 28, fat: 26 },
      { name: "Home Chicken Curry & 2 Roti", serving: "1 serving (~380g)", cal: 590, prot: 40, carb: 54, fat: 22 },
      { name: "Tofu Stir-Fry & Brown Rice", serving: "1 bowl (~370g)", cal: 490, prot: 26, carb: 62, fat: 15 },
      { name: "Palak Paneer & 2 Phulka", serving: "1 plate (~350g)", cal: 515, prot: 24, carb: 46, fat: 26 },
      { name: "Grilled Fish Tacos", serving: "2 tacos (~310g)", cal: 510, prot: 34, carb: 48, fat: 19 }
    ];
    const snacks = [
      { name: "Greek Yogurt & Mixed Berries", serving: "1 bowl (~200g)", cal: 195, prot: 18, carb: 20, fat: 4 },
      { name: "Roasted Makhana & Almonds", serving: "1 handful (~45g)", cal: 185, prot: 6, carb: 18, fat: 10 },
      { name: "Banana & Peanut Butter", serving: "1 medium (~145g)", cal: 210, prot: 6, carb: 29, fat: 9 },
      { name: "Sprouts Chaat Cup", serving: "1 cup (~170g)", cal: 160, prot: 11, carb: 26, fat: 2 }
    ];

    const meals = [];
    const waterByDate = {};
    let idCounter = 1;

    for (let daysAgo = 325; daysAgo >= 1; daysAgo--) {
      const date = NT.addDays(todayKey, -daysAgo);
      const dt = NT.parseDateKey(date);
      const dow = dt.getDay();
      const isWeekend = dow === 0 || dow === 6;

      // Guarantee recent 4 days logged (for 5d streak with today), plus honest gaps at -5 & -6
      let skipMeals = false;
      if (daysAgo <= 4) {
        skipMeals = false;
      } else if (daysAgo === 5 || daysAgo === 6) {
        skipMeals = true;
      } else if (daysAgo === 19 || daysAgo === 20 || daysAgo === 52 || daysAgo === 53 || daysAgo === 118 || daysAgo === 119 || daysAgo === 204 || daysAgo === 205) {
        // Occasional travel/off-grid weekend gaps
        skipMeals = true;
      } else {
        skipMeals = rng() < (isWeekend ? 0.22 : 0.11);
      }

      if (!skipMeals) {
        const b = breakfasts[Math.floor(rng() * breakfasts.length)];
        const l = lunches[Math.floor(rng() * lunches.length)];
        const dn = dinners[Math.floor(rng() * dinners.length)];
        const jitter = isWeekend ? 1.12 + rng() * 0.14 : 0.88 + rng() * 0.22;

        const addDemoMeal = (type, item, mult) => {
          meals.push({
            id: "demo-" + idCounter++,
            date: date,
            mealType: type,
            name: item.name,
            serving: item.serving,
            cal: Math.round(item.cal * mult),
            prot: round(item.prot * mult, 1),
            carb: round(item.carb * mult, 1),
            fat: round(item.fat * mult, 1)
          });
        };

        addDemoMeal("Breakfast", b, jitter);
        addDemoMeal("Lunch", l, jitter);
        if (rng() > 0.08 || daysAgo <= 4) {
          addDemoMeal("Dinner", dn, jitter);
        }
        if (rng() < (isWeekend ? 0.8 : 0.58) || daysAgo === 1) {
          const sn = snacks[Math.floor(rng() * snacks.length)];
          addDemoMeal("Snack", sn, 0.9 + rng() * 0.25);
        }
      }

      // Honest hydration tracking: some omitted keys, a few explicit 0s, mostly varied 3..7 servings
      if (daysAgo <= 4) {
        waterByDate[date] = [5, 6, 4, 6][daysAgo - 1];
      } else if (daysAgo === 5) {
        // omitted on purpose (No data)
      } else if (daysAgo === 12 || daysAgo === 38 || daysAgo === 95) {
        waterByDate[date] = 0; // explicit tracked zero
      } else if (rng() < 0.72) {
        waterByDate[date] = isWeekend ? 3 + Math.floor(rng() * 4) : 4 + Math.floor(rng() * 4);
      }
    }

    // Today's meals (1030 kcal logged so remaining budget & ring look crisp)
    meals.push(
      { id: "demo-today-1", date: todayKey, mealType: "Breakfast", name: "Masala Dosa & Sambar", serving: "1 plate (~340g)", cal: 420, prot: 12, carb: 68, fat: 11 },
      { id: "demo-today-2", date: todayKey, mealType: "Lunch", name: "Grilled Chicken & Quinoa Bowl", serving: "1 bowl (~390g)", cal: 610, prot: 46, carb: 58, fat: 19 }
    );
    waterByDate[todayKey] = _todayWaterCount;

    // ~14 realistic weigh-ins across ~10 months
    const weighOffsets = [
      { d: 298, w: 74.5, note: "Starting check-in" },
      { d: 274, w: 74.0, note: "Steady week" },
      { d: 251, w: 73.6, note: "Morning fasted" },
      { d: 229, w: 73.9, note: "After family trip" },
      { d: 202, w: 73.1, note: "Back on routine" },
      { d: 178, w: 72.5, note: "" },
      { d: 152, w: 72.0, note: "Hit protein target" },
      { d: 126, w: 71.4, note: "Morning check-in" },
      { d: 101, w: 71.6, note: "Sodium bump" },
      { d: 78, w: 70.9, note: "Consistent cut" },
      { d: 55, w: 70.5, note: "" },
      { d: 34, w: 70.1, note: "Added extra walks" },
      { d: 14, w: 69.8, note: "Morning fasted" },
      { d: 2, w: 69.4, note: "Feeling lean" }
    ];
    _weightLogs = weighOffsets.map((row) => ({
      date: NT.addDays(todayKey, -row.d),
      weightKg: row.w,
      note: row.note
    }));

    const nowMs = Date.now();
    _scans = [
      {
        name: "Masala Dosa with Sambar & Chutney",
        serving: "1 dosa + 2 small bowls (~340g)",
        calories: 420,
        protein: 12,
        carbs: 68,
        fat: 11,
        fiber: 7,
        sugar: 5,
        saturatedFat: 3.4,
        sodium: 640,
        cholesterol: 12,
        vitaminC: 11,
        iron: 2.6,
        calcium: 74,
        insight: "Balanced South Indian breakfast. Pairing with extra sambar or boiled eggs boosts protein density.",
        ingredients: [
          { name: "Fermented rice & urad batter dosa", amount: "1 crisp crepe (150g)", note: "Moderate oil/ghee" },
          { name: "Potato masala filling", amount: "75g", note: "Main carb source" },
          { name: "Vegetable sambar", amount: "120ml", note: "Lentil & veggie fiber" },
          { name: "Coconut chutney", amount: "35g", note: "Healthy fats" }
        ],
        thumb: "assets/sample-dosa.jpg",
        ts: nowMs - 1000 * 60 * 60 * 4
      },
      {
        name: "Baked Salmon & Roasted Greens",
        serving: "1 plate (~350g)",
        calories: 540,
        protein: 42,
        carbs: 28,
        fat: 26,
        fiber: 6,
        sugar: 4,
        saturatedFat: 4.8,
        sodium: 480,
        cholesterol: 92,
        vitaminC: 34,
        iron: 2.1,
        calcium: 96,
        insight: "High-protein dinner rich in omega-3 fatty acids and micronutrients, ideal for evening recovery.",
        ingredients: [
          { name: "Atlantic salmon fillet", amount: "170g", note: "Rich in omega-3 & protein" },
          { name: "Broccoli & green beans", amount: "120g", note: "Roasted with olive oil" },
          { name: "Herbed sweet potato", amount: "60g", note: "Complex carbs" }
        ],
        thumb: "assets/sample-salmon.jpg",
        ts: nowMs - 1000 * 60 * 60 * 28
      }
    ];

    _meals = meals;
    _waterByDate = waterByDate;

    showWorkspaceLoading(false);
    hideWorkspaceError();
    const db = $("demoBanner");
    if (db) db.style.display = "flex";
    const sdb = $("scannerDemoBanner");
    if (sdb) sdb.style.display = "flex";
    initApp();
  }

  /* ------------------------------------------------------------------------
     App Shell Init & Tab Switching
     ------------------------------------------------------------------------ */

  function initApp() {
    if (!CU) return;
    const fn = CU.firstName || "User";
    const ln = CU.lastName || "";
    const initials = ((fn[0] || "U") + (ln[0] || "")).toUpperCase();
    $("headerAvatar").textContent = initials;
    $("railUserName").textContent = (fn + " " + ln).trim();
    $("profAvatar").textContent = initials;
    $("profName").textContent = (fn + " " + ln).trim();
    $("profEmail").textContent = CU.email || "";

    const joinedDate = CU.joined ? new Date(CU.joined) : new Date();
    const validJoined = !Number.isNaN(joinedDate.getTime()) ? joinedDate : new Date();
    $("profJoined").textContent = "Joined " + validJoined.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    $("profSince").textContent = validJoined.toLocaleDateString();

    $("previewImg").src = EMPTY_IMG;
    $("resultThumb").src = EMPTY_IMG;
    $("analyseBtn").disabled = !CU || isDemoMode;
    $("logScannedBtn").disabled = !lastScanResult;

    syncDisclaimerBanner();
    syncThemeUI(typeof NT.getTheme === "function" ? NT.getTheme() : "light");
    renderStreak();
    renderProgressSummary();
    renderScanHistory();

    const requestedTab = urlParams.get("tab");
    const initialTab = VALID_TABS.includes(requestedTab) ? requestedTab : "today";
    switchTab(initialTab, true);
  }

  function getTabHeader(tab) {
    const hr = new Date().getHours();
    const greet = hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";
    const name = CU ? CU.firstName : "Today";
    return {
      today: { title: `${name}'s Nutrition`, sub: `${greet} · Track meals, macros, and hydration` },
      history: { title: "Meal History", sub: "Grouped by local calendar day" },
      stats: { title: "Statistics & Progress", sub: "Weekly, monthly & yearly real-data trends" },
      scanner: { title: "AI Food Scanner", sub: "Estimate nutrition & ingredients from a photo" },
      profile: { title: "Profile & Targets", sub: "Calorie, macro, water, and BMI settings" }
    }[tab];
  }

  function switchTab(tab, instantScroll) {
    if (!VALID_TABS.includes(tab)) tab = "today";
    currentTab = tab;
    VALID_TABS.forEach((t) => {
      const view = $("tab" + cap(t));
      const nav = $("nav" + cap(t));
      const isActive = t === tab;
      if (view) {
        view.classList.toggle("active", isActive);
        if (isActive && !instantScroll) {
          view.classList.remove("view-enter");
          void view.offsetWidth;
          view.classList.add("view-enter");
        }
      }
      if (nav) {
        nav.classList.toggle("active", isActive);
        if (isActive) nav.setAttribute("aria-current", "page");
        else nav.removeAttribute("aria-current");
      }
    });

    const h = getTabHeader(tab);
    $("headerTitle").textContent = h.title;
    $("headerSub").textContent = h.sub;

    if (tab === "today") renderToday();
    if (tab === "history") renderHistory();
    if (tab === "stats") renderStats();
    if (tab === "scanner") renderScanHistory();
    if (tab === "profile") renderProfile();

    if (typeof NT.scrollToTop === "function") {
      NT.scrollToTop($("appBody"), Boolean(instantScroll));
    } else {
      $("appBody").scrollTop = 0;
    }
  }

  function refreshAfterMealChange() {
    renderStreak();
    renderToday();
    renderHistory();
    if (currentTab === "stats") renderStats();
    renderProfileCounts();
  }

  function renderProfileCounts() {
    const pm = $("profTotalMeals");
    const ps = $("profTotalScans");
    if (pm) pm.textContent = String(_meals.length);
    if (ps) ps.textContent = String(_scans.length);
  }

  /* ------------------------------------------------------------------------
     Streak & Today Summary
     ------------------------------------------------------------------------ */

  function getStreakInfo() {
    if (window.NTStats && typeof window.NTStats.calcStreaks === "function") {
      return window.NTStats.calcStreaks(_meals, TODAY());
    }
    return { current: 0, longest: 0, activeToday: false, activeYesterdayOnly: false };
  }

  function renderStreak() {
    const st = getStreakInfo();
    $("streakNum").textContent = st.current + "d";
    const rs = $("railUserStreak");
    if (rs) {
      rs.textContent = st.activeYesterdayOnly
        ? `${st.current}d streak · log today`
        : `${st.current}d active streak`;
    }
    const tip = $("streakTip");
    if (!tip) return;
    tip.classList.toggle("is-warn", Boolean(st.activeYesterdayOnly));
    if (st.activeYesterdayOnly) {
      tip.textContent = `Log today to keep your ${st.current}d streak!`;
    } else if (st.current === 0) {
      tip.textContent = st.longest > 0 ? `No active streak · Best ${st.longest}d` : "Log a meal to start your streak";
    } else if (st.current === 1) {
      tip.textContent = "1-day streak active";
    } else {
      tip.textContent = `${st.current} consecutive days logged`;
    }
  }

  function renderProgressSummary() {
    const pill = $("todayPacePill");
    if (!pill) return;
    if (_onboarding) {
      const curW = _weightLogs.length ? _weightLogs[_weightLogs.length - 1].weightKg : _onboarding.weightKg;
      const rawPace = Number(_onboarding.weeklyPaceKg) || 0;
      const paceVal = isImp() ? round(rawPace * 2.20462, 1) : round(rawPace, 2);
      const unitLbl = isImp() ? "lbs/wk" : "kg/wk";
      const paceStr = paceVal > 0 ? `+${paceVal}` : `${paceVal}`;
      pill.style.display = "flex";
      pill.innerHTML = `<span><strong>Goal:</strong> ${esc(cap(_onboarding.goalType || "cut"))} · <span class="num">${esc(paceStr)} ${unitLbl}</span> · Current <span class="num">${esc(fmtW(curW))}</span> → <span class="num">${esc(fmtW(_onboarding.targetWeightKg))}</span></span><button class="btn btn-outline btn-sm" type="button" data-action="go-stats">Progress</button>`;
    } else {
      pill.style.display = "none";
    }
  }

  /* ------------------------------------------------------------------------
     Water Intake (In-place button updates, GPU scaleX, clean Today controls)
     ------------------------------------------------------------------------ */

  function syncWaterSizeChips() {
    const ml = getWaterGlassMl();
    document.querySelectorAll("#profWaterSizeChips [data-gml]").forEach((btn) => {
      const active = parseInt(btn.dataset.gml, 10) === ml;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const sub = $("profWaterSizeSub");
    if (sub) sub.textContent = `Container size: ${fmtGlassMl(ml)} per serving`;
  }

  function renderWater(count, syncRemote) {
    const goal = getWaterGoalGlasses();
    const goalLitres = getWaterGoalLitres();
    const glassMl = getWaterGlassMl();
    const unitLbl = fmtGlassMl(glassMl);
    const c = Math.max(0, Math.min(Number(count) || 0, goal));
    const displaySlots = Math.min(goal, 20);
    const sig = `${goal}:${displaySlots}:${glassMl}`;
    const el = $("waterGlasses");

    if (el) {
      const filledSlots = goal <= 20 ? c : Math.round((c / goal) * displaySlots);
      if (el.dataset.sig !== sig) {
        el.dataset.sig = sig;
        const dropSvg = (NT.icons && NT.icons.drop) || "";
        el.innerHTML = Array.from({ length: displaySlots }, (_, i) => {
          const targetServing = goal <= 20 ? i + 1 : Math.max(1, Math.round(((i + 1) / displaySlots) * goal));
          const filled = i < filledSlots;
          const labelL = fmtLitres((targetServing * glassMl) / 1000);
          return `<button class="water-glass${filled ? " filled" : ""}" type="button" data-water-slot="${targetServing}" title="${esc(labelL)}" aria-label="Set water to ${targetServing} servings (${esc(labelL)})" aria-pressed="${filled ? "true" : "false"}">${dropSvg}</button>`;
        }).join("");
      } else {
        // Update classes & aria-pressed in place to prevent flicker & keep keyboard focus
        const btns = el.querySelectorAll(".water-glass");
        btns.forEach((btn, i) => {
          const filled = i < filledSlots;
          btn.classList.toggle("filled", filled);
          btn.setAttribute("aria-pressed", filled ? "true" : "false");
        });
      }
    }

    const totalL = (c * glassMl) / 1000;
    const summaryEl = $("waterSummaryText");
    if (summaryEl) {
      summaryEl.innerHTML = `<span class="num">${c} / ${goal}</span> × ${esc(unitLbl)} (<span class="num">${esc(fmtLitres(totalL))} / ${esc(fmtLitres(goalLitres))}</span>)`;
    }

    const ratio = goal > 0 ? clamp(c / goal, 0, 1) : 0;
    const bar = $("waterProgressBar");
    if (bar) bar.style.setProperty("--progress", ratio.toFixed(4));
    const wrap = $("waterProgressWrap");
    if (wrap) wrap.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));

    const prevCount = _todayWaterCount;
    const prevMap = Object.assign({}, _waterByDate);
    _todayWaterCount = c;
    _waterByDate[TODAY()] = c;
    if (!isDemoMode) safeStorageSet(localStorage, "nt_water_" + TODAY(), c);

    if (syncRemote && !isDemoMode && userDocRef()) {
      persistWater(TODAY(), c).catch((err) => {
        console.warn("Water sync error:", err);
        NT.toast("Could not save water to cloud: " + (err.message || "network error"), { type: "err" });
        _waterByDate = prevMap;
        _todayWaterCount = prevCount;
        safeStorageSet(localStorage, "nt_water_" + TODAY(), prevCount);
        renderWater(prevCount, false);
      });
    }
  }

  function adjustWater(delta) {
    renderWater(clamp(_todayWaterCount + delta, 0, getWaterGoalGlasses()), true);
  }

  function handleWaterSlotClick(targetServing) {
    const goal = getWaterGoalGlasses();
    const cur = _todayWaterCount;
    const next = goal <= 20 && cur === targetServing ? targetServing - 1 : targetServing;
    renderWater(clamp(next, 0, goal), true);
  }

  function resetWater() {
    renderWater(0, true);
  }

  async function setWaterGlassMl(ml) {
    const nextMl = GLASS_SIZES.includes(Number(ml)) ? Number(ml) : 250;
    const oldMl = getWaterGlassMl();
    const prevGlassMl = _waterGlassMl;
    const prevLitres = _waterGoalLitres;
    const prevGlasses = _waterGoalGlasses;
    const prevCount = _todayWaterCount;
    const prevWaterByDate = Object.assign({}, _waterByDate);

    let goalLitres = getWaterGoalLitres();
    const pli = $("profileWaterLitres");
    if (currentTab === "profile" && pli && pli.value !== "") {
      const typed = parseFloat(pli.value);
      if (Number.isFinite(typed) && typed > 0) {
        goalLitres = clamp(typed, 0.5, MAX_WATER_LITRES);
      }
    }

    const nextGlasses = clamp(Math.round((goalLitres * 1000) / nextMl), 1, maxServingsForMl(nextMl));
    const nextCount = Math.min(nextGlasses, Math.round((_todayWaterCount * oldMl) / nextMl));
    writeWaterLocal(nextGlasses, goalLitres, nextMl, nextCount);
    _waterByDate[TODAY()] = nextCount;
    syncWaterSizeChips();
    renderWater(nextCount, false);
    if (pli) pli.value = String(round(goalLitres, 2));
    const pgl = $("profileWaterGlasses");
    if (pgl) pgl.textContent = String(nextGlasses);
    setError("waterGoalError", "");

    try {
      await persistWater(TODAY(), nextCount);
      NT.toast(`Container size set to ${fmtGlassMl(nextMl)}`, { type: "ok" });
    } catch (err) {
      // Revert local state on sync error
      _waterByDate = prevWaterByDate;
      writeWaterLocal(prevGlasses, prevLitres, prevGlassMl, prevCount);
      syncWaterSizeChips();
      renderWater(prevCount, false);
      if (pli) pli.value = String(round(prevLitres, 2));
      if (pgl) pgl.textContent = String(prevGlasses);
      NT.toast("Could not update container size: " + (err.message || "network error"), { type: "err" });
    }
  }

  /* ------------------------------------------------------------------------
     Today & Meals Rendering
     ------------------------------------------------------------------------ */

  function renderToday() {
    const todayKey = TODAY();
    const meals = _meals.filter((m) => m.date === todayKey);
    const tot = meals.reduce(
      (a, m) => ({
        cal: a.cal + (Number(m.cal) || 0),
        prot: a.prot + (Number(m.prot) || 0),
        carb: a.carb + (Number(m.carb) || 0),
        fat: a.fat + (Number(m.fat) || 0)
      }),
      { cal: 0, prot: 0, carb: 0, fat: 0 }
    );

    const goal = getGoal();
    const pct = clamp(tot.cal / goal, 0, 1);
    const circ = 2 * Math.PI * 42;
    const ring = $("ringCircle");
    ring.setAttribute("stroke-dasharray", `${(pct * circ).toFixed(1)} ${circ.toFixed(1)}`);
    ring.style.stroke = tot.cal > goal ? "var(--red)" : pct >= 0.85 ? "var(--amber)" : "var(--green)";

    $("ringCal").textContent = String(Math.round(tot.cal));
    $("ringGoal").textContent = `${goal} kcal`;

    const remEl = $("qsRemain");
    const diff = Math.round(goal - tot.cal);
    if (diff < 0) {
      remEl.textContent = `+${Math.abs(diff)} KCAL OVER`;
      remEl.style.color = "var(--red)";
    } else if (pct >= 0.85) {
      remEl.textContent = `${diff} KCAL LEFT`;
      remEl.style.color = "var(--amber)";
    } else {
      remEl.textContent = `${diff} KCAL LEFT`;
      remEl.style.color = "var(--green)";
    }
    $("qsMeals").textContent = String(meals.length);

    const gp = getProt();
    const gc = getCarb();
    const gf = getFat();
    $("todayProt").textContent = Math.round(tot.prot) + "g";
    $("todayCarb").textContent = Math.round(tot.carb) + "g";
    $("todayFat").textContent = Math.round(tot.fat) + "g";
    $("goalProt").textContent = `Goal ${gp}g`;
    $("goalCarb").textContent = `Goal ${gc}g`;
    $("goalFat").textContent = `Goal ${gf}g`;
    $("barProt").style.setProperty("--progress", clamp(tot.prot / gp, 0, 1).toFixed(4));
    $("barCarb").style.setProperty("--progress", (gc > 0 ? clamp(tot.carb / gc, 0, 1) : 0).toFixed(4));
    $("barFat").style.setProperty("--progress", (gf > 0 ? clamp(tot.fat / gf, 0, 1) : 0).toFixed(4));

    renderStreak();
    syncWaterSizeChips();
    renderWater(_todayWaterCount, false);
    renderProgressSummary();

    const cont = $("todayMeals");
    if (!meals.length) {
      cont.innerHTML = `
        <div class="empty-state">
          <h3>No meals logged for today yet</h3>
          <p>Snap a photo of your meal with the AI scanner or enter your macros manually in seconds.</p>
          <div class="empty-actions">
            <button class="btn btn-primary" type="button" data-action="go-scanner">Scan Food Photo</button>
            <button class="btn btn-outline" type="button" data-action="open-log">+ Log Manually</button>
          </div>
        </div>`;
      return;
    }
    cont.innerHTML = meals.map((m) => mealEntryHTML(m)).join("");
  }

  function mealEntryHTML(m) {
    const cls = { Breakfast: "course-breakfast", Lunch: "course-lunch", Dinner: "course-dinner", Snack: "course-snack" }[m.mealType] || "course-snack";
    const safeId = esc(m.id);
    const safeName = esc(m.name);
    const safeServing = esc(m.serving);
    const safeType = esc(m.mealType || "Snack");
    const editSvg = (NT.icons && NT.icons.edit) || "";
    const trashSvg = (NT.icons && NT.icons.trash) || "";
    return `
      <div class="meal-row">
        <div class="meal-left">
          <span class="course-stamp ${cls}">${safeType}</span>
          <div class="meal-name">${safeName}</div>
          ${safeServing ? `<div class="meal-serving">${safeServing}</div>` : ""}
          <div class="meal-macros num">
            <span>P ${Math.round(Number(m.prot) || 0)}g</span>
            <span>C ${Math.round(Number(m.carb) || 0)}g</span>
            <span>F ${Math.round(Number(m.fat) || 0)}g</span>
          </div>
        </div>
        <div class="meal-right">
          <div class="meal-kcal num">${Math.round(Number(m.cal) || 0)} kcal</div>
          <button class="btn btn-outline btn-icon" type="button" data-meal-edit="${safeId}" title="Edit meal" aria-label="Edit ${safeName}"><span class="icon" style="width:15px;height:15px">${editSvg}</span></button>
          <button class="btn btn-danger btn-icon" type="button" data-meal-delete="${safeId}" title="Delete meal" aria-label="Delete ${safeName}"><span class="icon" style="width:15px;height:15px">${trashSvg}</span></button>
        </div>
      </div>`;
  }

  async function deleteMeal(id) {
    const idx = _meals.findIndex((m) => m.id === id);
    if (idx < 0) return;
    const removed = _meals[idx];
    const prevMeals = _meals.slice();
    const nextMeals = prevMeals.filter((m) => m.id !== id);
    _meals = nextMeals;
    refreshAfterMealChange();

    try {
      await persistMeals(nextMeals);
      NT.toast("Meal removed", {
        actionLabel: "Undo",
        duration: 5000,
        onAction: async () => {
          if (_meals.some((m) => m.id === removed.id)) return;
          const beforeUndo = _meals.slice();
          const restored = _meals.slice();
          restored.splice(Math.min(idx, restored.length), 0, removed);
          _meals = restored;
          refreshAfterMealChange();
          try {
            await persistMeals(restored);
            NT.toast("Meal restored", { type: "ok" });
          } catch (err) {
            _meals = beforeUndo;
            refreshAfterMealChange();
            NT.toast("Could not restore meal: " + (err.message || "network error"), { type: "err" });
          }
        }
      });
    } catch (err) {
      _meals = prevMeals;
      refreshAfterMealChange();
      NT.toast("Could not remove meal: " + (err.message || "network error"), { type: "err" });
    }
  }

  /* ------------------------------------------------------------------------
     Log / Edit Meal Modal
     ------------------------------------------------------------------------ */

  function setModalTypeChip(type) {
    selectedMealType = type;
    document.querySelectorAll("#modalTypeRow [data-meal-type]").forEach((b) => {
      const active = b.dataset.mealType === type;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function openLogModal(editId) {
    editingMealId = editId || null;
    setError("logMealError", "");
    const btn = $("modalSaveBtn");
    if (btn) delete btn.dataset.origLabel;

    if (editingMealId) {
      const m = _meals.find((item) => item.id === editingMealId);
      if (!m) return;
      $("modalTitleText").textContent = "Edit Meal";
      $("modalSaveBtn").textContent = "Update Meal";
      $("mealNameInput").value = m.name || "";
      $("mealServingInput").value = m.serving || "";
      $("mCalInput").value = m.cal != null ? m.cal : "";
      $("mProtInput").value = m.prot != null ? m.prot : "";
      $("mCarbInput").value = m.carb != null ? m.carb : "";
      $("mFatInput").value = m.fat != null ? m.fat : "";
      setModalTypeChip(m.mealType || "Snack");
    } else {
      $("modalTitleText").textContent = "Log a Meal";
      $("modalSaveBtn").textContent = "Save Meal";
      ["mealNameInput", "mealServingInput", "mCalInput", "mProtInput", "mCarbInput", "mFatInput"].forEach((id) => {
        $(id).value = "";
      });
      setModalTypeChip("Breakfast");
    }

    if (NT.modal) NT.modal.open("logModal", { initialFocus: "mealNameInput" });
    else $("logModal").classList.add("open");
  }

  function closeLogModal() {
    if (NT.modal) NT.modal.close("logModal");
    else $("logModal").classList.remove("open");
  }

  async function saveLoggedMeal(e) {
    if (e) e.preventDefault();
    setError("logMealError", "");
    const name = $("mealNameInput").value.trim();
    if (!name) {
      setError("logMealError", "Please enter a food name.");
      $("mealNameInput").focus();
      return;
    }

    const calRaw = $("mCalInput").value;
    const protRaw = $("mProtInput").value;
    const carbRaw = $("mCarbInput").value;
    const fatRaw = $("mFatInput").value;

    const cal = calRaw === "" ? 0 : parseFloat(calRaw);
    const prot = protRaw === "" ? 0 : parseFloat(protRaw);
    const carb = carbRaw === "" ? 0 : parseFloat(carbRaw);
    const fat = fatRaw === "" ? 0 : parseFloat(fatRaw);

    if (!Number.isFinite(cal) || cal < 0 || cal > 20000) {
      setError("logMealError", "Calories must be between 0 and 20,000 kcal.");
      return;
    }
    if (!Number.isFinite(prot) || prot < 0 || prot > 1000 ||
        !Number.isFinite(carb) || carb < 0 || carb > 2000 ||
        !Number.isFinite(fat) || fat < 0 || fat > 1000) {
      setError("logMealError", "Macro values must be valid non-negative numbers.");
      return;
    }

    const btn = $("modalSaveBtn");
    setBtnLoading(btn, true, "Saving...");
    const wasEdit = Boolean(editingMealId);
    const prevMeals = _meals.slice();

    try {
      const payload = {
        mealType: selectedMealType,
        name: name,
        serving: $("mealServingInput").value.trim(),
        cal: Math.round(cal),
        prot: round(prot, 1),
        carb: round(carb, 1),
        fat: round(fat, 1)
      };
      const nextMeals = prevMeals.slice();
      if (wasEdit) {
        const idx = nextMeals.findIndex((m) => m.id === editingMealId);
        if (idx >= 0) nextMeals[idx] = Object.assign({}, nextMeals[idx], payload);
      } else {
        nextMeals.push(Object.assign({ id: "m-" + Date.now() + "-" + Math.floor(Math.random() * 1000), date: TODAY() }, payload));
      }
      await persistMeals(nextMeals);
      _meals = nextMeals;
      closeLogModal();
      refreshAfterMealChange();
      NT.toast(wasEdit ? "Meal updated" : "Meal logged", { type: "ok" });
    } catch (err) {
      _meals = prevMeals;
      setError("logMealError", "Could not save meal: " + (err.message || "network error"));
    } finally {
      setBtnLoading(btn, false);
    }
  }

  /* ------------------------------------------------------------------------
     Log / Edit Weight Modal
     ------------------------------------------------------------------------ */

  function updateWeightOverwriteHint() {
    const dt = $("wtDateInput").value;
    const hint = $("wtOverwriteNote");
    if (!hint) return;
    if (dt && dt <= TODAY()) {
      const existing = _weightLogs.find((w) => w.date === dt);
      if (existing && dt !== editingWeightDate) {
        hint.textContent = `A check-in already exists for ${dt} (${fmtW(existing.weightKg)}). Saving will replace it.`;
        hint.style.display = "block";
        return;
      }
    }
    hint.style.display = "none";
  }

  function openWeightModal(editDateKey) {
    editingWeightDate = editDateKey || null;
    setError("weightModalError", "");
    const btn = $("weightSaveBtn");
    if (btn) delete btn.dataset.origLabel;

    const imp = isImp();
    $("wtValueLbl").textContent = imp ? "Weight (lbs)" : "Weight (kg)";
    const inp = $("wtValueInput");
    inp.min = imp ? "55" : "25";
    inp.max = imp ? "770" : "350";

    const existing = editingWeightDate ? _weightLogs.find((w) => w.date === editingWeightDate) : null;
    const fallbackKg = _weightLogs.length ? _weightLogs[_weightLogs.length - 1].weightKg : ((_onboarding && _onboarding.weightKg) || 70);
    const displayKg = existing ? existing.weightKg : fallbackKg;

    $("weightModalTitle").textContent = existing ? "Edit Weight Check-In" : "Log Weight Check-In";
    $("weightSaveBtn").textContent = existing ? "Update Check-In" : "Save Check-In";
    inp.value = imp ? String(round(displayKg * 2.20462, 1)) : String(round(displayKg, 1));

    const dtInp = $("wtDateInput");
    dtInp.max = TODAY();
    dtInp.value = existing ? existing.date : TODAY();
    $("wtNoteInput").value = existing ? (existing.note || "") : "";
    updateWeightOverwriteHint();

    if (NT.modal) NT.modal.open("weightModal", { initialFocus: "wtValueInput" });
    else $("weightModal").classList.add("open");
  }

  function closeWeightModal() {
    if (NT.modal) NT.modal.close("weightModal");
    else $("weightModal").classList.remove("open");
  }

  async function saveWeightEntry(e) {
    if (e) e.preventDefault();
    setError("weightModalError", "");

    const rawWt = parseFloat($("wtValueInput").value);
    const dt = ($("wtDateInput").value || "").trim();
    const note = $("wtNoteInput").value.trim();
    const imp = isImp();

    if (!dt || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) {
      setError("weightModalError", "Please choose a valid check-in date.");
      return;
    }
    if (dt > TODAY()) {
      setError("weightModalError", "Check-in date cannot be in the future.");
      return;
    }

    const kgVal = imp ? rawWt / 2.20462 : rawWt;
    if (!Number.isFinite(rawWt) || kgVal < 25 || kgVal > 350) {
      setError("weightModalError", imp ? "Enter a valid weight (55–770 lbs)." : "Enter a valid weight (25–350 kg).");
      return;
    }

    const btn = $("weightSaveBtn");
    setBtnLoading(btn, true, "Saving...");
    const prevLogs = _weightLogs.slice();
    const prevOnboarding = _onboarding ? Object.assign({}, _onboarding) : null;

    try {
      const rounded = round(kgVal, 1);
      const filtered = _weightLogs.filter((w) => w.date !== dt && w.date !== editingWeightDate);
      filtered.push({ date: dt, weightKg: rounded, note: note });
      filtered.sort((a, b) => a.date.localeCompare(b.date));

      const latest = filtered[filtered.length - 1];
      const nextOnboarding = _onboarding ? Object.assign({}, _onboarding, { weightKg: latest.weightKg }) : null;

      await persistWeightLogs(filtered, nextOnboarding);
      _weightLogs = filtered;
      if (nextOnboarding) _onboarding = nextOnboarding;

      const wasEdit = Boolean(editingWeightDate);
      closeWeightModal();
      renderProgressSummary();
      if (currentTab === "stats") renderStats();
      if (currentTab === "profile") renderProfile();
      NT.toast(wasEdit ? "Weight check-in updated" : "Weight check-in saved", { type: "ok" });
    } catch (err) {
      _weightLogs = prevLogs;
      _onboarding = prevOnboarding;
      setError("weightModalError", "Could not save check-in: " + (err.message || "network error"));
    } finally {
      setBtnLoading(btn, false);
    }
  }

  async function deleteWeightEntry(dateKey) {
    const removed = _weightLogs.find((w) => w.date === dateKey);
    if (!removed) return;
    const prevLogs = _weightLogs.slice();
    const prevOnboarding = _onboarding ? Object.assign({}, _onboarding) : null;

    const nextLogs = prevLogs.filter((w) => w.date !== dateKey);
    const nextOnboarding = _onboarding && nextLogs.length
      ? Object.assign({}, _onboarding, { weightKg: nextLogs[nextLogs.length - 1].weightKg })
      : _onboarding;

    _weightLogs = nextLogs;
    if (nextOnboarding) _onboarding = nextOnboarding;
    renderProgressSummary();
    if (currentTab === "stats") renderStats();

    try {
      await persistWeightLogs(nextLogs, nextOnboarding);
      NT.toast("Weight check-in removed", {
        actionLabel: "Undo",
        duration: 5000,
        onAction: async () => {
          const beforeUndo = _weightLogs.slice();
          const beforeOb = _onboarding ? Object.assign({}, _onboarding) : null;
          const restored = _weightLogs.filter((w) => w.date !== removed.date);
          restored.push(removed);
          restored.sort((a, b) => a.date.localeCompare(b.date));
          const obAfter = _onboarding ? Object.assign({}, _onboarding, { weightKg: restored[restored.length - 1].weightKg }) : null;
          _weightLogs = restored;
          if (obAfter) _onboarding = obAfter;
          renderProgressSummary();
          if (currentTab === "stats") renderStats();
          try {
            await persistWeightLogs(restored, obAfter);
            NT.toast("Check-in restored", { type: "ok" });
          } catch (err) {
            _weightLogs = beforeUndo;
            _onboarding = beforeOb;
            renderProgressSummary();
            if (currentTab === "stats") renderStats();
            NT.toast("Could not restore check-in: " + (err.message || "network error"), { type: "err" });
          }
        }
      });
    } catch (err) {
      _weightLogs = prevLogs;
      _onboarding = prevOnboarding;
      renderProgressSummary();
      if (currentTab === "stats") renderStats();
      NT.toast("Could not remove check-in: " + (err.message || "network error"), { type: "err" });
    }
  }

  /* ------------------------------------------------------------------------
     History Tab
     ------------------------------------------------------------------------ */

  function setHistoryFilter(type) {
    historyFilterType = type;
    document.querySelectorAll("#historyTypeChips [data-filter-type]").forEach((btn) => {
      const active = btn.dataset.filterType === type;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    renderHistory();
  }

  function clearHistoryFilters() {
    const inp = $("historySearch");
    if (inp) inp.value = "";
    setHistoryFilter("All");
  }

  function renderHistory() {
    const q = ($("historySearch") && $("historySearch").value || "").trim().toLowerCase();
    const all = _meals.slice().reverse();
    const filtered = all.filter((m) => {
      const typeOk = historyFilterType === "All" || m.mealType === historyFilterType;
      const textOk = !q || String(m.name || "").toLowerCase().includes(q) || String(m.serving || "").toLowerCase().includes(q);
      return typeOk && textOk;
    });

    const groups = {};
    filtered.forEach((m) => {
      if (!groups[m.date]) groups[m.date] = [];
      groups[m.date].push(m);
    });
    const days = Object.keys(groups).sort((a, b) => b.localeCompare(a));
    $("historySubtitle").textContent = `${filtered.length} meal${filtered.length !== 1 ? "s" : ""} across ${days.length} day${days.length !== 1 ? "s" : ""}`;

    const cont = $("historyList");
    const hasFilter = Boolean(q || historyFilterType !== "All");
    if (!filtered.length) {
      cont.innerHTML = `
        <div class="empty-state">
          <h3>No matching meals found</h3>
          <p>${hasFilter ? "No meals match your current search or meal-type filter." : "Log a new meal from Today or the AI Scanner to build your history."}</p>
          <div class="empty-actions">
            ${hasFilter ? `<button class="btn btn-outline" type="button" data-action="clear-filters">Clear filters</button>` : `<button class="btn btn-primary" type="button" data-action="open-log">+ Log Meal</button>`}
          </div>
        </div>`;
      return;
    }

    cont.innerHTML = days.map((date) => {
      const dayMeals = groups[date];
      const dayKcal = dayMeals.reduce((s, m) => s + (Number(m.cal) || 0), 0);
      const dt = NT.parseDateKey ? NT.parseDateKey(date) : new Date(date + "T12:00:00");
      const label = date === TODAY()
        ? "Today"
        : (dt ? dt.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", year: "numeric" }) : date);
      return `
        <div>
          <div class="day-head">
            <span class="day-head-title">${esc(label)}</span>
            <span class="day-head-kcal num">${Math.round(dayKcal).toLocaleString()} kcal</span>
          </div>
          ${dayMeals.map((m) => mealEntryHTML(m)).join("")}
        </div>`;
    }).join("");
  }

  /* ------------------------------------------------------------------------
     Stats & Progress Tab (window.NTStats)
     ------------------------------------------------------------------------ */

  function renderStats() {
    const mount = $("statsMount");
    if (!mount || !window.NTStats || typeof window.NTStats.render !== "function") return;
    window.NTStats.render(
      mount,
      {
        meals: _meals,
        waterByDate: _waterByDate,
        weightLogs: _weightLogs,
        goals: _goals,
        onboarding: _onboarding,
        waterGlassMl: getWaterGlassMl(),
        waterGoalLitres: getWaterGoalLitres(),
        isDemoMode: isDemoMode,
        todayKey: TODAY()
      },
      {
        onOpenWeightModal: () => openWeightModal(null),
        onEditWeight: (dateKey) => openWeightModal(dateKey),
        onDeleteWeight: (dateKey) => deleteWeightEntry(dateKey),
        onEditOnboarding: () => openEditOnboarding(),
        onSwitchTab: (tab) => switchTab(tab),
        onOpenLogModal: () => openLogModal(null)
      }
    );
  }

  /* ------------------------------------------------------------------------
     AI Food Photo Scanner
     ------------------------------------------------------------------------ */

  function setScanStatus(msg, cls) {
    const el = $("scanStatus");
    if (!el) return;
    el.textContent = msg;
    el.className = "scan-status" + (cls ? " " + cls : "");
  }

  function switchScanTab(tab) {
    const isNutr = tab === "nutrition";
    const tN = $("stNutr");
    const tI = $("stIng");
    tN.classList.toggle("active", isNutr);
    tN.setAttribute("aria-selected", isNutr ? "true" : "false");
    tN.setAttribute("tabindex", isNutr ? "0" : "-1");

    tI.classList.toggle("active", !isNutr);
    tI.setAttribute("aria-selected", !isNutr ? "true" : "false");
    tI.setAttribute("tabindex", !isNutr ? "0" : "-1");

    $("spNutrition").classList.toggle("active", isNutr);
    $("spIngredients").classList.toggle("active", !isNutr);
  }

  function selectScanType(type) {
    selectedScanMealType = type;
    document.querySelectorAll("#scanMealSlotRow [data-scan-slot]").forEach((btn) => {
      const active = btn.dataset.scanSlot === type;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function showPreviewMedia(dataUrl) {
    const img = $("previewImg");
    img.src = dataUrl;
    img.classList.add("show");
    $("uploadPlaceholder").style.display = "none";
    $("removeBtn").classList.add("show");
    $("uploadZone").classList.add("has-media");
  }

  async function processImageFile(file) {
    if (!file) return;
    if (!file.type || !/^image\//i.test(file.type)) {
      setScanStatus("Please select a valid image file (JPEG, PNG, or WebP).", "err");
      return;
    }
    if (file.size > MAX_SCAN_FILE_BYTES) {
      setScanStatus("Image is larger than 15 MB. Please choose a smaller photo.", "err");
      return;
    }
    setScanStatus("Compressing photo locally...");
    try {
      const res = await NT.compressImage(file, { maxDim: 1440, quality: 0.85, thumb: true, thumbDim: 88, thumbQuality: 0.65 });
      imgMime = res.mimeType;
      imgB64 = res.base64;
      imgThumbDataUrl = res.thumbDataUrl || "";
      stopCam();
      showPreviewMedia(res.dataUrl);
      setScanStatus(isDemoMode ? "Photo loaded (sign in to run AI analysis)." : "Photo ready, click Analyze Food Photo");
    } catch (err) {
      setScanStatus(err && err.message ? err.message : "Could not load image file.", "err");
    }
  }

  function handleFileInput(e) {
    const file = e.target.files && e.target.files[0];
    if (file) processImageFile(file);
    e.target.value = "";
  }

  async function toggleCam() {
    if (camStream) {
      stopCam();
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setScanStatus("Camera is not available in this browser.", "err");
      return;
    }
    try {
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
      });
    } catch (_) {
      try {
        camStream = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (e2) {
        setScanStatus("Camera access was denied.", "err");
        return;
      }
    }
    const vid = $("cameraVideo");
    vid.srcObject = camStream;
    await vid.play().catch(() => {});
    vid.classList.add("show");
    $("uploadPlaceholder").style.display = "none";
    $("previewImg").classList.remove("show");
    $("uploadZone").classList.add("has-media");
    $("camBtn").textContent = "Stop Camera";
    $("captureBtn").style.display = "inline-flex";
    setScanStatus("Camera active, tap Capture Frame");
  }

  function stopCam() {
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
    }
    const vid = $("cameraVideo");
    if (vid) {
      vid.srcObject = null;
      vid.classList.remove("show");
    }
    const cb = $("camBtn");
    if (cb) cb.textContent = "Open Camera";
    const capBtn = $("captureBtn");
    if (capBtn) capBtn.style.display = "none";
    if (!imgB64 && !$("previewImg").classList.contains("show")) {
      $("uploadPlaceholder").style.display = "block";
      $("uploadZone").classList.remove("has-media");
    }
  }

  async function capturePhoto() {
    const vid = $("cameraVideo");
    if (!vid || !vid.videoWidth) {
      setScanStatus("Camera stream is not ready yet.", "err");
      return;
    }
    try {
      const res = await NT.compressImage(vid, { maxDim: 1440, quality: 0.85, thumb: true, thumbDim: 88, thumbQuality: 0.65 });
      imgMime = res.mimeType;
      imgB64 = res.base64;
      imgThumbDataUrl = res.thumbDataUrl || "";
      stopCam();
      showPreviewMedia(res.dataUrl);
      setScanStatus(isDemoMode ? "Photo captured (sign in to run AI analysis)." : "Photo captured, ready to analyze");
    } catch (err) {
      setScanStatus(err && err.message ? err.message : "Could not capture camera frame.", "err");
    }
  }

  function removeImg(e) {
    if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    stopCam();
    imgB64 = null;
    imgThumbDataUrl = "";
    lastScanResult = null;
    $("logScannedBtn").disabled = true;
    const img = $("previewImg");
    img.src = EMPTY_IMG;
    img.classList.remove("show");
    $("uploadPlaceholder").style.display = "block";
    $("removeBtn").classList.remove("show");
    $("uploadZone").classList.remove("has-media");
    $("scanResult").classList.remove("show");
    setScanStatus("Upload a photo or capture from camera to analyze");
  }

  async function callGeminiScan(promptHint) {
    const user = window.ntAuth && window.ntAuth.currentUser;
    if (!user) {
      throw new Error("Sign in to a NutriTrac account to scan food photos with AI.");
    }
    const idToken = await user.getIdToken();
    const res = await fetch(SCAN_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${idToken}`
      },
      body: JSON.stringify({
        imageBase64: imgB64,
        mimeType: imgMime,
        hint: promptHint || ""
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || `Scanner returned HTTP ${res.status}`);
    }
    return data;
  }

  async function runAnalysis() {
    if (!CU || isDemoMode) {
      setScanStatus("Sign in to a NutriTrac account to analyze food photos.", "err");
      return;
    }
    if (!imgB64) {
      setScanStatus("Please upload or capture a food photo first.", "err");
      return;
    }
    const hint = $("hintInput").value.trim();
    const btn = $("analyseBtn");
    setBtnLoading(btn, true, "Analyzing dish...");
    setScanStatus("Sending image to NutriTrac AI scanner...");

    try {
      const p = await callGeminiScan(hint);
      if (p.not_food === true) {
        setScanStatus((p.reason || "This does not appear to be food.") + " Please upload a photo of food or a drink.", "err");
        $("scanResult").classList.remove("show");
        lastScanResult = null;
        $("logScannedBtn").disabled = true;
        return;
      }
      if (!p.name || !Number.isFinite(Number(p.calories))) {
        throw new Error("Incomplete nutrition data returned.");
      }

      lastScanResult = p;
      $("logScannedBtn").disabled = false;
      renderScanResult(p);
      setScanStatus("Analysis complete", "ok");

      // Compute thumbnail synchronously from unified compressor result (no ti.onload race)
      let thumb = imgThumbDataUrl;
      if (!thumb && imgB64) {
        try {
          const thumbRes = await NT.compressImage("data:" + imgMime + ";base64," + imgB64, { maxDim: 88, quality: 0.65, thumb: false });
          thumb = thumbRes.dataUrl;
          imgThumbDataUrl = thumb;
        } catch (_) {
          thumb = "";
        }
      }

      const prevScans = _scans.slice();
      const nextScans = prevScans.slice();
      nextScans.unshift(Object.assign({}, p, { thumb: thumb, ts: Date.now() }));
      if (nextScans.length > 50) nextScans.splice(50);

      try {
        await persistScans(nextScans);
        _scans = nextScans;
      } catch (saveErr) {
        _scans = nextScans; // Keep visible in current session, warn loudly
        NT.toast("Scan complete, but cloud history save failed: " + (saveErr.message || "network error"), { type: "err" });
      }
      renderScanHistory();
      renderProfileCounts();

      const resultEl = $("scanResult");
      if (resultEl && typeof resultEl.scrollIntoView === "function") {
        resultEl.scrollIntoView({
          behavior: NT.prefersReducedMotion && NT.prefersReducedMotion() ? "auto" : "smooth",
          block: "nearest"
        });
      }
    } catch (err) {
      console.error(err);
      setScanStatus(err && err.message ? err.message : "Analysis failed.", "err");
    } finally {
      setBtnLoading(btn, false);
      const textSpan = $("analyseBtnText");
      if (!textSpan) btn.innerHTML = '<span id="analyseBtnText">Analyze Food Photo</span>';
    }
  }

  function renderScanResult(p) {
    $("scanResult").classList.add("show");
    $("resultName").textContent = p.name || "Dish Analysis";
    $("resultServing").textContent = p.serving || "Estimated serving";
    $("sCal").textContent = String(fmtNum(p.calories, 0) != null ? fmtNum(p.calories, 0) : 0);
    $("sProt").textContent = (fmtNum(p.protein, 0) != null ? fmtNum(p.protein, 0) : 0) + "g";
    $("sCarb").textContent = (fmtNum(p.carbs, 0) != null ? fmtNum(p.carbs, 0) : 0) + "g";
    $("sFat").textContent = (fmtNum(p.fat, 0) != null ? fmtNum(p.fat, 0) : 0) + "g";

    const dets = [
      ["Dietary Fiber", fmtNum(p.fiber, 0) != null ? fmtNum(p.fiber, 0) + "g" : null],
      ["Total Sugars", fmtNum(p.sugar, 0) != null ? fmtNum(p.sugar, 0) + "g" : null],
      ["Saturated Fat", fmtNum(p.saturatedFat, 1) != null ? fmtNum(p.saturatedFat, 1) + "g" : null],
      ["Sodium", fmtNum(p.sodium, 0) != null ? fmtNum(p.sodium, 0) + "mg" : null],
      ["Cholesterol", fmtNum(p.cholesterol, 0) != null ? fmtNum(p.cholesterol, 0) + "mg" : null],
      ["Vitamin C", fmtNum(p.vitaminC, 0) != null ? fmtNum(p.vitaminC, 0) + "mg" : null],
      ["Iron", fmtNum(p.iron, 1) != null ? fmtNum(p.iron, 1) + "mg" : null],
      ["Calcium", fmtNum(p.calcium, 0) != null ? fmtNum(p.calcium, 0) + "mg" : null]
    ];
    $("sDetails").innerHTML = dets
      .filter((d) => d[1] !== null)
      .map((d) => `<div class="detail-row"><span>${esc(d[0])}</span><strong class="num">${esc(d[1])}</strong></div>`)
      .join("");

    const ins = $("sInsight");
    if (p.insight) {
      ins.textContent = "Insight: " + p.insight;
      ins.style.display = "block";
    } else {
      ins.style.display = "none";
    }

    const il = $("sIngList");
    if (Array.isArray(p.ingredients) && p.ingredients.length) {
      il.innerHTML = p.ingredients
        .map((i) => `
          <div class="detail-row" style="align-items:flex-start">
            <div>
              <strong>${esc(i.name || "Ingredient")}</strong>
              ${i.note ? `<div style="font-size:0.76rem;color:var(--text-3)">${esc(i.note)}</div>` : ""}
            </div>
            <span class="num" style="color:var(--text-2);white-space:nowrap">${esc(i.amount || "")}</span>
          </div>`)
        .join("");
    } else {
      il.innerHTML = '<div style="font-size:0.84rem;color:var(--text-3)">No ingredient breakdown available.</div>';
    }

    const thumb = $("resultThumb");
    if (imgB64) {
      thumb.src = "data:" + imgMime + ";base64," + imgB64;
      thumb.style.display = "block";
    } else if (p.thumb) {
      thumb.src = p.thumb;
      thumb.style.display = "block";
    } else {
      thumb.style.display = "none";
    }
    switchScanTab("nutrition");
  }

  async function logScannedMeal() {
    if (!lastScanResult) return;
    const btn = $("logScannedBtn");
    setBtnLoading(btn, true, "Logging...");
    const prevMeals = _meals.slice();
    const meal = {
      id: "scan-" + Date.now(),
      date: TODAY(),
      mealType: selectedScanMealType || "Snack",
      name: lastScanResult.name || "Scanned Meal",
      serving: lastScanResult.serving || "",
      cal: fmtNum(lastScanResult.calories, 0) || 0,
      prot: fmtNum(lastScanResult.protein, 1) || 0,
      carb: fmtNum(lastScanResult.carbs, 1) || 0,
      fat: fmtNum(lastScanResult.fat, 1) || 0
    };
    const nextMeals = prevMeals.slice();
    nextMeals.push(meal);
    try {
      await persistMeals(nextMeals);
      _meals = nextMeals;
      renderStreak();
      renderProfileCounts();
      NT.toast(`Logged to ${meal.mealType}`, { type: "ok" });
      switchTab("today");
    } catch (err) {
      _meals = prevMeals;
      NT.toast("Could not log meal: " + (err.message || "network error"), { type: "err" });
    } finally {
      setBtnLoading(btn, false);
      btn.disabled = !lastScanResult;
    }
  }

  function resetScanner() {
    removeImg();
  }

  function renderScanHistory(forceExpand) {
    const el = $("scanHistoryList");
    const clearBtn = $("clearScansBtn");
    if (clearBtn) clearBtn.disabled = !_scans.length;
    if (!el) return;

    if (!_scans.length) {
      el.innerHTML = '<div style="text-align:center;padding:1rem;color:var(--text-3);font-size:0.84rem">No scans saved yet.</div>';
      return;
    }
    if (forceExpand !== undefined) _scanHistExpanded = forceExpand;
    const INITIAL = 3;
    const showAll = _scanHistExpanded || _scans.length <= INITIAL;
    const visible = showAll ? _scans : _scans.slice(0, INITIAL);

    el.innerHTML =
      visible.map((s, i) => `
        <button class="scan-hist-item" type="button" data-scan-idx="${i}">
          ${s.thumb ? `<img class="scan-hist-thumb" src="${esc(s.thumb)}" width="44" height="44" loading="lazy" decoding="async" alt=""/>` : '<div class="scan-hist-thumb" aria-hidden="true"></div>'}
          <div style="flex:1;min-width:0">
            <div style="font-size:0.88rem;font-weight:700;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(s.name)}</div>
            <div style="font-size:0.74rem;color:var(--text-3)">${s.ts ? esc(new Date(s.ts).toLocaleString()) : ""}</div>
          </div>
          <div class="num" style="font-weight:700;color:var(--accent);white-space:nowrap">${Math.round(Number(s.calories) || 0)} kcal</div>
        </button>`).join("") +
      (_scans.length > INITIAL
        ? `<button class="btn btn-outline btn-sm" type="button" data-scan-toggle="${showAll ? "collapse" : "expand"}" style="width:100%">${showAll ? "Show Less" : `Show All ${_scans.length} Scans`}</button>`
        : "");
  }

  function loadScan(idx) {
    const s = _scans[idx];
    if (!s) return;
    lastScanResult = s;
    imgB64 = null;
    $("logScannedBtn").disabled = false;
    if (s.thumb) {
      showPreviewMedia(s.thumb);
    }
    renderScanResult(s);
    const resultEl = $("scanResult");
    if (resultEl && typeof resultEl.scrollIntoView === "function") {
      resultEl.scrollIntoView({
        behavior: NT.prefersReducedMotion && NT.prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest"
      });
    }
  }

  function askClearScanHistory() {
    if (!_scans.length) return;
    $("clearScansWrap").innerHTML = `
      <span style="display:inline-flex;gap:0.45rem;align-items:center">
        <button class="btn btn-danger-solid btn-sm" type="button" id="confirmClearScansBtn">Confirm Clear</button>
        <button class="btn btn-outline btn-sm" type="button" id="cancelClearScansBtn">Cancel</button>
      </span>`;
  }

  function resetClearScansBtn() {
    $("clearScansWrap").innerHTML = `<button class="btn btn-danger btn-sm" id="clearScansBtn" type="button"${_scans.length ? "" : " disabled"}>Clear All</button>`;
  }

  async function clearScanHistory() {
    const prevScans = _scans.slice();
    try {
      await persistScans([]);
      _scans = [];
      resetClearScansBtn();
      renderScanHistory();
      renderProfileCounts();
      NT.toast("Scan history cleared", { type: "ok" });
    } catch (err) {
      _scans = prevScans;
      resetClearScansBtn();
      NT.toast("Could not clear scans: " + (err.message || "network error"), { type: "err" });
    }
  }

  /* ------------------------------------------------------------------------
     Profile Tab: Macros, Hydration, Metric/Imperial BMI, Logout
     ------------------------------------------------------------------------ */

  function renderProfile() {
    renderProfileCounts();
    $("goalCalInput").value = String(getGoal());
    $("goalProtInput").value = String(getProt());
    $("goalCarbInput").value = String(getCarb());
    $("goalFatInput").value = String(getFat());
    $("profileWaterLitres").value = String(round(getWaterGoalLitres(), 2));
    $("profileWaterGlasses").textContent = String(getWaterGoalGlasses());
    setError("macroGoalsError", "");
    setError("waterGoalError", "");
    syncWaterSizeChips();

    const sum = $("profPlanSummary");
    const tags = $("profBlueprintTags");
    if (_onboarding) {
      const dietTxt = _onboarding.dietType === "non-veg"
        ? `Non-Veg (${_onboarding.nonVegFrequency} d/wk)`
        : cap(_onboarding.dietType || "");
      const rawPace = Number(_onboarding.weeklyPaceKg) || 0;
      const paceVal = isImp() ? round(rawPace * 2.20462, 1) : round(rawPace, 2);
      const paceUnit = isImp() ? "lbs/wk" : "kg/wk";
      sum.textContent = `Goal: ${cap(_onboarding.goalType || "cut")} · Weekly pace ${paceVal > 0 ? "+" : ""}${paceVal} ${paceUnit}`;
      tags.innerHTML = [
        _onboarding.experienceLevel ? `Level: ${cap(_onboarding.experienceLevel)}` : null,
        _onboarding.age ? `Age ${_onboarding.age}` : null,
        fmtH(_onboarding.heightCm),
        `${fmtW(_onboarding.weightKg)} → ${fmtW(_onboarding.targetWeightKg)}`,
        dietTxt,
        `Activity: ${cap(_onboarding.activityLevel || "moderate")}`
      ]
        .filter(Boolean)
        .map((t) => `<span class="course-stamp course-lunch">${esc(t)}</span>`)
        .join("");
    } else {
      sum.textContent = "Not calibrated yet — run the interactive setup to personalize your targets";
      tags.innerHTML = "";
    }

    syncBmiUnitUI(bmiUnit, true);
    calcBMI();
  }

  async function saveMacroGoals(e) {
    if (e) e.preventDefault();
    setError("macroGoalsError", "");
    const cal = parseInt($("goalCalInput").value, 10);
    const prot = parseInt($("goalProtInput").value, 10);
    const carb = parseInt($("goalCarbInput").value, 10);
    const fat = parseInt($("goalFatInput").value, 10);

    if (!Number.isFinite(cal) || cal < 500 || cal > 15000) {
      setError("macroGoalsError", "Calories must be between 500 and 15,000 kcal.");
      return;
    }
    if (!Number.isFinite(prot) || prot < 10 || prot > 1000) {
      setError("macroGoalsError", "Protein must be between 10 and 1,000 g.");
      return;
    }
    if (!Number.isFinite(carb) || carb < 0 || carb > 2000) {
      setError("macroGoalsError", "Carbs must be between 0 and 2,000 g.");
      return;
    }
    if (!Number.isFinite(fat) || fat < 0 || fat > 1000) {
      setError("macroGoalsError", "Fat must be between 0 and 1,000 g.");
      return;
    }

    const btn = $("saveMacroBtn");
    setBtnLoading(btn, true, "Saving...");
    const prevGoals = Object.assign({}, _goals);
    const nextGoals = { cal: cal, prot: prot, carb: carb, fat: fat };
    try {
      await persistGoals(nextGoals);
      _goals = nextGoals;
      NT.toast("Nutrition targets saved", { type: "ok" });
    } catch (err) {
      _goals = prevGoals;
      setError("macroGoalsError", "Could not save targets: " + (err.message || "network error"));
    } finally {
      setBtnLoading(btn, false);
    }
  }

  function profileAdjustGlasses(delta) {
    setError("waterGoalError", "");
    const pgl = $("profileWaterGlasses");
    const pli = $("profileWaterLitres");
    const glassMl = getWaterGlassMl();
    const maxServ = maxServingsForMl(glassMl);
    const current = parseInt(pgl.textContent, 10) || getWaterGoalGlasses();
    const nextGlasses = clamp(current + delta, 1, maxServ);
    const nextL = Math.min(MAX_WATER_LITRES, round((nextGlasses * glassMl) / 1000, 2));
    pgl.textContent = String(nextGlasses);
    pli.value = String(nextL);
  }

  function syncProfileWaterLitres() {
    const pli = $("profileWaterLitres");
    const pgl = $("profileWaterGlasses");
    const raw = parseFloat(pli.value);
    if (!Number.isFinite(raw)) {
      setError("waterGoalError", "");
      return;
    }
    if (raw > MAX_WATER_LITRES) {
      setError("waterGoalError", "Maximum daily water limit is 20 L.");
    } else if (raw < 0.5) {
      setError("waterGoalError", "Minimum daily water goal is 0.5 L.");
    } else {
      setError("waterGoalError", "");
    }
    const clamped = clamp(raw, 0.5, MAX_WATER_LITRES);
    const glassMl = getWaterGlassMl();
    pgl.textContent = String(clamp(Math.round((clamped * 1000) / glassMl), 1, maxServingsForMl(glassMl)));
  }

  async function saveWaterGoal(e) {
    if (e) e.preventDefault();
    const pli = $("profileWaterLitres");
    const pgl = $("profileWaterGlasses");
    const glassMl = getWaterGlassMl();
    let raw = parseFloat(pli.value);
    if (!Number.isFinite(raw)) {
      setError("waterGoalError", "Enter a valid water goal between 0.5 and 20 L.");
      return;
    }
    let clampedNote = "";
    if (raw > MAX_WATER_LITRES) {
      raw = MAX_WATER_LITRES;
      clampedNote = " (capped at 20L max)";
    } else if (raw < 0.5) {
      raw = 0.5;
      clampedNote = " (raised to 0.5L min)";
    }
    const litres = round(clamp(raw, 0.5, MAX_WATER_LITRES), 2);
    const glasses = clamp(Math.round((litres * 1000) / glassMl), 1, maxServingsForMl(glassMl));
    setError("waterGoalError", "");

    const btn = $("saveWaterBtn");
    setBtnLoading(btn, true, "Saving...");
    const prevGlassMl = _waterGlassMl;
    const prevLitres = _waterGoalLitres;
    const prevGlasses = _waterGoalGlasses;
    const prevCount = _todayWaterCount;
    const prevMap = Object.assign({}, _waterByDate);

    const nextCount = Math.min(_todayWaterCount, glasses);
    writeWaterLocal(glasses, litres, glassMl, nextCount);
    _waterByDate[TODAY()] = nextCount;
    pli.value = String(litres);
    pgl.textContent = String(glasses);

    try {
      await persistWater(TODAY(), nextCount);
      NT.toast(`Water target saved: ${glasses} × ${fmtGlassMl(glassMl)} (${fmtLitres(litres)})${clampedNote}`, { type: "ok" });
    } catch (err) {
      _waterByDate = prevMap;
      writeWaterLocal(prevGlasses, prevLitres, prevGlassMl, prevCount);
      pli.value = String(round(prevLitres, 2));
      pgl.textContent = String(prevGlasses);
      setError("waterGoalError", "Could not save water target: " + (err.message || "network error"));
    } finally {
      setBtnLoading(btn, false);
    }
  }

  function syncBmiUnitUI(unit, populateIfEmpty) {
    bmiUnit = unit === "imperial" ? "imperial" : "metric";
    document.querySelectorAll("#bmiUnitToggle [data-bmi-unit]").forEach((btn) => {
      const active = btn.dataset.bmiUnit === bmiUnit;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    $("bmiMetricFields").style.display = bmiUnit === "metric" ? "grid" : "none";
    $("bmiImperialFields").style.display = bmiUnit === "imperial" ? "grid" : "none";

    if (populateIfEmpty && _onboarding) {
      if (bmiUnit === "metric") {
        if (!$("bmiHeightCm").value && _onboarding.heightCm) $("bmiHeightCm").value = String(Math.round(_onboarding.heightCm));
        if (!$("bmiWeightKg").value && _onboarding.weightKg) $("bmiWeightKg").value = String(round(_onboarding.weightKg, 1));
      } else {
        if (!$("bmiHeightFt").value && _onboarding.heightCm) {
          const totalIn = Math.round(_onboarding.heightCm / 2.54);
          $("bmiHeightFt").value = String(Math.floor(totalIn / 12));
          $("bmiHeightIn").value = String(totalIn % 12);
        }
        if (!$("bmiWeightLbs").value && _onboarding.weightKg) {
          $("bmiWeightLbs").value = String(round(_onboarding.weightKg * 2.20462, 1));
        }
      }
    }
  }

  function switchBmiUnit(nextUnit) {
    if (nextUnit === bmiUnit) return;
    // Convert currently entered values across unit systems cleanly
    if (nextUnit === "imperial") {
      const cm = parseFloat($("bmiHeightCm").value);
      const kg = parseFloat($("bmiWeightKg").value);
      if (Number.isFinite(cm) && cm > 0) {
        const totalIn = Math.round(cm / 2.54);
        $("bmiHeightFt").value = String(Math.floor(totalIn / 12));
        $("bmiHeightIn").value = String(totalIn % 12);
      }
      if (Number.isFinite(kg) && kg > 0) {
        $("bmiWeightLbs").value = String(round(kg * 2.20462, 1));
      }
    } else {
      const ft = parseFloat($("bmiHeightFt").value);
      const inch = parseFloat($("bmiHeightIn").value) || 0;
      const lbs = parseFloat($("bmiWeightLbs").value);
      if (Number.isFinite(ft) && ft > 0) {
        $("bmiHeightCm").value = String(Math.round((ft * 12 + inch) * 2.54));
      }
      if (Number.isFinite(lbs) && lbs > 0) {
        $("bmiWeightKg").value = String(round(lbs / 2.20462, 1));
      }
    }
    syncBmiUnitUI(nextUnit, false);
    calcBMI();
  }

  function calcBMI() {
    const res = $("bmiResult");
    let hCm = NaN;
    let wKg = NaN;
    let anyInput = false;

    if (bmiUnit === "imperial") {
      const ftRaw = $("bmiHeightFt").value;
      const inRaw = $("bmiHeightIn").value;
      const lbRaw = $("bmiWeightLbs").value;
      anyInput = Boolean(ftRaw || inRaw || lbRaw);
      const ft = parseFloat(ftRaw);
      const inch = inRaw === "" ? 0 : parseFloat(inRaw);
      const lbs = parseFloat(lbRaw);
      if (anyInput) {
        if (!Number.isFinite(ft) || !Number.isFinite(inch) || inch < 0 || inch >= 12 || !Number.isFinite(lbs)) {
          res.style.display = "none";
          setError("bmiError", "Enter valid height (ft + 0–11 in) and weight (lbs).");
          return;
        }
        hCm = (ft * 12 + inch) * 2.54;
        wKg = lbs / 2.20462;
      }
    } else {
      const cmRaw = $("bmiHeightCm").value;
      const kgRaw = $("bmiWeightKg").value;
      anyInput = Boolean(cmRaw || kgRaw);
      hCm = parseFloat(cmRaw);
      wKg = parseFloat(kgRaw);
    }

    if (!anyInput) {
      res.style.display = "none";
      setError("bmiError", "");
      return;
    }

    if (!Number.isFinite(hCm) || !Number.isFinite(wKg) || hCm < 50 || hCm > 250 || wKg < 10 || wKg > 500) {
      res.style.display = "none";
      setError(
        "bmiError",
        bmiUnit === "imperial"
          ? "Height must be roughly 1 ft 8 in – 8 ft 2 in and weight 22–1,100 lbs."
          : "Height must be between 50–250 cm and weight between 10–500 kg."
      );
      return;
    }

    setError("bmiError", "");
    const bmi = wKg / Math.pow(hCm / 100, 2);
    const r = round(bmi, 1);
    let cat, color, ratio;
    if (bmi < 18.5) { cat = "Underweight"; color = "var(--amber)"; ratio = clamp(bmi / 40, 0.08, 1); }
    else if (bmi < 25) { cat = "Healthy Weight"; color = "var(--green)"; ratio = clamp(bmi / 40, 0.08, 1); }
    else if (bmi < 30) { cat = "Overweight"; color = "var(--amber)"; ratio = clamp(bmi / 40, 0.08, 1); }
    else { cat = "Obese"; color = "var(--red)"; ratio = clamp(bmi / 40, 0.08, 0.98); }

    $("bmiVal").textContent = String(r);
    $("bmiVal").style.color = color;
    $("bmiCategory").textContent = cat;
    $("bmiCategory").style.color = color;
    const fill = $("bmiBarFill");
    fill.style.setProperty("--progress", ratio.toFixed(4));
    fill.style.backgroundColor = color;
    res.style.display = "block";
  }

  /* ------------------------------------------------------------------------
     Logout (Clears ALL nt_* keys from localStorage & sessionStorage)
     ------------------------------------------------------------------------ */

  function askLogout() {
    $("logoutWrap").innerHTML = `
      <button class="btn btn-danger-solid" type="button" id="confirmLogoutBtn" style="flex:1">Confirm Sign Out</button>
      <button class="btn btn-outline" type="button" id="cancelLogoutBtn">Cancel</button>`;
  }

  function resetLogoutBtn() {
    $("logoutWrap").innerHTML = `<button id="logoutBtn" class="btn btn-danger" type="button" style="width:100%">Sign Out of NutriTrac</button>`;
  }

  function clearAllNtKeys(store) {
    try {
      const toRemove = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && (k.startsWith("nt_water_") || k === "nt_onboarding_draft" || k === "nt_disc_dismissed")) {
          toRemove.push(k);
        }
      }
      toRemove.forEach((k) => store.removeItem(k));
    } catch (_) {}
  }

  async function doLogout() {
    stopCam();
    if (!isDemoMode) {
      clearAllNtKeys(localStorage);
      clearAllNtKeys(sessionStorage);
      if (window.ntAuth) {
        await window.ntAuth.signOut();
      }
    }
    window.location.href = "index.html";
  }

  /* ------------------------------------------------------------------------
     Event Wiring (zero inline handlers)
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Topbar & navigation
    $("themeBtn").addEventListener("click", handleToggleTheme);
    $("profThemeBtn").addEventListener("click", handleToggleTheme);
    $("headerAvatar").addEventListener("click", () => switchTab("profile"));
    $("railLogMealBtn").addEventListener("click", () => openLogModal(null));
    $("mobileLogMealBtn").addEventListener("click", () => openLogModal(null));
    $("mobileScanBtn").addEventListener("click", () => switchTab("scanner"));
    $("desktopScanBtn").addEventListener("click", () => switchTab("scanner"));
    $("dismissDisclaimerBtn").addEventListener("click", dismissDisclaimer);
    $("retryLoadBtn").addEventListener("click", () => {
      if (_authUser) loginSuccess(_authUser);
    });

    document.querySelectorAll("[data-nav-tab]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.navTab));
    });

    // Water controls
    $("waterSubBtn").addEventListener("click", () => adjustWater(-1));
    $("waterAddBtn").addEventListener("click", () => adjustWater(1));
    $("waterResetBtn").addEventListener("click", resetWater);
    $("waterGlasses").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-water-slot]");
      if (btn) handleWaterSlotClick(parseInt(btn.dataset.waterSlot, 10));
    });

    // Delegated clicks inside Today & History (meals, empty states, pace pill)
    $("appBody").addEventListener("click", (e) => {
      const editBtn = e.target.closest("[data-meal-edit]");
      if (editBtn) { openLogModal(editBtn.dataset.mealEdit); return; }

      const delBtn = e.target.closest("[data-meal-delete]");
      if (delBtn) { deleteMeal(delBtn.dataset.mealDelete); return; }

      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        const act = actionBtn.dataset.action;
        if (act === "open-log") openLogModal(null);
        else if (act === "go-scanner") switchTab("scanner");
        else if (act === "go-stats") switchTab("stats");
        else if (act === "clear-filters") clearHistoryFilters();
        return;
      }

      if (e.target.id === "logoutBtn") askLogout();
      else if (e.target.id === "confirmLogoutBtn") doLogout();
      else if (e.target.id === "cancelLogoutBtn") resetLogoutBtn();
      else if (e.target.id === "clearScansBtn") askClearScanHistory();
      else if (e.target.id === "confirmClearScansBtn") clearScanHistory();
      else if (e.target.id === "cancelClearScansBtn") resetClearScansBtn();
    });

    // History filter controls (debounced search)
    const debouncedHistory = typeof NT.debounce === "function" ? NT.debounce(renderHistory, 120) : renderHistory;
    $("historySearch").addEventListener("input", debouncedHistory);
    $("historyTypeChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter-type]");
      if (btn) setHistoryFilter(btn.dataset.filterType);
    });

    // Scanner drop-zone, keyboard activation, drag & drop
    const zone = $("uploadZone");
    zone.addEventListener("click", (e) => {
      if (e.target.closest("#removeBtn")) return;
      if (imgB64 || camStream || $("previewImg").classList.contains("show")) return;
      $("fileInput").click();
    });
    zone.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !imgB64 && !camStream && !$("previewImg").classList.contains("show")) {
        e.preventDefault();
        $("fileInput").click();
      }
    });
    ["dragenter", "dragover"].forEach((evName) => {
      zone.addEventListener(evName, (e) => {
        e.preventDefault();
        zone.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach((evName) => {
      zone.addEventListener(evName, (e) => {
        e.preventDefault();
        zone.classList.remove("is-dragover");
      });
    });
    zone.addEventListener("drop", (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) processImageFile(file);
    });

    $("fileInput").addEventListener("change", handleFileInput);
    $("removeBtn").addEventListener("click", removeImg);
    $("camBtn").addEventListener("click", toggleCam);
    $("uploadBtn").addEventListener("click", () => $("fileInput").click());
    $("captureBtn").addEventListener("click", capturePhoto);
    $("analyseBtn").addEventListener("click", runAnalysis);
    $("logScannedBtn").addEventListener("click", logScannedMeal);
    $("resetScannerBtn").addEventListener("click", resetScanner);

    document.querySelectorAll("[data-hint]").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("hintInput").value = btn.dataset.hint;
        $("hintInput").focus();
      });
    });

    // Scanner ARIA tabs + arrow-key nav
    const scanTablist = document.querySelector(".scan-tabs");
    scanTablist.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-scan-tab]");
      if (tab) switchScanTab(tab.dataset.scanTab);
    });
    scanTablist.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const next = e.target.id === "stNutr" ? "ingredients" : "nutrition";
        switchScanTab(next);
        $(next === "nutrition" ? "stNutr" : "stIng").focus();
      }
    });

    $("scanMealSlotRow").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-scan-slot]");
      if (btn) selectScanType(btn.dataset.scanSlot);
    });

    $("scanHistoryList").addEventListener("click", (e) => {
      const item = e.target.closest("[data-scan-idx]");
      if (item) {
        loadScan(parseInt(item.dataset.scanIdx, 10));
        return;
      }
      const toggle = e.target.closest("[data-scan-toggle]");
      if (toggle) {
        renderScanHistory(toggle.dataset.scanToggle === "expand");
      }
    });

    // Profile forms & controls
    $("rerunSetupBtn").addEventListener("click", openEditOnboarding);
    $("macroGoalsForm").addEventListener("submit", saveMacroGoals);
    $("waterGoalForm").addEventListener("submit", saveWaterGoal);
    $("profileWaterLitres").addEventListener("input", syncProfileWaterLitres);
    $("profWaterMinusBtn").addEventListener("click", () => profileAdjustGlasses(-1));
    $("profWaterPlusBtn").addEventListener("click", () => profileAdjustGlasses(1));
    $("profWaterSizeChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-gml]");
      if (btn) setWaterGlassMl(parseInt(btn.dataset.gml, 10));
    });

    $("bmiUnitToggle").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-bmi-unit]");
      if (btn) switchBmiUnit(btn.dataset.bmiUnit);
    });
    ["bmiHeightCm", "bmiWeightKg", "bmiHeightFt", "bmiHeightIn", "bmiWeightLbs"].forEach((id) => {
      $(id).addEventListener("input", calcBMI);
    });

    // Modals
    $("closeLogModalBtn").addEventListener("click", closeLogModal);
    $("logMealForm").addEventListener("submit", saveLoggedMeal);
    $("modalTypeRow").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-meal-type]");
      if (btn) setModalTypeChip(btn.dataset.mealType);
    });

    $("closeWeightModalBtn").addEventListener("click", closeWeightModal);
    $("weightForm").addEventListener("submit", saveWeightEntry);
    $("wtDateInput").addEventListener("change", updateWeightOverwriteHint);
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  hydrateStaticIcons();
  initTheme();
  bindEvents();

  if (isDemoMode) {
    initDemoData();
  } else if (window.ntAuth) {
    showWorkspaceLoading(true);
    window.ntAuth.onAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        await loginSuccess(firebaseUser);
      } else {
        window.location.href = "index.html?auth=login";
      }
    });
  } else {
    window.location.href = "index.html?auth=login";
  }
})();
