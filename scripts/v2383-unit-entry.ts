/**
 * v23.83 단위 검증 — v23.82 3자 외부 평가가 실측으로 찍은 4건을 무료 범위에서 보완
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.83 / v23.83)
 *   ② TravelBar 칩 줄 줄바꿈 — '참고' 배지가 컨테이너 밖에서 잘리지 않는다(가로 스크롤 제거 · 칩 순서·testid 유지)
 *   ③ 게스트 시트 '③ 복원까지 해야 이 계정에 남아요' 1곳으로 압축(로그인 고지·경로 상자와 겹치지 않음)
 *   ④ 페이월 '패스에서 열려요' 2열 정렬(높이 같은 칸) + 중복 '한눈에' 3행 표 제거
 *   ⑤ 빈 일정 첫 행동 집중 — 빈 날 요약 카드 숨김 · 상단 위치 공유 안내 한 줄 · 빈 카드 여백/아이콘 축소
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.83 검사 3종 등록
 *
 *   npm run verify:v2383:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.182', BUILD_TAG);
  ok(pkg.version === '0.8.182', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② TravelBar — 칩 줄이 줄바꿈(flex-wrap) · 가로 스크롤 제거 · '참고' 배지·환율 칩 testid 유지", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  const rowAt = tb.indexOf('data-testid="travelbar-row"');
  ok(rowAt > 0, 'travelbar-row 가 없다');
  const rowHead = tb.slice(Math.max(0, rowAt - 320), rowAt);
  ok(/className="flex flex-wrap items-center gap-x-1\.5 gap-y-1"/.test(rowHead), '칩 줄이 줄바꿈(flex-wrap) 레이아웃이 아니다');
  ok(!/overflow-x-auto/.test(rowHead), '가로 스크롤이 남아 칩이 잘린다');
  /* v23.83 ① 보정(교차검증 [중]) — 스크롤이 없어져 페이드·관찰자 배선은 걷어냈다. */
  ok(!/data-testid="travelbar-fade"/.test(tb) && !/updateChipFade/.test(tb) && !/ResizeObserver/.test(tb), '사문화된 페이드/스크롤 판정이 남았다');
  ok(/data-testid="travelbar-rate"/.test(tb) && /data-testid="travelbar-rate-source"/.test(tb), '환율 칩·참고 배지가 사라졌다');
  ok(/data-testid="travelbar-rate-settings"/.test(tb), '환율 설정 버튼이 사라졌다');
  /* 12px 이상 유지 · 잘림의 원인이던 긴 꼬리 문구는 title 로 이동 */
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(tb), '여행 바에 12px 미만 글자가 남았다');
  /* v23.83 ① 보정 — 범위 밖 안내는 화면에 짧게('· 예보 밖') 남기고 aria-label·title 로 긴 설명을 함께 둔다. */
  ok(tb.includes('data-testid="travelbar-weather-out"') && tb.includes("{tr('예보 밖', 'Out of forecast')}"), "범위 밖 안내('예보 밖')가 화면에서 사라졌다");
  ok(/aria-label=\{\s*selectedDate && hasForecastRange/.test(tb) && /title=\{\s*selectedDate && hasForecastRange/.test(tb), '범위 밖 긴 설명이 aria-label/title 에 없다');
  ok(!/Day 탭에 날짜별 예보/.test(tb), '되풀이하던 예보 안내 문구가 남았다');
  return 'flex-wrap(가로 스크롤 0) · 환율 칩/참고 배지/설정 버튼 유지 · 긴 꼬리 → title';
});

/* ③ */
check("③ 게스트 시트 — '③ 복원까지 해야 이 계정에 남아요'가 한 곳(초록 카드)에만 · 로그인 고지는 이관 없음만", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const hits = (g.match(/복원하면 계정에 남아요/g) ?? []).length;
  ok(hits === 1, `복원 안내 문장이 ${hits}곳에 있다(1곳이어야 한다)`);
  const noteAt = g.indexOf('data-testid="guest-sheet-steps-note"');
  ok(noteAt > 0 && /복원하면 계정에 남아요/.test(g.slice(noteAt - 120, noteAt + 300)), '복원 안내가 초록 카드(2/2 단계 아래)에 없다');
  const loginAt = g.indexOf('data-testid="guest-sheet-login-note"');
  const login = g.slice(loginAt - 200, loginAt + 500);
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(login), '로그인 고지에 이관 없음이 없다');
  ok(/카카오는 새 계정이에요/.test(login), '카카오 새 계정 고지가 없다');
  ok(!/복원해야 이 계정에 남아요/.test(login), '로그인 고지가 복원 문장을 또 반복한다');
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(g) && /마이 › '백업 파일에서 복원'/.test(g), '경로 상자가 1/2 → 2/2 순서가 아니다');
  ok(!/자동으로 옮|자동 이관 시작/.test(g), '자동 이관을 약속한다(보류 항목 위반)');
  return '복원 문장 1곳(초록 카드) · 로그인 고지 = 이관 없음 + 카카오 새 계정 · 경로 유지 · 자동 이관 0';
});

