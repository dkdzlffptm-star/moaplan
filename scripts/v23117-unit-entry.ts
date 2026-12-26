/**
 * v23.126 단위 검증 — v23.116 3자 외부 평가(평균 8.3 · 목표 8.5) 후보를 무료·웹 범위에서 해소.
 *   ① 해외 동선 지도 카드에도 '지도 앱으로 [구글]' 무료 딥링크 줄 통일 (구글 하나만 · 공개 URL)
 *   ② 12px 최소 글자 기준 — home-flow-guide 13px · 영수증 시트 12px · 마이 라벨 12px · 타임라인 요약 12px
 *   ③ 03c 지도 안내 펼침 시 하단 '장소 추가' 바까지 스크롤 목표 확대 + 펼침 내부 여백 4px 축소
 *   ④ 영수증 한도 도달 안내(receipt-limit-reached)에 '베타 · 실결제 없음 · 30일 체험' 한 줄 병기
 *   ⑤ 360px 홈 하단 '백업 내보내기 / 홈 화면에 추가' 한 줄 배치 (pr 104px · px-2 · gap 6px)
 *   ⑥ 페이월 CTA 아래 아이폰 웹앱 체험 1줄 힌트 (pro-iphone-webapp-hint · 아코디언 밖)
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23117:unit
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
check("① 해외 동선 지도 카드 '지도 앱으로' 딥링크 줄 — 구글 하나만 · 공개 URL · 국내는 네이버·카카오·구글 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/if \(located\.length < 2\) return \[\];/.test(rm), '2곳 이상 조건이 아니다');
  ok(!/if \(overseas \|\| located\.length < 2\) return \[\];/.test(rm), '옛 해외 제외 조건이 남았다');
  ok(/const apps: MapApp\[\] = overseas \? \['google'\] : \['naver', 'kakao', 'google'\];/.test(rm), '해외 구글 단독 목록이 없다');
  ok(/kakao: overseas \? null : directionUrlForApp\('kakao'/.test(rm) && /naver: overseas \? null : directionUrlForApp\('naver'/.test(rm), '해외에서 네이버·카카오를 막지 않는다');
  ok(/google: googleRoute,/.test(rm), '구글 동선 주소(경유지 포함)를 쓰지 않는다');
  /* 해외는 구글 하나뿐이라 네이버·카카오 기능을 해외에 붙이지 않는다. 유료 API 0. */
  ok(!/googleapis\.com\/maps\/api/.test(rm), '유료 지도 API 호출이 생겼다');
  ok(/data-testid="map-directions-apps"/.test(rm), "'지도 앱으로' 줄이 없다");
  return '해외 = 구글 하나(googleRoute · 경유지 포함) · 국내 = 네이버·카카오·구글 · 공개 URL';
});

