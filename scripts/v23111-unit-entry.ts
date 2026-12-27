/**
 * v23.126 단위 검증 — v23.110 제3자 외부 평가 후보 4건(무료 범위)을 실제 코드로 확인한다.
 *   ① 00-home-360 기본 뷰포트 FAB 겹침 — 380px 이하에서 하단 두 버튼을 왼쪽 정렬 세로 배치(우측 112px 비움)
 *      → '+ 새 일정' FAB(오른쪽 고정)와 겹치지 않는다 · 390px 이상은 가운데 한 줄 그대로
 *   ② 03-map-basic 하단 폴백 상자 이중 고지 해소 — 하단 상자의 보이는 '기본 지도로 보는 중' 문구 제거 ·
 *      sr-only 고지는 유지 · '지도 안내 ▾' + '지도 · OSM' 칩만 가운데 한 줄 ·
 *      탭 직하단 힌트(map-switch-fallback-hint) 12→13px · 영문 힌트 360px 한 줄
 *   ③ 페이월 초록·호박 띠 톤 다운 — 초록 #3A7B64/#F4F9F6 (4.70:1) font-bold · 호박 #8A6A24/#FDFAF3 (4.83:1) font-semibold ·
 *      문구 '지금 베타 · 이 기기만' · CTA '결제 없이 30일 체험 켜기' 불변
 *   ④ 게스트 백업 안내 행동 동사 중심 통일 — GuestRestorePrompt 본문/안내 · 홈 게스트 가져오기 본문을
 *      '옮겨요 → 누르면 불러와요' 문구 체계로 정리(자동 이관 약속 0)
 *   ⑤ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑥ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23111:unit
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
check('① 00-home-360 FAB 겹침 — 380px 이하 하단 두 버튼 한 줄(start 정렬 · gap 6px · pr 104px · px-2) · 390px 이상 가운데 한 줄 (v23.126 ⑤)', () => {
  const home = code('src/components/HomeScreen.tsx');
  const rowAt = home.indexOf('data-testid="home-footer-row"');
  ok(rowAt > 0, 'home-footer-row 가 없다');
  const row = home.slice(rowAt - 400, rowAt + 200);
  ok(/max-\[380px\]:justify-start/.test(row), '380px 이하 왼쪽 정렬이 없다');
  ok(/max-\[380px\]:gap-1\.5/.test(row), '380px 이하 gap 6px 이 없다');
  ok(/max-\[380px\]:pr-\[104px\]/.test(row), '380px 이하 우측 FAB 자리 비움이 없다');
  ok(!/max-\[380px\]:flex-col/.test(row), '옛 세로 배치가 남았다');
  ok(/justify-center/.test(row), '390px 이상 가운데 정렬이 사라졌다');
  ok(/data-testid="home-store-footer"/.test(home) && /data-testid="home-pwa-hint"/.test(home), '하단 버튼 두 개가 사라졌다');
  ok((home.match(/max-\[380px\]:px-2"/g) ?? []).length >= 2, '380px 이하 버튼 px-2 가 없다');
  /* FAB 은 오른쪽 고정(justify-end) · px-4 · 왼쪽 경계 ≈ 246. 두 버튼 한 줄 합계(≈220px) ≤ 360-16-104=240. */
  ok(/data-testid="home-new-plan"/.test(home) && /justify-end/.test(home.slice(home.indexOf('home-new-plan') - 700, home.indexOf('home-new-plan'))), 'FAB 이 오른쪽 고정이 아니다');
  const chk = read('scripts/v23111-check.mjs');
  ok(chk.includes('home-footer-row') && chk.includes('overlap'), '화면 검사가 FAB 겹침을 확인하지 않는다');
  return '≤380px 한 줄(start · gap-1.5 · pr-[104px] · px-2) · ≥381px justify-center · FAB 우측 고정 불변';
});

