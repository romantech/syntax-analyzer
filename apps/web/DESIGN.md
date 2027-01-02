---
name: Syntax Analyzer
description: Precision English syntax parser and interactive grammar tree editor built on a dark-first tonal blueprint system.
colors:
  teal-signal: "#5eead4"
  teal-action-light: "#0d8b80"
  showcase-gold: "#facc15"
  syntax-token: "#f87171"
  syntax-token-group: "#60a5fa"
  syntax-phrase: "#c084fc"
  syntax-clause: "#2dd4bf"
  obsidian-canvas: "#111111"
  charcoal-panel: "#18181b"
  graphite-overlay: "#242427"
  slate-muted: "#27272a"
  pewter-control: "#2f2f33"
  iron-tag-button: "#36363a"
  hairline-dark: "#363739"
  ink-primary-dark: "#fafafa"
  ink-muted-dark: "#a1a1aa"
  paper-canvas: "#ffffff"
  ink-primary-light: "#09090b"
typography:
  display:
    fontFamily: "\"Pretendard Variable\", system-ui, \"Apple SD Gothic Neo\", \"Malgun Gothic\", sans-serif"
    fontSize: "4.5rem"
    fontWeight: 800
    lineHeight: 1
  headline:
    fontFamily: "\"Pretendard Variable\", system-ui, \"Apple SD Gothic Neo\", \"Malgun Gothic\", sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "\"Pretendard Variable\", system-ui, \"Apple SD Gothic Neo\", \"Malgun Gothic\", sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "\"Pretendard Variable\", system-ui, \"Apple SD Gothic Neo\", \"Malgun Gothic\", sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "\"Pretendard Variable\", system-ui, \"Apple SD Gothic Neo\", \"Malgun Gothic\", sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.25
  caption:
    fontFamily: "\"Pretendard Variable\", system-ui, \"Apple SD Gothic Neo\", \"Malgun Gothic\", sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  xs: "2px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "32px"
  2xl: "48px"
components:
  button-primary:
    backgroundColor: "{colors.teal-signal}"
    textColor: "{colors.obsidian-canvas}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 24px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.syntax-clause}"
    textColor: "{colors.obsidian-canvas}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink-primary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 16px"
    height: "44px"
  button-tag-picker:
    backgroundColor: "{colors.iron-tag-button}"
    textColor: "{colors.ink-primary-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "32px"
  input-sentence:
    backgroundColor: "{colors.charcoal-panel}"
    textColor: "{colors.ink-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "12px 16px 44px 16px"
  nav-pill-active:
    backgroundColor: "{colors.slate-muted}"
    textColor: "{colors.ink-primary-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    height: "40px"
  card-surface:
    backgroundColor: "{colors.charcoal-panel}"
    textColor: "{colors.ink-primary-dark}"
    rounded: "{rounded.sm}"
    padding: "16px"
  constituent-pill-clause:
    backgroundColor: "{colors.obsidian-canvas}"
    textColor: "{colors.syntax-clause}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "4px 7px"
    height: "32px"
---

# Design System: Syntax Analyzer

## Overview

**Creative North Star: "The Linguistic Blueprint"**

Syntax Analyzer treats English sentence structure like an architectural blueprint rather than a decorative textbook. Deep charcoal surfaces recede quietly so that four color-coded grammatical tiers—tokens, token-groups, phrases, and clauses—stand out with immediate figure-ground clarity through crisp dashed U-brackets and compact tinted pills.

Every visual decision serves comprehension and direct manipulation during focused reading study. Tonal surface stepping and fine structural borders replace heavy drop shadows, neon glows, and marketing clutter, keeping the learner's eye anchored on word relationships, nested hierarchy, and editable grammar tags across both dark (default) and light modes.

