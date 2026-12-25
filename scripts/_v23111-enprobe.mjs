import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT = process.cwd();
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await p.waitForTimeout(500);
const m = await p.evaluate(() => {
  const res = {};
  for (const [name, text] of [
    ['a', 'Showing the basic map · switches automatically once connected'],
    ['b', 'Showing the basic map · switches automatically once connected shown'],
    ['c', 'Google Maps not loading — showing basic map'],
    ['d', 'Showing the basic map · switches automatically once connected'],
    ['e', 'Showing the basic map · switches automatically once connected shown'],
  ]) {
    const d = document.createElement('div');
    d.className = 'flex items-center gap-1 px-2.5 text-[13px] font-semibold leading-[18px]';
    d.style.cssText = 'width:326px;position:absolute;visibility:hidden;';
    const s = document.createElement('span'); s.className = 'min-w-0 truncate';
    s.textContent = text;
    d.appendChild(s); document.body.appendChild(d);
    res[name] = { sw: s.scrollWidth, cw: s.clientWidth };
    d.remove();
  }
  return res;
});
console.log(JSON.stringify(m));
await browser.close(); await server.close();
