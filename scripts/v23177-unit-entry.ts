/**
 * v23.189 단위 검증 — 디자인·UI 개편 45탄 (무료·웹 범위 · 정기 회차).
 *   ① Q2 지도 핀 ↔ 타임라인 카드 양방향 선택 — pinVisualState(selected·leg·dimmed·normal) · placeCardCtaLabel('N번 장소 카드 보기'·EN·메모) ·
 *      선 Overscroll/카드 스크롤 순수 규칙 scrollDeltaToRevealCard(아래·위·보임·헤드룸 상한) ·
 *      RouteMap CTA(map-selected-card-cta · onShowCard) · TimelineTab 카드 스크롤·1.5초 하이라이트 링(LAYOUT.cardHighlightMs) ·
 *      Leaflet/Google/Kakao 세 어댑터 onMarkerClick(id)·selectedMarkerId·highlightMarkerIds·highlightLeg · 구간 칩 누름 강조(onPointerDown/onTouchStart).
 *   ② 정직성 — geo shortRouteGapParts/distanceLabel '차로 환산 약 N분' · '대중교통 환산 약 N분' · EN '(straight-line est.)'(실제 코드 기준) ·
 *      RouteMap map-note-estimate · map-transit-limit title · BADGE_DETAIL.eta · TimelineTab 구간 툴팁 '평균 속도 환산'.
 *   ③ 03d 16일 안내 줄 ↔ Day 탭 간격 — PlanScreen plan-travelbar-wrap max-h-32 · TravelBar note mt-1.5 · pb-0.5.
 *   ④ 05b-320-expanded 줄표 끝 끊김 — snapFooterBoundary 가 경계 위 마지막 줄이 [—–·,] 로 끝나면 그 줄도 경계 아래로 내림.
 *   ⑤ 05h-360 — [예보 밖] 알약 px-1(카드 px-1.5) · 지도가 탭바 뒤로 가려 보일 때 fit 아래 여백 + hiddenBottom(Leaflet·Google·Kakao).
 *   ⑥ 버전 0.8.189 (v23.189) · SW moaplan-v23.189 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23177:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { placeCardCtaLabel, pinVisualState } from '../src/lib/mapSelection';
import { LAYOUT, scrollDeltaToRevealCard } from '../src/lib/layout';
import { distanceLabel, shortRouteGapParts, routeGapLabel } from '../src/lib/geo';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① Q2 — 선택 상태(pinVisualState) · 카드 보기 문구(placeCardCtaLabel 한·영·메모)', () => {
  ok(pinVisualState('a', null) === 'normal', 'normal');
  ok(pinVisualState('a', 'a') === 'selected', 'selected');
  ok(pinVisualState('b', 'a') === 'dimmed', 'dimmed');
  ok(pinVisualState('b', null, ['a', 'b']) === 'leg', 'leg');
  ok(pinVisualState('a', 'a', ['a', 'b']) === 'selected', 'selected 우선');
  ok(pinVisualState('c', 'a', ['b']) === 'dimmed', 'dimmed 유지');
  ok(pinVisualState('x', '', ['x']) === 'leg', '빈 문자열 선택은 선택 아님');
  ok(placeCardCtaLabel({ index: 3 }, 'ko') === '3번 장소 카드 보기', placeCardCtaLabel({ index: 3 }, 'ko'));
  ok(placeCardCtaLabel({ index: 3 }, 'en') === 'View card 3', placeCardCtaLabel({ index: 3 }, 'en'));
  ok(placeCardCtaLabel({ tone: 'memo', label: '📝' }, 'ko') === '메모 카드 보기', 'memo ko');
  ok(placeCardCtaLabel({ tone: 'memo', label: '📝' }, 'en') === 'View note card', 'memo en');
  ok(placeCardCtaLabel({ label: 'B' }, 'ko') === 'B번 장소 카드 보기', 'label ko');
  return 'selected/leg/dimmed/normal · 3번 장소 카드 보기 · View card 3 · 메모 카드 보기';
});

check('①-b Q2 — 카드 스크롤 규칙(scrollDeltaToRevealCard): 헤더 아래·탭바 위·온전히 보임·큰 카드 헤드룸 상한', () => {
  ok(LAYOUT.cardRevealGap === 8 && LAYOUT.cardHighlightMs === 1500, `${LAYOUT.cardRevealGap}/${LAYOUT.cardHighlightMs}`);
  const below = scrollDeltaToRevealCard({ top: 600, bottom: 800, headerBottom: 100, navTop: 733 });
  ok(below === 75, `탭바 아래 카드 → +75 (got ${below})`);
  const above = scrollDeltaToRevealCard({ top: 40, bottom: 300, headerBottom: 100, navTop: 733 });
  ok(above === -68, `헤더 위 카드 → -68 (got ${above})`);
  const inside = scrollDeltaToRevealCard({ top: 200, bottom: 600, headerBottom: 100, navTop: 733 });
  ok(inside === 0, `온전히 보임 → 0 (got ${inside})`);
  /* 카드가 화면보다 큼: 윗줄이 헤더 아래로 오는 만큼만 내림(헤드룸 상한) */
  const huge = scrollDeltaToRevealCard({ top: 200, bottom: 950, headerBottom: 100, navTop: 733 });
  ok(huge === 92, `큰 카드 → 헤드룸 92 (got ${huge})`);
  const bad = scrollDeltaToRevealCard({ top: NaN, bottom: 500, headerBottom: 0, navTop: 700 });
  ok(bad === 0, 'NaN → 0');
  return `탭바 아래 +${below} · 헤더 위 ${above} · 보임 0 · 큰 카드 헤드룸 ${huge}`;
});