**Key Characteristics:**
- Dark-first obsidian and charcoal tonal canvas (`#111111` to `#36363a`) with full light-mode parity (`#ffffff` canvas, `#09090b` ink)
- Single brand teal accent (`#5eead4` dark / `#0d8b80` light) reserved for active indicators, focus state cues, and primary actions
- Strict four-color grammatical hierarchy (`token` red, `token-group` blue, `phrase` purple, `clause` teal) kept visually unobstructed
- Flat layered surfaces separated by tonal steps and crisp borders rather than ambient shadows
- Touch-adaptive precision: 32px desktop constituent labels automatically expand to 44px hit targets on mobile and coarse-pointer screens

## Colors

A disciplined charcoal-and-teal palette designed to stay neutral behind the four grammatical tier colors.

### Primary
- **Teal Signal** (`#5eead4`, dark `teal.300` / light `#0d9488` `teal.600`): Primary brand accent for active tab underlines, checked switches, selected tag outlines, dark-mode primary submit buttons, and showcase gradient origins.
- **Teal Action Light** (`#0d8b80`, `color-mix(in srgb, teal.600 70%, teal.700)`): Light-mode primary CTA fill, border, and solid surface token calibrated for crisp white-text contrast.
- **Showcase Gold** (`#facc15`, dark `yellow.400`): Terminal highlight stop exclusively for landing showcase gradient headings (`textStyle="showcaseGradient"`).

### Secondary (Grammatical Hierarchy)
- **Syntax Token Red** (`#f87171` dark `red.400` / `#b91c1c` light `red.700`): Single-word grammatical tags (`s`, `v`, `o`, `adj`, `prep`, etc.).
- **Syntax Group Blue** (`#60a5fa` dark `blue.400` / `#2563eb` light `blue.600`): Multi-word token-group roles spanning several words (e.g., multi-word subject or verb phrase acting as a single role).
- **Syntax Phrase Purple** (`#c084fc` dark `purple.400` / `#9333ea` light `purple.600`): Phrase-level constituents (`n.phr`, `prp.phr`, `v.phr`, `inf.phr`, `pt.phr`, etc.).
- **Syntax Clause Teal** (`#2dd4bf` dark `teal.400` / `#0f766e` light `teal.700`): Clause-level constituents (`rel.cl`, `n.cl`, `adv.cl`, `dep.cl`, `ind.cl`, etc.).

### Neutral
- **Obsidian Canvas** (`#111111`, dark `gray.950`): Base page background in dark mode and PWA `theme-color`.
- **Charcoal Panel** (`#18181b`, dark `gray.900`): Secondary panels, subtle input wells, and subtle cards (`bg.panel`, `bg.subtle`).
- **Graphite Overlay** (`#242427`, dark `bg.overlayPanel`): Elevated popovers, dialogs, and floating tool trays.
- **Slate Muted** (`#27272a`, dark `gray.800`): Muted controls, hover fills in dark navigation, and active pill track (`bg.muted`).
- **Pewter Control** (`#2f2f33`, dark `bg.overlayButton`): Interactive buttons placed inside overlay surfaces.
- **Iron Tag Button** (`#36363a`, dark `bg.tagPickerButton`): Unselected tag picker buttons inside overlay drawers.
- **Hairline Dark** (`#363739`, dark `border`): Structural dividers, accordion separators, and dark surface button borders.
- **Primary Ink Dark / Light** (`#fafafa` dark / `#09090b` light) & **Muted Ink Dark** (`#a1a1aa`): Primary body text and secondary metadata/placeholder text.
- **Paper Canvas** (`#ffffff`): Base page background in light mode.

### Named Rules
- **The Four-Tier Grammar Signal Rule.** Reserve red, blue, purple, and teal constituent hues strictly for the four grammatical levels (`token`, `token-group`, `phrase`, `clause`); never introduce decorative chromatic badges or competing highlights inside the editor canvas.
- **The Quiet Chrome Rule.** Keep navigation, toolbars, cards, and inputs neutral charcoal or white with at most one teal primary action per view so the syntax diagram remains the single chromatic focal point.
- **The Tinted Glass Pill Rule.** Constituent label surfaces always derive from `currentColor` (`8%` fill in light mode, `10%` in dark mode, `22%` border opacity) so each bracket and its pill remain optically fused in both themes.

