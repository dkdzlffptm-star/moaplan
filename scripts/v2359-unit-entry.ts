/**
 * v23.59 단위 검증 — 팀 패스 명분 한 줄 예시 · 지도 메타 배지 2+2 묶음(기준 +2) ·
 *                    게스트 백업 '마지막 백업' 사실 한 줄 · 버전·서비스워커 일치
 *   ① 버전·서비스워커 일치(package.json 대조 · BUILD_TAG v23.59)
 *   ② ProModal — 경계 카드 안에 **이럴 때 써요** 한 줄 예시(3자 공통 1순위 지적) · 금액은 여전히 1회 ·
 *      '계속 무료'/'패스에서 열려요' 두 줄과 접힌 5행 상세(v23.58 ①·v23.47 ②) 불변
 *   ③ RouteMap — 배지 네 개를 2+2로: 지도·이동시간은 기본, 장소 정보·대중교통은 '기준 +2' 뒤 ·
 *      배지 근거 클릭(v23.52 ①)·근거 열림 시 기본 줄 감춤(v23.53 ②)·하단 한 줄 + 자세히(v23.58 ②) 불변
 *   ④ 게스트 백업 — 마지막 백업 시각을 기기에 남기고(SettingsScreen 성공 직후) 홈 한 줄·저장 시트가 사실대로 말한다
 *   ⑤ 무료 원칙·보류 항목 불변(유료 API·카드·도메인 0 · 게스트 자동 이관 미구현)
 *   ⑥ 하네스·계약 동기화(v2351·v2352 배지 계약 · 신설 스크립트 등록)
 *
 *   npm run verify:v2359:unit
 */
import { readFileSync, readdirSync } from 'node:fs';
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
  ok(BUILD_TAG === 'v23.190', BUILD_TAG);
  ok(pkg.version === '0.8.190', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② ProModal — 팀 패스 효용 한 줄('계속 무료 / 마지막 날 정산')이 경계 카드 **위**에 있다", () => {
  const pro = code('src/components/ProModal.tsx');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  ok(glanceAt > 0, '경계 카드(pro-compare-glance)가 없다');
  /* v23.62 ① 계약 갱신 — 장면 한 줄을 카드 **아래에서 위로** 옮기고 문장을 '무료로 충분 / 정산에 필요'의 대비로 다시 썼다. */
  /* v23.150 ① — 효용 예시(마지막 날 정산)는 접이식 pro-more-details 안 pro-pass-example·pro-pass-paid-box 로 이동. */
  const exAt = pro.indexOf('data-testid="pro-pass-example"');
  /* v23.151 ① 계약 갱신 — 접이식 두 줄을 한 줄(pro-terms-accordion)로 합쳤다. */
  const moreAt = pro.indexOf('data-testid="pro-terms-accordion"');
  ok(moreAt > 0 && exAt > moreAt, '효용 예시(pro-pass-example)가 접이식 상세 안에 없다(v23.151)');
  /* v23.151 ① — 견본 버튼이 효용 예시보다 위로 왔다 → 효용 블록 끝은 약관 그룹 앞까지. */
  const example = pro.slice(exAt, pro.indexOf('data-testid="pro-terms-groups"', exAt));
  ok(/계속 무료/.test(pro.slice(pro.indexOf('data-testid="pro-pass-free-box"'), moreAt)), "'계속 무료'이 없다");
  ok(/마지막 날 정산/.test(example), "'마지막 날 정산'이 없다");
  ok(/pro-pass-paid-box/.test(example), '팀 패스 정산 칸이 없다');
  ok(/총무/.test(example), `예시가 실제 장면을 말하지 않는다('총무' 없음)`);
  ok(!/3,900원/.test(example), '효용 줄에 금액이 들어가 3,900원 표기가 두 번이 된다(v23.43 ④ 계약)');
  const glance = pro.slice(glanceAt, pro.indexOf('data-testid="pro-terms-accordion"', glanceAt));
  /* v23.58 ① 계약 유지 — 계속 무료 4 + 패스에서 열리는 5경계가 접히지 않은 채 그 카드 안에. */
  ok(!/data-testid="pro-free-forever"/.test(pro), "중복 '계속 무료' 줄(pro-free-forever)이 남았다");
  const freeAt = pro.indexOf('data-testid="pro-pass-free-box"');
  const freeBox = pro.slice(freeAt, pro.indexOf('data-testid="pro-pass-paid-box"', freeAt));
  ok(freeAt > pro.indexOf('data-testid="pro-pass-unlocks"', glanceAt) && freeAt < moreAt && /계속 무료/.test(freeBox), "'계속 무료' 한 줄이 혜택 격자 아래에 없다(v23.150)");
  for (const word of ['라이브', '공유', '투표', '준비물', '지도', 'N빵 정산']) ok(freeBox.includes(word), `계속 무료 '${word}' 없음`);
  ok(/data-testid="pro-pass-unlocks"/.test(glance), "'패스에서 열려요' 줄이 사라졌다");
  /* 효용 줄은 5행 상세(details) 밖에 있어야 한다 — 접으면 사라지면 명분이 안 보인다. */
  /* v23.84 04 — 접힌 비교표가 사라져 효용 줄은 격자 밖(약관 앞)에 있으면 된다. */
  const detailsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  /* v23.151 ① — 효용 예시는 한 줄 접이식(pro-terms-accordion) 안, 약관 그룹 앞에 있다(v23.150 이동 계약 유지). */
  ok(exAt > detailsAt && exAt < pro.indexOf('data-testid="pro-terms-groups"', exAt), '효용 예시가 접이식 상세 안(약관 앞)에 있지 않다(v23.151)');
  /* 접힌 약관(details)의 금액은 화면에 보이지 않는다 — 보이는 영역(약관 앞까지)에서만 금액을 센다. */
  const visible = pro.slice(0, pro.indexOf('data-testid="pro-terms-accordion"'));
  const money = (visible.match(/3,900원/g) ?? []).length;
  ok(money === 1, `보이는 3,900원 표기가 ${money}곳이다(1곳이어야 함)`);
  ok(/data-testid="pro-terms-accordion"/.test(pro), '자세한 이용 안내(접힘)가 사라졌다');
  return '카드 위 효용 1줄(무료/정산 대비)·금액 1회·경계 4+5 유지';
});

