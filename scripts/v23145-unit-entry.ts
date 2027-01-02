/**
 * v23.145 단위 검증 — 디자인·UI 개편 13탄 (직전 v23.144 평가 후보 반영 · 무료·웹 범위).
 *   ① 상세 헤더 날짜 줄 통일 — lib/date `planDateLine` 공용 헬퍼(홈 v23.144 ③ 규칙)로 상세 헤더(plan-header-date)·공유·보관함·가져오기·리포트까지 같은 날짜 표기
 *      (모임·당일 → 날짜만 · 여행/기간 → formatRange 그대로)
 *   ② 게스트 이관 한 탭 — GuestRestorePrompt 진행 알약(guest-restore-progress) 제거 · 단계 칩이 role=status·data-step=2 ·
 *      SettingsScreen: focusRestore 진입 직후 숨은 파일 입력 자동 열기(backupRef.click) + 복원 버튼 잠깐 강조(data-restore-focus)
 *   ③ 지도 주변·홈 상단 정보량 재검토 → 기각(근거는 노트·보고서) · 코드 변경 없음
 *   ④ 해외 장소 무료 대체 출처 확대 — lib/mapLinks `osmSourceUrl` 헬퍼(장소 상세 기존 링크도 사용) +
 *      타임라인 카드 출처 줄(item-data-source-osm) · 장소 시트 출처 줄(place-data-source-osm)의 'OSM' 글자를 OpenStreetMap 원본 링크로
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.145 / v23.145) · 검사 3종 등록
 *
 *   npm run verify:v23145:unit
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① lib/date planDateLine 공용 헬퍼 — 모임·당일(kind≠travel ∧ 같은 날짜)은 날짜만(formatShort) · 여행·기간은 formatRange 그대로', () => {
  const dt = code('src/lib/date.ts');
  ok(/export function planDateLine\(plan: \{ kind\?: string \| null; start_date: string; end_date: string \}\): string \{/.test(dt), 'planDateLine 공용 헬퍼가 없다');
  ok(/if \(plan\.kind !== 'travel' && plan\.start_date === plan\.end_date\) return formatShort\(plan\.start_date\);/.test(dt), '당일 축약 조건이 아니다');
  ok(/return formatRange\(plan\.start_date, plan\.end_date\);\n\}/.test(dt), '기간·여행은 formatRange 로 돌아가야 한다');
  return 'lib/date export planDateLine — kind!==travel && start===end → formatShort · 그 외 formatRange';
});

check('①-b 날짜 줄을 쓰는 화면 전부가 planDateLine — 홈 카드·히어로·초대 · 상세 헤더(plan-header-date) · 공유(3곳) · 보관함 · 포토북 · 정산 리포트 · formatRange(plan.start_date…) 잔존 0', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/import \{ formatDay, dday, todayISO, planDateLine \} from '\.\.\/lib\/date';/.test(hs), 'HomeScreen 이 planDateLine 을 import 하지 않는다');
  ok(!/function planDateLine\(plan: Plan\)/.test(hs), 'HomeScreen 에 로컬 planDateLine 이 남았다(공용 헬퍼로 이동)');
  ok(/<p className="mt-0\.5 truncate text-\[13px\] font-medium leading-\[18px\] text-ink-soft">\{planDateLine\(plan\)\}<\/p>/.test(hs), '목록 카드가 planDateLine 을 쓰지 않는다');
  ok(/planDateLine\(hero\)/.test(hs), '히어로가 planDateLine 을 쓰지 않는다');
  ok(/<p className="mt-0\.5 truncate text-\[12px\] text-ink-mute">\{planDateLine\(invite\)\}<\/p>/.test(hs), '초대받은 일정 카드가 planDateLine 을 쓰지 않는다');

  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/import \{ addDays, dayCount, formatShort, isISODate, planDateLine \} from '\.\.\/\.\.\/lib\/date';/.test(ps), 'PlanScreen import 가 다르다');
  ok(/<p className="tnum truncate text-\[11px\] text-ink-mute max-\[380px\]:tracking-\[-0\.02em\]" data-testid="plan-header-date">\s*\{planDateLine\(plan\)\}/.test(ps), '상세 헤더가 planDateLine(plan) 을 쓰지 않는다');
  ok(!/formatRange\(plan\.start_date, plan\.end_date\)/.test(ps), 'PlanScreen 에 formatRange 잔존');

  const sh = code('src/components/ShareScreen.tsx');
  ok(/import \{ addDays, dayCount, formatShort, planDateLine \} from '\.\.\/lib\/date';/.test(sh), 'ShareScreen import 가 다르다');
  ok((sh.match(/\{planDateLine\(plan\)\}/g) ?? []).length === 3, 'ShareScreen 의 날짜 줄 3곳이 planDateLine 이 아니다');
  ok(!/formatRange/.test(sh), 'ShareScreen 에 formatRange 잔존');

  const st = code('src/components/stash/StashScreen.tsx');
  ok(/import \{ addDays, todayISO, planDateLine \} from '\.\.\/\.\.\/lib\/date';/.test(st), 'StashScreen import 가 다르다');
  ok(/\{planDateLine\(plan\)\}/.test(st) && !/formatRange/.test(st), 'StashScreen 이 planDateLine 을 쓰지 않거나 formatRange 잔존');

  const al = code('src/lib/albumExport.ts');
  ok(/import \{ planDateLine \} from '\.\/date';/.test(al) && (al.match(/planDateLine\(plan\)/g) ?? []).length === 2 && !/formatRange/.test(al), 'albumExport(포토북) 가 planDateLine 을 쓰지 않는다');
  const sr = code('src/lib/settlementReport.ts');
  ok(/import \{ localISODate, planDateLine \} from '\.\/date';/.test(sr) && /period: planDateLine\(plan\),/.test(sr) && !/formatRange/.test(sr), 'settlementReport(정산 리포트 기간)가 planDateLine 을 쓰지 않는다');

  /* 화면 어디에도 '일정 날짜 줄' 용 formatRange(plan.start_date, plan.end_date) 직접 호출이 남지 않는다(src 전체) */
  for (const f of ['src/components/HomeScreen.tsx', 'src/components/plan/PlanScreen.tsx', 'src/components/ShareScreen.tsx', 'src/components/stash/StashScreen.tsx', 'src/lib/albumExport.ts', 'src/lib/settlementReport.ts']) {
    ok(!/formatRange\(/.test(code(f)), `${f} 에 formatRange 직접 호출이 남았다`);
  }
  return 'Home 카드·히어로·초대 · PlanScreen plan-header-date · Share 3곳 · Stash · albumExport 2곳 · settlementReport period — 모두 planDateLine(plan)';
});

