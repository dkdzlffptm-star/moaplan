# 🗺️ 모아플랜 (MoaPlan)

> **일상도 여행도, 한곳에 모아.**
> 일정 보드 · 타임라인 · AI 10초 코스 생성 · 공유 링크 투표 · N빵 정산까지 담은 모바일 퍼스트 플래너

- 앱 ID: `com.moaplan.app`
- 앱 이름: `모아플랜`
- **웹에서 바로 체험**: <https://dkdzlffptm-star.github.io/moaplan/> (GitHub Pages 배포본)
- 기술: React 18 + Vite + TypeScript + Tailwind CSS + dnd-kit + Supabase + Capacitor 8
- 지금 상태: **v21.7 — 보관함 장소 검색에서 같은 상호의 다른 지역 장소가 사라지던 문제 수정** (2026-12-04, `0.6.7`). v21.6의 전체 화면 지도, v21.5의 카카오맵 확대·장소명 설명 시트, v20의 도구 시트·장소 실제 사진·3단계 가이드는 그대로. Supabase 프로젝트 `moaplan`(`bjoecnlkgytzybbjbfaj`, 서울 `ap-northeast-2`, 무료 플랜)에 `schema.sql`(테이블 7개·RLS 27정책·RPC 4종)과 v9.1~v9.5 마이그레이션을 적용했고, **익명(게스트) 로그인 활성화**, Edge Function 4종(`generate-plan`·`plan-b`·`scan-receipt`·`parse-map-link`)을 배포했습니다. 출시 전 남은 일은 **Google/Kakao/Apple OAuth 설정, Play 인앱 결제(RevenueCat), 포토북 Storage 이전**입니다.
- 최신 제미나이 개선사항 정리: [`GEMINI_UPDATES.md`](GEMINI_UPDATES.md)

| 홈 | 타임라인 | N빵 정산 |
| --- | --- | --- |
| ![홈](preview_home.png) | ![타임라인](preview_timeline.png) | ![N빵 정산](preview_split.png) |

| AI 코스 생성 | 공유 웹 뷰 | PRO 요금제 |
| --- | --- | --- |
| ![AI](preview_ai_result.png) | ![공유](preview_share.png) | ![PRO](preview_pro.png) |

---

## v21.7 · 보관함 장소 검색 — 같은 상호 다른 지역 장소 누락 수정 (2026-12-04, `0.6.7`)

사용자 제보: "보관함에서 장소검색시 왜 서대문구 나오스시 식당이 검색안될까?".

### 1. 원인 (라이브에서 재현·확정)

| # | 사실 | 근거 |
| --- | --- |
| 1 | 보관함 `+ 장소 담기`에서 **"나오스시"를 치면 결과가 1건**만 나오고, 그것은 **부산 해운대구 좌동순환로 502** 지점이었다. 서울 서대문구(가재울미래로 2) 지점은 목록에 없었다 | 라이브 390×844 재현 |
| 2 | 같은 화면에서 카카오 키워드 검색을 직접 호출하면 **"나오스시"에 2건**(부산 해운대 / 서울 서대문구)을 정상 반환한다 → 카카오 키·도메인·SDK·Edge Function 은 정상 | `kakao.maps.services.Places().keywordSearch` 원시 응답 |
| 3 | **앱이 결과를 합치는 단계에서 이름만 같은 다른 지역 장소를 중복으로 지웠다** — `StashAddSheet` 의 병합 로직이 `local.name.replace(/\s+/g,'') === row.name.replace(/\s+/g,'')` 로 판정. '나오스시'는 부산·서울 두 곳이 같은 상호라, 카카오가 먼저 준 부산만 남고 서대문구가 삭제됐다 | `src/components/stash/StashAddSheet.tsx` 157~166행 |
| 4 | `구/동/역 + 상호명` 복합 질의는 대체로 정상이었다 — "서대문구 나오스시"·"서대문 나오스시"·"남가좌동 나오스시"·"가재울 나오스시"·"명지대 나오스시"·"서대문구 나오스시 맛집" 모두 카카오가 1건(서대문구)을 반환 | 라이브 실측 |
| 5 | 다만 상호 뒤에 말이 붙으면 카카오가 0건이 된다 — **"나오스시집"은 `ZERO_RESULT`** → 이때는 해외 소스로 넘어가 엉뚱한 동명 해외 식당이 나올 수 있었다 | 라이브 실측 |
| 6 | 일정 내 장소 추가(`PlaceSheet`)·지도에서 담기(`MapPickerSheet`)는 이름이 아니라 **좌표로만** 중복을 걸러 두 지점이 모두 보였다 → **보관함 담기에서만** 생긴 누락 | 코드 비교 |

### 2. 수정

| # | 항목 | 내용 |
| --- | --- | --- |
| 1 | 중복 판정 | `geocode.isSamePlace()` — 이름이 같아도 **좌표가 150m 넘게 떨어져 있으면 다른 장소**로 본다. 좌표가 없을 때만 이름으로 판정 |
| 2 | 복합 검색어 일반화 | `geocode.koreanPlaceQueryVariants()` + `searchKakaoRelaxed()` — 카카오가 0건이면 **국내 지역명(구·동·역)** 앞 토큰과 꼬리말(`맛집`·`식당`·`집` 등)을 떼어 재검색(전체 7초 예산). **보관함 담기·일정 장소 추가·지도 담기 공용** |
| 2-1 | 해외 폴백 보존 | 재검색은 **국내 지역명일 때만**, 남는 말이 상호명(3글자 이상)일 때만 — '오사카 라멘'에서 '오사카'를 떼면 국내 라멘집이 나와 해외 소스 폴백이 막히기 때문(첫 구현에서 실제로 그랬고, 실측으로 잡아 고쳤다) |
| 3 | 정렬 | 검색어의 지역명이 주소에 들어 있는 결과를 먼저 — `서대문구 스시` 같은 복합 질의에서 그 지역이 위로 |
| 4 | 버전 | `0.6.7 (v21.7)`, `verify:v216`·`verify:v217` 스크립트 등록 |

- 새 파일: `scripts/v217-stash-region-search-check.mjs`(라이브 390×844 실측 12항목), `scripts/_probe-naosushi.mjs`(원인 진단용 카카오 원시 응답 프로브).
- 실측(라이브 390×844): `verify:v217` **12/12** — "나오스시"에서 **서대문구·부산 두 지점이 모두 표시**, "서대문구 나오스시"·"서대문 나오스시" 서대문구 표시, "나오스시집"(카카오 0건)도 꼬리말을 떼어 표시, "오사카 라멘"은 국내 라멘집으로 막히지 않고 해외 결과(이치란·Osaka Ramen)로 넘어감, 서대문구 행 → 장소 설명(서울 서대문구 가재울미래로 2 · 37.57497, 126.91528 · 지도 앱 3) → `지도 크게 보기` → `이 장소 담기` 담김 ✓ → 보드 표시.
- 회귀: 라이브 `verify:v216` **22/22** · `verify:v215` **30/30**, 로컬 dist `verify:v214` **20/20** · `verify:stash` **18/18** · `verify:share` **41/41**, 데모 빌드 `verify:ui` **42/42** · `verify:qa` **49/49** (실패 0).
- 대표 스크린샷: `v217_naosushi_search.png`(검색 "나오스시" — 부산·서울 서대문 두 지점), `v217_naosushi_detail.png`(서대문구 행 → 장소 설명).
- DB 정리: 실측 후 테스트 게스트 계정 전부 삭제 — `auth.users` 13→2 · `public.users` 13→2, 보호 계정(`박성우`, `게스트(moa6e6744d)`)만 남김. 보호 계정 데이터는 그대로(`plans` 5 · `stash_items` 9 · `stash_boards` 1).

---

## v21.6 · 장소 설명 시트의 작은 지도 → 전체 화면 지도 (2026-12-04, `0.6.6`)

사용자 요청: "장소설명란에 지도가 조그맣게 나오는데 클릭하면 지도를 전체 볼 수없니?".

| # | 이전 (v21.5) | 이후 (v21.6) |
| --- | --- | --- |
| 1 | 장소 설명 시트의 96px **작은 지도(지도 위치 미니맵)는 그냥 그림**이었다 | 미니맵 오른쪽 위에 **⤢ 확대 배지**를 얹고, **탭하면 전체 화면 지도**가 열린다 |
| 2 | 사진이 표시되는 장소는 지도를 볼 방법이 없었다 | 좌표 줄 오른쪽에 **`⤢ 지도 크게 보기`** 버튼 — 사진이 있든 없든 어떤 장소든 전체 지도를 열 수 있다 |
| 3 | 지도가 작아 위치를 확인하기 어려웠다 | 전체 화면 지도 — **이 장소 핀**, 드래그 이동, **`＋`/`−` 확대·축소**, **[기본 지도 | 구글맵 | 카카오맵] 전환**, 해외 장소는 구글맵 자동(기존 규칙 그대로) |
| 4 | 큰 지도를 열면 아래 시트를 잃었다 | 닫기(`X`)·Escape·안드로이드 뒤로가기 → **전체 지도만 닫히고 장소 설명 시트는 그대로** (그 자리에서 `이 장소 담기` 계속 가능) |

- 새 파일: `src/components/map/PlaceFullMap.tsx`(전체 화면 지도 — `registerOverlay` 로 뒤로가기 스택에 쌓여 자기만 닫힌다), `scripts/v216-place-full-map-check.mjs`(라이브 390×844 실측 22항목).
- 확장: `PlaceDetailSheet`(미니맵 탭·`지도 크게 보기`·`escapeDisabled` 로 겹친 시트 보호), `lib/placePhoto.ts`(작은 지도가 아래·오른쪽에서 흰 칸으로 비지 않게 옆 타일을 한 겹 더 깔고 OSM 땅색을 바탕으로), `SettingsScreen`(버전 표기).
- 전체 지도는 **배율 15**(카카오 레벨 6)로 연다 — 카카오맵은 앱 배율 16(레벨 5)에서 타일이 비어 보이는 지역이 있어, 세 지도 모두 읽기 좋은 한 단계 바깥에서 시작하고 `＋` 로 더 확대한다.
- 실측(라이브 390×844): `verify:v216`(v216 실측 스크립트) **22/22** — 작은 지도 탭·`지도 크게 보기`로 열림, 핀, 기본 지도 ＋/−·드래그·배율 유지, 카카오 ＋/−, X·Escape·뒤로가기로 전체 지도만 닫힘 + 시트 유지 + `이 장소 담기` 동작, 사진 있는 장소(경복궁)도 열림.
- 회귀(라이브): `verify:v215` **30/30** · `verify:v214` **20/20** · `verify:stash` **18/18** · `verify:share` **41/41**. 데모 빌드: `verify:ui` **42/42** · `verify:qa` **49/49**.
  - v21.5 실측 스크립트의 '기본 지도 확대/축소' 단계는 기기에 저장된 지도(기본값 = 구글맵)로 열리는 것을 전제하지 않아, 구글맵이 정상 동작하는 날에는 실패로 찍혔다 → **기본 지도 탭을 먼저 누른 뒤 재도록** 고쳤다(앱 동작 변경 없음).
- 대표 스크린샷: `v216_place_full_map.png`(전체 지도 — 핀·전환 탭·안내), `v216_place_full_map_kakao.png`(카카오맵 ＋/−), `v216_place_sheet_minimap.png`(설명 시트 — 미니맵 확대 배지·지도 크게 보기), `v216_place_full_map_photo_place.png`(사진 있는 장소).
- DB 정리: 실측 후 테스트 게스트 계정 삭제 — `auth.users` 2 · `public.users` 2, 보호 계정(`박성우`, `게스트(moa6e6744d)`)만 남김.

---

## v21.5 · 카카오맵 확대·지도 담기 전수 수정 + 장소명 설명 시트 (2026-12-04, `0.6.5`)

사용자 요청: "지도에서 보관함담기시 카카오맵은 확대가안되 지도 담기기능 전수 테스트해서 수정해주고" · "장소검색해서 담을때 담기버튼 눌러야담게해주고 장소명클릭하면 설명띄워쥴래".

### 1. 카카오맵 확대 불가 — 원인과 수정

| 원인 | 내용 |
| --- | --- |
| 확대 UI가 없었다 | `KakaoMapView` 는 지도를 그리기만 하고 **＋/− 버튼을 하나도 그리지 않았다**. 기본 지도(Leaflet)·구글맵은 각자 확대 버튼이 있어 카카오맵만 확대할 방법이 눈에 보이지 않았다 |
| 휠 확대가 꺼져 있었다 | 지도 생성 옵션이 `scrollwheel: false` 로 고정돼 있어 마우스 휠·트랙패드로 확대되지 않았다 |

- 카카오맵 위에 **`＋`·`−` 확대/축소 버튼**(`data-testid="map-zoom-in"`·`map-zoom-out`)을 추가하고, 휠 확대를 켰다. 레벨은 앱 배율(7~19)에 맞춰 `2~14` 로 제한한다.
- **배율 유지**: 지도에서 확대/축소한 배율을 `MapPickerSheet` 가 기억해, 지도 종류를 바꾸거나 핀을 찍고 지도 크기를 조절해도 보던 배율이 그대로다.
- 지도 높이 조절(ResizeObserver → `relayout()`)·핀치·더블클릭 확대도 함께 실측했다.
- 구글맵이 할당량·키 문제로 실패해 기본 지도로 폴백하면 **`구글맵을 불러오지 못해 기본 지도로 표시 중`** 안내를 띄운다(빈 화면·엉뚱한 탭 강조 방지).

### 2. 장소 담기 — 장소명은 설명, 담기는 버튼으로만

| # | 이전 (v21.4) | 이후 (v21.5) |
| --- | --- | --- |
| 1 | 보관함 「장소 담기」 검색 결과 카드 **전체가 담기 버튼**이었다 — 설명을 볼 방법 없이 누르면 바로 저장 | 카드 **오른쪽 `＋ 담기` 버튼으로만** 담긴다. **장소명(카드 본문)을 누르면 장소 설명 시트**가 열린다 |
| 2 | 장소 정보가 이름·주소 두 줄뿐이었다 | 설명 시트 — **사진(없으면 위치 미니맵)·카테고리·지역·전체 주소·좌표·네이버/카카오/구글 지도 열기**, 하단 **`이 장소 담기`**(이미 담았으면 `담김 ✓`) |
| 3 | 지도 시트(보관함 모드)도 검색 결과를 누르면 바로 담겼다 | 카드 본문 = **지도 이동·핀 + 설명 시트**(담기지 않음), `＋ 담기` = 바로 담기. 기존 `담김 ✓`·연속 담기 유지 |
| 4 | 겹친 시트에서 Escape 를 누르면 두 시트가 함께 닫혔다 | 설명 시트가 열려 있는 동안 부모 시트는 Escape 로 닫히지 않고, 본문 스크롤 잠금도 유지된다 |

- 새 파일: `src/components/place/PlaceDetailSheet.tsx`(장소 설명 시트 — StashAddSheet·MapPickerSheet 공용), `scripts/v215-kakao-map-stash-check.mjs`(라이브 390×844 실측 30항목).
- 확장: `KakaoMapView`(확대 버튼·휠), `MapPickerSheet`(설명 시트·배율 유지·폴백 안내), `StashAddSheet`(카드 본문/＋ 분리), `Sheet`(겹친 시트 Escape·스크롤 잠금), `LeafletMap`·`GoogleMapView`(onMove 에 현재 배율 전달).
- 실측(라이브 390×844): `verify:v215` **30/30** — 설명 시트 열림/담기/닫힘, ＋ 담기·연속 담기, 기본 지도 확대·축소, 카카오맵 ＋/−·휠·더블클릭, 지도 탭 핀·가운데 선택·주변 추천·크기 조절·배율 유지, 구글맵 폴백 안내, 지도 검색 설명/＋, 부가 정보, `이 위치 담기`.
- 회귀(라이브): `verify:v214` 20/20 · `verify:stash` 18/18 · `verify:share` 41/41 · `v213-newplan-check` 28/28. 데모 빌드: `verify:ui` 42/42 · `verify:qa` 49/49.
- 대표 스크린샷: `v215_kakao_map_zoom.png`(카카오맵 ＋/−·지도 크기), `v215_place_detail_sheet.png`(장소명 → 설명 시트), `v215_search_buttons.png`(카드 = 설명, ＋ = 담기), `v215_map_search_saved.png`(지도 시트 담김 ✓).
- DB 정리: 실측 후 테스트 게스트 계정 삭제 — `auth.users`·`public.users` 모두 보호 계정 2개(`박성우`, `게스트(moa6e6744d)`)만 남김.

---

## v21.4 · 공동보관함 장소 1탭 바로 담기 (2026-12-04, `0.6.4`)

사용자 요청: "보관함에 장소 담을때 장소선택후 바로바로 담을 수 있게 개선해주겠니? 너무 불필요한 정보까지 넣어야되는것같아".

| # | 이전 | 이후 (v21.4) |
| --- | --- | --- |
| 1 | '장소 담기'가 **빈 폼**이었다 — 장소명·지역·카테고리·메모·예상 비용(기본값 15,000원)을 모두 적고 저장을 눌러야 했고, 저장하면 시트가 닫혔다 | **검색해서 담기** — 검색 결과(추천·카카오·Photon·OSM)를 **한 번 누르면 그 자리에서 저장**된다. 지역·카테고리·주소·좌표는 결과에서 자동으로 채우고, 시트는 **열린 채로 유지**되어 다음 장소를 이어서 담는다. 이미 담은 곳은 **`담김 ✓`** 로 바뀌고, 하단에 **완료** 버튼과 `이번에 N곳 담았어요`가 보인다 |
| 2 | 지도에 없는 곳은 폼을 채워야만 담을 수 있었다 | 검색창에 이름만 적으면 **`‘{이름}’ 이름만으로 바로 담기`** 1탭. 인스타·블로그·지도 **링크를 붙여넣으면** 링크를 읽어 바로 담는다(예전 링크 던져두기 유지) |
| 3 | 지도에서 담을 때도 주소·비용·카테고리·지역·메모 입력칸이 모두 펼쳐져 있었다 | 지도 시트에서도 검색 결과를 **1탭으로 바로 담기**. 핀은 **탭 → (자동 이름) → `이 위치 담기` 1탭**. 주소·카테고리·지역·메모는 **`지역·카테고리·메모 더 적기 (선택)`** 을 펼쳤을 때만 나온다 |
| 4 | 지역·카테고리·메모·비용을 **필수처럼** 느끼게 했다 | 모두 **선택**. 비워도 저장되고, 예상 비용 기본값(15,000원)은 없앴다. '지역·카테고리·메모까지 적기'를 펼치면 예전 `직접 입력` 폼 그대로 쓸 수 있다 |
| 5 | 카드마다 `보관함에 저장됨`이라는 똑같은 한 줄이 붙었다 | 기본 문구는 카드에서 숨기고, 사용자가 적은 메모만 보여 준다. 좌표가 있는 곳의 칩 이름도 `지도 핀` → **`지도 위치`**(검색으로 담은 곳도 좌표가 있다) |

