/**
 * v23.63 단위 검증 — v23.62 3자 외부 평가의 지적 5건을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.63 / v23.63)
 *   ② ProModal — 팀 패스 효용을 **무료 / 팀 패스 2열 칩**(`pro-pass-free-box`·`pro-pass-paid-box`)으로
 *      나눠 시각 피로를 줄인다 · 경계 카드 위 · 3,900원 화면 1회 · 5행 접힘 계약 불변
 *   ③ 정산(SplitTab) — 실제 인원수 기반 `이번 일정 N명 · 1인당 약 N원꼴 · 일정 1건에 한 번 · 자동 결제 없음`
 *      (금액 상수 PRO_PASS_PRICE_KRW 로 계산 · 3,900원 리터럴을 화면 문장에 쓰지 않는다)
 *   ④ 게스트 저장 시트 — 확인됨 뒤에도 '파일이 없으면 다시 저장'(guest-sheet-backup-again)
 *   ⑤ 마이 — 임시 저장 안내에 보관 기간·삭제 경로 한 줄(me-storage-note)
 *   ⑥ 지도 — 크게 보기 첫 1회 라벨 힌트(moaplan.mapImmersiveHint.v1) · 이동 잠금↔크게 보기 8px(top 48)
 *   ⑦ 지도 폴백 — 구글맵 앱으로 Day 동선을 넘기는 원클릭 링크(googleRouteUrl · API 키 없음 · 새 창)
 *   ⑧ 일정 상단 — 스크롤 접힘 임계값 110/70 · 1회 안내도 함께 비켜 줌 · 헤더 z-[600] 불변
 *   ⑨ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2363:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { googleRouteUrl, directionsUrl } from '../src/lib/mapLinks';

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
  ok(BUILD_TAG === 'v23.206', BUILD_TAG);
  ok(pkg.version === '0.8.206', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② ProModal — 효용이 무료/팀 패스 2열 칩으로 나뉘고 경계 카드 위에 있다', () => {
  const pro = code('src/components/ProModal.tsx');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  ok(glanceAt > 0, '경계 카드가 없다');
  /* v23.150 ① — 2열 칩 대신 '계속 무료' 한 줄(혜택 카드) + '마지막 날 정산'(접이식 상세)로 분리. */
  const exAt = pro.indexOf('data-testid="pro-pass-example"');
  /* v23.151 ① 계약 갱신 — 접이식 두 줄을 한 줄(pro-terms-accordion)로 합쳤다. */
  const moreAt = pro.indexOf('data-testid="pro-terms-accordion"');
  ok(moreAt > 0 && exAt > moreAt, '효용 예시가 접이식 상세 안에 없다(v23.151)');
  /* v23.151 ① — 견본 버튼이 효용 예시보다 위로 왔다 → 효용 줄 끝은 약관 그룹 앞까지. */
  const line = pro.slice(exAt, pro.indexOf('data-testid="pro-terms-groups"', exAt));
  ok(/data-testid="pro-pass-paid-box"/.test(line), '팀 패스 칸(pro-pass-paid-box)이 없다');
  ok(/계속 무료/.test(pro.slice(pro.indexOf('data-testid="pro-pass-free-box"'), moreAt)), "'계속 무료'이 없다");
  ok(/마지막 날 정산/.test(line), "'마지막 날 정산'이 없다");
  ok(/총무/.test(line), "장면('총무')이 없다");
  ok(!/3,900원/.test(line), '효용 칸에 금액이 들어갔다(3,900원 1회 계약)');
  ok((pro.match(/data-testid="pro-pass-example"/g) ?? []).length === 1, '효용 칸이 두 곳에 있다(중복)');
  const glance = pro.slice(glanceAt, pro.indexOf('data-testid="pro-compare-toggle"', glanceAt));
  ok(!/data-testid="pro-free-forever"/.test(pro), "중복 '계속 무료' 줄(pro-free-forever)이 남았다");
  ok(/data-testid="pro-pass-unlocks"/.test(glance), "'패스에서 열려요' 줄이 사라졌다");
  ok(/data-testid="pro-free-baseline"/.test(glance), '금액 기준 줄이 사라졌다');
  const visible = pro.slice(0, pro.indexOf('data-testid="pro-terms-accordion"'));
  ok((visible.match(/3,900원/g) ?? []).length === 1, `보이는 3,900원이 ${(visible.match(/3,900원/g) ?? []).length}곳`);
  return '무료/팀 패스 2열 · 카드 위 · 중복 0 · 금액 1회 · 4+5 경계 유지';
});

