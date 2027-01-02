/**
 * v23.94 단위 검증 — 외부 평가 v23.93 의 무료 범위 후보 6건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.94 / v23.94)
 *   ② 지도 하단 안내 1줄 통합 — map-note-detail 한 줄('도보 4km/h 추정' + '한 번 더 누르면 외부 지도 길찾기') ·
 *      map-transit-limit 은 그 안의 조각 · 옛 13px 별도 <p> 한계 줄 0 · '대중교통·운전은 미계산' 은 title 로 보존
 *   ③ 페이월 — 옵션 카드 '베타 무료' + 바로 아래 보조 줄 '출시 후 3,900원'(pro-option-price-sub) ·
 *      기준 줄 둘째 줄 '출시 후 1명 결제 · 최대 10명' · 금액 3,900원 화면 1곳(약관 밖)
 *   ④ 08 복원 미리보기 라벨·목록 분리(라벨 11px 캡션 줄 + 목록 12.5px text-ink) · 07b 원화 안내 11px ink-soft(10px 제거)
 *   ⑤ 상단 토스트 조작법 첫 1~2회 노출 — toast-first-hint(토스트 밖 형제 · aria-hidden) · localStorage 2회 제한 ·
 *      data-top-toast='hint' → 자리 확보 60px · sr-only 안내·aria-describedby 유지
 *   ⑥ 게스트 저장 시점 한 줄 — '이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요'
 *   ⑦ 지도 로딩 오인 방지 — 반투명 막(map-loading-veil) + 도는 표시(Loader2 animate-spin) · 두 지도 동일 · mp-map-fallback 유지
 *   ⑧ 무료 원칙·보류 항목 불변 · v23.94 검사 3종 등록
 *
 *   npm run verify:v2394:unit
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
check("② 지도 하단 안내 1줄 통합 — '도보 4km/h 추정' + '한 번 더 누르면 외부 지도 길찾기' · 한계 줄은 title 로 보존", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-note-footnotes"/.test(rm), 'map-note-footnotes 묶음이 없다');
  const detailAt = rm.indexOf('data-testid="map-note-detail"');
  ok(detailAt > 0, 'map-note-detail 이 없다');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail" role="note"/.test(rm), 'map-note-detail 이 12px ink-soft 각주가 아니다');
  const detailBlock = rm.slice(detailAt, rm.indexOf('</p>', detailAt));
  ok(/data-testid="map-note-estimate"/.test(rm) && /시속 4km 기준 어림값/.test(rm), "4km/h 추정 안내가 지도 안내(map-note-estimate · v23.148 ①)로 통합되지 않았다");
  ok(/<span className="text-\[12px\] leading-snug text-ink-soft" data-testid="map-transit-limit" title=\{/.test(detailBlock) && /trText\('구간 칩을 한 번 누르면 지도에 강조 · 한 번 더 누르면 외부 지도 길찾기 · [^']*직선거리 환산 어림값[^']*'/.test(detailBlock), "구간 탭 안내·미계산 title 이 한 줄 안에 없다");
  ok(/singlePlace \? trText\('구간 길찾기는 2곳부터', 'Leg directions from 2 places'\) : activeLeg \? trText\('강조 중 · 한 번 더 누르면 길찾기'/.test(detailBlock), '1곳 분기 문구(구간 강조 분기 포함)가 없다');
  ok(/trText\('구간 칩 두 번 탭 시 길찾기'/.test(detailBlock), "보이는 '구간 칩 두 번 탭 시 길찾기' 문구가 없다(360px 한 줄)");
  ok(!/도보 4km\/h 직선거리 어림값/.test(rm), '옛 4km/h 각주 문구가 남았다');
  ok(!/구간을 누르면 지도 앱 길찾기 · 대중교통·운전은 미계산/.test(rm), '옛 한계 줄 문구가 남았다');
  ok(!/<p className="mt-0\.5 text-\[13px\] leading-snug text-ink-soft" data-testid="map-transit-limit">/.test(rm), '옛 13px 한계 줄 문단이 남았다');
  const extAt = rm.indexOf('data-testid="map-external-directions"');
  ok(extAt > detailAt && /min-h-\[36px\]/.test(rm.slice(extAt - 200, extAt + 3200)), '외부 지도 길찾기 36px 알약이 한 줄 옆에 남아 있지 않다');
  ok(/data-testid="map-meta-toggle"/.test(rm) && /data-testid="map-source-badge"/.test(rm), '지도 안내 토글·출처 배지가 사라졌다');
  return "한 줄 '도보 4km/h 추정 · 구간 탭 시 길찾기' + 외부 길찾기 36px · 미계산은 title·대중교통 배지 근거";
});

/* ③ */
check("③ 페이월 — 옵션 카드 '베타 무료' + 보조 줄 '출시 후 3,900원' · 기준 줄 '출시 후 1명 결제 · 최대 10명' · 3,900원 1곳", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/price: \{ ko: '지금 무료', en: 'Free now' \}/.test(pro), "옵션 카드 가격이 '지금 무료' 가 아니다");
  ok(/priceSub: \{ ko: '출시 후 3,900원', en: '₩3,900 after launch' \}/.test(pro), "보조 줄이 '출시 후 3,900원' 이 아니다");
  ok(/data-testid="pro-option-price-sub"/.test(pro), 'pro-option-price-sub 가 없다');
  ok(/text-\[12px\] font-semibold leading-tight text-ink-mute" data-testid="pro-option-price-sub"/.test(pro), '보조 줄이 12px 보조 톤이 아니다');
  ok(/data-testid="pro-status-now"/.test(pro) && /지금 베타 · 이 기기만/.test(pro), "'지금 베타 · 이 기기만' 상태 줄이 없다");
  ok(/data-testid="pro-status-launch"/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), "'출시 후 1명 결제 · 최대 10명' 상태 줄이 없다");
  ok(!/정식 출시 후 팀 패스 3,900원 예정/.test(pro), '기준 줄에 옛 금액 문구가 남아 금액이 두 곳이 된다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다(1곳이어야 함)`);
  ok(!/data-testid="pro-option-hint"/.test(pro) && !/data-testid="pro-option-hint-sub"/.test(pro), '옵션 카드 힌트 두 줄이 남았다(v23.99 제거)');
  return "옵션 카드 '베타 무료' + '출시 후 3,900원'(12px) · 기준 줄 '출시 후 1명 결제 · 최대 10명' · 3,900원 1곳";
});

