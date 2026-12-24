import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter(existsSync);
  process.env.LD_LIBRARY_PATH = [...extra, String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
}
const OUT = 'qa-results/v23118-probe'; mkdirSync(OUT, { recursive: true });
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const url = 'http://127.0.0.1:4173';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 300)));
p.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE-ERR', m.text().slice(0, 200)); });
await p.goto(`${url}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
console.log('URL0', p.url(), (await p.evaluate(() => document.body.innerText.slice(0, 200))).replace(/\n/g, ' | '));
await p.screenshot({ path: `${OUT}/step0.png` });
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
console.log('enter count', await enter.count());
if (await enter.count()) { await enter.click().catch((e) => console.log('clickerr', e.message)); await p.waitForTimeout(1800); }
console.log('URL1', p.url(), (await p.evaluate(() => document.body.innerText.slice(0, 300))).replace(/\n/g, ' | '));
await p.screenshot({ path: `${OUT}/step1.png` });
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }
console.log('URL2', p.url(), (await p.evaluate(() => document.body.innerText.slice(0, 300))).replace(/\n/g, ' | '));
await p.screenshot({ path: `${OUT}/step2.png` });
await browser.close(); await server.close().catch(() => {});
