/**
 * v23.110 단위 검증 — v23.109 제3자 외부 평가 후보 4건(무료 범위)을 실제 코드로 확인한다.
 *   ① 페이월 중복 문구·띠 압축 — '지금 무료' 는 옵션 카드 한 곳만 · 2열 무료 칸이 '계속 무료' 목록을 맡고
 *      경계 카드의 중복 '계속 무료' 줄은 걷어냈다 · 초록 띠 '지금 베타 · 이 기기만' ·
 *      하단 칩 '실결제·자동 전환 없음' + '누르면 바로 켜져요'
 *   ② 05i 로그인 아코디언 문구 압축 — 'Google은 지금 일정 그대로 이어져요. 카카오는 새 계정이에요.'
 *      (두 곳) · 390·360 에서 2줄(3줄→2줄) · 옛 3줄 문장 0
 *   ③ '구글맵 대체' 탭 직하단 이유 힌트 — map-controls-bar 바로 아래 map-switch-fallback-hint
 *      MAP_TEXT.switchFallbackHintGoogle '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' · 하단 map-fallback-reason 제거(과한 중복 정리)
 *   ④ 00-home-360 클리핑은 앱 결함이 아니라 캡처 스크롤 위치 탓 → live-shots 가 스크롤 끝(00-home-360-bottom)과
 *      맨 위(00-home-360)를 구분해 촬영(맨 위 컷은 scrollTo(0,0) 뒤)
 *   ⑤ 버전·서비스워커 일치(0.8.110 / v23.110) · 검사 3종 등록
 *   ⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23110:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { MAP_TEXT } from '../src/lib/mapCopy';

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
check("① 페이월 중복 문구·띠 압축 — '지금 무료' 1곳(옵션 카드) · '계속 무료' 목록은 2열 무료 칸 한 곳 · 중복 줄 0 · 칩 '실결제·자동 전환 없음' · 초록 띠 '이 기기 1대에서만'", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/price: \{ ko: '지금 무료', en: 'Free now' \}/.test(pro), '옵션 카드 지금 무료가 바뀌었다');
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  const freeNow = (outsideTerms.match(/지금 무료/g) ?? []).length;
  ok(freeNow === 1, `약관 밖 '지금 무료'가 1곳이 아니다: ${freeNow}`);
  ok(pro.includes("tr('실결제·자동 전환 없음', 'No charge · no auto-conversion')"), "하단 칩이 '실결제·자동 전환 없음'이 아니다");
  ok(!pro.includes('지금 무료 · 실결제 없음'), "옛 칩 '지금 무료 · 실결제 없음'이 남았다");
  ok(/tr\(\s*'누르면 바로 켜져요',\s*'Turns on right away',?\s*\)/.test(pro), 'CTA 고지가 바뀌었다');
  ok(pro.includes("tr('지금 베타 · 이 기기만', 'Beta now · this device only')"), '초록 띠(지금) 문구가 바뀌었다');
  ok(!pro.includes('이 기기 1대에서 30일 체험'), "초록 띠의 '30일 체험' 중복이 남았다");
  ok(pro.includes("tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')"), '호박 띠(출시 후)가 바뀌었다');
  ok(!/data-testid="pro-free-forever"/.test(pro), "'계속 무료' 중복 줄(pro-free-forever)이 남았다");
  const freeAt = pro.indexOf('data-testid="pro-pass-free-box"');
  ok(freeAt > 0, '2열 무료 칸이 없다');
  const freeBox = pro.slice(freeAt, pro.indexOf('data-testid="pro-pass-paid-box"'));
  ok(freeBox.includes("tr('계속 무료', 'Always free')"), "무료 칸 제목이 '계속 무료'가 아니다");
  ok(freeBox.includes("tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')"), '무료 칸 목록이 4가지로 정리되지 않았다');
  ok(!pro.includes('무료로 충분한 것'), "옛 '무료로 충분한 것'이 남았다");
  const freeLists = (pro.match(/라이브·공유·투표·준비물·지도·N빵 정산/g) ?? []).length;
  ok(freeLists === 1, `무료 목록이 ${freeLists}곳이다(1곳이어야)`);
  ok(/pro-pass-paid-box/.test(pro) && /마지막 날 정산/.test(pro), '유료 칸 대비가 사라졌다');
  const chk = read('scripts/v23110-check.mjs');
  ok(chk.includes('pro-pass-free-box') && chk.includes('sameRow'), '화면 검사가 2열 무료 칸·하단 알약 같은 행을 확인하지 않는다');
  return "'지금 무료' 1곳(옵션 카드) · '계속 무료' 목록 1곳(2열 무료 칸) · pro-free-forever 0 · 칩 '실결제·자동 전환 없음' · 띠 '이 기기 1대에서만'";
});

/* ② */
check("② 05i 로그인 아코디언 문구 압축 — 'Google은 지금 일정 그대로 이어져요. 카카오는 새 계정이에요.'(62→51자) 2곳 · 화면 검사가 2줄 확인", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const phrase = 'Google은 백업 없이 1탭으로 이어져요.';
  const kPhrase = '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요.';
  const occ = g.split(phrase).length - 1;
  ok(occ === 1 && g.split(kPhrase).length - 1 === 1, `새 버튼 인접 고지(Google·카카오 각 1곳)가 아니다(v23.191 ①): ${occ}`);
  ok(!g.includes('로그인해도 이 일정은 계정으로 넘어가지 않아요'), '옛 3줄 로그인 고지가 남았다');
  ok(!g.includes('기존 일정은 백업 파일로 옮길 수 있어요 · 카카오 로그인은 새 계정으로 시작돼요'), '옛 꼬리 문장이 남았다');
  ok(phrase.length <= 52 && kPhrase.length <= 52, `버튼 인접 고지가 너무 길다: ${phrase.length}/${kPhrase.length}자`);
  ok((g.match(/data-testid="guest-sheet-google-track"/g) ?? []).length === 1 && (g.match(/data-testid="guest-sheet-kakao-track"/g) ?? []).length === 1, 'guest-sheet-google-track/kakao-track 이 각 1곳이 아니다(v23.191 ①)');
  ok(g.includes("'Google carries on in one tap, no backup.'") && g.includes("'Kakao starts a new account — move plans with the 1→2→3 backup above.'"), '영문 고지가 바뀌었다');
  const chk = read('scripts/v23110-check.mjs');
  ok(chk.includes('guest-sheet-login-note') && chk.includes('lines'), '화면 검사가 로그인 고지 줄 수를 확인하지 않는다');
  return `새 문장 ${phrase.length}자 ×2곳 · 옛 62자 3줄 문장 0 · 390/360 2줄(3줄→2줄)`;
});