/* ② */
check('② 게스트 복원 안내 시트 — v23.146 ②: 진행 알약 0 · 단계 칩 role=status·data-step=2 · 별도 확인 상자(guest-restore-check) 0(howto 2 에 합침) · 자동 이관 표현 0', () => {
  const gr = code('src/components/GuestRestorePrompt.tsx');
  ok(!/guest-restore-progress/.test(gr) && !gr.includes('계정으로 옮기기 2/2 — 복원'), '진행 알약이 남았다(v23.145: 알약 제거 · 단계 칩이 단계 표시)');
  ok(!/guest-restore-check/.test(gr), '별도 확인 상자(guest-restore-check)가 남았다(v23.146 ② howto 2 에 합침)');
  const stepsAt = gr.indexOf('data-testid="guest-restore-steps"');
  ok(stepsAt > 0, 'guest-restore-steps 가 없다');
  const stepsTag = gr.slice(stepsAt, stepsAt + 220);
  ok(/role="status"/.test(stepsTag) && /data-step="3"/.test(stepsTag), '단계 칩이 role=status·data-step=2 를 싣지 않는다');
  ok(gr.includes('1 백업 파일 저장됨') && gr.includes('3 복원 남음'), '단계 칩 문구가 바뀌었다');
  ok(gr.includes('누르면 마이로 이동해 파일 선택 창이 바로 열려요.'), '노트가 v23.146 문장이 아니다');
  ok(gr.includes("창이 안 열리면 마이 맨 위 '백업 파일에서 복원'을 누르세요."), 'howto 1 문구가 다르다');
  ok(gr.includes('위 백업 파일을 고르면 이 계정으로 불러와요 — 홈에 새 일정이 보이면 완료예요.'), 'howto 2(확인 문장 합침)가 다르다');
  ok(gr.includes('복원하러 가기') && gr.includes('나중에 (홈에서 다시 볼게요)'), '버튼 문구가 바뀌었다');
  ok(/자동으로 넘어오지 않아요/.test(gr) && !/자동으로 옮|자동 이관 시작/.test(gr), '자동 이관 약속 0 · 자동 아님 고지 유지가 깨졌다');
  ok(/data-testid="guest-restore-body"/.test(gr) && /data-testid="guest-restore-file"/.test(gr) && /data-testid="guest-restore-howto"/.test(gr), '시트 요소가 사라졌다');
  ok(!/게스트 일정 가져오기/.test(gr), '제목 위 분류 알약이 남았다(v23.146 ②)');
  return 'progress 알약 0 · steps role=status data-step=2 · 확인 상자 0 · note "누르면 마이로 이동해 파일 선택 창이 바로 열려요." · howto1/2 로 문장 합침';
});

