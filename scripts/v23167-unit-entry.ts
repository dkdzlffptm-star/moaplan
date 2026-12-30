/**
 * v23.168 단위 검증 — 디자인·UI 개편 35탄 (무료·웹 범위 · 정기 회차).
 *   ① 05b 5째 칸(포토북) — ≥341 가운데 정렬 유지 · ≤340(1열) 좌우 분할(justify-between gap-1)로 위 4행과 정렬 통일
 *   ② 백업 용어 전역 통일 — 행동 이름 '백업 파일 저장' · 완료 상태 '백업 파일 저장됨' · 확인 전 '백업 파일 저장 확인 전' · 전 '백업 파일 저장 전'
 *      (옛 '백업 저장' / '1 백업 저장 완료' / '백업 확인됨' / '파일 저장 확인됨' 잔존 0)
 *   ③ 06a 펼침 배너 — guest-warn-next 고아 줄('이어서 해요') 제거 한 줄 · 로그인 전 안내 한 줄로 압축(세로 길이 절감)
 *   ④ 03d — 빈 일정 'AI 코스' 버튼에 무료 한도 배지(홈 '무료 N/2회'와 같은 숫자 · 팀 패스 '무제한') · 05c '(1 JPY = 9.27원)' 띄어쓰기
 *   ⑤ 버전 0.8.168 (v23.168) · SW moaplan-v23.168 · 검사 3종 등록 · 직전 회차 스크립트 유지
 *
 *   npm run verify:v23167:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { setLang } from '../src/lib/i18n';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }
setLang('ko');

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
check('① 05b 5째 칸 — ≥341 justify-center gap-1.5 유지 · ≤340 col-span-1 + justify-between gap-1(위 4행과 같은 좌우 분할) · 값 줄 max-[340px]:mt-0 · 라벨 shrink-0 제거', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(
    pm.includes('className="col-span-2 flex items-baseline justify-center gap-1.5 px-1 max-[340px]:col-span-1 max-[340px]:justify-between max-[340px]:gap-1 min-[341px]:border-t min-[341px]:border-[#EEF1F5] min-[341px]:pt-1.5"'),
    '5째 칸 클래스가 ≥341 가운데 · ≤340 좌우 분할(v23.168 ①)이 아니다',
  );
  const liAt = pm.indexOf('col-span-2 flex items-baseline');
  const block = pm.slice(liAt - 400, liAt + 1100);
  ok(/<span className="block min-w-0 truncate font-semibold leading-4 text-ink-soft max-\[340px\]:leading-\[18px\]">\{tr\('포토북 사진 담기', 'Photo book'\)\}<\/span>/.test(block), '5째 칸 라벨이 위 4행과 같은 block truncate + min-w-0(무 shrink-0)가 아니다');
  ok(/<span className="flex items-baseline gap-1 whitespace-nowrap leading-4 max-\[340px\]:mt-0 max-\[340px\]:leading-\[18px\]">/.test(block), '5째 칸 값 줄에 ≤340 mt-0 이 없다');
  /* 위 4행과 같은 분할 클래스 */
  const four = pm.match(/className="px-1 max-\[340px\]:flex max-\[340px\]:items-baseline max-\[340px\]:justify-between max-\[340px\]:gap-1"/g) ?? [];
  ok(four.length >= 3, `위 4행의 ≤340 좌우 분할 클래스가 ${four.length}개뿐이다`);
  ok(!/justify-center gap-1\.5[^"]*max-\[340px\]:col-span-1(?! max-\[340px\]:justify-between)/.test(pm), '≤340 에서 justify-between 이 없는 옛 5째 칸이 남았다');
  return '5째 칸 ≥341 justify-center gap-1.5 · ≤340 justify-between gap-1 · 라벨 block truncate · 값 줄 mt-0';
});

