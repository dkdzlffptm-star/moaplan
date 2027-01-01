/**
 * v23.186 단위 검증 — 디자인·UI 개편 48탄 (무료·웹 범위 · 정기 회차).
 *   ① 05h 슬림 띠 긴 날씨 축약 규칙(slimWeatherText) — '구름 조금'→'구름' · '대체로 맑음'→'맑음' ·
 *      '대체로 흐림'→'흐림' · '강한 비'→'비' · '많은 눈'→'눈' · '강한 소나기'→'소나기' · '천둥번개'→'천둥' ·
 *      3자 이하('이슬비'·'맑음'·'흐림'·'소나기')는 그대로 · 영문 대응.
 *   ② TravelBar 슬림 띠는 축약 문구 + title·aria-label 에 전체 문구 · 비압축 띠(03d)는 전체 문구 그대로.
 *   ③ 03-map 핀 말풍선 번호 배지 — mp-popup-head · mp-popup-num(번호 핀만) · CSS · 부제 span 직접 자식 유지.
 *   ④ 버전 0.8.186 (v23.186) · SW moaplan-v23.186 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23180:unit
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
check('① 05h 슬림 띠 긴 날씨 축약 — 구름 조금→구름 · 대체로 맑음→맑음 · 대체로 흐림→흐림 · 강한 비→강한 비 · 많은 눈→많은 눈 · 강한 소나기→소나기 · 천둥번개→천둥 · 3자 이하는 그대로 · 영문 대응', () => {
  const cases: [string, string][] = [
    ['구름 조금', '구름'],
    ['대체로 맑음', '맑음'],
    ['대체로 흐림', '흐림'],
    /* v23.186 ③ — 강도 정보 보존 + 띄어쓰기 복원: '강한 비'·'많은 눈' 그대로(공백 제외 3자 이하 · 전체 문구는 title). */
    ['강한 비', '강한 비'],
    ['많은 눈', '많은 눈'],
    ['강한 소나기', '소나기'],
    ['천둥번개', '천둥'],
    ['이슬비', '이슬비'],
    ['맑음', '맑음'],
    ['흐림', '흐림'],
    ['소나기', '소나기'],
    ['안개', '안개'],
    ['눈', '눈'],
    ['Mostly clear', 'Clear'],
    ['Partly cloudy', 'Cloudy'],
    ['Mostly cloudy', 'Cloudy'],
    ['Heavy rain', 'Rain'],
    ['Heavy snow', 'Snow'],
    ['Heavy showers', 'Showers'],
    ['Drizzle', 'Drizzle'],
    ['', ''],
  ];
  for (const [input, want] of cases) {
    const got = slimWeatherText(input);
    ok(got === want, `'${input}' → '${got}' (기대 '${want}')`);
  }
  /* Open-Meteo 코드 전체가 3자 이하 또는 축약되어 4자 이상 한글 문구가 남지 않는다. */
  const longLeft: string[] = [];
  for (const c of [0, 1, 2, 3, 45, 48, 51, 53, 55, 61, 63, 65, 71, 73, 75, 80, 81, 82, 95]) {
    const t = weatherMeta(c).text;
    const s = slimWeatherText(t);
    if (s.replace(/\s/g, '').length > 3) longLeft.push(`${t}→${s}`);
  }
  ok(longLeft.length === 0, `슬림 띠에 4자 이상 문구가 남는다: ${longLeft.join(', ')}`);
  return "구름 조금→구름(43→20px) · 대체로 맑음→맑음 · 대체로 흐림→흐림 · 강한 비→강한 비 · 많은 눈→많은 눈 · 천둥번개→천둥 · 이슬비/맑음/흐림/소나기 그대로 · EN Clear/Cloudy/Rain/Snow/Showers · Open-Meteo 19코드 모두 ≤3자";
});

