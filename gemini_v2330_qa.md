모아플랜 v23.30 회차 변경사항에 대해 코드 diff와 390×844 스크린샷을 대조 검토한 결과입니다.

---

### (1) 실제 결함 및 회귀 (Bugs & Regressions)

#### 1. [결함] 라이트박스 사진이 1장일 때 좌우 스와이프하면 닫혀버리는 문제
- **근거 코드**: `PlanScreen.tsx` 807줄, 815~818줄
  ```ts
  // 807줄
  if (!start || !touch || archivePhotos.length < 2) return;
  ...
  photoSwipedAt.current = Date.now(); // 1장일 때는 이 줄에 도달하지 못함!
  
  // 815줄
  const onLightboxBackdropClick = () => {
    if (Date.now() - photoSwipedAt.current < 450) return;
    setPhotoView(null);
  };
  ```
- **내용**: 사진이 1장(`archivePhotos.length < 2`)일 때 좌우로 스와이프하면 얼리 리턴되어 `photoSwipedAt`이 갱신되지 않습니다. 스와이프 동작이 끝난 뒤 브라우저가 발행하는 합성 `click` 이벤트가 `onLightboxBackdropClick`에 도달했을 때 차단되지 못하고 `setPhotoView(null)`이 실행되어 **사진이 닫혀버립니다.** 2장 이상일 때는 사진이 넘어가는데 1장일 때는 스와이프가 닫기로 동작하는 일관성 결함입니다.

#### 2. [결함] 핀치 줌(두 손가락 확대) 시 원치 않는 사진 넘김 오동작
- **근거 코드**: `PlanScreen.tsx` 798줄, 806줄
  ```ts
  const touch = event.touches[0]; // touches.length > 1 검사 없음
  const touch = event.changedTouches[0];
  ```
- **내용**: 사용자가 사진을 확대하려고 두 손가락 핀치 줌을 할 때, 손가락 하나를 먼저 떼면 `changedTouches[0]`와 초기 `photoSwipeStart` 간의 거리차가 40px을 넘어 사진이 갑자기 다음/이전으로 넘어갑니다. 멀티터치(`event.touches.length > 1`) 감지 시 스와이프를 취소하는 처리가 빠져 있습니다.

#### 3. [결함] `ratePairLabel`에서 1,000 이상 환율(USD, EUR 등)의 천 단위 쉼표 누락
- **근거 코드**: `exchangeRates.ts` 358~360줄, 366줄(JSDoc), 371줄
  ```ts
  export function formatRate(rate: number): string {
    return String(Math.round(rate * 1000000) / 1000000); // toLocaleString 미사용
  }
  // JSDoc 예시에는 `ratePairLabel('USD', 1380) -> '$1 = 1,380원'`으로 쉼표가 있다고 명시
  const value = formatRate(rate * unit);
  ```
- **내용**: JSDoc 계약에는 `$1 = 1,380원`이라고 기재했으나, `formatRate`는 순수 숫자 문자열을 반환하므로 실제로는 `$1 = 1380원`, `€1 = 1450원`처럼 천 단위 쉼표가 빠진 채 출력됩니다. JPY(940원, 822원)처럼 3자리 통화만 테스트되어 발견되지 않은 결함입니다.

#### 4. [회귀] 시드 타이틀 및 기존 문자열 변경으로 인한 테스트 계약 깨짐
- **근거 코드**:
  - `samples.ts` 1086줄: `구로몬 시장 간식 (¥8,000)` → `구로몬 시장 간식`
  - `SplitTab.tsx` 697줄: `당시 {r}원` (`data-testid="expense-fx"`) → `작성 시점 환율 ...`
  - `geo.ts` 110줄: `걸어서 약 {n}분` / `~{n} min walk` → `도심 도보 약 ...` / `in the city`
- **내용**: 기존 E2E(Playwright)나 단위 테스트에서 해당 텍스트(`구로몬 시장 간식 (¥8,000)`, `당시`, `min walk`)를 `getByText` 등으로 탐색하고 있었다면 즉시 깨집니다. 테스트 코드 쪽 기대값 업데이트가 누락되었을 가능성이 매우 높습니다 (추측).

---

### (2) 놓친 UX 문제 (Missed UX Issues)

#### 1. 스와이프 직후 450ms 닫기 무시 시간이 지나치게 길어 빠른 닫기 탭 먹통
- **근거 코드**: `PlanScreen.tsx` 816줄 (`< 450`)
- **내용**: 모바일 뷰포트 메타가 적용된 환경에서 탭 후 클릭 딜레이는 보통 0~100ms 내외입니다. 사용자가 사진을 휙 넘긴 직후(예: 300ms 시점) "확인했으니 닫아야지" 하고 배경을 탭하면 클릭이 씹혀 반응하지 않는 답답함을 느낍니다. 250~300ms 수준으로 단축하는 것이 적절합니다.

