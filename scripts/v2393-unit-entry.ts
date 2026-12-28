/**
 * v23.93 단위 검증 — 외부 평가 v23.92 의 무료 범위 후보를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.93 / v23.93)
 *   ② 복원 전 미리보기 모달에 일정 제목 — planTitles · 최대 3개 · '+ N건' · 이름 없는 일정 대체
 *   ③ 07b 직접 입력 — 예상 비용 '(원화 기준)' + 해외일 때 원화 환산 안내 · 현지어 주소 짧은 플레이스홀더 + px-3
 *   ④ 상단 토스트 — × 닫기 버튼(24px 이상 접근 이름) · wrapper aria-label 에 '누르면 닫기 · 길게 누르면 유지' ·
 *      기존 길게 누르기(400ms · +1.6초 · 포인터 전용 suppress) 유지
 *   ⑤ 지도 로딩/폴백 일관성 — 구글맵 로딩 배경 mp-map-fallback · 로딩 알약 top-[46px] 가운데(두 지도 동일) ·
 *      해외 폴백에도 국내와 같은 한 줄 폴백 스트립
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.93 검사 3종 등록
 *
 *   npm run verify:v2393:unit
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
  ok(BUILD_TAG === 'v23.155', BUILD_TAG);
  ok(pkg.version === '0.8.155', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 복원 전 미리보기 모달에 일정 제목 — planTitles · 최대 3개 · '+ N건' · 날짜/건수/취소/복원하기 유지", () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/planTitles: string\[\];/.test(me), '복원 미리보기 상태에 planTitles 가 없다');
  ok(/planTitles: data\s*\?\s*data\.plans\.map\(/.test(me), '복원 파일의 일정 제목을 모으지 않는다');
  ok(/bundle\.plan\?\.title/.test(me), '일정 번들에서 plan.title 을 읽지 않는다');
  ok(/data-testid="restore-preview-titles"/.test(me), 'restore-preview-titles 항목이 없다');
  ok(/restorePreview\.planTitles\s*\.slice\(0,\s*3\)/.test(me), '일정 제목을 최대 3개로 자르지 않는다');
  ok(/restorePreview\.planTitles\.length - 3/.test(me) && /\+ \$\{restorePreview\.planTitles\.length - 3\}건/.test(me), "'+ N건' 초과 표시가 없다");
  ok(/이름 없는 일정/.test(me) && /Untitled plan/.test(me), '제목 없는 일정 대체 문구가 없다');
  ok(/복원될 일정/.test(me) && /Plans to restore/.test(me), "'복원될 일정' 라벨이 없다");
  for (const id of ['restore-preview', 'restore-preview-date', 'restore-preview-count', 'restore-preview-cancel', 'restore-preview-confirm']) {
    ok(me.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  }
  ok(/복원하면 아래 내용이 새 일정으로 추가돼요\. 지금 일정은 그대로 남아요\./.test(me), '복원 안내 문장이 바뀌었다');
  return "planTitles · 최대 3개 · '+ N건' · 이름 없는 일정 · 기존 날짜/건수/버튼 유지";
});

/* ③ */
check("③ 07b 직접 입력 — 예상 비용 '(원화 기준)' + 해외 원화 환산 안내 · 현지어 주소 짧은 플레이스홀더 + px-3", () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/tr\('예상 비용', 'Estimated cost'\)\} <span[^>]*>\{tr\('\(원화 기준\)', '\(KRW\)'\)\}/.test(ps), '예상 비용 라벨이 (원화 기준)으로 바뀌지 않았다');
  ok(!/tr\('\(원\)', '\(KRW\)'\)/.test(ps), "옛 '(원)' 라벨이 남았다");
  const hintAt = ps.indexOf('data-testid="place-cost-hint"');
  ok(hintAt > 0, 'place-cost-hint 가 없다');
  const hintBlock = ps.slice(hintAt - 260, hintAt + 260);
  ok(/overseasSearch && \(/.test(hintBlock), '해외일 때만 원화 환산 안내를 보여 주지 않는다');
  ok(/해외도 원화로 환산해 적어요/.test(hintBlock) && /Even overseas, enter KRW/.test(hintBlock), '원화 환산 안내 문구가 없다');
  const localAt = ps.indexOf('id="place-local-address"');
  ok(localAt > 0, 'place-local-address 입력이 없다');
  const localBlock = ps.slice(localAt - 120, localAt + 520);
  ok(/className="input px-3"/.test(localBlock), '현지어 주소 입력 패딩이 px-3 이 아니다');
  ok(/예\) 大阪市中央区難波1-2-3/.test(localBlock) && /e\.g\. 1-2-3 Namba, Osaka/.test(localBlock), '짧은 플레이스홀더가 아니다');
  ok(!/大阪市中央区難波1-2-3 \/ 1-2-3 Namba, Osaka/.test(ps), '옛 긴 플레이스홀더가 남았다');
  return "라벨 '예상 비용 (원화 기준)' + '해외도 원화로 환산해 적어요'(해외 한정) · '예) 大阪市中央区難波1-2-3' px-3";
});

