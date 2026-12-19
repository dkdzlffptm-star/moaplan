/**
 * v23.41 단위 검증 — 지도 번호 핀 대비·터치 상자 · 홈 카드 초대 버튼 배선 · 약속 라이브 압축 배선
 *
 *   ① 버전·서비스워커 표기 일치(0.8.x / v23.x · 세 곳)
 *   ② 번호 핀 색 대비 — 흰 번호 대비가 4.5:1 이상(브랜드·빨강·회색·초록 네 톤)
 *   ③ 번호 핀 상자 — 보이는 원은 30px 그대로, Leaflet 아이콘 상자는 36px(앵커 18px)
 *   ④ 화면 픽셀 핀 흔들기 회귀 — 3px 로 붙은 두 핀을 32px 이상 벌린다
 *   ⑤ 홈 카드 초대 버튼 — 카드 버튼과 겹치지 않는 형제 버튼(중첩 button 아님)이고 32px
 *   ⑥ 약속 라이브 압축 — 1~6명 화면은 내 상태 칩을 멤버 줄에 함께 두고, 별도 '내 상태' 줄은 단체에만
 *   ⑦ 공유 시트 멤버 내보내기 — 터치 타깃 32px
 *
 *   npm run verify:v2341:unit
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

/** CSS 에서 `.mp-pin` 계열 배경색을 뽑는다 */
function pinBg(suffix = ''): string {
  const css = read('src/index.css');
  const selector = suffix ? `.mp-pin--${suffix}` : '.mp-pin';
  const block = css.split(selector).slice(1).find((tail) => tail.trimStart().startsWith('{'));
  ok(Boolean(block), `${selector} 블록 없음`);
  const bg = String(block).slice(0, 400).match(/background:\s*(#[0-9a-fA-F]{6})/);
  ok(Boolean(bg), `${selector} background 없음`);
  return String(bg?.[1]).toLowerCase();
}

// ② 대비
check('② 번호 핀 흰 글자 대비 ≥ 4.5:1 (네 톤)', () => {
  const tones = { brand: pinBg(), rose: pinBg('rose'), muted: pinBg('muted'), green: pinBg('green') };
  const ratios = Object.fromEntries(Object.entries(tones).map(([k, v]) => [k, contrast(v, '#ffffff')]));
  const bad = Object.entries(ratios).filter(([, r]) => r < 4.5);
  ok(bad.length === 0, `4.5 미만: ${bad.map(([k, r]) => `${k} ${r}`).join(', ')}`);
  return Object.entries(ratios).map(([k, r]) => `${k} ${r}:1`).join(' · ');
});

// ③ 상자 크기
check('③ 번호 핀 — 보이는 원 30px · 아이콘 상자 36px(앵커 18)', () => {
  const css = read('src/index.css');
  const pinBlock = css.split('.mp-pin {')[1].split('}')[0];
  ok(/width:\s*30px/.test(pinBlock) && /height:\s*30px/.test(pinBlock), '원 크기가 30px 가 아니다');
  const wrapBlock = css.split('.mp-pin-wrap {')[1].split('}')[0];
  ok(/display:\s*flex/.test(wrapBlock) && /align-items:\s*center/.test(wrapBlock), '상자 가운데 정렬 없음');
  const map = read('src/components/map/LeafletMap.tsx');
  const boxes = map.match(/iconSize: \[36, 36\][\s\S]{0,120}?iconAnchor: \[18 - dx, 18 - dy\]/g) ?? [];
  ok(boxes.length >= 2, `36px 상자·앵커 18 정의 ${boxes.length}곳`);
  ok(!map.includes('iconSize: [30, 30]'), '아직 30px 상자가 남아 있다');
  return `상자 36 · 앵커 18 · 정의 ${boxes.length}곳`;
});

// ④ 핀 흔들기 회귀
check('④ 화면 픽셀 핀 흔들기 — 3px 붙은 두 핀을 32px 이상 벌린다', () => {
  const pts = [{ x: 100, y: 100 }, { x: 103, y: 100 }, { x: 400, y: 400 }];
  const shifts = spreadScreenOverlaps(pts);
  const a = [pts[0].x + shifts[0][0], pts[0].y + shifts[0][1]];
  const b = [pts[1].x + shifts[1][0], pts[1].y + shifts[1][1]];
  const gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
  ok(gap >= 32, `간격 ${gap.toFixed(1)}px`);
  ok(shifts[2][0] === 0 && shifts[2][1] === 0, '먼 핀이 움직였다');
  return `3px → ${gap.toFixed(1)}px · 먼 핀 그대로`;
});

// ⑤ 홈 카드 초대 버튼
check('⑤ 홈 카드 초대 버튼은 카드 버튼의 형제(중첩 아님) · 32px', () => {
  const home = read('src/components/HomeScreen.tsx');
  const quick = home.split('data-testid="plan-share-quick"');
  ok(quick.length === 3, `초대 버튼 ${quick.length - 1}곳(히어로+카드 = 2곳이어야)`);
  /* 각 버튼은 `</button>` 뒤, wrapper div 안에 있어야 한다 — button 안에 button 을 넣으면 React 가 경고한다. */
  const wrappers = home.match(/<div className="relative">/g) ?? [];
  ok(wrappers.length >= 2, `relative 상자 ${wrappers.length}곳`);
  const nested = /<button[^>]*>[\s\S]{0,4000}?data-testid="plan-share-quick"/.test(home)
    && home.indexOf('data-testid="plan-share-quick"') < home.indexOf('</button>');
  ok(!nested, '초대 버튼이 카드 버튼 안에 중첩돼 있다');
  /* v23.84 ② — 목록 카드도 히어로와 같은 '일행 초대' 라벨 알약(INVITE_PILL_CLASS · min-h-[32px]). */
  ok(/INVITE_PILL_CLASS/.test(home.split('data-testid="plan-share-quick"')[1]?.slice(0, 200) ?? '') && /min-h-\[32px\]/.test(home), '32px(min-h-[32px]) 알약 아님');
  ok(/aria-label=\{tr\(`\$\{plan\.title\} 일행 초대`/.test(home) || home.includes('일행 초대'), 'aria-label 없음');
  const app = read('src/App.tsx');
  ok(app.includes('initialShare={sharePlanId === route.id}'), 'App → PlanScreen initialShare 배선 없음');
  return '히어로·카드 각 1곳 · 형제 버튼 · 32px · initialShare 배선';
});

// ⑥ 약속 라이브 압축
check('⑥ 약속 라이브 — 내 상태 칩은 1~6명 화면에서 멤버 줄 안, 단체만 별도 줄', () => {
  const live = read('src/components/plan/LiveBar.tsx');
  ok(live.includes('{isGroup && ('), '별도 내 상태 줄이 isGroup 조건이 아니다');
  const guests = live.split('data-testid="live-guests"')[1] ?? '';
  ok(guests.slice(0, 3000).includes('data-testid="live-self-chip"'), '멤버 줄에 내 상태 칩이 없다');
  ok(!guests.slice(0, 3000).includes('LIVE_STATES.join'), '중복 상태 안내 문장이 남아 있다');
  return '내 상태 칩 = 멤버 줄 · 단체만 별도 줄 · 중복 안내 제거';
});

// ⑦ 공유 시트 내보내기 버튼
check('⑦ 공유 시트 멤버 내보내기 터치 타깃 32px', () => {
  const plan = read('src/components/plan/PlanScreen.tsx');
  const btn = plan.split('data-testid="share-remove-member"')[0].split('<button').pop() ?? '';
  ok(btn.includes('min-h-[32px]'), `버튼 클래스: ${btn.slice(-140)}`);
  return 'min-h-[32px]';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.41 단위 ${results.length - failed.length}/${results.length} 통과 ====`);
if (failed.length > 0) process.exitCode = 1;
