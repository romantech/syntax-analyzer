# 제품 분석 도구 선정과 수집 범위

[이슈 #444](https://github.com/romantech/syntax-analyzer/issues/444) · [이슈 #478](https://github.com/romantech/syntax-analyzer/issues/478) · 2026-12-20 검토 · 지역에 따라 PostHog 수집 전 동의 확인

**PostHog Cloud 무료 플랜을 1차 도입 대상으로 선정한다.** 방문자가 어떤 화면을 얼마나 오래 사용하는지, 분석을 요청한 뒤 결과가 브라우저에 저장되는 비율을 측정한다. 저장률이 낮을 때 API 오류, 브라우저 저장 오류, 편집 중 변경으로 인한 적용 생략 중 어디부터 개선할지 판단할 수 있다.

기존 [Vercel Web Analytics와 Speed Insights](../apps/web/src/index.tsx)는 각각 유입·국가별 방문 통계와 웹 성능 측정에 계속 사용한다. PostHog는 브라우저에 저장한 선택과 지역별 설정에 따라 방문·분석 통계와 세션 리플레이를 시작한다. 사용자는 녹화만 끄거나 두 기능을 모두 끌 수 있다.

## 설정과 검증

- 이용 통계를 켜면 앱이 PostHog의 **Web vitals autocapture** 설정과 관계없이 `$web_vitals`를 직접 전송한다.
- 상단 방패 버튼 또는 모바일 더보기 메뉴에서 **서비스 개선 설정**을 연다. 통계 공유를 켜면 GeoIP로 대략적인 접속 지역을 추정한다. **화면 활동 기록**을 해제하고 저장하면 화면 기록만 중단된다. **이용 통계**를 해제하고 저장하면 둘 다 중단된다. 기존 Vercel 통계는 이 설정과 별개다.
- `pnpm dev:mock`은 테스트용 토큰과 로컬 경로 `/api/mock-analytics`, `/api/mock-posthog/`를 사용한다. 서버는 본문을 저장하지 않는다. `pnpm --filter syntax-analyzer-web test:browser product-analytics.spec.ts`로 첫 진입과 동의 직후의 조회, 브라우저 뒤로·앞으로 가기, 이탈과 복원, 마스킹, 실패 유형, 다른 탭에서의 공유 중단을 확인한다.
- 실제 연동에는 **EU 프로젝트**의 공개 프로젝트 토큰(`phc_`로 시작)이 필요하다. 개인 API 키나 시크릿 키는 사용하지 않는다. `VITE_` 변수는 브라우저 번들에 포함된다.
- 로컬에서만 연동하려면 루트의 Git 제외 파일 `.env.posthog.local`에 아래 두 변수를 넣고 `pnpm --filter syntax-analyzer-web exec vite build --mode posthog`로 빌드한다. 이 파일은 기본 개발 서버나 일반 빌드가 읽지 않는다. Vite 미리보기에는 지역 판별 함수가 없어 선택 기록이 없으면 동의 배너가 표시된다. 허용하면 실제 프로젝트로 전송된다.
- EU 프로젝트에서 IP 익명화, GeoIP 변환, 세션 리플레이를 켠다. 이벤트 보관 1년과 녹화 보관 30일이 설정 안내와 일치하는지 확인한다. 실제 연동 검증에는 합성 문장만 사용한다. Activity에서 `analysis_requested`와 `analysis_saved`의 위치와 세션 정보를 확인하고, Replay에서 문장·해설·입력값이 가려졌는지 확인한다.
- Vercel **Production** 환경에만 `VITE_POSTHOG_PROJECT_TOKEN`과 `VITE_POSTHOG_HOST=https://eu.i.posthog.com`을 설정하고 웹을 다시 빌드한다. 일반 개발 모드와 토큰 또는 EU 주소가 없는 빌드에서는 공유 설정을 표시하지 않는다. Preview도 배포용 빌드이므로 두 값을 설정하면 전송이 가능하다.
- 중단하려면 토큰을 제거하고 다시 배포한다. 기존 탭과 캐시된 앱은 새 빌드로 갱신될 때까지 이전 설정을 사용할 수 있다.

### 지역별 동의 배너

- 저장된 선택이 없으면 Vercel의 [지역 판별 함수](../api/analytics-policy.js)가 [접속 IP 기반 국가 코드](https://vercel.com/docs/headers/request-headers#x-vercel-ip-country)를 확인한다. 브라우저에는 사전 동의 필요 여부만 반환한다. 공유 설정을 읽지 못하거나 저장된 값이 잘못된 경우에는 수집하지 않는다.
- 유럽경제지역(EU 27개국·아이슬란드·리히텐슈타인·노르웨이), 영국, 한국 및 판별 실패 시 배너를 표시한다. 응답을 기다리는 동안 PostHog 전송과 녹화 모듈 로드를 보류한다. 그 밖의 지역은 배너 없이 두 기능을 켠다. 기본 활성화는 명시적 동의 기록으로 저장하지 않는다.
- **서비스 개선 참여** 배너에서 **동의하지 않기**와 **동의하기**는 같은 크기와 스타일로 제공한다. **세부 설정**을 누르면 두 항목이 모두 해제된 상태로 열리고 통계만 공유할 수 있다. 취소하면 배너가 유지된다. 선택 전 활동을 소급해 전송하지 않는다.
- `MOCK_ANALYTICS_COUNTRY=KR pnpm dev:mock`으로 배너를 확인한다. 기본 목 국가는 미국이다. 기존 선택이 없는 새 브라우저 컨텍스트에서 테스트한다. 거부한 뒤 새로고침해도 배너와 PostHog 요청이 없어야 한다.
- [#472](https://github.com/romantech/syntax-analyzer/issues/472)의 추가 이용량은 실제 지급 기능이 제공될 때 안내한다. 현재 선택에 따라 이용 한도가 달라지지 않는다.

## 비용과 대안

[분석 전역 한도](../apps/api/src/services/redis/redisDefaults.ts)인 하루 100회를 30일간 모두 사용하고 매번 요청과 결과를 기록하면 월 6,000건이다. 방문 통계는 화면 조회와 이탈에 각각 한 건씩 추가된다. 실패 후 [할당량 복구](../apps/api/src/services/redis/analyzerQuota.ts), 재시도, 다른 기능 이벤트에 따라 실제 건수는 달라진다. 아래는 공개 요금 기준이며 실제 트래픽과 팀 청구액은 확인하지 않았다.

| 후보                                                                         | 무료 범위와 비용(USD)                                                                                                                                                                        | 이 앱에서의 장점과 부담                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [PostHog](https://posthog.com/docs/product-analytics/pricing)                | 월 100만 건 무료. 유료 전환 시 다음 100만 건은 1,000건당 $0.05                                                                                                                               | [퍼널](https://posthog.com/docs/product-analytics/funnels)을 화면·언어별로 나누고, 추후 [저장 후 재사용](https://posthog.com/docs/product-analytics/retention)을 정의할 수 있다. [리플레이 사용량](https://posthog.com/docs/session-replay/pricing)은 별도로 관리한다.                                                             |
| [Umami Cloud](https://umami.is/pricing)                                      | Hobby 월 10만 건, 1개 사이트, 6개월 보관. Pro 월 $20에 100만 건 포함                                                                                                                         | [쿠키 없이](https://docs.umami.is/docs/faq) 이벤트·퍼널을 지원한다. [기본 재방문 보고서](https://docs.umami.is/docs/retention)는 첫 방문일 기준이다. 직접 운영하면 DB와 백업도 관리해야 한다.                                                                                                                                      |
| [GA4](https://marketingplatform.google.com/about/analytics/)                 | 표준 무료. [이벤트당 매개변수 25개](https://support.google.com/analytics/answer/9267744), [탐색 쿼리당 1,000만 건 초과 시 샘플링 가능](https://support.google.com/analytics/answer/12229528) | 유입 경로와 [전환 퍼널](https://support.google.com/analytics/answer/9327974)을 함께 볼 때 유리하다. 기존 유입 통계와 겹치며 [자동 페이지뷰](https://developers.google.com/analytics/devguides/collection/ga4/views)와 [쿠키 동의 설정](https://developers.google.com/tag-platform/security/concepts/consent-mode)을 관리해야 한다. |
| [Microsoft Clarity](https://learn.microsoft.com/en-us/clarity/faq)           | 무료, 트래픽 제한 없음                                                                                                                                                                       | 히트맵과 녹화로 조작 문제를 찾기 좋다. 문장과 결과가 화면 곳곳에 있어 [마스킹](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking)과 [지역별 동의 신호](https://learn.microsoft.com/en-us/clarity/setup-and-installation/consent-mode)를 계속 점검해야 한다.                                         |
| [Vercel Web Analytics](https://vercel.com/docs/analytics/limits-and-pricing) | Hobby 팀 월 5만 건, 커스텀 이벤트 미지원. Pro는 사용량 크레딧 적용 전 1,000건당 $0.03                                                                                                        | 기존 연동을 재사용할 수 있다. 기본 Pro는 이벤트당 속성 2개, [방문 세션은 24시간 후 폐기](https://vercel.com/docs/analytics/privacy-policy)되어 주간 재방문 측정에 제약이 있다.                                                                                                                                                     |
| [Betterloop](https://betterloopai.com/docs)                                  | 무료 프로젝트 월 1만 건, Pro 월 50만 건. 초과 시 수집 중단                                                                                                                                   | [직접 전송](https://betterloopai.com/docs/api)으로 실패 유형을 분리할 수 있다. [기본 탭 단위 ID](https://betterloopai.com/docs/privacy)로는 여러 날에 걸친 재방문을 연결하기 어렵다.                                                                                                                                               |

위 예시의 이벤트 수는 Umami 무료 한도에도 들어간다. PostHog를 선택한 이유는 첫 저장과 이후 저장을 각각 기준 이벤트로 지정할 수 있고, [Capture API v1](https://posthog.com/docs/api/capture-v1)으로 분석 이벤트의 전송 필드를 제한할 수 있기 때문이다. 다만 [무료 플랜의 이벤트 보관 기간은 1년으로 고정](https://posthog.com/docs/data/events-retention)되며 만료 즉시 삭제되지는 않는다. 더 짧은 보관이 필요하면 활성화 전에 플랜과 후보를 재검토한다.

## 방문 통계

- 통계 공유를 시작하면 현재 화면에서 `$pageview`를 한 번 보낸다. [라우터](../apps/web/src/index.tsx)에서 경로 이동이 끝날 때 이전 화면의 `$pageleave`와 새 화면의 `$pageview`를 보낸다. 뒤로·앞으로 가기도 포함한다. 쿼리와 해시만 바뀌거나 녹화 설정만 변경하면 조회를 추가하지 않는다.
- [URL 처리 규칙](../apps/web/src/lib/vercel-analytics.ts)에 따라 `$current_url`에는 사이트 오리진과 `/`, `/analyzer`, `/editor` 중 하나만 넣는다. 편집 항목을 바꾸면 새 조회로 세되 항목 ID는 제외한다. 그 밖의 경로에서는 조회를 기록하지 않는다.
- `$referring_domain`에는 브라우저가 제공한 외부 유입 도메인만 넣는다. 원본 참조 URL과 캠페인 매개변수는 보내지 않는다. `$device_type`은 브라우저 정보에서 추정한 데스크톱·모바일·태블릿 구분이다.
- `pagehide`에서 마지막 이탈을 `keepalive`로 전송하고 브라우저 캐시에서 복원되면 조회를 다시 시작한다. 체류 시간(`$prev_pageview_duration`, 초)은 공유가 켜진 동안 조회부터 이탈까지의 경과 시간으로, 백그라운드 시간도 포함한다. 공유를 철회하면 진행 중인 조회를 폐기한다. 강제 종료나 전송 차단으로 이탈 이벤트가 누락될 수 있다.
- 방문자 수는 탭 메모리의 임시 ID 기준이다. 같은 사람도 새 탭과 새로고침에서 별도로 집계된다. 클릭 자동 수집은 꺼져 있어 짧은 단일 페이지 방문 중 클릭이 있어도 이탈로 집계될 수 있다.

### 운영 배포 후 확인

1. 배포된 번들의 공개 토큰과 EU 수집 주소를 PostHog 프로젝트 설정과 대조한다. 기존 서비스 워커의 캐시를 피하려면 새 브라우저 프로필을 사용한다.
2. 통계만 허용하고 분석기에서 합성 문장을 분석해 편집기로 이동한다. 브라우저 네트워크에서 `$pageview`, `analysis_requested`, `analysis_saved`, `$pageleave`와 편집기 `$pageview`의 UUID, 세션 ID, [이벤트별 수집 응답](https://posthog.com/docs/api/capture-v1)을 확인한다.
3. PostHog Activity에서 같은 UUID가 수신됐는지 확인한다. Web Analytics에서 경로별 조회, 방문자, 유입 도메인, 국가·기기, 체류 시간과 이탈률을 점검하고 Installation Health에서 `$pageview` 경고가 해소됐는지 확인한다.

## 분석 요청과 저장

[분석기](../apps/web/src/features/syntax-analyzer/hooks/use-analysis-form.ts)와 [편집기](../apps/web/src/features/syntax-editor/components/editor-ai-analysis.tsx)의 AI 분석에만 적용한다. 각 요청의 `onMutate`에서 시작 화면 `surface`(`analyzer`, `editor`), UI 언어 `language`(`ko`, `en`, `ja`, `zh-Hans`), 시작 시각, 공유 설정을 보관한다. 결과에도 시작 당시의 화면과 언어를 사용한다.

| 이벤트                    | 한 번 기록하는 시점                                                                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `analysis_requested`      | 확인을 마치고 실제 분석 mutation이 시작될 때. 입력 검증 실패, 확인 취소, 잔여량 부족으로 실행되지 않은 요청, 목록에 수동 추가는 제외한다.                        |
| `analysis_saved`          | 분석기의 `saveUserAnalysis`가 성공하거나 편집기의 `saveHistorySegmentAtom`이 `saved`를 반환할 때. 분석기는 다른 화면으로 이동한 뒤에도 저장에 성공하면 포함한다. |
| `analysis_request_failed` | 요청 자체가 실패하거나 편집기가 응답 토큰 불일치를 감지할 때. `reason`은 `network`, `4xx`, `5xx`, `invalid_response`, `other`로 제한한다.                        |
| `analysis_save_failed`    | API 성공 후 분석기 저장이 실패하거나 편집기에서 `storage-error`가 발생할 때.                                                                                     |
| `analysis_skipped`        | 편집기에서 이동·선택 변경·편집·삭제·충돌로 결과를 적용하지 않을 때. 저장 시점의 `missing`, `conflict`도 포함한다.                                                |

- 요청마다 결과는 최대 한 건이다. 응답 또는 오류를 받은 시점에 `performance.now()`로 경과 시간을 계산하고 결과에 `latency` 구간만 붙인다(`<3s`, `3–<10s`, `10–<30s`, `≥30s`). 저장·화면 전환 시간은 제외한다.
- [공용 mutation](../apps/web/src/features/syntax-analyzer/api/create-analysis.ts)과 호출부 양쪽에 같은 이벤트를 넣지 않는다. 두 호출부에서 기존 요청별 문맥을 유지하고, 토스트·라우팅·공용 저장 함수·캐시 갱신에서는 기록하지 않는다.
- 서버는 [기존 요청 로그](api-integration.md#api-요청-로그)로 상태 코드와 처리 시간을 점검한다. 모델 재시도와 할당량 복구는 별도 제품 이벤트로 세지 않는다.

### 지표 해석

- **요청 대비 저장률**은 같은 기간의 `analysis_saved / analysis_requested`로 근사한다. 실패·생략도 요청 수로 나눠 화면과 언어별로 비교한다. 탭 종료, 공유 중단, 차단, 기간 경계 때문에 결과가 비어도 실패로 간주하지 않는다.
- **세션 전환율**은 요청을 보낸 임시 ID 중 5분 내 저장까지 도달한 ID의 비율로 본다. 한 세션의 여러 시도가 섞일 수 있어 요청별 저장률과 따로 표시한다. PostHog 표본에 Vercel의 전체 방문자 수를 분모로 쓰지 않는다.
- **국가별 유입**은 [Vercel 국가 통계](https://vercel.com/docs/analytics/using-web-analytics)로 본다. PostHog GeoIP는 통계 공유가 켜진 사용자의 위치별 분석 저장률을 비교하는 데 사용한다. IP 기반 추정 위치와 UI 언어는 따로 본다.

## 전송과 개인정보 보호

- 접속 국가는 VPN이나 프록시의 영향을 받는다. 지역 목록은 앱의 초기 운영 정책이며 운영 전 대상 지역별 사전 동의 요건을 검토한다. [프랑스 CNIL의 세션 리플레이 권고 5절](https://www.cnil.fr/sites/default/files/2026-11/rejeu_session_recommandation.pdf#page=6)과 [GDPR 전문 32항](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/)을 참고한다.
- 공유 중단 시 `localStorage`에 `off`를 저장한다. 통계만 켠 설정과 기존 SDK의 거부 기록도 유지한다. 사이트 데이터를 모두 지우고 다시 방문하면 지역을 다시 판별한다.
- [전송 모듈](../apps/web/src/lib/product-analytics.ts)은 저장한 설정값과 별개로 탭 메모리에 임시 ID를 만들고 새로고침이나 통계 공유 철회 후 재동의 시 새 ID를 사용한다. 다른 탭을 포함해 요청 도중 공유를 껐다가 다시 켜면 해당 요청의 결과는 전송하지 않는다.
- 브라우저에서 전용 `fetch`로 프로젝트 리전의 `/i/v1/analytics/events`에 전송한다. 공개 프로젝트 토큰과 v1 필수 헤더·시각·UUID를 사용한다. 수집용 ID는 앱의 ID와 독립적으로 생성한다. 통계만 켜도 방문과 분석 이벤트에 UUIDv7 `session_id`를 넣는다. 녹화를 켜면 SDK에도 이 값을 전달해 같은 세션의 녹화를 연결한다. 각 이벤트에는 임시 `distinct_id`, 고정 `event`, 허용한 `properties`, `options.process_person_profile: false`를 사용한다.
- [IP 저장과 GeoIP 변환](https://posthog.com/docs/privacy/data-collection)은 별개다. PostHog는 전송 과정에서 받은 접속 IP로 위치를 추정하며 프로젝트의 IP 익명화 설정을 유지한다.
- [인증 정보를 포함하는 앱용 Axios](../apps/web/src/lib/axios.ts)를 쓰지 않는다. `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`를 설정하고 입력 문장·토큰·주제·결과·번역·해설·오류 원문·원본 URL·문장 ID·API 요청 ID·할당량 쿠키를 보내지 않는다.
- [편집기 경로](../apps/web/src/routes/paths.ts)에 문장 ID가 들어가므로 기존 [Analytics](https://vercel.com/docs/analytics/privacy-policy)와 [Speed Insights](https://vercel.com/docs/speed-insights/package)의 `beforeSend`에서 편집기 경로를 `/editor`로 통일한다. 쿼리와 해시를 제거하고 알 수 없는 경로의 이벤트는 건너뛴다.
- [녹화 모듈](../apps/web/src/lib/session-replay.ts)은 녹화가 켜졌을 때만 SDK를 불러온다. 페이지뷰와 클릭 분석 이벤트를 자동 생성하지 않는다. 녹화에는 화면 구조, 클릭 위치, 스크롤, 화면 크기와 시각이 남는다. [전체 텍스트와 입력값을 가리고](https://posthog.com/docs/session-replay/privacy) 접근성 라벨과 링크 등 속성을 비우며 이미지·영상·캔버스·iframe은 차단한다. 페이지 주소에는 위와 같은 경로 제한을 적용한다. 콘솔 로그, 네트워크 본문과 헤더는 기록하지 않는다.
- 운영 전에 수집 목적·항목·수신자·이전 국가·보관 기간·철회 및 삭제 절차를 안내한다. 적용 지역의 [개인정보 국외 이전 근거](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1029332483)와 [기기 저장·접근 동의 예외 조건](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/)은 따로 확인한다.

## 성능과 운영

테스트용 EU 설정으로 웹을 빌드했을 때 `posthog-js@1.466.2`의 녹화 전용 청크는 gzip 기준 약 139 kB였다. 이 파일은 [서비스 워커의 사전 캐시](../apps/web/vite.config.ts)에서 제외한다. 통계만 선택한 경우 SDK를 불러오지 않고 방문·분석 이벤트를 직접 전송한다. 녹화 SDK의 일괄 전송을 끄고 공유 중단 시 재시도도 중단한다.

EU 수집 주소에 로컬 개발 오리진으로 CORS 사전 요청을 보내 v1 필수 헤더와 POST 허용을 확인했다. 이 확인만으로는 이벤트 수신을 검증할 수 없다.

분석 이벤트는 전송을 기다리거나 재전송용으로 저장하지 않는다. 수집 서버가 느리거나 차단돼도 분석·저장·이동은 그대로 끝나야 한다. 운영 중에는 이벤트 누락과 월간 사용량을 함께 확인한다.

## 확장 판단

| 다음 질문                            | 추가할 이벤트와 기준                                                                                                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 요청 전에 어디서 이탈하는가?         | `/analyzer`의 `$pageview` → `analysis_requested` → `analysis_saved` 순서로 같은 임시 ID의 전환을 본다.                                                                                        |
| 예문을 실제로 사용하는가?            | 편집기에서 직접 선택해 열린 `sample_opened`와 분석기 입력란에 반영한 `generated_sentence_used`를 분리한다. 자동 복원·목록 조회·교체 취소는 제외한다.                                          |
| 언어를 바꾸거나 크레딧이 소진되는가? | `language_changed`는 직접 변경에 성공한 경우만 이전·새 언어로 기록한다. `quota_exhausted`는 확인된 잔여량이 0인 안내가 보일 때 기능별로 한 번 기록하고, 양수로 회복되기 전 재조회는 무시한다. |
| 저장 후 다음 주에도 사용하는가?      | 현재 메모리 ID로는 측정할 수 없다. 지속 ID의 필요성·동의·삭제 절차를 재검토한 뒤 첫 저장 주의 브라우저 중 다음 주에도 저장한 비율을 측정한다. 기기 간 동일인 추적은 제외한다.                 |