## Typography

**Display / Body / Label Fonts:** `"Pretendard Variable", system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif` (default `ko`/`en`, and brand wordmark), switching automatically to `"Pretendard JP Variable", "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", system-ui, sans-serif` for `:lang(ja)` and `"Noto Sans SC", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif` for `:lang(zh-Hans)`. One clean neo-grotesque family across all four locales keeps English sentences and localized grammar annotations visually unified.

### Hierarchy
- **Display** (ExtraBold `800`, `4xl`–`7xl` up to `4.5rem`, line-height `1`–`1.2`, uppercase): Hero brand wordmark (`SYNTAX\nANALYZER`) on the landing showcase only.
- **Headline** (Bold `700`, `1.75rem`–`2.25rem`, line-height `1.2`–`1.33`): Showcase section headings with `showcaseGradient` and top-level view headings.
- **Title** (SemiBold `600`, `1.0625rem`–`1.25rem`, line-height `1.5`): Sub-section headers, dialog headers, and hero supporting copy.
- **Body** (Regular `400`, `1rem` base / `1.125rem` sentence input, line-height `1.5`): English sentences under analysis, grammar commentary, accordion descriptions, and form controls.
- **Label** (SemiBold `600` / Medium `500` abbreviated, `0.875rem`, line-height `1.25`, `word-break: keep-all` in Korean): Constituent tag pills, buttons (`line-height: 1.2`), navigation links, and tag picker chips.
- **Caption** (Regular `400`, `0.75rem`, line-height `1.5`, `tabular-nums` for counters): Character counters (`0 / MAX`), timestamps (`DateChip`), and helper hints.

## Layout

- **Max container width:** `8xl` (`90rem` / `1440px`) centered with `16px` horizontal padding (`px: 4`), respecting mobile safe-area insets (`env(safe-area-inset-left/right/top/bottom)`).
- **Breakpoints:** Custom desktop breakpoint `lg: 62em` (`992px`), paired with `(max-width: 61.99em), (pointer: coarse)` to switch the editor from desktop pointer mode into mobile tap-selection mode.
- **Primary page structures:**
  - **Home (`/`):** Five full-height sections with proximity snapping and a visible scrollbar. The hero links directly to the localized analyzer. Alternate text (400px maximum) and previews (540px maximum) with a 48px desktop gap. Reserve space for each stationary 44px next button above the bottom safe area. Each button describes its destination and moves focus to that heading. Going back to the most recent home entry restores scroll position and keyboard focus on the link. Reduced motion disables snapping, smooth scrolling and particles.
  - **Analyzer (`/analyzer`):** Desktop 2-column grid (`minmax(0, 11fr) minmax(0, 9fr)`) placing the primary sentence composer (`h1`, a ghost generator trigger on the left and save/analyze actions on the right, with a collapsible bordered generator panel below on `bg.subtle`) on the left and the supporting quota card (`RemainingCounts`) + sentence list (`h2`) rail on the right; mobile stacks counter → composer → sentence list.
  - **Editor (`/editor`):** Desktop 2-column grid (`minmax(0, 1fr) min(25rem, 44%)`, `gap: 20px`) separating the left syntax tree + AI explanation canvas from the right control panel (up to `25rem`) and sentence list; mobile collapses into a single column with sticky top display controls and bottom tap-selection controls. The toolbar scrolls internally when its content exceeds half the viewport height. At narrow widths, use the short clear-selection label and keep the full accessible name.
- **Spacing rhythm:** 4px base grid (`4`, `8`, `12`, `16`, `20`, `32`, `48px`); vertical nesting step per constituent level is `2.2rem` desktop (`2.75rem` on touch/mobile).

