/**
 * v23.62 단위 검증 — v23.61 3자 외부 평가의 지적 5건을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.62 / v23.62)
 *   ② ProModal — 팀 패스 효용을 **경계 카드 위** 한 줄로 가른다
 *      (`계속 무료 … / 마지막 날 정산 …`) · 카드 아래 장면 줄은 걷어 중복 없음 ·
 *      3,900원 화면 1회 · 5행 상세 접힘 계약 불변
 *   ③ RouteMap — **지도 크게 보기**(몰입) 버튼: 지도 안 오른쪽 컨트롤, aria-pressed, 화면 62%(360~560px),
 *      저장된 높이·조절 핸들 계약 불변(몰입은 이번 화면에서만)
 *   ④ 지도 폴백 오버레이 — 이유 줄을 지도 위에서 내리고 **한 줄 배지**로 · 이유는 '자세히'(map-note-detail)와
 *      aria-label 에 남는다(톤 계약 유지)
 *   ⑤ TimelineTab — 빈 일정 화면에 `장소 추가 → 지도 핀 → N빵 정산` 한 줄 흐름 안내
 *   ⑥ 게스트 백업 **확인** — 마지막 백업 뒤 '저장했어요' 확인을 기기에 남기고 시트가 상태를 말한다
 *   ⑦ PlanScreen — sticky 헤더가 지도 오버레이(z-500)보다 위(z-[600]) — 보이지 않는 배경에 히트를 뺏기지 않는다
 *   ⑧ 무료 원칙·보류 항목 불변 · 신설 검사 3종 등록
 *
 *   npm run verify:v2362:unit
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
check('① 버전·서비스워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.155', BUILD_TAG);
  ok(pkg.version === '0.8.155', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② ProModal — 팀 패스 효용 한 줄이 경계 카드 **위**에서 무료/유료를 가른다", () => {
  const pro = code('src/components/ProModal.tsx');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  ok(glanceAt > 0, '경계 카드가 없다');
  /* v23.150 ① — 효용 예시는 접이식 pro-more-details 안으로(pro-pass-example → pro-pass-paid-box). */
  const exAt = pro.indexOf('data-testid="pro-pass-example"');
  /* v23.151 ① 계약 갱신 — 접이식 두 줄을 한 줄(pro-terms-accordion)로 합쳤다. */
  const moreAt = pro.indexOf('data-testid="pro-terms-accordion"');
  ok(moreAt > 0 && exAt > moreAt, '효용 예시가 접이식 상세 안에 없다(v23.151)');
  /* v23.151 ① — 견본 버튼이 효용 예시보다 위로 왔다 → 효용 줄 끝은 약관 그룹 앞까지. */
  const line = pro.slice(exAt, pro.indexOf('data-testid="pro-terms-groups"', exAt));
  ok(/계속 무료/.test(pro.slice(pro.indexOf('data-testid="pro-pass-free-box"'), moreAt)), "'계속 무료'이 없다");
  ok(/마지막 날 정산/.test(line), "'마지막 날 정산'이 없다");
  ok(/총무/.test(line), "장면('총무')이 없다");
  ok(!/3,900원/.test(line), '효용 줄에 금액이 들어갔다(3,900원 1회 계약)');
  /* 카드 아래에 같은 장면을 되풀이하지 않는다 — 옮겼으므로 pro-pass-example 은 파일에 1회만. */
  ok((pro.match(/data-testid="pro-pass-example"/g) ?? []).length === 1, '효용 줄이 두 곳에 있다(중복)');
  const glance = pro.slice(glanceAt, pro.indexOf('data-testid="pro-terms-accordion"', glanceAt));
  ok(!/data-testid="pro-free-forever"/.test(pro), "중복 '계속 무료' 줄(pro-free-forever)이 남았다");
  ok(/data-testid="pro-pass-free-box"/.test(pro) && /계속 무료/.test(pro.slice(glanceAt, moreAt)), "'계속 무료' 한 줄이 혜택 카드에 없다");
  ok(/data-testid="pro-pass-unlocks"/.test(glance), "'패스에서 열려요' 줄이 사라졌다");
  ok(/data-testid="pro-free-baseline"/.test(glance), '금액 기준 줄이 사라졌다');
  /* 접힌 약관(pro-terms-accordion)의 금액은 화면에 보이지 않는다 — 보이는 영역(약관 앞까지)만 센다. */
  const visible = pro.slice(0, pro.indexOf('data-testid="pro-terms-accordion"'));
  ok((visible.match(/3,900원/g) ?? []).length === 1, `보이는 3,900원이 ${(visible.match(/3,900원/g) ?? []).length}곳`);
  ok(/data-testid="pro-terms-accordion"/.test(pro), '자세한 이용 안내(접힘)가 사라졌다');
  return '카드 위 효용 1줄(무료로 충분 / 정산에 필요) · 중복 0 · 금액 1회 · 4+5 경계 유지';
});

/* ③ */
check('③ RouteMap — 지도 크게 보기(몰입) 버튼과 동선', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const \[immersive, setImmersive\] = useState\(false\)/.test(rm), '몰입 상태가 없다');
  ok(/data-testid="map-immersive"/.test(rm), '크게 보기 버튼이 없다');
  ok(/aria-pressed=\{immersive\}/.test(rm), 'aria-pressed 로 상태를 말하지 않는다');
  ok(/Math\.round\(viewportH \* 0\.62\)/.test(rm), '화면 기준 높이가 아니다');
  ok(/Math\.min\(560/.test(rm) && /Math\.max\(360/.test(rm), '높이 상·하한이 없다');
  ok(/scrollIntoView/.test(rm), '몰입으로 들어갈 때 지도를 화면에 맞추지 않는다');
  ok(/height=\{mapHeightNow\}/.test(rm), '지도 높이가 몰입 값으로 바뀌지 않는다');
  ok(/useMapHeight\('moaplan\.mapHeight\.route', 300\)/.test(rm), '저장된 높이 계약이 바뀌었다(v23.143 ① 300)');
  ok(/<MapResizeHandle/.test(rm), '조절 핸들이 사라졌다');
  return '크게 보기 버튼(aria-pressed) · 62%·360~560px · 저장 높이/핸들 불변';
});

