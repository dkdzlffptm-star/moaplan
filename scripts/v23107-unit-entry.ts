/**
 * v23.110 단위 검증 — v23.106 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 05c 견본 리포트 하단 '무료' 반복 정리 — '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.'(en 동기화)
 *      · '지금은 전부 무료예요'/'팀 패스(지금 무료 · 베타)' 0 · 12px ink-soft · sample-preview-footer 유지
 *   ③ 모달 backdrop 딤 대비 강화 — Modal 50% → 60% + backdrop-blur-[2px] · Sheet 45% → 55% + backdrop-blur-[2px]
 *   ④ 00-home 360×800 오사카 카드 배지 정렬 — ≤380px 에서만 gap-1 / gap-x-1 (390px 기본 간격 불변)
 *   ⑤ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23107:unit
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

const NEW_FOOTER = '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.';
const NEW_FOOTER_EN = 'During the beta, turn on Team Pass to make this from your own plan.';

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.110 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.182', BUILD_TAG);
  ok(pkg.version === '0.8.182', pkg.version);
  for (const name of ['verify:v23107:unit', 'verify:v23107', 'v23107-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 05c 견본 리포트 하단 무료 반복 정리 — '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.'(en 동기화) · 옛 무료 문구 0", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes(`'${NEW_FOOTER}'`), '새 하단 문구가 없다');
  ok(sp.includes(`'${NEW_FOOTER_EN}'`), '새 하단 영문 문구가 없다');
  ok(!sp.includes('지금은 전부 무료예요'), "옛 '지금은 전부 무료예요' 가 남았다");
  ok(!sp.includes('팀 패스(지금 무료 · 베타)'), "옛 '팀 패스(지금 무료 · 베타)' 가 남았다");
  ok(!sp.includes('Everything is free now'), '옛 영문 문구가 남았다');
  ok(/className="mt-2\.5 text-center text-\[12px\] leading-relaxed text-ink-soft" data-testid="sample-preview-footer"/.test(sp), '하단 안내 12px ink-soft · sample-preview-footer 계약이 바뀌었다');
  ok(NEW_FOOTER.length < 40, `새 문구가 짧아지지 않았다: ${NEW_FOOTER.length}자`);
  const chk = read('scripts/v23107-check.mjs');
  ok(chk.includes(NEW_FOOTER) && /지금은 전부 무료예요/.test(chk), '화면 검사가 05c 하단 문구를 확인하지 않는다');
  const live = read('scripts/v23107-live-shots.mjs');
  ok(live.includes('베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요') && !/지금은 전부 무료예요 · 팀 패스/.test(live), '라이브 검사 ⑥b 가 새 하단 문구를 확인하지 않는다');
  return `"${NEW_FOOTER}"(${NEW_FOOTER.length}자 · 이전 47자) · en "${NEW_FOOTER_EN}" · 12px ink-soft · 옛 문구 0`;
});

/* ③ */
check('③ 모달 backdrop 딤 대비 강화 — v23.110 ②: Modal 70% + blur 4px · Sheet 65% + blur 4px(직전 60/55% + blur 2px)', () => {
  const m = code('src/components/ui/Modal.tsx');
  const s = code('src/components/ui/Sheet.tsx');
  ok(/className="fixed inset-0 z-\[940\] flex items-center justify-center bg-\[#0B1220\]\/70 px-5 backdrop-blur-\[4px\] animate-fade-in"/.test(m), 'Modal 오버레이가 70% + blur 4px 가 아니다');
  ok(!/bg-\[#0B1220\]\/60/.test(m), 'Modal 옛 60% 딤이 남았다');
  ok(/className="fixed inset-0 z-\[900\] flex justify-center bg-\[#0B1220\]\/65 backdrop-blur-\[4px\] animate-fade-in"/.test(s), 'Sheet 오버레이가 65% + blur 4px 가 아니다');
  ok(!/bg-\[#0B1220\]\/55/.test(s), 'Sheet 옛 55% 딤이 남았다');
  const chk = read('scripts/v23107-check.mjs');
  ok(/rgba\\\(11, 18, 32, 0\\\.7\\\)/.test(chk) && /rgba\\\(11, 18, 32, 0\\\.65\\\)/.test(chk) && /blur\\\(4px\\\)/.test(chk), '화면 검사가 모달·시트 딤 값을 확인하지 않는다');
  const live = read('scripts/v23107-live-shots.mjs');
  ok(live.includes('⑥b-0 라이브 모달 딤') && live.includes('⑦-e 라이브 게스트 시트 모달 딤'), '라이브 검사가 모달 딤(⑥b-0·⑦-e)을 확인하지 않는다');
  return 'Modal bg #0B1220/70 + blur(4px) · Sheet #0B1220/65 + blur(4px) · 이전 60% / 55% + blur 2px(v23.110 ②)';
});

/* ④ */
check('④ 00-home 360×800 오사카 카드 배지 정렬 — ≤380px 에서만 gap-1 · gap-x-1, 390px 기본 간격(gap-1.5 · gap-x-1.5 · gap-x-2) 불변', () => {
  const h = code('src/components/HomeScreen.tsx');
  ok(h.includes('className="flex flex-wrap items-center gap-x-1.5 gap-y-1 max-[380px]:gap-x-1"'), 'PlanCard 상단 줄 380px 간격(v23.148 ③ wrap)이 없다');
  ok(h.includes('gap-x-1.5 whitespace-nowrap text-[12px] max-[380px]:gap-x-1"'), '협업 상태 묶음 380px 간격이 없다');
  ok(h.includes('gap-x-2 gap-y-1 pr-[48px] text-[12px] font-medium leading-4 text-ink-mute max-[380px]:gap-x-1"'), '메타 줄 380px 간격이 없다');
  const heroTop = h.slice(h.indexOf('data-testid="home-hero"'), h.indexOf('data-testid="home-hero"') + 1800);
  ok(!/max-\[380px\]/.test(heroTop), '히어로 카드에는 380px 변형이 붙으면 안 된다(회귀 방지)');
  const chk = read('scripts/v23107-check.mjs');
  ok(chk.includes("C.clusterGap === '4px' && C.metaGap === '4px'") && chk.includes("C.clusterGap === '6px' && C.metaGap === '8px'"), '화면 검사가 360/390 간격을 모두 확인하지 않는다');
  const live = read('scripts/v23107-live-shots.mjs');
  ok(live.includes('⑮-3 라이브 360×800 — 00-home 오사카 카드 배지 정렬'), '라이브 검사가 360 카드 배지(⑮-3)를 확인하지 않는다');
  return '≤380px: gap-1 · gap-x-1(4px) · 390px: gap-1.5 · gap-x-1.5(6px) · gap-x-2(8px) 그대로';
});

/* ⑤ */
check('⑤ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/plan/SamplePreviewSheet.tsx'),
    code('src/components/ui/Modal.tsx'),
    code('src/components/ui/Sheet.tsx'),
    code('src/components/HomeScreen.tsx'),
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
