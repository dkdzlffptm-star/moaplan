/**
 * v23.112 단위 검증 — v23.111 제3자 외부 평가 후보(무료·웹 범위)를 실제 코드로 확인한다.
 *   ① 05b-paywall-example 아코디언 문단 불릿화 — 3묶음(지금 (베타) / 정식 출시 후 / 데이터·복원)을
 *      짧은 불릿 목록으로 나눔(ul > li · list-disc) · 법적·환불·조건 문장 그대로 유지 · 12px/18px ·
 *      아코디언 높이 실측 398 → 화면 계약 410 이하
 *   ② 00-home 예시 카드 협업 수치 보강 — lib/exampleCollab: 예시(시드) 일정이면서 투표·일행이 모두 0 일 때만
 *      투표 3 · 일행 2 예시 수치(표시 전용 · '예시' 배지 유지 · data-example) · 실제 활동/내 일정은 실제 수치
 *   ③ 00-home-360 기본 뷰포트 하단 버튼 여백 — 380px 이하 home-footer-row mt-5→mt-1(16px 위로) ·
 *      FAB 겹침 0 유지 · 390px 이상 여백 그대로
 *   ④ 03-map-basic 폴백 힌트 담백화 — '구글맵 연결이 안 돼 기본 지도로 보여요'(en 'Google Maps unavailable — basic map') ·
 *      카카오 대응 문구 · 13px·360px 한 줄 계약 유지
 *   ⑤ 게스트 이전 실수 방지·상태 문구 일관성 — GuestRestorePrompt 복원 완료 확인 줄(guest-restore-check) ·
 *      날씨 폴백 '날씨 연결이 안 돼요' 로 지도 폴백과 원칙 통일(ChecklistTab·TravelBar)
 *   ⑥ 버전·서비스워커 일치(0.8.112 / v23.112) · 검사 3종 등록
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23112:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';
import { EXAMPLE_GUEST_COUNT, EXAMPLE_POLL_COUNT, exampleCollab } from '../src/lib/exampleCollab';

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
check('① 05b-paywall-example 아코디언 불릿화 — 3묶음 ul>li(list-disc) · 약관·환불 사실 유지 · 12px/18px · 410px 이하', () => {
  const pm = code('src/components/ProModal.tsx');
  const start = pm.indexOf('data-testid="pro-terms-groups"');
  ok(start > 0, 'pro-terms-groups 가 없다');
  const block = pm.slice(start - 200, start + 4200);
  for (const id of ['pro-terms-group-now', 'pro-terms-group-after', 'pro-terms-group-data']) {
    ok(block.includes(`data-testid="${id}"`), `${id} 가 없다`);
  }
  ok((block.match(/<ul /g) ?? []).length === 3, '3묶음이 모두 ul 목록이 아니다');
  ok((block.match(/<li>/g) ?? []).length >= 11, '불릿 개수가 부족하다');
  ok(/list-disc/.test(block) && /marker:text-ink-faint/.test(block), '불릿 표식(list-disc)이 없다');
  ok(/leading-\[18px\]/.test(block), '줄 높이 계약(18px)이 사라졌다');
  /* 법적·환불·조건 사실 — 글자 그대로 유지 */
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제가 아직 없어요.',
    '일정 1건 3,900원 · 30일 · 자동 갱신 없음.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    'Google Play에서 결제·해지·환불',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스 필요).',
    "패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도",
    "패스 복원",
  ]) {
    ok(block.includes(fact), `약관 사실이 빠졌다: ${fact}`);
  }
  const chk = read('scripts/v23112-check.mjs');
  ok(chk.includes('pro-terms-group-') && chk.includes('410'), '화면 검사가 불릿 목록·높이 계약을 확인하지 않는다');
  return '3묶음 ul×3 · li 11+ (list-disc) · 사실 11문장 유지 · 12/18px · h ≤ 410';
});

