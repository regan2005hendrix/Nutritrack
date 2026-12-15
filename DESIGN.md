---
name: NutriTrac
description: Kitchen-clear daily nutrition ledger and AI food photo scanner
colors:
  roasted-terracotta: "#9E300E"
  terracotta-deep: "#83260A"
  terracotta-soft: "rgba(158, 48, 14, 0.08)"
  sunlit-terracotta: "#E6764E"
  sunlit-terracotta-hover: "#F08762"
  terracotta-dark-btn: "#C4461F"
  terracotta-dark-btn-hover: "#D65128"
  sunlit-terracotta-soft: "rgba(230, 118, 78, 0.14)"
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
  slate-void: "#131514"
  slate-alt: "#191C1A"
  slate-card: "#1E221F"
  slate-well: "#272C28"
  slate-deep: "#0D0F0E"
  warm-chalk: "#F4F0E8"
  chalk-secondary: "#C4BEB2"
  chalk-muted: "#958F84"
  slate-border: "#2F3531"
  slate-border-strong: "#4A524C"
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

NutriTrac treats daily nutrition like a warm kitchen expo rail: honest stone-white bond paper, matte kitchen slate, stamped course pills, and crisp tabular numbers that let a user read calories, macros, and hydration in one glance. Surfaces stay grounded, tactile, and legible from morning coffee through late dinner in both light and dark themes.

The system explicitly rejects purple-gradient AI wellness templates, floating ambient orb backdrops, neon glassmorphism, and fabricated social proof or testimonials. Depth comes from crisp 1px hairlines, tonal paper-versus-slate contrast, and dashed ledger dividers rather than stacked drop shadows.

**Key Characteristics:**
- **Paper-and-slate polarity:** Light mode sets stone-white paper (`#F4F5F2`) and pure cards (`#FFFFFF`) against deep kitchen slate (`#161917`); dark mode shifts to matte slate (`#131514` / `#1E221F`) with warm chalk ink (`#F4F0E8`).
- **Tabular nutrition discipline:** Every calorie figure, macro gram, water volume, and streak counter locks into `JetBrains Mono` with tabular numeral alignment so values line up cleanly across rows and strips.
- **Thermal budget feedback:** Calorie rings and status stamps shift deterministically from Herb Green (`<85%` of target) to Saffron Amber (`85%–100%`) to Crimson Over (`>100%`).
- **Two-speed layout:** An asymmetric split hero on the landing entry (`index.html`) previews the live Kitchen Expo Ticket before transitioning into a single-focus workspace (`app.html`) with a desktop left rail and mobile bottom tabs.

## Colors

The palette pairs warm stone and dark kitchen slate neutrals with a single primary Roasted Terracotta accent and four semantic signals for macros, hydration, and calorie thresholds.

### Primary
- **Roasted Terracotta** (`#9E300E`, hover `#83260A`; dark mode text/icon accent `#E6764E`, dark mode solid button `#C4461F` hover `#D65128`): Primary CTAs, active navigation state, hero headline emphasis, total calorie callouts, fat progress bars, and `SNACK` course stamps.
- **Terracotta Soft** (`rgba(158, 48, 14, 0.08)`; dark mode `rgba(230, 118, 78, 0.14)`): Tinted fill for active sidebar navigation items, text selection highlights, and `SNACK` stamps.

### Secondary
- **Herb Green** (`#1E6B40`, soft `rgba(30, 107, 64, 0.11)`; dark mode `#54BA7D`): On-target calorie ring and `ON TARGET` / `KCAL LEFT` status badges (`<85%` of budget), healthy BMI indicator, 7-day calorie bars, and `LUNCH` course stamps.
- **Cobalt Water** (`#1B5699`, soft `rgba(27, 86, 153, 0.10)`; dark mode `#6AAAE8`): Hydration glass fills, water progress track, protein progress bars, and `DINNER` course stamps.
- **Saffron Amber** (`#8F5205`, soft `rgba(143, 82, 5, 0.10)`; dark mode `#E5AA3E`): Near-target calorie ring (`85%–100%`), informational medical disclaimer banner, carbohydrate progress bars, and `BREAKFAST` course stamps.
- **Crimson Over** (`#B92D27`, soft `rgba(185, 45, 39, 0.10)`; dark mode `#EE6F68`): Over-budget calorie ring and `+KCAL OVER` alerts (`>100%`), form validation errors, destructive delete hover states, and sign-out actions.

