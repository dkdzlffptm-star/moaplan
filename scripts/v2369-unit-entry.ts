/**
 * v23.69 단위 검증 — v23.68 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.69 / v23.69)
 *   ② 홈 목적 한 줄 — '여행·모임 일정이 중심, 지도·정산이 붙어요'(일정이 중심·지도/정산이 붙는다)
 *   ③ 빈 일정 CTA 위계 — 1차 '첫 장소 추가' 하나(브랜드 채움·48px) · 게스트 한 줄 '로그인 없이 바로 시작'
 *      (isGuest 조건부, 첫 버튼과 AI 코스 사이) · AI 코스는 브랜드 테두리 흰 버튼(보조)
 *   ④ 게스트 시트 — 로그인 버튼 바로 위 3단계 재안내(guest-sheet-login-steps) · 자동 이관 약속 없음
 *   ⑤ 복원 완료 안내 — backupMemory.restoreComplete 기억 · 성공 때 기록 · 새로 고침 뒤 마이 배너 ·
 *      로그인 직후 홈 게스트-가져오기 카드에 3단계(2 완료 · 3 복원만 남음)
 *   ⑥ 팀 패스 한 줄 — '한도 없이 · 정산 리포트 CSV·PDF · 오프라인 팩'까지 말한다(실결제 없음 유지)
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.69 검사 3종 등록
 *
 *   npm run verify:v2369:unit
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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.169', BUILD_TAG);
  ok(pkg.version === '0.8.169', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 홈 목적 한 줄 — 장소 투표 · 지도 · N빵 정산을 일정 한곳에(ko/en)', () => {
  const i18n = read('src/lib/i18n.ts');
  const at = i18n.indexOf("'home.purpose': {");
  ok(at > 0, 'i18n 에 home.purpose 키가 없다');
  const block = i18n.slice(at, at + 260);
  ok(/ko: '장소 투표 · 지도 · N빵 정산을 일정 한곳에'/.test(block), '한국어 문장이 계약과 다르다');
  ok(/en: '[^']+'/.test(block), '영어 문장이 없다');
  ok(/투표/.test(block) && /지도/.test(block) && /N빵 정산/.test(block) && /일정/.test(block), '투표·일정·지도·정산 구조가 문장에 없다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-purpose"/.test(hs) && /t\('home\.purpose'\)/.test(hs), '홈이 목적 한 줄을 그리지 않는다');
  return 'ko: 장소 투표 · 지도 · N빵 정산을 일정 한곳에';
});

/* ③ */
check("③ 빈 일정 CTA 위계 — 첫 장소 추가 하나(브랜드 채움·48px) · 게스트 한 줄 · AI 코스는 테두리 보조", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="timeline-add-first"');
  ok(at > 0, '첫 장소 추가 버튼이 없다');
  const addBtn = tl.slice(tl.lastIndexOf('<button', at), tl.indexOf('</button>', at));
  ok(/min-h-\[48px\]/.test(addBtn) && /bg-brand/.test(addBtn) && /text-white/.test(addBtn) && /w-full/.test(addBtn), '첫 장소 추가가 1차 강조(브랜드 채움·48px·전체 폭)가 아니다');
  const aiAt = tl.indexOf('data-testid="empty-ai-fill"');
  ok(aiAt > 0, 'AI 10초 코스 버튼이 없다');
  const aiBtn = tl.slice(tl.lastIndexOf('<button', aiAt), tl.indexOf('</button>', aiAt));
  ok(/bg-white/.test(aiBtn) && /text-brand/.test(aiBtn) && /border-brand/.test(aiBtn) && /min-h-\[44px\]/.test(aiBtn), 'AI 코스가 보조(흰 배경·브랜드 테두리)가 아니다');
  ok(!/\bbg-brand\b(?!-)/.test(aiBtn), 'AI 코스가 아직 1차 채움이다');
  const noteAt = tl.indexOf('data-testid="empty-guest-note"');
  ok(noteAt > at && noteAt < aiAt, '게스트 한 줄(empty-guest-note)이 첫 버튼과 AI 코스 사이에 없다');
  const noteBlock = tl.slice(noteAt - 300, noteAt + 500);
  ok(/isGuest && \(/.test(noteBlock), '게스트 한 줄이 isGuest 조건부가 아니다');
  ok(/로그인 없이 바로 시작/.test(noteBlock), "'로그인 없이 바로 시작' 문구가 없다");
  ok(/이 기기에 저장/.test(noteBlock), '게스트 저장 위치 한 줄이 없다');
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/isGuest=\{user\.is_guest\}/.test(plan), 'PlanScreen 이 게스트 여부를 TimelineTab 에 넘기지 않는다');
  return '1차: 첫 장소 추가(48px) · 게스트 한 줄 · AI 보조(테두리)';
});

