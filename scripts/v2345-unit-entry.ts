/**
 * v23.45 단위 검증 — 외부 AI 평가·컨설팅에서 나온 무료 범위 개선 4건
 *   ① 버전·서비스워커 표기 일치(0.8.45 / v23.45 · 세 곳)
 *   ② 게스트 저장 안내를 **상시 24px 칩**으로 (v23.44 의 '토스트 1회'는 그대로 유지)
 *   ③ 홈 하단 PWA 안내에 **라벨**('홈 화면에 추가') — 아이콘만이라 용도를 모르던 지적
 *   ④ 페이월 비교표에 **포토북 행** — 마이페이지 혜택 문구와 일치, 3,900원 표기는 그대로 한 곳
 *   ⑤ 예산 칩이 **예상 지출까지 반영**한 '약 … 남음' (100만원 vs 18만원 모순 제거)
 *   ⑥ 무료 원칙 불변 — 이번 변경이 새 유료 게이트/결제를 만들지 않았다
 *
 *   npm run verify:v2345:unit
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
check('① 버전·서비스워커 표기 일치(package.json 기준 · 세 곳)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  /* v23.46: 회차마다 이 줄을 고치지 않게 — 리터럴 대신 package.json 과의 일치를 본다(v23.44 ① 과 같은 방식). */
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 게스트 저장 안내는 상시 24px 칩 + 첫 진입 토스트 1회', () => {
  const home = code('src/components/HomeScreen.tsx');
  const chipAt = home.indexOf('data-testid="home-store-chip"');
  ok(chipAt > 0, 'home-store-chip 없음');
  const chip = home.slice(home.lastIndexOf('<button', chipAt), chipAt + 900);
  /* v23.48 — 칩 className 이 길어져(누르는 띠·aria) 700자 창을 넘었다. 조건을 찾는 창만 넓힌다. */
  ok(/guestLive && \(/.test(home.slice(Math.max(0, chipAt - 1100), chipAt)), '칩이 게스트 조건 없이 그려진다');
  ok(/h-6 /.test(chip), `칩 높이가 24px(h-6)이 아니다: ${chip.slice(0, 120)}`);
  /* v23.47 ① — 칩은 마이로 바로 가지 않고 **저장·백업 안내 시트**를 연다(그 시트가 마이로 이어진다). */
  ok(/setSaveSheetOpen\(true\)/.test(chip), '칩이 저장·백업 안내 시트를 열지 않는다');
  ok(/<GuestSaveSheet open=\{saveSheetOpen\}/.test(home), 'GuestSaveSheet 가 렌더되지 않는다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-save-sheet"/.test(sheet), '시트 본문 없음');
  ok(/guest-sheet-backup/.test(sheet) && /navigate\('\/me'\)/.test(sheet), '시트에서 백업(마이)으로 이어지지 않는다');
  ok(/moaplan\.me\.openAdvanced/.test(sheet), '백업 위치(고급)를 펼치는 신호가 없다');
  ok(/카카오는 새 계정이에요/.test(sheet), '시트의 카카오 고지가 없다');
  ok(/이 기기에만 저장/.test(home), '칩 한국어 문구 없음(v23.126 ⑤ 통일)');
  ok(/This device only/.test(home), '칩 영문 문구 없음(v23.126 ⑤ 통일)');
  /* 백업·Google 연결로 이어지는 설명은 aria-label 이 갖는다 */
  ok(/백업·Google 연결/.test(home) && /backup and Google sign-in/.test(home), '칩의 백업·연결 설명 없음');
  /* v23.44 의 첫 진입 토스트는 그대로 — 플래그 1곳, 6초, 1.2초 지연 */
  ok((home.match(/localStorage\.setItem\('moaplan\.storeNotice\.v1'/g) ?? []).length === 1, 'storeNotice 플래그를 쓰는 곳이 한 곳이 아니다');
  ok(/duration: 6000/.test(home), '토스트 표시 시간(6초)이 없다');
  ok(/\}, 1200\)/.test(home), '첫 진입 토스트 지연이 사라졌다');
  /* 상시 배너는 여전히 게스트에게 없다(칩이 그 자리를 대신한다) */
  const guideLine = home.split('data-testid="start-guide"')[0]?.split('\n').slice(-12).join('\n') ?? '';
  ok(/!guestLive/.test(guideLine), '게스트에게 안내 배너가 다시 그려진다');
  return '24px 칩(마이로) · 토스트 1회 유지 · 배너는 게스트 제외';
});