/* ④ */
check('④ 상단 토스트 × 닫기 버튼 + 접근 이름 · aria-describedby 로 닫기/길게 유지 안내(래퍼 aria-label 0) · 기존 길게 누르기 유지', () => {
  const toast = code('src/components/ui/Toast.tsx');
  ok(/import \{ X \} from 'lucide-react';/.test(toast), 'lucide X 아이콘을 쓰지 않는다');
  ok(/data-testid="toast-close"/.test(toast), 'toast-close 버튼이 없다');
  ok(/aria-label=\{tr\('알림 닫기', 'Dismiss notification'\)\}/.test(toast), '× 버튼 접근 이름이 없다');
  ok(/title=\{tr\('알림 닫기', 'Dismiss notification'\)\}/.test(toast), '× 버튼 title 이 없다');
  const closeAt = toast.indexOf('data-testid="toast-close"');
  const closeBlock = toast.slice(closeAt - 300, closeAt + 700);
  ok(/onPointerDown=\{\(event\) => event\.stopPropagation\(\)\}/.test(closeBlock) && /onPointerUp=\{\(event\) => event\.stopPropagation\(\)\}/.test(closeBlock), '× 누름이 토스트 길게 누르기로 번진다');
  ok(/onClick=\{\(event\) => \{[\s\S]{0,120}?event\.stopPropagation\(\);[\s\S]{0,80}?dismiss\(\);/.test(closeBlock), '× 클릭이 닫기로 이어지지 않는다');
  ok(/h-5 w-5/.test(closeBlock) && /after:-inset-2/.test(closeBlock), '× 보이는 크기·누름 영역이 아니다');
  ok(/<X size=\{12\}/.test(closeBlock) && /aria-hidden="true"/.test(closeBlock), '× 아이콘에 aria-hidden 이 없다');
  ok(/aria-describedby=\{toastDismissible \? 'toast-usage-hint' : undefined\}/.test(toast), 'aria-describedby 가 toast-usage-hint 를 가리키지 않는다');
  const wrapAt = toast.indexOf('role="status"');
  const wrapBlock = toast.slice(wrapAt, toast.indexOf('>', wrapAt));
  ok(!/aria-label=/.test(wrapBlock), 'role=status 래퍼에 aria-label 이 남아 자식 메시지·× 를 가릴 수 있다');
  ok(/id="toast-usage-hint"[^>]*data-testid="toast-usage-hint"/.test(toast) && /className="sr-only"/.test(toast), 'sr-only toast-usage-hint 안내가 없다');
  ok(/누르면 닫기 · 길게 누르면 유지/.test(toast) && /Tap to close · hold to keep/.test(toast), '닫기·길게 유지 안내 문구가 없다');
  ok(toast.indexOf('toast-usage-hint') < toast.indexOf('data-testid="toast"'), '안내가 토스트 밖 형제로 렌더되지 않는다(innerText 오염)');
  ok(/const HOLD_MS = 400;/.test(toast) && /const HOLD_EXTRA_MS = 1600;/.test(toast), '길게 누르기 시간이 바뀌었다');
  ok(/const suppressTimer = useRef<number \| null>\(null\);/.test(toast) && /if \(fromPointer && suppressClick\.current\)/.test(toast), '포인터 전용 suppress 계약이 바뀌었다');
  ok(/onClick=\{toastDismissible \? dismiss : undefined\}/.test(toast), '토스트 본문 탭 닫기가 바뀌었다');
  return '× 버튼(20px 보임 · 36px 누름 · aria-label 알림 닫기 · stopPropagation) · sr-only 안내를 aria-describedby 로 연결 · HOLD 400/+1600 유지';
});

/* ⑤ */
check('⑤ 지도 로딩/폴백 일관성 — 구글맵 로딩 배경 mp-map-fallback · 로딩 알약 top-46(상단 탭 40 아래) 가운데(두 지도 동일) · 폴백 스트립 유지', () => {
  const gm = code('src/components/map/GoogleMapView.tsx');
  ok(/!tilesOk && !failed \? 'mp-map-fallback' : 'bg-\[#E8EEF4\]'/.test(gm), '구글맵 로딩 배경이 기본 지도와 다른 민회색이다');
  const gmAt = gm.indexOf('지도 타일 불러오는 중');
  const gmBlock = gm.slice(gmAt - 700, gmAt + 240);
  ok(/data-testid="map-loading-notice"/.test(gmBlock) && /top-\[46px\]/.test(gmBlock) && /left-1\/2/.test(gmBlock) && /-translate-x-1\/2/.test(gmBlock), '구글맵 로딩 알약이 배지 아래 가운데가 아니다');
  ok(/role="status"/.test(gmBlock), '구글맵 로딩 알약이 상태로 읽히지 않는다');
  const lf = code('src/components/map/LeafletMap.tsx');
  const lfAt = lf.indexOf('지도 타일 불러오는 중');
  const lfBlock = lf.slice(lfAt - 700, lfAt + 240);
  ok(/data-testid="map-loading-notice"/.test(lfBlock) && /top-\[46px\]/.test(lfBlock) && /left-1\/2/.test(lfBlock) && /-translate-x-1\/2/.test(lfBlock), '기본 지도 로딩 알약이 구글맵과 같은 위치가 아니다');
  ok(/role="status"/.test(lfBlock), '기본 지도 로딩 알약이 상태로 읽히지 않는다');
  ok(/bg-white\/95/.test(gmBlock) && /bg-white\/95/.test(lfBlock), '로딩 알약 배경이 두 지도에서 다르다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const fallbackNoticeActive = canSwitchMap && !overseas && activeMap === 'basic' && storedChoice !== 'basic';/.test(rm), '국내 폴백 스트립 조건이 바뀌었다(v23.110 ③)');
  /* v23.155 ① 계약 갱신 — 해외 풀폭 동선 링크(fallbackRouteOnly·map-google-route) 제거, 동선 길찾기는 도크 알약(map-external-directions) 하나. */
  ok(!/fallbackRouteOnly/.test(rm) && !/map-google-route/.test(rm), 'v23.151 해외 풀폭 동선 링크가 남았다');
  ok(/MAP_TEXT\.fallbackNotice/.test(rm) && /map-route-fallback-notice/.test(rm) && /data-testid="map-external-directions"/.test(rm), '폴백 스트립·길찾기 알약 구성이 바뀌었다');
  return "구글맵 로딩 mp-map-fallback · 알약 top-[46px] 가운데 role=status(두 지도 동일) · 국내 폴백 한 줄 스트립 · 동선 길찾기 알약 하나";
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.93 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/place/PlaceDetailSheet.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/map/GoogleMapView.tsx'),
    code('src/components/map/LeafletMap.tsx'),
    code('src/components/ui/Toast.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2393:unit', 'verify:v2393', 'v2393-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.93 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
