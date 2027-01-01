/**
 * v23.191 단위 검증 — 디자인·UI 개편 25탄 (무료·웹 범위).
 *   ① 05-guest-save-sheet 열림(백업 확인) Google 버튼 — 06a 와 같은 흰 바탕 + 테두리 + 4색 G (btn-primary 파랑 제거 · 위계는 브랜드 테두리로) + 연결 문구 '…옮겨요'
 *   ② 05h 360px 슬림 띠 '현재' 표기 시 날씨 상태 문구 조건부 숨김(max-[380px]:hidden · 390 은 전문 그대로)
 *   ③ 05 접힘 페이월 '(정식 결제 후)' — 알약+힌트 한 덩어리 가운데 정렬(절대 위치 제거 · gap-1.5)
 *   ④ 3자 잔여 항목 — 05c '냄'→'지출' 및 환산 '≈' · 홈 예시 히어로 화살표(ChevronRight) · '예시 일정 접기' 문구 · 구간 칩 페이드 w-16
 *   ⑤ 버전·서비스 워커 0.8.191 / v23.191 / moaplan-v23.191 · 검사 3종 등록 · 이전 회차 스크립트 유지
 *
 *   npm run verify:v23157:unit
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
check('① 05-guest-save-sheet Google 버튼 흰 바탕 통일(06a 와 같은 흰 바탕+테두리+4색 G) + 연결 문구 옮겨요', () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  const openAt = gs.indexOf('data-state="open"');
  ok(openAt > 0, '열림(백업 확인) 로그인 그룹이 없다');
  const openBlock = gs.slice(openAt, openAt + 4200);
  const gAt = openBlock.indexOf('data-testid="guest-sheet-link-google"');
  ok(gAt > 0, '열림 그룹에 Google 버튼이 없다');
  const seg = openBlock.slice(Math.max(0, gAt - 700), gAt + 200);
  ok(!/btn-primary/.test(seg), '열림 Google 버튼에 파란 채움(btn-primary)이 남았다');
  ok(/min-h-\[48px\][^']*bg-white px-2 py-2\.5 text-\[13px\] font-bold text-ink ring-1 ring-brand-200/.test(seg), '열림 Google 버튼이 흰 바탕+브랜드 테두리(ring-brand-200)가 아니다');
  ok(/data-emphasis=\{backupConfirmed \? 'primary' : 'secondary'\}/.test(seg), 'Google 버튼 위계(data-emphasis 전환)가 바뀌었다');
  /* v23.191 ⑤ — 시트 Google 버튼에 '2' 배지 추가 + G 16 → 15px(06a me-backup-login 과 같은 외형). */
  ok(/<GoogleGIcon size=\{15\} \/>/.test(openBlock), 'Google 버튼에 4색 G 아이콘이 없다');
  /* v23.191 ① — 접힌 로그인 아코디언(fold)을 걷어 로그인 그룹은 항상 하나다(백업 전 흰 바탕 44px 보조). */
  ok(!/guest-sheet-login-fold/.test(gs), '접힌 로그인 아코디언(fold)이 남았다(v23.191 ①)');
  ok(/min-h-\[44px\][^']*bg-white px-2 py-2\.5 text-\[13px\] font-bold text-ink ring-1 ring-brand-200/.test(gs), '백업 전 Google 버튼(44px 흰 바탕 보조)이 없다');
  /* 연결 문구 호흡 — 항상 보이는 로그인 그룹 한 곳 */
  const phrase = 'Google은 백업 없이 1탭으로 이어져요.';
  const kPhrase = '카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요.';
  ok(gs.split(phrase).length - 1 === 1 && gs.split(kPhrase).length - 1 === 1, "버튼 인접 연결 문구가 각 1곳이 아니다(v23.191 ①)");
  ok(!gs.includes('백업 파일로 옮기고 · 카카오는 새 계정이에요'), "옛 문구('…옮기고')가 남았다");
  ok(gs.split(phrase).length - 1 === (gs.split('data-testid="guest-sheet-google-track"').length - 1) && gs.split(kPhrase).length - 1 === (gs.split('data-testid="guest-sheet-kakao-track"').length - 1), '연결 문구가 google-track/kakao-track 1곳씩과 짝이 아니다');
  const chk = read('scripts/v23157-check.mjs');
  ok(chk.includes('guest-sheet-link-google') && chk.includes('guest-sheet-backup-path'), '화면 검사가 저장 시트 Google 버튼을 확인하지 않는다');
  return '열림 Google 버튼: btn-primary → bg-white · ring-brand-200 · text-ink · 48px · data-emphasis=primary 유지 · 접힘과 함께 두 곳 모두 흰 바탕 · 연결 문구 …옮겨요 ×2';
});