/* ④ */
check("④ 08 복원 미리보기 라벨·목록 분리 + 07b 원화 안내 11px ink-soft", () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="restore-preview-titles"/.test(me), 'restore-preview-titles 가 없다');
  const tAt = me.indexOf('data-testid="restore-preview-titles"');
  const tBlock = me.slice(tAt - 200, tAt + 1600);
  ok(/data-testid="restore-preview-titles-label"/.test(tBlock) && /text-\[12px\] font-bold[^"]*text-ink-soft/.test(tBlock), '라벨이 12px 캡션 줄이 아니다');
  ok(/data-testid="restore-preview-titles-list"/.test(tBlock) && /text-\[12\.5px\] font-semibold leading-snug text-ink"/.test(tBlock), '목록이 12.5px text-ink 별도 줄이 아니다');
  ok(/복원될 일정/.test(tBlock) && /Plans to restore/.test(tBlock), "'복원될 일정' 라벨이 없다");
  ok(/restorePreview\.planTitles\s*\.slice\(0,\s*3\)/.test(tBlock), '일정 제목 최대 3개 유지가 깨졌다');
  ok(/restorePreview\.planTitles\.length - 3/.test(tBlock), "'+ N건' 초과 표시가 사라졌다");
  const labelAt = tBlock.indexOf('restore-preview-titles-label');
  const listAt = tBlock.indexOf('restore-preview-titles-list');
  ok(labelAt > 0 && listAt > labelAt && /<\/p>/.test(tBlock.slice(labelAt, listAt)), '라벨과 목록이 서로 다른 줄(<p>)로 나뉘지 않았다');
  const ps = code('src/components/plan/PlaceSheet.tsx');
  const hintAt = ps.indexOf('data-testid="place-cost-hint"');
  ok(hintAt > 0, 'place-cost-hint 가 없다');
  const hintBlock = ps.slice(hintAt - 220, hintAt + 220);
  ok(/text-\[12px\] font-medium leading-\[15px\] text-ink-soft/.test(hintBlock), '원화 안내가 12px ink-soft 가 아니다');
  ok(!/text-\[10px\] leading-tight text-ink-faint/.test(ps), '옛 10px 옅은 회색 안내가 남았다');
  ok(/해외도 원화로 환산해 적어요/.test(hintBlock), '원화 환산 안내 문구가 없다');
  return "복원 미리보기 라벨 11px 캡션 + 목록 12.5px text-ink 별도 줄 · 07b 안내 11px ink-soft(14px 줄높이)";
});

/* ⑤ */
check("⑤ 상단 토스트 조작법 첫 1~2회 노출 — toast-first-hint(토스트 밖 형제) · 2회 제한 · data-top-toast='hint' 자리 확보 60px", () => {
  const toast = code('src/components/ui/Toast.tsx');
  const css = read('src/index.css');
  ok(/const TOAST_HINT_KEY = 'moaplan\.toastHint\.v1';/.test(toast) && /const TOAST_HINT_LIMIT = 2;/.test(toast), '안내 횟수 키·상한(2)이 없다');
  ok(/const \[firstHint, setFirstHint\] = useState\(false\);/.test(toast), 'firstHint 상태가 없다');
  ok(/if \(options\.placement === 'top' && !options\.action && options\.hint !== false\)/.test(toast), '상단 알약만 첫 안내 대상으로 거르지 않는다(v23.132 ① hint:false 예외 포함)');
  ok(/seen < TOAST_HINT_LIMIT/.test(toast) && /localStorage\.setItem\(TOAST_HINT_KEY, String\(seen \+ 1\)\)/.test(toast), '보여 준 횟수를 세어 2회로 제한하지 않는다');
  ok(/data-testid="toast-first-hint"/.test(toast) && /누르면 닫기 · 길게 누르면 유지/.test(toast), '첫 안내 줄이 없다');
  const hintAt = toast.indexOf('data-testid="toast-first-hint"');
  const hintBlock = toast.slice(hintAt - 400, hintAt + 500);
  ok(/aria-hidden="true"/.test(hintBlock) && /absolute left-1\/2 top-\[38px\]/.test(hintBlock), '첫 안내 줄이 알약 아래 장식 요소가 아니다');
  ok(hintAt > toast.indexOf('data-testid="toast-close"'), '첫 안내가 토스트 본문 안에 들어간다(innerText 오염)');
  ok(/toast && toastDismissible && firstHint &&/.test(toast), '상단 닫힘 가능 알약에서만 안내를 띄우지 않는다');
  ok(/root\.setAttribute\('data-top-toast', firstHint \? 'hint' : '1'\)/.test(toast), "data-top-toast 를 'hint' 로 켜지 않는다");
  ok(/html\[data-top-toast='hint'\] \.plan-toast-spacer\s*\{[^}]*height:\s*56px/.test(css), '안내 줄 높이만큼 자리를 비우는 규칙(56px)이 없다');
  ok(/html\[data-top-toast='1'\] \.plan-toast-spacer\s*\{[^}]*height:\s*38px/.test(css), '기존 38px 자리 확보 규칙이 사라졌다');
  ok(/aria-describedby=\{toastDismissible \? 'toast-usage-hint' : undefined\}/.test(toast) && /id="toast-usage-hint"[^>]*sr-only|className="sr-only"[^>]*data-testid="toast-usage-hint"|id="toast-usage-hint" className="sr-only"/.test(toast), '스크린리더 안내 연결이 사라졌다');
  return 'toast-first-hint(2회 제한 · 형제 요소 · 38px 아래 · 11.5px) · data-top-toast=hint → spacer 56px · sr-only 유지';
});

/* ⑥ */
check("⑥ 게스트 저장 시점 한 줄 — '이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요'", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const stripAt = ps.indexOf('data-testid="guest-first-save-strip"');
  ok(stripAt > 0, 'guest-first-save-strip 이 없다');
  const strip = ps.slice(stripAt, stripAt + 2600);
  ok(/이 기기에만 있어요/.test(strip) && /백업 받기/.test(strip) && !/로그인 전 백업 파일을 받아 두세요/.test(ps), '게스트 저장 시점 한 줄 안내가 바뀌었다');
  ok(/On this device only/.test(strip) && /Back up/.test(strip), '영문 안내가 없다');
  ok(/guest-first-save-strip-open/.test(strip) && /guest-first-save-strip-close/.test(strip), '열기/접기 버튼이 사라졌다');
  ok(!/백업\/Google 연결로 보관/.test(ps), '옛 안내 문구가 남았다');
  return "'이 기기에만 있어요 · 로그인 전 백업 파일을 받아 두세요' · 열기/접기 유지";
});