check('④-b 타임라인 카드 출처 줄 — \'OSM\' 글자 자체가 osmSourceUrl 링크(item-data-source-osm) · v23.146 ① 해외 카드는 \'OSM · 구글맵에서 열기\' 링크만 12px 한 줄 · 새 창·noreferrer·32px급 누름 띠 · title 에 전문 유지', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes("import { directionsUrl, mapAppUrl, osmSourceUrl } from '../../lib/mapLinks';"), 'TimelineTab import 가 다르다');
  const at = tl.indexOf('data-testid="item-data-source-osm"');
  ok(at > 0, 'item-data-source-osm 링크가 없다');
  const block = tl.slice(Math.max(0, at - 800), at + 700);
  ok(/href=\{osmSourceUrl\(cardCoords\[0\], cardCoords\[1\]\)\}/.test(block), 'osmSourceUrl(cardCoords) 를 쓰지 않는다');
  ok(/target="_blank"/.test(block) && /rel="noreferrer"/.test(block), '새 창·noreferrer 가 없다');
  ok(/after:absolute after:-inset-x-1 after:-inset-y-2 after:content-\[''\]/.test(block), '작은 글자 링크의 누름 띠(after)가 없다');
  ok(/OpenStreetMap 원본에서 보기/.test(block), 'aria-label 에 원본 보기 설명이 없다');
  ok(/^\s*OSM\s*$/m.test(block) || />\s*\n\s*OSM\s*\n\s*<\/a>/.test(block), "링크 글자가 'OSM' 이 아니다");
  ok(/tr\('', 'from '\)/.test(block) && /tr\(' · ', ' · '\)/.test(block), '보이는 문구 조각이 다르다');
  ok(tl.includes('data-testid="item-data-source-google"') && tl.includes("tr('구글맵 평점·영업시간 보기', 'Google Maps ratings & hours')"), '구글맵 링크가 바뀌었다');
  ok(!block.includes("tr(' · 평점 없음 · ', ' · no ratings · ')") && !block.includes("tr(' · 직선거리 추정'"), '카드에 방어 문구가 남았다(v23.146 ①)');
  ok(tl.includes("tr('장소 정보 · OSM 기반 · 평점 없음 · 구글맵에서 평점·영업시간 보기 · 직선거리 추정'"), 'title 전체 문구가 바뀌었다');
  ok(!tl.includes("tr('OSM · 평점 없음 · ', 'from OSM · no ratings · ')"), '옛 통짜 문구가 남았다');
  return "tr('', 'from ') + <a item-data-source-osm>OSM</a> + ' · ' + 구글맵 링크 · 누름 띠 after:-inset-y-2 · title 전문 유지 · 방어 문구는 맨 위 note 로";
});


check('④-c 장소 시트 출처 줄(place-data-source)의 \'OSM\' 도 좌표가 있으면 osmSourceUrl 링크(place-data-source-osm) · 좌표 없으면 글자만 · 문구 유지', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(ps.includes("import { isShortMapLink, mapAppUrl, osmSourceUrl } from '../../lib/mapLinks';"), 'PlaceSheet import 가 다르다');
  const at = ps.indexOf('data-testid="place-data-source-osm"');
  ok(at > 0, 'place-data-source-osm 링크가 없다');
  const block = ps.slice(Math.max(0, at - 700), at + 500);
  ok(/typeof coords\?\.lat === 'number' && typeof coords\?\.lng === 'number'/.test(block), '좌표 숫자 가드가 없다');
  ok(/href=\{osmSourceUrl\(coords\.lat, coords\.lng\)\}/.test(block), 'osmSourceUrl(coords) 를 쓰지 않는다');
  ok(/target="_blank"/.test(block) && /rel="noreferrer"/.test(block) && /OpenStreetMap 원본에서 보기/.test(block), '새 창·noreferrer·aria 가 없다');
  ok(/: \(\s*'OSM'\s*\)/.test(block), '좌표 없을 때 글자만 보여 주는 분기가 없다');
  ok(ps.includes("tr(' · 평점 없음 · ', ' · no ratings · ')") && ps.includes('data-testid="place-data-source-google"'), '해외 출처 문구·구글맵 링크가 바뀌었다');
  ok(ps.includes("'이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정'"), '국내 문구가 바뀌었다');
  return "coords 숫자일 때만 <a place-data-source-osm>OSM</a>(osmSourceUrl) · 없으면 'OSM' 글자 · 구글맵 링크·문구 유지";
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.145 (v23.145) · 검사 3종 등록 · v23145 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.205$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.205', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23145:unit') && scripts.includes('verify:v23145') && scripts.includes('v23145-live-shots'), 'v23145 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23145:unit'].includes('v23145-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.145 (v23.145) · sw ${SW_CACHE_VERSION} · verify:v23145:unit / verify:v23145 / v23145-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.145 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
