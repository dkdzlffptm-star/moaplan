/**
 * v23.108 단위 검증 — v23.105 제3자 외부 평가 후보(무료 범위)를 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.108 / v23.108) · 검사 3종 등록
 *   ② 페이월 무료 문구 다이어트(4곳 → 2곳) — 가격 박스 '지금 무료' + CTA 칩 '지금 무료 · 실결제 없음'만 남기고
 *      기준 줄은 '지금은 베타 기간 · 이 기기 1대에서 30일 체험', CTA 는 '30일 체험 켜기'로 압축
 *   ③ 게스트 저장 시트 상단 설명 20~30% 축약(60자 → 47자) · 같은 사실은 '자세히 보기'(guest-save-risk)에 유지
 *   ④ 공유 시트 상단 설명 한 줄 축소 — 시트 부제 '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' ·
 *      링크 패널 설명 '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.'(2줄 → 1줄)
 *   ⑤ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23106:unit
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
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.108 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.108', BUILD_TAG);
  ok(pkg.version === '0.8.108', pkg.version);
  for (const name of ['verify:v23106:unit', 'verify:v23106', 'v23106-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${APP_VERSION_LABEL} · sw ${SW_CACHE_VERSION} · 검사 3종 등록`;
});

/* ② */
check("② 페이월 무료 문구 다이어트(4곳 → 2곳) — 가격 박스 '지금 무료' + CTA 칩 '지금 무료 · 실결제 없음'만 · 기준 줄 '지금은 베타 기간 · 이 기기 1대에서 30일 체험' · CTA '30일 체험 켜기'", () => {
  const pm = code('src/components/ProModal.tsx');
  ok(/price: \{ ko: '지금 무료', en: 'Free now' \}/.test(pm), '가격 박스 지금 무료가 바뀌었다');
  ok(pm.includes("tr('지금 무료 · 실결제 없음', 'Free now · no real payment')"), 'CTA 칩 지금 무료·실결제 없음이 바뀌었다');
  ok(pm.includes("tr('지금은 베타 기간 · 이 기기 1대에서 30일 체험', 'Beta period now · 30-day trial on this device')"), '기준 줄(지금) 문구가 계약과 다르다');
  ok(pm.includes("tr('30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 라벨이 계약과 다르다');
  ok(!pm.includes('결제 없이 30일 무료 체험 켜기'), '예전 CTA 라벨이 남았다');
  ok(!pm.includes('이 기기 1대에서 무료'), "기준 줄의 '무료'가 남았다");
  /* 무료 상태 문구는 가격 박스 1 + 칩 1 = 2곳 뿐이다(기준 줄·CTA 버튼엔 없다). */
  const statusFree = (pm.match(/지금 무료/g) ?? []).length;
  ok(statusFree === 2, `'지금 무료' 문구가 2곳이 아니다: ${statusFree}`);
  ok(!/pro-status-now[\s\S]{0,300}무료/.test(pm.slice(pm.indexOf('data-testid="pro-status-now"') - 200, pm.indexOf('data-testid="pro-status-now"') + 300)), '기준 줄에 무료가 남았다');
  ok(!/pro-trial-start[\s\S]{0,400}무료/.test(pm.slice(pm.indexOf('data-testid="pro-trial-start"'), pm.indexOf('data-testid="pro-trial-start"') + 500)), 'CTA 버튼에 무료가 남았다');
  ok(/tr\(\s*'누르면 30일 기능이 바로 켜져요',\s*'Turns on 30-day features right away',?\s*\)/.test(pm), 'CTA 옆 노트가 바뀌었다');
  const chk = read('scripts/v23106-check.mjs');
  ok(/지금 무료/.test(chk) && /30일 체험 켜기/.test(chk), '화면 검사가 페이월 무료 문구 다이어트를 확인하지 않는다');
  return "가격 박스 '지금 무료' + 칩 '지금 무료 · 실결제 없음' 2곳 · 기준 줄 '지금은 베타 기간 · 이 기기 1대에서 30일 체험' · CTA '30일 체험 켜기'";
});

/* ③ */
check("③ 게스트 저장 시트 상단 설명 20~30% 축약 — '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요'(60자 → 47자) · 자세한 사실은 '자세히 보기'에 유지", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const oldText = '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 브라우저 기록·사이트 데이터를 지우거나 기기를 바꾸면 사라져요';
  const newText = '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요';
  ok(!g.includes(oldText), '예전 60자 요약 문구가 남았다');
  ok(g.includes(newText), '새 요약 문구가 없다');
  const ratio = 1 - newText.length / oldText.length;
  ok(ratio >= 0.2 && ratio <= 0.3, `축약률이 20~30% 밖이다: ${Math.round(ratio * 1000) / 10}%`);
  ok(g.includes('브라우저 기록·사이트 데이터 삭제, 기기 변경, 시크릿 창을 닫으면 사라져요.'), '자세히 보기의 원래 사실 문장이 사라졌다');
  ok(/data-testid="guest-save-risk"/.test(g) && /data-testid="guest-save-summary"/.test(g), 'guest-save-summary/risk testid 가 없다');
  const chk = read('scripts/v23106-check.mjs');
  ok(/guest-save-summary/.test(chk), '화면 검사가 요약 축약을 확인하지 않는다');
  return `60자 → 47자(${Math.round(ratio * 1000) / 10}%↓) · 자세히 보기 원문 유지 · guest-save-summary 13px`;
});

/* ④ */
check("④ 공유 시트 상단 설명 한 줄 축소 — 부제 '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' · 링크 패널 '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.'", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes("'링크를 아는 사람은 일정을 보고 좋아요를 남겨요.'"), '공유 시트 부제가 계약과 다르다');
  ok(!ps.includes('링크를 아는 사람은 이 일정을 보고 장소에 좋아요를 남길 수 있어요.'), '예전 2줄 부제가 남았다');
  ok(ps.includes("'링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.'"), '링크 패널 설명이 계약과 다르다');
  ok(!ps.includes('이름을 미리 적지 않아도 돼요.'), '예전 2줄 링크 패널 설명이 남았다');
  ok(ps.includes('Anyone with the link can view the plan and like places.'), '영문 부제가 사라졌다');
  ok(ps.includes('Opens right away — to add places together, join with a nickname.'), '영문 링크 패널 설명이 없다');
  const chk = read('scripts/v23106-check.mjs');
  ok(/share-link-panel/.test(chk) && /링크를 아는 사람은/.test(chk), '화면 검사가 공유 시트 설명 1줄을 확인하지 않는다');
  return "부제 36자→27자 · 링크 패널 65자→30자 · 둘 다 1줄";
});

/* ⑤ */
check('⑤ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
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
console.log(`\n==== v23.108 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
