import { preview } from 'vite';
import { chromium } from 'playwright';
process.env.LD_LIBRARY_PATH = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu', process.env.LD_LIBRARY_PATH ?? ''].filter(Boolean).join(':');
process.env.PLAYWRIGHT_BROWSERS_PATH = '/workspace/.cache/ms-playwright';
const ROOT = '/workspace/work/moaplan';
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const ctxOpts = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' };
const init = () => { try { localStorage.setItem('moaplan:tour:optout','1'); localStorage.setItem('moaplan.profile.skip','1'); localStorage.setItem('moaplan.guestSaveNudge.v1','done'); } catch {} };
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const c = await b.newContext(ctxOpts);
await c.addInitScript(init);
const p = await c.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
await p.getByText('AI 10초 코스').first().waitFor({ timeout: 10000 });
await p.waitForTimeout(500);
await p.goto(`${BASE}/#/s/osaka-2n3d`, { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(3500);
const measure = async (label) => {
  const m = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height) }; };
    const attr = document.querySelector('.leaflet-control-attribution');
    const bar = document.querySelector('div.fixed.inset-x-0.bottom-0');
    const cta = document.querySelector('[data-testid="share-accept-cta"]') || [...document.querySelectorAll('button')].find(x => /닉네임으로 바로 참여|시작하기/.test(x.innerText||''));
    const map = document.querySelector('[data-testid="share-route-map"]');
    const main = document.querySelector('main');
    const leaf = document.querySelector('.leaflet-container');
    return {
      scrollY: Math.round(window.scrollY), vh: window.innerHeight, docH: document.documentElement.scrollHeight,
      attr: r(attr), attrText: attr ? (attr.innerText||'').replace(/\s+/g,' ').trim().slice(0,60) : null,
      bar: r(bar), cta: r(cta), ctaText: cta ? (cta.innerText||'').trim() : null,
      map: r(map), leaf: r(leaf),
      mainPb: main ? getComputedStyle(main).paddingBottom : null,
      gm: !!document.querySelector('.gm-style'), leaflet: !!leaf,
    };
  });
  console.log(label, JSON.stringify(m));
  return m;
};
await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
await measure('TOP');
await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(600);
await measure('BOTTOM');
// scroll so that map bottom aligns viewport bottom
await p.evaluate(() => { const map = document.querySelector('[data-testid="share-route-map"]'); if (map) { const y = window.scrollY + map.getBoundingClientRect().bottom - window.innerHeight; window.scrollTo(0, y); } }); await p.waitForTimeout(500);
await measure('MAPBOTTOM');
await p.screenshot({ path: 'qa-results/v23187-probe-share-bottom.png' });
await b.close();
if (server) await server.close().catch(()=>{});