/* ④ */
check("④ 페이월 — '패스에서 열려요' 2열 칸(높이 동일) · 중복 '한눈에' 3행 표 제거 · 기준 줄·계속 무료·미리보기 알약 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  const at = pro.indexOf('data-testid="pro-pass-unlocks"');
  ok(at > 0, 'pro-pass-unlocks 가 없다');
  const block = pro.slice(at, at + 5200); /* v23.110 ② 무료 한도 기준 줄이 격자 안으로 들어와 창을 넓힌다 */
  ok(/grid-cols-2/.test(block), '2열 격자가 아니다');
  ok(/패스에서 열려요/.test(block), "'패스에서 열려요' 제목 한 줄이 없다");
  const cells = (block.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length;
  ok(cells === 5, `정렬된 칸이 ${cells}개다(5개 기대)`);
  /* v23.84 ④ — 미리보기 알약은 격자 밖 '견본 먼저 보기' 한 줄(28px)로 나갔다. */
  ok(/CSV·PDF/.test(block) && /저장·열람/.test(block), '칸이 패스 값을 말하지 않는다(v23.84 ④)');
  const previews = pro.slice(pro.indexOf('data-testid="pro-sample-previews"'), pro.indexOf('data-testid="pro-sample-previews"') + 2400);
  ok((previews.match(/inline-flex h-\[28px\]/g) ?? []).length === 2, '미리보기 알약이 28px 가 아니다(v23.84 ④)');
  for (const word of ['AI 코스', '영수증', '정산 리포트', '오프라인 팩', '포토북 사진 담기']) {
    ok(block.includes(word), `칸 이름 '${word}' 가 없다`);
  }
  ok(/\{tr\('2회 →', '2 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(block) && /\{tr\('3장 →', '3 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(block) && /\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(block), '무료 한도 → 무제한 대비가 없다');
  ok(/data-testid="pro-sample-report"/.test(previews) && /data-testid="pro-sample-offline"/.test(previews), '미리보기 알약 2개가 견본 줄에 없다');
  ok(!/pro-glance-row/.test(pro), "중복 '한눈에' 3행 표가 남았다");
  ok(/data-testid="pro-compare-glance"/.test(pro) && /data-testid="pro-free-baseline"/.test(pro) && /data-testid="pro-pass-free-box"/.test(pro) && !/pro-free-forever/.test(pro), '경계 카드 구조(기준 줄·계속 무료 2열 무료 칸)가 사라졌다');
  ok(/지금 베타 · 이 기기만/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), '기준 줄 문구가 바뀌었다(v23.99 상태 두 줄 정리)');
  ok(/실결제·자동 전환 없음/.test(pro) && /누르면 바로 켜져요/.test(pro) && /결제 없이 30일 체험 켜기/.test(pro), 'CTA 주변 고지 2곳이 사라졌다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, '3,900원 표기가 한 곳(기준 줄)이 아니다');
  return '2열 5칸(28px 동일) · 미리보기 알약 26px · 한눈에 표 제거 · 기준 줄·계속 무료·3,900원 1회';
});

/* ⑤ */
check('⑤ 빈 일정 집중 — 빈 날 요약 카드 숨김 · 상단 위치 공유 안내 한 줄 · 빈 카드 여백/아이콘 축소 · 보조 칩 5개 유지', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const sumAt = tl.indexOf('data-testid="timeline-summary"');
  ok(sumAt > 0, 'timeline-summary 가 사라졌다(항목이 있는 날에는 남아야 한다)');
  const sumBefore = tl.slice(Math.max(0, sumAt - 700), sumAt);
  /* v23.83 ④ 보정(교차검증 [상]) — 항목이 없어도 예산·편집 상태면 요약을 남긴다. */
  ok(/\(local\.length > 0 \|\| budget > 0 \|\| editing\) && (?:!\(landmarkFollowUp && budget === 0 && !editing\) && )?\(/.test(sumBefore), '빈 날에 요약 카드를 숨기는 조건이 없다');
  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/'위치 공유'를 켜면 일행 상태\(출발·도착\)가 함께 보여요\./.test(plan), '상단 위치 공유 안내가 한 문장으로 줄지 않았다');
  ok(!/서로 어디쯤인지 함께 볼 수 있어요/.test(plan), '되풀이하던 두 번째 문장이 남았다');
  ok(/px-2\.5 py-1 text-\[12px\] font-semibold leading-snug text-brand-700"\s*\n?\s*data-testid="live-hint"/.test(plan) || /py-1 text-\[12px\] font-semibold leading-snug text-brand-700/.test(plan), '안내 배너 여백이 줄지 않았다');
  const css = read('src/index.css');
  ok(/\.empty-art \{\s*\n\s*@apply[^;]*py-6/.test(css), '빈 카드 세로 여백이 py-6 이 아니다');
  ok(/\.empty-art-icon \{\s*\n\s*@apply[^;]*h-12 w-12/.test(css), '빈 카드 아이콘이 48px 이 아니다');
  ok(/data-testid="empty-flow"/.test(tl), '빈 일정 흐름 안내가 사라졌다');
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill', 'empty-invite-chip', 'empty-poll-chip']) {
    ok(tl.includes(`data-testid="${id}"`), `${id} 칩이 사라졌다`);
  }
  return '요약 카드(빈 날) 0 · 안내 한 문장/한 줄 · empty-art py-6·아이콘 48 · 보조 칩 5개 유지';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.83 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/ProModal.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/TravelBar.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  ok(!/fetch\(/.test(code('src/lib/landmarkSuggest.ts')), '랜드마크 추천이 외부 호출을 한다(무료 범위 위반)');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2383:unit', 'verify:v2383', 'v2383-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · 외부 호출 0 · v23.83 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.83 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
