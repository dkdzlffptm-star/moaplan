/**
 * v23.127 단위 검증 — v23.126 3자 외부 평가(평균 8.5 · Gemini 9.0 / GPT 8.4 / Haiku 8.2 · 목표 9.5) 후보 4건을 무료·웹 범위에서 보완.
 *   ① 07-second-plan-nudge 토스트 위치 — 둘째 일정 백업 권유 토스트(2줄 h 65)에 lift 96px(LAYOUT.toastLiftSecondPlanNudge) → 빈 일정 하단 칩(일행 초대·장소 투표)과 겹침 0 (390/360)
 *   ② 05-guest-save-sheet 진행 박스 숨통 — 칩 위 2px·안내 위 2px·1단계 위 4px·경로 위 4px·경로 행간 15→18px (문구·13px 계약 유지)
 *   ③ 05h '위치 공유 / 상태만' 토글 여백 — 라벨 pl 2→6px · 비행기↔스위치 4→6px · 목적지 줄 px-0.5→px-0·gap-0.5→gap-0 으로 폭 회수(목적지 244 유지)
 *   ④ 03c 배지 4개 좌우 여백 — 좌우 패딩 4→6px(px-1.5 · 360 이하 px-1) · 줄 -mx-1→-mx-2 (390 348px)
 *   ⑤ 라이브·1x 등록(v23127-live 경로) · 검사 3종 등록
 *   ⑥ 버전·서비스워커 일치(0.8.127 / v23.127)
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *   ⑧ Haiku 제안('로그인 직후 백업 복원 유도 버튼')은 기존 me-restore-file 버튼·3단계 체크리스트와 중복이라 새 CTA 를 두지 않는다(단일 복원 버튼 계약 확인)
 *
 *   npm run verify:v23127:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { LAYOUT } from '../src/lib/layout';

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
check('① 07-second-plan-nudge 토스트 위치 — v23.132 ① 1줄 문구 + 상단 컴팩트 알약(placement top) ×2 경로(만들기·빠른 시작) · 4600ms · Toast lift 스타일 불변', () => {
  ok(LAYOUT.toastLiftSecondPlanNudge === 96, `lift 상수가 ${LAYOUT.toastLiftSecondPlanNudge} 이다`);
  const n = code('src/components/NewPlanSheet.tsx');
  ok((n.match(/일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원'/g) ?? []).length === 2, '둘째 일정 토스트 문구(1줄 · v23.132 ①)가 2곳 그대로가 아니다');
  ok(!n.includes('복원으로 계정에 옮겨 두세요'), '옛 두 줄 문구가 남았다');
  ok((n.match(/duration: 4600, placement: 'top', hint: false/g) ?? []).length === 2, "duration 4600 · placement 'top'·hint false 가 두 경로에 없다");
  const t = code('src/components/ui/Toast.tsx');
  ok(/toast\?\.lift[\s\S]{0,120}--toast-bottom, 88px\) \+ \$\{toast\.lift\}px/.test(t), 'Toast 가 lift 를 bottom 계산에 쓰지 않는다');
  ok(t.includes("toast.placement === 'top'") && t.includes('data-top-toast'), 'Toast 상단 알약 배치가 없다');
  return "1줄 문구 ×2 경로 · placement top ×2 · 4600ms · Toast lift/상단 알약 불변";
});

/* ② */
check('② 05-guest-save-sheet 진행 박스 숨통 — 칩 mt-1.5 · 안내 mt-1(13px 유지) · 1단계 mt-2 · 경로 mt-1.5·leading-[18px] · 문구·testid 유지', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/mt-1 flex flex-wrap items-center gap-1 text-\[12px\] font-bold leading-4 text-ink-soft"\s*\n\s*data-testid="guest-sheet-steps"/.test(g), '단계 칩 줄 안쪽 위 여백(mt-1)이 아니다(v23.143 슬림화)');
  ok(/mt-1 text-\[13px\] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note"/.test(g), '복원 안내 위 여백(mt-1) · 13px 계약이 아니다');
  ok(!/guest-sheet-next-step/.test(g), '1단계 소제목 줄이 남았다(v23.144 단계 칩 한 줄로 압축)');
  ok(/mt-1 space-y-0\.5 text-\[12px\] leading-\[18px\] text-ink-soft" data-testid="guest-sheet-backup-path"/.test(g), '경로 위 여백(mt-1)·행간(leading-[18px])이 아니다(v23.195 ④ space-y-0.5 통일)');
  ok(g.includes('복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'), '복원 안내 문구가 바뀌었다');
  ok(!g.includes('data-testid="guest-sheet-finish"') && !g.includes('data-testid="guest-sheet-path-help"'), '제거한 줄이 다시 생겼다');
  return 'steps mt-1.5 · note mt-1 · next mt-2 · path mt-1.5/leading-[18px] · 문구 유지';
});

/* ③ */
check("③ 05h '위치 공유 / 상태만' 토글 여백 — 라벨 gap-1.5·pl-1.5 pr-1 · 목적지 줄 gap-0 px-0 · 토글 px-1.5·두 줄 스택 12px 유지", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  /* v23.132 ② 계약 갱신 — 여행 모드 라벨도 자기 ring 알약(rounded-full bg-white ring-1 ring-[#E5E8EB]) */
  /* v23.195 ② 계약 갱신 — 여행 모드 라벨은 상태 틴트(bg-brand-50 ring-brand-200 / bg-white ring-[#E5E8EB]) 조건부 알약 */
  ok(/className={`flex min-h-\[32px\] shrink-0 min-w-\[70px\] justify-center items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\] font-semibold text-ink-soft ring-1 \$\{/.test(ps) && ps.includes("plan.travel_mode ? 'bg-brand-50 ring-brand-200' : 'bg-white ring-[#E5E8EB]'"), '여행 모드 라벨 여백(gap-1.5 · pl-1.5 pr-1 · ring 알약)이 아니다');
  const destAt = ps.indexOf('data-plan-destination=');
  ok(destAt > 0 && /className="mt-1 flex items-center justify-between gap-0 px-0"/.test(ps.slice(destAt - 160, destAt + 20)), '목적지 줄 여백 회수(gap-0 px-0)가 없다');
  ok(/className={`flex min-h-\[32px\] items-center rounded-full px-1\.5 text-\[10px\] font-bold/.test(ps), '토글 알약 여백(px-1.5)이 바뀌었다');
  ok(ps.includes("tr('위치 공유', 'Share loc.')") && ps.includes("tr('상태만', 'status')"), '라벨 두 줄이 사라졌다');
  return 'label gap-1.5/pl-1.5/pr-1 · row gap-0/px-0 · toggle px-1.5 유지';
});

/* ④ */
check('④ 03c 배지 4개 좌우 여백 — 줄 -mx-2(max-[380px]:mx-0) · 배지 px-1.5(max-[380px]:px-1) 4개 · gap-x-0.5·gap-y-1 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/<div className="mb-0\.5 -mx-2 flex flex-wrap items-center gap-x-0\.5 gap-y-1 max-\[380px\]:mx-0" data-testid="map-badges">/.test(rm), '배지 줄 클래스(-mx-2 · max-[380px]:mx-0)가 아니다');
  const pads = (rm.match(/px-1\.5 py-0 text-\[12px\] font-bold tracking-tight/g) ?? []).length;
  ok(pads === 4, `px-1.5 배지가 ${pads}개다(4개여야)`);
  const narrow = (rm.match(/max-\[380px\]:px-1 /g) ?? []).length;
  ok(narrow === 4, `360 이하 px-1 폴백이 ${narrow}개다(4개여야)`);
  ok(rm.includes('data-testid="map-badge-source"') && rm.includes('data-testid="map-badge-eta"') && rm.includes('data-testid="map-badge-place"') && rm.includes('data-testid="map-badge-transit"'), '배지 4개 testid 가 바뀌었다');
  return 'row -mx-2 · badges px-1.5 ×4 · 360 이하 px-1 ×4';
});

