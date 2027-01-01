# 구문 분석 API 변경 가이드

요청·응답 스키마, 오류 코드, 할당량 수치는 [API 명세](../apps/api/README.md)를 단일 출처로 관리한다. 제품 분석(PostHog)과 동의·개인정보 정책은 [제품 분석 운영 가이드](product-analytics.md)를 참고한다.

## 계약 확인

요청 필드, 응답 형식, 검증 규칙을 바꿀 때는 프런트엔드 호출부와 Express 구현을 함께 확인한다. [서버 라우트](../apps/api/src/routes/analyzer.ts) · [입력 검증](../apps/api/src/validators/analyzer.ts) · [API 명세](../apps/api/README.md)

- `POST /analyzer` [분석 요청](../apps/web/src/features/syntax-analyzer/api/create-analysis.ts) · [응답 타입](../apps/web/src/features/syntax-editor/types/analysis.ts)
- `POST /analyzer/explanation` [번역과 해설](../apps/api/README.md#explain-a-sentence) · [해설 요청](../apps/web/src/features/syntax-analyzer/api/get-explanation.ts) · [응답 검증](../apps/api/src/services/openAI/explanation.ts)
- `GET /analyzer/random-sentences` [랜덤 문장 요청](../apps/web/src/features/syntax-analyzer/api/get-random-sentences.ts)
- `GET /analyzer/remaining-counts` [잔여 횟수 요청](../apps/web/src/features/syntax-analyzer/api/get-remaining-counts.ts)
- `GET /editor/samples` [편집기 샘플 목록](../apps/api/README.md#list-editor-samples)
- `GET /editor/sample-explanation` [샘플 번역과 해설](../apps/api/README.md#read-a-sample-explanation)

## 로컬 개발

Node.js 26.x와 루트 [package.json](../package.json)에 지정된 pnpm 버전을 사용한다.

- **설치와 기본 검사**: 루트에서 `pnpm install`로 의존성과 Husky 훅을 설치한다. `pnpm lint`, `pnpm test`, `pnpm build`는 워크스페이스 전체를, `pnpm i18n:check`는 웹 번역을 검사한다.
- **Git 훅**: 커밋 전에는 `lint-staged`가 스테이징한 코드·JSON·Markdown(`.md`) 파일을 각 패키지의 Biome 설정으로 검사·수정한다. 푸시 전에는 `pnpm type-check`로 커밋하지 않은 변경까지 포함해 전체 타입을 검사하며, 테스트와 전체 빌드는 PR CI에서 실행한다.
- **공용 패키지**: 문장 성분 정의, 분석 토큰 한도, 태그 중복 제거는 [공용 패키지](../packages/shared)에서 관리한다. [`exports`](../packages/shared/package.json)로 `syntax-analyzer-shared/analysis-limits.js`, `syntax-analyzer-shared/syntax-constituents.js`, `syntax-analyzer-shared/syntax-tags.js`를 제공한다.

### 실제 API 연동 실행

1. [서버 환경 변수 예제](../apps/api/.env.example)를 기준으로 `apps/api/.env`를 작성한다. `NODE_ENV`와 `OPENAI_API_KEY`는 필수이며, 개발 환경에서 `PORT` 기본값은 `3001`, Redis 기본값은 `localhost:6379`다. 필수 설정이 잘못되면 API는 변수 이름을 기록하고 Redis에 연결하기 전에 종료한다. 브라우저별 할당량을 로컬에서도 확인하려면 `ANALYZER_COOKIE_SECRET`에 32바이트 이상의 값을 지정한다.
2. 개발 Redis에 [기능별 모델 ID](#기능별-모델-id)와 [프롬프트](#프롬프트-등록과-점검)를 등록한다.
3. 루트에서 별도 터미널로 `pnpm dev:api`와 `pnpm dev`를 실행하고 <http://localhost:5173/>을 연다.

- Vite 개발 서버는 `/api/` 접두사를 제거하고 기본적으로 `http://localhost:3001`로 전달한다. 다른 API 서버를 연결하거나 포트를 바꾸면 `API_PROXY_TARGET=https://api.example.com pnpm dev`처럼 지정한다.
- 같은 네트워크의 모바일에서는 Vite가 출력한 `Network` 주소로 접속한다. 웹 `.env.local`이나 API `CORS_ORIGIN`에 모바일 주소를 추가할 필요는 없다.
- 로컬 API는 전달 헤더를 무시하고 Express 소켓의 상대 주소를 IP 할당량에 사용한다. 같은 Vite 서버를 거치는 PC와 모바일은 프록시 연결 주소를 공유한다.

### API 테스트

- HTTP 테스트는 운영과 같은 `createServer`에서 라우트와 오류 처리 미들웨어를 조립하고 모델 호출을 대체한다.
- Redis 통합 테스트는 전용 로컬 Redis를 띄운 뒤 실행한다. GitHub Actions CI는 테스트용 Redis를 자동 제공한다.

```bash
REDIS_TEST_PORT=6379 pnpm --filter syntax-analyzer-api test
```

- 구문 분석 보정과 회귀 사례는 [태깅 보정 테스트](../apps/api/test/structuredAnalysis.test.js), [트리 변환 테스트](../apps/api/test/analysisSegmentTree.test.js), [전치사구 회귀 사례](../apps/api/test-support/prepositionalAttachmentCases.js), [문장 성분 목록](syntax-tags.md)에서 모델 호출 없이 확인할 수 있다.

## Redis 데이터 운영

### 기능별 모델 ID

API는 할당량을 예약한 뒤 Redis의 `analyzer:model` 해시에서 기능별 모델 ID를, `analyzer:prompt` 해시에서 프롬프트를 함께 읽는다. 변경값은 다음 요청부터 반영되며, 같은 요청의 재시도에는 처음 읽은 모델을 사용한다.

| 기능           | `analyzer:model` 필드 | 구조화된 출력                   | `reasoning.effort` |
| -------------- | --------------------- | ------------------------------- | ------------------ |
| 구문 분석      | `analysis`            | `syntax_analysis` (strict)      | `low`              |
| 랜덤 문장 생성 | `random_sentence`     | `sentences` 문자열 배열         | `none`             |
| 번역·해설      | `explanation`         | `sentence_explanation` (strict) | `none`             |

모델 ID는 앞뒤 공백을 제거한 뒤 영문자나 숫자로 시작해야 하며 이후에는 영문자, 숫자, `.`, `_`, `:`, `-`만 허용한다. `analysis`에는 `legacy`를 사용할 수 없다. 누락되거나 형식이 잘못되면 모델 호출 없이 HTTP 500을 반환하고 예약한 할당량을 복구한다.

#### 모델 교체

1. 후보 모델이 표의 구조화된 출력과 추론 옵션을 지원하는지 확인한다. 개발 Redis에서 해당 필드만 바꿔 실제 API를 호출하고 HTTP 200과 출력 형식을 확인한다. 점검 스크립트는 모델 접근 권한이나 옵션 호환성을 검사하지 않는다.
2. 운영 Redis에서 기존 ID를 기록한 뒤 해당 필드만 갱신하고 점검·실호출로 확인한다. 문제가 생기면 기존 ID를 다시 저장한다. 서버 재시작은 필요 없다.

### 프롬프트 등록과 점검

저장소의 프롬프트 파일은 Redis에 자동으로 반영되지 않는다. 값을 교체할 때는 대상 환경의 기존 값을 백업하고 변경한 필드만 갱신한다. `redis-cli`는 `apps/api/.env`를 읽지 않으므로 원격 접속 시 호스트·포트·인증을 직접 지정한다.

| `analyzer:prompt` 필드      | 내용과 서버 처리                                                                                                                                                                               |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analysis_structured`       | 구문 분석 시스템 프롬프트. 서버가 [학습용 태그 규칙](../apps/api/src/services/openAI/structuredAnalysis.ts)을 덧붙인다. 여러 문장을 함께 입력해도 문장부호를 포함해 연속 토큰 번호를 매긴다.   |
| `analysis_structured_retry` | [재시도 지시문](../apps/api/data/analysis-structured-retry-prompt.txt). 범위가 유효하지 않거나 태그가 없을 때, 또는 문장 첫 단어 주어·전치사 목적어 핵심 명사 누락이 의심될 때 1회 재시도한다. |
| `random_sentence`           | [랜덤 문장 생성 프롬프트](../apps/api/data/random-sentence-prompt.txt). 시스템 메시지의 `{sent_count}`·`{max_chars}`를 채우고 실제 주제 목록은 별도 사용자 메시지에 JSON으로 전달한다.         |
| `explanation`               | [번역·해설 프롬프트](../apps/api/data/explanation-prompt.txt). 서버가 대상 언어를 덧붙인다. 변경 후 이미 브라우저에 저장된 해설은 유지되므로 새 문장으로 확인한다.                             |

필드가 없거나 공백이면 모델을 호출하지 않고 HTTP 500을 반환하며 할당량을 복구한다. 재확인 응답이 잘리거나 검증에 실패하면 처음의 유효한 분석을 유지하고, 요청 취소와 통신 오류는 그대로 전달한다.

#### 필수 AI 모델과 프롬프트 점검

점검 명령은 `REDIS_HOST`, `REDIS_PORT`, `REDIS_USERNAME`, `REDIS_PASSWORD` 환경 변수를 우선 사용하고 빠진 값은 `apps/api/.env`에서 읽는다. 설정을 생략하면 `localhost:6379`에 접속하므로 실행 전 대상 Redis를 확인한다.

```bash
pnpm --filter syntax-analyzer-api build
pnpm --filter syntax-analyzer-api check:redis-prompts
```

배포 후에는 새 Koyeb 배포의 인스턴스 ID로 인스턴스의 Redis 설정을 그대로 사용해 점검한다. [Koyeb 인스턴스 명령 실행](https://www.koyeb.com/docs/build-and-deploy/cli/reference#koyeb-instances-exec)

```bash
koyeb instances exec INSTANCE_ID node -- -r module-alias/register dist/scripts/checkRedisPrompts.js
```

점검 명령은 `analyzer:prompt` 4개 필드와 `analyzer:model` 3개 필드를 읽기 전용으로 검사하며 모델 호출이나 할당량 차감은 하지 않는다. 일곱 값이 모두 유효하면 종료 코드 `0`, 누락·공백·모델 ID 형식 오류·조회 실패 시 `1`을 반환하고 잘못된 해시와 필드명만 출력한다.

### 편집기 샘플 등록과 변경

샘플 본문은 Redis Hash `editor:samples`(필드 `<id>`, 값 `order` 포함 JSON)에, 검수된 언어별 해설은 `editor:sample-explanations`(필드 `<id>:<language>`, 값 해설 항목 JSON)에 저장한다. 응답 형식과 오류 코드는 [API 명세](../apps/api/README.md#list-editor-samples)를 따른다.

1. 새 샘플을 추가하거나 원문을 바꾸면 [샘플 원본](../apps/api/data/editor-samples.json)과 [언어별 해설](../apps/api/data/editor-sample-explanations.json)에 같은 `id`와 `sentence`로 `ko`, `en`, `ja`, `zh-Hans` 해설을 한 건씩 맞춘다. 영어는 쉬운 영어로 풀어 쓴다. 태그만 바꾸면 기존 해설을 유지한다.
2. 단어의 기본형·미국식 IPA·품사와 구문 태그 일치 여부를 검수한다. `indices`는 0부터 시작해 문장부호를 제외하고 오름차순으로 나열하며, 네 언어에서 같은 학습 포인트와 강조 범위를 사용한다.
3. 아래 테스트로 누락·중복·원문 불일치·강조 범위를 검증한 뒤 대상 Redis에 반영한다.

```bash
pnpm --filter syntax-analyzer-api build && pnpm --filter syntax-analyzer-api exec node --test test/editorSamples.test.js

jq -c '.[]' apps/api/data/editor-sample-explanations.json |
  while IFS= read -r record; do
    field=$(printf '%s' "$record" | jq -r '.id + ":" + .language')
    printf '%s' "$record" | redis-cli -x HSET editor:sample-explanations "$field"
  done
jq -c 'to_entries[] | .value + {order: (.key + 1)}' apps/api/data/editor-samples.json |
  while IFS= read -r sample; do
    id=$(printf '%s' "$sample" | jq -r '.id')
    printf '%s' "$sample" | redis-cli -x HSET editor:samples "$id"
  done
curl --fail --silent http://localhost:3001/editor/samples
curl --fail --silent 'http://localhost:3001/editor/sample-explanation?id=06Y2m64EK_Ti554mgq8An&language=ko'
```

- **원자적 수정과 삭제**: 기존 문장을 수정할 때는 해당 샘플과 네 해설을 `MULTI`/`EXEC`로 함께 갱신한다. 삭제할 때는 `editor:sample-explanations`의 네 필드도 `HDEL`로 제거한다.
- **콘솔 등록과 ID 규칙**: 콘솔에서는 Key Type을 `Hash`로 두고 TTL을 비운다. `order`는 0 이상의 정수다. 기존 샘플의 `id`는 유지하고 새 문장은 영문 대소문자·숫자·밑줄·하이픈 21자 고유 ID를 사용한다. `/editor/sample/<id>` 링크를 공유할 수 있으며 과거 순번 링크도 최초 샘플 ID로 해석한다.
- **반영 방식**: 새 목록은 웹을 재배포하지 않아도 다음 샘플 조회에 반영된다. 목록이 갱신되어도 편집 중인 태그는 유지되고, 저장한 태그는 같은 ID와 토큰 배열을 다시 열 때 적용된다.

## 로컬 목 모드

`pnpm dev:mock`을 실행하고 <http://localhost:5173/analyzer>를 연다. Vite 목 플러그인([mock-analyzer.ts](../apps/web/dev/mock-analyzer.ts))이 `/api` 분석 요청과 편집기 샘플·해설, 제품 분석 목 경로를 직접 응답한다. 샘플과 해설은 저장소의 Redis 등록용 JSON을 그대로 읽는다.

| 실행 명령                                   | 확인할 동작                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| `pnpm dev:mock`                             | 초기 잔여 횟수, 요청 개수만큼 샘플 문장 생성, 입력 토큰을 유지한 편집기 이동   |
| `MOCK_API_SCENARIO=slow pnpm dev:mock`      | 약 1.5초 동안 잔여 횟수 숫자만 로딩 표시, 이후 생성·분석·해설 요청의 진행 표시 |
| `MOCK_API_SCENARIO=error pnpm dev:mock`     | 분석·생성·해설 요청의 HTTP 500, 재시도 안내, 요청 종료 후 버튼 복구            |
| `MOCK_API_SCENARIO=exhausted pnpm dev:mock` | 세 잔여 횟수 0회, 분석·생성·해설 버튼 비활성화, 소진 안내                      |

- 분석·문장 생성·해설은 각각 성공당 1회 차감하며 횟수는 개발 서버 메모리에 저장한다.
- 랜덤 문장 생성은 주제와 무관한 고정 문장 5개를 반환한다. 입력 토큰이 **관계절 샘플(`The idea that she proposed was innovative.`, 생성 목록 첫 번째 문장 · 편집기 두 번째 샘플 `06Y2m64EK_Ti554mgq8An`)**과 일치할 때만 해당 샘플의 세그먼트 트리와 한국어 상세 해설을 반환한다. 다른 입력에는 루트 세그먼트와 테스트용 번역만 반환한다.

### 브라우저 테스트 (Playwright)

Google Chrome이 설치된 환경에서 WebKit을 설치한 뒤 실행한다. 로컬에서는 목 개발 서버를 시작하거나 실행 중인 `http://127.0.0.1:5173` 서버를 재사용하고, PR CI에서는 목 모드로 빌드한 `apps/web/dist-mock`을 Vite preview로 제공한다.

```bash
pnpm --filter syntax-analyzer-web exec playwright install webkit
pnpm --filter syntax-analyzer-web test:browser
```

CI와 같은 조건으로 특정 샤드를 재현하려면 5173 포트를 비운 뒤 실행한다.

```bash
CI=true pnpm --filter syntax-analyzer-web test:browser --project=mobile-webkit --shard=2/6 --fully-parallel --workers=2 --timeout=60000 --retries=1 --fail-on-flaky-tests
```

- **PR CI 실행 조건**: 모든 PR에서 lint, 번역 검사, 단위 테스트, 빌드를 실행한다. 웹, 공용 패키지, GitHub Actions, 루트 설정, 그리고 목 서버가 직접 읽는 `api/analytics-policy.js`, `apps/api/data/editor-samples.json`, `apps/api/data/editor-sample-explanations.json`이 바뀌면 Chrome과 모바일 WebKit을 각각 6개 샤드로 나눠 병렬 실행한다. 문서만 바뀌거나 API 서버 코드만 바뀌거나 Release Please 버전 갱신 PR에서는 생략한다.
- **실행 환경** — Chrome은 샤드마다 워커 3개, 모바일 WebKit은 워커 2개를 사용한다. Chrome은 Ubuntu 러너에 설치된 버전으로, 모바일 WebKit은 공식 Playwright 이미지에서 실행한다. `@playwright/test`를 업데이트할 때 [CI 워크플로](../.github/workflows/ci.yml)의 이미지 태그와 다이제스트도 같은 버전에 맞춰 갱신한다.
- **실패 리포트**: 실패한 테스트는 1회 재실행해 트레이스를 기록하며, 재실행에서 통과해도 `Validate`는 실패한다. `playwright-<브라우저>-<번호>` 아티팩트(7일 보관)를 내려받아 `pnpm --filter syntax-analyzer-web exec playwright show-report <리포트 폴더의 절대 경로>`로 확인한다.

주요 브라우저 테스트 파일과 검증 범위는 다음과 같다.

| 테스트 파일 (`apps/web/tests/browser/`) | 주요 검증 범위                                                                         |
| --------------------------------------- | -------------------------------------------------------------------------------------- |
| `analyzer-workspace.spec.ts`            | 입력 초안·목록 탭 복원, 오프라인 대기·재전송, 지연/실패 분석, 잔여 횟수, 저장 문장 URL |
| `user-sentence-storage.spec.ts`         | `localStorage` 저장 거부, 추가·삭제·태그 저장 실패 및 복구                             |
| `editor-sentence-list.spec.ts`          | 편집기 진입 복원, 샘플 지연·실패 재시도, 목록 크기 유지와 모바일 스크롤                |
| `editor-ai-analysis.spec.ts`            | 편집기 내 AI 분석 자동 저장, 실행 취소, 다른 탭 변경 충돌 처리                         |
| `sentence-explanation.spec.ts`          | 샘플/내 문장 번역·해설 토글, IPA·단어 강조, 언어 전환, IndexedDB 저장·삭제             |
| `pronunciation.spec.ts`                 | 로컬 영어 음성 선택, 문장·단어 재생 전환과 취소, 발음 오류 복구, 저장된 단어 표시      |
| `quota-sharing.spec.ts`                 | 한도 소진 후 통계 공유 안내, 24시간 간격, 동의 후 잔여량 갱신                          |
| `product-analytics.spec.ts`             | 동의 배너·세부 설정, 이벤트·예외 전송, 민감 정보 마스킹                                |

### 수동 확인 항목

자동화된 브라우저 테스트로 다루기 어렵거나 목 모드에서 빠르게 눈으로 점검할 항목이다.

- **발음 듣기**는 iOS Safari, Android Chrome, 데스크톱에서 확인한다. [관계절 샘플](http://localhost:5173/editor/sample/06Y2m64EK_Ti554mgq8An)의 문장에서는 `proposed`, 단어 탭에서는 `propose`가 들려야 한다. 같은 버튼을 다시 누르거나 문장을 바꿨을 때 재생이 멈추는지 확인한다. 브라우저가 로컬 영어 음성을 제공하지 않으면 안내가 표시돼야 한다.
- **iOS Safari 하단 툴바 색상 (실기기 또는 iOS 시뮬레이터)**: 라이트·다크 모드에서 랜덤 문장을 복사한 직후 화면을 살짝 스크롤한다. 토스트가 자동으로 사라지거나 닫기 버튼을 누른 뒤 하단 툴바에 성공·오류 색상이 남지 않아야 한다.
- **샘플 분석 스모크 확인**: `/analyzer`에서 랜덤 문장 3개를 생성해 첫 예문(`The idea that she proposed was innovative.`)을 가져와 분석한 뒤 편집기에서 관계절 `that she proposed` 표시를 확인한다. 두 단어 입력(`Good morning!`) 허용과 240자 또는 48토큰 초과 시 입력 보존·사전 차단도 함께 확인한다.
- **샘플 번역·해설 스모크 확인**: 목 모드에서 [관계절 샘플](http://localhost:5173/editor/sample/06Y2m64EK_Ti554mgq8An)을 열어 **문장 번역**과 **해설**이 크레딧 차감 없이 각각 펼쳐지고 단어·표현 강조가 동작하는지 확인한다.

## 배포와 운영

Vercel 웹([vercel.json](../vercel.json), 산출물 `apps/web/dist`)과 Koyeb API는 `main`에서 각각 자동 배포된다. 웹이 새 API 계약에 의존하면 API 변경과 웹 전환을 별도 PR로 나눈다.

### 브레이킹 API 변경과 롤백

#### API 선배포와 웹 전환

1. **API PR을 먼저 머지한다.** 기존 웹이 읽는 응답 필드를 유지하고 신·구 계약을 모두 검증한다. 현재 정상인 Vercel·Koyeb 배포 ID와 커밋 SHA를 PR에 기록한다.
2. **Koyeb 운영 배포를 확인한다.** 해당 커밋 배포가 `Healthy`이고 운영 트래픽을 받으면 [배포 전후 체크리스트](#배포-전후-체크리스트)를 실행한다. 검증에 실패하면 웹 PR 머지를 보류한다.
3. **웹 PR을 머지한다.** 새 계약을 지원하는 API에 Vercel 프리뷰를 연결해 검증한다. 교차 오리진 호출 시 대상 API의 `CORS_ORIGIN`에 실제 프리뷰 오리진을 허용한다. 운영 도메인 연결 후 체크리스트를 다시 실행한다.

#### 호환 기간과 기존 계약 제거

호환 기간은 두 계약을 지원하는 API가 운영에 배포된 시점부터 시작한다. 배포 PR에 호환 종료 예정일과 되돌릴 수 있는 웹·API 조합을 기록한다. 롤백 가능성, 열린 탭, PWA 캐시를 고려해 기존 형식 호출이 남아 있지 않고 롤백 대상 웹도 새 계약을 쓸 수 있을 때 별도 API PR로 기존 계약을 제거한다.

#### 롤백 순서

- **새 웹 공개 전 API 문제**: Koyeb API를 이전 정상 배포로 되돌려 기존 웹·이전 API 조합으로 복구한다.
- **새 웹 공개 후 웹 문제**: Vercel 웹을 되돌리고 두 계약을 지원하는 API를 유지한다. 이미 기존 계약을 제거했다면 호환 API를 먼저 복구한 뒤 이전 웹을 배포한다.
- **새 웹 공개 후 API 문제**: 현재 웹과 이전 웹을 모두 지원하는 정상 API 배포로 되돌린다. 불가하면 웹을 먼저 되돌린 뒤 호환 API를 수정 배포한다.
- **플랫폼 주의사항**:
  - Vercel `Instant Rollback` 이후에는 운영 도메인 자동 할당이 중지되므로 수정 배포를 검증한 뒤 `Undo Rollback`에서 승격한다. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)
  - Koyeb `Deployments`에서 정상 배포를 재배포할 수 없으면 호환 계약을 유지하는 수정·되돌리기 PR로 복구하고, `main` 자동 배포가 문제 버전을 다시 올리지 않도록 원인 커밋도 정리한다. [Koyeb GitHub 배포](https://www.koyeb.com/docs/build-and-deploy/deploy-with-git)
- 각 복구 단계가 끝날 때마다 [배포 전후 체크리스트](#배포-전후-체크리스트)를 실행한다.

### Koyeb API 배포

- **소스 및 빌드**: GitHub 소스는 `romantech/syntax-analyzer`의 `main`, 빌더는 Dockerfile(`apps/api/Dockerfile`)을 사용한다. 루트 `pnpm-lock.yaml`과 워크스페이스 설정을 사용하므로 Work directory는 비우고 Entrypoint·Command는 기본값을 유지한다. [Koyeb 모노레포 설정](https://www.koyeb.com/docs/build-and-deploy/monorepo)
- **로컬 이미지 검증**: 저장소 루트에서 `docker build -f apps/api/Dockerfile -t syntax-analyzer-api .`로 동일한 이미지를 빌드한다.
- **포트와 환경 변수**: HTTP 포트 `8000`, `NODE_ENV=production` 및 [런타임 환경 변수](../apps/api/.env.example)를 유지한다.
- **헬스 체크와 준비 상태**: Koyeb `Settings` → `Health checks`에서 포트 `8000`에 `HTTP GET /health`를 지정한다. API는 시작 시 Redis `PING`이 10초 안에 성공해야 포트를 열며 실패 시 종료한다. 외부 모니터링과 Redis 준비 상태 확인에는 `GET /ready`를 사용한다. [상태 확인 API 명세](../apps/api/README.md#check-process-health-and-redis-readiness) · [Koyeb 헬스 체크](https://www.koyeb.com/docs/run-and-scale/health-checks)

#### AI 요청 시간 제한과 서버 종료

- 분석·랜덤 문장 생성·해설은 Redis 예약, 모델·프롬프트 조회, 모델 호출·재시도, 실패 원복까지 45초를 공유한다. 시간 초과 시 모델 호출을 취소하고 HTTP 504를 반환하며, 끝나지 않은 원복은 응답 후에도 계속한다. 예약 응답을 못 받은 경우에도 같은 ID로 원복하고 취소 기록을 24시간 유지해 중복 적용을 막는다. 클라이언트가 먼저 연결을 닫아도 호출을 취소하고 원복한다.
- `SIGTERM` 또는 `SIGINT`를 받으면 신규 연결을 중단하고 진행 중인 요청에 최대 20초를 준다. 이후 남은 AI 요청을 취소하고 연결된 클라이언트에는 HTTP 503을 반환한다. 완료된 요청의 차감은 유지한다.
- HTTP 연결과 원복이 끝나면 Redis 연결을 닫는다. 신호 수신 후 25초 안에 정리가 끝나지 않으면 강제 종료하며, 이때 미반영 원복이 유실될 수 있다. [Koyeb 인스턴스 종료](https://www.koyeb.com/docs/reference/instances#what-happened-when-an-instance-stops)

### IP·브라우저 할당량과 운영 도메인

할당량 수치, 쿠키·헤더 계약, KST 일일 초기화와 24시간 만료 규칙은 [API 명세](../apps/api/README.md#shared-quota-behavior)를 따른다.

- **IP 식별**: Koyeb가 주입하는 `KOYEB_APP_ID`가 있으면 공용 HTTP 엣지가 추가한 `X-Forwarded-For`의 마지막 주소만 사용한다(없거나 IP 형식이 아니면 HTTP 400). 로컬이나 다른 환경에는 `KOYEB_APP_ID`를 수동 설정하지 않는다. [엣지 헤더 정책](https://www.koyeb.com/docs/reference/edge-network#headers-that-koyeb-sets) · [Koyeb 기본 환경 변수](https://www.koyeb.com/docs/build-and-deploy/environment-variables)
- **Cloudflare DNS 설정**:
  - `koyeb-api.romantech.net`을 `DNS only`로 운영할 때는 CNAME을 Koyeb Domains 값으로 두고 `ANALYZER_CLOUDFLARE_CIDRS`를 비운다. [Koyeb 도메인 연결](https://www.koyeb.com/docs/run-and-scale/domains) · [Cloudflare 프록시 상태](https://developers.cloudflare.com/dns/proxy-status/)
  - 프록시를 켤 때는 `ANALYZER_CLOUDFLARE_CIDRS`에 Cloudflare 공표 IPv4·IPv6 CIDR을 쉼표로 설정·갱신한다. 마지막 전달 주소가 해당 대역일 때만 `CF-Connecting-IP`를 신뢰하며, 누락·오류 시 HTTP 400을 반환한다. `/analyzer` 경로는 프록시에서 캐시하지 않는다. [Cloudflare IP 대역](https://www.cloudflare.com/ips/) · [CF-Connecting-IP](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip)
- **브라우저 쿠키**: Koyeb에 32바이트 이상 고정 값으로 `ANALYZER_COOKIE_SECRET`을 설정한다(변경 시 기존 쿠키 무효화). 운영 웹과 API는 같은 사이트의 HTTPS 주소를 사용하고 `CORS_ORIGIN`에 실제 웹 오리진을 지정한다. [CORS 자격 증명 요청](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS#requests_with_credentials)
- **이용 통계 추가 한도 운영 기준**: 전체 한도(KST 하루 기능별 100회)가 반복해서 조기 소진되어 기본 이용에 지장이 생기면 추가 한도를 중단한다. 중단 시에는 웹을 먼저 되돌린다.
- **배포 후 수동 확인**: 같은 네트워크의 두 브라우저에서 IP 잔여량 공유를, 한 브라우저의 네트워크 전환 시 브라우저 잔여량 유지를 확인한다.

### API 요청 로그

- 응답 헤더 `X-Request-Id`로 인스턴스 로그에서 요청을 찾는다. 로그에는 요청 ID, HTTP 메서드, 허용 경로, 상태 코드, 처리 시간, `errorType`만 남기며 쿼리·본문·헤더·모델 응답·외부 오류 원문은 기록하지 않는다.
- 4xx와 연결 조기 종료는 `warn`, 5xx는 `error` 수준으로 기록한다.
- 주요 `errorType`:
  - `invalid-model-output`: 모델 출력이 응답 형식이나 검증 규칙을 충족하지 못함.
  - `invalid-quota-data`: Redis 할당량 해시에서 잔액 필드가 누락됐거나 0 이상의 안전한 정수 문자열이 아님.
  - `connection-closed`: 응답 완료 전 클라이언트가 연결을 닫음.
- 브라우저 저장 실패와 API 실패 구분은 [제품 분석 운영 가이드](product-analytics.md#수집-범위)를 참고한다.

### 배포 전후 체크리스트

- **배포 전**: 대상 Redis에서 [모델과 프롬프트 점검](#필수-ai-모델과-프롬프트-점검)을 통과하고, 운영·프리뷰 웹 빌드의 `VITE_API_BASE_URL_PROD`가 대상 API를 가리키는지 확인한다.
- **배포 후 API 확인**: `/health`와 `/ready` HTTP 200, `/analyzer/remaining-counts`의 `analysis`·`random_sentence`·`explanation` 필드를 확인한다. 새 Koyeb 인스턴스에서 `check:redis-prompts`를 실행한다.
- **배포 후 기능 확인**: 구문 분석, 랜덤 문장 생성(문장 수·주제·잔여량 갱신), 번역·해설을 필요한 만큼 1회씩 확인한다. 토큰·세그먼트 형식이 바뀌었다면 기존에 저장한 분석도 다시 열어 호환성을 확인한다.
- **제품 분석 확인**: PostHog 관련 변경이 포함되면 [운영 배포 후 확인](product-analytics.md#운영-배포-후-확인)을 함께 실행한다.
