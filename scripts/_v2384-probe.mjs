import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
const extra = [sysroot, ...deps].filter((d) => existsSync(d));
process.env.LD_LIBRARY_PATH = [...extra, process.env.LD_LIBRARY_PATH ?? ''].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch {} });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(800);

const home = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('[data-testid="plan-share-quick"]')];
  const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
  const out = cards.map((c) => {
    const wrap = c.parentElement;
    const btn = wrap?.querySelector('[data-testid="plan-share-quick"]');
    const meta = c.querySelector('.mt-2.flex.flex-wrap');
    const mr = meta?.getBoundingClientRect(); const br = btn?.getBoundingClientRect();
    const leaves = meta ? [...meta.querySelectorAll('*')].filter(e=>e.children.length===0 && (e.innerText||'').trim()) : [];
    const hit = leaves.filter(e => { const r = e.getBoundingClientRect(); return br && r.right > br.left + 1 && r.bottom > br.top + 1 && r.top < br.bottom; }).map(e=>(e.innerText||'').trim());
    return { title: (c.querySelector('h3')?.innerText||'').replace(/\n/g,' '), h: Math.round(c.getBoundingClientRect().height), metaLines: meta ? Math.round(mr.height) : null, btn: btn ? { l: Math.round(br.left), w: Math.round(br.width), h: Math.round(br.height) } : null, overlap: hit };
  });
  return { nBtns: btns.length, cards: out, scrollW: document.documentElement.scrollWidth };
});
console.log('HOME360', JSON.stringify(home));

await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
const me = await p.evaluate(() => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const range = document.createRange(); range.selectNodeContents(el); const tops = new Set([...range.getClientRects()].filter((x)=>x.height>4).map((x)=>Math.round(x.top))); return { w: Math.round(r.width), h: Math.round(r.height), lines: tops.size, fs: parseFloat(cs.fontSize), overflowX: el.scrollWidth > el.clientWidth + 1, scrollH: el.scrollHeight, clientH: el.clientHeight }; };
  return { card: box('[data-testid="me-backup-card"]'), exp: box('[data-testid="me-backup-export"]'), res: box('[data-testid="me-restore-file"]'), demoNote: box('[data-testid="me-demo-note"]') };
});
console.log('ME360', JSON.stringify(me));
await browser.close();
if (server) await server.close();
