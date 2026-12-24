import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
const extra = [sysroot, ...deps].filter((d) => existsSync(d));
const cur = String(process.env.LD_LIBRARY_PATH ?? '');
const add = extra.filter((d) => !cur.includes(d));
if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch { /* ignore */ } });
const p = await ctx.newPage();
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const r1 = await p.evaluate(() => ({ dlg: Boolean(document.querySelector('[role="dialog"]')), ex: Boolean(document.querySelector('[data-testid="pro-pass-example"]')), exText: document.querySelector('[data-testid="pro-pass-example"]')?.innerText?.slice(0, 40) }));
  console.log('after open 390', JSON.stringify(r1));
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
  await p.waitForTimeout(300);
  const r2 = await p.evaluate(() => ({ open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open, ex: Boolean(document.querySelector('[data-testid="pro-pass-example"]')), scrollTop: document.querySelector('[role="dialog"]')?.scrollTop }));
  console.log('360 bottom', JSON.stringify(r2));
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(400);
  const r3 = await p.evaluate(() => ({ open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open, dlg: Boolean(document.querySelector('[role="dialog"]')), ex: Boolean(document.querySelector('[data-testid="pro-pass-example"]')), all: [...document.querySelectorAll('[data-testid^="pro-"]')].map((e) => e.getAttribute('data-testid')).slice(0, 30), scrollTop: document.querySelector('[role="dialog"]')?.scrollTop }));
  console.log('after close 360', JSON.stringify(r3));
} finally {
  await browser.close().catch(() => undefined);
}
