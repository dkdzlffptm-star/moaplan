> 참고: 첨부된 14장의 스크린샷(`01`, `03`, `04`, `06`, `07`, `08`, `09`, `10`, `11`, `14`, `15`, `16`, `17`, `18`)만 근거로 리뷰했습니다. 목록에 언급된 `02`, `05`, `12`, `13`은 첨부 이미지에 없어 제외했습니다.

## 1. 진단 요약 (5줄 이내)

1. **화면 잘림·가림(P0)**: `03_plan_top` 계열 상단의 `여행 모드` 스위치가 390px 우측 밖으로 잘리고, `10_split` 하단 핵심 버튼(`+ 지출 추가` 등)은 하단 탭바 뒤에 85% 이상 가려져 한 손 과업이 막힙니다.
2. **오작동·터치 실패 위험(P0)**: 타임라인 카드 우상단 4개 아이콘(코멘트·좋아요·삭제·수정)이 44px 미만으로 붙어 있어 스크롤·수정 중 `🗑 삭제` 오터치 위험이 큽니다.
3. **입력 마찰·중복 UI(P0~P1)**: `11_add_expense`는 통화 UI 3중 중복으로 하단 항목이 잘리고 `autoFocus`가 없으며, `전체` vs `일괄`·비일자 탭의 Day 바·공유 시트 길이 등이 불필요한 탭·스크롤을 유발합니다.
4. **의심 지점 검증**: A·C·D·E·F는 사실로 확인됐고, B(3일 일정에선 `일괄`이 안 잘리나 `전체`와 혼동)·G(`링크 보내기`는 첫 화면에 보이나 하단 토글이 잘림)는 보완이 필요합니다.

---

## 2. 개선 항목 표

