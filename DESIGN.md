---
name: NutriTrac
description: Kitchen-clear daily nutrition ledger and AI food photo scanner
colors:
  roasted-terracotta: "#9E300E"
  terracotta-deep: "#83260A"
  terracotta-soft: "rgba(158, 48, 14, 0.08)"
  oled-orange: "#FF6B2C"
  oled-orange-hover: "#FF854F"
  oled-orange-soft: "rgba(255, 107, 44, 0.14)"
  oled-orange-ink: "#000000"
  herb-green: "#1E6B40"
  herb-green-soft: "rgba(30, 107, 64, 0.11)"
  sage-green: "#54BA7D"
  sage-green-soft: "rgba(84, 186, 125, 0.13)"
  saffron-amber: "#8F5205"
  saffron-amber-soft: "rgba(143, 82, 5, 0.10)"
  golden-amber: "#E5AA3E"
  golden-amber-soft: "rgba(229, 170, 62, 0.13)"
  cobalt-water: "#1B5699"
  cobalt-water-soft: "rgba(27, 86, 153, 0.10)"
  sky-blue: "#6AAAE8"
  sky-blue-soft: "rgba(106, 170, 232, 0.13)"
  crimson-over: "#B92D27"
  crimson-over-soft: "rgba(185, 45, 39, 0.10)"
  coral-red: "#EE6F68"
  coral-red-soft: "rgba(238, 111, 104, 0.13)"
  stone-paper: "#F4F5F2"
  brushed-stone: "#EAECE7"
  pure-card: "#FFFFFF"
  stone-well: "#E0E3DC"
  kitchen-slate: "#161917"
  ink-secondary: "#414743"
  ink-muted: "#5D635E"
  hairline-border: "#D2D7CE"
  accent-ink: "#FFFFFF"
  oled-black: "#000000"
  oled-alt: "#050507"
  oled-surface: "#0A0A0E"
  oled-well: "#14141A"
  oled-ink: "#FFFFFF"
  oled-ink-secondary: "#C8C8D2"
  oled-ink-muted: "#8F8F9D"
  oled-border: "#22222C"
  oled-control-border: "#626274"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2.65rem, 4.8vw, 4.35rem)"
    fontWeight: 800
    lineHeight: 0.97
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "'Bricolage Grotesque', system-ui, -apple-system, sans-serif"
    fontSize: "clamp(2rem, 3.6vw, 2.95rem)"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.028em"
  title:
    fontFamily: "'Bricolage Grotesque', system-ui, -apple-system, sans-serif"
    fontSize: "1.35rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Manrope', system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.05em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  pill: "999px"
spacing:
  xs: "0.45rem"
  sm: "0.75rem"
  md: "1rem"
  lg: "1.5rem"
  xl: "3rem"
  2xl: "4.5rem"
