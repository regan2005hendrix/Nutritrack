---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["app.html"]
---

# Surface Brief: NutriTrac (`index.html` & `app.html`)

## Scope & Visitor Mode
- `index.html`: **Persuade** (Landing page + Sign In / Create Account entry)
- `app.html`: **Operate** (Daily nutrition tracker workspace: Today, History, Stats, AI Food Scanner, Profile)

## Audience & Job
Everyday users wanting fast, low-friction daily meal, macro, and water tracking paired with photo-based AI food & ingredient breakdown.

## Constraints
- Static HTML/CSS/JS deployed on GitHub Pages (`nutritrac.in`), preserving Firebase Auth + Firestore (`users/{uid}`) and Anthropic Vision AI scanning.
- Clean multi-file structure (`index.html`, `app.html`, `styles.css`, `firebase-init.js`) replacing the `APP_B64` iframe.
- No fabricated user counts, ratings, or testimonials. Preserve medical/AI nutrition disclaimer.
- Support both Light and Dark themes.

## Direction contract

THESIS: Treat daily nutrition like a warm kitchen expo rail—honest bond paper, matte kitchen slate, stamped course tags, and crisp tabular numbers—refusing purple-gradient AI wellness templates, floating orb backdrops, and fabricated social proof.

OWN-WORLD: Light mode pairs crisp stone-white ticket paper (`#F4F5F2`) and brushed stone panels (`#EAECE7`) with deep slate ink (`#161917`), roasted terracotta (`#9E300E`), herb green (`#1E6B40`), and saffron (`#8F5205`). Dark mode shifts to matte kitchen slate (`#131514` / `#191C1A`) with warm chalk ink (`#F4F0E8`) and sunlit terracotta/herb accents. Typography pairs `Bricolage Grotesque` (landing display) with `Manrope` (UI/body) and `JetBrains Mono` (strictly for numeric nutrition data and timestamps in `tabular-nums`).

STORY: A first-time visitor immediately understands NutriTrac's photo-to-ledger workflow by toggling real sample meal plates on the live Kitchen Expo Ticket in the first viewport, then signs in or creates an account in seconds to enter the workspace.

FIRST VIEWPORT: Clean 64px top rail (`NutriTrac` wordmark, section anchors, theme toggle, `Sign In`, `Start Free`). Below, an asymmetric split: left column holds the display headline, single concise lead paragraph, primary/secondary account actions, and a hairline workflow strip; right column mounts a live interactive Kitchen Expo Ticket on dark slate where visitors switch sample dishes (Masala Dosa, Grilled Salmon Bowl, Avocado Toast) to watch remaining kcal, macro bars, and ingredient stamps update in place.

FORM: Candidate 3 — Bistro Expo Ticket & Kitchen Slate (raised with tabular macro alignment from Teletext, thermal calorie-budget threshold coloring from Accretion Disk, and stamped course classifications from TDR), seed:1e0aac1548096836.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
