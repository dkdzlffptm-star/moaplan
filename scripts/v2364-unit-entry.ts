/**
 * v23.64 단위 검증 — v23.63 3자 외부 평가의 지적 5건을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.64 / v23.64)
 *   ② ProModal — 가격의 시간 기준 줄(`pro-free-baseline`)을 경계 카드 **맨 위**로 올려
 *      고정 CTA 아래로 잘리지 않게 한다 · 금액 3,900원 화면 1회 · 행 간격 py-1 로 카드 높이 12px 감소
 *   ③ 정산(SplitTab) — 무료 N빵 정산과 패스 리포트의 **차이를 비교 기준으로** 한 줄(`split-pass-compare`)
 *      (무료 기능 제한을 만들지 않고 설명만 더한다 · 금액 리터럴 없음)
 *   ④ 지도(RouteMap) — 폴백 '구글맵 앱에서 이 동선 보기'가 안내문 **첫 줄**(배지·근거 펼침 위) ·
 *      크게 보기 아이콘 아래 상시 라벨(`map-immersive-label`)로 1회 힌트 뒤에도 재발견
 *   ⑤ 게스트 백업 — 이 기기 백업 **횟수**를 세고, 3번째에 '계정으로 옮겨 두기'를 한 번 권함
 *      (자동 이관은 보류 유지 · 토스트는 게스트에게만)
 *   ⑥ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2364:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { googleRouteUrl, directionsUrl } from '../src/lib/mapLinks';
import { BACKUP_RECOMMEND_AT, readBackupCount, markBackupSaved, readLastBackupAt } from '../src/lib/backupMemory';
import { countNudgePlaces, guestNudgeReason } from '../src/lib/guestNudge';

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
  ok(BUILD_TAG === 'v23.109', BUILD_TAG);
  ok(pkg.version === '0.8.109', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② ProModal — 기준 줄이 경계 카드 맨 위(CTA 가림 해소) · 금액 1회 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  ok(glanceAt > 0, '경계 카드가 없다');
  const glance = pro.slice(glanceAt, pro.indexOf('data-testid="pro-compare-toggle"', glanceAt));
  const baseAt = glance.indexOf('data-testid="pro-free-baseline"');
  const foreverAt = glance.indexOf('data-testid="pro-free-forever"');
  const unlocksAt = glance.indexOf('data-testid="pro-pass-unlocks"');
  ok(baseAt > 0 && foreverAt > 0 && unlocksAt > 0, '카드 안 세 줄(기준·계속 무료·패스에서 열려요)이 모두 있어야 한다');
  ok(baseAt < foreverAt && foreverAt < unlocksAt, '기준 줄이 카드 맨 위가 아니다');
  /* 카드 안에서 기준 줄이 마지막 행이면 다시 CTA 아래로 잘린다 — 첫 행 계약을 코드 순서로 고정한다. */
  ok(!/pro-pass-unlocks[\s\S]*pro-free-baseline/.test(glance), '기준 줄이 아직 카드 끝에 있다');
  ok(/(py-1\b)/.test(glance), '행 간격(py-1) 축소가 반영되지 않았다');
  const visible = pro.slice(0, pro.indexOf('data-testid="pro-terms-accordion"'));
  ok((visible.match(/3,900원/g) ?? []).length === 1, `보이는 3,900원이 ${(visible.match(/3,900원/g) ?? []).length}곳`);
  ok(/지금은 베타 기간 · 이 기기 1대에서 30일 체험/.test(glance) && /출시 후 1명 결제로 최대 10명 · 유료 전환 예정/.test(glance), '기준 줄 문구가 바뀌었다(v23.99 상태 두 줄 정리)');
  return '기준 줄 카드 첫 행 · py-1 · 금액 1회';
});