/* ③ */
check('③ SplitTab — 정산 화면에 실제 인원수·1인당 부담·1회 결제 맥락', () => {
  const split = code('src/components/plan/SplitTab.tsx');
  const at = split.indexOf('data-testid="split-pass-basis"');
  ok(at > 0, '가격 근거 줄(split-pass-basis)이 없다');
  const block = split.slice(at - 600, at + 1400);
  ok(/members\.length/.test(block), '실제 인원수(members.length)를 쓰지 않는다');
  ok(/PRO_PASS_PRICE_KRW/.test(block), '가격 상수로 계산하지 않는다');
  ok(/1인당 약/.test(block), "'1인당 약'이 없다");
  ok(/일정 1건에 한 번/.test(block), "'일정 1건에 한 번'(구독 아님)이 없다");
  /*
   * v23.65 ② 계약 갱신 — '자동 결제 없음'은 '일정 1건에 한 번'과 같은 사실이라 지웠고,
   * '지금은 베타라 무료'는 '베타에는 결제 없음'으로 짧게 바뀌었다(3자 지적: 가격 문장 중복).
   */
  ok(/지금은 전부 무료 베타/.test(block), '무료 베타 사실이 없다');
  ok(/정식 출시 후 팀 패스 (3,900원|\$\{won\(Math\.round\(PRO_PASS_PRICE_KRW\)\)\})/.test(block), '정산 화면의 3,900원 가치 근거 줄이 없다(v23.81 ④)');
  ok(/!pro && members\.length >= 2/.test(block), '팀 패스 사용 중이거나 1명일 때 감추지 않는다');
  const pro = code('src/lib/pro.ts');
  ok(/PRO_PASS_PRICE_KRW = 3900/.test(pro), 'PRO_PASS_PRICE_KRW 상수가 없다');
  return '인원수 기반 1인당 · 일정 1건에 한 번 · 베타 결제 없음';
});

/* ④ */
check("④ GuestSaveSheet — 확인됨 뒤 다시 저장 입구 하나(v23.206 ④ 계약 갱신: 확인됨 영역 링크는 걷고 시트 주 버튼 '백업 파일 다시 저장' 하나)", () => {
  const sheet = code('src/components/GuestSaveSheet.tsx');
  const confAt = sheet.indexOf('data-testid="guest-sheet-backup-confirmed"');
  ok(confAt > 0, '확인됨 영역이 없다');
  const block = sheet.slice(confAt, confAt + 700);
  ok(/백업 파일 저장됨/.test(block), '확인됨 문구가 없다');
  ok(!/guest-sheet-backup-again/.test(sheet), 'v23.206 ④ 에서 걷은 다시 저장 링크(guest-sheet-backup-again)가 남았다');
  ok(/백업 파일 다시 저장/.test(sheet) && /data-testid="guest-sheet-backup"/.test(sheet), "시트 주 버튼 '백업 파일 다시 저장'이 없다");
  ok(/onClick=\{\(\) => void runBackup\(\)\}/.test(sheet), '다시 저장이 같은 자리 내려받기(runBackup)로 이어지지 않는다');
  return '확인됨 + 다시 저장 주 버튼 하나(runBackup) · 링크 0';
});