- 새 파일: `src/components/stash/StashAddSheet.tsx`(1탭 담기 시트), `src/lib/region.ts`(주소 → 짧은 지역명), `scripts/v214-stash-quick-check.mjs`(라이브 390×844 실측 19항목).
- 확장: `StashScreen`(상단 `지도에서 담기`·`장소 담기` 고정 노출, 빈 화면 CTA 정리, 카드 메모 정리), `MapPickerSheet`(보관함 모드 검색 결과 1탭 담기·`담김` 표시·부가 입력 접힘·`이 위치 담기`).
- 실측(라이브): `verify:v214` **19/19** — '성수' 검색 → 어니언 성수 1탭 저장 → 시트 유지 → 대림창고 연속 저장 → 이름만 담기 → 보드에 3곳 표시 / 지도 시트 접힘·검색 1탭·핀 1탭 / 좋아요·초대 링크·코스 만들기 회귀.
- 회귀(라이브): `verify:stash` 18/18 · `verify:share` 41/41 · `v213-newplan-check` 28/28. 데모 빌드: `verify:ui` 42/42 · `verify:qa` 49/49.
- 대표 스크린샷: `v214_stash_quick_add.png`(검색 결과 1탭 담기·담김 표시), `v214_stash_board_added.png`(보드에 담긴 3곳), `v214_stash_map_sheet.png` / `v214_stash_map_search.png`(지도 담기 간소화).

---

## v21.3 · 새 일정 나라·도시 선택 + 해외 항공편 동시 추가 (2026-12-04, `0.6.3`)

사용자 승인: "새 일정 만들 때 나라 및 도시 선택 기능 추가" + "해외를 선택한 경우 항공편도 함께 추가할 수 있는 옵션(국내/미정일 때는 숨겨서 가벼운 약속 생성에 방해되지 않게)".

| # | 이전 | 이후 (v21.3) |
| --- | --- | --- |
| 1 | 목적지가 **자유 입력 한 칸**뿐이라 '오사카'를 타이핑해야 했고, 통화·지도·기사님 언어는 따로 맞춰야 했다 | 목적지 **미정 · 국내 · 해외 3택** → 고른 뒤에만 **인기 칩**(국내 서울·부산·제주·강릉·경주·여수 / 해외 도쿄·오사카·후쿠오카·다낭·나트랑·방콕·타이베이·싱가포르·홍콩·발리·세부·괌·뉴욕·파리)과 **직접 입력 검색**이 펼쳐진다 |
| 2 | 목적지를 넣어도 기본 통화·지도 중심이 목적지와 따로 놀았다 | 칩/검색으로 고르면 **통화(JPY·VND·THB·TWD·USD·EUR 등)·지도 중심·도착 공항·기사님 화면 언어**가 한 번에 정해지고, 요약 줄에 `🇯🇵 일본 오사카 · ¥ JPY · 도착 공항 KIX · 기사님 화면 日本語`로 보여 준다 |
| 3 | 해외 여행을 만들어도 항공편은 일정을 연 뒤 도구에서 따로 넣어야 했다 | 해외를 고르면 **`✈️ 항공편도 함께 넣기 (선택)`** 이 나타난다 — 편명(예: KE723) 조회로 출발·도착 공항·시간이 채워지고, 일정 생성과 동시에 **출발 공항 = 1일차, 도착 공항 = 도착일(자정 넘김은 다음 Day)** 에 시간순으로 자동 배치된다. 국내·미정일 때는 영역 자체가 숨는다(편명을 비우면 항공편 없이 바로 생성) |
| 4 | '타이베이'·'뉴욕' 같은 목적지가 **국내로 판정**돼 카카오맵이 열리고 통화가 KRW로 남았다(해외 키워드 12개뿐) | `data/destinations.ts` **나라·도시 사전(국내 16 · 해외 60곳)** 을 새로 두고 `isOverseas`·`areaCenter`·`currencyForDestination`이 이 사전을 먼저 본다. 사전에 없는 도시도 나라 이름이 있으면 해외로 판별 |
| 5 | 해외 장소 검색이 목적지를 모른 채 전 세계를 뒤져 동명 장소가 섞였다 | `PlaceSheet` 가 일정 목적지를 함께 넘겨 **목적지 도시 좌표를 중심으로 정렬**하고, 이름 변환(Gemini)에도 목적지를 넘긴다 |
| 6 | 통화 10종 | 여행지에 맞춰 **26종**(GBP·AUD·NZD·PHP·MYR·IDR·AED·TRY·CAD·CHF·CZK·DKK·SEK·PLN·HUF·RUB 추가) |

- 새 파일: `src/data/destinations.ts`(나라·도시 사전 — 좌표·통화·도착 공항·기사님 언어·국기), `scripts/v213-newplan-check.mjs`(라이브 390×844 실측 28항목).
- 확장: `NewPlanSheet`(목적지 3택·칩·검색·요약·항공편 토글), `PlaceSheet`(`destination` prop → 검색 중심), `PlanScreen`(목적지·통화 `data-plan-*` 표식), `places.ts`·`planCurrency.ts`(사전 우선), `types.ts`(통화).
- 실측: `v213-newplan-check` **28/28**(라이브·로컬) — 미정 생성 / 국내(제주) KRW·국내 지도·항공편 숨김 / 해외(오사카) JPY·공항 2건 자동·시간순·카카오 숨김·기사님 ja / 직접 입력(다낭·프라하) / 빠른 시작 1탭 유지.
- 회귀(라이브 최종 빌드): `v21` 29/29 · `verify:share` 41/41 · `verify-time-sort` 11/11 · `verify-stash` 16/16. 데모 빌드: `verify:ui` 42/42 · `verify:qa` 49/49 (콘솔에는 Google Maps 데모 키 일일 한도 문구만).
- 대표 스크린샷: `v213_newplan_overseas.png`, `v213_created_flight.png`, `v213_newplan_domestic.png`, `v213_newplan_search.png`.

---

## v21.2 · 공동보관함 초대 + 실사용 전수 점검 (2026-12-04, `0.6.2`)

사용자 보고: "모아플랜 어플에서 공동보관함 초대기능이 안되네... 이렇게 실제사용시 안되는 기능들을 찾아서 개선해줘".

| # | 문제(실측) | 원인 | 수정 |
| --- | --- | --- | --- |
| 1 | **공동보관함 초대가 아예 불가능** — 초대 링크를 열면 `404 There isn't a GitHub Pages site here` | ① 링크를 `${origin}/stash?board=slug` 로 조립해 하위 경로(`/moaplan/`)가 빠지고 해시 라우팅도 아님 ② 앱에 `board` 파라미터를 읽는 코드가 없음 ③ DB에 보드 멤버십 모델이 없어(`has_board_access`=소유자만) 링크가 맞아도 B는 보드를 볼 수 없음 | 링크를 `#/stash?board=slug` 로 교체, 라우터·앱에 초대 수락 화면/로그인 후 복귀/수락 후 보드 열기 구현, `stash_board_members` 테이블 + `get_stash_board_by_invite`·`join_stash_board`·`leave_stash_board` RPC + RLS 확장, 보드/장소 Realtime 구독 |
| 2 | 새 보드를 만들 때 쉼표로 적은 이름이 **계정 없는 유령 멤버**로 남음 | 이름 문자열을 members 에 직접 저장 | 보드 만들면 바로 초대 링크 시트가 열리고, 멤버는 초대를 수락한 계정만 추가 |
| 3 | '기사님께 보여주기' 큰 글씨 화면에서 **뒤로가기·Esc 로 닫히지 않음** | 오버레이 뒤로가기 등록 없음 | Esc·안드로이드 뒤로가기 등록 |
| 4 | 일정을 여는 순간 **한 번만 실패해도 '일정을 찾을 수 없어요'에 갇힘** | 불러오기 실패 시 재시도 경로 없음 | '다시 시도' 버튼 추가 + 문구에 일시적 연결 끊김 가능성 안내 |
| 5 | 공동보관함에서 나가기 불가 | 기능 없음 | 초대받은 멤버용 '나가기' + 확인 모달 |
| 6 | 목적지를 안 정한 여행 일정에서 '시부야 라멘'을 찾으면 **미국 조지아의 동명 식당이 먼저** 나옴 | 국내(카카오) 결과가 비면 한국어 질의를 해외 소스로 넘기지 않고 Photon 원본 순서를 그대로 씀 | 카카오 결과가 없으면 해외 검색(현지어·영문 변환)으로 넘기고, 같은 동네(30km) 결과·주소 일치를 위로 올리는 정렬 추가 |

검증: `verify-stash-invite`(초대 A→B 전 과정), `audit-app`(전 영역 25개), `audit-app2`(오프라인 팩·코스 만들기·퍼가기·백업 12개), 회귀 `verify:share` 41·`v21` 29·`verify-time-sort` 11.

---

## v21.1 · 시간순 자동 정렬 + 사용성 다듬기 (2026-12-03, `0.6.1`)

사용자 요청: "장소 및 메모 입력시 시간 넣을 수 있는데 시간 넣은것들은 시간순서대로 정렬해줄래" + "제미나이와 협력하여 어플을 사용하는 사용자 입장에서 불편한점을 적극적으로 찾아 개선".

| # | 이전 | 이후 (v21.1) |
| --- | --- | --- |
| 1 | 시간을 넣어도 그날 **맨 뒤에만** 쌓임 | 시간을 넣으면 그날 **시간 위치에** 저장(서버·데모 공통 `sort_order` 재배치). 시간 미정은 맨 뒤, 같은 시간은 먼저 넣은 것 뒤. **드래그로 바꾼 순서는 유지** |
| 2 | 카드 시간 수정 시 자리 그대로 | 시간을 바꾸면 그 시간 자리로 이동, 지우면 맨 뒤로 |
| 3 | '전체' 표만 시간으로 따로 정렬 | 타임라인·전체 표·지도 마커 번호가 **같은 순서** (메모는 번호를 세지 않아 지도 번호와 일치) |
| 4 | '내 장소 직접 입력'은 늘 '기타' | 이름에서 카테고리 자동 추정(`카페`·`숙소`·`맛집`…) + 마지막 선택 기억. 직접 고르면 덮어쓰지 않음 |
| 5 | 연속 추가 시 현재 상태가 안 보임 | 시트 부제 `연속 추가 2번째 장소 · 12:30`, 다음 기본 시간 = 방금 시간 +90분 |
| 6 | 밤 일정(23:00) 뒤 새 장소 기본값이 **00:30** | 자정을 넘으면 23:30에서 멈춤(새 장소가 맨 위로 튀지 않게) |
| 7 | `Day N`으로 옮기면 무조건 맨 뒤 | 시간이 있으면 그 날 **시간 자리**에 |
| 8 | 시간 미정 카드의 '미정'은 글자 | '미정'을 누르면 바로 그 항목 수정 창 |

검증: `verify-time-sort`(라이브 11/11), `verify-time-ux`(8/8), `verify-time-stress`(18/18 — 같은 시간·23:59↔00:00·연속 추가·수정·드래그·+30분·Day 이동·연타·긴 글자·시트 반복), 회귀 `verify:ui` 42·`verify:qa` 49·`verify:share` 41·`v21` 29·`v20` 20·`v19` 16·`verify-maplink` 11. (`v20`의 첫 카드 위치 2건은 이번 변경 전에도 같은 값으로 실패하던 데모 시드 화면 특성.)

---

## v21 · 슈퍼앱 2차 업그레이드 — 첫 여정의 끊김 제거 (2026-12-03, `0.6.0`)

제미나이(`gemini-3.5-flash-lite`)에게 라이브 390×844 화면 16장(홈·새 일정·빈 일정·장소·준비물·정산·포토북·보관함·코스 퍼가기·마이·저장 직후)을 주고 "처음부터 끝까지 쓰면서 가장 편해질 5~7건"을 받아, 실측으로 확인한 것만 구현했다([`gemini_v21_superapp2.md`](gemini_v21_superapp2.md)).

| # | 이전 | 이후 (v21) |
| --- | --- | --- |
| 1 | 새 일정 = FAB→방식→직접 만들기→제목→만들기 **7탭 + 타이핑** | 시트 맨 위 **빠른 시작 3종**(오늘·이번 주말·2박 3일) **1탭 생성** + 제목 추천 칩·날짜 요약(`12.5 (토) ~ 12.6 (일) · 1박 2일`) |
| 2 | 장소 저장 → 시트가 닫힘, 다음 장소는 '+장소 추가'부터 **다시 3탭** | **연속 추가** 스위치 — 저장해도 시트가 검색 화면으로 돌아가고 `N곳 담음` 배지 (기기에 기억) |
| 3 | 빈 일정에 장소 추가/메모/지도뿐 | **AI 코스로 채우기**(새 일정이 아니라 지금 일정에 담김) · **인기 코스에서 골라 담기**(장소만 담고 8초 되돌리기) |
| 4 | 준비물 0/0에서 '여권, 상비약…' 하나씩 타이핑 | **추천 묶음 3종**(해외여행 기본팩 7·당일치기팩 5·1박 2일팩 5) 1탭 추가, 중복은 건너뜀 |
| 5 | 정산 지출 0건에서 '지출 추가'가 화면 아래(y≈1330) | 예산 카드 바로 밑 **첫 지출 배너**(y≈230) + 지출 입력 시트 |
| 6 | 코스 퍼가기 필터 3줄이 첫 코스 카드를 700px 아래로 | 기간·예산은 **접힌 필터**(활성 개수·요약 칩) → 첫 코스 **295px** |
| 7 | '시간 미정으로 두기' 링크가 입력칸에 겹쳐 터치 불가 | 라벨 줄의 `미정` 버튼(34×40)으로 교체, 겹침 없음 |
| 8 | 홈에서 3단계 안내가 다가오는 일정보다 위 | 다가오는 일정(158px) → 안내(332px) 순서, 안내 카드는 한 줄로 축소 |

- 새 파일: `src/components/plan/CourseFillSheet.tsx`(공개 코스 → 지금 일정에 담기), `scripts/v21-superapp2-check.mjs`(라이브 390×844 실측 29항목).
- 확장: `AiPlanModal` 에 `targetPlan` — 빈 일정을 채울 때 새 일정을 만들지 않고 그 일정에 장소만 담는다(일수 선택 숨김, 일수 초과분은 마지막 날로 모음).
- 회귀: 기존 `data-testid` 유지. 코스 퍼가기 필터가 접히면서 `verify:qa`·`live-check`에 '필터 열기' 한 단계를 추가했다(검증 내용 동일).

---

## v17 · 여행 패스(4,900원) · 오프라인 팩 · 다통화 정산 리포트

무료 기능(실시간 공동편집·AI 코스·N빵 기본·영수증 스캔·포토북 30장·기사님 화면)은 **그대로 무료**로 두고, "여행 중"에만 값이 생기는 두 가지를 여행 패스(1회 결제 4,900원 · 30일)에 담았다.

| 기능 | 무료 | 여행 패스 |
| --- | --- | --- |
| 오프라인 팩 | 화면 미리보기 | **원클릭 저장 · 단독 HTML 열람** |
| 다통화 정산 리포트 | 전체 미리보기 | **엑셀 CSV(UTF-8 BOM) · PDF/인쇄** |
| 포토북 | 일정당 30장 · 1,080px | 무제한 · 1,920px · PDF/ZIP |

- **오프라인 팩** (`lib/offlinePack.ts`, `components/plan/OfflinePackSheet.tsx`, `OfflinePackView.tsx`): 타임라인·장소·현지어 주소·고정 정보(숙소 비번)·항공편·바우처 번호·동선 좌표를 localStorage에 저장한다. 좌표는 외부 타일 없이 SVG 동선 스케치로 그려 네트워크가 없어도 보인다. `.html` 파일로도 내려받아 파일 앱에서 바로 열 수 있다(외부 요청 0). 서비스 워커가 앱 껍데기를 캐시하므로 비행기 모드에서 앱을 다시 열면 저장된 팩으로 일정이 뜬다. 홈에는 '오프라인 저장한 일정' 카드가 생긴다.
- **다통화 정산 리포트** (`lib/settlementReport.ts`, `components/plan/SettlementReportSheet.tsx`): 지출마다 저장된 `original_amount`·`original_currency`·`applied_rate` 스냅샷으로 통화별 합계·실효 환율·참여자별 부담·최소 이체를 계산한다. 엑셀 CSV는 BOM+CRLF로 한글 깨짐을 막고, PDF/인쇄 리포트는 A4 한 장에 요약→통화→이체→참여자→상세 순서로 담는다.
- **요금제 UI**: `ProModal`을 여행 패스 중심(추천·기본 선택)으로 재구성하고 월간/연간은 보조 옵션으로 내렸다. 비교표에는 무료/패스만 정직하게 적었다. 베타 체험(결제 없음, 7일)은 그대로 유지한다.
- **검증**: 로컬·라이브 390×844에서 무료 잠금 → 베타 체험 → 저장·CSV/PDF 다운로드 → `context.setOffline(true)` 재진입까지 실측. 결과는 `qa-results/v17-pass.json`, 화면은 `v17_*.png`. 제미나이 설계 검토: [`gemini_v17_design_qa.md`](gemini_v17_design_qa.md).

---

## v18 · 제미나이 페르소나 실전 QA (2026-12-03)

제미나이 웹 Pro로 페르소나 12명·테스트 케이스 60개·엣지 12개를 뽑고, P0/P1을 라이브 390×844·다계정으로 실측했다. 산출물: [`gemini_v17_persona_testcases.md`](gemini_v17_persona_testcases.md), 결과: [`v18-live-qa.md`](v18-live-qa.md).

