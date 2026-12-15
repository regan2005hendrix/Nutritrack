# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS, and vanilla JavaScript hosted via GitHub Pages (`nutritrac.in` via `Nutritrack/CNAME`), backed by Firebase v10 compat SDK (Auth + Firestore) and browser-side Anthropic Vision API calls for food photo analysis. Unpacked from a base64 iframe into clean multi-file static pages (`index.html`, `app.html`, shared stylesheets/scripts).

## Users

Everyday people who want a fast, low-friction way to log daily meals, calories, macronutrients, and water intake — including snapping a meal photo for instant AI nutrition estimation without tedious manual database searches.

## Product Purpose

Help users eat with intention and build consistent daily nutrition habits by combining quick manual meal logging, photo-based AI food & ingredient breakdown, hydration tracking, streaks, and weekly calorie/macro visibility in one light/dark web app.

## Positioning

Photo-first meal intelligence paired with zero-friction daily tracking: photograph a plate (home-cooked or restaurant) to extract calories, macros, micronutrients, and an ingredient breakdown in seconds, then log straight into your daily calorie ring and weekly trends.

## Operating Context

- Desktop and mobile web browsers (responsive layout: mobile bottom-tab navigation and desktop sidebar workspace).
- Landing and authentication entry at `index.html` (`nutritrac.in`), transitioning authenticated users into the tracker workspace (`app.html`).
- Daily cadence: check calorie target remaining, tap water glasses, log Breakfast/Lunch/Dinner/Snack manually or via AI Food Scanner, review History and 7-day Stats, and adjust calorie/macro/water targets or check BMI in Profile.

## Capabilities and Constraints

- **Authentication:** Firebase Email/Password sign-in & sign-up, password reset email, and Google OAuth popup (`nutritrack-36d4c`).
- **Persistence:** Firestore `users/{uid}` document storing `firstName`, `lastName`, `email`, `joined`, `meals`, `scans`, `goals` (`cal`, `prot`, `carb`, `fat`), plus hydration and theme preferences.
- **AI Food Scanner:** Camera capture (`getUserMedia`) or image file upload, optional meal description hint + quick chips, non-food rejection, nutrition panel (calories, protein, carbs, fat, fiber, sugar, sodium, saturated fat, cholesterol, vitamin C, iron, calcium), nutrition insight, ingredient breakdown, one-tap meal logging, and local/synced scan history.
- **Medical Disclaimer:** AI-estimated nutrition data and BMI calculation are informational only and must remain clearly labeled as approximate, not medical advice.
- **No fabricated claims:** Do not display unverified user counts, meal counts, ratings, or testimonials.

## Brand Commitments

- Brand name: **NutriTrac** (retire legacy "Nourish" copy).
- Supports both light and dark themes with persisted preference.

## Evidence on Hand

- Live Firebase Auth & Firestore configuration (`Nutritrack/index.html`).
- Real working application flows and data model extracted from the incumbent app (`Today`, `History`, `Stats`, `AI Scanner`, `Profile`).
- Domain CNAME (`nutritrac.in`).
- Absence: No verified customer testimonials, user-count benchmarks, or press quotes exist; do not invent them.

## Product Principles

1. **Speed over friction:** Logging a meal or checking today's remaining calories should take seconds, never forms full of clutter.
2. **Honest nutrition clarity:** Present calories, macros, hydration, and AI estimates clearly with legible hierarchy and transparent uncertainty.
3. **Calm daily rhythm:** Keep the workspace grounded and legible across morning-to-night use in both light and dark modes.
4. **Continuity everywhere:** Preserve all Firebase user accounts, Firestore meal/scan schemas, and core workflows without breaking existing data.
