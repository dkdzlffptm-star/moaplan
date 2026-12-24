import { preview } from 'vite';
import { chromium } from 'playwright';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4188, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
const p = await ctx.newPage();
p.on('response', (r) => { if (/woff/.test(r.url())) console.log('RES', r.status(), r.headers()['content-type'], r.headers()['content-length'], r.headers()['content-encoding'], r.headers()['accept-ranges']); });
await p.goto('http://127.0.0.1:4188/', { waitUntil: 'networkidle' });
await p.waitForTimeout(3000);
console.log(await p.evaluate(async () => {
  const r = await fetch('/fonts/PretendardVariable.woff2');
  const b = await r.arrayBuffer();
  return { byteLen: b.byteLength, check400: document.fonts.check('400 12px Pretendard'), faces: [...document.fonts].map((f) => f.family + ':' + f.status) };
}));
await browser.close();
await server.close().catch(() => undefined);