### Neutral
- **Stone Paper** (`#F4F5F2`; dark mode Slate Void `#131514`): Primary page canvas and input control fill.
- **Brushed Stone** (`#EAECE7`; dark mode Slate Alt `#191C1A`): Alternate landing bands, workspace top bar, bottom/side navigation rail, and segmented tab tracks.
- **Pure Card** (`#FFFFFF`; dark mode Slate Card `#1E221F`): Workspace panels, meal rows, authentication card, and modal sheets.
- **Stone Well** (`#E0E3DC`; dark mode Slate Well `#272C28`): Progress bar tracks, empty chart bars, and secondary recessed wells.
- **Kitchen Slate** (`#161917`; dark mode Slate Deep `#0D0F0E` background / Warm Chalk `#F4F0E8` primary ink): Primary light-mode ink, high-contrast closing CTA band, hero ticket mount, and active filter pill fill.
- **Ink Secondary & Muted** (`#414743` and `#5D635E`; dark mode `#C4BEB2` and `#958F84`): Descriptive copy, secondary labels, timestamps, and placeholders.
- **Hairline & Strong Borders** (`#D2D7CE` and `#161917`; dark mode `#2F3531` and `#4A524C`): Structural 1px dividers and emphatic card/header rules.

### Named Rules
**The Thermal Budget Rule.** Calorie progress rings and status pills shift color strictly by budget ratio—Herb Green below 85%, Saffron Amber from 85% through 100%, and Crimson Over above 100%—never using Terracotta or Cobalt for calorie-budget state.
**The Stone-and-Slate Contrast Rule.** Roasted Terracotta (`#9E300E`) carries light-mode primary buttons and text; dark mode separates sunlit text/icon accent (`#E6764E`) from solid white-ink button fills (`#C4461F`) so button labels maintain readable contrast.

## Typography

**Display Font:** Bricolage Grotesque (with `system-ui, -apple-system, sans-serif`)
**Body Font:** Manrope (with `system-ui, -apple-system, sans-serif`)
**Label/Mono Font:** JetBrains Mono (with `ui-monospace, SFMono-Regular, monospace`)

**Character:** Expressive, slightly condensed display headings (`Bricolage Grotesque` at weight 800 and tight negative tracking) anchor editorial headlines and ticket titles, while neutral geometric `Manrope` carries UI controls and prose and `JetBrains Mono` enforces strict column alignment on every numeric readout.

### Hierarchy
- **Display** (`800`, `clamp(2.65rem, 4.8vw, 4.35rem)`, `0.97` line-height, `-0.03em` tracking): Landing hero display headline only, paired with Roasted Terracotta highlight emphasis.
- **Headline** (`800`, `clamp(2rem, 3.6vw, 2.95rem)`, `1.05` line-height, `-0.028em` tracking): Landing section headings and closing CTA band (`2rem` on auth screen title).
- **Title** (`800`, `1.35rem`, `1.2` line-height, `-0.02em` tracking): Brand wordmarks (`1.25rem–1.5rem`), Expo Ticket and Today's Expo ledger headers (`1.25rem–1.35rem`), and specimen dish names.
- **Body** (`400–700`, `1rem` base / `0.86rem–0.96rem` UI, `1.55` line-height): Lead copy (`48ch–58ch` max width), panel headers (`0.96rem`, weight `700`), meal names, and form inputs.
- **Label** (`700`, `0.72rem–0.78rem`, `0.05em` uppercase tracking): Course stamps (`BREAKFAST`, `LUNCH`, `DINNER`, `SNACK`), status pills (`ON TARGET`), switcher captions, and table/chart tags in `JetBrains Mono`.

### Named Rules
**The Tabular Ledger Rule.** Every nutrition value, serving weight, streak count, water volume, and chart tag uses `JetBrains Mono` with `tabular-nums` so numbers never jitter when switching plates or logging meals.

## Layout

NutriTrac divides into two responsive spatial architectures sharing the same token foundation:

- **Marketing & Auth Entry (`index.html`):** Sticky `64px` top navigation bar with `clamp(1rem, 4vw, 3.5rem)` horizontal padding. Above the fold, the hero renders an asymmetric `1.06fr / 0.94fr` two-column grid (`min-height: clamp(600px, calc(100vh - 64px), 840px)`) separating stone-paper copy (`3.25rem 3rem` padding) from the dark kitchen-slate interactive ticket (`3rem 2.75rem`). Below-fold sections use `4.5rem 2.5rem` padding inside a `1160px` centered container. At `<=960px`, grids collapse to single-column, top nav links hide, and section padding tightens to `3rem 1.25rem`; at `<=560px`, hero display size scales to `2rem`, hydration glasses wrap from 8 columns to 4, and name/ticket grids stack.
- **Tracker Workspace (`app.html`):** Full-viewport `100vh` flex shell with a `62px` sticky workspace topbar and scrollable main pane (`max-width: 920px` centered tab views). Below `900px`, navigation pins to the bottom edge as a 5-tab mobile bar (`Today`, `History`, `Stats`, `Scanner`, `Profile`) with safe-area bottom padding and a two-button mobile quick-action bar above content. At `>=900px`, navigation shifts into a `224px` left sidebar rail housing the `+ Log Meal` primary button and user streak footer, while modals shift from bottom sheets to centered dialogs. Macro hairline strips collapse from 3–4 columns to 2 columns or 1 column at `<=780px`.

### Named Rules
**The Hairline Partition Rule.** Dense macro readouts, 7-day summaries, and ledger lists split cells using `1px solid` hairline borders inside a single card rather than spawning nested card boxes.

## Elevation & Depth

NutriTrac is **flat by default**. Surfaces establish hierarchy through background contrast (Stone Paper vs. Brushed Stone vs. Pure Card) and `1px` or `1.5px` borders rather than elevation shadows. Only two elements carry drop shadows: the landing Kitchen Expo Ticket floating inside the dark slate panel, and transient overlays (toasts and modal sheets).

### Shadow Vocabulary
- **Expo Ticket Shadow** (`box-shadow: 0 22px 48px rgba(0, 0, 0, 0.28)` light / `0 22px 48px rgba(0, 0, 0, 0.55)` dark): Grounds the interactive sample ticket card on the dark hero slate.
- **Overlay Float Shadow** (`box-shadow: 0 18px 42px rgba(22, 25, 23, 0.14)` light / `0 20px 46px rgba(0, 0, 0, 0.45)` dark): Lifts toast pills and modal sheets above the workspace canvas.

### Named Rules
**The Flat-By-Default Rule.** Workspace panels, meal rows, scanner cards, and auth forms carry zero resting `box-shadow`; state changes signal through border darkening, background shifts, or `1px` active press displacement.

## Shapes

Form language is crisp and architectural with three restrained corner radii plus full pills:
- **Small (`8px`):** Standard buttons, inputs, icon buttons, water glass tiles, and tab track containers.
- **Medium (`12px`):** Workspace panels, meal log rows, dashed empty-state containers, specimen card, inset ticket budget box, and large primary/outline CTAs.
- **Large (`16px`):** Signature Expo Ticket, hydration preview card, authentication card, and desktop modal sheets (top corners only `16px 16px 0 0` on mobile bottom sheets).
- **Pill (`999px`):** Course stamps, filter and dish-switcher chips, status badges, header avatar chip, and toast notifications.
- **Brand Mark & Dashed Dividers:** The brand square (`11px–12px`, `3px` radius) and `1.5px dashed` ticket/ledger headers act as recurring receipt signatures.

## Components

Components balance quiet hairline structure with brisk `0.16s–0.22s` (`cubic-bezier(0.16, 1, 0.3, 1)`) feedback and explicit keyboard focus rings (`2px solid` primary accent with `2px` offset).

### Buttons
- **Shape:** Gently rounded rectangle (`8px` default; `12px` on large CTAs).
- **Primary:** Roasted Terracotta (`#9E300E`, dark `#C4461F`) fill and `#FFFFFF` text, `0.56rem 1.05rem` padding (`0.9rem 1.55rem` on large CTAs).
- **Hover / Focus:** Shifts to deep terracotta (`#83260A`, dark `#D65128`); active press shifts `1px` downward; keyboard focus displays a `2px` accent outline.
- **Outline / Utility / Icon:** Transparent outline buttons with `1px` strong borders, brushed-stone theme toggles, `32px × 32px` square icon action buttons (Crimson Over hover for delete), and full-width `1.5px`-bordered Google auth buttons.