| 수정 | 내용 | 검증 |
| --- | --- | --- |
| **P1 플랜B 좌표** | 교체 시 새 장소명으로 지오코딩해 좌표·주소 갱신, 못 찾으면 이전 핀 제거(`lat/lng null`) + "지도 위치 다시 지정" 안내. 복원 시 좌표까지 원복 | 라이브 `34.6873→null→34.6873` |
| **P1 삭제 확정** | 실행취소 대기 중 화면 이탈·`pagehide`에 대기 삭제를 즉시 확정(유령 항목 방지) | 삭제→홈 이동→DB `2→1` |
| **P2 음수 금액** | `-100` 입력을 오류로 차단(기존엔 조용히 `100`으로 저장) | 저장 0건 + 안내 토스트 |
| **P2 통화 단위** | KRW·JPY·VND 정수, 그 외 소수 2자리로 저장 전 정규화 | `12.345 JPY → 12 JPY` |

회귀: `verify:ui` 42/42 · `verify:qa` 49/49 · `verify:share` 41/41 · `v17-pass-check` 27/27. 화면 `v18_01~v18_07*.png`.

### v18 UX2 · 해외 지출 원화 환산 강조 + 삭제 실행취소 8초 (2026-12-03)

| 항목 | 내용 | 검증 |
| --- | --- | --- |
| 통화 착각 방지 | 지출 입력의 입력 통화를 색 배지·큰 토글(선택 시 파란 채움 + 체크)로 구분하고, 현지 통화 입력 중에는 입력란 바로 아래 **30px `≈ 약 169,200원`** 환산 카드 + 1인당·적용 환율을 표시 | 라이브 JPY 18,000 → `≈ 약 169,200원`, 카드 글자 30px |
| 실행취소 8초 | 삭제 확정 대기 `5000ms → 8000ms`, 토스트도 같은 8초 유지 + 남은 시간 진행 막대·버튼 확대(고령자) | 6초 시점 실행취소 복구 / 8초 후 확정·새로고침 유지 / 대기 중 이탈 즉시 확정 |

실측: `scripts/v18-ux2-check.mjs` 라이브 14/14. 화면 `v18_ux_currency.png`, `v18_live_undo_at6s.png`.

---

## 지도 설정 (고해상도 타일 · Google Maps 선택)

지도는 **키 없이도** 동작하고, 키를 넣으면 Google Maps로 바뀝니다. 화면 코드는 항상 `<MapView>` 하나만 쓰므로 나중에 제공자를 바꿔도 다른 화면은 그대로입니다.

| 설정 | 지도 | 비고 |
| --- | --- | --- |
| (기본) 키 없음 | OpenStreetMap(한글 지명) → OpenStreetMap France → Esri World Street 자동 폴백 | 2026-11-29 CARTO 가 API 키를 요구해(워터마크) 체인에서 제외. `maxZoom 19` 고정 |
| `VITE_GOOGLE_MAPS_API_KEY` 설정 | Google Maps JS API | 스크립트가 차단·실패하면 자동으로 타일 지도로 되돌아감. 지도 카드의 **[기본 지도 | 구글맵] 탭**으로 그 자리에서 전환(선택값 기기 저장). **해외·혼합 Day 에서는 이 지도가 자동으로 선택된다**(v9.9) |
| `VITE_KAKAO_MAPS_API_KEY` 설정 | 카카오맵 JS SDK | **JavaScript 키** + JavaScript SDK 도메인(`https://dkdzlffptm-star.github.io`, 로컬 `http://127.0.0.1:4173` 등) + 제품 설정 > 카카오맵 **사용 ON** 필요. 키가 없으면 카카오 탭이 나타나지 않는다 |

> v9.8에서 카카오맵 JavaScript 키를 실제로 발급·연결했습니다: 카카오 디벨로퍼스 앱 **모아플랜**(앱 ID `1673931`) · JS 키 `08105c1c…`(도메인 제한 공개 키) · JavaScript SDK 도메인 4개(`https://dkdzlffptm-star.github.io` + 로컬 3개) · 제품 설정 > 카카오맵 **사용 ON**(이 계정의 첫 카카오맵 활성화 앱 → 일간 무료 쿼터 배정).
>
> ⚠️ **카카오맵은 대한민국 영토만 지도 타일을 제공합니다**(카카오 데브톡 공식 답변). 해외 일정(오사카·도쿄 등)은 지도가 이동만 하고 타일이 빈 배경으로 나옵니다.
>
> **v9.9 — 국내·해외 자동 지도**: 보고 있는 **Day의 장소 좌표**(장소 선택 시트는 **대상 Day·중심 좌표**)를 `lib/mapScope.ts` 가 판별해
> - **전부 대한민국 영토 안** → [기본 지도 | 구글맵 | 카카오맵] 3택을 그대로 노출하고 사용자가 고른 값을 쓴다(기기에 저장).
> - **해외 좌표가 하나라도 섞이면**(예: Day 1 서울·인천공항 → Day 2 인천공항+오사카, 또는 도쿄) → **카카오 탭과 전환 탭을 숨기고 구글맵으로 자동 전환**. Day 탭을 옮기면 그 자리에서 다시 판별한다. 구글맵 키가 없거나 로딩에 실패하면 내부적으로 기본 지도(OSM)로 폴백하고 배지 문구도 '해외 일정 · 기본 지도'로 바뀐다.
> - 자동 전환 중에도 **사용자가 저장한 선택값은 건드리지 않으므로**, 국내 Day로 돌아오면 카카오맵이 그대로 복원된다.

> v9.6에서 실제 키를 발급해 두었습니다: 프로젝트 `moaplan-516222` · 키 이름 `moaplan-web-maps` · API 제한 `Maps JavaScript API 1개` · HTTP 리퍼러 `https://dkdzlffptm-star.github.io/*` (+ 로컬 검증용 `http://127.0.0.1:4173/*`). 결제 계정은 아직 연결하지 않았고(무료 평가판 상태), 그 상태에서도 지도 렌더링이 확인되었습니다. 사용량이 무료 한도를 넘으면 키가 `BillingNotEnabled`/할당량 오류를 내고 앱은 기본 지도로 자동 전환합니다.

```bash
# .env  (저장소에는 키를 커밋하지 마세요)
VITE_GOOGLE_MAPS_API_KEY=AIza...
```

**Google Cloud Console에서 반드시 함께 설정하세요** (키는 웹 번들에 그대로 노출됩니다):

1. API 제한: **Maps JavaScript API**만 허용
2. 애플리케이션 제한 – 웹사이트: `https://dkdzlffptm-star.github.io/*` (+ 로컬 개발용 `http://localhost:*`)
3. 애플리케이션 제한 – Android 앱: 패키지 `com.moaplan.app` + 릴리스 SHA-1 지문
4. 결제 → **일일 할당량 상한** 설정(예: 하루 1,000회)으로 예상치 못한 과금 차단

키·도메인 제한이 없으면 타인이 키를 복사해 호출할 수 있습니다. 설정 전에는 키 없이(OpenStreetMap 타일) 배포하는 편이 안전합니다.

### 지도에서 장소 고르기 (v9.7)

- 타임라인 동선 지도와 **「지도에서 장소 선택」 시트**(일정 장소 추가·공동보관함 장소 추가) 모두 지도 위 **[기본 지도 | 구글맵]** 탭으로 전환합니다(선택값 기기 저장·모든 지도 공유).
- 구글맵 모드에서 **확대한 뒤** 지도를 누르면 그 지점 좌표 + 역지오코딩 주소가 채워지고, **POI(가게·명소) 아이콘**을 누르면 `event.placeId` 로 장소를 잡습니다. `event.stop()` 으로 구글 기본 정보창은 뜨지 않습니다.
- POI 이름은 **Places API** 가 켜져 있으면 가게 이름 그대로, 꺼져 있으면(현재 프로젝트 상태) 역지오코딩한 도로명 주소로 채웁니다. 가게 이름까지 자동으로 채우려면 GCP 프로젝트 `moaplan-516222` 에서 **Places API 사용 설정**이 필요합니다(사용량 과금 — 켜기 전에 사용자 확인).
- 확대·이동한 지도는 **사용자가 직접 축소하기 전까지 유지**됩니다(핀 클릭·리렌더·지도 클릭·주소 입력에도 줌이 그대로). Day 전환처럼 명시적으로 화면을 바꿀 때만 다시 전체 보기로 맞춥니다.

### 구글맵을 로컬에서 검증하는 방법 (키 리퍼러 제한 때문에)

키의 HTTP 리퍼러가 `https://dkdzlffptm-star.github.io/*` 로 제한돼 있어 `127.0.0.1` 에서 열면 `RefererNotAllowedMapError` 가 나고 앱은 기본 지도로 폴백합니다. 실제 배포와 같은 조건으로 검증하려면:

```bash
# 1) pages 빌드(+구글 키)
VITE_GOOGLE_MAPS_API_KEY=AIza... npm run build:pages
# 2) 배포 도메인을 127.0.0.1 로 돌리는 자체 서명 인증서 준비(한 번만)
mkdir -p .certs && openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout .certs/key.pem -out .certs/cert.pem -days 2 -subj "/CN=dkdzlffptm-star.github.io"
# 3) https://dkdzlffptm-star.github.io:8443/moaplan/ 로 dist/ 를 내주고 검증
MAPZOOM_HTTPS=1 VITE_GOOGLE_MAPS_API_KEY=AIza... node scripts/verify-map-zoom.mjs
```

---

## 0. 웹에서 바로 체험 (설치 없이)

- 앱: <https://dkdzlffptm-star.github.io/moaplan/>
- 개인정보처리방침: <https://dkdzlffptm-star.github.io/moaplan/#/privacy>
- 이용약관: <https://dkdzlffptm-star.github.io/moaplan/#/terms>
- 계정 삭제 안내: <https://dkdzlffptm-star.github.io/moaplan/#/account-deletion>
- 공유 일정 예시: <https://dkdzlffptm-star.github.io/moaplan/#/s/osaka-2n3d>

> 로그인 없이 **둘러보기**를 누르면 데모 데이터(localStorage)로 모든 기능이 동작합니다.

### GitHub Pages 배포 방식

- 배포본은 `gh-pages` 브랜치에서 서비스됩니다. (`main` = 소스, `gh-pages` = 빌드 결과물)
- Google 지도 키는 저장소에 넣지 않고 배포할 때만 환경변수로 넘깁니다:
  ```bash
  VITE_GOOGLE_MAPS_API_KEY=AIza... npm run deploy:pages
  ```
  (키 없이 배포하면 기본 지도(OpenStreetMap)만 나오고 전환 탭은 숨겨집니다.)
- 코드를 고친 뒤에는 **`npm run deploy:pages`** 한 번이면 됩니다. `GITHUB_PAGES=1` 빌드 → `dist/` 를 `gh-pages` 브랜치로 force-push 까지 자동으로 합니다.
- 저장소 Settings → Pages → Source 가 `Deploy from a branch` / `gh-pages` / `/ (root)` 로 되어 있어야 합니다.
- 서브패스 배포를 위해 `vite.config.ts` 의 `base` 가 `/moaplan/` 로 바뀌고, 빌드 끝에 `dist/404.html`(index.html 복사본)과 `.nojekyll` 을 만듭니다.
- 라우팅은 `#/plan/xxx` 형태의 해시 경로를 씁니다. 해시는 항상 200 으로 index.html 을 받아 새로고침·링크 미리보기가 안전하고, 경로형 URL(`/moaplan/privacy`)도 `404.html` 폴백으로 그대로 열립니다.
- 배포 전 점검: `npm run build:pages && npm run verify:pages` (Pages 와 같은 서브패스 환경을 로컬에서 재현해 화면·딥링크·자산 200 여부를 확인)
- 참고: `.github/workflows/deploy.yml` 은 GitHub Actions 로 배포하는 대안 워크플로입니다. 현재 저장소 연결에는 `workflows` 권한이 없어 push 로는 올릴 수 없으므로, 쓰려면 GitHub 웹에서 직접 커밋한 뒤 Settings → Pages → Source 를 `GitHub Actions` 로 바꾸면 됩니다.

---

## 1. 지금 바로 실행하기 (30초)

> **Node.js 22 이상**이 필요합니다. (Capacitor 8 기준 / `node -v`로 확인)

```bash
npm install
npm run dev
```

브라우저에서 `http://localhost:5173` 을 열고 **로그인 없이 둘러보기**를 누르면 됩니다.
`.env` 파일이 없으면 자동으로 **데모 모드**로 동작하며, 아래 기능이 모두 오류 없이 작동합니다.

- 로그인(Google·카카오·애플 버튼) / 둘러보기 / 마이페이지
- 샘플 일정 3개: `성수동 토요일 데이트 코스`, `오사카 2박 3일 먹방 & 감성 여행`, `제주 1박 2일 힐링 드라이브`
- 일정 생성·수정·삭제, 일자 추가, 드래그 순서 변경, 장소 검색·자유 핀 등록
- AI 10초 코스 생성(한 줄 요청 / 카톡 붙여넣기) → 내 일정에 반영
- 공유 링크 `/s/:shareSlug`, 장소별 좋아요(투표), 내 일정으로 복사
- 체크리스트(담당자 지정), N빵 정산(최소 이체·현지통화 환산·예산 대시보드·영수증 스캔), 여행 모드(날씨·수동 환율)
- 약속 라이브(상태·시간 밀기), 항공편 번호 카드(자동 조회·PNR), 고정 공용 정보, 후보 장소 투표
- 이동 동선 지도(번호 핀·구간 거리), 영업시간·휴무일 경고, 일괄 순서 변경(묶음·최단 동선·Day 맞바꾸기)
- 플랜 B 1초 교체, 예약 바우처 지갑, 공용 포토북(WebP 자동압축·장소별 앨범·PRO 한도)
- 공동 던져두기 보드(`/stash`)에서 찜한 장소로 코스 생성, 공개 코스 퍼가기(`/explore`)
- 한 장 요약 일정표 인쇄·PDF, 데모 PRO 체험, 개인정보처리방침·이용약관(한국 법령 기준 초안), 2단계 확인 후 회원 탈퇴

빌드·타입 검사:

```bash
npm run typecheck   # tsc --noEmit
npm run build       # 타입 검사 + vite build → dist/
npm run preview     # 빌드 결과를 http://localhost:4173 에서 확인
```

---

## 2. 구현된 화면과 기능

| # | 화면 | 핵심 기능 |
| --- | --- | --- |
| 1 | **로그인 & 둘러보기** | Google / 카카오 / 애플 로그인, 게스트 둘러보기, 데모 모드 안내, 약관 동의 문구 |
| 2 | **홈 (통합 일정 보드)** | `전체 / 일상 / 여행` 필터, D-Day 배지·태그·항목 수, 파란 `AI 10초 코스 생성` 배너, 우측 하단 `+ 새 일정` FAB, `PRO` 배지·설정 |
| 3 | **타임라인 일정표** | 제목·날짜·공유·더보기, 여행 모드 토글, 날씨·환율 미니 바, `Day 1/2…` 가로 탭 + `+ 일자 추가`, 드래그 정렬, **실제 도로·강·지명이 보이는 Leaflet 지도(번호 핀·점선 동선·팝업)**, 카카오맵/구글맵 길찾기, 하단 `일정 / 준비물 / N빵 정산 / 포토북` |
| 4 | **장소 추가(목록·지도)** | 장소 검색(한국·일본 주요 스팟 50곳 내장) + `+ 내 장소 직접 입력`, **`지도에서 장소 추가`** — 지도 탭/OSM 검색/주변 추천으로 핀을 찍고 Day·시간·카테고리·비용·메모를 정해 바로 일정에 추가 |
| 5 | **AI & 공유 & 정산** | 한 줄/카톡 2탭 AI 코스, `/s/:slug` 읽기 전용 타임라인 + 좋아요 + 복사, N빵 정산 최소 이체 |
| 6 | **공동보관함 (공동 던져두기 보드)** | 보드 전환·멤버·초대 링크·지역 필터, 인스타 릴스/링크 던져두기, **`지도에서 추가` 모드(지도 핀·보관함 지도)**, ♥ 같이 가고 싶어요, 선택한 장소로 코스 10초 생성(좌표 유지) |
| 7 | **코스퍼가기 (공개 템플릿)** | **검색(제목·지역·태그·장소명) + 분류 칩(국내·해외·데이트·맛집·힐링) + 필터(기간·예산) + 정렬(인기·최신·비용·기간)**, 0건 빈 상태·필터 초기화, 12개 샘플 코스, 내 일정으로 1초 복제, 공유 시트에서 내 코스 공개 발행 |
| 8 | **일정 상세 v4** | **지인에게 공유(공유 시트·이름/역할 초대·공유 링크 `#/s/{slug}`)와 약속 라이브 자동 반영(공유됨·확인 대기 → 확인함 → 이동 중 → 도착)**, **투표 고도화(새 투표 만들기·선택지 자유 편집·단일/복수 배지·마감/재오픈·투표 완료/미투표자 명단·1인 1표 교체 투표)**, 항공편 카드, 고정 공용 정보, 실제 지도 동선, 영업시간·휴무일 경고, 일괄 순서, 플랜 B, 바우처, 포토북, 예산 대시보드, 영수증 스캔, PDF 요약 |
| + | **마이페이지** | 프로필·통계, PRO 요금제 모달(데모 PRO 체험), 약관/개인정보처리방침, 데이터 저장 방식, 로그아웃, 회원 탈퇴(2단계) |
| + | **웹 문서 페이지** | `/privacy`, `/terms`, `/account-deletion` — Play Console 제출용 공개 URL로 사용 |

### 요금제 (PRO 모달)
| 상품 | 가격 | 비고 |
| --- | --- | --- |
| 여행 패스 | **4,900원 / 1개월** | 여행 한 번만 필요할 때 |
| Pro 월간 구독 | **3,900원 / 월** | 7일 무료 체험 |
| Pro 연간 구독 | **29,000원 / 년** | 월간 대비 38% 절약, 7일 무료 체험 |

