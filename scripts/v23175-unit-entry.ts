/**
 * v23.184 단위 검증 — 디자인·UI 개편 43탄 (무료·웹 범위 · 정기 회차).
 *   ① 03 지도 360 — 자동 스크롤 상한(고정 헤더 아래로 카드 윗줄을 넘기지 않음 · LAYOUT.mapCardTopGap) ·
 *      ≤380 카드 세로 압축(헤더 py-1 · 컨트롤 pb-1/pt-0.5 · 높이조절 h-4 · 노트 py-0 · 폴백 mb-1 · 구간 py-1.5 · 액션바 pt-0.5) · main pb 64.
 *   ② 05b — 페이드 제거(구분선·흰 바탕) · 320 두 줄째 앞점(●) 숨김(• … → • … 중복 해소).
 *   ③ 05h·03d — 상태 문구('이슬비') 복원(숨김 조건 제거) · '예보 밖' 알약 대비(bg #E1E9F3 · #334155 · ring) ·
 *      03d 노트 알약 대비(#E5EDF6 · #3B4A5A) · 슬림 띠 시각 '현지' 낱말 → 시간만(aria-label 유지).
 *   ④ 03d 첫 일정 토스트 — 상단 알약(placement:'top' · hint:false) · 문구 '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원'(중복 해소).
 *   ⑤ 05c — 견본 리포트 세로 압축(p-2.5 · py-0.5 행 · mt-1.5 · leading-snug) → 390 에서 스크롤 0.
 *   ⑥ 버전 0.8.184 (v23.184) · SW moaplan-v23.184 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23175:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { LAYOUT } from '../src/lib/layout';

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
check('① 03 지도 360 — 자동 스크롤 고정 헤더 상한 · ≤380 카드 세로 압축 · main pb 64', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(LAYOUT.mapCardTopGap === 6, 'LAYOUT.mapCardTopGap 이 6 이 아니다');
  ok(rm.includes("document.querySelector('header[data-testid=\"plan-header\"]') ?? document.querySelector('header.sticky')"), '고정 헤더(plan-header 우선)를 읽지 않는다');
  ok(rm.includes('const headroom = cardTop >= ceiling ? Math.floor(cardTop - ceiling) : Math.ceil(overlapPx);'), '고정 헤더 상한(headroom · 돔 아래로 안 넘김) 계산이 없다');
  ok(rm.includes('window.scrollBy(0, Math.min(Math.ceil(overlapPx), Math.max(0, headroom)));'), '상한을 적용한 scrollBy 가 아니다');
  ok(ps.includes('data-testid="plan-header"'), 'PlanScreen 헤더에 plan-header testid 가 없다');
  ok(rm.includes('px-3 py-2 max-[380px]:py-1'), '지도 카드 헤더 ≤380 py-1 이 없다');
  ok(rm.includes('px-2.5 pb-1.5 pt-1 max-[380px]:pb-1 max-[380px]:pt-0.5'), '지도 컨트롤 바 ≤380 압축이 없다');
  ok(rm.includes('px-3 py-0.5 max-[380px]:py-0') && rm.includes('mb-2 flex items-center justify-center max-[380px]:mb-1'), '지도 노트 ≤380 압축이 없다');
  ok(rm.includes('px-3 py-2 max-[380px]:py-1.5 [-ms-overflow-style:none]'), '구간 줄 ≤380 py-1.5 가 없다');
  const rh = code('src/components/map/MapResizeHandle.tsx');
  ok(rh.includes('flex h-6 w-full touch-none select-none items-center justify-center max-[380px]:h-4 max-[380px]:before:absolute max-[380px]:before:inset-x-0 max-[380px]:before:-bottom-1 max-[380px]:before:-top-1 max-[380px]:before:content-[\'\']'), '높이 조절 핸들 ≤380 h-4·히트 보강(±4px → 24px)이 없다');
  ok(ps.includes('pb-[calc(env(safe-area-inset-bottom,0px)+64px)] pt-1'), 'main 하단 여백이 64px 가 아니다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('timeline-action-bar flex items-stretch gap-1.5 pt-1 max-[380px]:pt-0.5'), '액션 바 ≤380 pt-0.5 가 없다');
  return 'mapCardTopGap 6 · header.sticky 상한 · ≤380 압축 5곳 · main pb 64';
});

/* ② */
check('② 05b — 페이드 제거(구분선·흰 바탕) · 320 두 줄째 앞점 숨김', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(!pm.includes('before:bg-[linear-gradient(to_top,#fff_0%,#fff_55%,rgba(255,255,255,0)_100%)]'), '20px 페이드 그라데이션이 남았다');
  ok(pm.includes('className="sticky -bottom-5 -mx-5 mt-2.5 border-t border-[#EEF1F5] bg-white px-5 pb-4 pt-2.5 max-[340px]:pb-3 max-[340px]:pt-2"'), '고정 CTA 띠 클래스가 다르다');
  /* v23.184 ② — 상태 띠 불릿 중복 정리: 출시 후 문장의 금색 앞점 자체를 걷었다(앞점은 초록 하나). */
  ok(!pm.includes('rounded-full bg-[#B08A3E]'), '출시 후 금색 앞점이 남아 있다(v23.184 불릿 중복 정리)');
  ok(pm.includes('rounded-full bg-[#3A7B64]" aria-hidden="true"') || pm.includes('rounded-full bg-[#3A7B64] " aria-hidden="true"'), '첫 줄 앞점(#3A7B64)이 사라졌다');
  return '페이드 0 · border-t 흰 바 · 앞점 1개(초록)';
});

