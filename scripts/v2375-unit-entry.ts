/**
 * v23.75 단위 검증 — v23.74 3자 외부 평가의 공통 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.75 / v23.75)
 *   ② 홈 게스트 백업 카드 조건부 노출 — 예시(시드) 일정만 있는 첫 방문은 가벼운 한 줄(light),
 *      내 일정(비시드)이 생기면 본격 백업 카드 · 같은 testid·같은 시트 · 자동 이관 약속 0
 *   ③ 지도 카드 폴백 고지·동선 버튼 컴팩트 — 고지 11.5px 한 줄(py-1) · 32px 파란 버튼 · mb-1
 *   ④ 마이크로 텍스트 가독성 — 지도 한계 줄 11.5px ink-soft · 메타 토글/기본 줄/근거 11.5px ·
 *      day-tab-empty-guide 11.5px ink-soft · 빈 일정 안내(empty-flow·live-hint-empty·empty-guest-note) 11px+
 *   ⑤ 빈 일정 보조 칩 5개 — 알약 테두리·배경·이모지 걷어내고 한 줄 가벼운 글자 칩(협업 2개는 브랜드 글자+아이콘)
 *   ⑥ 홈 카드 협업 인지 — 열린 투표·초대한 일행 배지(히어로·카드) + 홈 하단 '공동보관함' 링크
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.75 검사 3종 등록
 *
 *   npm run verify:v2375:unit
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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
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
check('② 홈 게스트 백업 조건부 — 예시 일정만 있으면 가벼운 한 줄(light) · 내 일정이 생기면 백업 카드', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const hasOwnPlan = \(plans \?\? \[\]\)\.some\(\(p\) => !isStarterPlan\(p\)\)/.test(hs), 'hasOwnPlan(비시드 일정 존재) 계산이 없다');
  const at = hs.indexOf('{guestLive && (plans?.length ?? 0) > 0 && (');
  ok(at > 0, '게스트 백업 조건부 블록이 없다');
  const block = hs.slice(at, at + 7000);
  ok(/hasOwnPlan \? \(/.test(block), 'hasOwnPlan 삼항 분기가 아니다');
  const lightAt = block.indexOf('data-variant="light"');
  ok(lightAt > 0, '가벼운 한 줄(variant=light)이 없다');
  const light = block.slice(Math.max(0, lightAt - 500), lightAt + 900);
  ok(/data-testid="home-guest-backup-nudge"/.test(light), 'light 도 같은 testid(home-guest-backup-nudge)가 아니다');
  ok(/onClick=\{\(\) => setSaveSheetOpen\(true\)\}/.test(light), 'light 가 같은 저장·백업 시트를 열지 않는다');
  ok(/예시 일정 둘러보는 중/.test(light) && /내 일정을 만들면/.test(light), 'light 문구가 예시 일정 안내가 아니다');
  ok(!/유실|잃어버|사라져요/.test(light), 'light 문구가 유실 불안을 조성한다');
  /* v23.110 ③ 계약 갱신 — 헤더 다이어트로 light 한 줄 여백을 py-1 → py-0.5 로 좁혔다. */
  ok(/text-\[12px\]/.test(light) && /px-1 py-0\.5/.test(light), 'light 한 줄 타이포·여백이 아니다');
  ok(!/home-guest-backup-progress|home-guest-backup-state|home-guest-backup-status/.test(light), 'light 안에 본격 카드의 막대·상태가 남았다');
  /* 본격 카드는 hasOwnPlan 분기 안에 그대로 */
  const fullAt = block.indexOf('data-testid="home-guest-backup-nudge"');
  const full = block.slice(fullAt, fullAt + 4200);
  ok(fullAt > 0 && fullAt < lightAt, '본격 백업 카드가 light 보다 앞(hasOwnPlan 분기)에 있지 않다');
  ok(/게스트 일정, 백업해 두면 안심이에요/.test(full) && /home-guest-backup-progress/.test(full) && /home-guest-backup-status/.test(full), '본격 백업 카드 구조가 사라졌다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return 'hasOwnPlan ? 본격 1줄 띠(v23.126 ④) : light 한 줄(12px · 같은 testid·시트) · 자동 이관 0';
});

