/**
 * v23.110 단위 검증 — v23.104 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 360px 하단 여백 — 00-home 리스트 하단 pb 150→190px(+40) · ProModal 고정 CTA pt-2.5/pb-4 · mt-4
 *   ③ 중복 문구 2곳 다이어트 — 06b 파란 한 줄(me-login-restore-hint) 제거(체크리스트에 흡수) ·
 *      00-home 부제(home.purpose)에서 제목과 겹치는 '링크로 함께 짜…여행·모임 일정' 제거
 *   ④ 타임라인 출처 줄 1줄 축약 — 'OSM · 평점 없음 · 구글맵에서 열기 · 직선거리 추정'(item-data-source truncate · place-data-source)
 *   ⑤ 게스트 이관 안내 로그인 직전 1회 — guest-sheet-login-note 문장 정리(긍정 경로 + 자동 이관 아님 + 카카오 새 계정)
 *   ⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23105:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191', BUILD_TAG);
  ok(pkg.version === '0.8.191', pkg.version);
  for (const name of ['verify:v23105:unit', 'verify:v23105', 'v23105-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check('② 360px 하단 여백 — 00-home 리스트 하단 pb 150px(v23.132 ① 에서 190 → 150 · 스크롤 끝 간격 70 → 30px) · ProModal 고정 CTA pt-2.5/pb-4 · mt-4', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/<main className="flex-1 px-4 pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+150px\)\]">/.test(hs), '홈 리스트 하단 padding-bottom 이 150px 가 아니다');
  ok(!/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+190px\)\]/.test(hs), '옛 190px 여백이 남았다(v23.132 ① 에서 150 으로 회귀)');
  const pm = code('src/components/ProModal.tsx');
  ok(/<div className="sticky -bottom-5 -mx-5 mt-2\.5 border-t border-\[#EEF1F5\] bg-white px-5 pb-4 pt-2\.5 max-\[340px\]:pb-3 max-\[340px\]:pt-2"/.test(pm) && !pm.includes('linear-gradient(to_top,#fff_0%,#fff_55%,rgba(255,255,255,0)_100%)'), '고정 CTA 띠 패딩(mt-2.5 · pt-2.5 · pb-4) · 페이드 0(v23.191 ④)이 다르다');
  ok(!/pb-6 pt-3/.test(pm), '예전 CTA 패딩(pb-6 pt-3)이 남았다');
  ok(/data-testid="pro-terms-accordion"/.test(pm), '자세한 이용 안내 아코디언이 없다');
  const chk = read('scripts/v23105-check.mjs');
  ok(/home-360-bottom/.test(chk) && /pro-terms-accordion/.test(chk), '화면 검사가 360 하단 여백·아코디언 펼침을 확인하지 않는다');
  return 'home main pb 150px(v23.132 ① · 190→150) · ProModal CTA mt-4 pt-2.5 pb-4';
});

/* ③ */
check("③ 중복 문구 다이어트 — 06b 파란 한 줄(me-login-restore-hint) 제거 · 00-home 부제(home.purpose) 중복 단어 제거", () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/data-testid="me-login-restore-steps"/.test(me), '3단계 체크리스트가 없다');
  ok(!/data-testid="me-login-restore-hint"/.test(me), '중복 한 줄(me-login-restore-hint)이 남았다');
  ok(!/예전 게스트 일정이 있다면 마이 ›/.test(me), '예전 파란 한 줄 문구가 남았다');
  ok(/\{!user\.is_guest && guestTransition && Boolean\(lastBackupAt\) && !restoreNotice && \(/.test(me), '노출 조건이 바뀌었다');
  const i18n = code('src/lib/i18n.ts');
  const at = i18n.indexOf("'home.purpose': {");
  ok(at > 0, 'home.purpose 키가 없다');
  const block = i18n.slice(at, at + 420);
  ok(/ko: '장소 투표 · 지도 · N빵 정산을 일정 한곳에'/.test(block), '한국어 부제가 계약과 다르다');
  ok(/en: 'Place voting, maps and bill splitting — all in one plan'/.test(block), '영문 부제가 계약과 다르다');
  ok(!/링크로 함께 짜고/.test(block) && !/여행·모임 일정/.test(block), '제목과 겹치는 단어가 부제에 남았다');
  const g = i18n.slice(i18n.indexOf("'home.greetingGuest': {"), i18n.indexOf("'home.greetingGuest': {") + 160);
  ok(/링크로 함께 짜는 모임·여행 일정/.test(g), '게스트 제목(인사말)이 바뀌었다');
  return "06b 중복 한 줄 0 · home.purpose = '장소 투표 · 지도 · N빵 정산을 일정 한곳에'";
});

