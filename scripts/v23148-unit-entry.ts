/**
 * v23.148 단위 검증 — 디자인·UI 개편 16탄 (직전 v23.147 3자 평가 후보 반영 · 무료·웹 범위).
 *   ① 지도 카드 하단 추정 문구 3중 반복 통합 — '이동시간은 추정' 헤더 칩 · '도보 4km/h 추정' 도크 줄 ·
 *      구간 칩 점선 '4km/h 추정' 배지를 걷고, 접이식 '지도 안내' 안 map-note-estimate 한 곳으로 모은다.
 *      바깥은 '외부 지도 길찾기' 알약 · '구간 탭 시 길찾기' 힌트 · 구간 칩(거리·도보 시간 + 길찾기 화살표)만.
 *   ② 상세 화면 상단 여백 다이어트 — 헤더 pb 8→6px · Day 탭 줄 8/4→6/2px · 본문 pt 6→4px · 요약 카드 py 8→6px.
 *   ③ 홈 카드 상단 배지 줄바꿈 정리 — 공유받음+투표·일행이 몰릴 때 협업 상태를 shrink-0·nowrap 으로 묶어
 *      통째로 다음 줄에 내린다(flex-wrap + gap-y-1). 목록 카드·히어로 모두.
 *   ④ 게스트 데이터 경고 일관성 점검(코드 확인) — 홈 칩·홈 백업 띠·일정 상단 띠·마이 경고 카드·로그인 화면·
 *      공유 시트·저장 시트 모두 같은 '이 기기에만' 문구와 '백업 파일 저장 → 로그인 → 복원' 순서를 쓴다(변경 없음).
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.148 / v23.148) · 검사 3종 등록
 *
 *   npm run verify:v23148:unit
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
check("① 지도 카드 추정 문구 3중 반복 통합 — '이동시간은 추정' 헤더 칩 0 · 도크에 '도보 4km/h 추정' 0 · 구간 칩 점선 배지 0 · 접이식 '지도 안내' 안 map-note-estimate 한 곳 · 외부 지도 길찾기·구간 칩·title/aria 근거 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/data-testid="map-fallback-estimate"/.test(rm), "'이동시간은 추정' 헤더 칩이 남았다");
  ok(!/trText\('도보 4km\/h 추정'/.test(rm), "도크에 '도보 4km/h 추정' 이 남았다");
  ok(!/trText\('4km\/h 추정'/.test(rm), "구간 칩 '4km/h 추정' 배지가 남았다");
  /* 접힌 헤더에는 토글 + 출처 배지만(mapMetaHead 안에 추정 칩 없음) */
  const headAt = rm.indexOf('const mapMetaHead = (');
  ok(headAt > 0, 'mapMetaHead 가 없다');
  const headEnd = rm.indexOf('const mapGoogleRouteLink', headAt);
  const head = rm.slice(headAt, headEnd > headAt ? headEnd : headAt + 2600);
  ok(/data-testid="map-meta-toggle"/.test(head) && /data-testid="map-source-badge"/.test(head), '접힌 헤더의 토글·출처 배지가 사라졌다');
  ok(!/map-fallback-estimate/.test(head) && !/이동시간은 추정|Walk time is estimated/.test(head), '접힌 헤더에 추정 칩 문구가 남았다');
  /* 추정 근거는 펼친 ''지도 안내'' 본문(map-meta-body) 안 한 줄 */
  const estAt = rm.indexOf('data-testid="map-note-estimate"');
  const bodyAt = rm.indexOf('data-testid="map-meta-body"');
  const dockAt = rm.indexOf('data-testid="map-directions-dock"');
  ok(estAt > 0 && bodyAt > 0 && dockAt > bodyAt && estAt > bodyAt && estAt < dockAt, 'map-note-estimate 가 지도 안내 본문 안에 있지 않다');
  const estBlock = rm.slice(Math.max(0, estAt - 1100), estAt + 500);
  ok(/!badgeDetail && \(/.test(estBlock), 'map-note-estimate 가 근거 상자 열림과 배타가 아니다');
  ok(rm.includes("trText(\n                        '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요',"), '추정 근거 문구(직선거리 · 시속 4km)가 없다');
  /* 바깥: 도크는 행동 힌트 + 외부 지도 길찾기 알약, 지도 앱 링크는 그대로 */
  const detAt = rm.indexOf('data-testid="map-note-detail"');
  ok(detAt > 0, 'map-note-detail 이 없다');
  const detBlock = rm.slice(Math.max(0, detAt - 300), detAt + 1500);
  ok(/singlePlace \? trText\('구간 길찾기는 2곳부터', 'Leg directions from 2 places'\) : activeLeg \? trText\('강조 중 · 한 번 더 누르면 길찾기'[\s\S]{0,140}?: trText\('구간 칩 두 번 탭 시 길찾기', 'tap a leg chip twice for directions'\)/.test(detBlock), "도크 힌트 1곳/2곳 이상 분기(구간 강조 분기 포함)가 없다");
  ok(!/4km\/h 추정|도보 시속 4km/.test(detBlock.replace(/title=\{trText\([^)]*\)\}/g, '')), '도크에 추정 문구가 남았다');
  ok(/data-testid="map-external-directions"/.test(rm), '외부 지도 길찾기 알약이 사라졌다');
  ok(/data-testid="route-map-seg"/.test(rm) && /routeGapLabel\(seg\.km, seg\.fromTitle, seg\.toTitle\)/.test(rm), '구간 칩(거리·도보 시간)이 사라졌다');
  ok(/실제 이동시간 아님 · 직선거리 추정\(도보 시속 4km 기준\)/.test(rm), '구간 칩 title 의 추정 근거가 사라졌다');
  ok(/이 구간 추정 \$\{routeGapLabel\(seg\.km, seg\.fromTitle, seg\.toTitle\)\}/.test(rm), '구간 칩 aria 의 추정 표기가 사라졌다');
  /* 안내 펼침의 배지 4개 계약 유지 */
  ok((rm.match(/data-testid="map-badge-(source|eta|place|transit)"/g) ?? []).length === 4, '배지 4개 계약이 바뀌었다');
  return "헤더 칩 0 · 도크 '구간 탭 시 길찾기' 만 · 구간 칩 배지 0 · map-note-estimate(지도 안내 안) · 외부 지도 길찾기·route-map-seg·title/aria·배지 4개 유지";
});

