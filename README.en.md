# English Syntax Analyzer and Editor

[한국어](README.md) · [English](README.en.md) · [简体中文](README.zh-Hans.md) · [日本語](README.ja.md)

![Syntax Analyzer](https://github.com/romantech/syntax-analyzer/assets/8604840/747803a5-7670-4c18-99b8-07c4245b5312)

Syntax Analyzer is a web app that automatically analyzes English sentence structure and lets you edit the results.

- [Open the app](https://syntax-analyzer.romantech.net/en)
- [API reference](apps/api/README.md)
- [Local development and API change guide](docs/api-integration.md)
- [Product analytics (PostHog) operations guide](docs/product-analytics.md)

## Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
  - [Frontend](#frontend)
  - [Backend](#backend)
- [How Analysis Data Is Generated](#how-analysis-data-is-generated)
- [How the Parser Works](#how-the-parser-works)
- [Tagging Rules](#tagging-rules)
- [Sentence Constituents](#sentence-constituents)
- [Screenshots](#screenshots)
- [License](#license)

## Features

- **Syntax analysis**: See how subjects, verbs, objects, and other sentence elements fit together in a diagram of phrases and clauses.
- **Translation and explanations**: Get a translation or a plain English paraphrase with notes on key words, expressions, and grammar. Key words include American English pronunciations in IPA. Reading translations and notes for sample sentences is free and uses no daily credits.
- **Syntax editing**: Add grammar tags to words, phrases, and clauses or edit the analysis.
- **Image export**: Save a PNG with tag details collapsed or expanded. If only some tags are expanded, you can also keep the current view.
- **Sentence generation**: Generate English sentences on a topic of your choice.

## Tech Stack

### Frontend

- **Framework** · React with TypeScript
- **UI Library** · Chakra UI
- **CSS Preprocessor** · SCSS
- **State Management** · Jotai / React Query
- **Form Handling** · React Hook Form / Yup
- **Animation** · Framer Motion / Lottie

### Backend

- **Framework** · Express with TypeScript
- **Database and Cache** · Redis (using ioredis)
- **Syntax Analysis** · OpenAI / LangChain

## How Analysis Data Is Generated

When the API receives an analysis request, it validates the input and reserves one analysis credit in Redis. It then validates the AI response and retries once if it cannot build a syntax tree from the response. If the analysis succeeds, the API returns the validated data. If it fails, the API refunds eligible reservations.

[Analysis request sequence diagram](README.md#분석-데이터-생성-흐름)

## How the Parser Works

> [!NOTE]
> For more accurate analysis, the app automatically adjusts certain expressions.
> - It expands contractions with an unambiguous meaning (e.g., `I'll` → `I will`).
> - It removes commas used as thousands separators (e.g., `6,500` → `6500`).

The parser splits the sentence into tokens and arranges child segments in a tree under the root segment. Each segment records its start and end token indices. To add a constituent, the parser searches for segments that cover its token range and creates or combines segments as needed.

1. If the range matches the current segment, add the constituent to that segment.
2. If the range is within the current segment, look for a child segment that contains it.
3. If there are no child segments, create a new segment.
4. If there are child segments but none contains the entire range, combine the child segments within that range into a new segment.

The diagram below shows how the segments for `Global warming is a significant issue` change as constituents are added at token ranges `3-6`, `5-6`, and `4-6`.

![How the parser adds and combines segments](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

## Tagging Rules

On desktop, choosing a tag with the keyboard moves focus to the first word. Use the left and right arrows to move. Press Enter on the first and last words of a range, or twice on one word. Esc clears the selection. On touch screens, clear the range and tap Done, or choose the same tag again to finish tagging. Saved sample edits last until you reload the current tab.

Constituents are generally tagged in whole words. Two rules preserve the sentence’s hierarchical structure.

- **No duplicate tags:** You cannot apply the same tag to the same range more than once.
- **No partial overlaps (crossing ranges):** If two tagged ranges overlap, one must fully contain the other.

For example, when `Global warming is a significant issue` already has the `S`, `V`, and `C` tags shown below, you cannot tag `warming is` or `is a significant`. You can tag a range such as `Global warming is` that fully contains both constituents.

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

Allowed: Global warming is / is a significant issue
Disallowed: warming is / is a / is a significant
```

## Sentence Constituents

See [Sentence Constituents](docs/syntax-tags.en.md) for the supported tags and notation conventions.

## Screenshots

### Home

![Home](https://github.com/romantech/syntax-analyzer/assets/8604840/b09f7777-e0c9-48aa-9ad4-5de85e8eb106)

### English Syntax Analysis Form

![English Syntax Analysis Form](https://github.com/romantech/syntax-analyzer/assets/8604840/1a2e169b-d4f8-4792-8816-be42cfb153f6)

### English Syntax Editor

![English Syntax Editor](https://github.com/romantech/syntax-analyzer/assets/8604840/5eb8336b-fdc1-4ed0-aa0b-a88a7e576a57)

### Random Sentence Generator

![Random Sentence Generator](https://github.com/romantech/syntax-analyzer/assets/8604840/114fb4e4-e29a-4f65-a8c7-b9d963b39dbf)

## License

[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE)
