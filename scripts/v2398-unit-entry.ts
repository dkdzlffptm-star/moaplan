/**
 * v23.99 단위 검증 — 외부 평가 v23.97 후보(무료 범위)와 Gemini Pro 교차검증 [하]/[제안]을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.99 / v23.99) · 검사 3종 등록
 *   ② 03c 지도 폴백 설명 상자 문구 동기화 — RouteMap sourceDetail 이 폴백(activeMap basic · storedChoice !== basic)일 때
 *      'OpenStreetMap(오픈스트리트맵) · 구글맵이 지금 안 떠서 기본 지도로 보는 중이에요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.'
 *      · 출처 배지 title·근거 상자 모두 sourceDetail · fallbackNotice 첫 줄·fallbackWhy(46자) 계약 유지
 *   ③ 05c 견본 리포트 무료 반복 정리 — '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.' (v23.108 계약 갱신 · 옛 '팀 패스(지금 무료 · 베타)' 0)
 *   ④ 페이월 '베타' 표시 한 곳 — 기준 줄 '지금은 베타 기간 · 이 기기 1대에서 30일 체험' 만 · CTA '30일 체험 켜기' ·
 *      칩 '지금 무료 · 실결제 없음' · 약관 밖 '베타' 1회 · 고지에 베타 0
 *   ⑤ 05h 랜드마크 후속 배너 지연 — Toast topActive · PlanScreen landmarkFollowUpReady + 4200ms 안전 타이머 ·
 *      TimelineTab 에는 준비된 뒤에만 전달 · 라이브 스크립트가 토스트 동안(배너 0)과 토스트 뒤(배너 1)를 각각 실측
 *   ⑥ 접근성·정리(교차검증 [하]/[제안]) — PlaceDetailSheet 장식 아이콘 aria-hidden(MapPin·Maximize2·Check·Loader2·Plus) ·
 *      MapOpenRow Navigation 12px + aria-hidden · ExternalLink aria-hidden · ProModal PlanOption 미사용 hint/hintSub 필드 제거
 *   ⑦ PlanScreen 게스트 띠 접근 이름을 화면 문구와 일치('이 기기에만 있어요 · 백업 받기 안내 열기')
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v2398:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.99 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.108', BUILD_TAG);
  ok(pkg.version === '0.8.108', pkg.version);
  for (const name of ['verify:v2398:unit', 'verify:v2398', 'v2398-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check('② 03c 지도 폴백 설명 상자 문구 동기화 — 폴백일 때 OSM 근거 상자에 이유·추정 한계(거리·도보 어림값 · 영업시간·평점 없음) · 배지 title 도 같은 값', () => {
  ok(MAP_TEXT.fallbackNotice.ko === '기본 지도로 보는 중 · 핀과 동선은 그대로예요', 'fallbackNotice 첫 줄 계약이 바뀌었다');
  ok(/구글맵이 지금 안 떠서예요/.test(MAP_TEXT.fallbackWhy.ko) && /거리·도보는 어림값/.test(MAP_TEXT.fallbackWhy.ko) && /영업시간·평점은 담기지 않아요/.test(MAP_TEXT.fallbackWhy.ko), 'fallbackWhy 계약이 바뀌었다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/if \(activeMap === 'basic' && storedChoice !== 'basic'\)/.test(rm), '폴백(기본 지도) 분기가 없다');
  ok(/OpenStreetMap\(오픈스트리트맵\) · 구글맵이 지금 안 떠서 기본 지도로 보는 중이에요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\./.test(rm), '폴백 OSM 설명 상자 문구가 fallbackWhy 와 동기화되지 않았다');
  ok(/Distances and walk times are estimates, and hours and ratings are not included\./.test(rm), '영문 설명 상자에 추정 한계가 없다');
  ok(/return BADGE_DETAIL\.source;/.test(rm), '비폴백 OSM 설명이 사라졌다');
  ok(/title=\{trText\(sourceDetail\.ko, sourceDetail\.en\)\}/.test(rm), '출처 배지 title 이 sourceDetail 을 쓰지 않는다');
  const detailAt = rm.indexOf("? trText(sourceDetail.ko, sourceDetail.en)");
  ok(detailAt > 0 && /badgeDetail === 'source'/.test(rm.slice(detailAt - 120, detailAt)), '근거 상자가 sourceDetail 을 보여 주지 않는다');
  ok(/\[activeMap, storedChoice\]/.test(rm), 'sourceDetail 의존성에 storedChoice 가 없다');
  const live = read('scripts/v2398-live-shots.mjs');
  ok(/③-a 라이브 03c/.test(live) && /구글맵이 지금 안 떠서/.test(live) && /거리·도보는 어림값/.test(live), '라이브 검사가 03c 폴백 문구를 확인하지 않는다');
  return '폴백 OSM 상자 = OpenStreetMap(오픈스트리트맵) · 구글맵이 지금 안 떠서 기본 지도로 보는 중이에요. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요. · 배지 title 도 sourceDetail';
});

/* ③ */
check("③ 05c 견본 리포트 무료 반복 정리 — '지금은 전부 무료예요 · 팀 패스(지금 무료 · 베타)…' → '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.'", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/'베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요\.'/.test(sp), '견본 리포트 하단 문구가 바뀌지 않았다');
  ok(/During the beta, turn on Team Pass to make this from your own plan\./.test(sp), '견본 리포트 하단 영문이 바뀌지 않았다');
  ok(!/팀 패스\(베타 무료\)/.test(sp), "옛 '팀 패스(베타 무료)' 가 남았다");
  const live = read('scripts/v2398-live-shots.mjs');
  ok(/베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요\\\./.test(live) && /팀 패스\\\(베타 무료\\\)/.test(live), '라이브 검사가 견본 하단 용어를 확인하지 않는다');
  return "'베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.'";
});

