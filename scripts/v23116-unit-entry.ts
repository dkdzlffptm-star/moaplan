/**
 * v23.126 단위 검증 — v23.126 3자 외부 평가(평균 8.3 · 목표 8.5) 후보를 무료·웹 범위에서 해소.
 *   ① 06a-me-top '보관 기간' 노트 12px → 13px (Haiku 5.5: 크기가 문제) · text-ink 15.9:1 유지
 *   ② 툴팁(title)만 의존하던 폴백 안내 보완 — PlaceFullMap(장소 전체 화면 지도)에 13px 한 줄 폴백 힌트
 *      (RouteMap 의 map-switch-fallback-hint · MapPickerSheet 의 map-picker-fallback-notice 와 같은 말)
 *   ③ 국내 지도 앱 무료 딥링크 — RouteMap 하단 '지도 앱으로' 줄(네이버·카카오·구글) ·
 *      유료 API 없이 directionUrlForApp·googleRouteUrl 의 공개 URL 만 사용 · 해외 일정에는 없음
 *   ④ 홈 첫 진입 핵심 흐름 한 줄 — home-flow-guide '일정 만들기 → 링크 공유 → 일행 참여' (내 일정 없을 때만)
 *   ⑤ 게스트 이관 문구 통일 — 홈 저장 칩 '이 기기에만 저장' · GuestRestorePrompt '3 복원 남음' ·
 *      페이월 3,900원 표기 1곳 + '실결제·자동 전환 없음'·'지금 베타' 조건 근접 유지
 *   ⑥ 무료 한도 도달 상태 다음 행동 — ReceiptScanSheet receipt-limit-reached + 한도 시 버튼이 페이월로 바로
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23116:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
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
check("① 06a-me-top '보관 기간' 노트 12px → 13px — text-ink(#191F28 · 15.9:1) 유지 · 문구 유지", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/text-\[13px\] leading-\[17px\] text-ink" data-testid="me-storage-note"/.test(ss), '보관 기간 노트가 13px ink 가 아니다');
  ok(!/text-\[12px\] leading-snug text-ink" data-testid="me-storage-note"/.test(ss), '옛 12px 노트가 남았다');
  ok(/보관: 앱 삭제 전까지/.test(ss) && /지우기: 브라우저 설정/.test(ss), '보관 기간 문구가 바뀌었다');
  return 'me-storage-note 13px · text-ink(#191F28) · 문구 유지';
});

/* ② */
check('② PlaceFullMap 폴백 힌트 — title 툴팁 대신 화면 13px 한 줄(role=status) · MAP_TEXT 공용 문구 · 탭은 힌트 아래로', () => {
  const pm = code('src/components/map/PlaceFullMap.tsx');
  ok(/useMapChoice/.test(pm), '기기 지도 선택(useMapChoice)을 읽지 않는다');
  ok(/const fallbackActive = Boolean\(canSwitchMap\) && !overseas && activeMap === 'basic' && mapChoice !== 'basic'/.test(pm), '폴백 판정이 없다');
  ok(/data-testid=\{`\$\{testIdPrefix\}-fallback-hint`\}/.test(pm), '폴백 힌트 testid 가 없다');
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(pm), '폴백 힌트가 13px 이 아니다');
  ok(/role="status"/.test(pm), '폴백 힌트 role=status 가 없다');
  ok(/MAP_TEXT\.switchFallbackHintKakao\.ko/.test(pm) && /MAP_TEXT\.switchFallbackHintGoogle\.ko/.test(pm), 'RouteMap 과 같은 공용 문구를 쓰지 않는다');
  ok(/fallbackActive \? 'top-\[30px\]' : 'top-2'/.test(pm), '탭 위치가 힌트 아래로 내려가지 않는다');
  /* 실태 점검 — 다른 지도 화면의 폴백 안내는 화면 텍스트가 이미 있다(RouteMap 힌트 · MapPickerSheet 고지). */
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-switch-fallback-hint"/.test(rm), 'RouteMap 폴백 힌트가 사라졌다');
  const mp = code('src/components/map/MapPickerSheet.tsx');
  ok(/data-testid="map-picker-fallback-notice"/.test(mp) && /MAP_TEXT\.fallbackWhy\.ko/.test(mp), 'MapPickerSheet 폴백 고지가 사라졌다');
  return 'PlaceFullMap 13px role=status 힌트(공용 MAP_TEXT) · RouteMap 힌트 · MapPickerSheet 고지 유지';
});