/* ② */
check("② 03-map-basic 하단 폴백 상자 이중 고지 해소 — 보이는 '기본 지도로 보는 중' 0(고지는 sr-only) · '지도 안내 ▾'+'지도 · OSM' 가운데 한 줄 · 힌트 13px", () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const blockAt = rm.indexOf('data-testid="map-fallback-block"');
  ok(blockAt > 0, 'map-fallback-block 이 없다');
  const block = rm.slice(blockAt - 500, blockAt + 2200);
  ok(/justify-center/.test(block), '하단 폴백 상자가 가운데 정렬이 아니다');
  ok(/className="sr-only"[\s\S]{0,200}data-testid="map-route-fallback-notice"/.test(block) || /data-testid="map-route-fallback-notice"[\s\S]{0,200}className="sr-only"/.test(block), '폴백 고지가 sr-only 가 아니다');
  /* 보이는 문구('기본 지도로 보는 중' Basic map)가 하단 상자에서 사라졌다 */
  const visible = block.replace(/<span\s+className="sr-only"[\s\S]*?<\/span>/, '');
  ok(!/trText\('기본 지도로 보는 중', 'Basic map'\)/.test(visible), "하단 상자에 보이는 '기본 지도로 보는 중' 이 남았다");
  ok(/data-testid="map-route-fallback-why"/.test(block), 'sr-only 이유가 사라졌다');
  ok(/\{mapMetaHead\}/.test(block), 'mapMetaHead 가 없다');
  ok(/data-testid="map-meta-toggle"/.test(rm) && /data-testid="map-source-badge"/.test(rm), '지도 안내 토글/출처 배지가 없다');
  /* 힌트 13px · 360px 한 줄 */
  ok(MAP_TEXT.switchFallbackHintGoogle.ko === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요', 'switchFallbackHintGoogle.ko 계약이 바뀌었다');
  ok(MAP_TEXT.switchFallbackHintGoogle.en === 'Showing the basic map · switches automatically once connected', 'switchFallbackHintGoogle.en 이 바뀌었다');
  ok(MAP_TEXT.switchFallbackHintKakao.en === 'Showing the basic map · switches automatically once connected', 'switchFallbackHintKakao.en 이 바뀌었다');
  ok(!/className="sr-only"[\s\S]{0,120}role="status"/.test(rm), 'sr-only 고지에 role=status 가 남아 이중 낭독된다(교차검증 반영)');
  ok(/data-testid="map-switch-fallback-hint"\s*\n?\s*role="status"/.test(rm), '탭 직하단 힌트가 상태(role=status)로 읽히지 않는다');
  const hintAt = rm.indexOf('data-testid="map-switch-fallback-hint"');
  const hintBlock = rm.slice(hintAt - 400, hintAt + 400);
  ok(/text-\[13px\] font-semibold leading-\[18px\] text-ink-soft/.test(hintBlock), '힌트 줄이 13px 이 아니다');
  ok(!/text-\[12px\]/.test(hintBlock), '힌트 줄에 12px 이 남았다');
  const chk = read('scripts/v23111-check.mjs');
  ok(chk.includes('map-fallback-block') && chk.includes('map-switch-fallback-hint'), '화면 검사가 하단 상자·힌트를 확인하지 않는다');
  return "하단 상자: sr-only 고지 + '지도 안내 ▾' + '지도 · OSM' 한 줄 · 힌트 13px/leading-18 · 영문 43자";
});