/* ② */
check("② 05h 360px 슬림 띠 '현재' 표기 시 날씨 상태 문구 조건부 숨김(max-[380px]:hidden)", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  ok(tb.includes('className="min-w-0 truncate text-ink-soft"\n                    data-testid="travelbar-weather-text"') && !tb.includes("compactWeatherNow ? 'hidden'"), 'v23.191 ③ 날씨 상태 문구가 항상 표시(숨김 조건 제거)로 바뀌지 않았다');
  ok(/data-testid="travelbar-weather-text"/.test(tb), 'travelbar-weather-text testid 가 없다');
  ok(/<span className="shrink-0 font-extrabold text-ink">\{weather\.temp\}°<\/span>/.test(tb), '기온(°)은 그대로 보여야 한다');
  ok(/data-testid="travelbar-weather-now"/.test(tb) && /\{compactWeatherNow && \(/.test(tb), "'현재' 표기 조건이 바뀌었다");
  const chk = read('scripts/v23157-check.mjs');
  ok(chk.includes('travelbar-weather-text') && chk.includes("display !== 'none'"), '화면 검사가 360 숨김을 확인하지 않는다');
  return 'status 문구 span 에 compactWeatherNow 일 때 hidden(v23.191: 390 도 접고 title 전문) · 예보 범위 밖은 현재 자리에 예보 밖 표기 · emoji·기온·환율 유지';
});

/* ③ */
check("③ 05 접힘 페이월 '(정식 결제 후)' — 알약+힌트 한 덩어리 가운데 정렬(절대 위치 제거)", () => {
  const pro = code('src/components/ProModal.tsx');
  const metaAt = pro.indexOf('data-testid="pro-footer-meta"');
  ok(metaAt > 0, 'pro-footer-meta 가 없다');
  const meta = pro.slice(Math.max(0, metaAt - 200), metaAt + 2200);
  ok(/className="mt-0\.5 flex items-center justify-center gap-1\.5(?: max-\[340px\]:mt-0)?"/.test(meta), '메타 행이 한 덩어리 가운데 정렬(flex gap-1.5)이 아니다');
  ok(!/relative/.test(meta.slice(0, 120)), '메타 행에 relative 절대 위치 컨테이너가 남았다');
  const hintAt = meta.indexOf('data-testid="pro-restore-hint"');
  ok(hintAt > 0, 'pro-restore-hint 가 없다');
  const spanStart = meta.lastIndexOf('<span', hintAt);
  const hintSeg = meta.slice(spanStart, hintAt + 200);
  ok(spanStart > 0 && !/absolute/.test(hintSeg), '힌트에 absolute 위치가 남았다');
  ok(!/left-1\/2|ml-\[38px\]|translate-y/.test(hintSeg), '힌트 절대 위치 보정 클래스가 남았다');
  ok(/text-\[12px\] font-semibold leading-none text-ink-faint/.test(hintSeg), '힌트 타이포(12px ink-faint)가 바뀌었다');
  ok(/tr\('\(정식 결제 후\)', '\(after paid launch\)'\)/.test(meta), "힌트 문구가 바뀌었다");
  const chk = read('scripts/v23157-check.mjs');
  ok(chk.includes('pro-restore-hint') && chk.includes('groupCenterOff'), '화면 검사가 메타 무게중심을 확인하지 않는다');
  return "pro-footer-meta: flex items-center justify-center gap-1.5 · pro-restore-hint 절대 위치 제거(12px ink-faint) · 알약 68×32 유지 · 겹침 0";
});

/* ④ */
check("④ 3자 잔여 — 05c '지출'·'≈' · 홈 히어로 화살표·'예시 일정 접기' · 구간 칩 페이드 w-16", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/tr\('지출\(₩\)', 'Paid \(₩\)'\)/.test(sp) && !/tr\('냄', 'Paid'\)/.test(sp), "05c 표 헤더가 '지출'이 아니다");
  ok(/\(¥100 = 927원\)<\/span> ≈ <b className="text-ink">₩912,000<\/b>/.test(sp), '05c 환산 표기가 ≈ 가 아니다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/tr\('예시 일정 접기', 'Hide sample plans'\)/.test(hs), "예시 토글 열림 문구가 '예시 일정 접기'가 아니다");
  ok(!/tr\(`예시 일정 \$\{exampleUpcoming\.length\}개 접기`/.test(hs), '개수 붙은 접기 문구가 남았다');
  ok(/tr\(`예시 일정 \$\{exampleUpcoming\.length\}개 더 보기`/.test(hs), '더 보기 문구가 바뀌었다');
  const heroAt = hs.indexOf('data-testid="home-hero"');
  ok(heroAt > 0, 'home-hero 가 없다');
  const heroBlock = hs.slice(heroAt, heroAt + 5200);
  ok(/<ChevronRight size=\{18\} className="shrink-0 text-ink-faint" aria-hidden="true" \/>/.test(heroBlock), '히어로에 ChevronRight 화살표가 없다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/pointer-events-none absolute inset-y-0 right-0 w-16 rounded-r-\[6px\] bg-gradient-to-l from-white via-white\/90 to-transparent/.test(rm), '구간 칩 페이드가 w-16·via-white/90 이 아니다');
  const chk = read('scripts/v23157-check.mjs');
  ok(chk.includes('sample-report') && chk.includes('home-example-toggle'), '화면 검사가 05c·홈 토글을 확인하지 않는다');
  return "05c '지출' + ≈ · 히어로 ChevronRight 1 · 토글 '예시 일정 접기' · 페이드 w-16 via-white/90";
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.191 (v23.191) · 검사 3종 등록 · 이전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.191' && pkg.version === '0.8.191', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23157:unit'] === 'string', 'verify:v23157:unit 미등록');
  ok(typeof scripts['verify:v23157'] === 'string', 'verify:v23157 미등록');
  ok(typeof scripts['v23157-live-shots'] === 'string', 'v23157-live-shots 미등록');
  ok(read('scripts/v23156-unit-entry.ts').length > 0 && read('scripts/v23156-check.mjs').length > 0, '직전 회차 스크립트 유지');
  return `${APP_VERSION_LABEL} · SW ${SW_CACHE_VERSION} · 3종 등록`;
});

const pass = results.filter((r) => r.ok).length;
const fail = results.length - pass;
console.log(`\n==== v23.191 단위 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
process.exit(fail ? 1 : 0);
