모아플랜(v20 / 0.5.0) 390×844 실측 스크린샷 16장을 기반으로, 최초 사용자(신규 유저)가 **일정 만들기 → 장소 채우기 → 준비물 → 정산 → 사진 → 공유까지 마찰 없이 끊김 없이 완주(End-to-End)**할 수 있도록 설계한 2차 업그레이드 마스터플랜입니다.

---

### 0) 한눈 요약 표

| 우선순위 | 항목 | 문제 (스크린샷/실측 수치) | 해결책 | 탭/단계 변화 | 난이도 |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **1** | **연속 장소 추가 모드** | 저장 시 시트 닫힘, 다음 장소 넣으려면 다시 3탭 필요 (8곳 추가 시 32탭) | '저장하고 다음 장소 추가' 토글형 버튼 도입 | 8곳 추가: 32탭 → 11탭 | **중** |
| **2** | **장소 시간 입력 레이아웃** | '시간 미정으로 두기' 링크가 입력칸 하단 테두리와 겹쳐 터치 불가 (스크린샷 #15 버그) | `mt-1` 마진 및 flex 수직 정렬 정비로 터치 영역 확보 | 버그 수정 (터치 100%) | **하** |
| **3** | **스마트 일정 1-Tap 생성** | 홈 화면 7탭 + 타이핑 강제, 기본 날짜가 언제인지 모름 | 홈 히어로에 '다음 주말 데이트 1초 생성' 퀵칩 배치 | 7탭 → 1탭 | **중** |
| **4** | **빈 일정 액션 가이드 업그레이드** | 장소 0곳일 때 AI 코스/인기 코스 퍼오기로 바로 연결되는 길 부재 | 빈 상태 화면에 'AI로 채우기' / '인기 코스 퍼오기' 카드 추가 | 2단계 우회 → 1초 진입 | **하** |
| **5** | **준비물 스마트 템플릿 묶음** | 0/0 상태에서 '여권, 상비약…' 수동 타이핑 강제 | '여행 필수품 5종', '데이트 꿀템 3종' 원터치 추가 칩 제공 | 타이핑 5번 → 1탭 추가 | **하** |
| **6** | **정산 탭 하단 액션바 고정** | 지출 0건일 때 하단 '+ 지출 추가' 버튼이 뷰포트 하단 y≈1330에 걸려 스크롤 필요 | 하단 FAB 또는 Sticky Footer로 '지출 추가' 항상 노출 | 스크롤 필요 → 즉시 터치 | **하** |
| **7** | **코스 퍼가기 필터 접기 (Accordion)** | 필터 3줄(칩 15개)이 첫 코스 카드를 700px 아래로 밀어냄 | 필터를 아코디언(접기/펼치기)으로 기본 접고 검색창 위주로 개편 | 첫 카드 노출 위치: 700px → 240px | **중** |

---

### 1) 항목별 상세 설계 (문제·해결·적용·코드·마이크로카피·안전장치)

#### 1. 연속 장소 추가 모드 (Continuous Add Mode)
* **문제:** 장소 1곳을 저장하면 시트가 닫히며 타임라인으로 복귀 (#16). 8개 장소를 넣으려면 `+장소 추가` → 검색 → 선택 → 저장을 8번 반복 (총 32탭 이상 마찰).
* **해결책:** 장소 입력 시트 하단에 **[이 장소 추가하고 다음 계속 🔍]** 주 버튼과 **[완료 닫기]** 보조 버튼을 분리 배치.
* **적용 위치:** `src/components/place/PlaceFormSheet.tsx` (장소 정보 입력 시트)
* **UI 구조:** 390px 기준 하단 액션 영역에 Flex row 구성. 주 버튼 높이 52px (터치 영역 확보), 보조 버튼 44px.

```tsx
// src/components/place/PlaceFormSheet.tsx
import React, { useState } from 'react';

interface PlaceFormSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (place: PlaceData, continueAdding: boolean) => void;
}

export const PlaceFormSheet: React.FC<PlaceFormSheetProps> = ({ onClose, onSave }) => {
  const [continueMode, setContinueMode] = useState(true);

  const handleSaveClick = (keepAdding: boolean) => {
    // 저장 로직 실행 후
    onSave(currentPlaceData, keepAdding);
    if (!keepAdding) {
      onClose();
    } else {
      // 폼 초기화 및 토스트 노출 ("장소를 추가했어요. 다음 장소를 검색하세요")
      resetForm();
    }
  };

  return (
    <div className="flex flex-col gap-3 pt-4 border-t border-slate-100">
      <div className="flex items-center justify-between px-1">
        <label className="text-xs text-slate-500 font-medium">
          {tr('연속으로 장소 추가하기', 'Add multiple places continuously')}
        </label>
        <input 
          type="checkbox" 
          checked={continueMode} 
          onChange={(e) => setContinueMode(e.target.checked)}
          className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
          data-testid="place-continue-toggle"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => handleSaveClick(false)}
          className="flex-1 h-12 bg-slate-100 text-slate-700 font-semibold rounded-2xl active:scale-98 transition"
        >
          {tr('저장 후 닫기', 'Save & Close')}
        </button>
        <button
          type="button"
          onClick={() => handleSaveClick(true)}
          className="flex-[2] h-12 bg-blue-600 text-white font-semibold rounded-2xl shadow-lg shadow-blue-500/25 active:scale-98 transition"
          data-testid="place-save-continue-btn"
        >
          {tr('저장하고 다음 장소 추가 ➕', 'Save & Add Next ➕')}
        </button>
      </div>
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"저장하고 다음 장소 추가 ➕"` / 영어: `"Save & Add Next ➕"`
* **회귀 위험 및 안전장치:** 기존 `onSave` 콜백 시그니처가 단일 인자(`place`)만 받을 경우를 대비해 `onSave(place, continueAdding = false)` 형태로 오버로딩 지원. `data-testid="place-save-continue-btn"` 유지.

---

#### 2. 장소 시간 입력 레이아웃 버그 수정 (Time Unset Overlap)
* **문제:** 스크린샷 #15에서 시간 입력칸 내부의 `'시간 미정으로 두기'` 링크가 인풋 보더 영역과 겹쳐 터치가 불가능한 실측 버그.
* **해결책:** 시간 입력 필드와 미정 링크 사이의 간격(`gap-1.5`)을 확보하고 레이아웃 흐름을 수직 블록으로 분리.
* **적용 위치:** `src/components/place/PlaceTimeInputSection.tsx`
* **UI 구조:** `flex flex-col gap-1.5` 적용, 타겟 링크 패딩을 위아래 8px 이상 주어 터치 영역 44px 충족.

```tsx
// src/components/place/PlaceTimeInputSection.tsx
export const PlaceTimeInputSection = ({ time, onChangeTime, onUnset }) => {
  return (
    <div className="flex flex-col gap-1.5 w-full" data-testid="place-time-section">
      <label className="text-xs font-medium text-slate-600">
        {tr('시간 (선택)', 'Time (Optional)')}
      </label>
      <div className="relative flex items-center">
        <input
          type="time"
          value={time}
          onChange={(e) => onChangeTime(e.target.value)}
          className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-white text-slate-900 text-base focus:border-blue-500 focus:outline-none"
          data-testid="place-time"
        />
      </div>
      <button
        type="button"
        onClick={onUnset}
        className="self-start py-1 px-1 text-xs text-blue-600 underline underline-offset-2 hover:text-blue-800 active:opacity-70 transition min-h-[32px] flex items-center"
        data-testid="place-time-unset"
      >
        {tr('시간 미정으로 두기', 'Leave time unset')}
      </button>
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"시간 미정으로 두기"` / 영어: `"Leave time unset"`
* **회귀 위험 및 안전장치:** `data-testid="place-time-unset"`, `data-testid="place-time"` 필수 유지.

---

#### 3. 스마트 일정 1-Tap 생성 (Smart Quick Plan)
* **문제:** 홈 화면에서 일정을 만드려면 FAB → 방식 선택 → 직접 만들기 → 제목/날짜 입력 등 최소 7탭 소요.
* **해결책:** 홈 화면 히어로 카드 영역 하단에 **[✨ 이번 주말 성수동 데이트 1초 생성]** 퀵칩을 배치해 단 1탭으로 기본 템플릿 일정이 생성되도록 개선.
* **적용 위치:** `src/components/home/HomeHero.tsx`
* **UI 구조:** 높이 44px pill 칩, 그라데이션 배경으로 시각적 주목도 극대화.

```tsx
// src/components/home/HomeHeroQuickCreate.tsx
export const HomeHeroQuickCreate = ({ onCreateQuickPlan }) => {
  return (
    <div className="px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl text-white shadow-md mb-4" data-testid="home-hero-quick">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-blue-100 font-medium">{tr('주말 데이트 고민중이신가요?', 'Planning a weekend date?')}</p>
          <h4 className="text-sm font-bold mt-0.5">{tr('성수동 핫플 코스 1초 만에 만들기', 'Create Seongsu hotple course in 1s')}</h4>
        </div>
        <button
          onClick={() => onCreateQuickPlan({ title: '성수동 실내 데이트 코스', type: '일상', days: 1 })}
          className="px-3.5 py-2 bg-white text-blue-600 text-xs font-bold rounded-xl shadow active:scale-95 transition"
          data-testid="home-quick-ai"
        >
          {tr('1초 생성 ✨', 'Create 1-Tap ✨')}
        </button>
      </div>
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"성수동 핫플 코스 1초 만에 만들기"` / 영어: `"Create Seongsu hotple course in 1s"`
* **회귀 위험 및 안전장치:** 기존 `home-quick-ai` 테스트 ID 보존. 생성 즉시 토스트와 함께 해당 일정 상세 화면으로 이동.

---

#### 4. 빈 일정 액션 가이드 업그레이드 (Empty State Accelerator)
* **문제:** 장소 0곳일 때 (#04) 단순 안내문구만 있어 사용자가 직접 검색해서 채우거나 막막해 함.
* **해결책:** 빈 일정 영역 내부에 **[🤖 AI 코스로 순식간에 채우기]**, **[🗺️ 인기 코스에서 퍼오기]** 버튼을 직접 노출.
* **적용 위치:** `src/components/plan/EmptyTimelineView.tsx`
* **UI 구조:** 중앙 집중형 웰컴 카드 내부에 2개 액션 버튼 수직 배치 (각 높이 44px).

```tsx
// src/components/plan/EmptyTimelineView.tsx
export const EmptyTimelineView = ({ onOpenAiGen, onOpenExplore }) => {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center bg-slate-50 rounded-3xl border border-dashed border-slate-200 my-6" data-testid="home-empty">
      <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center text-2xl mb-3">
        📍
      </div>
      <h3 className="text-base font-bold text-slate-800 mb-1">
        {tr('이 날은 아직 일정이 없어요', 'No plans for this day yet')}
      </h3>
      <p className="text-xs text-slate-500 mb-6 max-w-[240px]">
        {tr('직접 장소를 추가하거나 AI·인기 코스로 한 번에 채워보세요.', 'Add places directly or fill instantly with AI & popular courses.')}
      </p>
      
      <div className="flex flex-col gap-2.5 w-full max-w-[280px]">
        <button
          onClick={onOpenAiGen}
          className="w-full h-11 bg-blue-600 text-white text-xs font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 active:scale-98 transition"
        >
          <span>✨</span> {tr('AI 10초 코스로 자동 채우기', 'Fill with AI 10s Course')}
        </button>
        <button
          onClick={onOpenExplore}
          className="w-full h-11 bg-white text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 active:scale-98 transition"
        >
          <span>🌐</span> {tr('인기 공개 코스 퍼오기', 'Import Public Course')}
        </button>
      </div>
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"AI 10초 코스로 자동 채우기"` / 영어: `"Fill with AI 10s Course"`
* **회귀 위험 및 안전장치:** `data-testid="home-empty"` 유지. 기존 `timeline-add-place` 버튼은 하단 고정바로 유지하여 사용자 선택권 보장.

---

#### 5. 준비물 스마트 템플릿 묶음 (Checklist Quick Bundles)
* **문제:** 준비물 탭이 0/0 빈 상태일 때 여권, 상비약 등을 일일이 타이핑해야 함 (#07).
* **해결책:** 상단 입력창 아래에 **[+ 여행 필수품 묶음 추가]**, **[+ 데이트 준비물 추가]** 원터치 칩 제공.
* **적용 위치:** `src/components/plan/ChecklistTab.tsx`
* **UI 구조:** 가로 스크롤 가능한 칩 컨테이너 (`overflow-x-auto flex gap-2`).

```tsx
// src/components/plan/ChecklistTab.tsx
const PACKS = [
  { id: 'travel', label: '✈️ 해외여행 필수 5종', items: ['여권', '보조배터리', '상비약', '돼지코 어댑터', '환전 현금'] },
  { id: 'date', label: '☕ 성수 데이트 꿀템', items: ['우산', '보조배터리', '카페 예약 확인증', '물티슈'] },
];

export const ChecklistQuickBundles = ({ onAddBatch }) => {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 mb-3 no-scrollbar" data-testid="offline-pack-strip">
      {PACKS.map(pack => (
        <button
          key={pack.id}
          onClick={() => onAddBatch(pack.items)}
          className="flex-shrink-0 px-3.5 py-2 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-100 active:scale-95 transition flex items-center gap-1.5"
        >
          <span>{pack.label}</span>
          <span className="text-[10px] bg-blue-200 text-blue-800 px-1.5 py-0.5 rounded-full">추가</span>
        </button>
      ))}
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"✈️ 해외여행 필수 5종 추가"` / 영어: `"✈️ Add Essential Travel Pack"`
* **회귀 위험 및 안전장치:** `data-testid="offline-pack-strip"` 보존. 중복 아이템 자동 필터링 로직 포함.

---

#### 6. 정산 탭 하단 액션바 고정 (Sticky Split Actions)
* **문제:** 지출 0건 상태일 때 하단 '+ 지출 추가' 버튼이 화면 아래로 밀려나 스크롤해야만 보임 (#08).
* **해결책:** N빵 정산 탭 하단에 항상 떠 있는 Floating Action Bar(혹은 Sticky Footer)를 배치해 언제든 지출 추가 가능.
* **적용 위치:** `src/components/plan/SplitTab.tsx`
* **UI 구조:** `sticky bottom-16 left-0 right-0 p-4 bg-gradient-to-t from-slate-50 via-slate-50/90 to-transparent z-10`.

```tsx
// src/components/plan/SplitTab.tsx
export const SplitStickyFooter = ({ onOpenAddExpense, onOpenScan }) => {
  return (
    <div className="sticky bottom-16 left-0 right-0 pt-4 pb-2 px-4 bg-slate-50/95 backdrop-blur border-t border-slate-100 flex gap-3 z-20">
      <button
        onClick={onOpenScan}
        className="flex-1 h-12 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-2xl flex items-center justify-center gap-2 shadow-sm active:scale-98 transition"
      >
        <span>📷</span> {tr('영수증 1초 스캔', 'Scan Receipt')}
      </button>
      <button
        onClick={onOpenAddExpense}
        className="flex-[1.5] h-12 bg-blue-600 text-white text-xs font-bold rounded-2xl shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 active:scale-98 transition"
      >
        <span>+</span> {tr('지출 추가', 'Add Expense')}
      </button>
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"지출 추가"` / 영어: `"Add Expense"`
* **회귀 위험 및 안전장치:** 기존 자동 검증 테스트가 클릭하는 `"지출 추가"` 버튼 텍스트와 정확히 일치하도록 유지.

---

#### 7. 코스 퍼가기 필터 아코디언 접기 (Explore Filter Accordion)
* **문제:** 코스 퍼가기 화면(#11)에서 3줄짜리 필터(카테고리 7개 + 기간 4개 + 예산 4개)가 첫 코스 카드를 700px 아래로 밀어냄.
* **해결책:** 기본 상태에서는 필터를 접어두고(검색바와 인기 태그 3개만 노출), **[⚙️ 상세 필터 열기]** 버튼을 누를 때만 확장되도록 아코디언 구조 도입.
* **적용 위치:** `src/components/explore/ExploreScreen.tsx`
* **UI 구조:** 접힘 상태 높이 ~120px, 펼침 상태 ~300px.

```tsx
// src/components/explore/ExploreScreen.tsx
export const ExploreFilterSection = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="bg-white px-4 py-3 border-b border-slate-100" data-testid="explore-search">
      {/* 항상 보이는 검색바 */}
      <div className="relative mb-2">
        <input 
          type="text" 
          placeholder={tr('제목·지역·태그 검색 (예: 부산, 카페)', 'Search title, region, tag')}
          className="w-full h-11 pl-10 pr-4 bg-slate-50 rounded-xl text-xs border border-slate-200 focus:outline-none"
        />
        <span className="absolute left-3.5 top-3 text-slate-400">🔍</span>
      </div>
      
      {/* 필터 토글 버튼 */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          <span className="px-3 py-1 bg-blue-600 text-white text-[11px] font-semibold rounded-full" data-testid="explore-category-all">전체</span>
          <span className="px-3 py-1 bg-slate-100 text-slate-600 text-[11px] font-medium rounded-full" data-testid="explore-category-domestic">국내여행</span>
          <span className="px-3 py-1 bg-slate-100 text-slate-600 text-[11px] font-medium rounded-full" data-testid="explore-category-date">데이트</span>
        </div>
        <button 
          onClick={() => setIsOpen(!isOpen)}
          className="text-xs text-blue-600 font-semibold px-2 py-1 flex items-center gap-1 shrink-0"
        >
          {isOpen ? tr('필터 접기 🔼', 'Hide Filters 🔼') : tr('상세 필터 🔽', 'Filters 🔽')}
        </button>
      </div>

      {/* 펼쳐지는 상세 필터 */}
      {isOpen && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2.5 animate-fadeIn" data-testid="quick-chips">
          {/* 기간 / 예산 칩들 */}
          <div className="flex gap-1.5 flex-wrap">
            <span className="text-[11px] text-slate-400 font-medium py-1">기간:</span>
            <button className="px-2.5 py-1 bg-blue-50 text-blue-600 text-[11px] rounded-lg font-medium">전체</button>
            <button className="px-2.5 py-1 bg-slate-50 text-slate-600 text-[11px] rounded-lg">당일</button>
            <button className="px-2.5 py-1 bg-slate-50 text-slate-600 text-[11px] rounded-lg">1박 2일</button>
          </div>
        </div>
      )}
    </div>
  );
};
```
* **마이크로카피:** 한국어: `"상세 필터 🔽"` / 영어: `"Filters 🔽"`
* **회귀 위험 및 안전장치:** `data-testid="explore-search"`, `data-testid="explore-category-*"` 유지.

---

### 2) 화면별 새 빈 상태 문구 표

| 화면 | 기존 빈 상태 문구 | 업그레이드된 친화적 빈 상태 문구 (한/영) |
| :--- | :--- | :--- |
| **홈 (#01)** | 다가오는 일정 2개 · 전체 2개 | **"오늘도 가볍게 모아볼까요?"** / *"Ready to plan light today?"* |
| **빈 일정 (#04)** | 이 날은 아직 일정이 없어요. 장소를 추가하면 타임라인이 만들어져요. | **"이 날은 아직 비어있어요. AI나 인기 코스로 1초 만에 채워보세요!"** / *"This day is empty. Fill it instantly with AI or popular courses!"* |
| **준비물 (#07)** | 챙길 것을 적어 두면 여행이 편해요. (0/0) | **"준비물이 고민이라면 필수 묶음을 눌러 한 번에 담아보세요!"** / *"Tap quick packs to add essentials instantly!"* |
| **N빵 정산 (#08)** | 지출을 추가하면 누가 누구에게 얼마 보낼지 계산해 드려요. | **"함께 쓴 돈을 기록하고 최소 이체로 간편하게 정산하세요."** / *"Record shared expenses and settle up with minimal transfers."* |
| **포토북 (#09)** | 아직 올라온 사진이 없어요. 무료로 일정당 30장까지 올릴 수 있어요. | **"장소별·시간별로 자동 정리되는 추억 앨범을 시작해보세요!"** / *"Start your memory album, auto-sorted by place & time!"* |
| **보관함 (#10)** | 아직 담은 장소가 없어요. 지도에서 핀을 찍거나 링크로 담을 수 있어요. | **"릴스나 맛집 블로그 링크를 붙여넣어 나만의 보관함을 채워보세요."** / *"Paste Reels or blog links to build your stash."* |
| **코스 퍼가기 (#11)** | 코스 12개 · 인기순 | **"검증된 인기 코스를 내 일정으로 1초 만에 복사해 가세요."** / *"Copy verified popular courses to your plan in 1s."* |

---

### 3) 8개 여정별 끊김 분석 및 다음 버전(v21) 백로그

1. **설치 직후 홈 진입:** 
   * *남는 끊김:* 게스트 경고 배너가 상단에 커서 첫 일정보다 아래로 시선 분산.
   * *v21 백로그:* 게스트 배너를 컴팩트한 인라인 토스트 배너로 슬림화.
2. **일정 생성:** 
   * *남는 끊김:* 날짜 기본값이 사용자가 인지하기 어려운 다다음주 토요일로 설정됨.
   * *v21 백로그:* 일정 생성 시점에 '이번 주 토요일 (12/5)' 등 상대 날짜를 명시적으로 표시.
3. **장소 채우기:** 
   * *남는 끊김:* 지도 검색 결과에서 카테고리(식당/카페)를 사용자가 직접 또 눌러야 함.
   * *v21 백로그:* 카카오/네이버 API 태그를 받아와 자동 매핑.
4. **준비물 체크:** 
   * *남는 끊김:* 공동 준비물과 개인 준비물 권한 위계가 복잡함.
   * *v21 백로그:* 토글 스위치 형태의 직관적인 담당자 지정 UI 개편.
5. **N빵 정산:** 
   * *남는 끊김:* 참여자 닉네임이 시스템 기본값(`감사77044`)으로 설정되어 누군지 모름.
   * *v21 백로그:* 첫 진입 시 '내 닉네임 설정하기' 팝업 유도.
6. **사진 업로드:** 
   * *남는 끊김:* WebP 자동 압축 안내가 초록 히어로 카드에 갇혀 잘 읽히지 않음.
   * *v21 백로그:* 이미지 업로드 시 실시간 압축률 프로그레스 바 제공.
7. **일정 공유:** 
   * *남는 끊김:* 링크 복사 후 상대방이 볼 때 권한 설정 안내 부재.
   * *v21 백로그:* 공유 시 '읽기 전용 / 편집 가능' 원터치 선택 모달 추가.
8. **앱 재실행:** 
   * *남는 끊김:* 로컬스토리지 동기화 중 미세한 깜빡임 발생.
   * *v21 백로그:* 스켈레톤 UI 고도화 및 오프라인 상태 배너 직관화.

---

### 4) 회귀 위험 체크리스트 (Regression Checklist)

* [ ] `home-hero`, `home-quick-ai`, `home-quick-stash`, `home-empty` 테스트 ID가 기존 돔 구조와 일치하는가?
* [ ] `plan-subtab-timeline|checklist|split|photobook` 탭 전환 네비게이션이 오작동 없이 즉시 반응하는가?
* [ ] `place-time`, `place-time-unset`, `place-time-toggle` 요소들이 터치 영역 44px 이상을 만족하며 정상 작동하는가?
* [ ] 기존 자동 테스트 시나리오가 클릭하는 `"지출 추가"`, `"공유"`, `"이 장소 추가"` 버튼의 텍스트와 이벤트 핸들러가 온전한가?
* [ ] 오프라인/게스트 상태에서 로컬 데이터 저장 및 복원이 에러 없이 수행되는가?