check('①-c Q2 — RouteMap CTA(map-selected-card-cta · onShowCard) · TimelineTab 카드 스크롤·링 · 3어댑터 onMarkerClick(id)·강조 prop', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('data-testid="map-selected-card-cta"'), '카드 보기 CTA testid 없음');
  ok(rm.includes('onShowCard?: (itemId: string) => void;') && rm.includes('onShowCard(selectedMarker.id)'), 'onShowCard 배선 없음');
  ok(rm.includes('placeCardCtaLabel(selectedMarker') && rm.includes('data-item-id-target={selectedMarker.id}'), 'CTA 라벨/대상 없음');
  ok(rm.includes('onMarkerClick={handleMarkerClick}') && rm.includes('selectedMarkerId={selectedId}') && rm.includes('highlightMarkerIds={activeLeg ? [activeLeg.fromId, activeLeg.toId] : []}') && rm.includes('highlightLeg={activeLeg ? { from: activeLeg.from, to: activeLeg.to } : null}'), 'MapView 강조 props 없음');
  ok(rm.includes('setSelectedId(id)') && rm.includes('setActiveLeg(selectLegOf('), '선택/구간 상태 없음');
  ok(rm.includes('onClick={onSegClick}') && rm.includes('if (legActive) return;') && rm.includes('e.preventDefault();'), '구간 칩 첫 탭 강조 핸들러 없음');
  ok(!rm.includes('onPointerDown={pressLeg}'), '누르는 동안만 강조하던 옛 핸들러가 남아 있다');
  ok(rm.includes('강조 중 · 한 번 더 누르면 길찾기'), '강조 중 안내 문구 없음');
  ok(rm.includes('data-leg-active={legActive ? \'true\' : undefined}') && rm.includes('data-selected-place={selectedId ?? undefined}'), 'data 속성 없음');
  ok(rm.includes('<a') && rm.includes('href={directionsUrl(') && rm.includes('target="_blank"'), '구간 칩 외부 길찾기 유지 안 됨');
  ok(rm.includes('data-testid="route-map-card"'), 'route-map-card testid 없음');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('scrollDeltaToRevealCard({') && tl.includes('showCardOnTimeline') && tl.includes('onShowCard={showCardOnTimeline}'), 'TimelineTab 스크롤/콜백 없음');
  ok(tl.includes('LAYOUT.cardHighlightMs') && tl.includes('data-card-highlight={highlighted ? \'true\' : undefined}') && tl.includes('card-highlight'), '1.5초 링 없음');
  ok(tl.includes('highlighted={highlightCardId === item.id}'), '카드 highlighted 전달 없음');
  ok(code('src/components/map/LeafletMap.tsx').includes('onMarkerClick?: (id: string) => void;'), 'LeafletMapProps onMarkerClick(id) 시그니처 없음');
  for (const f of ['src/components/map/LeafletMap.tsx', 'src/components/map/GoogleMapView.tsx', 'src/components/map/KakaoMapView.tsx']) {
    const src = code(f);
    ok(src.includes("markerClickRef.current?.(marker.id)"), `${f} 마커 클릭 id 전달 없음`);
    ok(src.includes('markerClickRef = useRef(onMarkerClick)'), `${f} 마커 클릭 ref 없음`);
    ok(src.includes('pinVisualState('), `${f} pinVisualState 미사용`);
    ok(src.includes('selectedMarkerId') && src.includes('highlightMarkerIds') && src.includes('highlightLeg'), `${f} 강조 props 없음`);
  }
  const leaf = code('src/components/map/LeafletMap.tsx');
  ok(leaf.includes('mp-pin--${state}') && leaf.includes('data-pin-state="${state}"') && leaf.includes('data-pin-id="${esc(marker.id)}"'), 'Leaflet 핀 상태 표시 없음');
  ok(leaf.includes("L.polyline(latlngs, { color: '#1D6AE5', weight: 5, opacity: 1, lineCap: 'round' })"), 'Leaflet 구간선 강조 없음');
  const css = read('src/index.css');
  ok(css.includes('.mp-pin--selected') && css.includes('.mp-pin--dimmed') && css.includes('.mp-pin--leg') && css.includes('.card-highlight'), '핀 상태/카드 링 CSS 없음');
  return 'CTA·onShowCard·카드 스크롤+1500ms 링 · 3어댑터 marker.id 콜백·강조 prop · 구간선 강조';
});

