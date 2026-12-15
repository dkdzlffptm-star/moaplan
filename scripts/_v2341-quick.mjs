/** v23.41 빠른 계측 — 홈 카드의 초대 버튼이 카드 안에 놓이는지(상자 vs 카드 vs 버튼 rect). */
import { preview } from 'vite';
import { chromium } from 'playwright';
process.env.LD_LIBRARY_PATH = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH ?? '');
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
const enter = p.getByRole('button', { name: /둘러보기/ }).first();
if (await enter.count()) { await enter.click(); await p.waitForTimeout(2000); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2500); }
console.log(JSON.stringify(await p.evaluate(() => {
  const out = [];
  document.querySelectorAll('[data-testid="plan-share-quick"]').forEach((b) => {
    const wrapEl = b.parentElement;
    const cardEl = wrapEl.querySelector('button');
    const w = wrapEl.getBoundingClientRect();
    const c = cardEl.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    const cs = getComputedStyle(cardEl);
    const ws = getComputedStyle(wrapEl);
    out.push({
      wrap: { y: Math.round(w.y), h: Math.round(w.height), display: ws.display },
      card: { y: Math.round(c.y), h: Math.round(c.height), display: cs.display, mb: cs.marginBottom, pb: cs.paddingBottom },
      btn: { y: Math.round(br.y), h: Math.round(br.height), bottom: Math.round(844 - br.bottom) },
      overflow: Math.round((c.bottom - b.getBoundingClientRect().bottom) * 10) / 10,
    });
  });
  return out;
}), null, 1));
await browser.close();
await server.close();