### Chips
- **Style:** Pill-shaped (`999px`) status stamps and selectable filters. Course stamps pair `JetBrains Mono` uppercase text (`0.72rem`, `700`) with course-tinted fills and `28%`-opacity matching borders (`BREAKFAST` amber, `LUNCH` green, `DINNER` blue, `SNACK` terracotta).
- **State:** Filter and specimen pills rest on white/paper surfaces with `1px` borders; active pills flip to high-contrast Kitchen Slate (`#161917`) with Stone Paper text (Warm Chalk on Slate Void in dark mode). Hero dish-switcher pills sit dark-on-dark (`#202522`) and flip to Stone Paper when selected.

### Cards / Containers
- **Corner Style:** Medium (`12px`) for workspace panels, meal rows, specimen cards, and empty-state boxes; Large (`16px`) for the Expo Ticket, hydration preview, and authentication card.
- **Background:** Pure Card (`#FFFFFF` light / `#1E221F` dark) over Stone Paper / Slate Void canvas.
- **Shadow Strategy:** Flat (`none`), except Expo Ticket shadow and modal float shadow.
- **Border:** `1px solid` hairline borders on workspace panels; `1.5px solid` strong borders on specimen and auth cards; `1px dashed` strong borders on empty-state boxes.
- **Internal Padding:** `1.2rem` on workspace panels, `1.55rem` on Expo Tickets, `0.95rem 1.1rem` on meal rows.

### Inputs / Fields
- **Style:** Stone Paper / Slate Void fill with `8px` radius; `1.5px solid` borders and `0.76rem 0.95rem` padding on auth inputs, `1px solid` borders and `0.58rem 0.75rem` on workspace controls and search filters. The scanner drop zone uses a `4 / 3` aspect ratio with `1.5px dashed` borders until media loads (`solid` border).
- **Focus:** Border shifts to primary accent (`#9E300E` light / `#E6764E` dark).
- **Error:** Invalid fields shift border to Crimson Over, paired with tinted validation banners (or Herb Green confirmation banners for password-reset feedback).

### Navigation
- **Landing Top Rail:** Sticky `64px` bar on Stone Paper / Slate Void with `1px solid` strong bottom hairline, brand mark left, 3 text links (`0.88rem`, `600`) center, theme toggle and auth CTAs right.
- **Workspace Navigation:** `62px` topbar on Brushed Stone / Slate Alt with brand link, `1px × 20px` divider, contextual greeting/title, theme toggle, and `34px` pill avatar chip. Below `900px`, navigation pins to bottom with 5 vertical icon-over-label tabs (`0.75rem`). At `>=900px`, it expands into a `224px` left rail with horizontal icon+label rows (`0.88rem`), Terracotta Soft active highlight, `+ Log Meal` button, and streak footer.

### Kitchen Expo Ticket & Calorie Ring (Signature)
- **Expo Ticket & Today's Expo:** Pairs a `1.5px dashed` bottom-bordered header and uppercase mono status pill with a circular SVG calorie ring (`72px` compact on landing, `122px` in workspace) and a 3-column hairline macro strip (`Protein` Cobalt Water, `Carbs` Saffron Amber, `Fat` Roasted Terracotta), followed by stamped meal rows and `38px × 38px` 250ml hydration tiles.

## Do's and Don'ts

### Do:
- **Do** use `JetBrains Mono` with `tabular-nums` for every calorie, macro, water volume, timestamp, and streak value.
- **Do** enforce the Thermal Budget Rule (Herb Green `<85%`, Saffron Amber `85%–100%`, Crimson Over `>100%`) across calorie rings and remaining/over badges.
- **Do** preserve both light (`#F4F5F2`) and dark (`#131514`) token sets via CSS custom properties so components adapt cleanly across light and dark themes.
- **Do** separate dense macro metrics and 7-day summaries with `1px` hairline partitions instead of nested card boxes.
- **Do** keep the informational/approximate medical disclaimer visible for AI nutrition estimates and BMI calculations.
- **Do** include reduced-motion support and inline SVG icons (`16px–24px`) rather than text glyphs.

### Don't:
- **Don't** introduce purple gradients, floating decorative blur orbs, neon glows, or frosted glassmorphism overlays.
- **Don't** display fabricated user counts, meal totals, star ratings, or unverified customer testimonials.
- **Don't** apply drop shadows to standard workspace panels, meal rows, or auth cards; reserve shadows for the landing Expo Ticket and floating toast or modal layers.
- **Don't** mix legacy "Nourish" branding or invent extra accent colors outside Terracotta, Herb Green, Saffron Amber, and Cobalt Water.
- **Don't** replace semantic SVG icons with raw Unicode or emoji glyphs in navigation, water droplets, or course stamps.
