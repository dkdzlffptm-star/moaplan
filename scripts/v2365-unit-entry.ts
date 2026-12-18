/**
 * v23.65 단위 검증 — v23.64 3자 외부 평가의 지적 5건을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.66 / v23.66)
 *   ② 게스트 첫 저장 — **상주 스트립**(`guest-first-save-strip`)이 첫 항목부터 보이고,
 *      백업 확인 뒤 사라진다 · 자동 이관 문구 없음(보류 유지)
 *   ③ 가격 문구 중복 정리 — 정산(비교·근거 줄 단축) · 마이(현재 플랜 토스트에서 가격·한도 문장 제거)
 *      · 페이월은 기준·비교를 그대로 가진다
 *   ④ 지도 폴백 장소 카드 — 핀 팝업이 OSM·로컬이 아는 것(방문 순서·카테고리·직선거리)을 적는다
 *      (구글·카카오 지도일 때는 기존 문장 그대로)
 *   ⑤ 무료 한도 **남은 횟수** — AI 코스·영수증 스캔·포토북 사용 자리에서 남은 수가 보인다
 *   ⑥ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2365:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { AI_FREE_TRIES, RECEIPT_FREE_PER_PLAN, aiTriesLeft, receiptScansLeft } from '../src/lib/freeLimits';
import { countNudgePlaces, guestFirstSaveStrip, guestNudgeReason } from '../src/lib/guestNudge';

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
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.67', BUILD_TAG);
  ok(pkg.version === '0.8.67', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 게스트 첫 저장 — 첫 항목부터 상주 스트립 · 백업 확인 뒤 사라짐', () => {
  const one = [{ id: '1', address: '성수동' }] as never;
  const two = [{ id: '1', address: '성수동' }, { id: '2', memo_pin: true, title: '메모' }] as never;
  ok(guestFirstSaveStrip(false, one) === false, '계정 사용자에게 스트립이 보인다');
  ok(guestFirstSaveStrip(true, [] as never) === false, '빈 일정에 스트립이 보인다');
  ok(guestFirstSaveStrip(true, one) === true, '첫 장소를 담았는데 스트립이 없다');
  ok(guestFirstSaveStrip(true, two) === true, '메모만 있어도 항목을 담은 것인데 스트립이 없다');
  ok(guestFirstSaveStrip(true, one, { backupConfirmed: true }) === false, '백업을 확인했는데 스트립이 남는다');
  /* 자동 모달(3곳) 조건은 그대로 — 스트립이 그 안내를 대신하지 않는다. */
  ok(guestNudgeReason(false, two) === null, '게스트 안내 조건 회귀');
  ok(countNudgePlaces(two as never) === 1, '장소 세기 회귀(메모 핀 제외)');
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/data-testid="guest-first-save-strip"/.test(plan), '일정 화면에 상주 스트립이 없다');
  ok(/guestFirstSaveStrip\(user\.is_guest, items/.test(plan), '게스트·항목으로 스트립을 판단하지 않는다');
  ok(/isBackupConfirmed\(readLastBackupAt\(\)\)/.test(plan), '백업 확인 상태를 읽지 않는다');
  ok(/onClick=\{\(\) => setSaveInfoManual\(true\)\}/.test(plan), '스트립을 누르면 저장·백업 안내가 열리지 않는다');
  ok(!/자동으로 옮|자동 이관 시작/.test(plan), '자동 이관을 약속하고 있다');
  return '게스트 1항목→보임 · 백업 확인→숨김 · 자동 이관 없음';
});

