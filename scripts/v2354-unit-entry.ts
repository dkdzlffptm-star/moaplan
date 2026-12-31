/**
 * v23.55 단위 검증 — 0건 화면 버튼 정리 · 게스트 일정 가져오기 진입점 · 상단 밀도 3차
 *   ① 버전·서비스워커 일치(package.json 대조)
 *   ② PlaceSheet — 0건 화면(zeroResults)에서 '지역 필터 끄고 전체 검색'만 1차 버튼
 *      + 구글맵 검색·지도 앱·지도 링크·직접 입력은 '다른 방법으로 추가' 접기(aria-expanded) 안으로
 *   ③ PlaceSheet — 접기 초기화 경로(다른 검색어를 치면·시트를 닫으면) · 결과가 있을 때는 그대로
 *   ④ guestImport — 게스트 uid 기억 · 다른 계정 로그인일 때만 안내(같은 계정 Google 연결은 안내 안 함) · 한 번만
 *   ⑤ HomeScreen — 로그인 직후 '게스트 일정 가져오기' 카드 + 백업 파일 복원으로 연결(마이 › 고급 펼침 + 복원 줄 포커스)
 *   ⑥ SettingsScreen — '백업 파일에서 복원' 줄 testId + 포커스 스크롤
 *   ⑦ PlanScreen — 상단 밀도 3차('도착 현황'→'도착', 간격 축소) + v2351/v2353 계약 유지
 *   ⑧ 무료 원칙·보류 항목 불변(자동 이관 없음)
 *
 *   npm run verify:v2354:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import {
  clearGuestImportHint,
  readGuestImportHint,
  rememberGuestSession,
  shouldOfferGuestImport,
} from '../src/lib/guestImport';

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
  /* v23.56 계약 갱신 — 버전 리터럴 */
  /* v23.58 · v23.59 계약 갱신 — 버전 리터럴 */
  ok(/^v23\.182$/.test(BUILD_TAG), BUILD_TAG);
  return APP_VERSION_LABEL;
});

