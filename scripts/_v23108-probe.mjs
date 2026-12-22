/** v23.109 사전 실측 — 지도 하단 안내(map-note) 요소별 폭·높이를 390/360 에서 잰다. (demo, google 차단) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
{
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1500);
  await p.getByTestId('home-hero').first().click().catch(() => undefined);
  await p.waitForTimeout(2400);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const out = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) };
      };
      const textW = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const sp = el.querySelector('span.truncate'); const fn = document.createElement('span'); fn.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;font:'+getComputedStyle(el).font; fn.textContent=(el.innerText||'').split('\n')[0]; document.body.appendChild(fn); const w=Math.round(fn.getBoundingClientRect().width); fn.remove(); return { truncW: sp?Math.round(sp.getBoundingClientRect().width):null, scrollW: el.scrollWidth, clientW: el.clientWidth, chipW: Math.round(el.getBoundingClientRect().width) }; };
      return {
        twNotice: textW('map-route-fallback-notice'), twToggle: textW('map-meta-toggle'), twBadge: textW('map-source-badge'), twDetail: textW('map-note-detail'),
        note: one('map-note'), block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), link: one('map-google-route'),
        head: one('map-meta-head'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
        foot: one('map-note-footnotes'), detail: one('map-note-detail'), ext: one('map-external-directions'), limit: one('map-transit-limit'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log(`\n== ${w} ==`);
    for (const [k, v] of Object.entries(out)) { if (v && typeof v === 'object') { if ('rangeW' in v) console.log(`${k.padEnd(8)} rangeW=${v.rangeW} scrollW=${v.scrollW} clientW=${v.clientW}`); else console.log(`${k.padEnd(7)} x${v.l}~${v.r} (w${v.w}) y${v.t}~${v.b} (h${v.h}) fs${v.fs} "${String(v.text).slice(0, 28)}"`); } }
    await p.screenshot({ path: `qa-results/_v23108_probe_${w}.png` });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const o2 = await p.evaluate(() => { const el=document.querySelector('[data-testid="map-note"]'); const b=document.querySelector('[data-testid="map-meta-body"]'); const t=document.querySelector('[data-testid="map-meta-toggle"]'); const seg=document.querySelector('[data-testid="route-map-seg"]'); const nav=document.querySelector('nav.fixed'); return { noteH: Math.round(el.getBoundingClientRect().height), bodyH: b?Math.round(b.getBoundingClientRect().height):null, toggle: t?.innerText, segBottom: seg?Math.round(seg.getBoundingClientRect().bottom):null, navTop: nav?Math.round(nav.getBoundingClientRect().top):null }; });
    console.log('  expanded:', JSON.stringify(o2));
    await p.screenshot({ path: `qa-results/_v23108_probe_open_${w}.png` });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(300);
  }
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