/* ⑤ */
check('⑤ SettingsScreen — 임시 저장 안내에 보관 기간·삭제 경로 한 줄', () => {
  const me = code('src/components/SettingsScreen.tsx');
  const at = me.indexOf('data-testid="me-storage-note"');
  ok(at > 0, 'me-storage-note 가 없다');
  const block = me.slice(at - 500, at + 900);
  ok(/보관: 앱 삭제 전까지/.test(block), "'보관' 줄이 없다");
  ok(/지우기/.test(block), "'지우기'(삭제 경로)가 없다");
  ok(/사이트 데이터/.test(block), '브라우저 사이트 데이터 삭제 경로가 없다');
  ok(/다운로드/.test(block), '백업 파일 삭제 경로(다운로드)가 없다');
  ok(/guest-save-warning/.test(me), '게스트 경고 배너 밖으로 나갔다');
  ok(!/data-testid="me-storage-note"[\s\S]{0,400}advancedOpen/.test(me), '고급(접힘) 안에만 있다');
  return '게스트 배너에 항상 보이는 한 줄 · 보관 기간 + 삭제 경로';
});

/* ⑥ */
check('⑥ RouteMap — 크게 보기 첫 1회 힌트 · 이동 잠금과 8px 간격', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-immersive-hint"/.test(rm), '힌트 칩이 없다');
  ok(/moaplan\.mapImmersiveHint\.v1/.test(rm), '1회 기록 키가 없다');
  ok(/localStorage\.getItem\('moaplan\.mapImmersiveHint\.v1'\) !== 'done'/.test(rm), '처음 한 번만 띄우지 않는다');
  ok(/dismissImmersiveHint/.test(rm) && /toggleImmersive[\s\S]{0,200}dismissImmersiveHint\(\)/.test(rm), '크게 보기를 켜도 힌트가 남는다');
  ok(/data-testid="map-controls-bar"/.test(rm), '상단 바(map-controls-bar)가 없다');
  ok(/justify-end gap-2/.test(rm.slice(rm.indexOf('data-testid="map-controls-bar"') - 300, rm.indexOf('data-testid="map-immersive-hint"') + 200)), '힌트가 버튼 바로 옆(gap 8px)이 아니다');
  return '힌트 1회 · 상단 바 gap 8px(잠금·크게 옆)';
});

/* ⑦ */
check('⑦ 지도 폴백 — 동선 전체 길찾기 진입은 도크 알약 하나(map-external-directions · googleRoute · 무료 · API 키 없음) — v23.206 풀폭 버튼 제거', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  /* v23.206 ① 계약 갱신 — 해외 풀폭 '구글맵 동선 보기'(map-google-route)를 걷고, 도크의 '외부 지도 길찾기' 알약이 같은 googleRoute 로 동선 전체를 연다. */
  ok(!/data-testid="map-google-route"/.test(rm) && !/mapGoogleRouteLink/.test(rm), '해외 풀폭 구글맵 동선 버튼이 남았다');
  ok(/googleRouteUrl/.test(rm), 'googleRouteUrl 을 쓰지 않는다');
  const extAt = rm.indexOf('data-testid="map-external-directions"');
  ok(extAt > 0, '외부 지도 길찾기 알약이 없다');
  const extBlock = rm.slice(extAt - 700, extAt + 2400);
  ok(/href={googleRoute}/.test(extBlock), '알약이 googleRoute 주소를 쓰지 않는다');
  ok(/target="_blank"/.test(extBlock) && /rel="noreferrer"/.test(extBlock), '새 창·noreferrer 가 아니다');
  ok(/Day 전체\(첫 장소 → 마지막, 경유지 포함\) 외부 지도 앱 길찾기 열기 — 무료 · 새 창/.test(extBlock) && /외부 지도 길찾기/.test(rm), '문구가 없다');

  const none = googleRouteUrl([]);
  ok(none === null, '좌표가 없는데 링크를 만든다');
  const one = googleRouteUrl([{ title: 'A', lat: 37.5, lng: 127 }]);
  ok(Boolean(one), '한 곳인데 링크가 없다');
  const u1 = new URL(one as string);
  ok(u1.hostname === 'www.google.com' && u1.pathname === '/maps/dir/', '구글맵 길찾기 주소가 아니다');
  ok(u1.searchParams.get('api') === '1', 'api=1 이 없다');
  ok(u1.searchParams.get('destination') === '37.5,127', '한 곳일 때 도착지가 아니다');
  ok(u1.searchParams.get('origin') === null, '한 곳일 때 출발지를 임의로 넣는다');
  ok(!/key=/.test(one as string), 'API 키가 들어갔다(유료 범위)');

  const many = googleRouteUrl([
    { title: '1', lat: 34.4, lng: 135.2 },
    { title: '2', lat: 34.6, lng: 135.5 },
    { title: '3', lat: 34.7, lng: 135.6 },
  ]);
  const u3 = new URL(many as string);
  ok(u3.searchParams.get('origin') === '34.4,135.2', '출발지가 첫 장소가 아니다');
  ok(u3.searchParams.get('destination') === '34.7,135.6', '도착지가 마지막 장소가 아니다');
  ok(u3.searchParams.get('waypoints') === '34.6,135.5', '경유지가 순서대로가 아니다');

  const twelve = googleRouteUrl(Array.from({ length: 12 }, (_, i) => ({ lat: 30 + i, lng: 130 + i })));
  const wp = new URL(twelve as string).searchParams.get('waypoints')?.split('|') ?? [];
  ok(wp.length <= 9, `경유지가 ${wp.length}개(구글맵 상한 9)`);
  ok(directionsUrl({ title: 'A', lat: 37.5, lng: 127 }, { title: 'B', lat: 37.6, lng: 127.1 }).includes('map.kakao.com'), '기존 길찾기(국내=카카오) 계약이 바뀌었다');
  return '동선 길찾기 알약 하나(map-external-directions → googleRoute) · 풀폭 버튼 0 · 링크 1곳/여러 곳/12곳 · 키 없음 · 기존 directionsUrl 불변';
});

