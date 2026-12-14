/**
 * v23.39 썸네일 줌 비교 — 같은 장소를 z14/15/16/17 미니맵으로 그려 48px 썸네일 품질을 눈으로 비교한다.
 *   node scripts/_v2339-thumb-zoom.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2339', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 420, height: 320 }, deviceScaleFactor: 3 });
const places = [
  { name: '도톤보리 교', lat: 34.6687, lng: 135.5013 },
  { name: '난바 호텔', lat: 34.6659, lng: 135.5012 },
  { name: '성수동 카페', lat: 37.5445, lng: 127.0557 },
];
const zooms = [13, 14, 15, 16, 17];
const grid = places.map((p) => `<div style="display:flex;gap:8px;align-items:center;margin:6px 0">
  <b style="width:90px;font:12px sans-serif">${p.name}</b>
  ${zooms.map((z) => `<figure style="margin:0;text-align:center">
    <div data-thumb="${p.name}-z${z}" style="width:48px;height:48px;border-radius:10px;border:1px solid #ddd;overflow:hidden"></div>
    <figcaption style="font:9px sans-serif">z${z}</figcaption>
  </figure>`).join('')}
</div>`).join('');
await page.setContent(`<body style="margin:8px;background:#fff">${grid}</body>`);
// 같은 계산식으로 타일 배경을 직접 깐다(앱과 동일 식: 256px 타일 크롭)
await page.evaluate(({ places, zooms }) => {
  for (const p of places) {
    for (const z of zooms) {
      const el = document.querySelector(`[data-thumb="${p.name}-z${z}"]`);
      const size = 48;
      const tileCount = Math.pow(2, z);
      const latRad = (p.lat * Math.PI) / 180;
      const xFloat = ((p.lng + 180) / 360) * tileCount;
      const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * tileCount;
      const xTile = Math.floor(xFloat);
      const yTile = Math.floor(yFloat);
      const offX = Math.round(size / 2 - (xFloat - xTile) * 256);
      const offY = Math.round(size / 2 - (yFloat - yTile) * 256);
      el.style.backgroundImage = `url("https://tile.openstreetmap.org/${z}/${xTile}/${yTile}.png")`;
      el.style.backgroundSize = '256px 256px';
      el.style.backgroundPosition = `${offX}px ${offY}px`;
      el.style.backgroundColor = '#eef1f5';
      el.style.position = 'relative';
      el.insertAdjacentHTML('beforeend', '<span style="position:absolute;left:50%;top:50%;width:10px;height:10px;transform:translate(-50%,-50%);border-radius:50%;border:2px solid #fff;background:#2563eb"></span>');
    }
  }
}, { places, zooms });
await page.waitForTimeout(5000);
await page.screenshot({ path: path.join(OUT, 'thumb-zoom-compare.png') });
const cls = await page.evaluate(() => [...document.querySelectorAll('[data-thumb]')].map((el) => ({ id: el.dataset.thumb, bg: getComputedStyle(el).backgroundImage.slice(0, 90) })));
writeFileSync(path.join(OUT, 'thumb-zoom.json'), JSON.stringify(cls, null, 1));
console.log('saved', path.join(OUT, 'thumb-zoom-compare.png'));
await browser.close();
await server.close();
