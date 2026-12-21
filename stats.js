/* NutriTrac — Real-Data Statistics Engine (stats.js)
 * Powers the Stats & Progress workspace view inside app.html (#statsMount).
 * Zero invented values: missing past days are "No data", future days are "Upcoming",
 * and averages/hit-rates are computed strictly over logged elapsed days.
 */
(() => {
  "use strict";

  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const MONTH_SHORT = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];
  const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const KG_TO_LB = 2.20462;
  const MS_PER_DAY = 86400000;
  const VALID_PERIODS = ["week", "month", "year"];

  const boundContainers = new WeakSet();

  const uiState = {
    period: "week",
    anchorKey: null,
    selectedBucketKey: null,
    showPeriodTable: false,
    showWeightTable: false,
    showAllWeights: false,
    confirmDeleteWtDate: null,
    lastContainer: null,
    lastState: null,
    lastCallbacks: null
  };

  /* -------------------- Shared NT wrappers with safe fallbacks -------------------- */

  function getNT() {
    return (typeof window !== "undefined" && window.NT) ? window.NT : {};
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function escapeHtml(val) {
    const nt = getNT();
    if (typeof nt.escapeHtml === "function") return String(nt.escapeHtml(val == null ? "" : String(val)));
    return String(val == null ? "" : val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function round(val, decimals = 0) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    const f = Math.pow(10, decimals);
    return Math.round(n * f) / f;
  }

  function cap(s) {
    const str = String(s || "");
    if (!str) return "";
    const nt = getNT();
    if (typeof nt.cap === "function") return String(nt.cap(str));
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function parseDateKey(key) {
    if (typeof key !== "string" || !ISO_DATE_RE.test(key)) return null;
    const [y, m, d] = key.split("-").map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function dateKey(dt) {
    if (!(dt instanceof Date) || Number.isNaN(dt.getTime())) return localToday();
    const nt = getNT();
    if (typeof nt.dateKey === "function") {
      const res = nt.dateKey(dt);
      if (typeof res === "string" && ISO_DATE_RE.test(res)) return res;
    }
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function localToday() {
    const nt = getNT();
    if (typeof nt.localToday === "function") {
      const res = nt.localToday();
      if (typeof res === "string" && ISO_DATE_RE.test(res)) return res;
    }
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }

  function addDays(key, delta) {
    const nt = getNT();
    if (typeof nt.addDays === "function") {
      const res = nt.addDays(key, delta);
      if (typeof res === "string" && ISO_DATE_RE.test(res)) return res;
      if (res instanceof Date && !Number.isNaN(res.getTime())) return dateKey(res);
    }
    const dt = parseDateKey(key);
    if (!dt) return localToday();
    dt.setDate(dt.getDate() + Number(delta || 0));
    return dateKey(dt);
  }

  function isLeapYear(year) {
    const nt = getNT();
    if (typeof nt.isLeapYear === "function") return Boolean(nt.isLeapYear(year));
    return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  }

  // Always uses 0-based monthIndex (0 = Jan, 1 = Feb, ..., 11 = Dec).
  function daysInMonth0(year, monthIndex0) {
    return new Date(year, monthIndex0 + 1, 0).getDate();
  }

  function startOfIsoWeek(key) {
    const nt = getNT();
    if (typeof nt.startOfIsoWeek === "function") {
      const res = nt.startOfIsoWeek(key);
      if (typeof res === "string" && ISO_DATE_RE.test(res)) return res;
      if (res instanceof Date && !Number.isNaN(res.getTime())) return dateKey(res);
    }
    const dt = parseDateKey(key);
    if (!dt) return localToday();
    // JS getDay(): 0=Sun..6=Sat -> ISO offset from Monday: Mon=0..Sun=6
    const offset = (dt.getDay() + 6) % 7;
    return addDays(key, -offset);
  }

  function fmtGlassMl(ml) {
    const n = Number(ml);
    if (!Number.isFinite(n) || n <= 0) return "250ml";
    if (n >= 1000) {
      return n % 1000 === 0 ? `${n / 1000}L` : `${round(n / 1000, 2)}L`;
    }
    return `${Math.round(n)}ml`;
  }

  function fmtLitres(litres) {
    if (litres == null || !Number.isFinite(Number(litres))) return "—";
    const nt = getNT();
    if (typeof nt.fmtLitres === "function") {
      const res = nt.fmtLitres(Number(litres));
      if (typeof res === "string" && res.trim()) return res;
    }
    return `${Number(litres).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1")}L`;
  }

  function formatWeight(kg, isImperial) {
    if (kg == null || !Number.isFinite(Number(kg))) return "—";
    const val = Number(kg);
    if (isImperial) return `${round(val * KG_TO_LB, 1)} lbs`;
    return `${round(val, 1)} kg`;
  }

  function formatWeightDelta(diffKg, isImperial) {
    if (diffKg == null || !Number.isFinite(Number(diffKg))) return "—";
    const v = round(isImperial ? Number(diffKg) * KG_TO_LB : Number(diffKg), 1);
    const unit = isImperial ? "lbs" : "kg";
    if (v === 0) return `0 ${unit}`;
    return `${v > 0 ? "+" : ""}${v} ${unit}`;
  }

  function getIcon(name) {
    const nt = getNT();
    if (nt.icons && nt.icons[name]) return nt.icons[name];
    const fallbacks = {
      chevLeft: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
      chevRight: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
      flame: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
      droplet: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
      edit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
      trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
      table: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/></svg>'
    };
    return fallbacks[name] || "";
  }

  /* -------------------- Date formatting -------------------- */

  function formatDayShort(key) {
    const dt = parseDateKey(key);
    if (!dt) return String(key || "");
    return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
  }

  function formatDayLong(key) {
    const dt = parseDateKey(key);
    if (!dt) return String(key || "");
    return `${WEEKDAY_SHORT[dt.getDay()]}, ${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
  }

  function formatRangeLabel(period, startKey, endKey) {
    const s = parseDateKey(startKey);
    const e = parseDateKey(endKey);
    if (!s || !e) return "";
    if (period === "week") {
      if (s.getFullYear() === e.getFullYear()) {
        return `${MONTH_SHORT[s.getMonth()]} ${s.getDate()} – ${MONTH_SHORT[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
      }
      return `${MONTH_SHORT[s.getMonth()]} ${s.getDate()}, ${s.getFullYear()} – ${MONTH_SHORT[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
    }
    if (period === "month") {
      return `${MONTH_NAMES[s.getMonth()]} ${s.getFullYear()}`;
    }
    return String(s.getFullYear());
  }

  /* -------------------- Core Statistical Calculations -------------------- */

  function isValidWaterEntry(waterByDate, key) {
    if (!waterByDate || typeof waterByDate !== "object") return false;
    if (!Object.prototype.hasOwnProperty.call(waterByDate, key)) return false;
    const raw = waterByDate[key];
    if (raw === undefined || raw === null || raw === "") return false;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0;
  }

  function computeMacroShares(prot, carb, fat) {
    const pCal = Math.max(0, Number(prot) || 0) * 4;
    const cCal = Math.max(0, Number(carb) || 0) * 4;
    const fCal = Math.max(0, Number(fat) || 0) * 9;
    const totalMacroCal = pCal + cCal + fCal;
    if (totalMacroCal <= 0) {
      return { protShare: 0, carbShare: 0, fatShare: 0, totalMacroCal: 0 };
    }
    // Largest-remainder rounding so shares always sum to 100%.
    const exact = [
      { k: "protShare", val: (pCal / totalMacroCal) * 100 },
      { k: "carbShare", val: (cCal / totalMacroCal) * 100 },
      { k: "fatShare", val: (fCal / totalMacroCal) * 100 }
    ];
    const floored = exact.map((x) => ({ k: x.k, base: Math.floor(x.val), rem: x.val - Math.floor(x.val) }));
    let remainder = 100 - floored.reduce((s, x) => s + x.base, 0);
    floored.slice().sort((a, b) => b.rem - a.rem).forEach((item) => {
      if (remainder > 0) {
        item.base += 1;
        remainder -= 1;
      }
    });
    const out = { protShare: 0, carbShare: 0, fatShare: 0, totalMacroCal: Math.round(totalMacroCal) };
    floored.forEach((x) => { out[x.k] = x.base; });
    return out;
  }

  function normalizeWeightLogs(rawLogs) {
    if (!Array.isArray(rawLogs)) return [];
    const byDate = new Map();
    for (const item of rawLogs) {
      if (!item || typeof item !== "object") continue;
      const d = typeof item.date === "string" ? item.date.trim() : "";
      const w = Number(item.weightKg);
      if (!parseDateKey(d) || !Number.isFinite(w) || w <= 0) continue;
      byDate.set(d, {
        date: d,
        weightKg: round(w, 1),
        note: typeof item.note === "string" ? item.note.trim() : ""
      });
    }
    return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  }

  function calcStreaks(meals, todayKeyInput) {
    const todayKey = parseDateKey(todayKeyInput) ? todayKeyInput : localToday();
    if (!Array.isArray(meals) || meals.length === 0) {
      return { current: 0, longest: 0, activeToday: false, activeYesterdayOnly: false };
    }
    const dateSet = new Set();
    for (const m of meals) {
      if (!m || typeof m !== "object") continue;
      const d = typeof m.date === "string" ? m.date.trim() : "";
      if (parseDateKey(d) && d <= todayKey) dateSet.add(d);
    }
    if (dateSet.size === 0) {
      return { current: 0, longest: 0, activeToday: false, activeYesterdayOnly: false };
    }

    const sorted = [...dateSet].sort((a, b) => a.localeCompare(b));
    let longest = 1;
    let run = 1;
    for (let i = 1; i < sorted.length; i++) {
      if (addDays(sorted[i - 1], 1) === sorted[i]) {
        run += 1;
        if (run > longest) longest = run;
      } else {
        run = 1;
      }
    }

    const activeToday = dateSet.has(todayKey);
    const yesterdayKey = addDays(todayKey, -1);
    const activeYesterdayOnly = !activeToday && dateSet.has(yesterdayKey);

    let current = 0;
    if (activeToday || activeYesterdayOnly) {
      let cursor = activeToday ? todayKey : yesterdayKey;
      while (dateSet.has(cursor)) {
        current += 1;
        cursor = addDays(cursor, -1);
      }
    }

    return { current, longest, activeToday, activeYesterdayOnly };
  }

  function buildDayBucket(key, mealsByDate, waterByDate, goals, waterGlassMl, waterGoalLitres, todayKey, isMonthView) {
    const dt = parseDateKey(key);
    const isFuture = key > todayKey;
    const isToday = key === todayKey;
    const entry = mealsByDate.get(key);
    const mealsCount = !isFuture && entry ? entry.count : 0;
    const hasData = mealsCount > 0;
    const rawCal = hasData ? entry.cal : 0;
    const rawProt = hasData ? entry.prot : 0;
    const rawCarb = hasData ? entry.carb : 0;
    const rawFat = hasData ? entry.fat : 0;

    const hasWaterData = !isFuture && isValidWaterEntry(waterByDate, key);
    const waterGlasses = hasWaterData ? Number(waterByDate[key]) : null;
    const waterLitres = hasWaterData ? round((waterGlasses * waterGlassMl) / 1000, 2) : null;
    const waterHit = hasWaterData ? waterLitres >= waterGoalLitres * 0.999 : false;

    const onTarget = hasData ? Math.abs(rawCal - goals.cal) <= goals.cal * 0.1 : false;

    return {
      key,
      kind: "day",
      label: isMonthView ? String(dt.getDate()) : WEEKDAY_SHORT[dt.getDay()],
      subLabel: isMonthView ? "" : String(dt.getDate()),
      fullLabel: formatDayLong(key),
      shortLabel: formatDayShort(key),
      isToday,
      isCurrent: isToday,
      isFuture,
      hasData,
      cal: hasData ? Math.round(rawCal) : null,
      rawCal: hasData ? rawCal : 0,
      prot: hasData ? round(rawProt, 1) : null,
      carb: hasData ? round(rawCarb, 1) : null,
      fat: hasData ? round(rawFat, 1) : null,
      rawProt: hasData ? rawProt : 0,
      rawCarb: hasData ? rawCarb : 0,
      rawFat: hasData ? rawFat : 0,
      mealsCount,
      totalMeals: mealsCount,
      loggedDays: hasData ? 1 : 0,
      elapsedDays: isFuture ? 0 : 1,
      onTargetDays: onTarget ? 1 : 0,
      onTarget,
      deltaCal: hasData ? Math.round(rawCal - goals.cal) : null,
      macroShares: hasData ? computeMacroShares(rawProt, rawCarb, rawFat) : null,
      hasWaterData,
      waterGlasses,
      waterLitres,
      waterHit
    };
  }

  function buildMonthWeekGroups(dayBuckets, goals) {
    if (!dayBuckets.length) return [];
    const groups = [];
    let current = [];
    for (const b of dayBuckets) {
      const dt = parseDateKey(b.key);
      // Start a new week chunk on Monday when there are already days in current
      if (current.length > 0 && dt.getDay() === 1) {
        groups.push(current);
        current = [];
      }
      current.push(b);
    }
    if (current.length > 0) groups.push(current);

    return groups.map((days, idx) => {
      const first = days[0];
      const last = days[days.length - 1];
      const firstD = parseDateKey(first.key).getDate();
      const lastD = parseDateKey(last.key).getDate();
      const monthAbbr = MONTH_SHORT[parseDateKey(first.key).getMonth()];
      const label = firstD === lastD ? `Wk ${idx + 1} · ${monthAbbr} ${firstD}` : `Wk ${idx + 1} · ${monthAbbr} ${firstD}–${lastD}`;
      const elapsed = days.filter((d) => !d.isFuture);
      const logged = elapsed.filter((d) => d.hasData);
      const isFuture = elapsed.length === 0;
      const sumCal = logged.reduce((s, d) => s + d.rawCal, 0);
      const sumProt = logged.reduce((s, d) => s + d.rawProt, 0);
      const sumCarb = logged.reduce((s, d) => s + d.rawCarb, 0);
      const sumFat = logged.reduce((s, d) => s + d.rawFat, 0);
      const onTargetDays = logged.filter((d) => d.onTarget).length;
      return {
        label,
        isFuture,
        hasData: logged.length > 0,
        loggedDays: logged.length,
        elapsedDays: elapsed.length,
        avgCal: logged.length ? Math.round(sumCal / logged.length) : null,
        avgProt: logged.length ? round(sumProt / logged.length, 1) : null,
        avgCarb: logged.length ? round(sumCarb / logged.length, 1) : null,
        avgFat: logged.length ? round(sumFat / logged.length, 1) : null,
        onTargetDays,
        goalCal: goals.cal,
        macroShares: logged.length ? computeMacroShares(sumProt, sumCarb, sumFat) : null
      };
    });
  }

  function computePeriodData(periodInput, anchorKeyInput, stateInput) {
    const period = VALID_PERIODS.includes(periodInput) ? periodInput : "week";
    const state = stateInput && typeof stateInput === "object" ? stateInput : {};
    const todayKey = parseDateKey(state.todayKey) ? state.todayKey : localToday();
    const todayDt = parseDateKey(todayKey);

    let anchorKey = parseDateKey(anchorKeyInput) ? anchorKeyInput : todayKey;
    if (anchorKey > todayKey) anchorKey = todayKey;

    const rawGoals = state.goals && typeof state.goals === "object" ? state.goals : {};
    const goals = {
      cal: Math.max(1, Number(rawGoals.cal) > 0 ? Math.round(Number(rawGoals.cal)) : 2000),
      prot: Math.max(0, Number(rawGoals.prot) >= 0 && rawGoals.prot !== "" && rawGoals.prot != null ? Math.round(Number(rawGoals.prot)) : 150),
      carb: Math.max(0, Number(rawGoals.carb) >= 0 && rawGoals.carb !== "" && rawGoals.carb != null ? Math.round(Number(rawGoals.carb)) : 250),
      fat: Math.max(0, Number(rawGoals.fat) >= 0 && rawGoals.fat !== "" && rawGoals.fat != null ? Math.round(Number(rawGoals.fat)) : 65)
    };

    const meals = Array.isArray(state.meals) ? state.meals : [];
    const waterByDate = state.waterByDate && typeof state.waterByDate === "object" ? state.waterByDate : {};
    const waterGlassMl = Number(state.waterGlassMl) > 0 ? Number(state.waterGlassMl) : 250;
    const waterGoalLitres = Number(state.waterGoalLitres) > 0 ? Number(state.waterGoalLitres) : 1.5;
    const isDemoMode = Boolean(state.isDemoMode);
    const onboarding = state.onboarding && typeof state.onboarding === "object" ? state.onboarding : null;
    const weightLogs = normalizeWeightLogs(state.weightLogs);

    const mealsByDate = new Map();
    let earliestDataDate = null;
    for (const m of meals) {
      if (!m || typeof m !== "object") continue;
      const d = typeof m.date === "string" ? m.date.trim() : "";
      if (!parseDateKey(d)) continue;
      if (d <= todayKey && (!earliestDataDate || d < earliestDataDate)) {
        earliestDataDate = d;
      }
      let acc = mealsByDate.get(d);
      if (!acc) {
        acc = { cal: 0, prot: 0, carb: 0, fat: 0, count: 0 };
        mealsByDate.set(d, acc);
      }
      acc.cal += Math.max(0, Number(m.cal) || 0);
      acc.prot += Math.max(0, Number(m.prot) || 0);
      acc.carb += Math.max(0, Number(m.carb) || 0);
      acc.fat += Math.max(0, Number(m.fat) || 0);
      acc.count += 1;
    }

    for (const k of Object.keys(waterByDate)) {
      if (parseDateKey(k) && k <= todayKey && isValidWaterEntry(waterByDate, k)) {
        if (!earliestDataDate || k < earliestDataDate) earliestDataDate = k;
      }
    }

    let startKey;
    let endKey;
    let isCurrentPeriod;
    let canGoNext;
    let prevAnchorKey;
    let nextAnchorKey;
    let buckets = [];
    let weekGroups = [];

    // Period-level daily accumulators (exact day-weighted means even in year view).
    let loggedDays = 0;
    let elapsedDays = 0;
    let totalMeals = 0;
    let sumCal = 0;
    let sumProt = 0;
    let sumCarb = 0;
    let sumFat = 0;
    let onTargetDays = 0;
    let loggedWaterDays = 0;
    let waterGoalHitDays = 0;
    let sumWaterL = 0;

    const anchorDt = parseDateKey(anchorKey);

    if (period === "week") {
      startKey = startOfIsoWeek(anchorKey);
      endKey = addDays(startKey, 6);
      const currentStartKey = startOfIsoWeek(todayKey);
      isCurrentPeriod = startKey === currentStartKey;
      canGoNext = startKey < currentStartKey;
      prevAnchorKey = addDays(startKey, -7);
      nextAnchorKey = canGoNext ? addDays(startKey, 7) : currentStartKey;

      for (let i = 0; i < 7; i++) {
        const key = addDays(startKey, i);
        const b = buildDayBucket(key, mealsByDate, waterByDate, goals, waterGlassMl, waterGoalLitres, todayKey, false);
        buckets.push(b);
        if (!b.isFuture) elapsedDays += 1;
        if (b.hasData) {
          loggedDays += 1;
          totalMeals += b.mealsCount;
          sumCal += b.rawCal;
          sumProt += b.rawProt;
          sumCarb += b.rawCarb;
          sumFat += b.rawFat;
          if (b.onTarget) onTargetDays += 1;
        }
        if (b.hasWaterData) {
          loggedWaterDays += 1;
          sumWaterL += b.waterLitres;
          if (b.waterHit) waterGoalHitDays += 1;
        }
      }
    } else if (period === "month") {
      const y = anchorDt.getFullYear();
      const m0 = anchorDt.getMonth();
      const nDays = daysInMonth0(y, m0);
      startKey = `${y}-${pad2(m0 + 1)}-01`;
      endKey = `${y}-${pad2(m0 + 1)}-${pad2(nDays)}`;
      const currentStartKey = `${todayDt.getFullYear()}-${pad2(todayDt.getMonth() + 1)}-01`;
      isCurrentPeriod = startKey === currentStartKey;
      canGoNext = startKey < currentStartKey;
      prevAnchorKey = m0 === 0 ? `${y - 1}-12-01` : `${y}-${pad2(m0)}-01`;
      nextAnchorKey = canGoNext
        ? (m0 === 11 ? `${y + 1}-01-01` : `${y}-${pad2(m0 + 2)}-01`)
        : currentStartKey;

      for (let d = 1; d <= nDays; d++) {
        const key = `${y}-${pad2(m0 + 1)}-${pad2(d)}`;
        const b = buildDayBucket(key, mealsByDate, waterByDate, goals, waterGlassMl, waterGoalLitres, todayKey, true);
        buckets.push(b);
        if (!b.isFuture) elapsedDays += 1;
        if (b.hasData) {
          loggedDays += 1;
          totalMeals += b.mealsCount;
          sumCal += b.rawCal;
          sumProt += b.rawProt;
          sumCarb += b.rawCarb;
          sumFat += b.rawFat;
          if (b.onTarget) onTargetDays += 1;
        }
        if (b.hasWaterData) {
          loggedWaterDays += 1;
          sumWaterL += b.waterLitres;
          if (b.waterHit) waterGoalHitDays += 1;
        }
      }
      weekGroups = buildMonthWeekGroups(buckets, goals);
    } else {
      const y = anchorDt.getFullYear();
      startKey = `${y}-01-01`;
      endKey = `${y}-12-31`;
      const todayYear = todayDt.getFullYear();
      isCurrentPeriod = y === todayYear;
      canGoNext = y < todayYear;
      prevAnchorKey = `${y - 1}-01-01`;
      nextAnchorKey = canGoNext ? `${y + 1}-01-01` : `${todayYear}-01-01`;

      for (let m0 = 0; m0 < 12; m0++) {
        const nDays = daysInMonth0(y, m0);
        const mStart = `${y}-${pad2(m0 + 1)}-01`;
        const mEnd = `${y}-${pad2(m0 + 1)}-${pad2(nDays)}`;
        const mFuture = mStart > todayKey;
        const mCurrent = y === todayYear && m0 === todayDt.getMonth();

        let mElapsed = 0;
        let mLogged = 0;
        let mMeals = 0;
        let mOnTarget = 0;
        let mCal = 0;
        let mProt = 0;
        let mCarb = 0;
        let mFat = 0;
        let mWaterDays = 0;
        let mWaterHitDays = 0;
        let mWaterL = 0;

        for (let d = 1; d <= nDays; d++) {
          const dayKey = `${y}-${pad2(m0 + 1)}-${pad2(d)}`;
          if (dayKey > todayKey) continue;
          mElapsed += 1;
          elapsedDays += 1;

          const entry = mealsByDate.get(dayKey);
          if (entry && entry.count > 0) {
            mLogged += 1;
            loggedDays += 1;
            mMeals += entry.count;
            totalMeals += entry.count;
            mCal += entry.cal;
            mProt += entry.prot;
            mCarb += entry.carb;
            mFat += entry.fat;
            sumCal += entry.cal;
            sumProt += entry.prot;
            sumCarb += entry.carb;
            sumFat += entry.fat;
            if (Math.abs(entry.cal - goals.cal) <= goals.cal * 0.1) {
              mOnTarget += 1;
              onTargetDays += 1;
            }
          }

          if (isValidWaterEntry(waterByDate, dayKey)) {
            const lit = (Number(waterByDate[dayKey]) * waterGlassMl) / 1000;
            mWaterDays += 1;
            loggedWaterDays += 1;
            mWaterL += lit;
            sumWaterL += lit;
            if (lit >= waterGoalLitres * 0.999) {
              mWaterHitDays += 1;
              waterGoalHitDays += 1;
            }
          }
        }

        const hasData = mLogged > 0;
        const avgCal = hasData ? Math.round(mCal / mLogged) : null;
        const avgProt = hasData ? round(mProt / mLogged, 1) : null;
        const avgCarb = hasData ? round(mCarb / mLogged, 1) : null;
        const avgFat = hasData ? round(mFat / mLogged, 1) : null;
        const avgWaterL = mWaterDays > 0 ? round(mWaterL / mWaterDays, 2) : null;

        buckets.push({
          key: `${y}-${pad2(m0 + 1)}`,
          kind: "month",
          startKey: mStart,
          endKey: mEnd,
          label: MONTH_SHORT[m0],
          subLabel: mFuture ? "" : (hasData ? `${mLogged}d` : "—"),
          fullLabel: `${MONTH_NAMES[m0]} ${y}`,
          shortLabel: `${MONTH_SHORT[m0]} ${y}`,
          isToday: false,
          isCurrent: mCurrent,
          isFuture: mFuture,
          hasData,
          cal: avgCal,
          avgCal,
          avgProt,
          avgCarb,
          avgFat,
          prot: avgProt,
          carb: avgCarb,
          fat: avgFat,
          sumProt: hasData ? mProt : 0,
          sumCarb: hasData ? mCarb : 0,
          sumFat: hasData ? mFat : 0,
          totalMeals: mMeals,
          mealsCount: mMeals,
          loggedDays: mLogged,
          elapsedDays: mElapsed,
          onTargetDays: mOnTarget,
          onTarget: avgCal !== null ? Math.abs(avgCal - goals.cal) <= goals.cal * 0.1 : false,
          deltaCal: avgCal !== null ? Math.round(avgCal - goals.cal) : null,
          macroShares: hasData ? computeMacroShares(mProt, mCarb, mFat) : null,
          hasWaterData: mWaterDays > 0,
          loggedWaterDays: mWaterDays,
          waterGoalHitDays: mWaterHitDays,
          waterHit: mWaterDays > 0 ? avgWaterL >= waterGoalLitres * 0.999 : false,
          avgWaterL,
          waterLitres: avgWaterL
        });
      }
    }

    const inPeriodWeights = weightLogs.filter((w) => w.date >= startKey && w.date <= endKey);
    const periodChangeKg = inPeriodWeights.length >= 2
      ? round(inPeriodWeights[inPeriodWeights.length - 1].weightKg - inPeriodWeights[0].weightKg, 1)
      : null;
    const latestOverall = weightLogs.length ? weightLogs[weightLogs.length - 1] : null;
    const startOverallKg = (onboarding && Number.isFinite(Number(onboarding.startWeightKg)) && Number(onboarding.startWeightKg) > 0)
      ? Number(onboarding.startWeightKg)
      : (weightLogs.length ? weightLogs[0].weightKg : null);
    const currentKg = latestOverall
      ? latestOverall.weightKg
      : (onboarding && Number.isFinite(Number(onboarding.weightKg)) && Number(onboarding.weightKg) > 0 ? Number(onboarding.weightKg) : null);
    const targetKg = (onboarding && Number.isFinite(Number(onboarding.targetWeightKg)) && Number(onboarding.targetWeightKg) > 0)
      ? Number(onboarding.targetWeightKg)
      : null;

    const avgCal = loggedDays > 0 ? Math.round(sumCal / loggedDays) : null;
    const avgProt = loggedDays > 0 ? round(sumProt / loggedDays, 1) : null;
    const avgCarb = loggedDays > 0 ? round(sumCarb / loggedDays, 1) : null;
    const avgFat = loggedDays > 0 ? round(sumFat / loggedDays, 1) : null;
    const onTargetPct = loggedDays > 0 ? Math.round((onTargetDays / loggedDays) * 100) : null;
    const avgWaterL = loggedWaterDays > 0 ? round(sumWaterL / loggedWaterDays, 2) : null;
    const waterHitPct = loggedWaterDays > 0 ? Math.round((waterGoalHitDays / loggedWaterDays) * 100) : null;
    const macroShares = loggedDays > 0 ? computeMacroShares(sumProt, sumCarb, sumFat) : null;

    return {
      period,
      anchorKey,
      startKey,
      endKey,
      rangeLabel: formatRangeLabel(period, startKey, endKey),
      todayKey,
      isCurrentPeriod,
      canGoNext,
      prevAnchorKey,
      nextAnchorKey,
      hasEarlierData: Boolean(earliestDataDate && earliestDataDate < startKey),
      earliestDataDate,
      goals,
      waterGlassMl,
      waterGoalLitres,
      isDemoMode,
      onboarding,
      buckets,
      weekGroups,
      summary: {
        loggedDays,
        elapsedDays,
        totalBuckets: buckets.length,
        totalMeals,
        avgCal,
        avgProt,
        avgCarb,
        avgFat,
        totalProt: round(sumProt, 1),
        totalCarb: round(sumCarb, 1),
        totalFat: round(sumFat, 1),
        macroShares,
        onTargetDays,
        onTargetPct,
        loggedWaterDays,
        waterGoalHitDays,
        avgWaterL,
        waterHitPct
      },
      weight: {
        logs: weightLogs,
        inPeriod: inPeriodWeights,
        count: inPeriodWeights.length,
        periodChangeKg,
        latestOverall,
        startOverallKg,
        currentKg,
        targetKg,
        allCount: weightLogs.length
      },
      streaks: calcStreaks(meals, todayKey)
    };
  }

  /* -------------------- Rendering Helpers -------------------- */

  function getThermalColor(cal, goalCal) {
    if (cal > goalCal) return "var(--red)";
    if (cal >= goalCal * 0.85) return "var(--amber)";
    return "var(--green)";
  }

  function formatDeltaCal(delta) {
    if (delta == null || !Number.isFinite(delta)) return "";
    if (delta === 0) return "exactly on target";
    return delta > 0 ? `+${Math.round(delta).toLocaleString()} kcal over target` : `${Math.round(Math.abs(delta)).toLocaleString()} kcal under target`;
  }

  function buildBucketAriaLabel(b, period, goals) {
    if (b.isFuture) return `${b.fullLabel}: Upcoming`;
    if (!b.hasData) return `${b.fullLabel}: No data`;
    const prefix = period === "year" ? `Avg ${b.cal.toLocaleString()} kcal/day across ${b.loggedDays} logged days` : `${b.cal.toLocaleString()} kcal logged, ${b.mealsCount} meal${b.mealsCount === 1 ? "" : "s"}`;
    return `${b.fullLabel}: ${prefix}, ${formatDeltaCal(b.deltaCal)} (goal ${goals.cal})`;
  }

  function pickDefaultBucketKey(data) {
    if (uiState.selectedBucketKey && data.buckets.some((b) => b.key === uiState.selectedBucketKey)) {
      return uiState.selectedBucketKey;
    }
    const current = data.buckets.find((b) => b.isCurrent);
    if (current && current.hasData) return current.key;
    const lastLogged = [...data.buckets].reverse().find((b) => b.hasData);
    if (lastLogged) return lastLogged.key;
    if (current) return current.key;
    return data.buckets.length ? data.buckets[data.buckets.length - 1].key : null;
  }

  function renderBucketDetailHTML(bucket, data) {
    if (!bucket) return "";
    const isYear = data.period === "year";
    const statusStamp = bucket.isFuture
      ? '<span class="course-stamp" style="background:var(--surface-2);color:var(--text-3)">Upcoming</span>'
      : !bucket.hasData
        ? '<span class="course-stamp" style="background:var(--surface-2);color:var(--text-2)">No data</span>'
        : bucket.onTarget
          ? '<span class="course-stamp course-lunch">On target</span>'
          : bucket.cal > data.goals.cal
            ? '<span class="course-stamp" style="background:var(--red-soft);color:var(--red)">Over target</span>'
            : '<span class="course-stamp course-breakfast">Under target</span>';

    const currentTag = bucket.isToday
      ? ' <span class="course-stamp course-snack">Today</span>'
      : (isYear && bucket.isCurrent ? ' <span class="course-stamp course-snack">Current month</span>' : "");

    if (bucket.isFuture) {
      return `
        <div class="stats-bar-detail-head">
          <strong>${escapeHtml(bucket.fullLabel)}</strong>
          <span>${currentTag}${statusStamp}</span>
        </div>
        <p class="panel-sub" style="margin-top:0.25rem">Upcoming — excluded from averages, hit rates, and streaks.</p>`;
    }

    if (!bucket.hasData) {
      const waterNote = bucket.hasWaterData
        ? `Water recorded: <span class="num">${escapeHtml(fmtLitres(bucket.waterLitres))}</span>${isYear ? `/day avg (${bucket.loggedWaterDays} tracked days)` : ` (${bucket.waterGlasses} servings)`}.`
        : "No water logged.";
      return `
        <div class="stats-bar-detail-head">
          <strong>${escapeHtml(bucket.fullLabel)}</strong>
          <span>${currentTag}${statusStamp}</span>
        </div>
        <p class="panel-sub" style="margin-top:0.25rem">No meals logged for this ${isYear ? "month" : "date"}. ${waterNote}</p>`;
    }

    const kcalText = `${isYear ? "Avg " : ""}<strong class="num">${bucket.cal.toLocaleString()} kcal</strong>${isYear ? "/day" : ""}`;
    const mealLine = isYear
      ? `<span class="num">${bucket.totalMeals}</span> meal${bucket.totalMeals === 1 ? "" : "s"} across <span class="num">${bucket.loggedDays} / ${bucket.elapsedDays}</span> elapsed days · <span class="num">${bucket.onTargetDays}</span> on target`
      : `<span class="num">${bucket.mealsCount}</span> meal${bucket.mealsCount === 1 ? "" : "s"} logged`;
    const shares = bucket.macroShares || { protShare: 0, carbShare: 0, fatShare: 0 };
    const macroLine = `P <strong class="num">${Math.round(bucket.prot)}g</strong> (${shares.protShare}%) · C <strong class="num">${Math.round(bucket.carb)}g</strong> (${shares.carbShare}%) · F <strong class="num">${Math.round(bucket.fat)}g</strong> (${shares.fatShare}%) <span style="color:var(--text-3)">of macro calories</span>`;
    const waterLine = bucket.hasWaterData
      ? `Hydration: <strong class="num">${escapeHtml(fmtLitres(bucket.waterLitres))}</strong>${isYear ? `/day avg (${bucket.waterGoalHitDays}/${bucket.loggedWaterDays} hit goal)` : ` (${bucket.waterGlasses} × ${escapeHtml(fmtGlassMl(data.waterGlassMl))})`}`
      : "Hydration: Not logged";

    return `
      <div class="stats-bar-detail-head">
        <strong>${escapeHtml(bucket.fullLabel)}</strong>
        <span>${currentTag}${statusStamp}</span>
      </div>
      <div class="stats-bar-detail-grid" style="display:flex;flex-wrap:wrap;gap:0.45rem 1.25rem;margin-top:0.35rem;font-size:0.84rem;color:var(--text-2)">
        <span>${kcalText} <span style="color:var(--text-3)">(${escapeHtml(formatDeltaCal(bucket.deltaCal))})</span></span>
        <span>${mealLine}</span>
        <span>${macroLine}</span>
        <span>${waterLine}</span>
      </div>`;
  }

  function renderPeriodTableHTML(data) {
    const isYear = data.period === "year";
    const rows = data.buckets.map((b) => {
      const status = b.isFuture ? "Upcoming" : !b.hasData ? "No data" : b.onTarget ? "On target" : (b.cal > data.goals.cal ? "Over" : "Under");
      const calCell = b.hasData ? `${b.cal.toLocaleString()} kcal` : "—";
      const deltaCell = b.hasData ? `${b.deltaCal > 0 ? "+" : ""}${b.deltaCal.toLocaleString()}` : "—";
      const pCell = b.hasData ? `${Math.round(b.prot)}g` : "—";
      const cCell = b.hasData ? `${Math.round(b.carb)}g` : "—";
      const fCell = b.hasData ? `${Math.round(b.fat)}g` : "—";
      const wCell = b.hasWaterData ? fmtLitres(b.waterLitres) : "—";
      if (isYear) {
        return `
          <tr>
            <th scope="row">${escapeHtml(b.fullLabel)}</th>
            <td class="num">${escapeHtml(calCell)}</td>
            <td class="num">${b.isFuture ? "—" : `${b.loggedDays} / ${b.elapsedDays}`}</td>
            <td class="num">${b.hasData ? b.onTargetDays : "—"}</td>
            <td class="num">${b.isFuture ? "—" : b.totalMeals}</td>
            <td class="num">${escapeHtml(pCell)} / ${escapeHtml(cCell)} / ${escapeHtml(fCell)}</td>
            <td class="num">${escapeHtml(wCell)}</td>
            <td>${escapeHtml(status)}</td>
          </tr>`;
      }
      return `
        <tr>
          <th scope="row">${escapeHtml(b.fullLabel)}</th>
          <td class="num">${escapeHtml(calCell)}</td>
          <td class="num">${escapeHtml(deltaCell)}</td>
          <td class="num">${b.isFuture ? "—" : b.mealsCount}</td>
          <td class="num">${escapeHtml(pCell)}</td>
          <td class="num">${escapeHtml(cCell)}</td>
          <td class="num">${escapeHtml(fCell)}</td>
          <td class="num">${escapeHtml(wCell)}</td>
          <td>${escapeHtml(status)}</td>
        </tr>`;
    }).join("");

    const headCols = isYear
      ? `<th scope="col">Month</th><th scope="col">Avg kcal</th><th scope="col">Logged / Elapsed</th><th scope="col">On Target</th><th scope="col">Meals</th><th scope="col">Avg P / C / F</th><th scope="col">Avg Water</th><th scope="col">Status</th>`
      : `<th scope="col">Date</th><th scope="col">Calories</th><th scope="col">vs Goal</th><th scope="col">Meals</th><th scope="col">Protein</th><th scope="col">Carbs</th><th scope="col">Fat</th><th scope="col">Water</th><th scope="col">Status</th>`;

    return `
      <div class="stats-table-wrap">
        <table class="stats-table">
          <caption>${escapeHtml(data.rangeLabel)} ${isYear ? "monthly averages on logged days" : "daily nutrition &amp; hydration log"}</caption>
          <thead><tr>${headCols}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  function renderMacroBarHTML(shares) {
    if (!shares || shares.totalMacroCal <= 0) return "";
    return `
      <div class="stats-macro-bar" role="img" aria-label="Macro calorie split: ${shares.protShare}% protein, ${shares.carbShare}% carbs, ${shares.fatShare}% fat">
        <span style="width:${shares.protShare}%;background:var(--blue)"></span>
        <span style="width:${shares.carbShare}%;background:var(--amber)"></span>
        <span style="width:${shares.fatShare}%;background:var(--accent)"></span>
      </div>`;
  }

  function renderMacroBreakdownPanel(data) {
    const s = data.summary;
    const isYear = data.period === "year";
    const isMonth = data.period === "month";

    let summaryBlock = "";
    if (s.loggedDays === 0 || !s.macroShares) {
      summaryBlock = `<p class="panel-sub">No meals logged in ${escapeHtml(data.rangeLabel)} yet. Macro calorie shares appear once at least one meal is recorded.</p>`;
    } else {
      const sh = s.macroShares;
      summaryBlock = `
        <div style="margin-bottom:0.9rem">
          ${renderMacroBarHTML(sh)}
          <div style="display:flex;flex-wrap:wrap;gap:0.5rem 1.25rem;margin-top:0.55rem;font-size:0.82rem;color:var(--text-2)">
            <span style="display:inline-flex;align-items:center;gap:0.4rem"><span style="width:9px;height:9px;border-radius:2px;background:var(--blue);display:inline-block"></span>Protein <strong class="num">${Math.round(s.avgProt)}g/day</strong> (<span class="num">${sh.protShare}%</span>)</span>
            <span style="display:inline-flex;align-items:center;gap:0.4rem"><span style="width:9px;height:9px;border-radius:2px;background:var(--amber);display:inline-block"></span>Carbs <strong class="num">${Math.round(s.avgCarb)}g/day</strong> (<span class="num">${sh.carbShare}%</span>)</span>
            <span style="display:inline-flex;align-items:center;gap:0.4rem"><span style="width:9px;height:9px;border-radius:2px;background:var(--accent);display:inline-block"></span>Fat <strong class="num">${Math.round(s.avgFat)}g/day</strong> (<span class="num">${sh.fatShare}%</span>)</span>
          </div>
        </div>`;
    }

    let rowsHtml = "";
    if (isMonth) {
      rowsHtml = data.weekGroups.map((g) => {
        if (g.isFuture) {
          return `<div class="stats-macro-row"><div style="display:flex;justify-content:space-between;gap:0.75rem;font-size:0.82rem"><strong>${escapeHtml(g.label)}</strong><span style="color:var(--text-3)">Upcoming</span></div></div>`;
        }
        if (!g.hasData) {
          return `<div class="stats-macro-row"><div style="display:flex;justify-content:space-between;gap:0.75rem;font-size:0.82rem"><strong>${escapeHtml(g.label)}</strong><span style="color:var(--text-3)">No meals logged (0/${g.elapsedDays}d)</span></div></div>`;
        }
        return `
          <div class="stats-macro-row">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.25rem 0.75rem;font-size:0.82rem;margin-bottom:0.3rem">
              <span><strong>${escapeHtml(g.label)}</strong> <span style="color:var(--text-3)" class="num">· ${g.loggedDays}/${g.elapsedDays}d · avg ${g.avgCal} kcal</span></span>
              <span class="num" style="color:var(--text-2)">P ${Math.round(g.avgProt)}g (${g.macroShares.protShare}%) · C ${Math.round(g.avgCarb)}g (${g.macroShares.carbShare}%) · F ${Math.round(g.avgFat)}g (${g.macroShares.fatShare}%)</span>
            </div>
            ${renderMacroBarHTML(g.macroShares)}
          </div>`;
      }).join("");
    } else {
      rowsHtml = data.buckets.map((b) => {
        const lbl = b.isToday ? `Today (${b.shortLabel})` : (isYear ? b.fullLabel : `${b.label}, ${b.shortLabel}`);
        if (b.isFuture) {
          return `<div class="stats-macro-row"><div style="display:flex;justify-content:space-between;gap:0.75rem;font-size:0.82rem"><span>${escapeHtml(lbl)}</span><span style="color:var(--text-3)">Upcoming</span></div></div>`;
        }
        if (!b.hasData) {
          return `<div class="stats-macro-row"><div style="display:flex;justify-content:space-between;gap:0.75rem;font-size:0.82rem"><span>${escapeHtml(lbl)}</span><span style="color:var(--text-3)">No meals logged</span></div></div>`;
        }
        const meta = isYear ? ` · ${b.loggedDays}/${b.elapsedDays}d · avg ${b.avgCal} kcal` : ` · ${b.cal} kcal`;
        return `
          <div class="stats-macro-row">
            <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.25rem 0.75rem;font-size:0.82rem;margin-bottom:0.3rem">
              <span><strong>${escapeHtml(lbl)}</strong><span style="color:var(--text-3)" class="num">${meta}</span></span>
              <span class="num" style="color:var(--text-2)">P ${Math.round(b.prot)}g (${b.macroShares.protShare}%) · C ${Math.round(b.carb)}g (${b.macroShares.carbShare}%) · F ${Math.round(b.fat)}g (${b.macroShares.fatShare}%)</span>
            </div>
            ${renderMacroBarHTML(b.macroShares)}
          </div>`;
      }).join("");
    }

    return `
      <section class="panel" aria-labelledby="statsMacroTitle">
        <div class="panel-head">
          <div>
            <h3 id="statsMacroTitle" class="panel-title">Macro Energy Split</h3>
            <p class="panel-sub">% of macro calories (4P / 4C / 9F) · ${s.loggedDays > 0 ? `Based on ${s.loggedDays} logged day${s.loggedDays === 1 ? "" : "s"}` : "No logged days in range"}</p>
          </div>
        </div>
        ${summaryBlock}
        <div class="stats-macro-list">${rowsHtml}</div>
      </section>`;
  }

  function renderWeightTrendSVG(logs, startOverallKg, targetKg, weeklyPaceKg, isImperial) {
    if (!logs.length) {
      return `
        <div class="empty-state" style="padding:1.25rem 1rem">
          <p style="font-weight:700;color:var(--text)">No weigh-ins recorded yet</p>
          <p class="panel-sub" style="margin:0.25rem 0 0.85rem">Log your first weight check-in to begin plotting your calendar-scaled trend line.</p>
          <button class="btn btn-primary btn-sm" type="button" data-stats-action="open-weight">+ Log Weight</button>
        </div>`;
    }

    const W = 600;
    const H = 188;
    const PAD_L = 50;
    const PAD_R = 18;
    const PAD_T = 22;
    const PAD_B = 30;
    const plotW = W - PAD_L - PAD_R;
    const plotH = H - PAD_T - PAD_B;

    const toDisp = (kg) => round(isImperial ? kg * KG_TO_LB : kg, 1);
    const unit = isImperial ? "lbs" : "kg";

    if (logs.length === 1) {
      const only = logs[0];
      const vals = [only.weightKg];
      if (targetKg) vals.push(targetKg);
      const minRaw = Math.min(...vals);
      const maxRaw = Math.max(...vals);
      const pad = Math.max(1, (maxRaw - minRaw) * 0.25);
      const minV = minRaw - pad;
      const maxV = maxRaw + pad;
      const toY = (v) => PAD_T + (1 - (v - minV) / Math.max(0.5, maxV - minV)) * plotH;
      const cx = PAD_L + plotW / 2;
      const cy = toY(only.weightKg);
      const targetLine = targetKg
        ? `<line x1="${PAD_L}" y1="${toY(targetKg).toFixed(1)}" x2="${W - PAD_R}" y2="${toY(targetKg).toFixed(1)}" stroke="var(--green)" stroke-width="1.5" stroke-dasharray="5 4"/>
           <text x="${W - PAD_R - 4}" y="${(toY(targetKg) - 5).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--green)" font-family="var(--font-mono)">Target ${escapeHtml(String(toDisp(targetKg)))} ${unit}</text>`
        : "";
      const aria = `Single weight check-in on ${formatDayLong(only.date)}: ${formatWeight(only.weightKg, isImperial)}. Log one more weigh-in to plot your trend line.`;
      return `
        <svg class="stats-wt-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(aria)}" style="width:100%;height:auto;max-height:210px;display:block">
          <title>${escapeHtml(aria)}</title>
          <rect x="${PAD_L}" y="${PAD_T}" width="${plotW}" height="${plotH}" fill="var(--bg)" stroke="var(--border)" rx="6"/>
          ${targetLine}
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2">
            <title>${escapeHtml(only.date)}: ${escapeHtml(formatWeight(only.weightKg, isImperial))}</title>
          </circle>
          <text x="${cx.toFixed(1)}" y="${(cy - 11).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text)" font-family="var(--font-mono)">${escapeHtml(formatWeight(only.weightKg, isImperial))}</text>
          <text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${escapeHtml(formatDayShort(only.date))}</text>
          <text x="${PAD_L - 8}" y="${PAD_T + 8}" text-anchor="end" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${toDisp(maxV)}</text>
          <text x="${PAD_L - 8}" y="${PAD_T + plotH}" text-anchor="end" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${toDisp(minV)}</text>
        </svg>
        <p class="panel-sub" style="margin-top:0.45rem">Log one more weigh-in to plot your trend line.</p>`;
    }

    const times = logs.map((l) => parseDateKey(l.date).getTime());
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const spanT = Math.max(MS_PER_DAY, maxT - minT);

    const vals = logs.map((l) => l.weightKg);
    if (targetKg) vals.push(targetKg);
    const minRaw = Math.min(...vals);
    const maxRaw = Math.max(...vals);
    const yPad = Math.max(0.8, (maxRaw - minRaw) * 0.16);
    const minV = minRaw - yPad;
    const maxV = maxRaw + yPad;
    const spanV = Math.max(1, maxV - minV);

    const toX = (t) => PAD_L + ((t - minT) / spanT) * plotW;
    const toY = (v) => PAD_T + (1 - (v - minV) / spanV) * plotH;

    const polyPoints = logs.map((l, i) => `${toX(times[i]).toFixed(1)},${toY(l.weightKg).toFixed(1)}`).join(" ");
    const first = logs[0];
    const last = logs[logs.length - 1];

    // Linear target-pace reference line anchored at first weigh-in when weeklyPaceKg is nonzero.
    let paceLine = "";
    if (typeof weeklyPaceKg === "number" && Number.isFinite(weeklyPaceKg) && Math.abs(weeklyPaceKg) > 0.01) {
      const anchorKg = startOverallKg != null ? startOverallKg : first.weightKg;
      const elapsedWeeks = (maxT - minT) / (MS_PER_DAY * 7);
      const endPaceKg = anchorKg + weeklyPaceKg * elapsedWeeks;
      paceLine = `<line x1="${toX(minT).toFixed(1)}" y1="${toY(anchorKg).toFixed(1)}" x2="${toX(maxT).toFixed(1)}" y2="${toY(endPaceKg).toFixed(1)}" stroke="var(--text-3)" stroke-width="1.3" stroke-dasharray="3 4" opacity="0.65" clip-path="url(#ntWtClip)"/>`;
    }

    let targetLine = "";
    if (targetKg) {
      const ty = toY(targetKg);
      const lblY = ty < PAD_T + 14 ? ty + 13 : ty - 5;
      targetLine = `
        <line x1="${PAD_L}" y1="${ty.toFixed(1)}" x2="${W - PAD_R}" y2="${ty.toFixed(1)}" stroke="var(--green)" stroke-width="1.5" stroke-dasharray="6 4"/>
        <text x="${W - PAD_R - 4}" y="${lblY.toFixed(1)}" text-anchor="end" font-size="10" fill="var(--green)" font-family="var(--font-mono)">Target ${escapeHtml(String(toDisp(targetKg)))} ${unit}</text>`;
    }

    const midV = (minV + maxV) / 2;
    const gridLines = `
      <line x1="${PAD_L}" y1="${toY(midV).toFixed(1)}" x2="${W - PAD_R}" y2="${toY(midV).toFixed(1)}" stroke="var(--border)" stroke-width="1" stroke-dasharray="2 4"/>`;

    const dots = logs.map((l, i) => {
      const notePart = l.note ? ` — ${l.note}` : "";
      const tip = `${formatDayLong(l.date)}: ${formatWeight(l.weightKg, isImperial)}${notePart}`;
      const isEnd = i === logs.length - 1;
      return `<circle cx="${toX(times[i]).toFixed(1)}" cy="${toY(l.weightKg).toFixed(1)}" r="${isEnd ? 4.5 : 3.5}" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.5"><title>${escapeHtml(tip)}</title></circle>`;
    }).join("");

    const firstLbl = formatDayShort(first.date);
    const lastLbl = formatDayShort(last.date);
    const sameYear = first.date.slice(0, 4) === last.date.slice(0, 4);
    const startAxis = sameYear ? firstLbl : `${firstLbl}, ${first.date.slice(0, 4)}`;
    const endAxis = sameYear ? `${lastLbl}, ${last.date.slice(0, 4)}` : `${lastLbl}, ${last.date.slice(0, 4)}`;

    const ariaSummary = `Weight trend chart across ${logs.length} check-ins from ${first.date} (${formatWeight(first.weightKg, isImperial)}) to ${last.date} (${formatWeight(last.weightKg, isImperial)})${targetKg ? `, target ${formatWeight(targetKg, isImperial)}` : ""}. X-axis scaled to calendar time.`;

    return `
      <svg class="stats-wt-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(ariaSummary)}" style="width:100%;height:auto;max-height:220px;display:block">
        <title>${escapeHtml(ariaSummary)}</title>
        <defs>
          <clipPath id="ntWtClip">
            <rect x="${PAD_L}" y="${PAD_T}" width="${plotW}" height="${plotH}"/>
          </clipPath>
        </defs>
        <rect x="${PAD_L}" y="${PAD_T}" width="${plotW}" height="${plotH}" fill="var(--bg)" stroke="var(--border)" rx="6"/>
        ${gridLines}
        ${paceLine}
        ${targetLine}
        <polyline fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}" clip-path="url(#ntWtClip)"/>
        ${dots}
        <text x="${PAD_L - 8}" y="${PAD_T + 8}" text-anchor="end" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${toDisp(maxV)}</text>
        <text x="${PAD_L - 8}" y="${(toY(midV) + 3).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${toDisp(midV)}</text>
        <text x="${PAD_L - 8}" y="${PAD_T + plotH}" text-anchor="end" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${toDisp(minV)}</text>
        <text x="${PAD_L}" y="${H - 10}" text-anchor="start" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${escapeHtml(startAxis)}</text>
        <text x="${W - PAD_R}" y="${H - 10}" text-anchor="end" font-size="10" fill="var(--text-3)" font-family="var(--font-mono)">${escapeHtml(endAxis)}</text>
      </svg>
      <p class="panel-sub" style="margin-top:0.4rem">X-axis scaled to actual calendar time between weigh-ins${typeof weeklyPaceKg === "number" && Math.abs(weeklyPaceKg) > 0.01 ? " · Faint dotted line shows target pace from start." : "."}</p>`;
  }

  function renderWeightPanel(data) {
    const ob = data.onboarding || {};
    const isImp = ob.unitSystem === "imperial";
    const w = data.weight;
    const logs = w.logs;
    const weeklyPaceKg = typeof ob.weeklyPaceKg === "number" && Number.isFinite(ob.weeklyPaceKg) ? ob.weeklyPaceKg : 0;
    const monthlyPaceKg = typeof ob.monthlyPaceKg === "number" && Number.isFinite(ob.monthlyPaceKg)
      ? ob.monthlyPaceKg
      : round(weeklyPaceKg * 4, 1);

    const paceLabel = weeklyPaceKg !== 0 ? `${formatWeightDelta(weeklyPaceKg, isImp).replace(/ (kg|lbs)$/, "")} ${isImp ? "lbs/wk" : "kg/wk"}` : (ob.goalType === "maintain" ? "Maintain" : "Not set");
    const monthProjLabel = weeklyPaceKg !== 0
      ? `Monthly target: ${formatWeightDelta(monthlyPaceKg, isImp).replace(/ (kg|lbs)$/, "")} ${isImp ? "lbs / mo" : "kg / mo"}`
      : (ob.goalType === "maintain" ? "Monthly target: Hold steady" : "Set a pace in Update Plan");

    let pct = 0;
    let deltaMsg = "Log your first weigh-in to measure progress";
    if (w.startOverallKg != null && w.currentKg != null) {
      const diffKg = round(w.currentKg - w.startOverallKg, 1);
      deltaMsg = diffKg === 0 ? "At starting weight" : `${formatWeightDelta(diffKg, isImp)} since start`;
      if (ob.goalType === "maintain") {
        pct = Math.max(0, Math.round(100 - Math.min(100, Math.abs(diffKg) * 25)));
      } else if (w.targetKg != null && Math.abs(w.targetKg - w.startOverallKg) > 0.05) {
        pct = Math.max(0, Math.min(100, Math.round(((w.currentKg - w.startOverallKg) / (w.targetKg - w.startOverallKg)) * 100)));
      } else {
        pct = 100;
      }
    }

    const periodWeightNote = w.periodChangeKg !== null
      ? ` · In ${escapeHtml(data.rangeLabel)}: <strong class="num">${escapeHtml(formatWeightDelta(w.periodChangeKg, isImp))}</strong> (${w.count} logs)`
      : (w.count === 1 ? ` · 1 weigh-in during ${escapeHtml(data.rangeLabel)}` : "");

    const chartSvg = renderWeightTrendSVG(logs, w.startOverallKg, w.targetKg, weeklyPaceKg, isImp);

    let wtTableHtml = "";
    if (uiState.showWeightTable && logs.length > 0) {
      const rows = [...logs].reverse().map((entry) => `
        <tr>
          <th scope="row" class="num">${escapeHtml(entry.date)}</th>
          <td class="num">${escapeHtml(formatWeight(entry.weightKg, isImp))}</td>
          <td>${escapeHtml(entry.note || "—")}</td>
        </tr>`).join("");
      wtTableHtml = `
        <div class="stats-table-wrap" style="margin-top:0.8rem">
          <table class="stats-table">
            <caption>All recorded weigh-ins (${logs.length})</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Weight</th><th scope="col">Note</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>`;
    }

    const INITIAL_WT = 8;
    const reversedLogs = [...logs].reverse();
    const showAll = uiState.showAllWeights || reversedLogs.length <= INITIAL_WT;
    const visibleLogs = showAll ? reversedLogs : reversedLogs.slice(0, INITIAL_WT);

    const historyRowsHtml = logs.length === 0
      ? `<p class="panel-sub">No weigh-ins saved yet. Tap <strong>+ Log Weight</strong> to record a check-in.</p>`
      : visibleLogs.map((entry) => {
          const isConfirming = uiState.confirmDeleteWtDate === entry.date;
          const safeDate = escapeHtml(entry.date);
          const actions = isConfirming
            ? `<span style="display:inline-flex;align-items:center;gap:0.35rem">
                <button class="btn btn-sm" type="button" data-stats-wt-delete-confirm="${safeDate}" style="background:var(--red);color:#FFFFFF;border-color:var(--red);min-height:40px">Confirm</button>
                <button class="btn btn-outline btn-sm" type="button" data-stats-wt-delete-cancel style="min-height:40px">Cancel</button>
              </span>`
            : `<span style="display:inline-flex;align-items:center;gap:0.25rem">
                <button class="btn btn-outline btn-icon" type="button" data-stats-wt-edit="${safeDate}" aria-label="Edit weigh-in for ${safeDate}" title="Edit check-in" style="min-width:40px;min-height:40px">${getIcon("edit")}</button>
                <button class="btn btn-outline btn-icon" type="button" data-stats-wt-delete-ask="${safeDate}" aria-label="Delete weigh-in for ${safeDate}" title="Delete check-in" style="min-width:40px;min-height:40px;color:var(--red)">${getIcon("trash")}</button>
              </span>`;
          return `
            <div class="stats-wt-row">
              <div style="min-width:0;flex:1">
                <div class="num" style="font-size:0.86rem;font-weight:700;color:var(--text)">${safeDate}</div>
                ${entry.note ? `<div style="font-size:0.78rem;color:var(--text-3);overflow-wrap:anywhere">${escapeHtml(entry.note)}</div>` : ""}
              </div>
              <strong class="num" style="font-size:0.9rem;white-space:nowrap">${escapeHtml(formatWeight(entry.weightKg, isImp))}</strong>
              ${actions}
            </div>`;
        }).join("") +
        (reversedLogs.length > INITIAL_WT
          ? `<button class="btn btn-outline btn-sm" type="button" data-stats-toggle="all-weights" style="margin-top:0.55rem;width:100%;min-height:40px">${showAll ? "Show fewer" : `Show all ${reversedLogs.length}`}</button>`
          : "");

    return `
      <section class="panel" aria-labelledby="statsWeightTitle">
        <div class="panel-head" style="flex-wrap:wrap">
          <div>
            <h3 id="statsWeightTitle" class="panel-title">Weight Progress</h3>
            <p class="panel-sub">${escapeHtml(monthProjLabel)}</p>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap">
            <button class="btn btn-outline btn-sm" type="button" data-stats-action="edit-onboarding" style="min-height:40px">Update Plan</button>
            <button class="btn btn-primary btn-sm" type="button" data-stats-action="open-weight" style="min-height:40px">+ Log Weight</button>
          </div>
        </div>

        <div class="tabular-strip cols-4" style="margin-bottom:0.9rem">
          <div class="tabular-cell">
            <span class="panel-sub">Start</span>
            <strong class="num" style="font-size:1.05rem">${escapeHtml(formatWeight(w.startOverallKg, isImp))}</strong>
          </div>
          <div class="tabular-cell">
            <span class="panel-sub">Current</span>
            <strong class="num" style="font-size:1.05rem">${escapeHtml(formatWeight(w.currentKg, isImp))}</strong>
          </div>
          <div class="tabular-cell">
            <span class="panel-sub">Target</span>
            <strong class="num" style="font-size:1.05rem">${escapeHtml(formatWeight(w.targetKg, isImp))}</strong>
          </div>
          <div class="tabular-cell">
            <span class="panel-sub">Target Pace</span>
            <strong class="num" style="font-size:1.02rem">${escapeHtml(paceLabel)}</strong>
          </div>
        </div>

        <div style="margin-bottom:1rem">
          <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.3rem;font-size:0.8rem;color:var(--text-2);margin-bottom:0.35rem">
            <span>${escapeHtml(deltaMsg)}${periodWeightNote}</span>
            <span class="num">${pct}% of goal</span>
          </div>
          <div class="progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Weight goal progress">
            <div class="progress-fill" style="transform:scaleX(${(pct / 100).toFixed(4)});transform-origin:left center"></div>
          </div>
        </div>

        <div style="margin-bottom:0.85rem">
          ${chartSvg}
        </div>

        ${logs.length > 0 ? `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.6rem;flex-wrap:wrap">
            <span class="panel-sub" style="font-weight:700;color:var(--text-2)">Check-in History (${logs.length})</span>
            <button class="btn btn-outline btn-sm" type="button" data-stats-toggle="weight-table" aria-expanded="${uiState.showWeightTable ? "true" : "false"}" style="min-height:40px">
              ${getIcon("table")} <span>${uiState.showWeightTable ? "Hide weigh-in table" : "Show weigh-in table"}</span>
            </button>
          </div>
          ${wtTableHtml}
        ` : ""}

        <div class="stats-wt-list" style="margin-top:0.5rem">${historyRowsHtml}</div>
      </section>`;
  }

  function renderFullHTML(data) {
    const s = data.summary;
    const st = data.streaks;
    const isMonth = data.period === "month";
    const isYear = data.period === "year";
    const selectedKey = pickDefaultBucketKey(data);
    uiState.selectedBucketKey = selectedKey;
    const selectedBucket = data.buckets.find((b) => b.key === selectedKey) || null;

    // Optional Demo preview notice (suppressed when workspace shell already shows #demoBanner)
    const demoBanner = data.isDemoMode && data.showDemoBanner
      ? `<div class="alert-banner is-demo" role="status" style="margin-bottom:0.9rem">
           <span class="stats-demo-badge">Demo Preview</span>
           <span>Sample multi-month nutrition &amp; weight history. Sign in to track your real data.</span>
         </div>`
      : "";

    // Period tabs with roving tabindex + keyboard navigation
    const tabsHtml = VALID_PERIODS.map((p) => {
      const active = p === data.period;
      return `<button class="tab-btn${active ? " active" : ""}" type="button" role="tab" id="statsTab-${p}" data-stats-period="${p}" aria-selected="${active ? "true" : "false"}" tabindex="${active ? "0" : "-1"}">${cap(p)}</button>`;
    }).join("");

    // Streak copy
    let streakHtml = "";
    if (st.activeYesterdayOnly) {
      streakHtml = `${getIcon("flame")} <span>Log today to keep your <strong class="num">${st.current}d</strong> streak! · Best <strong class="num">${st.longest}d</strong></span>`;
    } else if (st.current > 0) {
      streakHtml = `${getIcon("flame")} <span><strong class="num">${st.current}d</strong> streak · Best <strong class="num">${st.longest}d</strong></span>`;
    } else if (st.longest > 0) {
      streakHtml = `${getIcon("flame")} <span>No active streak · Best <strong class="num">${st.longest}d</strong></span>`;
    } else {
      streakHtml = `${getIcon("flame")} <span>Log a meal to start a streak</span>`;
    }

    // Chart scale computed with comfortable headroom so ref line & labels never collide
    const loggedCals = data.buckets.filter((b) => b.hasData).map((b) => b.cal);
    const rawMax = Math.max(data.goals.cal, ...loggedCals, 100);
    const paddedMax = Math.max(100, Math.ceil((rawMax * 1.16) / 50) * 50);
    const goalPct = Math.min(94, Math.max(4, (data.goals.cal / paddedMax) * 100));

    const lastIdx = data.buckets.length - 1;
    const barsHtml = data.buckets.map((b, idx) => {
      const isSelected = b.key === selectedKey;
      const ariaLbl = buildBucketAriaLabel(b, data.period, data.goals);
      const isMajor = !isMonth || idx === 0 || idx === lastIdx || ((idx + 1) % 5 === 0) || b.isToday || isSelected;
      const showTopVal = b.hasData && (!isMonth || isSelected || b.isToday);
      const topValText = showTopVal ? String(b.cal) : "";

      let innerTrack = "";
      if (b.isFuture) {
        innerTrack = `<span class="stats-bar-future" aria-hidden="true"></span>`;
      } else if (!b.hasData) {
        innerTrack = `<span class="stats-bar-empty" aria-hidden="true"></span>`;
      } else {
        const ratio = Math.min(1, Math.max(0.035, b.cal / paddedMax));
        const fillColor = getThermalColor(b.cal, data.goals.cal);
        innerTrack = `<span class="stats-bar-fill" aria-hidden="true" style="transform:scaleY(${ratio.toFixed(4)});transform-origin:bottom center;background:${fillColor}"></span>`;
      }

      const colClasses = [
        "stats-bar-col",
        b.isCurrent ? "is-current" : "",
        isSelected ? "is-selected" : "",
        b.isFuture ? "is-future" : "",
        !b.isFuture && !b.hasData ? "is-empty" : "",
        isMajor ? "is-major-label" : ""
      ].filter(Boolean).join(" ");

      return `
        <button class="${colClasses}" type="button" data-stats-bucket="${escapeHtml(b.key)}" aria-pressed="${isSelected ? "true" : "false"}" aria-label="${escapeHtml(ariaLbl)}">
          <span class="stats-bar-val num" aria-hidden="true">${escapeHtml(topValText)}</span>
          <span class="stats-bar-track" aria-hidden="true">${innerTrack}</span>
          <span class="stats-bar-lbl" aria-hidden="true">${escapeHtml(b.label)}</span>
          ${b.subLabel ? `<span class="stats-bar-sub num" aria-hidden="true">${escapeHtml(b.subLabel)}</span>` : ""}
        </button>`;
    }).join("");

    // Empty period notice
    let emptyPeriodNotice = "";
    if (s.loggedDays === 0) {
      const hintAction = !data.isCurrentPeriod
        ? `<button class="btn btn-outline btn-sm" type="button" data-stats-nav="current" style="min-height:40px">Jump to Current ${cap(data.period)}</button>`
        : `<button class="btn btn-primary btn-sm" type="button" data-stats-action="open-log" style="min-height:40px">+ Log Meal</button>`;
      const earlierHint = data.hasEarlierData
        ? ` Earlier logs exist — use Prev to browse previous ${data.period}s.`
        : "";
      emptyPeriodNotice = `
        <div class="alert-banner is-info" style="margin-bottom:0.85rem;justify-content:space-between;flex-wrap:wrap;gap:0.6rem">
          <span>No meals logged in <strong>${escapeHtml(data.rangeLabel)}</strong>.${earlierHint}</span>
          ${hintAction}
        </div>`;
    }

    const hydrationNote = s.loggedWaterDays > 0
      ? `<div class="stats-disclosure" style="margin-top:0.25rem">Historical hydration reflects saved serving counts × your current container size (${escapeHtml(fmtGlassMl(data.waterGlassMl))}).</div>`
      : "";

    return `
      ${demoBanner}

      <section class="panel stats-period-bar" aria-label="Statistics period controls">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.75rem">
          <div class="tablist" role="tablist" aria-label="Statistics period">${tabsHtml}</div>
          <div class="stats-nav-row" style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap">
            <button class="btn btn-outline btn-icon" type="button" data-stats-nav="prev" aria-label="Previous ${data.period}" style="min-width:40px;min-height:40px">${getIcon("chevLeft")}</button>
            <h2 class="stats-range-title">${escapeHtml(data.rangeLabel)}</h2>
            <button class="btn btn-outline btn-icon" type="button" data-stats-nav="next" aria-label="Next ${data.period}" ${data.canGoNext ? "" : "disabled"} style="min-width:40px;min-height:40px">${getIcon("chevRight")}</button>
            ${!data.isCurrentPeriod ? `<button class="btn btn-outline btn-sm" type="button" data-stats-nav="current" style="min-height:40px">Current</button>` : ""}
          </div>
        </div>
        <p class="stats-disclosure" style="margin-top:0.6rem">Historical periods are compared against your current daily targets (<span class="num">${data.goals.cal}</span> kcal, <span class="num">${data.goals.prot}g</span> P, <span class="num">${data.goals.carb}g</span> C, <span class="num">${data.goals.fat}g</span> F).</p>
      </section>

      <section class="panel" aria-label="Period summary metrics">
        <div class="stats-kpi-grid tabular-strip cols-4">
          <div class="stats-kpi tabular-cell">
            <span class="panel-sub">Avg Calories</span>
            <strong class="num" style="font-size:1.3rem;white-space:nowrap">${s.avgCal !== null ? s.avgCal.toLocaleString() : "—"}${s.avgCal !== null ? ' <span style="font-size:0.76rem;font-weight:600;color:var(--text-3)">kcal</span>' : ""}</strong>
            <span class="panel-sub">${s.loggedDays > 0 ? `${s.loggedDays} logged day${s.loggedDays === 1 ? "" : "s"}` : "No logged days"}</span>
          </div>
          <div class="stats-kpi tabular-cell">
            <span class="panel-sub">Avg Protein</span>
            <strong class="num" style="font-size:1.3rem;white-space:nowrap">${s.avgProt !== null ? `${Math.round(s.avgProt)}g` : "—"}</strong>
            <span class="panel-sub">${s.loggedDays > 0 ? `C ${Math.round(s.avgCarb)}g · F ${Math.round(s.avgFat)}g` : "No logged days"}</span>
          </div>
          <div class="stats-kpi tabular-cell">
            <span class="panel-sub">Days On Target</span>
            <strong class="num" style="font-size:1.3rem;white-space:nowrap">${s.loggedDays > 0 ? `${s.onTargetDays} / ${s.loggedDays}` : "—"}</strong>
            <span class="panel-sub">${s.loggedDays > 0 ? `${s.onTargetPct}% · ±10% of goal` : "±10% of current target"}</span>
          </div>
          <div class="stats-kpi tabular-cell">
            <span class="panel-sub">Total Meals</span>
            <strong class="num" style="font-size:1.3rem;white-space:nowrap">${s.totalMeals}</strong>
            <span class="panel-sub">${s.elapsedDays > 0 ? `across ${s.loggedDays} / ${s.elapsedDays} elapsed days` : "Upcoming period"}</span>
          </div>
        </div>

        <div class="stats-water-summary" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:0.65rem;margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid var(--border)">
          <div style="display:inline-flex;align-items:center;gap:0.45rem;font-size:0.84rem;color:var(--text-2);flex-wrap:wrap">
            ${getIcon("droplet")}
            <span>Hydration: <strong class="num">${s.avgWaterL !== null ? `${escapeHtml(fmtLitres(s.avgWaterL))}/day` : "—"}</strong></span>
            <span class="panel-sub">${s.loggedWaterDays > 0 ? `· ${s.waterGoalHitDays} / ${s.loggedWaterDays} tracked days hit ${escapeHtml(fmtLitres(data.waterGoalLitres))} goal (${s.waterHitPct}%)` : "· No tracked entries"}</span>
          </div>
          <span class="course-stamp${st.activeYesterdayOnly ? " course-breakfast" : (st.current > 0 ? " course-snack" : "")}" style="text-transform:none;letter-spacing:0.01em">${streakHtml}</span>
        </div>
        ${hydrationNote}
      </section>

      <section class="panel" aria-labelledby="statsChartTitle">
        <div class="panel-head" style="flex-wrap:wrap">
          <div>
            <h3 id="statsChartTitle" class="panel-title">${isYear ? "Monthly Avg Calories (Logged Days)" : "Daily Calories"}</h3>
            <p class="panel-sub">Target <span class="num">${data.goals.cal}</span> kcal · Dashed line marks current goal · Averages exclude empty days</p>
          </div>
          <button class="btn btn-outline btn-sm" type="button" data-stats-toggle="period-table" aria-expanded="${uiState.showPeriodTable ? "true" : "false"}" style="min-height:40px">
            ${getIcon("table")} <span>${uiState.showPeriodTable ? "Hide data table" : "Show data table"}</span>
          </button>
        </div>

        ${emptyPeriodNotice}

        <div class="stats-chart-scroll">
          <div class="stats-bar-grid stats-period-${data.period}">
            <div class="stats-ref-layer" aria-hidden="true">
              <div class="stats-ref-line" style="bottom:${goalPct.toFixed(2)}%">
                <span class="stats-ref-tag num">${data.goals.cal}</span>
              </div>
            </div>
            ${barsHtml}
          </div>
        </div>

        <div style="display:flex;flex-wrap:wrap;gap:0.4rem 1rem;margin-top:0.55rem;font-size:0.74rem;color:var(--text-3)">
          <span style="display:inline-flex;align-items:center;gap:0.3rem"><span style="width:9px;height:9px;border-radius:2px;background:var(--green);display:inline-block"></span>&lt;85% target</span>
          <span style="display:inline-flex;align-items:center;gap:0.3rem"><span style="width:9px;height:9px;border-radius:2px;background:var(--amber);display:inline-block"></span>85–100% target</span>
          <span style="display:inline-flex;align-items:center;gap:0.3rem"><span style="width:9px;height:9px;border-radius:2px;background:var(--red);display:inline-block"></span>&gt;100% target</span>
          <span style="display:inline-flex;align-items:center;gap:0.3rem"><span style="width:9px;height:4px;border:1px dashed var(--text-3);display:inline-block"></span>No data</span>
          <span style="display:inline-flex;align-items:center;gap:0.3rem"><span style="width:6px;height:6px;border-radius:50%;background:var(--border-strong);opacity:0.55;display:inline-block"></span>Upcoming</span>
        </div>

        <div class="stats-bar-detail" aria-live="polite" style="margin-top:0.8rem">
          ${renderBucketDetailHTML(selectedBucket, data)}
        </div>

        ${uiState.showPeriodTable ? `<div style="margin-top:0.85rem">${renderPeriodTableHTML(data)}</div>` : ""}
      </section>

      ${renderMacroBreakdownPanel(data)}
      ${renderWeightPanel(data)}
    `;
  }

  /* -------------------- Event Binding & In-Place Updates -------------------- */

  function selectBucketInPlace(containerEl, bucketKey) {
    if (!uiState.lastState) return;
    const data = computePeriodData(uiState.period, uiState.anchorKey, uiState.lastState);
    const bucket = data.buckets.find((b) => b.key === bucketKey);
    if (!bucket) return;
    uiState.selectedBucketKey = bucketKey;

    containerEl.querySelectorAll("[data-stats-bucket]").forEach((btn) => {
      const active = btn.getAttribute("data-stats-bucket") === bucketKey;
      btn.classList.toggle("is-selected", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      if (data.period === "month") {
        const valEl = btn.querySelector(".stats-bar-val");
        if (valEl) {
          const isToday = btn.classList.contains("is-current");
          const bData = data.buckets.find((x) => x.key === btn.getAttribute("data-stats-bucket"));
          valEl.textContent = bData && bData.hasData && (active || isToday) ? String(bData.cal) : "";
        }
      }
    });

    const detailEl = containerEl.querySelector(".stats-bar-detail");
    if (detailEl) detailEl.innerHTML = renderBucketDetailHTML(bucket, data);
  }

  function rerender(focusSelector) {
    if (!uiState.lastContainer) return;
    render(uiState.lastContainer, uiState.lastState || {}, uiState.lastCallbacks || {});
    if (focusSelector) {
      const target = uiState.lastContainer.querySelector(focusSelector);
      if (target && typeof target.focus === "function") target.focus();
    }
  }

  function bindEvents(containerEl) {
    if (boundContainers.has(containerEl)) return;
    boundContainers.add(containerEl);

    containerEl.addEventListener("click", (e) => {
      const target = e.target.closest("button");
      if (!target || !containerEl.contains(target)) return;
      const cbs = uiState.lastCallbacks || {};

      if (target.hasAttribute("data-stats-period")) {
        const nextPeriod = target.getAttribute("data-stats-period");
        if (VALID_PERIODS.includes(nextPeriod) && nextPeriod !== uiState.period) {
          uiState.period = nextPeriod;
          uiState.selectedBucketKey = null;
          uiState.confirmDeleteWtDate = null;
          rerender(`[data-stats-period="${nextPeriod}"]`);
        }
        return;
      }

      if (target.hasAttribute("data-stats-nav")) {
        const dir = target.getAttribute("data-stats-nav");
        const data = computePeriodData(uiState.period, uiState.anchorKey, uiState.lastState);
        if (dir === "prev") {
          uiState.anchorKey = data.prevAnchorKey;
          uiState.selectedBucketKey = null;
          rerender('[data-stats-nav="prev"]');
        } else if (dir === "next" && data.canGoNext) {
          uiState.anchorKey = data.nextAnchorKey;
          uiState.selectedBucketKey = null;
          const after = computePeriodData(uiState.period, uiState.anchorKey, uiState.lastState);
          rerender(after.canGoNext ? '[data-stats-nav="next"]' : '[data-stats-nav="prev"]');
        } else if (dir === "current") {
          uiState.anchorKey = data.todayKey;
          uiState.selectedBucketKey = null;
          rerender(`[data-stats-period="${uiState.period}"]`);
        }
        return;
      }

      if (target.hasAttribute("data-stats-bucket")) {
        selectBucketInPlace(containerEl, target.getAttribute("data-stats-bucket"));
        return;
      }

      if (target.hasAttribute("data-stats-toggle")) {
        const which = target.getAttribute("data-stats-toggle");
        if (which === "period-table") uiState.showPeriodTable = !uiState.showPeriodTable;
        if (which === "weight-table") uiState.showWeightTable = !uiState.showWeightTable;
        if (which === "all-weights") uiState.showAllWeights = !uiState.showAllWeights;
        rerender(`[data-stats-toggle="${which}"]`);
        return;
      }

      if (target.hasAttribute("data-stats-action")) {
        const act = target.getAttribute("data-stats-action");
        if (act === "open-weight" && typeof cbs.onOpenWeightModal === "function") cbs.onOpenWeightModal();
        else if (act === "edit-onboarding" && typeof cbs.onEditOnboarding === "function") cbs.onEditOnboarding();
        else if (act === "open-log" && typeof cbs.onOpenLogModal === "function") cbs.onOpenLogModal();
        else if (act === "switch-tab" && typeof cbs.onSwitchTab === "function") cbs.onSwitchTab(target.getAttribute("data-tab") || "today");
        return;
      }

      if (target.hasAttribute("data-stats-wt-edit")) {
        const dt = target.getAttribute("data-stats-wt-edit");
        if (typeof cbs.onEditWeight === "function") cbs.onEditWeight(dt);
        return;
      }

      if (target.hasAttribute("data-stats-wt-delete-ask")) {
        uiState.confirmDeleteWtDate = target.getAttribute("data-stats-wt-delete-ask");
        rerender(`[data-stats-wt-delete-confirm="${uiState.confirmDeleteWtDate}"]`);
        return;
      }

      if (target.hasAttribute("data-stats-wt-delete-cancel")) {
        const prev = uiState.confirmDeleteWtDate;
        uiState.confirmDeleteWtDate = null;
        rerender(prev ? `[data-stats-wt-delete-ask="${prev}"]` : null);
        return;
      }

      if (target.hasAttribute("data-stats-wt-delete-confirm")) {
        const dt = target.getAttribute("data-stats-wt-delete-confirm");
        uiState.confirmDeleteWtDate = null;
        if (typeof cbs.onDeleteWeight === "function") cbs.onDeleteWeight(dt);
        else rerender(null);
      }
    });

    containerEl.addEventListener("focusin", (e) => {
      const btn = e.target.closest("[data-stats-bucket]");
      if (btn && containerEl.contains(btn)) {
        const key = btn.getAttribute("data-stats-bucket");
        if (key !== uiState.selectedBucketKey) {
          selectBucketInPlace(containerEl, key);
        }
      }
    });

    containerEl.addEventListener("keydown", (e) => {
      const tab = e.target.closest('[role="tab"][data-stats-period]');
      if (tab && containerEl.contains(tab)) {
        const idx = VALID_PERIODS.indexOf(tab.getAttribute("data-stats-period"));
        if (idx < 0) return;
        let nextIdx = null;
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % VALID_PERIODS.length;
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + VALID_PERIODS.length) % VALID_PERIODS.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = VALID_PERIODS.length - 1;
        if (nextIdx !== null) {
          e.preventDefault();
          const nextPeriod = VALID_PERIODS[nextIdx];
          uiState.period = nextPeriod;
          uiState.selectedBucketKey = null;
          rerender(`[data-stats-period="${nextPeriod}"]`);
        }
        return;
      }

      const bar = e.target.closest("[data-stats-bucket]");
      if (bar && containerEl.contains(bar) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const bars = [...containerEl.querySelectorAll("[data-stats-bucket]")];
        const idx = bars.indexOf(bar);
        if (idx < 0) return;
        const nextIdx = e.key === "ArrowRight" ? Math.min(bars.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (nextIdx !== idx) {
          e.preventDefault();
          bars[nextIdx].focus();
        }
      }
    });
  }

  function render(containerEl, state, callbacks) {
    if (!containerEl) return null;
    const safeState = state && typeof state === "object" ? state : {};
    const todayKey = parseDateKey(safeState.todayKey) ? safeState.todayKey : localToday();

    if (!uiState.anchorKey || !parseDateKey(uiState.anchorKey)) {
      uiState.anchorKey = todayKey;
    } else if (uiState.anchorKey > todayKey) {
      uiState.anchorKey = todayKey;
    }

    uiState.lastContainer = containerEl;
    uiState.lastState = safeState;
    uiState.lastCallbacks = callbacks && typeof callbacks === "object" ? callbacks : {};

    bindEvents(containerEl);
    const data = computePeriodData(uiState.period, uiState.anchorKey, safeState);
    containerEl.innerHTML = renderFullHTML(data);
    return data;
  }

  /* -------------------- Public API -------------------- */

  const api = {
    calcStreaks,
    computePeriodData,
    render
  };

  if (typeof window !== "undefined") {
    window.NTStats = api;
  }
})();