/* ④ */
check("④ 페이월 '베타' 표시 한 곳 — 기준 줄만 · CTA '30일 체험 켜기' · 칩 '지금 무료 · 실결제 없음' · 약관 밖 베타 1회", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\('30일 체험 켜기', 'Start the 30-day trial'\)/.test(pro), "CTA 가 '30일 체험 켜기' 가 아니다");
  ok(/tr\('지금 무료 · 실결제 없음', 'Free now · no real payment'\)/.test(pro), "칩이 '지금 무료 · 실결제 없음' 이 아니다");
  ok(!/베타 30일 무료 체험/.test(pro), "옛 CTA '베타 30일 무료 체험' 이 남았다");
  ok(!/베타 · 실결제 없음/.test(pro), "옛 칩 '베타 · 실결제 없음' 이 남았다");
  ok(/tr\('지금은 베타 기간 · 이 기기 1대에서 30일 체험', 'Beta period now · 30-day trial on this device'\)/.test(pro), '기준 줄(지금)이 바뀌었다');
  ok(/tr\('출시 후 1명 결제로 최대 10명 · 유료 전환 예정', 'After launch: one payer, up to 10 people · paid plan'\)/.test(pro), '기준 줄(출시 후)이 바뀌었다');
  ok(/tr\(\s*'누르면 30일 기능이 바로 켜져요',\s*'Turns on 30-day features right away',\s*\)/.test(pro), 'CTA 아래 한 줄이 바뀌었다(v23.99 한 문장 고정)');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  const betaStrings = [...outsideTerms.matchAll(/tr\('([^']*)'[^)]*\)/g)].map((m) => m[1]).filter((t) => t.includes('베타'));
  ok(betaStrings.length === 4 && betaStrings.filter((t) => /팀 패스 체험 중|체험을 껐어요|체험 끄기/.test(t)).length === 3 && betaStrings.some((t) => t === '지금은 베타 기간 · 이 기기 1대에서 30일 체험'), `약관 밖 '베타' 문구가 예상과 다르다: ${JSON.stringify(betaStrings)}`);
  /* 무료 사용자 페이월 화면(pro 체험 중 상태 3곳 제외)에서 보이는 '베타' 는 기준 줄 한 곳뿐이다. */
  const paywallBeta = betaStrings.filter((t) => !/팀 패스 체험 중|체험을 껐어요|체험 끄기/.test(t));
  ok(paywallBeta.length === 1 && paywallBeta[0] === '지금은 베타 기간 · 이 기기 1대에서 30일 체험', `페이월 화면 '베타' 표시가 1곳이 아니다: ${JSON.stringify(paywallBeta)}`);
  ok(/3,900원/.test(outsideTerms) && (outsideTerms.match(/3,900원/g) ?? []).length === 1, '약관 밖 3,900원 표기가 1곳이 아니다');
  const live = read('scripts/v2398-live-shots.mjs');
  ok(/⑥e 라이브 페이월 '베타' 표시 한 곳/.test(live), '라이브 검사가 보이는 베타 1곳을 확인하지 않는다');
  return "기준 줄 '지금은 베타 기간 · 이 기기 1대에서 30일 체험'(베타 1곳) · CTA '30일 체험 켜기' · 칩 '지금 무료 · 실결제 없음' · 약관 밖 3,900원 1곳";
});

