/**
 * v23.110 단위 검증 — v23.107 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.110 / v23.110) · 검사 3종 등록
 *   ② 05c 견본 CTA '무료로 써 보기' → 페이월과 같은 용어 '결제 없이 30일 체험 켜기'(en 'Start the 30-day trial')
 *   ③ 모달·시트 backdrop 딤·블러 한 단계 더 — Modal /70 + blur-[4px] · Sheet /65 + blur-[4px]
 *   ④ 지도 하단 안내 1줄 압축(v23.110 ③) — 국내 OSM 폴백: 고지 + 메타 헤더(지도 안내 토글·출처 배지) 한 상자 한 줄,
 *      파란 '구글맵 동선 보기' 버튼은 국내 폴백에서 걷고 해외 폴백에만 남김 · 360px 간격 보정(max-[380px])
 *   ⑤ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23108:unit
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
  ok(BUILD_TAG === 'v23.183', BUILD_TAG);
  ok(pkg.version === '0.8.183', pkg.version);
  for (const name of ['verify:v23108:unit', 'verify:v23108', 'v23108-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 05c 견본 CTA 용어 통일 — '결제 없이 30일 체험 켜기'(en 'Start the 30-day trial') · 옛 '무료로 써 보기' 0", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(sp.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 문구가 결제 없이 30일 체험 켜기(en) 가 아니다');
  ok(!sp.includes('무료로 써 보기'), "옛 '무료로 써 보기' 문구가 남았다");
  ok(!sp.includes("Try it free"), '옛 영문 CTA 가 남았다');
  ok(/<Sparkles size=\{14\} \/> \{tr\('결제 없이 30일 체험 켜기'/.test(sp), 'Sparkles 아이콘 · 버튼 구성이 바뀌었다');
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), '페이월 CTA 와 같은 용어가 아니다');
  const chk = read('scripts/v23108-check.mjs');
  ok(chk.includes('결제 없이 30일 체험 켜기'), '화면 검사가 새 CTA 문구를 확인하지 않는다');
  const live = read('scripts/v23108-live-shots.mjs');
  ok(live.includes('결제 없이 30일 체험 켜기'), '라이브 검사가 새 CTA 문구를 확인하지 않는다');
  return "05c CTA '결제 없이 30일 체험 켜기' · en 'Start the 30-day trial' · 페이월 CTA 와 같은 용어 · 옛 문구 0";
});

/* ③ */
check('③ 모달·시트 backdrop 딤·블러 한 단계 더 — Modal /70 + blur-4px · Sheet /65 + blur-4px', () => {
  const m = code('src/components/ui/Modal.tsx');
  const s = code('src/components/ui/Sheet.tsx');
  ok(/className="fixed inset-0 z-\[940\] flex items-center justify-center bg-\[#0B1220\]\/70 px-5 backdrop-blur-\[4px\] animate-fade-in"/.test(m), 'Modal 오버레이가 70% + blur 4px 가 아니다');
  ok(!/bg-\[#0B1220\]\/60/.test(m), 'Modal 옛 60% 딤이 남았다');
  ok(/className="fixed inset-0 z-\[900\] flex justify-center bg-\[#0B1220\]\/65 backdrop-blur-\[4px\] animate-fade-in"/.test(s), 'Sheet 오버레이가 65% + blur 4px 가 아니다');
  ok(!/bg-\[#0B1220\]\/55/.test(s), 'Sheet 옛 55% 딤이 남았다');
  const chk = read('scripts/v23108-check.mjs');
  ok(/rgba\\\(11, 18, 32, 0\\\.7\\\)/.test(chk) && /rgba\\\(11, 18, 32, 0\\\.65\\\)/.test(chk) && /blur\\\(4px\\\)/.test(chk), '화면 검사가 새 딤·블러 값을 확인하지 않는다');
  const live = read('scripts/v23108-live-shots.mjs');
  ok(live.includes('⑥b-0 라이브 모달 딤') && live.includes('⑦-e 라이브 게스트 시트 모달 딤'), '라이브 검사가 모달 딤(⑥b-0·⑦-e)을 확인하지 않는다');
  return 'Modal #0B1220/70 + blur(4px) · Sheet #0B1220/65 + blur(4px) · 이전 60% / 55% + blur 2px';
});

/* ④ */
check('④ 지도 하단 안내 1줄 압축 — 국내 OSM 폴백: 고지 + 메타 헤더 한 상자 한 줄 · 동선 길찾기는 도크 알약 하나(해외 풀폭 버튼 v23.183 제거)', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(rm.includes('const fallbackNoticeActive = canSwitchMap && !overseas && activeMap === \'basic\' && storedChoice !== \'basic\';'), 'fallbackNoticeActive 플래그가 없다');
  /* v23.183 ① 계약 갱신 — 해외 풀폭 '구글맵 동선 보기'(map-google-route) 와 fallbackRouteOnly 를 걷고, 동선 전체 길찾기는 도크의 '외부 지도 길찾기' 알약 하나가 맡는다. */
  ok(!/fallbackRouteOnly/.test(rm) && !/mapGoogleRouteLink/.test(rm) && !/map-google-route/.test(rm), 'v23.151 해외 풀폭 동선 버튼(fallbackRouteOnly·mapGoogleRouteLink·map-google-route)이 남았다');
  ok(/const mapMetaHead = \(/.test(rm), '메타 헤더 추출이 없다');
  const blockAt = rm.indexOf('data-testid="map-fallback-block"');
  ok(blockAt > 0, 'map-fallback-block 이 없다');
  const blockSlice = rm.slice(blockAt - 200, rm.indexOf(') : null}', blockAt) + 12);
  ok(/\{mapMetaHead\}/.test(blockSlice), '폴백 상자 안에 메타 헤더가 없다');
  ok(rm.includes('mb-2 flex items-center justify-center') && rm.includes('gap-1 rounded-[14px] border border-[#DCE9FF] bg-[#F7FAFF] px-2 py-0.5'), '폴백 상자 한 줄(flex-wrap) 클래스가 아니다(v23.126 ② 가운데 한 줄)');
  ok(rm.includes('max-[380px]:px-1"'), '360px 토글 여백 보정이 없다');
  ok(rm.includes('max-[380px]:px-1.5"'), '360px 출처 배지 여백 보정이 없다');
  ok(rm.includes('{!fallbackNoticeActive && mapMetaHead}'), '비폴백 상태의 메타 헤더 줄이 없다');
  ok(/\{fallbackNoticeActive \? \(/.test(rm) && /\) : null\}/.test(rm), '폴백 분기 구조가 아니다(국내 폴백 상자 하나)');
  ok(rm.includes('data-testid="map-external-directions"'), '외부 지도 길찾기 알약이 사라졌다');
  const chk = read('scripts/v23108-check.mjs');
  ok(chk.includes('map-fallback-block') && chk.includes('map-meta-toggle') && chk.includes('map-source-badge'), '화면 검사가 압축 레이아웃을 확인하지 않는다');
  return 'fallbackNoticeActive → 한 상자(고지+토글+배지) · 동선 길찾기 알약 하나(map-external-directions) · 360 max-[380px] 보정 · 풀폭 버튼 0';
});

/* ⑤ */
check('⑤ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/plan/SamplePreviewSheet.tsx'),
    code('src/components/ui/Modal.tsx'),
    code('src/components/ui/Sheet.tsx'),
    code('src/components/plan/RouteMap.tsx'),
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