/* ③ */
check("③ 페이월 초록·호박 띠 톤 다운 — 초록 #3A7B64/#F4F9F6(4.70:1) font-bold · 호박 #8A6A24/#FDFAF3(4.83:1) font-semibold · '지금 베타 · 이 기기만'", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes("tr('지금 베타 · 이 기기만', 'Beta now · this device only')"), '초록 띠 문구가 바뀌었다');
  ok(!pro.includes('이 기기 1대에서만'), "'이 기기 1대에서만' 이 남았다");
  ok(!/bg-\[#F1F8F3\] px-2\.5 py-\[1px\]/.test(pro) && !/text-\[#12724B\][\s\S]{0,80}pro-status-now/.test(pro), '뜬 밴드에 옛 초록 톤(#12724B/#F1F8F3)이 남았다');
  ok(/data-testid="pro-status-now"/.test(pro) && !/bg-\[#F4F9F6\]/.test(pro), 'v23.144 한 줄 상태 띠가 평평하게(배경 제거) 바뀌지 않았다');
  ok(/text-\[12px\] font-bold leading-4 text-\[#3A7B64\][\s\S]{0,120}data-testid="pro-status-now"/.test(pro), '지금 상태 글자 톤/굵기가 바뀌지 않았다');
  ok(/data-testid="pro-status-launch"/.test(pro) && !/pro-status-launch-row/.test(pro), 'v23.126 한 줄 띠(출시 후 상태가 같은 줄)가 아니다');
  ok(/text-\[12px\] font-semibold leading-4 text-\[#8A6A24\][\s\S]{0,120}data-testid="pro-status-launch"/.test(pro), '호박 글자 톤/굵기가 바뀌지 않았다');
  ok(pro.includes("tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')"), '호박 띠 문구가 바뀌었다');
  ok(pro.includes("tr('결제 없이 30일 체험 켜기', 'Start the 30-day trial')"), 'CTA 가 바뀌었다');
  /* 대비 계산(상대 휘도) */
  const lum = (hex: string) => {
    const h = hex.replace('#', '');
    const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const g = ratio('#3A7B64', '#F4F9F6');
  const a = ratio('#8A6A24', '#FDFAF3');
  ok(g >= 4.5 && g < 5.2, `초록 띠 대비 ${g.toFixed(2)} 가 차분한 범위(4.5~5.2)가 아니다`);
  ok(a >= 4.5 && a < 5.2, `호박 띠 대비 ${a.toFixed(2)} 가 차분한 범위(4.5~5.2)가 아니다`);
  return `초록 ${g.toFixed(2)}:1 font-bold · 호박 ${a.toFixed(2)}:1 font-semibold · 한 줄 상태 띠(v23.126) '지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명'`;
});

/* ④ */
check("④ 게스트 백업 안내 행동 동사 중심 통일 — GuestRestorePrompt 본문/안내 · 홈 게스트 가져오기 본문('옮겨요 → 누르면 불러와요') · 옛 문장 0", () => {
  const gr = code('src/components/GuestRestorePrompt.tsx');
  const home = code('src/components/HomeScreen.tsx');
  ok(gr.includes('게스트 백업 파일을 이 계정에 불러와요 — 자동으로 넘어오지 않아요.'), '복원 안내 본문이 새 문구가 아니다');
  /* v23.145 ② — 노트는 '마이로 이동해 파일 선택 창이 열려요'로 바뀌었다(경로 이름 '백업 파일에서 복원'은 howto 1 에 남는다). */
  ok(gr.includes('누르면 마이 맨 위로 이동해 파일 선택 창이 열려요.'), '복원 안내 노트가 새 문구가 아니다');
  ok(!gr.includes('게스트 때 받은 백업 파일을 이 계정으로 옮겨요'), '옛 복원 안내 본문이 남았다(v23.126 ⑤ 다이어트)');
  ok(!gr.includes("자동으로 넘어오지 않아요 — '복원하러 가기'를"), '옛 복원 안내 노트가 남았다(v23.126 ⑤ 다이어트)');
  ok(home.includes("\"백업 파일을 이 계정으로 옮겨요 — 마이 › '백업 파일에서 복원'을 누르면 새 일정으로 불러와요.\""), '홈 가져오기 본문이 새 문구가 아니다');
  ok(!gr.includes('게스트 때 받아 둔 백업 파일이 이 기기에 있어요'), '옛 복원 안내 본문이 남았다');
  ok(!gr.includes('저절로 넘어오지는 않아요'), '옛 복원 안내 노트가 남았다');
  ok(!home.includes('백업 파일로 저장해 두었다면'), '옛 홈 가져오기 본문이 남았다');
  ok(/백업 파일에서 복원/.test(gr) && /백업 파일에서 복원/.test(home), "진입 경로 이름('백업 파일에서 복원')이 사라졌다");
  ok(!/자동으로 옮겨|자동 이관 시작|저절로 옮겨/.test(gr + home), '자동 이관을 약속하는 문구가 생겼다');
  const chk = read('scripts/v23111-check.mjs');
  ok(chk.includes('guest-restore-body'), '화면 검사가 복원 안내 본문을 확인하지 않는다');
  return 'GuestRestorePrompt 본문/노트 + 홈 가져오기 본문을 같은 행동 문구로 통일 · 옛 문장 0';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.145', BUILD_TAG);
  ok(pkg.version === '0.8.145', pkg.version);
  for (const name of ['verify:v23111:unit', 'verify:v23111', 'v23111-live-shots']) {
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
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/HomeScreen.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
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
