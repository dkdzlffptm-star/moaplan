import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout','1'); localStorage.setItem('moaplan.lang.v1','ko'); localStorage.setItem('moaplan.profile.skip','1'); } catch {} });
const page = await ctx.newPage();
const reqfail = [];
page.on('requestfailed', (r) => { if (/tile|osm|arcgis|er-api|kakao|google/.test(r.url())) reqfail.push(`${r.failure()?.errorText} ${r.url().slice(0,80)}`); });
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(900);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(()=>{});
await page.waitForTimeout(1500);
await page.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const info = await page.evaluate(() => {
  const map = document.querySelector('[data-map-provider]');
  const notice = document.querySelector('[data-testid="map-offline-notice"]');
  const tileNotice = [...document.querySelectorAll('[data-map-provider] div')].map((d)=>d.innerText?.trim()).filter(Boolean).slice(0,4);
  return {
    tiles: map?.getAttribute('data-map-tiles'),
    rect: map ? (({x,y,width,height}) => ({x:Math.round(x),y:Math.round(y),w:Math.round(width),h:Math.round(height)}))(map.getBoundingClientRect()) : null,
    notice: notice?.innerText ?? null,
    texts: tileNotice,
    leafletTiles: document.querySelectorAll('img.leaflet-tile').length,
    loadedTiles: [...document.querySelectorAll('img.leaflet-tile')].filter((i)=>i.complete && i.naturalWidth>0).length,
    online: navigator.onLine,
  };
});
console.log(JSON.stringify(info, null, 1));
console.log('reqfail', reqfail.slice(0,6));
await page.screenshot({ path: 'qa-results/v2332/ux/probe-stash-map.png' });
await browser.close();
if (server) await server.close();