### Showcase previews
- `LazyImage` reserves the aspect ratio, fits the entire image inside the frame and shows a localized error if loading fails. Keep the example caption and action accessible independently of the image. Use the dark app canvas in both themes so the screenshots retain their original colors.
- Keep lossless WebP captures under `src/assets/showcase/{analysis,editor,generator}-{locale}.webp`. When updating the UI, capture the relevant panel from the mock server in all four languages. Use the sample “The idea that she proposed was innovative.” for the composer and editor with translation open, and the generator with three results. Exclude developer tools and personal data.

## Elevation & Depth

Syntax Analyzer uses a **flat tonal hierarchy** rather than layered drop shadows. Surfaces step upward in lightness in dark mode (`#111111` canvas → `#18181b` panel/input → `#242427` overlay → `#2f2f33` overlay button → `#36363a` tag picker button) and rely on `1px` structural borders (`#363739` dark / default Chakra subtle border light) for edge definition.

**Shadow Vocabulary:**
- **Header Frosted Bar:** Flat `1px` bottom structural divider (`borderBottomWidth: 1px`, `borderColor: border`) paired with `backdrop-filter: blur(10px)` and `bg/80` (`zIndex: banner`, `position: sticky` across all routes)—no inset or ambient drop shadow.
- **Floating Overlays (`sm`):** `0 1px 2px 0 rgba(0, 0, 0, 0.05)` paired with `bg.overlayPanel` (`#242427` dark / `#ffffff` light), `1px` `border`, and `6px` (`md`) corners across dialogs, menus, popovers, tooltips, toasts, and floating consent banners.
- **Switch Thumb & Cards:** Explicitly flat (`box-shadow: none` on switch thumbs; outline or tonal fill on cards).

### Named Rules
- **The Tonal Step Rule.** Differentiate nested containers by stepping one background token level (`bg` → `bg.subtle` → `bg.overlayPanel` → `bg.overlayButton`) or adding a `1px` border—never by stacking heavy ambient shadows or colored glow halos.

## Shapes

- **Corner radius scale:** Micro `2px` for compact uppercase badges; standard `6px` (`md`) for buttons, inputs, textareas, and cards; `8px` (`0.5rem`) for constituent tag pill containers (`6px` / `0.375rem` inner interactive label segments); `12px` (`xl`) for navigation links and the sliding `ElasticIndicator` pill; `full` (`9999px`) for scrollbar thumbs and toggle switches.
- **Connector geometry:** Multi-word syntax groups use `2px dashed currentColor` left, right, and bottom borders (`10px` top inset) that share common edges (`inset-inline: -1px`) between adjacent groups, switching to crisp aligned repeating linear-gradient dashes on coarse/mobile viewports.

## Components

### Buttons
Crisp rectangular controls with `6px` corners, `semibold` text at `1.2` line-height, and generous `44px` touch height for primary and mobile actions.
- **Primary (`solid` `teal`):** Dark mode uses `teal.accent` (`#5eead4`) fill with `teal.950` dark text (hover `teal.400`); light mode uses `teal.action` (`#0d8b80`) fill with white text. Used for main actions and non-destructive dialog/popover confirmations. Disabled at `0.4` opacity.
- **Destructive (`solid` `red`):** Uses `red.600` (`#dc2626`) fill with white text (hover `red.700`) for destructive confirmations (`ConfirmModal` / `ConfirmPopover` with `destructive`, e.g., delete or reset).
- **Secondary (`outline` / `surface` / `subtle`):** Neutral border (`colorPalette.border` or `#363739` dark surface shadow-border), transparent or surface fill (`bg.overlayButton` for subtle cancel buttons inside overlays), `colorPalette.muted` active state.
- **Tag Picker Button (`subtle` / `outline`):** `size="sm"` (`32px` desktop, `44px` mobile/sheet). Unselected uses neutral subtle fill (`#36363a` in picker overlays); selected toggles `aria-pressed="true"` with `teal` outline.