/* ② */
check('② 정직성 — 직선거리 환산 표기: 차로·대중교통 환산 약 N분 · EN (straight-line est.) · RouteMap/TimelineTab 근거 문구', () => {
  /* v23.189 ② 전→후: '차로 약' → '차로 환산 약' · '대중교통 약' → '대중교통 환산 약' (실제 코드가 환산임을 화면에 밝힘) */
  ok(distanceLabel(2.4) === '직선 약 2.4km · 차로 환산 약 8분', distanceLabel(2.4));
  ok(distanceLabel(0.453) === '직선 약 450m · 도심 도보 약 7~8분', distanceLabel(0.453));
  ok(distanceLabel(12) === '직선 약 12.0km · 대중교통 환산 약 30분', distanceLabel(12));
  ok(distanceLabel(60) === '직선 약 60.0km · 차로 환산 약 90분', distanceLabel(60));
  ok(distanceLabel(150) === '직선 약 150.0km · 장거리 이동', distanceLabel(150));
  const s19 = shortRouteGapParts(1.9);
  ok(s19.main === '직선 약 1.9km' && s19.sub === '차로 환산 약 7분', `${s19.main} / ${s19.sub}`);
  const s12 = shortRouteGapParts(12);
  ok(s12.sub === '대중교통 환산 약 30분', s12.sub);
  ok(routeGapLabel(12, '호텔', '공항') === '직선 약 12.0km · 공항 ↔ 시내 이동', routeGapLabel(12, '호텔', '공항'));
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes("'도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요'"), 'map-note-estimate 문구');
  ok(rm.includes("'구간 칩을 한 번 누르면 지도에 강조 · 한 번 더 누르면 외부 지도 길찾기 · 직선거리 환산 어림값(도보 4km/h · 차로·대중교통은 평균 속도) · 실제 경로 아님'"), 'map-transit-limit title 문구');
  ok(!rm.includes('대중교통·운전은 미계산'), '모순되는 미계산 title 잔존');
  ok(rm.includes('직선거리와 도보 시속 4km로 어림한 값이에요'), 'BADGE_DETAIL.eta 문구');
  ok(rm.includes('차로·대중교통은 평균 속도 환산 · 실제와 다를 수 있음'), '구간 칩 title 환산 근거');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('차로·대중교통은 평균 속도 환산 · 실제와 다를 수 있어요'), '타임라인 구간 툴팁 환산 근거');
  return '차로 환산 약 8분 · 대중교통 환산 약 30분 · 짧은 칩 차로 환산 약 7분 · EN · 근거 문구 통일';
});

