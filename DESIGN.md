---
name: SARAS
description: Skill-Based Automated Revalida Assessment System
colors:
  primary: "#2A4AA8"
  primary-dark: "#1E3576"
  secondary: "#F5D000"
  success: "#0A6B0A"
  success-surface: "#BFF5D9"
  warning: "#B45309"
  warning-surface: "#FEF3C7"
  danger: "#D92D20"
  danger-surface: "#FEE2E2"
  accent-violet: "#6D28D9"
  surface: "#FFFFFF"
  background: "#F6F7FB"
  border: "#E4E7EE"
  text-primary: "#1D2433"
  text-muted: "#667085"
typography:
  display:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "clamp(1.75rem, 3vw, 2.25rem)"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.25
  title:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Public Sans, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.primary-dark}"
---

# Design System: SARAS

## Overview

**Creative North Star: "The Academic Crucible"**

SARAS embodies the rigor, clarity, and authority of higher educational assessment. As the official evaluative platform for Saint Michael College of Caraga's College of Computing and Information Sciences (SMCC CCIS), it bridges strict technical validation (code compilation, database schemas, financial spreadsheets, formatted documentation) with human pedagogical oversight.

The visual system rejects the superficial tropes of modern consumer web apps—card soup, floating glow balls, gratuitous gradients, and uppercase kicker eyebrows. Instead, it projects institutional gravity through balanced proportions, purposeful density, crisp structural grids, and meticulous typography.

**Key Characteristics:**
- **Authoritative & Scholarly:** Grounded in collegiate Navy and Royal Blue, accented by SMCC Gold, with high-contrast readable typography.
- **Evidence-First Hierarchy:** Primary screen real estate is dedicated to actionable technical artifacts (code diffs, test telemetry, rubric weights, submission files) rather than decorative filler.
- **Tactile State Feedback:** Clear affordances for interactive elements, deliberate focus indicators, and unmistakable status verification.

## Colors

The SARAS palette draws directly from the official SMCC insignia, balancing collegiate deep blues with functional semantic signals.

### Primary
- **Collegiate Royal Blue** (`#2A4AA8`): The signature brand anchor. Used for primary navigation states, active buttons, focus outlines, and primary links.
- **Deep Navy** (`#1E3576`): The structural backdrop. Exclusively anchors the persistent desktop sidebar, mobile navigation drawer, and high-emphasis institutional footers.

### Secondary
- **SMCC Gold / Yellow** (`#F5D000`): The historical accent. Applied strictly as an indicator, active nav pip, or high-contrast badge background.

### Tertiary / Semantic
- **Forest Green** (`#0A6B0A`) & **Mint** (`#BFF5D9`): Connotes verified passing grades, confirmed evaluations, and validated test cases.
- **Amber Gold** (`#B45309`) & **Warm Sand** (`#FEF3C7`): Identifies provisional AI assessments requiring faculty review and urgent timer countdowns.
- **Flame Red** (`#D92D20`) & **Soft Coral** (`#FEE2E2`): Flags syntax failures, unit test exceptions, and expired exam deadlines.

### Neutral
- **Deep Charcoal Text** (`#1D2433`): Primary high-contrast typography ensuring WCAG AAA legibility.
- **Subtle Slate** (`#667085`): Secondary descriptive text, metadata timestamps, and table headers.
- **Canvas Cool White** (`#F6F7FB`): Base page canvas providing soft contrast against pure white cards.
- **Card Surface** (`#FFFFFF`): Pure white interior card canvas.
- **Subtle Border** (`#E4E7EE`): Structural hairline divider for cards, table rows, and input perimeters.

### Named Rules
**The Gold Contrast Rule.** SMCC Gold (`#F5D000`) is never rendered as text over white or light surfaces. When `#F5D000` is used as a fill or pill badge, text must be Deep Charcoal (`#1D2433`).

**The Zero-Left-Border Rule.** Never use `border-l-4` or similar colored vertical stripes on alerts or cards. Semantic distinction is communicated through cohesive background tints and textual chips.

## Typography

**Display Font:** Public Sans (fallback: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif)  
**Body Font:** Public Sans  
**Code / Data Font:** JetBrains Mono (fallback: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)

**Character:** Clean, highly legible modernist grotesque pairing scholarly precision with digital legibility.