/* ③ */
check('③ 가격 문구 — 정산·마이는 짧게, 기준·비교는 페이월에', () => {
  const split = code('src/components/plan/SplitTab.tsx');
  const basisAt = split.indexOf('data-testid="split-pass-basis"');
  const cmpAt = split.indexOf('data-testid="split-pass-compare"');
  ok(basisAt > 0 && cmpAt > 0, '정산의 근거·비교 줄이 없다');
  const basis = split.slice(basisAt - 400, basisAt + 900);
  ok(/1인당 약/.test(basis) && /일정 1건에 한 번/.test(basis), '1인당·1회 근거가 사라졌다');
  ok(/베타에는 결제 없음/.test(basis), '베타 무료 사실이 없다');
  ok(!/자동 결제 없음/.test(basis), "'자동 결제 없음'이 '일정 1건에 한 번'과 겹친 채 남아 있다");
  const cmp = split.slice(cmpAt - 200, cmpAt + 700);
  ok(/무료 정산은 화면에서 바로/.test(cmp) && /CSV·PDF/.test(cmp), '무료/패스 차이가 사라졌다');
  ok(!/엑셀/.test(cmp), "비교 줄에 '엑셀'이 남아 카드 칩과 겹친다");
  /* 리포트 카드는 '무엇이 담기나'만 말하고 형식은 칩이 맡는다. */
  ok(!/엑셀 CSV와 PDF 한 장으로/.test(split), '리포트 카드 문장이 형식 칩과 같은 말을 두 번 한다');
  ok(/통화별 합계·적용 환율·참여자 부담·최소 이체까지/.test(split), '리포트 카드가 무엇이 담기는지 말하지 않는다');
  /* 마이 — 현재 플랜 토스트에서 가격·한도 문장을 걷어냈다(페이월 1곳). */
  const settings = code('src/components/SettingsScreen.tsx');
  ok(!/정식 출시 후 일정 1건 3,900원/.test(settings), '마이 토스트가 가격을 또 말한다');
  ok(!/AI 코스\(2회\)·영수증 스캔\(3장/.test(settings), '마이 토스트가 무료 한도를 또 말한다');
  ok(/가격·기간·혜택은 위 팀 패스 화면에서 한눈에/.test(settings), '마이가 어디를 보면 되는지 알려 주지 않는다');
  /* 페이월은 기준·비교를 그대로 가진다(중복 정리의 도착지). */
  const pro = code('src/components/ProModal.tsx');
  ok(/pro-free-baseline/.test(pro) && /pro-pass-unlocks/.test(pro) && /pro-pass-free-box/.test(pro), '페이월 기준·비교가 사라졌다');
  ok((pro.slice(0, pro.indexOf('data-testid="pro-terms-accordion"')).match(/3,900원/g) ?? []).length === 1, '페이월 금액 1회 계약 위반');
  return '정산 2줄 · 마이 1줄 · 페이월 1곳';
});

/* ④ */
check('④ 지도 폴백 — 핀 팝업이 방문 순서·카테고리·직선거리를 적는다', () => {
  const map = code('src/components/plan/RouteMap.tsx');
  ok(/activeMap !== 'basic'/.test(map), "폴백 여부에 따른 분기가 없다");
  ok(/categoryLabel\(item\.category/.test(map), '카테고리를 쓰지 않는다');
  ok(/앞 곳에서 직선/.test(map), '앞 장소에서의 직선거리가 없다');
  ok(/번째/.test(map), '방문 순서가 없다');
  /* 구글·카카오 지도에서는 지금까지의 문장(시간·메모/주소)을 그대로 둔다. */
  ok(/메모 없음/.test(map), '구글·카카오 지도 팝업 문장이 사라졌다');
  ok(/방문 순서·카테고리·직선거리를 보여 주고/.test(map), '배지 근거가 폴백에서 보이는 정보를 말하지 않는다');
  ok(/오픈스트리트맵|OpenStreetMap/.test(map), '지도 출처 문구 회귀');
  return 'basic: 순서·카테고리·직선 · google/kakao: 기존 문장';
});

/* ⑤ */
check('⑤ 무료 한도 — 사용 자리에서 남은 횟수가 보인다', () => {
  ok(AI_FREE_TRIES === 2 && RECEIPT_FREE_PER_PLAN === 3, '무료 한도 상수가 바뀌었다');
  const ai = code('src/components/AiPlanModal.tsx');
  ok(/남은 \$\{Math\.max\(0, AI_FREE_TRIES - aiUsed\)\}회/.test(ai), 'AI 모달에 남은 횟수가 없다');
  const receipt = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(/남은 \$\{Math\.max\(0, RECEIPT_FREE_PER_PLAN - scansUsed\)\}장/.test(receipt), '영수증 시트에 남은 장수가 없다');
  const photo = code('src/components/plan/PhotobookTab.tsx');
  ok(/남은 \{m\}장/.test(photo) && /n: photos\.length, m: remaining/.test(photo), '포토북에 남은 장수가 없다');
  const split = code('src/components/plan/SplitTab.tsx');
  ok(/무료 \$\{scansLeft\}\/\$\{RECEIPT_FREE_PER_PLAN\}장 남음/.test(split), '정산의 영수증 남은 장수 회귀');
  return `AI ${AI_FREE_TRIES}회 · 영수증 ${RECEIPT_FREE_PER_PLAN}장 · 포토북 30장 기준`;
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.65 검사 3종 등록', () => {
  const files = [
    'src/components/ProModal.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/ReceiptScanSheet.tsx',
    'src/components/plan/PhotobookTab.tsx',
    'src/components/AiPlanModal.tsx',
    'src/components/SettingsScreen.tsx',
    'src/lib/guestNudge.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2365:unit', 'verify:v2365', 'v2365-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  /* 라이브 확인용 순수 함수도 여기서 한 번 — 남은 수는 사용 수에서 파생한다. */
  ok(aiTriesLeft('u-unit', false) === AI_FREE_TRIES, '처음 남은 AI 횟수가 다르다');
  ok(receiptScansLeft('plan-unit', false) === RECEIPT_FREE_PER_PLAN, '처음 남은 영수증 장수가 다르다');
  ok(aiTriesLeft('u-unit', true) === Infinity && receiptScansLeft('plan-unit', true) === Infinity, '팀 패스 무제한 회귀');
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.65 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
