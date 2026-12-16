import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan.profile.skip', '1');
  localStorage.setItem('moaplan.guide.v1', '');
  localStorage.setItem('moaplan:tour:optout', '1');
});
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click().catch(() => undefined);
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(() => undefined);
await p.waitForTimeout(1000);
const info = await p.evaluate(() => {
  const tabs = [...document.querySelectorAll('[data-testid="plan-subtab-timeline"]')].map((el) => {
    const b = el.getBoundingClientRect();
    return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), navCls: el.closest('nav')?.className.slice(0, 50) ?? null };
  });
  const navs = [...document.querySelectorAll('nav')].map((n) => {
    const b = n.getBoundingClientRect();
    return { cls: n.className.slice(0, 40), top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), kids: n.children.length, text: (n.innerText ?? '').replace(/\n/g, '|').slice(0, 50) };
  });
  return { tabs, navs, innerH: window.innerHeight, visualViewport: window.visualViewport?.height };
});
console.log(JSON.stringify(info, null, 1));
await p.screenshot({ path: 'qa-results/v2347/sweep/03b-plan-nav.png' });
await browser.close();
await server?.close();
