/**
 * v23.185 단위 검증 — 디자인·UI 개편 44탄 (무료·웹 범위 · 정기 회차).
 *   ① Q1(mapLinks) — googleRouteUrl: n=1·2·10·11·12·20 waypoints 수·포함 좌표 수·누락 조건 · 경유지 9개(최대 11곳) ·
 *      googleRouteCoverage · RouteMap 누락 안내(map-route-omitted) · 해외 알약 '하루 전체 구글맵' · aria/title Day 전체 ·
 *      1곳 '구글맵에서 열기' 유지 · 구간 칩 aria/title '이 구간'.
 *   ② 05b — 고정 CTA 경계 하드 컷: snapFooterBoundary(경계에 걸친 글줄을 줄 윗선에 맞춤) · onAccordionToggle 호출.
 *   ③ 03d 토스트 — '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원'(EN 포함 · 2곳).
 *   ④ 06a-me-top — 보관 안내 1줄(390) 문구 · 백업 불릿 3개 유지.
 *   ⑤ Q3(TravelBar·timezone·weather) — 03d 시차 상시 노출(plan-local-time-offset) · 16일 예보 안내 한 줄 ·
 *      offsetDiffLabel 서머타임 도시(뉴욕 1월 −14h / 7월 −13h · 파리 1월 −8h / 7월 −7h) · 16일 경계(오늘+15 있음 / +16 없음).
 *   ⑥ 버전 0.8.185 (v23.185) · SW moaplan-v23.185 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23176:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { GOOGLE_ROUTE_MAX_PLACES, GOOGLE_ROUTE_MAX_WAYPOINTS, googleRouteCoverage, googleRouteUrl } from '../src/lib/mapLinks';
import { offsetDiffLabel, offsetDiffMinutes } from '../src/lib/timezone';
import { forecastForDate, parseOpenMeteo } from '../src/lib/weather';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }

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
const pts = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ title: `장소 ${i + 1}`, address: '일본 오사카', lat: 34.6 + i * 0.01, lng: 135.5 + i * 0.01 }));

/* ① */
check('① Q1 — googleRouteUrl 경유지 9개(최대 11곳) · n=1·2·10·11·12·20 · 누락 조건(located > 11)', () => {
  ok(GOOGLE_ROUTE_MAX_PLACES === 11 && GOOGLE_ROUTE_MAX_WAYPOINTS === 9, `상수 ${GOOGLE_ROUTE_MAX_PLACES}/${GOOGLE_ROUTE_MAX_WAYPOINTS}`);
  const parse = (url: string | null) => {
    ok(url !== null, 'url null');
    const u = new URL(url as string);
    const wp = u.searchParams.get('waypoints');
    const origin = u.searchParams.get('origin');
    const dest = u.searchParams.get('destination');
    return { wp: wp ? wp.split('|') : [], origin, dest, url: url as string };
  };
  /* n=1: 도착지만 · waypoints 0 */
  const r1 = parse(googleRouteUrl(pts(1)));
  ok(r1.wp.length === 0 && r1.origin === null && r1.dest === '장소 1 일본 오사카', `n=1 waypoints=${r1.wp.length} origin=${r1.origin}`);
  /* n=2: 출발 + 도착 · waypoints 0 */
  const r2 = parse(googleRouteUrl(pts(2)));
  ok(r2.wp.length === 0 && r2.origin === '장소 1 일본 오사카' && r2.dest === '장소 2 일본 오사카', `n=2 waypoints=${r2.wp.length}`);
  /* n=10: 출발·도착 제외 8곳 전부 경유지 */
  const r10 = parse(googleRouteUrl(pts(10)));
  ok(r10.wp.length === 8, `n=10 waypoints=${r10.wp.length} (8 기대)`);
  ok(r10.wp[0].split(',').map((v) => Number(v).toFixed(2)).join(',') === '34.61,135.51' && r10.wp[7].split(',').map((v) => Number(v).toFixed(2)).join(',') === '34.68,135.58', `n=10 경유지 좌표 ${r10.wp[0]}..${r10.wp[7]}`);
  /* n=11: 경유지 9개(전부 포함) — v23.185 까지는 8개만 실려 10번째 장소가 빠졌다 */
  const r11 = parse(googleRouteUrl(pts(11)));
  ok(r11.wp.length === 9, `n=11 waypoints=${r11.wp.length} (9 기대)`);
  ok(r11.wp[8].split(',').map((v) => Number(v).toFixed(2)).join(',') === '34.69,135.59', `n=11 마지막 경유지 ${r11.wp[8]} (34.69,135.59 기대)`);
  ok(r11.origin === '장소 1 일본 오사카' && r11.dest === '장소 11 일본 오사카', 'n=11 출발·도착이 아니다');
  /* n=12: 경유지 9개 + 도착 = 11곳 포함, 1곳 누락 */
  const r12 = parse(googleRouteUrl(pts(12)));
  ok(r12.wp.length === 9, `n=12 waypoints=${r12.wp.length}`);
  ok(r12.wp[8].split(',').map((v) => Number(v).toFixed(2)).join(',') === '34.69,135.59' && r12.dest === '장소 12 일본 오사카', `n=12 포함 범위 ${r12.wp[8]} / ${r12.dest}`);
  ok(!r12.url.includes('34.7,135.6,') && !r12.url.includes('34.7%2C135.6'), 'n=12 에서 11번째(누락 대상) 좌표가 URL 에 섞였다');
  /* n=20: 11곳 포함(경유지 9) · 누락 9곳 */
  const r20 = parse(googleRouteUrl(pts(20)));
  ok(r20.wp.length === 9 && r20.dest === '장소 20 일본 오사카', `n=20 waypoints=${r20.wp.length} dest=${r20.dest}`);
  /* 포함 좌표 수 = 경유지 + 출발 + 도착 (중복 없는 좌표 개수) */
  const isCoord = (v: string | null) => { if (!v) return false; const parts = v.split(','); return parts.length === 2 && parts[0].trim() !== '' && parts[1].trim() !== '' && Number.isFinite(Number(parts[0])) && Number.isFinite(Number(parts[1])); };
  const included = (n: number) => {
    const p = parse(googleRouteUrl(pts(n)));
    return p.wp.length + (p.origin ? 1 : 0) + (p.dest ? 1 : 0);
  };
  ok(included(10) === 10 && included(11) === 11 && included(12) === 11 && included(20) === 11, `포함 좌표 수 10→${included(10)} 11→${included(11)} 12→${included(12)} 20→${included(20)}`);
  /* 좌표 없는 곳은 세지 않는다 */
  const mixed = [...pts(11), { title: '좌표 없음' }];
  ok(googleRouteUrl(mixed) !== null && googleRouteCoverage(mixed).total === 11 && googleRouteCoverage(mixed).omitted === 0, '좌표 없는 곳이 total 에 섞였다');
  /* coverage: 누락 조건은 located > 11 */
  const cov = (n: number) => googleRouteCoverage(pts(n));
  ok(cov(1).omitted === 0 && cov(11).omitted === 0 && cov(12).omitted === 1 && cov(20).omitted === 9, `omitted 1/11/12/20 → ${cov(1).omitted}/${cov(11).omitted}/${cov(12).omitted}/${cov(20).omitted}`);
  ok(cov(1).included === 1 && cov(2).included === 2 && cov(11).included === 11 && cov(12).included === 11 && cov(20).included === 11, 'included 값');
  ok(cov(1).waypoints === 0 && cov(2).waypoints === 0 && cov(10).waypoints === 8 && cov(11).waypoints === 9 && cov(12).waypoints === 9 && cov(20).waypoints === 9, 'waypoints 값');
  ok(googleRouteUrl([]) === null, '빈 목록은 null 이어야 한다');
  return 'n=1·2·10·11·12·20 waypoints 0/0/8/9/9/9 · 포함 좌표 1/2/10/11/11/11 · omitted 0/0/0/0/1/9';
});

