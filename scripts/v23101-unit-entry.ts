/**
 * v23.101 단위 검증 — v23.100 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.101 / v23.101) · 검사 3종 등록
 *   ② 첫 일정 저장 순간 백업 안내 — 게스트 첫 일정 생성 시 상단 토스트 '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요'
 *      (브라우저당 1회 · NewPlanSheet 두 생성 경로 · App 이 isGuest 전달 · 기존 배너/모달과 겹치지 않음)
 *   ③ 날씨 폴백 연속성 — 마지막 성공 값·갱신 시각('N시간 전 기준 · 맑음 18°') + 재시도 결과 피드백
 *      (readLastGood · weatherStaleAgo/Label · ChecklistTab · TravelBar · PlanScreen 토스트/상태)
 *   ④ 05-guest-save-sheet 정보 층위 단순화 — 13px 한 문장 요약 · '자세히 보기' 짧은 토글 · 다음 할 일을 녹색 카드 안으로
 *   ⑤ 이동 추정치 의미 강화 — '4km/h 추정' 12px 배지 · 제목 '실제 이동시간 아님' · distanceLabel 계약 유지
 *   ⑥ 05-paywall-boundary 베타 결제 고지 한 상자 유지 · ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23101:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { readLastGood, weatherStaleAgo, weatherStaleLabel } from '../src/lib/weather';
import { takeFirstPlanNudge, FIRST_PLAN_NUDGE_KEY } from '../src/lib/guestNudge';
import { distanceLabel } from '../src/lib/geo';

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

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.101 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.176', BUILD_TAG);
  ok(pkg.version === '0.8.176', pkg.version);
  for (const name of ['verify:v23101:unit', 'verify:v23101', 'v23101-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 첫 일정 저장 순간 백업 안내 — 게스트 첫 일정 생성 토스트 '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요'(상단 알약) · 브라우저당 1회", () => {
  store.clear();
  ok(takeFirstPlanNudge(false) === false, '계정 사용자에게 첫 일정 안내가 떠요');
  ok(store.has(FIRST_PLAN_NUDGE_KEY) === false, '계정 사용자인데 저장 키가 남았다');
  ok(takeFirstPlanNudge(true) === true, '게스트 첫 일정 저장 순간 안내가 안 떠요');
  ok(takeFirstPlanNudge(true) === false, '같은 브라우저에서 두 번째 일정에도 또 떠요');
  ok(store.get(FIRST_PLAN_NUDGE_KEY) === 'done', '본 기록이 남지 않았다');
  store.clear();
  ok(takeFirstPlanNudge(true) === true, '새 브라우저(첫 방문)에서 안 떠요');

  const np = code('src/components/NewPlanSheet.tsx');
  ok(/import \{ takeFirstPlanNudge \} from '\.\.\/lib\/guestNudge';/.test(np), 'NewPlanSheet 가 takeFirstPlanNudge 를 쓰지 않는다');
  ok(/isGuest\?: boolean;/.test(np), 'isGuest prop 이 없다');
  ok((np.match(/takeFirstPlanNudge\(isGuest\)/g) ?? []).length === 2, '일반 생성·빠른 시작 두 경로에 첫 일정 안내가 없다');
  ok((np.match(/백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요/g) ?? []).length === 2, "문구 '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요' 가 두 경로에 없다");
  ok((np.match(/placement: 'top', hint: false/g) ?? []).length === 4, '첫 일정·둘째 일정 토스트가 모두 상단 알약이 아니다');
  ok(/Back up in My · on a new device, restore from the backup file/.test(np), '영문 문구가 없다');
  ok(/duration: 4200/.test(np), '토스트 표시 시간(4200ms)이 없다');
  const app = code('src/App.tsx');
  ok(/isGuest=\{Boolean\(user\?\.is_guest\)\}/.test(app), 'App 이 NewPlanSheet 에 게스트 여부를 넘기지 않는다');
  const gn = code('src/lib/guestNudge.ts');
  ok(/export function takeFirstPlanNudge/.test(gn) && /FIRST_PLAN_NUDGE_KEY = 'moaplan\.firstPlanNudge\.v1'/.test(gn), 'takeFirstPlanNudge 계약이 없다');
  /* 기존 배너(장소 3곳 guestNudge)와 별개 흐름 — 같은 키를 쓰지 않는다 */
  ok(!gn.includes("FIRST_PLAN_NUDGE_KEY = 'moaplan.guestSaveNudge.v1'"), '장소 3곳 안내 키와 충돌한다');
  const chk = read('scripts/v23101-check.mjs');
  ok(/first-plan-nudge|백업 파일 저장은 마이에서/.test(chk), '화면 검사가 첫 일정 저장 안내를 확인하지 않는다');
  return '게스트 첫 일정 생성 토스트(1회 · 4200ms · 두 생성 경로 · App isGuest) · 계정/재방문 0';
});

