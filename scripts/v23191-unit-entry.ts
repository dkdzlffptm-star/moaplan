/**
 * v23.193 단위 검증 — 모아플랜 디자인·UI 개편 58탄(무료·웹 · 목표 9.5).
 *   ① 05 게스트 저장 시트 — 안내를 버튼 인접 2줄로 분리(Google 버튼 바로 위 'Google은 백업 없이 1탭으로 이어져요' ·
 *      카카오 버튼 바로 위 '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요') · 옛 공통 두 문장 0 · 순서.
 *   ② 06a 복원 불릿 3개 — [3 백업 파일에서 복원] 버튼 직하(flow 안 · Google 트랙 구분선 위) · mt-1.5 · pt-1 · 1개소.
 *   ③ 06a 펼침 배너 알약 — '카카오는 1→2→3' / 'Google은 백업 없이 1탭' 두 줄 block span.
 *   ④ 06a 부제 카카오·새 계정 이동용 범위 · 13 삭제 모달 공동보관함 삭제 범위(코드 사실).
 *   ⑤ 버전 0.8.193 (v23.193) · SW moaplan-v23.193 · 스크립트 등록.
 *
 *   npm run verify:v23191:unit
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
check("① 05 게스트 저장 시트 — 버튼 인접 2줄 분리('Google은 백업 없이 1탭으로 이어져요' / '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요') · 옛 문장 0 · 순서", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes("tr('Google은 백업 없이 1탭으로 이어져요', 'Google carries on in one tap, no backup')"), 'Google 1탭 줄 새 문구가 없다');
  ok(g.includes("tr('카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요', 'Kakao starts a new account — move plans with the 1→2→3 backup above')"), '카카오 줄 새 문구가 없다');
  ok(!g.includes('Google은 지금 일정 그대로 이어져요. 카카오는 새 계정이에요.'), '옛 공통 두 문장이 남았다');
  ok(!g.includes('Google 로그인은 백업 없이 1탭이면 돼요.'), '옛 1탭 문구가 남았다');
  ok(!g.includes('guest-sheet-login-note'), '옛 공통 안내 testid 가 남았다');
  const gt = g.indexOf('data-testid="guest-sheet-google-track"');
  const gb = g.indexOf('data-testid="guest-sheet-link-google"');
  const kt = g.indexOf('data-testid="guest-sheet-kakao-track"');
  const kb = g.indexOf('data-testid="guest-sheet-signin-kakao"');
  ok(gt > 0 && gb > gt && kt > gb && kb > kt, '순서(Google 줄 → Google 버튼 → 카카오 줄 → 카카오 버튼)가 아니다');
  /* 각 줄은 break-keep 한 줄 */
  ok(/className="break-keep px-1 text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-google-track"/.test(g), 'Google 줄 클래스가 다르다');
  ok(/className="break-keep px-1 text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="guest-sheet-kakao-track"/.test(g), '카카오 줄 클래스가 다르다');
  return 'Google 버튼 위 1줄 · 카카오 버튼 위 1줄 · 옛 공통 문장 0';
});

