import { preview } from 'vite';
import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done','moaplan.toastHint.v1':'2'})) localStorage.setItem(k,v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, r => r.abort());
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(()=>{}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(()=>{}); await p.waitForTimeout(2200); }
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(()=>{});
await p.waitForTimeout(1200);
const card = p.getByRole('button', { name: /성수동/ }).first();
if (await card.count()) { await card.click().catch(()=>{}); await p.waitForTimeout(2400); }
const mapTab2 = p.getByTestId('plan-subtab-map');
if (await mapTab2.count()) { await mapTab2.click().catch(()=>{}); await p.waitForTimeout(1400); }
for (let i=0;i<10;i++){ if (await p.getByTestId('map-note').count()) break; const ob=p.locator('[aria-label="지도 열기"]').first(); if (await ob.count()){ await ob.click().catch(()=>{}); await p.waitForTimeout(800);} await p.evaluate(()=>window.scrollBy(0,320)); await p.waitForTimeout(300);} 
await p.evaluate(()=>document.querySelector('[data-map-scope]')?.scrollIntoView({block:'center'})).catch(()=>{});
await p.waitForTimeout(900);
const dump = async (tag) => {
  const info = await p.evaluate(() => {
    const det=document.querySelector('[data-testid="map-note-detail"]'); const tl=document.querySelector('[data-testid="map-transit-limit"]');
    const fn=document.querySelector('[data-testid="map-note-footnotes"]');
    const st=(el)=>el?{h:Math.round(el.getBoundingClientRect().height), w:Math.round(el.getBoundingClientRect().width), text:(el.innerText||'').slice(0,60), color:getComputedStyle(el).color, disp:getComputedStyle(el).display, op:getComputedStyle(el).opacity, vis:getComputedStyle(el).visibility, html:(el.innerHTML||'').slice(0,300)}:null;
    let chain=[]; let e=det; for(let i=0;i<6&&e;i++){ const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); chain.push({tag:e.tagName, cls:(e.className||'').toString().slice(0,80), h:Math.round(r.height),w:Math.round(r.width), disp:cs.display, flex:cs.flex, ov:cs.overflow, mh:cs.maxHeight, lh:cs.lineHeight, fs:cs.fontSize}); e=e.parentElement; }
    return {det:st(det), tl:st(tl), fn:st(fn), chain, active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null, fs: document.fonts?.status};
  });
  const m = await p.evaluate(()=>{const q=(id)=>{const el=document.querySelector(`[data-testid="${id}"]`); if(!el) return null; const r=el.getBoundingClientRect(); return {w:Math.round(r.width), r:Math.round(r.right), l:Math.round(r.left)};}; return {bar:q('map-controls-bar'), row:q('map-switch-row'), basic:q('map-provider-basic'), google:q('map-provider-google'), kakao:q('map-provider-kakao'), tag:q('map-provider-fallback-tag'), imm:q('map-immersive'), lock:q('map-drag-toggle'), sw:document.documentElement.scrollWidth};}); console.log(tag, JSON.stringify(m));
};
await dump('closed');
await p.getByTestId('map-meta-toggle').click().catch(()=>{});
await p.waitForTimeout(500);
await dump('open');
await browser.close().catch(()=>{});
if (server) await server.close().catch(()=>{});
