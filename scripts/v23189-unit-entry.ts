/**
 * v23.205 단위 검증 — 모아플랜 디자인·UI 개편 56탄(무료·웹 · 목표 9.5).
 *   ① 05 게스트 저장 시트 — 'Google 로그인은 백업 없이 1탭이면 돼요.' 줄을 로그인 묶음의
 *      Google 버튼 바로 위로 옮김(단계 칩 → 복원 안내 → 백업 경로 → 백업 버튼 → 로그인 묶음).
 *   ② 06a 마이 백업 카드 — Google [1탭] 버튼을 1→2→3 번호 흐름 밖(복원 버튼 아래 '또는' 칸)으로 분리.
 *   ③ 일괄 담기 대량 처리 — 세션 캐시(resolveBatchPlace) · 예산 34초 · 동시 4 · 못 찾은 줄 문구 분기
 *      (힌트 있으면 '이름·지역만', 없으면 '이름만') · 비활성 버튼 문구 간결화.
 *   ④ 360px 마감 — 밤 알약 여백(기본 3px · ≤380 4px) · 상세 헤더 제목 오른쪽 여백(pr-1.5).
 *   ⑤ 빈 보관함 안내 문구 정리 · 03d 토스트 'Google 로그인이면 그대로' · 버전 0.8.205 (v23.205).
 *
 *   npm run verify:v23189:unit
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
check('① 05 게스트 저장 시트 — 1탭 안내를 Google 버튼 바로 위(로그인 묶음 안)로 이동', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const stepsNote = g.indexOf('data-testid="guest-sheet-steps-note"');
  const backupPath = g.indexOf('data-testid="guest-sheet-backup-path"');
  const backupBtn = g.indexOf('data-testid="guest-sheet-backup"');
  const loginGroup = g.indexOf('data-testid="guest-sheet-login-group"');
  const loginNote = g.indexOf('data-testid="guest-sheet-login-group"');
  const track = g.indexOf('data-testid="guest-sheet-google-track"');
  const googleBtn = g.indexOf('data-testid="guest-sheet-link-google"');
  ok(stepsNote > 0 && backupPath > stepsNote && backupBtn > backupPath && loginGroup > backupBtn, '기본 순서(단계 안내 → 경로 → 백업 버튼 → 로그인 묶음)가 아니다');
  ok(track > loginNote && googleBtn > track, "1탭 안내가 로그인 묶음의 Google 버튼 바로 위가 아니다");
  ok(g.includes("tr('Google은 백업 없이 1탭으로 이어져요', 'Google carries on in one tap, no backup')"), '1탭 안내 문구가 바뀌었다');
  ok(track > loginGroup && track < googleBtn, '1탭 안내가 로그인 묶음 밖에 있다');
  return 'steps-note → backup-path → backup → login-group(google-track → Google 버튼 · kakao-track → 카카오 버튼)';
});

/* ② */
check("② 06a 마이 백업 카드 — Google [1탭]을 1→2→3 흐름 밖으로 분리(저장 → 카카오 → 복원 → 또는 Google)", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const cardAt = ss.indexOf('data-testid="me-backup-card"');
  ok(cardAt > 0, 'me-backup-card 가 없다');
  const card = ss.slice(cardAt, cardAt + 16000);
  const saveAt = card.indexOf('data-testid="me-backup-export"');
  const kakaoAt = card.indexOf('data-testid="me-backup-login-kakao"');
  const restoreAt = card.indexOf('data-testid="me-restore-file"');
  const altAt = card.indexOf('data-testid="me-backup-google-alt"');
  const loginAt = card.indexOf('data-testid="me-backup-login"');
  ok(saveAt > 0 && kakaoAt > saveAt && restoreAt > kakaoAt && altAt > restoreAt && loginAt > altAt, '순서가 ① 저장 → ② 카카오 → ③ 복원 → 또는 Google 이 아니다');
  const loginTag = card.slice(card.indexOf('<button', card.lastIndexOf('data-testid="me-backup-google-alt"')) >= 0 ? card.lastIndexOf('<button', loginAt) : loginAt, loginAt + 400);
  ok(!/data-step="2"/.test(card.slice(loginAt - 600, loginAt + 600)), 'Google 버튼에 data-step=2 가 남았다');
  ok(loginTag.includes('data-google-1tap="1"') || card.slice(loginAt - 300, loginAt + 300).includes('data-google-1tap="1"'), 'Google 1탭 표시(data-google-1tap)가 없다');
  ok(card.includes("tr('또는 · Google은 지금 일정 그대로', 'or · Google keeps the plans as they are')"), 'Google 대안 구분선 문구가 없다');
  ok(card.includes("tr('또는 · 카카오는 새 계정이에요', 'or · Kakao starts a new account')"), '카카오 구분선 문구가 없다');
  ok(!/me-backup-login-or[\s\S]{0,600}Google은 지금 일정 그대로/.test(card), '카카오 구분선에 Google 문구가 남았다');
  ok(/me-backup-login[\s\S]{0,900}?me-backup-google-1tap/.test(card), 'Google 1탭 알약이 없다');
  return '저장[1] → 카카오[2] → 복원[3] → 또는 Google 1탭(번호 밖)';
});