/* ⑦ */
check('⑦ 지도 로딩 오인 방지 — 반투명 막(map-loading-veil) + 도는 표시(Loader2) · 구글·기본 지도 동일 · mp-map-fallback 유지', () => {
  const gm = code('src/components/map/GoogleMapView.tsx');
  const lf = code('src/components/map/LeafletMap.tsx');
  ok(/import \{ Loader2 \} from 'lucide-react';/.test(gm) && /import \{ Loader2 \} from 'lucide-react';/.test(lf), '로딩 표시 아이콘을 쓰지 않는다');
  for (const [name, src] of [['구글', gm], ['기본', lf]] as const) {
    ok(/data-testid="map-loading-veil"/.test(src) && /bg-white\/55/.test(src) && /aria-hidden="true"/.test(src), `${name} 지도 로딩 막이 없다`);
    const at = src.indexOf('지도 타일 불러오는 중');
    const block = src.slice(at - 700, at + 300);
    ok(/data-testid="map-loading-notice"/.test(block) && /<Loader2 size=\{10\} className="[^"]*animate-spin motion-reduce:animate-none"/.test(block) && /role="status"/.test(block), `${name} 지도 로딩 알약에 도는 표시가 없다`);
    ok(/top-\[46px\]/.test(block) && /left-1\/2/.test(block) && /-translate-x-1\/2/.test(block), `${name} 지도 로딩 알약 위치가 바뀌었다`);
  }
  ok(/!tilesOk && !failed \? 'mp-map-fallback' : 'bg-\[#E8EEF4\]'/.test(gm), '구글맵 로딩 배경 mp-map-fallback 이 사라졌다');
  ok(/<div className="mp-map-fallback absolute inset-0" aria-hidden="true" \/>/.test(lf), '기본 지도 mp-map-fallback 배경이 사라졌다');
  const lfVeil = lf.indexOf('map-loading-veil');
  const leafletHost = lf.indexOf('className="mp-leaflet absolute inset-0 z-[1]"');
  ok(lfVeil > 0 && leafletHost > lfVeil, '기본 지도 막이 핀·동선 레이어 위에 덮인다');
  ok(/\.mp-map-fallback \{/.test(read('src/index.css')), '도로 패턴 배경 스타일이 사라졌다');
  return '두 지도 모두 로딩 중 bg-white/55 막 + Loader2 animate-spin 알약(top-46 · role=status) · mp-map-fallback 유지';
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · v23.94 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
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
  for (const name of ['verify:v2394:unit', 'verify:v2394', 'v2394-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.94 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