components:
  button-primary:
    backgroundColor: "{colors.roasted-terracotta}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.sm}"
    padding: "0.56rem 1.05rem"
  button-primary-hover:
    backgroundColor: "{colors.terracotta-deep}"
  button-primary-dark:
    backgroundColor: "{colors.oled-orange}"
    textColor: "{colors.oled-orange-ink}"
    rounded: "{rounded.sm}"
    padding: "0.56rem 1.05rem"
  button-primary-dark-hover:
    backgroundColor: "{colors.oled-orange-hover}"
  button-primary-lg:
    backgroundColor: "{colors.roasted-terracotta}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.md}"
    padding: "0.9rem 1.55rem"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.kitchen-slate}"
    rounded: "{rounded.sm}"
    padding: "0.56rem 1.05rem"
  button-theme:
    backgroundColor: "{colors.brushed-stone}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.8rem"
  card-panel:
    backgroundColor: "{colors.pure-card}"
    textColor: "{colors.kitchen-slate}"
    rounded: "{rounded.md}"
    padding: "1.2rem"
  card-expo-ticket:
    backgroundColor: "{colors.stone-paper}"
    textColor: "{colors.kitchen-slate}"
    rounded: "{rounded.lg}"
    padding: "1.55rem"
  input-field:
    backgroundColor: "{colors.stone-paper}"
    textColor: "{colors.kitchen-slate}"
    rounded: "{rounded.sm}"
    padding: "0.76rem 0.95rem"
  chip-filter:
    backgroundColor: "{colors.pure-card}"
    textColor: "{colors.ink-secondary}"
    rounded: "{rounded.pill}"
    padding: "0.42rem 0.78rem"
  chip-filter-active:
    backgroundColor: "{colors.kitchen-slate}"
    textColor: "{colors.stone-paper}"
    rounded: "{rounded.pill}"
    padding: "0.42rem 0.78rem"
  course-stamp-breakfast:
    backgroundColor: "{colors.saffron-amber-soft}"
    textColor: "{colors.saffron-amber}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.22rem 0.6rem"
  course-stamp-lunch:
    backgroundColor: "{colors.herb-green-soft}"
    textColor: "{colors.herb-green}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.22rem 0.6rem"
  course-stamp-dinner:
    backgroundColor: "{colors.cobalt-water-soft}"
    textColor: "{colors.cobalt-water}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.22rem 0.6rem"
  course-stamp-snack:
    backgroundColor: "{colors.terracotta-soft}"
    textColor: "{colors.roasted-terracotta}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "0.22rem 0.6rem"
  nav-top-rail:
    backgroundColor: "{colors.stone-paper}"
    textColor: "{colors.kitchen-slate}"
    height: "64px"
    padding: "0 clamp(1rem, 4vw, 3.5rem)"
---

# Design System: NutriTrac

## Overview

**Creative North Star: "The Kitchen Expo Rail"**

NutriTrac treats daily nutrition like a crisp kitchen expo rail: honest stone-white bond paper in daylight, true pure-black OLED contrast at night, stamped course pills, and tabular numbers that let a user read calories, macros, hydration, and weight trends in one glance. Surfaces stay grounded, tactile, and legible from morning coffee through late dinner in both light and dark themes.

The system explicitly rejects purple-gradient AI wellness templates, floating ambient orb backdrops, neon glows, glassmorphism, and fabricated social proof or testimonials. Depth comes from crisp 1px hairlines, tonal polarity, and dashed ledger dividers rather than stacked drop shadows.

**Key Characteristics:**
- **Stone Paper & True OLED polarity:** Light mode sets stone-white paper (`#F4F5F2`) and pure cards (`#FFFFFF`) against deep kitchen slate (`#161917`) with Roasted Terracotta (`#9E300E`). Dark mode switches to true OLED pure black (`#000000`), `#050507` alternate bands, `#0A0A0E` surfaces, and `#14141A` recessed wells with pure white ink (`#FFFFFF`) and a refined premium orange accent (`#FF6B2C`, hover `#FF854F`) carrying `#000000` button ink (`7.39:1` resting / `8.72:1` hover).
- **Tabular nutrition discipline:** Every calorie figure, macro gram, water volume, weight reading, and streak counter locks into `JetBrains Mono` with tabular numeral alignment so values line up cleanly across rows, rulers, and trend charts.
- **Thermal budget feedback:** Calorie rings and status stamps shift deterministically from Herb Green (`<85%` of target) to Saffron Amber (`85%–100%`) to Crimson Over (`>100%`).
- **Two-speed layout:** An asymmetric split hero on the landing entry (`index.html`) previews the live Kitchen Expo Ticket before transitioning into a single-focus workspace (`app.html`) with a desktop left rail, mobile bottom tabs, and an interactive 9-step onboarding flow featuring scroll rulers.

## Colors

The palette pairs warm Stone Paper light surfaces or true OLED pure-black dark surfaces with a single primary accent (Roasted Terracotta in light mode, refined OLED Orange in dark mode) and four semantic signals for macros, hydration, and calorie thresholds. No neon glow shadows are applied to accents or rings.