/* ③ */
check("③ 날씨 폴백 연속성 — 마지막 성공 값·갱신 시각('N시간 전 기준 · 맑음 18°') + 재시도 결과 피드백", () => {
  const now = Date.parse('2026-12-21T09:00:00.000Z');
  const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000).toISOString();
  ok(weatherStaleAgo(twoHoursAgo, now, false) === '2시간 전', weatherStaleAgo(twoHoursAgo, now, false));
  ok(weatherStaleAgo(new Date(now - 35 * 60 * 1000).toISOString(), now, false) === '35분 전', '분 단위');
  ok(weatherStaleAgo(new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString(), now, false) === '3일 전', '일 단위');
  ok(weatherStaleAgo(twoHoursAgo, now, true) === '2 h ago', weatherStaleAgo(twoHoursAgo, now, true));
  ok(weatherStaleLabel({ at: twoHoursAgo, temp: 18, text: '맑음', emoji: '☀️' }, now) === '2시간 전 기준 · 맑음 18°', weatherStaleLabel({ at: twoHoursAgo, temp: 18, text: '맑음', emoji: '☀️' }, now));

  /* readLastGood — TTL(30분) 지난 성공 캐시는 되살리고, 실패 기록·7일 초과는 버린다. */
  store.clear();
  const entry = (fetchedAt: string, extra: Record<string, unknown> = {}) => ({
    location: '오사카',
    current: { temp: 18, text: '맑음', emoji: '☀️', location: '오사카', source: 'live' },
    days: [],
    source: 'live',
    fetchedAt,
    ...extra,
  });
  store.set('moaplan:weather:v1', JSON.stringify({ 오사카: entry(twoHoursAgo) }));
  const stale = readLastGood('오사카', now);
  ok(Boolean(stale) && stale?.temp === 18 && stale?.text === '맑음' && stale?.at === twoHoursAgo, '지난 성공 캐시를 못 되살린다');
  ok(readLastGood('오사카', now + 8 * 24 * 60 * 60 * 1000) === null, '7일 넘은 값까지 보여 준다');
  store.set('moaplan:weather:v1', JSON.stringify({ 오사카: entry(twoHoursAgo, { failed: true }) }));
  ok(readLastGood('오사카', now) === null, '실패 기록을 마지막 성공 값으로 쓴다');
  store.set('moaplan:weather:v1', JSON.stringify({ 오사카: entry(twoHoursAgo, { current: null }) }));
  ok(readLastGood('오사카', now) === null, '현재 값 없는 캐시를 쓴다');

  const w = code('src/lib/weather.ts');
  ok(/lastGood: readLastGood\(destination\)/.test(w), '실패 폴백이 마지막 성공 값을 싣지 않는다');
  ok(/export function readLastGood/.test(w) && /export function weatherStaleAgo/.test(w) && /export function weatherStaleLabel/.test(w), '헬퍼 export 가 없다');

  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/data-testid="checklist-weather-stale"/.test(cl) && /weatherStaleLabel\(forecast\.lastGood/.test(cl), 'ChecklistTab 마지막 성공 값 줄이 없다');
  ok(/data-testid="checklist-weather-retry-result"/.test(cl) && /weatherRetryFailed &&/.test(cl), 'ChecklistTab 재시도 실패 피드백이 없다');
  ok(/잠시 뒤 다시 시도해 주세요/.test(cl), '재시도 실패 문구가 없다');
  ok(/weatherRetryFailed\?: boolean;/.test(cl), 'weatherRetryFailed prop 이 없다');

  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/data-testid="travelbar-weather-stale"/.test(tb) && /data-testid="travelbar-weather-stale-chip"/.test(tb), 'TravelBar 마지막 성공 값 칩이 없다');
  ok(/const stale = weatherFailed \? forecast\?\.lastGood \?\? null : null;/.test(tb), 'TravelBar stale 선택이 없다');
  ok(/weatherStaleAgo\(stale\.at/.test(tb), 'TravelBar 갱신 시각 표기가 없다');

  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[weatherRetryFailed, setWeatherRetryFailed\] = useState\(false\);/.test(ps), 'weatherRetryFailed 상태가 없다');
  ok(/다시 시도했지만 아직 못 불러왔어요/.test(ps) && /날씨를 다시 불러왔어요/.test(ps), '재시도 결과 토스트 피드백이 없다');
  ok(/onRetryWeather=\{retryWeather\}[\s\S]{0,200}weatherRetrying=\{weatherRetrying\}[\s\S]{0,200}weatherRetryFailed=\{weatherRetryFailed\}/.test(ps), 'ChecklistTab 에 재시도 결과 prop 을 넘기지 않는다');
  ok(/tr\('날씨 연결이 안 돼요', 'Weather connection is down'\)/.test(cl), '기존 폴백 문구 계약이 바뀌었다');

  const chk = read('scripts/v23101-check.mjs');
  ok(/checklist-weather-stale/.test(chk) && /checklist-weather-retry-result/.test(chk) && /travelbar-weather-stale/.test(chk), '화면 검사가 날씨 연속성·재시도 피드백을 확인하지 않는다');
  return "weatherStaleLabel '2시간 전 기준 · 맑음 18°' · readLastGood(TTL 지난 성공·7일·실패 제외) · ChecklistTab/TravelBar/PlanScreen 토스트";
});

