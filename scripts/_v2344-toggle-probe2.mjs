import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT = '/workspace/work/moaplan';
const BASE = 'http://127.0.0.1:4174';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
await p.waitForTimeout(900);
const out = await p.evaluate(() => {
  const t = document.querySelector('[data-testid="timeline-budget-toggle"]');
  const r = t.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const hit = document.elementFromPoint(cx, cy);
  const chain = [];
  let el = hit;
  for (let i = 0; i < 6 && el; i += 1) {
    chain.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 90), z: getComputedStyle(el).zIndex, pos: getComputedStyle(el).position });
    el = el.parentElement;
  }
  const stack = document.elementsFromPoint(cx, cy).slice(0, 6).map((x) => ({ tag: x.tagName, id: x.getAttribute('data-testid'), cls: (x.className || '').toString().slice(0, 60) }));
  return { rect: r.toJSON(), cx, cy, hit: hit?.outerHTML?.slice(0, 160), chain, stack };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
await new Promise((r) => server.httpServer.close(r));