### Primary
- **Roasted Terracotta (Light)** (`#9E300E`, hover `#83260A`, ink `#FFFFFF`): Light-mode primary CTAs, active navigation state, hero headline emphasis, total calorie callouts, fat progress bars, and `SNACK` course stamps.
- **Refined Orange (Dark OLED)** (`#FF6B2C`, hover `#FF854F`, ink `#000000`): Dark-mode primary accent for CTAs (`#000000` ink at `7.39:1` resting and `8.72:1` hover), active navigation indicators, text/icon emphasis, hero highlight, fat bars, and `SNACK` stamps — flat and crisp with zero neon glow.
- **Accent Soft** (`rgba(158, 48, 14, 0.08)` light; `rgba(255, 107, 44, 0.14)` dark): Tinted fill for active sidebar navigation items, text selection highlights, and `SNACK` stamps.

### Secondary
- **Herb Green** (`#1E6B40`, soft `rgba(30, 107, 64, 0.11)`; dark mode `#54BA7D`): On-target calorie ring and `ON TARGET` / `KCAL LEFT` status badges (`<85%` of budget), healthy BMI indicator, calorie adherence bars, and `LUNCH` course stamps.
- **Cobalt Water** (`#1B5699`, soft `rgba(27, 86, 153, 0.10)`; dark mode `#6AAAE8`): Hydration glass fills, water progress track, protein progress bars, and `DINNER` course stamps.
- **Saffron Amber** (`#8F5205`, soft `rgba(143, 82, 5, 0.10)`; dark mode `#E5AA3E`): Near-target calorie ring (`85%–100%`), informational medical disclaimer banner, carbohydrate progress bars, and `BREAKFAST` course stamps.
- **Crimson Over** (`#B92D27`, soft `rgba(185, 45, 39, 0.10)`; dark mode `#EE6F68`): Over-budget calorie ring and `+KCAL OVER` alerts (`>100%`), form validation errors, destructive delete hover states, and sign-out actions.

### Neutral
- **Canvas** (`#F4F5F2` Stone Paper light; `#000000` pure OLED black dark): Primary page canvas and viewport backdrop.
- **Alt Canvas** (`#EAECE7` Brushed Stone light; `#050507` OLED alt dark): Alternate landing bands, workspace top bar, bottom/side navigation rail, and segmented tab tracks.
- **Surface / Card** (`#FFFFFF` Pure Card light; `#0A0A0E` OLED surface dark): Workspace panels, meal rows, authentication card, onboarding sheets, and modal dialogs.
- **Well** (`#E0E3DC` Stone Well light; `#14141A` OLED well dark): Progress bar tracks, empty chart bars, ruler recesses, and secondary recessed wells.
- **Primary Ink** (`#161917` Kitchen Slate light; `#FFFFFF` OLED primary ink dark): Primary typography, high-contrast closing CTA band, hero ticket mount, and active filter pill fill (flipping against `#000000` in dark mode).
- **Secondary & Muted Ink** (`#414743` and `#5D635E` light; `#C8C8D2` and `#8F8F9D` dark): Descriptive copy, secondary labels, timestamps, axis ticks, and placeholders.
- **Borders** (`#D2D7CE` hairline and `#161917` strong light; `#22222C` structural hairline and `#626274` control border `>=3:1` dark): Structural 1px dividers and accessible input/button/control outlines.