/* ③ */
check('③ 일괄 담기 대량 처리 — 세션 캐시 · 예산 34초 · 동시 4 · 못 찾은 줄 문구 분기', () => {
  const bp = code('src/lib/batchPlaceResolve.ts');
  ok(bp.includes('const resolveCache = new Map<string, ResolvedBatchPlace>();'), '세션 캐시가 없다');
  ok(bp.includes('const result = await resolveBatchPlaceUncached(name, hint, opts);') && bp.includes('if (result) {'), '캐시 성공 저장 분기가 없다');
  ok(bp.includes('async function resolveBatchPlaceUncached('), 'resolveBatchPlaceUncached 분리가 없다');
  const sa = code('src/components/stash/StashAddSheet.tsx');
  ok(sa.includes('const deadline = Date.now() + 34000;') && sa.includes('Math.min(4, nameItems.length)'), '예산 34초·동시 4 가 아니다');
  ok(sa.includes('`핀이 없는 장소 ${batchMissed}곳 — 이름·지역만 담았어요. 지도에서 추가로 핀을 찍어 보세요`') && sa.includes('`핀이 없는 장소 ${batchMissed}곳 — 이름만 담았어요. 지도에서 추가로 핀을 찍어 보세요`'), "못 찾은 줄 문구의 힌트 분기가 없다");
  ok(sa.includes('{hint?.label\n                  ? tr(') || /hint\?\.label\s*\?\s*tr\(/.test(sa), '힌트 유무 분기가 없다');
  ok(!sa.includes('장소를 한 줄에 하나씩 붙여넣어 주세요'), '옛 비활성 버튼 문구가 남았다');
  ok(sa.includes("tr('붙여넣으면 담을 곳을 찾아요', 'Paste a list to add places')"), '새 비활성 버튼 문구가 없다');
  return '캐시(성공만) · 34초 · 동시 4 · 힌트 있음=이름·지역만 / 없음=이름만 · 짧은 버튼명';
});

/* ④ */
check('④ 360px 마감 — 밤 알약 여백(기본 3px · ≤380 4px) · 상세 헤더 제목 오른쪽 여백 pr-1.5', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes("weather.night ? 'inline-flex items-center gap-px rounded-full bg-[#26364D] px-[4px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)] max-[380px]:gap-0 max-[380px]:px-[4px]'"), '밤 알약 여백이 3px/4px 가 아니다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes('<div className="min-w-0 flex-1 pl-0.5 pr-2 max-[380px]:pr-3">'), '상세 헤더 제목 오른쪽 여백(pr-1.5)이 없다');
  return '밤 알약 px 3→4(≤380) · 헤더 제목 pr 2→6px';
});

/* ⑤ */
check("⑤ 빈 보관함 안내 정리 · 03d 토스트 'Google 로그인이면 그대로' · 버전 0.8.205", () => {
  const ss = code('src/components/stash/StashScreen.tsx');
  ok(ss.includes("tr('목록을 붙여넣어 한 번에 담거나, 친구를 초대해 함께 모아 보세요.', 'Paste a list to add many at once, or invite friends to collect together.')"), '빈 보관함 안내 문구가 없다');
  ok(!ss.includes('위의 ‘장소 담기’에서 이름을 검색하거나'), '헤더 버튼을 되풀이하던 옛 문구가 남았다');
  const nps = code('src/components/NewPlanSheet.tsx');
  ok(nps.includes("tr('Google 로그인이면 그대로 · 백업 파일은 마이'") && !nps.includes('Google 연결이면 그대로'), '03d 토스트 어휘가 통일되지 않았다');
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205' && APP_VERSION_LABEL === '0.8.205 (v23.205)' && SW_CACHE_VERSION === 'moaplan-v23.205', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.205', 'package.json 버전');
  ok(pkg.scripts['verify:v23189:unit'] && pkg.scripts['verify:v23189'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("moaplan-v23.205"), 'SW 캐시 버전');
  return '안내 문구 · 토스트 · 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록';
});
const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.205 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