/* ② */
check("② 백업 용어 전역 통일 — 행동 '백업 파일 저장' · 완료 '백업 파일 저장됨' · 확인 전 '백업 파일 저장 확인 전' · 전 '백업 파일 저장 전' (옛 표기 잔존 0)", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const gs = code('src/components/GuestSaveSheet.tsx');
  const gp = code('src/components/GuestRestorePrompt.tsx');
  const np = code('src/components/NewPlanSheet.tsx');
  const ls = code('src/components/LoginScreen.tsx');
  const ss = code('src/components/SettingsScreen.tsx');
  const ps = code('src/components/plan/PlanScreen.tsx');

  /* 옛 표기 잔존 0 — 보이는 코드(주석 제거) 기준 */
  for (const [name, src] of [['HomeScreen', hs], ['GuestSaveSheet', gs], ['GuestRestorePrompt', gp], ['NewPlanSheet', np], ['LoginScreen', ls], ['SettingsScreen', ss], ['PlanScreen', ps]] as const) {
    ok(!/백업 저장(?! 파일)/.test(src), `${name} 에 옛 '백업 저장' 표기가 남았다`);
  }
  for (const [name, src] of [['HomeScreen', hs], ['GuestSaveSheet', gs], ['GuestRestorePrompt', gp]] as const) {
    ok(!/백업 확인됨|파일 저장 확인됨|1 백업 저장 완료/.test(src), `${name} 에 옛 상태 표기(백업 확인됨/파일 저장 확인됨/1 백업 저장 완료)가 남았다`);
  }

  /* 04b 홈 */
  ok(hs.includes("tr('백업 파일 저장됨', 'Backup file saved')"), '04b 상태(완료)가 백업 파일 저장됨 이 아니다');
  ok(hs.includes("tr('백업 파일 저장 확인 전', 'Backup file unconfirmed')"), '04b 상태(확인 전)가 백업 파일 저장 확인 전 이 아니다');
  ok(hs.includes("tr('백업 파일 저장 전', 'Backup file due')"), '04b 상태(전)가 백업 파일 저장 전 이 아니다');
  ok(hs.includes(": tr('백업 파일 저장', 'Save backup file')}"), '04b CTA 가 백업 파일 저장 이 아니다');
  ok(hs.includes("tr('진행 3단계 중 1 백업 파일 저장됨 · 2 로그인 · 3 복원 남음', 'Step 1 of 3 · backup file saved · 2 sign in · 3 restore left')"), '04b 점 aria(완료)가 바뀌었다');
  ok(hs.includes("tr('진행 3단계 중 1 백업 파일 저장 확인 전', 'Step 1 of 3 backup file saved — unconfirmed')"), '04b 점 aria(확인 전)가 바뀌었다');
  ok(hs.includes("· 1 백업 파일 저장 → 2 로그인 → 3 복원`"), '04b aria 기본 흐름이 1 백업 파일 저장 → 이 아니다');
  ok(hs.includes("{importBackupDone ? tr('1 백업 파일 저장됨', '1 Backup file saved') : tr('1 백업 파일 저장 전', '1 Backup file due')}"), '가져오기 띠 1단계 문구가 바뀌었다');

  /* 05 시트 */
  ok(gs.includes("? tr('1 백업 파일 저장됨', '1 Backup file saved')"), '05 시트 단계 칩(완료)이 백업 파일 저장됨 이 아니다');
  ok(gs.includes(": tr('1 백업 파일 저장 확인 전', '1 Backup file unconfirmed')"), '05 시트 단계 칩(확인 전)이 아니다');
  ok(gs.includes(": tr('1 백업 파일 저장', '1 Save backup file')}"), '05 시트 단계 칩(전)이 아니다');
  ok(gs.includes('`백업 파일 저장됨 · ${formatBackupDay(effectiveConfirmedAt ?? lastBackupAt)}`') && gs.includes('`Backup file saved · ${formatBackupDay(effectiveConfirmedAt ?? lastBackupAt)}`'), '05 시트 확인 줄이 백업 파일 저장됨 · 날짜 가 아니다');
  ok(!gs.includes('파일 저장 확인됨'), '05 시트에 옛 파일 저장 확인됨 이 남았다');

  /* 복원 안내·토스트·로그인·마이·일정 */
  ok(gp.includes("{tr('1 백업 파일 저장됨', '1 Backup file saved')}"), '복원 안내 칩이 바뀌었다');
  ok(np.includes("tr('이 기기에만 저장돼요 · 1 백업 파일 저장', 'Saved on this device only · 1 Save a backup file')"), '첫 일정 토스트가 바뀌었다');
  ok(np.includes("tr('일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원', 'Plans are piling up — save a backup file → sign in → restore')"), '둘째 일정 토스트가 바뀌었다');
  ok(ls.includes("'게스트 일정은 계정으로 안 넘어가요 — 백업 파일 저장 → 로그인 → 마이에서 복원'"), '로그인 화면 안내가 바뀌었다');
  ok(ss.includes("? tr('게스트 일정: 백업 파일 저장 → 여기서 복원', 'Guest plans: save a backup file → restore here')"), '마이 데모 게스트 줄이 바뀌었다');
  ok(ss.includes(": tr('게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원', 'Guest plans: save a backup file → sign in → restore here')"), '마이 실서버 게스트 줄이 바뀌었다');
  ok(ss.includes("\"게스트 때 백업해 두었다면 — 백업 파일 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요.\""), '마이 복원 힌트가 바뀌었다');
  ok(ps.includes("tr('1 백업 파일 저장됨 · 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮겨요'") && ps.includes("tr('이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원'"), '일정 화면 공유 안내가 바뀌었다');
  return '04b·05 시트·복원 안내·토스트·로그인·마이·일정 모두 백업 파일 저장 / 백업 파일 저장됨 / 백업 파일 저장 확인 전 · 옛 표기 0';
});

