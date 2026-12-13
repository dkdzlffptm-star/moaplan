너는 모아플랜(MoaPlan) 모바일 웹앱(React+TS, Supabase, 390×844 PWA)의 까다로운 QA 리뷰어다.
이번 v23.30 회차에서 4가지를 고쳤다. 아래 코드와 스크린샷을 보고 (1) 실제 결함·회귀, (2) 놓친 UX 문제, (3) 오탐(문제 아님)을 구분해 달라.
한국어로, 항목마다 근거(코드 줄/화면)를 붙여라. 추측은 '추측'이라고 표시하라.

## 이번 변경
1) 지출 카드 환율 스냅샷 투명화
   - 외부 평가 지적: 오사카 시드 지출 "구로몬 시장 간식 ¥8,000 → 75,200원"(당시 9.40원)인데, 상단 환율 칩은 `¥100 = 822원`이라 사용자가 계산 착오로 오해한다.
   - 수정: 시드 지출에 original_amount/original_currency/applied_rate를 넣고, 카드에 `8,000 JPY · 작성 시점 환율 ¥100 = 940원`, 지금 환율과 2% 이상 차이날 때만 `지금 ¥100 = 822원 · 기록한 날 환율로 계산` 한 줄 추가. 환율 표기는 상단 칩과 같은 100단위 규칙(ratePairLabel).
2) 사진 라이트박스 터치 스와이프: touchstart/touchend로 dx 40px 이상 + |dx| ≥ |dy|×1.4 일 때 이전/다음(감싸기), 스와이프 직후 450ms 안의 click(닫기)은 무시.
3) 구간 거리: `직선 약 450m · 걸어서 약 7분` → `직선 약 450m · 도심 도보 약 7~8분` (도심 골목·횡단보도 기준 + 범위). 1.5km 이상은 그대로.
4) PWA safe-area: `safe-bottom`(env(safe-area-inset-bottom)+10px)과 `pb-3` 같은 유틸리티를 한 className에 같이 쓰면 유틸리티가 이겨 inset이 사라진다 → 라이트박스 푸터/로그인 푸터를 `pb-[calc(env(safe-area-inset-bottom,0px)+12px)]`로, 푸터 없는 시트 콘텐츠를 `pb-[calc(env(safe-area-inset-bottom,0px)+20px)]`로.

## 코드 (diff)
```diff
```
추가로 거리 라벨 본문(geo.ts)과 ratePairLabel(exchangeRates.ts), 시드(samples.ts)는 위 diff에 포함돼 있다.

## 스크린샷 (390×844 데모)
- 01: 타임라인 — 호텔과 구로몬 사이 `직선 약 450m · 도심 도보 약 7~8분`
- 02: N빵 정산 — 구로몬 시장 간식 카드의 두 줄 환율 안내
- 03: 라이트박스 2번째 사진 — 상단 `2 / 2` + `옆으로 밀어 넘기기`

## 검토 요청
- 스와이프 구현에서: 이미지 위에서 스와이프할 때 이벤트가 stage로 버블링되는지, 세로 스크롤과의 충돌, 핀치/더블탭, 사진 1장일 때, 스와이프 후 450ms 안에 사용자가 정말 닫으려고 탭했을 때의 불편.
- `pb-[calc(env(...))]`가 Tailwind 임의값으로 실제 CSS로 나가는지, Sheet 푸터가 있을 때 double padding이 없는지.
- 환율 문구: 100단위 규칙이 USD·VND·CNY(1단위 190원) 등에서 오해를 만들지 않는지, 2% 문턱이 적절한지, 두 줄이 좁은 화면에서 넘치지 않는지.
- 도심 도보 범위 계산: 0.12~1.5km 전 구간에서 값이 말이 되는지(예: 150m 2~3분, 1.4km 21~25분), EN 문구.
- 그 밖에 이 4가지 변경으로 생길 수 있는 회귀(백업/복원, 공유 스냅샷, CSV 리포트, i18n, 테스트 계약).
diff --git a/src/components/LoginScreen.tsx b/src/components/LoginScreen.tsx
index 3a71d25..05ad407 100644
--- a/src/components/LoginScreen.tsx
+++ b/src/components/LoginScreen.tsx
@@ -251,7 +251,8 @@ export function LoginScreen({ onLogin }: { onLogin: (user: AppUser) => void }) {
           )}
         </div>
 