/* ⑤ */
check('⑤ 05h 랜드마크 후속 배너 지연 — 토스트(topActive) 동안 배너를 미루고 토스트가 사라지면 표시(4.2초 안전 타이머) · 라이브가 토스트 동안/뒤 각각 실측', () => {
  const toast = code('src/components/ui/Toast.tsx');
  ok(/topActive: boolean;/.test(toast), 'ToastContext 에 topActive 가 없다');
  ok(/const topActive = Boolean\(toast && toast\.placement === 'top'\);/.test(toast) && /useMemo\(\(\) => \(\{ show, topActive \}\), \[show, topActive\]\)/.test(toast), 'topActive 가 상단 알약 상태를 따르지 않는다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[landmarkFollowUpReady, setLandmarkFollowUpReady\] = useState\(false\);/.test(ps), 'landmarkFollowUpReady 상태가 없다');
  ok(/!landmarkFollowUpReady && !toast\.topActive/.test(ps), '토스트가 사라진 뒤 배너를 깨우는 효과가 없다');
  ok(/window\.setTimeout\(\(\) => \{\s*landmarkFollowTimer\.current = null;\s*setLandmarkFollowUpReady\(true\);\s*\}, 4200\)/.test(ps), '4.2초 안전 타이머가 없다');
  ok(/setLandmarkFollowUpReady\(false\);/.test(ps), '안내를 새로 열 때 준비 상태를 되돌리지 않는다');
  ok(/landmarkFollowUp=\{landmarkFollowUp && landmarkFollowUpReady \? landmarkFollowUp : null\}/.test(ps), 'TimelineTab 에 준비된 뒤에만 배너를 넘기지 않는다');
  ok(/clearLandmarkFollowTimer/.test(ps), '타이머 정리가 없다');
  const live = read('scripts/v2398-live-shots.mjs');
  ok(/⑤f-0 라이브 랜드마크 1탭 직후\(토스트 동안\).*배너 지연/.test(live), '라이브 검사에 토스트 동안 배너 지연 실측이 없다');
  ok(/duringToast\.bannerNow === false/.test(live), '토스트 동안 배너 0 을 확인하지 않는다');
  ok(/⑤f 라이브 랜드마크 후속 안내\(토스트가 사라진 뒤\)/.test(live), '토스트가 사라진 뒤 배너 실측이 없다');
  ok(/duringToast\.toast !== null && followLive\.toast === null && Boolean\(followLive\.strip\)/.test(live), '토스트 1 → 0 · 배너 0 → 1 순서를 확인하지 않는다');
  return 'Toast topActive · landmarkFollowUpReady + 4200ms · 토스트 동안 배너 0(미니 칩만) → 토스트 뒤 배너 1';
});

/* ⑥ */
check('⑥ 접근성·정리(교차검증 [하]/[제안]) — PlaceDetailSheet 아이콘 aria-hidden · MapOpenRow Navigation 12px + aria-hidden · PlanOption hint/hintSub 제거', () => {
  const pd = code('src/components/place/PlaceDetailSheet.tsx');
  ok(/<MapPin size=\{9\} aria-hidden="true" \/> \{region\}/.test(pd), '지역 배지 MapPin 에 aria-hidden 이 없다');
  ok(/<Maximize2 size=\{12\} strokeWidth=\{2\.6\} aria-hidden="true" \/>/.test(pd), '썸네일 Maximize2 에 aria-hidden 이 없다');
  ok(/<Maximize2 size=\{10\} strokeWidth=\{2\.6\} aria-hidden="true" \/> \{tr\('지도 크게 보기', 'Full map'\)\}/.test(pd), "'지도 크게 보기' Maximize2 에 aria-hidden 이 없다");
  ok(/<Check size=\{16\} aria-hidden="true" \/>/.test(pd) && /<Plus size=\{16\} aria-hidden="true" \/>/.test(pd) && /<Loader2 size=\{16\} className="animate-spin motion-reduce:animate-none" aria-hidden="true" \/>/.test(pd), '담기 버튼 아이콘 aria-hidden 누락');
  const mo = code('src/components/map/MapOpenRow.tsx');
  ok(/<Navigation size=\{12\} className="shrink-0 text-brand" aria-hidden="true" \/>/.test(mo), 'MapOpenRow Navigation 이 12px aria-hidden 이 아니다');
  ok(/<ExternalLink size=\{9\} className="opacity-60" aria-hidden="true" \/>/.test(mo), 'ExternalLink 아이콘에 aria-hidden 이 없다');
  const pro = code('src/components/ProModal.tsx');
  ok(!/hint\?: \{ ko: string; en: string \}/.test(pro) && !/hintSub\?: \{ ko: string; en: string \}/.test(pro), 'PlanOption 에 미사용 hint/hintSub 필드가 남았다');
  return 'PlaceDetailSheet MapPin·Maximize2·Check·Loader2·Plus aria-hidden · MapOpenRow Navigation 12px aria-hidden · ExternalLink aria-hidden · PlanOption hint/hintSub 제거';
});

/* ⑦ */
check("⑦ PlanScreen 게스트 띠 접근 이름이 화면 문구와 일치 — '이 기기에만 있어요 · 백업 받기 안내 열기'", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/aria-label=\{tr\('이 기기에만 있어요 · 백업 받기 안내 열기', 'On this device only — open the backup guide'\)\}/.test(ps), '게스트 띠 열기 버튼의 접근 이름이 화면 문구와 다르다');
  ok(!/이 기기에만 저장 중 — 백업 받기 안내 열기/.test(ps), '옛 접근 이름이 남았다');
  ok(/tr\('이 기기에만 있어요', 'On this device only'\)/.test(ps) && /tr\('백업 받기', 'Back up'\)/.test(ps), '띠 화면 문구가 사라졌다');
  return "'이 기기에만 있어요' + '백업 받기' 와 접근 이름 '이 기기에만 있어요 · 백업 받기 안내 열기' 일치";
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · 게스트 띠 직행 유지', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/place/PlaceDetailSheet.tsx'),
    code('src/components/map/GoogleMapView.tsx'),
    code('src/components/map/LeafletMap.tsx'),
    code('src/components/map/MapOpenRow.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const \[saveInfoFromStrip, setSaveInfoFromStrip\] = useState\(false\);/.test(ps), '게스트 띠 직행 상태가 사라졌다');
  ok(/setSaveInfoFromStrip\(true\)/.test(ps), '게스트 띠·미니 칩이 strip 이유로 시트를 열지 않는다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-backup"/.test(gs) && /data-testid="guest-sheet-link-google"/.test(gs), '게스트 시트 저장·로그인 버튼이 사라졌다');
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
  return `무료 범위·자동 이관 0 · 게스트 띠 직행 유지 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.99 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