### v6 (제미나이 2차 교차검증 반영)
| 항목 | 내용 |
| --- | --- |
| 공유 링크 | 데모에서도 링크에 일정 스냅샷을 압축(`?d=`)해 담아 **다른 폰·다른 브라우저에서도 열람**. 숙소 비밀번호·바우처·정산·투표·포토북은 링크에서 제외 |
| 타임라인 | 카드에서 바로 삭제 → **8초 안에 실행 취소**, 수정 시트 이탈 시 **작성 취소 확인** |
| N빵 정산 | 참여자 **이름 수정·정산에서 제외**(결제 지출 정리), 이체별 **송금 완료 표시**, **내 계좌번호** 저장·복사 |
| 바우처 | QR·예약번호 **풀스크린 확대**(밝기·큰 글씨), **바우처 모아보기**(사용 전/완료), 예약 캡처 **WebP 자동 압축** |
| 플랜 B | 교체 직후 **'원래 일정 복원'** 실행 취소(바우처 유지) |
| 공개 코스 | 발행 전 **민감정보 제외 미리보기**, 카드 ⋯에서 **신고·작성자 숨기기** |
| 고객센터 | 1:1 문의(이메일)·FAQ·환불 정책·**사업자/운영자 정보**, 푸터 고지 |
| 현장 | 장소 카드에서 **'기사님께 보여주기'** 큰 글씨 화면, 약속 라이브 시간 변경 시 **카톡 알림 멘트 복사** |

> 현재 데모에서는 결제가 진행되지 않습니다. Play Console 등록 후 Google Play 인앱 결제(또는 RevenueCat)로 연결하세요.

---

> **지도 타일 참고**: API 키 없이 쓰도록 OpenStreetMap 표준 타일(실패 시 OpenStreetMap France → Esri World Street Map)을 사용합니다.
> 2026-11-29 CARTO Voyager 타일이 API 키를 요구하며 "API KEY REQUIRED" 워터마크를 돌려주기 시작해 체인에서 뺐고, Esri World Street 은 한국 14단계 이상 도로 데이터가 없어 "Map data not yet available" 회색 타일이 나와 1순위로 쓰지 않습니다.
> 개인·프로토타입 사용에는 충분하지만, 스토어 출시로 사용자가 늘면 OSM 타일 사용 정책(대량 요청 제한)에 맞춰
> MapTiler·Carto·Stadia 등 키 기반 타일 제공자로 바꾸는 것을 권장합니다. (`src/components/map/LeafletMap.tsx` 한 곳만 수정)

## 3. 기술 스택

- **React 18 + TypeScript + Vite 6** — 빠른 HMR, 정적 배포 최적화
- **Tailwind CSS** — 모바일 퍼스트 디자인 시스템 (`#3186FF`, `#F7F8FA`, `rounded-2xl`)
- **@dnd-kit/core · sortable · utilities** — 좌측 핸들에서만 동작하는 `touch-action: none` 드래그 정렬
- **lucide-react** — 아이콘
- **@supabase/supabase-js** — 인증·DB·RLS·Edge Function
- **Capacitor 8** — Android `.aab` 패키징
- **Pretendard Variable** — 한국어 UI 폰트(로컬 번들, 오프라인에서도 동일하게 표시)

---

## 4. 프로젝트 구조

```
work/moaplan/
├─ assets/
│  ├─ icon-only.png          # 앱 아이콘 원본 1024×1024 (Capacitor 아이콘 소스)
│  ├─ splash.png             # 스플래시 2732×2732
│  └─ splash-dark.png
├─ public/
│  ├─ favicon.svg            # 핀+타임라인 로고 SVG
│  ├─ icon-192.png, icon-512.png, apple-touch-icon.png
│  ├─ manifest.webmanifest   # PWA 매니페스트
│  └─ fonts/PretendardVariable.woff2
├─ src/
│  ├─ App.tsx                # 라우팅 + 로그인 게이트 + 전역 모달
│  ├─ components/
│  │  ├─ LoginScreen.tsx
│  │  ├─ HomeScreen.tsx
│  │  ├─ BottomNav.tsx       # 내 일정 / 공동보관함 / 코스퍼가기 / 마이
│  │  ├─ NewPlanSheet.tsx / AiPlanModal.tsx / ShareScreen.tsx
│  │  ├─ SettingsScreen.tsx / ProModal.tsx
│  │  ├─ LegalModal.tsx / LegalPage.tsx / AccountDeletionPage.tsx
│  │  ├─ stash/StashScreen.tsx      # 공동 던져두기 보드·코스 조합
│  │  ├─ explore/ExploreScreen.tsx  # 공개 코스 템플릿 퍼가기
│  │  ├─ map/
│  │  │  ├─ LeafletMap.tsx   # 실제 지도(OpenStreetMap 타일 + 폴백, 번호 핀·동선·팝업)
│  │  │  └─ MapPickerSheet.tsx # 지도에서 장소 추가(탭·OSM 검색·주변 추천, 일정/보관함 공용)
│  │  ├─ plan/
│  │  │  ├─ PlanScreen.tsx    # 헤더(PDF·공유)·Day 탭·4개 서브 탭·모달 오케스트레이션
│  │  │  ├─ TimelineTab.tsx   # dnd-kit 정렬 + 카드 액션(좋아요·플랜B·바우처·사진)
│  │  │  ├─ RouteMap.tsx      # 실제 Leaflet 이동 동선 지도 + 지도에서 추가 버튼
│  │  │  ├─ FlightCards.tsx   # 항공편 보딩 카드·고정 공용 정보
│  │  │  ├─ PollCard.tsx      # 투표 목록·새 투표 만들기(단일/복수·마감·1인 1표)
│  │  │  ├─ LiveBar.tsx       # 약속 라이브(멤버 + 공유 지인 상태)·시간 밀기
│  │  │  ├─ BulkReorderSheet.tsx # 묶음·최단동선·Day 맞바꾸기·일괄 이동
│  │  │  ├─ PlanBSheet.tsx / VoucherSheet.tsx / ReceiptScanSheet.tsx
│  │  │  ├─ PhotobookTab.tsx  # WebP 압축 업로드·장소별 앨범·PRO 게이트
│  │  │  ├─ PrintSummarySheet.tsx # 한 장 요약 인쇄/PDF
│  │  │  ├─ PlaceSheet.tsx    # 장소 검색 + 자유 핀
│  │  │  ├─ ChecklistTab.tsx  # 담당자 배지
│  │  │  ├─ SplitTab.tsx      # 예산 대시보드·N빵 정산
│  │  │  └─ TravelBar.tsx     # 날씨·환율
│  │  └─ ui/                  # Sheet, Modal, Toast, Switch, Segmented
│  ├─ services/
│  │  ├─ db.ts                # 데모/Supabase 자동 선택
│  │  ├─ localBackend.ts      # localStorage 구현 (샘플 시드 포함)
│  │  ├─ supabaseBackend.ts   # Supabase 구현 (CRUD·공유·좋아요)
│  │  ├─ supabaseClient.ts
│  │  └─ aiService.ts         # Edge Function 호출 + 로컬 생성기 폴백
│  ├─ lib/
│  │  ├─ ai.ts                # 문구 분석 → 한국어 타임라인 생성기
│  │  ├─ settlement.ts        # 1/N 분배 + 최소 이체 알고리즘
│  │  ├─ weather.ts           # Open-Meteo + 계절 추정 폴백
│  │  ├─ geo.ts               # 하버사인 거리·요일/휴무·최단 동선·묶음 이동
│  │  ├─ geocode.ts           # Nominatim 장소 검색·역지오코딩(실패 시 내장 데이터 폴백)
│  │  ├─ polls.ts             # 투표 정규화·1인 1표 집계·투표자/미투표자 요약
│  │  ├─ photobook.ts         # Canvas WebP 압축·샘플 추억 카드
│  │  ├─ flights.ts           # 편명 프리셋·항공사 추정
│  │  ├─ pro.ts               # 데모 PRO 체험 상태
│  │  ├─ date.ts / format.ts / router.ts
│  ├─ data/                   # 샘플 일정, 장소 검색 데이터
│  ├─ content/legal.ts        # 개인정보처리방침·이용약관 초안
│  └─ types.ts
├─ supabase/
│  ├─ schema.sql              # plans·items·expenses + stash 2개 테이블 + RLS + RPC
│  └─ functions/
│     ├─ _shared/gemini.ts        # Gemini 3.6 Flash 호출 + 모델 폴백 체인
│     ├─ generate-plan/index.ts  # Gemini 3.6 Flash 코스 JSON 생성
│     ├─ plan-b/index.ts         # 현장 플랜 B 대체 장소 3곳 추천
│     └─ scan-receipt/index.ts    # 영수증·예약 캡처 비전 인식
├─ scripts/verify-ui.mjs      # Playwright 화면·동작 자동 검증 (42개 시나리오)
├─ scripts/verify-pages.mjs   # GitHub Pages 서브패스 배포 검증 + 신규 기능 15개 시나리오
├─ codemagic.yaml             # GitHub 연동 → Android(.aab)·iOS(.ipa) 클라우드 빌드
├─ GEMINI_UPDATES.md          # 제미나이 최신 개선사항 원문 정리
├─ capacitor.config.ts
├─ vercel.json                # SPA 라우팅·보안 헤더
├─ .env.example
└─ README.md
```

---

## 5. 디자인 · 모바일 규칙

- **모바일 퍼스트**: 데스크톱에서는 중앙 정렬 `max-width: 480px`, 모바일은 전체 화면
- **Safe Area**: `env(safe-area-inset-top/bottom)`를 헤더·바텀시트·하단 탭에 적용
- **입력창 확대 방지**: `input`, `textarea`, `select` 폰트 최소 `16px`
- **컬러**: 배경 `#F7F8FA`, 카드 흰색 `rounded-2xl`, 포인트 `#3186FF`
- **터치**: 드래그 핸들에만 `touch-action: none` · 카드 탭 영역과 분리
- **텍스트**: 모든 UI 문구는 자연스러운 한국어

---

## 6. 데모 모드 vs Supabase 모드

| | 데모 모드 (기본) | Supabase 모드 |
| --- | --- | --- |
| 조건 | `.env` 없음 | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 설정 |
| 저장 | 브라우저 `localStorage` | Postgres + RLS |
| 로그인 | 버튼 클릭 시 데모 계정/게스트 | Google·카카오·애플 OAuth, 익명 로그인 |
| 공유 링크 | 같은 기기에서만 열림 | 링크를 아는 누구나 열람·좋아요 |
| AI | 앱 내 규칙 기반 생성기 (결과에 '앱 내 생성기' 표시) | Gemini 3.6 Flash Edge Function (결과에 'Gemini' 표시, 실패 시에만 로컬 폴백) |
| 공동 보관함·공개 템플릿 | 이 기기 localStorage | `stash_boards`·`stash_items` + 공개 Plan |
| 포토북 사진 | 기기에서 WebP 압축 후 localStorage | 기기 압축 후 Storage `plan-photos`(상용 배포 시) |
| PRO | 로컬 데모 체험 토글 | RevenueCat/Play 인앱 결제 연결 |

데모 데이터 초기화: 브라우저 개발자도구 → Application → Local Storage → `moaplan.demo.state.v1` 삭제
(또는 마이페이지 → 회원 탈퇴 → 다시 둘러보기)

> `.env`를 바꾼 뒤에는 개발 서버를 **재시작**해야 반영됩니다.

---

## 6-1. 실서버(Supabase + Gemini) 연결 상태 — v9.1

| 항목 | 값 |
| --- | --- |
| Supabase 프로젝트 | `moaplan` · ref **`bjoecnlkgytzybbjbfaj`** · 리전 **ap-northeast-2(서울)** · 무료 플랜 |
| Project URL | `https://bjoecnlkgytzybbjbfaj.supabase.co` |
| 프론트 키 | **publishable** 키(`sb_publishable_…`)를 `VITE_SUPABASE_ANON_KEY` 로 사용 (레거시 anon JWT 는 2027년 초 폐지 예정) |
| DB | `schema.sql` + `supabase/migrations/2026-11-30-invite-accept-live-seed.sql` 적용 완료 — 7개 테이블, **RLS 전부 ON**, RPC `delete_my_account`·`like_plan_item`·`like_stash_item`·`has_plan_*`·`has_board_access` + **`accept_plan_invite`·`get_plan_by_invite`·`set_live_status`·`set_share_guest_status`·`seed_starter_plans`**, 트리거 `on_auth_user_created`·`plans_touch_updated_at`, **Realtime publication(`plans`·`plan_items`·`plan_members`)** |
| Auth | **익명(게스트) 로그인 ON**, **Google OAuth ON**(Google Cloud 프로젝트 `moaplan-516222` 웹 클라이언트, 승인된 리디렉션 `https://bjoecnlkgytzybbjbfaj.supabase.co/auth/v1/callback`), Site URL `https://dkdzlffptm-star.github.io/moaplan/`, Redirect 허용 `…/moaplan/**`·`http://localhost:5173/**`·`http://localhost:4173/**`. Kakao/Apple 은 아직 꺼져 있어 화면에 '출시 예정'으로 표시 |
| Edge Functions | `generate-plan` · `plan-b` · `scan-receipt` (JWT 검증 없이 배포, `GEMINI_API_KEY` 는 **Supabase 시크릿으로만** 보관) |
| Gemini 모델 | `gemini-3.6-flash`(thinking low) → `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` 폴백 체인 |

> Google 클라이언트 ID/Secret 은 **Google Cloud 콘솔과 Supabase 대시보드에만** 있고 저장소·번들·`.env` 에는 넣지 않습니다. 프론트는 `VITE_SOCIAL_LOGIN_ENABLED=1` 하나로 버튼을 켭니다.

### 공유 · 참여 흐름 (v9.1에서 고친 것)
- 예전에는 `plan_members` INSERT/UPDATE 가 `has_plan_write_access()` 만 허용해서 **링크로 들어온 다른 사용자가 자기 자신을 참여자로 넣을 수 없었습니다**(= "타인이 수락이 안 된다"의 원인). 이제 `accept_plan_invite(slug)` 가 `SECURITY DEFINER` 로 참여자 등록 + 약속 라이브 '확인함' 표시를 한 번에 처리합니다.
- 약속 라이브 상태는 행 전체를 덮어쓰지 않고 `set_live_status`/`set_share_guest_status` 로 **한 사람 상태만** 갱신합니다(A·B 동시 변경에도 서로 지우지 않음).
- Supabase Realtime 구독으로 A↔B 화면이 **새로고침 없이** 동기화됩니다(약속 라이브·장소 추가·참여자).
- 신규 사용자는 `seed_starter_plans()` 로 첫 화면 샘플 일정 2개(성수동 데이트·오사카 2박 3일)를 **한 번만** 받습니다(삭제해도 다시 생기지 않음).
- 탐색 탭의 기본 공개 코스 12종은 서버 계정 없이 앱에 내장되어 실서버 모드에서도 항상 보이고, 퍼가면 내 일정으로 실제 저장됩니다.

### v9.2 — 6차 듀얼 계정 QA P0/P1 반영 (2026-11-30)
적용 SQL: `supabase/migrations/2026-11-30-v92-permissions-live-userid.sql` (idempotent, 실서버 적용 완료)

| QA | 고친 것 | 구현 |
| --- | --- | --- |
| #2 | **참여자 시점 뒤집힘** — 위 '내 상태'는 항상 로그인 본인, 아래 '함께하는 멤버'는 본인을 뺀 사람 | `PlanScreen` 이 `members.is_me`/`share_guests` 를 사람 단위로 합쳐 `LiveBar` 에 전달 |
| #13 | **약속 라이브 키를 이름 → `user_id`** 로 전환(레거시 이름 키는 읽을 때 폴백) — 동명이인·이름 변경에도 상태 1:1 | `live_status = { "<user_id>": {name,status,updated_at} }` · `set_participant_status` / `set_my_display_name` RPC · `src/lib/liveStatus.ts` |
| #1 | **여행 모드 토글 잘림** — 스위치 44px 트랙·`overflow-hidden`·thumb 보정, 헤더 우측 그룹 `shrink-0` | `ui/Controls.tsx` · `PlanScreen` 헤더 2행 |
| #3 | **첫 화면 세로 과밀** — 비어 있는 항공편·고정정보·투표는 1줄 칩(`+ 항공편` `+ 고정 정보` `+ 새 투표`), 동선 지도는 타임라인 아래로 | `TimelineTab` 퀵칩 · `RouteMap` 위치 이동 (390/360px 에서 Day 1 카드 첫 화면 노출) |
| #4·#5·#11 | **지인 진입 이탈 방어** — 공유 링크에서 '닉네임 1줄 → 바로 참여'(익명 로그인 자동)를 1순위 CTA 로, Google 은 '베타 테스터 전용' 보조 버튼, 카톡 인앱(UA `KAKAOTALK`) 배너 | `ShareScreen` · `accept_plan_invite(slug, name)` |
| #6 | **권한 경계** — 참여자는 일정 제목·날짜·공개설정·초대 slug 변경 불가(트리거), 주최자 멤버 행 삭제 불가, 일정 삭제는 주최자만 | `guard_plan_meta_update` 트리거 · `plan_members` DELETE/UPDATE 정책 = 본인 또는 주최자 |
| #7 | **이 일정에서 나가기** — 참여자용 RPC + 더보기 메뉴(주최자에게는 '일정 삭제') | `leave_plan(plan_id)` |
| #17 | **초대 링크 재발급 · 참여자 내보내기** — 주최자 전용, 예전 링크 즉시 무효화 | `rotate_share_slug` · `remove_plan_member` · 공유 시트의 '함께하는 멤버' 관리 |
| #23 | **미리보기 민감정보 차단** — 수락 전/비로그인에는 제목·날짜·장소만. `pinned_info`(숙소 비번)·항공 예약번호·투표·포토북·초대 명단 미반환 | `get_plan_by_invite` 화이트리스트 + `plans` SELECT 도 주최자·참여자로 제한, 공개 코스는 `list_public_templates`/`get_public_template` RPC |
| #8·#9·#10·#18·#25 | 미리보기 중복 수락 버튼 제거(하단 단일 CTA), 홈 '공유받음' 배지, 헤더 '내 일정/공유받은 일정' 구분, 참여 중 링크 재방문 시 자동 이동, 초대만 받은 사용자의 시작 가이드 문구 | `ShareScreen` · `HomeScreen` · `PlanScreen` |