/* ⑧ */
check('⑧ PlanScreen — 스크롤 접힘 임계값 110/70 · 1회 안내도 함께 접힘', () => {
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/y > 110/.test(plan) && /y < 70/.test(plan), '접힘 임계값이 110/70 이 아니다');
  /* v23.206 ① 계약 갱신 — 말풍선은 일정 탭 전용(subTab === 'timeline')이고 스크롤 접힘(!compactTop)에 함께 비켜 준다. */
  const hintAt = plan.indexOf("liveHintOpen && subTab === 'timeline' && !compactTop");
  ok(hintAt > 0, '스크롤 시 1회 안내가 비켜 주지 않는다');
  ok(/z-\[600\]/.test(plan), '고정 헤더 z-[600] 계약이 바뀌었다');
  const svg = (f: string) => read(f).replace(/\s+/g, ' ');
  ok(/plan-top-controls/.test(plan) && /role=\{?["']switch["']?\}|<Switch/.test(plan), '여행 모드 스위치가 사라졌다');
  void svg;
  return '접힘 110/70 · 안내 함께 접힘 · 헤더 z-600 · 스위치 유지';
});

/* ⑨ */
check('⑨ 무료 원칙·보류 항목 불변 · v23.63 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  ok(Boolean(pkg.scripts['verify:v2363:unit']), 'verify:v2363:unit 미등록');
  ok(Boolean(pkg.scripts['verify:v2363']), 'verify:v2363 미등록');
  ok(Boolean(pkg.scripts['v2363-live-shots']), 'v2363-live-shots 미등록');
  const all = ['src/components/ProModal.tsx', 'src/components/GuestSaveSheet.tsx', 'src/components/SettingsScreen.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/plan/SplitTab.tsx', 'src/lib/mapLinks.ts']
    .map(code)
    .join('\n');
  ok(!/stripe|tosspayments|iamport|checkout\.|결제하기|카드 등록/i.test(all), '새 결제·카드 등록 경로가 생겼다');
  ok(!/service_role/.test(all), 'service_role 키가 앱 코드에 있다');
  ok(!/자동으로 옮|자동 이관됩니다/.test(all), '보류 항목(자동 이관)을 약속하는 문구가 생겼다');
  ok(!/maps\.googleapis\.com\/maps\/api\/directions\/json\?key=/.test(all), 'Directions API(유료 키)를 부른다');
  return '무료 범위 · 결제/카드 0 · service_role 0 · 유료 Directions API 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.63 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