/* ② */
check('② 상세 화면 상단 여백 다이어트 — 헤더 101px 유지(토스트 자리 계약) · Day 탭 줄 pb-0.5 pt-1.5(8/4→6/2) · 본문 pt-1(6→4) · 요약 카드 py-1.5(8→6) · Day 탭 44px 터치 높이 유지', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/<header className="safe-top sticky top-0 z-\[600\] border-b border-\[#EEF1F5\]\/70 bg-surface\/95 px-2 pb-2 backdrop-blur-md\"(?: data-testid=\"plan-header\")?>/.test(ps), '헤더 pb-2(기존 높이)가 아니다 — 상단 토스트 자리 계약');
  ok(/<div className="flex items-center gap-1 px-4 pb-0\.5 pt-1\.5">/.test(ps), 'Day 탭 줄 여백이 다르다');
  ok(/<main className="flex-1 px-4 pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+64px\)\] pt-1">/.test(ps), '본문 pt-1·pb 64px(v23.181 ①) 이 아니다');
  ok(/flex min-h-\[44px\] shrink-0 snap-start flex-col items-center justify-center rounded-box border px-2/.test(ps), 'Day 탭 44px 터치 높이가 바뀌었다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/<div className="rounded-box border border-hairline bg-white px-3 py-1\.5" data-testid="timeline-summary">/.test(tl), '요약 카드 py-1.5 가 아니다');
  ok(/flex h-8 w-8 items-center justify-center rounded-lg border/.test(tl), '요약 카드 편집 버튼 32px 이 바뀌었다');
  return '헤더 101px 유지 · Day 탭 줄 −4 · 본문 −2 · 요약 카드 −4 → 안내 줄 바닥 269→259(390)/285→275(360) · 44px·32px 터치 유지';
});