/* ② */
check('② 00-home 예시 카드 협업 수치 — 시드 0/0 예시만 투표 3·일행 2(data-example) · 실제 활동·내 일정은 실제 수치', () => {
  ok(EXAMPLE_POLL_COUNT === 3 && EXAMPLE_GUEST_COUNT === 2, '예시 수치 상수가 바뀌었다');
  const seed = { id: 'seongsu-date-abcde', share_slug: 'seongsu-date-abcde' };
  const bare = exampleCollab(seed, 0, 0);
  ok(bare.example === true && bare.polls === 3 && bare.guests === 2, '0/0 예시 일정에 예시 수치가 적용되지 않는다');
  ok(exampleCollab({ id: 'plan_seongsu', share_slug: 'seongsu-saturday' }, 0, 0).example === true, '데모 예시 id 도 예시로 인정해야 한다');
  const actual = exampleCollab({ id: 'plan_jeju', share_slug: null }, 0, 1);
  ok(actual.example === false && actual.polls === 0 && actual.guests === 1, '활동이 있는 예시(제주 0/1)는 실제 수치여야 한다');
  const own = exampleCollab({ id: 'plan_custom_1', share_slug: 'jeju-trip' }, 0, 0);
  ok(own.example === false && own.polls === 0 && own.guests === 0, '내 일정 0/0 에 예시 수치가 붙으면 안 된다');
  const osaka = exampleCollab({ id: 'plan_osaka', share_slug: 'osaka-2n3d' }, 1, 2);
  ok(osaka.example === false && osaka.polls === 1 && osaka.guests === 2, '데모 오사카(1/2)는 실제 수치여야 한다');
  ok(exampleCollab(null, 0, 0).example === false, 'plan 이 없을 때 예시가 붙으면 안 된다');

  const home = code('src/components/HomeScreen.tsx');
  ok(/import \{ exampleCollab \} from '\.\.\/lib\/exampleCollab'/.test(home), 'HomeScreen 이 exampleCollab 을 쓰지 않는다');
  ok(/const collab = exampleCollab\(plan, openPolls, guests\)/.test(home) && /const heroCollab = exampleCollab\(hero, heroOpenPolls, heroGuests\)/.test(home), '카드·히어로에 exampleCollab 연결이 없다');
  ok(/data-example=\{collab\.example \? '1' : undefined\}/.test(home) && /data-example=\{heroCollab\.example \? '1' : undefined\}/.test(home), '예시 수치 표식(data-example)이 없다');
  ok(/data-testid="plan-example-badge"/.test(home) && /data-testid="plan-card-poll-zero"/.test(home) && /data-testid="plan-card-people-zero"/.test(home), "'예시' 배지·0 상태 힌트 계약이 사라졌다");
  ok(/tr\('투표 0', 'Vote 0'\)/.test(home) && /tr\('일행 0', 'Crew 0'\)/.test(home), '0 상태 문구가 사라졌다');
  /* 표시 전용 — 저장 데이터·DB 를 건드리지 않는다 */
  const lib = code('src/lib/exampleCollab.ts');
  ok(!/supabase|localStorage|fetch\(|insert|update/i.test(lib), 'exampleCollab 이 저장·네트워크를 건드린다');
  return 'exampleCollab: 시드 0/0 → 3/2(example) · 실제·내 일정 불변 · data-example · 예시 배지·0힌트 유지';
});

/* ③ */
check('③ 00-home-360 기본 뷰포트 하단 버튼 여백 — 380px 이하만 mt-1(16px 위로) · FAB 겹침 0 · 390px 이상 그대로', () => {
  const home = code('src/components/HomeScreen.tsx');
  const at = home.indexOf('data-testid="home-footer-row"');
  ok(at > 0, 'home-footer-row 가 없다');
  const row = home.slice(at - 500, at + 120);
  ok(/max-\[380px\]:mt-1/.test(row) && /mt-5/.test(row), '380px 이하 mt-1 / 기본 mt-5 가 없다');
  ok(/max-\[380px\]:flex-col/.test(row) && /max-\[380px\]:items-start/.test(row) && /max-\[380px\]:pr-\[112px\]/.test(row), '기존 FAB 회피 배치가 바뀌었다');
  ok(/justify-center/.test(row), '390px 이상 가운데 정렬이 사라졌다');
  const chk = read('scripts/v23112-check.mjs');
  ok(chk.includes('nav') && chk.includes('gap'), '화면 검사가 탭바와의 간격을 측정하지 않는다');
  return 'mt-5 + max-[380px]:mt-1 · flex-col·items-start·pr-[112px] 유지 · ≥381px 가운데';
});

/* ④ */
check("④ 03-map-basic 폴백 힌트 담백화 — '구글맵 연결이 안 돼 기본 지도로 보여요' · 카카오 대응 · 13px 유지", () => {
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '구글맵 연결이 안 돼 기본 지도로 보여요', 'switchFallbackHintGoogle.ko 가 아니다');
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Google Maps unavailable — basic map', 'switchFallbackHintGoogle.en 이 아니다');
  ok(MAP_TEXT.switchFallbackHintKakao.ko === '카카오맵 연결이 안 돼 기본 지도로 보여요', 'switchFallbackHintKakao.ko 가 아니다');
  ok(MAP_TEXT.switchFallbackHintKakao.en === 'Kakao Map unavailable — basic map', 'switchFallbackHintKakao.en 이 아니다');
  ok(!/지금 안 떠서/.test(MAP_TEXT.switchFallbackHintGoogle.ko + MAP_TEXT.switchFallbackHintKakao.ko), '구어체가 남았다');
  /* 360px 한 줄 여유: 예전 22자 문구보다 길지 않다 */
  ok('구글맵 연결이 안 돼 기본 지도로 보여요'.length <= '구글맵이 지금 안 떠서 기본 지도로 보여요'.length, '힌트가 이전보다 길어져 360px 한 줄이 깨질 수 있다');
  const rm = code('src/components/plan/RouteMap.tsx');
  const hintAt = rm.indexOf('data-testid="map-switch-fallback-hint"');
  ok(hintAt > 0, 'map-switch-fallback-hint 가 없다');
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(rm.slice(hintAt - 400, hintAt + 400)), '힌트 13px 계약이 바뀌었다');
  ok(/role="status"/.test(rm.slice(hintAt - 200, hintAt + 200)), '힌트가 role=status 가 아니다');
  return `ko "${MAP_TEXT.switchFallbackHintGoogle.ko}" (${MAP_TEXT.switchFallbackHintGoogle.ko.length}자 ≤ 22) · en "${MAP_TEXT.switchFallbackHintGoogle.en}"`;
});

