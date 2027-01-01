/**
 * v23.191 단위 검증 — 모아플랜 금요 컨설팅(협업·공유·N빵 정산·보관함·준비물) + 52탄 잔존 1순위 병목.
 *   ① 05 게스트 저장 시트 ↔ 06a 마이 Google 문구 모순 해소(사실: 두 화면의 Google 버튼은
 *      supabase.auth.linkIdentity = 지금 익명 계정에 Google 신원 연결 → uid 유지 → 지금 일정 그대로 이어짐.
 *      카카오는 signInWithIdToken = 새 계정) — 05 안내 문구를 06a 와 같은 사실로 통일.
 *   ② 05 노란 카카오 버튼(#FEE500 풀와이드) 시각 경합 완화 — 흰 바탕·회색 테두리 보조 + 왼쪽 20px 노란 심볼 칩.
 *      06a 마이 카카오 버튼도 같은 위계(흰 바탕 + 노란 심볼 칩)로 통일. Google 은 브랜드 테두리 보조.
 *   ③ 일정 공유 시트 게스트 노란 띠 문구 정합('이 기기에만 자동 저장돼요 · Google 연결하면 그대로 이어져요').
 *   ④ 공유 링크 랜딩(#/s/<slug>) 받은 사람 중심 순서 — 장소 타임라인 카드가 지도(share-route-map)보다 먼저.
 *   ⑤ 준비물 날씨 추천 정직성 — 예보 범위 밖(현재 날씨 기준)이면 '최저 7°'가 아니라 '현재 7°'.
 *   ⑥ 버전 0.8.191 (v23.191) · SW moaplan-v23.191 · 검사 3종 등록.
 *
 *   npm run verify:v23185:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { recommendPacking } from '../src/lib/packing';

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
check("① 05 ↔ 06a Google 문구 통일 — 05 안내 'Google은 지금 일정 그대로 이어져요. 카카오는 새 계정이에요.' · 옛 'Google은 지금 일정 그대로 이어져요' 0 · 06a 구분선 문장 유지", () => {
  const g = read('src/components/GuestSaveSheet.tsx');
  ok(g.includes("'Google은 백업 없이 1탭으로 이어져요.'") && g.includes("'카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요.'"), '05 로그인 안내 문구가 다르다');
  ok(g.includes("'Google carries on in one tap, no backup.'") && g.includes("'Kakao starts a new account — move plans with the 1→2→3 backup above.'"), '05 EN 안내 문구가 다르다');
  ok(!code('src/components/GuestSaveSheet.tsx').includes('로그인해도 이 일정은 계정으로 안 넘어가요'), '옛 모순 문구가 남아 있다');
  ok(!g.includes('Signing in does not move this plan'), '옛 EN 모순 문구가 남아 있다');
  ok(g.includes('data-testid="guest-sheet-google-track"') && g.includes('data-testid="guest-sheet-kakao-track"'), '로그인 안내 testid 가 없다');
  /* 실제 동작 근거가 코드에 남아 있어야 한다 — linkGoogle → db.linkGoogle → linkIdentity */
  ok(g.includes('await db.linkGoogle?.();'), 'Google 연결(linkGoogle) 호출이 없다');
  const sb = code('src/services/supabaseBackend.ts');
  ok(sb.includes('auth.linkIdentity({') && sb.includes("provider: 'google'"), 'linkIdentity(google) 근거가 없다');
  const st = read('src/components/SettingsScreen.tsx');
  ok(st.includes("{tr('또는 · Google은 지금 일정 그대로 이어져요', 'or · Google keeps your plans here')}"), '06a 구분선 앞 조각이 바뀌었다');
  ok(st.includes("{tr('또는 · 카카오는 새 계정이에요', 'or · Kakao starts a new account')}"), '06a 구분선 뒤 조각이 바뀌었다');
  return '05 = 06a 같은 사실(Google 유지 · 카카오 새 계정) · linkIdentity(google) 근거 유지';
});

