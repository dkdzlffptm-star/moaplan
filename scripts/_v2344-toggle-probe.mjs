import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT = '/workspace/work/moaplan';
const BASE = 'http://127.0.0.1:4174';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', '');
  } catch {}
});
const p = await ctx.newPage();
await p.goto(BASE + '/', { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const e = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await e.count()) {
  await e.click();
  await p.waitForTimeout(1300);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click();
  await p.waitForTimeout(2200);
}
await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
await p.getByText('Day 1').first().waitFor({ timeout: 12000 });
await p.waitForTimeout(800);
const out = await p.evaluate(() => {
  const all = [...document.querySelectorAll('[data-testid*="budget"]')].map((el) => ({
    id: el.getAttribute('data-testid'),
    tag: el.tagName,
    w: el.getBoundingClientRect().width,
    h: el.getBoundingClientRect().height,
  }));
  const html = document.querySelector('[data-testid="timeline-summary"]')?.outerHTML?.slice(0, 2000);
  return { all, html };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
await new Promise((r) => server.httpServer.close(r));
