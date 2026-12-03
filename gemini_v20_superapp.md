# 모아플랜 v20 (0.5.0) — 슈퍼앱 UX · 장소 사진 · 첫 사용 가이드

> 요청: "누구나 빠르게 숙달할 수 있는 직관적인 슈퍼앱". 제미나이(제미나이 API)에게 설계·코드 초안을 받고,
> 실제 라이브에서 검증한 사실만 근거로 구현했다. 2026-12-03.

## 0. 제미나이 라운드 기록 (사실 그대로)

| 항목 | 내용 |
| --- | --- |
| 사용 모델 | `gemini-3.1-pro-preview` 는 **무료 티어 한도 0**(`generate_content_free_tier_*: limit 0`)으로 429, `gemini-3.8-flash` 는 연속 503(high demand). 실제 응답을 받은 모델은 **`gemini-3.5-flash-lite`** (사진 설계 19,348자 · UI 설계 8,781자, 스크린샷 4장 입력) |
| 사진 설계 프롬프트 | `.v20_prompt_photo.md` — 지금 상태(위키미디어만 → 국내 0/6건) + 내가 직접 검증한 카카오 `panel3` 응답 필드 + SSRF·필터 요구 |
| UI 설계 프롬프트 | `.v20_prompt_ui.md` — 라이브 390×844 스크린샷 4장(일정 상단·타임라인·홈·장소 검색)을 주고 "기능은 하나도 잃지 않고 위계 정리 + 라벨 쉬운 말 + 3스텝 가이드" 요구 |
| 원문 | `/workspace/tmp/gemini_v20_photo.md`, `/workspace/tmp/gemini_v20_ui.md` (요청 전문과 함께 보관) |

제미나이가 낸 것 중 **그대로 채택**: ① 소스 우선순위(카카오 상세 → OSM/공식 홈페이지 → Wikidata/Commons → Wikipedia → 미니맵) ② SSRF 규칙(사설 IP·포트·리다이렉트 재검사·300KB 상한) ③ 이미지 필터 키워드 목록 ④ "도구 바텀시트" 구조와 라벨 표 ⑤ 3스텝 가이드의 "한 번 닫으면 끝 + `?` 재시작" UX.
**채택하지 않은 것**: 제미나이가 제안한 `indoor > outdoor > food` 사진 우선순위는 카카오 `photos[]` 응답에 그런 분류 값이 실제로 오지 않아(`type` 은 `KMAPREVIEW`/`BLOG`) 쓸 수 없었다. 대신 `summary.main_photo_url` → `KMAPREVIEW` → `BLOG` 순으로 정했다. 또 제미나이 코드는 카카오 원본(수 MB)을 그대로 쓰라고 했지만, 실측 5MB JPEG 이라 모바일에서 못 쓴다 — **다음 절의 리사이즈 썸네일**을 추가했다.

---

## 1. 장소 사진 — "진짜 그 장소" 사진 확보

### 1.1 실측으로 확인한 무료 소스

| 소스 | 확인 내용 | 결과 |
| --- | --- | --- |
| 카카오 장소 상세 `GET place-api.map.kakao.com/places/panel3/{id}` | 키 없이 200. `summary.main_photo_url`, `photos.photos[]`(KMAPREVIEW/BLOG), `photos.counts{indoor:51, outdoor:15, food:10}` | **국내 장소 사진 4/4 확보** (성수 카페 4곳 전부) |
| 카카오 CDN 리사이즈 `t1.daumcdn.net/thumb/R320x320.q80/?fname=…` | 원본 5MB → **22.9KB**, `R720x720` 71KB | 썸네일 320px·크게 보기 720px 로 사용 |
| 브라우저 직접 호출 | `Origin` 헤더가 붙으면 **403** (CORS 차단) | Edge Function 프록시 필수 |
| OSM `image` 태그 | 성수동 'HBC coffee'에 코카콜라 HBC **로고** 사진이 붙어 있었다 | **쓰지 않기로 함** (오해 방지 원칙) |
| Nominatim `extratags=1` → `website` | 일부 장소에 공식 홈페이지가 있음 | 공식 홈페이지 `og:image` 확인에 사용 |
| Wikipedia/Wikidata/Commons | 기존 경로 유지 | 해외에서 실제 사진 2/8 (이치란 라멘·리멘) |

