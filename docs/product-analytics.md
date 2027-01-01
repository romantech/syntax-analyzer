# 제품 분석 (PostHog) 운영 가이드

도구 비교와 도입 배경은 [#444](https://github.com/romantech/syntax-analyzer/issues/444)에 정리했다. API 계약과 배포 일반 절차는 [API 변경 가이드](api-integration.md)를 참고한다.

## 설정과 배포

- PostHog EU 프로젝트에서 IP 익명화, GeoIP 변환, 세션 리플레이를 켠다. 보관 기간이 앱 안내와 일치하는지 확인한다(이벤트 1년, 녹화 30일).
- PostHog EU 조직의 [Managed Reverse Proxy](https://posthog.com/docs/advanced/proxy)에서 `analytics`, `tracking`, `telemetry`, `posthog`, `ph` 등 차단 목록에 걸리기 쉬운 단어를 피한 중립 서브도메인(예: `<서브도메인>.romantech.net`)을 생성한다.
- Cloudflare DNS에 해당 서브도메인의 CNAME 레코드를 PostHog가 발급한 프록시 대상 주소로 등록하고, 프록시 상태는 **DNS only**(회색 구름)로 둔다. 인증서 발급이 끝나 상태가 `live`가 된 뒤 환경 변수를 전환한다.
- Vercel **Production**에만 `VITE_POSTHOG_PROJECT_TOKEN`과 `VITE_POSTHOG_HOST=https://<서브도메인>.romantech.net`을 설정하고 다시 배포한다. 두 값은 브라우저에 공개되므로 `phc_`로 시작하는 공개 프로젝트 토큰만 사용한다. 직접 EU 주소(`https://eu.i.posthog.com`)도 폴백으로 허용하며, 그 외 PostHog US 호스트·앱 자신의 호스트·공용 호스팅(`*.vercel.app` 등)·타사 도메인은 클라이언트에서 차단한다. Preview에는 설정하지 않는다.
- 프록시 주소를 사용할 때 이벤트에는 `$lib_custom_api_host`를 포함하고, 세션 리플레이 SDK에는 `ui_host: 'https://eu.posthog.com'`을 지정한다.
- 수집을 중단하려면 토큰을 제거하고 다시 배포한다. 기존 탭과 캐시된 앱은 새 빌드로 갱신될 때까지 전송할 수 있다.

### 오류 추적용 소스맵

- Vercel **Production**에 `POSTHOG_PROJECT_ID`(EU 프로젝트 숫자 ID)와 `POSTHOG_API_KEY`(Error tracking 쓰기 권한을 가진 개인 API 키)를 설정한다. 키는 Sensitive로 저장하고 `VITE_` 접두사를 붙이지 않는다.
- 두 값이 있으면 운영 빌드에서 [PostHog 플러그인](https://posthog.com/docs/error-tracking/upload-source-maps/vite)이 원본 소스를 포함한 소스맵을 EU 프로젝트로 전송한다. 업로드 설정은 이용 통계 공유 여부에 영향을 주지 않는다.
- 업로드 실패 시 경고를 남기고 배포를 계속한다. 소스맵은 성공 여부와 관계없이 빌드 결과에서 삭제한다. 배포 후 빌드 로그와 PostHog의 Error tracking → Symbol sets에서 업로드를 확인한다.
- 로컬에서 전송 없이 확인하려면 루트에서 아래 명령을 실행한다. 로그에 업로드 예정 건수가 표시되고 `find apps/web/dist -name '*.map'` 결과가 비어 있어야 한다.

```bash
VERCEL_ENV=production HOG_DRY_RUN=1 POSTHOG_API_KEY=phx_placeholder POSTHOG_PROJECT_ID=123 pnpm --filter syntax-analyzer-web build
```

## 동의 정책과 법령 검토

### 지역별 사전 동의 정책

2026-12-26에 검토한 [#475](https://github.com/romantech/syntax-analyzer/issues/475)의 운영 기준이다. 국가별 법 적용과 예외 인정 여부는 실제 처리 방식에 따라 별도 검토한다.

모든 지역에서 **이용 통계와 화면 활동 기록을 모두 기본으로 꺼 둔다**. 이용 통계는 IP 기반 지역 추정을 포함하며, 화면 활동 기록은 사용자가 별도로 선택해야 시작한다.

- **중국 본토**: [개인정보보호법 제3·38·39조](https://www.samr.gov.cn/zw/zfxxgk/fdzdgknr/bgt/art/2023/art_f374e8245320413181742e6d1baf4366.html)는 역외에서도 중국 내 개인 대상 서비스나 행동 분석에 적용될 수 있다. 국외 제공에 동의를 근거로 삼는 경우 수신자·처리 방식·권리 행사 절차 등을 알리고 별도 동의를 받는다. [당국의 국외 이전 문답](https://www.cac.gov.cn/2026-07/24/c_1786638883119336.htm)
- **캐나다 전역**: [퀘벡 CAI 지침 2.1~2.3절](https://www.cai.gouv.qc.ca/uploads/pdfs/CAI_GU_POL_Confidentialite.pdf?v=1741120394#page=4)은 위치 파악·프로파일링 기능을 기본 해제하고 활성화 방법을 알리도록 안내한다. IP 기반 지역 추정과 클릭·스크롤 재생에 이 기준을 적용하며 주를 구분하지 않는다.
- **한국**: [개인정보 보호법 제28조의8](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029334743)에 따라 동의를 근거로 국외 이전 시 항목·국가·시기·방법·수신자·목적·보유 기간·거부 방법과 효과를 알리고 별도로 동의를 받는다.
- **유럽경제지역(EEA)**: [ePrivacy 지침 제5조 제3항](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?uri=CELEX%3A02002L0058-20091219#page=17)의 단말 정보 저장·접근 원칙을 고려한다. 두 기능 모두 사용자가 요청한 분석에 필수적이지 않다.
- **영국**: [ICO의 저장·접근 기술 예외 지침](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/)상 통계 목적 예외에는 조건이 있다. 방문별 이벤트와 화면 재생에 예외를 적용하지 않는다.
- **미국·일본 등 그 밖의 지역과 국가 미확인**: 자동 수집 근거를 확인한 지역이 없어 두 항목 모두 명시적 선택을 기다린다.

### 국외 이전 검토 사항

- 중국의 [데이터 국외 이전 규정 제10조](https://www.moj.gov.cn/pub/sfbgw/flfggz/flfggzbmgz/202410/t20241030_508738.html)에 따른 영향평가 등 추가 의무와 이전 절차 적용 여부, 기존 동의의 적정성은 별도 검토 대상이다.
- 설정 화면의 수신자(`PostHog Inc.`)와 연락처(`privacy@posthog.com`)는 [PostHog 개인정보 처리방침](https://posthog.com/privacy), 서버 위치는 [EU 호스팅 안내](https://posthog.com/docs/privacy/gdpr-compliance)를 기준으로 한다. [PostHog DPA 제6조](https://posthog.com/dpa)에 따라 PostHog를 이 서비스의 열람·삭제 요청 창구로 안내하지 않고 제목 없는 `mailto:` 링크만 제공한다. [이벤트 보관 기간](https://posthog.com/docs/data/events-retention)은 요금제에 따라 달라질 수 있으므로 운영 설정을 확인한다.
- [PostHog Managed Reverse Proxy](https://posthog.com/docs/advanced/proxy)는 [PostHog 수탁자 목록](https://posthog.com/subprocessors)에 포함된 Cloudflare를 통해 중계된다. 요청 본문은 엣지에 캐시하거나 기록하지 않으며 전달 전 `Cookie` 헤더를 제거하고 최종 수집·저장은 PostHog EU(독일)에서 이뤄진다. 단, Cloudflare 애니캐스트 특성상 유럽 외 지역 사용자의 연결은 가장 가까운 엣지에서 종단된 뒤 독일로 전달되므로 엄격한 엣지 지역 제한이 필요한 경우에는 별도 검토한다.

### 구버전 호환

- 현재 웹 앱은 국가를 조회하지 않고 모든 지역에 사전 동의 정책을 적용한다.
- 캐시된 구버전이 호출하는 [`GET /api/analytics-policy`](../api/analytics-policy.js)는 국가 헤더를 읽지 않고 항상 `{ "requiresConsent": true }`와 `Cache-Control: private, no-store`를 반환한다.

### 동의 배너와 저장 규칙

- 선택 기록이 없으면 첫 접속과 분석 대기 중에는 배너를 띄우지 않고, 첫 AI 분석 결과를 저장·표시한 시점부터 5초 뒤에 **서비스 개선 참여** 배너를 표시한다. 요청 취소·실패·저장 실패·기존 문장/샘플 열람으로는 띄우지 않으며, 5초 안에 화면을 벗어나거나 설정을 저장하면 취소한다. 헤더의 **서비스 개선 설정**은 첫 분석 전에도 열 수 있다.
- 배너에서 바로 거부하거나 **세부 설정**에서 선택한다. 이용 통계를 켜야 화면 활동 기록을 선택할 수 있고, 아무 항목도 켜지 않으면 **공유하지 않고 저장**으로 표시한다.
- 새로 공유하거나 통계만 공유하다 화면 기록을 추가하면 국외 이전에 별도 동의해야 저장할 수 있다. 저장 전 항목을 바꾸면 국외 이전 체크 표시가 해제된다.
- 저장 키는 `syntax-analyzer-analytics-eu-v2`를 유지한다. 거부는 `off`, 기존 동의는 `stats:<UUID>` 또는 `replay:<UUID>`, 국외 이전 동의는 `stats:transfer-v1:<UUID>` 또는 `replay:transfer-v1:<UUID>`다. 설정 오류·잘못된 값·기존 SDK 거부만 남은 경우 전송하지 않으며, 축소·철회에는 재동의를 요구하지 않는다.
- 수신자·이전 국가·이용 목적이 바뀌거나 수집 범위·보관 기간이 늘어나면 변경 전 해당 항목의 전송을 중단하고 동의 버전을 갱신한다. 기존 거부는 유지하고 통계 동의를 화면 기록으로 확대하지 않는다. 동일 범위의 문구 수정에는 재동의를 요구하지 않는다.

### 한도 소진 후 추가 이용 안내

추가 한도 수치와 API 계약(`sharingAvailable`, `X-Analyzer-Statistics`)은 [API 명세](../apps/api/README.md#shared-quota-behavior)를 따른다. PostHog 식별자는 할당량과 연결하지 않으며 수집 차단이나 장애로 한도를 낮추지 않는다.

- 통계를 켜지 않은 상태(미선택 포함)에서 마지막 요청에 성공하면 결과를 먼저 보여 준다. 자동 안내는 세 기능과 같은 출처의 모든 탭을 통틀어 첫 표시부터 24시간에 한 번이며, 서비스 개선 배너가 이미 표시 중이면 자동으로 띄우지 않는다. 소진 안내가 열리면 예정된 배너 표시는 취소한다. Web Locks로 `localStorage` 표시 시각을 갱신할 수 없으면 수동 안내만 제공한다.
- 처음부터 0회이거나 안내를 닫은 경우 소진 문구 옆 **추가 이용 안내**로 다시 연다. 국외 이전 안내를 확인하고 동의란을 체크한 뒤 **이용 통계 공유하기**를 누르면 통계만 켜고 서버에서 잔여량을 다시 조회한다. 닫거나 동의해도 AI 요청은 자동 실행하지 않는다.

## 수집 범위

- **이용 통계**: `/`, `/analyzer`, `/editor`와 각 언어별 경로(`/en`, `/ja`, `/zh-Hans`)의 조회·이탈·체류 시간, 스크롤 깊이(`$prev_pageview_max_content_percentage`, `$prev_pageview_max_scroll_percentage`), 유입 도메인, 기기 유형, GeoIP 추정 위치, 웹 성능(`$web_vitals`)을 포함한다. 스크롤 깊이는 픽셀 크기 없이 0~1 비율만 기록하며, 홈은 `<main>` 스냅 컨테이너, 모바일 편집기는 문장 영역 `ScrollArea`, 분석기와 데스크톱 편집기는 `window`를 기준으로 계산한다. 탭마다 임시 ID를 사용하며 새로고침하면 ID가 바뀐다.
- **비식별·마스킹**: 통계에는 입력 문장, 분석 결과, 번역·해설, 오류 원문, 문장 ID, 쿼리·해시를 보내지 않는다. **화면 활동 기록**은 UI와 클릭·스크롤을 기록하되 입력값, 주제 태그, 생성된 랜덤 문장, 내 문장 원문과 번역·해설, 민감한 속성(`aria-label`, `title` 등)과 사용자 문장 링크 ID는 가린다. 콘솔 로그와 네트워크 본문·헤더는 기록하지 않는다.
- **오류 추적**: **이용 통계**가 켜져 있으면 처리되지 않은 브라우저 예외(`onerror`), Promise 거부(`onunhandledrejection`), React 오류 경계가 처리한 렌더링 오류(`react`)를 [`$exception`](https://posthog.com/docs/error-tracking/capture)으로 보낸다(같은 오류 객체는 1회만 전송, 녹화 SDK 오류 자동 수집 비활성화). 표준 오류 유형(`DOMException` 포함)과 처리 여부·발생 경로(`mechanism.type`)만 기록하고, 소스맵 플러그인이 등록한 같은 출처의 앱 파일만 파일명·청크 ID·줄·열을 덧붙인다(`ErrorEvent`에 오류 객체가 없어도 등록된 앱 청크 위치가 있으면 복원). 메시지·중첩 오류·함수명·요청·응답 본문은 제외하며 알 수 없는 유형은 `Error`로 기록한다. `ResizeObserver loop` 알림, 교차 출처 `Script error.`, 비-`Error` 값, 브라우저 확장·주입 스크립트 오류, 소스맵 청크가 등록된 운영 빌드에서 앱 프레임이 없는 미처리 `window` 오류·거부는 수집하지 않으며, 서비스 워커 등록 실패는 내부에서 무시한다.

분석기와 편집기의 AI 분석 요청(`analysis_requested`)에는 화면과 언어를 기록한다. 요청당 결과는 최대 한 건이며 공유 중단이나 탭 종료로 누락될 수 있다.

| 결과 이벤트               | 기록 시점                                          |
| ------------------------- | -------------------------------------------------- |
| `analysis_saved`          | 브라우저에 분석 결과를 저장했을 때                 |
| `analysis_request_failed` | 요청이 실패하거나 응답이 유효하지 않을 때          |
| `analysis_save_failed`    | 응답을 받았지만 브라우저에 저장하지 못했을 때      |
| `analysis_skipped`        | 편집 중 변경 등으로 편집기가 결과 적용을 건너뛸 때 |

## 검증

### 자동화 테스트

동의 배너, 세부 설정, 국외 이전 체크, 한도 소진 안내, 이벤트·예외 전송, 민감 정보 마스킹과 전송 차단 내성은 Chrome과 모바일 WebKit 브라우저 테스트로 검증한다.

```bash
pnpm --filter syntax-analyzer-web test:browser product-analytics.spec.ts quota-sharing.spec.ts
```

### 운영 배포 후 확인

실제 PostHog EU 프로젝트, Reverse Proxy, Replay 마스킹, 소스맵 스택 복원은 운영 배포 후 수동으로 확인한다.

1. 새 브라우저 프로필에서 선택 전 국가 조회와 PostHog 요청이 없는지 확인한다. 구버전용 `GET /api/analytics-policy`를 별도로 호출하면 SPA HTML 대신 `{ "requiresConsent": true }`를 반환해야 한다.
2. 상단 방패 버튼이나 모바일 더보기 메뉴의 **서비스 개선 설정**에서 **이용 통계**만 선택하고 국외 이전에 동의한 뒤 저장한다. 홈에서 스크롤한 뒤 합성 문장을 분석하고 편집기로 이동한다. 네트워크 탭에서 프록시 서브도메인(`https://<서브도메인>.romantech.net`)으로 전송된 `$pageview`, `analysis_requested`, `analysis_saved`, `$pageleave`, 편집기 `$pageview`의 응답과 세션 ID, `$lib_custom_api_host`, `$prev_pageview_max_content_percentage`, `$prev_pageview_max_scroll_percentage`를 확인한다.
3. PostHog Activity에서 이벤트 UUID와 GeoIP 국가를 대조하고, Web Analytics에서 경로별 조회·체류 시간·스크롤 깊이와 Health 화면(`Scroll depth`, `Reverse proxy`)의 통과 상태를 확인한다. **화면 활동 기록**을 추가하고 국외 이전에 다시 동의한 뒤 저장한다. 프록시 서브도메인으로 `/array/<토큰>/config`와 `/s/` 요청이 정상 응답하고, Replay에서 UI·구문 태그·샘플 문장은 정상 표시되면서 입력값·내 문장·생성 문장·해설이 가려지는지 확인한다.
4. **화면 활동 기록**만 끄고 앱 번들에서 테스트 오류를 한 번 발생시킨다. 개발자 도구에서 현재 배포의 `/assets/vercel-analytics-*.js`와 `redactPageUrl`의 내보내기 이름을 확인한다. 예를 들어 이름이 `t`라면 콘솔에서 `const { t: redact } = await import('실제 번들 경로')` 실행 후 `setTimeout(() => redact({ url: 'invalid' }))`를 실행한다. 콘솔에서 직접 던진 오류에는 앱 파일 위치가 없다.
5. 네트워크 탭에서 `$exception` 한 건의 청크 ID와 위치를 확인한다. PostHog Error tracking에서 같은 이벤트의 스택이 `apps/web/src/lib/vercel-analytics.ts`의 `new URL` 호출 줄로 복원되는지 확인한다.
6. **이용 통계**를 끄면 오류를 포함한 통계와 녹화가 모두 중단되는지 확인한다. Vercel Web Analytics와 Speed Insights는 이 설정과 별개다.
