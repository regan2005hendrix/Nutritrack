# NutriTrac

**Kitchen-clear daily nutrition ledger, hydration tracker, and AI food photo scanner.**

Live site: [nutritrac.in](https://nutritrac.in)

---

## Preview

### Landing Page & Interactive Expo Ticket (True OLED Dark Mode)
![NutriTrac landing page showing the split hero and interactive Kitchen Expo Ticket](assets/previews/landing-dark.png)

### Daily Workspace — Today's Expo & Water Intake
![NutriTrac Today workspace showing calorie ring, macro progress bars, clean water controls, and logged meals](assets/previews/today-dark.png)

### Real-Data Statistics — Weekly & Monthly Views
![NutriTrac Weekly statistics view with target reference line and honest no-data gaps](assets/previews/stats-week-dark.png)
![NutriTrac Monthly statistics view showing 31-day calendar bars, KPI summary, and missing days](assets/previews/stats-month-dark.png)

### Mobile Workspace (390×844)
<p align="center">
  <img src="assets/previews/profile-mobile-dark.png" alt="NutriTrac mobile Profile view with hydration target and BMI calculator" width="320" />
</p>

---

## What It Is & Why It Exists

Most calorie trackers bury simple daily eating behind crowded menus, slow food database searches, and fake "AI wellness" gradients. **NutriTrac** was built to make everyday nutrition tracking fast, calm, and honest across desktop and mobile:

- **Purpose:** Give anyone a clear, private daily ledger for calories, macros, water, and weight trends—without tedious searching or cluttered dashboards.
- **How it helps:**
  - **Save time logging meals:** Snap or upload a photo of home cooking or restaurant food and get an estimated calorie, macro, micronutrient, and ingredient breakdown in seconds.
  - **Build steady habits:** See remaining calories at a glance with color-coded budget feedback (green `<85%`, amber `85–100%`, red `>100%`), active streaks, and one-tap water servings.
  - **See real long-term trends:** Review **Weekly**, **Monthly**, and **Yearly** stats with exact date ranges, honest `No data` gaps (never zero-padded or invented), and calendar-scaled weight check-ins.
  - **Keep your data private:** Accounts and logs are synced per user in Firebase Auth + Firestore with owner-only security rules.

> **Note:** AI-estimated nutrition data and BMI calculations are informational approximations for everyday awareness only and do not replace professional medical or dietary advice.

---

## Key Features

- **Interactive 9-Step Onboarding (`onboarding.js`)**
  - Experience level (`Beginner`, `Intermediate`, `Expert`, `Pro`), age, height & weight scroll rulers (`cm/kg` or `ft/lbs`), diet style (`Veg`, `Eggetarian`, `Non-Veg` frequency), goal plan (`Cut`, `Maintain`, `Recomp`, `Gain`), activity level, hydration target (`0.5–20 L` piecewise slider + `250ml` / `500ml` / `750ml` / `1L` container sizes), weekly/monthly pace, and custom macro overrides.
- **Today Workspace (`app.html`, `app.js`)**
  - Calorie ring, Protein / Carbs / Fat hairline strips, clean Water Intake (`−`, orange `+`, `Reset`), meal logging/editing modal, and Undo toasts for accidental deletes.
- **AI Food Photo Scanner (`api/scan-meal.mjs`)**
  - Drag-and-drop upload or live camera capture, client-side resize & JPEG compression, non-food rejection, nutrition panel + ingredients tabs, one-tap logging into any meal slot, and lean scan history.
  - Calls a serverless Vercel proxy authenticated with Firebase ID tokens so `GEMINI_API_KEY` stays strictly on the server.
- **Meal History**
  - Grouped by local calendar day with debounced search, meal-type filter chips, per-day calorie totals, and a quick **Clear filters** empty state.
- **Real-Data Statistics & Progress (`stats.js`)**
  - **Week** (ISO Mon–Sun), **Month** (leap-year accurate 28–31 days), and **Year** (12 monthly buckets, day-weighted averages) with `Prev` / `Next` / `Current` navigation.
  - Honest missing-data handling (`No data` vs `Upcoming` vs logged days), `±10%` on-target rate, `4P / 4C / 9F` calorie shares, accessible HTML data-table toggles, fixed streak tracking, and a **calendar-scaled SVG weight trend chart** with edit and inline delete.
- **Profile & Preferences**
  - Daily calorie & macro targets, container size (`250ml`–`1L`) and hydration goal (`0.5–20L` validated), Metric/Imperial BMI reference calculator with inline errors, theme toggle, and full logout cleanup.
- **Demo Preview Mode (`?demo=1`)**
  - Explore ~11 months of deterministic sample data (including realistic skipped days, weigh-ins, and sample scans) without signing in or writing to local storage.

---

## When It Was Built & Timeline

Built in **December 2026** (commit history starting **December 15, 2026**):

- **Dec 15, 2026:** Core UI/UX overhaul, serverless Gemini meal scanner proxy (`api/scan-meal.mjs`), Firebase migration to project `nutritrack-9ppe3` (Email/Password + Google Sign-In + owner-only Firestore rules), 9-step scroll-ruler onboarding wizard, selectable water container sizes (`250ml`–`1L`), and QA polish (removed unused floating 3D orb).
- **Dec 16, 2026:** Raised hydration cap to `20 L/day`, added experience level & custom macro inputs, simplified Today's water controls (`−`, orange `+`, `Reset`), and introduced pure-black OLED dark mode.
- **Dec 21, 2026:** Full redesign & architecture split (`shared.js`, `stats.js`, `onboarding.css`, `landing.js`, `app.js`), WCAG AA/AAA OLED contrast refinement, real-data Weekly/Monthly/Yearly statistics, accessibility & responsive overhaul, image optimization, API/rules hardening, and cross-device QA.

---

## How We Redesigned It

The December 21, 2026 redesign moved NutriTrac from monolithic inline HTML files to a cohesive, accessible, multi-module system:

1. **Visual System ("The Kitchen Expo Rail" + True OLED Dark)**
   - **Light Mode:** Warm stone paper (`#F4F5F2`), white cards (`#FFFFFF`), roasted terracotta (`#9E300E`).
   - **Dark Mode:** Pure OLED black (`#000000`), crisp `#0A0A0E` surfaces, `#22222C` hairlines, `#626274` control borders (`>=3:1`), and `#FF6B2C` orange carrying **`#000000` ink (`7.39:1` contrast, `8.72:1` on hover)**—eliminating matte slate leaks, neon glows, and low-contrast white-on-orange text.
2. **Modular Architecture & Performance**
   - Split inline code into `shared.js`, `stats.js`, `onboarding.css`, `landing.js`, and `app.js`; lazy-loaded Firestore (only on signup) and onboarding assets (only when opened).
   - Added a 5-line inline theme-init script to stop dark-mode FOUC, non-blocking fonts, and GPU-composited `transform`/`scaleX`/`scaleY` animations honoring `prefers-reduced-motion`.
   - Compressed sample dish photos to `800×500` WebP + progressive JPEG (**91.6% smaller**, from `2.46 MiB` down to `211 KB` WebP).
3. **Accessibility & Responsive Polish**
   - Skip links, `<main>` landmarks, single visible `<h1>`, ARIA `tablist`/`tabpanel` keyboard navigation, `role="slider"` rulers with arrow keys, focus-trapped modals with `Escape` and focus restoration, `aria-live` status/toasts, `>=44px` mobile touch targets, and `16px` mobile inputs to avoid iOS zoom.
4. **Honest Statistics & Error Handling**
   - Built `stats.js` so empty days never deflate averages or pretend to be `0 kcal`, aligned the dashed target reference line to exact bar-track bounds across Week, Month, and Year (`0px` offset), eliminated silent Firestore failures, and added Undo toasts on deletes.
5. **Cross-Device Verification**
   - Audited and re-verified across `1440×900`, `768×1024`, and `390×844` in Light and OLED Dark modes with **0 console errors** and **0 failed HTTP requests** (catching and fixing mobile drawer click bubbling, hero pill wrapping, target-line alignment, duplicate demo banners, KPI wrapping, Profile label alignment, and eye-icon sizing).

---

## Tech Stack & Project Structure

- **Frontend:** Static HTML5, CSS3 custom properties, vanilla JavaScript (zero build step)
- **Backend & Auth:** Firebase v10 compat (`nutritrack-9ppe3` — Email/Password, Google Sign-In, Cloud Firestore)
- **AI Scanner Proxy:** Vercel Serverless Function (`api/scan-meal.mjs`) using `GEMINI_API_KEY` + Firebase JWKS RS256 ID-token verification
- **Hosting & Domain:** Vercel + `nutritrac.in`

```text
Nutritrack/
├── index.html          # Landing page & Auth view
├── landing.js          # Landing demos, mobile nav, auth & lazy loaders
├── app.html            # Authenticated / Demo workspace shell
├── app.js              # Today, History, Scanner, Profile & modal logic
├── styles.css          # Unified Light Stone Paper & OLED Dark design system
├── shared.js           # window.NT helpers, icons, modal trap, Undo toast, image compression
├── stats.js            # window.NTStats Weekly/Monthly/Yearly engine & SVG weight chart
├── onboarding.js       # 9-step interactive setup wizard & plan calculator
├── onboarding.css      # Lazy-loaded onboarding styles
├── firebase-init.js    # Firebase config & lazy Firestore guard
├── firestore.rules     # Owner-only Firestore security rules
├── api/scan-meal.mjs   # Authenticated Gemini Vision serverless proxy
├── vercel.json         # Static asset caching headers
├── DESIGN.md           # Full design token & component specification
├── PRODUCT.md          # Product scope & stack documentation
└── assets/             # Optimized dish photos (WebP/JPG) & README previews
```

---

## Run Locally

No build step required. From PowerShell:

```powershell
python -m http.server 4173 --bind 127.0.0.1 --directory "c:\Users\Regan Hendriques\nutritrac\Nutritrack"
```

Then open:
- **Landing (Light / Dark):** `http://127.0.0.1:4173/index.html?landing=1` (add `&theme=dark`)
- **Workspace Demo Preview:** `http://127.0.0.1:4173/app.html?demo=1` (add `&theme=dark&tab=stats`)