### Hierarchy
- **Display** (800 weight, 32px-36px, line-height 1.15): Primary login wordmarks and key landing headings.
- **Headline** (700 weight, 22px-24px, line-height 1.25): Major page titles and modal headings.
- **Title** (600 weight, 16px-18px, line-height 1.35): Card headings, section dividers, and table group titles.
- **Body** (400/500 weight, 14px-15px, line-height 1.5): Standard prose, instructions, and task descriptions.
- **Label / Caption** (600 weight, 11px-12px, line-height 1.4): Table column headers, badge tags, and timestamps.
- **Data / Code** (500/700 weight, 12px-14px, line-height 1.4, monospace): Exam codes, SQL queries, score figures, countdown clocks, and JSON payloads.

### Named Rules
**The Tabular Numerals Rule.** All numeric data (scores, confidence percentages, countdown clocks, student counts, timestamps) must use `font-variant-numeric: tabular-nums` to prevent layout shift and maintain alignment across rows.

**The No-Eyebrow Rule.** Headings carry their own weight. Do not stack decorative uppercase kicker tags directly above h1/h2 headings.

## Layout

SARAS uses an asymmetric 12-column institutional layout optimized for 1440px desktop workstations while smoothly adapting to mobile proctor tablets.

- **Persistent Desktop Sidebar:** Fixed 260px wide bar (`#1E3576`), providing immediate role-based navigation and identity seal.
- **Sticky Institutional Topbar:** 64px tall header with global search, role indicator, notification bell, and user avatar.
- **Fluid Main Canvas:** Padding of 24px (mobile 16px) with max-width content boundaries (1280px container) preventing excessive line lengths.
- **Zebra-Striped Sticky Tables:** Data-dense grids with subtle alternating row fills (`#F6F7FB`) and fixed headers for rapid scanning.

## Elevation & Depth

Surfaces are flat-by-default with delicate directional shadows:
- **Rest Surface:** Flat canvas with 1px border (`#E4E7EE`) and minimal ambient lift (`box-shadow: 0 1px 2px 0 rgba(16, 24, 40, 0.05)`).
- **Interactive Card Hover:** Subtle lift (`box-shadow: 0 4px 12px -2px rgba(16, 24, 40, 0.08)`).
- **Floating Modals & Drawers:** High-elevation protection (`box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)`).

### Named Rules
**The Soft-Shadow Rule.** Never apply hard 0-blur block drop shadows (`box-shadow: 4px 4px 0px`). Depth is achieved through refined blur radii and tonal contrast.

## Shapes

- **Base Radius:** 8px (`rounded-lg`) on buttons, cards, and modal dialogs.
- **Input Radius:** 10px-12px (`rounded-xl`) on form controls.
- **Status Pills:** Fully rounded (`rounded-full`) for status indicators and domain tags.
- **Borders:** Consistent 1px solid `#E4E7EE`.

## Components

### Buttons
- **Primary:** Royal Blue `#2A4AA8` background, white text, 8px radius, height 40px, bold font. Hover shifts to `#1E3576`.
- **Secondary:** White background, 1px border `#E4E7EE`, dark charcoal text `#1D2433`. Hover shifts to `#F6F7FB`.
- **Destructive:** Flame Red `#D92D20` with white text.

### Status Chips
- Canonical component `@/components/saras/StatusChip.tsx`.
- Fully rounded pills with 10px vertical padding, 2.5px horizontal padding, 11px bold text.
- Pairs a soft 10-15% opacity background fill with a high-contrast dark text and matching hairline border.

### Inputs & Fields
- 44px-52px height, crisp 1px border `#E4E7EE`, clean placeholder `#94A3B8`.
- Focus state activates `#2A4AA8` border with soft ring `rgba(42, 74, 168, 0.15)`.

## Do's and Don'ts

### Do:
- **Do** format every numerical score, countdown timer, and test metric with `.tabular-nums`.
- **Do** provide real Filipino student names, realistic BSIT course codes, and domain-authentic file names.
- **Do** give tables sticky headers and clear sortable or searchable controls.
- **Do** verify keyboard focus states with visible high-contrast focus rings.

### Don't:
- **Don't** generate 4 identical cards with an icon + label + number across the screen (the "card soup" AI slop).
- **Don't** place tiny uppercase eyebrow labels above headings.
- **Don't** add decorative blur-3xl colored balls or glassmorphism effects.
- **Don't** use gradient text under any circumstances.
- **Don't** render yellow text on white or light surfaces.
