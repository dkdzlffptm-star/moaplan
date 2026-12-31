/**
 * v23.176 단위 검증 — 디자인·UI 개편 42탄 (무료·웹 범위 · 정기 회차).
 *   ① 03 하단 액션 바 — '보관함'·'순서' 눈글자 10px · 버튼 48px(h-12) · 간격 2px · 바 아래 패딩 8px · 지도 펼침 시 자동 스크롤.
 *   ② 05b — 펼침 페이드 20px(아래 55% 불투명 흰색) · 공정 고지 keep-all · 무료 기준 줄 keep-all · 접힘 헤더 '펼쳐 보기'.
 *   ③ 05c — 환율 단위 100단위(¥100 = 927원) 통일 · 반올림 산술 ÷100×927 · 하단 안내·CTA sticky 고정.
 *   ④ 05h·03d — 밤 아이콘 짙은 남색 알약(#26364D) · 03d '밤' 눈표기 · 05h '예보 밖' 칩(점 제거).
 *   ⑤ 첫 일정 토스트 문구 정리('이 기기에만 저장돼요 · 백업 파일 저장은 마이에서') · 마이 하단 여백 104px.
 *   ⑥ 버전 0.8.176 (v23.176) · SW moaplan-v23.176 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23174:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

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
check("① 03 하단 액션 바 — '보관함'·'순서' 10px 눈글자 · 버튼 48px · 간격 2px · 바 아래 패딩 8px · 지도 펼침 자동 스크롤", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('data-testid="timeline-action-bar"'), '액션 바 testid 가 없다');
  ok((tl.match(/flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-\[2px\]/g) ?? []).length === 2, '하단 보조 버튼 두 곳이 h-12·gap-2px 가 아니다');
  ok(tl.includes("text-[10px] font-bold leading-none\" aria-hidden=\"true\">{tr('보관함', 'Stash')}"), "보관함 눈글자가 10px 가 아니다");
  ok(tl.includes("text-[10px] font-bold leading-none\" aria-hidden=\"true\">{tr('순서', 'Order')}"), "순서 눈글자가 10px 가 아니다");
  ok(!tl.includes('text-[9px] font-bold leading-none" aria-hidden="true">{tr(\'보관함\''), '옛 9px 보관함 눈글자가 남았다');
  ok(tl.includes('min-h-[48px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn bg-brand'), '장소 추가 버튼이 48px 가 아니다');
  const css = read('src/index.css');
  ok(css.includes('padding-bottom: max(0.5rem, env(safe-area-inset-bottom, 0px));'), '액션 바 아래 패딩 8px 가 아니다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('const showWas = useRef(show);') && rm.includes('const rising = show && !showWas.current;'), '지도 펼침(show) 상승 에지 자동 스크롤이 없다');
  return '눈글자 10px · 버튼 h-12(48) · 바 아래 8px · 지도 펼침 시 scrollSegmentsAboveNav';
});

/* ② */
check('② 05b — 펼침 페이드 0(구분선·흰 바탕 · v23.176 ④) · 공정 고지·무료 기준 줄 keep-all', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(!pm.includes('linear-gradient(to_top,#fff_0%,#fff_55%,rgba(255,255,255,0)_100%)'), 'v23.176 ④ 에서 20px 페이드를 걷었다');
  ok(pm.includes('className="sticky -bottom-5 -mx-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-4 pt-2.5 max-[340px]:pb-3 max-[340px]:pt-2"'), '고정 CTA 띠가 구분선·흰 바탕이 아니다');
  ok(pm.includes('data-testid="pro-free-basis">') && pm.includes('<span className="break-keep">'), '무료 기준 줄 keep-all 이 없다');
  ok(pm.includes('className="mt-0.5 break-keep text-[12px] leading-snug text-ink-soft" data-testid="pro-fair-use"'), '공정 사용 고지 keep-all 이 없다');
  ok(pm.includes("tr('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)'") || pm.includes('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)'), '접이식 헤더 라벨이 없다');
  ok(pm.includes('data-testid="pro-accordion-open-hint"') && pm.includes("tr('펼쳐 보기', 'Open')") && pm.includes('group-open:hidden max-[340px]:hidden'), '접힘 헤더 펼쳐 보기 단서가 없다');
  return '페이드 0(구분선·흰 바탕 · v23.176 ④) · keep-all · 헤더 라벨 유지 · 펼쳐 보기 단서';
});