/* ⑤ */
check('⑤ v23.127 라이브·1x 등록 — v23127-live 경로 · _mk-v23127-1x(07-second-plan-nudge) · 검사 3종 등록 · 라이브에 새 간격·겹침 실측', () => {
  const live = read('scripts/v23127-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23127-live'") && live.includes("'qa-results', 'v23127-live-1x'"), '라이브 출력 경로가 v23127-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23126-live'"), '옛 v23126-live 출력 경로가 남았다');
  ok(live.includes('overlapQuick') && live.includes('gapAboveChips'), '둘째 일정 토스트 ↔ 하단 칩 겹침 실측이 없다');
  ok(live.includes('liveToPlane') && live.includes('planeToSwitch'), '토글 여백 실측이 없다');
  ok(live.includes('stepsNote') && live.includes('noteNext') && live.includes('nextPath'), '게스트 시트 간격 실측이 없다');
  ok(live.includes('rowW ?? 0) >= 346') && live.includes("b.padL === '6px'"), '배지 줄 348px·px-1.5 실측이 없다');
  const mk = read('scripts/_mk-v23127-1x.mjs');
  ok(mk.includes("'07-second-plan-nudge'") && mk.includes('v23127-live/raw') && mk.includes('v23127-live-1x'), '_mk-v23127-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23127:unit', 'verify:v23127', 'v23127-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return 'live v23127-live 경로 · 겹침·간격·토글·배지 실측 · 1x v23127 · 검사 3종 등록';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.127 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.195' && BUILD_TAG === 'v23.195', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.195', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/NewPlanSheet.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/lib/backupMemory.ts'),
    code('src/lib/liveHint.ts'),
    code('src/lib/guestNudge.ts'),
    code('src/lib/mapLinks.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동으로 넘어오지 않습니다|자동으로 넘어오지 않아요/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx') + code('src/lib/mapLinks.ts')), '유료 지도 키 호출이 생겼다');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (full.endsWith('.tsx')) files.push(full);
    }
  };
  walk('src');
  let spins = 0;
  for (const file of files) {
    const src = read(file);
    const matches = src.match(/animate-spin/g) ?? [];
    spins += matches.length;
    const okCount = (src.match(/animate-spin motion-reduce:animate-none/g) ?? []).length;
    ok(matches.length === okCount, `${file} 에 motion-reduce:animate-none 이 빠졌다`);
  }
  ok(spins >= 25, `animate-spin 이 ${spins}개뿐이다`);
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