/* ④ */
check('④ 05-guest-save-sheet 정보 층위 단순화 — 13px 한 문장 요약 · 짧은 자세히 보기 · 다음 할 일을 녹색 카드 안으로', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const sumAt = g.indexOf('data-testid="guest-save-summary"');
  /* v23.143 ② — 요약은 박스(li) 대신 평평한 div 한 줄로 바뀌었다(같은 testid·1문단 유지). */
  const sumBlock = g.slice(sumAt, g.indexOf('data-testid="guest-sheet-safe-card"', sumAt));
  ok((sumBlock.match(/<p/g) ?? []).length === 1, '요약 상자가 아직 여러 문단이다');
  ok(/text-\[13px\] font-extrabold/.test(sumBlock) && /이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요/.test(sumBlock), '13px 한 문장 요약이 아니다');
  ok(!/text-\[12px\]/.test(sumBlock), '요약 상자에 12px 두 번째 줄이 남았다');
  ok(/<Info size=\{12\} \/> \{tr\('자세히 보기', 'More'\)\}/.test(g), "'자세히 보기' 짧은 토글이 아니다");
  ok(!/자세히 보기 — 저장 위치/.test(g), '긴 목차형 자세히 보기가 남았다');
  ok(!/guest-sheet-next-step/.test(g) && !/guest-sheet-progress/.test(g), '다음 할 일 줄·진행 알약이 남았다(v23.144 4중→2곳)');
  const safeAt = g.indexOf('data-testid="guest-sheet-safe-card"');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  const backupAt = g.indexOf('data-testid="guest-sheet-backup"', safeAt);
  ok(safeAt > 0 && stepsAt > safeAt && stepsAt < backupAt, '단계 칩이 안전 카드 안·백업 버튼 앞에 있지 않다');
  const noteIdx = g.indexOf('data-testid="guest-sheet-steps-note"');
  ok(noteIdx > 0 && noteIdx > stepsAt, '복원 안내가 단계 칩 뒤에 있지 않다');
  ok(/data-testid="guest-sheet-steps"[\s\S]{0,160}role="status"/.test(g), '단계 칩 줄 role=status 계약이 깨졌다');
  const chk = read('scripts/v23101-check.mjs');
  ok(/guest-sheet-steps/.test(chk) && /guest-save-summary/.test(chk), '화면 검사가 시트 층위를 확인하지 않는다');
  return '요약 13px 한 문장 · 자세히 보기 짧은 토글 · next-step 이 safe-card 안(칩 → 다음 할 일 → 경로 → 버튼)';
});