### Navigation & Elastic Indicator
Sticky top `<header>` bar (`backdrop-filter: blur(10px)`, `bg/80`, `1px` bottom `border`, `zIndex: banner`) preceded by a focus-visible skip-to-content link (`#main-content`), pairing a compact `md+` teal app icon (`icon-192.png`, `28px`) and uppercase brand wordmark (Pretendard ExtraBold, `0.875rem`, `0.025em` tracking) with a `<nav>` pill bar and uniform `IconButton` utility controls (`44px` below `lg`, `40px` on `lg+`, grouped with a `1px` vertical divider and shared `<Tooltip>` labels). Below `md`, show only the decorative app icon (`28px`, `4px` left margin, `8px` gap to Home) before Home when at least `8px` remains between navigation and actions. Hide the icon first when space is tight.
- Links use `12px` (`xl`) radius, `semibold` weight, `fg.muted` inactive and `fg` active (`aria-current="page"`).
- `ElasticIndicator` tracks the active link using GPU-composited `transform` keyframes along asymmetric `250ms` leading (`cubic-bezier(0.2, 0.7, 0.35, 1)`) and trailing (`cubic-bezier(0.26, 0.48, 0.4, 1)`) curves over `gray.muted` (pill) or `teal.accent` (`2px` underline), disabled under `prefers-reduced-motion`.

### Overlays, Checkboxes & Notifications
Centralized in `apps/web/src/theme.ts` slot recipes (`checkbox`, `dialog`, `drawer`, `menu`, `popover`, `tooltip`, `toast`) with `_motionReduce: { animation: 'none' }` / `transition: 'none'` and root `<MotionConfig reducedMotion="user">`.
- **Overlays (`Dialog`, `Menu`, `Popover`, `Tooltip`):** Share `bg.overlayPanel`, `1px` `border`, `6px` (`md`) radius, and subtle `sm` shadow; menus use `cursor: pointer` and `teal.accent` radio indicators; confirmation popovers render header/footer as `div` elements to avoid leaking top-level ARIA landmarks.
- **Editor drawers and switches:** Tag selection, sentence lists and image export open on `bg.overlayPanel` with rounded top corners and bottom safe-area padding. Drawers and dialogs skip entrance and exit animations under reduced motion. Medium switch tracks use `2.125rem` so the thumb stays inside the track as text scales.
- **Editor focus:** Choosing a grammar tag by keyboard moves focus to the first word. Arrow keys navigate and Enter marks the endpoints. Escape clears a pending selection or dismisses tag help. With a word focused and no range, Escape exits tagging. On touch screens, the picker groups tags into three tabs. Done or choosing the same tag again exits tagging and restores descriptions and PNG export. ConfirmPopover returns focus to the action group when its trigger becomes disabled after save or reset.
- **Checkboxes (`checkbox`):** Unchecked borders use `gray.500` (light) / `gray.400` (dark) for ≥3:1 WCAG 1.4.11 non-text contrast; checked state uses `teal.solid` / `teal.contrast` (`teal.accent` / `teal.950` in dark mode).
- **Notifications (`AppToaster`):** Top-end docked below `<header>` on `bg.overlayPanel` with `1px` semantic border and icon (`teal` success / `red` error), inline centered close button (`44px` mobile hit target), localized region label, and `6s` default error duration (`3s` success), keeping mobile editor toolbars, desktop headings, and modal footers unobstructed; modal save failures render inline via `role="alert"`.
- **Banners (`LanguageSuggestionBanner`, `SharingBanner`):** Both dock directly below `<header>` (`bg.overlayPanel`, `1px` bottom `border`); language suggestion keeps `44px` mobile switch and close hit targets, and the consent banner renders as a single horizontal bar on `md+` and a compact `maxH: 34dvh` strip on `fitViewport` mobile screens without overlapping primary controls.
- **Browser Chrome Sync:** `meta[name="theme-color"]` dynamically syncs between `#111111` (dark) and `#ffffff` (light) on boot and theme toggle.