| 우선순위 | 화면 | 문제(실측/관찰 근거) | 사용자 영향 | 개선안(한 줄) |
|---|---|---|---|---|
| P0 | `03_plan_top` 외 상세 상단 | **의심 A 사실**: Row 2 `여행 모드` 스위치 우측이 390px 밖으로 잘림. Row 1 `요약 PDF`가 제목을 10자로 압축 | 모드 상태 확인 불가, 엄지 오터치, 무슨 일정인지 제목 판독 어려움 | `요약 PDF`를 `⋮` 메뉴로 이동하고 Row 2에 `min-w-0`/`shrink-0`·줄바꿈 적용 |
| P0 | `10_split` (N빵 정산) | **의심 C 사실**: 하단 `영수증 1초 스캔`·`+ 지출 추가` 버튼이 고정 탭바 뒤로 85% 이상 가려짐(상단 테두리 ~8px만 노출) | 정산 탭 진입 시 핵심 행동(지출 추가)이 보이지 않고 탭하기 어려움 | `04_timeline`처럼 하단 탭바 위 `sticky` 액션 바로 분리 배치 |
| P0 | `03_plan_top`·`04_timeline` | **의심 E 사실**: 카드 우상단 `💬`·`♡ 0`·`🗑`·`✏️` 아이콘(~16px)이 좁게 밀집, 삭제가 좋아요·수정 바로 옆 | 엄지 스크롤·수정 시 의도치 않은 일정 삭제 위험 | `💬`·`♡`·`✏️` 터치 영역 44×44px 확보, `🗑`는 카드 `…` 서랍으로 이동 |
| P0 | `11_add_expense` (지출 추가) | **의심 D 사실**: 통화 UI 3중 중복(`배지`+`대형 카드 2개`+`select`)으로 `나누는 방식`이 버튼 뒤에 잘리고 `autoFocus` 없음 | 입력 전 한 번 더 탭해야 하고 분할 방식 선택을 놓치기 쉬움 | 통화 선택을 세그먼트 1줄로 통합하고 금액 입력란 `autoFocus`+하단 여백 확보 |
| P1 | `03_plan_top`·`14_overview` | **의심 B 정정**: 3일 일정에선 `일괄`이 안 잘리나, `14_overview`에서 `전체`와 `일괄`이 동시 강조되어 역할이 헷갈림(4일+ 시 힌트 부재) | `전체(3일 한눈에)`와 `일괄`의 차이를 이해 못해 헤맴 | `전체(3일 한눈에)`를 `전체 표` 하나로 통합하고 가로 스크롤 우측 페이드 추가 |
| P1 | `09_checklist`·`10_split` | **의심 F 사실**: 비일자 탭에도 `날씨·환율`+`Day 1~3` 바가 상단 ~130px 점유, 입력 placeholder 잘림, `+` 아이콘만 노출 | 준비물·정산 본문이 아래로 밀리고 `+` 버튼 기능 인지가 약함 | 비일자 탭에서 `Day` 바 숨기고 입력창 확장·`추가` 라벨·항목 `🗑` 44px 확보 |
| P1 | `15_share_sheet` (일정 공유) | **의심 G 보완**: `링크 보내기`는 첫 화면에 보이나 `링크 복사`와 분리돼 길고, `초대 링크 다시 만들기` 경고 약함, 하단 토글 잘림 | 복사에 스크롤 필요, 링크 초기화 시 동행자 탈퇴 실수, `공개 링크 사용` 놓침 | `링크 보내기+복사`를 최상단에 통합, `템플릿 발행` 무게 낮추고 하단 여백 확보 |
| P1 | `07_add_place`·`08_add_memo` | 입력란 `autoFocus` 없음, `07` 링크 안내문 `...` 잘림, `08`은 "지도 없이 적어요"인데 하단에 `지도 위치 찍기` 상충·키보드 가림 우려 | 열자마자 입력 못 하고, `장소 추가` vs `메모` 구분 혼란 | 첫 입력란 `autoFocus`, 안내문 2줄 허용, `메모 추가` 하단 `sticky` 고정 |
| P1 | `01_home_top`·`18_settings` | `01` 최하단 안내 문구가 FAB/탭바에 가려지고, `18` 맨 아래 `화면(라이트/다크)` 카드가 반투명 탭바 뒤에 겹침 | 최하단 설정 버튼을 끝까지 스크롤해도 탭하기 불편 | 페이지 스크롤 컨테이너에 `pb-[calc(env(safe-area-inset-bottom)+6.5rem)]` 적용 |
| P1 | `03_plan_top`·`06_item_more` | 스크롤 시 `Day 1~3` 바가 상단 헤더 밑으로 반쯤 잘려 겹침, 보조 칩(`약속 라이브`, `+ 항공편`, `플랜 B` 등) 높이 28~34px | 시각적 잡음 증가 및 작은 칩 오터치 유발 | 스티키 헤더 `z-index`·배경 정리로 반잘림 제거, 보조 칩 `min-h-10`~`min-h-11` 확대 |
| P1 | `17_explore` (코스퍼가기) | 상단 5번째 카테고리 칩이 우측에서 잘리고, `기간`·`예산` 필터 칩 4~5개가 한 줄에 압축돼 높이 ~26~28px | `10~30만원`·`직접 입력` 등 한 손 엄지로 고르기 어려움 | 필터 줄을 줄바꿈 또는 가로 스크롤로 풀고 칩 높이 `min-h-10`(40px)+우측 페이드 적용 |
| P2 | `16_stash`·`17_explore`·`18_settings` | 하단 메인 탭 3곳 모두 상세 화면과 동일한 좌상단 `<` 뒤로가기 아이콘 노출 | 메인 탭 간 이동 중 `<`의 이동 대상이 불명확 | 하단 탭 최상위 루트에서는 `<` 제거(모달/서브 진입 시만 표시) |
| P2 | `01_home_top` (시작 가이드) | 배너 우측에 `확인했어요`, `3단계 보기`, `X`가 한 줄에 밀집(닫기 버튼 2개 중복) | `확인했어요`와 `X` 역할 중복으로 헷갈리고 `3단계 보기` 오터치 우려 | `확인했어요` 텍스트 제거, `3단계 보기` + `X`(44×44px)만 유지 |

---

## 3. 항목별 상세 + 코드 초안

