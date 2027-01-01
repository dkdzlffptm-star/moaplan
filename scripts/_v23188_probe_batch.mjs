import { chromium } from 'playwright';
const BASE = 'https://moaplan-app.vercel.app';
const b = await chromium.launch({ args: ['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done'})) localStorage.setItem(k,v);} catch {} });
const p = await ctx.newPage();
p.on('request', (r) => { if (/photon/.test(r.url())) console.log('REQ', r.url().slice(0,160)); });
p.on('requestfailed', (r) => { if (/photon|komoot/.test(r.url())) console.log('REQFAIL', r.url().slice(0,120), r.failure()?.errorText); });
p.on('response', (r) => { if (/photon/.test(r.url())) console.log('PHOTON', r.status(), r.url().slice(0,160)); });
p.on('response', async (r) => { const u = r.url(); if (/photon|wikidata|nominatim|kakao|resolve-place/.test(u)) { let n=''; try { const t = await r.text(); n = t.slice(0,160); } catch {} console.log('RESP', r.status(), u.slice(0,140), '::', n.replace(/\s+/g,' ').slice(0,140)); } });
p.on('console', (m) => { if (m.type()==='error') console.log('CONSOLE', m.text().slice(0,160)); });
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(()=>{}); await p.waitForTimeout(2000); }
await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' });
await p.waitForTimeout(2000);
await p.getByTestId('stash-empty-batch').click().catch(()=>{});
await p.waitForTimeout(800);
await p.getByTestId('stash-batch-input').fill('도톤보리 & 글리코상').catch(()=>{});
await p.waitForTimeout(400);
const t0 = Date.now();
await p.getByTestId('stash-batch-save').click().catch(()=>{});
for (let i=0;i<70;i++){ await p.waitForTimeout(500); const t = await p.evaluate(() => (document.querySelector('[data-testid="stash-add-count"]')?.innerText ?? '').replace(/\s+/g,' ').trim()); if (/이번에|핀이 없는|붙여넣은 줄/.test(t)) { console.log('COUNT', Date.now()-t0, 'ms', t); break; } if (i===69) console.log('TIMEOUT'); }
console.log('localStorage keys', await p.evaluate(() => Object.keys(localStorage).filter(k=>/placeResolve|overseasSearch/.test(k)).map(k=>k+'='+localStorage.getItem(k).slice(0,100))));
await b.close();