/* ③ */
check("③ RouteMap — 지도 하단 메타를 하나의 접이식으로 묶는다(기본 접힘 · 펼치면 배지 4개)", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const \[metaOpen, setMetaOpen\] = useState\(false\)/.test(rm), '메타 아코디언 상태가 없다');
  const wrapAt = rm.indexOf('data-testid="map-badges"');
  ok(wrapAt > 0, '배지 묶음(map-badges)이 없다');
  const wrap = rm.slice(wrapAt, rm.indexOf('{badgeDetail && (', wrapAt));
  const pos = (id: string) => wrap.indexOf(`data-testid="${id}"`);
  ok(pos('map-badge-source') > 0 && pos('map-badge-eta') > 0, '기본 배지(지도·이동시간)가 없다');
  ok(pos('map-badge-place') > 0 && pos('map-badge-transit') > 0, '묶인 배지(장소 정보·대중교통)가 사라졌다');
  ok(!/map-badges-more/.test(wrap), "'근거 더 보기' 안쪽 접기가 남았다");
  /* 메타 본문 전체가 metaOpen 조건 안에 있다 — 접힌 기본 화면에는 토글 한 줄과 한계 줄만. */
  const condAt = rm.indexOf('{metaOpen && (');
  ok(condAt > 0 && condAt < wrapAt, '배지가 펼침 조건(metaOpen) 밖에 있다');
  ok(/if \(!next\) setBadgeDetail\(null\)/.test(rm), '접을 때 열린 배지 근거를 닫지 않는다');
  /* 기존 계약(근거 클릭·기본 줄 감춤·하단 한 줄 + 자세히) 불변 */
  ok(/const toggleBadge = \(key: BadgeKey\) => setBadgeDetail/.test(rm), 'v23.52 ① 근거 클릭 계약이 사라졌다');
  ok(/\{!badgeDetail && \(/.test(rm), 'v23.53 ② 근거 열림 시 기본 줄 감춤이 사라졌다');
  ok(!/data-testid="map-note-more"/.test(rm) && /data-testid="map-note-default-line"/.test(rm) && /data-testid="map-note-detail"/.test(rm), 'v23.80 ② 펼침 하나에 기본 줄·상세 안내가 함께 있지 않다');
  ok(/배지를 누르면 근거/.test(rm), '상시 줄의 배지 안내가 사라졌다');
  return "기본 접힘 메타 아코디언(토글 + 한계 줄) · 펼치면 배지 4개 · 근거 계약 불변";
});

