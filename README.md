# 영어 구문 분석 / 편집기

[한국어](README.md) · [English](README.en.md) · [简体中文](README.zh-Hans.md) · [日本語](README.ja.md)

![og-image](https://github.com/romantech/syntax-analyzer/assets/8604840/747803a5-7670-4c18-99b8-07c4245b5312)

Syntax Analyzer는 영어 문장의 구문을 자동으로 분석하고 분석 결과를 직접 편집할 수 있는 웹 앱입니다.

- [앱 열기](https://syntax-analyzer.romantech.net/)
- [API 명세](apps/api/README.md)
- [로컬 개발 및 API 변경 가이드](docs/api-integration.md)
- [제품 분석 (PostHog) 운영 가이드](docs/product-analytics.md)

## 목차

- [주요 기능](#주요-기능)
- [사용 스택](#사용-스택)
  - [Frontend](#frontend)
  - [Backend](#backend)
- [분석 데이터 생성 흐름](#분석-데이터-생성-흐름)
- [구문 분석기 동작 방식](#구문-분석기-동작-방식)
- [태깅 제약 조건](#태깅-제약-조건)
- [문장 성분 목록](#문장-성분-목록)
- [스크린샷](#스크린샷)
- [라이선스](#라이선스)

## 주요 기능

- **구문 분석**: 주어, 동사, 목적어 등 문장 성분과 구·절의 구조를 시각적으로 보여줍니다.
- **번역·해설**: 문장을 번역하고 주요 단어의 뜻과 미국식 발음 기호(IPA), 표현과 핵심 문법을 함께 보여줍니다. 샘플 문장은 이용 횟수 차감 없이 번역과 해설을 볼 수 있습니다.
- **발음 듣기** 기능으로 문장 전체나 해설에 나온 단어를 들을 수 있습니다. 기기에 설치된 영어 음성을 사용합니다. 이용 횟수는 차감되지 않습니다.
- **구문 편집**: 단어, 구, 절에 문법 태그를 추가하거나 분석 결과를 수정할 수 있습니다.
- **이미지 저장**: 상세 태그를 접거나 펼쳐 PNG로 저장할 수 있습니다. 일부만 펼쳤다면 현재 상태로도 저장할 수 있습니다.
- **문장 생성**: 원하는 주제로 영어 예문을 생성할 수 있습니다.

## 사용 스택

### Frontend

- **Framework**: React with TypeScript
- **UI Library**: Chakra UI
- **CSS Preprocessor**: SCSS
- **State Management**: Jotai / React Query
- **Form Handling**: React Hook Form / Yup
- **Animation**: Framer Motion / Lottie

### Backend

- **Framework**: Express with TypeScript
- **Database & Cache**: Redis (using ioredis)
- **Syntax Analysis**: OpenAI / LangChain

## 분석 데이터 생성 흐름

분석 요청이 들어오면 입력값을 검증한 뒤 Redis에서 1회분 사용량을 예약합니다. 이어서 AI 응답을 검증해 구문 구조를 생성할 수 없으면 한 차례 재시도합니다. 분석에 성공하면 검증된 데이터를 반환하고, 실패하면 복구 가능한 예약 사용량을 되돌립니다.

```mermaid
sequenceDiagram
    participant C as Web client
    participant A as Express API
    participant R as Redis
    participant O as OpenAI

    C->>A: POST /analyzer
    A->>A: Validate input and identify the client
    alt Invalid input or client identity
        A-->>C: 400 Bad Request
    else Valid request
        A->>R: Reserve one credit across all three quotas
        R-->>A: Return reservation result
        alt Insufficient quota
            A-->>C: 400 Quota exhausted
        else Credit reserved
            A->>R: Read analysis prompts
            R-->>A: Return prompts
            A->>O: Request structured analysis
            O-->>A: Return analysis output
            A->>A: Validate output and build analysis data
            opt Tag ranges fail validation
                A->>O: Retry once with additional instructions
                O-->>A: Return revised output
                A->>A: Validate the revised output
            end
            alt Analysis succeeds
                A-->>C: 200 OK with analysis data
            else Analysis fails
                A->>R: Refund eligible quota reservations
                A-->>C: Return error when connected
            end
        end
    end
```

## 구문 분석기 동작 방식

> [!NOTE]
> 정확한 분석을 위해 일부 표현은 자동으로 변환됩니다.
> - 의미가 명확한 축약형은 풀어서 분석합니다. (예: `I'll` → `I will`)
> - 숫자의 천 단위 쉼표는 제거됩니다. (예: `6,500` → `6500`)

문장을 토큰으로 나누고, 루트 세그먼트 아래에 하위 세그먼트를 트리 구조로 배치합니다. 각 세그먼트는 시작과 끝 토큰 인덱스를 기록합니다. 문장 성분을 추가할 때는 해당 인덱스 범위에 맞는 세그먼트를 탐색하고, 필요에 따라 새 세그먼트를 생성하거나 결합합니다.

1. 범위가 현재 세그먼트와 일치하면 그 세그먼트에 문장 성분을 추가합니다.
2. 범위가 현재 세그먼트에 포함되면 해당 범위를 포함하는 자식 세그먼트를 찾습니다.
3. 자식 세그먼트가 하나도 없으면 새 세그먼트를 만듭니다.
4. 자식 세그먼트는 있지만 범위를 포함하는 자식이 없으면, 해당 범위에 걸친 자식 세그먼트를 결합해 새 세그먼트를 만듭니다.

아래 이미지는 `Global warming is a significant issue` 문장을 기준으로 `3-6`, `5-6`, `4-6` 토큰 인덱스 범위에 문장 성분을 추가할 때마다 세그먼트가 어떻게 변화하는지 보여주는 예시입니다.

![syntax-parser-implementation-dark-optimized](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

## 태깅 제약 조건

데스크톱에서 키보드로 태그를 고르면 첫 단어로 포커스가 이동합니다. 방향키(← →)로 이동해 시작과 끝 단어에서 각각 Enter를 누르세요. 한 단어는 Enter를 두 번 눌러 태깅합니다. Esc를 누르면 범위 선택이 취소됩니다. 터치 화면에서는 범위 선택을 취소한 뒤 ‘태깅 종료’를 누르거나 같은 태그를 다시 선택해 태깅을 끝냅니다. 샘플 문장에 저장한 태그는 현재 탭에서 새로고침할 때까지 유지됩니다.

문장 성분은 기본적으로 단어 단위로 태깅합니다. 문장의 계층 구조를 유지하기 위해 두 가지 제약을 둡니다.

- **동일 태그 중복 금지:** 같은 범위에 동일한 태그를 중복 추가할 수 없습니다.
- **부분 중첩(교차 범위) 금지:** 두 태그의 범위가 겹치는 경우, 한쪽이 다른 쪽을 완전히 포함해야 합니다.

예를 들어 `Global warming is a significant issue` 문장에 아래처럼 `S`, `V`, `C`가 태깅된 상태에서 `warming is`나 `is a significant` 구간은 태깅할 수 없습니다. `Global warming is`처럼 두 문장 성분을 모두 포함하는 구간에는 태그를 추가할 수 있습니다.

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

허용 : Global warming is / is a significant issue
금지 : warming is / is a / is a significant
```

## 문장 성분 목록

지원하는 문장 성분 태그와 표기 규칙은 [문장 성분 목록](docs/syntax-tags.md)에서 확인할 수 있습니다.

## 스크린샷

### 홈 화면

![home](https://github.com/romantech/syntax-analyzer/assets/8604840/b09f7777-e0c9-48aa-9ad4-5de85e8eb106)

### 영어 구문 분석 요청 양식

![analysis-16-9](https://github.com/romantech/syntax-analyzer/assets/8604840/1a2e169b-d4f8-4792-8816-be42cfb153f6)

### 영어 구문 편집기

![editor-16-9](https://github.com/romantech/syntax-analyzer/assets/8604840/5eb8336b-fdc1-4ed0-aa0b-a88a7e576a57)

### 랜덤 문장 생성

![generator-16-9](https://github.com/romantech/syntax-analyzer/assets/8604840/114fb4e4-e29a-4f65-a8c7-b9d963b39dbf)

## 라이선스

[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE)