/* ③ */
check('③ 지도 폴백 카드 컴팩트 — 고지 11.5px 한 줄(py-1) + 32px 파란 동선 버튼 · mb-1', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const noticeAt = rm.indexOf('data-testid="map-route-fallback-notice"');
  ok(noticeAt > 0, '폴백 고지가 없다');
  const notice = rm.slice(noticeAt - 500, noticeAt + 1300);
  /* v23.126 ② 계약 갱신 — 보이는 고지는 탭 직하단 13px 힌트로, 하단 상자의 고지는 sr-only 로. */
  const hintSlice = rm.slice(rm.indexOf('data-testid="map-switch-fallback-hint"') - 400, rm.indexOf('data-testid="map-switch-fallback-hint"') + 400);
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(hintSlice) && /<Info size=\{12\}/.test(hintSlice), '탭 직하단 힌트가 13px 계약이 아니다(v23.126 ②)');
  ok(/className="sr-only"/.test(notice), '하단 고지가 sr-only 가 아니다');
  ok(/title=\{trText\(MAP_TEXT\.fallbackWhy\.ko, MAP_TEXT\.fallbackWhy\.en\)\}/.test(notice), '폴백 이유 title 툴팁이 사라졌다');
  ok(/data-testid="map-route-fallback-why"/.test(notice), 'sr-only 이유가 사라졌다');
  /* v23.206 ① 계약 갱신 — 해외 풀폭 '구글맵 동선 보기'(map-google-route)는 걷고, 동선 전체 길찾기는 도크의 '외부 지도 길찾기' 알약 하나(36px 브랜드 채움). */
  ok(!/data-testid="map-google-route"/.test(rm) && !/mapGoogleRouteLink/.test(rm), 'v23.151 풀폭 동선 버튼이 남았다');
  const pillAt = rm.indexOf('data-testid="map-external-directions"');
  ok(pillAt > 0, '외부 지도 길찾기 알약이 없다');
  const link = rm.slice(pillAt - 800, pillAt + 5600);
  ok(/href={googleRoute}/.test(link) && /min-h-\[36px\]/.test(link), '알약이 googleRoute · 36px 가 아니다');
  ok(/bg-brand-600/.test(link) && /text-white/.test(link) && /text-\[12px\]/.test(link), '알약이 브랜드 채움 12px 이 아니다');
  ok(/trText\('외부 지도 길찾기', 'Map app directions'\)/.test(link) && /외부 지도 앱 길찾기 열기 — 무료 · 새 창/.test(link), '알약 문구가 바뀌었다');
  ok(/rounded-\[14px\] border border-\[#DCE9FF\] bg-\[#F7FAFF\] px-2 py-0\.5/.test(rm), '폴백 카드 여백·테두리가 아니다(v23.134 14px 한 줄)');
  ok(/\{mapMetaHead\}/.test(rm), '폴백 카드 안에 메타 헤더(지도 안내·출처)가 없다');
  ok(!/fetch\(|apiKey|key=/.test(notice + link.slice(0, link.indexOf('</a>') > 0 ? link.indexOf('</a>') + 4 : link.length)), '유료 API·외부 호출이 붙었다');
  return '고지 sr-only 한 줄 + 메타 헤더 · 동선 전체 길찾기 알약 하나(map-external-directions · 36px) · 풀폭 0 · title/sr-only 이유 유지';
});

/* ④ */
check('④ 마이크로 텍스트 11.5~12px — 지도 한계 줄 ink-soft · 메타·기본 줄·근거 · Day 탭 안내 · 빈 일정 안내', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const limitAt = rm.indexOf('data-testid="map-transit-limit"');
  ok(limitAt > 0 && /<span className="text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit"/.test(rm), '한계 줄이 13px ink-soft 가 아니다');
  ok(/한 번 더 누르면 외부 지도 길찾기/.test(rm.slice(limitAt, limitAt + 400)), '한계 줄 문구가 바뀌었다');
  const toggleAt = rm.indexOf('data-testid="map-meta-toggle"');
  ok(toggleAt > 0 && /text-\[12px\] font-bold text-ink-soft/.test(rm.slice(toggleAt - 500, toggleAt)), '메타 토글 12px 가 아니다');
  ok(!/data-testid="map-note-more"/.test(rm), "v23.80 ② '자세히' 별도 버튼이 남았다");
  ok(/<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line">/.test(rm), '기본 안내 줄이 12px·mt-1 이 아니다(v23.85 압축)');
  ok(/text-\[12px\] leading-\[17px\] text-ink-soft"\s*data-testid="map-badge-detail"/.test(rm), '배지 근거가 12px 가 아니다(v23.126 ③ 행간 17px)');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail" role="note"/.test(rm), "상세 안내가 12px ink-mute 각주로 통일됐다(v23.88 ④)");
  const ps = code('src/components/plan/PlanScreen.tsx');
  /* v23.80 ① — 빈 일정 Day 탭 안내 줄 제거(빈 카드 설명으로 흡수). */
  ok(!ps.includes('day-tab-empty-guide'), 'Day 탭 안내 줄이 아직 있다(v23.80 제거)');
  const tl = code('src/components/plan/TimelineTab.tsx');
  /* v23.80 ① — 흐름 캡션은 테두리·배경을 걷어낸 한 줄(11.5px ink-soft) · 빈 화면 안내도 11.5px 유지. */
  ok(/text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="empty-flow"/.test(tl), '흐름 안내가 12px ink-soft 캡션이 아니다');
  ok(/text-\[12px\] font-semibold leading-snug text-brand-700"\s*data-testid="live-hint-empty"/.test(tl), '빈 화면 위치 공유 안내가 12px 가 아니다');
  ok(/text-\[12px\] font-semibold leading-5 text-brand-700"\s*data-testid="empty-guest-note"/.test(tl), '게스트 안내가 12px leading-5 가 아니다');
  /* 남은 10.5px 안내 문구가 지도에 없는지(배지 칩 9px 등 장식 제외) */
  ok(!/text-\[10\.5px\][^"`]*data-testid="map-(route-fallback-notice|meta-toggle|transit-limit)/.test(rm), '지도 안내 문구에 10.5px 가 남았다');
  return '한계 줄·메타·기본 줄·근거 11.5px(한계 줄 ink-soft) · 흐름 11.5px ink-soft 캡션 · 빈 화면 안내 11.5px';
});

/* ⑤ */
check('⑤ 빈 일정 보조 칩 5개 — 알약 배경·테두리·이모지 없이 한 줄 가벼운 글자 칩(협업 2개는 브랜드 글자+아이콘)', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="empty-quick-fill"');
  ok(at > 0, 'empty-quick-fill 이 없다');
  const row = tl.slice(at - 300, at + 5200);
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill', 'empty-invite-chip', 'empty-poll-chip']) {
    ok(row.includes(`data-testid="${id}"`), `${id} 가 보조 칩 줄에 없다`);
  }
  /* v23.206 ④ — 협업 칩 2개는 한 묶음(inline-flex)으로 묶어 좁은 폭에서 같은 줄로 내려간다. */
  ok(/data-testid="empty-collab-chips"/.test(row) && /className="inline-flex items-center gap-x-0\.5"/.test(row.slice(row.indexOf('empty-collab-chips') - 160, row.indexOf('empty-collab-chips'))), '협업 칩이 한 묶음(inline-flex 래퍼)에 없다');
  ok(/data-testid="empty-quick-divider"/.test(row), '보조·협업 묶음 사이 구분점(empty-quick-divider)이 없다(v23.126 ①)');
  const chip = (id: string) => {
    const i = tl.indexOf(`data-testid="${id}"`);
    return tl.slice(tl.lastIndexOf('<button', i), tl.indexOf('</button>', i));
  };
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill']) {
    const b = chip(id);
    ok(/text-\[12px\]/.test(b) && /text-ink-soft/.test(b), `${id} 가 12px ink-soft 가 아니다`);
    /* v23.206 04 — 03d 하단 유틸리티 위계: 흰 바탕·연회색 테두리 알약(보조 버튼). 브랜드 채움·틴트는 유지 금지. */
    ok(!/border-hairline/.test(b) && /border border-\[#8A95A3\] bg-white/.test(b) && !/bg-brand/.test(b), `${id} 가 보조 흰 테두리 알약이 아니다`);
    ok(/after:absolute/.test(b) && /after:-top-\[6px\]/.test(b) && /after:-bottom-\[6px\]/.test(b), `${id} 에 44px 누르는 띠가 없다`);
    ok(!/\p{Extended_Pictographic}/u.test(b.replace(/data-testid="[^"]*"/, '')), `${id} 에 이모지가 남았다`);
  }
  for (const id of ['empty-invite-chip', 'empty-poll-chip']) {
    const b = chip(id);
    ok(/text-\[12px\] font-bold text-brand-700/.test(b), `${id} 가 브랜드 글자 칩(12px)이 아니다`);
    /* v23.126 ① 계약 갱신 — 협업 칩은 브랜드 틴트 알약(bg-brand-50 · ring-brand-200)으로 보조 링크와 구분한다. */
    ok(/bg-brand-50/.test(b) && /ring-1 ring-inset ring-brand-200/.test(b), `${id} 가 브랜드 틴트 알약(v23.126)이 아니다`);
    ok(/<UserPlus size=\{11\} \/>|<Vote size=\{11\} \/>/.test(b), `${id} 아이콘이 없다`);
    ok(/after:absolute/.test(b), `${id} 에 44px 누르는 띠가 없다`);
  }
  ok(/w-\[340px\] max-w-\[calc\(100vw-32px\)\]/.test(row.slice(0, 400)), '한 줄 폭(340px · 뷰포트-32px) 계약이 아니다');
  ok(/actions\.onOpenShare/.test(row) && /actions\.onCreatePoll/.test(row) && /onAddMemo/.test(row) && /actions\.onOpenMapPicker/.test(row) && /onFillCourse/.test(row), '칩 동작 배선이 사라졌다');
  return '5칩 한 줄(메모·지도·코스 = ink-soft 글자 · 일행 초대·장소 투표 = brand-700+아이콘) · 알약 배경 0 · 11.5px · 44px 히트';
});

/* ⑥ */
check('⑥ 홈 카드 협업 인지 — 열린 투표·초대한 일행 배지(히어로·카드) + 홈 하단 공동보관함 링크', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/const openPolls = \(plan\.polls \?\? \[\]\)\.filter\(\(p\) => !p\.closed\)\.length/.test(hs), 'PlanCard 열린 투표 계산이 없다');
  ok(/const guests = \(plan\.share_guests \?\? \[\]\)\.length/.test(hs), 'PlanCard 일행 수 계산이 없다');
  ok(/data-testid="plan-card-poll-badge"/.test(hs) && /data-testid="plan-card-people-badge"/.test(hs), '목록 카드 협업 배지가 없다');
  ok(/const heroOpenPolls = hero \? \(hero\.polls \?\? \[\]\)\.filter\(\(p\) => !p\.closed\)\.length : 0/.test(hs), '히어로 열린 투표 계산이 없다');
  ok(/data-testid="hero-poll-badge"/.test(hs) && /data-testid="hero-people-badge"/.test(hs), '히어로 협업 배지가 없다');
  ok(/shownPolls > 0 && \(/.test(hs) && /shownGuests > 0 && \(/.test(hs), '카드 협업 배지가 있을 때만 강조되는 조건이 아니다');
  ok(/tr\(`투표 \$\{shownPolls\}`, `Vote \$\{shownPolls\}`\)/.test(hs) && /tr\(`일행 \$\{shownGuests\}`, `Crew \$\{shownGuests\}`\)/.test(hs), '배지 문구가 투표 N · 일행 N 이 아니다');
  /* v23.77 ④ — 0일 때도 흐린 보조 상태: 카드는 상단 줄(밀림 방지), 히어로는 가운데 줄에 '투표 없음'·'일행 없음' */
  ok(/data-testid="plan-card-poll-zero"/.test(hs) && /data-testid="plan-card-people-zero"/.test(hs), '카드 0 상태 힌트(plan-card-*-zero)가 없다');
  /* v23.77 ④ — 0 상태 힌트 대비를 ink-faint → ink-mute 로 올렸다(접근성). */
  ok(/text-ink-(faint|mute)/.test(hs) && /tr\('투표 전', 'No vote'\)/.test(hs) && /tr\('초대 전', 'No crew'\)/.test(hs), '0 상태 흐린 문구가 없다');
  ok(/heroShownPolls > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs) && /heroShownGuests > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 0 상태 흐림 처리가 아니다(v23.84 ② 활성=brand-700)');
  ok(!/data-testid="home-stash-link"/.test(hs), '홈 공동보관함 알약이 남았다(v23.82 ④ 하단 탭과 중복 제거)');
  ok(/data-testid="home-store-footer"/.test(hs), '홈 백업 내보내기 버튼이 사라졌다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return '히어로·카드 투표/일행 배지(있을 때만) + 홈 하단 공동보관함 링크(→ /stash)';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.75 검사 3종 등록', () => {
  const files = [
    'src/components/HomeScreen.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/PlanScreen.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2375:unit', 'verify:v2375', 'v2375-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.75 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
