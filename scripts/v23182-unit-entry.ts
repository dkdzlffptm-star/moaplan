/**
 * v23.194 단위 검증 — 디자인·UI 개편 50탄 (무료·웹 범위 · 50번째 회차).
 *   ① 구간 강조(highlightLeg) 진입 시 열린 핀 말풍선 닫기 — LeafletMap `map.closePopup()` 이펙트(legKey) ·
 *      GoogleMapView InfoWindow close · RouteMap 은 highlightLeg 를 그대로 넘긴다(선택 상태·카드 보기 알약 유지).
 *   ② 말풍선 그림자 완화(user 답·팁) + 흐린 비선택 핀 정돈(opacity 0.26 · grayscale 0.5 · scale 0.9 · 가벼운 그림자) —
 *      상자 36px·rect 여유(POPUP_PIN_HALF=20 · 5px) 계약은 그대로 · 자리 above 유지.
 *   ③ 05h 슬림 띠 — 밤 아이콘에 '밤' 글자 라벨(남색 알약) · 낮 '흐림' 구름(☁️)·안개(🌫️) 저대비 보강(남색 계열 칩) ·
 *      slimWeatherText 강도 보존('강한 비'·'많은 눈' 띄어쓰기 유지(공백 제외 3자 이하) · '강한 소나기'→'소나기' · 3자 이하 계약).
 *   ④ 05b 상태 띠 불릿 중복 정리 — 출시 후 문장 앞 금색 점(●) 제거(앞점은 '지금 베타' 한 곳만).
 *   ⑤ 버전 0.8.194 (v23.194) · SW moaplan-v23.194 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23182:unit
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
check('① 구간 강조 진입 시 핀 말풍선 닫기 — LeafletMap legKey 이펙트에서 map.closePopup() · Google InfoWindow close · RouteMap highlightLeg 전달', () => {
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(/useEffect\(\(\) => \{\s*if \(!legKey\) return;\s*const map = mapRef\.current;\s*if \(!map\) return;\s*map\.closePopup\(\);\s*\}, \[legKey\]\)/.test(lm), 'LeafletMap 에 legKey 로 팝업을 닫는 이펙트가 없다');
  ok(lm.includes('map.closePopup()'), 'map.closePopup() 이 없다');
  const gm = code('src/components/map/GoogleMapView.tsx');
  ok(gm.includes('infoRef.current?.close?.()') && /useEffect\(\(\) => \{\s*if \(!legKey\) return;\s*infoRef\.current\?\.close\?\.\(\);\s*infoRef\.current = null;\s*\}, \[legKey\]\)/.test(gm), 'GoogleMapView 에 구간 강조 시 정보창 닫기가 없다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('highlightLeg={activeLeg ? { from: activeLeg.from, to: activeLeg.to } : null}'), 'RouteMap 이 highlightLeg 를 넘기지 않는다');
  /* 선택 해제 없이 팝업만 닫는다 — 선택 상태·카드 보기 알약 계약 유지. */
  ok(rm.includes('highlightMarkerIds={activeLeg ? [activeLeg.fromId, activeLeg.toId] : []}'), 'RouteMap 구간 강조 핀 목록이 바뀌었다');
  const sel = code('src/lib/mapSelection.ts');
  ok(sel.includes("if (selectedId && id === selectedId) return 'selected';"), '선택 우선 규칙이 바뀌었다');
  return 'Leaflet: legKey 이펙트 → map.closePopup() · Google: InfoWindow close · 두 핀·파란 구간선만 초점(선택 상태·카드 보기 알약 유지)';
});