### 1. [P0] `03_plan_top` 외 — `여행 모드` 토글 우측 잘림 및 제목 압축
- **문제**: 상세 화면 공통 상단 2행(`오사카 · 내 일정` / `약속 라이브` / `여행 모드` + 스위치)이 390px 폭을 초과해 파란 스위치 오른쪽 절반과 원형 노브가 뷰포트 밖으로 잘립니다. 또한 1행의 `요약 PDF` 버튼이 공간을 차지해 제목이 `오사카 2박 3일 먹방 ...`으로 10자 만에 잘립니다.
- **개선**: 1행에서 `요약 PDF`를 우측 `⋮` 더보기 메뉴 안으로 옮겨 제목 가로폭을 ~90px 확보합니다. 2행은 좌측 위치 텍스트에 `min-w-0 flex-1 truncate`를, 우측 컨트롤에 `shrink-0 gap-2`를 주며 스위치가 절대 잘리지 않게 합니다(`약속 라이브` 버튼도 `min-h-9` 이상 확보).
- **코드 초안**:
```tsx
{/* 1행: 요약 PDF 제거(⋮ 메뉴로 이동)하여 제목 가독성 확보 */}
<div className="flex items-center justify-between gap-2 px-4 pt-2">
  <button type="button" aria-label="뒤로" className="min-h-11 min-w-11 -ml-2 flex items-center justify-center shrink-0">
    <ChevronLeft className="h-5 w-5" />
  </button>
  <div className="min-w-0 flex-1">
    <h1 className="truncate text-base font-bold">{plan.title}</h1>
    <p className="truncate text-xs text-slate-500">{plan.dateRangeText}</p>
  </div>
  <div className="flex items-center shrink-0">
    <button type="button" aria-label="일정 공유" className="min-h-11 min-w-11 flex items-center justify-center">
      <Share2 className="h-5 w-5 text-blue-600" />
    </button>
    <button type="button" aria-label="더보기 (요약 PDF 등)" className="min-h-11 min-w-11 -mr-2 flex items-center justify-center">
      <MoreVertical className="h-5 w-5" />
    </button>
  </div>
</div>

{/* 2행: 우측 컨트롤 잘림 방지 */}
<div className="flex items-center justify-between gap-2 px-4 py-1.5">
  <div className="min-w-0 flex-1 truncate text-xs text-slate-600">
    📍 {plan.region} · <span className="font-semibold text-blue-600">내 일정</span>
  </div>
  <div className="flex items-center gap-2 shrink-0">
    <button type="button" className="min-h-9 rounded-full border border-slate-200 px-2.5 text-xs font-medium whitespace-nowrap">
      약속 라이브
    </button>
    <label className="flex items-center gap-1.5 shrink-0 cursor-pointer">
      <span className="text-xs font-medium whitespace-nowrap">여행 모드</span>
      <Switch checked={isTravelMode} onCheckedChange={setIsTravelMode} className="shrink-0" />
    </label>
  </div>
</div>
```
- **검증 방법**:
```js
const toggle = document.querySelector('[role="switch"]');
toggle.getBoundingClientRect().right <= window.innerWidth - 12; // true
```

---

### 2. [P0] `10_split` — 하단 `+ 지출 추가`·`영수증 1초 스캔` 버튼이 하단 탭바에 가려짐
- **문제**: `10_split` 화면 최하단(하단 탭바 바로 뒤)에 회색·파란색 버튼의 상단 테두리 ~8px만 보입니다. `04_timeline`은 `+ 장소 추가` 바가 하단 탭바 위(`bottom ~64px`)에 정상 배치된 반면, `10_split`은 고정 위치/하단 패딩 오프셋이 빠져 첫 화면에서 지출 추가가 사실상 막힙니다.
- **개선**: `04_timeline`과 동일한 패턴으로, 액션 바를 `fixed`(또는 `sticky`)로 하단 탭바 위 `bottom-[calc(env(safe-area-inset-bottom)+4.25rem)]`에 띄우고 본문 리스트에 `pb-[calc(env(safe-area-inset-bottom)+8.5rem)]` 여백을 줍니다.
- **코드 초안**:
```tsx
<div className="pb-[calc(env(safe-area-inset-bottom)+8.5rem)]">
  {/* 예산/함께 쓴 돈/다통화 정산 리포트 카드들 */}
</div>

{/* 하단 탭바(64px + safe-area) 위에 겹치지 않게 고정 */}
<div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] z-20 px-4">
  <div className="mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-white/95 p-2 shadow-lg backdrop-blur">
    <button type="button" className="min-h-12 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold">
      영수증 스캔
    </button>
    <button type="button" className="min-h-12 flex-[1.3] rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white">
      + 지출 추가
    </button>
  </div>
</div>
```
- **검증 방법**:
```js
const addBtn = [...document.querySelectorAll('button')].find(b => b.textContent.includes('지출 추가'));
const nav = document.querySelector('nav');
addBtn.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top - 4; // true
```

---