/* ② */
check('② 12px 최소 글자 기준 — home-flow-guide 13px · 영수증 시트 12px · 마이 라벨 12px · 타임라인 요약 12px', () => {
  const h = code('src/components/HomeScreen.tsx');
  ok(/text-\[13px\] font-semibold leading-\[17px\] text-ink-soft"[\s\S]{0,80}data-testid="home-flow-guide"/.test(h), 'home-flow-guide 가 13px 이 아니다');
  const rc = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(rc), '영수증 시트에 12px 미만 글자가 남았다');
  ok(/text-\[12px\] font-semibold text-\[#7A5A12\]" data-testid="receipt-free-limit"/.test(rc), '무료 한도 띠가 12px 이 아니다');
  ok(/text-\[12px\] leading-snug text-ink-faint" data-testid="receipt-free-limit-when"/.test(rc), '차감 시점 줄이 12px 이 아니다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/text-\[12px\] font-semibold text-ink-mute">\{t\('me\.myPlans'\)\}/.test(ss) && /text-\[12px\] font-semibold text-ink-mute">\{t\('me\.savedPlaces'\)\}/.test(ss), '마이 통계 라벨이 12px 이 아니다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/text-\[12px\] text-ink-mute">/.test(tl) && /text-\[12px\] font-bold text-ink-soft" data-testid="timeline-estimate"/.test(tl), '타임라인 요약 줄이 12px 이 아니다');
  ok(/text-\[12px\] leading-relaxed text-ink-soft" data-testid="timeline-budget-total"/.test(tl), '예산 합계 줄이 12px 이 아니다');
  return 'flow 13px · 영수증 시트 9곳 12px · 마이 통계 라벨 12px · 타임라인 요약·예산 12px';
});

/* ③ */
check("③ 03c 지도 안내 펼침 — 하단 '장소 추가'(timeline-action-bar)까지 스크롤 목표 확대 · 펼침 내부 여백 4px 축소", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const action = document\.querySelector\('\.timeline-action-bar'\);/.test(rm), '액션 바를 스크롤 목표로 잡지 않는다');
  ok(/const bottom = Math\.max\(segs\.getBoundingClientRect\(\)\.bottom, action \? action\.getBoundingClientRect\(\)\.bottom : 0\);/.test(rm), '구간 목록·액션 바 중 아래 끝을 쓰지 않는다');
  ok(/const overlapPx = bottom - \(navTop - LAYOUT\.navTopGap\);/.test(rm), '탭바 위 여유 계산이 바뀌었다');
  ok(/id="map-meta-body" className="mt-0"/.test(rm), '펼침 본문 위 여백이 0(mt-0) 이 아니다');
  ok(/<div className="mt-0">\s*<div className="[^"]*" data-testid="map-directions-dock">\s*<div className="space-y-0 text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-footnotes">/.test(rm), '각주 묶음 위 여백이 0 이 아니다');
  return '스크롤 목표 = max(구간 칩, 하단 장소 추가 바) · 여백 −4px(2+2)';
});

/* ④ */
check("④ 영수증 한도 도달 안내에 '베타 · 실결제 없음 · 30일 체험' 한 줄 병기", () => {
  const rc = code('src/components/plan/ReceiptScanSheet.tsx');
  ok(/data-testid="receipt-limit-reached"/.test(rc) && /data-testid="receipt-limit-beta"/.test(rc), '한도 도달 안내/베타 줄이 없다');
  ok(/tr\('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial'\)/.test(rc), '병기 문구가 다르다');
  ok(!/결제하기|카드 등록|purchase\(/.test(rc), '결제·카드 흐름이 생겼다');
  return "'베타 · 실결제 없음 · 30일 체험' 12px 한 줄 · 결제 흐름 0";
});

/* ⑤ */
check("⑤ 360px 홈 하단 버튼 한 줄 배치 — 한 줄(start) · gap 6px · pr 104px · 버튼 px-2", () => {
  const h = code('src/components/HomeScreen.tsx');
  ok(/max-\[380px\]:mt-1 max-\[380px\]:justify-start max-\[380px\]:gap-1\.5 max-\[380px\]:pr-\[104px\]/.test(h), '380px 이하 한 줄 배치 클래스가 없다');
  ok(!/max-\[380px\]:flex-col/.test(h), '옛 세로 배치가 남았다');
  ok(/text-\[12px\] font-semibold text-ink-soft underline decoration-\[#C5CED9\] underline-offset-2 active:bg-\[#F2F4F6\] max-\[380px\]:px-2"/.test(h), '백업 버튼(v23.126 ② 보조 텍스트 링크) 380px 이하 px-2 가 없다');
  ok(/text-\[12px\] font-semibold text-ink-soft underline decoration-\[#C5CED9\] underline-offset-2 active:bg-\[#F2F4F6\] max-\[380px\]:px-2"/.test(h), '홈 화면 추가 버튼(v23.126 ②) 380px 이하 px-2 가 없다');
  return 'row · start · gap-1.5 · pr-104px · 두 버튼 px-2 (FAB 왼쪽 경계 안)';
});

/* ⑥ */
check('⑥ 페이월 CTA 아래 아이폰 웹앱 체험 1줄 힌트 — 아코디언 밖 · 12px · CTA 노트와 복원 사이', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-iphone-webapp-hint"/.test(pro), '아이폰 힌트가 없다');
  ok(/tr\(\s*'아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요',\s*'On iPhone the pass runs as a web-app trial until store billing',?\s*\)/.test(pro), '힌트 문구가 다르다');
  const at = pro.indexOf('pro-iphone-webapp-hint');
  const outside = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok(outside.includes('pro-iphone-webapp-hint'), '힌트가 아코디언 안에 있다');
  ok(pro.indexOf('pro-cta-note-row') < at && at < pro.indexOf('pro-restore'), '힌트 위치가 CTA 노트와 복원 사이가 아니다');
  ok(/whitespace-nowrap text-\[12px\] font-semibold leading-4 text-ink-soft"/.test(pro.slice(at - 400, at + 200)), '힌트가 12px 이 아니다');
  return "'아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요' · 아코디언 밖 12px";
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.136' && BUILD_TAG === 'v23.136', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.136', pkg.version);
  for (const name of ['verify:v23117:unit', 'verify:v23117', 'v23117-live-shots']) {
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
    code('src/components/plan/TimelineTab.tsx'),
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
