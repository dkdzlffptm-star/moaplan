/**
 * v23.100 단위 검증 — v23.99 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.100 / v23.100) · 검사 3종 등록
 *   ② 04b 홈 예시 일정 정렬 — 내 일정이 1건 이상이면 히어로도 내 일정(ownUpcomingAll[0]),
 *      예시는 예시만 있는 첫 방문에서만 히어로 · 내 일정 있으면 예시 묶음 기본 접힘(AI 코스 아래)
 *   ③ 10-share-guest-transfer 중복 문구 축약 — 게스트는 노란 안내 상자 하나(share-guest-transfer) 안에
 *      자동 저장·백업·복원 흐름을 한 문장으로 합치고, 계정 사용자만 회색 자동 저장 줄(share-store-note)
 *   ④ 카톡 요약 미리보기 잘림 해소 — 앞 110자 + '…' 미리보기(summaryPreview) · '요약 전체 보기' 토글(summary-toggle) · 펼치면 전체 · pb-3.5
 *   ⑤ 08-restore-preview 복원 일정 목록 — 가운뎃점 나열 대신 한 줄에 하나씩 불릿 목록 + '+ N건'
 *   ⑥ 05c 견본 리포트 하단 안내 12px — sample-preview-footer 12px ink-soft · 문구 유지
 *   ⑦ 날씨 실패 폴백 캡처 — 라이브 검사가 Open-Meteo 429를 mock 해 폴백 화면(보조 컷)을 촬영
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23100:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.100 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.106', BUILD_TAG);
  ok(pkg.version === '0.8.106', pkg.version);
  for (const name of ['verify:v23100:unit', 'verify:v23100', 'v23100-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check('② 04b 홈 예시 일정 정렬 — 내 일정 ≥1이면 내 일정이 히어로(ownUpcomingAll[0]) · 예시는 첫 방문에서만 히어로 · 예시 묶음 AI 코스 아래 접힘', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const hasOwnPlan = \(plans \?\? \[\]\)\.some\(\(p\) => !isStarterPlan\(p\)\);/.test(hs), 'hasOwnPlan 정의가 없다');
  ok(/const ownUpcomingAll = allGroups\.upcoming\.filter\(\(p\) => !isStarterPlan\(p\)\);/.test(hs), '내 일정만 모으는 ownUpcomingAll 이 없다');
  ok(/const exampleUpcomingAll = allGroups\.upcoming\.filter\(\(p\) => isStarterPlan\(p\)\);/.test(hs), '예시만 모으는 exampleUpcomingAll 이 없다');
  ok(/const hero = ownUpcomingAll\[0\] \?\? \(hasOwnPlan \? null : \(exampleUpcomingAll\[0\] \?\? null\)\);/.test(hs), '히어로가 내 일정을 우선하지 않는다');
  ok(/const heroShownAtTop = Boolean\(hero && \(filter === 'all' \|\| hero\.kind === filter\)\);/.test(hs), 'heroShownAtTop 계약이 바뀌었다');
  ok(/const ownUpcoming = upcomingRest\.filter\(\(p\) => !isStarterPlan\(p\)\);/.test(hs) && /const exampleUpcoming = upcomingRest\.filter\(\(p\) => isStarterPlan\(p\)\);/.test(hs), '예시/내 일정 분리가 없다');
  ok(/const examplesOpen = exampleOverride \?\? !hasOwnPlan;/.test(hs), '기본 접힘 규칙(내 일정 있으면 접힘)이 없다');
  const ownAt = hs.indexOf('{ownUpcoming.map((plan) => (');
  const aiAt = hs.indexOf('{hasAnyPlan && aiCard}', ownAt);
  const exAt = hs.indexOf('data-testid="home-example-group"', aiAt);
  ok(ownAt > 0 && aiAt > ownAt && exAt > aiAt, '내 일정 → AI 코스 → 예시 묶음 순서가 아니다');
  const chk = read('scripts/v23100-check.mjs');
  ok(/ex-own-hero/.test(chk) && /home-example-toggle/.test(chk), '화면 검사가 내 일정 히어로·예시 접기를 확인하지 않는다');
  return 'hero = ownUpcomingAll[0] ?? (hasOwnPlan ? null : exampleUpcomingAll[0] ?? null) · own → aiCard → home-example-group · 내 일정 있으면 기본 접힘';
});

/* ③ */
check("③ 10-share-guest-transfer 중복 축약 — 게스트는 노란 상자 하나(share-guest-transfer) + 그 안 share-store-note 한 문장 · 계정만 회색 자동 저장 줄", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const noteIdx = ps.indexOf('data-testid="share-store-note"');
  ok(noteIdx > 0, 'share-store-note 가 없다');
  const guestIdx = ps.indexOf('{user.is_guest ? (', noteIdx - 600);
  ok(guestIdx > 0, '게스트 분기({user.is_guest ?)가 없다');
  const after = ps.slice(guestIdx, guestIdx + 3200);
  ok(/data-testid="share-guest-transfer"/.test(after) && /data-testid="share-store-note"/.test(after), '게스트 상자 안에 두 testid 가 함께 있지 않다');
  ok(/이 기기에만 자동 저장돼요 · 공유 전에 1\/2 백업 저장 → 2\/2 로그인 → 복원/.test(after), '게스트 통합 문구(백업 전)가 없다');
  ok(/1\/2 백업 저장됨 · 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮겨요/.test(after), '게스트 통합 문구(백업 후)가 없다');
  ok(/share-guest-transfer[\s\S]{0,600}share-store-note|share-store-note[\s\S]{0,600}share-guest-transfer/.test(after), '두 표시가 한 상자 안에 붙어 있지 않다');
  ok((ps.match(/share-store-note/g) ?? []).length === 2, `share-store-note 등장이 2곳(게스트용·계정용)이 아니다: ${(ps.match(/share-store-note/g) ?? []).length}`);
  const nonGuest = ps.slice(ps.indexOf(') : (', guestIdx), ps.indexOf(') : (', guestIdx) + 900);
  ok(/일정은 자동 저장돼요 · 기기를 바꾸려면 마이페이지에서 백업을 저장하고, 로그인 뒤 복원해요\./.test(nonGuest), '계정 사용자용 자동 저장 줄이 없다');
  ok((ps.match(/’백업 파일에서 복원’|‘백업 파일에서 복원’/g) ?? []).length <= 2, '백업·복원 문구가 과하게 반복된다');
  const live = read('scripts/v23100-live-shots.mjs');
  ok(/share-guest-transfer/.test(live) && /이 기기에만 자동 저장돼요/.test(live), '라이브 검사가 통합 문구를 확인하지 않는다');
  return '게스트: share-guest-transfer 노란 상자 하나(안에 share-store-note·자동 저장+1/2 백업→2/2 로그인→복원) · 계정: 회색 자동 저장 줄 1개';
});

