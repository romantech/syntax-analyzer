# 구문 분석 API 변경 가이드

## 계약 확인

요청 필드, 응답 형식, 검증 규칙을 바꿀 때는 프런트엔드 호출부와 Express 구현을 함께 확인한다. [서버 라우트](../apps/api/src/routes/analyzer.ts) · [입력 검증](../apps/api/src/validators/analyzer.ts) · [API 명세](../apps/api/README.md)

- `POST /analyzer/explanation` [번역과 해설](../apps/api/README.md#explain-a-sentence) · [응답 검증](../apps/api/src/services/openAI/explanation.ts) · [초기 프롬프트](../apps/api/data/explanation-prompt.txt)
- `POST /analyzer` [분석 요청](../apps/web/src/features/syntax-analyzer/api/create-analysis.ts) · [응답 타입](../apps/web/src/features/syntax-editor/types/analysis.ts)
- `GET /analyzer/random-sentences` [랜덤 문장 요청](../apps/web/src/features/syntax-analyzer/api/get-random-sentences.ts)
- `GET /analyzer/remaining-counts` [잔여 횟수 요청](../apps/web/src/features/syntax-analyzer/api/get-remaining-counts.ts)
- `GET /editor/samples` [편집기 샘플 목록](../apps/api/README.md#list-editor-samples)
- `GET /editor/sample-explanation` [샘플 번역과 해설](../apps/api/README.md#read-a-sample-explanation)

## 로컬 개발

Node.js 26.x와 루트 [package.json](../package.json)에 지정된 pnpm 버전을 사용한다.

저장소 루트에서 `pnpm install`로 워크스페이스 의존성과 Husky 훅을 설치한다. `pnpm lint`, `pnpm test`, `pnpm build`는 두 앱을 확인하고, `pnpm i18n:check`는 웹 번역을 확인한다.

커밋 전에 Husky가 `lint-staged`를 실행한다. 스테이징한 코드와 JSON, Markdown(`.md`) 파일을 각 패키지의 Biome 설정에 따라 검사하고 자동 수정한다.

푸시 전에 Husky가 `pnpm type-check`로 API, 웹, 공용 패키지의 타입을 검사한다. 커밋하지 않은 변경도 검사 대상이며, 오류가 있으면 푸시를 중단한다. 테스트와 전체 빌드는 PR CI에서 실행한다.

문장 성분 정의, 분석 토큰 한도, 태그 중복 제거는 웹과 API가 함께 사용하는 [공용 패키지](../packages/shared)에서 관리한다.

공용 패키지는 [`exports`](../packages/shared/package.json)에 명시된 `syntax-analyzer-shared/analysis-limits.js`, `syntax-analyzer-shared/syntax-constituents.js`, `syntax-analyzer-shared/syntax-tags.js` 경로를 제공한다.

실제 API와 연동하려면 [서버 환경 변수 예제](../apps/api/.env.example)를 기준으로 `apps/api/.env`에 개발용 Redis와 OpenAI 설정을 입력한다. 루트에서 별도 터미널로 `pnpm dev:api`와 `pnpm dev`를 실행한 뒤 <http://localhost:5173/>을 연다.

`NODE_ENV`와 `OPENAI_API_KEY`가 필요하다. 개발에서 `PORT`를 생략하면 3001을 사용하고, 운영에서는 서비스 포트를 명시한다. Redis 호스트와 포트를 생략하면 `localhost:6379`를 사용한다. 잘못된 필수 설정이 있으면 API는 변수 이름을 기록하고 Redis에 연결하기 전에 종료한다.

실제 API를 사용하려면 개발 Redis에 [기능별 모델 ID](#기능별-모델-id)와 아래 프롬프트를 등록한다.

Redis의 `analyzer:prompt` 해시에 `analysis_structured`와 `analysis_structured_retry`를 등록한다. 첫 필드에는 분석용 시스템 프롬프트를, 두 번째 필드에는 [재시도 지시문](../apps/api/data/analysis-structured-retry-prompt.txt)을 입력한다. 요청마다 두 필드를 함께 읽으므로 저장값이 바뀌면 다음 요청부터 적용된다. 필드가 없거나 공백이면 HTTP 500을 반환하고 할당량을 복구한다.

분석 범위가 유효하지 않거나 사용 가능한 태그가 없으면 한 번 재시도한다. 문장 첫 단어에 표시할 태그가 없고 바로 뒤에 동사 태그가 있으면 같은 재시도 한도 안에서 해당 단어의 주어 여부를 모델에 다시 확인한다. 전치사 목적어가 형용사로 끝나고 뒤이어 태그가 없는 단어가 전치사구 안이나 문장부호 앞에 남으면 핵심 명사 누락 여부와 범위 끝을 같은 한도 안에서 다시 확인한다. 이때 재확인 응답이 잘리거나 출력 검증에 실패하면 처음의 유효한 분석을 반환한다. 요청 취소와 통신 오류는 그대로 전달한다. 여러 문장을 함께 입력해도 문장부호를 포함해 처음부터 연속으로 토큰 번호를 매긴다.

서버는 두 분석 프롬프트에 [학습용 태그 규칙](../apps/api/src/services/openAI/structuredAnalysis.ts)을 덧붙인다. [문장 성분 목록](syntax-tags.md)과 [서버의 태깅 보정 테스트](../apps/api/test/structuredAnalysis.test.js)에서 분석 예시를 확인할 수 있다.

[랜덤 문장 생성 프롬프트](../apps/api/data/random-sentence-prompt.txt)는 같은 해시의 `random_sentence` 필드에 등록한다. 서버는 시스템 메시지에 `{sent_count}`와 `{max_chars}`를 채우고 `{topics}`에는 사용자 메시지를 참조하라는 안내를 넣는다. 실제 주제 목록은 별도 사용자 메시지에 JSON으로 전달한다. [번역과 해설](#번역과-해설-api-배포)은 `explanation` 필드를 사용한다.

관용적인 `open the door to`에서는 `the door`를 동사의 목적어로 두고 뒤따르는 전치사구를 별도로 표시한다. 실제 문을 가리키는 `the door to the basement`에서는 `to the basement`가 문을 특정하므로 전체가 하나의 목적어 명사구다. 전치사구가 이어질 때는 수식 대상에 따라 태그를 중첩한다. 예를 들어 `a broader range of offerings from Meta`에서 `from Meta`가 `offerings`를 수식하면 `offerings from Meta` 전체가 `of`의 목적어다. [전치사구 회귀 사례](../apps/api/test-support/prepositionalAttachmentCases.js)에서 기대 범위를 확인할 수 있다.

[세그먼트 트리 변환](../apps/api/src/services/openAI/analysisSegmentTree.ts)은 모델이 반환한 원본 범위로 트리를 구성한 뒤 구두점과 문법 태그를 보정한다. `to split up`처럼 부정사구 안에서 `to` 뒤의 동사 묶음이 끝까지 이어지면 `split up`을 유지하고 단독 `to`나 교차하는 `to split`의 부정사 태그를 생략한다. [트리 변환 테스트](../apps/api/test/analysisSegmentTree.test.js)에 문장 토큰과 범위를 직접 전달해 모델 호출 없이 보정 결과와 교차 범위 거부를 검증할 수 있다.

Vite 개발 서버는 `/api/`로 시작하는 요청에서 접두사를 제거하고 기본적으로 `http://localhost:3001`로 전달한다. 개발 API 포트를 바꾸면 아래의 `API_PROXY_TARGET`도 맞춘다. 같은 네트워크의 모바일에서는 Vite가 출력한 `Network` 주소로 접속한다. 웹 `.env.local`에 개발 API 주소를 넣거나 Express의 `CORS_ORIGIN`에 모바일 접속 주소를 추가할 필요가 없다.

로컬 API는 직접 연결과 Vite 프록시 연결에서 Express 소켓의 상대 주소를 IP별 할당량에 사용한다. 같은 Vite 서버를 거친 PC와 모바일은 Vite에서 API로 연결하는 주소를 공유한다. 로컬 API는 전달 헤더를 무시한다.

다른 API 서버를 테스트하려면 `API_PROXY_TARGET=https://api.example.com pnpm dev`로 Vite를 실행한다.

HTTP 테스트는 운영과 같은 `createServer`에서 라우트와 오류 처리 미들웨어를 조립한다. Redis 통합 테스트는 전용 로컬 Redis를 실행한 뒤 `REDIS_TEST_PORT=6379 pnpm --filter syntax-analyzer-api test`로 실행한다. 모델 호출은 테스트에서 대체한다. GitHub Actions는 테스트용 Redis를 제공한다.

### 편집기 샘플 등록과 변경

`editor:samples`를 Redis Hash로 등록한다. 필드명은 샘플의 `id`이고, 값은 `order`를 포함한 샘플 한 건의 JSON 문자열이다. API는 `order` 오름차순으로 정렬하고, 순서가 같으면 ID로 정렬한다. `order`는 0 이상의 정수다. [샘플 원본](../apps/api/data/editor-samples.json)과 [언어별 해설](../apps/api/data/editor-sample-explanations.json)은 별도 해시에 보관한다.

1. 새 샘플을 추가하거나 원문을 바꾸면 같은 `id`와 `sentence`로 `ko`, `en`, `ja`, `zh-Hans` 해설을 한 건씩 작성한다. 영어는 쉬운 영어로 풀어 쓴다. 태그만 바꾸면 기존 해설을 유지한다.
2. 단어의 기본형·미국식 IPA·품사와 구문 태그에 맞는 설명을 검수한다. `indices`는 0부터 시작하며 문장 부호를 제외하고 오름차순으로 나열한다. 네 언어에서 같은 학습 포인트와 강조 범위를 사용한다.
3. 저장소 루트에서 아래 테스트로 누락, 중복, 원문 불일치, 응답 형식과 강조 범위를 확인한 뒤 개발 Redis(`localhost:6379`)에 등록한다. 해설 해시의 필드는 `<id>:<language>`, 값은 해당 항목 전체의 JSON 문자열이다.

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

- 최초 배포 시 대상 Redis에 해설을 등록한 뒤 API를 배포한다. 기존 목록의 ID·토큰과 언어별 조회 결과를 확인한 다음 웹을 배포한다. 환경 변수 변경은 없다.
- 기존 문장을 수정할 때는 해당 샘플과 네 해설을 `MULTI`와 `EXEC`로 함께 갱신한다. 삭제할 때는 해설 해시에서도 해당 ID의 네 필드를 `HDEL`로 제거한다. 해설이 없거나 원문과 다르면 상세 조회만 404를 반환한다.
- 콘솔에서는 Key Type을 `Hash`로 선택하고 TTL을 비워 둔다. JSON 값에 `order`를 추가한 뒤 ID별로 한 필드씩 등록한다.
- 샘플의 세그먼트는 [공통 응답 형식](../apps/api/README.md#analysis-response-format)의 범위 규칙을 따라야 한다. 범위가 잘못된 샘플이 있으면 목록 조회는 HTTP 503을 반환한다.
- 추가·수정은 `HSET`, 삭제는 `HDEL`로 해당 필드에 적용한다. 마지막 필드를 삭제하면 Hash 키가 사라지고 API는 `[]`를 반환한다.
- 기존 샘플의 `id`는 유지한다. 새 문장은 영문 대소문자, 숫자, 밑줄, 하이픈으로 구성된 고유한 21자 ID를 사용한다. `/editor/sample/<id>` 링크를 공유할 수 있고, 과거 순번 링크도 최초에 가리키던 샘플 ID로 해석한다. 삭제된 샘플 주소를 열면 찾을 수 없다는 안내가 표시된다.
- 새 목록은 웹을 배포하지 않아도 다음 샘플 조회에 반영된다. 처음 목록을 불러올 때는 API 연결이 필요하다. 목록이 갱신되어도 편집 중인 태그는 유지된다. 저장한 태그는 브라우저 메모리에 보관하고, 같은 ID와 토큰 배열의 샘플을 다시 열 때 적용한다.

## 로컬 목 모드

`pnpm dev:mock`을 실행하고 <http://localhost:5173/analyzer>를 연다. Vite가 `/api`로 시작하는 네 분석 API와 편집기 샘플 목록·해설 조회에 직접 응답한다. 샘플과 해설은 Redis 등록용 JSON을 사용한다.

| 실행 명령                                   | 확인할 동작                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| `pnpm dev:mock`                             | 초기 잔여 횟수, 요청 개수만큼 샘플 문장 생성, 입력 토큰을 유지한 편집기 이동   |
| `MOCK_API_SCENARIO=slow pnpm dev:mock`      | 약 1.5초 동안 잔여 횟수 숫자만 로딩 표시, 이후 생성·분석·해설 요청의 진행 표시 |
| `MOCK_API_SCENARIO=error pnpm dev:mock`     | 분석·생성·해설 요청의 HTTP 500, 재시도 안내, 요청 종료 후 버튼 복구            |
| `MOCK_API_SCENARIO=exhausted pnpm dev:mock` | 세 잔여 횟수 0회, 분석·생성·해설 버튼 비활성화, 소진 안내                      |

- 분석, 문장 생성, 해설은 각각 성공한 요청당 1회 차감한다. 횟수는 개발 서버 메모리에 저장하며 서버를 다시 시작하면 초기화된다.
- 생성에는 주제와 무관한 고정 문장을 사용한다. 첫 번째 샘플과 입력 토큰이 일치하면 편집기 샘플의 세그먼트 트리를 반환한다. 다른 입력에는 입력 토큰 전체를 감싸는 루트 세그먼트만 반환한다.
- 생성 버튼을 한 번 누르면 요청 한 건을 보내며, 실패하면 버튼을 다시 눌러 재시도할 수 있다. 결과에서는 요청 당시 제출한 주제를 강조한다.
- 분석 횟수가 표시된 뒤 오프라인으로 전환해 분석을 확정하면 전송 대기 안내가 표시된다. 연결이 복구되면 한 번만 자동 전송하고 그때부터 분석 중 안내와 예상 시간을 표시한다.
- 분석 요청이 실패하면 입력 문장을 유지하고 폼에 실패 이유와 재시도 방법을 표시한다. `pnpm --filter syntax-analyzer-web test:browser analyzer-workspace.spec.ts --grep 'offline analysis|failed analysis'`로 재연결과 HTTP 500 이후 재시도를 확인한다.
- 분석 결과는 내 문장에 저장한다. 요청을 시작한 분석 화면에 계속 머물렀을 때 편집기를 자동으로 연다. 응답 전에 홈으로 이동하거나 홈에서 뒤로 돌아오면 현재 화면을 유지한다. `pnpm --filter syntax-analyzer-web test:browser --grep 'a delayed analysis'`로 각 경우에 저장한 결과를 다시 열 수 있는지 확인한다.
- 잔여 횟수 조회의 지연과 실패 후 재시도는 `pnpm --filter syntax-analyzer-web test:browser --grep 'quota lookup'`으로 확인한다.
- 편집기에서 분석을 확인하려면 `The idea that she proposed was innovative.`를 **목록에 추가**한 뒤 편집기에서 연다. 문장 아래 **AI로 분석하기** 옆에 잔여 횟수가 표시된다. 분석이 끝나면 같은 문장에 결과를 자동 저장하고 목록에 **AI** 배지를 표시한다. **실행 취소**로 분석 전 상태로 돌아갈 수 있다. 실행 취소나 직접 편집한 태그를 저장하려면 **태깅 저장**을 누른다.

### 브라우저 테스트

Google Chrome이 설치된 환경에서 WebKit을 설치한 뒤 테스트를 실행한다.

```bash
pnpm --filter syntax-analyzer-web exec playwright install webkit
pnpm --filter syntax-analyzer-web test:browser
```

로컬에서는 목 개발 서버를 시작하거나 같은 주소에서 실행 중인 서버를 재사용한다. PR CI에서는 각 샤드가 목 모드로 빌드한 `apps/web/dist-mock`을 Vite preview로 제공한다. 두 모드 모두 분석 API와 PostHog 요청을 로컬 목 서버에서 처리한다. 실제 API 서버나 API 키는 필요 없다.

CI와 같은 방식으로 실행하려면 5173 포트를 비우고 아래 명령을 사용한다. 다른 샤드는 `--project`와 `--shard` 값을 바꿔 실행한다.

```bash
CI=true pnpm --filter syntax-analyzer-web test:browser --project=mobile-webkit --shard=2/4 --fully-parallel --workers=2 --timeout=60000 --retries=1 --fail-on-flaky-tests
```

iOS Safari의 하단 툴바 색상은 iPhone이나 iOS 시뮬레이터에서 확인한다. 라이트·다크 모드에서 랜덤 문장을 복사한 직후 화면을 살짝 스크롤한다. 토스트가 자동으로 사라지거나 닫기 버튼을 누른 뒤 툴바에 성공·오류 색상이 남지 않아야 한다.

모든 PR에서 lint, 번역 검사, 단위 테스트, 빌드를 실행한다. 웹, 공통 패키지, GitHub Actions 또는 루트 설정이 바뀌면 Chrome과 모바일 WebKit 테스트를 각각 4개 샤드로 나눠 병렬로 실행한다. 목 서버가 직접 읽는 `api/analytics-policy.js`와 `apps/api/data/editor-samples.json`, `apps/api/data/editor-sample-explanations.json`도 실행 대상이다.

문서만 바뀌거나 API 서버 코드만 바뀌면 브라우저 테스트를 건너뛴다. Release Please가 변경 이력, 릴리스 매니페스트, 웹 패키지 버전만 갱신할 때도 건너뛴다. `Validate`는 변경 경로 확인과 기본 검사가 성공하고 브라우저 테스트가 경로 판정에 따라 통과하거나 생략된 경우에만 통과한다. 실패한 테스트는 한 번 더 실행해 트레이스를 기록하며, 재실행에서 통과해도 `Validate`는 실패한다.

실패한 작업의 `playwright-<브라우저>-<번호>` 아티팩트는 7일간 보관한다. 압축을 풀고 `pnpm --filter syntax-analyzer-web exec playwright show-report <리포트 폴더의 절대 경로>`로 HTML 리포트를 열면 실패 내용과 재실행 트레이스를 확인할 수 있다.

분석기는 같은 브라우저 탭의 `sessionStorage`에 입력 중인 원문과 선택한 문장 목록 탭을 보관한다. 목록 추가나 분석 결과 저장에 성공하면 해당 초안을 지운다. 저장소 쓰기가 실패하면 앱 안에서 이동할 때는 메모리에서 복원하지만, 새로고침하면 저장하지 못한 변경은 사라진다. `pnpm --filter syntax-analyzer-web test:browser analyzer-workspace.spec.ts`로 편집기에서 돌아올 때의 복원과 저장 실패 후 복구를 확인한다.

저장 문장 주소는 `/editor/user/<id>` 형식이다. 같은 브라우저에서 목록에 문장을 추가하거나 삭제해도 해당 ID의 문장이 남아 있으면 같은 주소로 다시 열 수 있다. 기존 숫자 주소는 열 때의 목록 순번(0부터 시작)으로 해석한다.

`pnpm --filter syntax-analyzer-web test:browser --grep 'saved sentence URLs'`로 두 탭에서 목록을 변경한 뒤 새로고침과 주소 직접 방문, 기존 순번 주소, 삭제된 문장 안내를 확인한다.

`pnpm --filter syntax-analyzer-web test:browser user-sentence-storage.spec.ts`는 브라우저의 사용자 문장 저장을 거부하도록 설정해 추가, 분석 결과 저장, 개별·전체 삭제, 태그 저장 실패를 재현한다. 오류 안내와 화면 상태, 새로고침 후 저장된 목록을 확인한다.

`pnpm --filter syntax-analyzer-web test:browser editor-sentence-list.spec.ts`로 상단 편집기 메뉴의 마지막 문장 복원과 삭제 후 첫 샘플 전환을 확인한다. 편집기에 다시 들어올 때 저장한 내 문장은 바로 열고, 샘플은 최신 목록을 받은 뒤 연다. 목록 갱신에 실패하면 `/editor`에서 다시 시도할 수 있다. 샘플 응답을 지연시켜 로딩 전후와 탭 전환 시 문장 목록 크기가 같은지 확인한다. 긴 문장의 줄바꿈과 짧은 모바일 화면에서 목록 내부 스크롤도 확인한다.

### 번역과 해설 확인

- 목 모드에서 [관계절 샘플](http://localhost:5173/editor/sample/1)을 한국어로 열고 **문장 번역**과 **해설**을 각각 펼친다. 목록에서는 해설을 받지 않고 편집기에서 선택한 샘플과 현재 언어만 조회한다. 언어를 바꾸거나 다시 펼쳐도 AI 요청과 잔여 횟수 안내가 없어야 한다.
- 샘플은 ID·토큰 배열·언어가 일치하는 검수본을 먼저 보여 준다. 조회하지 못하면 같은 조건의 IndexedDB 저장본을 사용한다. 둘 다 없으면 **다시 시도하기**로 조회만 반복한다. `MOCK_API_SCENARIO=error pnpm dev:mock`에서도 목록과 태그 편집은 동작해야 한다.
- 같은 원문을 내 문장으로 추가하고 태그를 적용한 뒤 **AI 번역과 해설 보기**를 누른다. 목 모드에서 관계절 예문의 한국어 요청은 단어·표현·문법을 포함하고 다른 요청은 테스트용 번역만 반환한다.
- 해설이 없으면 번역만 표시한다. 단어가 없어도 표현이나 문법이 있으면 첫 번째 탭을 열고 관련 단어를 강조한다.
- **단어** 탭에서 원문 `proposed`가 강조되고 `propose /prəˈpoʊz/ 동사`가 표시되는지 확인한다. 항목을 접어도 발음은 남는다. 발음이 없는 기존 저장본은 재요청 없이 그대로 표시한다.
- **표현** 탭에서 `idea`와 `proposed`가 함께 강조되는지 확인한다. **문장 번역**을 접어도 해설과 강조가 유지되고, **해설**을 접으면 강조가 사라진다. 이미 저장된 문장을 다시 열면 **문장 번역**과 **해설**을 각각 따로 펼칠 수 있다.
- 내 문장의 [해설 요청](../apps/web/src/features/syntax-analyzer/api/get-explanation.ts)은 첫 클릭에만 전송한다. 결과는 브라우저의 IndexedDB에 문장 출처, ID, 원문 토큰, 화면 언어별로 저장한다. 태그만 바꾸거나 브라우저를 다시 열어도 잔여 횟수와 관계없이 저장된 결과를 볼 수 있다. 조회 실패 시 **다시 시도하기**는 저장소만 다시 조회한다.
- 문장 목록에서 현재 언어로 저장했거나 편집기에서 조회한 해설이 있으면 보라색 **Explained**, 번역만 있으면 파란색 **Translated** 배지를 표시한다. 영어 화면에서 쉬운 영어 풀이만 있으면 파란색 **Plain English** 배지를 표시한다.
- 추가한 문장을 삭제하면 해당 문장의 모든 언어 결과도 삭제한다. 샘플은 추가한 문장과 별도로 보관하며 원문이 바뀌면 이전 결과를 보여 주지 않는다.
- `pnpm --filter syntax-analyzer-web test:browser sentence-explanation.spec.ts editor-ai-analysis.spec.ts`로 자동 저장, 실행 취소, 언어 전환, 횟수 소진 후 재열람, 저장소 오류와 삭제를 확인한다.

### 샘플 분석 확인

1. `/analyzer`에서 `랜덤 문장 생성`을 펼친 뒤 `문장 3개 생성`을 누른다. 수량을 조절하면 버튼 문구도 바뀐다. 첫 번째 예문 `The idea that she proposed was innovative.`의 `가져오기` 아이콘을 눌러 분석 입력에 넣는다.
2. 확인 모달에서 `분석`을 누르고 편집기에서 주어·동사 태그와 명사구 안의 관계절 `that she proposed`가 표시되는지 확인한다.
3. `/analyzer`로 돌아가 `Good morning!`을 분석하고 두 단어 입력이 허용되며 목 모드의 편집기에는 텍스트만 표시되는지 확인한다.
4. 분석 입력이 240자 또는 전처리 후 48개 토큰을 넘으면 원문이 입력란에 남고 요청 전에 오류가 표시되는지 확인한다.

## 호환성과 배포 순서

Vercel 웹과 Koyeb API는 `main`에서 각각 자동 배포된다. 웹이 새 API 계약에 의존하면 API 변경과 웹 전환을 별도 PR로 나눈다. Vercel은 저장소 루트의 [설정](../vercel.json)으로 웹을 빌드하고 `apps/web/dist`를 배포한다.

### PostHog 동의 정책과 구버전 호환

- 새 웹 앱은 국가를 조회하지 않고 모든 지역에 [사전 동의 정책](#지역별-동의-정책)을 적용한다. 국가 판별이 늦거나 실패해도, 구버전 서버가 자동 수집을 허용해도 저장된 동의 없이는 전송하지 않는다.
- 캐시된 구버전이 호출하는 [`GET /api/analytics-policy`](../api/analytics-policy.js)는 국가 헤더를 읽지 않고 항상 `{ "requiresConsent": true }`를 반환한다. 응답은 `Cache-Control: private, no-store`로 캐시하지 않는다.
- 웹과 함수를 Vercel에 함께 배포한다. Koyeb API 변경이나 추가 환경 변수는 없다. 이미 자동 수집을 시작한 구버전 탭에는 새로고침이 필요하다.

### 번역과 해설 API 배포

- API 배포 전에 대상 Redis의 `analyzer:prompt` 해시에 `explanation` 필드를 추가한다. 값은 [초기 프롬프트](../apps/api/data/explanation-prompt.txt) 전체다. 모델 ID는 `analyzer:model`의 `explanation` 필드에 등록한다.
- Redis 관리 화면에서 필드를 추가하거나 저장소 루트에서 아래 명령을 실행한다. 대상 서버 연결과 인증은 `redis-cli`에 별도로 설정한다. `redis-cli`는 API의 `.env`를 읽지 않는다.

```bash
redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" -x HSETNX analyzer:prompt explanation < apps/api/data/explanation-prompt.txt
```

- 반환값이 `1`이면 등록 완료, `0`이면 기존 값 유지다. [필수 AI 모델과 프롬프트 점검](#필수-ai-모델과-프롬프트-점검)을 통과한 뒤 API를 먼저 배포한다.
- API는 요청마다 Redis에서 프롬프트를 읽고 대상 언어를 덧붙인다. 누락 또는 공백이면 모델을 호출하지 않고 HTTP 500을 반환하며 예약을 복구한다. 프롬프트 변경은 다음 API 호출부터 반영된다. 이미 저장한 해설은 새로고침해도 유지되므로 새 문장으로 확인한다.
- 기존 환경에서 미국식 발음을 적용할 때는 `HSETNX`가 기존 값을 유지하므로 API 배포 후 Redis의 `explanation` 값을 백업하고 [프롬프트](../apps/api/data/explanation-prompt.txt)의 단어 선택 기준과 `ipa` 지침을 반영한다. 환경 변수 변경은 없다. 새 웹은 `ipa`가 없는 응답도 지원한다.
- 새 해설에서 `a live concert`의 `live`는 `/laɪv/`, `I live here`의 `live`는 `/lɪv/`인지 확인한다. 발음은 기존 해설 응답에 포함되며 별도 요청이나 차감은 없다.
- 기본 프롬프트는 CEFR B1 이상을 우선하고 쉬운 단어도 문맥상 특별한 뜻일 때 포함한다. 단어·표현·문법은 모두 빈 배열일 수 있다.
- `GET /analyzer/remaining-counts`에서 기존 두 필드와 `explanation`을 확인한다. 기존 Redis 해시는 잔액과 만료 시간을 유지하고 해설 횟수만 기본값으로 시작한다.
- [해설 요청 예제](../apps/api/README.md#explain-a-sentence)로 번역과 원문 인덱스를 확인한다. 성공 시 해설만 1회 차감되고 잘못된 언어로 요청하면 차감 없이 400을 반환한다. 확인 후 웹을 전환한다.

### API 선배포와 웹 전환

1. **API PR을 먼저 머지한다.** 기존 웹이 읽는 응답 필드를 유지하고 두 계약의 요청·응답과 기존 웹 동작을 검증한다. 현재 정상인 Vercel·Koyeb 배포 ID와 커밋 SHA를 PR에 기록한다.
2. **Koyeb 운영 배포를 확인한다.** 해당 커밋의 배포가 `Healthy`이고 운영 트래픽을 받으면 [공통 체크리스트](#배포-전후-확인)를 실행한다. 운영 API의 두 계약이나 기존 운영 웹 검증에 실패하면 웹 PR 머지를 보류한다.
3. **웹 PR을 머지한다.** 새 계약을 지원하는 API에 Vercel 프리뷰를 연결해 검증한 뒤 머지한다. 교차 오리진에서 API를 호출할 때는 대상 API의 `CORS_ORIGIN`에 실제 프리뷰 오리진을 허용하고 브라우저에서 응답을 읽을 수 있는지 확인한다. Vercel 배포가 운영 도메인에 연결되면 체크리스트를 다시 실행한다. Koyeb도 다시 배포됐다면 활성 API의 두 계약을 재확인한다.

### 호환 기간과 기존 계약 제거

호환 기간은 두 계약을 지원하는 API가 운영에 배포된 시점부터 시작한다. 배포 PR에 호환 종료 예정일과 되돌릴 수 있는 웹·API 조합을 기록한다. 새 웹을 검증한 뒤에도 이전 웹으로 되돌릴 가능성, 열려 있는 탭, PWA에 캐시된 웹을 고려해 두 계약을 유지한다. 기존 형식의 호출이 남아 있는지 확인하고, 롤백 대상 웹도 새 계약을 사용할 수 있게 된 뒤 별도 API PR에서 기존 계약을 제거한다. 기존 웹이 계속 요청할 수 있거나 전환 여부를 확인하기 어렵다면 호환 기간을 연장한다.

### 롤백 순서

- **새 웹 공개 전 API 문제.** Koyeb API를 이전 정상 배포로 되돌려 기존 웹과 이전 API 조합으로 복구한다.
- **새 웹 공개 후 웹 문제.** Vercel 웹을 되돌리고 두 계약을 지원하는 API를 유지한다. API에서 기존 계약을 이미 제거했다면 호환 API를 먼저 복구한 뒤 이전 웹을 배포한다.
- **새 웹 공개 후 API 문제.** 현재 웹과 아직 사용 중인 이전 웹을 모두 지원하는 정상 API 배포로 되돌린다. 해당 배포를 사용할 수 없다면 웹을 먼저 되돌리고 두 계약을 지원하는 API를 수정 배포한다. 열린 탭과 PWA에서 새 웹의 호출이 종료된 것을 확인한 뒤에는 이전 웹과 이전 API 조합으로 되돌릴 수 있다.

- Vercel의 `Instant Rollback`에서는 호환되는 운영 배포를 선택한다. 복구 후 운영 도메인과 커밋을 확인한다. `Instant Rollback` 이후에는 운영 도메인 자동 할당이 중지되므로 수정 배포를 검증한 뒤 `Undo Rollback`에서 해당 배포를 승격한다. [Vercel Instant Rollback](https://vercel.com/docs/instant-rollback)
- Koyeb의 `Deployments`에서 호환되는 정상 배포를 선택해 다시 배포한다. 활성 배포의 커밋과 설정을 확인한다. 해당 빌드로 복구할 수 없다면 호환 계약을 유지하는 수정 또는 되돌리기 PR로 복구한다. 이후 `main` 자동 배포가 문제 버전을 다시 올리지 않도록 원인 변경도 수정하거나 되돌린다. [Koyeb GitHub 배포](https://www.koyeb.com/docs/build-and-deploy/deploy-with-git)
- 각 복구 단계가 끝나면 [공통 체크리스트](#배포-전후-확인)로 해당 웹·API 조합을 검증한 뒤 다음 단계로 진행한다.

### Koyeb API 배포

- 기존 서비스의 GitHub 소스로 `romantech/syntax-analyzer`의 `main`을 선택한다.
- 빌더는 Dockerfile을 선택하고 경로는 `apps/api/Dockerfile`로 설정한다. 루트 `pnpm-lock.yaml`과 워크스페이스 설정을 사용하므로 Work directory는 비운다. Entrypoint와 Command는 Dockerfile의 기본값을 사용한다.
- 기존 도메인, HTTP 포트 `8000`과 [런타임 환경 변수](../apps/api/.env.example)를 유지한다. `NODE_ENV=production`과 포트가 기존 서비스 설정과 일치하는지 확인한다.
- Koyeb 서비스의 `Settings` → `Health checks`에서 포트 `8000`의 검사 방식을 `HTTP`, 메서드를 `GET`, 경로를 `/health`로 지정하고 `Deploy`로 적용한다. `/health`는 API 프로세스의 HTTP 응답을 확인한다. Koyeb는 연속 실패가 설정된 기준에 도달하면 인스턴스를 재시작하므로 Redis 준비 상태는 별도로 확인한다. [Koyeb 헬스 체크](https://www.koyeb.com/docs/run-and-scale/health-checks)
- API는 시작 시 Redis `PING`이 성공한 뒤 포트 `8000`에서 요청을 받는다. `PING`이 실패하거나 10초 안에 응답하지 않으면 포트를 열기 전에 종료한다. 새 배포가 `Healthy`가 되지 않으면 인스턴스 로그에서 Redis 초기화 오류를 확인한다.
- 운영 배포와 Redis 의존성 모니터링에는 `GET /ready`를 사용한다. [상태 확인 API 명세](../apps/api/README.md#check-process-health-and-redis-readiness)
- 배포 전 로컬에서는 저장소 루트에서 `docker build -f apps/api/Dockerfile -t syntax-analyzer-api .`로 같은 이미지를 빌드할 수 있다.
- 새 배포가 `Healthy` 상태가 되면 [공통 체크리스트](#배포-전후-확인)로 운영 API와 연결된 웹을 검증한다.

[Koyeb 모노레포 설정](https://www.koyeb.com/docs/build-and-deploy/monorepo)

#### AI 요청 시간 제한과 서버 종료

- 분석, 랜덤 문장 생성, 해설은 Redis 예약과 모델 ID·프롬프트 조회, 모델 호출·재시도, 실패 시 원복까지 45초를 공유한다. 시간이 지나면 모델 호출을 취소하고 HTTP 504를 반환한다. 끝나지 않은 원복은 응답 후에도 이어진다. 예약 응답을 받지 못한 경우에도 같은 ID로 원복하며, Redis는 취소 기록을 24시간 유지해 늦게 도착하거나 재전송된 예약·원복이 중복 적용되는 것을 막는다. 클라이언트가 먼저 연결을 닫아도 호출을 취소하고 원복한다.
- `SIGTERM` 또는 `SIGINT`를 받으면 신규 연결 수신을 중단하고 진행 중인 요청에 최대 20초를 준다. 그때까지 끝나지 않은 AI 요청은 취소하고, 아직 연결된 클라이언트에는 HTTP 503을 반환한다. 완료된 요청의 차감은 유지한다.
- HTTP 연결과 할당량 원복을 기다린 뒤 Redis 연결을 닫는다. Redis 장애 등으로 신호 수신 후 25초 안에 정리가 끝나지 않으면 남은 연결을 강제로 닫고 오류를 기록한다. 이때 Redis에 반영되기 전인 원복은 유실될 수 있다. [Koyeb 인스턴스 종료](https://www.koyeb.com/docs/reference/instances#what-happened-when-an-instance-stops)

### IP별 할당량과 운영 도메인

- Koyeb가 주입하는 `KOYEB_APP_ID`가 있으면 분석·문장 생성·해설·잔여량 조회는 공용 HTTP 엣지가 추가한 `X-Forwarded-For`의 마지막 주소만 사용한다. 이 주소가 없거나 IP 형식이 아니면 HTTP 400을 반환한다. `KOYEB_APP_ID`는 로컬이나 다른 환경에 수동으로 설정하지 않는다. [엣지 헤더 정책](https://www.koyeb.com/docs/reference/edge-network#headers-that-koyeb-sets) · [Koyeb 기본 환경 변수](https://www.koyeb.com/docs/build-and-deploy/environment-variables)
- `koyeb-api.romantech.net`을 Cloudflare `DNS only`로 운영할 때는 CNAME을 Koyeb Domains에 표시된 값으로 지정하고 `ANALYZER_CLOUDFLARE_CIDRS`를 비운다. 사용자 요청은 Koyeb 공용 HTTP 엣지로 전달한다. [Koyeb 도메인 연결](https://www.koyeb.com/docs/run-and-scale/domains) · [Cloudflare 프록시 상태](https://developers.cloudflare.com/dns/proxy-status/)
- Cloudflare 프록시를 켤 때는 Koyeb의 `ANALYZER_CLOUDFLARE_CIDRS`에 Cloudflare가 공표한 IPv4·IPv6 CIDR을 쉼표로 구분해 설정하고 변경 시 갱신한다. Koyeb가 확인한 마지막 주소가 이 대역에 속한 경우에만 `CF-Connecting-IP`를 사용한다. 이 헤더가 없거나 유효한 IP가 아니면 HTTP 400을 반환한다. 방문자 IP 헤더를 제거하거나 `CF-Connecting-IP`를 덮어쓰는 Cloudflare 설정은 끈다. `/analyzer` 경로는 프록시에서 캐시하지 않는다. [Cloudflare IP 대역](https://www.cloudflare.com/ips/) · [Cloudflare 방문자 IP 헤더](https://developers.cloudflare.com/fundamentals/reference/http-headers/#cf-connecting-ip)

### 브라우저별 할당량

[쿠키 발급 조건과 할당량 규칙](../apps/api/README.md#shared-quota-behavior)

- API 선배포 시 Koyeb에 `ANALYZER_COOKIE_SECRET`을 설정한다. 32바이트 이상의 무작위 값을 만들어 여러 인스턴스와 재배포에서 같은 값을 사용한다. 값이 바뀌면 기존 쿠키가 무효화된다. 로컬에서도 브라우저 할당량을 확인하려면 `apps/api/.env`에 개발용 시크릿을 설정한다.
- 운영 웹과 API는 같은 사이트의 HTTPS 주소를 사용한다. `CORS_ORIGIN`에 실제 웹 오리진을 지정하고, 같은 사이트의 웹 주소에서 API 주소로 쿠키가 전송되는 것을 확인한 뒤 웹을 전환한다. [자격 증명을 포함하는 교차 오리진 요청](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS#requests_with_credentials)
- 배포 후 같은 네트워크의 별도 브라우저 두 개에서 IP 잔여량을 공유하는지 확인한다. 한 브라우저에서 사용한 뒤 다른 네트워크로 바꾸고, 전체 및 IP 상한에 여유가 있을 때 잔여량이 이어지는지 확인한다.

#### 이용 통계 공유와 추가 이용 횟수

- [#472](https://github.com/romantech/syntax-analyzer/issues/472)에서 검토한 추가 한도를 도입한다. 이용 통계 참여를 늘리되 공유하지 않아도 모든 기능과 기존 기본 한도를 유지한다.
- 24시간 동안 분석·문장 생성·해설의 브라우저 한도는 기본 10·20·10회, 이용 통계 공유에 명시적으로 동의하면 20·30·20회다. 화면 활동 기록 여부는 추가 한도에 영향을 주지 않는다.
- 브라우저와 IP는 각각 첫 예약부터 24시간을 센다. 동의·철회·재동의 시 만료 시각과 사용량은 그대로 두고 남은 횟수만 다시 계산한다. 문장 생성은 같은 IP의 첫 20회를 모두가 공유하고 추가 10회는 동의한 브라우저만 쓸 수 있다.
- API는 [서명 쿠키와 요청 헤더](../apps/api/README.md#shared-quota-behavior)를 확인한다. 동의 의사를 표시한 클라이언트가 실제로 통계를 보냈는지는 확인하지 않는다. PostHog 식별자를 할당량과 연결하지 않으며 수집 차단이나 장애로 한도를 낮추지 않는다.
- 비용 관리를 위해 전체 한도는 한국 시간 하루에 기능별 100회를 유지한다. 모델 재시도와 실패 후 환불이 있어 실제 과금 횟수와는 다르다. 참여자 중 이용량이 많은 사용자의 비중이 높아질 수 있으므로 참여율과 전체 한도 소진 시각을 함께 본다. 추가 한도 도입 후 전체 한도가 반복해서 일찍 소진돼 기본 이용이 어려워지면 추가 한도를 중단한다.
- 새 환경 변수나 Redis 마이그레이션은 필요 없다. 기존 `ANALYZER_COOKIE_SECRET`과 새 헤더의 CORS 허용을 확인하고 API를 먼저 배포한다. 중단할 때는 웹을 먼저 되돌린다.
- 웹에서 이용 통계만 켠 뒤 남은 횟수와 상한이 바뀌는지 확인한다. 다른 탭에서 통계를 끄고 다시 켜도 사용분이 유지되어야 한다. API는 전용 테스트 Redis 포트를 `REDIS_TEST_PORT`로 지정해 `pnpm test`로 IP 공유, 동시 요청, 실패 복구, 만료를 확인한다.

#### 소진 후 추가 이용 안내

- `GET /analyzer/remaining-counts`의 선택 필드 `sharingAvailable`에는 현재 0회이고 통계를 켜면 추가로 사용할 수 있는 기능만 담는다. 브라우저·IP의 기존 추가 사용분과 전체 잔여량을 함께 확인한다. 필드가 없는 이전 API나 조회 실패 시에는 안내하지 않는다.
- 통계를 켜지 않은 상태(미선택 포함)에서 마지막 요청에 성공하면 결과를 먼저 보여 준다. 자동 안내는 세 기능과 같은 출처의 모든 탭을 통틀어 첫 표시부터 24시간에 한 번이며, 서비스 개선 배너가 이미 표시 중이면 자동으로 띄우지 않는다. 소진 안내가 열리면 예정된 배너 표시는 취소한다. Web Locks로 `localStorage`의 표시 시각을 갱신할 수 없으면 수동 안내만 제공한다.
- 처음부터 0회이거나 안내를 닫은 경우 소진 문구 옆 **추가 이용 안내**로 다시 연다. 국외 이전 안내를 확인하고 동의란을 체크한 뒤 **이용 통계 공유하기**를 누르면 통계만 켜고 서버에서 잔여량을 다시 조회한다. 닫거나 동의해도 AI 요청은 실행하지 않는다.
- `pnpm --filter syntax-analyzer-web test:browser quota-sharing.spec.ts editor-ai-analysis.spec.ts`로 분석 결과 이동, 해설 펼침, 탭 간 표시 간격과 동의 후 잔여량을 확인한다.

### API 요청 로그

서버 로그만으로는 브라우저 저장 여부를 확인할 수 없다. 요청 실패와 저장 실패를 구분하려면 PostHog [설정과 검증](#설정과-검증)을 참고한다.

- 응답의 `X-Request-Id`로 인스턴스 로그에서 해당 요청을 찾는다. 요청 로그에는 서버가 생성한 ID, HTTP 메서드, 허용된 경로, 상태 코드, 처리 시간과 분류 가능한 오류 유형을 기록한다.
- 4xx는 `warn`, 5xx는 `error` 수준으로 기록한다. 쿼리, 요청 본문, 요청 헤더, 모델 응답과 외부 오류 원문은 요청 로그에 포함하지 않는다.
- `invalid-model-output`은 모델 출력이 응답 형식이나 검증 규칙을 충족하지 못했을 때 기록한다.
- `invalid-quota-data`가 기록되면 Redis에 이미 존재하는 할당량 해시에서 잔액 필드가 누락됐거나 형식이 잘못됐는지 확인한다. 잔액은 0 이상의 안전한 정수를 나타내는 십진 숫자 문자열이어야 한다.

## 제품 분석 (PostHog)

도구 비교와 도입 배경은 [#444](https://github.com/romantech/syntax-analyzer/issues/444)에 정리했다.

### 설정과 검증

- PostHog EU 프로젝트에서 IP 익명화, GeoIP 변환, 세션 리플레이를 켠다. 보관 기간이 앱 안내와 일치하는지 확인한다(이벤트 1년, 녹화 30일).
- PostHog EU 조직의 [Managed Reverse Proxy](https://posthog.com/docs/advanced/proxy)에서 `analytics`, `tracking`, `telemetry`, `posthog`, `ph` 등 차단 목록에 걸리기 쉬운 단어를 피한 중립 서브도메인(예: `<서브도메인>.romantech.net`)을 생성한다.
- Cloudflare DNS에 해당 서브도메인의 CNAME 레코드를 PostHog가 발급한 프록시 대상 주소로 등록하고, 프록시 상태는 **DNS only**(회색 구름)로 둔다. 인증서 발급이 끝나 상태가 `live`가 된 뒤 환경 변수를 전환한다.
- Vercel **Production**에만 `VITE_POSTHOG_PROJECT_TOKEN`과 `VITE_POSTHOG_HOST=https://<서브도메인>.romantech.net`을 설정하고 다시 배포한다. 두 값은 브라우저에 공개되므로 `phc_`로 시작하는 공개 프로젝트 토큰만 사용한다. 직접 EU 주소(`https://eu.i.posthog.com`)도 폴백으로 허용하며, 그 외 PostHog US 호스트·앱 자신의 호스트·공용 호스팅(`*.vercel.app` 등)·타사 도메인은 클라이언트에서 차단한다. Preview에는 설정하지 않는다.
- 프록시 주소를 사용할 때 이벤트에는 `$lib_custom_api_host`를 포함하고, 세션 리플레이 SDK에는 `ui_host: 'https://eu.posthog.com'`을 지정한다.
- 수집을 중단하려면 토큰을 제거하고 다시 배포한다. 기존 탭과 캐시된 앱은 새 빌드로 갱신될 때까지 전송할 수 있다.

#### 오류 추적용 소스맵

- Vercel **Production**에 `POSTHOG_PROJECT_ID`(EU 프로젝트의 숫자 ID)와 `POSTHOG_API_KEY`(해당 프로젝트의 Error tracking 쓰기 권한을 가진 개인 API 키)를 설정한다. 키는 Sensitive로 저장하고 `VITE_` 접두사를 붙이지 않는다.
- 두 값이 있으면 운영 빌드에서 [PostHog 플러그인](https://posthog.com/docs/error-tracking/upload-source-maps/vite)이 원본 소스를 포함한 소스맵을 EU 프로젝트로 전송한다. 업로드 설정은 이용 통계 공유 여부에 영향을 주지 않는다.
- 업로드 실패 시 경고를 남기고 배포를 계속한다. 소스맵은 성공 여부와 관계없이 삭제한다. 배포 후 빌드 로그와 PostHog의 Error tracking → Symbol sets에서 업로드를 확인한다.
- 로컬에서 전송 없이 확인하려면 루트에서 `VERCEL_ENV=production HOG_DRY_RUN=1 POSTHOG_API_KEY=phx_placeholder POSTHOG_PROJECT_ID=123 pnpm --filter syntax-analyzer-web build`를 실행한다. 로그에 업로드 예정 건수가 표시되고 `find apps/web/dist -name '*.map'` 결과가 비어 있어야 한다.

#### 지역별 동의 정책

2026-12-26에 검토한 [#475](https://github.com/romantech/syntax-analyzer/issues/475)의 운영 기준이다. 국가별 법 적용과 예외 인정 여부는 실제 처리 방식에 따라 별도 검토한다.

모든 지역에서 **이용 통계와 화면 활동 기록을 모두 기본으로 꺼 둔다**. 이용 통계는 IP 기반 지역 추정을 포함하며, 화면 활동 기록은 사용자가 별도로 선택해야 시작한다.

- **중국 본토** [개인정보보호법 제3·38·39조](https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_f374e8245320413181742e6d1baf4366.html)는 역외에서도 중국 내 개인 대상 서비스나 행동 분석에 적용될 수 있다. 국외 제공에 동의를 근거로 삼는 경우 수신자·처리 방식·권리 행사 절차 등을 알리고 별도 동의를 받는다. [당국의 국외 이전 문답](https://www.cac.gov.cn/2026-07/24/c_1786638883119336.htm)
- **캐나다 전역** [퀘벡 CAI 지침 2.1~2.3절](https://www.cai.gouv.qc.ca/uploads/pdfs/CAI_GU_POL_Confidentialite.pdf?v=1741120394#page=4)은 위치 파악·프로파일링 기능을 기본 해제하고 활성화 방법을 알리도록 안내한다. IP 기반 지역 추정과 클릭·스크롤 재생에 이 기준을 적용한다. 주를 구분하지 않는다.
- **한국** [개인정보 보호법 제28조의8](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029334743)에 따라 동의를 근거로 국외 이전 시 항목·국가·시기·방법·수신자·목적·보유 기간·거부 방법과 효과를 알리고 별도로 동의를 받는다.
- **유럽경제지역(EEA)** [ePrivacy 지침 제5조 제3항](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A02002L0058-20091219#page=17)의 단말 정보 저장·접근 원칙을 고려한다. 두 기능 모두 사용자가 요청한 분석에 필수적이지 않다.
- **영국** [ICO의 저장·접근 기술 예외 지침](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/)상 통계 목적 예외에는 조건이 있다. 방문별 이벤트와 화면 재생에 예외를 적용하지 않는다.
- **미국·일본 등 그 밖의 지역과 국가 미확인** 이 서비스의 자동 수집 근거를 확인한 지역이 없어 두 항목 모두 명시적 선택을 기다린다.

#### 국외 이전 검토 사항

- 중국의 [데이터 국외 이전 규정 제10조](https://www.moj.gov.cn/pub/sfbgw/flfggz/flfggzbmgz/202410/t20241030_508738.html)에 따른 영향평가 등 추가 의무와 이전 절차 적용 여부, 기존 동의의 적정성은 별도 검토 대상이다.
- 설정 화면의 수신자(`PostHog Inc.`)와 연락처(`privacy@posthog.com`)는 [PostHog 개인정보 처리방침](https://posthog.com/privacy), 서버 위치는 [EU 호스팅 안내](https://posthog.com/docs/privacy/gdpr-compliance)를 기준으로 한다. [PostHog DPA 제6조](https://posthog.com/dpa)에 따라 PostHog를 이 서비스의 열람·삭제 요청 창구로 안내하지 않고 제목 없는 `mailto:` 링크만 제공한다. [이벤트 보관 기간](https://posthog.com/docs/data/events-retention)은 요금제에 따라 달라질 수 있으므로 운영 설정을 확인한다.
- [PostHog Managed Reverse Proxy](https://posthog.com/docs/advanced/proxy)는 [PostHog 수탁자 목록](https://posthog.com/subprocessors)에 포함된 Cloudflare를 통해 중계된다. 요청 본문은 엣지에 캐시하거나 기록하지 않으며 전달 전 `Cookie` 헤더를 제거하고 최종 수집·저장은 PostHog EU(독일)에서 이뤄진다. 단, Cloudflare 애니캐스트 특성상 유럽 외 지역 사용자의 연결은 가장 가까운 엣지에서 종단된 뒤 독일로 전달되므로, 엄격한 엣지 지역 제한이 필요한 경우에는 별도 검토한다.

#### 동의 배너와 재동의

- 선택이 없으면 첫 접속과 분석 대기 중에는 배너를 표시하지 않는다. 분석기나 편집기에서 첫 AI 분석 결과를 저장해 표시한 시점부터 5초 뒤에 **서비스 개선 참여** 배너를 표시한다.
- 분석 요청 취소, 분석 실패, 저장 실패, 기존 문장이나 샘플 열람으로는 배너를 표시하지 않는다. 5초 안에 해당 결과 화면을 벗어나거나 다른 탭을 포함해 공유 설정을 저장하면 예정된 표시를 취소한다. 헤더의 **서비스 개선 설정**은 첫 분석 전에도 사용할 수 있다.
- 배너에서 바로 거부하거나 **세부 설정**에서 항목을 선택한다. 이용 통계를 켜야 화면 활동 기록을 선택할 수 있으며, 아무 항목도 켜지 않은 상태에서는 **공유하지 않고 저장**으로 표시한다.
- 새로 공유하거나 통계만 공유하다 화면 기록을 추가하면 국외 이전에 별도 동의한 뒤 저장해야 한다. 저장 전에 항목을 바꾸면 국외 이전 체크 표시가 해제된다.
- 기존 거부, 통계만 공유, 통계와 화면 기록 공유는 저장한 범위대로 유지한다. 과거 지역 기본값은 저장되지 않았다. 설정 오류·잘못된 값·기존 SDK 거부만 남은 경우 전송하지 않는다.
- 기존 `syntax-analyzer-analytics-eu-v2` 키를 유지한다. 거부는 `off`, 기존 동의는 `stats:<UUID>` 또는 `replay:<UUID>`, 새 국외 이전 동의는 `stats:transfer-v1:<UUID>` 또는 `replay:transfer-v1:<UUID>`다. 구버전 기록만으로 별도 이전 동의를 입증할 수 없다. 축소·철회에는 재동의를 요구하지 않는다.
- 수신자·이전 국가·이용 목적이 바뀌거나 수집 범위·보관 기간이 늘어나면 변경 전 해당 항목의 전송을 중단하고 새 안내에 맞춰 동의 버전을 갱신한다. 기존 거부는 유지하고 통계 동의를 화면 기록으로 확대하지 않는다. 동일 범위의 문구 수정에는 재동의를 요구하지 않는다.

#### 동의 로컬 검증

- `pnpm dev:mock`의 새 프로필에서 첫 방문부터 결과 표시 5초 후까지 국가 조회·통계 전송·녹화 모듈 요청이 없는지 확인한다. 구버전용 경로를 지연하거나 차단해도 동일해야 한다.
- **세부 설정**에서 두 항목이 모두 꺼져 있고 화면 활동 기록이 비활성 상태인지 확인한다. 통계와 국외 이전을 선택해도 저장 전까지 요청이 없어야 한다. 저장하면 현재 화면의 `$pageview`가 `/api/mock-analytics`로 전송된다. 화면 기록까지 별도로 선택하고 저장해야 `/api/mock-posthog/` 요청이 시작된다.
- 거부 후 새로고침하면 배너와 수집 요청이 모두 없어야 한다. 한도 소진 안내에서도 이전 동의 없이 공유할 수 없고, 동의 후 통계만 켜지는지 확인한다.
- 배너를 띄운 채 홈과 분석기로 이동해 하단 이동 버튼과 문장 목록 탭이 가려지지 않는지 확인한다. **세부 설정**을 열면 배너가 숨겨지고 **이용 통계**에 초점이 간다. 취소하거나 Esc를 누르면 **세부 설정**으로 초점이 돌아와야 한다.

#### 수집 범위

- **이용 통계**는 `/`, `/analyzer`, `/editor`의 조회·이탈과 체류 시간, 스크롤 깊이(`$prev_pageview_max_content_percentage`, `$prev_pageview_max_scroll_percentage`), 유입 도메인, 기기 유형, GeoIP 추정 위치, 웹 성능(`$web_vitals`)을 포함한다. 스크롤 깊이는 픽셀 크기 없이 0~1 비율만 기록하며, 홈은 `<main>` 스냅 컨테이너, 모바일 편집기는 문장 영역 `ScrollArea`, 분석기와 데스크톱 편집기는 `window`를 기준으로 계산한다. 탭마다 임시 ID를 사용하며 새로고침하면 ID가 바뀐다.
- 통계에는 입력 문장, 분석 결과, 번역·해설, 오류 원문, 문장 ID, 쿼리와 해시를 보내지 않는다. **화면 활동 기록**은 UI와 클릭·스크롤을 기록하되 입력값, 주제 태그, 생성된 랜덤 문장, 내 문장 원문과 번역·해설, 민감한 속성(`aria-label`, `title` 등)과 사용자 문장 링크 ID는 가린다. 콘솔 로그와 네트워크 본문·헤더는 기록하지 않는다.
- **이용 통계**가 켜져 있으면 처리되지 않은 브라우저 예외와 Promise 거부, React 오류 경계가 처리한 렌더링 오류를 [`$exception`](https://posthog.com/docs/error-tracking/capture)으로 보낸다. 같은 오류 객체는 한 번만 보낸다. 녹화 SDK의 오류 자동 수집은 끈다.
- 오류에는 표준 오류 유형과 처리 여부를 기록한다. 소스맵 플러그인이 등록한 같은 출처의 앱 파일만 파일명·청크 ID·줄·열을 덧붙인다. 메시지, 중첩 오류, 함수명, 요청·응답 본문은 제외한다. 알 수 없는 유형은 `Error`로 기록한다.

분석기와 편집기의 AI 분석 요청(`analysis_requested`)에는 화면과 언어를 기록한다. 요청당 결과는 최대 한 건이며 공유 중단이나 탭 종료로 누락될 수 있다.

| 결과 이벤트               | 기록 시점                                          |
| ------------------------- | -------------------------------------------------- |
| `analysis_saved`          | 브라우저에 분석 결과를 저장했을 때                 |
| `analysis_request_failed` | 요청이 실패하거나 응답이 유효하지 않을 때          |
| `analysis_save_failed`    | 응답을 받았지만 브라우저에 저장하지 못했을 때      |
| `analysis_skipped`        | 편집 중 변경 등으로 편집기가 결과 적용을 건너뛸 때 |

#### 오류 추적 로컬 검증

`pnpm --filter syntax-analyzer-web test:browser product-analytics.spec.ts`로 Chrome과 모바일 WebKit에서 확인한다.

- 선택 전, 거부 후, 다른 탭에서 공유 중단 후에 오류 요청이 없어야 한다.
- 통계만 켜면 녹화 모듈을 내려받지 않고, 녹화 여부와 관계없이 예외당 요청이 한 건이어야 한다.
- 목 요청 본문 전체에 민감한 예시 문자열이 없어야 한다. 전송을 차단해도 추가 오류 요청 없이 분석기 입력과 오류 화면이 동작해야 한다.

#### 배포 후 확인

1. 새 브라우저 프로필에서 선택 전 국가 조회와 PostHog 요청이 없는지 확인한다. 구버전용 `GET /api/analytics-policy`를 별도로 호출하면 SPA의 HTML 대신 `{ "requiresConsent": true }`를 반환해야 한다.
2. 상단 방패 버튼이나 모바일 더보기 메뉴의 **서비스 개선 설정**에서 **이용 통계**만 선택하고 국외 이전에 동의한 뒤 저장한다. 홈에서 스크롤한 뒤 합성 문장을 분석하고 편집기로 이동한다. 네트워크 탭에서 프록시 서브도메인(`https://<서브도메인>.romantech.net`)으로 전송된 `$pageview`, `analysis_requested`, `analysis_saved`, `$pageleave`, 편집기 `$pageview`의 응답과 세션 ID, `$lib_custom_api_host`, `$prev_pageview_max_content_percentage`, `$prev_pageview_max_scroll_percentage`를 확인한다.
3. PostHog Activity에서 이벤트 UUID와 GeoIP 국가를 대조하고, Web Analytics에서 경로별 조회·체류 시간·스크롤 깊이와 Health 화면(`Scroll depth`, `Reverse proxy`)의 통과 상태를 확인한다. **화면 활동 기록**을 추가하고 국외 이전에 다시 동의한 뒤 저장한다. 프록시 서브도메인으로 `/array/<토큰>/config`와 `/s/` 요청이 정상 응답하고, Replay에서 UI·구문 태그·샘플 문장은 정상 표시되면서 입력값·내 문장·생성 문장·해설이 가려지는지 확인한다.
4. **화면 활동 기록**만 끄고 앱 번들에서 테스트 오류를 한 번 발생시킨다. 개발자 도구에서 현재 배포의 `/assets/vercel-analytics-*.js`와 `redactPageUrl`의 내보내기 이름을 확인한다. 예를 들어 이름이 `t`라면 콘솔에서 `const { t: redact } = await import('실제 번들 경로')` 실행 후 `setTimeout(() => redact({ url: 'invalid' }))`를 실행한다. 콘솔에서 직접 던진 오류에는 앱 파일 위치가 없다.
5. 네트워크 탭에서 `$exception` 한 건의 청크 ID와 위치를 확인한다. PostHog Error tracking에서 같은 이벤트의 스택이 `apps/web/src/lib/vercel-analytics.ts`의 `new URL` 호출 줄로 복원되는지 확인한다.
6. **이용 통계**를 끄면 오류를 포함한 통계와 녹화가 모두 중단되는지 확인한다. Vercel Web Analytics와 Speed Insights는 이 설정과 별개다.

## 배포 전후 확인

- 배포 전에 배포 대상 Redis에서 [필수 AI 모델과 프롬프트](#필수-ai-모델과-프롬프트-점검)를 확인한다.
- 프리뷰를 포함한 운영 모드 빌드는 `VITE_API_BASE_URL_PROD`를 사용한다. 배포 환경에 맞는 값을 설정하고 브라우저 네트워크 탭에서 요청 주소를 확인한다.
- 대상 API의 `/health`와 `/ready`가 HTTP 200을 반환하고, `/analyzer/remaining-counts`에 `analysis`, `random_sentence`, `explanation` 잔여량이 있는지 확인한다.
- 배포 후 새 API 인스턴스에서 [필수 AI 모델과 프롬프트](#필수-ai-모델과-프롬프트-점검)를 확인한 뒤 분석, 랜덤 문장 생성, 번역·해설을 각각 테스트한다.
- 변경된 기능을 정상 입력과 오류 응답으로 확인한다. 분석 결과는 편집기에서 열고, 토큰과 세그먼트 형식이 바뀌었다면 기존에 저장한 분석도 다시 연다.
- 웹에서 분석과 랜덤 문장 생성을 실행한다. 생성 요청의 문장 수와 주제, 성공 후 잔여량 갱신을 확인한다. 할당량을 차감하는 요청은 검증에 필요한 만큼 호출한다.

### 기능별 모델 ID

API는 할당량을 예약한 뒤 Redis의 `analyzer:model`에서 해당 기능의 모델 ID를 읽으면서 `analyzer:prompt`도 함께 조회한다. 변경한 필드는 다음 요청부터 반영된다. 같은 요청의 재시도에는 처음 읽은 모델을 사용한다.

| 기능           | `analyzer:model` 필드 | 기존 환경에서 이전할 값                                                  | 구조화된 출력                   | `reasoning.effort` |
| -------------- | --------------------- | ------------------------------------------------------------------------ | ------------------------------- | ------------------ |
| 구문 분석      | `analysis`            | `MODEL_ANALYSIS_BASIC`이 없거나 공백이면 `gpt-6-luna`, 그 외에는 기존 값 | `syntax_analysis` (strict)      | `low`              |
| 랜덤 문장 생성 | `random_sentence`     | `MODEL_FAST`                                                             | `sentences` 문자열 배열         | `none`             |
| 번역·해설      | `explanation`         | `MODEL_FAST`                                                             | `sentence_explanation` (strict) | `none`             |

모델 ID는 앞뒤 공백을 제거한 뒤 영문자나 숫자로 시작해야 한다. 이후에는 영문자, 숫자, `.`, `_`, `:`, `-`만 허용한다. 분석에는 `legacy`를 사용할 수 없다. 값이 없거나 형식이 잘못되면 모델 호출 없이 HTTP 500을 반환하고 예약한 할당량을 복구한다.

#### 최초 배포와 롤백

1. 개발과 운영 환경별로 기존 두 변수의 값과 설정 여부를 기록한다. 각 환경의 Redis 관리 화면에서 위 표에 따라 세 필드를 등록한다. 기존 필드는 덮어쓰기 전에 값을 확인한다. 새 환경은 각 기능과 호환되는 모델 ID를 직접 지정한다.
2. 배포할 코드로 [Redis 점검](#필수-ai-모델과-프롬프트-점검)을 실행한다. 통과한 뒤 API를 배포하고 새 인스턴스에서 다시 점검한다.
3. 구문 분석 결과, 요청한 수만큼 생성된 랜덤 문장, 새 문장의 번역·해설을 확인한다. 이전 API 인스턴스가 모두 종료되면 `apps/api/.env`와 Koyeb 서비스 환경 변수에서 `MODEL_ANALYSIS_BASIC`, `MODEL_FAST`만 제거한다.
4. 이전 API로 롤백할 때는 배포 전에 백업한 `MODEL_FAST`를 복원한다. 이전 버전은 랜덤 문장과 해설에 이 값을 공유한다. `MODEL_ANALYSIS_BASIC`도 기존 설정으로 복원하고 기본값을 썼다면 생략한다. Redis 필드는 유지한다.

#### 모델 교체

1. 후보 모델이 표의 구조화된 출력과 추론 옵션을 지원하는지 확인한다. 개발 Redis에서 해당 필드만 바꿔 실제 API를 호출하고 HTTP 200과 출력 형식을 확인한다. 점검 스크립트는 모델 접근 권한이나 옵션 호환성을 검사하지 않는다.
2. 운영 Redis에서 기존 ID를 기록하고 해당 필드만 갱신한다. 점검 후 새 요청으로 결과를 확인한다. 문제가 있으면 같은 필드에 기존 ID를 다시 저장하고 다음 요청으로 확인한다. 서버 재시작은 필요 없다.

### 필수 AI 모델과 프롬프트 점검

배포 전에는 대상 Redis에 접속할 수 있는 환경에서 API와 동일한 `REDIS_HOST`, `REDIS_PORT`, `REDIS_USERNAME`, `REDIS_PASSWORD` 설정을 사용한다. 점검 명령은 환경 변수를 우선 사용하며, `apps/api/.env`가 있으면 거기서 빠진 설정을 읽는다. 설정을 생략하면 `localhost:6379`를 사용하므로 실행 전에 대상 호스트와 포트를 확인한다. 저장소 루트에서 실행한다.

```bash
pnpm --filter syntax-analyzer-api build
pnpm --filter syntax-analyzer-api check:redis-prompts
```

배포 후에는 새 Koyeb 배포의 인스턴스 ID를 확인하고 아래 명령을 실행한다. 인스턴스에 설정된 Redis 연결 정보를 그대로 사용한다. [Koyeb 인스턴스 명령 실행](https://www.koyeb.com/docs/build-and-deploy/cli/reference#koyeb-instances-exec)

```bash
koyeb instances exec INSTANCE_ID node -- -r module-alias/register dist/scripts/checkRedisPrompts.js
```

저장소의 프롬프트 파일은 Redis에 자동으로 반영되지 않는다. 기존 값을 교체할 때는 대상 환경에서 원문을 백업하고 변경한 필드만 갱신한다. 점검 명령은 `analyzer:prompt`의 `analysis_structured`, `analysis_structured_retry`, `random_sentence`, `explanation`과 `analyzer:model`의 세 필드를 읽는다. Redis 쓰기, 모델 호출, 할당량 차감은 없다. 일곱 값이 유효하면 종료 코드 `0`, 누락·공백·모델 ID 형식 오류 또는 Redis 조회 실패 시 `1`을 반환한다. 잘못된 설정은 해시와 필드명만 출력한다.