/* ② */
check('② 카카오 버튼 시각 경합 완화 — 05·06a 모두 흰 바탕·회색 테두리 보조 + 왼쪽 20px 노란(#FEE500) 심볼 칩 · 풀와이드 노란 채움 0 · Google 은 브랜드 테두리 보조', () => {
  const g = read('src/components/GuestSaveSheet.tsx');
  ok(!/bg-\[#FEE500\] py-2\.5 text-\[13px\] font-bold text-\[#191919\]/.test(g), '05 카카오 풀와이드 노란 채움이 남아 있다');
  ok(g.includes('flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-box bg-white py-2.5 text-[13px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA] disabled:opacity-60'), '05 카카오 보조 버튼 클래스가 다르다');
  ok(g.includes('data-testid="kakao-symbol-chip-05"') && g.includes('className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] bg-[#FEE500] text-[#191919]"'), '05 카카오 노란 심볼 칩이 없다');
  ok(g.includes("aria-label={tr('카카오로 로그인 — 새 계정으로 시작해요', 'Sign in with Kakao — starts a new account')}"), '05 카카오 aria 가 다르다');
  /* Google: 백업 전에도 브랜드 테두리·진한 글자(일정을 그대로 이어 가는 길) · 44px → 확인 뒤 48px */
  ok(g.includes("'flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-box bg-white px-2 py-2.5 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:opacity-60'") && g.includes("'flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-box bg-white px-2 py-2.5 text-[13px] font-bold text-ink ring-1 ring-brand-200 active:bg-[#F7F8FA] disabled:opacity-60'"), '05 Google 버튼 클래스(48/44 · ring-brand-200)가 다르다');
  ok(g.includes("aria-label={tr('Google로 로그인 — 백업 없이 1탭, 지금 일정 그대로 이어져요', 'Sign in with Google — one tap, no backup, keeps this plan as it is')}"), '05 Google aria 가 다르다');
  const st = read('src/components/SettingsScreen.tsx');
  ok(!/rounded-xl bg-\[#FEE500\] px-2 text-\[13px\] font-bold text-\[#191919\] active:scale/.test(st), '06a 카카오 풀와이드 노란 채움이 남아 있다');
  ok(st.includes('className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-white px-2 text-[13px] font-bold text-ink-soft ring-1 ring-[#E5E8EB] active:bg-[#F7F8FA] disabled:opacity-60"'), '06a 카카오 보조 버튼 클래스가 다르다');
  ok(st.includes('data-testid="kakao-symbol-chip-me"') && st.includes('className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px] bg-[#FEE500] text-[#191919]"'), '06a 카카오 노란 심볼 칩이 없다');
  return '05·06a 카카오 = 흰 바탕+회색 테두리+노란 20px 칩 · Google = ring-brand-200 · 노란 풀와이드 0';
});

/* ③ */
check('③ 일정 공유 시트 게스트 노란 띠 — \'이 기기에만 자동 저장돼요 · Google 연결하면 그대로 이어져요\' · 옛 \'공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원\' 0 · 백업 저장됨 분기·testid 유지', () => {
  const ps = read('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("tr('이 기기에만 자동 저장돼요 · Google 연결하면 그대로 이어져요', 'Saved on this device only · connect Google to keep it as is')"), '공유 시트 게스트 띠 문구가 다르다');
  ok(!ps.includes('공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원'), '옛 공유 전 백업 3단계 문구가 남아 있다');
  ok(ps.includes("tr('1 백업 파일 저장됨 · 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮겨요'"), '백업 저장됨 분기가 바뀌었다');
  ok(ps.includes('data-testid="share-guest-transfer"') && ps.includes('data-testid="share-store-reopen"'), '공유 시트 게스트 띠 testid 가 바뀌었다');
  return '공유 시트 게스트 띠 = Google 연결 안내 한 줄 · 백업 저장됨 분기 유지';
});

/* ④ */
check('④ 공유 링크 랜딩(#/s/<slug>) — 장소 타임라인 카드가 지도(share-route-map)보다 먼저 · RouteMap 설정(show/onToggle) 그대로 · 지도는 dayItems>0 일 때만', () => {
  const sh = read('src/components/ShareScreen.tsx');
  const listAt = sh.indexOf('<div className="mt-2 space-y-2">');
  const mapAt = sh.indexOf('data-testid="share-route-map"');
  ok(listAt > 0 && mapAt > 0, '장소 목록 또는 지도 상자가 없다');
  ok(listAt < mapAt, `장소 목록(${listAt})이 지도(${mapAt})보다 먼저가 아니다`);
  const mapBlock = sh.slice(mapAt - 300, mapAt + 420);
  ok(mapBlock.includes('show={mapOpen}') && mapBlock.includes('onToggle={() => setMapOpen((prev) => !prev)}'), 'RouteMap show/onToggle 이 바뀌었다');
  ok(mapBlock.includes('{dayItems.length > 0 && ('), '지도 조건(dayItems.length > 0)이 바뀌었다');
  ok(sh.includes('받은 사람 중심 정보 순서'), '순서 변경 주석이 없다');
  return `장소 카드 ${listAt} → 지도 ${mapAt} (DOM 순서)`;
});

/* ⑤ */
check("⑤ 준비물 날씨 추천 정직성 — basis 'now'(예보 범위 밖 · 현재 기온)이면 '현재 7°' · 기본(예보)은 '최저 7°' 그대로 · ChecklistTab 이 basis 를 넘긴다", () => {
  const nowCold = recommendPacking([{ tMin: 7, tMax: 7, precip: 0, code: 0 }], [], 'now');
  ok(nowCold.length === 1 && nowCold[0].id === 'cold', '현재 날씨 추위 묶음이 없다');
  ok(nowCold[0].reasonKo === '현재 7°', `현재 기준 추위 사유가 '현재 7°'가 아니다: ${nowCold[0].reasonKo}`);
  ok(nowCold[0].reasonEn === 'Now 7°', `EN 사유가 다르다: ${nowCold[0].reasonEn}`);
  const fcCold = recommendPacking([{ tMin: 7, tMax: 12, precip: 0, code: 0 }], []);
  ok(fcCold[0].reasonKo === '최저 7°' && fcCold[0].reasonEn === 'Low 7°', `기본(예보) 사유가 바뀌었다: ${fcCold[0].reasonKo}`);
  const nowHot = recommendPacking([{ tMin: 27, tMax: 27, precip: 0, code: 0 }], [], 'now');
  ok(nowHot.some((g) => g.id === 'hot' && g.reasonKo === '현재 27°'), '현재 기준 더위 사유가 다르다');
  const fcHot = recommendPacking([{ tMin: 20, tMax: 27, precip: 0, code: 0 }], []);
  ok(fcHot.some((g) => g.id === 'hot' && g.reasonKo === '최고 27°'), '예보 기준 더위 사유가 바뀌었다');
  const ck = read('src/components/plan/ChecklistTab.tsx');
  ok(ck.includes('recommendPacking(\n      weatherDays,\n      list.map((item) => item.text),\n      basis,\n    )'), 'ChecklistTab 이 basis 를 넘기지 않는다');
  return "now → '현재 7°' · forecast → '최저 7°' · ChecklistTab basis 전달";
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.191 (v23.191) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191' && pkg.version === '0.8.191', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23185:unit'] === 'string', 'verify:v23185:unit 미등록');
  ok(typeof scripts['verify:v23185'] === 'string', 'verify:v23185 미등록');
  ok(typeof scripts['v23185-live-shots'] === 'string', 'v23185-live-shots 미등록');
  ok(typeof scripts['verify:v23184'] === 'string' && typeof scripts['verify:v23183'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23185 unit/check/live 등록`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.191 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