/* ①-b RouteMap */
check("①-b RouteMap — 누락 안내(map-route-omitted) · 해외 알약 '하루 전체 구글맵' · Day 전체/이 구간 aria·title", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('googleRouteCoverage'), 'googleRouteCoverage 를 쓰지 않는다');
  ok(rm.includes('data-testid="map-route-omitted"'), '누락 안내 testid 가 없다');
  ok(rm.includes('좌표 있는 ${routeCoverage.total}곳 중 ${routeCoverage.included}곳만 구글맵에 연결 —'), '누락 안내 첫 줄(이음표 끝)이 다르다');
  ok(rm.includes('`${koList} 빠짐 · 그 구간은 구간 칩으로`'), '누락 안내 둘째 줄이 다르다');
  /* v23.185 ② — 두 줄을 빈칸으로 이은 문장은 이전과 같다(뜻 단위 줄나눔). */
  ok(rm.includes('places with coordinates linked to Google Maps —') && rm.includes("left out · use the leg chips for ${nums.length === 1 ? 'that leg' : 'those legs'}"), '영문 누락 안내가 없다');
  ok(rm.includes('routeCoverage.omitted > 0'), '누락 안내 조건이 없다');
  ok(rm.includes("overseas ? trText('하루 전체 구글맵', 'Whole day in Google Maps')"), "해외 알약 라벨이 '하루 전체 구글맵' 이 아니다");
  ok(rm.includes("singlePlace ? trText('구글맵에서 열기', 'Open in Google Maps')"), "1곳 '구글맵에서 열기' 가 사라졌다");
  ok(rm.includes('Day 전체(첫 장소 → 마지막, 경유지 포함) 구글맵 길찾기 열기'), 'Day 전체 aria-label 이 없다');
  ok(rm.includes('이 구간 추정 ${routeGapLabel'), '구간 칩 aria 에 이 구간 이 없다');
  ok(rm.includes('이 구간 · 실제 이동시간 아님'), '구간 칩 title 에 이 구간 이 없다');
  return "누락 안내 · '하루 전체 구글맵' · Day 전체/이 구간 aria";
});

