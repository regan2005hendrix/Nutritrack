# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS, and vanilla JavaScript hosted on Vercel with custom domain `nutritrac.in`, paired with a Vercel serverless function (`/api/scan-meal`) that proxies meal photo analysis to Google Gemini Vision using a server-side `GEMINI_API_KEY` and verifies Firebase ID tokens via JWKS RS256. Backed by Firebase Auth & Firestore (project `nutritrack-9ppe3`). Clean multi-file static pages (`index.html`, `app.html`, shared stylesheets/scripts).

## Users

Everyday people who want a fast, low-friction way to log daily meals, calories, macronutrients, water intake, and body weight — including snapping a meal photo for instant AI nutrition estimation without tedious manual database searches.

## Product Purpose

Help users eat with intention and build consistent daily nutrition habits by combining quick manual meal logging, photo-based AI food & ingredient breakdown, customizable hydration tracking, streaks, real-data Weekly/Monthly/Yearly stats, and a calendar-scaled weight tracker in one Stone Paper light / pure-black OLED dark web app.

## Positioning

Photo-first meal intelligence paired with zero-friction daily tracking: photograph a plate (home-cooked or restaurant) to extract calories, macros, micronutrients, and an ingredient breakdown in seconds, then log straight into your daily calorie ring and real-data trend charts.

## Operating Context

- Desktop and mobile web browsers (responsive layout: mobile bottom-tab navigation with 44px touch targets and 16px mobile inputs, desktop sidebar workspace).
- Landing and authentication entry at `index.html` (`nutritrac.in`), transitioning authenticated users through optional 9-step interactive onboarding into the tracker workspace (`app.html`).
- Daily cadence: check calorie target remaining, tap water glasses (targets up to 20L), log Breakfast/Lunch/Dinner/Snack manually or via AI Food Scanner, review History, explore Weekly/Monthly/Yearly Stats and calendar-scaled weight trends, and adjust targets or check BMI in Profile.

## Capabilities and Constraints

- **Authentication:** Firebase Email/Password sign-in & sign-up, password reset email, and Google Sign-In (`nutritrack-9ppe3`).
- **Interactive Onboarding:** 9-step interactive onboarding flow featuring scroll rulers, customizable calorie and macro targets, and hydration goals up to 20L.
- **Persistence:** Firestore `users/{uid}` document storing `firstName`, `lastName`, `email`, `joined`, `meals`, `scans`, `goals` (`cal`, `prot`, `carb`, `fat`), weight logs, plus hydration and theme preferences.
- **AI Food Scanner:** Camera capture (`getUserMedia`) or image file upload sent with a Firebase ID token to serverless `/api/scan-meal` (Gemini Vision proxy with server-side `GEMINI_API_KEY`, origin allowlist, safety-filter handling, and sanitized nutrition JSON). Supports optional meal description hint + quick chips, non-food rejection, nutrition panel (calories, protein, carbs, fat, fiber, sugar, sodium, saturated fat, cholesterol, vitamin C, iron, calcium), nutrition insight, ingredient breakdown (up to 12 items), one-tap meal logging, and local/synced scan history.
- **Stats & Weight Tracking:** Real-data Weekly, Monthly, and Yearly calorie/macro statistics alongside a calendar-scaled weight trend tracker. Charts render strictly logged user entries with honest missing-data gaps rather than fabricated baselines.
- **Theming:** Light "Stone Paper" (`#F4F5F2`) and true OLED pure-black dark mode (`#000000` with `#FF6B2C` accent / `#000000` button ink) with persisted preference.
- **Medical Disclaimer:** AI-estimated nutrition data and BMI calculation are informational only and must remain clearly labeled as approximate, not medical advice.
- **No fabricated claims:** Do not display unverified user counts, meal counts, ratings, or testimonials.

## Brand Commitments

- Brand name: **NutriTrac** (retire legacy "Nourish" copy).
- Supports both Stone Paper light and true OLED pure-black dark themes with persisted preference.

## Evidence on Hand

- Live Firebase Auth & Firestore project configuration (`nutritrack-9ppe3`).
- Vercel serverless scanner endpoint (`Nutritrack/api/scan-meal.mjs`) with JWKS RS256 Firebase ID token verification and Gemini Vision integration.
- Real working application flows (`Today`, `History`, `Stats`, `Scanner`, `Profile`) and custom domain `nutritrac.in`.
- Absence: No verified customer testimonials, user-count benchmarks, or press quotes exist; do not invent them.

## Product Principles

1. **Speed over friction:** Logging a meal or checking today's remaining calories should take seconds, never forms full of clutter.
2. **Honest nutrition clarity:** Present calories, macros, hydration, and AI estimates clearly with legible hierarchy and transparent uncertainty.
3. **Calm daily rhythm:** Keep the workspace grounded and legible across morning-to-night use in both light and dark modes.
4. **Continuity everywhere:** Preserve all Firebase user accounts, Firestore meal/scan schemas, and core workflows without breaking existing data.