### 3. [P0] `03_plan_top`·`04_timeline` — 타임라인 카드 우상단 아이콘 소형 타깃 및 `🗑` 오삭제 위험
- **문제**: 각 카드 우상단에 `💬`, `♡ 0`, `🗑`, `✏️` 4개 아이콘(약 16px, 추정 터치 영역 24~28px)이 촘촘히 붙어 있습니다. 특히 파괴적 동작인 `🗑 삭제`가 `♡ 0`과 `✏️ 수정` 사이에 끼어 있어 한 손 조작 중 잘못 누르기 쉽습니다.
- **개선**: 카드 상단에서는 `💬`, `♡ 0`, `✏️`만 남기고 각각 `min-h-11 min-w-11`(44×44px) 히트박스를 부여합니다. `🗑 삭제`는 카드 하단 우측 `…` 버튼(`06_item_more`)을 눌렀을 때 펼쳐지는 서랍의 우측 끝으로 옮깁니다.
- **코드 초안**:
```tsx
{/* 카드 우상단: 안전 동작 3개만 44px 터치 영역으로 배치 */}
<div className="flex items-center -mr-2 -mt-2">
  <button type="button" aria-label="댓글" className="min-h-11 min-w-11 flex items-center justify-center text-slate-400">
    <MessageCircle className="h-4 w-4" />
  </button>
  <button type="button" aria-label="좋아요" className="min-h-11 min-w-11 flex items-center justify-center gap-1 text-slate-500">
    <Heart className="h-4 w-4" /><span className="text-xs">{likes}</span>
  </button>
  <button type="button" aria-label="수정" className="min-h-11 min-w-11 flex items-center justify-center text-slate-500">
    <Pencil className="h-4 w-4" />
  </button>
</div>

{/* 06_item_more 확장 영역 안으로 삭제 이동 */}
{isMoreOpen && (
  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2">
    <div className="flex gap-2">{/* 사진, 바우처+ */}</div>
    <button type="button" className="min-h-10 rounded-xl px-3 text-xs font-medium text-red-600 hover:bg-red-50">
      삭제
    </button>
  </div>
)}
```
- **검증 방법**:
```js
document.querySelectorAll('[aria-label="댓글"], [aria-label="좋아요"], [aria-label="수정"]')
  .forEach(el => console.assert(el.getBoundingClientRect().height >= 44 && el.getBoundingClientRect().width >= 44));
```

---

### 4. [P0] `11_add_expense` — 통화 UI 3중 중복 제거, `autoFocus` 및 하단 `나누는 방식` 노출
- **문제**: 금액 영역에 ① `¥ JPY 현지 통화` 배지 ② 큰 2분할 카드(`¥ JPY` / `₩ KRW`) ③ `JPY ¥` 드롭다운까지 통화 UI가 3중으로 쌓여 세로 ~140px를 차지합니다. 이 때문에 `나누는 방식` 섹션이 하단 `저장하고 정산하기` 버튼 뒤로 잘리고, 시트 진입 시 어느 입력란에도 포커스가 없습니다.
- **개선**: 통화 배지+대형 카드 2개를 제거하고 **1줄 세그먼트 토글(`현지 통화` | `원화 ₩`) + 통화 `select`**로 압축해 ~80px를 절약합니다. 금액 입력란(또는 `항목명`)에 `autoFocus`를 넣고 `value`의 `0`은 `placeholder="0"`으로 바꿔 바로 숫자를 칠 수 있게 하며, 시트 스크롤 영역에 `pb-24`를 줍니다.
- **코드 초안**:
```tsx
<div className="max-h-[75dvh] overflow-y-auto px-4 pb-24 space-y-4">
  {/* 금액: 1줄 토글 + 자동 포커스 */}
  <div>
    <div className="mb-2 flex items-center justify-between">
      <label htmlFor="expense-amount" className="text-sm font-semibold">금액</label>
      <div className="inline-flex rounded-xl bg-slate-100 p-1">
        <button type="button" onClick={() => setMode('local')}
          className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${mode === 'local' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}>
          현지 통화 ({currency})
        </button>
        <button type="button" onClick={() => setMode('krw')}
          className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${mode === 'krw' ? 'bg-blue-600 text-white' : 'text-slate-600'}`}>
          원화 (₩)
        </button>
      </div>
    </div>
    <div className="flex gap-2">
      {mode === 'local' && (
        <select value={currency} onChange={e => setCurrency(e.target.value)} className="h-12 rounded-2xl border px-3 text-sm font-semibold">
          <option value="JPY">JPY ¥</option>
          {/* 기타 통화 */}
        </select>
      )}
      <input id="expense-amount" type="text" inputMode="decimal" autoFocus placeholder="0"
        value={amount} onChange={e => setAmount(e.target.value)}
        className="h-12 min-w-0 flex-1 rounded-2xl border px-4 text-right text-lg font-bold" />
    </div>
  </div>
  {/* 빠른 금액 칩 min-h-10 적용, 나누는 방식 영역까지 첫 화면 내 노출 */}