/* ② */
check('② 05b — 고정 CTA 경계 하드 컷: snapFooterBoundary(경계에 걸친 글줄을 줄 윗선에 맞춤)', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes('function snapFooterBoundary('), 'snapFooterBoundary 함수가 없다');
  ok(pm.includes('rect.top < footTop - 1 && rect.bottom > footTop + 1'), '경계에 걸친 글줄 판정이 없다');
  ok(pm.includes('dlg.scrollTop = Math.max(0, dlg.scrollTop - shift)'), '줄 윗선 맞춤 스크롤 보정이 없다');
  ok(/if \(fromHint\) \{\s*snapFooterBoundary\(dlg\);/.test(pm), '힌트 펼침에서 snapFooterBoundary 를 부르지 않는다');
  ok(pm.includes("dlg.querySelector('div.sticky[class*=\"-bottom-5\"]')"), '고정 CTA 띠를 찾지 않는다');
  return 'snapFooterBoundary · 경계 걸침 판정 · 줄 윗선 보정';
});

/* ③ */
check("③ 03d 토스트 — '백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원'(EN 포함 · 2곳)", () => {
  const np = code('src/components/NewPlanSheet.tsx');
  ok((np.match(/백업 파일 저장은 마이 · 새 기기에서 백업 파일 복원/g) ?? []).length === 2, '새 토스트 문구가 두 경로에 없다');
  ok((np.match(/'Back up in My · restore the backup file on a new device'/g) ?? []).length === 2, '영문 토스트 문구가 두 경로에 없다');
  ok(!np.includes('다른 기기에서도 이어져요'), '옛 자동 동기화 오해 문구가 남았다');
  ok((np.match(/placement: 'top', hint: false/g) ?? []).length >= 4, '상단 알약 옵션이 두 경로에 없다');
  return '토스트 2곳 · 수동 복원 절차 명시';
});

/* ④ */
check('④ 06a-me-top — 보관 안내 한 줄(390) · 백업 불릿 3개 유지', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("'보관: 앱 삭제 전까지 · 백업: 파일 관리자 › 다운로드'"), '보관 안내 1줄 문구가 다르다');
  ok(!ss.includes('보관 기간: 앱을 지우기 전까지'), '옛 2줄 접힘 문구가 남았다');
  ok(ss.includes("'지우기: 브라우저 설정 › 사이트 데이터 삭제'"), '지우기 줄이 바뀌었다');
  ok(ss.includes('복원 전에 저장한 파일로 바로 시험해 볼 수 있어요') && ss.includes('복원해도 지금 일정은 그대로 남아요') && ss.includes('파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요'), '백업 불릿 3개');
  ok(ss.includes('pb-[calc(env(safe-area-inset-bottom,0px)+104px)]'), '마이 하단 여백 104px 가 아니다');
  return '보관 1줄 · 불릿 3개 · pb 104';
});

