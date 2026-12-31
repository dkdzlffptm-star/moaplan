/**
 * v23.176 단위 검증 — 디자인·UI 개편 39탄 (무료·웹 범위 · 정기 회차).
 *   ① 홈 지역명 배치 통일 — 히어로 날짜 줄은 날짜만(목적지 없음) · 모든 카드 메타 줄 맨 앞에 목적지(핀 없는 글자)
 *      + 가운뎃점 '·' + 파란 MapPin '장소 N곳' — 목적지와 핀이 붙어 읽히던 '오사카 📍 장소 6곳' 구분자 정리.
 *   ② 05h 슬림 띠 — 기온과 '예보 밖' 사이 가운뎃점(travelbar-weather-out-dot · ≤340 함께 숨김) ·
 *      계산기 아이콘 12px brand → 13px brand-700(흰 바탕 6.90:1) · strokeWidth 2.25.
 *   ③ 05b 앞점(●) 불일치 정리 — 390 에만 보이던 점을 360·320 에서도 보인다(max-[380px]:hidden 제거) ·
 *      05b-320 힌트 터치 높이 — ≤340 py-[1px](h18) → py-[3px](h22) + after:-top-[7px] 히트 29px(푸터 경계까지 · 본문 침범 0).
 *   ④ 05b 4번 불릿 — 플랫폼별 굵은 강조(안드로이드 · 아이폰 앱 · 웹) · '결제로 결제하고' 중복 제거 ·
 *      '웹은 웹에서 결제하고 환불은 고객센터로 요청해요.' · FAQ 같은 결로 · 12불릿 5/5/2 유지.
 *   ⑤ 06a 문구 — '또는 · Google은 지금 일정 그대로 이어져요 · 카카오는 새 계정이에요' ('기존 계정' 표현 제거).
 *   ⑥ 버전 0.8.176 (v23.176) · SW moaplan-v23.176 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23171:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { setLang } from '../src/lib/i18n';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }
setLang('ko');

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
check('① 홈 지역명 배치 통일 — 히어로 날짜 줄 날짜만 · 모든 카드 메타 줄 맨 앞 목적지 + 가운뎃점 + 파란 MapPin 장소 수', () => {
  const hs = code('src/components/HomeScreen.tsx');
  /* 히어로 부제: 날짜만 */
  const subAt = hs.indexOf('data-testid="home-hero-sub"');
  ok(subAt > 0, 'home-hero-sub 가 없다');
  const subBlock = hs.slice(subAt, subAt + 240);
  ok(subBlock.includes('{planDateLine(hero)}'), '히어로 부제가 날짜만 말하지 않는다');
  ok(!/destination/i.test(subBlock), '히어로 날짜 줄에 목적지가 남았다');
  /* 히어로 메타 줄: 목적지 → '·' → MapPin 장소 N곳 → 예시 */
  const heroMetaAt = hs.indexOf('mr-[100px] flex flex-wrap');
  ok(heroMetaAt > 0, '히어로 메타 줄이 없다');
  const heroMeta = hs.slice(heroMetaAt, heroMetaAt + 1700);
  const hDest = heroMeta.indexOf('data-testid="home-hero-destination"');
  const hDot = heroMeta.indexOf('aria-hidden="true" className="shrink-0 text-ink-faint">·</span>');
  const hPin = heroMeta.indexOf('<MapPin size={11} className="shrink-0 text-brand" aria-hidden="true" />');
  ok(hDest > 0 && hDot > hDest && hPin > hDot, '히어로 메타 줄 순서가 목적지 → · → 장소 수 가 아니다');
  ok(/data-testid="home-hero-destination" aria-label=\{tr\(`목적지 \$\{planDestinationLabel\(hero\)\}`/.test(heroMeta), '히어로 목적지 aria-label 이 바뀌었다');
  /* 목록 카드 메타 줄: 같은 규칙 */
  const listMetaAt = hs.indexOf('pr-[48px] text-[12px] font-medium leading-4 text-ink-mute');
  ok(listMetaAt > 0, '목록 카드 메타 줄이 없다');
  const listMeta = hs.slice(listMetaAt, listMetaAt + 1700);
  const lDest = listMeta.indexOf('aria-label={tr(`목적지 ${planDestinationLabel(plan)}`');
  const lDot = listMeta.indexOf('aria-hidden="true" className="shrink-0 text-ink-faint">·</span>');
  const lPin = listMeta.indexOf('<MapPin size={11} className="shrink-0 text-brand" aria-hidden="true" />');
  ok(lDest > 0 && lDot > lDest && lPin > lDot, '목록 카드 메타 줄 순서가 목적지 → · → 장소 수 가 아니다');
  ok(/<span className="truncate font-semibold text-ink-soft" aria-label=\{tr\(`목적지 \$\{planDestinationLabel\(plan\)\}`/.test(listMeta), '목록 카드 목적지 글자 톤이 바뀌었다');
  /* 목적지 글자에 핀 0 — 히어로·목록 모두 목적지 블록 안에 MapPin 이 없다 */
  const hDestBlock = heroMeta.slice(hDest, hDot);
  const lDestBlock = listMeta.slice(lDest, lDot);
  ok(!/MapPin/.test(hDestBlock) && !/MapPin/.test(lDestBlock), '목적지 글자에 핀이 붙었다');
  /* 두 메타 줄이 같은 클래스 규칙 */
  ok(hs.includes('"mt-2.5 mr-[100px] flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1"'), '히어로 메타 줄 클래스가 바뀌었다');
  ok(hs.includes('"mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 pr-[48px] text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1"'), '목록 메타 줄 클래스가 바뀌었다');
  return "히어로 sub=날짜만 · 두 카드 모두 '목적지 · 📍 장소 N곳 [예시]' 같은 규칙 · 목적지 핀 0";
});

/* ② */
check("② 05h 슬림 띠 — 가운뎃점 '·'(≤340 함께 숨김) + 계산기 아이콘 13px brand-700(6.90:1) · strokeWidth 2.25", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  const compactAt = tb.indexOf('data-compact="1"');
  ok(compactAt > 0, '슬림 띠가 없다');
  const compactBlock = tb.slice(compactAt);
  /* v23.176 ④ 계약 갱신 — 가운뎃점 표식은 03d 와 같은 모양의 예보 밖 알약으로 바뀌었다. */
  ok(!compactBlock.includes('data-testid="travelbar-weather-out-dot"'), '옛 가운뎃점 표식이 남았다');
  const outAt = compactBlock.indexOf('data-testid="travelbar-weather-out"');
  ok(outAt > 0 && /rounded-full bg-\[#E1E9F3\][^"]*text-\[12px\][^"]*text-\[#334155\]/.test(compactBlock.slice(outAt - 400, outAt)), '예보 밖 알약이 없다(v23.176 ③ 대비 상향)');
  ok(compactBlock.includes('<Calculator size={13} strokeWidth={2.25} className="shrink-0 text-brand-700 max-[359px]:hidden" data-testid="travelbar-calc-icon" />'), '계산기 아이콘이 13px brand-700(strokeWidth 2.25)가 아니다');
  ok(!compactBlock.includes('<Calculator size={12} className="shrink-0 text-brand max-[359px]:hidden" />'), '옛 계산기 아이콘이 남았다');
  return "가운뎃점(≤340 hidden) + '예보 밖' 순서 · 계산기 13px rgb(22,85,186) sw 2.25 · ≥360 노출";
});

/* ③ */
check('③ 05b 앞점(●) 360·320 에서도 표시(max-[380px]:hidden 제거) · 05b-320 힌트 py-[3px](h22) + after:-top-[7px] 히트 29px(푸터 경계)', () => {
  const pm = code('src/components/ProModal.tsx');
  const nowAt = pm.indexOf('data-testid="pro-status-now"');
  ok(nowAt > 0, 'pro-status-now 가 없다');
  const nowBlock = pm.slice(nowAt, nowAt + 420);
  ok(nowBlock.includes('<span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#3A7B64]" aria-hidden="true" />'), '지금 베타 앞점이 모든 폭에서 보이지 않는다');
  ok(!/bg-\[#3A7B64\][^>]*max-\[380px\]:hidden/.test(nowBlock), '지금 베타 앞점에 max-[380px]:hidden 이 남았다');
  const launchAt = pm.indexOf('data-testid="pro-status-launch"');
  ok(launchAt > 0, 'pro-status-launch 가 없다');
  const launchBlock = pm.slice(launchAt, launchAt + 420);
  ok(launchBlock.includes('<span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#B08A3E] max-[340px]:hidden" aria-hidden="true" />'), '출시 후 앞점이 390/360 에 보이지 않는다(v23.176 ④ ≤340 만 숨김)');
  ok(!/bg-\[#B08A3E\][^>]*max-\[380px\]:hidden/.test(launchBlock), '출시 후 앞점에 max-[380px]:hidden 이 남았다');
  ok(!pm.includes('max-[340px]:py-[1px]'), '≤340 힌트 py-[1px] 이 남았다');
  ok(pm.includes('className="relative inline-flex max-w-full items-center gap-0.5 whitespace-nowrap rounded-full bg-[#F1F4F8] px-2.5 py-[3px] text-[12px] font-bold leading-4 text-ink-soft outline-offset-2 max-[340px]:py-[3px] after:absolute after:inset-x-0 after:-top-[7px] after:bottom-0 after:content-[\'\']"'), '힌트 터치 클래스가 아니다');
  return '앞점 2개 모든 폭 표시 · 힌트 h22(py 3px) + after -top-[7px] → 히트 29px(푸터 위 경계까지) · ≤340 도 같은 알약';
});

/* ④ */
check("④ 05b 4번 불릿 — 플랫폼별 굵은 강조(안드로이드·아이폰 앱·웹) · '결제로 결제하고' 제거 · FAQ 같은 결 · 12불릿 5/5/2", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(!pm.includes('결제로 결제하고'), "'결제로 결제하고' 가 남았다");
  ok(!pm.includes('웹 결제로 결제하고'), "'웹 결제로 결제하고' 가 남았다");
  ok(pm.includes("{tr('는 Google Play에서, ', ' handles payment and refunds through Google Play, ')}"), '안드로이드 조각이 다르다');
  ok(pm.includes("{tr('은 App Store에서 결제와 환불을 처리해요. ', ' through the App Store. ')}"), '아이폰 조각이 다르다');
  ok(pm.includes("{tr('은 웹에서 결제하고 환불은 고객센터로 요청해요.', ' pays on the web; refunds go through the help center.')}"), '웹 조각이 다르다');
  const li4At = pm.indexOf("{tr('는 Google Play에서, '");
  const li4 = pm.slice(li4At - 400, li4At + 900);
  ok((li4.match(/<strong className="font-bold text-ink">/g) ?? []).length === 3, '플랫폼 강조 strong 이 3개가 아니다');
  ok(li4.includes("tr('안드로이드', 'Android')") && li4.includes("tr('아이폰 앱', 'the iPhone app')") && li4.includes("tr('웹', 'Web')"), '플랫폼 이름이 바뀌었다');
  /* 12불릿 5/5/2 유지 */
  const termsAt = pm.indexOf('data-testid="pro-terms-groups"');
  const termsBlock = pm.slice(termsAt, pm.indexOf('</details>', termsAt));
  ok((termsBlock.match(/<li>/g) ?? []).length === 12, '약관 불릿이 12개가 아니다');
  const g1 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-now"'), termsBlock.indexOf('data-testid="pro-terms-group-after"'));
  const g2 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-after"'), termsBlock.indexOf('data-testid="pro-terms-group-data"'));
  const g3 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-data"'));
  ok((g1.match(/<li>/g) ?? []).length === 5 && (g2.match(/<li>/g) ?? []).length === 5 && (g3.match(/<li>/g) ?? []).length === 2, '약관 묶음이 5/5/2 가 아니다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('아이폰 앱은 App Store에서 결제·환불하며, 웹은 웹에서 결제하고 환불은 고객센터로 요청해요.'), 'FAQ 환불 3경로 문장이 다르다');
  ok(!ss.includes('결제로 결제하고'), "FAQ 에 '결제로 결제하고' 가 남았다");
  ok(ss.includes('청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.') || pm.includes('청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.'), '청약철회 스토어 우선 불릿이 사라졌다');
  return 'strong 3개(안드로이드·아이폰 앱·웹) · 중복 0 · 불릿 12(5/5/2) · FAQ 정합';
});

/* ⑤ */
check("⑤ 06a 문구 — '또는 · Google은 지금 일정 그대로 이어져요 · 카카오는 새 계정이에요' ('기존 계정' 0)", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("{tr('또는 · Google은 지금 일정 그대로 이어져요', 'or · Google keeps your plans here')}") && ss.includes("<span className=\"whitespace-nowrap\">{tr('카카오는 새 계정이에요', 'Kakao starts a new account')}</span>"), '06a 구분선 문구가 바뀌지 않았다');
  ok(!ss.includes('Google은 기존 계정'), "'Google은 기존 계정' 이 남았다");
  ok(ss.includes("aria-label={tr('2단계 — 카카오로 로그인, 새 계정으로 시작'"), '카카오 버튼 aria-label 이 바뀌었다');
  return "'Google은 지금 일정 그대로 이어져요 · 카카오는 새 계정이에요' · 기존 계정 0";
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.176 (v23.176) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.176' && pkg.version === '0.8.176', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23171:unit'] === 'string', 'verify:v23171:unit 미등록');
  ok(typeof scripts['verify:v23171'] === 'string', 'verify:v23171 미등록');
  ok(typeof scripts['v23171-live-shots'] === 'string', 'v23171-live-shots 미등록');
  ok(typeof scripts['verify:v23170:unit'] === 'string' && typeof scripts['verify:v23170'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23171 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.176 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