</div>
```
- **검증 방법**:
```js
document.activeElement === document.getElementById('expense-amount'); // true
```

---

### 5. [P1] `03_plan_top`·`14_overview` — `전체` vs `일괄` 혼동 정리 및 4일+ 스크롤 힌트
- **문제**: 의심 B와 달리 3일 일정에서는 5개 칩이 390px 안에 모두 들어가 `일괄`이 잘리지 않습니다. 그러나 `14_overview`를 보면 `전체(3일 한눈에)`가 검은색(활성)이면서 동시에 `일괄`도 파란 테두리로 강조돼 있고, 화면은 `일괄` 요약표가 떠 있어 두 버튼의 차이가 모호합니다. 또한 4일 이상 일정이면 우측 스크롤 가능 여부가 안 보입니다(추정).
- **개선**: `전체(3일 한눈에)`와 `일괄`을 **`전체 표` 하나로 통합**(또는 둘 중 하나만 활성 스타일 적용)해 혼동을 없애고, 컨테이너에 `overflow-x-auto` 시 우측 페이드 그라디언트를 얹습니다.
- **코드 초안**:
```tsx
<div className="relative">
  <div className="flex gap-2 overflow-x-auto px-4 pr-8 no-scrollbar">
    {/* '전체' + '일괄' 중복 제거 -> '전체 요약' 단일 탭 */}
    <button type="button" onClick={() => setDayFilter('overview')}
      className={`min-h-12 shrink-0 rounded-2xl px-4 py-2 text-center ${dayFilter === 'overview' ? 'bg-slate-900 text-white' : 'border bg-white text-slate-700'}`}>
      <div className="text-xs font-bold">전체 요약</div>
      <div className="text-[11px] opacity-75">{days.length}일 한눈에</div>
    </button>
    {days.map(/* Day 1..N */)}
  </div>
  <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-slate-50 to-transparent" />
</div>
```
- **검증 방법**:
```js
const activeTabs = [...document.querySelectorAll('[data-day-tab][aria-selected="true"]')];
activeTabs.length === 1; // true (동시 활성 방지)
```

---

### 6. [P1] `09_checklist`·`10_split` — 비일자 탭 상단 정리 + 준비물 입력창/`추가` 버튼 보강
- **문제**: `준비물`(`09`)과 `N빵 정산`(`10`)은 날짜별 필터가 아닌 일정 전체 기능인데도 `날씨·환율` 카드와 `Day 1~3` 바가 ~130px를 차지합니다. 또한 `09_checklist`에서 `[공통 v]` select가 입력란 폭을 좁혀 placeholder(`예) 여권, 상비약, 렌터카 예`)가 잘리고, 우측 `+` 버튼은 글자 없이 흐린 색이라 버튼 인지가 약합니다.
- **개선**: `activeTab === 'schedule'`일 때만 `날씨·환율`과 `Day` 바를 노출합니다. 준비물 입력란은 placeholder를 `예: 여권, 상비약`으로 줄여 잘림을 없애고, 우측 버튼을 `추가` 텍스트+아이콘(`min-h-11 px-3.5`)으로, 리스트 `🗑` 버튼은 `min-h-11 min-w-11`로 키웁니다.
- **코드 초안**:
```tsx
{activeTab === 'schedule' && (
  <>
    <WeatherRateBar />
    <DaySelectorBar />
  </>
)}

{/* 09_checklist 입력 줄 */}
<form className="flex items-center gap-2 px-4">
  <select className="h-11 max-w-[5.5rem] shrink-0 rounded-2xl border bg-white px-2.5 text-sm font-medium">
    <option>공통</option>
  </select>
  <input type="text" placeholder="예: 여권, 상비약"
    className="h-11 min-w-0 flex-1 rounded-2xl border bg-white px-3.5 text-sm" />
  <button type="submit" className="min-h-11 shrink-0 rounded-2xl bg-blue-600 px-3.5 text-sm font-semibold text-white">
    + 추가
  </button>
