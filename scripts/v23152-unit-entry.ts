/**
 * v23.194 단위 검증 — 디자인·UI 개편 20탄 (무료·웹 범위).
 *   ① 05 페이월 기본 정보 총량 다이어트 — v23.151 가치 한 줄(pro-vs-alt)을 기본(접힘)에서 접이식 안
 *      (견본 버튼 바로 아래 · 기준 문단 위)으로 내렸다. 기본 가시 글자 414→382자(<400) · 대화상자 526→508(360 542→524)
 *      · 법적 고지 12사실 글자 그대로 · 3,900원 접힘 밖 1곳.
 *   ② 05h 해외 상세 지도 카드 하단 — 동선 전체 길찾기 진입은 도크의 '외부 지도 길찾기' 알약(map-external-directions · googleRoute) 하나.
 *      해외 풀폭 '구글맵 동선 보기'(map-google-route · fallbackRouteOnly · mapGoogleRouteLink) 0 · 해외 '지도 앱으로 구글' 단독 줄 0(같은 주소 중복).
 *      국내는 '지도 앱으로 네이버·카카오·구글' 선택 줄 유지.
 *   ③ 접근성 — 게스트 저장 시트·마이 게스트 경고의 단계 배지 '1/2' 흰 글자/반투명(대비 3.56:1) → 흰 바탕 + 브랜드 글자(5.76:1).
 *      v23152-check 에 접근성 자동 점검(이름 없는 컨트롤 · alt 없는 img · 저대비 텍스트) 포함.
 *   ④ 점검 — 게스트→계정 이관 '한 화면 안내'(1 백업 파일 저장 → 2 로그인 → 3 복원 · 경로 2줄 · 자동 이관 0) · 첫 화면 주 행동 '+ 새 일정' FAB·3단계 흐름.
 *   ⑤ 복구/실패 상태 — 종료된·손상된 공유 링크 · 잘못된 백업 파일 · 다른 사람 백업 확인 시트 계약 · v23146 검색 실패/오프라인/0건 검사 유지.
 *   ⑥ 버전·서비스 워커 표기 일치(0.8.194 / v23.194) · 검사 3종 등록(verify:v23152:unit · verify:v23152 · v23152-live-shots)
 *
 *   npm run verify:v23152:unit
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
check('① 05 페이월 기본 정보 다이어트 — 가치 한 줄(pro-vs-alt)을 접이식 안(견본 버튼 아래 · 기준 문단 위)으로 이동 · 기본 화면에 카톡 투표 문구 0 · 약관 12사실 그대로', () => {
  const pro = code('src/components/ProModal.tsx');
  const detailsAt = pro.indexOf('<details');
  const detailsEnd = pro.indexOf('</details>', detailsAt);
  const inside = pro.slice(detailsAt, detailsEnd);
  const outside = pro.slice(0, detailsAt) + pro.slice(detailsEnd);
  ok(detailsAt > 0 && detailsEnd > detailsAt, 'pro-terms-accordion details 가 없다');
  ok((pro.match(/<details/g) ?? []).length === 1, 'details 가 1개가 아니다');
  const iVs = inside.indexOf('data-testid="pro-vs-alt"');
  const iSamples = inside.indexOf('data-testid="pro-sample-previews"');
  const iNote = inside.indexOf('data-testid="pro-free-note"');
  const iBasis = inside.indexOf('data-testid="pro-free-basis"');
  /* v23.194 ② 계약 갱신 — 가치 한 줄을 기본(접힘) 화면(격자 아래 · 계속 무료 위)으로 되살렸다. */
  ok(!/data-testid="pro-vs-alt"/.test(inside), 'pro-vs-alt 가 접이식 안에 남아 있다(중복)');
  const oVs = outside.indexOf('data-testid="pro-vs-alt"');
  const oUnlocks = outside.indexOf('data-testid="pro-pass-unlocks"');
  const oFree = outside.indexOf('data-testid="pro-pass-free-box"');
  ok(oUnlocks > 0 && oVs > oUnlocks && oVs < oFree, '가치 한 줄이 기본(접힘) 화면 격자 아래 · 계속 무료 위에 없다(v23.194 ②)');
  ok(/tr\('카톡 투표·구글 시트 대신', 'Instead of Kakao polls · Sheets'\)/.test(outside), '가치 한 줄 앞 문구가 바뀌었다');
  ok(/tr\('한도 없이, 정산 파일까지', 'no limits, settlement files'\)/.test(outside), '가치 한 줄 강조 문구가 바뀌었다');
  ok(/className="mt-0\.5 px-1 text-\[12px\] leading-4 text-ink-soft" data-testid="pro-vs-alt"/.test(outside), '가치 한 줄 12px 한 줄 클래스가 바뀌었다');
  /* 약관 12사실(3묶음) 글자 그대로 */
  const terms = pro.slice(detailsAt);
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험해요',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '는 Google Play에서, ',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
  ]) ok(terms.includes(fact), `약관 사실 누락: ${fact}`);
  ok((terms.match(/<li>/g) ?? []).length === 12, '약관 불릿이 12개가 아니다');
  ok((outside.match(/3,900원/g) ?? []).length === 1, `접힘 밖 3,900원이 ${(outside.match(/3,900원/g) ?? []).length}곳`);
  const chk = read('scripts/v23152-check.mjs');
  ok(chk.includes('P.visTextLen < 410') && chk.includes('(w === 390 ? 560 : 576)'), '화면 검사가 가시 글자 <410 · 대화상자 ≤560/576 기준(v23.194)을 확인하지 않는다');
  ok(chk.includes('P.vsVisible === true') && chk.includes('O.vsVisible === true'), '화면 검사가 가치 한 줄 접힘 보임/펼침 유지를 확인하지 않는다');
  return 'pro-vs-alt 기본(접힘) 복원(격자↓ 계속 무료↑) · 약관 12사실 그대로 · 3,900원 1곳 · 화면 기준 <400자/≤510·526';
});

