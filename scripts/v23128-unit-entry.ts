/**
 * v23.132 단위 검증 — v23.127 3자 외부 평가(가중 8.4 · Gemini 9.0 / GPT 8.5 / Haiku 8.1 · 목표 9.5) 후보 5건을 무료·웹 범위에서 보완.
 *   ① 07-second-plan-nudge 토스트 — 두 줄(65px)을 1줄로 줄이고 anchorAbove('empty-quick-fill')로 하단 칩 줄 바로 위에 동적 고정 → AI 코스 버튼·하단 칩 모두 겹침 0 (390/360)
 *   ② 06b 복원 완료 배너 — '다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요' 팁 한 줄(restore-complete-file-tip · 12px · leading-[15px]) + 배너 h ≤ 170 계약 유지(py-2·mt-0)
 *   ③ 해외 장소 평점 없음 다음 행동 — item-data-source · place-data-source 해외 문구 'OSM · 평점 없음 · 구글맵에서 열기 · 직선거리 추정' (360 248px 안 1줄)
 *   ④ 360 대역 상단 제목 한 줄 — h1 max-[380px]:text-[15px] (line-clamp-2 유지)
 *   ⑤ Google 배지 여유 — 출처 표기 '지도 · 구글 / 카카오' 한글화(trText) → 390px 배지 한 줄 여유 7→30px대
 *   ⑥ (GPT 제안) 첫 일정 완료 안내 단순화·운영 지표 수집 — 기존 3단계 흐름 안내·빈 일정 흐름·첫 일정 토스트로 이미 단순화되어 중복·새 수집 0 (근거 기록)
 *   ⑦ 라이브·1x 등록(v23128-live 경로) · 검사 3종 등록
 *   ⑧ 버전·서비스워커 일치(0.8.132 / v23.132)
 *   ⑨ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23128:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { LAYOUT } from '../src/lib/layout';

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
check("① 07-second-plan-nudge 토스트 — 1줄 '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원' + 상단 컴팩트 알약(placement top) ×2 경로 · 헤더 자리 확보(spacer) · 아래 영역 겹침 0", () => {
  ok(LAYOUT.toastLiftSecondPlanNudge === 96, 'lift 상수가 바뀌었다');
  const n = code('src/components/NewPlanSheet.tsx');
  ok((n.match(/일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원'/g) ?? []).length === 2, '1줄 문구가 두 경로에 없다');
  ok(!n.includes('복원으로 계정에 옮겨 두세요'), '옛 두 줄 문구가 남았다');
  ok((n.match(/duration: 4600, placement: 'top', hint: false/g) ?? []).length === 2, "placement: 'top'·hint:false 가 두 경로에 없다");
  const tt = code('src/components/ui/Toast.tsx');
  ok(tt.includes('hint?: boolean') && tt.includes("options.placement === 'top' && !options.action && options.hint !== false"), 'Toast hint:false 옵션이 없다');
  ok(!/lift: LAYOUT\.toastLiftSecondPlanNudge/.test(n), '옛 하단 lift 가 남아 있다');
  ok(!n.includes("import { LAYOUT } from '../lib/layout';"), '쓰지 않는 LAYOUT import 가 남았다');
  const t = code('src/components/ui/Toast.tsx');
  ok(t.includes("toast?.placement === 'top'") && t.includes('data-top-toast'), 'Toast 상단 알약 배치·자리 표시가 없다');
  ok(t.includes("'max-w-full rounded-full px-3.5 py-2 text-[13px] font-bold shadow-md'"), '상단 알약 컴팩트 스타일이 바뀌었다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes('data-plan-toast-spacer'), '일정 헤더 자리 확보 상자(plan-toast-spacer)가 없다');
  const css = read('src/index.css');
  ok(css.includes("html[data-top-toast='1'] .plan-toast-spacer") && css.includes("html[data-top-toast='hint'] .plan-toast-spacer"), '상단 토스트 자리 확보 CSS 가 없다');
  return "1줄 문구 ×2 · placement top ×2 · 4600ms · Toast 상단 알약 + plan-toast-spacer(38/56) · 하단 lift 제거";
});

/* ② */
check("② 06b 복원 완료 배너 — 임시 .json 정리 팁 한 줄(restore-complete-file-tip · 12px · leading-[15px]) · 배너 h 계약(≤170) 유지용 py-2·mt-0", () => {
  const st = code('src/components/SettingsScreen.tsx');
  ok(/<p className="mt-0\.5 text-\[12px\] leading-\[15px\] text-\[#0B6B4F\]\/75" data-testid="restore-complete-file-tip">/.test(st), '팁 줄 클래스·testid 가 다르다');
  ok(st.includes("tr('다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요', 'The temporary .json left in Downloads can be deleted now')"), '팁 문구가 다르다');
  ok(/<section className="rounded-2xl border border-\[#BFE3D2\] bg-\[#F2F8F4\] px-2\.5 py-2" data-testid="restore-complete-notice">/.test(st), '배너 여백(py-2) 계약이 다르다');
  ok(/className="mt-0 inline-flex min-h-\[24px\][^"]*"\s*data-testid="restore-complete-count"/.test(st), '개수 알약(min-h 24 · mt-0) 계약이 다르다');
  ok(/className="mt-0 rounded-lg bg-white\/70 px-2 py-0\.5 text-\[12px\] font-semibold leading-snug text-\[#0B6B4F\]"\s*data-testid="restore-complete-titles"/.test(st), '제목 줄(mt-0) 계약이 다르다');
  ok(st.includes('className="mt-0.5 flex flex-wrap items-center gap-1.5"') && st.includes('data-testid="restore-complete-home"') && st.includes('data-testid="restore-complete-dismiss"'), '버튼 줄 한 줄(mt-0.5) 계약이 다르다');
  const chk = read('scripts/v23125-check.mjs');
  ok(chk.includes('(N.notice?.h ?? 999) <= 170'), 'v23125 배너 높이 계약(≤170)이 사라졌다');
  return "팁 12px leading-[15px] · mt-0.5 · 배너 py-2 / count·titles mt-0 / 버튼 mt-0.5 → h ≤ 170 유지";
});

