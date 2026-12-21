// NutriTrac Landing Page & Auth Controller
(function () {
  "use strict";

  const NT = window.NT;
  const esc = NT.escapeHtml;
  const DRAFT_KEY = "nt_onboarding_draft";
  const FIRESTORE_SRC = "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js";

  const SAMPLES = [
    {
      name: "Masala Dosa & Sambar",
      photo: "assets/sample-dosa.jpg",
      webp: "assets/sample-dosa.webp",
      serving: "1 dosa + sambar (~340g) · Sample AI scan",
      course: "BREAKFAST",
      courseClass: "course-breakfast",
      kcal: 420,
      prot: 12,
      carb: 68,
      fat: 11,
      fiber: "7g",
      sugar: "5g",
      sodium: "580mg",
      iron: "2.6mg",
      calcium: "75mg",
      insight: "Fermented rice-lentil batter paired with lentil sambar delivers slow-digesting carbs and plant protein; watch coconut chutney portions for fat.",
      ingredients: [
        { name: "Crispy rice-urad dosa crepe", amount: "170g", note: "Fermented carbs & light protein" },
        { name: "Spiced potato masala filling", amount: "80g", note: "Potassium & complex starch" },
        { name: "Toor dal vegetable sambar", amount: "90g", note: "Fiber, folate & plant protein" }
      ],
      extraRows: [
        { course: "LUNCH", courseClass: "course-lunch", name: "Herb Chicken & Lentil Plate", prot: 46, carb: 58, fat: 19, kcal: 610 }
      ],
      dayTotal: { kcal: 1030, prot: 58, carb: 126, fat: 30, goal: 2000 }
    },
    {
      name: "Grilled Salmon Rice Bowl",
      photo: "assets/sample-salmon.jpg",
      webp: "assets/sample-salmon.webp",
      serving: "1 bowl (~390g) · Sample AI scan",
      course: "LUNCH",
      courseClass: "course-lunch",
      kcal: 540,
      prot: 42,
      carb: 44,
      fat: 21,
      fiber: "6g",
      sugar: "4g",
      sodium: "510mg",
      iron: "2.4mg",
      calcium: "90mg",
      insight: "High protein density with omega-3 rich fats and steamed greens, leaving comfortable calorie headroom for dinner.",
      ingredients: [
        { name: "Wild Atlantic grilled salmon", amount: "160g", note: "Complete protein & omega-3" },
        { name: "Steamed jasmine rice", amount: "130g", note: "Primary energy source" },
        { name: "Edamame & cucumber slaw", amount: "100g", note: "Plant fiber & vitamin C" }
      ],
      extraRows: [
        { course: "BREAKFAST", courseClass: "course-breakfast", name: "Greek Yogurt & Berries", prot: 24, carb: 28, fat: 10, kcal: 310 },
        { course: "DINNER", courseClass: "course-dinner", name: "Roasted Chickpea & Greens", prot: 18, carb: 56, fat: 18, kcal: 480 }
      ],
      dayTotal: { kcal: 1330, prot: 84, carb: 128, fat: 49, goal: 2000 }
    },
    {
      name: "Avocado Toast & Poached Eggs",
      photo: "assets/sample-avotoast.jpg",
      webp: "assets/sample-avotoast.webp",
      serving: "2 slices (~280g) · Sample AI scan",
      course: "BREAKFAST",
      courseClass: "course-breakfast",
      kcal: 460,
      prot: 19,
      carb: 34,
      fat: 28,
      fiber: "8g",
      sugar: "3g",
      sodium: "430mg",
      iron: "2.9mg",
      calcium: "82mg",
      insight: "Satiating monounsaturated fats and fiber slow glucose rise; pair with water or fruit to round out micronutrients.",
      ingredients: [
        { name: "Country sourdough toast", amount: "90g", note: "Whole-grain carbohydrate base" },
        { name: "Smashed Hass avocado", amount: "85g", note: "Fiber & monounsaturated fat" },
        { name: "Two poached eggs", amount: "105g", note: "Bioavailable protein & choline" }
      ],
      extraRows: [
        { course: "LUNCH", courseClass: "course-lunch", name: "Herb Chicken & Lentil Plate", prot: 46, carb: 58, fat: 19, kcal: 610 },
        { course: "DINNER", courseClass: "course-dinner", name: "Paneer & Millet Flatbread", prot: 32, carb: 64, fat: 30, kcal: 680 },
        { course: "SNACK", courseClass: "course-snack", name: "Spiced Almond & Date Shake", prot: 12, carb: 42, fat: 14, kcal: 340 }
      ],
      dayTotal: { kcal: 2090, prot: 109, carb: 198, fat: 91, goal: 2000 }
    }
  ];

  // -------------------------------------------------------------------------
  // Theme Sync (uses NT helpers & icons)
  // -------------------------------------------------------------------------

  let currentTheme = NT.getTheme();

  function syncThemeUI(t) {
    currentTheme = t === "dark" ? "dark" : "light";
    const isDark = currentTheme === "dark";
    const iconHtml = isDark ? NT.icons.sun : NT.icons.moon;
    const shortLabel = isDark ? "Light" : "Dark";
    const ariaLabel = isDark ? "Switch to light theme" : "Switch to dark theme";
    const mobileLabel = isDark ? "Switch to Stone Paper" : "Switch to OLED Dark";

    const pairs = [
      { btn: "themeToggle", icon: "themeIcon", label: "themeLabel", text: shortLabel },
      { btn: "authThemeToggle", icon: "authThemeIcon", label: "authThemeLabel", text: shortLabel },
      { btn: "mobileThemeToggle", icon: "mobileThemeIcon", label: "mobileThemeLabel", text: mobileLabel }
    ];
    pairs.forEach((p) => {
      const btn = document.getElementById(p.btn);
      const icon = document.getElementById(p.icon);
      const lbl = document.getElementById(p.label);
      if (btn) btn.setAttribute("aria-label", ariaLabel);
      if (icon) icon.innerHTML = iconHtml;
      if (lbl) lbl.textContent = p.text;
    });
  }

  function applyTheme(t) {
    const next = NT.applyTheme(t);
    NT.saveTheme(next);
    syncThemeUI(next);
  }

  function handleToggleTheme() {
    const next = NT.toggleTheme();
    syncThemeUI(next);
  }

  // Hydrate static icons from NT.icons (single source of truth)
  function initIcons() {
    const map = {
      ticketActionIcon: NT.icons.arrowRight,
      iconScanCamera: NT.icons.camera,
      iconScanCheck: NT.icons.check,
      iconScanInfo: NT.icons.info,
      authBackIcon: NT.icons.arrowLeft,
      navMenuIcon: NT.icons.menu
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = map[id];
    });
    document.querySelectorAll(".pw-eye").forEach((btn) => {
      btn.innerHTML = NT.icons.eye;
      btn.setAttribute("aria-pressed", "false");
    });
  }

  // -------------------------------------------------------------------------
  // Mobile Navigation Drawer
  // -------------------------------------------------------------------------

  const navMenuBtn = document.getElementById("navMenuBtn");
  const mobileNavMenu = document.getElementById("mobileNavMenu");
  const navMenuIcon = document.getElementById("navMenuIcon");

  function setMobileMenuOpen(open, restoreFocus) {
    if (!navMenuBtn || !mobileNavMenu) return;
    mobileNavMenu.hidden = !open;
    navMenuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    navMenuBtn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    if (navMenuIcon) {
      navMenuIcon.innerHTML = open ? NT.icons.close : NT.icons.menu;
    }
    if (!open && restoreFocus) {
      navMenuBtn.focus();
    }
  }

  if (navMenuBtn && mobileNavMenu) {
    navMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      setMobileMenuOpen(mobileNavMenu.hidden, false);
    });
    mobileNavMenu.querySelectorAll("a, button").forEach((el) => {
      el.addEventListener("click", () => {
        if (el.id !== "mobileThemeToggle") {
          setMobileMenuOpen(false, false);
        }
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !mobileNavMenu.hidden) {
        setMobileMenuOpen(false, true);
      }
    });
    document.addEventListener("click", (e) => {
      if (
        !mobileNavMenu.hidden &&
        !mobileNavMenu.contains(e.target) &&
        !navMenuBtn.contains(e.target)
      ) {
        setMobileMenuOpen(false, false);
      }
    });
    window.addEventListener("resize", NT.debounce(() => {
      if (window.innerWidth > 960 && !mobileNavMenu.hidden) {
        setMobileMenuOpen(false, false);
      }
    }, 100));
  }

  // -------------------------------------------------------------------------
  // Sample Plate Switcher (Hero Expo Ticket + Specimen AI Scanner)
  // -------------------------------------------------------------------------

  let activeSampleIdx = -1;
  let swapTimer = null;

  function updateSpecPhoto(s, isInitial) {
    const webpSource = document.getElementById("specPhotoWebp");
    const specPhoto = document.getElementById("specPhoto");
    if (!specPhoto) return;

    const nextAlt = "Overhead photograph of " + s.name;
    if (isInitial || NT.prefersReducedMotion()) {
      if (webpSource) webpSource.srcset = s.webp;
      specPhoto.src = s.photo;
      specPhoto.alt = nextAlt;
      specPhoto.classList.remove("is-swapping");
      return;
    }

    if (swapTimer) clearTimeout(swapTimer);
    specPhoto.classList.add("is-swapping");
    swapTimer = setTimeout(() => {
      swapTimer = null;
      const revealImg = () => specPhoto.classList.remove("is-swapping");
      specPhoto.addEventListener("load", revealImg, { once: true });
      specPhoto.addEventListener("error", revealImg, { once: true });
      if (webpSource) webpSource.srcset = s.webp;
      specPhoto.src = s.photo;
      specPhoto.alt = nextAlt;
      if (specPhoto.complete) revealImg();
    }, 110);
  }

  function selectSample(idx, isInitial) {
    const s = SAMPLES[idx];
    if (!s) return;
    if (!isInitial && idx === activeSampleIdx) return;
    activeSampleIdx = idx;

    // Strictly scope to hero & specimen switchers — never touch #demoGlassSizes
    document.querySelectorAll(".dish-switcher .dish-pill").forEach((pill, i) => {
      const active = i === idx;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-pressed", active ? "true" : "false");
    });
    document.querySelectorAll(".spec-dish-pills .spec-pill").forEach((pill, i) => {
      const active = i === idx;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const d = s.dayTotal;
    const remain = Math.max(0, d.goal - d.kcal);
    const ratio = Math.min(d.kcal / d.goal, 1);
    const circ = 2 * Math.PI * 29;

    const ring = document.getElementById("heroRingCircle");
    const statusEl = document.getElementById("heroTicketStatus");
    if (ring) {
      ring.setAttribute("stroke-dasharray", (ratio * circ).toFixed(1) + " " + circ.toFixed(1));
      ring.classList.remove("is-warn", "is-over");
    }
    if (statusEl) {
      statusEl.classList.remove("is-warn", "is-over");
      if (d.kcal > d.goal) {
        if (ring) ring.classList.add("is-over");
        statusEl.classList.add("is-over");
        statusEl.textContent = "+" + (d.kcal - d.goal) + " OVER";
      } else if (ratio >= 0.85) {
        if (ring) ring.classList.add("is-warn");
        statusEl.classList.add("is-warn");
        statusEl.textContent = "NEAR TARGET";
      } else {
        statusEl.textContent = "ON TARGET";
      }
    }

    const remainEl = document.getElementById("heroRingRemain");
    const metaEl = document.getElementById("heroTicketMeta");
    if (remainEl) remainEl.textContent = d.kcal > d.goal ? "0" : String(remain);
    if (metaEl) {
      metaEl.textContent = "TARGET " + d.goal.toLocaleString() + " KCAL · " + d.kcal.toLocaleString() + " LOGGED";
    }
    const protEl = document.getElementById("heroProt");
    const carbEl = document.getElementById("heroCarb");
    const fatEl = document.getElementById("heroFat");
    if (protEl) protEl.textContent = d.prot + "g";
    if (carbEl) carbEl.textContent = d.carb + "g";
    if (fatEl) fatEl.textContent = d.fat + "g";

    const extraHtml = s.extraRows.slice(0, 2).map((r) =>
      '<div class="ticket-row">' +
        "<div>" +
          '<span class="course-stamp ' + esc(r.courseClass) + '">' + esc(r.course) + "</span>" +
          '<div class="ticket-dish">' + esc(r.name) + "</div>" +
          '<div class="ticket-sub">' + esc(r.prot) + "g P · " + esc(r.carb) + "g C · " + esc(r.fat) + "g F</div>" +
        "</div>" +
        '<div class="ticket-kcal num">' + esc(r.kcal) + " kcal</div>" +
      "</div>"
    ).join("");

    const extraCountNote = s.extraRows.length > 2
      ? '<div class="ticket-extra-note">+ 1 more meal logged (' + esc(s.extraRows[2].name) + ", " + esc(s.extraRows[2].kcal) + " kcal)</div>"
      : "";

    const rowsEl = document.getElementById("heroTicketRows");
    if (rowsEl) {
      rowsEl.innerHTML =
        '<div class="ticket-row is-active">' +
          "<div>" +
            '<span class="course-stamp ' + esc(s.courseClass) + '">' + esc(s.course) + " · AI SCAN</span>" +
            '<div class="ticket-dish">' + esc(s.name) + "</div>" +
            '<div class="ticket-sub">' + esc(s.prot) + "g P · " + esc(s.carb) + "g C · " + esc(s.fat) + "g F</div>" +
          "</div>" +
          '<div class="ticket-kcal num">' + esc(s.kcal) + " kcal</div>" +
        "</div>" +
        extraHtml +
        extraCountNote;
    }

    updateSpecPhoto(s, Boolean(isInitial));

    const dishNameEl = document.getElementById("specDishName");
    const ingNameEl = document.getElementById("specIngName");
    const servingEl = document.getElementById("specServing");
    const calEl = document.getElementById("specCalories");
    if (dishNameEl) dishNameEl.textContent = s.name;
    if (ingNameEl) ingNameEl.textContent = s.name;
    if (servingEl) servingEl.textContent = s.serving;
    if (calEl) calEl.textContent = s.kcal + " kcal";

    const specRowsEl = document.getElementById("specRows");
    if (specRowsEl) {
      specRowsEl.innerHTML =
        '<div class="spec-row strong"><span>Protein</span><span class="num">' + esc(s.prot) + "g</span></div>" +
        '<div class="spec-row strong"><span>Total Carbohydrate</span><span class="num">' + esc(s.carb) + "g</span></div>" +
        '<div class="spec-row"><span>Dietary Fiber</span><span class="num">' + esc(s.fiber) + "</span></div>" +
        '<div class="spec-row"><span>Total Sugars</span><span class="num">' + esc(s.sugar) + "</span></div>" +
        '<div class="spec-row strong"><span>Total Fat</span><span class="num">' + esc(s.fat) + "g</span></div>" +
        '<div class="spec-row"><span>Sodium</span><span class="num">' + esc(s.sodium) + "</span></div>" +
        '<div class="spec-row"><span>Iron · Calcium</span><span class="num">' + esc(s.iron) + " · " + esc(s.calcium) + "</span></div>";
    }

    const insightEl = document.getElementById("specInsight");
    if (insightEl) {
      insightEl.innerHTML = "<strong>AI Note:</strong> " + esc(s.insight);
    }

    const ingRowsEl = document.getElementById("specIngRows");
    if (ingRowsEl) {
      ingRowsEl.innerHTML = s.ingredients.map((ing) =>
        '<div class="spec-row">' +
          "<div><strong>" + esc(ing.name) + '</strong><div class="spec-ing-note">' + esc(ing.note) + "</div></div>" +
          '<span class="num">' + esc(ing.amount) + "</span>" +
        "</div>"
      ).join("");
    }
  }

  // -------------------------------------------------------------------------
  // Accessible Tablist Helper (ArrowLeft/ArrowRight/Home/End)
  // -------------------------------------------------------------------------

  function bindTablist(containerId, onSelect) {
    const list = document.getElementById(containerId);
    if (!list) return;
    const tabs = Array.from(list.querySelectorAll('[role="tab"]'));
    tabs.forEach((tab, idx) => {
      tab.addEventListener("click", () => onSelect(tab));
      tab.addEventListener("keydown", (e) => {
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = tabs.length - 1;
        if (nextIdx === -1) return;
        e.preventDefault();
        const nextTab = tabs[nextIdx];
        onSelect(nextTab);
        nextTab.focus();
      });
    });
  }

  function switchSpecTab(tabName) {
    const tabs = [
      { key: "nutrition", tabId: "specTabNutrition", panelId: "specPanelNutrition" },
      { key: "ingredients", tabId: "specTabIngredients", panelId: "specPanelIngredients" }
    ];
    tabs.forEach((item) => {
      const active = item.key === tabName;
      const tab = document.getElementById(item.tabId);
      const panel = document.getElementById(item.panelId);
      if (tab) {
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
      }
      if (panel) {
        panel.classList.toggle("active", active);
        panel.hidden = !active;
      }
    });
  }

  // -------------------------------------------------------------------------
  // Interactive Hydration Preview (250ml–1L containers, up to 20L daily goals)
  // -------------------------------------------------------------------------

  let demoWater = 5;
  let demoGlassMl = 250;

  function renderDemoWater(val) {
    const total = Math.max(2, Math.round(2000 / demoGlassMl));
    demoWater = NT.clamp(val, 0, total);
    const cont = document.getElementById("demoGlasses");
    if (cont) {
      cont.innerHTML = Array.from({ length: total }, (_, i) => {
        const filled = i < demoWater;
        const n = i + 1;
        const vol = NT.fmtLitres((n * demoGlassMl) / 1000);
        return (
          '<button class="hd-glass' + (filled ? " filled" : "") + '" type="button" ' +
          'data-water-n="' + n + '" aria-pressed="' + (filled ? "true" : "false") + '" ' +
          'aria-label="Serving ' + n + " (" + esc(vol) + ')">' +
          '<span class="icon" style="width:18px;height:18px">' + NT.icons.drop + "</span>" +
          "</button>"
        );
      }).join("");
    }
    const countEl = document.getElementById("demoWaterCount");
    if (countEl) {
      const totalVol = NT.fmtLitres((demoWater * demoGlassMl) / 1000);
      countEl.innerHTML =
        '<span class="num">' + demoWater + " / " + total + '</span> (<span class="num">' + esc(totalVol) + "</span>)";
    }
  }

  function setDemoGlassMl(ml) {
    const prevMl = demoGlassMl;
    demoGlassMl = ml;
    document.querySelectorAll("#demoGlassSizes .dish-pill").forEach((b) => {
      const active = Number(b.dataset.glassMl) === ml;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const total = Math.max(2, Math.round(2000 / demoGlassMl));
    const nextCount = Math.min(total, Math.round((demoWater * prevMl) / demoGlassMl));
    const perEl = document.getElementById("demoGlassPerServing");
    if (perEl) {
      perEl.textContent = NT.fmtGlassMl(demoGlassMl) + " per serving · goals up to 20L daily";
    }
    renderDemoWater(nextCount);
  }

  // -------------------------------------------------------------------------
  // Lazy Loaders (Firestore SDK & Onboarding Wizard)
  // -------------------------------------------------------------------------

  let firestorePromise = null;
  function ensureFirestore() {
    if (window.ntDb) return Promise.resolve(window.ntDb);
    if (typeof window.ntEnsureDb === "function") {
      const existingDb = window.ntEnsureDb();
      if (existingDb) return Promise.resolve(existingDb);
    } else if (typeof firebase !== "undefined" && typeof firebase.firestore === "function") {
      try {
        window.ntDb = firebase.firestore();
        return Promise.resolve(window.ntDb);
      } catch (_) {}
    }
    if (firestorePromise) return firestorePromise;
    firestorePromise = new Promise((resolve, reject) => {
      const initDb = () => {
        try {
          const db = typeof window.ntEnsureDb === "function"
            ? window.ntEnsureDb()
            : (typeof firebase !== "undefined" && typeof firebase.firestore === "function" ? firebase.firestore() : null);
          if (!db) throw new Error("Firestore SDK unavailable.");
          window.ntDb = db;
          resolve(db);
        } catch (err) {
          firestorePromise = null;
          reject(err);
        }
      };
      const existing = document.querySelector('script[src*="firebase-firestore-compat.js"]');
      if (existing) {
        existing.addEventListener("load", initDb, { once: true });
        existing.addEventListener("error", () => {
          firestorePromise = null;
          reject(new Error("Could not load database service."));
        }, { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = FIRESTORE_SRC;
      s.async = true;
      s.onload = initDb;
      s.onerror = () => {
        firestorePromise = null;
        reject(new Error("Network error loading database service."));
      };
      document.head.appendChild(s);
    });
    return firestorePromise;
  }

  let onboardingPromise = null;
  function ensureOnboarding() {
    if (typeof window.ntOpenOnboarding === "function" && typeof window.ntComputePlan === "function") {
      return Promise.resolve();
    }
    if (onboardingPromise) return onboardingPromise;
    onboardingPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[href="onboarding.css"], link[data-nt-onboarding-css]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "onboarding.css";
        link.setAttribute("data-nt-onboarding-css", "1");
        document.head.appendChild(link);
      }
      const existing = document.querySelector('script[src="onboarding.js"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => {
          onboardingPromise = null;
          reject(new Error("Could not load setup wizard."));
        }, { once: true });
        return;
      }
      const s = document.createElement("script");
      s.src = "onboarding.js";
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        onboardingPromise = null;
        reject(new Error("Could not load setup wizard."));
      };
      document.head.appendChild(s);
    });
    return onboardingPromise;
  }

  function readStoredDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  // -------------------------------------------------------------------------
  // Auth Routing & View Switching
  // -------------------------------------------------------------------------

  const params = new URLSearchParams(window.location.search);
  let redirectOnAuth = params.get("landing") !== "1";
  let isSigningUp = false;
  let googleBusy = false;
  let isRedirecting = false;
  let onboardingBusy = false;

  function goApp() {
    if (isRedirecting) return;
    isRedirecting = true;
    window.location.href = "app.html";
  }

  function activeErrId() {
    const sp = document.getElementById("siPanelSignup");
    return sp && sp.classList.contains("active") ? "siSignupErr" : "siLoginErr";
  }

  function setBtnLoading(el, loading, label) {
    const b = typeof el === "string" ? document.getElementById(el) : el;
    if (!b) return;
    b.disabled = Boolean(loading);
    b.classList.toggle("is-loading", Boolean(loading));
    b.setAttribute("aria-busy", loading ? "true" : "false");
    const lbl = b.querySelector("[data-btn-label]");
    if (lbl) lbl.textContent = label;
    else b.textContent = label;
  }

  function setGoogleLoading(loading) {
    document.querySelectorAll("[data-google-btn]").forEach((btn) => {
      setBtnLoading(btn, loading, loading ? "Connecting..." : "Continue with Google");
    });
  }

  function triggerViewEnter(el) {
    if (!el || NT.prefersReducedMotion()) return;
    el.classList.remove("view-enter");
    void el.offsetWidth;
    el.classList.add("view-enter");
  }

  function updatePlanBannerFromPlan(plan, prefixText) {
    const banner = document.getElementById("obPlanReadyBanner");
    if (!banner || !plan) return;
    banner.hidden = false;
    banner.innerHTML =
      "<strong>" + esc(prefixText) + ' (<span class="num">' + esc(plan.cal) +
      ' kcal/day</span> · <span class="num">' + esc(plan.prot) +
      'g</span> protein · <span class="num">' + esc(plan.waterLitres) +
      "L</span> water).</strong> Create your account or sign in with Google below to save it privately.";
  }

  async function startOnboardingFlow(triggerBtn) {
    if (window.ntAuth && window.ntAuth.currentUser) {
      goApp();
      return;
    }
    if (onboardingBusy) return;
    onboardingBusy = true;
    const origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn && triggerBtn.id !== "ticketActionBtn") {
      setBtnLoading(triggerBtn, true, "Loading...");
    }
    try {
      await ensureOnboarding();
      if (typeof window.ntOpenOnboarding !== "function") {
        goSignIn("signup");
        return;
      }
      window.ntOpenOnboarding({
        finishLabel: "Create Account & Save Plan",
        onComplete: (_payload, plan) => {
          updatePlanBannerFromPlan(plan, "Plan ready");
          goSignIn("signup");
        }
      });
    } catch (_) {
      NT.toast("Setup wizard could not load. Opening sign up instead.", { type: "info" });
      goSignIn("signup");
    } finally {
      onboardingBusy = false;
      if (triggerBtn && triggerBtn.id !== "ticketActionBtn") {
        setBtnLoading(triggerBtn, false, origText);
      }
    }
  }

  function goSignIn(tab) {
    redirectOnAuth = true;
    setMobileMenuOpen(false, false);
    if (window.ntAuth && window.ntAuth.currentUser) {
      goApp();
      return;
    }
    const draft = readStoredDraft();
    if (draft && draft.completedAt) {
      ensureOnboarding()
        .then(() => {
          if (typeof window.ntComputePlan === "function") {
            updatePlanBannerFromPlan(window.ntComputePlan(draft), "Custom plan queued");
          }
        })
        .catch(() => {});
    }
    const landingPage = document.getElementById("landingPage");
    const signInPage = document.getElementById("signInPage");
    const skipLink = document.getElementById("skipLink");
    if (landingPage) {
      landingPage.classList.remove("active");
      landingPage.hidden = true;
    }
    if (signInPage) {
      signInPage.hidden = false;
      signInPage.classList.add("active");
      triggerViewEnter(signInPage);
    }
    if (skipLink) skipLink.setAttribute("href", "#authMain");
    siSwitch(tab || "login");
    NT.scrollToTop(window, true);
  }

  function goLanding() {
    const landingPage = document.getElementById("landingPage");
    const signInPage = document.getElementById("signInPage");
    const skipLink = document.getElementById("skipLink");
    if (signInPage) {
      signInPage.classList.remove("active");
      signInPage.hidden = true;
    }
    if (landingPage) {
      landingPage.hidden = false;
      landingPage.classList.add("active");
      triggerViewEnter(landingPage);
    }
    if (skipLink) skipLink.setAttribute("href", "#mainContent");
    NT.scrollToTop(window, true);
  }

  function siSwitch(tab) {
    const target = tab === "signup" ? "signup" : "login";
    ["login", "signup"].forEach((t) => {
      const capT = NT.cap(t);
      const active = t === target;
      const panel = document.getElementById("siPanel" + capT);
      const tabBtn = document.getElementById("siTab" + capT);
      if (panel) {
        panel.classList.toggle("active", active);
        panel.hidden = !active;
      }
      if (tabBtn) {
        tabBtn.classList.toggle("active", active);
        tabBtn.setAttribute("aria-selected", active ? "true" : "false");
        tabBtn.setAttribute("tabindex", active ? "0" : "-1");
      }
    });
    const heading = document.getElementById("authHeading");
    if (heading) {
      heading.textContent = target === "signup" ? "Create your NutriTrac ledger" : "Sign in to your ledger";
    }
    siClearErrors();
  }

  function siClearErrors() {
    ["siLoginErr", "siSignupErr"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "";
        el.classList.remove("show", "ok");
        el.setAttribute("role", "alert");
      }
    });
    document.querySelectorAll(".field-input").forEach((input) => {
      input.classList.remove("err");
      input.removeAttribute("aria-invalid");
    });
  }

  function markFieldErr(el) {
    if (!el) return;
    el.classList.add("err");
    el.setAttribute("aria-invalid", "true");
  }

  function siShowMsg(id, msg, isOk) {
    const el = document.getElementById(id);
    if (!el) return;
    el.setAttribute("role", isOk ? "status" : "alert");
    el.textContent = msg;
    el.classList.toggle("ok", Boolean(isOk));
    el.classList.add("show");
  }

  function siToggleEye(id, btn) {
    const input = document.getElementById(id);
    if (!input || !btn) return;
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.innerHTML = show ? NT.icons.eyeOff : NT.icons.eye;
    btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
    btn.setAttribute("aria-pressed", show ? "true" : "false");
  }

  function validEmail(e) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  }

  function siCheckStr(v) {
    const bar = document.getElementById("sBar2");
    const lbl = document.getElementById("sLbl2");
    if (!bar || !lbl) return;
    bar.classList.remove("is-red", "is-amber", "is-blue", "is-green");
    if (!v) {
      bar.style.setProperty("--progress", "0");
      lbl.textContent = "";
      lbl.style.color = "";
      return;
    }
    let s = 0;
    if (v.length >= 8) s++;
    if (/[A-Z]/.test(v)) s++;
    if (/[0-9]/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v)) s++;
    const lvls = [
      null,
      { p: "0.25", cls: "is-red", c: "var(--red)", t: "Weak — use at least 8 characters" },
      { p: "0.5", cls: "is-amber", c: "var(--amber)", t: "Fair" },
      { p: "0.75", cls: "is-blue", c: "var(--blue)", t: "Good" },
      { p: "1", cls: "is-green", c: "var(--green)", t: "Strong" }
    ];
    const lvl = lvls[Math.max(1, Math.min(s, 4))];
    bar.style.setProperty("--progress", lvl.p);
    bar.classList.add(lvl.cls);
    lbl.textContent = lvl.t;
    lbl.style.color = lvl.c;
  }

  async function siDoLogin() {
    siClearErrors();
    if (!window.ntAuth) {
      siShowMsg("siLoginErr", "Authentication service is still loading or blocked. Refresh and try again.");
      return;
    }
    const emailEl = document.getElementById("siLoginEmail");
    const passEl = document.getElementById("siLoginPass");
    const email = emailEl ? emailEl.value.trim() : "";
    const pass = passEl ? passEl.value : "";

    if (!email || !validEmail(email)) {
      markFieldErr(emailEl);
      siShowMsg("siLoginErr", "Enter a valid email address.");
      if (emailEl) emailEl.focus();
      return;
    }
    if (!pass) {
      markFieldErr(passEl);
      siShowMsg("siLoginErr", "Enter your password.");
      if (passEl) passEl.focus();
      return;
    }

    redirectOnAuth = true;
    setBtnLoading("siLoginBtn", true, "Working...");
    try {
      await window.ntAuth.signInWithEmailAndPassword(email, pass);
      goApp();
    } catch (e) {
      setBtnLoading("siLoginBtn", false, "Sign In to NutriTrac");
      const code = e && e.code;
      const isCred =
        code === "auth/user-not-found" ||
        code === "auth/wrong-password" ||
        code === "auth/invalid-credential";
      const msg = isCred
        ? "Invalid email or password."
        : code === "auth/invalid-email"
          ? "Enter a valid email address."
          : code === "auth/too-many-requests"
            ? "Too many attempts. Try again shortly."
            : code === "auth/network-request-failed"
              ? "Network error connecting to Firebase Auth. Check your connection."
              : (e && e.message) || "Unable to sign in.";
      // Only mark email red for invalid-email; leave neutral on network/rate-limit/invalid-credential
      if (code === "auth/invalid-email") {
        markFieldErr(emailEl);
      }
      siShowMsg("siLoginErr", msg);
    }
  }

  async function siDoSignup() {
    siClearErrors();
    if (!window.ntAuth) {
      siShowMsg("siSignupErr", "Authentication service is still loading or blocked. Refresh and try again.");
      return;
    }
    const firstEl = document.getElementById("siFirst");
    const lastEl = document.getElementById("siLast");
    const emailEl = document.getElementById("siSignupEmail");
    const passEl = document.getElementById("siSignupPass");
    const confEl = document.getElementById("siConfirm");

    const first = firstEl ? firstEl.value.trim() : "";
    const last = lastEl ? lastEl.value.trim() : "";
    const email = emailEl ? emailEl.value.trim() : "";
    const pass = passEl ? passEl.value : "";
    const conf = confEl ? confEl.value : "";

    if (!first || !last) {
      if (!first) markFieldErr(firstEl);
      if (!last) markFieldErr(lastEl);
      const msg = !first && !last
        ? "Enter both your first and last name."
        : !first
          ? "Enter your first name."
          : "Enter your last name.";
      siShowMsg("siSignupErr", msg);
      if (!first && firstEl) firstEl.focus();
      else if (lastEl) lastEl.focus();
      return;
    }
    if (!email || !validEmail(email)) {
      markFieldErr(emailEl);
      siShowMsg("siSignupErr", "Enter a valid email address.");
      if (emailEl) emailEl.focus();
      return;
    }
    if (pass.length < 8) {
      markFieldErr(passEl);
      siShowMsg("siSignupErr", "Password must be at least 8 characters.");
      if (passEl) passEl.focus();
      return;
    }
    if (pass !== conf) {
      markFieldErr(confEl);
      siShowMsg("siSignupErr", "Passwords do not match.");
      if (confEl) confEl.focus();
      return;
    }

    redirectOnAuth = true;
    isSigningUp = true;
    setBtnLoading("siSignupBtn", true, "Working...");

    // Lazy-load Firestore in parallel with Auth account creation
    const dbPromise = ensureFirestore().catch(() => null);

    try {
      const cred = await window.ntAuth.createUserWithEmailAndPassword(email, pass);
      const db = await dbPromise;
      const tasks = [cred.user.updateProfile({ displayName: first + " " + last })];
      if (db) {
        tasks.push(
          db.collection("users").doc(cred.user.uid).set(
            { firstName: first, lastName: last, email: email, joined: new Date().toISOString() },
            { merge: true }
          )
        );
      }
      await Promise.allSettled(tasks);
      isSigningUp = false;
      goApp();
    } catch (e) {
      isSigningUp = false;
      setBtnLoading("siSignupBtn", false, "Create My Account");
      const code = e && e.code;
      const msg =
        code === "auth/email-already-in-use"
          ? "An account with that email already exists. Sign in instead."
          : code === "auth/invalid-email"
            ? "Enter a valid email address."
            : code === "auth/weak-password"
              ? "Choose a stronger password (at least 8 characters)."
              : code === "auth/network-request-failed"
                ? "Network error connecting to Firebase Auth. Check your connection."
                : (e && e.message) || "Could not create account.";
      if (code === "auth/email-already-in-use" || code === "auth/invalid-email") {
        markFieldErr(emailEl);
      } else if (code === "auth/weak-password") {
        markFieldErr(passEl);
      }
      siShowMsg("siSignupErr", msg);
    }
  }

  async function siGoogleAuth() {
    const errId = activeErrId();
    siClearErrors();
    if (!window.ntAuth || typeof firebase === "undefined" || !firebase.auth) {
      siShowMsg(errId, "Google Sign-In is still loading or blocked. Refresh and try again.");
      return;
    }
    if (googleBusy) return;
    googleBusy = true;
    redirectOnAuth = true;
    setGoogleLoading(true);
    try {
      const provider = new firebase.auth.GoogleAuthProvider();
      await window.ntAuth.signInWithPopup(provider);
      goApp();
    } catch (e) {
      const code = e && e.code;
      if (code === "auth/unauthorized-domain") {
        siShowMsg(
          errId,
          "Google Sign-In is not enabled for " + window.location.hostname +
          " yet. Add it to Firebase Auth Authorized Domains, use Email & Password, or sign in at https://nutritrac.in."
        );
      } else if (code === "auth/popup-blocked") {
        siShowMsg(
          errId,
          "Google popup could not connect (popups may be blocked, or " + window.location.hostname +
          " is not yet in Firebase Authorized Domains). Allow popups, use Email & Password below, or open https://nutritrac.in."
        );
      } else if (code !== "auth/popup-closed-by-user" && code !== "auth/cancelled-popup-request") {
        siShowMsg(errId, "Google sign-in failed: " + ((e && e.message) || code || "unknown error"));
      }
    } finally {
      googleBusy = false;
      if (!isRedirecting) setGoogleLoading(false);
    }
  }

  async function siForgot(e) {
    e.preventDefault();
    siClearErrors();
    if (!window.ntAuth) {
      siShowMsg("siLoginErr", "Authentication service unavailable. Refresh and try again.");
      return;
    }
    const emailEl = document.getElementById("siLoginEmail");
    const em = emailEl ? emailEl.value.trim() : "";
    if (!em || !validEmail(em)) {
      markFieldErr(emailEl);
      siShowMsg("siLoginErr", "Enter your account email above first, then click Forgot password.");
      if (emailEl) emailEl.focus();
      return;
    }
    try {
      await window.ntAuth.sendPasswordResetEmail(em);
      siShowMsg("siLoginErr", "Password reset email sent to " + em + ".", true);
    } catch (err) {
      const code = err && err.code;
      siShowMsg(
        "siLoginErr",
        code === "auth/user-not-found"
          ? "No account found with that email."
          : code === "auth/network-request-failed"
            ? "Network error connecting to Firebase Auth. Check your connection."
            : (err && err.message) || "Unable to send reset email."
      );
    }
  }

  // -------------------------------------------------------------------------
  // Scroll Reveals
  // -------------------------------------------------------------------------

  function initScrollReveals() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window) || NT.prefersReducedMotion()) {
      els.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    els.forEach((el) => io.observe(el));
  }

  // -------------------------------------------------------------------------
  // Event Wiring & Boot
  // -------------------------------------------------------------------------

  function bindEvents() {
    const brandHomeBtn = document.getElementById("brandHomeBtn");
    if (brandHomeBtn) brandHomeBtn.addEventListener("click", () => NT.scrollToTop(window, false));

    ["themeToggle", "authThemeToggle", "mobileThemeToggle"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", handleToggleTheme);
    });

    ["navSignInBtn", "mobileSignInBtn", "heroSignInBtn", "closeSignInBtn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => goSignIn("login"));
    });

    ["navStartBtn", "mobileStartBtn", "heroStartBtn", "ticketActionBtn", "closeStartBtn"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener("click", () => startOnboardingFlow(el));
    });

    document.querySelectorAll(".dish-switcher .dish-pill, .spec-dish-pills .spec-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.sampleIdx, 10);
        if (!Number.isNaN(idx)) selectSample(idx, false);
      });
    });

    bindTablist("specTabs", (tab) => switchSpecTab(tab.dataset.specTab));
    bindTablist("authTabs", (tab) => siSwitch(tab.dataset.authTab));

    document.querySelectorAll("#demoGlassSizes .dish-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ml = parseInt(btn.dataset.glassMl, 10);
        if (ml > 0) setDemoGlassMl(ml);
      });
    });

    const demoGlasses = document.getElementById("demoGlasses");
    if (demoGlasses) {
      demoGlasses.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-water-n]");
        if (!btn) return;
        const n = parseInt(btn.dataset.waterN, 10);
        if (n > 0) renderDemoWater(demoWater === n ? n - 1 : n);
      });
    }

    const demoResetBtn = document.getElementById("demoWaterResetBtn");
    if (demoResetBtn) demoResetBtn.addEventListener("click", () => renderDemoWater(0));

    const authBackBtn = document.getElementById("authBackBtn");
    if (authBackBtn) authBackBtn.addEventListener("click", goLanding);

    const loginForm = document.getElementById("siPanelLogin");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        siDoLogin();
      });
    }

    const signupForm = document.getElementById("siPanelSignup");
    if (signupForm) {
      signupForm.addEventListener("submit", (e) => {
        e.preventDefault();
        siDoSignup();
      });
    }

    const forgotLink = document.getElementById("siForgotLink");
    if (forgotLink) forgotLink.addEventListener("click", siForgot);

    const signupPass = document.getElementById("siSignupPass");
    if (signupPass) {
      signupPass.addEventListener("input", () => siCheckStr(signupPass.value));
    }

    document.querySelectorAll(".pw-eye").forEach((btn) => {
      btn.addEventListener("click", () => siToggleEye(btn.dataset.eyeTarget, btn));
    });

    document.querySelectorAll("[data-google-btn]").forEach((btn) => {
      btn.addEventListener("click", siGoogleAuth);
    });
  }

  // Initialize UI
  initIcons();
  syncThemeUI(currentTheme);
  selectSample(0, true);
  renderDemoWater(5);
  bindEvents();
  initScrollReveals();

  // Apply URL query parameters cleanly
  const themeParam = params.get("theme");
  if (themeParam === "dark" || themeParam === "light") applyTheme(themeParam);
  if (params.get("auth") === "login") goSignIn("login");
  else if (params.get("auth") === "signup") goSignIn("signup");
  if (params.get("onboarding") === "1") startOnboardingFlow(null);

  // Firebase Auth listener: redirect authenticated users unless viewing ?landing=1
  if (window.ntAuth) {
    window.ntAuth.onAuthStateChanged((user) => {
      if (user && !isSigningUp) {
        if (!redirectOnAuth) {
          ["openWorkspaceBtn", "mobileOpenWorkspaceBtn"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.hidden = false;
          });
          ["navSignInBtn", "navStartBtn", "mobileSignInBtn", "mobileStartBtn"].forEach((id) => {
            const el = document.getElementById(id);
            if (el) el.hidden = true;
          });
        } else {
          goApp();
        }
      }
    });
  }
})();
