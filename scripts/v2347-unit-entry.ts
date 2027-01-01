/**
 * v23.47 단위 검증 — 3자 외부 평가 공통 지적 3건 + 390×844 복수 여정 다듬기
 *   ① 버전·서비스워커 표기 일치(package.json 기준 · 세 곳)
 *   ② 게스트 보존 신뢰 — 홈 칩 → 저장·백업 안내 시트(저장 위치·유실 위험·백업·Google·카카오 고지)
 *   ③ 마이 게스트 배너는 기본 1줄(펼치기) — 토글 32px·'자세히/접기'
 *   ④ 로그인 카카오 버튼 옆 '새 계정으로 시작' 재고지
 *   ⑤ 페이월 정보 밀도 — 옵션 카드 먼저, 비교표는 기본 접힘(details), 기준 줄은 접힌 채로도 보인다
 *   ⑥ 지도 종류 탭 선택 상태 강조(brand-700 채움 · 비활성은 회색 글자)
 *   ⑦ 복수 여정 다듬기 — 작은 글자 대비(ink-soft)·검색 예시 잘림 제거
 *   ⑧ 무료 원칙 불변 — 이번 변경이 새 유료 게이트/결제를 만들지 않았다
 *
 *   npm run verify:v2347:unit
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
  /* v23.48 — 버전 리터럴 대신 package.json 과 대조한다(회차마다 올라가는 값이라 고정하면 매번 깨진다). */
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(BUILD_TAG === `v23.${pkg.version.split('.')[2]}`, BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

/* ② */
check('② 홈 칩 → 저장·백업 안내 시트(위치·위험·백업·Google·카카오)', () => {
  const home = code('src/components/HomeScreen.tsx');
  const chipAt = home.indexOf('data-testid="home-store-chip"');
  ok(chipAt > 0, 'home-store-chip 없음');
  const chip = home.slice(home.lastIndexOf('<button', chipAt), chipAt + 900);
  ok(/h-6 /.test(chip), '칩 높이가 24px(h-6)가 아니다 — 첫 카드가 밀린다');
  ok(/setSaveSheetOpen\(true\)/.test(chip), '칩이 시트를 열지 않는다');
  ok(!/navigate\('\/me'\)/.test(chip), '칩이 여전히 마이로 바로 보낸다');
  ok(/저장 위치/.test(home) || /저장·백업/.test(home), '칩의 aria-label 이 안내를 말하지 않는다');
  ok((home.match(/<GuestSaveSheet open=\{saveSheetOpen\}/g) ?? []).length === 1, 'GuestSaveSheet 렌더가 없다');

  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-save-sheet"/.test(sheet), '시트 본문 없음');
  ok(/guest-save-where/.test(sheet) && /guest-save-risk/.test(sheet), '저장 위치·유실 위험 항목 없음');
  /* v23.52 — 실서버 게스트는 '익명 게스트 계정'에 저장된다. 문구를 사실에 맞추고(이 기기에서만 열림·로그인 계정과 별개),
     문구 자체가 아니라 '저장 위치를 말한다'는 계약만 본다(회차마다 문장을 고치지 않게). */
  ok(/임시 게스트 계정에 저장돼요/.test(sheet) && /로그인 계정과는 별개/.test(sheet), '게스트 저장 위치 설명이 없다');
  ok(/브라우저 기록·사이트 데이터/.test(sheet), '유실 조건이 없다');
  ok(/guest-sheet-backup/.test(sheet) && /navigate\('\/me'\)/.test(sheet), '백업(마이)으로 이어지지 않는다');
  ok(/moaplan\.me\.openAdvanced/.test(sheet), '백업 위치(마이 › 고급)를 펼치는 신호가 없다');
  ok(/guest-sheet-link-google/.test(sheet) && /db\.linkGoogle/.test(sheet), 'Google 연결 버튼이 없다');
  /* v23.74 ② — 하단 별도 상자(guest-sheet-kakao)를 없애고 로그인 버튼 위 통합 안내(guest-sheet-login-note) 한 곳이 카카오 고지를 겸한다. */
  ok(/guest-sheet-kakao-track/.test(sheet) && /카카오는 새 계정/.test(sheet) && !/data-testid="guest-sheet-kakao"/.test(sheet), '카카오 고지(통합 안내)가 없다');
  /* 시트로 들어온 사람이 마이에서 고급을 한 번 더 찾지 않게 — 신호를 읽는 쪽도 계약이다. */
  const me = code('src/components/SettingsScreen.tsx');
  ok(/moaplan\.me\.openAdvanced/.test(me) && /setAdvancedOpen\(true\)/.test(me), '마이가 신호를 받아 고급을 펼치지 않는다');
  return '24px 칩 → 시트(3항목 + 백업·Google·카카오) → 마이 고급 자동 펼침';
});

/* ③ */
check('③ 마이 게스트 배너는 기본 1줄(펼치기) — 토글 32px', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/const \[guestWarnOpen, setGuestWarnOpen\] = useState\(false\)/.test(me), '배너가 기본 접힘이 아니다');
  const at = me.indexOf('data-testid="guest-warning-toggle"');
  ok(at > 0, 'guest-warning-toggle 없음');
  const toggle = me.slice(me.lastIndexOf('<button', at), at + 300);
  ok(/min-h-\[32px\]/.test(toggle), `토글 터치 높이가 32px 가 아니다: ${toggle.slice(0, 120)}`);
  ok(/aria-expanded=\{guestWarnOpen\}/.test(toggle), 'aria-expanded 없음');
  ok(/자세히/.test(me) && /접기/.test(me), "'자세히/접기' 라벨 없음");
  /* 펼친 본문은 토글 안이 아니라 아래 별도 상자에 있어야 한 줄 요약이 유지된다 */
  ok(/guest-warning-body/.test(me) && /\{guestWarnOpen && \(/.test(me), '펼친 본문 분기가 없다');
  return '기본 접힘 · 토글 32px · aria-expanded · 자세히/접기';
});

/* ④ */
check('④ 로그인 카카오 버튼 옆 "새 계정으로 시작" 재고지', () => {
  const login = code('src/components/LoginScreen.tsx');
  const at = login.indexOf('data-testid="login-kakao-newaccount"');
  ok(at > 0, 'login-kakao-newaccount 없음');
  const tag = login.slice(Math.max(0, at - 700), at + 500);
  ok(/p\.id === 'kakao' && ready/.test(tag), '카카오가 실제로 열렸을 때(ready)만 붙지 않는다');
  ok(/새 계정으로 시작/.test(tag) && /new account/.test(tag), '한/영 문구가 없다');
  return '카카오 버튼 안 라벨(새 계정으로 시작)';
});

/* ⑤ */
check('⑤ 페이월 — 옵션 카드 먼저 · 경계 격자 5칸(접힘 없음) · 자세한 이용 안내 접힘(v23.84 ④)', () => {
  const pro = code('src/components/ProModal.tsx');
  const cardAt = pro.indexOf('data-testid={`pro-option-${opt.id}`}');
  const baselineAt = pro.indexOf('data-testid="pro-free-baseline"');
  const noteAt = pro.indexOf('data-testid="pro-free-note"');
  const unlocksAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  ok(cardAt > 0 && baselineAt > 0 && noteAt > 0 && unlocksAt > 0, '핵심 요소가 빠졌다');
  /* v23.110 ② — 무료 한도 기준 줄을 '패스에서 열려요' 격자 안으로 옮겼다. */
  ok(cardAt < noteAt, '무료 한도 줄이 카드보다 앞에 있다');
  ok(cardAt < baselineAt && baselineAt < unlocksAt, '옵션 카드가 경계 격자보다 먼저 오지 않는다');
  ok(!/pro-compare-toggle/.test(pro), '중복 비교표(v23.84 ④ 제거)가 남았다');
  const termsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  ok(termsAt > 0, '자세한 이용 안내(접힘)가 없다');
  const details = pro.slice(pro.lastIndexOf('<details', termsAt), termsAt + 200);
  ok(!/\sopen\b/.test(details), '자세한 이용 안내가 기본 펼침이다');
  ok(/group-open:rotate-180/.test(pro), '펼침 표시(▾)가 없다');
  /* 접힌 채로도 가격 기준은 보인다 — details 밖에 있어야 한다 */
  ok(baselineAt < pro.lastIndexOf('<details', termsAt), '기준 줄이 접히는 안쪽에 들어갔다');
  const grid = pro.slice(unlocksAt, pro.indexOf('data-testid="pro-sample-previews"'));
  /* v23.151 ② 계약 갱신 — 마지막 홀수 칸(포토북) 가운데 정렬. */
  ok((grid.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5, '경계 격자 칸 수가 5가 아니다');
  return '무료 한도 → 옵션 카드 → 기준 줄 → 경계 격자 5칸 · 이용 안내 접힘';
});

/* ⑥ */
check('⑥ 지도 종류 탭 — 선택 상태를 채움색으로 강조', () => {
  const sw = code('src/components/map/MapProviderSwitch.tsx');
  ok(/bg-brand-700 text-white/.test(sw), '선택 탭이 채움색이 아니다');
  ok(/bg-\[#EEF2F7\]/.test(sw), '컨테이너가 비활성 탭과 구분되지 않는다');
  /* v23.57 계약 갱신 — aria-pressed 는 '저장된 선택'이 아니라 **지금 그려진 지도**(shown)를 따른다. */
  ok(/aria-pressed=\{shown\}/.test(sw), 'aria-pressed 없음(v23.57: 실제 지도를 따르는 shown)');
  ok(/const shown = drawn === tab\.key;/.test(sw), '활성 판별(shown)이 그려진 지도를 따르지 않는다');
  ok(/min-h-\[32px\]/.test(sw), '탭 높이 32px 계약이 깨졌다(v2327 MAP-1)');
  return 'brand-700 채움 · 흰 글자 · 회색 컨테이너 · 32px';
});

/* ⑦ */
check('⑦ 복수 여정 다듬기 — 작은 글자 대비·검색 예시 잘림', () => {
  const split = code('src/components/plan/SplitTab.tsx');
  const noteAt = split.indexOf('data-testid="split-rounding-note"');
  ok(noteAt > 0, 'split-rounding-note 없음');
  ok(/text-ink-soft/.test(split.slice(Math.max(0, noteAt - 120), noteAt)), '정산 반올림 안내가 여전히 저대비(ink-faint)');
  const picker = code('src/components/map/MapPickerSheet.tsx');
  ok(/text-center text-\[10.5px\] text-ink-soft/.test(picker), '지도 시트 하단 안내가 저대비(ink-faint)');
  const place = code('src/components/plan/PlaceSheet.tsx');
  const placeholders = [...picker.matchAll(/장소·주소 검색 \(예: ([^)]*)\)/g), ...place.matchAll(/장소·주소 검색 \(예: ([^)]*)\)/g)].map((m) => m[1]);
  ok(placeholders.length >= 2, '검색 placeholder 가 사라졌다');
  ok(placeholders.filter((p) => !p.includes('${')).every((p) => p.length <= 10), `검색 예시가 길어 390px 에서 잘린다: ${JSON.stringify(placeholders)}`);
  return `정산·지도 안내 ink-soft · 검색 예시 ${JSON.stringify(placeholders)}`;
});

/* ⑧ */
check('⑧ 무료 원칙 불변 — 새 유료 게이트·결제·카드 등록 없음', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/card_number|cardNumber|CVC|orderId|requestPayment|imp_uid/.test(pro), '결제 수단 코드가 생겼다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(!/usePro|requirePro|paywall/i.test(sheet), '저장 안내 시트가 유료 게이트를 건다');
  const split = code('src/components/plan/SplitTab.tsx');
  ok((split.match(/pro \?/g) ?? []).length === 1, '정산 탭의 패스 분기가 늘었다');
  return '페이월·저장 안내·정산 모두 무료 범위 그대로';
});

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v2347 unit ${results.length - failed}/${results.length} · 실패 ${failed} ====`);
if (failed) process.exitCode = 1;
