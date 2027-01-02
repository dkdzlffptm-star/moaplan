/**
 * v23.204 단위 검증 — 모아플랜 디자인·UI 개편 53탄(무료·웹 · 목표 9.5).
 *   ① N빵 정산 빈 상태 대청소 — 0원 카드 2개 → '함께 쓴 돈' 카드 하나 · '지출 추가' 진입 3곳 → 하단 고정 바 하나
 *      (점선 배너 '첫 지출'·예시 옆 CTA 제거) · 홍보 3곳 → 빈 상태에선 '정산 리포트 견본 보기' 한 줄 ·
 *      예시 45,000원 ↔ 66,000원 혼재 → 체험 박스 하나(3명 66,000원 = 1인당 22,000원 · 빈 화면에서 자동 펼침).
 *   ② 05 3단계 칩·06a Google [2] 배지 · 03d 토스트 — Google 1탭 유지 길을 백업 1→2→3 순서와 분리해 안내.
 *   ③ 준비물 '+3' 표기(→ '+3개' · 항목을 칩 3개로) · 준비물 탭에서 환율 띠(03d) 제거.
 *   ④ 공유 랜딩(#/s/<slug>) 지도에서 내부 상태 배지('해외 일정 · 기본 지도로 보는 중') 비노출.
 *   ⑤ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 검사 3종 등록.
 *
 *   npm run verify:v23186:unit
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
check("① N빵 정산 빈 상태 대청소 — 빈 상태 = '함께 쓴 돈' 카드 하나 · '지출 추가'는 하단 고정 바 하나 · 홍보 3곳 → 견본 링크 1줄 · 예시 하나(66,000원)", () => {
  const st = code('src/components/plan/SplitTab.tsx');
  ok(st.includes('const isEmpty = !loading && expenses.length === 0;'), '빈 상태 분기(isEmpty)가 없다');
  /* 0원 카드 2개 → 1개: 예산 카드는 지출이 있을 때만, 빈 상태에서는 '함께 쓴 돈' 카드 머리로 예산 설정·내 계좌 이동 */
  ok(/\{!isEmpty && \(\s*<div className="card p-4">/.test(st), '예산 카드가 빈 상태에서도 그려진다');
  ok(st.includes('data-testid="split-budget-edit"') && st.includes('data-testid="split-account-edit"'), '빈 상태 카드 머리 예산 설정·내 계좌 링크가 없다');
  ok(st.includes('data-testid="split-empty-hint"'), '빈 상태 안내 줄(testid)이 없다');
  /* 첫 지출 CTA 하나 — 점선 배너·예시 옆 버튼·별도 split-empty-add 제거, 하단 고정 바 '지출 추가'만 */
  ok(!st.includes('split-empty-banner') && !st.includes('split-empty-example-cta') && !st.includes('data-testid="split-empty-add"'), '첫 지출 CTA 중복(배너·예시 옆 버튼)이 남았다');
  ok((st.match(/data-testid="split-action-bar"/g) ?? []).length === 1 && st.includes("data-testid=\"split-action-bar\""), '하단 고정 바가 없다');
  /* 홍보 3곳 → 빈 상태에서는 '정산 리포트 견본 보기' 한 줄(같은 testid · data-empty-link=1) */
  const promoAt = st.indexOf('data-testid="settlement-report-card"');
  const promoWrapAt = st.lastIndexOf('{!isEmpty && (', promoAt);
  ok(promoAt > 0 && promoWrapAt > 0 && /^\{!isEmpty && \(\s*<>/.test(st.slice(promoWrapAt)), '리포트·견본·팀 패스 홍보 묶음이 빈 상태에서 숨지 않는다');
  ok(st.includes("data-testid=\"report-sample-preview\"\n          data-empty-link=\"1\""), '빈 상태 견본 링크(data-empty-link)가 없다');
  ok(st.includes("tr('정산 리포트 견본 보기', 'See a sample report')"), '빈 상태 견본 링크 문구가 다르다');
  /* 예시 하나로 통일 — 45,000원 정적 카드 제거 · 66,000원 체험 박스 · 빈 화면에서 자동 펼침(스크롤 없음) */
  ok(!st.includes('예시 · 3명이 저녁 45,000원'), '옛 45,000원 정적 예시가 남았다');
  ok(st.includes("tr('예시 · 3명이 66,000원', 'Example · ₩66,000 for 3')"), '통일 예시 제목(66,000원)이 없다');
  ok(st.includes('amount: 45000') && st.includes('amount: 12000') && st.includes('amount: 9000'), '예시 3건(45,000·12,000·9,000) 구성이 아니다');
  ok(st.includes('demoAutoRef') && st.includes("setDemoMode((m) => (m === 'none' ? 'treasurer' : m))"), '빈 상태에서 예시가 자동으로 펼쳐지지 않는다');
  ok(st.includes('demoWasOpen.current = true;'), '자동 펼침이 화면을 끌어내리지 않게 스크롤을 막지 않는다');
  /* 참여자 칩 줄은 한 곳(memberRow) — 빈 상태에서도 '추가' 진입 유지 */
  ok((st.match(/data-testid="split-member-row"/g) ?? []).length === 1 && (st.match(/data-testid="split-member-add"/g) ?? []).length === 1, '참여자 칩 줄이 중복 선언됐다');
  ok(st.includes('{isEmpty && memberRow}') && st.includes('{memberRow}'), 'memberRow 가 빈 상태/정산 카드 두 곳에 쓰이지 않는다');
  return '빈 상태 = 함께 쓴 돈 1카드(+예산·내 계좌) · 지출 추가 하단 바 1곳 · 견본 링크 1줄 · 예시 66,000원 자동 펼침 · memberRow 1곳';
});

/* ② */
check("② Google 1탭 트랙 분리 — 05 '1→2→3 순서는 백업 파일로 옮기기' 한 줄 + 1탭 알약 · 06a 번호 [2] → 1탭 알약(카카오 [2] 유지) · 03d 토스트", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes('data-testid="guest-sheet-google-track"') && g.includes("tr('Google은 백업 없이 1탭으로 이어져요', 'Google carries on in one tap, no backup')"), '05 Google 1탭 트랙 안내 줄이 없다');
  ok(g.includes('data-testid="guest-sheet-google-1tap"') && g.includes("tr('1탭', '1 tap')"), '05 Google 1탭 알약이 없다');
  ok(g.includes("aria-label={tr('Google로 로그인 — 백업 없이 1탭, 지금 일정 그대로 이어져요', 'Sign in with Google — one tap, no backup, keeps this plan as it is')}"), '05 Google aria 가 바뀌었다');
  ok(g.includes('1 백업 파일 저장') && g.includes('2 로그인') && g.includes('3 복원'), '05 단계 칩 1→2→3 이 바뀌었다');
  ok(g.includes("'Google은 백업 없이 1탭으로 이어져요'") && g.includes("'카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요'"), '05 로그인 안내 문구가 바뀌었다');

  const st = code('src/components/SettingsScreen.tsx');
  const loginAt = st.indexOf('data-testid="me-backup-login"');
  const loginEnd = st.indexOf('</button>', loginAt);
  const loginBlock = st.slice(loginAt, loginEnd);
  ok(loginAt > 0 && loginEnd > loginAt, '06a Google 버튼이 없다');
  ok(loginBlock.includes('data-testid="me-backup-google-1tap"') && loginBlock.includes("tr('1탭', '1 tap')"), '06a Google 1탭 알약이 없다');
  ok(!/aria-hidden="true"\s*>\s*\n\s*2\s*\n\s*<\/span>/.test(loginBlock), '06a Google 버튼에 번호 배지 2가 남았다');
  ok(loginBlock.includes("aria-label={tr('Google로 로그인 — 백업 없이 1탭, 지금 일정 그대로 이어져요', 'Sign in with Google — one tap, no backup, keeps this plan as it is')}"), '06a Google aria 가 바뀌었다');
  const kakaoAt = st.indexOf('data-testid="me-backup-login-kakao"');
  ok(kakaoAt > 0 && /aria-hidden="true"\s*>\s*\n\s*2\s*\n\s*<\/span>/.test(st.slice(kakaoAt, kakaoAt + 900)), '06a 카카오 [2] 배지가 사라졌다');
  ok(st.includes('const backupSavePrimary = user.is_guest;'), '주 CTA(백업 저장) 위계가 바뀌었다');
  ok(st.includes("tr('게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요', 'Guest plans — move to Kakao or a new account in the steps below')"), '06a 순서 안내 줄이 바뀌었다');

  const np = code('src/components/NewPlanSheet.tsx');
  ok((np.match(/Google 로그인이면 그대로 · 백업 파일은 마이/g) ?? []).length === 2, '03d 첫 일정 토스트 새 문구가 두 생성 경로에 없다');
  ok(!np.includes('백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원'), '03d 옛 토스트 문구가 남았다');
  ok(np.includes("'Connect Google to keep it · back up in My'"), '03d 토스트 영문 문구가 없다');
  return '05 트랙 안내 줄 + 1탭 알약 · 06a Google 1탭(카카오 [2] 유지 · 백업 주 CTA 유지) · 03d 토스트 새 문구 ×2';
});

