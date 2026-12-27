/**
 * v23.126 단위 검증 — v23.123 3자 외부 평가(평균 8.3 · Gemini 8.7 / GPT 8.2 / Haiku 8.0) 후보 5건을 무료·웹 범위에서 보완.
 *   ① 로그인 화면 login-guest-backup-note 라이브 캡처 + 3단계 문구('백업 저장 → 로그인 → 마이에서 복원')
 *   ② 게스트 이관 안내 3단계 행동 순서 정렬(로그인 화면·마이 힌트·게스트 시트가 같은 말)
 *   ③ 지도 폴백 한계 근접 배치 — 폴백 상자 안 '이동시간은 추정'(map-fallback-estimate) 칩
 *   ④ 무료 한도 vs 팀 패스 가치 비교 한 카드(코드 변경 없음 확인 — 이미 한 카드에 숫자·CSV/PDF·최대 10명)
 *   ⑤ 게스트 백업 안내 시점 최적화 — 일정이 2개 이상이 된 순간 1회 takeSecondPlanNudge(첫 일정 토스트와 배타)
 *   ⑥ 라이브 캡처·1x 등록(login-guest-backup-note EXTRA) · 검사 3종 등록
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126)
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23124:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';
import { takeSecondPlanNudge, SECOND_PLAN_NUDGE_KEY } from '../src/lib/guestNudge';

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

/* localStorage 스텁 — Node 에서 저장소 동작을 그대로 검증한다. */
const store = new Map<string, string>();
const fakeLocalStorage = {
  getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
  setItem: (k: string, v: string) => {
    store.set(k, String(v));
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
};
Object.defineProperty(globalThis, 'localStorage', { value: fakeLocalStorage, configurable: true, writable: true });

const LOGIN_KO = '게스트 일정은 계정으로 안 넘어가요 — 백업 저장 → 로그인 → 마이에서 복원';
const LOGIN_EN = 'Guest plans stay separate — save backup → sign in → restore in My';
const ME_HINT_KO = "게스트 때 백업해 두었다면 — 백업 저장 → 로그인 → 여기서 '백업 파일에서 복원'으로 불러와요.";

/* ① */
check("① 로그인 화면 게스트 백업 한 줄 — login-guest-backup-note · 3단계 순서 '백업 저장 → 로그인 → 마이에서 복원' · readGuestImportHint() 있을 때만 · 자동 이관 아님 · v23124 라이브 캡처", () => {
  const ls = code('src/components/LoginScreen.tsx');
  const at = ls.indexOf('data-testid="login-guest-backup-note"');
  ok(at > 0, 'login-guest-backup-note 가 없다');
  ok(ls.includes("import { readGuestImportHint } from '../lib/guestImport';"), 'readGuestImportHint 를 안 쓴다');
  ok(/const \[hadGuestSession\] = useState\(\(\) => Boolean\(readGuestImportHint\(\)\)\)/.test(ls), '게스트 기록 조건이 없다');
  const block = ls.slice(at - 600, at + 900);
  ok(block.includes('{hadGuestSession && ('), '게스트 기록이 있을 때만 보이지 않는다');
  ok(ls.includes(`'${LOGIN_KO}'`), '안내 문구(ko · 3단계)가 없다');
  ok(ls.includes(`'${LOGIN_EN}'`), '안내 문구(en · 3단계)가 없다');
  ok(/text-\[12px\] font-semibold leading-snug text-brand-700/.test(block), '안내 줄 스타일(12px semibold brand-700)이 다르다');
  ok(/role="note"/.test(block), 'role=note 가 없다');
  ok(!/자동으로 옮|자동 이관/.test(block), '자동 이관을 약속하는 문구가 생겼다');
  ok(!ls.includes('백업 파일로 옮겨요'), '옛 문구(백업 파일로 옮겨요)가 남았다');
  const cardAt = ls.indexOf('className="mt-8 w-full max-w-[330px] space-y-2"');
  ok(cardAt > at && cardAt - at < 1400, '로그인·둘러보기 버튼 위에 있지 않다');
  const live = read('scripts/v23124-live-shots.mjs');
  ok(live.includes("shot(lp, 'login-guest-backup-note')"), 'v23124 라이브 캡처에 login-guest-backup-note 컷이 없다');
  ok(live.includes(`'${LOGIN_KO}'`), 'v23124 라이브 검사가 새 문구를 확인하지 않는다');
  ok(live.includes('login-guest-backup-note') && /①c 라이브 게스트 기록 없는 첫 방문/.test(live), 'v23124 라이브 대조군(기록 없으면 0)이 없다');
  return `'${LOGIN_KO}' 12px brand-700 · readGuestImportHint 조건 · 버튼 위 · 라이브 캡처 login-guest-backup-note + 대조군`;
});

/* ② */
check("② 게스트 이관 안내 3단계 행동 순서 정렬 — 로그인 화면 · 마이 힌트('백업 저장 → 로그인 → 여기서 복원') · 게스트 시트(1/2 백업 저장 → 2/2 로그인 → 복원)가 같은 말 · 자동 이관 표현 0", () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(me.includes(`"${ME_HINT_KO}"`), '마이 힌트 문구(3단계 순서)가 없다');
  ok(/data-testid="me-guest-restore-hint"/.test(me), 'me-guest-restore-hint 가 없다');
  ok(/\{!user\.is_guest && loginRestoreHint && !lastBackupAt && !restoreNotice && \(/.test(me), '마이 힌트 노출 조건이 바뀌었다');
  ok(/게스트 때 백업해 두었다면/.test(me) && /백업 파일에서 복원/.test(me), '기존 검사 앵커(게스트 때 백업해 두었다면 / 백업 파일에서 복원)가 깨졌다');
  ok(!me.includes("게스트 때 백업해 두었다면 '백업 파일에서 복원'으로 이 계정에 불러와요."), '옛 마이 힌트 문구가 남았다');
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes("다운로드 › moaplan-backup-날짜.json"), '게스트 시트 1단계 경로 문구가 바뀌었다');
  ok(g.includes("마이 › '백업 파일에서 복원'"), '게스트 시트 2단계 경로 문구가 바뀌었다');
  ok(!g.includes('계정으로 옮기기') && g.includes('data-testid="guest-sheet-steps"') && g.includes('1/2 백업 저장') && g.includes('2/2 로그인 → 복원'), '게스트 시트 단계 칩(v23.144: 진행 알약 제거)이 바뀌었다');
  const gr = code('src/components/GuestRestorePrompt.tsx');
  /* v23.145 ② — 진행 알약을 걷고(GuestSaveSheet v23.144 ①과 같은 압축) 단계 칩 한 줄이 role=status·data-step=2 를 맡는다. */
  ok(!gr.includes('계정으로 옮기기 2/2 — 복원') && /data-testid="guest-restore-steps"[\s\S]{0,160}role="status"[\s\S]{0,60}data-step="2"/.test(gr), '복원 안내 시트 단계 표시(v23.145: 알약 제거·단계 칩 role=status)가 바뀌었다');
  /* v23.146 ② — howto 문구가 시트 다이어트로 바뀌었다(경로 이름은 그대로 · 파일명은 위 파일 줄과 단계 2 문장에 있다). */
  ok(gr.includes("마이 맨 위 '백업 파일에서 복원'") && gr.includes('위 백업 파일을 고르면 이 계정으로 불러와요'), '복원 안내 시트 단계 안내가 바뀌었다');
  const all = me + g + gr + code('src/components/LoginScreen.tsx');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동으로 넘어오지 않습니다|자동으로 넘어오지 않아요/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  return "로그인 화면·마이 힌트·게스트 시트가 '백업 저장 → 로그인 → 복원' 같은 순서 · 자동 이관 0";
});

/* ③ */
check("③ 지도 폴백 한계 근접 배치 — 폴백 상자 안(map-meta-head) '이동시간은 추정' 칩(map-fallback-estimate) · fallbackNoticeActive 일 때만 · 12px bold ink-soft · whitespace-nowrap · 폴백 힌트 한 줄 문구 불변", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-fallback-estimate"');
  ok(at > 0, 'map-fallback-estimate 칩이 없다');
  const block = rm.slice(at - 900, at + 700);
  ok(block.includes('{fallbackNoticeActive && !metaOpen && ('), 'fallbackNoticeActive && !metaOpen 일 때만 보이지 않는다(v23.132 ①: 펼침에서는 배지가 같은 말을 한다)');
  ok(rm.indexOf('data-testid="map-meta-toggle"') < at && at < rm.indexOf('data-testid="map-source-badge"'), '칩이 지도 안내 토글과 출처 배지 사이(map-meta-head 안)에 있지 않다');
  ok(block.includes("trText('이동시간은 추정', 'Walk time is estimated')"), '칩 문구가 다르다');
  ok(/whitespace-nowrap/.test(block) && /shrink-0/.test(block), '한 줄 고정(whitespace-nowrap · shrink-0)이 없다');
  ok(/text-\[12px\] font-bold/.test(block) && /text-ink-soft/.test(block), '칩 글꼴(12px bold ink-soft)이 다르다');
  ok(/title=\{trText\('직선거리와 도보 시속 4km로 계산한 어림값이에요/.test(block), '칩 title(어림값 근거)이 없다');
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', '폴백 힌트 문구가 바뀌었다');
  ok(MAP_TEXT.switchFallbackHintKakao.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', '카카오 폴백 힌트 문구가 바뀌었다');
  const live = read('scripts/v23124-live-shots.mjs');
  ok(live.includes('map-fallback-estimate') && live.includes('②d 라이브 지도 폴백 한계 근접 배치'), 'v23124 라이브 검사에 폴백 한계 칩 실측이 없다');
  ok(live.includes('liveCard.estInBlock') && live.includes('(liveCard.block?.h ?? 999) <= 32'), 'v23124 라이브 검사가 상자 높이(≤32)/안쪽 배치를 확인하지 않는다');
  return "'이동시간은 추정' 12px bold ink-soft · map-meta-head 가운데(토글↔출처 배지) · fallbackNoticeActive 전용 · 폴백 힌트 문구 불변";
});

/* ④ */
check('④ 무료 한도 vs 팀 패스 가치 비교 한 카드(코드 변경 없음 확인) — pro-compare-glance 한 카드 안에 무료 → 팀 패스 범례 · AI 2회↑ 무제한 · 영수증 3장↑ 무제한 · CSV·PDF · 포토북 30장↑ 무제한 · 출시 후 최대 10명', () => {
  const pro = code('src/components/ProModal.tsx');
  const a = pro.indexOf('data-testid="pro-pass-example"');
  const b = pro.indexOf('data-testid="pro-terms-accordion"');
  ok(a > 0 && b > a && a > pro.indexOf('data-testid="pro-compare-glance"'), 'pro-pass-example 이 경계 카드 안에 없다(v23.144 구조 통합)');
  const card = pro.slice(a, b);
  ok(card.includes("tr('무료', 'Free')") && card.includes("tr('팀 패스', 'Team Pass')"), '무료 → 팀 패스 범례가 같은 카드에 없다');
  ok(card.includes("tr('2회↑', '2+')") && card.includes("tr('무제한', 'unlimited')"), 'AI 2회↑ 무제한 대비가 없다');
  ok(card.includes("tr('영수증', 'Receipts')") && card.includes("tr('3장↑', '3+')"), '영수증 3장↑ 대비가 없다');
  ok(card.includes("tr('CSV·PDF', 'CSV·PDF')"), 'CSV·PDF 혜택이 없다');
  ok(card.includes("tr('포토북 사진 담기', 'Photo book')") && card.includes("tr('30장↑', '30+')"), '포토북 30장↑ 대비가 없다');
  ok(card.includes("tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')"), '최대 10명 facts 가 같은 카드에 없다');
  ok(card.includes("tr('계속 무료', 'Always free')") && card.includes('pro-pass-paid-box'), '계속 무료 / 마지막 날 정산 두 칸 대비가 없다');
  return '한 카드(pro-compare-glance)에 무료→팀 패스 범례 · 5항목 숫자 대비 · CSV·PDF · 최대 10명 · 계속 무료/마지막 날 정산 — 중복 추가 없음(기존 구조 유지)';
});

/* ⑤ */
check("⑤ 게스트 백업 안내 시점 최적화 — takeSecondPlanNudge: 게스트·일정 2개 이상·기기당 1회 · NewPlanSheet 두 생성 경로(일반·빠른 시작)에서 첫 일정 토스트와 배타(else-if) · 4600ms · '백업 저장 → 로그인 → 복원'", () => {
  store.clear();
  ok(takeSecondPlanNudge(false, 2) === false, '계정 사용자에게 둘째 일정 안내가 떠요');
  ok(takeSecondPlanNudge(true, 1) === false, '첫 일정(개수 1)에서 둘째 일정 안내가 떠요');
  ok(store.has(SECOND_PLAN_NUDGE_KEY) === false, '개수 1인데 저장 키가 남았다');
  ok(takeSecondPlanNudge(true, 2) === true, '게스트 둘째 일정 순간 안내가 안 떠요');
  ok(store.get(SECOND_PLAN_NUDGE_KEY) === 'done', '본 기록이 남지 않았다');
  ok(takeSecondPlanNudge(true, 2) === false && takeSecondPlanNudge(true, 3) === false, '같은 브라우저에서 다시 떠요');
  store.clear();
  ok(takeSecondPlanNudge(true, 3) === true, '새 브라우저(이미 3개)에서 안 떠요');
  store.clear();
  ok(SECOND_PLAN_NUDGE_KEY === 'moaplan.secondPlanNudge.v1' && SECOND_PLAN_NUDGE_KEY !== 'moaplan.firstPlanNudge.v1', '저장 키가 첫 일정 키와 충돌한다');
  const np = code('src/components/NewPlanSheet.tsx');
  ok(np.includes("import { takeSecondPlanNudge } from '../lib/guestNudge';"), 'NewPlanSheet 가 takeSecondPlanNudge 를 안 쓴다');
  ok(/import \{ takeFirstPlanNudge \} from '\.\.\/lib\/guestNudge';/.test(np), '첫 일정 import 계약이 깨졌다');
  ok((np.match(/takeFirstPlanNudge\(isGuest\)/g) ?? []).length === 2, '첫 일정 안내가 두 경로에 그대로 있어야 한다');
  ok((np.match(/takeSecondPlanNudge\(isGuest, (plansBefore|quickPlansBefore) \+ 1\)/g) ?? []).length === 2, '두 생성 경로에 둘째 일정 안내가 없다');
  ok((np.match(/일정이 쌓였어요 — 백업 저장 → 로그인 → 복원'/g) ?? []).length === 2, '둘째 일정 토스트 문구가 두 경로에 없다');
  ok(np.includes('Plans are piling up — backup → sign in → restore'), '영문 문구가 없다');
  ok((np.match(/duration: 4600/g) ?? []).length === 2, '토스트 표시 시간(4600ms)이 두 경로에 없다');
  ok((np.match(/else if \(takeSecondPlanNudge\(/g) ?? []).length === 2, '첫 일정 토스트와 배타(else if)가 아니다 — 단일 토스트 슬롯을 덮는다');
  ok((np.match(/= \(await db\.listPlans\(\)\)\.length/g) ?? []).length === 2, '만들기 전 일정 수를 세지 않는다');
  ok(!/takeSecondPlanNudge\(isGuest, 1\)/.test(np), '개수 1에서 뜨게 되어 있다');
  return 'takeSecondPlanNudge(game·≥2·1회) · 두 경로 else-if(첫 토스트와 배타) · 4600ms · 3단계 순서 문구';
});

/* ⑥ */
check('⑥ v23.126 라이브·1x 등록 — v23124-live-shots(로그인 캡처 · 폴백 한계 칩) · _mk-v23124-1x EXTRA login-guest-backup-note · 검사 3종', () => {
  const mk = read('scripts/_mk-v23124-1x.mjs');
  ok(mk.includes("'login-guest-backup-note'"), '1x EXTRA 에 login-guest-backup-note 가 없다');
  ok(mk.includes('v23124-live/raw') && mk.includes('v23124-live-1x'), '1x 경로가 v23124-live 로 바뀌지 않았다');
  const live = read('scripts/v23124-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23124-live'") && live.includes("'qa-results', 'v23124-live-1x'"), '라이브 출력 경로가 v23124-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23123-live'"), '옛 v23123-live 출력 경로가 남았다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23124:unit', 'verify:v23124', 'v23124-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return 'live v23124-live 경로 · 1x EXTRA login-guest-backup-note · 검사 3종 등록';
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.147' && BUILD_TAG === 'v23.147', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.147', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/NewPlanSheet.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/lib/backupMemory.ts'),
    code('src/lib/liveHint.ts'),
    code('src/lib/guestNudge.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동으로 넘어오지 않습니다|자동으로 넘어오지 않아요/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (full.endsWith('.tsx')) files.push(full);
    }
  };
  walk('src');
  let spins = 0;
  for (const file of files) {
    const src = read(file);
    const matches = src.match(/animate-spin/g) ?? [];
    spins += matches.length;
    const okCount = (src.match(/animate-spin motion-reduce:animate-none/g) ?? []).length;
    ok(matches.length === okCount, `${file} 에 motion-reduce:animate-none 이 빠졌다`);
  }
  ok(spins >= 25, `animate-spin 이 ${spins}개뿐이다`);
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