/* ③ */
check("③ 해외 장소 한계 안내 — v23.146 ①: 해외 카드 'OSM · 구글맵에서 열기' 12px truncate · 국내 카드 줄 0 · '평점·영업시간 없음 · 거리는 직선거리 추정' 한계는 맨 위 timeline-data-note 1곳 · 상세 place-data-source 전체 문구 유지", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(tl.includes('data-testid="item-data-source-osm"') && tl.includes("tr(' · ', ' · ')") && tl.includes("tr('구글맵 평점·영업시간 보기', 'Google Maps ratings & hours')"), '타임라인 해외 링크 문구가 다르다');
  ok(!tl.includes("tr(' · 평점 없음 · ', ' · no ratings · ')") && !tl.includes("tr('이름·좌표만 저장"), '타임라인 카드에 방어 문구가 남았다');
  ok(tl.includes('data-testid="timeline-data-note"') && tl.includes("'해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정'") && tl.includes("'장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '맨 위 1회 한계 안내 문구가 없다');
  ok(tl.includes("tr('장소 정보 · OSM 기반 · 평점 없음 · 구글맵에서 평점·영업시간 보기 · 직선거리 추정'"), 'title 전체 문구가 다르다');
  ok(!tl.includes("'OSM 기반 · 평점·영업시간 없음 · 직선거리 추정'"), '옛 해외 문구가 남았다');
  const pl = code('src/components/plan/PlaceSheet.tsx');
  ok(pl.includes('data-testid="place-data-source-osm"') && pl.includes("' · 평점 없음 · ', ' · no ratings · '") && pl.includes("'구글맵에서 열기'") && pl.includes("' · 직선거리 추정'"), '장소 상세 해외 문구가 다르다');
  ok(pl.includes("'이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정'"), '장소 상세 국내 문구가 바뀌었다');
  ok(/mt-0\.5 truncate text-\[12px\] leading-snug text-ink-soft" data-testid="item-data-source"/.test(tl), 'item-data-source 12px 한 줄 클래스가 다르다');
  return "v23.146 ① — 해외 카드 링크만('OSM · 구글맵에서 열기') · 국내 카드 줄 0 · 한계는 맨 위 timeline-data-note 1곳 · 상세 place-data-source 전체 문구";
});


/* ④ */
check('④ 360 대역 상단 제목 한 줄 — PlanScreen h1 max-[380px]:text-[15px] · 391px 이상 16px · line-clamp-2 유지', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/<h1 className="line-clamp-2 break-keep text-balance text-\[16px\] font-extrabold leading-tight tracking-tight text-ink max-\[380px\]:text-\[15px\]">/.test(ps), 'h1 클래스(max-[380px]:text-[15px] · text-balance)가 다르다');
  ok(ps.includes('{plan.title}'), '제목 출력이 없다');
  return 'h1 16px → ≤380px 15px · line-clamp-2 · break-keep 유지';
});

