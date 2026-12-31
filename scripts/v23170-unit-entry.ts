/**
 * v23.178 단위 검증 — 디자인·UI 개편 38탄 (무료·웹 범위 · 정기 회차).
 *   ① 05b '청약철회 7일' 불릿에 스토어 환불 정책 우선 단서(한국·영문) · 불릿 12(5/5/2) 유지 · FAQ 3경로 유지.
 *   ② 05b-320 '견본·무료 비교·이용 안내 펼쳐 보기 ▾' 힌트 — 누르면 접이식을 바로 펼침(d.open=true) · 스티키 헤더 높이만큼
 *      스크롤 보정(onAccordionToggle) · 펼쳐진 동안 힌트 감춤(termsOpen) · 문구·aria 구체화.
 *   ③ 00-home·04d 장소 수 아이콘 통일 — 목록 카드도 파란 MapPin(text-brand · aria-hidden) · 히어로 목적지의 파란 핀 제거
 *      (04b 두 줄 겹침 해소) · CalendarPlus 는 장소 수에 쓰지 않는다.
 *   ④ 05h 슬림 띠 — 환율 '참고' 배지 · 예보 범위 밖이면 '예보 밖'(travelbar-weather-out · ≤340 숨김) · 설명은 숨김(전문 title).
 *   ⑤ 03d 하단 유틸리티 위계 — 메모·지도 선택·공개 코스는 흰 바탕·회색 테두리 알약 · 추천 랜드마크 칩은 흰 바탕+브랜드 테두리.
 *   ⑥ 버전 0.8.178 (v23.178) · SW moaplan-v23.178 · 검사 3종 등록 · 직전 회차 스크립트 유지.
 *
 *   npm run verify:v23170:unit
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
check("① 05b '청약철회 7일' 불릿에 스토어 환불 정책 우선 단서(한·영) · 불릿 12(5/5/2) · FAQ 3경로 유지", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(pm.includes("청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요."), '청약철회 불릿에 스토어 정책 우선 단서가 없다');
  ok(pm.includes("You can withdraw within 7 days of purchase. If you paid through a store, that store\\'s refund policy takes priority."), '영문 청약철회 불릿에 스토어 우선 단서가 없다');
  ok(pm.includes("tr('안드로이드', 'Android')") && pm.includes("tr('는 Google Play에서, ', ' handles payment and refunds through Google Play, ')") && pm.includes("tr('은 App Store에서 결제와 환불을 처리해요. ', ' through the App Store. ')") && pm.includes("tr('은 웹에서 결제하고 환불은 고객센터로 요청해요.', ' pays on the web; refunds go through the help center.')"), '3경로 결제·환불 문장이 바뀌었다');
  const termsAt = pm.indexOf('data-testid="pro-terms-groups"');
  const termsBlock = pm.slice(termsAt, pm.indexOf('</details>', termsAt));
  const liCount = (termsBlock.match(/<li>/g) ?? []).length;
  ok(liCount === 12, `약관 불릿이 ${liCount}개다(12 유지)`);
  const g1 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-now"'), termsBlock.indexOf('data-testid="pro-terms-group-after"'));
  const g2 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-after"'), termsBlock.indexOf('data-testid="pro-terms-group-data"'));
  const g3 = termsBlock.slice(termsBlock.indexOf('data-testid="pro-terms-group-data"'));
  ok((g1.match(/<li>/g) ?? []).length === 5 && (g2.match(/<li>/g) ?? []).length === 5 && (g3.match(/<li>/g) ?? []).length === 2, '약관 묶음이 5/5/2 가 아니다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('안드로이드 앱은 Google Play 정책에 따라 구매 후 7일 이내 청약철회가 가능하고, 아이폰 앱은 App Store에서 결제·환불하며, 웹은 웹에서 결제하고 환불은 고객센터로 요청해요.'), 'FAQ 환불 3경로 답변이 바뀌었다');
  return `청약철회 불릿 = 7일 + 스토어 정책 우선 · 불릿 ${liCount}(5/5/2) · FAQ 3경로 유지`;
});

/* ② */
check('② 05b-320 힌트 — 누르면 접이식 자동 펼침 · 스티키 헤더 보정 스크롤 · 펼침 동안 힌트 숨김 · 문구 구체화', () => {
  const pm = code('src/components/ProModal.tsx');
  const jumpAt = pm.indexOf('const jumpToTerms = () => {');
  ok(jumpAt > 0, 'jumpToTerms 가 없다');
  const jumpBlock = pm.slice(jumpAt, jumpAt + 900);
  ok(/if \(!d\.open\) \{[\s\S]{0,260}d\.open = true;/.test(jumpBlock), '힌트가 접이식을 자동으로 펼치지 않는다');
  ok(/sum\?\.focus\(\{ preventScroll: true \}\)/.test(jumpBlock), 'summary 초점 이동이 없다');
  ok(!/scrollTo/.test(jumpBlock), 'jumpToTerms 가 스크롤을 따로 하고 있다(toggle 스크롤과 충돌)');
  const togAt = pm.indexOf('const onAccordionToggle =');
  const togBlock = pm.slice(togAt, togAt + 1200);
  ok(/const fromHint = hintJumpedRef\.current;/.test(togBlock), 'onAccordionToggle 이 힌트로 펼친 경우를 구분하지 않는다');
  ok(/pro-sticky-header/.test(togBlock), 'onAccordionToggle 이 스티키 헤더 높이를 읽지 않는다');
  ok(/const delta = d\.getBoundingClientRect\(\)\.top - dlg\.getBoundingClientRect\(\)\.top - hdrH - 8;/.test(togBlock), '스티키 헤더 높이만큼 스크롤을 보정하지 않는다');
  ok(/hintJumpedRef\.current = true;\s*hintJumpTargetRef\.current = -1;\s*setHintJumped\(true\);/.test(jumpBlock), '힌트 펼침 기록이 없다');
  ok(/const \[hintJumped, setHintJumped\] = useState\(false\)/.test(pm), 'hintJumped 상태가 없다');
  ok(/\{hasMoreBelow && !hintJumped && \(/.test(pm), '힌트로 펼친 직후 힌트가 숨지 않는다');
  ok(/if \(hintJumpedRef\.current && Math\.abs\(dlg\.scrollTop - hintJumpTargetRef\.current\) > 8\)/.test(pm), '사용자 스크롤 뒤 힌트를 다시 푸는 규칙이 없다');
  ok(/if \(fromHint\) \{\s*snapFooterBoundary\(dlg\);\s*hintJumpTargetRef\.current = dlg\.scrollTop;\s*\}/.test(togBlock), '힌트 점프 목표 scrollTop 기록이 없다');
  ok(pm.includes("tr('견본·무료 비교·이용 안내 펼쳐 보기', 'Open samples, free compare & details')"), '힌트 문구가 구체화되지 않았다');
  ok(pm.includes("tr('견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내', 'Open samples, free compare & details — price, billing and refund details')"), '힌트 aria-label 이 바뀌지 않았다');
  ok(!pm.includes("tr('아래로 더 보기', 'More below')"), '옛 힌트 문구가 남았다');
  return 'd.open=true 자동 펼침 · 헤더 높이(hdrH) 보정 scrollTop · termsOpen 으로 힌트 숨김 · 문구/aria 구체화';
});

/* ③ */
check('③ 장소 수 아이콘 통일 — 목록 카드도 파란 MapPin(aria-hidden) · 히어로 목적지 파란 핀 제거 · CalendarPlus 미사용', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/<MapPin size=\{11\} className="shrink-0 text-brand" aria-hidden="true" \/> \{t\('home\.itemCount', \{ count \}\)\}/.test(hs), '목록 카드 장소 수가 파란 MapPin 이 아니다');
  ok(!/<CalendarPlus size=\{11\} \/> \{t\('home\.itemCount'/.test(hs), '목록 카드 장소 수에 CalendarPlus 가 남았다');
  const heroSubAt = hs.indexOf('data-testid="home-hero-sub"');
  const heroSub = hs.slice(heroSubAt, heroSubAt + 300);
  ok(!/MapPin/.test(heroSub), '히어로 날짜 줄에 파란 핀이 남았다');
  /* v23.178 ① 계약 갱신 — 목적지는 히어로 메타 줄 맨 앞으로(날짜 줄에는 없다) */
  ok(!/destination/i.test(heroSub), '히어로 날짜 줄에 목적지가 남았다(v23.178: 메타 줄로 이동)');
  const heroFootAt = hs.indexOf('mr-[100px] flex flex-wrap');
  const heroFoot = hs.slice(heroFootAt, heroFootAt + 1700);
  ok(heroFoot.includes('data-testid="home-hero-destination"'), '히어로 메타 줄에 목적지 span 이 없다');
  ok(heroFoot.includes('<MapPin size={11} className="shrink-0 text-brand" aria-hidden="true" />'), '히어로 장소 수 핀이 없다');
  ok(heroFoot.indexOf('data-testid="home-hero-destination"') < heroFoot.indexOf('<MapPin size={11}'), '히어로 목적지가 장소 수 뒤에 있다');
  const listMetaAt = hs.indexOf('pr-[48px] text-[12px] font-medium leading-4 text-ink-mute');
  const listMeta = hs.slice(listMetaAt, listMetaAt + 1700);
  const destBlock = listMeta.slice(listMeta.indexOf('plan.destination &&'), listMeta.indexOf('planDestinationLabel(plan)'));
  ok(destBlock.length > 0 && !/MapPin/.test(destBlock), '목록 카드 목적지에 핀이 남아 장소 수 핀과 겹친다');
  ok(/className="truncate font-semibold text-ink-soft"[^>]*>\{planDestinationLabel\(plan\)\}/.test(listMeta), '목적지 글자 톤이 바뀌었다');
  return '목록 카드 장소 수 = 파란 MapPin(함께 이동하는 핀 1개) · 히어로 목적지 핀 0 · CalendarPlus(itemCount) 0';
});

/* ④ */
check("④ 05h 슬림 띠 — 환율 '참고' 배지 · '예보 밖'(≤340 숨김) · 날씨 상태 문구 표시(v23.178 ③ 복원 · 전문 title)", () => {
  const tb = code('src/components/plan/TravelBar.tsx');
  const compactAt = tb.indexOf('data-compact="1"');
  ok(compactAt > 0, '슬림 띠가 없다');
  const compactBlock = tb.slice(compactAt);
  ok(compactBlock.includes('data-testid="travelbar-rate-source"'), "슬림 띠에 환율 '참고' 배지가 없다");
  ok(compactBlock.includes('data-testid="travelbar-weather-out"') && compactBlock.includes("tr('예보 밖', 'Out of forecast')"), "슬림 띠에 '예보 밖' 표기가 없다");
  ok(/max-\[340px\]:hidden/.test(compactBlock.slice(compactBlock.indexOf('travelbar-weather-out') - 500, compactBlock.indexOf('travelbar-weather-out') + 300)), "≤340 '예보 밖' 숨김 계약이 없다");
  ok(compactBlock.includes('<span\n                    className="min-w-0 truncate text-ink-soft"\n                    data-testid="travelbar-weather-text"'), '슬림 띠 날씨 상태 문구가 표시 전용이 아니다(v23.178 ③)');
  ok(!compactBlock.includes("${compactWeatherNow ? 'hidden' : ''}"), '슬림 띠 날씨 설명이 compactWeatherNow 에서 숨는다(v23.178 ③ 위반)');
  ok(/const outOfForecastNote = Boolean\(selectedDate && hasForecastRange && !dayForecast\);/.test(tb), 'outOfForecastNote 조건이 비압축 예보 밖 조건과 다르다');
  ok(compactBlock.includes('<Calculator size={13} strokeWidth={2.25} className="shrink-0 text-brand-700 max-[359px]:hidden" data-testid="travelbar-calc-icon" />'), '슬림 띠 계산기 아이콘(13px brand-700 · ≥360 노출 · ≤359 숨김)이 없다');
  return "'참고' 배지 + '예보 밖'(travelbar-weather-out · ≤340 hidden) + 상태 문구 표시(v23.178 ③) + 계산기 아이콘 0";
});

/* ⑤ */
check('⑤ 03d 하단 유틸리티 위계 — 메모·지도 선택·공개 코스 흰 알약(회색 테두리) · 추천 랜드마크 칩 흰 바탕 + 브랜드 테두리', () => {
  const tt = code('src/components/plan/TimelineTab.tsx');
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill']) {
    const at = tt.indexOf(`data-testid="${id}"`);
    ok(at > 0, `${id} 없음`);
    const block = tt.slice(at - 700, at);
    ok(/border border-\[#8A95A3\] bg-white px-1\.5 text-\[12px\] font-semibold text-ink-soft/.test(block), `${id} 가 흰 테두리 알약이 아니다`);
  }
  const lmAt = tt.indexOf('data-testid={`empty-landmark-chip-${lm.id}`}');
  const lmBlock = tt.slice(lmAt - 500, lmAt);
  ok(/border border-brand-200 bg-white px-2\.5 text-\[12px\] font-bold text-brand-700/.test(lmBlock), '추천 랜드마크 칩이 흰 바탕+브랜드 테두리가 아니다');
  ok(!/bg-brand-50 px-2\.5 text-\[12px\] font-bold text-brand-700/.test(lmBlock), '추천 랜드마크 칩에 브랜드 틴트가 남았다');
  /* 협업 칩은 브랜드 틴트 유지 */
  const invAt = tt.indexOf('data-testid="empty-invite-chip"');
  ok(/bg-brand-50 px-2 text-\[12px\] font-bold text-brand-700 ring-1 ring-inset ring-brand-200/.test(tt.slice(invAt - 500, invAt)), '협업 칩 틴트가 바뀌었다');
  return '도구 3종 흰/회색 테두리 알약 · 랜드마크 칩 흰/브랜드 테두리 · 협업 칩 틴트 유지';
});

/* ⑥ */
check('⑥ 버전·SW 표기 일치 · 0.8.178 (v23.178) · 검사 3종 등록 · 직전 회차 스크립트 유지', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.178' && pkg.version === '0.8.178', `${pkg.version} / ${BUILD_TAG}`);
  const scripts = pkg.scripts as Record<string, string>;
  ok(typeof scripts['verify:v23170:unit'] === 'string', 'verify:v23170:unit 미등록');
  ok(typeof scripts['verify:v23170'] === 'string', 'verify:v23170 미등록');
  ok(typeof scripts['v23170-live-shots'] === 'string', 'v23170-live-shots 미등록');
  ok(typeof scripts['verify:v23169:unit'] === 'string' && typeof scripts['verify:v23169'] === 'string', '직전 회차 스크립트가 사라졌다');
  return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION} · v23170 unit/check/live 등록`;
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n==== v23.178 단위 ${results.length}건 · 통과 ${pass} · 실패 ${results.length - pass} ====`);
process.exitCode = results.length === pass ? 0 : 1;
