import { preview } from 'vite';
import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done'})) localStorage.setItem(k,v); } catch {} });
await ctx.route(/maps\.googleapis\.com/, r => r.abort());
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(()=>{}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(()=>{}); await p.waitForTimeout(2200); }
await p.getByText(/성수동/).first().click().catch(e=>console.log('click err', e.message));
await p.waitForTimeout(2000);
const mapTab2 = p.getByTestId('plan-subtab-map');
if (await mapTab2.count()) { await mapTab2.click().catch(()=>{}); await p.waitForTimeout(1400); }
for (let i=0;i<10;i++){ if (await p.getByTestId('map-note').count()) break; const ob=p.locator('[aria-label="지도 열기"]').first(); if (await ob.count()){ await ob.click().catch(()=>{}); await p.waitForTimeout(800);} await p.evaluate(()=>window.scrollBy(0,320)); await p.waitForTimeout(300);} 
await p.evaluate(()=>document.querySelector('[data-map-scope]')?.scrollIntoView({block:'center'})).catch(()=>{});
await p.waitForTimeout(900);
const info = await p.evaluate(() => {
  const notes=[...document.querySelectorAll('[data-testid="map-note"]')].map(el=>{const r=el.getBoundingClientRect(); return {h:Math.round(r.height), text:(el.innerText||'').replace(/\s+/g,' ').slice(0,120)};});
  const dl=[...document.querySelectorAll('[data-testid="map-note-default-line"]')].map(el=>{const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {h:Math.round(r.height), disp:cs.display, vis:cs.visibility, text:el.innerText};});
  const tl=[...document.querySelectorAll('[data-testid="map-transit-limit"]')].map(el=>{const r=el.getBoundingClientRect(); return {h:Math.round(r.height), text:el.innerText};});
  return {notes, dl, tl, active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null, body:(document.body.innerText||'').slice(0,200)};
});
console.log(JSON.stringify(info,null,1));
await browser.close().catch(()=>{});
if (server) await server.close().catch(()=>{});
