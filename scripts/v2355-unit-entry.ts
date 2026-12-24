/**
 * v23.55 단위 검증 — '도착' 의미 전달 · 0건 메뉴 위계 통일 · 검색 대기 단계 구분 · 게스트 백업 상시 유도 · 계정 누수 와치독
 *   ① 버전·서비스워커 일치(package.json 대조 · BUILD_TAG v23.55)
 *   ② liveHint — '도착' 안내 1회 기억(닫기/도착 누름) · PlanScreen 말풍선 · TimelineTab 빈 화면 한 줄
 *   ③ PlaceSheet — 검색 대기 단계 구분(무료 1차 searching vs AI 이름 변환 nameStage)
 *   ④ PlaceSheet — 0건 '기타 입력 방식' 안을 하나의 리스트형 메뉴로 통일
 *   ⑤ HomeScreen — 게스트가 일정을 가진 동안 조용한 한 줄(home-guest-backup-nudge) → 저장·백업 시트
 *   ⑥ 계정 누수 방지 — 와치독(check-auth-users) · v2353 진단 스크립트 finally 정리 · 초대 검사 재시도 중복 가입 방지
 *   ⑦ 무료 원칙·보류 항목 불변(자동 이관 없음) · v2354 계약 유지(0건 접기·헤더 계약)
 *
 *   npm run verify:v2355:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { liveHintSeen, markLiveHintSeen } from '../src/lib/liveHint';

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
  ok(/^v23\.119$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.119', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② liveHint — '위치 공유' 안내는 처음 한 번만: 닫기/도착 누름을 기억 · 헤더 계약 유지", () => {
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
  ok(liveHintSeen() === false, '처음에는 안내가 보여야 한다');
  markLiveHintSeen();
  ok(liveHintSeen() === true, '본 뒤에는 다시 띄우지 않는다');
  const lib = code('src/lib/liveHint.ts');
  ok(/moaplan\.liveHint\.v1/.test(lib), '기억 키가 없다');
  ok(/catch \{\s*return true;/.test(lib), '저장소를 못 읽을 때 안 띄우는 방어가 없다');

  const p = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[liveHintOpen, setLiveHintOpen\] = useState\(\(\) => !liveHintSeen\(\)\)/.test(p), '안내 상태 초기값이 없다');
  ok(/setLiveHintOpen\(false\);\s*markLiveHintSeen\(\);/.test(p), '닫을 때 1회 기억을 남기지 않는다');
  ok(/data-testid="live-hint"/.test(p), '말풍선 testid 가 없다');
  ok(/data-testid="live-hint-close"/.test(p), '닫기 버튼이 없다');
  /* v23.83 ④ — 두 문장을 한 문장으로 줄였다(의미는 그대로: 켜면 함께 보인다). */
  ok(/일행 상태\(출발·도착\)가 함께 보여요/.test(p), '뜻을 풀어 주는 문구가 없다');
  ok(/if \(liveHintOpen\) dismissLiveHint\(\);/.test(p), "도착 버튼을 누를 때도 안내를 닫지 않는다");
  ok(/data-testid="plan-top-controls"/.test(p) && /data-testid="plan-live-toggle"/.test(p), 'v2351/v2353 헤더 계약이 사라졌다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(p), '여행 모드 스위치 계약이 바뀌었다');
  /* v23.56 ② 계약 갱신 — 2자 '도착' → 4자 '위치 공유' */
  ok(/\{tr\('위치 공유', 'Share loc\.'\)\}/.test(p), "4자 '위치 공유' 표기가 바뀌었다");

  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="live-hint-empty"/.test(tl), '빈 화면의 도착 안내 한 줄이 없다');
  ok(/'위치 공유'를 켜면 일행 상태\(출발·도착\)를 함께 볼 수 있어요/.test(tl), '빈 화면 안내 문구가 없다');
  return '1회 기억(open→dismiss→seen) · 헤더 계약 유지 · 빈 화면 한 줄';
});

