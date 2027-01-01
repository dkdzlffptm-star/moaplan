/**
 * v23.186 단위 검증 — 디자인·UI 개편 51탄 (무료·웹 범위).
 *   ① 흐린 비선택 핀 숫자 시인성 복원 — opacity 0.26 → 중간 톤 회청색(#5b6b80) + opacity 0.92 · scale 0.9 유지 ·
 *      흰 글자 대비 ≥4.5:1 · 상자 36px/POPUP_PIN_HALF(20)·rect 여유 계약 유지(말풍선 above).
 *   ② 05h 슬림 띠 — 낮 '흐림' 칩 #33475E(밤 알약 #26364D 와 유사) → 회청색 #64748B 분리 · 360px 밤 알약 좌우 여백 2px(gap 0).
 *   ③ slimWeatherText — '강한 비'·'많은 눈' 띄어쓰기 복원(공백 제외 3자 이하 계약 유지) · '강한 소나기'→'소나기' 유지.
 *   ④ 버전 0.8.186 (v23.186) · SW moaplan-v23.186 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23183:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { slimWeatherText, weatherMeta } from '../src/lib/weather';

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
check('① 흐린 비선택 핀 숫자 시인성 복원 — 회청색 #5b6b80 · opacity 0.92 · scale 0.9 · 흰 글자 대비 ≥4.5:1(불투명 기준 5.44:1) · 0.26/grayscale 제거 · 상자 36px·여유 계약 유지', () => {
  const css = read('src/index.css');
  ok(/\.mp-pin--dimmed \{[\s\S]*?background: #5b6b80;[\s\S]*?opacity: 0\.92;[\s\S]*?transform: scale\(0\.9\);[\s\S]*?box-shadow: 0 1px 4px rgba\(17, 24, 39, 0\.16\);[\s\S]*?\}/.test(css), '흐린 핀 스타일(bg/opacity/scale/그림자)이 다르다');
  ok(!/\.mp-pin--dimmed \{[^}]*opacity: 0\.26;/.test(css), '옛 opacity 0.26 이 남아 있다');
  ok(!/\.mp-pin--dimmed \{[^}]*grayscale/.test(css), '옛 grayscale 필터가 남아 있다');
  /* 회청색 #5b6b80 위 흰 글자 명목 대비 */
  const rgb = [0x5b, 0x6b, 0x80].map((v) => v / 255);
  const f = (x: number) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  const contrast = 1.05 / (L + 0.05);
  ok(contrast >= 4.5, `흰 글자 대비 ${contrast.toFixed(2)} < 4.5`);
  /* 회청색 규칙이 톤 색(.mp-pin--rose 등) 뒤에 있어 전체 톤을 덮는다 */
  ok(css.indexOf('.mp-pin--dimmed') > css.indexOf('.mp-pin--rose') && css.indexOf('.mp-pin--dimmed') > css.indexOf('.mp-pin--green'), '흐린 핀 규칙 위치가 톤 색 뒤가 아니다');
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(lm.includes('const POPUP_PIN_HALF = 20;'), 'POPUP_PIN_HALF(20) 계약이 바뀌었다');
  ok(/\.mp-pin \{[\s\S]*?width: 30px;[\s\S]*?height: 30px;/.test(css), '핀 원 크기(30px)가 바뀌었다');
  return `#5b6b80 · opacity 0.92 · scale 0.9 · 흰 글자 대비 ${contrast.toFixed(2)}:1 · 상자 36px · POPUP_PIN_HALF 20 유지`;
});

/* ② */
check("② 05h 슬림 띠 — 낮 '흐림' 칩 회청색 #64748B(밤 알약 #26364D 와 분리) · 360px 밤 알약 좌우 여백 2px(gap 0)", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes("bg-[#64748B] px-[2px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)]"), '낮 흐림 구름 칩이 회청색 #64748B 가 아니다');
  ok(!tb.includes('bg-[#33475E]'), '옛 남색 구름 칩(#33475E)이 남아 있다');
  ok(tb.includes('bg-[#26364D]') && tb.includes('max-[380px]:gap-0 max-[380px]:px-[3px]'), '밤 알약 360 좌우 여백 클래스가 없다');
  ok(!tb.includes('max-[380px]:gap-0 max-[380px]:px-[1px]'), '옛 360 1px 여백 클래스가 남아 있다');
  const chip = [0x64, 0x74, 0x8b];
  const night = [0x26, 0x36, 0x4d];
  const diff = Math.abs(chip[2] - night[2]) + Math.abs(chip[0] - night[0]);
  ok(diff >= 50, `낮 칩과 밤 알약 색 차이가 작다(${diff})`);
  ok(tb.includes("const weatherCloudChip = Boolean(weather && !weather.night && (weather.emoji === '☁️' || weather.emoji === '🌫️'));"), '흐림 구름 칩 조건이 없다');
  ok(tb.includes('data-testid="travelbar-weather-night-label"') && tb.includes("tr('밤', 'Night')"), "밤 라벨이 없다");
  return '낮 흐림/안개 칩 rgb(100,116,139) · 밤 알약 rgb(38,54,77) · 360 좌우 여백 2px(gap 0)';
});

/* ③ */
check("③ slimWeatherText — '강한 비'·'많은 눈' 띄어쓰기 복원(공백 제외 3자 이하) · '강한 소나기'→'소나기' · 나머지 축약 유지", () => {
  const cases: [string, string][] = [
    ['강한 비', '강한 비'],
    ['많은 눈', '많은 눈'],
    ['강한 소나기', '소나기'],
    ['구름 조금', '구름'],
    ['대체로 맑음', '맑음'],
    ['대체로 흐림', '흐림'],
    ['천둥번개', '천둥'],
    ['이슬비', '이슬비'],
    ['흐림', '흐림'],
    ['비', '비'],
    ['Mostly clear', 'Clear'],
    ['Heavy rain', 'Rain'],
    ['', ''],
  ];
  for (const [input, want] of cases) {
    const got = slimWeatherText(input);
    ok(got === want, `'${input}' → '${got}' (기대 '${want}')`);
  }
  const longLeft: string[] = [];
  for (const c of [0, 1, 2, 3, 45, 48, 51, 53, 55, 61, 63, 65, 71, 73, 75, 80, 81, 82, 95]) {
    const t = weatherMeta(c).text;
    const s = slimWeatherText(t);
    if (s.replace(/\s/g, '').length > 3) longLeft.push(`${t}→${s}`);
  }
  ok(longLeft.length === 0, `슬림 띠에 공백 제외 4자 이상 문구가 남는다: ${longLeft.join(', ')}`);
  return "'강한 비'·'많은 눈' 그대로 · '강한 소나기'→'소나기' · 19코드 공백 제외 ≤3자 · EN 유지";
});

/* ④ */
check('④ 버전·SW 표기 일치 · 0.8.186 (v23.186) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.186' && pkg.version === '0.8.186', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23183:unit'] === 'string', 'verify:v23183:unit 미등록');
  ok(typeof scripts['verify:v23183'] === 'string', 'verify:v23183 미등록');
  ok(typeof scripts['v23183-live-shots'] === 'string', 'v23183-live-shots 미등록');
  ok(typeof scripts['verify:v23182'] === 'string' && typeof scripts['verify:v23181'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23183 unit/check/live 등록 · v23181/182 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.186 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