/* ③ */
check("③ 준비물 '+3개'·항목 칩 3개 + 준비물 탭에서 환율 띠(03d) 제거 — 390 첫 화면에 날씨 카드·추천 묶음", () => {
  const ck = read('src/components/plan/ChecklistTab.tsx');
  ok(ck.includes("tr(`+${packingCount(packing.groups)}개`, `+${packingCount(packing.groups)}`)"), "날씨 맞춤 준비물 개수 표기가 '+N개'가 아니다");
  ok(ck.includes('data-testid="checklist-weather-count"'), '개수 표식 testid 가 없다');
  ok(ck.includes('data-testid={`checklist-weather-items-${group.id}`}'), '항목 칩 줄이 없다');
  ok(ck.includes('{group.items.map((item) => (') && !ck.includes("{group.items.map((item) => tr(item.ko, item.en)).join(' · ')}"), '항목이 여전히 가운뎃점 한 줄로 이어진다');
  ok(ck.includes("tr(`+${group.items.length}개`, `+${group.items.length}`)"), '묶음 오른쪽 개수가 +N개가 아니다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("{subTab === 'timeline' && (plan.travel_mode || isOverseasPlan(plan)) && ("), '여행 띠가 일정 탭에서만 보이지 않는다');
  ok(!ps.includes("{subTab !== 'split' && (plan.travel_mode || isOverseasPlan(plan)) && ("), '옛 조건(정산만 숨김)이 남았다');
  return '+N개 · 항목 칩 3개 · 여행 띠는 timeline 탭 전용(준비물 탭 환율 띠 제거)';
});

/* ④ */
check("④ 공유 랜딩(#/s/<slug>) 내부 상태 배지 숨김 — RouteMap hideAutoNotice(기본 false) · ShareScreen 이 true 로 전달 · 지도·출처 표기는 그대로", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('hideAutoNotice = false,') && rm.includes('hideAutoNotice?: boolean;'), 'RouteMap hideAutoNotice prop 이 없다');
  ok(rm.includes('{canSwitchMap && !hideAutoNotice && ('), '배지 조건에 hideAutoNotice 가 없다');
  ok(rm.includes('<MapAutoNotice overseas={overseas} provider={activeMap} className="absolute left-2 top-2 z-[500]" />'), 'MapAutoNotice 렌더가 바뀌었다');
  const sh = code('src/components/ShareScreen.tsx');
  const mapAt = sh.indexOf('data-testid="share-route-map"');
  ok(mapAt > 0 && sh.slice(mapAt, mapAt + 500).includes('hideAutoNotice'), '공유 랜딩 RouteMap 이 hideAutoNotice 를 넘기지 않는다');
  ok(sh.slice(mapAt, mapAt + 500).includes('show={mapOpen}'), '공유 랜딩 지도 토글이 바뀌었다');
  return 'RouteMap hideAutoNotice · ShareScreen hideAutoNotice · 지도/Leaflet 표기 유지';
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.204 (v23.204) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.204' && pkg.version === '0.8.204', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23186:unit'] === 'string', 'verify:v23186:unit 미등록');
  ok(typeof scripts['verify:v23186'] === 'string', 'verify:v23186 미등록');
  ok(typeof scripts['v23186-live-shots'] === 'string', 'v23186-live-shots 미등록');
  ok(typeof scripts['verify:v23185'] === 'string' && typeof scripts['verify:v23184'] === 'string', '직전 회차 스크립트 없음');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23186 unit/check/live 등록`;
});

console.log('');
const passed = results.filter((r) => r.ok).length;
console.log(`==== v23.204 단위 ${results.length}건 · 통과 ${passed} · 실패 ${results.length - passed} ====`);
if (passed !== results.length) process.exit(1);
