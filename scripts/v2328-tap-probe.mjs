/**
 * v23.28 — 일정 타임라인 터치 타깃 실측(390×844, 데모 빌드).
 *   route-go(구간 길찾기) · day-tab · 지도 핀 번호 크기를 잰다.
 *   node scripts/v2328-tap-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2328', 'tap');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4176').replace(/\/$/, '');
let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4176, strictPort: true }, logLevel: 'warn' });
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
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => {
  if (!/IntersectionObserver/.test(String(e))) errors.push(String(e).slice(0, 160));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(220);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};

const measure = (sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y) };
  }, sel);

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(600);
  const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
  if (await browse.count()) {
    await browse.first().click();
    await wait(2200);
  }
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 12000 });
  await wait(900);

  const dayTab = await measure('[data-testid="day-tab"]');
  record('1 Day 탭 높이 ≥44', Boolean(dayTab && dayTab.h >= 44), JSON.stringify(dayTab));

  const routeGo = await measure('[data-testid="route-go"]');
  record('2 구간 길찾기(route-go) ≥32×32', Boolean(routeGo && routeGo.h >= 32 && routeGo.w >= 32), JSON.stringify(routeGo));

  if (routeGo) {
    // 구간 줄이 겹치지 않는지 — 위 항목 카드와의 간격
    const overlap = await page.evaluate(() => {
      const a = document.querySelector('[data-testid="route-go"]').getBoundingClientRect();
      const prev = document.querySelector('[data-testid="route-go"]')?.parentElement?.getBoundingClientRect();
      return { rowH: prev ? Math.round(prev.height) : null, top: Math.round(a.top) };
    });
    record('3 구간 줄에 32px 링크가 들어감', Boolean(overlap.rowH && overlap.rowH >= 32), JSON.stringify(overlap));
  }
  await shot('01-timeline-route');

  // 거리 표기가 길어져 칩이 줄바꿈되지 않는지(직선 약 450m · 걸어서 약 7분)
  const distChips = await page.evaluate(() =>
    [...document.querySelectorAll('span')]
      .filter((el) => el.children.length === 0 && /직선 약/.test(el.textContent ?? ''))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: (el.textContent ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height), overflow: el.scrollWidth > el.clientWidth + 1 };
      }),
  );
  record(
    '6 거리 표기 칩이 한 줄(넘침·줄바꿈 없음)',
    distChips.length > 0 && distChips.every((c) => c.h <= 26 && !c.overflow),
    JSON.stringify(distChips.slice(0, 4)),
  );

  const pin = await measure('.mp-pin');
  record('4 지도 핀 번호 30×30(지도 관례 유지)', Boolean(pin && pin.w === 30 && pin.h === 30), JSON.stringify(pin));

  // 핀을 눌러 장소 시트가 열리는지(터치 동작)
  if (pin) {
    const pinEl = page.locator('.mp-pin').first();
    await pinEl.click({ force: true });
    await wait(600);
    const opened = await page.evaluate(() => {
      const pop = document.querySelector('.mp-popup');
      return pop ? pop.textContent?.trim().slice(0, 60) : null;
    });
    record('5 핀 탭 → 장소 카드 팝업', Boolean(opened), opened ?? '반응 없음');
    await shot('02-pin-tap');
    await page.keyboard.press('Escape').catch(() => undefined);
  }
} catch (error) {
  record('예외', false, String(error).slice(0, 300));
  await shot('99-error').catch(() => undefined);
}

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 1));
console.log(`\n==== ${results.filter((r) => r.ok).length}/${results.length} 통과 ====`);
await browser.close();
if (server) await server.close();