/* ③ */
check('③ SplitTab — 무료 정산과 패스 리포트의 차이를 비교 기준 한 줄로 보여 준다', () => {
  const split = code('src/components/plan/SplitTab.tsx');
  ok(/data-testid="split-pass-block"/.test(split), '팀 패스 안내 블록(split-pass-block)이 없다');
  const at = split.indexOf('data-testid="split-pass-block"');
  const block = split.slice(at - 200, at + 2600);
  ok(!/data-testid="split-pass-compare"/.test(split), '별도 비교 줄(split-pass-compare)이 남았다(v23.82 ③)');
  ok(/무료/.test(block) && /PDF·CSV/.test(block) && /오프라인 팩/.test(block), '무료/패스 결과물 대비가 사라졌다');
  ok(/1인당 약/.test(block), '1인당 근거가 블록에 없다');
  ok(/PRO_PASS_PRICE_KRW/.test(block), '가격 상수로 계산하지 않는다');
  ok(!/3,900원/.test(block), '금액 리터럴이 들어갔다(페이월 1회 계약)');
  ok(/미리보기 무료/.test(split), '무료 미리보기 문구가 사라졌다');
  return '팀 패스 안내 한 블록(무료/패스 대비 + 1인당 근거) · 비교 줄 제거';
});

/* ④ */
check('④ RouteMap — 폴백 링크가 안내문 첫 줄 · 크게 보기 상시 라벨', () => {
  const map = code('src/components/plan/RouteMap.tsx');
  const noteAt = map.indexOf('data-testid="map-note"');
  const routeAt = map.indexOf('data-testid="map-google-route"');
  /* v23.73 ① — 배지·기본 줄은 접이식 메타(map-meta-head) 안으로. 폴백 링크는 여전히 그보다 앞(첫 줄)이다. */
  const badgesAt = map.indexOf('data-testid="map-meta-head"');
  ok(noteAt > 0 && routeAt > 0 && badgesAt > 0, '안내문·폴백 링크·메타 헤더 중 없는 것이 있다');
  /* v23.109 ③ 계약 갱신 — 국내 OSM 폴백은 고지와 메타 헤더를 한 상자 한 줄로 합치고(mapMetaHead),
     파란 '구글맵 동선 보기' 링크(mapGoogleRouteLink)는 해외 폴백(fallbackRouteOnly)에만 선다. */
  const fbAt = map.indexOf('data-testid="map-fallback-block"');
  const routeOnlyAt = map.indexOf(') : fallbackRouteOnly ? (', fbAt);
  const fbRow = map.slice(fbAt - 200, routeOnlyAt);
  ok(fbAt > 0 && routeOnlyAt > fbAt, '폴백 상자 분기가 없다');
  ok(/\{mapMetaHead\}/.test(fbRow) && /data-testid="map-route-fallback-notice"/.test(fbRow) && !/\{mapGoogleRouteLink\}/.test(fbRow), '국내 폴백 상자에 고지·메타 헤더가 한 줄로 있지 않다');
  const linkBlock = map.slice(routeAt - 400, routeAt + 600);
  /* v23.75 ② — 해외 폴백 링크 간격은 mb-1(아래). */
  ok(/mb-1(?!\.5)/.test(linkBlock) && !/mt-1\.5/.test(linkBlock), '링크 간격이 mb-1 이 아니다');
  ok(/activeMap === 'basic' && \(overseas \|\| storedChoice !== 'basic'\)/.test(map.slice(map.indexOf('const fallbackRouteOnly'), map.indexOf('const fallbackRouteOnly') + 260)), '폴백일 때만 보이는 조건이 아니다');
  const labelAt = map.indexOf('data-testid="map-immersive-label"');
  ok(labelAt > 0, '크게 보기 상시 라벨이 없다');
  /* v23.68 ② 계약 갱신 — 상시 라벨이 아이콘 '아래'에서 **아이콘 왼쪽(같은 높이)** 으로 옮겨졌다.
     1회 힌트 칩과 라벨이 같은 자리에서 상태만 바꿔 보이므로 지도 위에 뜨는 요소가 하나 줄었다. */
  const labelBlock = map.slice(labelAt - 700, labelAt + 300);
  /* v23.72 ② 계약 갱신 — 상시 라벨은 지도 밖 상단 바(map-controls-bar)에서 크게 보기 버튼 왼쪽(gap 8px)에 붙는다. */
  ok(/data-testid="map-controls-bar"/.test(map.slice(labelAt - 3500, labelAt)), '상시 라벨이 상단 바 안에 없다');
  ok(/justify-end gap-2/.test(map.slice(labelAt - 3500, labelAt)), '라벨이 크게 보기 버튼 바로 왼쪽(8px)이 아니다');
  ok(/pointer-events-none/.test(labelBlock), '라벨이 지도 조작을 가로챈다');
  ok(/원래/.test(labelBlock) && /크게/.test(labelBlock), '라벨 문구(크게/원래)가 없다');
  const hintAt = map.indexOf('data-testid="map-immersive-hint"');
  ok(hintAt > 0 && hintAt < labelAt, '1회 힌트 칩과 라벨이 같은 자리의 either/or 가 아니다');
  const url = googleRouteUrl([
    { title: 'A', address: '오사카성', lat: 34.6873, lng: 135.5259 },
    { title: 'B', address: '도톤보리', lat: 34.6687, lng: 135.5013 },
  ]);
  ok(url.includes('google.com/maps/dir') && url.includes('api=1') && !url.includes('key='), '구글맵 동선 링크가 키 없는 dir 주소가 아니다');
  ok(directionsUrl({ title: 'A', lat: 1, lng: 2 }, { title: 'B', lat: 3, lng: 4 }).includes('google.com'), 'directionsUrl 회귀');
  return '국내 폴백 한 줄(고지+메타 헤더) · 해외 폴백 링크 별도 · 라벨 우측 12px@top 58 · 키 없는 dir';
});

