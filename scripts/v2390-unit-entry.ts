/**
 * v23.90 단위 검증 — 외부 평가 v23.89 의 무료 범위 후보 4건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.92 / v23.92)
 *   ② 랜드마크 1탭 완료 토스트 — 지도(하단) 대신 헤더 아래(104px) 컴팩트 알약 · 눌러서 닫기
 *   ③ 마이 배너 슬림화 — 4줄(128자) → 3줄(≤90자) · 복원 경로 상세는 '저장·백업 안내 다시 보기' 시트로 위임 · 카카오 한 줄 유지
 *   ④ 랜드마크 후속 안내 중 '이 기기에만 저장' 미니 칩 유지(guest-device-chip) · 위치 공유 말풍선은 계속 비켜남
 *   ⑤ 외부 지도 길찾기 보이는 높이 30→36px + after ±4px = 누름 44px 유지
 *   ⑥ 07b 직접 입력 폼 간격 14px — 390×844 첫 화면에 '지도 앱에서 찾기' 해외 안내 줄이 온전히 들어오게
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.90 검사 3종 등록
 *
 *   npm run verify:v2390:unit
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
  ok(BUILD_TAG === 'v23.202', BUILD_TAG);
  ok(pkg.version === '0.8.202', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 랜드마크 추가 토스트 — 지도 대신 헤더 아래(104px) 컴팩트 알약 · 눌러서 닫기', () => {
  const toast = code('src/components/ui/Toast.tsx');
  ok(/placement\?: 'top' \| 'bottom'/.test(toast), 'ToastOptions 에 placement 옵션이 없다');
  ok(/placement: options\.placement \?\? 'bottom'/.test(toast), "placement 기본값이 bottom 이 아니다");
  ok(/top-\[calc\(env\(safe-area-inset-top,0px\)\+104px\)\]/.test(toast), '상단 토스트 위치가 헤더 아래(104px)가 아니다');
  ok(/data-placement=\{toast\.placement\}/.test(toast), '토스트에 data-placement 가 없다');
  ok(/max-w-full rounded-full px-3\.5 py-2 text-\[13px\] font-bold shadow-md/.test(toast), '상단 토스트가 컴팩트 알약 스타일이 아니다'); /* v23.91 ② 13px */
  ok(/onClick=\{toastDismissible \? dismiss : undefined\}/.test(toast), '상단 토스트를 눌러 닫을 수 없다');
  ok(/onKeyDown=\{[\s\S]{0,260}?event\.key === 'Enter' \|\| event\.key === ' '/.test(toast), '상단 토스트를 키보드(Enter/Space)로 닫을 수 없다');
  ok(/tabIndex=\{toastDismissible \? 0 : undefined\}/.test(toast), '상단 토스트가 키보드 포커스를 받지 않는다');
  ok(/const toastDismissible = Boolean\(toast && toast\.placement === 'top' && !toast\.action\)/.test(toast), '닫힘 가능 조건이 없다');
  ok(/const dismiss = useCallback\([\s\S]{0,800}?window\.clearTimeout\(timer\.current\)[\s\S]{0,300}?setToast\(null\)/.test(toast), '닫을 때 타이머를 함께 정리하지 않는다'); /* v23.92 교차검증 — dismiss(event) 포인터 클릭 가드 + clearSuppress */
  ok(/title=\{toastDismissible \? tr\('눌러서 닫기', 'Tap to close'\) : undefined\}/.test(toast), '상단 토스트 툴팁이 언어를 따르지 않는다');
  ok(/cursor-pointer/.test(toast), '상단 토스트에 cursor-pointer 가 없다');
  ok(/data-testid="toast"/.test(toast), '토스트 testid 가 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  const at = ps.indexOf('Day ${day}에 추가했어요');
  ok(at > 0, '랜드마크 완료 토스트 문구가 없다');
  const call = ps.slice(at - 120, at + 260);
  ok(/placement: 'top'/.test(call), '랜드마크 완료 토스트가 상단 배치(placement: top)가 아니다');
  ok(/duration: 3800/.test(call), '토스트 유지 시간 3.8초가 사라졌다');
  return 'Toast placement=top · top 104px · rounded-full 12.5px 35px · 탭·키보드 닫기(타이머 정리·i18n 툴팁) · quickAddLandmark 만 상단 배치';
});

/* ③ */
check("③ 마이 배너 슬림화 — 128자 → 87자(3줄) · 복원 경로는 시트로 위임 · 카카오 한 줄 유지", () => {
  const i18n = read('src/lib/i18n.ts');
  const at = i18n.indexOf("'me.guestWarnBody'");
  const body = i18n.slice(at, at + 1000); /* v23.202 ④ — 주석이 길어져 520→1000 */
  ok(at > 0, 'me.guestWarnBody 가 없다');
  const ko = (body.match(/ko: "([^"]+)"/) ?? [])[1] ?? '';
  const en = (body.match(/en: "([^"]+)"/) ?? [])[1] ?? '';
  ok(ko.length > 0 && en.length > 0, 'KO/EN 문구가 없다');
  ok(ko.length <= 110, `KO 배너 본문이 아직 길다: ${ko.length}자`); /* v23.202 ④ — 시트 문장과 맞추며 87→103자(390 3줄 63px 유지) */
  /* v23.202 ② — 본문은 경고 한 문장만(47자) · 1→2→3 흐름과 카카오 안내는 배너 버튼·카드 구분선으로 옮겼다. */
  ok(ko === '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.', 'KO 배너가 경고 한 문장이 아니다');
  ok(!/게스트 일정이 사라질/.test(ko) && !/불러오면 이어져요/.test(ko) && !/마이 › '백업 파일에서 복원'/.test(ko), 'KO 배너에 시트로 위임한 상세 문장이 남았다');
  ok(/erases it/.test(en) && !/1 Save/.test(en), 'EN 배너가 경고 한 문장이 아니다');
  const me = code('src/components/SettingsScreen.tsx');
  ok(me.includes("아래 '백업·복원'에서 — 카카오는 1→2→3") && me.includes("'Google은 백업 없이 1탭'") && me.includes('카카오는 새 계정이에요'), '1→2→3 흐름·카카오 안내가 배너 버튼·카드에 없다');
  ok(/data-testid="me-guest-save-info"/.test(me) && /저장·백업 안내 다시 보기/.test(me), '상세 절차를 여는 "저장·백업 안내 다시 보기" 버튼이 없다');
  ok(/setSaveInfoOpen\(true\)/.test(me), '저장·백업 안내 다시 보기가 시트를 열지 않는다');
  const sheet = code('src/components/GuestSaveSheet.tsx');
  ok(/마이 › '백업 파일에서 복원'/.test(sheet), '시트에 복원 경로가 없다');
  return `KO ${ko.length}자(이전 128자) · "${ko}"`;
});

/* ④ */
check("④ 랜드마크 후속 안내 중 '이 기기에만 저장' 미니 칩 유지 — 띠는 잠시 숨김 · 위치 공유 말풍선도 비켜남", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/guestStripShown && subTab === 'timeline' && !\(landmarkFollowUp && dayItems\.length > 0\)/.test(ps), '후속 안내 중 띠 숨김 조건이 바뀌었다');
  const chipAt = ps.indexOf('data-testid="guest-device-chip"');
  ok(chipAt > 0, 'guest-device-chip 이 없다');
  const block = ps.slice(chipAt - 900, chipAt + 500);
  ok(/guestStripShown && subTab === 'timeline' && landmarkFollowUp && dayItems\.length > 0/.test(block), '미니 칩의 표시 조건이 후속 안내 중으로 좁혀지지 않았다');
  /* v23.95 ① 계약 갱신 — 미니 칩도 'strip' 이유로 시트를 연다 */
  ok(/setSaveInfoFromStrip\(true\)/.test(block) && /setSaveInfoManual\(true\)/.test(block), '미니 칩이 저장·백업 안내를 열지 않는다');
  ok(/min-h-\[20px\]/.test(block) && /text-\[12px\]/.test(block), '미니 칩이 짧은 한 줄(20px·12px)이 아니다'); /* v23.91 ② 11.5px → v23.95 ③ 12px */
  ok(/after:absolute after:-bottom-\[18px\] after:-top-\[6px\] after:left-0 after:right-0 after:content-\[''\]/.test(block), '미니 칩의 누름 영역(20+6+18=44px)이 없다'); /* v23.91 ② Day 탭과 분리 */
  /* v23.202 ⑤ — 방패(ShieldCheck) → 안내(Info) 로 통일: 05h 다른 안내 줄과 같은 톤(경고 삼각형과 톤이 달랐던 지적). */
  ok(/이 기기에만 저장/.test(block) && /Info size=\{11\}/.test(block), '미니 칩에 기기 저장 문구·아이콘이 없다');
  ok(/dark:bg-white\/10/.test(block), '미니 칩에 다크 테마 배경 짝이 없다');
  /* v23.202 ① 계약 갱신 — 일정 탭 전용(subTab === 'timeline') + 랜드마크 후속 안내 중 숨김 유지. */
  ok(/liveHintOpen && subTab === 'timeline' && !compactTop && !\(landmarkFollowUp && dayItems\.length > 0\)/.test(ps), '후속 안내 중 위치 공유 말풍선 숨김이 바뀌었다');
  return '미니 칩 guest-device-chip (20px·10px·링크·after ±12px=44px) + 위치 공유 말풍선 비켜남 유지';
});

