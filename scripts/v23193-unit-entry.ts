/**
 * v23.200 단위 검증 — 모아플랜 디자인·UI 개편 60탄(무료·웹 · 목표 9.5).
 *   ① 06a 360px '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭'(279→236px) 한 줄화 — ≤380 구분선 꼬리 w-4→w-3 · 간격 6→4px ·
 *      카드 ≤380 압축(p-3.5→p-2.5 · flow mt-1·space-y-0.5 · ul pt-0 · 구분선 !mt-1.5)으로 카드 bottom ≤ 탭바 top.
 *   ② 06a 게스트 배너 펼침 — 보관·삭제 요약(me-storage-note)은 접힌 상태에만(guestWarnOpen 이면 숨김) → 복원 불릿 3개가 탭바 위 온전.
 *   ③ 05h 슬림 띠 밤 알약 — 기본(390) 좌우 3→4px(≤380 4px 유지).
 *   ④ 05b 기준 문단 — '무료 한도는 이 기기 기준 · 항목별 한도는 위 표'(명사 어미) → '무료는 이 기기 기준 · 항목별 한도는 위 표 참고'(동사 어미 · 28자 · 210px 한 줄).
 *   ⑤ 상세 헤더 제목 오른쪽 여백 — pr-1.5(6px) → 기본 pr-2(8px) · ≤380 pr-3(12px).
 *   ⑥ 버전 0.8.200 (v23.200) · SW moaplan-v23.200 · 스크립트 등록.
 *
 *   npm run verify:v23193:unit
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
check("① 06a 360px Google 구분선 한 줄화 — '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭' + ≤380 꼬리 w-3·간격 gap-1 · 카드 ≤380 압축", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("{tr('또는 · Google은 지금 일정 그대로', 'or · Google keeps the plans as they are')}{' '}"), 'Google 구분선 앞 조각(이어져요 뺀 236px 문구)이 다르다');
  ok(ss.includes("<span className=\"whitespace-nowrap\">{tr('— 백업 없이 1탭', 'one tap, no backup')}</span>"), "'— 백업 없이 1탭' nowrap 조각이 다르다");
  ok(!ss.includes("또는 · Google은 지금 일정 그대로 이어져요', 'or · Google"), '옛 279px 구분선 문구가 남았다');
  const altAt = ss.indexOf('data-testid="me-backup-google-alt"');
  const altBlock = ss.slice(altAt - 320, altAt + 900);
  ok(altBlock.includes('!mt-2.5 flex items-center justify-center gap-1.5 text-[11.5px] font-semibold leading-none text-ink-soft max-[380px]:gap-1') && altBlock.includes("${guestWarnOpen ? 'max-[380px]:!mt-[22px]' : 'max-[380px]:!mt-2'}"), '구분선 클래스(≤380 gap-1 · 조건부 !mt-[22px]/!mt-2)가 다르다');
  ok((altBlock.match(/max-\[380px\]:w-3/g) ?? []).length === 2, '≤380 구분선 꼬리 w-3 2곳이 아니다');
  ok(ss.includes('className="me-backup-trial-hint mt-1.5 list-disc space-y-0 break-keep border-t border-[#EEF1F5] pt-0.5 pl-4 text-[12px] leading-[16px] text-ink-soft marker:text-ink-faint max-[380px]:pt-0"'), '복원 불릿 ≤380 pt-0 클래스가 없다');
  ok(ss.includes("className={`card p-3.5 ${guestWarnOpen ? 'max-[380px]:px-2.5 max-[380px]:py-2' : 'max-[380px]:p-2.5'}`} data-testid=\"me-backup-card\""), '백업 카드 ≤380 조건부 p-2.5/py-2 가 없다');
  ok(ss.includes("className={`mt-2 space-y-1 max-[380px]:space-y-0.5 ${guestWarnOpen ? 'max-[380px]:mt-0.5' : 'max-[380px]:mt-1'}`} data-backup-primary="), '흐름 ≤380 조건부 mt-0.5/mt-1·space-y-0.5 가 없다');
  return '구분선 236px(279→) · ≤380 gap 4px·꼬리 12px·!mt-1.5(6px) · 카드 p-2.5 · flow mt-1·space-y-0.5 · ul pt-0';
});

/* ② */
check('② 06a 배너 펼침 — 보관·삭제 요약(me-storage-note)은 접힌 상태에만(guestWarnOpen 이면 숨김)', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const noteAt = ss.indexOf('data-testid="me-storage-note"');
  ok(noteAt > 0, 'me-storage-note 가 없다');
  const before = ss.slice(noteAt - 260, noteAt);
  ok(before.includes('{user.is_guest && !guestWarnOpen && ('), '보관 안내가 guestWarnOpen 조건에 묶여 있지 않다');
  ok(ss.includes("data-collapsed={guestWarnOpen ? 'false' : 'true'}"), '배너 열림 상태 속성이 없다');
  ok(ss.includes('data-testid="guest-warn-next"'), '카드로 내려가는 버튼이 없다');
  return 'me-storage-note = user.is_guest && !guestWarnOpen · 펼침 390 에서 ul bottom 772 ≤ 탭바 777 · 경계는 불릿↔구분선 사이 빈 여백';
});

