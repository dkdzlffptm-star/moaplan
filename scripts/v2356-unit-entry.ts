/**
 * v23.56 단위 검증 — 검색 대기 중복 정리 · '위치 공유'(4자) · OSM 폴백 이유 한 줄 · 수익 명분 한 화면 · 백업 유도 톤 · 하네스 안정화
 *   ① 버전·서비스워커 일치(package.json 대조 · BUILD_TAG v23.56)
 *   ② PlaceSheet — 이름 변환 대기 카드가 떠 있는 동안 출처 줄이 같은 말을 되풀이하지 않는다
 *   ③ PlanScreen — '위치 공유'(4자)·읽기 이름·띠 안쪽 여백(목적지 ≥240px 계약은 화면 검사) · 말풍선 낱말
 *   ④ mapCopy — 폴백 이유·한계 한 줄(fallbackWhy)을 RouteMap·MapPickerSheet 가 함께 쓰고 첫 줄 계약은 유지
 *   ⑤ ProModal — 무료 한도 vs 팀 패스(3,900원/30일/최대 10명) 한 화면 비교 · v2344 ④(3,900원 표기 ≤3) 유지
 *   ⑥ HomeScreen — 게스트 백업 유도 톤(권유) · 누르면 저장·백업 시트
 *   ⑦ 하네스 안정화 — v2335 E3(map-note 대기) · v2349 ⑦(마이 버전 재시도)
 *   ⑧ 무료 원칙·보류 항목 불변 · v2355 계약 유지
 *
 *   npm run verify:v2356:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
  ok(/^v23\.174$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.174', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② PlaceSheet — 이름 변환 대기 카드가 떠 있는 동안 출처 줄이 같은 말을 되풀이하지 않는다', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/const nameStage = partialDone && searching && !nameWaitSkipped;/.test(ps), '이름 변환 대기 판별이 없다(v2355 계약)');
  ok(/data-testid="place-name-resolving"/.test(ps), '이름 변환 대기 카드가 없다');
  /* v23.56 ① — 출처 줄 블록은 nameStage 이고 결과가 아직 0건이면 렌더하지 않는다(중복 스피너·문구 제거). */
  ok(
    /query\.trim\(\)\.length >= 2 && !\(nameStage && results\.length === 0\) && \(/.test(ps),
    '이름 변환 중에도 출처 줄이 함께 그려져 같은 안내가 두 번 보인다',
  );
  ok(/data-testid="place-remote-source"/.test(ps), '출처 줄 자체가 사라졌다(결과가 있을 때의 단계 안내는 남아야 한다)');
  ok(/nameStage\s*\n?\s*\? tr\('해외 장소 이름 찾는 중…'/.test(ps), '결과가 있을 때의 단계 문구 분기가 사라졌다');
  ok(/firstSearching && results\.length === 0 && \(/.test(ps), "1차 검색 상자 조건(v2355 교차검증 보정)이 바뀌었다");
  return 'place-name-resolving 카드 ↔ place-remote-source 중복 제거(결과 0건일 때만 숨김)';
});

/* ③ */
check("③ PlanScreen — '위치 공유'(4자) 라벨 · 읽기 이름 · 띠 여백(목적지 ≥240px 은 화면 검사)", () => {
  const p = code('src/components/plan/PlanScreen.tsx');
  ok(/\{tr\('위치 공유', 'Share loc\.'\)\}/.test(p), "'위치 공유' 4자 라벨이 아니다");
  ok(/aria-label=\{`\$\{tr\('위치 공유', 'Share location'\)\} \(\$\{t\('plan\.livePromise'\)\}\)`\}/.test(p), '읽기 이름이 라벨과 어긋난다');
  ok(/data-testid="plan-live-toggle"/.test(p) && /aria-pressed=\{liveOn\}/.test(p), 'v2351·v2353 토글 계약이 사라졌다');
  ok(/data-testid="plan-top-controls"/.test(p), '한 띠 계약이 사라졌다');
  ok(/<Switch checked=\{plan\.travel_mode\} onChange=\{toggleTravel\} label=\{t\('plan\.travelMode'\)\} \/>/.test(p), '여행 모드 스위치 계약이 바뀌었다');
  /* 4자를 넣고 목적지 240px 를 지키려고 띠의 좌우 여백 2px×2 를 회수했다(실측 239 → 243). */
  /* v23.132 ② 계약 갱신 — 한 띠(테두리 1개) → 두 알약(각자 ring-1) · 사이 간격 gap-1.5 · 컨테이너 여백 pl-0 pr-0 유지 */
  ok(/flex shrink-0 items-center gap-1 rounded-full py-\[1px\] pl-0 pr-0/.test(p) && /data-testid="plan-controls-divider"/.test(p), '컨트롤 간격·구분선이 바뀌어 목적지가 240px 아래로 내려간다(v23.174 04)');
  /* v23.83 ④ — 말풍선을 한 문장으로 줄였다. */
  ok(/'위치 공유'를 켜면 일행 상태\(출발·도착\)가 함께 보여요/.test(p), '말풍선이 새 라벨을 부르지 않는다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/'위치 공유'를 켜면 일행 상태\(출발·도착\)를 함께 볼 수 있어요/.test(tl), '빈 화면 안내가 새 라벨을 쓰지 않는다');
  return "'위치 공유'(4자) · aria '위치 공유 (약속 라이브)' · 두 알약 gap-1.5 · pl-0 pr-0 · 말풍선/빈 화면 낱말 일치(v23.132 ②)";
});

/* ④ */
check('④ mapCopy — 폴백 이유·한계 한 줄(fallbackWhy) · 두 지도 화면이 같은 문구', () => {
  ok(MAP_TEXT.fallbackNotice.ko === '기본 지도로 보는 중 · 핀과 동선은 그대로예요', 'v23.33 첫 줄 계약이 바뀌었다');
  ok(/구글맵이 지금 안 떠서예요/.test(MAP_TEXT.fallbackWhy.ko), '왜 기본 지도인지 말하지 않는다');
  ok(/영업시간·평점은 담기지 않아요/.test(MAP_TEXT.fallbackWhy.ko), '이 지도에 없는 것(한계)을 말하지 않는다');
  ok(MAP_TEXT.fallbackWhy.ko.length <= 48, `한 줄로 읽기엔 길다(${MAP_TEXT.fallbackWhy.ko.length}자)`);
  ok(Boolean(MAP_TEXT.fallbackWhy.en), '영문 문구가 없다');
  const route = code('src/components/plan/RouteMap.tsx');
  const picker = code('src/components/map/MapPickerSheet.tsx');
  ok(/data-testid="map-route-fallback-why"/.test(route) && /MAP_TEXT\.fallbackWhy\.ko/.test(route), '동선 지도에 이유 한 줄이 없다');
  ok(/data-testid="map-picker-fallback-why"/.test(picker) && /MAP_TEXT\.fallbackWhy\.ko/.test(picker), '장소 고르기 지도에 이유 한 줄이 없다');
  for (const [file, src] of [['RouteMap', route], ['MapPickerSheet', picker]] as const) {
    ok(src.includes('MAP_TEXT.fallbackNotice'), `${file}: 첫 줄 공용 문구를 쓰지 않는다(v2335 계약)`);
    ok(!src.includes('기본 지도로 보는 중 · 핀과 동선은 그대로예요'), `${file}: 문장이 하드코딩돼 있다`);
    ok(!/maps\.googleapis\.com\/maps\/api\/directions|openrouteservice|transit\.land/.test(src), `${file}: 유료 API 호출이 생겼다`);
  }
  return `${MAP_TEXT.fallbackWhy.ko} · RouteMap+MapPickerSheet`;
});

/* ⑤ */
check('⑤ ProModal — 무료 한도와 팀 패스(3,900원/30일/최대 10명)를 한 화면에서 비교', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-compare-glance"/.test(pro), '한눈 비교 블록이 없다');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  const glance = pro.slice(glanceAt, pro.indexOf('data-testid="pro-terms-accordion"', glanceAt));
  /* v23.83 ③ — 중복 3행 표를 걷어내고 무료 한도 → 팀 패스 대비는 '패스에서 열려요' 2열 칸이 맡는다. */
  ok(/패스에서 열려요/.test(glance), "'패스에서 열려요' 2열 칸이 없다");
  ok(/AI 코스/.test(glance) && /영수증/.test(glance), '무료 한도 두 축(AI·영수증)이 없다');
  ok(/2회/.test(glance) && /3장/.test(glance), '무료 한도 숫자(2회·3장)가 없다');
  ok(/30일 · 최대 10명/.test(pro) || /일정 1건 · 30일/.test(pro), '팀 패스 기간·인원이 카드에 없다');
  /* 금액은 같은 카드의 기준 줄 한 곳에만 — v23.43 ④(3,900원 화면 1회) 계약 유지 */
  ok(/data-testid="pro-option-price-sub"/.test(pro) && /출시 후 3,900원/.test(pro), '옵션 카드 가격 보조 줄에 금액(3,900원)이 함께 보이지 않는다(v23.94 ②)');
  ok((glance.match(/3,900원/g) ?? []).length === 0 && (pro.slice(0, glanceAt).match(/3,900원/g) ?? []).length === 1, '금액(3,900원)이 옵션 카드 한 곳에만 있지 않다(v23.94 ②)');
  ok(!/pro-glance-row/.test(glance), '중복 3행 표가 남았다');
  ok((glance.match(/grid-cols-2/g) ?? []).length >= 1, '2열 칸이 아니다');
  /* v2344 ④·v2347 ⑤ 계약 유지 — 기준 줄은 접히지 않고 표 머리 위, 3,900원 표기는 3곳 이하 + '출시 후/일정 1건' 맥락. */
  ok(/data-testid="pro-free-baseline"/.test(pro) && /지금 베타 · 이 기기만/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), '기준 줄이 사라졌다(v23.85 상태 두 줄 분리)');
  const cardAt = pro.indexOf('data-testid={`pro-option-${opt.id}`}');
  /* v23.84 ④ — 접힌 비교표를 걷어내고 2열 경계 격자가 비교를 맡는다. */
  const termsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  const baselineAt = pro.indexOf('data-testid="pro-free-baseline"');
  const noteAt = pro.indexOf('data-testid="pro-free-note"');
  /* v23.151 ① 계약 갱신 — 기준 문단(pro-free-note)은 한 줄 접이식(pro-terms-accordion) 안으로 들어갔다. */
  const unlocksAt56 = pro.indexOf('data-testid="pro-pass-unlocks"');
  ok(noteAt > 0 && cardAt < baselineAt && baselineAt < unlocksAt56 && termsAt < noteAt, '카드 → 기준 줄 → 격자 → 접이식 안 무료 한도 안내 순서가 깨졌다(v23.151)');
  ok(!/pro-compare-toggle/.test(pro), '중복 비교표가 남았다');
  ok(baselineAt < pro.lastIndexOf('<details', termsAt), '기준 줄이 접히는 안쪽에 들어갔다');
  const details = pro.slice(pro.lastIndexOf('<details', termsAt), termsAt + 200);
  ok(!/\sopen\b/.test(details), '자세한 이용 안내가 기본 펼침이다');
  const grid = pro.slice(pro.indexOf('data-testid="pro-pass-unlocks"'), pro.indexOf('data-testid="pro-sample-previews"'));
  ok((grid.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5, '경계 격자 칸 수가 5가 아니다');
  const money = [...pro.matchAll(/[^\n]{0,60}3,900원[^\n]{0,30}/g)].map((m) => m[0].trim());
  ok(money.length <= 3, `3,900원 표기가 ${money.length}곳 — 화면이 시끄럽다`);
  for (const line of money) ok(/출시 후|일정 1건|정식/.test(line), `'출시 후' 맥락 없는 3,900원: ${line}`);
  ok(/price: \{ ko: '지금 무료'/.test(pro), '옵션 카드 가격이 무료가 아니다(실결제 없음)');
  return `한눈 3행 + 기준 줄 + 접힌 5행 · 3,900원 ${money.length}곳`;
});

/* ⑥ */
check('⑥ HomeScreen — 게스트 백업 유도는 경고가 아니라 권유 톤 · 누르면 저장·백업 시트', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-guest-backup-nudge"/.test(hs), '상시 유도 한 줄이 없다(v2355 계약)');
  ok(/게스트 일정, 백업해 두면 안심이에요/.test(hs), '권유 톤 문구가 없다');
  /* v23.59 ③ 계약 갱신 — 둘째 줄은 '아직 백업한 적 없어요'/마지막 백업 날짜로 사실을 말한다. */
  ok(/아직 백업한 적 없어요/.test(hs) && /기기를 바꿔도 이어가요/.test(hs), '이득을 말하는 둘째 줄이 없다');
  ok(!/게스트 일정은 이 기기에만 있어요/.test(hs), "경고 톤('이 기기에만 있어요')이 남아 있다");
  const at = hs.indexOf('data-testid="home-guest-backup-nudge"');
  const block = hs.slice(Math.max(0, at - 900), at + 900);
  ok(/onClick=\{\(\) => setSaveSheetOpen\(true\)\}/.test(block), '누르면 저장·백업 시트를 열지 않는다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요/.test(block), '읽기 도구 이름이 없다');
  ok(/data-testid="home-store-chip"/.test(hs) && /data-testid="home-guest-import"/.test(hs), '기존 저장 칩·게스트 가져오기 카드 계약이 사라졌다');
  return '권유 톤 2줄 · GuestSaveSheet · 기존 칩/카드 유지';
});

/* ⑦ */
check('⑦ 하네스 안정화 — v2335 E3(map-note 대기) · v2349 ⑦(마이 버전 재시도)', () => {
  const e3 = code('scripts/v2335-check.mjs');
  ok(/for \(let i = 0; i < 20; i \+= 1\) \{\s*\n\s*const noteReady = await page/.test(e3), 'v2335 E3 이 고정 대기만 쓴다(플레이크 원인)');
  ok(/\[data-testid="map-note"\]/.test(e3), 'E3 이 동선 하단 문구를 기다리지 않는다');
  const v2349 = code('scripts/v2349-check.mjs');
  ok(/for \(let attempt = 0; attempt < 24; attempt \+= 1\)/.test(v2349), 'v2349 ⑦ 이 한 번만 읽는다(플레이크 원인)');
  ok(/if \(attempt === 7\) await p\.goto\(`\$\{BASE\}\/#\/me`/.test(v2349), '⑦ 이 화면이 안 뜨면 다시 들어가지 않는다');
  ok(/verText\.includes\(expectLabel\)/.test(v2349), '⑦ 이 버전 문구를 기다리지 않는다');
  return '대기 → 조건 폴링(최대 10~12초) · 앱 결함 아님';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · v2355 계약 유지', () => {
  const touched = [
    'src/components/plan/PlaceSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/map/MapPickerSheet.tsx',
    'src/components/ProModal.tsx',
    'src/components/HomeScreen.tsx',
    'src/lib/mapCopy.ts',
  ];
  for (const file of touched) {
    const text = read(file);
    ok(!/service_role|SERVICE_ROLE/.test(text), `${file}: service_role 이 들어왔다`);
    ok(!/guestMigrat|transferGuestPlan|moveGuestPlans|카카오 승계/.test(text), `${file}: 게스트 자동 이관이 들어왔다`);
    ok(!/paymentRequest|아임포트|포트원|tossPayments/i.test(text), `${file}: 실결제 연동이 들어왔다`);
  }
  const live = code('src/lib/liveHint.ts');
  ok(/moaplan\.liveHint\.v1/.test(live), 'v2355 1회 안내 기억이 사라졌다');
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/data-testid="place-more-input-menu"/.test(ps), 'v2355 0건 메뉴 계약이 사라졌다');
  ok(/data-testid="place-name-wait-skip"/.test(ps) && /data-testid="place-name-other-way"/.test(ps), 'v2355 대기 건너뛰기 계약이 사라졌다');
  return '무료 API 만 · 실결제 0 · 자동 이관 0 · v2355 계약 유지';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} 통과`);
if (failed.length > 0) process.exit(1);