/* ② */
check("② PlaceSheet — 0건 화면은 '지역 필터 끄고 전체 검색' 1차 버튼 + '다른 방법으로 추가' 접기", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(
    /const zeroResults =\s*query\.trim\(\)\.length >= 2 &&\s*results\.length === 0 &&\s*remote\.length === 0 &&\s*\(partialDone \|\| !searching\);/.test(ps),
    'zeroResults(0건 화면) 정의가 없다',
  );
  ok(/const \[moreInputOpen, setMoreInputOpen\] = useState\(false\);/.test(ps), "접기 상태('다른 방법으로 추가')가 없다");
  ok(/data-testid="place-more-input-toggle"/.test(ps), '접기 토글 testid 가 없다');
  ok(/aria-expanded=\{moreInputOpen\}/.test(ps), '접기 토글 aria-expanded 가 없다');
  /* v23.58 ③ 계약 갱신 — 기술적인 '다른 방법으로 추가' → 행동어 '다른 방법으로 추가'(이름 변환 카드와 같은 낱말). */
  ok(/tr\('다른 방법으로 추가', 'Add another way'\)/.test(ps), "'다른 방법으로 추가' 라벨이 없다");
  /* 보조 입력 수단 3종은 0건 화면에서 접힘 상태(기본)에 렌더되지 않는다. */
  ok(/\{\(!zeroResults \|\| moreInputOpen\) && \(\s*<div className=\{`order-4/.test(ps.replace(/\n/g, '\n')), '지도 링크·직접 입력 묶음이 0건 화면에서 열림 조건을 따르지 않는다');
  ok(/\{query\.trim\(\)\.length > 0 && \(!zeroResults \|\| moreInputOpen\) && \(\s*<div className="order-5">/.test(ps.replace(/[ \t]+/g, ' ')) || /query\.trim\(\)\.length > 0 && \(!zeroResults \|\| moreInputOpen\)/.test(ps), '지도 앱 열기(MapOpenRow)가 0건 화면에서 열림 조건을 따르지 않는다');
  ok(/remote\.length === 0 && query\.trim\(\)\.length >= 2 && \(zeroResults \? moreInputOpen(?: && linkOpen)? : !searching\) && \(\s*<a/.test(ps.replace(/[ \t]+/g, ' ')), '구글맵 검색 링크가 0건 화면에서 열림 조건을 따르지 않는다');
  ok(/data-testid="place-search-broaden"/.test(ps), "1차 버튼 '지역 필터 끄고 전체 검색'이 없다");
  return 'zeroResults · place-more-input-toggle(aria-expanded) · 보조 3종은 접힘 열림 때만';
});

/* ③ */
check('③ PlaceSheet — 접기 초기화(검색어 변경·시트 닫힘) + 결과가 있을 때는 종전대로', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/if \(moreInputOpen\) setMoreInputOpen\(false\);/.test(ps), '검색어를 바꿔도 접기가 닫히지 않는다');
  const closeFx = ps.slice(ps.indexOf('useEffect(() => {\n    if (open) return;\n    setBroaden(false);'));
  ok(/setBroaden\(false\);\n    setMoreInputOpen\(false\);/.test(closeFx.slice(0, 200)), '시트를 닫을 때 접기가 초기화되지 않는다');
  ok(/setLinkOpen\(false\);\n    setMoreInputOpen\(false\);/.test(ps), '같은 시트를 다시 열 때 접기가 초기화되지 않는다');
  /* 결과가 있는 화면(zeroResults=false)은 !zeroResults 가 참 → 보조 입력이 그대로 보인다. */
  ok(/!zeroResults \|\| moreInputOpen/.test(ps), '결과가 있을 때 보조 입력을 보여 주는 조건이 사라졌다');
  return '검색어 변경·닫힘·재열기 초기화 · 결과 있는 화면 유지';
});

/* ④ */
check('④ guestImport — 다른 계정 로그인일 때만 안내(같은 계정 Google 연결은 안 함) · 한 번만', () => {
  /* localStorage 대역 — node 에서도 순수 로직을 그대로 실행해 본다. */
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => [...store.keys()][i] ?? null,
    removeItem: (k: string) => void store.delete(k),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
  } as Storage;
  clearGuestImportHint();
  ok(readGuestImportHint() === null, '처음에는 안내 기록이 없어야 한다');
  rememberGuestSession('guest-uid-1');
  const hint = readGuestImportHint();
  ok(hint?.guestUid === 'guest-uid-1', '게스트 uid 를 기억하지 못했다');
  /* 카카오 로그인처럼 다른 계정 → 안내 */
  ok(shouldOfferGuestImport({ id: 'account-uid-2', is_guest: false }, hint) === true, '다른 계정 로그인인데 안내하지 않는다');
  /* Google 연결(linkIdentity) = 같은 uid → 일정이 이미 이어져 있으니 안내하지 않는다 */
  ok(shouldOfferGuestImport({ id: 'guest-uid-1', is_guest: false }, hint) === false, '같은 계정(Google 연결)인데 안내한다');
  /* 아직 게스트이거나 로그인 전 → 안내하지 않는다 */
  ok(shouldOfferGuestImport({ id: 'account-uid-2', is_guest: true }, hint) === false, '게스트 상태에서 안내한다');
  ok(shouldOfferGuestImport(null, hint) === false, '로그인 전에 안내한다');
  /* 같은 uid 로 다시 기록해도 하나만 */
  rememberGuestSession('guest-uid-1');
  ok(readGuestImportHint()?.guestUid === 'guest-uid-1', '같은 uid 기록이 바뀌었다');
  clearGuestImportHint();
  ok(readGuestImportHint() === null, '안내를 닫거나 이동한 뒤 기록이 지워지지 않는다');
  ok(shouldOfferGuestImport({ id: 'account-uid-2', is_guest: false }, readGuestImportHint()) === false, '지운 뒤에도 안내한다');
  return '다른 계정 true · 같은 uid false · 게스트/로그인 전 false · clear 후 null';
});

/* ⑤ */
check("⑤ HomeScreen — 로그인 직후 '게스트 일정 가져오기' 카드 → 백업 파일 복원으로 연결", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const app = code('src/App.tsx');
  ok(/import \{[\s\S]{0,260}shouldOfferGuestImport[\s\S]{0,80}\} from '\.\.\/lib\/guestImport'/.test(hs.replace(/\n/g, ' ')), 'guestImport 를 쓰지 않는다');
  ok(/const offerGuestImport = shouldOfferGuestImport\(user, guestImportHint\) \|\| Boolean\(restoreComplete\);/.test(hs), '안내 조건이 없다');
  ok(/data-testid="home-guest-import"/.test(hs), '홈 안내 카드 testid 가 없다');
  ok(/data-testid="guest-import-go"/.test(hs) && /tr\('게스트 일정 가져오기', 'Bring in guest plans'\)/.test(hs), "'게스트 일정 가져오기' 버튼이 없다");
  ok(/data-testid="guest-import-dismiss"/.test(hs), '닫기 버튼이 없다');
  ok(/sessionStorage\.setItem\('moaplan\.me\.openAdvanced', '1'\)/.test(hs), '마이 › 고급을 펴는 신호가 없다');
  ok(/sessionStorage\.setItem\('moaplan\.me\.focusRestore', '1'\)/.test(hs), '복원 줄 포커스 신호가 없다');
  ok(/clearGuestImportHint\(\)/.test(hs), '한 번 본 뒤 기록을 지우지 않는다');
  ok(/if \(user\?\.is_guest\) rememberGuestSession\(user\.id\);/.test(app), 'App 이 게스트 uid 를 기록하지 않는다');
  ok(/백업 파일을 이 계정으로 옮겨요/.test(hs) && /백업 파일에서 복원/.test(hs), '백업 파일 복원으로 가는 문장이 없다');
  return 'home-guest-import · go → /me(고급+복원 포커스) · dismiss · App 이 게스트 uid 기억';
});

/* ⑥ */
check("⑥ SettingsScreen — '백업 파일에서 복원' 줄 testId + 포커스 스크롤", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-restore-file"/.test(ss), '복원 줄 testId 가 없다');
  ok(/sessionStorage\.getItem\('moaplan\.me\.focusRestore'\) === '1'/.test(ss), '포커스 신호를 읽지 않는다');
  ok(/querySelector\('\[data-testid="me-restore-file"\]'\)\?\.scrollIntoView\(\{ block: 'center' \}\)/.test(ss), '복원 줄로 스크롤하지 않는다');
  ok(/clearGuestImportHint\(\);/.test(ss), '계정 탈퇴 뒤 게스트 안내 기록을 지우지 않는다');
  return 'me-restore-file · focusRestore → scrollIntoView(center) · 탈퇴 시 기록 삭제';
});

/* ⑦ */
check("⑦ PlanScreen — 상단 밀도 3차('도착' 축약·간격 축소) + v2351/v2353 계약 유지", () => {
  const p = code('src/components/plan/PlanScreen.tsx');
  ok(/data-testid="plan-top-controls"/.test(p), '묶음 컨테이너가 없다');
  ok(/data-testid="plan-live-toggle"/.test(p), '도착 현황 testid 가 사라졌다');
  ok(/aria-pressed=\{liveOn\}/.test(p), '도착 현황 aria-pressed 가 사라졌다');
  /* v23.56 ② 계약 갱신 — 2자 '도착' → 4자 '위치 공유'(목적지 ≥240px 유지) */
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(p), '읽기 도구 이름(위치 공유 + 약속 라이브)이 바뀌었다');
  ok(/\{tr\('위치 공유', 'Share loc\.'\)\}/.test(p) && !/\{tr\('도착 현황', 'Live'\)\}/.test(p), "보이는 글자가 '위치 공유'(4자)가 아니다");
  /* v23.126 ① 계약 갱신 — Gemini: 점(•)·비행기·스위치가 바짝 붙어 답답 → 회색 점을 걷고 좌우 여백(px-1.5)·간격(gap-1)으로 대체. */
  ok(!/h-1\.5 w-1\.5 shrink-0 rounded-full/.test(p), '회색 상태 점이 남아 있다');
  ok(/items-center rounded-full px-1\.5 text-\[10px\] font-bold/.test(p), '토글 좌우 여백(px-1.5)이 없다');
  ok(/min-h-\[32px\] items-center rounded-full px-1\.5 text-\[10px\] font-bold/.test(p) && !/gap-0\.5 rounded-full px-1 /.test(p), '도착 토글의 간격·높이 계약이 바뀌었다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(p), '여행 모드 스위치 계약이 바뀌었다');
  ok(/<span className="sr-only">\{t\('plan\.travelMode'\)\}<\/span>/.test(p), '읽기 도구용 라벨이 없다');
  ok(/<span aria-hidden data-testid="plan-travel-icon"/.test(p), '여행 모드 아이콘이 없다');
  /* v23.126 ① 계약 갱신 — 비행기↔스위치 4px(gap-1) · 좌우 4px(pl-1 pr-1) */
  ok(/flex min-h-\[32px\] shrink-0 min-w-\[70px\] justify-center items-center gap-0\.5 whitespace-nowrap rounded-\[11px\] pl-0\.5 pr-0\.5 text-\[10px\]/.test(p), '여행 모드 라벨 간격·모서리가 바뀌었다(v23.182 04)');
  const anchor = p.indexOf('data-testid="plan-top-controls"');
  const block = p.slice(Math.max(0, anchor - 300), anchor + 3600);
  /* v23.132 ② 계약 갱신 — 두 컨트롤을 각자 ring 테두리 알약으로 분리(구분선 대신 gap-1.5) */
  ok((block.match(/ring-1/g) ?? []).length >= 2, '두 컨트롤이 각자 ring 테두리를 가지지 않았다(v23.132 ②)');
  ok(/gap-1 rounded-full py-\[1px\] pl-0 pr-0/.test(block) && /data-testid="plan-controls-divider"/.test(block), '컨트롤 간격(gap-1)·구분선이 없다(v23.182 04)');
  ok(/flex min-w-0 flex-1 items-center gap-1/.test(p), '목적지 버튼이 남는 폭을 쓰지 않는다');
  return "'도착' 2자 · gap-0.5/px-1 · 여행 모드 라벨 gap-0 · live/switch 계약 유지";
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변(자동 이관 없음)', () => {
  const touched = [
    'src/lib/guestImport.ts',
    'src/components/HomeScreen.tsx',
    'src/components/SettingsScreen.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/App.tsx',
  ];
  for (const file of touched) {
    const text = read(file);
    ok(!/https:\/\/maps\.googleapis\.com\/maps\/api\/directions|openrouteservice|transit\.land|amadeus/i.test(text), `${file}: 유료 API 호출이 생겼다`);
    ok(!/service_role|SERVICE_ROLE/.test(text), `${file}: service_role 이 들어왔다`);
    ok(!/guestMigrat|transferGuestPlan|moveGuestPlans|카카오 승계/.test(text), `${file}: 게스트 자동 이관이 들어왔다`);
  }
  return '무료 API 만 · service_role 0 · 자동 이관 0';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
if (failed.length > 0) process.exit(1);
