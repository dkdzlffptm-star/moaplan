/**
 * v23.181 단위 검증 — 디자인·UI 개편 36탄 (무료·웹 범위 · 정기 회차).
 *   ① 04d 복원 완료 카드 상태 전환(제목 '게스트 일정 복원을 마쳤어요' · 완료 본문 · [확인] + [다른 파일 복원]) ·
 *      경로 줄은 복원 전에만 + 따옴표 조각 whitespace-nowrap(고아 줄 0) · 📅 이모지 → 시작일 '월/일' 미니 달력 타일
 *   ② 06a 펼침 배너 — 파란 주 버튼 [1 백업 파일 저장] 중복 제거(배너는 경고·순서 안내 + 카드로 이동하는 44px 보조 버튼 하나)
 *   ③ 용어·숫자 — '길찾기' 통일 · 홈 '장소 N곳' 통일 · 03-map-multi 합계 10m 단위 반올림(straightDistanceText)
 *   ④ 06b 비활성 [계속]/[영구 삭제] 점선 테두리 톤(#F7F8FA/#64707F) · .input 이중 테두리 해소(전역 focus-visible 에서 .input 제외) ·
 *      06 로그아웃 문구 '비밀번호 없어 다시 못 열어요'
 *   ⑤ 버전 0.8.181 (v23.181) · SW moaplan-v23.181 · 검사 3종 등록 · 직전 회차 스크립트 유지
 *
 *   npm run verify:v23168:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { setLang } from '../src/lib/i18n';
import { distanceLabel, straightDistanceText } from '../src/lib/geo';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }
setLang('ko');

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

/* ① */
check("① 04d 복원 완료 카드 — 제목·본문 전환 · [확인] 주 + [다른 파일 복원] 보조 · 경로 줄 복원 전만(whitespace-nowrap) · 📅 → 날짜 타일", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes("tr('게스트 일정 복원을 마쳤어요', 'Guest plans restored')"), '복원 완료 제목이 없다');
  ok(hs.includes("tr('게스트 때 만든 일정이 있나요?', 'Have plans from guest mode?')"), '대기 상태 제목이 사라졌다');
  ok(hs.includes('data-testid="home-guest-import-title"') && hs.includes('data-testid="home-guest-import-body"'), '제목·본문 testid 가 없다');
  ok(hs.includes("'백업 파일의 일정을 이 계정에 새 일정으로 불러왔어요. 홈에서 새 일정을 열어 확인해 보세요.'"), '복원 완료 본문이 없다');
  /* 완료 상태 버튼: [확인] 주(btn-primary · guest-import-done) + [다른 파일 복원] 보조(guest-import-go) */
  ok(/data-testid="guest-import-done"[\s\S]{0,120}tr\('확인', 'Done'\)/.test(hs) || /tr\('확인', 'Done'\)[\s\S]{0,200}data-testid="guest-import-done"/.test(hs), '완료 상태 [확인] 주 버튼이 없다');
  ok(hs.includes("tr('다른 파일 복원', 'Restore another file')"), "완료 상태 보조 '다른 파일 복원' 이 없다");
  ok((hs.match(/data-testid="guest-import-go"/g) ?? []).length === 2, 'guest-import-go 가 완료/대기 두 갈래로 정확히 2개가 아니다');
  ok(!/restoreComplete[\s\S]{0,400}게스트 일정 가져오기/.test(hs), '완료 상태에 옛 게스트 일정 가져오기 버튼이 남았다');
  /* 경로 줄 — 복원 전에만, 두 번째 조각 whitespace-nowrap */
  ok(/\{!restoreComplete && \(\s*<p[^>]*data-testid="home-guest-import-path"/.test(hs), '경로 줄이 !restoreComplete 로 감싸지지 않았다');
  const pAt = hs.indexOf('data-testid="home-guest-import-path"');
  const pBlock = hs.slice(pAt, pAt + 700);
  ok(/<span className="whitespace-nowrap">/.test(pBlock), '경로 따옴표 조각이 whitespace-nowrap 이 아니다');
  /* 📅 → 날짜 타일 */
  ok(/function PlanEmoji\(/.test(hs), 'PlanEmoji 헬퍼가 없다');
  ok(/data-testid="plan-date-tile"/.test(hs) && /bg-brand/.test(hs), 'plan-date-tile 미니 달력이 없다');
  ok((hs.match(/<PlanEmoji /g) ?? []).length >= 3, 'PlanEmoji 가 목록·히어로·초대 카드에 모두 쓰이지 않았다');
  const strippedE = hs.replace(/<PlanEmoji[^>]*\/>/g, '');
  ok(!/\b(plan|hero|invite)\.emoji\b/.test(strippedE), '옛 이모지 직접 렌더가 남았다');
  const np = code('src/components/NewPlanSheet.tsx');
  ok(/data-testid="plan-date-summary"[\s\S]{0,260}<CalendarDays size=\{12\}/.test(np), '새 일정 날짜 줄의 📅 이 CalendarDays 로 바뀌지 않았다');
  ok(!np.includes('📅 {formatDay(start)}'), '새 일정 날짜 줄에 옛 📅 이 남았다');
  return '복원 완료 제목·본문·확인/다른 파일 복원 · 경로 !restoreComplete + nowrap · PlanEmoji 타일 ×3 · NewPlanSheet CalendarDays';
});

/* ② */
check("② 06a 펼침 배너 — 파란 [1 백업 파일 저장] 중복 제거 · guest-warn-next 44px 보조 버튼(카드로 이동+초점) · guest-warn-backup 0 · guest-warn-login-note 유지", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(!ss.includes('data-testid="guest-warn-backup"'), '배너의 guest-warn-backup 이 남았다(중복 주 버튼)');
  const aAt = ss.indexOf('data-testid="guest-warn-actions"');
  ok(aAt > 0, 'guest-warn-actions 가 없다');
  const act = ss.slice(aAt, aAt + 3000);
  ok(!/exportBackup/.test(act), '배너 안에서 직접 exportBackup 을 부른다(카드가 전담해야 한다)');
  ok(!/bg-brand/.test(act), '배너 안에 브랜드 채움 주 버튼이 남았다');
  const nAt = ss.indexOf('data-testid="guest-warn-next"');
  ok(nAt > 0, 'guest-warn-next 가 없다');
  const nBlock = ss.slice(nAt - 800, nAt + 900);
  ok(/<button/.test(nBlock) && /min-h-\[44px\]/.test(nBlock) && /bg-white/.test(nBlock) && /ring-\[#F3D9A4\]/.test(nBlock), 'guest-warn-next 가 44px 흰 보조 버튼이 아니다');
  ok(nBlock.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원"), 'guest-warn-next 실서버 문구가 없다');
  ok(nBlock.includes("아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 복원"), 'guest-warn-next 데모 문구가 없다');
  ok(/getElementById\('me-backup-section'\)/.test(nBlock) && /\.scrollIntoView\(\{ behavior: 'smooth', block: 'center' \}\)/.test(nBlock) && /querySelector<HTMLButtonElement>\('button'\)\?\.focus\(\{ preventScroll: true \}\)/.test(nBlock), '카드로 이동하는 동작·초점 이동이 사라졌다');
  /* v23.181 ② — guest-warn-login-note 는 절차 중복 압축으로 제거(전환 안내는 guest-warn-next 버튼 한 곳). */
  ok(!ss.includes('data-testid="guest-warn-login-note"'), 'guest-warn-login-note 가 남았다');
  ok(/data-testid="guest-link-demo-note"/.test(ss) && ss.includes("tr('데모에서는 계정 연결이 꺼져 있어요', 'Linking is off in this demo')"), '데모 고지가 없다');
  /* 카드의 1단계 저장 버튼은 유지 */
  const cardAt = ss.indexOf('data-testid="me-backup-flow"');
  ok(cardAt > 0 && /data-testid="me-backup-export"/.test(ss.slice(cardAt, cardAt + 1200)), '백업 카드의 1 백업 파일 저장 버튼이 사라졌다');
  return '배너 guest-warn-backup 0 · exportBackup 0 · bg-brand 0 · guest-warn-next 44px 흰 버튼(카드 이동+focus) · 카드 저장 버튼 유지';
});

/* ③ */
check("③ 용어·숫자 — '길찾기' 통일(길 찾기 0) · 홈 '장소 N곳' · 03-map-multi 합계 10m 반올림(753→750m = 450+300)", () => {
  const tt = code('src/components/plan/TimelineTab.tsx');
  const ds = code('src/components/map/DirectionsSheet.tsx');
  const mc = code('src/lib/mapCopy.ts');
  ok(tt.includes("tr('길찾기', 'Go')") && tt.includes("tr(`${item.title}로 길찾기`, `Directions to ${item.title}`)"), '타임라인 길찾기 버튼/aria 가 바뀌지 않았다');
  ok(ds.includes("title={tr('길찾기', 'Directions')}") && ds.includes('으로 길찾기'), '길찾기 시트 제목/aria 가 바뀌지 않았다');
  ok(mc.includes("'구글맵으로 {name} 길찾기'"), 'mapCopy 해외 카드 aria 가 바뀌지 않았다');
  for (const [name, src] of [['TimelineTab', tt], ['DirectionsSheet', ds], ['mapCopy', mc]] as const) {
    ok(!/['"`][^'"`\n]*길 찾기[^'"`\n]*['"`]/.test(src), `${name} 에 '길 찾기' 문자열이 남았다`);
  }
  const i18n = read('src/lib/i18n.ts');
  ok(i18n.includes("'home.itemCount': { ko: '장소 {count}곳', en: '{count} places' }"), "home.itemCount 가 '장소 {count}곳' 이 아니다");
  ok(i18n.includes("'plan.undoDayMoved': { ko: 'Day {day}에서 지운 장소를 되살렸어요.'"), 'undoDayMoved 장소 표기가 아니다');
  const ai = code('src/components/AiPlanModal.tsx');
  ok(ai.includes("tr('방금 담은 장소를 되돌렸어요.'") && ai.includes('기존 장소는 그대로 두고 새 장소만 더해요.'), 'AI 코스 장소 표기가 아니다');
  ok(tt.includes("tr('시간 미정 장소가 없어요.'") && code('src/components/plan/PlanScreen.tsx').includes("tr('요청한 Day에만 담아요 · 기존 장소는 그대로'"), '시간 미정/기존 장소 표기가 아니다');
  /* 03-map-multi 합계 반올림 */
  const geo = code('src/lib/geo.ts');
  ok(/export function straightDistanceText\(/.test(geo), 'straightDistanceText 가 없다');
  ok(straightDistanceText(0.753) === '750m', `0.753 → ${straightDistanceText(0.753)}`);
  ok(straightDistanceText(0.449) === '450m' && straightDistanceText(0.300) === '300m', `구간 반올림 ${straightDistanceText(0.449)} / ${straightDistanceText(0.300)}`);
  ok(distanceLabel(0.753).startsWith('직선 약 750m'), `distanceLabel ${distanceLabel(0.753)}`);
  ok(straightDistanceText(2.34) === '2.3km' && straightDistanceText(0.0499) === '50m', `km/100m 미만 ${straightDistanceText(2.34)} / ${straightDistanceText(0.0499)}`);
  ok(straightDistanceText(0.995) === '1.0km' && straightDistanceText(0.999) === '1.0km' && straightDistanceText(0.994) === '990m', `1km 경계 반올림 ${straightDistanceText(0.995)} / ${straightDistanceText(0.994)}`);
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/straightDistanceText\(totalKm\)/.test(rm) && (rm.match(/straightDistanceText\(totalKm\)/g) ?? []).length === 2, 'RouteMap 이 합계를 straightDistanceText 로 두 곳(aria·글자)에서 쓰지 않는다');
  ok(!/Math\.round\(totalKm \* 1000\)/.test(rm), 'RouteMap 에 옛 1m 반올림이 남았다');
  return '길찾기 통일 · 장소 N곳 · straightDistanceText(0.753)=750m = 450+300 · RouteMap 2곳 적용';
});

/* ④ */
check("④ 06b 비활성 점선 톤 ×2 · .input 전역 outline 제외 · 06 로그아웃 문구 명확화", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const dis = ss.match(/disabled:bg-\[#F7F8FA\] disabled:text-\[#64707F\] disabled:outline disabled:outline-1 disabled:outline-dashed disabled:outline-offset-\[-1px\] disabled:outline-\[#C9D2DC\]/g) ?? [];
  ok(dis.length === 2, `점선 비활성 톤이 ${dis.length}개(2개여야 한다)`);
  ok(!/disabled:bg-\[#F2F4F6\] disabled:text-\[#4E5968\]/.test(ss), '옛 비활성 톤이 남았다');
  /* 대비 계산: #64707F on #F7F8FA */
  const lum = (hex: string) => {
    const c = hex.replace('#', '').match(/../g)!.map((x) => parseInt(x, 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const contrast = (a: string, b: string) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  ok(contrast('#64707F', '#F7F8FA') >= 4.5, `비활성 대비 ${contrast('#64707F', '#F7F8FA').toFixed(2)} < 4.5`);
  const css = read('src/index.css');
  ok(css.includes(":is(input, select, textarea):not(.input):focus-visible"), '전역 focus-visible 이 .input 을 제외하지 않는다');
  ok(!/:is\(a, button, summary, input, select, textarea, \[role='button'\]/.test(css), '옛 전역 focus-visible 선택자가 남았다');
  ok(ss.includes("tr('화면 나가기 — 비밀번호 없어 다시 못 열어요', 'leave this screen — no password, cannot be reopened')"), '06 로그아웃 문구가 바뀌지 않았다');
  ok(!ss.includes('데이터는 남지만 다시 열 수 없어요'), "옛 모호한 문구('데이터는 남지만…')가 남았다");
  return `비활성 점선 톤 ×2(대비 ${contrast('#64707F', '#F7F8FA').toFixed(2)}:1) · .input outline 제외 · 로그아웃 '비밀번호 없어 다시 못 열어요'`;
});

/* ⑤ */
check('⑤ 버전·SW 표기 일치 · 0.8.181 (v23.181) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.181' && pkg.version === '0.8.181', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23168:unit'] === 'string', 'verify:v23168:unit 미등록');
  ok(typeof scripts['verify:v23168'] === 'string', 'verify:v23168 미등록');
  ok(typeof scripts['v23168-live-shots'] === 'string', 'v23168-live-shots 미등록');
  ok(typeof scripts['verify:v23167:unit'] === 'string' && typeof scripts['verify:v23167'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23168 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.181 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
