/**
 * v23.70 단위 검증 — v23.69 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.70 / v23.70)
 *   ② 홈 목적 한 줄 — '함께 짜고 장소 투표하는 여행·모임 일정 · 지도·정산'(협업·투표 차별점)
 *   ③ 백업·로그인·복원 상태 구분 표시 — 게스트 시트 steps·홈 백업 안내 상태 줄·로그인 직후 가져오기 카드
 *      ('백업 저장 완료/확인 전/전 · 로그인 전/완료 · 복원 남음/완료'), 자동 이관 약속 없음
 *   ④ 지도 카드에 길찾기 한계 한 줄 — '구간을 누르면 외부 지도 앱에서 길찾기 — 대중교통·운전은 미계산'
 *      + 폴백 안내 카드 여백 강화·이유 title 툴팁(무료 범위)
 *   ⑤ 팀 패스 경계 카드 — '패스에서 열려요'를 기능 단위 대비(무료 한도 → 팀 패스)로 정리
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.70 검사 3종 등록
 *
 *   npm run verify:v2370:unit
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
  ok(BUILD_TAG === 'v23.159', BUILD_TAG);
  ok(pkg.version === '0.8.159', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 홈 목적 한 줄 — 장소 투표 · 지도 · N빵 정산을 일정 한곳에(ko/en)', () => {
  const i18n = read('src/lib/i18n.ts');
  const at = i18n.indexOf("'home.purpose': {");
  ok(at > 0, 'i18n 에 home.purpose 키가 없다');
  const block = i18n.slice(at, at + 420);
  ok(/ko: '장소 투표 · 지도 · N빵 정산을 일정 한곳에'/.test(block), '한국어 문장이 계약과 다르다');
  ok(/en: '[^']+'/.test(block), '영어 문장이 없다');
  ok(/투표/.test(block) && /일정/.test(block) && /지도/.test(block) && /N빵 정산/.test(block), '투표·일정·지도·정산이 문장에 없다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-purpose"/.test(hs) && /t\('home\.purpose'\)/.test(hs), '홈이 목적 한 줄을 그리지 않는다');
  return 'ko: 장소 투표 · 지도 · N빵 정산을 일정 한곳에';
});

/* ③ */
check("③ 백업·로그인·복원 상태 구분 — 게스트 시트·홈 상태 줄·가져오기 카드(자동 이관 없음)", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  ok(stepsAt > 0, 'guest-sheet-steps 가 없다');
  /* v23.77 ① — 단계 칩(data-step·data-active)이 붙어 블록이 길어졌다. */
  const steps = g.slice(stepsAt - 120, stepsAt + 2600);
  for (const word of ['1/2 백업 저장 완료', '1/2 백업 저장 확인 전', '1/2 백업 저장', '2/2 로그인 → 복원']) {
    ok(steps.includes(word), `게스트 시트 3단계 상태 '${word}' 가 없다`);
  }
  ok(/backupConfirmed/.test(steps) && /lastBackupAt/.test(steps), '백업 상태(저장·확인)에 따라 표시가 갈리지 않는다');
  ok(!/자동으로 옮|자동 이관/.test(g), '게스트 시트가 자동 이관을 약속한다(보류 항목)');

  const hs = code('src/components/HomeScreen.tsx');
  const statusAt = hs.indexOf('data-testid="home-guest-backup-status"');
  ok(statusAt > 0, '홈 백업 안내 상태 줄(home-guest-backup-status)이 없다');
  const status = hs.slice(statusAt - 200, statusAt + 1400);
  for (const word of ['백업 완료 · 1/2', '백업 확인 전 · 0/2', '백업 전 · 0/2']) {
    ok(status.includes(word), `홈 게스트 상태 줄에 '${word}' 가 없다`);
  }
  /* v23.126 ③ — 다음 단계(2/2 로그인 → 복원)는 보이는 줄에서 빼고 접근성 이름(aria-label)이 맡는다. */
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\} · 1\/2 백업 저장 → 2\/2 로그인 → 복원`/.test(hs), '다음 단계(2/2) 안내가 접근성 이름에서도 사라졌다');
  const impAt = hs.indexOf('data-testid="home-guest-import-steps"');
  ok(impAt > 0, '홈 게스트 가져오기 3단계가 없다');
  const imp = hs.slice(impAt - 200, impAt + 1200);
  for (const word of ['1/2 백업 저장 완료', '1/2 백업 저장', '2/2 복원 완료', '2/2 복원 남음']) {
    ok(imp.includes(word), `로그인 직후 3단계 상태 '${word}' 가 없다`);
  }
  ok(/readRestoreComplete/.test(hs) && /restoreComplete/.test(imp), '복원 완료 여부를 기기 기억에서 읽지 않는다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return '게스트: 저장 완료/확인 전/전 · 로그인 전 · 복원 남음 / 로그인 뒤: 1 저장 · 2 로그인 완료 · 3 복원 남음/완료';
});

/* ④ */
check("④ 지도 카드 — '대중교통·운전은 미계산' 한 줄 + 폴백 안내 여백·title 툴팁", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-transit-limit"');
  ok(at > 0, 'map-transit-limit 줄이 없다');
  const block = rm.slice(at - 200, at + 700);
  ok(/대중교통·운전은 미계산/.test(block), '수단별 시간을 계산하지 않는다는 문구가 없다');
  ok(/구간 탭 시 외부 지도 길찾기/.test(block), '외부 지도 앱 버튼의 역할을 먼저 말하지 않는다');
  ok(!/fetch\(|apiKey|key=/.test(block), '무료 범위를 넘는 외부 호출이 붙었다');
  ok(rm.includes('data-testid="map-meta-head"') && at > rm.indexOf('data-testid="map-meta-head"'), '한계 줄이 메타 토글 아래 늘 보이는 자리에 없다');
  /* 폴백 안내 카드 여백 + 이유 title 툴팁 — 기존 sr-only 이유·구조는 유지 */
  const noticeAt = rm.indexOf('data-testid="map-route-fallback-notice"');
  ok(noticeAt > 0, '폴백 고지가 없다');
  const notice = rm.slice(noticeAt - 400, noticeAt + 1700);
  ok(/title=\{trText\(MAP_TEXT\.fallbackWhy\.ko, MAP_TEXT\.fallbackWhy\.en\)\}/.test(notice), '폴백 이유가 title 툴팁으로 없다');
  /* v23.75 ② — 폴백 카드를 컴팩트하게: 고지 한 줄(py-1 · 11.5px) + 32px 동선 버튼. */
  ok(/px-2 py-0\.5/.test(notice) && /gap-1\b/.test(notice), '폴백 안내 카드 여백·크기가 컴팩트 계약과 다르다');
  ok(/data-testid="map-route-fallback-why"/.test(notice), '기존 sr-only 이유가 사라졌다');
  /* v23.159 ① 계약 갱신 — 해외 풀폭 map-google-route 제거, 동선 전체 길찾기는 도크 알약(map-external-directions) 하나. */
  ok(!/data-testid="map-google-route"/.test(rm) && /data-testid="map-external-directions"/.test(rm), '동선 길찾기 진입(도크 알약)이 사라졌다');
  return '구간→외부 앱 길찾기 · 대중교통·운전 시간 미계산 · 폴백 카드 여백·title';
});

/* ⑤ */
check('⑤ 팀 패스 경계 카드 — 기능 단위 대비(무료 한도 → 팀 패스)로 정리', () => {
  const pro = code('src/components/ProModal.tsx');
  const at = pro.indexOf('data-testid="pro-pass-unlocks"');
  ok(at > 0, 'pro-pass-unlocks 가 없다');
  /* v23.99 ④ 계약 갱신 — 포토북 행이 2열 두 칸으로 나뉘며 DOM 이 늘었다(탐색 창 +3400 → +3700) */
  /* v23.150 ① — 견본 미리보기 버튼이 접이식 상세 안으로 내려가 탐색 창을 넓힌다(+5200 → +7400). */
  const block = pro.slice(at - 400, at + 7400);
  ok(/grid-cols-2/.test(block), '기능 단위 2열 대비가 아니다');
  for (const word of ['AI 코스', '영수증', '정산 리포트', '오프라인 팩', '포토북 사진 담기']) {
    ok(block.includes(word), `기능 단위 항목 '${word}' 가 없다`);
  }
  ok(/→/.test(block) && /무제한/.test(block) && /미리보기/.test(block) && /무료 미리보기/.test(block), '무료 한도 → 팀 패스 대비 문구가 없다');
  /* 기존 계약(경계 카드 구조·기준 줄·3행) 유지 */
  ok(/data-testid="pro-compare-glance"/.test(pro), '경계 카드가 사라졌다');
  ok(/data-testid="pro-free-baseline"/.test(pro) && /data-testid="pro-pass-free-box"/.test(pro) && !/pro-free-forever/.test(pro), '기준 줄·계속 무료(2열 무료 칸)가 사라졌다');
  ok(/data-testid="pro-pass-unlocks"/.test(pro), '무료 한도 → 팀 패스 2열 칸이 사라졌다');
  ok(/data-testid="pro-cta-beta-chip"/.test(pro) && /실결제·자동 전환 없음/.test(pro), '지금 무료·실결제 없음 칩이 사라졌다');
  ok(/3,900원/.test(pro), '3,900원 기준이 사라졌다');
  return '5개 기능 2열(무료 한도 → 팀 패스) · 기준 줄·3행·베타 칩 유지';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.70 검사 3종 등록', () => {
  const files = [
    'src/components/HomeScreen.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/ProModal.tsx',
    'src/components/plan/RouteMap.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2370:unit', 'verify:v2370', 'v2370-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.70 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
