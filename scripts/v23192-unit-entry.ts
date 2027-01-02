/**
 * v23.205 단위 검증 — 모아플랜 디자인·UI 개편 59탄(무료·웹 · 목표 9.5).
 *   ① ev5 상단 토스트 겹침 해소 — 일괄 저장 결과를 StashScreen 본문 흐름 안 인라인 알림 띠(stash-save-notice · data-placement="inline")로.
 *      · StashAddSheet 는 placement:'top' 토스트 대신 onBatchSaved 콜백 · StashScreen 은 main 첫 자식으로 띠 렌더(닫기 × · 3.6초) · 시트 닫을 때 재표시.
 *   ② 06a 복원 불릿 ↔ '또는 · Google은…' 구분선 여백 — 불릿 leading-[16px] · space-y-0 · pt-0.5 · 구분선 !mt-2(8px).
 *   ③ 17 알약 첫 줄 행말 '·' 제거 — "아래 '백업·복원'에서 — 카카오는 1→2→3" / 'Google은 백업 없이 1탭'(두 줄 block span 유지).
 *   ④ 05 마침표 통일(Google·카카오 트랙 줄 마침표 제거) · 1→2→3 칩 아래 범위 한 줄(guest-sheet-steps-scope) · 06a 파란 부제 카카오·새 계정 범위.
 *   ⑤ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록.
 *
 *   npm run verify:v23192:unit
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
check("① ev5 상단 토스트 겹침 해소 — 일괄 저장 결과를 StashScreen 본문 흐름 안 인라인 알림 띠(stash-save-notice · inline)로", () => {
  const add = code('src/components/stash/StashAddSheet.tsx');
  const scr = code('src/components/stash/StashScreen.tsx');
  ok(add.includes('onBatchSaved?: (text: string) => void;'), 'StashAddSheet 에 onBatchSaved 콜백이 없다');
  ok(add.includes('if (onBatchSaved) onBatchSaved(savedText);'), '일괄 저장이 onBatchSaved 로 결과를 넘기지 않는다');
  const sRoot = add.indexOf('const saveBatch = async () => {');
  ok(sRoot > 0, 'saveBatch 가 없다');
  const saveBlock = add.slice(sRoot, sRoot + 6500);
  const callAt = saveBlock.indexOf('if (onBatchSaved) onBatchSaved(savedText);');
  const toastAt = saveBlock.indexOf("toast.show(savedText, 'success', { duration: 3200, placement: 'top', hint: false });");
  ok(callAt > 0 && toastAt > callAt, '부모가 있으면 인라인 알림(콜백)으로 가고 토스트는 폴백이어야 한다');
  /* StashScreen — main 첫 자식으로 인라인 띠 · role=status · data-placement=inline · 닫기 버튼 · main 안(흐름) */
  const mainAt = scr.indexOf('<main ');
  const noticeAt = scr.indexOf('data-testid="stash-save-notice"');
  const mapCardAt = scr.indexOf('data-testid="stash-map-card"');
  ok(mainAt > 0 && noticeAt > mainAt && noticeAt < mapCardAt, '인라인 알림 띠가 main 안(지도 카드 앞)이 아니다');
  const noticeBlock = scr.slice(noticeAt - 300, noticeAt + 1200);
  ok(noticeBlock.includes('role="status"') && noticeBlock.includes('data-placement="inline"'), '인라인 띠 role/placement 속성이 다르다');
  ok(noticeBlock.includes('data-testid="stash-save-notice-close"') && noticeBlock.includes('알림 닫기'), '띠 닫기 버튼이 없다');
  ok(!/fixed|absolute/.test(noticeBlock), '인라인 띠가 fixed/absolute 로 떠 있으면 흐름 밖이라 겹칠 수 있다');
  ok(scr.includes('onBatchSaved={(text) => {') && scr.includes('showSaveNotice(text);'), 'StashScreen 이 onBatchSaved 를 연결하지 않았다');
  ok(scr.includes('setTimeout(() => setSaveNotice(null), 3600)'), '알림 자동 숨김(3.6초) 타이머가 없다');
  ok(scr.includes('if (batchNoticeRef.current) {'), '시트를 닫을 때 결과 알림 재표시가 없다');
  return 'StashAddSheet onBatchSaved → StashScreen main 첫 자식 인라인 띠(inline · role=status · × · 3.6s) · 토스트 폴백만';
});

