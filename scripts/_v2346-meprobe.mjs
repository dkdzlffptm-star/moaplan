/** v23.46 마이 › 게스트 배너 레이아웃 실측(임시). */
import { preview } from 'vite';
import { chromium } from 'playwright';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4175, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan.profile.skip', '1');
  localStorage.setItem('moaplan.guide.v1', '');
  localStorage.setItem('moaplan:tour:optout', '1');
});
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => {});
  await p.waitForTimeout(1400);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click().catch(() => {});
  await p.waitForTimeout(2200);
}
await p.goto('http://127.0.0.1:4175/#/me', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1400);
const out = await p.evaluate(() => {
  const banner = document.querySelector('[data-testid="guest-save-warning"]');
  const note = document.querySelector('[data-testid="guest-link-demo-note"]');
  const r = (el) => (el ? { top: Math.round(el.getBoundingClientRect().top), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null);
  const cs = note ? getComputedStyle(note) : null;
  return {
    scrollY: Math.round(window.scrollY),
    banner: r(banner),
    note: r(note),
    noteText: note?.textContent,
    noteLH: cs?.lineHeight,
    noteFont: cs?.fontSize,
    body: (banner?.innerText || '').replace(/\s+/g, ' '),
  };
});
console.log(JSON.stringify(out, null, 1));
await p.screenshot({ path: 'qa-results/v2346/probe-mypage-top.png' });
await browser.close();
await server.close();