검증(2026-11-30, 라이브 `https://dkdzlffptm-star.github.io/moaplan/`):
- `npm run verify:ui` — 데모 회귀 **42/42 통과**
- `npm run verify:share` — 2-컨텍스트 A↔B E2E **40/40 통과** (비로그인 미리보기 숙소 비번 미노출 · 닉네임 1줄 참여 · B 화면 시점 · A↔B 실시간 · B는 A 일정/멤버 삭제 불가 · 나가기 · 360/390px 토글·첫 화면)
- 번들에 publishable 키 외 비밀키 없음, 이번 검증이 만든 익명 테스트 계정/일정은 삭제 완료

### v9.9 — Day 별 국내·해외 자동 지도 (2026-12-01)
사용자 승인: **"국내면 기본·구글·카카오 3택, 해외(또는 국내+해외 혼합)면 카카오 탭을 숨기고 구글맵으로 자동 전환. Day 탭을 옮겨도 즉시 바뀌고 확대한 줌은 유지"**

| 항목 | 구현 |
| --- | --- |
| 판별 | **`lib/mapScope.ts`** — `KOREA_BOUNDS`(위도 33~38.7 · 경도 124.5~131.9, 본토+제주·울릉·독도) 안이면 국내. `dayMapOverseas(plan, dayItems)` = 그 Day 장소 좌표(좌표가 비면 `coordOf` 목적지 추정) 중 **하나라도** 국외면 해외. 장소가 하나도 없는 Day 는 목적지로 판단. 장소 선택 시트는 **대상 Day 장소 + 보관함 핀 + 방금 찍은 핀**으로 판별 |
| 적용 | **`lib/mapProvider.ts` `resolveMapChoice(choice, overseas)`** — 해외면 `google`(키 없으면 `basic`) 고정, 국내면 저장된 선택값. `MapView` 가 이 값을 쓰고 실제 그려진 지도를 `onProvider` 로 알려 준다(폴백 반영) |
| UI | 국내 Day: `MapProviderSwitch`(3택). 해외·혼합 Day: 스위치를 그리지 않고 `MapAutoNotice` 배지(항공기 아이콘 + '해외 일정 · 구글맵 자동')만 표시. 지도 카드 하단 문구도 '해외 일정이라 구글맵으로 자동 표시해요(카카오맵은 국내만 지원)'로 바뀐다. 컨테이너에 `data-map-scope="domestic|overseas"`·`data-map-active`(실제 지도) 노출 |
| 적용 화면 | 타임라인 동선 지도(`RouteMap`) · 「지도에서 장소 추가」(`MapPickerSheet`, 시트 안 Day 를 바꾸면 즉시 재판별) · 장소 상세 지도(`ItemMapSheet`) · 공동 보관함 지도(`StashScreen`) |
| 폴백 | 구글맵이 할당량 초과·리퍼러 제한·결제 미설정으로 실패하면 구글이 지도 자리에 `gm-err-container` 오류 상자를 그리거나 캔버스를 만들지 않는다 → `GoogleMapView` 가 이를 감지(`gm_authFailure` + 1.5/4초 검사)해 **기본 지도로 되돌린다**. `gm-style` 이 아예 없으면 '빈 화면'으로 보고 같은 폴백 |
| 부수 수정 | ① `GoogleMapView` 가 `gestureHandling/draggable` 을 **최초 1회만** 줘서 「지도 조작」을 눌러도 구글맵이 잠긴 채였던 문제 — `canDrag` 변화에 맞춰 `setOptions` 로 반영. ② 오프라인 안내를 구글·카카오 지도에도 표시(`MapOfflineNotice` 공용 컴포넌트) |

검증(2026-12-01, 로컬 데모 4173 — 구글·카카오 키가 등록된 도메인):
- **신규 `npm run verify:automap` — 실네트워크 32/32 · 구글 스텁 33/33 통과**
  - 국내 Day(서울): 3택 노출, 카카오 타일 렌더(8장), 기본/구글/카카오 탭 전환
  - 해외 Day·혼합 Day(인천공항+오사카): 전환 탭·카카오 탭 0개, `data-map-scope=overseas`, 안내 배지, 사용자 선택값(카카오) 보존
  - Day 전환: 국내→해외 즉시 자동, 해외→국내 복귀 시 3택과 카카오 복원, Day 전환에서만 재맞춤(줌·중심 변화 확인)
  - 장소 추가 시트: 혼합 Day 에서 자동, 시트 안 D1(국내)로 바꾸면 3택 복원
  - 구글맵 휠 확대 후 리렌더에도 줌 유지, 번들 비밀키 0, 검증용 3일 일정은 끝나면 삭제(장소 6개 정리 확인)
  - 같은 날 구글 키의 **무료 데모 일일 할당량(Maps JavaScript 2D)이 소진**되어 실제 구글 타일이 뜨지 않는 시간대에는, `AUTOMAP_STUB_GOOGLE=1`(구글 JS API 응답을 최소 스텁으로 대체)로 **구글맵을 골랐을 때의 동작(자동 선택·핀·줌 유지)** 을 결정적으로 확인했고, 실네트워크 실행에서는 **할당량 실패 → 기본 지도 폴백**이 설계대로 동작함을 확인했다
- 회귀: `verify:ui` 42/42 · `verify:qa` 49/49 · `verify:pages` 44/44 · `verify:maplink` 11/11 · `verify:mapzoom` 14/14(구글 전용 3단계는 할당량 소진으로 생략) · `verify:kakao` 19/19
- 스크린샷: `auto_map_domestic.png`(국내 Day 3택) · `auto_map_overseas.png`(해외 Day 자동) · `auto_map_mixed.png`(혼합 Day) · `kakao_timeline_korea.png` · `kakao_picker.png`

### v10 — 다중 페르소나 QA 5대 결함 수정 (2026-12-01)
근거: `gemini_multi_persona_qa_v99.md`(v9.9 라이브 다계정 QA + 제미나이 7차 24건). 사용자 요청: **"QA에서 나온 5가지 핵심 수정사항을 지금 바로 반영해 재배포"**

| # | 심각도 | 수정 | 구현 |
| --- | --- | --- | --- |
| 1 | P0 | 공동보관함 첫 저장 무반응 | 보드가 0개인 계정에서 저장하면 `boardId=""` 로 실패했다. `StashScreen` 이 `ensureBoardId()` 로 **'내 보관함' 보드를 자동 생성**해 연결하고(지도 시트·던져두기 시트 공통), 실패는 토스트로 알린다. 목록 정규화(`likes_count`→`likes`)로 카드의 'undefined' 표시도 고쳤다 |
| 2 | P1 | 국내 임의 장소 검색 0건(구글 지오코딩 미활성) | `lib/geocode.ts` 에 **`searchKakao()`**(`kakao.maps.services.Places().keywordSearch`, 카테고리 FD6/CE7/AT4/AD5 매핑) 추가. 국내 Day 검색은 카카오 1순위 → 0건·실패면 OSM 폴백. 결과에 '카카오' 표기. 검색 0건이면 **「'{검색어}'를 지도 가운데에 핀으로 찍기」** 버튼으로 바로 저장 경로를 열고, 저장 버튼은 눌렀을 때 누락 항목을 토스트로 안내한다(비활성으로 무반응이던 문제) |
| 3 | P1 | 초대가 새로고침 때만 보임 | `HomeScreen` 이 `plan_invites`(invitee_id=내 id)를 **Supabase Realtime** 으로 구독하고, 도착 시 토스트 + 카드 즉시 표시. `plan_invites` 를 `supabase_realtime` publication 에 추가(RLS 로 본인 초대만 수신). 포커스·visibilitychange 재조회는 보조로 유지 |
| 4 | P1 | N빵 현지 통화 오해 | 지출 입력에 **`[¥ JPY 현지 통화 | ₩ KRW 원화]` 토글**(여행 일정의 현지 통화가 KRW 가 아닐 때) + 입력 즉시 **굵은 환산·1인당 프리뷰**(`= 약 1,504,000원 · 1인당 376,500원`, `1 JPY = 9.4원`) + 라벨을 선택 통화로 표기. 정산 합산·저장은 원화(`amount`), 원본 금액·통화·적용 환율은 `original_*` 로 함께 저장 |
| 5 | — | 흔한 닉네임이 첫 화면에서 막힘 | **표시 닉네임 중복 허용 · @아이디만 고유**: `users_nickname_lower_uidx` 제거, `check_profile_available`/`set_my_profile` 에서 닉네임 중복 검사 제거(형식 1~20자만), 프론트(최초 설정·마이페이지)도 닉네임 경고·차단 해제. 초대 검색 결과는 **`닉네임 (@아이디)`** 를 한 줄로 보여 동명이인을 구분한다 |

마이그레이션: `supabase/migrations/2026-12-01-v10-nickname-open-and-invite-realtime.sql`(이미 실서버 적용)

검증(2026-12-01, 라이브 `https://dkdzlffptm-star.github.io/moaplan/` — 실제 게스트 계정으로 실서버 E2E):
- **신규 `V10_PART=a|b node scripts/verify-v10-fixes.mjs` — 27/27 통과** (A: ①·②·⑤ 14건 · B: ③·④ 13건)
  - ① 보드 0개 계정 → 지도 저장 시 `내 보관함` 자동 생성(보드 1개) + `stash_items` 1건 + 카드 표시, 시트 닫힘
  - ② '성수동 어니언' 검색 **카카오 결과 3건**(어니언 성수 포함) · '경복궁' 1건 · 0건 검색에서 가운데 핀 버튼 → 핀+이름 저장 → 일정 장소 1개
  - ③ A가 @아이디로 초대 → B 홈에 **새로고침 없이 0초**에 초대 카드 + 토스트, 수락 시 일정 입장
  - ④ JPY 일정에서 160,000 입력 → `= 약 1,504,000원 · 1인당 … · 1 JPY = 9.4원` 프리뷰, KRW 토글 시 '원화 그대로', 저장 결과 `amount=1,504,000 · original 160,000 JPY · rate 9.4`
  - ⑤ 같은 닉네임 2계정 모두 저장(서버에 동명 2명) · 초대 검색에 `지민73445 (@v10jimina73445)` 표시
  - 정리: 이번 실행에서 새로 생긴 계정·일정·보관함 전부 삭제 → `auth.users 9 · users 9 · plans 11 · stash_items 0` 원상 복구
- 회귀(라이브): `verify:automap` **26/26** · `verify:kakao` **20/20** · `verify:ui` **42/42** · `verify:qa` **49/49**
- 스크린샷: `v10_1_stash_first_save.png` · `v10_2_kakao_keyword_search.png` · `v10_3_invite_realtime.png` · `v10_4_split_currency_toggle.png` · `v10_5_nickname_duplicate.png` · 결과 JSON `v10-fixes-verification-a.json`·`-b.json`

### v11 — 5대 신기능: 지도 리사이즈 · 내 장소 · 메모 핀 · 항공편 공항 자동 · 해외 검색 (2026-12-01)
근거: 사용자 요청 5가지 + 제미나이 `어플(모아플랜) 개발` 방 설계 라운드(v11). 설계 표·회귀 TOP 10은 대화 기록 참고.

| # | 기능 | 구현 | 화면 |
| --- | --- | --- | --- |
| 1 | **지도 높이 드래그 리사이즈** | `components/map/MapResizeHandle.tsx` — `useMapHeight(storageKey, 기본높이)` 훅 + 핸들(`role=separator`, `touch-action:none`, 포인터 캡처). 드래그하는 동안 `clientY` 차이로 높이를 바꾸고 140~화면 82%로 제한, 손을 떼면 높이를 `localStorage`에 저장(`moaplan.mapHeight.route·picker·item`), 더블클릭/Home 키로 기본값 복원, ↑↓ 키로 24px 조절. 지도는 높이 변화를 스스로 감지해 다시 그린다 — Leaflet `ResizeObserver→invalidateSize`, Google `ResizeObserver→maps.event.trigger(map,'resize')`, Kakao `ResizeObserver→map.relayout()`(중심·줌 유지) | 타임라인 동선 지도 · 지도에서 장소 추가 시트 · 장소 상세 지도 |
| 2 | **지도에 없는 나만의 장소 저장** | 신규 `saved_places` 테이블(사용자별 RLS 4정책, `user_id=auth.uid()`) + `db.listSavedPlaces/addSavedPlace/deleteSavedPlace`(Supabase·localStorage 양쪽). 지도 시트에서 핀을 찍고 **「내 장소에도 저장」** 을 켜면 이름·카테고리·메모·주소·좌표가 저장되고, 같은 시트의 **「내 저장 장소」** 목록에서 행을 누르면 지도 이동+핀+폼 자동 채움, **＋** 를 누르면 그 Day·시간에 **1탭 추가**, × 로 삭제 | 지도에서 장소 추가 |
| 3 | **메모 핀(상호 없는 위치 메모)** | `plan_items.memo_pin boolean` 추가. 시트 상단 **[📍 장소 | 📝 메모 핀]** 전환, 메모 핀은 이름칸이 메모 내용이 되고 프리셋 칩(사진 포인트·10분 휴식·미팅 장소·노을 명당·화장실·택시 승강장)을 제공. 저장하면 지도에 번호 대신 **📝 보라 핀**(Leaflet/Google/Kakao 공통 tone `memo`), 타임라인 카드에 `📝 메모 핀` 배지 | 지도 시트 · 동선 지도 · 타임라인 |
| 4 | **항공편 → 출발·도착 공항 자동 일정** | `lib/airports.ts` — 주요 공항 **50개**(IATA·한글/영문 별칭·좌표). 항공편 카드를 저장하면 `flightNeedsAirportItems()` 가 출발 공항(출국편=첫날, 귀국편=마지막 날, 경유편=첫날, 출발 시간)과 도착 공항(도착 시간이 출발보다 이르면 자정 넘김으로 보고 다음 Day) 일정을 좌표와 함께 `plan_items`에 자동 추가하고 지도 동선에 연결한다. 중복 방지는 `flight_id + flight_leg` 유니크 인덱스(+ 옛 데이터는 메모 문구)로 하고, 카드 삭제 시 그 카드에서 자동 추가된 공항 일정만 함께 정리한다 | 항공편 카드 · 타임라인 · 동선 지도 |
| 5 | **해외 장소 검색 대폭 개선** | `lib/photon.ts` — **Photon(photon.komoot.io, 키 불필요, CORS 허용)** 1순위 + Nominatim 폴백. 1.1초 최소 간격 스로틀·10분 캐시·동시 요청 직렬화. 한국어 지명을 영문 표기로 바꾸는 사전(`KO_TO_EN_PLACES`, 도시·명소 150여 개)으로 **"도톤보리"·"오사카"** 같은 한국어 검색도 해외 결과가 나온다. 검색 결과 행의 **＋** 로 **1탭 추가**, 행을 누르면 지도 이동+핀+폼 자동 채움, 0건이면 「지도 가운데에 핀으로 찍기」. 장소 추가(`PlaceSheet`) 검색에도 국내 카카오 → Photon → OSM 결과를 붙여 해외 장소를 검색창에서 바로 등록할 수 있다 | 지도 시트 · 장소 추가 시트 |

마이그레이션: `supabase/migrations/2026-12-01-v11-saved-places-memo-pin.sql`(saved_places·RLS·memo_pin·flight_id/flight_leg·유니크 인덱스, 실서버 적용 완료)

검증(2026-12-01, 라이브 `https://dkdzlffptm-star.github.io/moaplan/` — 실제 게스트 계정·실서버):
- **`npm run verify:v11`(=`node scripts/qa-v11.mjs`) — 라이브 21/21 통과**
  - ⑤ 한국어 해외 검색: "도톤보리" 2건 · ＋ 1탭 추가(0→1) · 결과 선택 시 이름 자동 채움
  - ⑤ Photon 실검색: "우메다 스카이 빌딩" → `Umeda Sky Building (Photon)` 결과 1건(한국어→영문 사전 변환 확인)
  - ① 동선 지도 핸들 드래그 226px→356px · `localStorage` 저장값 일치 · 새로고침 후 유지
  - ② 「내 장소에도 저장」 → 다시 연 지도 시트의 내 저장 장소에 표시 · ＋ 1탭 추가(2→3)
  - ② 「장소 추가」 화면에서도 내 저장 장소 목록 · ＋ 1탭 추가(3→4)
  - ③ 메모 핀 저장 → 타임라인 `📝` 배지
  - ④ KE723 → **인천국제공항 출발 · 간사이국제공항 도착** 자동 생성 · 같은 편 재등록 시 중복 0 · 자정 넘김(22:00→01:30) 도착편은 **Day 2**로
  - 회귀: Day 1 항목 7건 렌더 · 공유 시트 열림 · 테스트 계정 삭제(cascade) HTTP 204
- **`ONLY=... node scripts/qa-v11-multi.mjs` — 라이브 다중 페르소나·다계정 21/21 통과**
  - ① 국내 커플(2계정): A가 메모 핀·항공편 추가 → B가 공유 링크로 참여해 **A의 메모 핀·공항 일정을 그대로 열람**, B가 추가한 메모 핀이 A에게도 표시
  - ② 해외 자유여행(1계정): "도톤보리" 검색·메모 핀·지도 높이 드래그(376px) → 새로고침 후 유지 · KE703으로 인천·나리타 자동
  - ③ 다인 그룹(3계정): 호스트가 메모 핀·공항 일정 추가 → 참여자 2명 화면에 동일하게 표시
  - 정리: 이번 실행에서 만든 게스트 계정 전부 삭제 → 서버 `auth.users 9 · plans 12 · saved_places 0 · stash_items 0`(v10 기준 복귀, 저장 장소·임시 일정 0건)
- 회귀(로컬 데모 빌드): `verify:ui` **42/42** · `verify:qa` **49/49** · `verify:automap` **32/32**
- 스크린샷: `v11_map_resize.png`(지도 높이 확대) · `v11_photon_search.png`(Photon 해외 검색·1탭 ＋) · `v11_memo_pin.png`(📝 메모 핀) · `v11_flight_airports.png`(출발·도착 공항 자동) · `v11_saved_places.png`(내 저장 장소) · `v11_multi_4_group_host.png`(3계정 단체)
- **`node scripts/qa-v11-kakao.mjs` — 카카오맵 리사이즈 6/6 통과**: 국내 Day에서 카카오맵 선택 → 지도 높이 226px→346px 드래그 → **줌 15 유지 · 중심 200m 이내 유지(Δ0.00028°) · 타일 16장 유지**. 카카오 `relayout()` 뒤 중심이 아래로 밀리는 문제를 발견해 `setCenter/setLevel` 복원을 추가했다(스크린샷 `v11_kakao_resize.png`).
- 참고: 검증 중 Google Maps JS **무료 데모 일일 할당량**이 소진되어 구글맵 타일은 기본 지도(OSM)로 폴백된 상태였다(설계된 폴백). Google `resize` 트리거에도 같은 중심·줌 복원 코드를 넣었지만, 이번 실행에서는 할당량 때문에 실제 구글 타일로 확인하지 못했다(다음 실행에서 확인 필요).