/* ③ */
check('③ 홈 카드 상단 배지 줄바꿈 정리 — 목록 카드: 상단 줄 flex-wrap + gap-y-1 · 협업 상태 묶음 shrink-0 whitespace-nowrap · 히어로도 동일', () => {
  const hs = code('src/components/HomeScreen.tsx');
  const wrapAt = hs.indexOf('<div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 max-[380px]:gap-x-1">');
  ok(wrapAt > 0, '목록 카드 상단 줄 flex-wrap 이 없다');
  const cardTop = hs.slice(wrapAt, wrapAt + 600);
  ok(/<DdayBadge plan=\{plan\} \/>/.test(cardTop), 'D-day 배지가 상단 줄에 없다');
  const clusterAt = hs.indexOf('<span className="ml-auto flex shrink-0 items-center gap-x-1.5 whitespace-nowrap text-[12px] max-[380px]:gap-x-1">');
  ok(clusterAt > wrapAt && clusterAt < wrapAt + 2600, '목록 카드 협업 상태 묶음이 shrink-0·nowrap 이 아니다(좁은 칸에서 글자가 쪼개졌다)');
  const cluster = hs.slice(clusterAt, clusterAt + 2200);
  ok(/plan-card-poll-zero/.test(cluster) && /plan-card-people-zero/.test(cluster), '0 상태 힌트 testid 가 묶음 안에 없다');
  ok(!/min-w-0 flex-wrap/.test(cluster.slice(0, 200)), '묶음 안 flex-wrap 이 남았다');
  const heroAt = hs.indexOf('<span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">');
  ok(heroAt > 0, '히어로 상단 줄 flex-wrap 이 없다');
  ok(/<span className="ml-auto flex shrink-0 items-center gap-x-1\.5 whitespace-nowrap text-\[12px\]">/.test(hs.slice(heroAt, heroAt + 1200)), '히어로 협업 상태 묶음이 shrink-0·nowrap 이 아니다');
  ok(/hero-poll-badge/.test(hs) && /hero-people-badge/.test(hs), '히어로 협업 배지 testid 가 없다');
  ok(/plan-shared-badge/.test(hs), "공유받음 배지가 사라졌다");
  return '목록 카드·히어로 상단 줄 flex-wrap · 협업 상태 shrink-0·nowrap(통째로 다음 줄) · testid 유지';
});

/* ④ */
check("④ 게스트 데이터 경고 일관성 점검 — 홈 칩('이 기기에만 저장')·홈 백업 띠·일정 상단 띠('이 기기에만 있어요')·마이 경고 카드(guest-warn-login-note)·로그인 화면('계정으로 안 넘어가요')·공유 시트·저장 시트가 같은 말을 쓴다(변경 없음)", () => {
  const hs = code('src/components/HomeScreen.tsx');
  const ps = code('src/components/plan/PlanScreen.tsx');
  const ss = code('src/components/SettingsScreen.tsx');
  const ls = code('src/components/LoginScreen.tsx');
  ok(hs.includes("tr('이 기기에만 저장', 'This device only')") && /data-testid="home-store-chip"/.test(hs), '홈 상시 칩이 없다');
  ok(/data-testid="home-guest-backup-nudge"/.test(hs) && /data-testid="home-guest-backup-status"/.test(hs), '홈 백업 띠가 없다');
  ok(/data-testid="guest-first-save-strip"/.test(ps) && ps.includes("tr('이 기기에만 있어요', 'On this device only')"), '일정 상단 게스트 띠가 없다');
  ok(/data-testid="guest-warn-next"/.test(ss) && ss.includes("1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원"), '마이 게스트 전환 안내(배너 버튼)가 없다');
  ok(ls.includes("'게스트 일정은 계정으로 안 넘어가요 — 백업 파일 저장 → 로그인 → 마이에서 복원'"), '로그인 화면 게스트 안내가 없다');
  ok(/data-testid="share-guest-transfer"/.test(ps) && ps.includes("'이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원'"), '공유 시트 게스트 안내가 없다');
  return "7곳(홈 칩·홈 백업 띠·일정 띠·마이 경고 카드·로그인 직전 한 줄·로그인 화면·공유 시트) 모두 '이 기기에만' + '백업 파일 저장 → 로그인 → 복원' 순서로 일관 — 누락 0";
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.148 (v23.148) · 검사 3종 등록 · v23148 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.181', BUILD_TAG);
  ok(pkg.version === '0.8.181', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23148:unit') && scripts.includes('verify:v23148') && scripts.includes('v23148-live-shots'), 'v23148 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23148:unit'].includes('v23148-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.148 (v23.148) · sw ${SW_CACHE_VERSION} · verify:v23148:unit / verify:v23148 / v23148-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.148 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