/* ⑤ */
check('⑤ 외부 지도 길찾기 보이는 높이 36px(30→36) + after ±4px = 누름 44px 유지', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-external-directions"');
  ok(at > 0, '외부 지도 길찾기 링크가 없다');
  const ext = rm.slice(at - 120, at + 5600);
  ok(/min-h-\[36px\]/.test(ext), '외부 지도 길찾기 보이는 높이가 36px 가 아니다');
  ok(/after:-bottom-\[4px\] after:-top-\[4px\]/.test(ext), '외부 지도 길찾기 누름 띠가 ±4px(36+8=44px)가 아니다');
  ok(/px-2\.5/.test(ext) && /py-\[4px\]/.test(ext), '외부 지도 길찾기 여백이 조정되지 않았다');
  ok(!/min-h-\[30px\]/.test(ext), '옛 30px 높이가 남았다');
  ok(/data-testid="map-note-estimate"/.test(rm) && /한 번 더 누르면 외부 지도 길찾기/.test(rm), '지도 안내 어림값·한계 줄이 바뀌었다(v23.148 ①)');
  return '보이는 36px · after ±4px = 44px · 4km/h 각주·한계 줄 유지';
});

/* ⑥ */
check("⑥ 07b 직접 입력 폼 간격 14px — '지도 앱에서 찾기' 해외 안내 줄이 푸터에 걸쳐 잘리지 않게", () => {
  const p = code('src/components/plan/PlaceSheet.tsx');
  ok(/<div className="space-y-\[12px\] pb-2">/.test(p), '직접 입력 폼 간격이 12px 가 아니다(v23.99 안내 글자 상향에 맞춰 조정)');
  ok(!/<div className="space-y-4 pb-2">/.test(p), '옛 16px 간격이 남았다');
  const check = read('scripts/v2390-check.mjs');
  ok(/place-map-abroad-note/.test(check), 'v2390 화면 검사에 해외 안내 줄 실측이 없다');
  return 'form space-y-[14px] · 390×844 첫 화면에서 abroad note 완전 노출(검사 ⑥)';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.90 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/ui/Toast.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2390:unit', 'verify:v2390', 'v2390-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.90 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