</form>
```
- **검증 방법**:
```js
const input = document.querySelector('input[placeholder*="여권"]');
input.scrollWidth <= input.clientWidth + 2; // placeholder 잘림 없음 확인
```

---

### 7. [P1] `15_share_sheet` — 초대 행동 우선 정렬·위험 버튼 분리·하단 토글 잘림 방지
- **문제**: 의심 G 검증 결과, `카톡·문자로 링크 보내기` 자체는 첫 화면에 보입니다. 다만 `닉네임 초대`가 맨 위에 있어 가장 쉬운 링크 공유를 누르기까지 시선이 분산되고, `링크 보내기`와 `링크 복사`가 별도 카드로 떨어져 있습니다. 또한 `초대 링크 다시 만들기`(기존 동행자 탈퇴)가 일반 버튼처럼 보이고, 맨 아래 `공개 링크 사용` 토글은 하단에 걸려 잘립니다.
- **개선**: ① `카톡·문자로 링크 보내기` + `링크 복사`를 최상단 카드에 나란히 배치 ② `내 코스를 공개 템플릿으로 발행하기`는 주 파란색에서 외곽선(`border-blue-200 text-blue-700`)으로 내려 주/부 행동 위계 정리 ③ `초대 링크 다시 만들기`는 빨간 텍스트/보조 버튼으로 분리 ④ 시트 내부 `pb-[calc(env(safe-area-inset-bottom)+2rem)]` 추가.
- **코드 초안**:
```tsx
<div className="max-h-[82dvh] overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] space-y-3">
  {/* 1순위: 링크로 초대 + 복사 통합 */}
  <div className="rounded-2xl border border-blue-100 bg-blue-50/40 p-4 space-y-2.5">
    <h3 className="text-sm font-bold">링크로 바로 초대</h3>
    <div className="flex gap-2">
      <button type="button" className="min-h-11 flex-1 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white">
        카톡·문자로 보내기
      </button>
      <button type="button" className="min-h-11 shrink-0 rounded-xl border border-blue-200 bg-white px-3.5 text-sm font-semibold text-blue-600">
        링크 복사
      </button>
    </div>
  </div>
  {/* 닉네임 초대, 멤버(초대 링크 다시 만들기는 text-red-600), 공개 템플릿(outline) 순 */}
</div>
```
- **검증 방법**:
```js
const sheet = document.querySelector('[role="dialog"]');
const lastToggle = sheet.querySelector('[role="switch"]');
sheet.scrollTo(0, sheet.scrollHeight);
lastToggle.getBoundingClientRect().bottom <= sheet.getBoundingClientRect().bottom - 8;
```

---

### 8. [P1] `07_add_place`·`08_add_memo` — `autoFocus`, 잘린 안내문 및 메모-지도 모순 해소
- **문제**: 두 시트 모두 열릴 때 입력란 포커스가 없어 한 번 더 탭해야 합니다. `07_add_place`의 `지도 링크 붙여넣기` 설명이 `...`으로 잘리고, `08_add_memo`는 상단에 "지도·주소 없이 시간과 내용만 적어요"라고 안내하면서 하단에 `지도에 위치도 함께 찍기 →` 버튼이 있어 상충합니다. 또한 키보드가 올라오면 `메모 추가` 버튼이 가려질 수 있습니다.
- **개선**: `07` 검색창과 `08` 메모창에 `autoFocus`를 넣고, `07` 링크 안내문은 `line-clamp`를 풀어 2줄로 보여줍니다. `08` 상단 안내문을 "간단한 할 일이나 시간 메모를 남겨요."로 다듬고 `메모 추가` 버튼을 `sticky bottom-0 bg-white pt-3`로 고정합니다.
- **코드 초안**:
```tsx
{/* 07_add_place */}
<input autoFocus placeholder="장소명이나 지역 검색 (예: 성수 카페)" className="h-12 w-full rounded-2xl border px-4 text-sm" />
<p className="text-xs leading-relaxed text-slate-500">
  네이버지도·카카오맵·구글맵 링크를 붙여넣으면 장소가 자동으로 들어가요.
</p>

{/* 08_add_memo */}
<textarea autoFocus rows={3} placeholder="무엇을 할지 적어 주세요"
  className="w-full scroll-mt-24 rounded-2xl border p-3.5 text-sm" />
<div className="sticky bottom-0 bg-white pt-3 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
  <button type="submit" className="min-h-12 w-full rounded-2xl bg-blue-600 text-base font-semibold text-white">
    메모 추가
  </button>
