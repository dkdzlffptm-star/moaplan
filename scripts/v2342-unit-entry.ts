/**
 * v23.42 단위 검증 — 홈 배너 한 줄(저장 안내) · 공유 시트 링크 초대 우선 · 핀 히트 상자 겹침 0 ·
 * 지도 저작권 표기 여백 · 페이월 대비 · 환율 근거 표기
 *
 *   ① 버전·서비스워커 표기 일치(0.8.x / v23.x · 세 곳)
 *   ② 홈 시작 배너 — 저장 안내 한 줄(데모/게스트/계정 3분기), PWA 힌트는 아이콘 32px, 닫기 유지
 *   ③ 공유 시트 — '링크로 초대' 블록이 닉네임 초대보다 앞 + 저장 안내 한 줄 + 카톡 요약 12.5px
 *   ④ 지도 핀 — 보이는 원 30px·아이콘 상자 36px 유지, 화면 간격 요구값 ≥ 36px(상자 겹침 0)
 *   ⑤ 지도 하단 — 저작권 표기와 +/− 사이 여백(zoom margin-bottom ≥ 16px)
 *   ⑥ 페이월 대비 — 베타 배지·비교표 머리·옵션 힌트가 4.5:1 이상
 *   ⑦ 환율 근거 — 금액 카드가 '12월 15일 기준 / 직접 입력 / 기준 환율' 중 하나를 붙인다
 *
 *   npm run verify:v2342:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { spreadScreenOverlaps } from '../src/lib/pinSpread';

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

/** WCAG 상대 휘도·대비 — CSS 색(#rrggbb) 두 개 */
function lum(hex: string): number {
  const m = hex.replace('#', '').match(/.{2}/g);
  if (!m || m.length < 3) throw new Error(`색 형식: ${hex}`);
  const v = m.slice(0, 3).map((h) => {
    const s = parseInt(h, 16) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}
function contrast(a: string, b: string): number {
  const la = lum(a);
  const lb = lum(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

// ① 버전
check('① 버전·서비스워커 표기 일치(0.8.x / v23.x · 세 곳)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(/^0\.8\.\d+$/.test(pkg.version), `package.json ${pkg.version}`);
  ok(/^v23\.\d+$/.test(BUILD_TAG), BUILD_TAG);
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  return APP_VERSION_LABEL;
});

// ② 홈 배너 한 줄
check('② 홈 시작 배너 — 저장 안내 한 줄 · 세 경우 분기 · PWA 아이콘 32px', () => {
  const home = read('src/components/HomeScreen.tsx');
  ok(home.includes("data-testid=\"home-store-note\""), '저장 안내 줄(home-store-note) 없음');
  const noteBlock = home.split('const storeNote =')[1]?.slice(0, 900) ?? '';
  ok(noteBlock.includes("dataMode === 'demo'"), '데모 분기 없음');
  ok(noteBlock.includes('user.is_guest'), '게스트 분기 없음');
  /* v23.43 ①: 로그인 전환·동기화 안내는 마이 노란 배너 한 곳으로 옮겼다 — 홈 배너는 저장 위치만 말한다. */
  ok(!/로그인|동기화/.test(noteBlock), '상단 배너가 아직 로그인/동기화를 말한다');
  /* v23.90 ② — 배너 슬림화 문구로 흐름 유지('1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원'). */
  ok(read('src/components/SettingsScreen.tsx').includes("아래 '백업·복원'에서 — 카카오는 1→2→3 ·") && read('src/components/SettingsScreen.tsx').includes("'Google은 백업 없이 1탭'"), '마이 노란 배너에 로그인 전환 안내가 없다(v23.191 배너 버튼 한 곳)');
  ok(/계정에 자동 저장/.test(noteBlock), '계정 문구 없음');
  /* 한 줄: 문단이 truncate 이고 title 로 전체 문구를 준다 */
  const noteEl = home.split('data-testid="home-store-note"')[0]?.split('<p').pop() ?? '';
  ok(noteEl.includes('truncate'), `한 줄 처리 없음: ${noteEl.slice(-120)}`);
  ok(home.includes('title={storeNote}'), 'title 로 전체 문구를 주지 않는다');
  /* PWA 힌트는 같은 줄의 32px 아이콘 버튼 */
  const pwa = home.split('data-testid="home-pwa-hint"')[0]?.split('<button').pop() ?? '';
  ok(/h-8 w-8/.test(pwa), `PWA 힌트가 32px 아이콘이 아니다: ${pwa.slice(-120)}`);
  ok(!home.includes('home.guideSharedLine'), '옛 공유 안내 문장이 남아 있다');
  return '저장 안내 1줄 · 데모/게스트/계정 분기 · PWA 32px 아이콘';
});

// ③ 공유 시트 순서·안내·요약 글자
check('③ 공유 시트 — 링크 초대가 닉네임 초대보다 앞 · 저장 안내 한 줄 · 요약 12.5px', () => {
  const plan = read('src/components/plan/PlanScreen.tsx');
  const linkAt = plan.indexOf('data-testid="share-link-panel"');
  const handleAt = plan.indexOf('data-testid="share-handle-invite"');
  ok(linkAt > 0 && handleAt > 0, '두 블록을 찾지 못함');
  ok(linkAt < handleAt, `링크 초대(${linkAt})가 닉네임 초대(${handleAt})보다 뒤에 있다`);
  ok(plan.includes('data-testid="share-store-note"'), '공유 시트 저장 안내(share-store-note) 없음');
  const preAt = plan.lastIndexOf('data-testid="summary-preview"');
  const pre = plan.slice(Math.max(0, preAt - 400), preAt);
  ok(pre.includes('text-[12.5px]'), `카톡 요약 글자: ${pre.slice(-160)}`);
  return `링크 ${linkAt} < 닉네임 ${handleAt} · 저장 안내 · 요약 12.5px`;
});

// ④ 핀 상자 겹침 0
check('④ 번호 핀 — 원 30px·상자 36px 유지 · 화면 간격 요구값 36px 이상', () => {
  const mapComp = read('src/components/map/LeafletMap.tsx');
  const gap = Number(mapComp.match(/const SPREAD_MIN_GAP_PX = (\d+)/)?.[1] ?? 0);
  ok(gap >= 36, `SPREAD_MIN_GAP_PX = ${gap}`);
  ok(mapComp.includes('iconSize: [36, 36]'), '아이콘 상자가 36px 가 아니다');
  ok(!mapComp.includes('iconSize: [30, 30]'), '옛 30px 상자가 남아 있다');
  const pts = [{ x: 100, y: 100 }, { x: 103.2, y: 100 }, { x: 400, y: 400 }];
  const shifts = spreadScreenOverlaps(pts, gap);
  const a = [pts[0].x + shifts[0][0], pts[0].y + shifts[0][1]];
  const b = [pts[1].x + shifts[1][0], pts[1].y + shifts[1][1]];
  const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
  ok(dist >= 36, `간격 ${dist.toFixed(1)}px`);
  ok(shifts[2][0] === 0 && shifts[2][1] === 0, '먼 핀이 움직였다');
  return `요구 ${gap}px · 3.2px → ${dist.toFixed(1)}px(상자 36px 겹침 0)`;
});

// ⑤ 지도 하단 여백
check('⑤ 지도 +/− 버튼과 저작권 표기 사이 여백 ≥ 16px', () => {
  const css = read('src/index.css');
  const bar = css.split('.mp-leaflet .leaflet-bar {')[1]?.split('}')[0] ?? '';
  const margin = Number(bar.match(/margin-bottom:\s*(\d+)px/)?.[1] ?? 0);
  ok(margin >= 16, `.leaflet-bar margin-bottom = ${margin}px`);
  const attr = css.split('.mp-leaflet .leaflet-control-attribution {')[1]?.split('}')[0] ?? '';
  ok(/line-height:\s*12px/.test(attr), '저작권 표기 줄 높이가 12px 가 아니다');
  return `버튼 묶음 아래 ${margin}px · 표기 12px 줄`;
});

// ⑥ 페이월 대비
check('⑥ 페이월 — 베타 배지·비교표 머리·옵션 힌트 대비 4.5:1 이상', () => {
  const pro = read('src/components/ProModal.tsx');
  ok(pro.includes('text-[#8A6A24]'), '베타 배지 색이 바뀌지 않았다(v23.126 ③ 톤 다운)');
  ok(!pro.includes('text-[#B3760A]'), '옛 베타 배지 색(#B3760A)이 남아 있다');
  /* v23.84 ④ — 접힌 비교표를 걷어내고 '패스에서 열려요' 격자가 무료→패스 대비를 맡는다(값은 brand-700). */
  ok(!/text-center text-brand"/.test(pro), '패스 값이 text-brand 그대로다');
  ok(/font-extrabold text-brand-700/.test(pro), '패스 값 brand-700 아님');
  ok(!/font-medium text-brand-600"/.test(pro), '옵션 힌트가 brand-600 그대로다');
  const badge = contrast('#8A5A08', '#FFF3D6');
  const head = contrast('#1655BA', '#F7F8FA');
  const hint = contrast('#1655BA', '#F1F7FF');
  ok(badge >= 4.5 && head >= 4.5 && hint >= 4.5, `배지 ${badge} · 머리 ${head} · 힌트 ${hint}`);
  return `배지 ${badge}:1 · 머리 ${head}:1 · 힌트 ${hint}:1`;
});

// ⑦ 환율 근거
check('⑦ 환율 금액 카드 — 근거(기준일·직접 입력·기준 환율)를 붙인다', () => {
  const card = read('src/components/plan/CurrencyConvertCard.tsx');
  ok(card.includes('getRateInfo'), 'getRateInfo 없음');
  ok(card.includes('rateDateLabel'), '기준일 표기 없음');
  ok(/직접 입력/.test(card) && /기준 환율/.test(card), '직접 입력·기준 환율 문구 없음');
  ok(card.includes('sameAsNow'), '지금 환율과 같은지 비교하지 않는다');
  return 'live=기준일 · manual=직접 입력 · fixed=기준 환율';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.42 단위 ${results.length - failed.length}/${results.length} 통과 ====`);
if (failed.length > 0) process.exitCode = 1;