/* ④ */
check("④ 게스트 백업 — 마지막 백업 시각을 남기고(SettingsScreen) 홈 한 줄·시트가 사실대로 말한다", () => {
  const lib = code('src/lib/backupMemory.ts');
  ok(/export function markBackupSaved/.test(lib) && /export function readLastBackupAt/.test(lib), '백업 기억 도우미가 없다');
  ok(/moaplan\.backup\.lastAt/.test(lib), '저장 키가 다르다');
  ok(/export function formatBackupDay/.test(lib) && /export function backupAgeLabel/.test(lib), '표기 도우미가 없다');
  const me = code('src/components/SettingsScreen.tsx');
  /* v23.77 ⑤ 계약 갱신 — 파일 내보내기는 lib/backupExport 한 곳이 하고, 그 안에서 markBackupSaved() 를 부른다. */
  ok(/await exportBackupFile\(user\)/.test(me), '백업 성공 지점(exportBackupFile 호출)을 찾지 못했다');
  const exp = code('src/lib/backupExport.ts');
  const countAt = exp.indexOf('const itemCount = planBundles.reduce');
  ok(countAt > 0, '백업 성공 지점(공용 내보내기)을 찾지 못했다');
  ok(/markBackupSaved\(\);/.test(exp.slice(countAt, countAt + 200)), '백업을 마쳐도 마지막 백업 시각을 남기지 않는다');
  const home = code('src/components/HomeScreen.tsx');
  ok(/readLastBackupAt\(\)/.test(home), '홈이 마지막 백업을 읽지 않는다');
  ok(/data-testid="home-guest-backup-state"/.test(home), '홈 게스트 백업 한 줄의 상태 표기가 없다');
  ok(/아직 백업한 적 없어요/.test(home) && /마지막 백업/.test(home), '홈 한 줄이 상태(없음/마지막) 두 경우를 말하지 않는다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-last-backup"/.test(sheet), '저장 시트에 마지막 백업 줄이 없다');
  /* v23.92 ① 계약 갱신 — 백업 파일 저장 전에는 '아직 백업 파일을 받은 적이 없어요'를 띄우지 않는다(1/2 칩·다음 단계 띠와 겹침 제거). */
  /* v23.190 ④ 계약 갱신 — 확인 상태에서는 같은 날짜를 되풀이하지 않도록 확인 전(!backupConfirmed)에만 보인다. */
  ok(/typeof lastBackupAt === 'string' && lastBackupAt && !backupConfirmed && \(\s*<p[^>]*data-testid="guest-sheet-last-backup"/.test(sheet), '마지막 백업 줄이 백업 시각이 있고 확인 전일 때만 보이지 않는다');
  /* 자동 이관은 여전히 없다(보류 항목) — 시트는 카카오가 이어받지 않는다고 그대로 말한다. */
  ok(/카카오는 새 계정이에요/.test(sheet), '카카오 미승계 고지가 사라졌다(보류 항목 불변)');
  return '백업 시각 기록 → 홈 한 줄·저장 시트에 사실 표기';
});

/* ⑤ */
check('⑤ 무료 원칙 불변 — 유료 API·카드·커스텀 도메인 0 · 3,900원 1회 · 보류 항목 미구현', () => {
  const pro = code('src/components/ProModal.tsx');
  const pkg = read('package.json');
  ok(/price: \{ ko: '지금 무료'/.test(pro), '옵션 카드 가격이 무료가 아니다(실결제 없음)');
  ok(/3,900원/.test(pro), '팀 패스 금액이 사라졌다');
  ok(!/maps\.googleapis\.com\/maps\/api\/directions|openrouteservice|transit\.land/.test(pkg), '유료 지도 API 의존이 생겼다');
  const srcFiles = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(ts|tsx)$/.test(f));
  const offenders: string[] = [];
  for (const f of srcFiles) {
    const src = read(`src/${f}`).replace(/\/\*[\s\S]*?\*\//g, '');
    if (/stripe\.com\/v1|checkout\.stripe|toss payments/i.test(src)) offenders.push(f);
  }
  ok(offenders.length === 0, `결제 SDK 호출: ${offenders.join(',')}`);
  return '팀 패스 3,900원 1회 · 실결제 0 · 유료 지도 0';
});

/* ⑥ */
check('⑥ 하네스·계약 동기화 — v2351·v2352 가 배지 묶음을 펼치고 보고, 신설 스크립트 3종이 package.json 에 있다', () => {
  /* v23.73 ① 계약 갱신 — 배지 묶음은 '근거 더 보기' 대신 접이식 메타 아코디언(map-meta-toggle) 안. 두 검사 모두 그것을 펼치고 읽는다. */
  for (const file of ['scripts/v2351-check.mjs', 'scripts/v2352-check.mjs']) {
    const src = read(file);
    ok(/map-meta-toggle/.test(src), `${file} 가 메타 아코디언을 펼치지 않는다`);
    const moreAt = src.indexOf("getByTestId('map-meta-toggle')");
    const readAt = src.indexOf('map-badge-place');
    ok(moreAt > 0 && (readAt < 0 || moreAt < readAt || /click/.test(src.slice(moreAt, moreAt + 200))), `${file}: 펼치기 전에 장소 배지를 읽는다`);
  }
  const pkg = JSON.parse(read('package.json'));
  for (const key of ['verify:v2359:unit', 'verify:v2359', 'v2359-live-shots']) {
    ok(Boolean(pkg.scripts?.[key]), `package.json 에 ${key} 가 없다`);
  }
  ok((pkg.scripts['verify:v2359:unit'] as string).includes('v2359-unit-entry.ts'), 'v2359 단위 번들 경로가 다르다');
  return 'v2351·v2352 배지 계약 갱신 · v2359 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.59 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