### Named Rules
**The Thermal Budget Rule.** Calorie progress rings and status pills shift color strictly by budget ratio—Herb Green below 85%, Saffron Amber from 85% through 100%, and Crimson Over above 100%—never using Terracotta, Orange, or Cobalt for calorie-budget state.
**The Dual-Polarity Accent Rule.** Light mode pairs Roasted Terracotta (`#9E300E`) with `#FFFFFF` ink. Dark OLED mode uses pure black (`#000000`) canvas and pairs a single refined orange accent (`#FF6B2C`, hover `#FF854F`) with `#000000` button ink (`7.39:1` resting / `8.72:1` hover) so solid controls exceed AAA-level legibility without splitting into separate button vs. text oranges or relying on neon glow.
**The Accessible Control Border Rule.** In dark OLED mode, structural card hairlines stay quiet at `#22222C`, while interactive controls (inputs, secondary buttons, segmented rails, toggles) step up to `#626274` (`>=3:1` non-text contrast against `#000000` / `#0A0A0E`).

## Typography

**Display Font:** Bricolage Grotesque (with `system-ui, -apple-system, sans-serif`)
**Body Font:** Manrope (with `system-ui, -apple-system, sans-serif`)
**Label/Mono Font:** JetBrains Mono (with `ui-monospace, SFMono-Regular, monospace`)

**Character:** Expressive, slightly condensed display headings (`Bricolage Grotesque` at weight 800 and tight negative tracking) anchor editorial headlines and ticket titles, while neutral geometric `Manrope` carries UI controls and prose and `JetBrains Mono` enforces strict column alignment on every numeric readout.

### Hierarchy
- **Display** (`800`, `clamp(2.65rem, 4.8vw, 4.35rem)`, `0.97` line-height, `-0.03em` tracking): Landing hero display headline only, paired with accent highlight emphasis.
- **Headline** (`800`, `clamp(2rem, 3.6vw, 2.95rem)`, `1.05` line-height, `-0.028em` tracking): Landing section headings and closing CTA band (`2rem` on auth screen title).
- **Title** (`800`, `1.35rem`, `1.2` line-height, `-0.02em` tracking): Brand wordmarks (`1.25rem–1.5rem`), Expo Ticket and Today's Expo ledger headers (`1.25rem–1.35rem`), and specimen dish names.
- **Body** (`400–700`, `1rem` base / `0.86rem–0.96rem` UI, `1.55` line-height): Lead copy (`48ch–58ch` max width), panel headers (`0.96rem`, weight `700`), meal names, and form inputs (`16px` / `1rem` minimum on mobile to prevent browser auto-zoom).
- **Label** (`700`, `0.72rem–0.78rem`, `0.05em` uppercase tracking): Course stamps (`BREAKFAST`, `LUNCH`, `DINNER`, `SNACK`), status pills (`ON TARGET`), switcher captions, and table/chart tags in `JetBrains Mono`.

### Named Rules
**The Tabular Ledger Rule.** Every nutrition value, serving weight, body weight, streak count, water volume, ruler tick, and chart tag uses `JetBrains Mono` with `tabular-nums` so numbers never jitter when switching plates, scrubbing rulers, or logging meals.

## Layout

NutriTrac divides into two responsive spatial architectures sharing the same token foundation:

- **Marketing & Auth Entry (`index.html`):** Sticky `64px` top navigation bar with `clamp(1rem, 4vw, 3.5rem)` horizontal padding. Above the fold, the hero renders an asymmetric `1.06fr / 0.94fr` two-column grid (`min-height: clamp(600px, calc(100vh - 64px), 840px)`) separating light Stone Paper (or OLED black) copy (`3.25rem 3rem` padding) from the high-contrast interactive ticket stage (`3rem 2.75rem`). Below-fold sections use `4.5rem 2.5rem` padding inside a `1160px` centered container. At `<=960px`, grids collapse to single-column, top nav links hide, and section padding tightens to `3rem 1.25rem`; at `<=560px`, hero display size scales to `2rem`, hydration glasses wrap cleanly, and name/ticket grids stack.
- **Tracker Workspace (`app.html`):** Full-viewport `100vh` flex shell with a `62px` sticky workspace topbar and scrollable main pane (`max-width: 920px` centered tab views covering `Today`, `History`, `Stats`, `Scanner`, and `Profile`). Below `900px`, navigation pins to the bottom edge as a 5-tab mobile bar with safe-area bottom padding and a quick-action bar above content. At `>=900px`, navigation shifts into a `224px` left sidebar rail housing the `+ Log Meal` primary button and user streak footer, while modals shift from bottom sheets to centered dialogs. Macro hairline strips collapse from 3–4 columns to 2 columns or 1 column at `<=780px`.
- **Interactive 9-Step Onboarding:** Focused single-column modal/screen flow pairing horizontal/vertical scroll rulers (height, weight, goals, hydration up to 20L, custom macros) with large touch-friendly step controls and instant tabular readouts.