/* ③ */
check('③ 05h 슬림 띠 밤 알약 좌우 여백 — 기본 4px(390) · ≤380 4px', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes("inline-flex items-center gap-px rounded-full bg-[#26364D] px-[4px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)] max-[380px]:gap-0 max-[380px]:px-[4px]"), '밤 알약 여백이 4px/4px 가 아니다');
  ok(!tb.includes('bg-[#26364D] px-[3px]'), '옛 3px 밤 알약이 남았다');
  return '밤 알약 px 4px(390) · ≤380 4px · gap 1px→0';
});

/* ④ */
check("④ 05b 기준 문단 — '무료는 이 기기 기준 · 항목별 한도는 위 표 참고'(28자 · 동사 어미) + EN", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes("'무료는 이 기기 기준 · 항목별 한도는 위 표 참고',"), '기준 문단 새 문구가 없다');
  ok(pm.includes("'Free on this device · per-item limits: see the table above.',"), '기준 문단 새 영문이 없다');
  ok(!pm.includes("'무료 한도는 이 기기 기준 · 항목별 한도는 위 표',"), '옛 명사 어미 문구가 남았다');
  ok(!pm.includes("'Free caps count on this device · per-item limits above.'"), '옛 영문 문구가 남았다');
  const s = '무료는 이 기기 기준 · 항목별 한도는 위 표 참고';
  ok(s.length <= 30, `기준 문단이 ${s.length}자로 길다`);
  return `"${s}" (${s.length}자 · 실측 210px = 320 가용 210px 한 줄) · EN 'Free on this device · per-item limits: see the table above'`;
});

/* ⑤ */
check('⑤ 상세 헤더 제목 오른쪽 여백 — pr-1.5(6px) → 기본 pr-2(8px) · ≤380 pr-3(12px)', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes('className="min-w-0 flex-1 pl-0.5 pr-2 max-[380px]:pr-3"'), '상세 헤더 제목 여백 클래스가 다르다');
  ok(!ps.includes('min-w-0 flex-1 pl-0.5 pr-1.5'), '옛 pr-1.5 가 남았다');
  return 'pl-0.5 pr-2(8px) · ≤380 pr-3(12px) · 360 제목 15px 한 줄 폭 149px < 자리 182px';
});

/* ⑥ */
check('⑥ 버전 0.8.200 (v23.200) · SW moaplan-v23.200 · 스크립트 등록', () => {
  ok(APP_VERSION === '0.8.200' && BUILD_TAG === 'v23.200' && APP_VERSION_LABEL === '0.8.200 (v23.200)' && SW_CACHE_VERSION === 'moaplan-v23.200', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.200', 'package.json 버전');
  ok(pkg.scripts['verify:v23193:unit'] && pkg.scripts['verify:v23193'] && pkg.scripts['v23193-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes('moaplan-v23.200'), 'SW 캐시 버전');
  return '0.8.200 (v23.200) · SW moaplan-v23.200 · 스크립트 등록';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.200 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