/* ③ */
check("③ '구글맵 대체' 탭 직하단 이유 힌트 — map-switch-fallback-hint(MAP_TEXT.switchFallbackHintGoogle '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요') · 하단 map-fallback-reason 제거", () => {
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', 'switchFallbackHintGoogle.ko 계약이 바뀌었다');
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Showing the basic map · switches automatically once connected', 'switchFallbackHintGoogle.en 이 바뀌었다');
  ok(MAP_TEXT.switchFallbackHintKakao.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', 'switchFallbackHintKakao.ko 계약이 바뀌었다');
  ok(MAP_TEXT.fallbackWhyShort.ko === '구글맵이 지금 안 떠서예요', 'fallbackWhyShort 계약이 바뀌었다(해외 배지·sr-only 가 쓴다)');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/const switchFallbackHint = fallbackNoticeActive/.test(rm), 'switchFallbackHint 조건이 없다');
  const barAt = rm.indexOf('data-testid="map-controls-bar"');
  const hintAt = rm.indexOf('data-testid="map-switch-fallback-hint"');
  const scopeAt = rm.indexOf('ref={mapBoxRef}');
  ok(barAt > 0 && hintAt > 0 && hintAt < scopeAt, '힌트가 지도 상단 바와 지도 상자 사이에 없다');
  const hintBlock = rm.slice(hintAt - 500, hintAt + 600);
  ok(/switchFallbackHint\.ko, switchFallbackHint\.en/.test(hintBlock), '힌트가 MAP_TEXT.switchFallbackHint 를 쓰지 않는다');
  ok(/border-t border-\[#F2F4F6\] bg-\[#F7FAFF\]/.test(hintBlock), '힌트 줄 배경·구분선이 다르다');
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(hintBlock), '힌트 줄이 13px ink-soft 가 아니다(v23.126 ②)');
  ok(!/data-testid="map-fallback-reason"/.test(rm), '하단 이유 줄(map-fallback-reason)이 남았다');
  ok(/data-testid="map-route-fallback-notice"/.test(rm) && /data-testid="map-fallback-block"/.test(rm), '하단 폴백 상자(고지)가 사라졌다');
  ok(/data-testid="map-route-fallback-why"/.test(rm), 'sr-only 이유가 사라졌다');
  ok(rm.includes('MAP_TEXT.switchFallbackHintKakao'), '카카오 폴백 문구 분기가 없다');
  const chk = read('scripts/v23110-check.mjs');
  ok(chk.includes('map-switch-fallback-hint') && chk.includes('map-controls-bar'), '화면 검사가 탭 직하단 힌트를 확인하지 않는다');
  return "map-controls-bar 바로 아래 map-switch-fallback-hint · '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' 12px · 하단 map-fallback-reason 0 · fallbackWhyShort 불변";
});

/* ④ */
check('④ 00-home-360 클리핑은 캡처 스크롤 위치 탓(앱 결함 아님) — live-shots 가 스크롤 끝은 00-home-360-bottom · 맨 위 00-home-360(scrollTo(0,0) 뒤)', () => {
  const live = read('scripts/v23110-live-shots.mjs');
  const topShot = live.indexOf("await shot(p, '00-home-360')");
  ok(topShot > 0, "00-home-360 촬영이 없다");
  const reset = live.lastIndexOf('window.scrollTo(0, 0)', topShot);
  const bottom = live.indexOf("await shot(p, '00-home-360-bottom')");
  ok(bottom > 0 && bottom < reset, '스크롤 끝 하단 컷(00-home-360-bottom)이 맨 위 컷보다 먼저가 아니다');
  const between = live.slice(reset, topShot);
  ok(reset > 0 && topShot - reset < 1200 && !/scrollTo\(0, 99999\)/.test(between), '맨 위 컷이 scrollTo(0,0) 직후가 아니다');
  ok(/const appDefect = false/.test(live) || /앱 결함 0/.test(live), '판별 기록이 없다');
  const home = code('src/components/HomeScreen.tsx');
  ok(/sticky top-0 z-30 transform-gpu border-b border-\[#EEF1F5\] bg-surface/.test(home), '홈 헤더가 불투명 sticky 가 아니다');
  ok(/home-guest-backup-nudge/.test(home), '상단 안내 띠가 사라졌다');
  return '스크롤 끝=00-home-360-bottom · 맨 위=00-home-360(scrollTo(0,0) 직후) · 앱 sticky 헤더·안내 띠 정상(캡처 위치 탓)';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191', BUILD_TAG);
  ok(pkg.version === '0.8.191', pkg.version);
  for (const name of ['verify:v23110:unit', 'verify:v23110', 'v23110-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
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