/* ③ */
check('③ 03d 간격 — plan-travelbar-wrap max-h-36(잘림 0 · 360 두 줄 포함) · TravelBar 안내 줄 mt-1.5 pb-0.5', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("'max-h-36 pt-2 opacity-100'"), 'wrap max-h-36 없음');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('className="mt-1.5 px-1 pb-0.5 text-[12px] leading-snug text-ink-soft"'), '안내 줄 여백 없음');
  return 'wrap 96→144px · 안내 줄 mt 4→6px · pb 2px';
});

/* ④ */
check('④ 05b-320-expanded — snapFooterBoundary 가 이음표(—)로 끝나는 경계 윗줄도 내려 문장 중간 끊김 제거', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes('for (let pass = 0; pass < 4; pass += 1)'), '반복 보정 루프 없음');
  ok(/if \(crossed\) \{[\s\S]{0,200}continue;\n    \}/.test(pm), '걸친 줄을 내린 뒤 이음표 보정으로 이어지지 않는다');
  ok(pm.includes('/[—–\\-·,]\\s*$/.test(last.text.trim())'), '이음표 끝 판정 없음');
  ok(pm.includes('dlg.scrollTop = Math.max(0, dlg.scrollTop - shift)'), '스크롤 보정 유지 안 됨');
  return '경계 걸침 줄 → 이음표 끝 줄까지 최대 3회 보정';
});

/* ⑤ */
check('⑤ 05h-360 — [예보 밖] 알약 px-1 · 카드 px-1.5 · 탭바에 가린 지도 fit 아래 여백 +hiddenBottom(Leaflet·Google·Kakao)', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('bg-white px-1.5 py-1 shadow-card'), '슬림 띠 카드 px-1.5 없음');
  ok(tb.includes('bg-[#E1E9F3] px-1 py-[1px] text-[12px] font-bold leading-tight text-[#334155]'), '예보 밖 알약 px-1 없음');
  const leaf = code('src/components/map/LeafletMap.tsx');
  ok(leaf.includes('paddingBottomRight: [56, 48 + hiddenBottom]') && leaf.includes("document.querySelector('nav.fixed.inset-x-0.bottom-0')"), 'Leaflet hiddenBottom 없음');
  ok(leaf.includes('maxZoom: 15,') && leaf.includes('paddingBottomRight: [56, 48 + singleHidden]'), '한 곳 fit 보정 없음');
  const g = code('src/components/map/GoogleMapView.tsx');
  ok(g.includes('bottom: 52 + hiddenBottom'), 'Google hiddenBottom 없음');
  const k = code('src/components/map/KakaoMapView.tsx');
  ok(k.includes('map.setBounds(bounds, fitPaddingTop, 56, 52 + hiddenBottom, 28)'), 'Kakao hiddenBottom 없음');
  return '알약 px 4px · 카드 px 6px · Leaflet/Google/Kakao 가려진 높이만큼 아래 여백 · 한 곳 fitBounds';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.189 (v23.189) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.189' && pkg.version === '0.8.189', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23177:unit'] === 'string', 'verify:v23177:unit 미등록');
  ok(typeof scripts['verify:v23177'] === 'string', 'verify:v23177 미등록');
  ok(typeof scripts['v23177-live-shots'] === 'string', 'v23177-live-shots 미등록');
  ok(typeof scripts['verify:v23176:unit'] === 'string' && typeof scripts['verify:v23176'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23177 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.189 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