/* ③ */
check('③ PlaceSheet — 검색 대기 단계 구분(무료 1차 검색 vs AI 이름 변환 대기) + 건너뛰기/다른 방법', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/const \[nameWaitSkipped, setNameWaitSkipped\] = useState\(false\);/.test(ps), '이름 변환 건너뛰기 상태가 없다');
  ok(/const firstSearching = searching && !partialDone;/.test(ps), '무료 1차 검색 단계 판별이 없다');
  ok(/const nameStage = partialDone && searching && !nameWaitSkipped;/.test(ps), '이름 변환 대기 판별이 없다');
  ok(/data-testid="place-name-resolving"/.test(ps), '이름 변환 대기 안내 testid 가 없다');
  ok(/해외 장소 이름 찾는 중…/.test(ps), "'해외 장소 이름 찾는 중…' 문구가 없다");
  ok(/최대 18초 걸려요/.test(ps), '예상 시간 안내가 없다');
  ok(/data-testid="place-name-wait-skip"/.test(ps) && /data-testid="place-name-other-way"/.test(ps), '건너뛰기·다른 방법 버튼이 없다');
  /* v23.57 계약 갱신 — '기다리지 않기'는 건너뛰기 + '기타 입력 방식' 메뉴를 그 자리에서 펼친다. */
  ok(/setNameWaitSkipped\(true\);\s*\n\s*setMoreInputOpen\(true\);/.test(ps), '기다리지 않기를 누르면 상태를 바꾸지 않는다');
  ok(/onClick=\{\(\) => setMoreInputOpen\(true\)\}/.test(ps), '다른 방법으로 추가가 접기를 열지 않는다');
  ok(/firstSearching\s*\n?\s*\? tr\('전세계 장소 검색 중…'/.test(ps), '무료 1차 검색 문구 분기가 없다');
  ok(/nameStage\s*\n?\s*\? tr\('해외 장소 이름 찾는 중…'/.test(ps), '이름 변환 대기 문구 분기가 없다');
  ok(/if \(nameWaitSkipped\) setNameWaitSkipped\(false\);/.test(ps), '검색어를 바꾸면 건너뛰기 상태가 풀리지 않는다');
  const closeFx = ps.slice(ps.indexOf('useEffect(() => {\n    if (open) return;\n    setBroaden(false);'));
  ok(/setNameWaitSkipped\(false\);/.test(closeFx.slice(0, 200)), '시트를 닫을 때 건너뛰기 상태가 초기화되지 않는다');
  ok(/hasQuery && firstSearching && results.length === 0 && \(/.test(ps), "1차 검색 상자가 이름 변환 단계에서도 그대로 보인다");
  ok(!/hasQuery && searching && results.length === 0 && !nameStage && \(/.test(ps), "1차 검색 상자 조건이 옛 !nameStage 로 돌아갔다");
  return 'firstSearching / nameStage · 해외 장소 이름 찾는 중… · 기다리지 않기 · 다른 방법으로 추가';
});

/* ④ */
check("④ PlaceSheet — 0건 '기타 입력 방식' 안을 하나의 리스트형 메뉴로 통일", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/data-testid="place-more-input-menu"/.test(ps), '메뉴 컨테이너 testid 가 없다');
  ok(/zeroResults && moreInputOpen && !linkOpen \? \(/.test(ps), '메뉴로 갈아타는 조건이 없다');
  const menuStart = ps.indexOf('data-testid="place-more-input-menu"');
  const menu = ps.slice(menuStart, menuStart + 5200);
  for (const id of ['place-google-maps-search', 'place-link-open', 'place-custom-open', 'place-map-apps']) {
    ok(new RegExp(`data-testid="${id}"`).test(menu), `${id} 가 메뉴 안에 없다`);
  }
  ok(/showLabel=\{false\}/.test(menu), '메뉴 안 지도 앱 줄의 라벨을 따로 그리지 않는다');
  ok(/data-testid="place-more-input-toggle"/.test(ps) && /aria-expanded=\{moreInputOpen\}/.test(ps), 'v2354 접기 계약이 사라졌다');
  ok(/\.\.\.\(zeroResults && moreInputOpen\)/.test(ps) || /!\(zeroResults && moreInputOpen && !linkOpen\)/.test(ps), '메뉴가 열린 동안 아래 지도 앱 줄이 중복 표시된다');
  ok(/\(zeroResults \? moreInputOpen && linkOpen : !searching\)/.test(ps), '메뉴가 열린 동안 구글맵 링크가 중복 표시된다');
  /* 행 모양 통일 — 메뉴 안의 세 줄은 같은 클래스(아이콘 상자 h-7 w-7 + 12px bold + 꾸리표/힌트). */
  ok((menu.match(/flex w-full items-center gap-2 px-2\.5 py-2\.5 text-left text-\[12px\] font-bold text-ink active:bg-\[#F7F8FA\]/g) ?? []).length >= 3, '메뉴 줄들의 모양이 서로 다르다');
  return 'place-more-input-menu · 4줄 같은 모양 · 중복 제거';
});

/* ⑤ */
check("⑤ HomeScreen — 게스트가 일정을 가진 동안 조용한 한 줄 백업 유도", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-guest-backup-nudge"/.test(hs), '상시 유도 한 줄 testid 가 없다');
  ok(/\{guestLive && \(plans\?\.length \?\? 0\) > 0 && \(/.test(hs), '게스트·일정 보유 조건이 없다');
  /* v23.56 ⑤ 계약 갱신 — 경고 톤('이 기기에만 있어요') → 권유 톤('백업해 두면 안심이에요') */
  /* v23.59 ③ 계약 갱신 — 둘째 줄이 막연한 권유 대신 '아직 백업한 적 없어요/마지막 백업 날짜'를 사실대로 말한다. */
  ok(/게스트 일정, 백업해 두면 안심이에요/.test(hs) && /아직 백업한 적 없어요/.test(hs) && /기기를 바꿔도 이어가요/.test(hs) && /새 기기에서도 이어가요/.test(hs), '문구가 없다');
  const at = hs.indexOf('data-testid="home-guest-backup-nudge"');
  const block = hs.slice(Math.max(0, at - 800), at + 900);
  ok(/onClick=\{\(\) => setSaveSheetOpen\(true\)\}/.test(block), '누르면 저장·백업 안내 시트를 열지 않는다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요/.test(block), '읽기 도구 이름이 없다(v23.119 한 줄 띠 — 상태까지 aria-label)');
  ok(/data-testid="home-store-chip"/.test(hs) && /data-testid="home-guest-import"/.test(hs), '기존 저장 칩·게스트 가져오기 카드 계약이 사라졌다');
  /* v23.60 ② 계약 갱신 — 밀도: 카드 안쪽 여백을 py-2 → py-1.5 로 줄였다(높이는 실측 44px 이하). */
  ok(/min-h-\[32px\]|py-1\.5 |py-2 |py-1 /.test(block), '한 줄 높이가 지나치게 커졌다');
  return 'home-guest-backup-nudge(guestLive && plans>0) → GuestSaveSheet · 기존 칩/카드 유지';
});

/* ⑥ */
check('⑥ 계정 누수 방지 — 와치독 + 진단 스크립트 finally 정리 + 재시도 중복 가입 방지', () => {
  const pkg = JSON.parse(read('package.json'));
  ok(Boolean(pkg.scripts['verify:accounts']), 'verify:accounts 스크립트가 없다');
  const wd = code('scripts/check-auth-users.mjs');
  for (const sid of ['6e6744d7', '681900d1', 'beef658d', '2d828ae7', '94ca3c8f', '8532998f', '534ac790']) {
    ok(wd.includes(sid), `보호 계정 ${sid} 가 와치독에 없다`);
  }
  ok(/SUPABASE_ACCESS_TOKEN/.test(wd) && /auth\.users/.test(wd), 'Management API SQL 조회가 없다');
  ok(/--sweep/.test(wd), '익명 잔존 정리(--sweep)가 없다');

  const overseas = code('scripts/_v2353-probe-overseas.mjs');
  ok(/\} finally \{[\s\S]{0,1600}delete_my_account/.test(overseas), '해외 진단 스크립트의 정리가 finally 안에 없다');

  const search = code('scripts/_v2353-probe-search.mjs');
  ok(/rmSync\(STATE, \{ force: true \}\)/.test(search), '진단 세션 파일을 정리하지 않는다');
  ok(/auto cleanup status/.test(search), '진단 실행이 끝나면 게스트를 스스로 지우지 않는다');

  const invite = code('scripts/verify-nickname-invite.mjs');
  ok(/const hasGuestSession = \(page\) =>/.test(invite), '초대 검사에 세션 확인이 없다');
  ok(/if \(!\(await hasGuestSession\(page\)\)\) \{\s*\n\s*await page\.getByRole\('button', \{ name: \/로그인 없이 둘러보기\/ \}\)\.click\(\);/.test(invite), '재시도에서 게스트 버튼을 다시 눌러 중복 가입할 수 있다');
  return 'verify:accounts(보호 7) · finally 정리 · 세션 파일 삭제 · 재시도 중복 가입 방지';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변(자동 이관 없음) · v2354 계약 유지', () => {
  const touched = [
    'src/lib/liveHint.ts',
    'src/components/HomeScreen.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
  ];
  for (const file of touched) {
    const text = read(file);
    ok(!/https:\/\/maps\.googleapis\.com\/maps\/api\/directions|openrouteservice|transit\.land|amadeus/i.test(text), `${file}: 유료 API 호출이 생겼다`);
    ok(!/service_role|SERVICE_ROLE/.test(text), `${file}: service_role 이 들어왔다`);
    ok(!/guestMigrat|transferGuestPlan|moveGuestPlans|카카오 승계/.test(text), `${file}: 게스트 자동 이관이 들어왔다`);
  }
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/const zeroResults =\s*query\.trim\(\)\.length >= 2 &&\s*results\.length === 0 &&\s*remote\.length === 0 &&\s*\(partialDone \|\| !searching\);/.test(ps), 'v2354 zeroResults 계약이 바뀌었다');
  ok(/data-testid="place-search-broaden"/.test(ps), "1차 버튼 '지역 필터 끄고 전체 검색'이 사라졌다");
  return '무료 API 만 · service_role 0 · 자동 이관 0 · v2354 0건 계약 유지';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
if (failed.length > 0) process.exit(1);