### v9.7 — 지도 확대 원복 버그 수정 + 「지도에서 장소 선택」 구글맵·POI (2026-12-01)
사용자 지시: **"지도에서 확대하면 확대 크기에서 다시 원복되는 오류를 고쳐줘. 타임라인 지도뿐 아니라 일정 장소 추가·공동보관함의 「지도에서 선택」에서도 [기본 지도 | 구글맵] 전환이 되고, 구글맵에서 확대해 POI(가게/명소)나 아무 지점을 누르면 장소명·주소·좌표가 자동으로 채워져야 해"**

| 항목 | 구현 |
| --- | --- |
| 원인 | 지도는 `onMove`(드래그·줌 후 중심)를 부모 state 로 올리고, 부모가 준 `center`·`zoom` 으로 다시 `setView/setZoom` 하는 왕복 구조였다. 사용자가 확대하면 `onMove` → `setCenter` → effect 재실행 → **처음 고정값(`baseCenter.zoom`)으로 setZoom** → 확대가 원복. 핀/마커 재그리기 effect 의 `fitBounds` 도 리렌더마다 같은 일을 했다 |
| 줌 유지 규칙 | `LeafletMap`·`GoogleMapView` 에 **프로그램 뷰 vs 사용자 조작 구분**을 넣었다 — `appliedViewRef`(우리가 맞춘 마지막 뷰)·`applyingRef`(프로그램 이동 중)·`userAdjustedRef`(사용자가 만졌는지). ① 지도가 알려온 중심과 같으면 `setView` 하지 않음 ② 줌 prop 이 실제로 바뀔 때만 줌 변경, 아니면 **현재 줌 유지** ③ 사용자가 만진 뒤에는 자동 `fitBounds` 금지 ④ `viewResetKey`(Day 전환 등)가 바뀔 때만 다시 전체 보기 |
| 「지도에서 장소 선택」 구글맵 | `MapPickerSheet` 안 지도 위에 **[기본 지도 | 구글맵]** 탭(`MapProviderSwitch`, 타임라인 지도와 같은 선택값 공유). 지도 하단 문구도 제공자에 맞게(© OpenStreetMap / © Google) |
| POI 선택 | `GoogleMapView` — `clickableIcons: true`, 클릭 이벤트의 `event.placeId` → `event.stop()`(기본 정보창 차단) → `PlacesService.getDetails`(이름·주소·좌표) → 실패하면 **Google Geocoder 역지오코딩 → OSM Nominatim** 폴백. 선택하면 이름·주소·좌표·placeId(`data-picked-place-id`)가 시트에 채워지고 시간 미정/시간 입력과 함께 바로 저장 |
| 역지오코딩 | `lib/geocode.ts` 에 `reverseGoogle()`(도로명 주소 조합) + `reverseGeocode()`(구글맵 준비 시 구글 → OSM) 추가. 임의 지점 클릭도 같은 경로 |
| 카카오맵 탭 (v9.8, 키 연결 완료) | `KakaoMapView` + `[기본 지도 | 구글맵 | 카카오맵]` 3택 스위치. `autoload=false` + `kakao.maps.load()` 로더, 클릭 → `coord2Address` 역지오코딩(도로명·건물명), 핀은 `CustomOverlay`, 동선은 `Polyline`, 같은 줌 유지 규칙 적용. 앱 `모아플랜`(1673931) 의 JavaScript 키 + SDK 도메인 + 카카오맵 사용 ON 으로 **실제 동작**하며, 국내 일정에서 타일·핀·동선·역지오코딩이 확인됐다. 카카오맵은 **국내 지도만** 제공하므로 v9.9 부터는 국외 좌표가 있는 Day 에서 카카오 탭 자체가 사라지고 구글맵으로 자동 전환되며, 국내 지도에서 사용자가 직접 국외로 끌어 이동한 경우에만 안내 문구(`data-testid="kakao-overseas-notice"`)를 띄운다 |
| 검증 훅 | 지도 컨테이너에 `data-map-zoom`·`data-map-center`·`data-map-user-adjusted` 를 노출해 Playwright 가 실제 줌 레벨을 읽는다(구글맵은 POI 를 canvas 에 그려 DOM 로 집을 수 없어 클릭 이벤트를 지도 인스턴스로 흘려 POI 경로를 검증) |

검증(2026-12-01):
- **신규 `npm run verify:mapzoom` — 15/15 통과** (배포 도메인·구글 키 조건): 타임라인 확대 14→16 후 핀 클릭·리렌더에도 16 유지, Day 전환 시에만 12/14 로 재맞춤 · 장소 선택 기본 지도 확대 12→14 후 클릭·드래그·이름 입력에도 14 유지 · 구글맵 전환(`.gm-style`) · 휠 확대 12→15 유지 · 임의 지점 클릭 → 역지오코딩 주소 자동 · POI(placeId) 클릭 → 장소명·주소 자동(Places 미사용 시 역지오코딩 폴백)
- **Places API 상태**: 프로젝트 `moaplan-516222` 에서 Places API 가 꺼져 있어 `nearbySearch` 가 `REQUEST_DENIED` — POI 클릭은 동작하지만 가게 이름은 역지오코딩 주소로 채워진다(켜면 가게 이름 그대로)
- 회귀: `verify:ui` 42/42 · `verify:qa` 49/49 · `verify:pages` 44/44 · `verify:maplink` 11/11
- **신규 `npm run verify:kakao` — 로컬 21/21 · 라이브 21/21 통과**(v9.8): 타임라인·장소 선택 양쪽 3택 노출, 카카오맵 타일 렌더, 번호 핀, 확대 후 드래그·리렌더·지도 클릭에도 줌 유지, Day 전환 시에만 재맞춤, 지도 클릭 → `coord2Address` 역지오코딩 주소 자동 입력, 국내(성수) 일정 실제 타일 6장·국외(오사카) 안내 문구, 콘솔·페이지 오류 0, 번들 비밀키 0. 스크린샷 `kakao_timeline.png`·`kakao_timeline_korea.png`·`kakao_picker.png`

### v9.6 — 장소 추가 시 시간 선택 + 지도 앱 열기·공유 링크 붙여넣기 (2026-12-01)
사용자 지시: **"장소 추가할 때 시간 입력이 필수가 아니게(필요 시 시간 입력) 해줘. 시간을 안 넣으면 그날 맨 뒤에 붙고 순서를 끌어 바꾸라고 안내해 줘. 네이버·카카오·구글맵 앱으로 찾기(열기) 버튼과, 지도 앱에서 복사한 공유 링크를 붙여넣으면 장소 정보가 자동으로 채워지게 해줘"**

| 항목 | 구현 |
| --- | --- |
| 시간은 선택 | `plan_items.time` 이 빈 문자열이면 **시간 미정** — `NewPlanItem.time?`(선택), 두 백엔드 모두 `input.time ?? '10:00'` 로 빈 값을 보존. 장소 추가(직접 입력·지도에서 선택)와 수정 모두 `[시간 미정으로]/[시간 넣기]` 토글 + `place-time-unset` 안내 박스 |
| 맨 뒤 배치 + 안내 | 시간 없이 추가하면 `sort_order = max+1` 로 그날 맨 뒤에 붙고 토스트 「맨 뒤에 추가했어요. 핸들을 끌어 순서를 바꿔 보세요」. 공동보관함에서 코스로 담을 때도 시간 없이 순서대로 담고 안내 |
| 카드 표시 | 왼쪽 시간칸 `미정`(흐리게) + 카드 배지 `🕒 시간 미정`. 정렬은 `compareDayItems()` — 순서(핸들) 우선, 같은 순서일 때만 시간, 시간 미정은 항상 뒤. '일정 전체 시간 조정'은 시간 미정 항목을 건너뛰고 몇 곳을 건너뛰었는지 알려 줌 |
| 지도 앱으로 찾기 | `mapAppUrl()` + `MapOpenRow` — 장소 추가 폼·지도 선택 시트·검색 단계에서 **네이버지도 / 카카오맵 / 구글맵** 버튼(좌표가 있으면 핀, 없으면 이름·주소 검색). 타임라인 카드의 `카카오/구글` 두 버튼은 **지도** 한 버튼으로 정리 |
| 지도로 보기 4택 | `ItemMapSheet` — 장소 상세에서 **기본 지도(앱 안 지도) / 네이버지도 / 카카오맵 / 구글맵** 탭 선택 |
| 공유 링크 붙여넣기 | 장소 추가 첫 화면의 「지도 링크 붙여넣기」 → 붙여넣은 글에서 첫 URL·장소명·주소 줄을 읽고, Edge Function `parse-map-link` 가 단축 링크를 풀어 이름·주소·좌표를 채움. 좌표만 있으면 Nominatim 역지오코딩으로 주소 보완, 이름을 못 찾으면 원래 링크를 메모에 남김 |
| `parse-map-link` (Edge Function) | `naver.me`·`map.naver.com`·`place.naver.com`·`kko.to`·`map.kakao.com`·`place.map.kakao.com`·`maps.app.goo.gl`·`google.com/maps` 만 허용(SSRF 차단) · 리다이렉트 체인에서 `pinId`/`itemId`/`lat`/`lng`/`title`/`!3d·!4d`/`@lat,lng` 파싱 · 카카오는 `place.map.kakao.com/{id}` OG 메타(장소명·주소)와 정적 지도 OG 주소의 좌표(`m=lng,lat`) 사용 · 실패 시 글의 이름·주소 줄, 그다음 Nominatim |
| 서버 없이(데모) | `parseMapLinkClient()` 가 긴 주소·공유 문구만으로 이름·주소·좌표를 읽고, 단축 링크면 「지도 앱에서 공유 → 링크 복사를 다시」 안내 |
| 2단계 · Google Maps SDK | GCP 프로젝트 `moaplan-516222` 에서 **Maps JavaScript API 사용 설정 + HTTP 리퍼러(`https://dkdzlffptm-star.github.io/*`)·API(Maps JavaScript API 1개) 제한 키 `moaplan-web-maps` 발급** → 실제 구글맵이 그려지는 것을 확인(타일 22장 · `.gm-style` 렌더 · 콘솔 오류 0). 지도 카드 상단에 **[기본 지도 | 구글맵] 전환 탭**(`lib/mapProvider.ts`, 선택값 기기 저장). 키가 차단되거나 한도에 걸리면 자동으로 기본 지도로 돌아감 |

검증(2026-12-01):
- **신규 E2E `npm run verify:maplink` — 11/11 통과**: 시간 미정 추가→맨 뒤·토스트·배지 → 수정에서 시간 입력 → 카카오 긴 링크(이름·주소·좌표 자동) → 네이버/카카오/구글 열기 버튼 href → 구글 긴 링크 → 지도 4택 시트 → 알아볼 수 없는 링크 안내 · 콘솔 오류 0
- **Google 지도 점검 `node scripts/verify-google-maps.mjs` — 5/5 통과**: 키가 있으면 구글맵(`.gm-style` · 타일 22장), [기본 지도] 로 전환하면 OpenStreetMap 타일, 다시 [구글맵] 으로 복귀 — 콘솔 Google 오류 0
- 다른 origin(리퍼러 미등록 포트)에서 열면 `RefererNotAllowedMapError` 로 막히는 것도 확인 — 키 제한이 실제로 동작함
- 데모 회귀: `verify:ui` 42/42 · `verify:qa` 49/49 · `verify:pages` 44/44
- 실서버 E2E(로컬 4173, Supabase 빌드): `verify:share` 41/41 · `verify:invite` 44/44
- Edge Function 실호출(배포본, anon 키): 네이버 `naver.me/F366jmiD` → 롸카두들 내쉬빌 핫치킨 압구정 (37.5256, 127.0365) / 카카오 `kko.to/AVTawmGJQZ` → 롸카두들 압구정점 · 서울 강남구 신사동 646-8 1층 (37.52560, 127.03643) / 구글 `maps.app.goo.gl/GvtisKcNShpubHse8` → 멘야 이노이치 (35.00133, 135.76696) / 네이버 공유 문구(이름·주소 포함) → 광화문 · 서울 종로구 효자로 12

### v9.5 — 「지인 이름 수동 입력 초대」 제거 · 초대는 두 경로만 (2026-12-01)
사용자 지시: **"주최자가 초대할 때 상대 이름을 수동으로 입력해 명단에 미리 올리는 흐름을 없애고, 닉네임·@아이디 검색 초대와 링크 공유 두 가지만 남겨줘"**

| 항목 | 구현 |
| --- | --- |
| 제거 | 공유 시트의 `share-guest-panel`(「지인 이름 (예: 지민)」 입력 + 역할 select + 「초대 링크 보내기」) 및 「공유한 지인 N명」 목록, 백엔드 `inviteGuest()` API(`Db` 인터페이스·localBackend·supabaseBackend) 삭제 |
| 초대 경로 1 · 닉네임/@아이디 | 공유 시트 「닉네임·아이디로 바로 초대」 검색 → 초대 → 상대 홈 「초대받은 일정」 수락 시 본인 닉네임 그대로 명단·약속 라이브에 추가 |
| 초대 경로 2 · 링크 | 「링크로 초대」 카드(카톡·문자로 링크 보내기, 없으면 링크 복사) + 링크 행 복사. 받은 사람은 공유 페이지에서 자기 닉네임(＋@아이디는 자동)으로 참여 |
| 0건 안내 | 검색 결과가 없을 때 「아직 가입하지 않은 친구라면 링크로 보내면 돼요」 + **[링크로 초대하기]** 버튼으로 바로 링크 공유 |
| 초대 후 알림 | 푸시가 없어 상대가 앱을 열기 전엔 모르므로, 초대 성공 토스트에 **[카톡으로 알려주기]** — 붙여넣을 멘트 복사 |
| 초대 취소 | 취소 직후 현재 검색어로 결과를 다시 불러 「초대됨」 배지를 「초대」로 즉시 되돌림 |
| 호환 | `plans.share_guests` JSONB는 과거 데이터·데모 링크 참여 기록 호환용으로만 유지(새 이름을 추가하는 UI/API는 없음) |

검증(라이브 `https://dkdzlffptm-star.github.io/moaplan/`):
- `npm run verify:share` 41/41 · `npm run verify:invite` 44/44 · `npm run verify:group` 29/29(16명 단체)
- 데모 회귀: `verify:ui` 42/42 · `verify:qa` 49/49 · `verify:pages` 44/44 (공유 시트에 이름 입력칸이 없고 닉네임 검색·링크 공유만 있음을 항목으로 추가)
- 번들 비밀키 0건, 검증이 만든 테스트 계정·일정은 삭제(실사용자 일정 유지)
- 제미나이 Pro 다중 페르소나 QA: [`gemini_persona_qa_v95.md`](gemini_persona_qa_v95.md) (5개 페르소나 리뷰 · P0/P1 12건 → 4건 반영, 3건은 이미 충족 확인, 5건은 다음 단계)

### v9.4 — 고유 닉네임·@아이디 + 닉네임 기반 자동 초대 (2026-12-01)
적용 SQL: `supabase/migrations/2026-12-01-nickname-invite.sql` + `2026-12-01-nickname-invite-fix-trigger.sql` (실서버 적용 완료)

사용자 지시: **"닉네임설정시 겹치는 닉네임은 설정안되게 해줘"** · "이름 수동 입력 없이 닉네임/아이디로 초대"

| 항목 | 구현 |
| --- | --- |
| 고유 닉네임 | `users_nickname_lower_uidx` UNIQUE(`lower(btrim(name))`) — 대소문자·앞뒤 공백 무시. 겹치면 저장 거부(`nickname already taken`). 기존 동명 사용자는 마이그레이션에서 `이름 N` 으로 정리 |
| 고유 @아이디 | `users.handle` + `users_handle_lower_uidx` UNIQUE(`lower(handle)`), `^[a-z0-9_]{3,20}$`, 예약어(`admin`·`moaplan`…) 차단 |
| 최초 설정 | 로그인 직후 `ProfileSetupModal` — 닉네임·@아이디를 400ms 디바운스로 사전 확인(`check_profile_available`), 겹치면 빨간 안내 + 저장 버튼 비활성 |
| 초대 | `plan_invites` 테이블 + RPC `invite_member_by_handle`·`respond_plan_invite`·`list_my_invites`·`list_plan_invites`·`cancel_plan_invite`. 공유 시트의 **닉네임/@아이디 검색 → 초대**(`search_profiles`, 이메일·전화번호 미반환, 분당 60회 제한) |
| 수락 | 홈 '초대받은 일정' 카드 → **수락 한 번으로 저장된 닉네임 그대로** `plan_members` 추가(이름 재입력 없음). 링크(`accept_plan_invite`)도 같은 규칙 |
| 마이페이지 | `SettingsScreen` 에 닉네임·@아이디 표시 + 수정 모달(중복 차단 동일). 바꾸면 함께 쓰는 일정 명단·약속 라이브 이름도 갱신 |
| 신규 가입 트리거 | 닉네임 UNIQUE 도입 후 이름이 같은 신규 사용자가 가입하면 500(`duplicate key`)이 나 **익명 로그인 자체가 막히던 문제** 수정 — `handle_new_user` 가 겹치지 않는 기본 이름을 만든다 |

검증(라이브 `https://dkdzlffptm-star.github.io/moaplan/`): `npm run verify:invite` — 2계정 A↔B E2E **44/44 통과**(①~⑦: 최초 설정·중복 차단·닉네임 초대·수락 자동 명단·반대 초대·약속 라이브·N빵·링크 자동 참여·REST 정규화/예약어 차단·정리/번들 스캔)

