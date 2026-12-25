import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await browser.newPage();
await p.goto(BASE, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const out = await p.evaluate(() => {
  const ff = getComputedStyle(document.body).fontFamily;
  const c = document.createElement('canvas').getContext('2d');
  c.font = `600 13px ${ff}`;
  const arr = [
    'Showing the basic map · switches automatically once connected',
    'Basic map (OSM) · Google Maps auto when back',
    'Basic map (OSM) · auto-switch when Google Maps returns',
    'Google Maps off — basic map (OSM) · auto when back',
    'Google Maps unavailable — basic (OSM) · auto when back',
    'Showing the basic map · switches automatically once connected',
    'Showing the basic map · switches automatically once connected · auto switch',
    '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요',
    '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요',
  ];
  return arr.map((t) => ({ t, w: +c.measureText(t).width.toFixed(1), n: t.length }));
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
if (server) await server.close();