### 1.2 새 Edge Function `resolve-place-photo` (배포 완료 · ACTIVE)

- 입력: `{ placeUrl | kakaoId, website, name }` → 출력 `{ ok, photo: { url(320), fullUrl(720), source, credit, pageUrl } | null, reason }`
- 카카오: place id 추출 → panel3 → `main_photo_url` 우선, 없으면 리뷰 사진 → **카카오 CDN 리사이즈 URL**로 변환.
- 공식 홈페이지: HTML 300KB 상한으로 읽어 `og:image` → `og:image:url/secure_url` → `twitter:image` → `link rel=image_src` → JSON-LD `image` 순으로 후보를 뽑고, 후보마다 **실제로 열리는 이미지인지**(content-type `image/*`, 8KB 이상, svg 제외) 확인.
- 안전장치: http/https·80/443만, 사설/링크로컬/메타데이터 IP 차단, 리다이렉트 최종 주소 재검사, 4초 타임아웃, 메모리 캐시 24시간(최대 500건).
- 거르는 이미지: `logo/icon/favicon/sprite/placeholder/noimage/default/blank/spacer/banner/advert/promotion/staticmap/locator/emblem/…`, `data:`/`blob:`/`.svg`.

### 1.3 클라이언트 파이프라인 (`src/lib/placePhoto.ts`)

```
1) 카카오 장소 상세 사진 (placeUrl)                        ← 국내
2) Wikidata P18
3) Wikimedia Commons 좌표 geosearch (이름 토막 2개 이상 일치)
4) ko/en Wikipedia pageimage (문서 좌표 5km 초과면 제외)
5) 공식 홈페이지 og:image (website)                        ← 해외 보완
6) 없으면 OSM 미니맵 타일 + '지도 위치' 배지
7) 그것도 없으면 카테고리 이모지 + '사진 없음' 배지
```

- 캐시 키에 `placeUrl`·`website`를 포함(같은 이름의 다른 지점이 섞이지 않게), localStorage 7일.
- 동시성 4 + 220ms 디바운스 + AbortController(기존 구조 유지) — 검색 6건이 한꺼번에 서버를 두드리지 않는다.

### 1.4 UI — 오해 방지

- 검색 결과 썸네일 **44px → 68px**(사진이 늘어난 만큼 구분 가능).
- 사진을 누르면 **크게 보기 시트**: 720px 사진 + 장소명/주소 + `사진 출처: 카카오맵 사용자 사진` + 원본 보기 링크.
- 사진이 없으면 미니맵 아래 **'지도 위치'**, 카테고리 이모지 아래 **'사진 없음'** 배지 — "사진이 없는 곳"을 숨기지 않는다.

### 1.5 실측 결과 (로컬/라이브)

| 검색 | 결과 |
| --- | --- |
| 국내 `성수 카페` (라이브) | **사진 7/7 (카카오맵 사용자 사진)** · 미니맵 0 |
| 국내 `성수 카페` (로컬 127.0.0.1) | 카카오 키 도메인 제한으로 카카오 검색이 막혀 Photon 폴백 → 사진 2/5 (위키미디어) · 미니맵 3 (배지 확인) |
| 해외 `도톤보리` (오사카 일정) | 사진 2/8 (위키미디어) · 미니맵 6/6 에 '지도 위치' 배지 |

---

## 2. 직관적 UI — 기능은 그대로, 위계만 정리

### 2.1 바꾸기 전 (v19 라이브 실측, 390×844)

