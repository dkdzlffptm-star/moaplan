/**
 * v23.182 단위 검증 — 디자인·UI 개편 31탄 (무료·웹 범위).
 *   ① 06b 비활성 [계속]·[영구 삭제] — 중립 회색 톤(#F2F4F6/#4E5968 6.46:1 · ring #DDE1E6) · cursor-not-allowed · 활성 시에만 빨강 · 체크/입력 전 안내 한 줄
 *   ② 05b sticky 헤더 경계 — 스크롤 시 1px 구분선(#DDE1E6)+옅은 그림자(흰 페이드 제거) · 320 대화상자 max-h 확대(dialogClassName)
 *   ③ 05b 320px — 상태 줄 화살표를 '출시 후' 문장 안으로(꼬리 0) · 비교표 행 leading 18px · gap-y-0.5 · footer/hint/note/meta 압축 · 약관 12불릿 그대로
 *   ④ 06a 번호 충돌 해소 — 배너 1·2(1/2·2/2 제거) · 본문 '1 백업 파일 저장 → 2 Google 로그인 → 3 복원' · demo-02 두 단계(1 저장 → 2 복원, 안내 줄 번호 배지 제거)
 *   ⑤ 06 로그아웃↔임시 계정 삭제 구분 · 05c 정산 표 헤더 ₩ 단위
 *   ⑥ 버전 0.8.182 (v23.182) · SW moaplan-v23.182 · 검사 3종 등록
 *
 *   npm run verify:v23163:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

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
const lum = (hex: string) => {
  const m = hex.replace('#', '').match(/../g)!.map((h) => parseInt(h, 16) / 255);
  const a = m.map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
};
const contrast = (fg: string, bg: string) => {
  const a = lum(fg), b = lum(bg);
  return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
};

/* ① */
check('① 06b 비활성 버튼 — 중립 회색 톤(#F2F4F6 바탕 · #4E5968 글씨 · ring #DDE1E6 · cursor-not-allowed) 2곳 · 옅은 장미(#F6E3E4) 0 · 활성은 빨강(#B92F2F) · 체크/입력 전 안내 2곳', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(!/#F6E3E4|#7A2A2A|#E6C2C5/.test(ss), '옛 옅은 장미 비활성 톤이 남았다');
  ok((ss.match(/disabled:cursor-not-allowed disabled:bg-\[#F7F8FA\] disabled:text-\[#64707F\] disabled:outline disabled:outline-1 disabled:outline-dashed disabled:outline-offset-\[-1px\] disabled:outline-\[#C9D2DC\]/g) ?? []).length === 2, '점선 비활성 스타일이 2곳(계속·영구 삭제)이 아니다');
  ok((ss.match(/bg-\[#B92F2F\] py-3 text-\[14px\] font-bold text-white/g) ?? []).length === 2, '활성 빨강 버튼이 2곳이 아니다');
  ok(contrast('#64707F', '#F7F8FA') >= 4.5, `비활성 대비 ${contrast('#64707F', '#F7F8FA')} < 4.5`);
  ok(/data-testid="delete-agree-hint"/.test(ss) && /위 동의 항목을 체크하면 계속할 수 있어요/.test(ss), '체크 전 [계속] 안내(delete-agree-hint)가 없다');
  ok(/data-testid="delete-confirm-hint"/.test(ss) && /입력하면 버튼이 켜져요/.test(ss), '입력 전 [영구 삭제] 안내(delete-confirm-hint)가 없다');
  ok((ss.match(/min-h-\[16px\] text-center text-\[12px\] font-semibold leading-4 text-ink-mute/g) ?? []).length === 2, '안내 줄 높이 고정(min-h-[16px]) 2곳이 아니다');
  return `비활성 #F2F4F6/#4E5968 대비 ${contrast('#4E5968', '#F2F4F6')}:1 · ring #DDE1E6 · cursor-not-allowed · 안내 2줄(높이 고정) · 활성 빨강 2곳`;
});

/* ② */
check('② 05b sticky 헤더 경계 — 스크롤 시 1px 구분선(#DDE1E6) + 옅은 그림자(흰 페이드 제거) · 320 대화상자 max-h 확대(dialogClassName · Modal prop)', () => {
  const pm = code('src/components/ProModal.tsx');
  const md = code('src/components/ui/Modal.tsx');
  ok(/after:top-full after:z-10 after:h-px after:bg-\[#DDE1E6\] after:shadow-\[0_4px_6px_-2px_rgba\(17,24,39,0\.10\)\] after:content-\[''\]/.test(pm), 'stuck 1px 구분선/그림자가 아니다');
  ok(!/after:h-2 after:bg-gradient-to-b after:from-white/.test(pm), '옛 8px 흰 페이드가 남았다');
  ok(/dialogClassName\?: string;/.test(md) && /\$\{dialogClassName\}/.test(md), 'Modal dialogClassName prop 이 없다');
  ok(/dialogClassName="max-\[340px\]:max-h-\[calc\(100dvh-24px\)\]"/.test(pm), '페이월 320 대화상자 확대 분기가 없다');
  ok(/const \[headerStuck, setHeaderStuck\] = useState\(false\)/.test(pm) && /setHeaderStuck\(dlg\.scrollTop > 2\)/.test(pm), 'headerStuck 스크롤 판정이 없다');
  return 'stuck 1px 구분선 + 4px 그림자 · 흰 페이드 0 · 320 대화상자 calc(100dvh-24px)';
});

/* ③ */
check('③ 05b 320px — 화살표(→)가 pro-status-launch 안 · 행 leading 18px 5쌍 · gap-y-0.5 · footer·hint·note·meta 압축 · 약관 12불릿 유지', () => {
  const pm = code('src/components/ProModal.tsx');
  const grpAt = pm.indexOf('data-testid="pro-status-launch-group"');
  ok(grpAt > 0, 'pro-status-launch-group 묶음이 없다');
  const grpBlock = pm.slice(grpAt, grpAt + 900);
  ok(/>\s*→\s*<\/span>/.test(grpBlock) && grpBlock.indexOf('→') < grpBlock.indexOf('data-testid="pro-status-launch"'), '화살표(→)가 출시 후 문장과 같은 묶음 안에 없다');
  const rowAt = pm.indexOf('data-testid="pro-status-now-row"');
  const rowBlock = pm.slice(rowAt, grpAt);
  ok(!/>\s*→\s*<\/span>/.test(rowBlock), '화살표가 상태 줄 밖(꼬리)에 남았다');
  ok(/max-\[340px\]:grid-cols-1 max-\[340px\]:gap-y-0\.5/.test(pm), '320 격자 gap-y-0.5 가 아니다');
  ok((pm.match(/leading-4 text-ink-soft max-\[340px\]:leading-\[18px\]/g) ?? []).length === 5, '라벨 5칸 leading 18px 이 아니다');
  ok((pm.match(/whitespace-nowrap leading-4 max-\[340px\]:mt-0 max-\[340px\]:leading-\[18px\]/g) ?? []).length === 5, '값 5칸 leading 18px 이 아니다');
  ok(/max-\[340px\]:pb-3 max-\[340px\]:pt-2/.test(pm), 'footer 320 패딩 압축이 없다');
  ok(!pm.includes('before:-top-5 before:h-5') && !pm.includes('linear-gradient(to_top,#fff_0%,#fff_55%,rgba(255,255,255,0)_100%)') && !/max-\[340px\]:before:-top-2/.test(pm), '320 하단 페이드 제거(구분선·흰 바탕 · v23.182 ④)가 아니다');
  ok(/max-\[340px\]:py-\[3px\]/.test(pm) && /max-\[340px\]:mb-0\.5/.test(pm) && /after:-top-\[7px\] after:bottom-0/.test(pm), '320 힌트 알약 확대(py-[3px] · 히트 after -top-[7px])가 없다');
  ok(/max-\[340px\]:mt-1 max-\[340px\]:px-0/.test(pm), '320 CTA 고지 줄 압축이 없다');
  ok(/max-\[340px\]:mt-0" data-testid="pro-footer-meta"/.test(pm), '320 footerMeta mt-0 이 없다');
  ok(/max-\[340px\]:mt-2\.5"/.test(pm), '320 약관 접이식 간격이 없다');
  ok((pm.slice(pm.indexOf('data-testid="pro-terms-groups"'), pm.indexOf('</details>')).match(/<li>/g) ?? []).length === 12, '약관 12불릿이 유지되지 않았다');
  ok(pm.includes('카톡 투표·구글 시트 대신') && pm.includes('한도 없이, 정산 파일까지'), '가치 한 줄 문구가 바뀌었다');
  return '화살표=출시 후 문장 안 · 행 h18 ×5 · gap-y-0.5 · footer pt2/pb3 · 페이드 20px 유지 · 힌트 h22(py 3px · 히트 after -top-[7px]) · 12불릿 유지';
});

/* ④ */
check('④ 06a 번호 충돌 해소 — 배너 1·2(1/2·2/2 0) · 본문 1→2→3 · 카드 1·2·3 · demo-02는 1→(안내)→2 저장·복원', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const i18n = read('src/lib/i18n.ts');
  ok(!/>\s*\n\s*1\/2\s*\n\s*<\/span>/.test(ss) && !/>\s*\n\s*2\/2\s*\n\s*<\/span>/.test(ss), '배너 번호 배지 1/2·2/2 가 남았다');
  /* v23.182 ② — 배너의 파란 [1 백업 파일 저장] 은 바로 아래 카드와 중복이라 걷는다(카드가 주 버튼 전담). */
  ok(!ss.includes('data-testid="guest-warn-backup"'), '배너 중복 저장 버튼(guest-warn-backup)이 남았다');
  ok(!ss.includes('data-testid="guest-link-google"') && !ss.includes('data-testid="guest-warn-later"'), '배너에 중복 Google·나중에 버튼이 남았다');
  ok(/data-testid="guest-warn-next"/.test(ss) && ss.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원"), '배너 카드 안내 버튼 문구가 없다');
  /* v23.182 ② — 로그인 전 안내(guest-warn-login-note)는 절차 중복 압축으로 걷어냈다 — 흐름은 guest-warn-next 버튼 한 곳. */
  ok(!ss.includes('data-testid="guest-warn-login-note"'), 'guest-warn-login-note 가 남았다');
  ok(ss.includes("tr('게스트 일정은 아래 순서대로 옮겨요', 'Guest plans — follow the numbered steps below')"), '카드 첫 줄이 순서 문장을 다시 쓰지 않는다');
  /* v23.182 ② — 절차 문장은 배너 버튼(guest-warn-next) 한 곳에만 둔다. */
  ok(ss.includes("1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원") && ss.includes('1 save a backup file → 2 sign in (Google keeps · Kakao new) → 3 restore') && !i18n.includes('1 백업 파일 저장 → 2 로그인'), '06a 절차 문장이 배너 버튼 한 곳에만 있지 않다');
  ok(i18n.includes('이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.'), '본문 첫 문장(시트 요약 일치)이 깨졌다');
  const dAt = ss.indexOf('data-testid="me-backup-login-demo-note"');
  const dBlock = ss.slice(dAt, dAt + 520);
  ok(!/>\s*\n\s*2\s*\n\s*<\/span>/.test(dBlock) && !/data-step/.test(dBlock), '데모 안내 줄에 번호 배지·data-step 이 남았다');
  ok(/data-step=\{dataMode === 'supabase' \? '3' : '2'\}/.test(ss), '복원 버튼 data-step 이 모드별 3/2 가 아니다');
  ok(/\{dataMode === 'supabase' \? 3 : 2\}/.test(ss), '복원 버튼 배지가 모드별 3/2 가 아니다');
  ok(ss.includes("tr('게스트 일정은 아래 순서대로 옮겨요', 'Guest plans — follow the numbered steps below')"), '게스트 일정 안내 문구가 유지되지 않았다');
  return '배너 1·2 · 본문 1→2→3 · 카드 1·2·3 · 데모 1→(안내)→2(복원 배지 2 · data-step 2)';
});

/* ⑤ */
check("⑤ 06 로그아웃↔삭제 구분 두 줄 · 05c 정산 표 헤더 ₩ — '지출(₩)' '부담(₩)' '잔액(₩)'", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const nAt = ss.indexOf('data-testid="me-guest-logout-note"');
  const nBlock = ss.slice(nAt, nAt + 1200);
  ok(/tr\('로그아웃', 'Sign out'\)/.test(nBlock) && /화면 나가기 — 비밀번호 없어 다시 못 열어요/.test(nBlock), '로그아웃 설명 줄이 없다');
  ok(/tr\('삭제', 'Delete'\)/.test(nBlock) && /일정·장소·임시 계정을 지금 영구 삭제/.test(nBlock), '삭제 설명 줄이 없다');
  ok((nBlock.match(/<span className="block">/g) ?? []).length === 2, '두 줄 구분이 아니다');
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes("tr('지출(₩)', 'Paid (₩)')") && sp.includes("tr('부담(₩)', 'Share (₩)')") && sp.includes("tr('잔액(₩)', 'Balance (₩)')"), '05c 표 헤더 ₩ 단위가 없다');
  ok(/data-testid="sample-report-members-head"/.test(sp), '표 헤더 testid 가 없다');
  return '로그아웃(나가기·다시 못 엶) / 삭제(즉시 영구 삭제) 두 줄 · 표 헤더 지출(₩)/부담(₩)/잔액(₩)';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.182 (v23.182) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.182' && pkg.version === '0.8.182', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23163:unit'] === 'string', 'verify:v23163:unit 미등록');
  ok(typeof scripts['verify:v23163'] === 'string', 'verify:v23163 미등록');
  ok(typeof scripts['v23163-live-shots'] === 'string', 'v23163-live-shots 미등록');
  ok(read('scripts/v23162-unit-entry.ts').length > 0 && read('scripts/v23162-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.182 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
