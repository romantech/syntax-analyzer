# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users:** Self-studying English learners preparing for reading comprehension or exams who need to break down complex English sentences, understand clause and phrase structure, and review saved analyses.

## Product Purpose

Syntax Analyzer helps English learners visually dissect sentence structure—subjects, verbs, objects, complements, phrases, and clauses—and directly edit or annotate the resulting syntax tree. Success means a learner can paste or generate a difficult English sentence, immediately grasp its hierarchical grammatical structure alongside translation, vocabulary, and pronunciation, refine tags as needed, and revisit or export the result as a PNG study artifact without friction.

## Positioning

Unlike general-purpose AI chatbots or translators that return flat text explanations, Syntax Analyzer combines AI-driven hierarchical syntax parsing with an interactive visual syntax tree editor, direct manual tag editing across 45 grammatical roles, and clean PNG export—accessible immediately with no login required under a free quota model.

## Operating Context

- **Live deployment:** `https://syntax-analyzer.romantech.net/` (installable PWA supporting desktop and mobile viewports, including notched mobile safe areas).
- **Primary surfaces and routes:**
  - `/` — Product introduction and feature showcase (Hero, Analyzer, Editor, Generator, FAQ).
  - `/analyzer` (and `/analyzer?generate=1`) — AI syntax analysis request form, topic-based random English sentence generator, and remaining usage quota visibility.
  - `/editor` (and `/editor/:source/:entry`) — Interactive syntax tree viewer/editor, detail tag expand/collapse, AI translation/vocabulary (IPA)/expression/grammar commentary, device TTS pronunciation playback, PNG image export, sample sentences, and saved analysis management.
- **Persistence & usage model:** Analyses are stored locally in the browser (`localStorage` key `userAnalysisList`). Sample sentences allow viewing translations and commentary without consuming quota; device speech synthesis also consumes no quota.

## Capabilities and Constraints

- **No-login free quota model:** Users analyze sentences immediately without creating an account, governed by daily and shared Redis-backed credit quotas (with automatic refund on recoverable analysis failure).
- **Strict hierarchical tagging rules:** Syntax tagging operates on a token-segment tree with two structural invariants that must always be preserved:
  1. No duplicate identical tags on the same token range.
  2. No partial cross-overlapping ranges (overlapping tags must strictly contain one another).
- **45-tag grammatical taxonomy:** Covers `token` (28 tags, rendered as `token-group` when spanning multiple words), `phrase` (8 tags), and `clause` (9 tags), documented in `docs/syntax-tags.md`.
- **Automatic input normalization:** Clear contractions are expanded (e.g., `I'll` → `I will`) and thousands commas in numbers are stripped (e.g., `6,500` → `6500`) prior to parsing.
- **4-language localization (i18n):** Supports Korean (`ko`, default unprefixed root), English (`en`), Simplified Chinese (`zh-Hans`), and Japanese (`ja`) with canonical locale routing and synchronized translation keys (`i18n:extract`, `i18n:types`, `i18n:check`).
- **Storage backward compatibility:** Any persistence changes must remain backward-compatible with existing `userAnalysisList` entries in `localStorage` and legacy bookmarked sample IDs (`LEGACY_SAMPLE_IDS`).
- **Licensing & distribution:** Open-source project under `AGPL-3.0-only` by Romantech.

## Brand Commitments

- **Product name:** Syntax Analyzer (Korean: 영어 구문 분석기), published by Romantech.
- **Assets on hand:** Favicons and PWA icons under `apps/web/public/` (`favicon-any.svg`, `favicon-48.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) and Lottie animations under `apps/web/src/assets/lottie/`.
- **Voice:** Clear, direct, instructional Korean-first terminology (with parallel `en`, `zh-Hans`, `ja` copy) grounded in standard English grammar education terminology.

## Evidence on Hand

- Product documentation and feature screenshots in `README.md`, `README.en.md`, `README.ja.md`, `README.zh-Hans.md`.
- Complete 45-tag reference and AI parsing examples in `docs/syntax-tags.md` (and localized variants).
- API integration and local mock mode scenarios (delay, error, quota exhaustion) in `docs/api-integration.md`.
- Real built-in sample analyses in the editor (`/editor`) accessible without quota consumption.
- **Not on hand (do not fabricate):** User testimonials, paid pricing tiers, institutional partnerships, or external accuracy benchmarks.

## Product Principles

1. **Zero-friction study entry:** Learners must be able to inspect samples, run an analysis, and edit tags immediately without sign-up walls or configuration overhead.
2. **Structural integrity over arbitrary markup:** The nested tree model (strict containment, no cross-overlap) is the core mental model; UI interactions must make valid hierarchy obvious and prevent invalid spans.
3. **Progressive grammatical detail:** Surface top-level sentence structure first and let learners expand or collapse nested detail tags selectively—both while reading and when exporting PNG snapshots.
4. **Multilingual parity:** UI copy, grammar tag labels, explanations, and routes treat Korean, English, Simplified Chinese, and Japanese as first-class experiences.

## Accessibility & Inclusion

- Supports `prefers-reduced-motion` (disables particle background and smooth-scroll / skeleton pulse animations when reduced motion is requested).
- Supports explicit dark (default) and light color modes persisted via `chakra-ui-color-mode` and visible `:focus-visible` keyboard focus outlines.
- Respects mobile viewport safe-area insets (`env(safe-area-inset-*)`) and locale-specific CJK/Latin typography fallbacks.