### Named Rules
**The Hairline Partition Rule.** Dense macro readouts, period summaries, and ledger lists split cells using `1px solid` hairline borders inside a single card rather than spawning nested card boxes.
**The Real-Data Trend Rule.** Weekly, Monthly, and Yearly stats and calendar-scaled weight trend charts plot strictly actual logged entries spaced proportionally along real calendar time. Days without logs remain honestly empty/unlogged or show explicit gaps — never smoothed fake baselines, invented streaks, or placeholder curves.

## Elevation & Depth

NutriTrac is **flat by default**. Surfaces establish hierarchy through background contrast (Stone Paper vs. Brushed Stone vs. Pure Card; OLED `#000000` vs. `#050507` vs. `#0A0A0E` vs. `#14141A`) and `1px` structural or control borders rather than elevation shadows or neon glow. Only two elements carry drop shadows: the landing Kitchen Expo Ticket floating inside its hero stage, and transient overlays (toasts and modal sheets).

### Shadow Vocabulary
- **Expo Ticket Shadow** (`box-shadow: 0 22px 48px rgba(0, 0, 0, 0.28)` light / `0 22px 48px rgba(0, 0, 0, 0.72)` dark): Grounds the interactive sample ticket card on the hero stage.
- **Overlay Float Shadow** (`box-shadow: 0 18px 42px rgba(22, 25, 23, 0.14)` light / `0 20px 46px rgba(0, 0, 0, 0.70)` dark): Lifts toast pills and modal sheets above the workspace canvas.

### Named Rules
**The Flat-By-Default Rule.** Workspace panels, meal rows, scanner cards, onboarding steps, and auth forms carry zero resting `box-shadow` and zero neon glow; state changes signal through border shifts, tonal background shifts, or GPU-composited micro-transitions.

## Motion & Ergonomics

- **GPU-Composited Only:** Animate strictly `transform` (including `scaleX` / `scaleY` for progress bars, chart bars, and tab indicators) and `opacity`. Avoid animating `width`, `height`, `top`, `left`, `margin`, or expensive `box-shadow` / `filter` transitions so frames stay locked on mobile and desktop.
- **Timing:** Crisp `0.16s–0.22s` micro-interactions using `cubic-bezier(0.16, 1, 0.3, 1)`.
- **Reduced Motion:** Wrap transitions, bar reveals, and scroll/view animations in `@media (prefers-reduced-motion: reduce)` fallbacks that snap states immediately without disorienting movement.
- **Touch Targets:** Every primary action, nav tab, icon button, quick-add control, filter chip, and water tile maintains at least a `44px × 44px` interactive hit area (via element sizing or padded hit boxes on mobile).
- **Mobile Input Sizing:** All text, number, email, password, and search inputs render at `>=16px` (`1rem`) on mobile viewports so iOS Safari never auto-zooms on focus.

## Shapes

Form language is crisp and architectural with three restrained corner radii plus full pills:
- **Small (`8px`):** Standard buttons, inputs, icon buttons, water glass tiles, and tab track containers.
- **Medium (`12px`):** Workspace panels, meal log rows, dashed empty-state containers, specimen card, inset ticket budget box, and large primary/outline CTAs.
- **Large (`16px`):** Signature Expo Ticket, hydration preview card, authentication card, and desktop modal sheets (top corners only `16px 16px 0 0` on mobile bottom sheets).
- **Pill (`999px`):** Course stamps, filter and dish-switcher chips, status badges, header avatar chip, and toast notifications.
- **Brand Mark & Dashed Dividers:** The brand square (`11px–12px`, `3px` radius) and `1.5px dashed` ticket/ledger headers act as recurring receipt signatures.

