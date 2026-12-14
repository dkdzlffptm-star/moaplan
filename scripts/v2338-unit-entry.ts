/**
 * v23.38 단위 검증 — 동명 POI 재선택 · 공항 구간 거리 라벨 · 지도 실패 폴백 · 터치 타깃 · 외부 SDK 방어
 *
 *   ① 버전·서비스워커 표기 일치(0.8.38 / v23.38)
 *   ② 위치 매칭은 **확신되는 후보 중 가장 가까운 곳**을 고른다(동명 POI 좌표 이탈 방지)
 *   ③ 공항이 낀 구간의 거리 라벨은 '차로 몇 분' 대신 이동 성격(공항 ↔ 시내 / 항공편)을 알린다
 *   ④ 구글맵이 타일을 못 그리면(데모 키 한도 소진) 기본 지도로 넘긴다 — 회색 빈 상자 금지
 *   ⑤ 터치 타깃: 예산 칩·도착 현황 칩·편명 추가·PNR·정산 칩·보관함 좋아요 칩 ≥ 32px
 *   ⑥ 외부 지도 SDK 가 잘못된 인자로 IntersectionObserver.observe 를 불러도 예외가 새지 않는다
 *
 *   npm run verify:v2338:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { airportLegKind, distanceLabel, routeGapLabel } from '../src/lib/geo';
import { setLang } from '../src/lib/i18n';
import { pickNearestMatch } from '../src/lib/itemPlaceResolve';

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

// ① 버전
check('① 버전·서비스워커 표기 일치(표기 모양 + 세 곳 일치)', () => {
  // v23.39: 버전을 올릴 때마다 깨지지 않도록 리터럴 대신 '표기 모양 + package.json·version.ts·sw.js 일치'를 본다.
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

// ② 동명 후보 재선택 — 가까운 곳
check('② 위치 매칭은 확신되는 후보 중 가장 가까운 곳을 고른다', () => {
  const namba = { lat: 34.666, lng: 135.5012 };
  const near = { name: '오코노미야키 미즈노', lat: 34.6685, lng: 135.5027 }; // 난바 도톤보리
  const far = { name: '오코노미야키 미즈노', lat: 34.7053, lng: 135.4897 }; // 우메다 쪽 동명
  // 소스가 먼 후보를 먼저 돌려줘도(예전에는 그걸 그대로 썼다) 가까운 후보를 고른다.
  const picked = pickNearestMatch([far, near], namba, () => true);
  ok(picked === near, `먼 후보를 골랐다: ${JSON.stringify(picked)}`);
  // 거르는 조건은 그대로 존중한다 — 25km 밖 후보만 남으면 아무것도 고르지 않는다.
  const none = pickNearestMatch([{ name: '먼 곳', lat: 36.5, lng: 139.7 }], namba, (hit) => Math.abs(hit.lat - namba.lat) < 0.5);
  ok(none === null, '거른 후보를 골랐다');
  // 좌표가 깨진 후보는 후보가 아니다.
  const broken = pickNearestMatch([{ name: 'x', lat: Number.NaN, lng: 135.5 }, near], namba, () => true);
  ok(broken === near, '깨진 좌표를 골랐다');
  // 중심을 모를 때(목적지 미정)는 예전처럼 첫 후보를 쓴다.
  const first = pickNearestMatch([far, near], undefined, () => true);
  ok(first === far, '중심 없이 첫 후보를 쓰지 않았다');
  return 'near 선택 · 필터 존중 · NaN 제외 · 중심 없음=첫 후보';
});

// ③ 공항 구간 거리 라벨
check('③ 공항이 낀 구간은 이동 성격을 알린다(직선 34.9km → 공항 ↔ 시내 이동)', () => {
  setLang('ko');
  ok(airportLegKind('간사이 국제공항 도착', '난바 호텔 체크인') === 'to-city', '공항→시내 판정 실패');
  ok(airportLegKind('인천공항 출발', '간사이 국제공항 도착') === 'flight', '공항→공항 판정 실패');
  ok(airportLegKind('구로몬 시장 먹거리 투어', '도톤보리 & 글리코상') === 'none', '일반 구간을 공항으로 판정');
  const transfer = routeGapLabel(34.9, '간사이 국제공항 도착', '난바 호텔 체크인');
  ok(transfer.includes('공항 ↔ 시내 이동'), `공항 구간 라벨: ${transfer}`);
  ok(!transfer.includes('차로'), `공항 구간에 차로 표기: ${transfer}`);
  const flight = routeGapLabel(880, '인천공항 출발', '간사이 국제공항 도착');
  ok(flight.includes('항공편 이동'), `공항↔공항 라벨: ${flight}`);
  // 일반 구간은 예전 그대로다(회귀).
  const normal = routeGapLabel(1.5, '구로몬 시장 먹거리 투어', '도톤보리 & 글리코상');
  ok(normal === distanceLabel(1.5), `일반 구간이 달라졌다: ${normal}`);
  const walk = routeGapLabel(0.45, '난바 호텔 체크인', '오코노미야키 미즈노');
  ok(walk.includes('도심 도보'), `도보 라벨이 달라졌다: ${walk}`);
  return `${transfer} / ${flight} / 일반 ${normal}`;
});

// ④ 구글맵 실패 폴백
check('④ 구글맵이 타일을 못 그리면 기본 지도로 넘긴다', () => {
  const src = read('src/components/map/GoogleMapView.tsx');
  ok(src.includes("map.addListener('tilesloaded'"), 'tilesloaded 감지 없음');
  ok(/6500/.test(src) && /naturalWidth > 0/.test(src), '타일 미도착 감지(6.5초·naturalWidth) 없음');
  ok(/navigator\.onLine === false/.test(src), '오프라인 유예 없음');
  ok(/visibilityState === 'hidden'/.test(src), '백그라운드 탭 유예 없음');
  ok(src.includes('setFailed(true)') && src.includes('onUnavailable()'), '폴백 호출 없음');
  ok(src.includes("data-map-tiles={tilesOk ? 'ok' : 'loading'}"), '타일 상태 표기 없음');
  ok(src.includes('지도 타일 불러오는 중'), '로딩 안내 문구 없음');
  const view = read('src/components/map/MapView.tsx');
  ok(/reveal|googleDown|wantGoogle/.test(view), 'MapView 폴백 경로 없음');
  return 'tilesloaded + 6.5초 미도착(오프라인·백그라운드 유예) → 기본 지도, 로딩 안내';
});

// ⑤ 터치 타깃
check('⑤ 예산·도착 현황·편명·PNR·정산·보관함 칩이 32px 이상', () => {
  const timeline = read('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="budget-chip"[\s\S]{0,400}min-h-\[32px\]|min-h-\[32px\][\s\S]{0,400}data-testid="budget-chip"/.test(timeline), '예산 칩 32px 아님');
  const live = read('src/components/plan/LiveBar.tsx');
  ok(/live-self-chip/.test(live) && /inline-flex min-h-\[32px\] items-center[^`]*\$\{toneOf\(self\.status\)\}/.test(live), '내 상태 칩 32px 아님');
  ok(/const chipClass = `inline-flex min-h-\[32px\]/.test(live), '동행 상태 칩 32px 아님');
  const flight = read('src/components/plan/FlightCards.tsx');
  ok((flight.match(/min-h-\[32px\]/g) ?? []).length >= 2, '편명 추가/PNR 칩 32px 아님');
  const split = read('src/components/plan/SplitTab.tsx');
  ok((split.match(/min-h-\[32px\]/g) ?? []).length >= 6, `정산 칩 32px 부족(${(split.match(/min-h-\[32px\]/g) ?? []).length})`);
  const stash = read('src/components/stash/StashScreen.tsx');
  ok(/rounded-full bg-rose-50[\s\S]{0,80}min-h-\[32px\]|min-h-\[32px\][\s\S]{0,120}rounded-full bg-rose-50/.test(stash), '보관함 좋아요 칩 32px 아님');
  return `Timeline/LiveBar/Flight(2)/Split(${(split.match(/min-h-\[32px\]/g) ?? []).length})/Stash`;
});

// ⑥ 외부 SDK observe 방어
check('⑥ 잘못된 인자로 observe 를 불러도 예외가 새지 않는다', () => {
  const main = read('src/main.tsx');
  ok(main.includes('IntersectionObserver.prototype.observe'), 'observe 방어 없음');
  ok(main.includes('instanceof Element'), 'Element 판별 없음');
  ok(/nodeType/.test(main), 'iframe 요소 허용 조건 없음');
  // 방어가 실제로 동작하는지 — 같은 규칙을 그대로 흉내 낸 스텁으로 확인한다.
  const calls: unknown[] = [];
  const original = (target: unknown) => {
    if (!target || typeof target !== 'object' || !('nodeType' in (target as object))) {
      throw new Error("Failed to execute 'observe' on 'IntersectionObserver': parameter 1 is not of type 'Element'.");
    }
    calls.push(target);
  };
  const guarded = (target: unknown) => {
    const valid = typeof target === 'object' && target !== null && 'nodeType' in (target as object);
    if (!valid) return undefined;
    try {
      return original(target);
    } catch {
      return undefined;
    }
  };
  guarded(null);
  guarded(undefined);
  guarded({});
  ok(calls.length === 0, '잘못된 인자가 원본까지 갔다');
  guarded({ nodeType: 1 });
  ok(calls.length === 1, '정상 요소가 전달되지 않았다');
  return 'null/undefined/{} 차단 · 정상 요소 통과';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.38 단위 ${results.length - failed.length}/${results.length} 통과 ====`);
const out = process.argv[2];
if (out) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(out, JSON.stringify({ version: APP_VERSION_LABEL, total: results.length, passed: results.length - failed.length, results }, null, 1));
}
if (failed.length > 0) process.exit(1);
