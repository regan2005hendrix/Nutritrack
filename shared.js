/* NutriTrac Shared Utilities — window.NT
   Zero dependencies; safe to load before or after firebase-init.js. */
(function () {
  "use strict";

  const THEME_KEYS = ["nutritrac_theme", "nourish_theme"];
  const THEME_COLORS = { light: "#F4F5F2", dark: "#000000" };
  const FOCUSABLE_SELECTOR = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
  ].join(",");

  // Preserve references to firebase-init.js globals if already loaded
  const extLocalToday = typeof window.ntLocalToday === "function" ? window.ntLocalToday : null;
  const extEscapeHtml = typeof window.ntEscapeHtml === "function" ? window.ntEscapeHtml : null;
  const extGetTheme = typeof window.ntGetTheme === "function" ? window.ntGetTheme : null;
  const extSaveTheme = typeof window.ntSaveTheme === "function" ? window.ntSaveTheme : null;

  /* ------------------------------------------------------------------------
     String & Number Helpers
     ------------------------------------------------------------------------ */

  function escapeHtml(str) {
    if (extEscapeHtml) return extEscapeHtml(str);
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clamp(v, min, max) {
    const n = Number(v);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function round(v, d) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    const dec = typeof d === "number" && d > 0 ? Math.floor(d) : 0;
    const factor = Math.pow(10, dec);
    const out = Math.round((n + Number.EPSILON) * factor) / factor;
    return Object.is(out, -0) ? 0 : out;
  }

  function cap(s) {
    const str = String(s == null ? "" : s);
    return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
  }

  /* ------------------------------------------------------------------------
     Local Calendar Date Helpers (timezone-safe YYYY-MM-DD keys)
     ------------------------------------------------------------------------ */

  function isLeapYear(year) {
    const y = Number(year);
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function daysInMonth(year, month0) {
    const y = Number(year);
    const m = Number(month0);
    if (!Number.isFinite(y) || !Number.isFinite(m)) return 30;
    // Normalize month0 overflow just like JS Date
    const d = new Date(y, m + 1, 0);
    return d.getDate();
  }

  function dateKey(date) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return localToday();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function localToday() {
    if (extLocalToday) return extLocalToday();
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }

  function parseDateKey(str) {
    if (typeof str !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str.trim());
    if (!match) return null;
    const y = Number(match[1]);
    const m = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (m < 0 || m > 11 || day < 1 || day > daysInMonth(y, m)) return null;
    const d = new Date(y, m, day);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function addDays(str, delta) {
    const base = parseDateKey(str) || new Date();
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + (Number(delta) || 0));
    return dateKey(d);
  }

  function startOfIsoWeek(key) {
    const d = parseDateKey(key) || new Date();
    // JS getDay(): Sun=0, Mon=1..Sat=6 -> offset back to Monday
    const offset = (d.getDay() + 6) % 7;
    return dateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - offset));
  }

  /* ------------------------------------------------------------------------
     Units & Consistent Formatting
     ------------------------------------------------------------------------ */

  function kgToLbs(kg) {
    return (Number(kg) || 0) * 2.20462;
  }

  function lbsToKg(lbs) {
    return (Number(lbs) || 0) / 2.20462;
  }

  function formatWeight(kg, unit) {
    const val = Number(kg);
    if (!Number.isFinite(val)) return unit === "imperial" ? "-- lbs" : "-- kg";
    if (unit === "imperial") {
      return round(kgToLbs(val), 0) + " lbs";
    }
    return round(val, 1) + " kg";
  }

  function formatHeight(cm, unit) {
    const val = Number(cm);
    if (!Number.isFinite(val)) return unit === "imperial" ? "-- ft -- in" : "-- cm";
    if (unit === "imperial") {
      const totalIn = Math.round(val / 2.54);
      const ft = Math.floor(totalIn / 12);
      const inch = totalIn % 12;
      return ft + " ft " + inch + " in";
    }
    return Math.round(val) + " cm";
  }

  function fmtGlassMl(ml) {
    const val = Math.round(Number(ml) || 0);
    if (val >= 1000 && val % 250 === 0) {
      return fmtLitres(val / 1000);
    }
    return val + "ml";
  }

  // Consistent precision: 1.25 -> "1.25L", 1.5 -> "1.5L", 2 -> "2L"
  function fmtLitres(l) {
    const val = Number(l);
    if (!Number.isFinite(val) || val <= 0) return "0L";
    const r = round(val, 2);
    return String(r) + "L";
  }

  /* ------------------------------------------------------------------------
     Theme Management
     ------------------------------------------------------------------------ */

  function normalizeTheme(t) {
    return t === "dark" ? "dark" : "light";
  }

  function getTheme() {
    if (extGetTheme) return normalizeTheme(extGetTheme());
    try {
      for (let i = 0; i < THEME_KEYS.length; i++) {
        const val = localStorage.getItem(THEME_KEYS[i]);
        if (val === "dark" || val === "light") return val;
      }
    } catch (_) {
      // Storage unavailable (private browsing / sandboxed context)
    }
    return "light";
  }

  function saveTheme(t) {
    const theme = normalizeTheme(t);
    if (extSaveTheme) {
      try { extSaveTheme(theme); } catch (_) {}
      return theme;
    }
    try {
      THEME_KEYS.forEach((k) => localStorage.setItem(k, theme));
    } catch (_) {}
    return theme;
  }

  function applyTheme(t) {
    const theme = normalizeTheme(t == null ? getTheme() : t);
    if (typeof document !== "undefined" && document.documentElement) {
      document.documentElement.setAttribute("data-theme", theme);
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta && document.head) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        document.head.appendChild(meta);
      }
      if (meta) meta.setAttribute("content", THEME_COLORS[theme]);
    }
    return theme;
  }

  function toggleTheme() {
    const next = getTheme() === "dark" ? "light" : "dark";
    saveTheme(next);
    return applyTheme(next);
  }

  /* ------------------------------------------------------------------------
     Motion, Scroll & Timing
     ------------------------------------------------------------------------ */

  function prefersReducedMotion() {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return false;
    }
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function scrollToTop(el, instant) {
    const behavior = instant || prefersReducedMotion() ? "auto" : "smooth";
    const target = el || window;
    if (typeof target.scrollTo === "function") {
      target.scrollTo({ top: 0, behavior: behavior });
    } else if ("scrollTop" in target) {
      target.scrollTop = 0;
    }
  }

  function debounce(fn, wait) {
    const delay = typeof wait === "number" ? wait : 150;
    let timer = null;
    function debounced() {
      const args = arguments;
      const ctx = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, delay);
    }
    debounced.cancel = function () {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
    return debounced;
  }

  /* ------------------------------------------------------------------------
     Toast Notifications (Singleton region, Undo action, hover/focus pause)
     ------------------------------------------------------------------------ */

  let toastRegionEl = null;

  function ensureToastRegion() {
    if (toastRegionEl && toastRegionEl.isConnected) return toastRegionEl;
    let existing = document.getElementById("ntToastRegion");
    if (!existing) {
      existing = document.createElement("div");
      existing.id = "ntToastRegion";
      existing.className = "toast-region";
      existing.setAttribute("aria-live", "polite");
      existing.setAttribute("aria-relevant", "additions text");
      document.body.appendChild(existing);
    }
    toastRegionEl = existing;
    return existing;
  }

  function toast(message, options) {
    if (typeof document === "undefined" || !document.body) return null;
    const opts = typeof options === "string" ? { type: options } : options || {};
    const type = opts.type === "ok" || opts.type === "err" ? opts.type : "info";
    const hasAction = Boolean(opts.actionLabel && typeof opts.onAction === "function");
    const duration =
      typeof opts.duration === "number"
        ? opts.duration
        : hasAction || type === "err"
          ? 5500
          : 3200;

    const region = ensureToastRegion();
    // Keep at most 2 visible toasts so mobile viewports stay clear
    while (region.children.length >= 2) {
      region.removeChild(region.firstElementChild);
    }

    const el = document.createElement("div");
    el.className = "toast" + (type === "ok" ? " toast-ok" : type === "err" ? " toast-err" : "");
    el.setAttribute("role", type === "err" ? "alert" : "status");
    el.setAttribute("aria-live", type === "err" ? "assertive" : "polite");

    const msgSpan = document.createElement("span");
    msgSpan.className = "toast-msg";
    msgSpan.textContent = String(message == null ? "" : message);
    el.appendChild(msgSpan);

    let dismissed = false;
    let timer = null;
    let remaining = duration;
    let startedAt = Date.now();
    let paused = false;

    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      if (timer) clearTimeout(timer);
      if (el.parentNode) el.parentNode.removeChild(el);
    }

    function startTimer() {
      if (dismissed || duration <= 0 || paused) return;
      startedAt = Date.now();
      timer = setTimeout(dismiss, Math.max(250, remaining));
    }

    function pauseTimer() {
      if (paused || dismissed || duration <= 0) return;
      paused = true;
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      remaining = Math.max(600, remaining - (Date.now() - startedAt));
    }

    function resumeTimer() {
      if (!paused || dismissed) return;
      paused = false;
      startTimer();
    }

    if (hasAction) {
      let actionUsed = false;
      const actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "toast-action";
      actionBtn.textContent = String(opts.actionLabel);
      actionBtn.addEventListener("click", function () {
        if (actionUsed) return;
        actionUsed = true;
        dismiss();
        opts.onAction();
      });
      el.appendChild(actionBtn);
    }

    el.addEventListener("mouseenter", pauseTimer);
    el.addEventListener("mouseleave", resumeTimer);
    el.addEventListener("focusin", pauseTimer);
    el.addEventListener("focusout", resumeTimer);

    region.appendChild(el);
    startTimer();

    return { dismiss: dismiss, element: el };
  }

  /* ------------------------------------------------------------------------
     Focus-Trap Modal Manager (stack-safe, inert background, Escape/backdrop)
     ------------------------------------------------------------------------ */

  const modalStack = [];
  let inertRecords = [];
  let savedBodyOverflow = "";
  let keyListenerBound = false;

  function resolveEl(ref) {
    if (!ref) return null;
    return typeof ref === "string" ? document.getElementById(ref) || document.querySelector(ref) : ref;
  }

  function getFocusable(container) {
    if (!container) return [];
    return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(function (node) {
      return !node.disabled && node.getAttribute("aria-hidden") !== "true" && node.offsetParent !== null;
    });
  }

  function applyBackgroundInert(activeBackdrop) {
    if (inertRecords.length) return;
    const candidates = document.querySelectorAll(".app-shell, #appShell, #landingPage, #signInPage");
    const seen = new Set();
    candidates.forEach(function (node) {
      if (!node || seen.has(node) || node.contains(activeBackdrop) || node === activeBackdrop) return;
      seen.add(node);
      inertRecords.push({
        el: node,
        hadInert: node.hasAttribute("inert"),
        prevAriaHidden: node.getAttribute("aria-hidden")
      });
      node.setAttribute("inert", "");
      node.setAttribute("aria-hidden", "true");
    });
  }

  function restoreBackgroundInert() {
    inertRecords.forEach(function (rec) {
      if (!rec.hadInert) rec.el.removeAttribute("inert");
      if (rec.prevAriaHidden === null) rec.el.removeAttribute("aria-hidden");
      else rec.el.setAttribute("aria-hidden", rec.prevAriaHidden);
    });
    inertRecords = [];
  }

  function onModalKeyDown(e) {
    if (!modalStack.length) return;
    const top = modalStack[modalStack.length - 1];

    if (e.key === "Escape") {
      e.preventDefault();
      modal.close(top.backdrop);
      return;
    }

    if (e.key === "Tab") {
      const sheet = top.sheet;
      const focusables = getFocusable(sheet);
      if (!focusables.length) {
        e.preventDefault();
        if (typeof sheet.focus === "function") sheet.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !sheet.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !sheet.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function bindGlobalKeyListener() {
    if (keyListenerBound) return;
    document.addEventListener("keydown", onModalKeyDown);
    keyListenerBound = true;
  }

  function unbindGlobalKeyListener() {
    if (!keyListenerBound || modalStack.length) return;
    document.removeEventListener("keydown", onModalKeyDown);
    keyListenerBound = false;
  }

  const modal = {
    open: function (backdropRef, opts) {
      const backdrop = resolveEl(backdropRef);
      if (!backdrop) return null;
      const options = opts || {};
      const sheet = backdrop.querySelector(".modal-sheet") || backdrop;

      // Avoid duplicating the same modal on the stack
      const existingIdx = modalStack.findIndex(function (m) { return m.backdrop === backdrop; });
      if (existingIdx !== -1) modalStack.splice(existingIdx, 1);

      const opener = document.activeElement && document.activeElement !== document.body
        ? document.activeElement
        : null;

      if (modalStack.length === 0) {
        savedBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        applyBackgroundInert(backdrop);
        bindGlobalKeyListener();
      }

      if (!sheet.hasAttribute("tabindex")) {
        sheet.setAttribute("tabindex", "-1");
      }

      let pointerDownOnBackdrop = false;
      function onPointerDown(e) {
        pointerDownOnBackdrop = e.target === backdrop;
      }
      function onClick(e) {
        if (e.target === backdrop && pointerDownOnBackdrop && options.dismissOnBackdrop !== false) {
          modal.close(backdrop);
        }
        pointerDownOnBackdrop = false;
      }

      backdrop.addEventListener("mousedown", onPointerDown);
      backdrop.addEventListener("click", onClick);

      const entry = {
        backdrop: backdrop,
        sheet: sheet,
        opener: opener,
        onClose: typeof options.onClose === "function" ? options.onClose : null,
        cleanup: function () {
          backdrop.removeEventListener("mousedown", onPointerDown);
          backdrop.removeEventListener("click", onClick);
        }
      };

      modalStack.push(entry);
      backdrop.classList.add("open");
      backdrop.setAttribute("aria-hidden", "false");

      // Move focus into the modal cleanly
      requestAnimationFrame(function () {
        if (modalStack[modalStack.length - 1] !== entry) return;
        const requested = resolveEl(options.initialFocus);
        if (requested && typeof requested.focus === "function") {
          requested.focus();
          return;
        }
        const focusables = getFocusable(sheet);
        if (focusables.length) focusables[0].focus();
        else if (typeof sheet.focus === "function") sheet.focus();
      });

      return entry;
    },

    close: function (backdropRef) {
      if (!modalStack.length) return;
      let idx = modalStack.length - 1;
      if (backdropRef) {
        const target = resolveEl(backdropRef);
        idx = modalStack.findIndex(function (m) { return m.backdrop === target; });
        if (idx === -1) return;
      }

      const entry = modalStack.splice(idx, 1)[0];
      entry.cleanup();
      entry.backdrop.classList.remove("open");
      entry.backdrop.setAttribute("aria-hidden", "true");

      if (modalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow;
        restoreBackgroundInert();
        unbindGlobalKeyListener();
      }

      if (entry.onClose) {
        try { entry.onClose(); } catch (_) {}
      }

      if (entry.opener && entry.opener.isConnected && typeof entry.opener.focus === "function") {
        try { entry.opener.focus(); } catch (_) {}
      }
    },

    closeAll: function () {
      while (modalStack.length) {
        modal.close(modalStack[modalStack.length - 1].backdrop);
      }
    },

    isOpen: function (backdropRef) {
      if (!backdropRef) return modalStack.length > 0;
      const target = resolveEl(backdropRef);
      return modalStack.some(function (m) { return m.backdrop === target; });
    }
  };

  /* ------------------------------------------------------------------------
     Image Compressor (File / Blob / Video / Image / dataURL -> JPEG)
     ------------------------------------------------------------------------ */

  function loadImageFromUrl(url, revokeOnDone) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () {
        if (revokeOnDone) {
          try { URL.revokeObjectURL(url); } catch (_) {}
        }
        resolve(img);
      };
      img.onerror = function () {
        if (revokeOnDone) {
          try { URL.revokeObjectURL(url); } catch (_) {}
        }
        reject(new Error("Could not decode image file. Please try another photo."));
      };
      img.src = url;
    });
  }

  function renderToJpeg(drawable, srcW, srcH, maxDim, quality) {
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH, 1));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable in this browser.");
    ctx.drawImage(drawable, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { dataUrl: dataUrl, width: width, height: height };
  }

  function estimateDataUrlBytes(dataUrl) {
    const comma = dataUrl.indexOf(",");
    const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
    const padding = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
    return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
  }

  async function compressImage(source, opts) {
    const options = opts || {};
    const maxDim = clamp(options.maxDim != null ? options.maxDim : 1440, 120, 4096);
    const quality = clamp(options.quality != null ? options.quality : 0.85, 0.2, 0.98);
    const wantThumb = options.thumb !== false;
    const thumbDim = clamp(options.thumbDim != null ? options.thumbDim : 80, 32, 320);
    const thumbQuality = clamp(options.thumbQuality != null ? options.thumbQuality : 0.65, 0.2, 0.95);

    if (!source) {
      throw new Error("No image source provided.");
    }

    let drawable = null;
    let srcW = 0;
    let srcH = 0;

    if (typeof Blob !== "undefined" && source instanceof Blob) {
      if (source.type && !/^image\//i.test(source.type)) {
        throw new Error("Please select a valid image file (JPEG, PNG, or WebP).");
      }
      if (!source.size) {
        throw new Error("The selected image file is empty.");
      }
      const objectUrl = URL.createObjectURL(source);
      drawable = await loadImageFromUrl(objectUrl, true);
      srcW = drawable.naturalWidth || drawable.width;
      srcH = drawable.naturalHeight || drawable.height;
    } else if (typeof HTMLVideoElement !== "undefined" && source instanceof HTMLVideoElement) {
      if (!source.videoWidth || !source.videoHeight) {
        throw new Error("Camera stream is not ready yet.");
      }
      drawable = source;
      srcW = source.videoWidth;
      srcH = source.videoHeight;
    } else if (typeof HTMLImageElement !== "undefined" && source instanceof HTMLImageElement) {
      if (!source.complete) {
        await new Promise(function (resolve, reject) {
          source.addEventListener("load", resolve, { once: true });
          source.addEventListener("error", function () {
            reject(new Error("Image failed to load."));
          }, { once: true });
        });
      }
      drawable = source;
      srcW = source.naturalWidth || source.width;
      srcH = source.naturalHeight || source.height;
    } else if (typeof source === "string" && /^data:image\//i.test(source)) {
      drawable = await loadImageFromUrl(source, false);
      srcW = drawable.naturalWidth || drawable.width;
      srcH = drawable.naturalHeight || drawable.height;
    } else {
      throw new Error("Unsupported image format. Please choose a photo file.");
    }

    if (!srcW || !srcH) {
      throw new Error("Image dimensions could not be read.");
    }

    let main;
    try {
      main = renderToJpeg(drawable, srcW, srcH, maxDim, quality);
    } catch (err) {
      throw new Error("Unable to process this image: " + (err && err.message ? err.message : "canvas error"));
    }

    const base64 = main.dataUrl.slice(main.dataUrl.indexOf(",") + 1);
    const result = {
      dataUrl: main.dataUrl,
      base64: base64,
      mimeType: "image/jpeg",
      width: main.width,
      height: main.height,
      byteSize: estimateDataUrlBytes(main.dataUrl),
      thumbDataUrl: ""
    };

    if (wantThumb) {
      try {
        result.thumbDataUrl = renderToJpeg(drawable, srcW, srcH, thumbDim, thumbQuality).dataUrl;
      } catch (_) {
        result.thumbDataUrl = "";
      }
    }

    return result;
  }

  /* ------------------------------------------------------------------------
     Outline SVG Icon Library (stroke-width 1.9, currentColor, aria-hidden)
     ------------------------------------------------------------------------ */

  function svg(body) {
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      body +
      "</svg>"
    );
  }

  const icons = {
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>'),
    moon: svg('<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'),
    drop: svg('<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>'),
    edit: svg('<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>'),
    trash: svg('<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>'),
    camera: svg('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>'),
    upload: svg('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
    check: svg('<polyline points="20 6 9 17 4 12"/>'),
    close: svg('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>'),
    arrowLeft: svg('<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>'),
    arrowRight: svg('<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>'),
    chevronLeft: svg('<polyline points="15 18 9 12 15 6"/>'),
    chevronRight: svg('<polyline points="9 18 15 12 9 6"/>'),
    eye: svg('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: svg('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="m14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>'),
    menu: svg('<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>'),
    info: svg('<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'),
    home: svg('<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'),
    history: svg('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'),
    stats: svg('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'),
    scanner: svg('<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>'),
    profile: svg('<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'),
    plus: svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>'),
    minus: svg('<line x1="5" y1="12" x2="19" y2="12"/>'),
    search: svg('<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>'),
    table: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/>'),
    warning: svg('<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'),
    reset: svg('<polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/>'),
    refresh: svg('<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>'),
    sliders: svg('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>')
  };

  /* ------------------------------------------------------------------------
     Export window.NT + backwards-compatible global aliases
     ------------------------------------------------------------------------ */

  const api = {
    escapeHtml: escapeHtml,
    localToday: localToday,
    dateKey: dateKey,
    parseDateKey: parseDateKey,
    addDays: addDays,
    daysInMonth: daysInMonth,
    startOfIsoWeek: startOfIsoWeek,
    isLeapYear: isLeapYear,
    clamp: clamp,
    cap: cap,
    round: round,
    kgToLbs: kgToLbs,
    lbsToKg: lbsToKg,
    formatWeight: formatWeight,
    formatHeight: formatHeight,
    fmtGlassMl: fmtGlassMl,
    fmtLitres: fmtLitres,
    getTheme: getTheme,
    saveTheme: saveTheme,
    applyTheme: applyTheme,
    toggleTheme: toggleTheme,
    prefersReducedMotion: prefersReducedMotion,
    scrollToTop: scrollToTop,
    debounce: debounce,
    toast: toast,
    modal: modal,
    compressImage: compressImage,
    icons: icons
  };

  window.NT = Object.assign(window.NT || {}, api);

  if (!extLocalToday) window.ntLocalToday = localToday;
  if (!extEscapeHtml) window.ntEscapeHtml = escapeHtml;
  if (!extGetTheme) window.ntGetTheme = getTheme;
  if (!extSaveTheme) window.ntSaveTheme = saveTheme;
})();