## Components

Components balance quiet hairline structure with GPU-composited `0.16s–0.22s` (`cubic-bezier(0.16, 1, 0.3, 1)`) feedback and explicit keyboard focus rings (`2px solid` primary accent with `2px` offset).

### Buttons
- **Shape:** Gently rounded rectangle (`8px` default; `12px` on large CTAs) with `>=44px` touch target height on interactive controls.
- **Primary:** Roasted Terracotta (`#9E300E`) with `#FFFFFF` ink in light mode; Refined Orange (`#FF6B2C`) with `#000000` ink (`7.39:1`) in dark OLED mode; `0.56rem 1.05rem` padding (`0.9rem 1.55rem` on large CTAs).
- **Hover / Focus:** Shifts to `#83260A` (light) or `#FF854F` with `#000000` ink (`8.72:1`, dark OLED); active press applies `transform: translateY(1px)`; keyboard focus displays a `2px` accent outline.
- **Outline / Utility / Icon:** Transparent outline buttons with `1px` strong borders (`#161917` light / `#626274` dark control border), surface-tinted theme toggles, square icon action buttons with `44px` hit targets on mobile (Crimson Over hover for delete), and full-width `1.5px`-bordered Google auth buttons.

### Chips
- **Style:** Pill-shaped (`999px`) status stamps and selectable filters. Course stamps pair `JetBrains Mono` uppercase text (`0.72rem`, `700`) with course-tinted fills and `28%`-opacity matching borders (`BREAKFAST` amber, `LUNCH` green, `DINNER` blue, `SNACK` terracotta/orange).
- **State:** Filter and specimen pills rest on card surfaces with `1px` borders (`#D2D7CE` light / `#626274` dark); active pills flip to high-contrast Kitchen Slate (`#161917`) with Stone Paper text in light mode, and `#FFFFFF` with `#000000` ink in dark OLED mode.

### Cards / Containers
- **Corner Style:** Medium (`12px`) for workspace panels, meal rows, specimen cards, and empty-state boxes; Large (`16px`) for the Expo Ticket, hydration preview, and authentication card.
- **Background:** Pure Card (`#FFFFFF`) over Stone Paper (`#F4F5F2`) in light mode; OLED Surface (`#0A0A0E`) over pure black (`#000000`) in dark mode.
- **Shadow Strategy:** Flat (`none`, zero glow), except Expo Ticket shadow and modal float shadow.
- **Border:** `1px solid` hairline borders (`#D2D7CE` light / `#22222C` dark) on workspace panels; `1.5px solid` strong borders on specimen and auth cards; `1px dashed` borders on empty-state boxes.
- **Internal Padding:** `1.2rem` on workspace panels, `1.55rem` on Expo Tickets, `0.95rem 1.1rem` on meal rows.

### Inputs / Fields
- **Style:** Stone Paper (`#F4F5F2`) or OLED Surface/Well (`#0A0A0E` / `#14141A`) fill with `8px` radius, `16px` font size on mobile, and `>=44px` height; `1.5px solid` borders on auth inputs (`#626274` control border in dark mode), `1px solid` borders on workspace controls and search filters. The scanner drop zone uses a `4 / 3` aspect ratio with `1.5px dashed` borders until media loads (`solid` border).
- **Focus:** Border shifts to primary accent (`#9E300E` light / `#FF6B2C` dark OLED).
- **Error:** Invalid fields shift border to Crimson Over, paired with tinted validation banners (or Herb Green confirmation banners for password-reset feedback).