/* ④ */
check("④ 카톡 요약 미리보기 잘림 해소 — 앞 110자+'…' 미리보기 · '요약 전체 보기' 토글(summary-toggle) · 펼치면 전체 · pb-3.5 · max-h 180 제거", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[summaryExpanded, setSummaryExpanded\] = useState\(false\);/.test(ps), 'summaryExpanded 상태가 없다');
  const preAt = ps.lastIndexOf('data-testid="summary-preview"');
  ok(preAt > 0, 'summary-preview 가 없다');
  const around = ps.slice(preAt - 700, preAt + 1400);
  ok(!/max-h-\[180px\]/.test(ps), '옛 max-h-[180px] 제한이 남았다');
  ok(/const summaryPreview = useMemo\(\(\) => \{/.test(ps), 'summaryPreview useMemo 가 없다');
  ok(/trimmed\.length <= 110/.test(ps) && /Array\.from\(trimmed\)\.slice\(0, 110\)/.test(ps) && /…/.test(ps), '앞 110자(코드 포인트) + … 미리보기 계산이 없다');
  ok(/data-expanded=\{summaryExpanded \? '1' : '0'\}/.test(around), 'data-expanded 표시가 없다');
  ok(/id="summary-preview"/.test(around), 'aria-controls 대상 id(summary-preview)가 없다');
  ok(/if \(!shareOpen\) setSummaryExpanded\(false\)/.test(ps), '시트 닫힘 시 접힘 초기화가 없다');
  ok(/\{summaryExpanded \? summaryText : summaryPreview\}/.test(around), '접힘/펼침에 따라 summaryPreview/summaryText 를 렌더하지 않는다');
  ok(/data-testid="summary-toggle"/.test(around) && /tr\('요약 전체 보기', 'Show full summary'\)/.test(around) && /tr\('요약 접기', 'Collapse summary'\)/.test(around), '요약 전체 보기/접기 토글이 없다');
  ok(/summaryText\.trim\(\)\.length > 110/.test(around), '긴 요약에서만 토글을 보여 주지 않는다');
  ok(/p-2\.5 pb-3\.5 text-\[12\.5px\] leading-relaxed text-ink-soft/.test(around), '미리보기 상자 하단 여백(pb-3.5)이 없다');
  const live = read('scripts/v23100-live-shots.mjs');
  ok(/summary-preview/.test(live) && /summary-toggle/.test(live) && /10b-share-summary/.test(live), '라이브 검사가 미리보기 말줄임·펼침을 확인하지 않는다');
  return "summaryPreview(앞 110자+'…') · summary-toggle '요약 전체 보기'→펼침(전체 · pb-3.5) · max-h 180 제거";
});

