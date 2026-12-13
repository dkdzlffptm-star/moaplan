/**
 * v23.30 — 2026-12-13 20:00 회차 UX 수정 검증(390×844, 데모 빌드).
 *
 *   ① 지출 카드가 '작성 시점 환율(¥100 = 940원)'을 적고, 지금 환율과 2% 이상 다를 때만 '지금 ¥100 = 822원'을 붙인다
 *   ② 사진 라이트박스: 손가락 스와이프로 이전/다음, 스와이프 직후 탭은 닫기 아님, 힌트 문구
 *   ③ 구간 거리: '직선 약 450m · 도심 도보 약 7~8분'
 *   ④ 안전 영역: 푸터 없는 시트의 하단 여백(env) · 라이트박스 푸터 12px + inset
 *   npm run build:demo && node scripts/v2330-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2330', 'local');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4180').replace(/\/$/, '');
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4180, strictPort: true }, logLevel: 'warn' });
}

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    // 상단 환율 칩과 같은 상황(¥100 = 822원)을 만든다 — 시드 지출은 9.40원으로 기록돼 있다.
    localStorage.setItem('moaplan:fx:manual:v1', JSON.stringify({ 'plan_osaka:JPY': { currency: 'JPY', rate: 8.22, setAt: '2026-12-13' } }));
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => {
  if (!/IntersectionObserver/.test(String(e))) errors.push(String(e).slice(0, 160));
});
page.on('console', (m) => {
  // Google Maps 데모 키는 localhost 리퍼러가 막혀 있다(외부 요인, 지도는 기본 지도로 폴백) — 앱 오류가 아니다.
  if (m.type() === 'error' && !/Failed to load resource|favicon|net::ERR|RefererNotAllowedMapError|Google Maps JavaScript API error/.test(m.text())) {
    errors.push(m.text().slice(0, 160));
  }
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(200);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};
/** 사진이 아닌 스테이지 여백(위쪽 모서리)을 누른다 — 배경 탭 닫기 검사용. */
const clickBackdrop = async () => {
  const point = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="photo-lightbox-stage"]');
    if (!stage) return null;
    const r = stage.getBoundingClientRect();
    return { x: r.left + 6, y: r.top + 10 };
  });
  if (!point) throw new Error('stage 없음');
  await page.mouse.click(point.x, point.y);
};

/** 라이트박스 스테이지에 손가락 스와이프를 흉내 낸다 — 실제 dispatchTouchEvent 와 같은 이벤트 순서. */
const swipe = async (fromX, toX, followUpClick = false) => {
  await page.evaluate(
    ({ fromX, toX, followUpClick }) => {
      const stage = document.querySelector('[data-testid="photo-lightbox-stage"]');
      if (!stage) throw new Error('stage 없음');
      const rect = stage.getBoundingClientRect();
      const y = rect.top + rect.height / 2;
      const touch = (x) => new Touch({ identifier: 1, target: stage, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y });
      stage.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [touch(fromX)], targetTouches: [touch(fromX)], changedTouches: [touch(fromX)] }));
      stage.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [touch(toX)] }));
      /* 일부 브라우저는 touchend 뒤에 click 을 보낸다 — 450ms 가드가 이것을 삼키는지 같은 순간에 재현. */
      if (followUpClick) stage.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    },
    { fromX, toX, followUpClick },
  );
  await wait(220);
};