### Navigation
- **Landing Top Rail:** Sticky `64px` bar on Stone Paper / `#000000` with `1px solid` bottom hairline (`#161917` light / `#22222C` dark), brand mark left, 3 text links (`0.88rem`, `600`) center, theme toggle and auth CTAs right.
- **Workspace Navigation:** `62px` topbar on Brushed Stone / `#050507` with brand link, `1px × 20px` divider, contextual greeting/title, theme toggle, and pill avatar chip. Below `900px`, navigation pins to bottom with 5 vertical icon-over-label tabs (`>=44px` height). At `>=900px`, it expands into a `224px` left rail with horizontal icon+label rows (`0.88rem`), Accent Soft active highlight, `+ Log Meal` button, and streak footer.

### Kitchen Expo Ticket, Calorie Ring & Trend Charts (Signature)
- **Expo Ticket & Today's Expo:** Pairs a `1.5px dashed` bottom-bordered header and uppercase mono status pill with a circular SVG calorie ring (`72px` compact on landing, `122px` in workspace) and a 3-column hairline macro strip (`Protein` Cobalt Water, `Carbs` Saffron Amber, `Fat` Terracotta/OLED Orange), followed by stamped meal rows and 250ml hydration tiles (supporting customizable daily targets up to 20L).
- **Weekly / Monthly / Yearly Stats & Weight Trend:** Segmented timeframe switcher (`Weekly`, `Monthly`, `Yearly`) driving GPU-animated bars (`scaleY` / `scaleX`) and a calendar-scaled weight trend line plotted exclusively from logged entries, clearly marking missing days as unlogged rather than fabricating averages or curves.

## Do's and Don'ts

### Do:
- **Do** use `JetBrains Mono` with `tabular-nums` for every calorie, macro, water volume, body weight, timestamp, ruler tick, and streak value.
- **Do** enforce the Thermal Budget Rule (Herb Green `<85%`, Saffron Amber `85%–100%`, Crimson Over `>100%`) across calorie rings and remaining/over badges.
- **Do** preserve both Stone Paper light mode (`#F4F5F2`, `#FFFFFF`, `#9E300E`) and true OLED pure-black dark mode (`#000000`, `#050507`, `#0A0A0E`, `#14141A`, `#FF6B2C` with `#000000` ink, `#22222C` / `#626274` borders) via CSS custom properties.
- **Do** animate strictly with GPU-composited `transform` (`scaleX`/`scaleY`, `translate`) and `opacity`, and honor `prefers-reduced-motion`.
- **Do** maintain `>=44px` interactive touch targets and `>=16px` mobile input font sizes.
- **Do** separate dense macro metrics and period summaries with `1px` hairline partitions instead of nested card boxes.
- **Do** plot only real logged data on Weekly/Monthly/Yearly stats and calendar-scaled weight trend charts, representing missing days honestly.
- **Do** keep the informational/approximate medical disclaimer visible for AI nutrition estimates and BMI calculations.
- **Do** use inline SVG icons (`16px–24px`) rather than text or emoji glyphs.

### Don't:
- **Don't** introduce purple gradients, floating decorative blur orbs, neon glows, or frosted glassmorphism overlays.
- **Don't** revive legacy matte slate (`#131514`), warm chalk (`#F4F0E8`), or split dark orange (`#C4461F` / `#E6764E`) tokens, and don't put white text on `#FF6B2C`.
- **Don't** display fabricated user counts, meal totals, star ratings, placeholder trend curves, or unverified customer testimonials.
- **Don't** apply drop shadows to standard workspace panels, meal rows, onboarding cards, or auth forms; reserve shadows for the landing Expo Ticket and floating toast or modal layers.
- **Don't** mix legacy "Nourish" branding or invent extra accent colors outside Terracotta/OLED Orange, Herb Green, Saffron Amber, and Cobalt Water.
- **Don't** animate layout properties (`width`, `height`, `top`, `left`) or replace semantic SVG icons with raw Unicode or emoji glyphs.