/* ③ */
check("③ 지도 앱 무료 딥링크 — '지도 앱으로' 줄(국내 네이버·카카오·구글 · 해외 구글만) · 공개 URL 만", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/import \{ directionUrlForApp, directionsUrl, googleRouteCoverage, googleRouteUrl, mapAppText, mapAppUrl, type MapApp \}/.test(rm), 'mapLinks 공개 URL 도우미를 쓰지 않는다');
  ok(/if \(located\.length < 2\) return \[\];/.test(rm), '2곳 이상 조건이 없다(v23.126 ① 해외도 같은 줄)');
  ok(/const apps: MapApp\[\] = overseas \? \['google'\] : \['naver', 'kakao', 'google'\];/.test(rm), '해외는 구글 하나만 두는 조건이 없다');
  ok(/kakao: overseas \? null : directionUrlForApp\('kakao', toT, \{ from: fromT, km: totalKm \}\)/.test(rm), '카카오 길찾기 주소가 없다');
  ok(/naver: overseas \? null : directionUrlForApp\('naver', toT, \{ from: fromT, km: totalKm \}\)/.test(rm), '네이버 길찾기 주소가 없다');
  ok(/google: googleRoute,/.test(rm), '구글은 기존 동선 주소(경유지 포함)를 쓰지 않는다');
  ok(/data-testid="map-directions-apps"/.test(rm) && /\{trText\('지도 앱으로', 'Open in'\)\}/.test(rm), "'지도 앱으로' 줄이 없다");
  ok(/data-testid=\{`map-directions-app-\$\{link\.app\}`\}/.test(rm), '앱별 링크 testid 가 없다');
  ok(/target="_blank"/.test(rm) && /rel="noreferrer"/.test(rm), '새 창 + noreferrer 가 없다');
  ok(/min-h-\[28px\]/.test(rm), '앱 링크 높이가 28px 이 아니다');
  ok(!/googleapis\.com\/maps\/api/.test(rm), '유료 지도 API 호출이 생겼다');
  ok(/data-testid="map-external-directions"/.test(rm), '기존 외부 지도 길찾기 알약이 사라졌다');
  return '국내 네이버·카카오·구글(경유지 포함) · 해외 구글 하나(2곳 이상) · 공개 URL';
});