</div>
```
- **검증 방법**:
```js
['place-search-input', 'memo-textarea'].some(id => document.activeElement?.id === id); // 시트 오픈 직후 true
```

---

### 9. [P1] `01_home_top`·`18_settings` — 하단 스크롤 끝이 플로팅 버튼·탭바에 가려짐
- **문제**: `01_home_top` 맨 아래 회색 안내 문구(`일정은 자동 저장돼요...`)가 `+ 새 일정` FAB와 하단 탭바에 반쯤 가려졌고, `18_settings` 맨 아래 `화면`(`라이트/다크/시스템`) 카드가 반투명 하단 탭바 뒤로 겹쳐 보입니다.
- **개선**: 하단 탭바(`~64px`)만 있는 페이지(`18_settings`, `16_stash`, `17_explore`)는 `pb-[calc(env(safe-area-inset-bottom)+5.5rem)]`, FAB까지 있는 `01_home_top`은 `pb-[calc(env(safe-area-inset-bottom)+7.5rem)]`를 스크롤 루트에 적용합니다.
- **코드 초안**:
```tsx
{/* 01_home_top */}
<main className="pb-[calc(env(safe-area-inset-bottom)+7.5rem)]">...</main>

{/* 18_settings */}
<main className="pb-[calc(env(safe-area-inset-bottom)+5.5rem)]">...</main>
```
- **검증 방법**:
```js
window.scrollTo(0, document.body.scrollHeight);
const lastCard = document.querySelector('main > *:last-child');
lastCard.getBoundingClientRect().bottom <= document.querySelector('nav').getBoundingClientRect().top - 8;
```

---

### 10. [P1] `03_plan_top`·`06_item_more` — 스티키 헤더 아래 반잘림 및 소형 액션 칩 확대
- **문제**: `06_item_more`에서 스크롤 시 `Day 1~3` 바가 2행 헤더(`오사카 · 내 일정`) 아래로 반쯤 잘린 채 노출됩니다. 또한 `+ 항공편`, `+ 고정 정보`, `+ 새 투표`, 카드 내부 `플랜 B`, `지도`, `…`, `길찾기`, `사진`, `바우처+` 버튼 높이가 약 28~34px로 44px에 못 미칩니다.
- **개선**: 스티키 헤더 전체에 불투명 배경(`bg-white border-b border-slate-100`)을 적용하고 `Day` 바가 반쯤 걸치지 않도록 스크롤 경계를 정리합니다. 보조 액션 칩은 `min-h-10`~`min-h-11`(40~44px)로 키우고, `03_plan_top`에서 `+ 장소 추가` 하단 바가 스크롤 전에도 항상 보이게 고정합니다(현재 `04_timeline`에서만 노출되는 것은 스크롤 조건부 렌더로 추정).
- **코드 초안**:
```tsx
<header className="sticky top-0 z-30 border-b border-slate-100 bg-white">
  {/* 1행, 2행 */}
</header>

{/* 칩 공통 높이 확장 */}
<button type="button" className="min-h-10 inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 text-xs font-semibold text-blue-700">
  <RefreshCw className="h-3.5 w-3.5" /> 플랜 B
</button>
```
- **검증 방법**:
```js
document.querySelectorAll('[data-action-chip]')
  .forEach(el => console.assert(el.getBoundingClientRect().height >= 40));
```

---

### 11. [P1] `17_explore` — 과밀한 기간·예산 필터 칩(`~26px`) 및 카테고리 우측 잘림
- **문제**: 상단 5번째 카테고리 칩이 우측에서 잘려 스크롤 힌트가 없고, `기간`과 `예산` 줄의 칩 4~5개(`당일`, `1박 2일`, `10~30만원`, `30만원+`, `직접 입력`)가 390px 한 줄에 억지로 들어가 높이가 약 26~28px에 불과합니다. 20~60대 한 손 엄지 터치 시 옆 칩을 누르기 쉽습니다.
- **개선**: 상단 카테고리와 `기간`/`예산` 줄 모두 `overflow-x-auto no-scrollbar` 가로 스크롤을 허용하고 각 칩에 `min-h-10 shrink-0 px-3.5`(40px 이상)를 적용하며, 우측 끝에 연한 흰색 그라디언트 페이드를 둡니다.
- **코드 초안**:
```tsx
<div className="relative flex items-center gap-2">
  <span className="w-8 shrink-0 text-xs font-medium text-slate-500">예산</span>
  <div className="flex flex-1 gap-2 overflow-x-auto pr-6 no-scrollbar">
    {budgetOptions.map(opt => (
      <button key={opt.id} type="button" className="min-h-10 shrink-0 rounded-full px-3.5 text-xs font-medium whitespace-nowrap">
        {opt.label}
      </button>
    ))}
  </div>
  <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-slate-50 to-transparent" />