| 순서 | 요소 | 비고 |
| --- | --- | --- |
| 1 | 제목 2줄 + `요약 PDF`(글자 버튼) + 공유 + ⋯ | |
| 2 | 목적지 + `내 일정` + `약속 라이브` + `여행 모드` 스위치 | |
| 3 | 날씨·환율 바 | |
| 4 | `전체/Day/＋/일괄` | |
| 5 | `장소 3곳 · 예상 18만` + `남은 예산` | |
| 6 | `오프라인 팩` 배너 | |
| 7 | `+ 항공편` `+ 고정 정보` `+ 새 투표` | |
| 8 | **첫 장소 카드 y=420px**(라이브 실측) | 스크롤해야 첫 일정이 보임 |

### 2.2 바꾼 뒤

| 순서 | 요소 | 변화 |
| --- | --- | --- |
| 1 | 제목 2줄 + PDF(아이콘) + 공유 + **?** + 도구(⋯) | 요약 PDF는 아이콘만(aria-label 유지) |
| 2 | 목적지 + `지금 상태`(작은 칩) + 여행 모드 | `약속 라이브` → **`지금 상태`** (aria-label `지금 상태 (약속 라이브)`) |
| 3 | 날씨·환율 바(한 줄로 축소) | py 2.5→1.5 |
| 4 | `전체/Day/＋/일괄` | 그대로 |
| 5 | 요약 1줄(오프라인 저장 시 배지 추가) | py 2.5→2 |
| — | ~~오프라인 배너~~ / ~~빠른 칩 3개~~ | **도구 시트로 이동** |
| 8 | **첫 장소 카드 y=289px** (여행) / **239px** (일상) · 헤더 바닥 104px | **-131px (-31%)** |

### 2.3 도구 시트 (`⋯` = '도구')

| 구역 | 항목 |
| --- | --- |
| 여행 도구 | 항공편 · 숙소 정보 · 투표 (`quick-chip-flight/pinned/poll`, `quick-chips` — 기존 testid 유지) |
| 오프라인 | 오프라인 팩(여행 패스) — `more-offline-pack` + `offline-pack-strip` 유지 |
| 정리 | 순서·일자 한번에 정리(`more-bulk-order`) · 요약 PDF(`more-print-pdf`) · 사용법 다시 보기(`more-tour`) |
| 일정 관리 | 일정 정보 수정 · 일자 추가 · 지인에게 공유 · 바우처 · 공유 링크 복사 · 동선 지도 · 삭제/나가기 (기존과 동일) |

### 2.4 쉬운 말로 바꾼 라벨

| 이전 | 이후 (ko/en) | 유지한 것 |
| --- | --- | --- |
| 약속 라이브 | 지금 상태 / Live | aria-label 에 `약속 라이브` 병기(회귀 스크립트·기존 사용자 혼동 방지) |
| 플랜 B | 대안 / Backup | aria-label `대안 (플랜 B)`, 시트 제목 "대안 장소로 1초 교체" |
| 고정 정보 | 숙소 정보 / Stay info | 시트 내용·testid 동일 |
| 새 투표 | 투표 / Vote | 동일 |
| 일괄 | (아이콘 + aria-label '일괄 정리') | 도구 시트에 '순서·일자 한번에 정리'로 설명 추가 |
| 요약 PDF | (아이콘) | aria-label `요약 일정표 인쇄·PDF` 유지 |

---

## 3. 초보자 숙달 — 3단계 가이드 (`SuperappTour.tsx`)