/* ④ */
check("④ 홈 첫 진입 핵심 흐름 한 줄 — home-flow-guide '일정 만들기 → 링크 공유 → 일행 참여' · 내 일정 없을 때만 · 12px 상자 없음", () => {
  const h = code('src/components/HomeScreen.tsx');
  const at = h.indexOf('data-testid="home-flow-guide"');
  ok(at > 0, 'home-flow-guide 가 없다');
  const open = h.lastIndexOf('<p', at);
  const close = h.indexOf('</p>', at);
  const block = h.slice(open, close + 4);
  const scope = h.slice(at - 500, open);
  ok(/\{(!loadError && )?!hasOwnPlan && \(/.test(scope), '내 일정이 없을 때만 보이는 조건이 아니다');
  ok(/tr\('일정 만들기', 'Make a plan'\)/.test(block) && /tr\('링크 공유', 'Share a link'\)/.test(block) && /tr\('일행 참여', 'Friends join'\)/.test(block), '흐름 3단계 문구가 다르다');
  ok(/text-\[13px\] font-semibold leading-\[17px\]/.test(block), '흐름 줄이 13px 한 줄이 아니다(v23.126 ②)');
  ok(!/bg-\[|rounded-|border-/.test(block), '흐름 줄에 상자 배경·테두리가 생겼다');
  ok(h.indexOf('data-testid="home-purpose"') < at, '흐름 줄이 목적 줄보다 위에 있다');
  return "'일정 만들기 → 링크 공유 → 일행 참여' · !hasOwnPlan · 12px · 상자 없음";
});

/* ⑤ */
check("⑤ 게스트 이관 문구 통일 + 가격·조건 근접 — 홈 칩 '이 기기에만 저장' · GuestRestorePrompt '3 복원 남음' · 3,900원 1곳·실결제 없음", () => {
  const h = code('src/components/HomeScreen.tsx');
  ok(/tr\('이 기기에만 저장', 'This device only'\)/.test(h), "홈 저장 칩이 '이 기기에만 저장'이 아니다");
  ok(!/이 기기에 저장 중/.test(h), "옛 '이 기기에 저장 중' 문구가 남았다");
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/tr\('이 기기에만 저장', 'This device only'\)/.test(ps), "일정 화면 미니 칩 문구가 다르다");
  const i18n = read('src/lib/i18n.ts');
  ok(/지금은 이 기기에만 저장돼요/.test(i18n), '마이 배너 제목이 다르다');
  const rp = code('src/components/GuestRestorePrompt.tsx');
  ok(/tr\('3 복원 남음', '3 Restore pending'\)/.test(rp), "복원 안내 3단계가 '3 복원 남음'이 아니다");
  ok(!/2\/2 로그인 완료 · 복원 남음/.test(rp), '옛 단계 문구가 남았다');
  ok(/tr\('1 백업 파일 저장됨', '1 Backup file saved'\)/.test(rp), '1단계 문구가 바뀌었다');
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/tr\('1 백업 파일 저장'/.test(gs) && /2 로그인/.test(gs) && /3 복원/.test(gs), '게스트 시트 3단계 흐름이 사라졌다');
  const pro = code('src/components/ProModal.tsx');
  const outside = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outside.match(/3,900원/g) ?? []).length === 1, '약관 밖 3,900원 표기가 1곳이 아니다');
  ok(/tr\('실결제·자동 전환 없음', 'No charge · no auto-conversion'\)/.test(pro) && /tr\('지금 베타 · 이 기기만', 'Beta now · this device only'\)/.test(pro), '베타 무료·실결제 없음 조건이 사라졌다');
  ok(/priceSub: \{ ko: '출시 후 3,900원', en: '₩3,900 after launch' \}/.test(pro), "'출시 후 3,900원' 표기가 없다");
  return "'이 기기에만 저장'(홈·일정·마이) · '3 복원 남음' · 3,900원 1곳 + 실결제 없음·지금 베타";
});

/* ⑥ */
check('⑥ 무료 한도 도달 다음 행동 — ReceiptScanSheet receipt-limit-reached(role=status) · 한도 시 버튼이 페이월로 바로 · AI 모달 문구 유지', () => {
  const rc = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(/data-testid="receipt-limit-reached"/.test(rc) && /role="status"/.test(rc), '영수증 한도 도달 안내가 없다');
  ok(/이 일정 무료 스캔 3장을 다 썼어요\. 팀 패스를 켜면/.test(rc), '한도 도달 문구가 AI 모달과 같은 구조가 아니다');
  ok(/if \(scanLimitReached\) \{\s*setPaywallOpen\(true\);\s*return;\s*\}/.test(rc), '한도 도달 시 페이월로 바로 가지 않는다');
  ok(/scanLimitReached\s*\?\s*tr\('무료 스캔을 다 썼어요 · 팀 패스 보기'/.test(rc), '한도 도달 시 버튼 라벨이 바뀌지 않는다');
  ok(/setPaywallOpen\(true\)/.test(rc), '페이월 연결이 없다');
  const ai = code('src/components/AiPlanModal.tsx');
  ok(/data-testid="ai-limit-reached"/.test(ai) && /무료 AI 코스 2회를 다 썼어요\. 팀 패스를 켜면/.test(ai), 'AI 모달 한도 도달 문구가 사라졌다');
  ok(!/(결제하기|카드 등록|purchase\()/.test(rc + ai), '결제·카드 흐름이 생겼다');
  return 'receipt-limit-reached · 한도 시 버튼→페이월 직행 · AI 모달 문구 유지';
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.206' && BUILD_TAG === 'v23.206', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.206', pkg.version);
  for (const name of ['verify:v23116:unit', 'verify:v23116', 'v23116-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동 이관 시작 0/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx')), '유료 지도 키 호출이 생겼다');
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
console.log(`\n==== v23.126 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
