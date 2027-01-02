/**
 * v23.196 단위 검증 — 디자인·UI 개편 41탄 (무료·웹 범위 · 새벽 집중 회차).
 *   ① 05h·03d 밤 아이콘 — is_day=0 이면 구름 조금(2)도 🌙(달) · WeatherInfo.night · 그림자 대비 · title '현지 밤'.
 *   ② 05b — '개인정보처리방침' 표기 전역 통일 · 펼침 단서 라벨을 접이식 헤더와 같은 말('견본·무료 비교·이용 안내 펼쳐 보기')로 ·
 *      320(≤340) 페이드 20px 유지(반잘림 완화).
 *   ③ 03 — 외부 지도 링크 문구 통일('구글맵에서 열기' 하나로) · 하단 아이콘 전용 버튼에 눈글자('보관함'·'순서').
 *   04 05c — 견본 고정 기준 환율 설명(sample-report-fx-note).
 *   05 04d — 홈 하단 '백업 파일 저장 · 마이에서' 구분 설명(home-store-footer-hint).
 *   ⑥ 버전 0.8.196 (v23.196) · SW moaplan-v23.196 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23173:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { nightWeatherEmoji, parseOpenMeteo } from '../src/lib/weather';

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
check("① 05h·03d 밤 아이콘 — is_day=0 구름 조금도 🌙 · WeatherInfo.night · 그림자 대비 · title '현지 밤'", () => {
  const w = code('src/lib/weather.ts');
  ok(w.includes('night?: boolean;'), 'WeatherInfo.night 가 없다');
  ok(nightWeatherEmoji(0, '☀️') === '🌙' && nightWeatherEmoji(1, '🌤️') === '🌙' && nightWeatherEmoji(2, '⛅') === '🌙', '밤 아이콘(0/1/2)이 🌙 가 아니다');
  ok(nightWeatherEmoji(51, '🌦️') === '🌧️' && nightWeatherEmoji(3, '☁️') === '☁️' && nightWeatherEmoji(95, '⛈️') === '⛈️', '밤 아이콘 나머지 매핑이 다르다');
  const payload = (isDay?: number, code0 = 2) => ({ current: { temperature_2m: 4, weather_code: code0, ...(isDay === undefined ? {} : { is_day: isDay }) }, daily: { time: ['2026-12-31'], weather_code: [code0], temperature_2m_max: [8], temperature_2m_min: [2] } });
  const night = parseOpenMeteo(payload(0), '오사카')?.current;
  ok(night?.night === true, 'is_day=0 에 night=true 가 아니다');
  ok(night?.emoji === '🌙', `밤 구름 조금(2) 아이콘이 ${night?.emoji}`);
  const day = parseOpenMeteo(payload(1), '오사카')?.current;
  ok(day?.night === false && day?.emoji === '⛅', `낮 구름 조금이 ${day?.night}/${day?.emoji}`);
  ok(parseOpenMeteo(payload(undefined), '오사카')?.current?.night === false, 'is_day 없음(옛 캐시)이 밤으로 떨어진다');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('data-testid="travelbar-weather-emoji"') && tb.includes('data-testid="travelbar-weather-emoji-lg"'), '밤 아이콘 testid 가 없다');
  ok((tb.match(/data-night=\{weather\.night \? '1' : '0'\}/g) ?? []).length === 2, 'data-night 표시(슬림·03d 두 곳)가 없다');
  ok((tb.match(/drop-shadow-\[0_1px_1px_rgba\(15,23,42,0\.45\)\]/g) ?? []).length === 2, '밤 아이콘 그림자 대비 클래스가 없다');
  ok(tb.includes("title={weather.night ? tr('현지 밤', 'Night here') : undefined}"), '현지 밤 title 이 없다');
  return 'is_day=0 → night=true · 코드 0/1/2 → 🌙 · 슬림·03d 그림자 + title 현지 밤';
});

/* ② */
check("② 05b — '개인정보처리방침' 통일 · 단서 라벨=접이식 헤더 · 페이드 0(구분선·흰 바탕 · v23.196 ④)", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes("tr('개인정보처리방침', 'Privacy')") && pm.includes("tr('개인정보처리방침 열기', 'Open the privacy policy')"), '05b 직링크가 개인정보처리방침으로 통일되지 않았다');
  ok(!read('src/components/ProModal.tsx').includes('개인정보 처리방침'), '05b 에 띄어 쓴 개인정보 처리방침이 남았다');
  ok(pm.includes("tr('견본·무료 비교·이용 안내 펼쳐 보기', 'Open samples, free compare & details')"), '05b 단서 라벨이 헤더와 같은 말로 바뀌지 않았다');
  ok(pm.includes("tr('견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내', 'Open samples, free compare & details — price, billing and refund details')"), '05b 단서 aria-label 이 바뀌지 않았다');
  ok(pm.includes("tr('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)'") || pm.includes('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)'), '접이식 헤더 라벨이 없다');
  ok(!pm.includes('견본·환불 안내 펼쳐 보기'), '옛 단서 라벨이 남았다');
  ok(!pm.includes('max-[340px]:before:-top-2') && !pm.includes('max-[340px]:before:h-2'), '≤340 페이드 축소(8px)가 남았다');
  ok(!pm.includes('linear-gradient(to_top,#fff_0%,#fff_55%,rgba(255,255,255,0)_100%)'), 'v23.196 ④ 에서 페이드를 걷었다(구분선·흰 바탕)');
  ok(pm.includes('className="sticky -bottom-5 -mx-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-4 pt-2.5 max-[340px]:pb-3 max-[340px]:pt-2"'), '고정 CTA 띠가 구분선·흰 바탕이 아니다');
  const i18n = read('src/lib/i18n.ts');
  ok(!i18n.includes('개인정보 처리방침'), 'i18n 에 띄어 쓴 표기가 남았다');
  return '개인정보처리방침 · 단서=견본·무료 비교·이용 안내 펼쳐 보기 · 페이드 0(구분선·흰 바탕 · v23.196 ④)';
});

