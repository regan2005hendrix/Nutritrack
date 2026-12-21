// Interactive Animated Onboarding Wizard, Scroll Pickers & Plan Calculator for NutriTrac
(function () {
  "use strict";

  const DRAFT_KEY = "nt_onboarding_draft";
  const TICK_WIDTH = 28;
  const TOTAL_STEPS = 9;
  const VALID_GLASS_ML = [250, 500, 750, 1000];
  const VALID_UNITS = ["metric", "imperial"];
  const VALID_DIETS = ["veg", "eggetarian", "non-veg"];
  const VALID_NV_FREQS = ["none", "1-2", "3-5", "daily"];
  const VALID_EXPERIENCE = ["beginner", "intermediate", "expert", "pro"];
  const VALID_GOALS = ["cut", "maintain", "recomp", "gain"];
  const VALID_ACTIVITY = ["sedentary", "light", "moderate", "active"];
  const FOCUSABLE_SEL = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled]):not([type='hidden'])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])"
  ].join(",");

  const DEFAULT_STATE = {
    age: 24,
    heightCm: 172,
    weightKg: 70,
    targetWeightKg: 66,
    unitSystem: "metric",
    dietType: "non-veg",
    nonVegFrequency: "3-5",
    experienceLevel: "beginner",
    goalType: "cut",
    activityLevel: "moderate",
    dailyWaterLitres: 2.5,
    waterGlassMl: 250,
    weeklyPaceKg: -0.5,
    monthlyPaceKg: -2.0,
    customMacros: false,
    customCal: 0,
    customProt: 0,
    customCarb: 0,
    customFat: 0
  };

  let activeWizardCleanup = null;

  function clamp(v, min, max) {
    const n = Number(v);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function isFiniteInput(v) {
    return v !== "" && v !== null && v !== undefined && Number.isFinite(Number(v));
  }

  function escapeHtml(str) {
    if (typeof window.ntEscapeHtml === "function") return window.ntEscapeHtml(str);
    if (window.NT && typeof window.NT.escapeHtml === "function") return window.NT.escapeHtml(str);
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function prefersReducedMotion() {
    if (window.NT && typeof window.NT.prefersReducedMotion === "function") {
      return window.NT.prefersReducedMotion();
    }
    return typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function fmtLitres(l) {
    if (window.NT && typeof window.NT.fmtLitres === "function") return window.NT.fmtLitres(l);
    const val = Number(l);
    if (!Number.isFinite(val) || val <= 0) return "0L";
    return `${Math.round(val * 100) / 100}L`;
  }

  function fmtGlassMl(ml) {
    if (window.NT && typeof window.NT.fmtGlassMl === "function") return window.NT.fmtGlassMl(ml);
    const val = Math.round(Number(ml) || 0);
    if (val >= 1000 && val % 250 === 0) return fmtLitres(val / 1000);
    return `${val}ml`;
  }

  function formatHeight(cm, unit) {
    if (unit === "imperial") {
      const totalIn = Math.round(cm / 2.54);
      const ft = Math.floor(totalIn / 12);
      const inch = totalIn % 12;
      return `${ft} ft ${inch} in`;
    }
    return `${Math.round(cm)} cm`;
  }

  function formatWeight(kg, unit) {
    if (unit === "imperial") {
      return `${Math.round(kg * 2.20462)} lbs`;
    }
    return `${Math.round(kg * 10) / 10} kg`;
  }

  function waterLitresToSliderPct(litres) {
    const l = clamp(litres, 0.5, 20);
    return l <= 5.0
      ? ((l - 0.5) / 4.5) * 50
      : 50 + ((l - 5.0) / 15.0) * 50;
  }

  function waterLitresToSlider(litres) {
    return clamp(Math.round(waterLitresToSliderPct(litres)), 0, 100);
  }

  function waterSliderToLitres(pos) {
    const p = clamp(pos, 0, 100);
    const raw = p <= 50
      ? 0.5 + (p / 50) * 4.5
      : 5.0 + ((p - 50) / 50) * 15.0;
    return clamp(Math.round(raw * 4) / 4, 0.5, 20);
  }

  function waterLevelRatio(litres) {
    return Math.round(clamp(litres / 20, 0.04, 0.96) * 1000) / 1000;
  }

  function ensureOnboardingStyles() {
    if (typeof document === "undefined" || !document.head) return;
    if (document.querySelector('link[data-nt-onboarding-css="1"]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "onboarding.css";
    link.setAttribute("data-nt-onboarding-css", "1");
    document.head.appendChild(link);
  }

  function sanitizeGlassMl(val) {
    const n = Number(val);
    return VALID_GLASS_ML.includes(n) ? n : DEFAULT_STATE.waterGlassMl;
  }

  function sanitizeState(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const state = Object.assign({}, DEFAULT_STATE, src);
    state.age = clamp(isFiniteInput(src.age) ? src.age : DEFAULT_STATE.age, 13, 90);
    state.heightCm = clamp(isFiniteInput(src.heightCm) ? src.heightCm : DEFAULT_STATE.heightCm, 120, 225);
    state.weightKg = clamp(isFiniteInput(src.weightKg) ? src.weightKg : DEFAULT_STATE.weightKg, 35, 180);
    state.unitSystem = VALID_UNITS.includes(src.unitSystem) ? src.unitSystem : DEFAULT_STATE.unitSystem;
    state.dietType = VALID_DIETS.includes(src.dietType) ? src.dietType : DEFAULT_STATE.dietType;
    state.nonVegFrequency = VALID_NV_FREQS.includes(src.nonVegFrequency) ? src.nonVegFrequency : DEFAULT_STATE.nonVegFrequency;
    if (state.dietType === "non-veg" && state.nonVegFrequency === "none") state.nonVegFrequency = "3-5";
    state.experienceLevel = VALID_EXPERIENCE.includes(src.experienceLevel) ? src.experienceLevel : DEFAULT_STATE.experienceLevel;
    state.goalType = VALID_GOALS.includes(src.goalType) ? src.goalType : DEFAULT_STATE.goalType;
    state.activityLevel = VALID_ACTIVITY.includes(src.activityLevel) ? src.activityLevel : DEFAULT_STATE.activityLevel;
    state.weeklyPaceKg = clamp(isFiniteInput(src.weeklyPaceKg) ? src.weeklyPaceKg : DEFAULT_STATE.weeklyPaceKg, -2, 2);
    state.monthlyPaceKg = Math.round(state.weeklyPaceKg * 4 * 100) / 100;
    state.dailyWaterLitres = clamp(Math.round((Number(src.dailyWaterLitres) || DEFAULT_STATE.dailyWaterLitres) * 4) / 4, 0.5, 20);
    state.waterGlassMl = sanitizeGlassMl(src.waterGlassMl);
    state.customMacros = Boolean(src.customMacros);
    state.customCal = state.customMacros && isFiniteInput(src.customCal) && Number(src.customCal) >= 500
      ? Math.round(clamp(src.customCal, 500, 15000))
      : 0;
    state.customProt = state.customMacros && isFiniteInput(src.customProt) && Number(src.customProt) >= 10
      ? Math.round(clamp(src.customProt, 10, 1000))
      : 0;
    state.customCarb = state.customMacros && isFiniteInput(src.customCarb) && Number(src.customCarb) >= 0
      ? Math.round(clamp(src.customCarb, 0, 2000))
      : 0;
    state.customFat = state.customMacros && isFiniteInput(src.customFat) && Number(src.customFat) >= 0
      ? Math.round(clamp(src.customFat, 0, 1000))
      : 0;
    return state;
  }

  window.ntComputePlan = function (s) {
    const state = Object.assign({}, DEFAULT_STATE, s || {});
    const age = clamp(isFiniteInput(state.age) ? state.age : 24, 13, 90);
    const heightCm = clamp(isFiniteInput(state.heightCm) ? state.heightCm : 172, 120, 225);
    const weightKg = clamp(isFiniteInput(state.weightKg) ? state.weightKg : 70, 35, 180);

    // Gender-neutral baseline metabolic estimate
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 78;
    const multMap = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
    const tdee = bmr * (multMap[state.activityLevel] || 1.55);

    let weeklyPaceKg = isFiniteInput(state.weeklyPaceKg) ? Number(state.weeklyPaceKg) : -0.5;
    if (state.goalType === "maintain") weeklyPaceKg = 0;
    else if (state.goalType === "recomp") weeklyPaceKg = clamp(weeklyPaceKg || -0.15, -0.3, 0);
    else if (state.goalType === "cut" && weeklyPaceKg >= 0) weeklyPaceKg = -0.5;
    else if (state.goalType === "gain" && weeklyPaceKg <= 0) weeklyPaceKg = 0.25;
    weeklyPaceKg = clamp(Math.round(weeklyPaceKg * 100) / 100, -2, 2);

    const monthlyPaceKg = clamp(Math.round(weeklyPaceKg * 4 * 100) / 100, -8, 8);
    const dailyDelta = (weeklyPaceKg * 7700) / 7;
    let cal = Math.round(clamp(tdee + dailyDelta, 1300, 4800) / 10) * 10;

    let protFactor = state.goalType === "maintain" ? 1.45 : state.goalType === "recomp" ? 1.9 : 1.75;
    if (state.dietType === "veg") protFactor -= 0.15;
    else if (state.dietType === "non-veg" && state.nonVegFrequency === "daily") protFactor += 0.1;

    let prot = Math.round(clamp(weightKg * protFactor, 55, 260));
    let fat = Math.round(clamp((cal * 0.27) / 9, 35, 160));
    let carb = Math.round(Math.max(60, (cal - prot * 4 - fat * 9) / 4));

    if (state.customMacros) {
      if (isFiniteInput(state.customCal) && Number(state.customCal) >= 500) {
        cal = Math.round(clamp(state.customCal, 500, 15000));
      }
      if (isFiniteInput(state.customProt) && Number(state.customProt) >= 10) {
        prot = Math.round(clamp(state.customProt, 10, 1000));
      }
      if (isFiniteInput(state.customCarb) && Number(state.customCarb) >= 0) {
        carb = Math.round(clamp(state.customCarb, 0, 2000));
      }
      if (isFiniteInput(state.customFat) && Number(state.customFat) >= 0) {
        fat = Math.round(clamp(state.customFat, 0, 1000));
      }
    }

    const waterLitres = clamp(Math.round((Number(state.dailyWaterLitres) || 2.5) * 4) / 4, 0.5, 20.0);
    const waterGlassMl = sanitizeGlassMl(state.waterGlassMl);
    const waterGlasses = clamp(Math.round((waterLitres * 1000) / waterGlassMl), 1, 80);

    const targetWeightKg = clamp(
      Math.round((weightKg + weeklyPaceKg * 12) * 10) / 10,
      30,
      250
    );

    const bmi = Math.round((weightKg / ((heightCm / 100) ** 2)) * 10) / 10;

    return {
      cal,
      prot,
      carb,
      fat,
      waterLitres,
      waterGlassMl,
      waterGlasses,
      weeklyPaceKg,
      monthlyPaceKg,
      targetWeightKg,
      bmi
    };
  };

  window.ntSaveOnboardingDraft = function (state) {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(state));
    } catch (_) {}
  };

  window.ntLoadOnboardingDraft = function () {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  };

  window.ntClearOnboardingDraft = function () {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (_) {}
  };

  function buildRulerHTML(id, min, max, step, currentVal, majorEvery, formatTick, ariaLabel, formatValueText) {
    const ticks = [];
    const total = Math.round((max - min) / step);
    const safeCur = clamp(Math.round((Number(currentVal) - min) / step) * step + min, min, max);
    const curVal = Math.round(safeCur * 10) / 10;
    const curText = typeof formatValueText === "function" ? formatValueText(curVal) : String(curVal);
    for (let i = 0; i <= total; i++) {
      const val = Math.round((min + i * step) * 10) / 10;
      const isMajor = i % majorEvery === 0;
      const isSel = Math.abs(val - curVal) < step / 2;
      const label = typeof formatTick === "function" ? formatTick(val) : String(val);
      ticks.push(
        `<div class="ob-ruler-tick${isMajor ? " major" : ""}${isSel ? " selected" : ""}" data-val="${val}" aria-hidden="true">` +
          `${isMajor ? `<span class="ob-ruler-num">${escapeHtml(label)}</span>` : ""}` +
          `<span class="ob-ruler-mark"></span>` +
        `</div>`
      );
    }
    return (
      `<div class="ob-ruler-wrap">` +
        `<div class="ob-ruler-center" aria-hidden="true"></div>` +
        `<div class="ob-ruler-track" id="${escapeHtml(id)}" role="slider" tabindex="0" ` +
          `aria-label="${escapeHtml(ariaLabel || id)}" aria-valuemin="${min}" aria-valuemax="${max}" ` +
          `aria-valuenow="${curVal}" aria-valuetext="${escapeHtml(curText)}" ` +
          `data-min="${min}" data-max="${max}" data-step="${step}">${ticks.join("")}</div>` +
      `</div>`
    );
  }

  function bindRuler(id, onChange, formatValueText) {
    const track = document.getElementById(id);
    if (!track) return null;
    const min = parseFloat(track.dataset.min);
    const max = parseFloat(track.dataset.max);
    const step = parseFloat(track.dataset.step);
    const ticks = Array.from(track.querySelectorAll(".ob-ruler-tick"));
    if (!ticks.length) return null;

    let lastActiveIdx = Math.max(0, ticks.findIndex((t) => t.classList.contains("selected")));
    let currentIdx = lastActiveIdx;
    let suppressScrollUntil = 0;
    let scrollTimer = null;

    function setActiveByIndex(idx, smoothScroll) {
      const safeIdx = clamp(idx, 0, ticks.length - 1);
      if (safeIdx !== lastActiveIdx) {
        if (lastActiveIdx >= 0 && ticks[lastActiveIdx]) {
          ticks[lastActiveIdx].classList.remove("selected");
        }
        if (ticks[safeIdx]) {
          ticks[safeIdx].classList.add("selected");
        }
        lastActiveIdx = safeIdx;
      }
      currentIdx = safeIdx;
      const val = Math.round((min + safeIdx * step) * 10) / 10;
      track.setAttribute("aria-valuenow", String(val));
      track.setAttribute("aria-valuetext", typeof formatValueText === "function" ? formatValueText(val) : String(val));
      if (smoothScroll) {
        const reduced = prefersReducedMotion();
        suppressScrollUntil = Date.now() + (reduced ? 60 : 260);
        track.scrollTo({ left: safeIdx * TICK_WIDTH, behavior: reduced ? "instant" : "smooth" });
      }
      onChange(val);
    }

    // Center initial tick immediately without jump animation
    track.scrollLeft = currentIdx * TICK_WIDTH;

    const onScroll = () => {
      if (Date.now() < suppressScrollUntil) return;
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        scrollTimer = null;
        if (Date.now() < suppressScrollUntil) return;
        const idx = Math.round(track.scrollLeft / TICK_WIDTH);
        setActiveByIndex(idx, false);
      }, 45);
    };
    track.addEventListener("scroll", onScroll, { passive: true });

    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault();
        setActiveByIndex(currentIdx - 1, true);
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault();
        setActiveByIndex(currentIdx + 1, true);
      } else if (e.key === "PageDown") {
        e.preventDefault();
        setActiveByIndex(currentIdx - 5, true);
      } else if (e.key === "PageUp") {
        e.preventDefault();
        setActiveByIndex(currentIdx + 5, true);
      } else if (e.key === "Home") {
        e.preventDefault();
        setActiveByIndex(0, true);
      } else if (e.key === "End") {
        e.preventDefault();
        setActiveByIndex(ticks.length - 1, true);
      }
    };
    track.addEventListener("keydown", onKeyDown);

    // Pointer drag support for desktop mouse users (window listeners attached only while dragging)
    let dragging = false;
    let dragged = false;
    let startX = 0;
    let startLeft = 0;

    const onWinMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 4) dragged = true;
      track.scrollLeft = startLeft - dx;
    };

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      track.style.cursor = "grab";
      window.removeEventListener("pointermove", onWinMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };

    const onPointerDown = (e) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      dragging = true;
      dragged = false;
      startX = e.clientX;
      startLeft = track.scrollLeft;
      track.style.cursor = "grabbing";
      window.addEventListener("pointermove", onWinMove);
      window.addEventListener("pointerup", endDrag);
      window.addEventListener("pointercancel", endDrag);
    };
    track.addEventListener("pointerdown", onPointerDown);

    const onTickClick = (e) => {
      if (dragged) {
        dragged = false;
        return;
      }
      const tick = e.target.closest(".ob-ruler-tick");
      if (!tick || !track.contains(tick)) return;
      const idx = ticks.indexOf(tick);
      if (idx >= 0) setActiveByIndex(idx, true);
    };
    track.addEventListener("click", onTickClick);

    return {
      nudge(deltaSteps) {
        setActiveByIndex(currentIdx + deltaSteps, true);
      },
      destroy() {
        if (scrollTimer) {
          clearTimeout(scrollTimer);
          scrollTimer = null;
        }
        endDrag();
        track.removeEventListener("scroll", onScroll);
        track.removeEventListener("keydown", onKeyDown);
        track.removeEventListener("pointerdown", onPointerDown);
        track.removeEventListener("click", onTickClick);
      }
    };
  }

  function updateGroupSelection(container, selector, attr, activeValue) {
    container.querySelectorAll(selector).forEach((btn) => {
      const isSel = String(btn.dataset[attr]) === String(activeValue);
      btn.classList.toggle("selected", isSel);
      btn.setAttribute("aria-pressed", isSel ? "true" : "false");
    });
  }

  window.ntOpenOnboarding = function (opts) {
    ensureOnboardingStyles();

    if (typeof activeWizardCleanup === "function") {
      activeWizardCleanup();
    }

    const options = opts || {};
    const allowClose = options.allowClose !== false;
    const overlayId = options.overlayId || "onboardingOverlay";
    const opener = document.activeElement && document.activeElement !== document.body
      ? document.activeElement
      : null;
    const prevBodyOverflow = document.body.style.overflow;

    let overlay = document.getElementById(overlayId);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = overlayId;
      overlay.className = "ob-overlay";
      document.body.appendChild(overlay);
    }
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.removeAttribute("aria-label");
    overlay.setAttribute("aria-labelledby", "obStepHeading");

    const saved = options.initialData || window.ntLoadOnboardingDraft() || {};
    const state = sanitizeState(saved);
    const savedStartWeight = isFiniteInput(saved.startWeightKg) && Number(saved.startWeightKg) >= 20
      ? Math.round(clamp(saved.startWeightKg, 20, 400) * 10) / 10
      : Math.round(clamp(state.weightKg, 20, 400) * 10) / 10;

    if (state.customMacros) {
      if (typeof options.initialCal === "number" && options.initialCal >= 500) {
        state.customCal = Math.round(clamp(options.initialCal, 500, 15000));
      }
      if (typeof options.initialProt === "number" && options.initialProt >= 10) {
        state.customProt = Math.round(clamp(options.initialProt, 10, 1000));
      }
      if (typeof options.initialCarb === "number" && options.initialCarb >= 0) {
        state.customCarb = Math.round(clamp(options.initialCarb, 0, 2000));
      }
      if (typeof options.initialFat === "number" && options.initialFat >= 0) {
        state.customFat = Math.round(clamp(options.initialFat, 0, 1000));
      }
    }

    let showCustomPanel = Boolean(
      state.customMacros || state.experienceLevel === "expert" || state.experienceLevel === "pro"
    );
    let stepIdx = typeof options.startStep === "number" ? clamp(Math.round(options.startStep), 0, TOTAL_STEPS - 1) : 0;
    let lastRenderedStep = -1;
    let activeCleanups = [];
    let closed = false;

    function runStepCleanups() {
      activeCleanups.forEach((fn) => {
        try { fn(); } catch (_) {}
      });
      activeCleanups = [];
    }

    function teardownWizard() {
      if (closed) return;
      closed = true;
      runStepCleanups();
      document.removeEventListener("keydown", onOverlayKeyDown);
      overlay.classList.remove("open");
      document.body.style.overflow = prevBodyOverflow;
      if (activeWizardCleanup === teardownWizard) activeWizardCleanup = null;
    }

    function restoreFocus() {
      if (opener && opener.isConnected && typeof opener.focus === "function") {
        try { opener.focus(); } catch (_) {}
      }
    }

    function closeWizard() {
      teardownWizard();
      restoreFocus();
      if (typeof options.onCancel === "function") options.onCancel();
    }

    function buildPayload(finalPlan) {
      const isCustom = Boolean(state.customMacros);
      return {
        age: Math.round(clamp(state.age, 10, 120)),
        heightCm: Math.round(clamp(state.heightCm, 90, 260)),
        weightKg: Math.round(clamp(state.weightKg, 20, 400) * 10) / 10,
        startWeightKg: savedStartWeight,
        targetWeightKg: clamp(finalPlan.targetWeightKg, 20, 400),
        unitSystem: VALID_UNITS.includes(state.unitSystem) ? state.unitSystem : "metric",
        dietType: VALID_DIETS.includes(state.dietType) ? state.dietType : "non-veg",
        nonVegFrequency: state.dietType === "non-veg" && ["1-2", "3-5", "daily"].includes(state.nonVegFrequency)
          ? state.nonVegFrequency
          : "none",
        experienceLevel: VALID_EXPERIENCE.includes(state.experienceLevel) ? state.experienceLevel : "beginner",
        goalType: VALID_GOALS.includes(state.goalType) ? state.goalType : "cut",
        activityLevel: VALID_ACTIVITY.includes(state.activityLevel) ? state.activityLevel : "moderate",
        weeklyPaceKg: clamp(finalPlan.weeklyPaceKg, -2, 2),
        monthlyPaceKg: clamp(finalPlan.monthlyPaceKg, -8, 8),
        dailyWaterLitres: clamp(finalPlan.waterLitres, 0.5, 20),
        waterGlassMl: finalPlan.waterGlassMl,
        customMacros: isCustom,
        customCal: isCustom ? Math.round(clamp(finalPlan.cal, 500, 15000)) : 0,
        customProt: isCustom ? Math.round(clamp(finalPlan.prot, 10, 1000)) : 0,
        customCarb: isCustom ? Math.round(clamp(finalPlan.carb, 0, 2000)) : 0,
        customFat: isCustom ? Math.round(clamp(finalPlan.fat, 0, 1000)) : 0,
        completedAt: new Date().toISOString()
      };
    }

    function getFocusableInOverlay() {
      return Array.from(overlay.querySelectorAll(FOCUSABLE_SEL)).filter((node) => {
        return !node.disabled &&
          node.getAttribute("aria-hidden") !== "true" &&
          !node.closest("[hidden]") &&
          node.offsetParent !== null;
      });
    }

    function onOverlayKeyDown(e) {
      if (closed || !overlay.classList.contains("open") || e.defaultPrevented) return;
      if (window.NT && window.NT.modal && typeof window.NT.modal.isOpen === "function" && window.NT.modal.isOpen()) {
        return;
      }
      if (e.key === "Escape") {
        if (allowClose) {
          e.preventDefault();
          closeWizard();
        }
        return;
      }
      if (e.key === "Tab") {
        const focusables = getFocusableInOverlay();
        if (!focusables.length) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const idx = focusables.indexOf(document.activeElement);
        if (e.shiftKey) {
          if (idx <= 0) {
            e.preventDefault();
            last.focus();
          }
        } else if (idx === -1 || idx === focusables.length - 1) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    // Build persistent shell once so progress fill smoothly transitions scaleX across steps
    overlay.innerHTML = `
      <div class="ob-topbar">
        <div class="brand"><span class="brand-mark" aria-hidden="true"></span><span>NutriTrac</span></div>
        <div class="ob-progress-wrap">
          <div class="ob-progress-meta"><span id="obStepLabel">Step 1 of ${TOTAL_STEPS}</span><span class="num" id="obStepPct">11%</span></div>
          <div class="ob-progress-track" id="obProgressTrack" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="11" aria-label="Onboarding progress">
            <div class="ob-progress-fill" id="obProgressFill" style="--ob-progress:0.1111"></div>
          </div>
        </div>
        ${allowClose ? `<button class="btn btn-outline ob-topbar-close" type="button" id="obCloseBtn" aria-label="Close setup">Close</button>` : `<span></span>`}
      </div>
      <div class="ob-body" id="obBody"></div>`;

    const closeBtn = document.getElementById("obCloseBtn");
    if (closeBtn) closeBtn.onclick = closeWizard;

    activeWizardCleanup = teardownWizard;
    document.addEventListener("keydown", onOverlayKeyDown);

    function render(focusTargetId) {
      runStepCleanups();
      const isStepChange = lastRenderedStep !== stepIdx;
      lastRenderedStep = stepIdx;

      const plan = window.ntComputePlan(state);
      const pct = Math.round(((stepIdx + 1) / TOTAL_STEPS) * 100);
      const stepLabel = document.getElementById("obStepLabel");
      const stepPct = document.getElementById("obStepPct");
      const progressTrack = document.getElementById("obProgressTrack");
      const progressFill = document.getElementById("obProgressFill");
      if (stepLabel) stepLabel.textContent = `Step ${stepIdx + 1} of ${TOTAL_STEPS}`;
      if (stepPct) stepPct.textContent = `${pct}%`;
      if (progressTrack) progressTrack.setAttribute("aria-valuenow", String(pct));
      if (progressFill) progressFill.style.setProperty("--ob-progress", String((stepIdx + 1) / TOTAL_STEPS));

      let bodyHtml = "";

      if (stepIdx === 0) {
        bodyHtml = `
          <div class="ob-kicker">Step 1 of ${TOTAL_STEPS} · Welcome to NutriTrac</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">Here is how NutriTrac works in 30 seconds.</h2>
          <p class="ob-sub">Answer a few quick questions so we build your daily calorie, macro, water, and weekly pace targets before you start logging.</p>
          <div class="ob-tour-grid">
            <div class="ob-tour-card">
              <div class="ob-tour-num">1</div>
              <div class="ob-option-title">Snap or Log Plates</div>
              <p class="ob-option-desc">Take a photo of any home meal or restaurant dish—AI reads calories, macros, and ingredients.</p>
            </div>
            <div class="ob-tour-card">
              <div class="ob-tour-num">2</div>
              <div class="ob-option-title">Hit Daily Targets</div>
              <p class="ob-option-desc">Watch your remaining calories, Protein/Carbs/Fat bars, and 250ml to 1L water servings update live.</p>
            </div>
            <div class="ob-tour-card">
              <div class="ob-tour-num">3</div>
              <div class="ob-option-title">Track Weekly Pace</div>
              <p class="ob-option-desc">Log quick weigh-ins inside Stats to watch your weekly &amp; monthly goal trajectory stay on track.</p>
            </div>
          </div>`;
      } else if (stepIdx === 1) {
        const levels = [
          { id: "beginner", badge: "New", title: "New / Beginner", desc: "First time tracking calories or macros—set up everything automatically for me." },
          { id: "intermediate", badge: "Steady", title: "Intermediate", desc: "I know the basics of food tracking and want structured daily targets." },
          { id: "expert", badge: "Custom", title: "Expert", desc: "I already know my nutrition numbers and want custom calorie &amp; macro control." },
          { id: "pro", badge: "Pro", title: "Professional / Athlete", desc: "Coach, competitor, or strict prep—full manual protein, fat, carb &amp; hydration tuning." }
        ];
        bodyHtml = `
          <div class="ob-kicker">Step 2 of ${TOTAL_STEPS} · Experience Level</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">How experienced are you with tracking?</h2>
          <p class="ob-sub">We tailor the setup to you—Experts &amp; Pros unlock direct custom calorie, protein, carb, and fat inputs at the end.</p>
          <div class="ob-option-grid">
            ${levels
              .map((lv) => {
                const isSel = state.experienceLevel === lv.id;
                return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-exp="${lv.id}" aria-pressed="${isSel}">
                  <span class="ob-badge-3d">${lv.badge}</span>
                  <div class="ob-option-title">${lv.title}</div>
                  <div class="ob-option-desc">${lv.desc}</div>
                </button>`;
              })
              .join("")}
          </div>`;
      } else if (stepIdx === 2) {
        bodyHtml = `
          <div class="ob-kicker">Step 3 of ${TOTAL_STEPS} · Baseline</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">How old are you?</h2>
          <p class="ob-sub">Scroll or drag the dial below—age calibrates your resting daily energy burn.</p>
          <div class="ob-picker-block">
            <div class="ob-picker-head">
              <span class="field-label" style="margin:0">Age</span>
              <div style="display:flex;align-items:center;gap:0.6rem">
                <button class="btn btn-outline" type="button" id="ageMinus" aria-label="Decrease age" style="padding:0.25rem 0.65rem;min-width:44px;min-height:44px">−</button>
                <span class="ob-picker-val num" id="obAgeDisplay">${Math.round(state.age)} yrs</span>
                <button class="btn btn-outline" type="button" id="agePlus" aria-label="Increase age" style="padding:0.25rem 0.65rem;min-width:44px;min-height:44px">+</button>
              </div>
            </div>
            ${buildRulerHTML("obAgeRuler", 13, 90, 1, state.age, 5, null, "Age in years", (v) => `${v} years`)}
          </div>`;
      } else if (stepIdx === 3) {
        const isImp = state.unitSystem === "imperial";
        const hIn = clamp(Math.round(state.heightCm / 2.54), 49, 87);
        const wLbs = clamp(Math.round(state.weightKg * 2.20462), 77, 365);
        bodyHtml = `
          <div class="ob-kicker">Step 4 of ${TOTAL_STEPS} · Body Metrics</div>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem">
            <h2 class="ob-title" id="obStepHeading" tabindex="-1">Scroll to set height &amp; weight.</h2>
            <button class="btn btn-outline" type="button" id="obUnitToggle">${isImp ? "Switch to cm / kg" : "Switch to ft / lbs"}</button>
          </div>
          <p class="ob-sub">Live BMI estimate: <strong class="num" id="obBmiLive">${plan.bmi}</strong></p>

          <div class="ob-picker-block">
            <div class="ob-picker-head">
              <span class="field-label" style="margin:0">Height</span>
              <div style="display:flex;align-items:center;gap:0.5rem">
                <button class="btn btn-outline" type="button" id="hMinus" aria-label="Decrease height" style="padding:0.2rem 0.6rem;min-width:44px;min-height:44px">−</button>
                <span class="ob-picker-val num" id="obHeightDisplay">${escapeHtml(formatHeight(state.heightCm, state.unitSystem))}</span>
                <button class="btn btn-outline" type="button" id="hPlus" aria-label="Increase height" style="padding:0.2rem 0.6rem;min-width:44px;min-height:44px">+</button>
              </div>
            </div>
            ${
              isImp
                ? buildRulerHTML("obHeightRuler", 49, 87, 1, hIn, 6, (v) => `${Math.floor(v / 12)}'${v % 12}"`, "Height in feet and inches", (v) => formatHeight(v * 2.54, "imperial"))
                : buildRulerHTML("obHeightRuler", 125, 220, 1, Math.round(state.heightCm), 10, null, "Height in centimeters", (v) => `${v} cm`)
            }
          </div>

          <div class="ob-picker-block">
            <div class="ob-picker-head">
              <span class="field-label" style="margin:0">Current Weight</span>
              <div style="display:flex;align-items:center;gap:0.5rem">
                <button class="btn btn-outline" type="button" id="wMinus" aria-label="Decrease weight" style="padding:0.2rem 0.6rem;min-width:44px;min-height:44px">−</button>
                <span class="ob-picker-val num" id="obWeightDisplay">${escapeHtml(formatWeight(state.weightKg, state.unitSystem))}</span>
                <button class="btn btn-outline" type="button" id="wPlus" aria-label="Increase weight" style="padding:0.2rem 0.6rem;min-width:44px;min-height:44px">+</button>
              </div>
            </div>
            ${
              isImp
                ? buildRulerHTML("obWeightRuler", 77, 365, 1, wLbs, 10, null, "Current weight in pounds", (v) => `${v} lbs`)
                : buildRulerHTML("obWeightRuler", 35, 165, 1, Math.round(state.weightKg), 10, null, "Current weight in kilograms", (v) => `${v} kg`)
            }
          </div>`;
      } else if (stepIdx === 4) {
        const diets = [
          { id: "veg", title: "Vegetarian", desc: "Plant-based meals, dairy, legumes, paneer & tofu." },
          { id: "eggetarian", title: "Eggetarian", desc: "Vegetarian diet plus whole eggs & egg whites." },
          { id: "non-veg", title: "Non-Vegetarian", desc: "Includes poultry, fish, seafood, eggs & meats." }
        ];
        const freqs = [
          { id: "1-2", title: "1–2 days / week", desc: "Mostly veg with occasional non-veg meals" },
          { id: "3-5", title: "3–5 days / week", desc: "Regular chicken, fish, or egg-heavy meals" },
          { id: "daily", title: "Every day", desc: "High-protein non-veg staples daily" }
        ];
        const isNonVeg = state.dietType === "non-veg";
        bodyHtml = `
          <div class="ob-kicker">Step 5 of ${TOTAL_STEPS} · Diet Style</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">Vegetarian or Non-Veg?</h2>
          <p class="ob-sub">We keep your profile simple—just your diet type and, if non-veg, how often you eat it.</p>
          <div class="ob-option-grid cols-3">
            ${diets
              .map((d) => {
                const isSel = state.dietType === d.id;
                return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-diet="${d.id}" aria-pressed="${isSel}">
                  <div class="ob-option-title">${d.title}</div>
                  <div class="ob-option-desc">${d.desc}</div>
                </button>`;
              })
              .join("")}
          </div>
          <div id="obNvFreqSection" style="margin-top:1.3rem"${isNonVeg ? "" : " hidden"}>
            <div class="field-label" style="margin-bottom:0.45rem">How frequently do you eat non-veg?</div>
            <div class="ob-option-grid cols-3" style="margin-top:0">
              ${freqs
                .map((f) => {
                  const isSel = state.nonVegFrequency === f.id;
                  return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-nvfreq="${f.id}" aria-pressed="${isSel}">
                    <div class="ob-option-title" style="font-size:0.95rem">${f.title}</div>
                    <div class="ob-option-desc">${f.desc}</div>
                  </button>`;
                })
                .join("")}
            </div>
          </div>`;
      } else if (stepIdx === 5) {
        const goals = [
          { id: "cut", badge: "Deficit", title: "Fat Loss", desc: "Steady calorie deficit while preserving lean muscle." },
          { id: "maintain", badge: "Balance", title: "Maintain & Perform", desc: "Fuel workouts and hold current weight cleanly." },
          { id: "recomp", badge: "Tone", title: "Body Recomp", desc: "High-protein mild deficit to tighten body composition." },
          { id: "gain", badge: "Surplus", title: "Lean Muscle Gain", desc: "Controlled surplus for strength and growth." }
        ];
        const acts = [
          { id: "sedentary", title: "Desk / Light Movement", desc: "Mostly seated work, under 4k steps/day" },
          { id: "light", title: "Lightly Active", desc: "1–3 workouts/week or brisk daily walks" },
          { id: "moderate", title: "Moderately Active", desc: "3–5 workouts/week or active routine" },
          { id: "active", title: "Very Active", desc: "6+ hard sessions/week or physical job" }
        ];
        bodyHtml = `
          <div class="ob-kicker">Step 6 of ${TOTAL_STEPS} · Goal Plan &amp; Activity</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">What is your goal plan?</h2>
          <p class="ob-sub">Choose your goal plan and weekly movement level—we tune calories and protein to match.</p>
          <div class="ob-option-grid">
            ${goals
              .map((g) => {
                const isSel = state.goalType === g.id;
                return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-goal="${g.id}" aria-pressed="${isSel}">
                  <span class="ob-badge-3d">${g.badge}</span>
                  <div class="ob-option-title">${g.title}</div>
                  <div class="ob-option-desc">${g.desc}</div>
                </button>`;
              })
              .join("")}
          </div>
          <div class="field-label" style="margin-top:1.25rem;margin-bottom:0.45rem">Weekly Activity Level</div>
          <div class="ob-option-grid" style="margin-top:0">
            ${acts
              .map((a) => {
                const isSel = state.activityLevel === a.id;
                return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-act="${a.id}" aria-pressed="${isSel}">
                  <div class="ob-option-title" style="font-size:0.95rem">${a.title}</div>
                  <div class="ob-option-desc">${a.desc}</div>
                </button>`;
              })
              .join("")}
          </div>`;
      } else if (stepIdx === 6) {
        const clampedLitres = clamp(Number(state.dailyWaterLitres) || 2.5, 0.5, 20);
        const levelRatio = waterLevelRatio(clampedLitres);
        const sliderPos = waterLitresToSlider(clampedLitres);
        const glassMl = sanitizeGlassMl(state.waterGlassMl);
        const glasses = Math.max(1, Math.round((clampedLitres * 1000) / glassMl));
        const glassLbl = fmtGlassMl(glassMl);
        const sizes = [
          { ml: 250, label: fmtGlassMl(250), sub: "Standard glass" },
          { ml: 500, label: fmtGlassMl(500), sub: "Tall glass / bottle" },
          { ml: 750, label: fmtGlassMl(750), sub: "Gym shaker / flask" },
          { ml: 1000, label: fmtGlassMl(1000), sub: "1L water bottle" }
        ];
        const presets = [2, 3, 5, 8, 12, 20];
        const tick3Pct = waterLitresToSliderPct(3).toFixed(2);
        const tick12Pct = waterLitresToSliderPct(12).toFixed(2);
        bodyHtml = `
          <div class="ob-kicker">Step 7 of ${TOTAL_STEPS} · Daily Hydration (Max 20L)</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">How much water do you drink daily?</h2>
          <p class="ob-sub">Set any daily hydration target from <strong>${escapeHtml(fmtLitres(0.5))} up to ${escapeHtml(fmtLitres(20))}</strong> and choose your glass or bottle size.</p>
          <div class="ob-water-viz">
            <div class="ob-water-vessel" aria-hidden="true">
              <div class="ob-water-level" id="obWaterFill" style="--water-level:${levelRatio}"></div>
            </div>
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.55rem">
                <span class="ob-picker-val num" id="obWaterVal" style="color:var(--blue)">${escapeHtml(fmtLitres(clampedLitres))} / day</span>
                <span class="num" id="obWaterGlassLbl" style="font-weight:700;color:var(--text-2)">${glasses} × ${escapeHtml(glassLbl)}</span>
              </div>
              <input type="range" id="obWaterRange" min="0" max="100" step="1" value="${sliderPos}" aria-label="Daily water target in litres" aria-valuetext="${escapeHtml(`${fmtLitres(clampedLitres)} per day`)}" style="width:100%;accent-color:var(--blue);cursor:pointer"/>
              <div style="position:relative;height:1.15rem;margin-top:0.25rem;font-size:0.74rem;color:var(--text-3);font-family:var(--font-mono)" aria-hidden="true">
                <span style="position:absolute;left:0;top:0">${escapeHtml(fmtLitres(0.5))}</span>
                <span style="position:absolute;left:${tick3Pct}%;top:0;transform:translateX(-50%)">${escapeHtml(fmtLitres(3))}</span>
                <span style="position:absolute;left:50%;top:0;transform:translateX(-50%)">${escapeHtml(fmtLitres(5))}</span>
                <span style="position:absolute;left:${tick12Pct}%;top:0;transform:translateX(-50%)">${escapeHtml(fmtLitres(12))}</span>
                <span style="position:absolute;right:0;top:0">${escapeHtml(fmtLitres(20))}</span>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:0.4rem;margin-top:0.6rem;align-items:center">
                ${presets
                  .map((pv) => {
                    const isSel = Math.abs(clampedLitres - pv) < 0.01;
                    return `<button class="btn btn-outline" type="button" data-wpreset="${pv}" aria-pressed="${isSel}" style="padding:0.25rem 0.58rem;font-size:0.76rem;min-height:36px;${isSel ? "border-color:var(--blue);color:var(--blue)" : ""}">${escapeHtml(fmtLitres(pv))}</button>`;
                  })
                  .join("")}
                <input class="ob-custom-input num" id="obWaterDirect" type="number" min="0.5" max="20" step="0.25" value="${clampedLitres}" aria-label="Custom daily water litres" style="width:86px;margin:0;padding:0.25rem 0.5rem;font-size:0.84rem"/>
              </div>
              <div id="obWaterNote" role="status" aria-live="polite" hidden style="font-size:0.76rem;color:var(--accent);margin-top:0.4rem"></div>
            </div>
          </div>
          <div class="field-label" style="margin-top:1.15rem;margin-bottom:0.45rem">Container / Glass Capacity</div>
          <div class="ob-option-grid" style="margin-top:0">
            ${sizes
              .map((sz) => {
                const isSel = glassMl === sz.ml;
                return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-glassml="${sz.ml}" aria-pressed="${isSel}">
                  <div class="ob-option-title num" style="font-size:0.95rem">${escapeHtml(sz.label)}</div>
                  <div class="ob-option-desc">${sz.sub}</div>
                </button>`;
              })
              .join("")}
          </div>`;
      } else if (stepIdx === 7) {
        const isImp = state.unitSystem === "imperial";
        let paceChoices;
        if (state.goalType === "maintain") {
          paceChoices = [{ val: 0, title: "Steady Maintenance", desc: isImp ? "0.0 lbs/week · 0.0 lbs/month" : "0.0 kg/week · 0.0 kg/month" }];
        } else if (state.goalType === "recomp") {
          paceChoices = [
            { val: -0.15, title: isImp ? "−0.3 lbs / week" : "−0.15 kg / week", desc: isImp ? "~ −1.3 lbs / month (lean recomp)" : "~ −0.6 kg / month (lean recomp)" },
            { val: -0.25, title: isImp ? "−0.6 lbs / week" : "−0.25 kg / week", desc: isImp ? "~ −2.2 lbs / month (steady cut)" : "~ −1.0 kg / month (steady recomp)" }
          ];
        } else if (state.goalType === "gain") {
          paceChoices = [
            { val: 0.25, title: isImp ? "+0.6 lbs / week" : "+0.25 kg / week", desc: isImp ? "~ +2.2 lbs per month (lean gain)" : "~ +1.0 kg per month (lean gain)" },
            { val: 0.4, title: isImp ? "+0.9 lbs / week" : "+0.40 kg / week", desc: isImp ? "~ +3.5 lbs per month (faster bulk)" : "~ +1.6 kg per month (faster bulk)" }
          ];
        } else {
          paceChoices = [
            { val: -0.25, title: isImp ? "−0.6 lbs / week" : "−0.25 kg / week", desc: isImp ? "~ −2.2 lbs per month (gentle)" : "~ −1.0 kg per month (gentle)" },
            { val: -0.5, title: isImp ? "−1.1 lbs / week" : "−0.50 kg / week", desc: isImp ? "~ −4.4 lbs per month (recommended)" : "~ −2.0 kg per month (recommended)" },
            { val: -0.75, title: isImp ? "−1.7 lbs / week" : "−0.75 kg / week", desc: isImp ? "~ −6.6 lbs per month (focused)" : "~ −3.0 kg per month (focused)" }
          ];
        }
        const computed = window.ntComputePlan(state);
        const moDisp = isImp ? Math.round(computed.monthlyPaceKg * 2.20462 * 10) / 10 : computed.monthlyPaceKg;
        const moUnit = isImp ? "lbs / month" : "kg / month";
        bodyHtml = `
          <div class="ob-kicker">Step 8 of ${TOTAL_STEPS} · Weekly &amp; Monthly Progress Pace</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">How fast do you want to progress?</h2>
          <p class="ob-sub">Choose a weekly &amp; monthly target—your in-app Progress Tracker measures real weigh-ins against this pace.</p>
          <div class="ob-option-grid${paceChoices.length === 3 ? " cols-3" : ""}">
            ${paceChoices
              .map((p) => {
                const isSel = Math.abs(state.weeklyPaceKg - p.val) < 0.05;
                return `<button class="ob-option-card${isSel ? " selected" : ""}" type="button" data-pace="${p.val}" aria-pressed="${isSel}">
                  <div class="ob-option-title num">${p.title}</div>
                  <div class="ob-option-desc">${p.desc}</div>
                </button>`;
              })
              .join("")}
          </div>
          <div class="ob-picker-block" style="margin-top:1.15rem">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem">
              <div>
                <div class="field-label" style="margin-bottom:0.15rem">1-Month Projection</div>
                <div class="num" id="obPaceMo" style="font-size:1.15rem;font-weight:700">${moDisp > 0 ? "+" : ""}${moDisp} ${moUnit}</div>
              </div>
              <div>
                <div class="field-label" style="margin-bottom:0.15rem">12-Week Target Weight</div>
                <div class="num" id="obPaceTarget" style="font-size:1.15rem;font-weight:700;color:var(--green)">${escapeHtml(formatWeight(computed.targetWeightKg, state.unitSystem))}</div>
              </div>
              <div>
                <div class="field-label" style="margin-bottom:0.15rem">Daily Budget</div>
                <div class="num" id="obPaceCal" style="font-size:1.15rem;font-weight:700;color:var(--accent)">${computed.cal} kcal</div>
              </div>
            </div>
          </div>`;
      } else {
        const computed = window.ntComputePlan(state);
        const isImp = state.unitSystem === "imperial";
        const wPaceDisp = isImp ? Math.round(computed.weeklyPaceKg * 2.20462 * 10) / 10 : computed.weeklyPaceKg;
        const mPaceDisp = isImp ? Math.round(computed.monthlyPaceKg * 2.20462 * 10) / 10 : computed.monthlyPaceKg;
        const unitShort = isImp ? "lbs" : "kg";
        const dietSummary = state.dietType === "non-veg"
          ? `non-veg (${escapeHtml(state.nonVegFrequency)} days/wk)`
          : escapeHtml(state.dietType);
        bodyHtml = `
          <div class="ob-kicker">Step 9 of ${TOTAL_STEPS} · Your Custom Blueprint</div>
          <h2 class="ob-title" id="obStepHeading" tabindex="-1">Your NutriTrac plan is ready.</h2>
          <p class="ob-sub">Calibrated for ${escapeHtml(state.experienceLevel)} tracking, age ${Math.round(state.age)}, ${escapeHtml(formatHeight(state.heightCm, state.unitSystem))}, ${escapeHtml(formatWeight(state.weightKg, state.unitSystem))}, and ${dietSummary}.</p>
          <div class="ob-blueprint-grid">
            <div class="ob-blueprint-cell">
              <div class="field-label">Daily Calories</div>
              <div class="num" id="obBpCal" style="font-size:1.5rem;font-weight:800;color:var(--accent)">${computed.cal}</div>
              <div style="font-size:0.76rem;color:var(--text-3)">kcal / day</div>
            </div>
            <div class="ob-blueprint-cell">
              <div class="field-label">Macro Targets</div>
              <div class="num" id="obBpProt" style="font-size:1.5rem;font-weight:800;color:var(--blue)">${computed.prot}g P</div>
              <div id="obBpOtherMacros" style="font-size:0.76rem;color:var(--text-3)">Carbs ${computed.carb}g · Fat ${computed.fat}g</div>
            </div>
            <div class="ob-blueprint-cell">
              <div class="field-label">Daily Water</div>
              <div class="num" style="font-size:1.5rem;font-weight:800;color:var(--blue)">${escapeHtml(fmtLitres(computed.waterLitres))}</div>
              <div style="font-size:0.76rem;color:var(--text-3)">${computed.waterGlasses} × ${escapeHtml(fmtGlassMl(computed.waterGlassMl))}</div>
            </div>
            <div class="ob-blueprint-cell">
              <div class="field-label">Weekly Pace</div>
              <div class="num" style="font-size:1.5rem;font-weight:800;color:var(--green)">${wPaceDisp > 0 ? "+" : ""}${wPaceDisp} ${unitShort}</div>
              <div style="font-size:0.76rem;color:var(--text-3)">~${mPaceDisp > 0 ? "+" : ""}${mPaceDisp} ${unitShort} / mo</div>
            </div>
          </div>

          <div class="ob-picker-block" style="margin-top:1.1rem">
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.5rem">
              <div>
                <div class="field-label" style="margin:0">Custom Calorie &amp; Macro Control</div>
                <div id="obCustomSub" style="font-size:0.8rem;color:var(--text-2);margin-top:0.15rem">${showCustomPanel ? "Set your exact daily calories, protein, carbs, and fat targets." : "Want to set exact protein, fat, or calorie targets yourself?"}</div>
              </div>
              <button class="btn btn-outline" type="button" id="obToggleCustomMacros" aria-expanded="${showCustomPanel}" aria-controls="obCustomPanel" style="padding:0.35rem 0.75rem;font-size:0.78rem;min-height:44px">${showCustomPanel ? "Reset to Auto" : "Set Custom Numbers"}</button>
            </div>
            <div class="ob-custom-grid" id="obCustomPanel"${showCustomPanel ? "" : " hidden"}>
              <div><label class="field-label" for="obCustomCal">Calories</label><input class="ob-custom-input num" id="obCustomCal" type="number" min="500" max="15000" value="${computed.cal}"/></div>
              <div><label class="field-label" for="obCustomProt">Protein (g)</label><input class="ob-custom-input num" id="obCustomProt" type="number" min="10" max="1000" value="${computed.prot}"/></div>
              <div><label class="field-label" for="obCustomCarb">Carbs (g)</label><input class="ob-custom-input num" id="obCustomCarb" type="number" min="0" max="2000" value="${computed.carb}"/></div>
              <div><label class="field-label" for="obCustomFat">Fat (g)</label><input class="ob-custom-input num" id="obCustomFat" type="number" min="0" max="1000" value="${computed.fat}"/></div>
            </div>
          </div>`;
      }

      const finishLabel = escapeHtml(options.finishLabel || "Save Plan & Start");
      const obBody = document.getElementById("obBody");
      const card = document.createElement("div");
      card.className = isStepChange ? "ob-step-card is-entering" : "ob-step-card";
      card.innerHTML = `
        ${bodyHtml}
        <div class="ob-nav-foot">
          <button class="btn btn-outline" type="button" id="obPrevBtn" ${stepIdx === 0 ? "disabled style='opacity:0.45;cursor:not-allowed'" : ""}>Back</button>
          <button class="btn btn-primary btn-lg" type="button" id="obNextBtn">${stepIdx === TOTAL_STEPS - 1 ? finishLabel : "Continue"}</button>
        </div>`;
      obBody.innerHTML = "";
      obBody.appendChild(card);

      if (isStepChange) {
        overlay.scrollTop = 0;
      }

      document.getElementById("obPrevBtn").onclick = () => {
        if (stepIdx > 0) {
          stepIdx--;
          render("obStepHeading");
        }
      };

      document.getElementById("obNextBtn").onclick = () => {
        window.ntSaveOnboardingDraft(state);
        if (stepIdx < TOTAL_STEPS - 1) {
          stepIdx++;
          render("obStepHeading");
        } else {
          const finalPlan = window.ntComputePlan(state);
          const payload = buildPayload(finalPlan);
          window.ntSaveOnboardingDraft(payload);
          teardownWizard();
          restoreFocus();
          if (typeof options.onComplete === "function") options.onComplete(payload, finalPlan);
        }
      };

      // Bind step-specific interactive widgets (in-place updates, no full re-render on option taps)
      if (stepIdx === 1) {
        card.querySelectorAll("[data-exp]").forEach((btn) => {
          btn.onclick = () => {
            const nextExp = btn.dataset.exp;
            if (!VALID_EXPERIENCE.includes(nextExp)) return;
            state.experienceLevel = nextExp;
            showCustomPanel = Boolean(state.customMacros || nextExp === "expert" || nextExp === "pro");
            updateGroupSelection(card, "[data-exp]", "exp", nextExp);
          };
        });
      } else if (stepIdx === 2) {
        const ctl = bindRuler("obAgeRuler", (v) => {
          state.age = v;
          const el = document.getElementById("obAgeDisplay");
          if (el) el.textContent = `${v} yrs`;
        }, (v) => `${v} years`);
        if (ctl) activeCleanups.push(ctl.destroy);
        document.getElementById("ageMinus").onclick = () => ctl && ctl.nudge(-1);
        document.getElementById("agePlus").onclick = () => ctl && ctl.nudge(1);
      } else if (stepIdx === 3) {
        const updateBmi = () => {
          const p = window.ntComputePlan(state);
          const el = document.getElementById("obBmiLive");
          if (el) el.textContent = p.bmi;
        };
        const hCtl = bindRuler("obHeightRuler", (v) => {
          state.heightCm = state.unitSystem === "imperial" ? Math.round(v * 2.54) : v;
          const el = document.getElementById("obHeightDisplay");
          if (el) el.textContent = formatHeight(state.heightCm, state.unitSystem);
          updateBmi();
        }, (v) => state.unitSystem === "imperial" ? formatHeight(v * 2.54, "imperial") : `${v} cm`);
        const wCtl = bindRuler("obWeightRuler", (v) => {
          state.weightKg = state.unitSystem === "imperial" ? Math.round((v / 2.20462) * 10) / 10 : v;
          const el = document.getElementById("obWeightDisplay");
          if (el) el.textContent = formatWeight(state.weightKg, state.unitSystem);
          updateBmi();
        }, (v) => state.unitSystem === "imperial" ? `${v} lbs` : `${v} kg`);
        if (hCtl) activeCleanups.push(hCtl.destroy);
        if (wCtl) activeCleanups.push(wCtl.destroy);
        document.getElementById("hMinus").onclick = () => hCtl && hCtl.nudge(-1);
        document.getElementById("hPlus").onclick = () => hCtl && hCtl.nudge(1);
        document.getElementById("wMinus").onclick = () => wCtl && wCtl.nudge(-1);
        document.getElementById("wPlus").onclick = () => wCtl && wCtl.nudge(1);
        document.getElementById("obUnitToggle").onclick = () => {
          state.unitSystem = state.unitSystem === "metric" ? "imperial" : "metric";
          render("obUnitToggle");
        };
      } else if (stepIdx === 4) {
        const nvSection = document.getElementById("obNvFreqSection");
        card.querySelectorAll("[data-diet]").forEach((btn) => {
          btn.onclick = () => {
            const nextDiet = btn.dataset.diet;
            if (!VALID_DIETS.includes(nextDiet)) return;
            state.dietType = nextDiet;
            if (nextDiet === "non-veg" && state.nonVegFrequency === "none") {
              state.nonVegFrequency = "3-5";
            }
            updateGroupSelection(card, "[data-diet]", "diet", nextDiet);
            if (nvSection) {
              nvSection.hidden = nextDiet !== "non-veg";
              if (nextDiet === "non-veg") {
                updateGroupSelection(nvSection, "[data-nvfreq]", "nvfreq", state.nonVegFrequency);
              }
            }
          };
        });
        card.querySelectorAll("[data-nvfreq]").forEach((btn) => {
          btn.onclick = () => {
            const nextFreq = btn.dataset.nvfreq;
            if (!["1-2", "3-5", "daily"].includes(nextFreq)) return;
            state.nonVegFrequency = nextFreq;
            updateGroupSelection(card, "[data-nvfreq]", "nvfreq", nextFreq);
          };
        });
      } else if (stepIdx === 5) {
        card.querySelectorAll("[data-goal]").forEach((btn) => {
          btn.onclick = () => {
            const nextGoal = btn.dataset.goal;
            if (!VALID_GOALS.includes(nextGoal)) return;
            state.goalType = nextGoal;
            if (nextGoal === "maintain") state.weeklyPaceKg = 0;
            else if (nextGoal === "recomp") state.weeklyPaceKg = -0.15;
            else if (nextGoal === "gain") state.weeklyPaceKg = 0.25;
            else state.weeklyPaceKg = -0.5;
            state.monthlyPaceKg = Math.round(state.weeklyPaceKg * 4 * 100) / 100;
            updateGroupSelection(card, "[data-goal]", "goal", nextGoal);
          };
        });
        card.querySelectorAll("[data-act]").forEach((btn) => {
          btn.onclick = () => {
            const nextAct = btn.dataset.act;
            if (!VALID_ACTIVITY.includes(nextAct)) return;
            state.activityLevel = nextAct;
            updateGroupSelection(card, "[data-act]", "act", nextAct);
          };
        });
      } else if (stepIdx === 6) {
        const range = document.getElementById("obWaterRange");
        const direct = document.getElementById("obWaterDirect");
        const fill = document.getElementById("obWaterFill");
        const valEl = document.getElementById("obWaterVal");
        const glassEl = document.getElementById("obWaterGlassLbl");
        const noteEl = document.getElementById("obWaterNote");

        const setNote = (msg) => {
          if (!noteEl) return;
          if (msg) {
            noteEl.textContent = msg;
            noteEl.hidden = false;
          } else {
            noteEl.textContent = "";
            noteEl.hidden = true;
          }
        };

        const syncPresetStyles = (litres) => {
          card.querySelectorAll("[data-wpreset]").forEach((btn) => {
            const pv = parseFloat(btn.dataset.wpreset);
            const isSel = Math.abs(litres - pv) < 0.01;
            btn.setAttribute("aria-pressed", isSel ? "true" : "false");
            btn.style.borderColor = isSel ? "var(--blue)" : "";
            btn.style.color = isSel ? "var(--blue)" : "";
          });
        };

        const updateWaterUI = (nextLitres, syncDirect, noteMsg) => {
          const snapped = clamp(Math.round((Number(nextLitres) || 2.5) * 4) / 4, 0.5, 20);
          state.dailyWaterLitres = snapped;
          const gMl = sanitizeGlassMl(state.waterGlassMl);
          const glasses = Math.max(1, Math.round((snapped * 1000) / gMl));
          if (valEl) valEl.textContent = `${fmtLitres(snapped)} / day`;
          if (glassEl) glassEl.textContent = `${glasses} × ${fmtGlassMl(gMl)}`;
          if (fill) fill.style.setProperty("--water-level", String(waterLevelRatio(snapped)));
          if (range) {
            range.value = String(waterLitresToSlider(snapped));
            range.setAttribute("aria-valuetext", `${fmtLitres(snapped)} per day`);
          }
          if (syncDirect && direct) {
            direct.value = String(snapped);
          }
          syncPresetStyles(snapped);
          setNote(noteMsg || "");
        };

        if (range) {
          range.addEventListener("input", () => {
            updateWaterUI(waterSliderToLitres(range.value), true, "");
          });
        }
        if (direct) {
          direct.addEventListener("input", () => {
            const rawStr = direct.value.trim();
            if (!rawStr) return;
            const raw = parseFloat(rawStr);
            if (!Number.isFinite(raw)) return;
            if (raw > 20) {
              direct.value = "20";
              updateWaterUI(20, false, `Maximum daily target is ${fmtLitres(20)} (clamped from ${fmtLitres(raw)}).`);
              return;
            }
            if (raw < 0.5) {
              updateWaterUI(0.5, false, "");
              return;
            }
            updateWaterUI(raw, false, "");
          });
          direct.addEventListener("change", () => {
            const raw = parseFloat(direct.value);
            if (!Number.isFinite(raw) || raw < 0.5) {
              updateWaterUI(0.5, true, `Minimum daily target is ${fmtLitres(0.5)}.`);
            } else if (raw > 20) {
              updateWaterUI(20, true, `Maximum daily target is ${fmtLitres(20)} (clamped from ${fmtLitres(raw)}).`);
            } else {
              updateWaterUI(raw, true, "");
            }
          });
        }
        card.querySelectorAll("[data-wpreset]").forEach((btn) => {
          btn.onclick = () => {
            updateWaterUI(parseFloat(btn.dataset.wpreset) || 2.5, true, "");
          };
        });
        card.querySelectorAll("[data-glassml]").forEach((btn) => {
          btn.onclick = () => {
            state.waterGlassMl = sanitizeGlassMl(btn.dataset.glassml);
            updateGroupSelection(card, "[data-glassml]", "glassml", state.waterGlassMl);
            updateWaterUI(state.dailyWaterLitres, false, noteEl && !noteEl.hidden ? noteEl.textContent : "");
          };
        });
      } else if (stepIdx === 7) {
        const isImp = state.unitSystem === "imperial";
        const moUnit = isImp ? "lbs / month" : "kg / month";
        card.querySelectorAll("[data-pace]").forEach((btn) => {
          btn.onclick = () => {
            const nextPace = parseFloat(btn.dataset.pace);
            if (!Number.isFinite(nextPace)) return;
            state.weeklyPaceKg = clamp(nextPace, -2, 2);
            state.monthlyPaceKg = clamp(Math.round(state.weeklyPaceKg * 4 * 100) / 100, -8, 8);
            updateGroupSelection(card, "[data-pace]", "pace", nextPace);
            const computed = window.ntComputePlan(state);
            const moDisp = isImp ? Math.round(computed.monthlyPaceKg * 2.20462 * 10) / 10 : computed.monthlyPaceKg;
            const moEl = document.getElementById("obPaceMo");
            const tgtEl = document.getElementById("obPaceTarget");
            const calEl = document.getElementById("obPaceCal");
            if (moEl) moEl.textContent = `${moDisp > 0 ? "+" : ""}${moDisp} ${moUnit}`;
            if (tgtEl) tgtEl.textContent = formatWeight(computed.targetWeightKg, state.unitSystem);
            if (calEl) calEl.textContent = `${computed.cal} kcal`;
          };
        });
      } else if (stepIdx === 8) {
        const toggleBtn = document.getElementById("obToggleCustomMacros");
        const panel = document.getElementById("obCustomPanel");
        const subEl = document.getElementById("obCustomSub");
        const cIn = document.getElementById("obCustomCal");
        const pIn = document.getElementById("obCustomProt");
        const cbIn = document.getElementById("obCustomCarb");
        const fIn = document.getElementById("obCustomFat");
        const bpCal = document.getElementById("obBpCal");
        const bpProt = document.getElementById("obBpProt");
        const bpOther = document.getElementById("obBpOtherMacros");

        const syncBlueprint = (p) => {
          if (bpCal) bpCal.textContent = String(p.cal);
          if (bpProt) bpProt.textContent = `${p.prot}g P`;
          if (bpOther) bpOther.textContent = `Carbs ${p.carb}g · Fat ${p.fat}g`;
        };

        const syncInputs = (p) => {
          if (cIn) cIn.value = String(p.cal);
          if (pIn) pIn.value = String(p.prot);
          if (cbIn) cbIn.value = String(p.carb);
          if (fIn) fIn.value = String(p.fat);
        };

        if (toggleBtn) {
          toggleBtn.onclick = () => {
            if (showCustomPanel) {
              state.customMacros = false;
              state.customCal = 0;
              state.customProt = 0;
              state.customCarb = 0;
              state.customFat = 0;
              showCustomPanel = false;
              const autoP = window.ntComputePlan(state);
              syncInputs(autoP);
              syncBlueprint(autoP);
              if (panel) panel.hidden = true;
              toggleBtn.textContent = "Set Custom Numbers";
              toggleBtn.setAttribute("aria-expanded", "false");
              if (subEl) subEl.textContent = "Want to set exact protein, fat, or calorie targets yourself?";
            } else {
              const autoP = window.ntComputePlan({ ...state, customMacros: false });
              showCustomPanel = true;
              syncInputs(autoP);
              if (panel) panel.hidden = false;
              toggleBtn.textContent = "Reset to Auto";
              toggleBtn.setAttribute("aria-expanded", "true");
              if (subEl) subEl.textContent = "Set your exact daily calories, protein, carbs, and fat targets.";
              if (cIn) cIn.focus();
            }
          };
        }

        const syncCustom = () => {
          const autoP = window.ntComputePlan({ ...state, customMacros: false });
          state.customMacros = true;
          const cRaw = cIn && cIn.value.trim();
          const pRaw = pIn && pIn.value.trim();
          const cbRaw = cbIn && cbIn.value.trim();
          const fRaw = fIn && fIn.value.trim();
          state.customCal = cRaw && Number.isFinite(parseInt(cRaw, 10)) ? clamp(parseInt(cRaw, 10), 500, 15000) : autoP.cal;
          state.customProt = pRaw && Number.isFinite(parseInt(pRaw, 10)) ? clamp(parseInt(pRaw, 10), 10, 1000) : autoP.prot;
          state.customCarb = cbRaw === "" ? 0 : (cbRaw && Number.isFinite(parseInt(cbRaw, 10)) ? clamp(parseInt(cbRaw, 10), 0, 2000) : autoP.carb);
          state.customFat = fRaw === "" ? 0 : (fRaw && Number.isFinite(parseInt(fRaw, 10)) ? clamp(parseInt(fRaw, 10), 0, 1000) : autoP.fat);
          syncBlueprint(window.ntComputePlan(state));
        };
        [cIn, pIn, cbIn, fIn].forEach((inp) => inp && inp.addEventListener("input", syncCustom));
      }

      if (focusTargetId) {
        const target = document.getElementById(focusTargetId);
        if (target && typeof target.focus === "function") {
          target.focus({ preventScroll: true });
        }
      }
    }

    document.body.style.overflow = "hidden";
    overlay.classList.add("open");
    render("obStepHeading");
  };
})();