/* ⑤ */
check('⑤ Q3 — 03d 시차 상시 노출 · 16일 예보 안내 한 줄 · 서머타임 시차 · 16일 경계', () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('data-testid="plan-local-time-offset"'), '시차 노출 testid 가 없다');
  ok(tb.includes('· {offsetDiffLabel(planTz, getLang(), clock)}'), '시차(offsetDiffLabel) 노출이 없다');
  ok(tb.includes('data-testid="travelbar-forecast-range-note"'), '예보 범위 안내 testid 가 없다');
  ok(tb.includes("'여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요'"), '예보 범위 안내 문구가 다르다');
  ok(tb.includes("'Trip-day forecasts open 16 days before departure — showing current weather for now'"), '영문 예보 범위 안내가 없다');
  ok(/\{outOfForecastNote && \(\s*<p/.test(tb), '예보 범위 안내 조건이 outOfForecastNote 가 아니다');
  /* 05h 슬림 띠에는 시차를 넣지 않는다(한 줄 유지) — compact 블록 안 plan-local-time-offset 0 */
  const compactPart = tb.slice(tb.indexOf('data-compact="1"'));
  ok(!compactPart.includes('plan-local-time-offset'), '슬림 띠(05h)에 시차가 들어갔다');
  ok(compactPart.includes('aria-label={`${tr(\'현지\', \'local\')} ${localTimeHHMM(planTz, clock)}`}'), '05h 시각 aria 가 사라졌다');
  /* 서머타임 도시 — 시차 라벨 */
  const jan = new Date('2027-01-15T12:00:00Z');
  const jul = new Date('2027-07-15T12:00:00Z');
  ok(offsetDiffMinutes('America/New_York', 'Asia/Seoul', jan) === -14 * 60, `뉴욕 1월 ${offsetDiffMinutes('America/New_York', 'Asia/Seoul', jan)}분`);
  ok(offsetDiffMinutes('America/New_York', 'Asia/Seoul', jul) === -13 * 60, `뉴욕 7월 ${offsetDiffMinutes('America/New_York', 'Asia/Seoul', jul)}분`);
  ok(offsetDiffMinutes('Europe/Paris', 'Asia/Seoul', jan) === -8 * 60, `파리 1월 ${offsetDiffMinutes('Europe/Paris', 'Asia/Seoul', jan)}분`);
  ok(offsetDiffMinutes('Europe/Paris', 'Asia/Seoul', jul) === -7 * 60, `파리 7월 ${offsetDiffMinutes('Europe/Paris', 'Asia/Seoul', jul)}분`);
  ok(offsetDiffLabel('America/New_York', 'ko', jan) === '한국보다 14시간 느림', `뉴욕 1월 라벨 ${offsetDiffLabel('America/New_York', 'ko', jan)}`);
  ok(offsetDiffLabel('America/New_York', 'ko', jul) === '한국보다 13시간 느림', `뉴욕 7월 라벨 ${offsetDiffLabel('America/New_York', 'ko', jul)}`);
  ok(offsetDiffLabel('America/New_York', 'en', jul) === '13h behind Korea', `뉴욕 7월 영문 ${offsetDiffLabel('America/New_York', 'en', jul)}`);
  ok(offsetDiffLabel('Asia/Tokyo', 'ko', jan) === '한국과 같은 시간', `도쿄 ${offsetDiffLabel('Asia/Tokyo', 'ko', jan)}`);
  /* 16일 경계 — 오늘부터 16일치(오늘 + 15일)가 예보 있고 + 16일은 예보 밖 */
  const days = Array.from({ length: 16 }, (_, i) => {
    const d = new Date(Date.UTC(2027, 0, 1 + i));
    return d.toISOString().slice(0, 10);
  });
  const info = parseOpenMeteo(
    {
      current: { temperature_2m: 4.2, weather_code: 3, is_day: 1 },
      daily: {
        time: days,
        weather_code: days.map(() => 3),
        temperature_2m_max: days.map(() => 8),
        temperature_2m_min: days.map(() => 1),
        precipitation_probability_max: days.map(() => 10),
      },
    },
    '오사카',
  );
  ok(Boolean(info) && info!.days.length === 16, `일수 ${info?.days.length}`);
  ok(forecastForDate(info, days[0]) !== null, '오늘(+0) 예보 없음');
  ok(forecastForDate(info, days[15]) !== null, '+15일 예보 없음');
  ok(forecastForDate(info, '2027-01-17') === null, '+16일(2027-01-17)이 예보 안에 들어왔다');
  ok(forecastForDate(info, '2027-02-01') === null, '+31일이 예보 안에 들어왔다');
  return '시차 노출 · 예보 안내 · 뉴욕 14h/13h · 파리 8h/7h · 16일 경계 OK/+15 있음/+16 null';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.185 (v23.185) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.185' && pkg.version === '0.8.185', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23176:unit'] === 'string', 'verify:v23176:unit 미등록');
  ok(typeof scripts['verify:v23176'] === 'string', 'verify:v23176 미등록');
  ok(typeof scripts['v23176-live-shots'] === 'string', 'v23176-live-shots 미등록');
  ok(typeof scripts['verify:v23175:unit'] === 'string' && typeof scripts['verify:v23175'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23176 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.185 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
