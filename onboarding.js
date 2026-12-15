// Interactive Animated Onboarding Wizard, Scroll Pickers & Plan Calculator for NutriTrac
(function () {
  const DRAFT_KEY = "nt_onboarding_draft";
  const TICK_WIDTH = 28;

  const DEFAULT_STATE = {
    age: 24,
    heightCm: 172,
    weightKg: 70,
    targetWeightKg: 66,
    unitSystem: "metric",
    dietType: "non-veg",
    nonVegFrequency: "3-5",
    goalType: "cut",
    activityLevel: "moderate",
    dailyWaterLitres: 2.25,
    waterGlassMl: 250,
    weeklyPaceKg: -0.5,
    monthlyPaceKg: -2.0
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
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

  window.ntComputePlan = function (s) {
    const state = Object.assign({}, DEFAULT_STATE, s || {});
    const age = clamp(Number(state.age) || 24, 13, 90);
    const heightCm = clamp(Number(state.heightCm) || 172, 120, 225);
    const weightKg = clamp(Number(state.weightKg) || 70, 35, 180);

    // Gender-neutral baseline metabolic estimate
    const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 78;
    const multMap = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725 };
    const tdee = bmr * (multMap[state.activityLevel] || 1.55);

    let weeklyPaceKg = Number(state.weeklyPaceKg);
    if (state.goalType === "maintain") weeklyPaceKg = 0;
    else if (state.goalType === "cut" && weeklyPaceKg >= 0) weeklyPaceKg = -0.5;
    else if (state.goalType === "gain" && weeklyPaceKg <= 0) weeklyPaceKg = 0.25;

    const monthlyPaceKg = Math.round(weeklyPaceKg * 4 * 100) / 100;
    const dailyDelta = (weeklyPaceKg * 7700) / 7;
    const cal = Math.round(clamp(tdee + dailyDelta, 1300, 4200) / 10) * 10;

    let protFactor = state.goalType === "maintain" ? 1.45 : 1.75;
    if (state.dietType === "veg") protFactor -= 0.15;
    else if (state.dietType === "non-veg" && state.nonVegFrequency === "daily") protFactor += 0.1;

    const prot = Math.round(clamp(weightKg * protFactor, 55, 240));
    const fat = Math.round(clamp((cal * 0.27) / 9, 35, 150));
    const carb = Math.round(Math.max(60, (cal - prot * 4 - fat * 9) / 4));

    const waterLitres = clamp(Math.round((Number(state.dailyWaterLitres) || 2.25) * 4) / 4, 1.0, 4.5);
    const waterGlassMl = [250, 500, 750, 1000].includes(Number(state.waterGlassMl)) ? Number(state.waterGlassMl) : 250;
    const waterGlasses = clamp(Math.round((waterLitres * 1000) / waterGlassMl), 1, 20);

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

  function buildRulerHTML(id, min, max, step, currentVal, majorEvery, formatTick) {
    const ticks = [];
    const total = Math.round((max - min) / step);
    const roundedCur = Math.round(currentVal);
    for (let i = 0; i <= total; i++) {
      const val = Math.round((min + i * step) * 10) / 10;
      const isMajor = i % majorEvery === 0;
      const isSel = Math.abs(val - roundedCur) < step / 2;
      const label = typeof formatTick === "function" ? formatTick(val) : String(val);
      ticks.push(
        `<div class="ob-ruler-tick${isMajor ? " major" : ""}${isSel ? " selected" : ""}" data-val="${val}" role="option" aria-selected="${isSel}">` +
          `${isMajor ? `<span class="ob-ruler-num">${label}</span>` : ""}` +
          `<span class="ob-ruler-mark"></span>` +
        `</div>`
      );
    }
    return `<div class="ob-ruler-wrap"><div class="ob-ruler-center"></div><div class="ob-ruler-track" id="${id}" data-min="${min}" data-max="${max}" data-step="${step}">${ticks.join("")}</div></div>`;
  }

  function bindRuler(id, onChange) {
    const track = document.getElementById(id);
    if (!track) return;
    const min = parseFloat(track.dataset.min);
    const max = parseFloat(track.dataset.max);
    const step = parseFloat(track.dataset.step);
    const ticks = Array.from(track.querySelectorAll(".ob-ruler-tick"));

    let currentIdx = Math.max(0, ticks.findIndex((t) => t.classList.contains("selected")));
    let suppressScrollUntil = 0;

    function setActiveByIndex(idx, smoothScroll) {
      const safeIdx = clamp(idx, 0, ticks.length - 1);
      currentIdx = safeIdx;
      ticks.forEach((t, i) => {
        t.classList.toggle("selected", i === safeIdx);
        t.setAttribute("aria-selected", i === safeIdx ? "true" : "false");
      });
      const val = Math.round((min + safeIdx * step) * 10) / 10;
      if (smoothScroll) {
        suppressScrollUntil = Date.now() + 260;
        track.scrollTo({ left: safeIdx * TICK_WIDTH, behavior: "smooth" });
      }
      onChange(val);
    }

    // Center initial tick immediately without jump animation
    track.scrollLeft = currentIdx * TICK_WIDTH;

    let scrollTimer = null;
    track.addEventListener("scroll", () => {
      if (Date.now() < suppressScrollUntil) return;
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        if (Date.now() < suppressScrollUntil) return;
        const idx = Math.round(track.scrollLeft / TICK_WIDTH);
        setActiveByIndex(idx, false);
      }, 45);
    });

    ticks.forEach((tick, i) => {
      tick.addEventListener("click", () => setActiveByIndex(i, true));
    });

    // Pointer drag support for desktop mouse users
    let dragging = false;
    let startX = 0;
    let startLeft = 0;
    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      dragging = true;
      startX = e.clientX;
      startLeft = track.scrollLeft;
      track.style.cursor = "grabbing";
    });
    const onWinMove = (e) => {
      if (!dragging) return;
      track.scrollLeft = startLeft - (e.clientX - startX);
    };
    const onWinUp = () => {
      if (!dragging) return;
      dragging = false;
      track.style.cursor = "grab";
    };
    window.addEventListener("pointermove", onWinMove);
    window.addEventListener("pointerup", onWinUp);

    return {
      nudge(deltaSteps) {
        setActiveByIndex(clamp(currentIdx + deltaSteps, 0, Math.round((max - min) / step)), true);
      },
      destroy() {
        window.removeEventListener("pointermove", onWinMove);
        window.removeEventListener("pointerup", onWinUp);
      }
    };
  }

  window.ntOpenOnboarding = function (opts) {
    const options = opts || {};
    const overlayId = options.overlayId || "onboardingOverlay";
    let overlay = document.getElementById(overlayId);
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = overlayId;
      overlay.className = "ob-overlay";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-label", "NutriTrac Setup Wizard");
      document.body.appendChild(overlay);
    }

    const saved = options.initialData || window.ntLoadOnboardingDraft() || {};
    const state = Object.assign({}, DEFAULT_STATE, saved);
    let stepIdx = typeof options.startStep === "number" ? options.startStep : 0;
    const TOTAL_STEPS = 8;
    let activeCleanups = [];

    function runCleanups() {
      activeCleanups.forEach((fn) => {
        try { fn(); } catch (_) {}
      });
      activeCleanups = [];
    }

    function closeWizard() {
      runCleanups();
      overlay.classList.remove("open");
      document.body.style.overflow = "";
      if (typeof options.onCancel === "function") options.onCancel();
    }

    function render() {
      runCleanups();
      const plan = window.ntComputePlan(state);
      const pct = Math.round(((stepIdx + 1) / TOTAL_STEPS) * 100);
      let bodyHtml = "";

      if (stepIdx === 0) {
        bodyHtml = `
          <div class="ob-kicker">Step 1 of ${TOTAL_STEPS} · Welcome to NutriTrac</div>
          <h2 class="ob-title">Here is how NutriTrac works in 30 seconds.</h2>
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
              <p class="ob-option-desc">Watch your remaining calories, Protein/Carbs/Fat bars, and 250ml water glasses update live.</p>
            </div>
            <div class="ob-tour-card">
              <div class="ob-tour-num">3</div>
              <div class="ob-option-title">Track Weekly Pace</div>
              <p class="ob-option-desc">Log quick weigh-ins inside Stats to watch your weekly &amp; monthly goal trajectory stay on track.</p>
            </div>
          </div>`;
      } else if (stepIdx === 1) {
        bodyHtml = `
          <div class="ob-kicker">Step 2 of ${TOTAL_STEPS} · Baseline</div>
          <h2 class="ob-title">How old are you?</h2>
          <p class="ob-sub">Scroll or drag the dial below—age calibrates your resting daily energy burn.</p>
          <div class="ob-picker-block">
            <div class="ob-picker-head">
              <span class="field-label" style="margin:0">Age</span>
              <div style="display:flex;align-items:center;gap:0.6rem">
                <button class="btn btn-outline" type="button" id="ageMinus" style="padding:0.25rem 0.65rem">−</button>
                <span class="ob-picker-val num" id="obAgeDisplay">${state.age} yrs</span>
                <button class="btn btn-outline" type="button" id="agePlus" style="padding:0.25rem 0.65rem">+</button>
              </div>
            </div>
            ${buildRulerHTML("obAgeRuler", 13, 90, 1, state.age, 5)}
          </div>`;
      } else if (stepIdx === 2) {
        const isImp = state.unitSystem === "imperial";
        const hIn = clamp(Math.round(state.heightCm / 2.54), 49, 87);
        const wLbs = clamp(Math.round(state.weightKg * 2.20462), 77, 365);
        bodyHtml = `
          <div class="ob-kicker">Step 3 of ${TOTAL_STEPS} · Body Metrics</div>
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem">
            <h2 class="ob-title">Scroll to set height &amp; weight.</h2>
            <button class="btn btn-outline" type="button" id="obUnitToggle">${isImp ? "Switch to cm / kg" : "Switch to ft / lbs"}</button>
          </div>
          <p class="ob-sub">Live BMI estimate: <strong class="num" id="obBmiLive">${plan.bmi}</strong></p>

          <div class="ob-picker-block">
            <div class="ob-picker-head">
              <span class="field-label" style="margin:0">Height</span>
              <div style="display:flex;align-items:center;gap:0.5rem">
                <button class="btn btn-outline" type="button" id="hMinus" style="padding:0.2rem 0.6rem">−</button>
                <span class="ob-picker-val num" id="obHeightDisplay">${formatHeight(state.heightCm, state.unitSystem)}</span>
                <button class="btn btn-outline" type="button" id="hPlus" style="padding:0.2rem 0.6rem">+</button>
              </div>
            </div>
            ${
              isImp
                ? buildRulerHTML("obHeightRuler", 49, 87, 1, hIn, 6, (v) => `${Math.floor(v / 12)}'${v % 12}"`)
                : buildRulerHTML("obHeightRuler", 125, 220, 1, Math.round(state.heightCm), 10)
            }
          </div>

          <div class="ob-picker-block">
            <div class="ob-picker-head">
              <span class="field-label" style="margin:0">Current Weight</span>
              <div style="display:flex;align-items:center;gap:0.5rem">
                <button class="btn btn-outline" type="button" id="wMinus" style="padding:0.2rem 0.6rem">−</button>
                <span class="ob-picker-val num" id="obWeightDisplay">${formatWeight(state.weightKg, state.unitSystem)}</span>
                <button class="btn btn-outline" type="button" id="wPlus" style="padding:0.2rem 0.6rem">+</button>
              </div>
            </div>
            ${
              isImp
                ? buildRulerHTML("obWeightRuler", 77, 365, 1, wLbs, 10)
                : buildRulerHTML("obWeightRuler", 35, 165, 1, Math.round(state.weightKg), 10)
            }
          </div>`;
      } else if (stepIdx === 3) {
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
        bodyHtml = `
          <div class="ob-kicker">Step 4 of ${TOTAL_STEPS} · Diet Style</div>
          <h2 class="ob-title">Vegetarian or Non-Veg?</h2>
          <p class="ob-sub">We keep your profile simple—just your diet type and, if non-veg, how often you eat it.</p>
          <div class="ob-option-grid cols-3">
            ${diets
              .map(
                (d) => `<button class="ob-option-card${state.dietType === d.id ? " selected" : ""}" type="button" data-diet="${d.id}">
                  <div class="ob-option-title">${d.title}</div>
                  <div class="ob-option-desc">${d.desc}</div>
                </button>`
              )
              .join("")}
          </div>
          ${
            state.dietType === "non-veg"
              ? `<div style="margin-top:1.3rem">
                  <div class="field-label" style="margin-bottom:0.45rem">How frequently do you eat non-veg?</div>
                  <div class="ob-option-grid cols-3" style="margin-top:0">
                    ${freqs
                      .map(
                        (f) => `<button class="ob-option-card${state.nonVegFrequency === f.id ? " selected" : ""}" type="button" data-nvfreq="${f.id}">
                          <div class="ob-option-title" style="font-size:0.95rem">${f.title}</div>
                          <div class="ob-option-desc">${f.desc}</div>
                        </button>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }`;
      } else if (stepIdx === 4) {
        const goals = [
          { id: "cut", title: "Fat Loss", desc: "Steady calorie deficit while keeping protein high." },
          { id: "maintain", title: "Maintain & Fuel", desc: "Stay at maintenance weight with clean energy." },
          { id: "gain", title: "Lean Muscle Gain", desc: "Controlled surplus for strength and recovery." }
        ];
        const acts = [
          { id: "sedentary", title: "Desk / Light Movement", desc: "Mostly seated work, under 4k steps/day" },
          { id: "light", title: "Lightly Active", desc: "1–3 workouts/week or brisk daily walks" },
          { id: "moderate", title: "Moderately Active", desc: "3–5 workouts/week or active routine" },
          { id: "active", title: "Very Active", desc: "6+ hard sessions/week or physical job" }
        ];
        bodyHtml = `
          <div class="ob-kicker">Step 5 of ${TOTAL_STEPS} · Goal &amp; Activity</div>
          <h2 class="ob-title">What are you aiming for?</h2>
          <p class="ob-sub">Pick your primary nutrition goal and how active a typical week looks.</p>
          <div class="ob-option-grid cols-3">
            ${goals
              .map(
                (g) => `<button class="ob-option-card${state.goalType === g.id ? " selected" : ""}" type="button" data-goal="${g.id}">
                  <div class="ob-option-title">${g.title}</div>
                  <div class="ob-option-desc">${g.desc}</div>
                </button>`
              )
              .join("")}
          </div>
          <div class="field-label" style="margin-top:1.25rem;margin-bottom:0.45rem">Weekly Activity Level</div>
          <div class="ob-option-grid" style="margin-top:0">
            ${acts
              .map(
                (a) => `<button class="ob-option-card${state.activityLevel === a.id ? " selected" : ""}" type="button" data-act="${a.id}">
                  <div class="ob-option-title" style="font-size:0.95rem">${a.title}</div>
                  <div class="ob-option-desc">${a.desc}</div>
                </button>`
              )
              .join("")}
          </div>`;
      } else if (stepIdx === 5) {
        const waterPct = Math.min(96, Math.round(((state.dailyWaterLitres - 0.5) / 4.0) * 100));
        const glassMl = [250, 500, 750, 1000].includes(Number(state.waterGlassMl)) ? Number(state.waterGlassMl) : 250;
        const glasses = Math.max(1, Math.round((state.dailyWaterLitres * 1000) / glassMl));
        const glassLbl = glassMl === 1000 ? "1L" : `${glassMl}ml`;
        const sizes = [
          { ml: 250, label: "250 ml", sub: "Standard glass" },
          { ml: 500, label: "500 ml", sub: "Tall glass / bottle" },
          { ml: 750, label: "750 ml", sub: "Gym shaker / flask" },
          { ml: 1000, label: "1 Liter", sub: "1L water bottle" }
        ];
        bodyHtml = `
          <div class="ob-kicker">Step 6 of ${TOTAL_STEPS} · Daily Hydration</div>
          <h2 class="ob-title">How much water do you drink daily?</h2>
          <p class="ob-sub">Pick your daily target and your preferred glass or bottle size (250ml up to 1L).</p>
          <div class="ob-water-viz">
            <div class="ob-water-vessel" aria-hidden="true">
              <div class="ob-water-level" id="obWaterFill" style="height:${waterPct}%"></div>
            </div>
            <div style="flex:1">
              <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:0.6rem">
                <span class="ob-picker-val num" id="obWaterVal" style="color:var(--blue)">${state.dailyWaterLitres} L / day</span>
                <span class="num" id="obWaterGlassLbl" style="font-weight:700;color:var(--text-2)">${glasses} × ${glassLbl}</span>
              </div>
              <input type="range" id="obWaterRange" min="1.0" max="4.5" step="0.25" value="${state.dailyWaterLitres}" style="width:100%;accent-color:var(--blue);cursor:pointer"/>
              <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-3);margin-top:0.3rem">
                <span>1.0 L</span><span>2.5 L (Recommended)</span><span>4.5 L</span>
              </div>
            </div>
          </div>
          <div class="field-label" style="margin-top:1.15rem;margin-bottom:0.45rem">Container / Glass Capacity</div>
          <div class="ob-option-grid" style="margin-top:0">
            ${sizes
              .map(
                (sz) => `<button class="ob-option-card${glassMl === sz.ml ? " selected" : ""}" type="button" data-glassml="${sz.ml}">
                  <div class="ob-option-title num" style="font-size:0.95rem">${sz.label}</div>
                  <div class="ob-option-desc">${sz.sub}</div>
                </button>`
              )
              .join("")}
          </div>`;
      } else if (stepIdx === 6) {
        let paceChoices;
        if (state.goalType === "maintain") {
          paceChoices = [{ val: 0, title: "Steady Maintenance", desc: "0.0 kg/week · 0.0 kg/month" }];
        } else if (state.goalType === "gain") {
          paceChoices = [
            { val: 0.25, title: "+0.25 kg / week", desc: "~ +1.0 kg per month (lean gain)" },
            { val: 0.4, title: "+0.40 kg / week", desc: "~ +1.6 kg per month (faster bulk)" }
          ];
        } else {
          paceChoices = [
            { val: -0.25, title: "−0.25 kg / week", desc: "~ −1.0 kg per month (gentle)" },
            { val: -0.5, title: "−0.50 kg / week", desc: "~ −2.0 kg per month (recommended)" },
            { val: -0.75, title: "−0.75 kg / week", desc: "~ −3.0 kg per month (focused)" }
          ];
        }
        const computed = window.ntComputePlan(state);
        bodyHtml = `
          <div class="ob-kicker">Step 7 of ${TOTAL_STEPS} · Weekly &amp; Monthly Progress Pace</div>
          <h2 class="ob-title">How fast do you want to progress?</h2>
          <p class="ob-sub">Choose a weekly &amp; monthly target—your in-app Progress Tracker measures real weigh-ins against this pace.</p>
          <div class="ob-option-grid${paceChoices.length === 3 ? " cols-3" : ""}">
            ${paceChoices
              .map(
                (p) => `<button class="ob-option-card${Math.abs(state.weeklyPaceKg - p.val) < 0.05 ? " selected" : ""}" type="button" data-pace="${p.val}">
                  <div class="ob-option-title num">${p.title}</div>
                  <div class="ob-option-desc">${p.desc}</div>
                </button>`
              )
              .join("")}
          </div>
          <div class="ob-picker-block" style="margin-top:1.15rem">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.75rem">
              <div>
                <div class="field-label" style="margin-bottom:0.15rem">1-Month Projection</div>
                <div class="num" style="font-size:1.15rem;font-weight:700">${computed.monthlyPaceKg > 0 ? "+" : ""}${computed.monthlyPaceKg} kg / month</div>
              </div>
              <div>
                <div class="field-label" style="margin-bottom:0.15rem">12-Week Target Weight</div>
                <div class="num" style="font-size:1.15rem;font-weight:700;color:var(--green)">${formatWeight(computed.targetWeightKg, state.unitSystem)}</div>
              </div>
              <div>
                <div class="field-label" style="margin-bottom:0.15rem">Daily Budget</div>
                <div class="num" style="font-size:1.15rem;font-weight:700;color:var(--accent)">${computed.cal} kcal</div>
              </div>
            </div>
          </div>`;
      } else {
        const computed = window.ntComputePlan(state);
        bodyHtml = `
          <div class="ob-kicker">Step 8 of ${TOTAL_STEPS} · Your Custom Blueprint</div>
          <h2 class="ob-title">Your NutriTrac plan is ready.</h2>
          <p class="ob-sub">Personalized for age ${state.age}, ${formatHeight(state.heightCm, state.unitSystem)}, ${formatWeight(state.weightKg, state.unitSystem)}, and ${state.dietType === "non-veg" ? `non-veg (${state.nonVegFrequency} days/wk)` : state.dietType}.</p>
          <div class="ob-blueprint-grid">
            <div class="ob-blueprint-cell">
              <div class="field-label">Daily Calories</div>
              <div class="num" style="font-size:1.5rem;font-weight:800;color:var(--accent)">${computed.cal}</div>
              <div style="font-size:0.76rem;color:var(--text-3)">kcal / day</div>
            </div>
            <div class="ob-blueprint-cell">
              <div class="field-label">Protein Target</div>
              <div class="num" style="font-size:1.5rem;font-weight:800;color:var(--blue)">${computed.prot}g</div>
              <div style="font-size:0.76rem;color:var(--text-3)">Carbs ${computed.carb}g · Fat ${computed.fat}g</div>
            </div>
            <div class="ob-blueprint-cell">
              <div class="field-label">Daily Water</div>
              <div class="num" style="font-size:1.5rem;font-weight:800;color:var(--blue)">${computed.waterLitres} L</div>
              <div style="font-size:0.76rem;color:var(--text-3)">${computed.waterGlasses} × ${computed.waterGlassMl === 1000 ? "1L" : computed.waterGlassMl + "ml"}</div>
            </div>
            <div class="ob-blueprint-cell">
              <div class="field-label">Weekly Pace</div>
              <div class="num" style="font-size:1.5rem;font-weight:800;color:var(--green)">${computed.weeklyPaceKg > 0 ? "+" : ""}${computed.weeklyPaceKg} kg</div>
              <div style="font-size:0.76rem;color:var(--text-3)">~${computed.monthlyPaceKg > 0 ? "+" : ""}${computed.monthlyPaceKg} kg / month</div>
            </div>
          </div>`;
      }

      overlay.innerHTML = `
        <div class="ob-topbar">
          <div class="brand" style="font-size:1.2rem;cursor:default"><span class="brand-mark" aria-hidden="true"></span><span>NutriTrac Setup</span></div>
          <div class="ob-progress-wrap">
            <div class="ob-progress-meta"><span>Personalizing Plan</span><span class="num">${pct}%</span></div>
            <div class="ob-progress-track"><div class="ob-progress-fill" style="width:${pct}%"></div></div>
          </div>
          ${options.allowClose !== false ? `<button class="btn btn-outline" type="button" id="obCloseBtn" aria-label="Close setup">Close</button>` : `<span></span>`}
        </div>
        <div class="ob-body">
          <div class="ob-step-card">
            ${bodyHtml}
            <div class="ob-nav-foot">
              <button class="btn btn-outline" type="button" id="obPrevBtn" ${stepIdx === 0 ? "disabled style='opacity:0.45;cursor:not-allowed'" : ""}>Back</button>
              <button class="btn btn-primary btn-lg" type="button" id="obNextBtn">${stepIdx === TOTAL_STEPS - 1 ? (options.finishLabel || "Save Plan & Start") : "Continue"}</button>
            </div>
          </div>
        </div>`;

      const closeBtn = document.getElementById("obCloseBtn");
      if (closeBtn) closeBtn.onclick = closeWizard;

      document.getElementById("obPrevBtn").onclick = () => {
        if (stepIdx > 0) {
          stepIdx--;
          render();
        }
      };

      document.getElementById("obNextBtn").onclick = () => {
        window.ntSaveOnboardingDraft(state);
        if (stepIdx < TOTAL_STEPS - 1) {
          stepIdx++;
          render();
        } else {
          const finalPlan = window.ntComputePlan(state);
          const payload = {
            age: Math.round(state.age),
            heightCm: Math.round(state.heightCm),
            weightKg: Math.round(state.weightKg * 10) / 10,
            startWeightKg: saved.startWeightKg ? Math.round(saved.startWeightKg * 10) / 10 : Math.round(state.weightKg * 10) / 10,
            targetWeightKg: finalPlan.targetWeightKg,
            unitSystem: state.unitSystem,
            dietType: state.dietType,
            nonVegFrequency: state.dietType === "non-veg" ? state.nonVegFrequency : "none",
            goalType: state.goalType,
            activityLevel: state.activityLevel,
            weeklyPaceKg: finalPlan.weeklyPaceKg,
            monthlyPaceKg: finalPlan.monthlyPaceKg,
            dailyWaterLitres: finalPlan.waterLitres,
            completedAt: new Date().toISOString()
          };
          runCleanups();
          window.ntSaveOnboardingDraft(payload);
          overlay.classList.remove("open");
          document.body.style.overflow = "";
          if (typeof options.onComplete === "function") options.onComplete(payload, finalPlan);
        }
      };

      // Bind step-specific interactive widgets
      if (stepIdx === 1) {
        const ctl = bindRuler("obAgeRuler", (v) => {
          state.age = v;
          const el = document.getElementById("obAgeDisplay");
          if (el) el.textContent = `${v} yrs`;
        });
        if (ctl) activeCleanups.push(ctl.destroy);
        document.getElementById("ageMinus").onclick = () => ctl && ctl.nudge(-1);
        document.getElementById("agePlus").onclick = () => ctl && ctl.nudge(1);
      } else if (stepIdx === 2) {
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
        });
        const wCtl = bindRuler("obWeightRuler", (v) => {
          state.weightKg = state.unitSystem === "imperial" ? Math.round((v / 2.20462) * 10) / 10 : v;
          const el = document.getElementById("obWeightDisplay");
          if (el) el.textContent = formatWeight(state.weightKg, state.unitSystem);
          updateBmi();
        });
        if (hCtl) activeCleanups.push(hCtl.destroy);
        if (wCtl) activeCleanups.push(wCtl.destroy);
        document.getElementById("hMinus").onclick = () => hCtl && hCtl.nudge(-1);
        document.getElementById("hPlus").onclick = () => hCtl && hCtl.nudge(1);
        document.getElementById("wMinus").onclick = () => wCtl && wCtl.nudge(-1);
        document.getElementById("wPlus").onclick = () => wCtl && wCtl.nudge(1);
        document.getElementById("obUnitToggle").onclick = () => {
          state.unitSystem = state.unitSystem === "metric" ? "imperial" : "metric";
          render();
        };
      } else if (stepIdx === 3) {
        overlay.querySelectorAll("[data-diet]").forEach((btn) => {
          btn.onclick = () => {
            state.dietType = btn.dataset.diet;
            if (state.dietType === "non-veg" && state.nonVegFrequency === "none") state.nonVegFrequency = "3-5";
            render();
          };
        });
        overlay.querySelectorAll("[data-nvfreq]").forEach((btn) => {
          btn.onclick = () => {
            state.nonVegFrequency = btn.dataset.nvfreq;
            render();
          };
        });
      } else if (stepIdx === 4) {
        overlay.querySelectorAll("[data-goal]").forEach((btn) => {
          btn.onclick = () => {
            state.goalType = btn.dataset.goal;
            if (state.goalType === "maintain") state.weeklyPaceKg = 0;
            else if (state.goalType === "gain") state.weeklyPaceKg = 0.25;
            else state.weeklyPaceKg = -0.5;
            render();
          };
        });
        overlay.querySelectorAll("[data-act]").forEach((btn) => {
          btn.onclick = () => {
            state.activityLevel = btn.dataset.act;
            render();
          };
        });
      } else if (stepIdx === 5) {
        const range = document.getElementById("obWaterRange");
        const updateWaterText = () => {
          const gMl = [250, 500, 750, 1000].includes(Number(state.waterGlassMl)) ? Number(state.waterGlassMl) : 250;
          const glasses = Math.max(1, Math.round((state.dailyWaterLitres * 1000) / gMl));
          const lbl = gMl === 1000 ? "1L" : `${gMl}ml`;
          document.getElementById("obWaterVal").textContent = `${state.dailyWaterLitres} L / day`;
          document.getElementById("obWaterGlassLbl").textContent = `${glasses} × ${lbl}`;
          document.getElementById("obWaterFill").style.height = `${Math.min(96, Math.round(((state.dailyWaterLitres - 0.5) / 4.0) * 100))}%`;
        };
        range.addEventListener("input", () => {
          state.dailyWaterLitres = parseFloat(range.value);
          updateWaterText();
        });
        overlay.querySelectorAll("[data-glassml]").forEach((btn) => {
          btn.onclick = () => {
            state.waterGlassMl = parseInt(btn.dataset.glassml, 10) || 250;
            render();
          };
        });
      } else if (stepIdx === 6) {
        overlay.querySelectorAll("[data-pace]").forEach((btn) => {
          btn.onclick = () => {
            state.weeklyPaceKg = parseFloat(btn.dataset.pace);
            state.monthlyPaceKg = Math.round(state.weeklyPaceKg * 4 * 100) / 100;
            render();
          };
        });
      }
    }

    document.body.style.overflow = "hidden";
    overlay.classList.add("open");
    render();
  };
})();