/* ③ */
check('③ 05c — 환율 100단위(¥100 = 927원) 통일 · 반올림 산술 ÷100×927 · 하단 안내·CTA sticky 고정', () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(!read('src/components/plan/SamplePreviewSheet.tsx').includes('1 JPY'), '1 JPY 표기가 남았다');
  ok(sp.includes('(¥100 = 927원)'), '¥100 = 927원 표기가 없다');
  ok(sp.includes('견본은 기준 환율(¥100 = 927원)로 계산한 예시예요'), '환율 설명 문구가 다르다');
  ok(sp.includes('¥98,400 ÷ 100 × 927 = ₩912,168.'), '반올림 주석 산술이 ÷100×927 이 아니다');
  ok(sp.includes('(¥100 = 927 KRW)'), '영문 환율 설명이 ¥100 = 927 KRW 가 아니다');
  ok(sp.includes('data-testid="sample-preview-footer-bar"') && sp.includes('sticky -bottom-5 -mx-5 -mb-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-5 pt-0.5'), '하단 sticky 바가 없다');
  ok(sp.includes('className="mt-2.5 text-center text-[12px] leading-relaxed text-ink-soft" data-testid="sample-preview-footer"') && sp.includes('data-testid="sample-preview-try-pass"'), '하단 안내/CTA 가 사라졌다');
  return '¥100 = 927원 · ÷100×927 = ₩912,168 · sticky 하단 바';
});

/* ④ */
check("④ 05h·03d — 밤 아이콘 짙은 남색 알약 · 03d '밤' 눈표기 · 05h '예보 밖' 칩", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok((tb.match(/rounded-full bg-\[#26364D\] px-\[5px\] py-\[1px\] text-white drop-shadow-\[0_1px_1px_rgba\(15,23,42,0\.45\)\]/g) ?? []).length === 1, '03d 밤 아이콘 남색 알약이 없다');
  ok((tb.match(/rounded-full bg-\[#26364D\] px-\[2px\] py-\[1px\] text-white drop-shadow-\[0_1px_1px_rgba\(15,23,42,0\.45\)\]/g) ?? []).length === 1, '05h 밤 아이콘 남색 알약이 없다');
  ok(tb.includes('data-testid="travelbar-weather-night"') && tb.includes("{tr('밤', 'Night')}") && tb.includes('rounded-full bg-[#EEF2F8] px-1 py-[1px] text-[12px] font-bold leading-none text-ink-soft'), "03d '밤' 눈표기가 없다");
  ok(tb.includes('data-testid="travelbar-weather-out"') && tb.includes('rounded-full bg-[#E1E9F3] px-0.5 py-[1px] text-[12px] font-bold leading-tight text-[#334155] ring-1 ring-inset ring-[#C2D1E3] max-[340px]:hidden'), '05h 예보 밖 칩이 없다');
  ok(!tb.includes('travelbar-weather-out-dot'), '옛 예보 밖 가운뎃점이 남았다');
  ok((tb.match(/data-night=\{weather\.night \? '1' : '0'\}/g) ?? []).length === 2, 'data-night 표시가 2곳이 아니다');
  return '밤 알약(#26364D) 2곳 · 03d 밤 눈표기 · 05h 예보 밖 칩';
});

/* ⑤ */
check("⑤ 첫 일정 토스트 문구 정리(v23.176 ④ 상단 알약 · 중복 해소) · 마이 하단 여백 104px", () => {
  const np = read('src/components/NewPlanSheet.tsx');
  ok((np.match(/백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요/g) ?? []).length === 2, '새 토스트 문구가 두 경로에 없다(v23.176 ④)');
  ok(!np.includes('이 기기에만 저장돼요 · 백업 파일 저장은 마이에서'), '옛 중복 토스트 문구가 남았다');
  ok(np.includes("'Back up in My · on a new device, restore from the backup file'"), '영문 토스트 문구가 없다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('pb-[calc(env(safe-area-inset-bottom,0px)+104px)]') && ss.includes('space-y-2 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+104px)] pt-2'), '마이 하단 여백이 104px 가 아니다');
  return '토스트 2곳 새 문구 · 마이 pb 104px';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.176 (v23.176) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.176' && pkg.version === '0.8.176', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23174:unit'] === 'string', 'verify:v23174:unit 미등록');
  ok(typeof scripts['verify:v23174'] === 'string', 'verify:v23174 미등록');
  ok(typeof scripts['v23174-live-shots'] === 'string', 'v23174-live-shots 미등록');
  ok(typeof scripts['verify:v23173:unit'] === 'string' && typeof scripts['verify:v23173'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23174 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.176 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