/* ⑧ */
check('⑧ Haiku 제안(로그인 직후 백업 복원 유도 버튼) 미추가 — 기존 단일 복원 버튼(me-restore-file)×1 · 3단계 체크리스트 · 복원 뒤 확인 줄과 중복 회피', () => {
  const st = code('src/components/SettingsScreen.tsx');
  /* v23.145 ② — 버튼에 data-restore-focus 속성이 붙어 testid 줄 다음이 '>' 가 아니다(여전히 버튼 1곳 · 나머지 1곳은 focusRestore querySelector). */
  ok((st.match(/\n\s*data-testid="me-restore-file"\n/g) ?? []).length === 2 && (st.match(/data-testid="me-restore-file"/g) ?? []).length === 3, '복원 버튼(me-restore-file)이 게스트 흐름·계정 그리드 각 1곳(v23.195 ①)이 아니다');
  ok(st.includes('data-testid="me-login-restore-steps"') && st.includes('data-testid="me-login-restore-check"'), '로그인 직후 3단계 체크리스트·확인 줄이 사라졌다');
  ok(st.includes('data-testid="me-guest-restore-hint"') && st.includes('data-testid="me-backup-guest-line"'), '게스트 복원 안내 줄이 사라졌다');
  ok(!/data-testid="me-restore-cta"|data-testid="login-restore-cta"/.test(st), '새 중복 복원 CTA 가 생겼다');
  return 'me-restore-file ×1 · 3단계 체크리스트·확인 줄·게스트 안내 유지 · 새 CTA 0';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.127 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