/* ② */
check("② 06a 복원 불릿 3개 — [3 백업 파일에서 복원] 버튼 직하(me-backup-flow 안 · Google 트랙 구분선 위) · mt-1.5 · pt-1 · 1개소", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok((ss.match(/data-testid="me-backup-trial-hint"/g) ?? []).length === 1, '불릿 목록이 1개소가 아니다');
  ok(/className="me-backup-trial-hint mt-1\.5 list-disc space-y-0 break-keep border-t border-\[#EEF1F5\] pt-0\.5 pl-4 text-\[12px\] leading-\[16px\] text-ink-soft marker:text-ink-faint max-\[380px\]:pt-0"/.test(ss), '불릿 클래스(leading-[16px] · space-y-0 · pt-0.5)가 다르다');
  const hintDef = ss.slice(ss.indexOf('const backupTrialHint = ('), ss.indexOf('const backupTrialHint = (') + 1100);
  ok((hintDef.match(/<li>/g) ?? []).length === 3, '복원 불릿 3개가 아니다');
  /* 게스트 흐름: 복원 버튼 직후 → 불릿 → Google 트랙 구분선 */
  const flowAt = ss.indexOf('data-testid="me-backup-flow"');
  const guestBlock = ss.slice(flowAt, flowAt + 9000);
  const restoreEnd = guestBlock.indexOf('data-testid="me-restore-file"');
  const hintAt = guestBlock.indexOf('{backupTrialHint}');
  const googleAltAt = guestBlock.indexOf('data-testid="me-backup-google-alt"');
  ok(restoreEnd > 0 && hintAt > restoreEnd && googleAltAt > hintAt, '게스트 흐름에서 불릿이 복원 버튼 직하(Google 구분선 위)가 아니다');
  return 'restore 직하 → 불릿 → Google 구분선 · mt-1.5 · border-t 1px · pt-1 · 3항목';
});

/* ③ */
check("③ 06a 펼침 배너 알약 — 두 줄 block span('아래 '백업·복원'에서 — 카카오는 1→2→3' / 'Google은 백업 없이 1탭')", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr(\"아래 '백업·복원'에서 — 카카오는 1→2→3\", \"In 'Backup & restore' below — Kakao 1→2→3\")"), '첫 줄 문구가 없다');
  ok(ss.includes("tr('Google은 백업 없이 1탭', 'Google one tap, no backup')"), '둘째 줄 문구가 없다');
  ok(!ss.includes('카카오는 1→2→3 Google은 백업 없이 1탭'), '한 줄짜리 옛 문구가 남았다');
  const at = ss.indexOf("아래 '백업·복원'에서 — 카카오는 1→2→3");
  const block = ss.slice(at - 200, at + 500);
  ok(block.includes('<span className="block">') && block.includes('className="min-w-0 text-center"'), '두 줄 block span 구조가 아니다');
  return '카카오는 1→2→3 / Google은 백업 없이 1탭 (block 2줄)';
});

/* ④ */
check('④ 06a 부제 카카오·새 계정 이동용 범위 · 13 삭제 모달 공동보관함 삭제 범위(스키마 cascade 사실)', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('백업 파일(JSON)은 카카오·새 계정 이동용이에요'), '06a 부제 범위 문구가 없다');
  ok(!ss.includes('백업 파일(JSON)을 받아 두면 기기를 바꾸거나'), '옛 부제가 남았다');
  ok(ss.includes("tr('내가 만든 공동보관함과 담긴 장소도 함께 삭제돼요(친구가 만든 보관함은 남아요).'"), '삭제 모달 공동보관함 문구가 없다');
  const schema = read('supabase/schema.sql');
  ok(/owner_id uuid not null references public\.users \(id\) on delete cascade/.test(schema), 'stash_boards owner_id cascade 가 스키마에 없다');
  ok(/create or replace function public\.delete_my_account\(\)[\s\S]{0,400}delete from auth\.users where id = auth\.uid\(\);/.test(schema), 'delete_my_account 가 auth.users 를 지우지 않는다');
  return '부제 카카오·새 계정 이동용 · 삭제 모달 공동보관함(내 보드 cascade · 친구 보드는 유지)';
});

/* ⑤ */
check('⑤ 버전 0.8.193 (v23.193) · SW moaplan-v23.193 · 스크립트 등록', () => {
  ok(APP_VERSION === '0.8.193' && BUILD_TAG === 'v23.193' && APP_VERSION_LABEL === '0.8.193 (v23.193)' && SW_CACHE_VERSION === 'moaplan-v23.193', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.193', 'package.json 버전');
  ok(pkg.scripts['verify:v23191:unit'] && pkg.scripts['verify:v23191'] && pkg.scripts['v23191-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes('moaplan-v23.193'), 'SW 캐시 버전');
  return '0.8.193 (v23.193) · SW moaplan-v23.193 · 스크립트 등록';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.193 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