/* ⑤ */
check("⑤ 08-restore-preview 복원 일정 목록 — 가운뎃점 나열 대신 한 줄에 하나씩 불릿 목록 + '+ N건'", () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="restore-preview-titles"/.test(me), 'restore-preview-titles 가 없다');
  const tAt = me.indexOf('data-testid="restore-preview-titles"');
  const tBlock = me.slice(tAt - 300, tAt + 1900);
  ok(/<ul/.test(tBlock) && /data-testid="restore-preview-titles-list"/.test(tBlock), '목록이 <ul> 이 아니다');
  ok(/restorePreview\.planTitles\.slice\(0, 3\)\.map\(/.test(tBlock), '제목 최대 3개 map 이 아니다');
  ok(/<li key=\{\`\$\{index\}-\$\{title\}\`\}/.test(tBlock) && /rounded-full bg-brand/.test(tBlock), '한 줄에 하나씩 불릿 <li> 가 아니다');
  const ulBlock = tBlock.slice(tBlock.indexOf('<ul'), tBlock.indexOf('</ul>') + 5);
  ok(!/\.join\(' · '\)/.test(ulBlock), '가운뎃점 나열이 남았다');
  ok(/data-testid="restore-preview-titles-more"/.test(tBlock) && /restorePreview\.planTitles\.length - 3/.test(tBlock), "'+ N건' 줄이 없다");
  ok(/text-\[12\.5px\] font-semibold leading-snug text-ink/.test(tBlock), '제목 목록 12.5px text-ink 계약이 바뀌었다');
  ok(/text-\[12px\] font-bold[^"]*text-ink-soft" data-testid="restore-preview-titles-label"/.test(tBlock), '라벨이 12px 캡션 줄이 아니다');
  const live = read('scripts/v23100-live-shots.mjs');
  ok(/restore-preview-titles-list/.test(live) && /liveTitleTexts/.test(live) && /liveOnePerLine/.test(live), '라이브 검사가 줄별 목록을 확인하지 않는다');
  return 'ul[restore-preview-titles-list] > li(불릿·한 줄 하나) + li[restore-preview-titles-more]( + N건) · 가운뎃점 join 제거';
});

/* ⑥ */
check("⑥ 05c 견본 리포트 하단 안내 12px — sample-preview-footer 12px ink-soft · 문구 유지", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/className="mt-2\.5 text-center text-\[12px\] leading-relaxed text-ink-soft" data-testid="sample-preview-footer"/.test(sp), '하단 안내가 12px ink-soft 가 아니다');
  ok(/'지금은 전부 무료예요 · 팀 패스\(지금 무료 · 베타\)에서 내 일정으로 이 모양을 만들 수 있어요\.'/.test(sp), '하단 문구가 바뀌었다');
  ok(!/text-center text-\[11px\] leading-relaxed text-ink-soft/.test(sp), '옛 11px 안내가 남았다');
  const live = read('scripts/v23100-live-shots.mjs');
  ok(/sample-preview-footer/.test(live), '라이브 검사가 견본 하단 안내를 확인하지 않는다');
  return 'sample-preview-footer · 12px ink-soft(rgb(78,89,104)) · 문구 유지';
});

/* ⑦ */
check('⑦ 날씨 실패 폴백 보조 컷 — 라이브 검사가 Open-Meteo 429 mock → checklist-weather-fallback·retry 촬영', () => {
  const live = read('scripts/v23100-live-shots.mjs');
  ok(/checklist-weather-fallback/.test(live) && /checklist-weather-retry/.test(live), '라이브 검사가 날씨 폴백·재시도를 확인하지 않는다');
  ok(/429/.test(live) && /open-meteo/.test(live), '라이브 검사가 Open-Meteo 429 mock 을 쓰지 않는다');
  ok(/11-weather-fallback/.test(live), '날씨 폴백 보조 컷(11-weather-fallback)이 없다');
  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/data-testid="checklist-weather-fallback"/.test(cl) && /data-testid="checklist-weather-retry"/.test(cl), '폴백 줄·다시 시도 요소가 없다');
  return '라이브 11-weather-fallback: route 429 → checklist-weather-fallback + checklist-weather-retry 촬영';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/ChecklistTab.tsx'),
    code('src/components/plan/TravelBar.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/SamplePreviewSheet.tsx'),
    code('src/lib/weather.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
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
console.log(`\n==== v23.100 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
