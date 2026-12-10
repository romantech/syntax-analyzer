# 영어 구문 분석 / 편집기

[한국어](README.md) · [English](README.en.md) · [简体中文](README.zh-Hans.md) · [日本語](README.ja.md)

![og-image](https://github.com/romantech/syntax-analyzer/assets/8604840/747803a5-7670-4c18-99b8-07c4245b5312)

Syntax Analyzer는 영어 문장의 다양한 구문을 자동으로 분석해 주고, 원하는 형태로 구문을 편집할 수 있는 웹 어플리케이션입니다. 자주 사용하는 30여 가지의 문법 태그를 통해 복잡한 문장 구조를 한눈에 파악할 수 있도록 도와줍니다. 입력한 주제와 연관된 랜덤 문장 생성 기능도 제공합니다.

- [어플리케이션 링크](https://syntax-analyzer.romantech.net/)
- [API 명세](apps/api/README.md)
- [로컬 개발 및 API 변경 가이드](docs/api-integration.md)

# 목차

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

# 주요 기능

> [!NOTE]  
> `I'll`은 `I will`로 풀어서 분석합니다. 소유격이나 축약형이 될 수 있는 `'s`는 원문 그대로 분석합니다.\
> 숫자에 포함된 모든 쉼표(,)는 제거 후 분석합니다, e.g., `6,500` → `6500`

1. 영어 구문 분석: 주어, 동사, 목적어, 구/절 등 문장 성분 분석
2. 영어 구문 편집기: 30여 가지 문법 태그를 이용한 문장 구조 시각화
3. 영어 문장 생성: 입력한 주제와 연관된 랜덤 문장 생성

분석 화면에서 `전체 태그 펼치기`를 누른 뒤에도 라벨 옆 화살표로 해당 묶음의 상세 태그를 접거나 다시 펼칠 수 있습니다.
개별로 마지막 상세 태그까지 펼치면 상단 버튼이 `전체 태그 접기`로 바뀝니다.

분석 화면의 `추가한 문장` 탭에서 `전체 삭제`를 누르고 확인하면 이 브라우저에 추가한 문장을 모두 삭제할 수 있습니다.

편집기에서 `추가한 문장`과 `샘플 문장` 탭으로 다른 문장을 열 수 있습니다. 데스크톱에서는 오른쪽 편집 도구 아래 목록을, 모바일에서는 `문장 목록` 버튼을 사용합니다. 저장하지 않은 태깅이 있으면 다른 문장을 열거나 편집기를 벗어나기 전에 확인 창이 열립니다. 취소하면 편집 상태가 유지됩니다.

# 사용 스택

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

# 분석 데이터 생성 흐름

분석 요청이 들어오면 입력값을 검증한 뒤 Redis에서 분석 1회분의 사용량을 예약합니다. AI의 응답을 검증하고, 응답에 담긴 분석 범위로 구문 구조를 구성할 수 없으면 한 차례 재시도합니다. 분석에 성공하면 검증된 데이터를 반환하고, 실패하면 예약한 사용량을 복구합니다.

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

# 구문 분석기 동작 방식

먼저, 입력받은 문장의 토큰화 과정을 통해 각 단어를 최소 단위로 분리합니다. 이렇게 분리한 토큰들은 루트(최상위) 세그먼트에 포함시켜 그래프 구조로 관리합니다. 각 세그먼트는 시작과 끝에 대한 토큰 인덱스 정보를 가집니다. 문장 성분을 추가할 땐 토큰 인덱스 범위에 해당하는 세그먼트를 탐색하고, 필요에 따라 새로운 세그먼트를 생성하거나 결합합니다.

1. 시작-끝 범위가 현재 세그먼트 범위와 일치할 때: 해당 세그먼트에 추가
2. 시작-끝 범위가 현재 세그먼트 범위보다 작을 때: 자식 세그먼트 중 해당 범위를 포함하는 세그먼트 탐색
3. 시작-끝 범위를 포함하는 자식 세그먼트가 없을 때: 자식 세그먼트를 결합하여 새로운 세그먼트 생성
4. 자식 세그먼트가 하나도 없을 때: 새로운 세그먼트 생성

아래 이미지는 `Global warming is a significant issue` 문장을 기준으로 `3-6`, `5-6`, `4-6` 토큰 인덱스 범위에 문장 성분을 추가할 때마다 세그먼트가 어떻게 변화하는지 보여주는 예시입니다.

![syntax-parser-implementation-dark-optimized](https://github.com/romantech/syntax-analyzer/assets/8604840/4cb5fd1c-8c73-4396-880b-ccdad38a06b2)

# 태깅 제약 조건

수동 편집에서 동일한 범위에 같은 태그는 한 번만 추가할 수 있습니다. 데스크톱에서 같은 태그가 붙은 단어에 마우스를 올리거나 중복 범위를 드래그하면 금지 커서가 나타납니다. 중복 태깅을 시도하면 해당 범위가 잠깐 강조됩니다. 탭 모드에서는 선택한 범위에 이미 붙은 태그가 메뉴에서 비활성화되며, 범위를 유지한 채 다른 태그를 선택할 수 있습니다.

문장 성분 태깅은 문장의 각 단어나 구/절에 문법적인 역할을 표시하는 작업입니다. 태깅 작업은 기본적으로 단어 단위로 이루어지며, 구/절은 서로 교차할 수 없는 제약을 설정했습니다. 이미 구조가 형성된 세그먼트를 교차 태깅하면 기존 구조를 해체하고 재구성해야 하는 문제가 발생하기 때문입니다.

예를 들어 `Global warming is a significant issue` 문장에 아래처럼 `S`, `V`, `C`가 태깅된 상태에서 `warming is` 혹은 `is a significant` 구간을 태깅하는 것은 금지합니다. 대신 `Global warming is` 처럼 두 문장 성분을 모두 포함하는 구간은 허용합니다.

```
[Global warming] [is] [a significant issue]
---------------- ---- ---------------------
       S          V             C

허용 : Global warming is / is a significant issue
금지 : warming is / is a / is a significant
```

# 문장 성분 목록

[문장 성분 목록 보기](docs/syntax-tags.md)

# 스크린샷

#### 홈 화면

![home](https://github.com/romantech/syntax-analyzer/assets/8604840/b09f7777-e0c9-48aa-9ad4-5de85e8eb106)

#### 영어 구문 분석 요청 양식

![analysis-16-9](https://github.com/romantech/syntax-analyzer/assets/8604840/1a2e169b-d4f8-4792-8816-be42cfb153f6)

#### 영어 구문 편집기

![editor-16-9](https://github.com/romantech/syntax-analyzer/assets/8604840/5eb8336b-fdc1-4ed0-aa0b-a88a7e576a57)

#### 랜덤 문장 생성

![generator-16-9](https://github.com/romantech/syntax-analyzer/assets/8604840/114fb4e4-e29a-4f65-a8c7-b9d963b39dbf)

# 라이선스

[![License: AGPL-3.0-only](https://img.shields.io/badge/License-AGPL--3.0--only-blue.svg)](LICENSE)