/* ③ */
check("③ 06a 펼침 배너 — guest-warn-next 고아 줄 제거 한 줄(\"…카드에서\") · 로그인 전 안내 한 줄로 압축 · 본문·흐름·스크롤+초점 유지", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const i18n = read('src/lib/i18n.ts');
  const nAt = ss.indexOf('data-testid="guest-warn-next"');
  ok(nAt > 0, 'guest-warn-next 가 없다');
  const nBlock = ss.slice(nAt - 1300, nAt + 600);
  ok(nBlock.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원"), 'guest-warn-next 카드 안내 문구가 없다');
  ok(!ss.includes('이어서 해요'), "고아 줄 '이어서 해요' 가 남았다");
  ok(/getElementById\('me-backup-section'\)/.test(nBlock) && /\.scrollIntoView\(\{ behavior: 'smooth', block: 'center' \}\)/.test(nBlock) && /querySelector<HTMLButtonElement>\('button'\)\?\.focus\(\{ preventScroll: true \}\)/.test(nBlock), '카드로 이동하는 동작·초점 이동이 사라졌다');
  ok(ss.includes("'1 백업 파일 저장 먼저 — 기존 일정은 그 파일로 옮겨요'"), '로그인 전 안내가 한 줄로 압축되지 않았다');
  ok(ss.includes("'1 Save a backup file first — existing plans move with that file'"), '로그인 전 안내 영문이 없다');
  ok(i18n.includes('1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원.') && i18n.includes('1 Save a backup file → 2 sign in (Google · Kakao) → 3 restore.'), '06a 본문 흐름이 1→2→3 이 아니다');
  ok(ss.includes("tr('이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요. 1 백업 파일 저장 → 2 로그인(Google·카카오) → 3 복원. 카카오 로그인은 새 계정으로 시작돼요.'") || i18n.includes('이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요. 1 백업 파일 저장'), '06a 본문 문장이 바뀌었다');
  ok(ss.includes("tr('백업 파일 저장', 'Save backup file')") && !ss.includes('data-testid="guest-warn-backup"'), '배너 저장 버튼 중복 제거(v23.168 ②)가 안 됐다');
  return "guest-warn-next '…카드에서' 한 줄 · '이어서 해요' 0 · 로그인 전 안내 한 줄 · scrollIntoView + focus 유지";
});

/* ④ */
check("④ 03d — 빈 일정 AI 코스 버튼에 무료 한도 배지(무료 N/2회 · 팀 패스 무제한) · PlanScreen 이 aiTriesLeft 전달 · 05c '(1 JPY = 9.27원)'", () => {
  const tt = code('src/components/plan/TimelineTab.tsx');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(tt.includes('aiFreeLeft?: number;'), 'TimelineTab aiFreeLeft prop 이 없다');
  ok(/data-testid="empty-ai-free-badge"/.test(tt), 'AI 코스 버튼 안 무료 배지 testid 가 없다');
  ok(tt.includes("tr(`무료 ${aiFreeLeft}/${AI_FREE_TRIES}회`, `${aiFreeLeft}/${AI_FREE_TRIES} free`)") && tt.includes("tr('무제한', 'Unlimited')"), 'AI 무료 배지 문구가 홈(무료 N/2회)과 다르다');
  ok(tt.includes("import { AI_FREE_TRIES } from '../../lib/freeLimits';"), 'AI_FREE_TRIES import 가 없다');
  ok(ps.includes('aiFreeLeft={aiTriesLeft(user.id, Boolean(pro))}'), 'PlanScreen 이 aiFreeLeft 를 넘기지 않는다');
  ok(ps.includes("import { aiTriesLeft } from '../../lib/freeLimits';"), 'PlanScreen freeLimits import 가 없다');
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes('(1 JPY = 9.27원)') && !sp.includes('(1JPY'), "05c 환산 표기가 '(1 JPY = 9.27원)' 띄어쓰기로 바뀌지 않았다");
  return 'AI 코스 버튼 무료 N/2회 배지 · PlanScreen aiTriesLeft · 05c (1 JPY = 9.27원)';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.168 (v23.168) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.168' && pkg.version === '0.8.168', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23167:unit'] === 'string', 'verify:v23167:unit 미등록');
  ok(typeof scripts['verify:v23167'] === 'string', 'verify:v23167 미등록');
  ok(typeof scripts['v23167-live-shots'] === 'string', 'v23167-live-shots 미등록');
  ok(typeof scripts['verify:v23166:unit'] === 'string' && typeof scripts['verify:v23166'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23167 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.168 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