/* ⑤ */
check("⑤ Google 배지 한 줄 여유 — 출처 표기 trText('구글','Google')·trText('카카오','Kakao') · mapSourceLabel·배지 둘 다 · OSM 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const mapSourceLabel = activeMap === 'google' \? trText\('구글', 'Google'\) : activeMap === 'kakao' \? trText\('카카오', 'Kakao'\) : 'OSM';/.test(rm), 'mapSourceLabel 계산이 다르다');
  ok(/\{trText\('지도', 'Map'\)\} · \{activeMap === 'google' \? trText\('구글', 'Google'\) : activeMap === 'kakao' \? trText\('카카오', 'Kakao'\) : 'OSM'\}/.test(rm), '배지 출처 표기가 다르다');
  ok(rm.includes('data-testid="map-badge-source"') && rm.includes('data-testid="map-source-badge"'), '출처 배지 testid 가 바뀌었다');
  ok(!/activeMap === 'google' \? 'Google'/.test(rm), '영문 Google 표기가 남았다');
  /* v23.132 보강 — 펼침에서 토글 가운데가 배지 히트 영역에 가려 접기가 안 되던 것(Google 활성 상태 실측): 토글 -my-1 제거 · 배지 위쪽 히트 확장 13→9px */
  ok((rm.match(/after:-bottom-\[13px\] after:-top-\[4px\]/g) ?? []).length === 4, '배지 위쪽 히트 확장(4px)이 4개가 아니다');
  ok(!/after:-bottom-\[13px\] after:-top-\[13px\]/.test(rm), '옛 배지 히트 확장(13px)이 남았다');
  return "mapSourceLabel '구글/카카오/OSM'(trText) · 배지 4개 규칙(-mx-2 · px-1.5) 불변 · 배지 위쪽 히트 확장 4px(토글 가운데 겹침 0)";
});

/* ⑥ */
check('⑥ (GPT 제안) 첫 일정 완료 안내 단순화·운영 지표 수집 — 이미 3단계 흐름(홈)·빈 일정 흐름·첫 일정 토스트로 단계화되어 추가 변경 없음 · 새 추적 수집 0', () => {
  const home = code('src/components/HomeScreen.tsx');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(home.includes('home-flow-guide') || home.includes('일정 만들기'), '홈 흐름 안내가 사라졌다');
  ok(tl.includes('data-testid="empty-flow"') && tl.includes("tr('장소 추가', 'Add a place')"), '빈 일정 흐름 안내가 사라졌다');
  ok(tl.includes('data-testid="empty-guest-note"'), '게스트 시작 안내가 사라졌다');
  const newSheet = code('src/components/NewPlanSheet.tsx');
  ok(newSheet.includes('takeFirstPlanNudge'), '첫 일정 백업 안내가 사라졌다');
  const all = [home, tl, code('src/lib/guestNudge.ts')].join('\n');
  ok(!/gtag\(|plausible|posthog|amplitude|mixpanel|segment\.|수집 시작/.test(all), '새 운영 지표 수집이 들어갔다');
  return '홈 3단계 흐름·빈 일정 흐름·게스트 안내·첫 일정 토스트 유지 · 새 추적 0(근거 notes 기록)';
});

/* ⑦ */
check('⑦ v23.132 라이브·1x 등록 — v23128-live 경로 · _mk-v23128-1x · 검사 3종 등록 · 라이브에 새 겹침·팁 실측', () => {
  const live = read('scripts/v23128-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23128-live'") && live.includes("'qa-results', 'v23128-live-1x'"), '라이브 출력 경로가 v23128-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23127-live'"), '옛 v23127-live 출력 경로가 남았다');
  ok(live.includes('overlapAi') && live.includes('overlapLm') && live.includes("placement === 'top'"), '둘째 일정 토스트 ↔ AI 코스·랜드마크 겹침·상단 배치 실측이 없다');
  ok(live.includes('restore-complete-file-tip'), '복원 완료 배너 팁 실측이 없다');
  ok(live.includes('구글맵에서 열기'), '해외 장소 평점 안내 실측이 없다');
  ok(live.includes('max-[380px]:text-[15px]') || live.includes('title15'), '360 제목 15px 실측이 없다');
  ok(live.includes('badgeGoogleMock') || live.includes('지도 · 구글'), 'Google 배지 여유 mock 실측이 없다');
  const mk = read('scripts/_mk-v23128-1x.mjs');
  ok(mk.includes("'07-second-plan-nudge'") && mk.includes('v23128-live/raw') && mk.includes('v23128-live-1x'), '_mk-v23128-1x 설정이 다르다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23128:unit', 'verify:v23128', 'v23128-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return 'live v23128-live 경로 · AI 코스 겹침·복원 팁·평점 안내·360 제목·배지 mock 실측 · 1x v23128 · 검사 3종 등록';
});

/* ⑧ */
check('⑧ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.132 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.199' && BUILD_TAG === 'v23.199', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.199', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑨ */
check('⑨ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/NewPlanSheet.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/components/ui/Toast.tsx'),
    code('src/lib/backupMemory.ts'),
    code('src/lib/liveHint.ts'),
    code('src/lib/guestNudge.ts'),
    code('src/lib/mapLinks.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동으로 넘어오지 않습니다|자동으로 넘어오지 않아요/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx') + code('src/lib/mapLinks.ts')), '유료 지도 키 호출이 생겼다');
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
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.132 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
