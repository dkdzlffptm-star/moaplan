/**
 * v23.39 프로브 3 — 확대/축소 시 핀 흔들림(지터) 확인 · 일정 화면 끝단 여백 확인.
 *   node scripts/_v2339-probe-zoomjitter.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2339', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const out = { errors: [] };
page.on('pageerror', (e) => out.errors.push(String(e?.message ?? e).slice(0, 200)));
const pins = () => page.evaluate(() => {
  const rows = [...document.querySelectorAll('.mp-pin')].map((p) => { const r = p.getBoundingClientRect(); return { t: (p.textContent ?? '').trim(), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
  let min = null;
  for (let i = 0; i < rows.length; i += 1) for (let j = i + 1; j < rows.length; j += 1) {
    const d = Math.hypot(rows[i].x - rows[j].x, rows[i].y - rows[j].y);
    min = min === null ? d : Math.min(min, d);
  }
  return { rows, min: min === null ? null : Math.round(min) };
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2500); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(2000);
  await page.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(2600);
  out.fit = await pins();
  const plus = page.locator('.leaflet-control-zoom-in').first();
  const minus = page.locator('.leaflet-control-zoom-out').first();
  out.steps = [];
  for (let i = 0; i < 3; i += 1) {
    await plus.click({ force: true }).catch(() => undefined);
    await page.waitForTimeout(1300);
    out.steps.push({ zoomStep: i + 1, ...(await pins()) });
  }
  for (let i = 0; i < 3; i += 1) {
    await minus.click({ force: true }).catch(() => undefined);
    await page.waitForTimeout(1300);
    out.steps.push({ zoomOut: i + 1, ...(await pins()) });
  }
  await page.screenshot({ path: path.join(OUT, '08-routemap-back-to-fit.png') });
  // 확대 → 축소 후 처음 fit 과 비교(핀이 튀지 않고 같은 자리로 돌아오는지)
  const back = await pins();
  out.backMatchesFit = JSON.stringify(back.rows.map((r) => [r.t, r.x, r.y])) === JSON.stringify(out.fit.rows.map((r) => [r.t, r.x, r.y]));

  // 일정 화면 끝단: 마지막 카드가 하단 탭 위에 앉는지
  out.bottom = await page.evaluate(() => {
    const main = document.querySelector('main');
    const nav = document.querySelector('nav');
    if (!main) return null;
    main.scrollTop = main.scrollHeight;
    const cards = [...main.querySelectorAll('.card, [data-testid="timeline-item"]')];
    const last = cards[cards.length - 1];
    const lr = last?.getBoundingClientRect();
    const nr = nav?.getBoundingClientRect();
    return { lastBottom: lr ? Math.round(lr.bottom) : null, navTop: nr ? Math.round(nr.top) : null, scrollH: main.scrollHeight, clientH: main.clientHeight };
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, '09-plan-bottom.png') });
} catch (err) {
  out.fatal = String(err?.message ?? err);
} finally {
  writeFileSync(path.join(OUT, 'zoomjitter.json'), JSON.stringify({ at: new Date().toISOString(), out }, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 5000));
  await browser.close();
  await server.close();
}