/* ⑤ */
check("⑤ 게스트 이전 실수 방지·상태 문구 일관성 — guest-restore-check 완료 확인 줄 · 날씨 폴백 '날씨 연결이 안 돼요'", () => {
  const g = code('src/components/GuestRestorePrompt.tsx');
  ok(/data-testid="guest-restore-check"/.test(g), '복원 완료 확인 줄(guest-restore-check)이 없다');
  ok(/복원 뒤 확인: 홈 일정 목록에 새 일정이 보이면 완료예요/.test(g), '복원 완료 확인 문구가 없다');
  ok(/data-testid="guest-restore-steps"/.test(g) && /1\/2 백업 저장 완료/.test(g) && /2\/2 로그인 완료 · 복원 남음/.test(g), '기존 단계 표시가 사라졌다');
  ok(/자동으로 넘어오지 않아요/.test(g), '자동 이관 아님 고지가 사라졌다');
  const cl = code('src/components/plan/ChecklistTab.tsx');
  ok(/tr\('날씨 연결이 안 돼요', 'Weather connection is down'\)/.test(cl), '날씨 폴백 문구가 통일 문구가 아니다');
  ok(/tr\('다시 시도', 'Retry'\)/.test(cl), '다시 시도 버튼이 없다');
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(/tr\('날씨 연결이 안 돼요', 'Weather connection is down'\)/.test(tb), 'TravelBar 실패 안내가 통일 문구가 아니다');
  ok(!/날씨를 잠시 불러올 수 없어요/.test(cl + tb), '옛 날씨 실패 문구가 남았다');
  ok(/연결이 안 돼/.test(MAP_TEXT.switchFallbackHintGoogle.ko), '지도 폴백과 날씨 폴백이 같은 원칙(… 연결이 안 돼)을 쓰지 않는다');
  return 'guest-restore-check(복원 뒤 확인) · 지도/날씨 폴백 공통 원칙(… 연결이 안 돼) · 다시 시도 유지';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.112 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.112' && BUILD_TAG === 'v23.112', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.112', BUILD_TAG);
  ok(pkg.version === '0.8.112', pkg.version);
  for (const name of ['verify:v23112:unit', 'verify:v23112', 'v23112-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/lib/exampleCollab.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류/g, '')), '자동 이관을 약속하는 문구가 생겼다');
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
console.log(`\n==== v23.112 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