/* ④ */
check("④ 타임라인 출처 줄 — v23.146 ①: 해외 카드 'OSM · 구글맵에서 열기' 12px truncate(방어 문구 0) · 국내 카드 줄 0 · 한계 문구는 맨 위 timeline-data-note 1곳 · 상세 place-data-source 12px 유지", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="item-data-source"/.test(tl), 'item-data-source 가 없다');
  const tlAt = tl.indexOf('data-testid="item-data-source"');
  const tlBlock = tl.slice(tlAt - 900, tlAt + 1400);
  ok(tlBlock.includes('data-testid="item-data-source-osm"') && /tr\(' · ', ' · '\)/.test(tlBlock) && /구글맵 평점·영업시간 보기/.test(tlBlock), '해외 링크 문구가 다르다');
  ok(!tl.includes("tr(' · 평점 없음 · ', ' · no ratings · ')") && !tl.includes("tr('이름·좌표만 저장"), '카드 방어 문구가 남았다');
  ok(tl.includes('data-testid="timeline-data-note"') && tl.includes('평점·영업시간 없음 · 거리는 직선거리 추정'), '맨 위 1회 한계 안내가 없다');
  ok(!/장소 정보 · OpenStreetMap 기반/.test(tl), '긴 출처 문구가 남았다');
  ok(/className="mt-0\.5 truncate text-\[12px\] leading-snug text-ink-soft" data-testid="item-data-source"/.test(tl), 'item-data-source 가 12px 한 줄(truncate) 클래스가 아니다');
  ok(/title=\{tr\('장소 정보 · OSM 기반 · 평점 없음 · 구글맵에서 평점·영업시간 보기 · 직선거리 추정'/.test(tlBlock), '한 줄로 잘릴 때 전체 문구 title 이 없다');
  const pl = code('src/components/plan/PlaceSheet.tsx');
  ok(/data-testid="place-data-source"/.test(pl), 'place-data-source 가 없다');
  const plAt = pl.indexOf('data-testid="place-data-source"');
  const plBlock = pl.slice(plAt - 300, plAt + 1900);
  ok(plBlock.includes('data-testid="place-data-source-osm"') && /tr\(' · 평점 없음 · ', ' · no ratings · '\)/.test(plBlock) && /구글맵에서 열기/.test(plBlock) && /직선거리 추정/.test(plBlock) && /이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정/.test(plBlock), '장소 상세 출처 문구가 다르다');
  ok(/mt-1\.5 text-\[12px\] leading-snug text-ink-soft" data-testid="place-data-source"/.test(pl), 'place-data-source 가 12px 가 아니다');
  ok(!/장소 정보 · OpenStreetMap 기반/.test(pl), '장소 상세에 긴 출처 문구가 남았다');
  const chk = read('scripts/v23105-check.mjs');
  ok(/item-data-source/.test(chk) && /place-data-source/.test(chk), '화면 검사가 출처 줄을 확인하지 않는다');
  return "카드 해외 = truncate 12px 'OSM · 구글맵에서 열기'(버튼 밖) · 국내 카드 0 · 맨 위 timeline-data-note 1곳 · 상세 place-data-source 12px";
});


/* ⑤ */
check("⑤ 게스트 이관 안내 로그인 직전 1회 — guest-sheet-login-note 문장 정리('로그인해도 … — 기존 일정은 백업 파일로 옮길 수 있어요 · 카카오 로그인은 새 계정으로 시작돼요') · Google 버튼 바로 위 2곳", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const phrase = 'Google은 백업 없이 1탭으로 이어져요.';
  const kPhrase = '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요.';
  const occ = g.split(phrase).length - 1;
  ok(occ === 1 && g.split(kPhrase).length - 1 === 1, `게스트 시트 버튼 인접 고지(Google·카카오 각 1곳)가 아니다(v23.191 ①): ${occ}`);
  ok((g.match(/data-testid="guest-sheet-google-track"/g) ?? []).length === 1 && (g.match(/data-testid="guest-sheet-kakao-track"/g) ?? []).length === 1, 'guest-sheet-google-track/kakao-track 이 각 1곳이 아니다(v23.191 ①)');
  const noteSegs = g.split('data-testid="guest-sheet-google-track"').slice(1);
  ok(noteSegs.length === 1 && noteSegs.every((seg) => { const at = seg.indexOf('data-testid="guest-sheet-link-google"'); return at > 0 && at < 1800; }), '로그인 고지가 Google 로그인 버튼 위에 있지 않다');
  ok(!/기존 일정은 백업 파일로 옮길 수 있어요 — 로그인해도/.test(g), '예전 어순 문장이 남았다');
  const chk = read('scripts/v23105-live-shots.mjs');
  ok(/guest-sheet-login-note/.test(chk), '라이브 검사가 로그인 직전 안내를 확인하지 않는다');
  return '시트 2곳(확인 전 접힘 본문 · 확인 후 열림) · Google 로그인 버튼 바로 위 · 마이 중복 한 줄 0';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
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
  return `무료 범위·자동 이관 0 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.110 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
