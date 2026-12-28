/**
 * v23.62 단위 검증 — v23.60 3자 외부 평가의 지적 5건을 무료 범위에서 정면으로 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.62 / v23.62)
 *   ② RouteMap — 배지 토글 라벨 `기준 +2` → **`근거 더 보기`**(무엇을 더하는지 바로 읽힌다) ·
 *      2+2 밀도 계약(기본 지도·이동시간 + 접힌 장소 정보·대중교통)과 근거 클릭 계약 불변
 *   ③ ProModal — CTA 라벨 `결제 없이 30일 체험 켜기`(v23.74 갱신) · 고지가 버튼 **아래** 한 줄
 *      `지금 결제 없음 · 정식 요금은 출시 때 따로 안내` · 베타 칩은 분리 요소(고지 문장에 '베타' 금지) ·
 *      3,900원 화면 1회 계약 불변
 *   ④ 홈 — 인사말 아래 12px급 앱 목적 한 줄(`home.purpose`, ko/en) · 첫 카드 앞자리 순서 유지
 *   ⑤ 마이 — 게스트(익명)일 때 저장 방식을 사실대로 `이 기기와 서버에 임시 저장`(클라우드 동기화됨 아님)
 *   ⑥ RouteMap — 일정 화면 지도 기본 높이 226→248(가시 면적 +22px) · 조절 핸들·저장 키 불변
 *   ⑦ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2361:unit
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
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.155', BUILD_TAG);
  ok(pkg.version === '0.8.155', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② RouteMap — 메타 아코디언 토글 '지도 안내 · 출처(OSM)' ↔ '안내 접기' · aria-expanded/controls", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const block = rm.slice(rm.indexOf('data-testid="map-meta-head"'), rm.indexOf('data-testid="map-badge-detail"'));
  ok(/trText\('지도 안내', 'Map guide'\)/.test(block), "토글 라벨이 '지도 안내'가 아니다");
  ok(/data-testid="map-source-badge"/.test(block) && /\{trText\('지도', 'Map'\)\} · \{mapSourceLabel\}/.test(block), '출처 배지(map-source-badge)가 상시 표시되지 않는다(v23.88 ②)');
  ok(/안내 접기/.test(block), '펼친 뒤 접기 라벨이 없다');
  ok(/aria-expanded=\{metaOpen\}/.test(block) && /aria-controls="map-meta-body"/.test(block), 'aria-expanded/controls 계약이 없다');
  /* v23.73 ① — 배지 4개는 모두 펼침 본문 안, 한 줄에 나란히. */
  ok(/map-badge-source/.test(block) && /map-badge-eta/.test(block), '지도·이동시간 배지가 없다');
  ok(/map-badge-place/.test(block) && /map-badge-transit/.test(block), '장소 정보·대중교통 배지가 사라졌다');
  ok(!/map-badges-more/.test(block), "안쪽 '근거 더 보기' 토글이 남았다");
  /* '자세히' 버튼은 메타 헤더 행 오른쪽에 남는다(v23.58 계약) */
  ok(!/data-testid="map-note-more"/.test(block) && /data-testid="map-note-detail"/.test(rm), "v23.80 ② '자세히' 별도 토글은 사라지고 상세 안내가 펼침 본문에 들어간다");
  /* 배지를 누르면 근거가 열리는 계약(v23.52 ①) 불변 */
  ok(/toggleBadge\('place'\)/.test(block) && /toggleBadge\('transit'\)/.test(block), '배지 근거 클릭이 사라졌다');
  return "메타 토글 '지도 안내 · 출처(OSM)' ↔ '안내 접기' · 배지 4개 · 근거 클릭 유지";
});

/* ③ */
check("③ ProModal — CTA '결제 없이 30일 체험 켜기' + 버튼 아래 한 줄 '정식 요금은 출시 때 따로 안내'", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\('(결제 없이 30일 체험 켜기|결제 없이 30일 체험 켜기|베타 기간 무료로 써 보기)'/.test(pro), 'CTA 라벨이 계약과 다르다');
  ok(!/베타 무료 체험 30일 켜기/.test(pro), '옛 라벨(체험 30일 켜기)이 남아 있다');
  const ctaAt = pro.indexOf('data-testid="pro-trial-start"');
  const noteAt = pro.indexOf('data-testid="pro-beta-note"');
  ok(ctaAt > 0 && noteAt > ctaAt, '고지(pro-beta-note)가 CTA 뒤에 있지 않다');
  const noteBlock = pro.slice(noteAt, noteAt + 400).split('</p>')[0];
  /* v23.67 ④ 계약 갱신 — 현재 상태(베타·실결제 없이 30일)는 칩 한 곳으로 모으고, 고지는 금액 안내만 맡는다
     ('결제 없음'이 칩·고지 두 곳에 겹치지 않게 고지에서 걸었다). */
  ok(/누르면 바로 켜져요/.test(noteBlock), '고지가 누른 뒤 동작(30일 기능)을 말하지 않는다(v23.99)');
  ok(!/결제 없/.test(noteBlock), '고지가 칩의 결제 없음 문구를 되풀이한다(v23.67 ④)');
  ok(!/베타/.test(noteBlock), '고지 문장 안에 베타가 들어갔다(v2340 계약 위반)');
  ok(/data-testid="pro-cta-beta-chip"/.test(pro) && /실결제·자동 전환 없음/.test(pro), '지금 무료 칩이 분리 요소로 남아 있지 않다');
  /* 금액 1회(v23.43 ④) — 화면에 보이는 곳(자세히 접힘 밖)에서 3,900원은 기준 줄 한 곳뿐. */
  const visible = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  const money = (visible.match(/3,900원/g) ?? []).length;
  ok(money === 1, `3,900원 표기 ${money}곳`);
  return `CTA 라벨 교체 · 칩 = 베타·실결제 없이 30일(한 곳) · 고지 = 정식 요금은 출시 때 따로 안내(버튼 아래) · 금액 1곳`;
});