/* ③ */
check("③ 05h·03d — 상태 문구 복원 · '예보 밖' 알약 대비 상향 · 슬림 시각 '현지' → 시간만 + aria-label", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(!tb.includes("compactWeatherNow ? 'hidden' : ''"), '상태 문구 숨김 조건이 남았다');
  ok(tb.includes('className="min-w-0 truncate text-ink-soft"\n                    data-testid="travelbar-weather-text"'), '상태 문구 span 이 없다');
  ok(tb.includes('rounded-full bg-[#E1E9F3] px-1 py-[1px] text-[12px] font-bold leading-tight text-[#334155] ring-1 ring-inset ring-[#C2D1E3] max-[340px]:hidden'), '05h 예보 밖 알약 대비 클래스가 다르다');
  ok(tb.includes('rounded-full bg-[#E5EDF6] px-2 py-1 text-[12px] font-semibold text-[#3B4A5A] ring-1 ring-inset ring-[#C9D6E6]'), '03d 예보 밖 노트 알약 대비 클래스가 다르다');
  ok(!tb.includes('bg-[#F2F5F9] px-0.5 py-[1px]'), '옛 옅은 예보 밖 알약이 남았다');
  ok(tb.includes('aria-label={`${tr(\'현지\', \'local\')} ${localTimeHHMM(planTz, clock)}`}'), '슬림 시각 aria-label 이 없다');
  ok(tb.includes('{localTimeHHMM(planTz, clock)}\n                </span>'), '슬림 시각이 시간만 표기로 바뀌지 않았다');
  ok(tb.includes('disabled:cursor-default max-[380px]:gap-x-px') && tb.includes('active:opacity-70 max-[380px]:gap-x-px') && tb.includes('font-extrabold max-[380px]:px-0.5'), '≤380 간격 미세 조정이 없다');
  return '상태 문구 복원 · 알약 #E1E9F3/#334155 · 03d #E5EDF6/#3B4A5A · 시각 aria-label';
});

/* ④ */
check("④ 03d 첫 일정 토스트 — 상단 알약 · 문구 '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원'", () => {
  const np = code('src/components/NewPlanSheet.tsx');
  ok((np.match(/백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원/g) ?? []).length === 2, '새 토스트 문구가 두 경로에 없다');
  ok((np.match(/placement: 'top', hint: false/g) ?? []).length >= 4, '상단 알약 옵션이 두 경로에 없다');
  ok(!np.includes('이 기기에만 저장돼요 · 백업 파일 저장은 마이에서'), '옛 중복 토스트 문구가 남았다');
  ok(np.includes("'Back up in My · restore the backup file on a new device'"), '영문 토스트 문구가 없다');
  return '토스트 2곳 상단 알약 · 새 문구';
});

/* ⑤ */
check('⑤ 05c 견본 리포트 — 세로 압축(p-2.5 · py-0.5 행 · mt-1.5 · leading-snug) · 문구·testid 유지', () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes('className="mt-2 rounded-2xl border border-[#DDE3EA] bg-white p-2.5 shadow-sm"\n            data-testid="sample-report-page"'), '리포트 페이지 p-2.5 가 아니다');
  ok(sp.includes('rounded-lg bg-[#F7F8FA] px-2 py-0.5 text-[10px]'), '통화 행 py-0.5 가 아니다');
  ok(sp.includes('rounded-lg bg-[#F7F8FA] px-2 py-1">\n                  <p className="text-[9px] font-bold text-ink-faint">'), '3칸 요약 py-1 이 아니다');
  ok(sp.includes('items-center border-t border-[#F2F4F6] px-2 py-0.5 text-[10px]'), '명단 행 py-0.5 가 아니다');
  ok(sp.includes('mt-1.5 rounded-lg bg-[#F7F8FA] px-2 py-1 text-[9.5px] leading-snug text-ink-mute" data-testid="sample-report-export-note"'), '내보내기 안내 압축이 없다');
  ok(sp.includes('mt-1 px-1 text-[9.5px] leading-snug text-ink-mute" data-testid="sample-report-rounding-note"'), '반올림 주석이 없다');
  ok(sp.includes('mt-0.5 px-1 text-[9.5px] leading-snug text-ink-mute" data-testid="sample-report-fx-note"'), '환율 주석이 없다');
  ok(sp.includes('견본은 기준 환율(¥100 = 927원)로 계산한 예시예요 — 실제 정산은 지출을 기록한 날의 환율을 써요.'), '환율 설명 문구가 바뀌었다');
  return 'p-2.5 · 행 py-0.5 · mt-1.5 · leading-snug · 문구 유지';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.184 (v23.184) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.184' && pkg.version === '0.8.184', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23175:unit'] === 'string', 'verify:v23175:unit 미등록');
  ok(typeof scripts['verify:v23175'] === 'string', 'verify:v23175 미등록');
  ok(typeof scripts['v23175-live-shots'] === 'string', 'v23175-live-shots 미등록');
  ok(typeof scripts['verify:v23174:unit'] === 'string' && typeof scripts['verify:v23174'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23175 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.184 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
