/**
 * v23.36 UX 탐색 3 — 비회원 공유(#/s/...) 열람 (390×844, 데모)
 *   npm run build:demo && node scripts/v2336-walk3.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2336', 'ux');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const notes = [];
const shot = async (name, p = page) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 10; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2500); }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1400);
  await shot('30-share-sheet');
  let link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
  if (!link) link = ((await page.getByText(/\/s\//).first().textContent().catch(() => '')) ?? '').trim();
  notes.push(`링크: ${link}`);
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  if (link) {
    const gctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    const gp = await gctx.newPage();
    const errs = [];
    gp.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
    await gp.goto(link.startsWith('http') ? link : `${BASE}/#/s/${link.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 25000 });
    await gp.waitForTimeout(1800);
    await shot('31-share-public-top', gp);
    const m1 = await gp.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      h: document.body.scrollHeight,
      small: [...document.querySelectorAll('button,[role="button"],a[href]')].map((el) => { const r = el.getBoundingClientRect(); return r.width ? { t: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) } : null; }).filter((x) => x && (x.h < 32 || x.w < 32)).slice(0, 10),
    }));
    notes.push(`공유 화면 넘침 ${m1.overflow} · 높이 ${m1.h} · 작은 타깃 ${JSON.stringify(m1.small)}`);
    await gp.getByTestId('share-route-map').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await gp.waitForTimeout(1100);
    await shot('32-share-public-map', gp);
    await gp.getByRole('button', { name: /일정 보기 시작|내 일정으로|참여/ }).first().click().catch(() => undefined);
    await gp.waitForTimeout(900);
    await shot('33-share-public-cta', gp);
    writeFileSync(path.join(OUT, 'share-public-text.txt'), await gp.evaluate(() => document.body.innerText.slice(0, 1500)));
    notes.push(`공유 화면 pageerrors ${errs.length}`);
    await gctx.close();
  }
} catch (e) {
  notes.push(`FATAL ${String(e).slice(0, 250)}`);
  await shot('99-fatal3').catch(() => undefined);
}
console.log(notes.join('\n'));
writeFileSync(path.join(OUT, 'walk3.json'), JSON.stringify({ at: new Date().toISOString(), notes }, null, 1));
await browser.close();
if (server) await server.close();