### v9.3 — 1인 / 2~6인 / 15인+ 단체·패키지 여행 규모 확장 (2026-11-30)
적용 SQL: `supabase/migrations/2026-11-30-v93-group-scale.sql` (idempotent, 실서버 적용 완료)
제미나이 7차 QA: [`gemini_scale_qa_v92.md`](gemini_scale_qa_v92.md) (규모별 적합성·P0/P1 8건·데이터 모델안)

| 과제 | 추가·고친 것 | 구현 |
| --- | --- | --- |
| 대규모 라이브(15명+ 배지 폭주) | 7명 이상이면 칩 대신 **미도착/도착/전체 요약 카운터 + 필터 + 이름·조 검색 + 접기/펼치기**. 1~6인(1인 여행 포함)은 기존 칩 화면 그대로 | `lib/group.ts` · `LiveBar` · `verify:group` |
| 인솔자 공지·인원 체크 | `plan_notices` + `plan_notice_checks`. 타임라인 맨 위 공지 카드(진행률·미확인 명단), 참가자 **1탭 확인**, 인솔자·가이드 **대리 체크**, 탑승/출석 체크 공지 | `NoticeStrip` · `GroupBoardSheet` · RPC `post_plan_notice`·`toggle_notice_check` |
| 역할·조 배정 | `plan_members.role`에 `guide`(부인솔자) 추가, `group_tag`(1호차·A조). 주최자만 가이드 지정, 가이드도 공지·체크·상태 변경 가능 | `set_member_role`·`set_member_group`·명단 시트 |
| 15명+ N빵 정산 | **총무 정산 요약**(1인당·송금 완료 x/y·미정산 금액), **미정산만 보기**, 참여자별 낸 돈·부담·잔액 표, **미정산자 명단 복사**. 송금 완료를 기기 로컬에서 `plans.split_settled`(일정 공유 상태)로 옮겨 인솔자도 본다 | `SplitTab` · RPC `set_transfer_settled` |
| 다수 투표 유실 | 원자적 RPC `cast_poll_vote`(행 잠금 후 본인 ballot만 교체) + 투표 진행률·미투표자 접기·**미투표 알림 멘트 복사** | `PollCard` · `votePoll` |
| DB·Realtime 부하 | 약속 라이브 상태를 `plans.live_status` JSONB → **`plan_members.live_status` 행**으로 승격(상태 변경 시 plans 행·사진·투표를 브로드캐스트하지 않음). Realtime이 붙으면 15초 폴링 중지, 끊기면 30초 폴백 | 마이그레이션 · `PlanScreen` |
| 초대·명단 관리 | 명단 검색·필터·태그·가이드 지정·내보내기·**명단 복사**, 참여자 수 헤더 표시 | `GroupBoardSheet` · `PlanScreen` |

**규모별 적용 판단**

| 규모 | 상태 | 비고 |
| --- | --- | --- |
| 1인 단독 | ✅ 그대로 사용 | 단체 UI가 전혀 나오지 않음(검증: `1인 일정 · 단체 보드 없이 기존 약속 라이브 유지`) |
| 2~6인 가족·친구 | ✅ 적합 | 기존 칩·고정 정보·정산으로 충분 |
| 8~20인 단체·패키지 | ✅ 사용 가능(v9.3) | 공지·인원 체크·요약·미정산 관리로 인솔 가능 |
| 30~40인 대형 | ⚠️ 조건부 | 명단·공지는 동작. 다만 **익명 로그인 rate limit**(기본 1시간 30회/IP → 현재 200회로 올림), **포토북 Storage 이전**, 토큰 없는 푸시 알림은 남은 일 |

> 40명이 같은 버스·와이파이(같은 IP)에서 한꺼번에 참여하면 Supabase 익명 로그인 제한에 걸립니다. 대시보드 `Authentication → Rate Limits → Anonymous users`(현재 **200/hour**로 조정)에서 조절하거나, 지인에게는 Google 로그인 참여를 안내하세요.

### 보안 경계
- 프론트엔드 번들에는 **publishable 키만** 들어갑니다. `GEMINI_API_KEY`, `service_role/secret` 키, Supabase Access Token 은 저장소·번들 어디에도 없습니다(`grep` 으로 빌드 산출물 확인).
- `.env` 는 `.gitignore` 에 포함되어 있어 커밋되지 않습니다. CLI 배포용 자격증명은 저장소 밖(`/workspace/.secrets/`, chmod 600)에만 둡니다.
- `schema.sql` 의 RLS 로 비로그인 사용자는 공개(`is_public = true`) 일정만 읽을 수 있고, 쓰기는 소유자·참여자로 제한됩니다(비로그인 INSERT → 401 확인).

### 실서버 검증 명령
```bash
npm run build                 # 실서버 모드 빌드(.env 필요)
npm run verify:backend        # 로컬 preview(4188)에서 익명 로그인 → Gemini 코스 생성 → 저장 → 새로고침 유지 → 공유 링크 → 영수증 비전 인식
VERIFY_LIVE=1 VERIFY_BASE=https://dkdzlffptm-star.github.io/moaplan npm run verify:backend   # 라이브 검증
npm run verify:share           # 라이브에서 두 개의 독립 컨텍스트(A 주최자 ↔ B 참여자)로 공유→수락→내 일정→약속 라이브 실시간 동기화 E2E
npm run verify:group           # 라이브에서 주최자 + 15명 참가자(16명) 단체 E2E: 요약·공지·인원체크·가이드·정산·투표·1인 회귀
npm run verify:demo           # 데모(localStorage) 모드 회귀 스위트: verify:ui + verify:qa + verify:pages
npm run verify:live           # 데모 전제 라이브 점검 — 라이브가 실서버 모드이면 안내만 출력하고 건너뜀(위 verify:backend 사용)
```
> `verify:ui`·`verify:qa`·`verify:pages` 는 **샘플 데이터가 있는 데모 모드** 전제입니다. 실서버 모드 빌드에서 그대로 돌리면 샘플 일정이 없어 실패하므로, 회귀 검증은 `npm run verify:demo`(환경변수를 비워 데모로 빌드)로 돌립니다.

---

## 7. 15분 상용화 가이드 (비개발자용)

### 준비물 체크리스트
- [ ] Google 계정 (Supabase·Vercel·Gemini 로그인)
- [ ] Node.js **22 이상** + npm
- [ ] Android Studio (최신, Android SDK 36 포함) — `.aab` 빌드용
- [ ] Google Play 개발자 계정 (등록비 **US$25**, 1회)
- [ ] 개인정보처리방침·계정 삭제 페이지를 공개할 도메인 (Vercel 무료 도메인으로 충분)

---

### STEP 1 — Supabase 프로젝트 만들기 (약 5분)

1. <https://supabase.com> → **Start your project** → Google로 로그인
2. **New project**
   - Name: `moaplan`
   - Database Password: 안전한 곳에 저장 (분실 시 복구 불가)
   - Region: **Northeast Asia (Seoul)**
3. 프로젝트가 준비되면 왼쪽 메뉴 **SQL Editor** → **New query**
4. 이 저장소의 `supabase/schema.sql` **전체 내용을 붙여넣고 RUN**
   - 성공하면 Table Editor에 `users`, `plans`, `plan_members`, `plan_items`, `expenses` 5개 테이블이 보입니다.
5. 왼쪽 메뉴 **Authentication → Providers**
   - **Google**: 사용 ON
     - Google Cloud Console → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID(웹 애플리케이션) 생성
     - 승인된 JavaScript 원본: `http://localhost:5173`, `https://내-도메인.vercel.app`
     - 승인된 리디렉션 URI: `https://<프로젝트ref>.supabase.co/auth/v1/callback`
     - 발급된 Client ID / Client Secret을 Supabase에 붙여넣고 Save
   - **Kakao** (선택): <https://developers.kakao.com> → 애플리케이션 추가 → 카카오 로그인 ON → Redirect URI에 위와 동일한 Supabase 콜백 입력 → REST API 키와 Client Secret을 Supabase에 입력
   - **Apple** (선택): Apple Developer Program(연 $99) 필요. 없으면 꺼 두어도 앱은 정상 동작합니다.
6. **Authentication → Sign In / Providers → Anonymous sign-ins** 를 **ON**
   - 로그인 없이 둘러보기(게스트)를 Supabase 모드에서도 쓰기 위해 필요합니다.
   - 끄면 둘러보기 버튼에서 "익명 로그인이 꺼져 있어요" 안내가 나옵니다.
7. **Authentication → URL Configuration**
   - Site URL: `https://내-도메인.vercel.app`
   - Redirect URLs: `http://localhost:5173/**`, `https://내-도메인.vercel.app/**`
8. **Project Settings → API** 에서 두 값을 복사
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` 키 → `VITE_SUPABASE_ANON_KEY`

> **보안 메모**: `anon` 키는 공개되어도 되는 키입니다. 실제 데이터 접근은 `schema.sql`의 **RLS 정책**이 막아 줍니다. `service_role` 키는 절대 프론트엔드에 넣지 마세요.

---

### STEP 2 — Gemini AI 연결 (약 3분, 선택)

AI 코스는 **연결하지 않아도** 앱 내 생성기로 동작합니다. 더 자연스러운 결과를 원할 때만 연결하세요.

1. <https://aistudio.google.com/apikey> → **Create API key** → 키 복사
2. Supabase CLI 설치 후 로그인·연결

```bash
npm install -g supabase
supabase login
supabase link --project-ref <프로젝트ref>
```

3. 키를 **서버 시크릿**으로 저장 (프론트엔드 `.env`에 넣지 마세요)

```bash
supabase secrets set GEMINI_API_KEY=AIza...
```

4. Edge Function 배포 (AI 코스 / 플랜 B / 영수증 인식 3종)

```bash
supabase functions deploy generate-plan --no-verify-jwt
supabase functions deploy plan-b --no-verify-jwt
supabase functions deploy scan-receipt --no-verify-jwt
# 참고: 이 저장소는 위 3종을 이미 배포했고 GEMINI_API_KEY 시크릿도 등록되어 있습니다.
#       _shared/gemini.ts 를 고치면 세 함수를 모두 다시 배포해야 합니다.
```

5. 동작 확인

```bash
curl -X POST "https://<프로젝트ref>.supabase.co/functions/v1/generate-plan" \
  -H "Authorization: Bearer <anon-key>" \
  -H "Content-Type: application/json" \
  -d '{"mode":"line","text":"오사카 2박 3일 먹방 여행","kind":"travel","days":3}'
```

`{"title":"...","items":[...]}` 형태의 JSON이 오면 성공입니다.

- 무료 등급(Gemini API free tier)은 분당 요청 수 제한이 있습니다. 사용자가 많아지면 결제 플랜 또는 캐싱을 고려하세요.
- AI 요청 문구는 Google Gemini API로 전송됩니다. 개인정보처리방침 5항(처리 위탁)에 이 내용이 반영되어 있습니다.

---

### STEP 3 — 로컬에서 실서비스 모드 확인 (약 2분)

```bash
cp .env.example .env
# .env 안에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 입력

npm install
npm run dev
```

- 마이페이지 → **데이터 저장 방식**에 `Supabase 연결됨`이 보이면 성공
- Google 로그인 → 새 일정 생성 → 새로고침 후에도 유지되는지 확인

---

### STEP 4 — Vercel로 웹 배포 (약 3분)

1. 코드를 GitHub 저장소에 올립니다.

```bash
git init
git add .
git commit -m "feat: 모아플랜 MVP"
git branch -M main
git remote add origin https://github.com/<아이디>/moaplan.git
git push -u origin main
```

2. <https://vercel.com> → **Add New → Project** → GitHub 저장소 선택
3. 설정
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
4. **Deploy** → `https://<프로젝트>.vercel.app` 접속
5. Supabase **Authentication → URL Configuration**의 Site URL / Redirect URLs에 배포 주소를 추가
6. 배포 후 아래 주소가 모두 열리는지 확인
   - `/` 홈
   - `/s/osaka-2n3d` 공유 뷰 (새로고침해도 404가 아니어야 함 — `vercel.json` rewrite 포함)
   - `/privacy`, `/terms`, `/account-deletion`

> 커스텀 도메인을 연결하면 Supabase URL 설정과 Google/Kakao Redirect URI에도 그 도메인을 추가해야 합니다.

---

### STEP 5 — Android `.aab` 만들기 (약 10분)

> Capacitor 8은 **Node 22+, JDK 21**, Android SDK **36**이 필요합니다.
> Google Play는 **2026년 8월 31일부터 신규 앱의 targetSdk 36(Android 16)** 을 요구합니다.

1. Android 플랫폼 추가

```bash
npm install
npx cap add android
```

2. 앱 아이콘·스플래시 생성 (저장소의 `assets/` 사용)

```bash
npm run assets:generate     # npx @capacitor/assets generate --android
```

3. 웹 빌드 후 네이티브에 동기화

```bash
npm run build
npx cap sync android
```

4. Android Studio 열기

```bash
npx cap open android
```

5. SDK 설정 확인 — `android/variables.gradle`

```gradle
compileSdkVersion = 36
targetSdkVersion = 36
minSdkVersion = 23
```

6. 버전 설정 — `android/app/build.gradle`

```gradle
defaultConfig {
    applicationId "com.moaplan.app"
    versionCode 1        // 출시할 때마다 +1
    versionName "1.0.0"
}
```

7. **릴리스 키스토어 생성** (한 번만, 절대 분실 금지)

```bash
keytool -genkey -v -keystore moaplan-release.keystore -alias moaplan \
  -keyalg RSA -keysize 2048 -validity 10000
```

8. `android/key.properties` 생성 (Git에 올리지 마세요)

```properties
storePassword=키스토어비밀번호
keyPassword=키비밀번호
keyAlias=moaplan
storeFile=../moaplan-release.keystore
```

9. `android/app/build.gradle`에 서명 설정 추가

```gradle
def keystoreProperties = new Properties()
def keystorePropertiesFile = rootProject.file('key.properties')
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    signingConfigs {
        release {
            keyAlias keystoreProperties['keyAlias']
            keyPassword keystoreProperties['keyPassword']
            storeFile keystoreProperties['storeFile'] ? file(keystoreProperties['storeFile']) : null
            storePassword keystoreProperties['storePassword']
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false
        }
    }
}
```

10. `.aab` 빌드

```bash
cd android
./gradlew bundleRelease
```

결과물: `android/app/build/outputs/bundle/release/app-release.aab`

> **Android 앱에서 소셜 로그인**: Supabase OAuth는 시스템 브라우저를 엽니다. 앱으로 다시 돌아오게 하려면 Android App Links(예: `https://내-도메인.vercel.app/auth-callback`)와 `@capacitor/app`의 `appUrlOpen` 리스너를 추가해야 합니다. MVP 단계에서는 **게스트(익명) 로그인으로 모든 기능을 사용**할 수 있게 해 두었고, 정식 출시 전 아래 중 하나를 권장합니다.
> 1) 웹에서 로그인 후 앱은 익명 세션 사용
> 2) App Links + Supabase PKCE 콜백 구현
> 3) `@capgo/capacitor-social-login` 같은 네이티브 소셜 로그인 플러그인 사용

---

### STEP 5-1 — Codemagic으로 클라우드 자동 빌드 (Mac·Android Studio 없이)

저장소 루트의 `codemagic.yaml`을 그대로 쓰면 GitHub에 올린 뒤 버튼 한 번으로 `.aab`·`.ipa`를 만들 수 있습니다.

1. 프로젝트를 GitHub에 push
2. <https://codemagic.io> → **Add application** → GitHub 저장소 선택
3. **Environment variables**에 `moaplan_env` 그룹을 만들고 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 등록
4. `moaplan-android-release`(또는 iOS) 워크플로 **Start new build**
5. 산출물: `android/app/build/outputs/**/*.aab`, iOS는 `build/ios/ipa/*.ipa`
   - iOS 서명은 Codemagic의 App Store Connect 연동과 `com.moaplan.app` Bundle ID가 필요합니다.

### STEP 6 — Google Play 비공개 테스트 (12명 · 14일)

> 개인 개발자 계정(2023년 11월 13일 이후 생성)은 **최소 12명의 테스터가 14일 연속 참여한 비공개 테스트**를 완료해야 프로덕션 출시를 신청할 수 있습니다. 넉넉히 **15~20명**을 모으세요.

1. <https://play.google.com/console> → **개발자 계정 등록** (US$25) → 신분·주소 확인 (1~2일 소요)
2. **앱 만들기**
   - 앱 이름: `모아플랜`
   - 기본 언어: 한국어
   - 앱 또는 게임: 앱 / 무료
3. **스토어 등록정보** 작성
   - 간단한 설명(80자): `일상과 여행 일정을 한곳에. AI 코스 생성부터 N빵 정산까지 10초면 끝.`
   - 자세한 설명: 주요 기능 5가지를 bullet로
   - 앱 아이콘 512×512 (`public/icon-512.png` 사용)
   - 특징 그래픽 1024×500
   - 휴대전화 스크린샷 2~8장 (실기기에서 캡처 권장: 1080×1920 이상)
4. **앱 콘텐츠**
   - 개인정보처리방침 URL: `https://내-도메인.vercel.app/privacy`
   - 광고 포함 여부: 아니오
   - 콘텐츠 등급 설문 완료
   - 타겟 연령: 만 18세 이상 (계정·공유 기능)
   - **데이터 보안**: 이메일·이름·앱 활동 수집, 전송 중 암호화, 계정 삭제 가능 선택
   - **계정 삭제 URL**: `https://내-도메인.vercel.app/account-deletion`
5. **테스트 → 비공개 테스트**
   - 트랙 생성 → 테스터 목록에 12명 이상의 Gmail 주소 입력 (또는 Google 그룹)
   - `app-release.aab` 업로드 → 출시 노트 작성 → **테스트 시작**
   - 테스터에게 참여 링크를 보내고 **Google 계정으로 수락(opt-in)** 하게 안내
6. 테스터가 앱을 설치·사용하도록 안내 (14일 연속 유지)
   - 중간에 1명이라도 opt-out 하면 12명 조건이 깨져 14일이 다시 시작됩니다.
7. 14일이 지나면 **Dashboard → 프로덕션 액세스 신청**
   - 비공개 테스트 운영 방식, 테스터 참여도, 받은 피드백과 개선 내용을 성실히 작성
   - 검토는 보통 7일 이내

> **심사용 계정**: 로그인이 필요한 앱은 Play Console의 앱 액세스 항목에 테스트 계정을 제공해야 합니다. 모아플랜은 **게스트 둘러보기**로 모든 기능을 확인할 수 있어, 심사에도 "로그인 없이 둘러보기"를 안내하면 됩니다.