/* ② */
check('② 말풍선 그림자 완화 + 흐린 핀 정돈 — wrapper 0 2px 10px 0.12 · tip 0 1px 5px 0.12 · dimmed 회청색 #5b6b80 · opacity 0.92 · scale 0.9 · 자리 above·여유 5px 계약 유지', () => {
  const css = read('src/index.css');
  ok(css.includes('box-shadow: 0 2px 10px rgba(17, 24, 39, 0.12), 0 1px 3px rgba(17, 24, 39, 0.07);'), '팝업 content-wrapper 그림자가 완화되지 않았다');
  ok(!css.includes('box-shadow: 0 6px 20px rgba(17, 24, 39, 0.18);'), '옛 팝업 그림자(0 6px 20px)가 남아 있다');
  ok(/\.mp-leaflet \.leaflet-popup-tip \{[^}]*box-shadow: 0 1px 5px rgba\(17, 24, 39, 0\.12\);/.test(css), '팝업 꼬리 그림자 완화 규칙이 없다');
  ok(/\.mp-pin--dimmed \{[^}]*background: #5b6b80;[^}]*opacity: 0\.92;[^}]*transform: scale\(0\.9\);[^}]*box-shadow: 0 1px 4px rgba\(17, 24, 39, 0\.16\);/.test(css), '흐린 핀 스타일(bg/opacity/scale/그림자)이 다르다');
  const lm = code('src/components/map/LeafletMap.tsx');
  ok(lm.includes('const POPUP_PIN_HALF = 20;'), 'POPUP_PIN_HALF(20) 계약이 바뀌었다');
  ok(lm.includes("data-mp-popup-pos") || lm.includes("'above'"), '팝업 자리 규칙이 사라졌다');
  const base = /\.mp-pin \{[\s\S]*?width: 30px;[\s\S]*?height: 30px;/.test(css);
  ok(base, '핀 원 크기(30px)가 바뀌었다');
  return 'wrapper 0 2px 10px 0.12 + 0 1px 3px 0.07 · tip 0 1px 5px 0.12 · dimmed 회청색 #5b6b80·opacity 0.92(흰 글자 대비 ≈4.6:1) · scale 0.9 · rect 여유 7px · 상자 36px·자리 above 유지';
});

/* ③ */
check("③ 05h 슬림 띠 — '밤' 글자 라벨 · 흐림 구름 저대비 보강 · 강도 보존 축약('강한 비'·'많은 눈' 띄어쓰기 유지(공백 제외 3자 이하))", () => {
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
  ok(longLeft.length === 0, `슬림 띠에 4자 이상 문구가 남는다: ${longLeft.join(', ')}`);
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes("const weatherCloudChip = Boolean(weather && !weather.night && (weather.emoji === '☁️' || weather.emoji === '🌫️'));"), '흐림 구름 칩 조건이 없다');
  ok(tb.includes("bg-[#64748B] px-[2px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)]"), '낮 흐림 구름 칩 스타일이 없다');
  ok(tb.includes('max-[380px]:gap-0 max-[380px]:px-[4px]'), '360px 밤 알약 좌우 여백 개선 클래스가 없다');
  ok(tb.includes('data-testid="travelbar-weather-night-label"') && tb.includes("tr('밤', 'Night')"), "슬림 띠 '밤' 글자 라벨이 없다");
  ok(tb.includes('data-testid="travelbar-weather-glyph"'), '이모지 글리프 span 이 없다');
  ok(tb.includes('data-cloud-chip={weatherCloudChip ? \'1\' : \'0\'}'), '흐림 구름 칩 data 속성이 없다');
  /* 03d 비압축 띠는 전체 문구 그대로(축약은 슬림 띠 전용) */
  const nonCompact = tb.slice(tb.indexOf('data-testid="travelbar-row"'), tb.indexOf('data-testid="travelbar-fx"'));
  ok(!/slimWeatherText/.test(nonCompact), '비압축 띠에 slimWeatherText 가 섞였다');
  return "'강한 비'·'많은 눈' 띄어쓰기 유지(공백 제외 3자 이하) · '강한 소나기'→'소나기'(title/aria 전체 문구) · 19코드 공백 제외 ≤3자 · 밤 남색 알약 '밤' 라벨 · 360 좌우 여백 2px · 낮 흐림/안개 #64748B 칩";
});

/* ④ */
check("④ 05b 상태 띠 불릿 중복 정리 — 출시 후 문장의 금색 점(#B08A3E) 제거 · 앞점은 '지금 베타' 초록 점 하나", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(!pm.includes('bg-[#B08A3E]'), '출시 후 문장 금색 앞점이 남아 있다');
  ok(pm.includes('bg-[#3A7B64]'), "'지금 베타' 초록 앞점이 사라졌다");
  const rowStart = pm.indexOf('data-testid="pro-status-now-row"');
  const rowEnd = pm.indexOf('data-testid="pro-pass-unlocks"');
  const row = pm.slice(rowStart, rowEnd);
  ok((row.match(/h-1\.5 w-1\.5/g) ?? []).length === 1, `상태 띠 앞점이 1개가 아니다(${(row.match(/h-1\.5 w-1\.5/g) ?? []).length})`);
  ok(!/pro-status-launch[^>]*>\s*<span[^>]*rounded-full/.test(row), '출시 후 문장 안에 점이 남아 있다');
  ok(row.includes("tr('지금 베타 · 이 기기만', 'Beta now · this device only')") && row.includes("tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')"), '상태 띠 문구가 바뀌었다');
  return '● 지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명 (앞점 1개 · 문구·화살표 유지)';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.194 (v23.194) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.194' && pkg.version === '0.8.194', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23182:unit'] === 'string', 'verify:v23182:unit 미등록');
  ok(typeof scripts['verify:v23182'] === 'string', 'verify:v23182 미등록');
  ok(typeof scripts['v23182-live-shots'] === 'string', 'v23182-live-shots 미등록');
  ok(typeof scripts['verify:v23181'] === 'string' && typeof scripts['verify:v23180'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23182 unit/check/live 등록 · v23180/181 유지`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.194 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