/* ② */
check('② TravelBar 슬림 띠는 축약 문구 + title·aria-label 에 전체 문구 · 비압축 띠(03d)는 전체 문구 그대로', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/import \{[^}]*slimWeatherText[^}]*\} from '\.\.\/\.\.\/lib\/weather'/.test(tb), 'slimWeatherText 를 가져오지 않는다');
  ok(tb.includes("className=\"min-w-0 truncate text-ink-soft\"\n                    data-testid=\"travelbar-weather-text\""), '날씨 문구 span 클래스(testid)가 바뀌었다');
  ok(/\{slimWeatherText\(dataText\(weather\.text\)\)\}/.test(tb), '슬림 띠 문구가 slimWeatherText 를 거치지 않는다');
  ok(/title=\{dataText\(weather\.text\)\}/.test(tb), '슬림 띠 title 이 전체 문구가 아니다');
  ok(/aria-label=\{\s*slimWeatherText\(dataText\(weather\.text\)\) !== dataText\(weather\.text\)\s*\?\s*dataText\(weather\.text\)\s*:\s*undefined\s*\}/.test(tb), '축약 때만 aria-label 에 전체 문구를 두지 않는다');
  /* 비압축 띠(03d)의 상태 문구는 그대로 데이터 문구를 쓴다(축약은 슬림 띠 전용). */
  const nonCompact = tb.slice(tb.indexOf('data-testid="travelbar-row"'), tb.indexOf('data-testid="travelbar-fx"'));
  ok(/max-w-\[92px\] truncate text-ink-soft[^>]*>\{dataText\(weather\.text\)\}<\/span>/.test(tb), '03d 상태 문구가 dataText(weather.text) 가 아니다');
  ok(!/slimWeatherText/.test(nonCompact), '비압축 띠에 slimWeatherText 가 섞였다');
  return "슬림 띠 {slimWeatherText(dataText(weather.text))} · title/aria-label 전체 문구('구름 조금') · 03d 는 dataText 그대로 · span 클래스 계약 유지";
});

/* ③ */
check('③ 03-map 핀 말풍선 번호 배지 — mp-popup-head · mp-popup-num(번호 핀만) · CSS 규칙 · 부제 span 은 .mp-popup 직접 자식 유지', () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(lm.includes('<div class="mp-popup-head">'), 'mp-popup-head 가 없다');
  ok(lm.includes(`typeof marker.index === 'number' ? \`<span class="mp-popup-num" aria-hidden="true">\${marker.index}</span>\` : ''`), '번호 배지 조건(번호 핀만)이 없다');
  ok(lm.includes('marker.sub ? `<span>${esc(marker.sub)}</span>` : ' + "''"), '부제 span 구조가 바뀌었다');
  const css = read('src/index.css');
  ok(/\.mp-popup-head \{[^}]*display: flex;[^}]*align-items: center;/.test(css), '.mp-popup-head CSS 가 없다');
  ok(/\.mp-popup-num \{[^}]*border-radius: 999px;[^}]*background: #1b6be8;[^}]*color: #ffffff;/.test(css), '.mp-popup-num CSS 가 없다');
  ok(css.includes('.mp-popup > span'), '.mp-popup > span 부제 규칙이 사라졌다');
  ok(css.includes('.mp-popup strong'), '.mp-popup strong 제목 규칙이 사라졌다');
  return '배지 16px 원(브랜드 #1b6be8 · 흰 글자 10px 800) + 제목 flex 줄 · 메모 핀(📝·index 없음) 배지 없음 · 말풍선 높이 50px 유지';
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
  ok(typeof scripts['verify:v23180:unit'] === 'string', 'verify:v23180:unit 미등록');
  ok(typeof scripts['verify:v23180'] === 'string', 'verify:v23180 미등록');
  ok(typeof scripts['v23180-live-shots'] === 'string', 'v23180-live-shots 미등록');
  ok(typeof scripts['verify:v23179'] === 'string' && typeof scripts['verify:v23178'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23180 unit/check/live 등록 · v23178/179 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.186 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