</div>
```
- **검증 방법**:
```js
document.querySelectorAll('[data-explore-chip]')
  .forEach(el => console.assert(el.getBoundingClientRect().height >= 40));
```

---

### 12. [P2] `16_stash`·`17_explore`·`18_settings` — 메인 탭 최상위 화면의 `<` 뒤로가기 제거
- **문제**: 하단 탭바(`내 일정`·`공동보관함`·`코스퍼가기`·`마이`)로 이동하는 최상위 화면 3곳 모두 좌상단에 `<` 버튼이 있어, 상세 화면(`03_plan_top`)과 뒤로가기 동작이 섞여 보입니다.
- **개선**: 하단 탭 최상위 경로에서는 `<` 버튼을 렌더링하지 않고 제목을 좌측 `px-4`에 정렬합니다(홈 카드 등 서브 경로로 진입했을 때만 `<` 표시).
- **코드 초안**:
```tsx
<div className="flex items-center gap-2 px-4 pt-3">
  {canGoBackFromSubRoute && (
    <button type="button" aria-label="뒤로" className="min-h-11 min-w-11 -ml-2 flex items-center justify-center">
      <ChevronLeft className="h-5 w-5" />
    </button>
  )}
  <h1 className="text-xl font-bold">{pageTitle}</h1>
</div>
```
- **검증 방법**:
```js
// 하단 탭 직접 전환 후 좌상단 뒤로 버튼 부재 확인
document.querySelector('header [aria-label="뒤로"]') === null;
```

---

### 13. [P2] `01_home_top` — 시작 가이드 배너 닫기 버튼 중복 정리
- **문제**: `모아플랜 3단계 시작 가이드` 우측에 `확인했어요`, `3단계 보기`, `X`가 좁은 간격으로 놓여 있습니다. `확인했어요`와 `X`는 모두 배너를 닫는 중복 버튼(추정)이라 어떤 걸 눌러야 할지 헷갈리고 `3단계 보기`를 잘못 누르기 쉽습니다.
- **개선**: `확인했어요` 텍스트 버튼을 빼고 `3단계 보기` 버튼(`min-h-10 px-3`)과 우측 끝 `X` 버튼(`min-h-11 min-w-11`, `aria-label="가이드 닫기"`) 2개만 둡니다.
- **코드 초안**:
```tsx
<div className="flex items-center justify-between gap-2 rounded-2xl bg-white p-4 shadow-sm">
  <span className="min-w-0 flex-1 text-sm font-bold">모아플랜 3단계 시작 가이드</span>
  <div className="flex items-center gap-1 shrink-0">
    <button type="button" className="min-h-10 rounded-full bg-blue-50 px-3 text-xs font-semibold text-blue-600">
      3단계 보기
    </button>
    <button type="button" aria-label="가이드 닫기" className="min-h-11 min-w-11 -mr-2 flex items-center justify-center text-slate-400">
      <X className="h-4 w-4" />
    </button>
  </div>
</div>
```
- **검증 방법**:
```js
const banner = [...document.querySelectorAll('div')].find(d => d.textContent.includes('3단계 시작 가이드'));
banner.querySelectorAll('button').length === 2;
```

---

## 4. 하지 말아야 할 것

1. **`04_timeline`의 `지도 조작` 잠금 버튼과 하단 고정 바 제거 금지**: 지도 위에서 손가락을 쓸 때 페이지 스크롤이 지도에 갇히지 않도록 막아주는 `지도 조작` 토글과, 하단 탭바 바로 위에 겹치지 않고 떠 있는 `+ 장소 추가 · 메모 · ⇅` 바는 이미 한 손 조작에 최적화되어 있습니다.
2. **`14_overview`의 `행을 누르면 그 날 타임라인으로 이동` 구조 축소 금지**: 3일 일정을 한눈에 보고 원하는 일정 행을 한 번만 눌러 해당 날 타임라인으로 점프하는 방식은 탭 수와 스크롤을 크게 줄여줍니다(`전체`와 `일괄` 버튼 구분만 통합하면 됩니다).
3. **`18_settings`의 `지금은 이 기기에만 저장돼요` 배너 축소·접기 금지**: 게스트 데이터 유실 위험과 `Google로 연결`·`나중에` 선택지가 60대도 한 번에 읽을 수 있는 짧은 문장과 명확한 버튼 대비로 잘 구성되어 있으므로 작게 접거나 숨기지 마세요.