#### 2. 반올림 표기(`1.5km`) 경계에서 도보 26분 ↔ 차로 5분 극단적 점프
- **근거 화면 및 코드**: 스크린샷 01 하단(`직선 약 1.5km · 도심 도보 약 22~26분`), `geo.ts` 100줄 및 104줄
- **내용**: `km = 1.48`인 경우 거리는 반올림되어 `1.5km`로 찍히고 도보 분기(`km < 1.5`)를 타서 `도심 도보 약 22~26분`이 됩니다. 반면 `km = 1.51`인 경우 똑같이 `1.5km`로 찍히지만 차로 분기를 타서 `차로 약 5분`이 됩니다. 사용자 화면에서는 **같은 "직선 약 1.5km"인데 하나는 걸어서 26분, 하나는 차로 5분**으로 표시되어 계산 버그로 의심받게 됩니다.

#### 3. 라이트박스 터치 액션 미지정 및 드래그 추종 인터랙션 부재
- **근거 코드**: `PlanScreen.tsx` 2301줄 (`data-testid="photo-lightbox-stage"`)
- **내용**: CSS `touch-action: pan-y` 또는 `none`이 지정되어 있지 않아, iOS Safari에서 좌우 스와이프 시 브라우저 히스토리 백 제스처(화면 가장자리 스와이프)와 충돌합니다. 또한 손가락을 움직이는 동안 이미지가 따라 움직이지 않고 `touchend` 순간에만 딱딱 끊기며 바뀌므로 터치 완성도가 떨어집니다.

#### 4. 영문(EN) 모드에서 지출 카드의 환율 두 줄이 과도한 세로 공간 차지
- **근거 화면 및 코드**: 스크린샷 02, `SplitTab.tsx` 705~708줄
  ```ts
  `now ${ratePairLabel(snapshotCurrency, nowRate, true)} · uses the rate from the day it was logged`
  ```
- **내용**: 영문 안내문은 58자(`now ¥100 = ₩822 · uses the rate from the day it was logged`)에 달합니다. 390px 화면에서 좌측 아바타와 우측 금액(`75,200원`)을 빼면 중간 본문 너비는 약 240px에 불과해 2~3줄로 줄바꿈됩니다. 지출 카드 하나가 비정상적으로 길어져 목록의 가독성을 해칩니다.

#### 5. `snapshotCurrency === 'KRW'` 예외 가드 누락
- **근거 코드**: `SplitTab.tsx` 696줄 (`snapshotCurrency && snapshotRate > 0`)
- **내용**: 향후 데이터에 `original_currency: 'KRW'`가 저장되거나 백엔드에서 원화 기본값이 넘어올 경우 `50,000 KRW · 작성 시점 환율 ₩1 = 1원`이라는 무의미한 문구가 찍히게 됩니다. `snapshotCurrency !== 'KRW'` 조건이 함께 들어가야 안전합니다.

---

### (3) 오탐 (문제 아님 - False Alarms)

#### 1. `pb-[calc(env(...))]` 임의값의 CSS 출력 및 Sheet 중복 패딩
- **판정: 문제 없음**
- **근거**: `Sheet.tsx` 119~120줄에서 `footer`가 있으면 본문은 `pb-5`만 적용하고, 없을 때만 `pb-[calc(env(safe-area-inset-bottom,0px)+20px)]`을 적용하므로 safe-area 패딩이 중복 합산되지 않습니다. 또한 Tailwind v3 Arbitrary Values 규격상 내부 공백이 없는 `env(...,0px)+12px` 형태는 정상적으로 CSS 유틸리티 클래스로 빌드됩니다.

#### 2. 이미지 태그 위에서 터치 시 Stage로의 이벤트 버블링
- **판정: 문제 없음**
- **근거**: React 및 W3C DOM 표준에서 `touchstart`, `touchend`는 정상적으로 상위 요소로 버블링됩니다. `<img>` 위를 쓸어넘겨도 부모인 `photo-lightbox-stage`의 핸들러가 정상 수신합니다.

#### 3. 2% 환율 차이 문턱값의 실효성
- **판정: 문제 없음**
- **근거**: 일반적인 여행 중 일간 환율 변동은 0.1~0.8% 수준이므로 평소에는 두 번째 줄이 숨겨져 UI가 깔끔하게 유지됩니다. 반면 이번 오사카 시드(9.40원 vs 8.22원, 약 12.5% 차이)나 여행 기간이 지난 정산 건에서는 2% 기준을 정확히 넘어 불필요한 문의를 방지하므로 기획 의도에 완벽히 부합합니다.

#### 4. 도심 도보 범위(0.12~1.5km) 계산의 수치 타당성
- **판정: 문제 없음**
- **근거**: `lo = Math.max(2, Math.round(km * 15))`, `hi = lo + Math.max(1, Math.round(lo * 0.18))` 공식은:
  - 150m: 2~3분
  - 450m: 7~8분 (스크린샷 01과 일치)
  - 1.4km: 21~25분
  실제 도심의 횡단보도 신호 대기와 골목길 우회를 감안할 때(실효 도보 속도 3.3~4.0km/h) 매우 현실적이고 자연스러운 범위값을 제공합니다.