/* ④ */
check('④ 홈 — 인사말 아래 12px급 앱 목적 한 줄(home.purpose ko/en) · 첫 카드 앞자리 순서 유지', () => {
  const hs = code('src/components/HomeScreen.tsx');
  const i18n = read('src/lib/i18n.ts');
  ok(/'home\.purpose': \{/.test(i18n), 'i18n 에 home.purpose 키가 없다');
  const key = i18n.slice(i18n.indexOf("'home.purpose': {"), i18n.indexOf("'home.purpose': {") + 260);
  /* v23.71 ③ 계약 갱신 — 협업(링크로 함께 짜기)·장소 투표·정산 차별점(N빵)을 한 줄에(Claude). */
  ok(/ko: '장소 투표 · 지도 · N빵 정산을 일정 한곳에'/.test(key), '한국어 문장이 계약과 다르다');
  ok(/en: '[^']+'/.test(key), '영어 문장이 없다');
  ok(/data-testid="home-purpose"/.test(hs) && /t\('home\.purpose'\)/.test(hs), '홈이 목적 한 줄을 그리지 않는다');
  const purposeAt = hs.indexOf('home-purpose');
  const h1At = hs.indexOf('<h1');
  const cardAt = hs.indexOf('plan-card', h1At);
  ok(h1At > 0 && purposeAt > h1At, '목적 한 줄이 인사말(h1) 뒤가 아니다');
  ok(cardAt === -1 || purposeAt < cardAt, '목적 한 줄이 첫 카드 뒤에 있다');
  /* 섹션 위 여백으로 자리를 마련했다 — 목적 줄이 카드를 16px 넘게 밀지 않는다. */
  /* v23.110 ③ 계약 갱신 — 헤더 다이어트로 섹션 여백이 pt-2 · home-head 가 됐다. */
  ok(/<section className="pt-1\.5" data-testid="home-head">/.test(hs), '섹션 위 여백(pt-1.5 · home-head · v23.144)이 아니다');
  ok(/text-\[12px\]/.test(hs.slice(purposeAt - 200, purposeAt + 200)), '글자 크기가 12px 가 아니다(v23.82 ③)');
  return '인사말 → 목적 한 줄 → (예정·통계) → 첫 카드';
});

/* ⑤ */
check("⑤ 마이 저장 방식 — 게스트는 '이 기기와 서버에 임시 저장'(클라우드 동기화됨 아님)", () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/user\.is_guest/.test(me), '게스트 분기가 없다');
  ok(/이 기기와 서버에 임시 저장/.test(me), '사실 문구가 없다');
  const at = me.indexOf('이 기기와 서버에 임시 저장');
  const around = me.slice(Math.max(0, at - 600), at + 400);
  ok(/클라우드 동기화됨/.test(around), '게스트가 아닐 때의 문구(클라우드 동기화됨)가 함께 있지 않다');
  ok(/이 기기와 서버에 함께 저장돼요/.test(me), '게스트용 안내 문장(토스트)이 없다');
  /* 게스트 화면에서 '클라우드 동기화됨'이 그대로 나가지 않도록 삼항으로 갈라야 한다 */
  ok(/user\.is_guest\s*\n?\s*\?/.test(me) || /is_guest\s*$/.test(me) || /is_guest\s*\)/.test(me), '게스트 분기가 값 계산에 쓰이지 않는다');
  return '게스트 = 이 기기와 서버에 임시 저장 · 계정 = 클라우드 동기화됨';
});

/* ⑥ */
/* v23.143 ① — 구간 칩 가로 스크롤(129px 절감) 몫을 지도 캔버스로: 기본 높이 248→300(+21%) */
check('⑥ RouteMap — 일정 화면 지도 기본 높이 300px(v23.143 ① · 248→300 +21%) · 조절 핸들·저장 키 불변', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/useMapHeight\('moaplan\.mapHeight\.route', 300\)/.test(rm), '기본 높이가 300 이 아니거나 저장 키가 바뀌었다');
  ok(/mapHeight/.test(rm) && /MapResizeHandle/.test(rm), '높이 조절 핸들이 사라졌다');
  const handle = code('src/components/map/MapResizeHandle.tsx');
  ok(/MIN_HEIGHT = 140/.test(handle) && /MAX_HEIGHT = 640/.test(handle), '높이 경계가 바뀌었다');
  return '기본 300px · 140~640 조절 · 저장 키 그대로';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.62 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  ok(Boolean(pkg.scripts['verify:v2361:unit']), 'verify:v2361:unit 미등록');
  ok(Boolean(pkg.scripts['verify:v2361']), 'verify:v2361 미등록');
  ok(Boolean(pkg.scripts['v2361-live-shots']), 'v2361-live-shots 미등록');
  const all = ['src/components/ProModal.tsx', 'src/components/SettingsScreen.tsx', 'src/components/HomeScreen.tsx', 'src/components/plan/RouteMap.tsx']
    .map(code)
    .join('\n');
  ok(!/stripe|tosspayments|iamport|checkout\.|결제하기|카드 등록/i.test(all), '새 결제·카드 등록 경로가 생겼다');
  ok(!/service_role/.test(all), 'service_role 키가 앱 코드에 있다');
  ok(!/자동으로 옮|자동 이관됩니다/.test(all), '보류 항목(자동 이관)을 약속하는 문구가 생겼다');
  return '무료 범위 · 결제/카드 0 · service_role 0 · 자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.62 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
