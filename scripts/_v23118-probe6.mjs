import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const url = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
await p.goto(`${url}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1300);
const r = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="home-purpose"]');
  if (!el) return null;
  const cs = getComputedStyle(el);
  const chain = []; let n = el; while (n && chain.length < 6) { const c = getComputedStyle(n); const r = n.getBoundingClientRect(); chain.push({ tag: n.tagName, cls: String(n.className).slice(0, 80), h: Math.round(r.height), disp: c.display, fs: c.fontSize, lh: c.lineHeight, ov: c.overflow, hgt: c.height, cont: c.contain, cv: c.contentVisibility }); n = n.parentElement; }
  return { text: el.innerText, textContent: el.textContent, rect: el.getBoundingClientRect().toJSON(), display: cs.display, fs: cs.fontSize, lh: cs.lineHeight, hgt: cs.height, pad: cs.padding, mar: cs.margin, chain, fonts: document.fonts.status, html: el.outerHTML.slice(0, 300) };
});
console.log(JSON.stringify(r, null, 1));
await p.screenshot({ path: 'qa-results/v23118-probe/home-purpose.png' });
await browser.close(); await server.close().catch(() => {});
