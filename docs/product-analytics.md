# 제품 분석 도구 선정과 수집 범위

[이슈 #444](https://github.com/romantech/syntax-analyzer/issues/444) · 2026-12-18 검토 · 도입 전 제안

**PostHog Cloud 무료 플랜을 1차 도입 대상으로 선정한다.** 먼저 분석을 요청한 뒤 결과가 브라우저에 저장되는 비율을 측정한다. 저장률이 낮을 때 API 오류, 브라우저 저장 오류, 편집 중 변경으로 인한 적용 생략 중 어디부터 개선할지 판단할 수 있다.

기존 [Vercel Web Analytics와 Speed Insights](../apps/web/src/index.tsx)는 각각 유입·국가별 방문 통계와 웹 성능 측정에 계속 사용한다. PostHog에는 사용자가 동의한 기능 이벤트만 전송한다. 실제 연동은 후속 작업으로 진행한다.

## 비용과 대안

[분석 전역 한도](../apps/api/src/services/redis/redisDefaults.ts)인 하루 100회를 30일간 모두 사용하고 매번 요청과 결과를 기록하면 월 6,000건이다. 실패 후 [할당량 복구](../apps/api/src/services/redis/analyzerQuota.ts), 재시도, 다른 기능 이벤트에 따라 실제 건수는 달라진다. 아래는 공개 요금 기준이며 실제 트래픽과 팀 청구액은 확인하지 않았다.

| 후보                                                                         | 무료 범위와 비용(USD)                                                                                                                                                                        | 이 앱에서의 장점과 부담                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [PostHog](https://posthog.com/docs/product-analytics/pricing)                | 월 100만 건 무료. 유료 전환 시 다음 100만 건은 1,000건당 $0.05                                                                                                                               | [퍼널](https://posthog.com/docs/product-analytics/funnels)을 화면·언어별로 나누고, 추후 [저장 후 재사용](https://posthog.com/docs/product-analytics/retention)을 정의할 수 있다. IP 저장과 위치 추정을 각각 꺼야 한다.                                                                                                             |
| [Umami Cloud](https://umami.is/pricing)                                      | Hobby 월 10만 건, 1개 사이트, 6개월 보관. Pro 월 $20에 100만 건 포함                                                                                                                         | [쿠키 없이](https://docs.umami.is/docs/faq) 이벤트·퍼널을 지원한다. [기본 재방문 보고서](https://docs.umami.is/docs/retention)는 첫 방문일 기준이다. 직접 운영하면 DB와 백업도 관리해야 한다.                                                                                                                                      |
| [GA4](https://marketingplatform.google.com/about/analytics/)                 | 표준 무료. [이벤트당 매개변수 25개](https://support.google.com/analytics/answer/9267744), [탐색 쿼리당 1,000만 건 초과 시 샘플링 가능](https://support.google.com/analytics/answer/12229528) | 유입 경로와 [전환 퍼널](https://support.google.com/analytics/answer/9327974)을 함께 볼 때 유리하다. 기존 유입 통계와 겹치며 [자동 페이지뷰](https://developers.google.com/analytics/devguides/collection/ga4/views)와 [쿠키 동의 설정](https://developers.google.com/tag-platform/security/concepts/consent-mode)을 관리해야 한다. |
| [Microsoft Clarity](https://learn.microsoft.com/en-us/clarity/faq)           | 무료, 트래픽 제한 없음                                                                                                                                                                       | 히트맵과 녹화로 조작 문제를 찾기 좋다. 문장과 결과가 화면 곳곳에 있어 [마스킹](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking)과 [지역별 동의 신호](https://learn.microsoft.com/en-us/clarity/setup-and-installation/consent-mode)를 계속 점검해야 한다.                                         |
| [Vercel Web Analytics](https://vercel.com/docs/analytics/limits-and-pricing) | Hobby 팀 월 5만 건, 커스텀 이벤트 미지원. Pro는 사용량 크레딧 적용 전 1,000건당 $0.03                                                                                                        | 기존 연동을 재사용할 수 있다. 기본 Pro는 이벤트당 속성 2개, [방문 세션은 24시간 후 폐기](https://vercel.com/docs/analytics/privacy-policy)되어 주간 재방문 측정에 제약이 있다.                                                                                                                                                     |
| [Betterloop](https://betterloopai.com/docs)                                  | 무료 프로젝트 월 1만 건, Pro 월 50만 건. 초과 시 수집 중단                                                                                                                                   | [직접 전송](https://betterloopai.com/docs/api)으로 실패 유형을 분리할 수 있다. [기본 탭 단위 ID](https://betterloopai.com/docs/privacy)로는 여러 날에 걸친 재방문을 연결하기 어렵다.                                                                                                                                               |

위 예시의 이벤트 수는 Umami 무료 한도에도 들어간다. PostHog를 선택한 이유는 첫 저장과 이후 저장을 각각 기준 이벤트로 지정할 수 있고, [Capture API v1](https://posthog.com/docs/api/capture-v1)으로 브라우저 SDK 없이 전송 필드를 제한할 수 있기 때문이다. 다만 [무료 플랜의 이벤트 보관 기간은 1년으로 고정](https://posthog.com/docs/data/events-retention)되며 만료 즉시 삭제되지는 않는다. 더 짧은 보관이 필요하면 활성화 전에 플랜과 후보를 재검토한다.

## 1차 구현 범위

[분석기](../apps/web/src/features/syntax-analyzer/hooks/use-analysis-form.ts)와 [편집기](../apps/web/src/features/syntax-editor/components/editor-ai-analysis.tsx)의 AI 분석에만 적용한다. 각 요청의 `onMutate`에서 시작 화면 `surface`(`analyzer`, `editor`), UI 언어 `language`(`ko`, `en`, `ja`, `zh-Hans`), 시작 시각, 동의 상태를 보관한다. 결과에도 시작 당시의 화면과 언어를 사용한다.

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

- **요청 대비 저장률**은 같은 기간의 `analysis_saved / analysis_requested`로 근사한다. 실패·생략도 요청 수로 나눠 화면과 언어별로 비교한다. 탭 종료, 동의 철회, 차단, 기간 경계 때문에 결과가 비어도 실패로 간주하지 않는다.
- **세션 전환율**은 요청을 보낸 임시 ID 중 5분 내 저장까지 도달한 ID의 비율로 본다. 한 세션의 여러 시도가 섞일 수 있어 요청별 저장률과 따로 표시한다. 동의자 표본에 Vercel의 전체 방문자 수를 분모로 쓰지 않는다.
- **국가별 유입**은 [Vercel 국가 통계](https://vercel.com/docs/analytics/using-web-analytics)로만 본다. UI 언어별 저장률과 개인 단위로 연결하거나 언어로 국가를 추정하지 않는다.

## 전송과 개인정보 보호

- 기본값은 꺼짐이다. 운영 환경에서만 명시적으로 활성화하며, 선택 동의 전·거부 시 PostHog 요청을 보내지 않는다. 거부해도 모든 기능을 제공하고 설정에서 철회할 수 있게 한다.
- 동의할 때 메모리에 임의 UUID를 만들고 문서를 다시 열거나 동의를 철회하면 폐기한다. 요청 시작과 결과 전송 시 같은 동의가 유지될 때만 결과를 보낸다. 철회 후 재동의해도 이전 요청은 제외한다. 다른 탭의 철회도 반영한다.
- 브라우저에서 전용 `fetch`로 프로젝트 리전의 `/i/v1/analytics/events`에 전송한다. 공개 프로젝트 토큰과 v1 필수 헤더·시각·UUID를 사용한다. 수집용 ID는 앱의 ID와 독립적으로 생성한다. 각 이벤트에는 임시 `distinct_id`, 고정 `event`, 허용한 `properties`, `options.process_person_profile: false`를 사용한다.
- [IP 저장과 GeoIP 변환](https://posthog.com/docs/privacy/data-collection)은 프로젝트에서 각각 끈다. 전송 과정에서 수집 서버가 접속 IP를 받는다는 점도 안내한다.
- [인증 정보를 포함하는 앱용 Axios](../apps/web/src/lib/axios.ts)를 쓰지 않는다. `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`를 설정하고 입력 문장·토큰·주제·결과·번역·해설·오류 원문·페이지 URL·문장 ID·API 요청 ID·할당량 쿠키를 보내지 않는다.
- [편집기 경로](../apps/web/src/routes/paths.ts)에 문장 ID가 들어가며 현재 앱은 `beforeSend`를 설정하지 않는다. 기존 [Analytics](https://vercel.com/docs/analytics/privacy-policy)와 [Speed Insights](https://vercel.com/docs/speed-insights/package)에도 경로를 `/editor`로 통일하고 쿼리와 해시를 제거하는 처리를 별도로 적용해 검증한다.
- 자동 클릭 수집과 세션 리플레이는 사용하지 않는다. 입력창 밖의 문장 목록·태그·해설도 원문을 노출한다. 리플레이가 꼭 필요해지면 [전체 텍스트 마스킹](https://posthog.com/docs/session-replay/privacy), 민감 영역 차단, 별도 동의와 실제 녹화 검증부터 진행한다.
- 운영 전에 수집 목적·항목·수신자·이전 국가·보관 기간·철회 및 삭제 절차를 안내한다. 적용 지역의 [개인정보 국외 이전 근거](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1029332483)와 [기기 저장·접근 동의 예외 조건](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/what-are-the-exceptions/)은 따로 확인한다.

## 성능과 도입 순서

`posthog-js@1.467.1`에서 `init`과 `capture`만 호출하는 브라우저용 ESM을 esbuild 0.28.2로 번들링·축소한 뒤 gzip으로 압축했다. 기본 진입점은 약 119 KiB, [경량판](https://posthog.com/docs/libraries/js)은 약 58 KiB였다. 앱에 합쳤을 때의 증가량이나 실행 시간은 별도 측정이 필요하다. 직접 전송은 SDK 로딩을 줄이는 대신 이벤트 형식과 전송 실패 처리를 앱에서 관리한다.

EU 수집 주소에 로컬 개발 오리진으로 CORS 사전 요청을 보내 v1 필수 헤더와 POST 허용을 확인했다. 실제 이벤트는 전송하지 않았다.

1. 동의 UI와 허용 속성 검증을 구현한다. 전송을 기다리거나 재전송용으로 저장하지 않는다. 수집 서버가 느리거나 차단돼도 분석·저장·이동은 그대로 끝나야 한다.
2. [로컬 목 모드](api-integration.md#로컬-목-모드)에서 수집 요청을 가로채 두 화면의 성공·오류·저장 실패·이동·철회 후 재동의를 검증한다. 전송 본문과 헤더에 테스트 문장이나 동적 경로가 없는지, 거부 시 전송이 0건인지 확인한다.
3. 운영 활성화 전에 합성 데이터로 수집기 응답, 저장된 속성, 퍼널 집계, 빌드 크기와 네트워크 요청 수를 확인한다. 사용량을 주기적으로 점검하고 설정을 끄면 전송이 중단되도록 한다.

## 확장 판단

| 다음 질문                            | 추가할 이벤트와 기준                                                                                                                                                                          |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 요청 전에 어디서 이탈하는가?         | `analyzer_opened` → `analysis_requested` → `analysis_saved` 순서로 같은 임시 ID의 전환을 본다. 분석기 진입은 라우트 전환당 한 번만 센다.                                                      |
| 예문을 실제로 사용하는가?            | 편집기에서 직접 선택해 열린 `sample_opened`와 분석기 입력란에 반영한 `generated_sentence_used`를 분리한다. 자동 복원·목록 조회·교체 취소는 제외한다.                                          |
| 언어를 바꾸거나 크레딧이 소진되는가? | `language_changed`는 직접 변경에 성공한 경우만 이전·새 언어로 기록한다. `quota_exhausted`는 확인된 잔여량이 0인 안내가 보일 때 기능별로 한 번 기록하고, 양수로 회복되기 전 재조회는 무시한다. |
| 저장 후 다음 주에도 사용하는가?      | 현재 메모리 ID로는 측정할 수 없다. 지속 ID의 필요성·동의·삭제 절차를 재검토한 뒤 첫 저장 주의 브라우저 중 다음 주에도 저장한 비율을 측정한다. 기기 간 동일인 추적은 제외한다.                 |