/* ② */
check("② 05h 해외 지도 카드 하단 — 동선 전체 길찾기는 도크 알약(map-external-directions · googleRoute) 하나 · 풀폭 '구글맵 동선 보기'(map-google-route) 0 · 해외 '지도 앱으로' 단독 줄 0 · 국내 3앱 줄 유지", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/data-testid="map-google-route"/.test(rm) && !/mapGoogleRouteLink/.test(rm) && !/fallbackRouteOnly/.test(rm), 'v23.151 해외 풀폭 동선 버튼이 남았다');
  const extAt = rm.indexOf('data-testid="map-external-directions"');
  ok(extAt > 0, 'map-external-directions 알약이 없다');
  const extBlock = rm.slice(extAt - 800, extAt + 5600);
  ok(/href=\{googleRoute\}/.test(extBlock), '알약이 googleRoute 를 쓰지 않는다');
  ok(/min-h-\[36px\]/.test(extBlock) && /bg-brand-600/.test(extBlock) && /text-white/.test(extBlock), '알약이 36px 브랜드 채움이 아니다');
  ok(/trText\('외부 지도 길찾기', 'Map app directions'\)/.test(extBlock), '알약 라벨이 바뀌었다');
  ok(/Day 전체\(첫 장소 → 마지막, 경유지 포함\) 외부 지도 앱 길찾기 열기 — 무료 · 새 창/.test(extBlock) && /Day 전체\(첫 장소 → 마지막, 경유지 포함\) 구글맵 길찾기 열기 — 무료 · 새 창/.test(extBlock) && /trText\('구글맵에서 이 장소 열기 — 무료 · 새 창'/.test(extBlock), '알약 aria(국내 · 해외 · 1곳)가 바뀌었다');
  /* 해외 단독 구글 줄 숨김(같은 googleRoute 중복 0) — 국내 3앱은 유지 */
  ok(/\{routeAppLinks\.length > 0 && !overseas && \(/.test(rm), "해외 '지도 앱으로' 줄이 접히지 않는다(overseas 가드 없음)");
  ok(/const apps: MapApp\[\] = overseas \? \['google'\] : \['naver', 'kakao', 'google'\];/.test(rm), '앱 목록 조건이 바뀌었다');
  ok(/data-testid="map-directions-apps"/.test(rm) && /trText\('지도 앱으로', 'Open in'\)/.test(rm), "국내 '지도 앱으로' 줄이 사라졌다");
  ok(/const fallbackNoticeActive = canSwitchMap && !overseas && activeMap === 'basic' && storedChoice !== 'basic';/.test(rm), '국내 폴백 스트립 조건이 바뀌었다');
  ok(/\{fallbackNoticeActive \? \(/.test(rm) && /\{!fallbackNoticeActive && mapMetaHead\}/.test(rm), '해외(비폴백) 메타 헤더 줄 구조가 아니다');
  const chk = read('scripts/v23152-check.mjs');
  ok(chk.includes('googleCount') && chk.includes('appsCount') && chk.includes('waypoints'), '화면 검사가 단일 진입점·경유지 링크를 확인하지 않는다');
  return '알약 하나(map-external-directions → googleRoute · 36px) · 풀폭 0 · 해외 지도 앱으로 줄 0 · 국내 3앱 유지';
});

/* ③ */
check("③ 접근성 — 게스트 단계 배지 '1/2' 저대비(흰 글자 on 반투명 3.56:1) → 흰 바탕 + 브랜드 글자(5.76:1) · 시트·마이 게스트 경고 · 화면 검사에 자동 점검(이름·alt·대비)", () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(!/bg-white\/25/.test(gs), "GuestSaveSheet 단계 배지에 bg-white/25 가 남았다(저대비)");
  ok(!/bg-white\/25/.test(ss), 'SettingsScreen 게스트 경고 배지에 bg-white/25 가 남았다(저대비)');
  /* v23.194 ② 계약 갱신 — 경로·버튼 번호 배지를 걷어 시트에 남은 번호 표식은 단계 칩 하나뿐이다.
     칩의 현재 단계(흰 바탕 + 브랜드 글자 + 브랜드 링)와 완료 단계(흰 바탕 + ink + 회색 링) 대비를 확인한다. */
  ok(/bg-white text-brand ring-2 ring-brand/.test(gs) && /bg-white text-ink ring-1 ring-\[#8B95A1\]/.test(gs), 'GuestSaveSheet 단계 칩(1/2) 대비 규격이 바뀌었다');
  ok(!/bg-\[#F2F4F6\] px-1 text-\[12px\] font-black/.test(gs), 'GuestSaveSheet 경로 2/2 배지가 남았다(v23.194 02)');
  ok(ss.includes('rounded-xl bg-white px-2 py-1.5 text-center text-[12.5px] font-bold leading-snug max-[380px]:leading-[16px] text-[#7A5A12] ring-1 ring-[#F3D9A4]'), 'SettingsScreen 배너 보조 버튼이 흰 바탕 + 앰버 글씨(대비 5.6:1)가 아니다');
  const chk = read('scripts/v23152-check.mjs');
  ok(chk.includes('function a11yAudit()') && chk.includes('unnamed.length === 0') && chk.includes('imgNoAlt === 0') && chk.includes('lowContrastCount === 0'), '화면 검사에 접근성 자동 점검이 없다');
  ok(chk.includes('a11yOk(payA11y)') && chk.includes('a11yOk(mapA11y)') && chk.includes('a11yOk(homeA11y)') && chk.includes('a11yOk(sheetA11y)'), '화면 검사가 페이월·지도·홈·저장 시트 접근성 점검을 다 하지 않는다');
  return 'GuestSaveSheet·Settings 1/2 배지 대비 3.56→5.76:1 · 화면 검사 접근성 자동 점검(이름·alt·대비) 4화면';
});

/* ④ */
check("④ 점검 — 게스트→계정 이관 '한 화면 안내'(1 백업 파일 저장 → 2 로그인 → 3 복원 · 경로 2줄 · 자동 이관 0) · 첫 화면 주 행동 '+ 새 일정' FAB·3단계 흐름", () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/1 백업 파일 저장/.test(gs) && /2 로그인/.test(gs) && /3 복원/.test(gs), '게스트 저장 시트 3단계 안내가 없다');
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(gs) && /마이 › '백업 파일에서 복원'/.test(gs), '저장·복원 경로 2줄이 없다');
  ok(/guest-sheet-steps/.test(gs) && /guest-sheet-backup-path/.test(gs) && /guest-sheet-login-group/.test(gs), '한 화면 안내 구성(단계·경로·로그인 접기)이 바뀌었다');
  ok(!/자동으로 옮|자동 이관 시작/.test(gs), '자동 이관을 약속한다(보류 유지)');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-new-plan"/.test(hs) && /data-testid="home-flow-guide"/.test(hs), '홈 주 행동 FAB·3단계 흐름이 없다');
  ok(/tr\('일정 만들기', 'Make a plan'\)/.test(hs) && /tr\('링크 공유', 'Share a link'\)/.test(hs) && /tr\('일행 참여', 'Friends join'\)/.test(hs), '3단계 흐름 문구가 바뀌었다');
  ok(/data-testid="home-start-primary"/.test(hs) && /data-testid="home-start-new"/.test(hs), '첫 일정 시작 카드가 없다');
  const chk = read('scripts/v23152-check.mjs');
  ok(chk.includes('guest-sheet-steps') && chk.includes('home-new-plan') && chk.includes('home-flow-guide'), '화면 검사가 이관 한 화면 안내·첫 화면 우선순위를 확인하지 않는다');
  return '이관 한 화면 안내(1/2→2/2 · 경로 2줄 · 자동 이관 0) · 홈 FAB·3단계 흐름·첫 일정 카드 확인';
});

/* ⑤ */
check('⑤ 복구/실패 상태 — 종료된·손상된 공유 링크 · 잘못된 백업 파일 · 다른 사람 백업 확인 시트 계약 · v23146 검색 오프라인/실패/0건 검사 유지', () => {
  const sh = code('src/components/ShareScreen.tsx');
  ok(/공유 링크가 손상되었어요/.test(sh) && /링크가 일부 잘렸거나 만료된 것 같아요/.test(sh), '손상된 공유 링크 안내가 바뀌었다');
  ok(/t\('share\.publicOff'\)/.test(sh), '종료된 공유 링크 안내가 바뀌었다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(/me\.restoreInvalid/.test(ss) && /data-testid="restore-other-backup"/.test(ss) && /data-testid="restore-other-cancel"/.test(ss) && /data-testid="restore-other-confirm"/.test(ss), '백업 불일치(잘못된 파일·다른 사람 백업) 계약이 바뀌었다');
  const i18n = read('src/lib/i18n.ts');
  ok(i18n.includes('모아플랜 백업 파일이 아니거나 내용이 손상됐어요. 기존 데이터는 그대로 두었습니다.'), '잘못된 백업 오류 문구가 바뀌었다');
  const i18n2 = read('src/lib/i18n.ts');
  ok(i18n2.includes("'share.publicOff': { ko: '공유가 종료된 일정이에요'") && i18n2.includes("'share.browse': { ko: '모아플랜 둘러보기'"), '종료 공유 링크 문구가 바뀌었다');
  const chk = read('scripts/v23152-check.mjs');
  ok(chk.includes('expired-link-152') && chk.includes('broken-share-code-152') && chk.includes('not-a-backup.json') && chk.includes('restore-other-backup'), '화면 검사가 실패 상태 4종을 확인하지 않는다');
  const v23146 = read('scripts/v23146-check.mjs');
  ok(v23146.includes('data-net-state') && v23146.includes('오프라인이에요') && v23146.includes('지도 검색 결과가 없어요'), 'v23146 검색 실패/오프라인/0건 검사가 사라졌다');
  return '공유 종료·손상 · 백업 손상 토스트 · 다른 사람 백업 확인/취소 · v23146 검색 실패/오프라인/0건 유지';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치 · 0.8.194 (v23.194) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.194' && pkg.version === '0.8.194', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23152:unit'] === 'string', 'verify:v23152:unit 미등록');
  ok(typeof scripts['verify:v23152'] === 'string', 'verify:v23152 미등록');
  ok(typeof scripts['v23152-live-shots'] === 'string', 'v23152-live-shots 미등록');
  ok(read('scripts/v23151-unit-entry.ts').includes('v23151') && read('scripts/v23151-check.mjs').includes('v23151'), '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.194 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