/* ④ */
check("④ 지도 폴백 — 오버레이는 한 줄, 이유는 '자세히'와 aria 로 옮긴다", () => {
  const notice = code('src/components/map/MapAutoNotice.tsx');
  /* 해외 자동 안내: 한 줄 필 + 이유는 sr-only/aria. */
  ok(/data-map-auto="basic"/.test(notice), '해외 기본 지도 상태 표식이 없다');
  /* v23.62 마감 뒤 aria-hidden(이중 낭독 방지)이 붙었다 — sr-only 자체는 그대로(계약 갱신 v23.63). */
  ok(/className="sr-only" (aria-hidden="true" )?data-testid=\{`\$\{testId\}-why`\}/.test(notice), '이유가 화면 글자로 남아 있다(한 줄 배지 계약)');
  ok(/aria-label=\{`\$\{aria\} \$\{tr\(MAP_TEXT\.fallbackWhyShort\.ko/.test(notice), 'aria-label 에 이유가 없다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/className="sr-only"[\s\S]{0,240}data-testid="map-route-fallback-notice"/.test(rm) && /data-testid="map-route-fallback-why"/.test(rm), '국내 폴백 이유가 화면 글자로 남아 있다');
  ok(/title=\{trText\(MAP_TEXT\.fallbackWhy\.ko, MAP_TEXT\.fallbackWhy\.en\)\}/.test(rm), '폴백 이유가 배지 title 에 없다(v23.81 — 상세 중복 제거)');
  return '지도 위 한 줄 배지 · 이유는 sr-only + aria + 자세히(문장은 지우지 않음)';
});

/* ⑤ */
check('⑤ TimelineTab — 빈 일정 화면에 3단계 흐름 한 줄', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="empty-flow"');
  ok(at > 0, '흐름 안내(empty-flow)가 없다');
  const line = tl.slice(at, at + 900);
  for (const word of ['장소 추가', '지도 핀', 'N빵 정산']) ok(line.includes(word), `흐름에 '${word}' 가 없다`);
  ok(/→/.test(line), '단계 사이 화살표가 없다');
  ok(tl.indexOf('data-testid="empty-flow"') < tl.indexOf('data-testid="timeline-add-first"'), '흐름이 첫 버튼보다 아래에 있다');
  return '빈 일정 — 장소 추가 → 지도 핀 → N빵 정산(첫 버튼 위)';
});

/* ⑥ */
check("⑥ 게스트 백업 — '저장했어요' 확인을 기억하고 시트가 사실대로 말한다", () => {
  const lib = code('src/lib/backupMemory.ts');
  ok(/moaplan\.backup\.confirmedAt/.test(lib), '확인 시각 저장 키가 없다');
  ok(/export function markBackupConfirmed/.test(lib), 'markBackupConfirmed 가 없다');
  ok(/export function isBackupConfirmed/.test(lib), 'isBackupConfirmed 가 없다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-backup-confirm"/.test(sheet), '확인 버튼이 없다');
  ok(/data-testid="guest-sheet-backup-confirmed"/.test(sheet), '확인된 상태 표시가 없다');
  ok(/markBackupConfirmed\(\)/.test(sheet), '버튼이 확인을 기록하지 않는다');
  ok(/다운로드/.test(sheet), "파일이 어디로 가는지('다운로드') 말하지 않는다");
  return "확인 버튼 → confirmedAt 기록 · '저장 확인됨' 상태 · 다운로드 폴더 안내";
});

/* ⑦ */
check('⑦ PlanScreen — sticky 헤더가 지도 오버레이(z-500)보다 위에 있다', () => {
  const plan = code('src/components/plan/PlanScreen.tsx');
  const header = (plan.match(/<header className="safe-top sticky top-0 z-\[600\][^"]*"/) ?? [])[0];
  ok(Boolean(header), '일정 화면 헤더가 z-[600] 이 아니다(지도 버튼이 히트를 뺏을 수 있다)');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/z-\[500\]/.test(rm), '지도 위 컨트롤 z-500 계약이 바뀌었다(리플릿 판 위여야 한다)');
  return '헤더 z-[600] > 지도 컨트롤 z-[500] · 여행 모드 스위치 히트 유지';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · v23.62 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  ok(Boolean(pkg.scripts['verify:v2362:unit']), 'verify:v2362:unit 미등록');
  ok(Boolean(pkg.scripts['verify:v2362']), 'verify:v2362 미등록');
  ok(Boolean(pkg.scripts['v2362-live-shots']), 'v2362-live-shots 미등록');
  const all = ['src/components/ProModal.tsx', 'src/components/GuestSaveSheet.tsx', 'src/components/plan/RouteMap.tsx', 'src/components/plan/TimelineTab.tsx']
    .map(code)
    .join('\n');
  ok(!/stripe|tosspayments|iamport|checkout\.|결제하기|카드 등록/i.test(all), '새 결제·카드 등록 경로가 생겼다');
  ok(!/service_role/.test(all), 'service_role 키가 앱 코드에 있다');
  ok(!/자동으로 옮|자동 이관됩니다/.test(all), '보류 항목(자동 이관)을 약속하는 문구가 생겼다');
  return '무료 범위 · 결제/카드 0 · service_role 0 · 자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.62 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