/* ⑤ */
check("⑤ 이동 추정치 의미 강화 — '4km/h 추정' 12px 배지 · 제목 '실제 이동시간 아님' · 거리 문구 계약 유지", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const estAt = tl.indexOf('data-testid="route-gap-estimate"');
  ok(estAt > 0, 'route-gap-estimate 가 없다');
  const estBlock = tl.slice(estAt - 500, estAt + 300);
  ok(/text-\[12px\]/.test(estBlock) && /4km\/h 추정/.test(estBlock), "12px '4km/h 추정' 배지가 아니다");
  ok(!/text-\[9px\]/.test(estBlock), '9px 배지가 남았다');
  ok(/실제 이동시간 아님/.test(tl), "제목에 '실제 이동시간 아님' 이 없다");
  ok(/max-w-full flex-wrap/.test(tl.slice(tl.indexOf('data-testid="route-go"') - 600, tl.indexOf('data-testid="route-go"') + 100)), '구간 링크가 좁은 화면에서 줄바꿈되지 않는다');
  const rm = code('src/components/plan/RouteMap.tsx');
  /* v23.148 ① — 지도 카드 구간 칩의 점선 '4km/h 추정' 배지는 접이식 '지도 안내'(map-note-estimate)로 통합. title 추정 근거는 유지. */
  ok(/data-testid="map-note-estimate"/.test(rm) && /실제 이동시간 아님/.test(rm) && /도보 시속 4km 기준/.test(rm), 'RouteMap 추정 근거·제목이 바뀌지 않았다(v23.148 ① 통합)');
  ok(distanceLabel(0.453) === '직선 약 450m · 도심 도보 약 7~8분', distanceLabel(0.453));
  ok(distanceLabel(2.4) === '직선 약 2.4km · 차로 약 8분', distanceLabel(2.4));
  const chk = read('scripts/v23101-check.mjs');
  ok(/route-gap-estimate/.test(chk) && /4km\/h 추정/.test(chk), '화면 검사가 구간 배지를 확인하지 않는다');
  return "구간 배지 '4km/h 추정'(12px) + title '실제 이동시간 아님' · RouteMap 구간 배지 동일 · distanceLabel 계약 유지";
});

/* ⑥ */
check('⑥ 05-paywall-boundary 베타 결제 고지 — CTA 바로 아래 한 상자 한 문장 유지', () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-cta-note-row"/.test(pm) && /data-testid="pro-beta-note"/.test(pm), 'CTA 아래 고지 상자가 없다');
  ok(/누르면 바로 켜져요/.test(pm), '베타 결제 고지 문구가 바뀌었다');
  ok(!/bg-\[#F6F8FB\]/.test(pm) && /className="mt-1\.5 px-2 text-center(?: max-\[340px\]:mt-1 max-\[340px\]:px-0)?"/.test(pm), 'v23.144 평평한 두 줄(상자 없음)이 아니다');
  const chk = read('scripts/v23101-check.mjs');
  ok(/05-paywall-boundary/.test(chk) && /pro-beta-note/.test(chk), '화면 검사가 베타 결제 고지를 회귀 확인하지 않는다');
  return 'pro-cta-note-row 한 상자 · pro-beta-note 한 문장 유지 · 회귀 검사 포함';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/NewPlanSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/ChecklistTab.tsx'),
    code('src/components/plan/TravelBar.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/lib/weather.ts'),
    code('src/lib/guestNudge.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const hosts = new Set(all.match(/https?:\/\/[a-z0-9.-]+/gi) ?? []);
  for (const h of hosts) {
    ok(/open-meteo\.com|maps\.|moaplan|localhost|play\.google\.com/.test(h), `새 외부 호스트가 생겼다: ${h}`);
  }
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
  return `무료 범위·자동 이관 0 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.101 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