/* ④ */
check('④ 게스트 시트 — 3단계 진행 막대·경로 한 줄로 단순화(중복 3단계 띠 없음) · 자동 이관 약속 없음', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  const noteAt = g.indexOf('data-testid="guest-sheet-steps-note"');
  const pathAt = g.indexOf('data-testid="guest-sheet-backup-path"');
  ok(stepsAt > 0 && noteAt > stepsAt, '기존 3단계·안내 줄이 없다');
  ok(pathAt > noteAt, '저장 위치·파일명·불러오기 경로 한 줄이 안내 카드 아래에 없다');
  ok(/data-testid="guest-sheet-steps-bar"/.test(g), '진행 막대가 없다');
  ok(g.indexOf('data-testid="guest-sheet-login-steps"') === -1, '중복 3단계 띠(guest-sheet-login-steps)가 남아 있다');
  const stepsBlock = g.slice(stepsAt - 200, noteAt + 200);
  ok(/1 백업 파일 저장/.test(stepsBlock) && /2 로그인/.test(stepsBlock) && /3 복원/.test(stepsBlock), '단계 토큰(1 저장 → 2 로그인 → 3 복원)이 사라졌다');
  const pathBlock = g.slice(pathAt, pathAt + 1400);
  /* v23.84 ① — 복원은 마이 상단 카드로 나가 '마이 › 백업 파일에서 복원' 1탭이다. */
  ok(/다운로드/.test(pathBlock) && /moaplan-backup/.test(pathBlock) && /마이/.test(pathBlock) && /백업 파일에서 복원/.test(pathBlock), '저장 위치·파일명·진입 경로가 한 줄에 없다');
  const linkAt = g.indexOf('data-testid="guest-sheet-link-google"');
  const backupAt = g.indexOf('data-testid="guest-sheet-backup"');
  ok(pathAt < linkAt && pathAt < backupAt, '경로 안내가 로그인·백업 버튼보다 아래에 있다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  return '진행 막대 + 1→2→3 한 줄 → 안내 → 경로 한 줄(중복 띠 제거) → 버튼 순';
});

/* ⑤ */
check("⑤ 복원 완료 안내 — 성공 때 기기에 남겨 새로 고침 뒤 배너 · 로그인 직후 홈 카드 3단계", () => {
  const mem = code('src/lib/backupMemory.ts');
  ok(/RESTORE_KEY = 'moaplan\.restoreComplete\.v1'/.test(mem), 'restoreComplete 저장 키가 없다');
  ok(/export function markRestoreComplete/.test(mem) && /export function readRestoreComplete/.test(mem) && /export function clearRestoreComplete/.test(mem), 'restoreComplete 함수 3종이 없다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(/markRestoreComplete\(parts\.join\(' · '\), summary\.plans, restoredTitles\)/.test(me), '새 형식 복원 성공 때 기록하지 않는다');
  ok(/markRestoreComplete\(`\$\{entries\.length\}개 항목`\)/.test(me), '옛 형식 복원 성공 때 기록하지 않는다');
  ok(/data-testid="restore-complete-notice"/.test(me) && /백업 복원 완료/.test(me), '복원 완료 배너가 없다');
  ok(/data-testid="restore-complete-dismiss"/.test(me) && /clearRestoreComplete\(\)/.test(me), '배너 닫기(확인)가 없다');
  ok(/이제 계정에 남아요/.test(me), '복원 성공 안내가 계정에 남는다는 사실을 말하지 않는다');
  const hs = code('src/components/HomeScreen.tsx');
  const impAt = hs.indexOf('data-testid="home-guest-import-steps"');
  ok(impAt > 0, '홈 게스트 가져오기 카드에 3단계 재안내가 없다');
  const impBlock = hs.slice(impAt - 200, impAt + 900);
  ok(/1 백업 파일 저장/.test(impBlock) && /3 복원 남음/.test(impBlock), '로그인 직후 3단계(1 저장 → 2 로그인 → 3 복원 남음)가 아니다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return '기록 2경로 · 배너+닫기 · 홈 카드 3단계 · 자동 이관 0';
});

/* ⑥ */
check("⑥ 팀 패스 한 줄(v23.126 1줄 압축) — '한도 없이' · 혜택(리포트 CSV·PDF · 오프라인 팩)은 경계 상자 · 실결제 없음 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  const at = pro.indexOf('data-testid="pro-positioning"');
  ok(at > 0, 'pro-positioning 이 없다');
  const block = pro.slice(at, at + 900);
  ok(/링크 하나로/.test(block) && /일행과 함께/.test(block), '포지셔닝 두 축이 사라졌다');
  ok(/한도 없이/.test(block), '무료 한도와의 차이(한도 없이)를 말하지 않는다');
  ok(new RegExp('팀 패스는 한도 없이').test(block), '1줄 압축 문장이 아니다');
  ok(/정산 리포트/.test(pro) && /오프라인 팩/.test(pro), '리포트 CSV·PDF 혜택이 경계 상자에 없다');
  ok(/오프라인 팩/.test(pro), '오프라인 팩 혜택이 없다');
  ok(/data-testid="pro-cta-beta-chip"/.test(pro) && /실결제·자동 전환 없음/.test(pro), '지금 무료·실결제 없음 칩이 사라졌다');
  ok(/3,900원/.test(pro) && /price: \{ ko: '지금 무료'/.test(pro), '가격(3,900원·지금 무료)이 바뀌었다');
  return '한도 없이 · 리포트 CSV·PDF · 오프라인 팩 · 베타 칩 유지';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.69 검사 3종 등록', () => {
  const files = [
    'src/components/plan/TimelineTab.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/SettingsScreen.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/ProModal.tsx',
    'src/lib/backupMemory.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2369:unit', 'verify:v2369', 'v2369-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.69 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