---

## 8. Supabase 스키마 · 보안

`schema.sql`은 5개 테이블과 다음 장치를 포함합니다.

| 테이블 | 역할 | 주요 컬럼 |
| --- | --- | --- |
| `users` | auth.users와 1:1 프로필 | `id`, `name`, `email` |
| `plans` | 일정(보드) | `title`, `kind(daily/travel)`, `start_date`, `end_date`, `destination`, `share_slug`, `travel_mode`, `currency`, `exchange_rate`, `checklist(jsonb)` |
| `plan_members` | 참여자(정산 단위) | `plan_id`, `user_id`, `name`, `role(owner/member)` |
| `plan_items` | 타임라인 장소 | `day_index`, `sort_order`, `time`, `title`, `category`, `cost`, `is_custom_place`, `likes` |
| `expenses` | N빵 지출 | `payer_id`, `title`, `amount`, `participant_ids(uuid[])`, `category` |
| `stash_boards` | 공동 던져두기 보드 | `name`, `members(text[])`, `is_shared`, `invite_slug` |
| `stash_items` | 보관함 장소·링크 | `board_id`, `region`, `name`, `category`, `source`, `likes_count` |

`plans`에는 v3 확장 컬럼이 추가됩니다: `budget_krw`, `flights(jsonb)`, `pinned_info(jsonb)`, `poll(jsonb)`, `photos(jsonb)`, `live_status(jsonb)`, `is_public_template`, `clones_count`.
`plan_items`에는 `lat`, `lng`, `open_hours`, `closed_day`, `voucher(jsonb)`가 추가됩니다.

**RLS (Row Level Security)**
- 모든 테이블 RLS ON
- 내 일정·참여 일정만 읽고 쓸 수 있고, **공개(`is_public = true`) 일정**은 공유 링크로 누구나 읽기 가능
- 쓰기 권한은 `has_plan_write_access(plan_id)` 하나로 통일 (소유자 또는 참여자)
- 공유 좋아요는 `like_plan_item(item_id)` SECURITY DEFINER RPC로만 증가
- `delete_my_account()` RPC: `auth.users` 삭제 → FK CASCADE로 모든 데이터 즉시 파기
- 공유를 끄면(`is_public = false`) 장소 조회까지 즉시 차단

---

## 9. AI Edge Function

`supabase/functions/generate-plan/index.ts`

> 지도 공유 링크 해석은 AI 가 아닌 **`supabase/functions/parse-map-link/index.ts`**(v9.6)가 맡습니다.
> `POST { url | text }` → `{ ok, provider, name, address, lat, lng, place_id, resolved_url }`.
> 네이버지도·카카오맵·구글맵 호스트만 허용(SSRF 차단)하고, 단축 링크(naver.me·kko.to·maps.app.goo.gl)는
> 리다이렉트 체인을 따라가 좌표·장소 ID 를 읽습니다. 카카오는 `place.map.kakao.com/{id}` OG 메타와
> 정적 지도 OG 주소의 좌표를 쓰고, 그래도 비면 Nominatim 으로 보완합니다.
> 배포: Management API `POST /v1/projects/{ref}/functions`(또는 `supabase functions deploy parse-map-link --no-verify-jwt`).
- 모델: **Gemini 3.6 Flash** (`thinkingLevel: low`, `responseMimeType: application/json` + `responseSchema`)
- 폴백: 503·429·404(모델 제공 중단)면 `gemini-3.5-flash-lite → gemini-3.1-flash-lite`로 자동 재시도 (`supabase/functions/_shared/gemini.ts`). 모델 목록은 `GEMINI_MODEL` 시크릿(쉼표 구분)으로 교체 가능
- 실측(서울 리전 Edge Function 경유): 코스 생성 6.7~13.3초 · 플랜 B 2.9초 · 영수증 인식 1.7초
- 입력: `mode(line|chat)`, `text`, `kind(daily|travel)`, `days`, `today`
- 출력:

```json
{
  "title": "오사카 2박 3일 먹방 & 감성 여행",
  "destination": "오사카",
  "summary": "주요 명소와 맛집을 동선 순서로 묶었어요.",
  "items": [
    { "day_index": 1, "time": "09:20", "title": "인천공항 출발", "category": "move", "memo": "여권·탑승권 챙기기", "cost": 0 }
  ]
}
```

- 일수(1~7일)·카테고리·시간 형식을 서버에서 한 번 더 정규화
- API 키는 `GEMINI_API_KEY` 시크릿으로만 보관
- 실패·미배포·오프라인이면 앱이 **로컬 생성기**로 자동 폴백 (`src/lib/ai.ts`)

---

## 10. 출시 전 체크리스트

- [ ] `.env`, `key.properties`, `*.keystore`가 Git에 올라가지 않았는지 확인
- [ ] Supabase `schema.sql` 실행 + RLS 활성화 확인
- [ ] Google/Kakao Redirect URI와 Site URL에 배포 도메인 등록
- [ ] 익명 로그인 ON (둘러보기)
- [ ] `https://도메인/privacy`, `/terms`, `/account-deletion` 접속 확인
- [ ] 공유 링크를 **다른 기기/브라우저**에서 열어 좋아요·복사 확인
- [ ] `npm run typecheck`, `npm run build`, `npm run verify:ui`(42개 시나리오) 통과
- [ ] Android `targetSdkVersion 36`, `versionCode` 증가 확인
- [ ] 릴리스 키스토어·비밀번호 별도 백업 (분실 시 앱 업데이트 불가)
- [ ] Play 데이터 보안 양식·콘텐츠 등급·타겟 연령 작성
- [ ] 비공개 테스트 12명 이상 · 14일 연속 유지
- [ ] 테스트 계정 또는 게스트 이용 안내를 심사 노트에 기재

---

## 11. 자주 막히는 곳 (FAQ)

**Q. `.env`를 만들었는데 Supabase에 연결되지 않아요.**
개발 서버를 껐다 켜세요. Vite는 시작할 때 환경변수를 읽습니다. `.env`는 프로젝트 루트(`package.json`과 같은 위치)에 있어야 합니다.

**Q. Google 로그인 후 `redirect_uri_mismatch`가 나요.**
Google Cloud Console의 승인된 리디렉션 URI가 `https://<ref>.supabase.co/auth/v1/callback` 과 정확히 같은지 확인하세요. `http`/`https`, 끝 슬래시까지 일치해야 합니다.

**Q. 공유 링크에서 404가 나요.**
Vercel에 `vercel.json`이 포함되어 있는지 확인하세요. 다른 정적 호스팅(Netlify·Cloudflare Pages)을 쓴다면 SPA fallback(`/* → /index.html`)을 설정해야 합니다.

**Q. AI가 항상 비슷한 코스를 만들어요.**
Edge Function이 배포되지 않았거나 `GEMINI_API_KEY`가 없으면 로컬 생성기로 동작합니다. Supabase Functions 로그에서 오류를 확인하세요.

**Q. "익명 로그인이 꺼져 있어요"가 나와요.**
Supabase → Authentication → Sign In / Providers → **Anonymous sign-ins** 를 켜세요.

**Q. 회원 탈퇴가 실패해요.**
`schema.sql`의 `delete_my_account()` 함수가 실행되었는지, SQL Editor에서 오류 없이 생성되었는지 확인하세요. 함수는 `security definer`로 `auth.users`를 삭제합니다.

**Q. Android 앱에서 로그인하면 브라우저에만 로그인돼요.**
7장 STEP 5의 안내처럼 App Links + `appUrlOpen` 딥링크 복귀 설정이 필요합니다. 출시 전까지는 게스트 로그인으로 전체 기능을 사용할 수 있습니다.

**Q. 아이콘이 바뀌지 않아요.**
`npm run assets:generate` → `npx cap sync android` → Android Studio에서 **Rebuild** 후 재설치하세요. 런처가 이전 아이콘을 캐시하기도 합니다.

---

## 12. 검증 결과

| 항목 | 결과 |
| --- | --- |
| v21 슈퍼앱 2차 실측 (`scripts/v21-superapp2-check.mjs`, 라이브 390×844) | ✅ **29/29 통과** — 1탭 새 일정·연속 장소 추가·빈 일정 AI/인기 코스·준비물 묶음·첫 지출 배너·코스 필터 접힘·시간 '미정' 터치·홈 순서 · 콘솔 오류 0 |
| v21 회귀 | ✅ v20 22/22 · v19 16/16+9/9 · v17 27/27 · verify:share 41/41 · verify:ui 42/42 · verify:qa 49/49 · v18-ux2 14/14 · v18-receipt 12/12 (모두 라이브/데모 실측) |
| `npx tsc --noEmit` | ✅ 오류 0 |
| `npm run build` | ✅ 성공 (dist 생성) |
| Playwright 화면 검증 (`verify:ui`) | ✅ **42개 시나리오 통과** · 콘솔/페이지 오류 0 · 실패 요청 0 |
| 국내·해외 자동 지도 E2E (`verify:automap`, v9.9) | ✅ **실네트워크 32/32 · 구글 스텁 33/33 통과** — 국내 Day 3택/카카오 렌더, 해외·혼합 Day 자동 구글(탭 숨김·배지), Day 전환 자동/복원, 구글맵 확대 줌 유지, 구글 실패 시 기본 지도 폴백 |
| 지도 확대·POI E2E (`verify:mapzoom`, v9.7) | ✅ **15/15 통과** — 확대 후 핀 클릭·드래그·리렌더·지도 클릭에도 줌 유지, Day 전환만 재맞춤, 장소 선택 구글맵 전환·POI/임의 지점 자동 입력 |
| 신규 기능 E2E (`verify:maplink`, v9.6) | ✅ **11/11 통과** — 시간 미정 추가(맨 뒤·토스트·배지)·수정에서 시간 입력·카카오/구글 공유 링크 자동 채움·네이버/카카오/구글 열기 버튼·지도 4택 시트·알 수 없는 링크 안내 |
| GitHub Pages 배포 검증 (`verify:pages`) | ✅ **43개 시나리오 통과** — 실제 지도 타일·번호 핀·동선, 타일 실패 폴백, 지도에서 장소 추가, 공유 초대·참여 확인 반영, 투표(복수·마감·1인 1표), 퍼가기 검색/필터/정렬, 보관함 지도 핀→일정 이동 |
| 실서버 연동 검증 (`verify:backend`, 로컬) | ✅ **10/10 통과** — 익명 로그인 · `Supabase 연결됨` 표시 · Gemini 코스 생성 6.7~10.2초 · 서버 저장 · 새로고침 유지 · 공유 링크 · 영수증 비전 인식(26,500원) · 콘솔 오류 0 |
| 실서버 연동 검증 (라이브) | ✅ **10/10 통과** — https://dkdzlffptm-star.github.io/moaplan/ 에서 동일 흐름 재확인(Gemini 13.3초, 공유 링크 비로그인 열람, 영수증 인식) · 콘솔 오류 0 |
| 데모 모드 회귀 (`verify:demo`) | ✅ `verify:ui` 42/42 · `verify:qa` 49/49 · `verify:pages` 43/43 |
| 단체·패키지 여행 E2E (`verify:group`, v9.3) | ✅ **28/28 통과** — 주최자 + 15명(총 16명) 실제 서버 참여 · 7명+ 요약·필터·명단 접기 · 공지 1탭 확인·대리 체크(1/16→2/16) · 가이드 역할 위임(공지 발행)·참가자 차단 · 조/호차 태그 · 상태 변경이 `plans` 행을 건드리지 않음 · 16명 1인당 20,000원·미정산 15명·송금 완료 공유(1/15) · 투표 2/16 집계 · 1인 일정은 단체 UI 없음 · 콘솔 오류 0 |
| API 레벨 검증 | ✅ 일정·멤버·장소·지출 생성/조회, `like_plan_item` RPC, 비로그인 INSERT 401 차단, `is_public=false` 시 비로그인 조회 차단 |
| 스크린샷 (기존) | `preview_login.png`, `preview_home.png`, `preview_timeline.png`, `preview_ai_result.png`, `preview_split.png`, `preview_share.png`, `preview_settings.png`, `preview_pro.png`, `preview_legal_privacy.png`, `preview_delete_step1.png`, `preview_delete_step2.png` 등 |
| 스크린샷 (v2/v3) | `preview_v2_home.png`, `preview_v2_detail.png`, `preview_v2_stash.png`, `preview_v2_explore.png`, `preview_v2_bulk.png`, `preview_v2_flight.png`, `preview_v2_photobook.png`, `preview_v2_photobook_album.png`, `preview_v2_split_budget.png`, `preview_v2_pdf.png`, `preview_v2_pro.png` |

자동 검증 재실행:

```bash
npx playwright install chromium   # 최초 1회 (약 150MB)
npm run build
npm run verify:ui                 # 4173 포트에 preview 서버를 자동으로 띄우고 검증
npm run verify:automap            # 국내·해외 자동 지도 (AUTOMAP_STUB_GOOGLE=1 이면 구글 API 스텁으로도)
# 라이브 배포본에서 같은 검증
AUTOMAP_BASE=https://dkdzlffptm-star.github.io/moaplan npm run verify:automap
KAKAO_BASE=https://dkdzlffptm-star.github.io/moaplan npm run verify:kakao
```

> 이미 `npm run preview`가 4173 포트에서 실행 중이면 그 서버를 재사용합니다. 다른 Chromium을 쓰려면 `CHROME_PATH=/경로/to/chrome` 환경변수를 지정하세요.

검증 항목: 로그인 → 둘러보기 → 홈 샘플 3개 → AI 한 줄/카톡 생성 → 저장 → 타임라인 → 여행 모드 토글 → Day 전환 → 드래그 정렬 → 자유 핀 등록 → 체크리스트 → N빵 정산·지출 추가 → 공유 링크 → 공유 뷰 좋아요 → 마이페이지 → PRO 모달 → 개인정보처리방침 → 회원 탈퇴 2단계 → 새 일정 생성 → 새로고침 유지 → 공개 약관·계정 삭제 페이지 → **공동 보관함·던져두기 저장·찜한 장소로 코스 생성 → 공개 코스 퍼가기 → 항공편 카드·고정 정보·투표·동선 지도·휴무일 경고 → 당일 묶음 순서 변경 → 항공편 자동완성 → 포토북 WebP 업로드·앨범 → 예산 대시보드 → 영수증 스캔 정산 → PDF 요약 → PRO 페이월 체험 → 공개 템플릿 발행** → 데스크톱 중앙 정렬

---

## 13. 제미나이 교차검증 QA 반영 (v5)

2026-11-29, 제미나이 `어플(모아플랜) 개발` 방에서 무료 사용자(A 15건)·유료 Pro 사용자(B 11건) 관점 QA 26건을 받아 프론트엔드에서 고칠 수 있는 항목을 반영했습니다.

| 구분 | 반영 내용 |
| --- | --- |
| 로그인 진입 | '로그인 없이 둘러보기'를 최상단 주 버튼으로 올리고, 소셜 버튼에는 `출시 예정` 배지 + 데모 계정 안내 문구를 붙임 |
| 결제 신뢰 | PRO 모달에 `베타 체험 · 결제 없음` 배지, VAT 포함·자동 갱신·해지·7일 청약철회 고지, 무료 vs PRO 비교표, 구매 복원·Google Play 구독 관리 링크 추가. CTA를 `베타 무료 PRO 체험 켜기`로 바꿔 실제 결제로 오인하지 않게 함 |
| AI·영수증 정직 표기 | AI 생성 결과에 `데모` 배지와 규칙 기반 생성 안내, 영수증 시트 제목을 `(샘플 체험)`으로 바꾸고 인식 결과에 금액 수정 안내 |
| 포토북 용량 | 저장 전 예상 용량(약 3.4MB) 검사 + `QuotaExceededError` 한국어 안내, 잔여 장수·기기 사용량 표시. 저장 실패 시 성공 토스트가 뜨지 않도록 수정 |
| 데이터 보호 | 마이페이지에 `일정 백업 파일 저장(JSON)`·`백업 파일에서 복원` 추가, 홈·마이페이지에 기기 임시 저장 안내 |
| 지도 | 동선 지도 기본 드래그 잠금 + `지도 조작` 토글(스크롤 트랩 방지), 지도 길게 누르기 텍스트 선택 차단, 지도 가운데 선택 버튼, 타일 실패 폴백 유지 |
| 거리·길찾기 | 거리 칩을 직선거리 기준으로 명시하고 1.5km 이상은 차량, 8km 이상은 대중교통 예상으로 분기. 좌표가 있는 장소는 카카오·구글맵 좌표 딥링크 사용 |
| 투표 | 데모에서 참여자 전환(1인 1표 체험), 공동 1위 표시, 확정 시 동점 후보·Day·시간 선택 시트 |
| 모바일 동작 | 모든 모달·시트가 안드로이드 뒤로가기로 닫히도록 오버레이 히스토리 스택 추가, 카드 액션 터치 영역 확대 |
| 공유 | 지인 공유 시트·공유 웹 뷰에 "데모는 같은 기기·브라우저에서만 실시간 반영" 안내 |

**v9에서 해결됨:** Supabase 실DB·RLS·익명 로그인, Gemini Edge Function 3종(`generate-plan`·`plan-b`·`scan-receipt`)과 프론트 연결(AI 코스·영수증 스캔·플랜 B가 실제 Gemini 호출), PWA 서비스워커·오프라인 캐시.

**출시 전 남은 일:** ① Google/Kakao/Apple **OAuth 클라이언트 등록**(현재는 게스트 로그인만 실제 동작), ② Google Play 인앱 결제(RevenueCat), ③ 포토북 사진을 JSONB → **Storage 버킷**으로 이전, ④ 신규 사용자용 **샘플 코스 시드**(현재 Supabase 모드는 빈 홈에서 시작)와 공개 템플릿 12종 시드.

---

## 14. 라이선스 · 문의

- 개인 프로젝트 · 문의: **dkdzlffptm@gmail.com**
- 아이콘·스플래시: `assets/` (1024×1024, `#3186FF` 그라데이션 + 흰색 핀·타임라인)
- 폰트: Pretendard (SIL Open Font License 1.1)
- 법률 문서는 출시 전 **법률 전문가 검토**를 권장합니다.