/* ③ */
check('③ 홈 하단 PWA 안내에 라벨이 붙었다', () => {
  const home = code('src/components/HomeScreen.tsx');
  const footer = home.split('data-testid="home-store-footer"')[1]?.slice(0, 1400) ?? '';
  ok(/data-testid="home-pwa-hint"/.test(footer), 'home-pwa-hint 가 하단에 없다');
  ok(/홈 화면에 추가/.test(footer) && /Add to home/.test(footer), 'PWA 안내에 라벨이 없다');
  ok(/min-h-\[32px\]/.test(footer), 'PWA 안내 터치 높이가 32px 미만이다');
  ok(/guestLive && !isStandalone\(\)/.test(footer), '게스트·비설치 조건이 사라졌다');
  return '아이콘 + "홈 화면에 추가" 라벨';
});

/* ④ */
check('④ 페이월 경계 격자에 포토북 행 — 마이 혜택 문구와 일치(v23.84 ④ 비교표 통합)', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/포토북 사진 담기/.test(pro), '포토북 행이 없다');
  ok(/\{tr\('30장 →', '30 →'\)\}<\/span>\{' '\}\s*<span[^>]*>\{tr\('무제한', 'unlimited'\)\}/.test(pro), '포토북 무료/패스 값 불일치');
  const gridStart = pro.indexOf('data-testid="pro-pass-unlocks"');
  const grid = pro.slice(gridStart, pro.indexOf('data-testid="pro-sample-previews"'));
  /* v23.151 ② 계약 갱신 — 2열 5칸 중 마지막 홀수 칸(포토북)은 가운데 정렬(justify-center) 한 줄. */
  const rows = (grid.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length;
  ok(rows === 5, `경계 격자 칸이 ${rows}개 — 5개여야 한다`);
  /* 마이페이지가 약속하는 혜택과 같은 낱말을 쓴다 */
  const me = read('src/lib/i18n.ts');
  ok(/포토북 무제한/.test(me), '마이 혜택 문구에서 포토북이 사라졌다');
  /* 3,900원은 여전히 한 곳(기준 줄)에서만 — 새 행이 금액을 늘리지 않는다 */
  const money = [...pro.matchAll(/[^\n]{0,60}3,900원[^\n]{0,30}/g)].map((m) => m[0].trim());
  ok(money.length <= 3, `3,900원 표기가 ${money.length}곳`);
  for (const line of money) ok(/출시 후|일정 1건|정식/.test(line), `'출시 후' 맥락 없는 3,900원: ${line}`);
  return `비교표 ${rows}행 · 3,900원 ${money.length}곳`;
});

/* ⑤ */
check('⑤ 예산 칩은 예상 지출까지 반영한 "약 … 남음"', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/const plannedMore = total > spent;/.test(tl), '예상>기록 판정이 없다');
  ok(/const chipLeft = budget > 0 && plannedMore \? budget - total : budgetLeft;/.test(tl), '칩 계산이 예상 지출을 반영하지 않는다');
  ok(/약 \{v\} 남음/.test(tl) && /≈\{v\} left/.test(tl), "'약 … 남음' 문구 없음");
  ok(/chipLeft < 0 \? 'bg-\[#FFF1F2\]/.test(tl), '초과 색상이 chipLeft 를 따라가지 않는다');
  const detailAt = tl.indexOf('data-testid="timeline-budget-planned"');
  ok(detailAt > 0, '펼친 상세에 예상 반영 줄이 없다');
  const before = tl.slice(0, detailAt);
  ok(before.lastIndexOf('budgetOpen &&') > 0, '예상 반영 줄이 접힘 조건 밖에 있다');
  ok(/예상 반영/.test(tl) && /after est\./.test(tl), '예상 반영 문구 없음');
  /* 기록된 지출 기준(정산 탭)은 그대로 남는다 */
  ok(/const budgetLeft = budget > 0 \? budget - spent : 0;/.test(tl), '기록된 지출 기준이 사라졌다');
  return 'plannedMore → "약 X 남음" · 상세에 예상 반영';
});

/* ⑥ */
check('⑥ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(!/usePro|requirePro|paywall/i.test(tl), '타임라인이 유료 게이트를 건다');
  const pro = code('src/components/ProModal.tsx');
  ok(!/card_number|cardNumber|CVC|orderId|requestPayment|imp_uid/.test(pro), '결제 수단 코드가 생겼다');
  const home = code('src/components/HomeScreen.tsx');
  ok(!/GoogleMaps|NEXT_PUBLIC_MAP_KEY/.test(home), '유료 지도 키가 홈에 들어왔다');
  return '타임라인·페이월·홈 모두 무료 범위 그대로';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v2345 unit ${results.length - failed}/${results.length} · 실패 ${failed} ====`);
if (failed) process.exitCode = 1;