/* ⑤ */
check("⑤ 게스트 백업 — 이 기기 백업 횟수를 세고 3번째에 '계정으로 옮겨 두기'", () => {
  const mem = code('src/lib/backupMemory.ts');
  ok(/COUNT_KEY = 'moaplan\.backup\.count'/.test(mem), '백업 횟수 저장 키가 없다');
  ok(/BACKUP_RECOMMEND_AT = 3/.test(mem), '권장 시점(3) 상수가 없다');
  ok(/export function markBackupSaved/.test(mem) && /readBackupCount/.test(mem), '횟수를 세는 함수가 없다');
  ok(BACKUP_RECOMMEND_AT === 3, '상수 값');
  /* 실제 저장소 동작 — 세 번 부르면 3이 되고 마지막 시각도 남는다. */
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  } as Storage;
  ok(readBackupCount() === 0, '처음 횟수가 0이 아니다');
  markBackupSaved();
  markBackupSaved();
  markBackupSaved();
  ok(readBackupCount() === 3, `세 번 저장 뒤 횟수 ${readBackupCount()}`);
  ok(Boolean(readLastBackupAt()), '마지막 백업 시각이 남지 않았다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-backup-count"/.test(sheet), '시트에 횟수 줄이 없다');
  ok(/backupCount >= BACKUP_RECOMMEND_AT/.test(sheet), '3번째 권장 분기가 없다');
  ok(/계정으로 옮겨 두면/.test(sheet), '계정으로 옮기라는 문구가 없다');
  const settings = code('src/components/SettingsScreen.tsx');
  ok(/backupCount === BACKUP_RECOMMEND_AT && user\.is_guest/.test(settings), '토스트가 게스트·3번째에만 나가지 않는다');
  ok(/readBackupCount/.test(settings), '설정 화면이 횟수를 읽지 않는다');
  /* 자동 이관은 여전히 없다 — 파일로 직접 옮기는 길만 안내한다. */
  ok(!/자동으로 옮|자동 이관 시작/.test(sheet + settings), '자동 이관을 약속하고 있다');
  return '횟수 0→3 · 시트·토스트 · 자동 이관 없음';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.64 검사 3종 등록', () => {
  const files = ['src/components/ProModal.tsx', 'src/components/plan/SplitTab.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/GuestSaveSheet.tsx', 'src/lib/backupMemory.ts', 'src/components/SettingsScreen.tsx'];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2364:unit', 'verify:v2364', 'v2364-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  ok(countNudgePlaces([{ id: '1', address: 'a' }, { id: '2', lat: 1, lng: 2 }, { id: '3', memo_pin: true, address: 'x' }] as never) === 2, '장소 세기 회귀');
  ok(guestNudgeReason(false, []) === null, '계정 사용자에게 게스트 안내가 뜬다');
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.64 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