/* ② */
check("② 06a 복원 불릿 ↔ Google 구분선 여백 — 불릿 leading-[16px] · space-y-0 · pt-0.5 · 구분선 !mt-2.5(10px)", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('className="me-backup-trial-hint mt-1.5 list-disc space-y-0 break-keep border-t border-[#EEF1F5] pt-0.5 pl-4 text-[12px] leading-[16px] text-ink-soft marker:text-ink-faint max-[380px]:pt-0"'), '복원 불릿 클래스(leading-[16px] · space-y-0 · pt-0.5)가 다르다');
  /* v23.205 ③ — 구분선 간격 +2px: 접힘 390 !mt-2.5(10px) · 360 max-[380px]:!mt-2(8px) · 360 펼침 max-[380px]:!mt-[22px](22px) */
  ok(ss.includes('className={`${guestWarnOpen ? \'!mt-[36px] max-[380px]:!mt-[48px]\' : \'!mt-2.5 max-[380px]:!mt-2\'} flex items-center justify-center gap-1.5 text-[11.5px] font-semibold leading-none text-ink-soft max-[380px]:gap-1`}'), "'또는 · Google은…' 구분선 위 여백(접힘 !mt-2.5 · 펼침 36/48)이 없다");
  ok((ss.match(/data-testid="me-backup-trial-hint"/g) ?? []).length === 1, '불릿 목록이 1개소가 아니다');
  const hintDef = ss.slice(ss.indexOf('const backupTrialHint = ('), ss.indexOf('const backupTrialHint = (') + 1100);
  ok((hintDef.match(/<li>/g) ?? []).length === 3, '복원 불릿 3개가 아니다');
  return 'bullet leading 16px · space-y-0 · pt-0.5 · divider !mt-2.5(10px) · 3항목';
});

/* ③ */
check("③ 17 알약 첫 줄 행말 '·' 제거 — '아래 '백업·복원'에서 — 카카오는 1→2→3' / 'Google은 백업 없이 1탭' (두 줄 block span 유지)", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr(\"아래 '백업·복원'에서 — 카카오는 1→2→3\", \"In 'Backup & restore' below — Kakao 1→2→3\")"), '첫 줄 문구가 없다');
  ok(ss.includes("tr('Google은 백업 없이 1탭', 'Google one tap, no backup')"), '둘째 줄 문구가 없다');
  ok(!ss.includes("카카오는 1→2→3 ·"), "행말 '·'가 남았다");
  ok(!ss.includes('Kakao 1→2→3 ·'), "영문 행말 '·'가 남았다");
  const at = ss.indexOf("아래 '백업·복원'에서 — 카카오는 1→2→3");
  const block = ss.slice(at - 200, at + 500);
  ok(block.includes('<span className="block">') && block.includes('className="min-w-0 text-center"'), '두 줄 block span 구조가 아니다');
  return "카카오는 1→2→3 / Google은 백업 없이 1탭 (행말 '·' 0 · block 2줄)";
});

/* ④ */
check('④ 05 마침표 통일 · 1→2→3 칩 범위 한 줄 · 06a 파란 부제 카카오·새 계정 범위', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes("tr('Google은 백업 없이 1탭으로 이어져요', 'Google carries on in one tap, no backup')"), 'Google 트랙 줄(마침표 없음)이 다르다');
  ok(g.includes("tr('카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요', 'Kakao starts a new account — move plans with the 1→2→3 backup above')"), '카카오 트랙 줄(마침표 없음)이 다르다');
  ok(!g.includes('1탭으로 이어져요.'), 'Google 트랙 줄에 마침표가 남았다');
  ok(!g.includes("백업으로 옮겨요.'"), '카카오 트랙 줄에 마침표가 남았다');
  ok(g.includes('data-testid="guest-sheet-steps-scope"') && g.includes("tr('카카오·새 계정으로 옮길 때의 순서예요', 'The order for moving to Kakao or a new account')"), '05 1→2→3 칩 범위 한 줄이 없다');
  const stepsEnd = g.indexOf('data-testid="guest-sheet-steps"');
  const scopeAt = g.indexOf('data-testid="guest-sheet-steps-scope"');
  const noteAt = g.indexOf('data-testid="guest-sheet-steps-note"');
  ok(stepsEnd > 0 && scopeAt > stepsEnd && noteAt > scopeAt, '범위 한 줄이 단계 칩 바로 아래가 아니다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')"), '06a 파란 부제 범위 문구가 없다');
  ok(!ss.includes("tr('게스트 일정은 아래 순서대로 옮겨요'"), '옛 06a 파란 부제가 남았다');
  ok(ss.includes('백업 파일(JSON)은 이럴 때 필요해요'), '06a 부제(카카오·새 계정 이동용)가 사라졌다');
  return '05 트랙 줄 마침표 0 · 05 범위 한 줄(카카오·새 계정) · 06a 파란 부제 범위';
});

/* ⑤ */
check('⑤ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록', () => {
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205' && APP_VERSION_LABEL === '0.8.205 (v23.205)' && SW_CACHE_VERSION === 'moaplan-v23.205', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.205', 'package.json 버전');
  ok(pkg.scripts['verify:v23192:unit'] && pkg.scripts['verify:v23192'] && pkg.scripts['v23192-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes('moaplan-v23.205'), 'SW 캐시 버전');
  return '0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.205 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
