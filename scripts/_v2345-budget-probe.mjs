import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => { localStorage.setItem('moaplan.profile.skip', '1'); localStorage.setItem('moaplan.guide.v1', ''); localStorage.setItem('moaplan:tour:optout', '1'); });
const p = await ctx.newPage();
await p.goto(BASE + '/', { waitUntil: 'networkidle' });
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click(); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2400); }
for (const name of [/성수동/, /오사카/]) {
  await p.goto(BASE + '/#/', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1000);
  const btn = p.getByRole('button', { name }).first();
  if (!(await btn.count())) { console.log('no card', name); continue; }
  await btn.click();
  await p.waitForTimeout(1200);
  const r = await p.evaluate(() => ({
    title: document.querySelector('h1')?.textContent?.trim(),
    estimate: document.querySelector('[data-testid="timeline-estimate"]')?.textContent?.trim(),
    chip: document.querySelector('[data-testid="budget-chip"]')?.textContent?.trim(),
    label: document.querySelector('[data-testid="budget-chip"]')?.getAttribute('aria-label'),
  }));
  console.log(JSON.stringify(r));
}
await b.close();
await server?.close();