/* ③ */
check("③ 03 지도 링크 문구 통일('구글맵에서 열기') · 하단 아이콘 버튼 눈글자('보관함'·'순서')", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(tl.includes("tr('구글맵 평점·영업시간 보기', 'Google Maps ratings & hours')"), '카드 출처 링크가 구글맵에서 열기로 바뀌지 않았다');
  ok(!read('src/components/plan/TimelineTab.tsx').includes('구글맵에서 확인'), '구글맵에서 확인이 남았다');
  ok(rm.includes("trText('구글맵에서 열기', 'Open in Google Maps')"), '1곳 알약이 구글맵에서 열기로 바뀌지 않았다');
  ok(!read('src/components/plan/RouteMap.tsx').includes('구글맵에서 보기'), '구글맵에서 보기가 남았다');
  ok(tl.includes("tr('보관함', 'Stash')") && tl.includes("tr('순서', 'Order')"), '하단 아이콘 버튼 눈글자가 없다');
  ok((tl.match(/flex-col items-center justify-center gap-\[2px\]/g) ?? []).length === 2, '하단 보조 버튼 두 곳이 아이콘+눈글자 배치가 아니다');
  ok(tl.includes("aria-label={tr('공동보관함에서 장소 담기', 'Pick places from the shared stash')}") && tl.includes("aria-label={t('timeline.bulkOrder')}"), '하단 버튼 aria-label 이 사라졌다');
  return "열기 하나로 통일 · 보관함/순서 눈글자 + aria-label 유지";
});

/* ④ */
check("④ 05c — 견본 고정 기준 환율 설명(sample-report-fx-note) · 반올림 주석 유지", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes('data-testid="sample-report-fx-note"'), 'sample-report-fx-note 가 없다');
  ok(sp.includes("'견본은 기준 환율(¥100 = 927원)로 계산한 예시예요 — 실제 정산은 지출을 기록한 날의 환율을 써요.'"), '견본 환율 설명 문구가 다르다');
  ok(sp.includes('data-testid="sample-report-rounding-note"') && sp.includes('¥98,400 ÷ 100 × 927 = ₩912,168.'), '반올림 주석이 깨졌다');
  ok(sp.includes('(¥100 = 927원)'), '100단위 환율 표기가 없다');
  return '견본 기준 환율(1 JPY = 9.27원) 설명 한 줄 추가 · 반올림 주석 유지';
});

/* ⑤ */
check("⑤ 04d — 홈 하단 '백업 파일 저장 · 마이에서' 구분 설명(home-store-footer-hint)", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes('data-testid="home-store-footer-hint"'), 'home-store-footer-hint 가 없다');
  ok(hs.includes("tr('· 마이에서', '· in My')"), '구분 눈글자가 다르다');
  ok(hs.includes("title={tr('마이페이지의 백업·복원에서 이 기기의 일정을 JSON 파일로 내보내요'"), 'title 설명이 없다');
  ok(hs.includes("data-testid=\"home-store-footer\""), 'home-store-footer 가 사라졌다');
  return '하단 링크에 · 마이에서 + title JSON 내보내기 설명';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.196 (v23.196) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.196' && pkg.version === '0.8.196', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23173:unit'] === 'string', 'verify:v23173:unit 미등록');
  ok(typeof scripts['verify:v23173'] === 'string', 'verify:v23173 미등록');
  ok(typeof scripts['v23173-live-shots'] === 'string', 'v23173-live-shots 미등록');
  ok(typeof scripts['verify:v23172:unit'] === 'string' && typeof scripts['verify:v23172'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23173 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.196 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