-        <div className="safe-bottom relative pb-3 text-center">
+        {/* safe-bottom 의 inset 이 pb-3 에 덮이지 않게 한 클래스로 계산한다(v23.30). */}
+        <div className="relative pb-[calc(env(safe-area-inset-bottom,0px)+12px)] text-center">
           <p className="text-[11px] leading-relaxed text-ink-soft">
             {t('login.agreePrefix')}{' '}
             <button type="button" className="underline underline-offset-2" onClick={() => setLegal('terms')}>
diff --git a/src/components/plan/PlanScreen.tsx b/src/components/plan/PlanScreen.tsx
index 0edd3da..1a9fa0f 100644
--- a/src/components/plan/PlanScreen.tsx
+++ b/src/components/plan/PlanScreen.tsx
@@ -1,4 +1,4 @@
-import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
+import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent as ReactTouchEvent } from 'react';
 import {
   AlertTriangle,
   AtSign,
@@ -280,6 +280,10 @@ export function PlanScreen({
   const [photoArchiveOpen, setPhotoArchiveOpen] = useState(false);
   /** 보관함에서 고른 사진(정렬된 목록의 위치) — 원본 비율로 크게 본다(v23.28). */
   const [photoView, setPhotoView] = useState<number | null>(null);
+  /** 라이트박스 터치 스와이프 — 손가락 시작점과 끝점(v23.30). */
+  const photoSwipeStart = useRef<{ x: number; y: number } | null>(null);
+  /** 스와이프 직후 뒤따라오는 click(닫기)을 삼키는 시각 (ms). */
+  const photoSwipedAt = useRef(0);
   const [editOpen, setEditOpen] = useState(false);
   const [deleteOpen, setDeleteOpen] = useState(false);
   const [leaveOpen, setLeaveOpen] = useState(false);
@@ -787,6 +791,32 @@ export function PlanScreen({
     };
   }, [photoOpen, archivePhotos.length]);
 
+  /**
+   * 라이트박스 터치 스와이프(v23.30) — 모바일에서 옆으로 밀어 이전/다음 사진을 본다.
+   * 세로로 쓸어내리거나 탭한 것은 닫기로 남기고, 가로로 40px 넘게 밀었을 때만 넘긴다.
+   */
+  const onLightboxTouchStart = (event: ReactTouchEvent<HTMLDivElement>) => {
+    const touch = event.touches[0];
+    if (!touch) return;
+    photoSwipeStart.current = { x: touch.clientX, y: touch.clientY };
+  };
+  const onLightboxTouchEnd = (event: ReactTouchEvent<HTMLDivElement>) => {
+    const start = photoSwipeStart.current;
+    photoSwipeStart.current = null;
+    const touch = event.changedTouches[0];
+    if (!start || !touch || archivePhotos.length < 2) return;
+    const dx = touch.clientX - start.x;
+    const dy = touch.clientY - start.y;
+    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
+    /* 스와이프 뒤에 브라우저가 보내는 click 이 컨테이너의 '닫기'에 닿지 않게 시각을 남긴다. */
+    photoSwipedAt.current = Date.now();
+    setPhotoView((v) => (v == null ? v : dx > 0 ? (v - 1 + archivePhotos.length) % archivePhotos.length : (v + 1) % archivePhotos.length));
+  };
+  const onLightboxBackdropClick = () => {
+    if (Date.now() - photoSwipedAt.current < 450) return;
+    setPhotoView(null);
+  };
+
   const patchPlan = async (patch: PlanPatch) => {
     if (!plan) return;
     try {
@@ -2246,9 +2276,16 @@ export function PlanScreen({
           data-testid="photo-lightbox"
         >
           <div className="safe-top flex items-center justify-between px-2 py-2">
-            <span className="pl-2 text-[12px] font-bold text-white/80" data-testid="photo-lightbox-count">
-              {photoView + 1} / {archivePhotos.length}
-            </span>
+            <div className="pl-2">
+              <span className="text-[12px] font-bold text-white/80" data-testid="photo-lightbox-count">
+                {photoView + 1} / {archivePhotos.length}
+              </span>
+              {archivePhotos.length > 1 && (
+                <p className="text-[10px] font-semibold leading-tight text-white/45" data-testid="photo-lightbox-hint">
+                  {tr('옆으로 밀어 넘기기', 'Swipe to browse')}
+                </p>
+              )}
+            </div>
             <button
               type="button"
               onClick={() => setPhotoView(null)}
@@ -2259,7 +2296,13 @@ export function PlanScreen({
               <X size={22} />
             </button>
           </div>
-          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2" onClick={() => setPhotoView(null)}>
+          <div
+            className="relative flex min-h-0 flex-1 items-center justify-center px-2"
+            onClick={onLightboxBackdropClick}
+            onTouchStart={onLightboxTouchStart}
+            onTouchEnd={onLightboxTouchEnd}
+            data-testid="photo-lightbox-stage"
+          >
             <img
               src={archivePhotos[photoView].data_url}
               alt={archivePhotos[photoView].caption || archivePhotos[photoView].place_name}
@@ -2296,7 +2339,7 @@ export function PlanScreen({
               </>
             )}
           </div>
-          <div className="safe-bottom px-4 pb-3 pt-2 text-white">
+          <div className="px-4 pb-[calc(env(safe-area-inset-bottom,0px)+12px)] pt-2 text-white">
             <p className="line-clamp-3 text-[13px] font-semibold leading-snug" data-testid="photo-lightbox-caption">
               {archivePhotos[photoView].caption || archivePhotos[photoView].place_name}
             </p>
diff --git a/src/components/plan/SplitTab.tsx b/src/components/plan/SplitTab.tsx
index 4ee1b21..1f5b41b 100644
--- a/src/components/plan/SplitTab.tsx
+++ b/src/components/plan/SplitTab.tsx
@@ -5,7 +5,7 @@ import { useToast } from '../ui/Toast';
 import { Sheet } from '../ui/Sheet';
 import { Modal } from '../ui/Modal';
 import { settleExpenses, validateExactSplit } from '../../lib/settlement';
-import { formatRate, getRate } from '../../lib/exchangeRates';
+import { getRate, ratePairLabel } from '../../lib/exchangeRates';
 import { usePlanRate } from '../../lib/useLiveRates';
 import { GROUP_MIN, transferKey } from '../../lib/group';
 import { EXPENSE_CATEGORY_META, CURRENCY_RATES } from '../../types';
@@ -674,6 +674,13 @@ export function SplitTab({ plan, onPlanChanged, onOpenPaywall }: { plan: Plan; o
         )}
         {expenses.map((exp) => {
           const payer = members.find((m) => m.id === exp.payer_id);
+          /* 환율 스냅샷 안내(v23.30) — 시드 지출(¥8,000 → 75,200원)이 지금 환율(¥100 = 822원)로
+             나눠 계산한 값과 달라 보이던 문제. '작성 시점' 환율을 칩과 같은 100단위로 적고,
+             2% 넘게 달라졌을 때만 지금 환율을 한 줄 더 붙인다. */
+          const snapshotCurrency = exp.original_currency;
+          const snapshotRate = Number(exp.applied_rate) || 0;
+          const nowRate = snapshotCurrency ? (snapshotCurrency === plan.currency ? fx.rate : getRate(snapshotCurrency)) : 0;
+          const rateDiffers = Boolean(snapshotCurrency && snapshotRate > 0 && nowRate > 0 && Math.abs(nowRate - snapshotRate) / snapshotRate >= 0.02);
           return (
             <div key={exp.id} className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-3 shadow-card" data-testid="expense-row">
               <Avatar name={payer ? nm(payer) : '?'} size={30} index={payer ? colorIndex(payer.id) : 0} />
@@ -686,12 +693,22 @@ export function SplitTab({ plan, onPlanChanged, onOpenPaywall }: { plan: Plan; o
                     ? tr('직접 분담', 'Custom shares')
                     : tr('{n}명이 나눠서', 'split by {n}', { n: exp.participant_ids.length })}
                 </p>
-                {exp.original_currency && exp.applied_rate ? (
-                  <p className="mt-0.5 text-[10.5px] text-ink-faint" data-testid="expense-fx">
-                    {exp.original_amount?.toLocaleString()} {exp.original_currency} ·{' '}
-                    {/* 부동소수점 그대로(8.218817805246893원) 찍히면 좁은 화면에서 줄이 넘친다 — 환율 표기 규칙으로 반올림(v23.22). */}
-                    {tr('당시 {r}원', 'rate {r} KRW', { r: formatRate(Number(exp.applied_rate) || 0) })}
-                  </p>
+                {snapshotCurrency && snapshotRate > 0 ? (
+                  <>
+                    <p className="mt-0.5 text-[10.5px] text-ink-faint" data-testid="expense-fx">
+                      {exp.original_amount?.toLocaleString()} {snapshotCurrency} ·{' '}
+                      {tr('작성 시점 환율', 'rate at entry')}{' '}
+                      {tr(ratePairLabel(snapshotCurrency, snapshotRate), ratePairLabel(snapshotCurrency, snapshotRate, true))}
+                    </p>
+                    {rateDiffers && (
+                      <p className="mt-0.5 text-[10.5px] leading-snug text-ink-faint" data-testid="expense-fx-now">
+                        {tr(
+                          `지금 ${ratePairLabel(snapshotCurrency, nowRate)} · 기록한 날 환율로 계산`,
+                          `now ${ratePairLabel(snapshotCurrency, nowRate, true)} · uses the rate from the day it was logged`,
+                        )}
+                      </p>
+                    )}
+                  </>
                 ) : null}
               </div>
               <span className="shrink-0 text-[13px] font-extrabold text-ink">{won(exp.amount)}</span>
diff --git a/src/components/ui/Sheet.tsx b/src/components/ui/Sheet.tsx
index 25b16cc..16470dc 100644
--- a/src/components/ui/Sheet.tsx
+++ b/src/components/ui/Sheet.tsx
@@ -116,7 +116,7 @@ export function Sheet({ open, onClose, title, subtitle, children, footer, escape
             <X size={18} />
           </button>
         </div>
-        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
+        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 ${footer ? 'pb-5' : 'pb-[calc(env(safe-area-inset-bottom,0px)+20px)]'}`}>{children}</div>
         {footer && <div className="border-t border-[#F2F4F6] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] pt-3">{footer}</div>}
       </div>
     </div>,
```
추가로 거리 라벨(geo.ts)·ratePairLabel(exchangeRates.ts)·시드 지출(samples.ts) 변경은 아래에 그대로 붙인다.

```diff
diff --git a/src/data/samples.ts b/src/data/samples.ts
index 605c6b6..36aa44c 100644
--- a/src/data/samples.ts
+++ b/src/data/samples.ts
@@ -1083,10 +1083,15 @@ export function buildSeed(ownerId: string, displayName: string): SeedData {
       id: 'exp_o4',
       plan_id: 'plan_osaka',
       payer_id: 'mem_o_sua',
-      title: '구로몬 시장 간식 (¥8,000)',
+      title: '구로몬 시장 간식',
       amount: 75200,
       participant_ids: ['mem_o_me', 'mem_o_sua'],
       category: 'food',
+      /* 시드 지출도 결제 당시 값을 남긴다 — 상단 환율 칩(¥100 = 822원)과 75,200원이
+         왜 다른지 카드에서 바로 읽히게(v23.30). 8,000 × 9.40 = 75,200 */
+      original_amount: 8000,
+      original_currency: 'JPY',
+      applied_rate: 9.4,
       created_at: now(),
     },
     {
diff --git a/src/lib/exchangeRates.ts b/src/lib/exchangeRates.ts
index efac788..d2067b6 100644
--- a/src/lib/exchangeRates.ts
+++ b/src/lib/exchangeRates.ts
@@ -358,6 +358,22 @@ export function formatRate(rate: number): string {
   return String(Math.round(rate * 1000000) / 1000000);
 }
 
+/**
+ * 환율 한 줄 표기 — 상단 환율 칩(TravelBar)과 **같은 단위 규칙**을 쓴다(v23.30).
+ * 1단위가 20원 미만인 통화(엔·동)는 100단위로 적어, 칩의 `¥100 = 822원`과
+ * 지출 카드의 `작성 시점 ¥100 = 940원`을 나란히 비교할 수 있게 한다.
+ *   `ratePairLabel('JPY', 9.4)`   → '¥100 = 940원'
+ *   `ratePairLabel('USD', 1380)`  → '$1 = 1,380원'
+ */
+export function ratePairLabel(currency: string, rate: number, en = false): string {
+  const code = (currency || 'KRW').toUpperCase();
+  if (!Number.isFinite(rate) || rate <= 0) return '';
+  const unit = code !== 'KRW' && rate < 20 ? 100 : 1;
+  const symbol = CURRENCY_RATES[code]?.symbol ?? code;
+  const value = formatRate(rate * unit);
+  return en ? `${symbol}${unit} = ₩${value}` : `${symbol}${unit} = ${value}원`;
+}
+
 /** '12월 5일 기준' — 환율 바의 작은 힌트. */
 export function rateDateLabel(asOf: string | null): string {
   if (!asOf) return '';
diff --git a/src/lib/geo.ts b/src/lib/geo.ts
index 6a54fc3..6703691 100644
--- a/src/lib/geo.ts
+++ b/src/lib/geo.ts
@@ -90,6 +90,8 @@ export function dayDistanceKm(_plan: { destination: string }, items: PlanItem[])
  * v23.28 — 실측 도보 시간처럼 읽히던 `453m · 도보 약 7분` 을 `직선 약 450m · 걸어서 약 7분` 으로:
  *   · 앞에 '직선'을 붙이고 100m 이상은 10m 단위로 어림해 정밀 측정처럼 보이지 않게 한다.
  *   · 이동 시간은 거리×속도 어림이라 '약'을 유지한다.
+ * v23.30 — 1.5km 안쪽은 `직선 약 450m · 도심 도보 약 7~8분` 으로. 도심(골목·횡단보도·신호) 기준임과
+ *   범위를 함께 적어, 4km/h 직선 환산값이 실제 걸음보다 짧아 보이지 않게 한다.
  */
 export function distanceLabel(km: number): string {
   const en = getLang() === 'en';
@@ -99,7 +101,14 @@ export function distanceLabel(km: number): string {
   const straight = en ? `Straight ~${dist}` : `직선 약 ${dist}`;
   // 100m 안쪽에 '도보 2분'을 붙이면 숫자가 우스워진다 — 걸어서 바로 닿는 거리로 적는다(v23.23).
   if (km < 0.12) return en ? `${straight} · a short walk` : `${straight} · 걸어서 바로`;
-  if (km < 1.5) return en ? `${straight} · ~${Math.max(2, Math.round(km * 15))} min walk` : `${straight} · 걸어서 약 ${Math.max(2, Math.round(km * 15))}분`;
+  if (km < 1.5) {
+    /* v23.30 — 골목길·횡단보도·신호 대기 때문에 직선거리÷4km/h 보다 더 걸린다.
+       '직선 약 450m · 도심 도보 약 7~8분' 처럼 **도심 도보 기준**임을 밝히고 분을 범위로 적어,
+       실측 경로 안내로 오해하지 않으면서도 어림값이 실제보다 짧아 보이지 않게 한다. */
+    const lo = Math.max(2, Math.round(km * 15));
+    const hi = lo + Math.max(1, Math.round(lo * 0.18));
+    return en ? `${straight} · ~${lo}–${hi} min walk in the city` : `${straight} · 도심 도보 약 ${lo}~${hi}분`;
+  }
   if (km < 8) return en ? `${straight} · ~${Math.max(5, Math.round(km * 3.5))} min drive` : `${straight} · 차로 약 ${Math.max(5, Math.round(km * 3.5))}분`;
   // 30km 안쪽은 도시 안 이동 — 대중교통 분으로 어림한다.
   if (km < 30) return en ? `${straight} · ~${Math.max(10, Math.round(km * 2.5))} min transit` : `${straight} · 대중교통 약 ${Math.max(10, Math.round(km * 2.5))}분`;
```

## 스크린샷 (390×844 데모)
- 01: 타임라인 — 호텔과 구로몬 사이 `직선 약 450m · 도심 도보 약 7~8분`
- 02: N빵 정산 — 구로몬 시장 간식 카드의 두 줄 환율 안내
- 03: 라이트박스 2번째 사진 — 상단 `2 / 2` + `옆으로 밀어 넘기기`

## 검토 요청
- 스와이프 구현: 이미지 위 스와이프가 stage로 버블링되는지, 세로 스크롤과 충돌, 핀치/더블탭, 사진 1장일 때, 스와이프 직후 정말 닫으려고 탭했을 때의 불편.
- `pb-[calc(env(...))]`가 실제 CSS로 나가는지, Sheet 푸터가 있을 때 double padding이 없는지.
- 환율 문구: 100단위 규칙이 USD·VND·CNY(1단위 190원) 등에서 오해를 만드는지, 2% 문턱, 두 줄이 좁은 화면에서 넘치는지.
- 도심 도보 범위: 0.12~1.5km 전 구간(150m 2~3분, 1.4km 21~25분 등)과 EN 문구.
- 이 4가지 변경으로 생길 수 있는 회귀(백업/복원, 공유 스냅샷, CSV 리포트, i18n, 기존 테스트 계약).
