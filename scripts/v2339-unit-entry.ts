/**
 * v23.39 단위 검증 — 정산 참여자 칩 배치 · 썸네일 미니맵 줌 · 화면 픽셀 핀 흔들기 · 꼬리표
 *
 *   ① 버전·서비스워커 표기 일치(0.8.39 / v23.39)
 *   ② 미니맵 썸네일은 z14 로 그린다 — 48px 상자에 z16 을 크롭하면 글자 조각만 보였다
 *   ③ 화면 픽셀 핀 흔들기: 3px 로 붙은 두 핀을 32px 이상 벌리고, 멀리 있는 핀은 건드리지 않는다
 *   ④ 같은 픽셀 3개도 결정적으로 벌어진다(난수 없음 — 같은 입력이면 같은 결과)
 *   ⑤ 12m 규칙(spreadOverlapping)은 그대로 — 같은 건물 핀은 원형으로 흩뿌린다
 *   ⑥ 흔들림 상한(48px)을 넘지 않는다
 *
 *   npm run verify:v2339:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { miniMapStyle, miniMapTileUrl } from '../src/lib/placePhoto';
import { spreadOverlapping, spreadScreenOverlaps } from '../src/lib/pinSpread';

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

// ① 버전 — v23.40: 문구 그대로 대신 '표기 모양 + 세 곳 일치'(버전업마다 깨지지 않게)
check('① 버전·서비스워커 표기 일치(0.8.x / v23.x · 세 곳)', () => {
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

// ② 썸네일 미니맵 줌
check('② 미니맵 썸네일은 z14 타일을 쓴다', () => {
  const lat = 34.6687;
  const lng = 135.5013;
  const url = miniMapTileUrl(lat, lng, 14);
  ok(/\/14\/\d+\/\d+\.png$/.test(url), `타일 URL: ${url}`);
  const style = miniMapStyle(lat, lng, 48, true, 14);
  ok(style.backgroundImage.includes('/14/'), `배경: ${style.backgroundImage.slice(0, 80)}`);
  ok(style.backgroundSize.split(',').every((s) => s.trim() === '256px 256px'), style.backgroundSize);
  const layers = style.backgroundImage.split('url(').length - 1;
  ok(layers >= 1 && layers <= 4, `타일 겹 ${layers}`);
  // z16 이면 같은 좌표가 다른 타일이어야 한다(줌이 실제로 쓰인다는 증거).
  ok(miniMapTileUrl(lat, lng, 16) !== url, '줌이 URL 에 반영되지 않았다');
  return `${layers}장 · ${url.split('/').slice(-3).join('/')}`;
});

// ③ 픽셀 흔들기
check('③ 3px 로 붙은 두 핀을 32px 이상 벌린다', () => {
  const pts = [{ x: 100, y: 100 }, { x: 103, y: 100 }];
  const shifts = spreadScreenOverlaps(pts);
  const a = { x: pts[0].x + shifts[0][0], y: pts[0].y + shifts[0][1] };
  const b = { x: pts[1].x + shifts[1][0], y: pts[1].y + shifts[1][1] };
  const gap = Math.hypot(a.x - b.x, a.y - b.y);
  ok(gap >= 32, `간격 ${gap.toFixed(1)}px`);
  return `${gap.toFixed(1)}px`;
});

check('③ 멀리 있는 핀은 건드리지 않는다', () => {
  const pts = [{ x: 0, y: 0 }, { x: 200, y: 200 }, { x: 201, y: 200 }];
  const shifts = spreadScreenOverlaps(pts);
  ok(shifts[0][0] === 0 && shifts[0][1] === 0, `첫 핀이 움직였다: ${shifts[0]}`);
  const moved = shifts.slice(1).some(([x, y]) => x !== 0 || y !== 0);
  ok(moved, '붙은 두 핀이 그대로다');
  return `고정 0,0 · 이동 ${JSON.stringify(shifts.slice(1))}`;
});

// ④ 결정성
check('④ 같은 픽셀 3개도 결정적으로 벌어진다', () => {
  const pts = [{ x: 50, y: 50 }, { x: 50, y: 50 }, { x: 50, y: 50 }];
  const one = spreadScreenOverlaps(pts);
  const two = spreadScreenOverlaps(pts);
  ok(JSON.stringify(one) === JSON.stringify(two), '같은 입력에 다른 결과(난수 사용?)');
  const moved = pts.map((p, i) => ({ x: p.x + one[i][0], y: p.y + one[i][1] }));
  let min = Infinity;
  for (let i = 0; i < moved.length; i += 1)
    for (let j = i + 1; j < moved.length; j += 1) min = Math.min(min, Math.hypot(moved[i].x - moved[j].x, moved[i].y - moved[j].y));
  ok(min >= 26, `최소 간격 ${min.toFixed(1)}px`);
  return `최소 ${min.toFixed(1)}px · ${JSON.stringify(one)}`;
});

// ⑤ 12m 규칙 회귀
check('⑤ 같은 건물 핀은 12m 규칙으로 원형 배치한다', () => {
  const rows = [
    { coord: [34.6687, 135.5013] as [number, number], id: 'a' },
    { coord: [34.66871, 135.50131] as [number, number], id: 'b' },
    { coord: [34.66872, 135.50132] as [number, number], id: 'c' },
    { coord: [34.7, 135.6] as [number, number], id: 'far' },
  ];
  const spread = spreadOverlapping(rows);
  ok(spread[0].groupSize === 3 && spread[1].groupSize === 3 && spread[2].groupSize === 3, `묶음 ${spread.map((s) => s.groupSize)}`);
  ok(spread[3].offset[0] === 0 && spread[3].offset[1] === 0, '먼 핀이 움직였다');
  const moved = spread.slice(0, 3).filter((s) => s.offset[0] !== 0 || s.offset[1] !== 0);
  ok(moved.length === 3, '같은 건물 핀이 흩뿌려지지 않았다');
  return `3개 원형 · 반지름 ${Math.round(Math.hypot(...spread[0].offset))}px`;
});

// ⑥ 상한
check('⑥ 흔들림은 48px 를 넘지 않는다', () => {
  const pts = Array.from({ length: 7 }, (_, i) => ({ x: 100 + i * 0.5, y: 100 }));
  const shifts = spreadScreenOverlaps(pts);
  const maxLen = Math.max(...shifts.map(([x, y]) => Math.hypot(x, y)));
  ok(maxLen <= 48, `최대 ${maxLen.toFixed(1)}px`);
  return `최대 ${maxLen.toFixed(1)}px`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.39 단위 ${results.length - failed.length}/${results.length} 통과 ====`);
if (failed.length > 0) process.exitCode = 1;