- 일정 화면을 **처음 열면 900ms 뒤** 자동으로 3단계: ① 일정은 시간 순서대로(타임라인 스포트라이트) ② 여기를 눌러 장소 추가(추가 버튼) ③ 공유하면 함께 고쳐요(공유 버튼).
- 스포트라이트는 대상 요소를 실제로 비추고, 딤은 `pointer-events-none` — **화면을 잠그지 않는다**(스크롤·뒤로가기 그대로).
- `건너뛰기` / `다음` / `알겠어요, 시작할게요`, 진행 점 표시, ESC·좌우 방향키 지원.
- 한 번 닫으면 `moaplan:tour:v20`(기기당 한 번)으로 기록 → **다른 일정에서도** 다시 뜨지 않음. **상단 `?`** 로 언제든 재시작.
- 회귀 테스트는 `moaplan:tour:optout=1` 로 '이미 쓰던 사용자'로 실행(가이드가 클릭을 가리지 않게).

---

## 4. 회귀 위험과 처리

| 위험 | 처리 |
| --- | --- |
| `quick-chip-*`·`offline-pack-strip` 위치 이동 | testid 그대로 두고 **도구 시트 안**으로 옮김. `v17-pass-check`·`verify-share-invite`는 '더보기 → 도구' 한 단계를 추가해 같은 검증 유지 |
| `약속 라이브` 버튼 이름 변경 | aria-label 에 병기 → 기존 `/약속 라이브/` 선택자 그대로 동작 |
| `플랜 B` 버튼 이름 변경 | aria-label 에 병기 + `data-testid="item-plan-b"` 신설 |
| 요약 PDF 글자 버튼 제거 | 헤더에 아이콘 버튼 유지(aria-label 동일) |
| 첫 방문 가이드가 클릭을 가림 | 딤 pointer-events-none + 테스트는 `tour:optout` |
| 카카오 키 도메인 제한(localhost) | 로컬에서는 Photon 폴백(사진 2/5) — 라이브에서 카카오 4/4 확인 |

---

## 5. 검증 (2026-12-03, 라이브 `https://dkdzlffptm-star.github.io/moaplan`)

| 검증 | 결과 |
| --- | --- |
| `scripts/v20-superapp-check.mjs` (신규, 390×844) | **22/22 PASS** — 가이드 8항목 · 위계 6항목 · 사진 5항목(+국내 7/7, 해외 2/8, 배지 6/6, 출처 표기) |
| `verify:ui` (데모 빌드) | 42/42 PASS |
| `verify:qa` (데모 빌드) | 49/49 PASS |
| `verify:share` (라이브) | 41/41 PASS |
| `v17-pass-check` (라이브) | 27/27 PASS |
| `v18-ux2-check` (로컬) | 14/14 PASS |
| `v18-receipt-check` (로컬) | 전 항목 PASS (다통화 프리필 96,000 JPY) |
| `v19-usability-check` (라이브) | 16/16 PASS |
| `v19-flow-check` (라이브) | 9/9 PASS |
| 콘솔 오류 | 라이브 실행 0건 (로컬은 Google Maps 리퍼러 제한만) |
| 테스트 계정 | 실행 스크립트가 `delete_my_account` 로 삭제(HTTP 204). 검증 중 만든 임시 계정 16개는 DB에서 정리 — 보호 계정 `박성우`·`게스트` 만 남음 |

회귀 스크립트에서 UI 위치가 바뀐 곳은 '도구 시트 열기' 한 단계를 추가했고(검증 내용은 동일), 첫 방문 가이드가 클릭을 가리지 않도록 `moaplan:tour:optout` 을 init script 로 넣었다.

### 대표 화면 (`v20_*.png`)

| 파일 | 내용 |
| --- | --- |
| `v20_01_tour_step1.png` ~ `v20_03_tour_step3.png` | 첫 진입 3단계 가이드 |
| `v20_04_plan_top.png` | 정리된 일정 상단(첫 카드 239px) |
| `v20_05_tools_domestic.png` / `v20_08_tools_travel.png` | 도구 시트(일상 / 여행) |
| `v20_06_search_domestic.png` | 국내 검색 — 카카오 실제 사진 68px |
| `v20_07_photo_viewer.png` | 사진 크게 보기 + 출처 |
| `v20_09_search_overseas.png` | 해외 검색 — 사진 + '지도 위치' 배지 |