### Inputs & Sentence Composer
Clean neutral input surfaces designed to frame English text cleanly without competing chrome.
- `Textarea` and `Input` share `_placeholder: { color: 'fg.muted', opacity: 1 }` for ≥4.5:1 WCAG AA contrast in both light and dark modes; `fg.error` resolves to `red.700` (light) / `red.400` (dark) for ≥4.5:1 error legibility across `bg` and `bg.subtle`.
- `Textarea` uses `bg.subtle` (`#18181b` dark), `6px` radius, `minH: 8rem`, non-resizable, `px: 16px`, `pt: 12px`, `pb: 44px` to reserve space for the bottom-start clear action and bottom-right `tabular-nums` character counter (`fg.muted`, turning `fg.error` over limit), plus `Cmd/Ctrl + Enter` submission (IME-safe).
- Outline inputs transition border to `--focus-color` on focus and `--error-color` when invalid; `:focus-visible` outlines use `2px solid` with `2px` offset.

### Cards, Accordions & Tabs
Flat, border-anchored containers built on Chakra UI v3 slot recipes.
- **Card:** `6px` (`md`) radius with `outline` (`bg`) or `subtle` (`bg.subtle`) fill.
- **Accordion (Tag List):** Hairline top/bottom borders (`1px`), flush `0` radius triggers with subtle `blackAlpha.50` / `whiteAlpha.50` hover tint and `16px` horizontal padding.
- **Tabs (`line`):** `2px` bottom rail with `teal.accent` active indicator offset `-2px`.

### Signature Component: Hierarchical Syntax Constituent Bracket & Pill
The defining visual primitive of Syntax Analyzer, rendering nested grammatical structure beneath English tokens.
- **Anatomy:** A `2px` dashed U-shaped connector (`token-group`) drops to the nesting level's baseline (`--constituent-height` per level), centered on a floating `constituent-labels` pill (`8px` radius, `8%` light or `10%` dark `currentColor` tint over `bg`, `22%` `currentColor` border).
- **Interactive states:** Expandable tags render a `14px` chevron rotating `180deg` over `160ms ease-out`; split disclosure pills allow separate tag-info and expand targets; `:focus-visible` draws `2px solid currentColor` inset `-2px`.
- **Responsive touch adaptation:** Below `62em` or on coarse pointers, pill hit areas scale from `32px` to `44px` (`--constituent-label-surface-inset: 8px`) and vertical level spacing expands to `2.75rem`.

## Do's and Don'ts

### Do:
- **Do** use the four semantic constituent colors (`red`, `blue`, `purple`, `teal`) strictly for `token`, `token-group`, `phrase`, and `clause` levels respectively.
- **Do** verify both dark (`html.dark`, default) and light (`html.light`) modes using Chakra UI semantic tokens (`bg`, `bg.subtle`, `bg.overlayPanel`, `fg`, `fg.muted`, `border`, `teal.accent`).
- **Do** maintain `44px` minimum hit targets on mobile and coarse-pointer interactive controls (header links, menu items, tag buttons, constituent disclosure pills).
- **Do** honor `prefers-reduced-motion` on every new transition, animation, or smooth scroll behavior.
- **Do** keep `word-break: keep-all` on Korean constituent pills and rely on locale-aware `--app-font-family` switching for `ja` and `zh-Hans`.
- **Do** use `tabular-nums` for dynamic counters such as sentence character counts and remaining analysis quotas.

### Don't:
- **Don't** add glowing shadows, heavy multi-layer drop shadows, or glassmorphism cards inside `/analyzer` or `/editor`—flat tonal steps and `1px` borders define depth.
- **Don't** apply `showcaseGradient` to operational UI controls, editor headers, or body text; reserve it exclusively for landing showcase headings.
- **Don't** hardcode raw hex backgrounds where Chakra semantic tokens exist, or break the dark/light token contract in `apps/web/src/theme.ts`.
- **Don't** introduce unrelated accent hues (pink, orange, neon green) that compete visually with the four grammatical constituent colors.
- **Don't** shrink mobile touch targets below `44px` or disable `:focus-visible` outlines.