try {
  // ── 타임라인: 도심 도보 범위 표기 ─────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(900);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(2400);
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(1200);
  const walkTexts = await page.evaluate(() =>
    [...document.querySelectorAll('span, p')].map((el) => el.textContent ?? '').filter((t) => /도심 도보/.test(t)),
  );
  const walkSample = (walkTexts[0] ?? '').replace(/\s+/g, ' ').trim();
  record('③ 구간 거리 — 도심 도보 범위', walkTexts.length > 0 && /직선 약 .* · 도심 도보 약 \d+~\d+분/.test(walkSample), walkSample || '없음');
  if (walkSample) {
    await page.getByText(walkSample, { exact: false }).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(400);
  }
  await shot('v2330_01_timeline_walk');

  // ── 지출 카드: 환율 스냅샷 ──────────────────────────────────
  await page.getByTestId('plan-subtab-split').click();
  await wait(900);
  const fx = await page.getByTestId('expense-fx').evaluateAll((els) => els.map((el) => el.innerText.replace(/\n/g, ' ').trim()));
  const seedFx = fx.find((t) => t.includes('¥100 = 940원')) ?? fx[0] ?? '';
  const nowFx = await page.getByTestId('expense-fx-now').evaluateAll((els) => els.map((el) => el.innerText.replace(/\n/g, ' ').trim()));
  record('① 지출 카드 — 작성 시점 환율', /작성 시점 환율 ¥100 = 940원/.test(seedFx), seedFx || '없음');
  const seedTitle = await page.getByText('구로몬 시장 간식 (¥8,000)').count();
  record('① 현지 금액은 제목에 한 번만', seedTitle === 1, `제목 일치 ${seedTitle}`);
  record('① 지출 카드 — 지금 환율 병기(2% 이상)', nowFx.some((t) => /지금 ¥100 = 822원/.test(t) && /기록한 날 환율로 계산/.test(t)), nowFx[0] ?? '없음');
  await page.getByTestId('expense-fx').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await wait(400);
  await shot('v2330_02_split_fx');

  // ── 라이트박스: 스와이프 ────────────────────────────────────
  await page.getByTestId('plan-subtab-timeline').click();
  await wait(500);
  await page.getByTestId('plan-tools').click();
  await wait(600);
  await page.getByTestId('more-photo-archive').click();
  await wait(700);
  await page.getByTestId('photo-archive-open').first().click();
  await wait(700);
  const total = Number((await page.getByTestId('photo-lightbox-count').innerText()).split('/')[1]?.trim() ?? 0);
  const hint = await page.getByTestId('photo-lightbox-hint').count();
  record('② 라이트박스 열림·힌트', total > 1 && hint === 1, `${total}장 · 힌트 ${hint}`);
  await shot('v2330_03_lightbox_open');

  await swipe(320, 110, true); // 왼쪽으로 밀기 → 다음 사진 + 뒤따르는 click
  const afterLeft = await page.getByTestId('photo-lightbox-count').innerText();
  const stillOpen = await page.getByTestId('photo-lightbox').count();
  record('② 왼쪽 스와이프 → 다음 사진', /^2 \//.test(afterLeft.trim()), afterLeft.trim());
  record('② 스와이프 직후 click 은 닫기 아님', stillOpen === 1, `lightbox ${stillOpen}`);
  await shot('v2330_04_lightbox_swipe');

  await wait(600);
  await clickBackdrop();
  await wait(400);
  const closed = await page.getByTestId('photo-lightbox').count();
  record('② 잠시 뒤 배경 탭은 닫기', closed === 0, `lightbox ${closed}`);

  // 오른쪽 스와이프는 이전 사진(첫 장에서 감싸 마지막)
  await page.getByTestId('photo-archive-open').first().click();
  await wait(600);
  await swipe(110, 320);
  const afterRight = await page.getByTestId('photo-lightbox-count').innerText();
  record('② 오른쪽 스와이프 → 이전(감싸기)', new RegExp(`^${total} / ${total}`).test(afterRight.trim()), afterRight.trim());

  // 안전 영역 — 라이트박스 푸터
  const footerPad = await page.evaluate(() => {
    const p = document.querySelector('[data-testid="photo-lightbox-caption"]')?.parentElement;
    if (!p) return null;
    const cs = getComputedStyle(p);
    return { pb: cs.paddingBottom, cls: p.className };
  });
  record('④ 라이트박스 푸터 inset', Boolean(footerPad && footerPad.cls.includes('env(safe-area-inset-bottom') && parseFloat(footerPad.pb) >= 12), JSON.stringify(footerPad));
  await page.getByTestId('photo-lightbox-close').click();
  await wait(400);
  await page.keyboard.press('Escape');
  await wait(400);

  // 안전 영역 — 푸터 없는 시트(지난 사진) 콘텐츠 하단
  await page.getByTestId('plan-tools').click();
  await wait(500);
  await page.getByTestId('more-photo-archive').click();
  await wait(600);
  const sheetPad = await page.evaluate(() => {
    const grid = document.querySelector('[data-testid="photo-archive-grid"]');
    const scroller = grid?.parentElement;
    if (!scroller) return null;
    const cs = getComputedStyle(scroller);
    return { pb: cs.paddingBottom, cls: scroller.className };
  });
  record('④ 푸터 없는 시트 하단 inset', Boolean(sheetPad && sheetPad.cls.includes('env(safe-area-inset-bottom') && parseFloat(sheetPad.pb) >= 20), JSON.stringify(sheetPad));
  await shot('v2330_05_sheet_safe');

  record('페이지 오류 없음', errors.length === 0, errors.join(' | ').slice(0, 240));
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 300));
} finally {
  const passed = results.filter((r) => r.ok).length;
  writeFileSync(path.join(OUT, 'v2330-local.json'), JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), passed, failed: results.length - passed, results }, null, 1));
  console.log(`\n==== ${passed}/${results.length} 통과 ====`);
  await browser.close();
  if (server) await server.close();
  if (passed !== results.length) process.exit(1);
}
