import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT=process.cwd();
{ const deps=['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu']; const extra=['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu',...deps].filter(d=>existsSync(d)); const cur=String(process.env.LD_LIBRARY_PATH??''); const add=extra.filter(d=>!cur.includes(d)); if(add.length) process.env.LD_LIBRARY_PATH=[...add,cur].filter(Boolean).join(':'); }
const BASE='http://127.0.0.1:4173';
const server = await fetch(BASE).then(()=>true).catch(()=>false) ? null : await preview({ root: ROOT, preview:{host:'127.0.0.1',port:4173,strictPort:true}, logLevel:'warn'});
const browser = await chromium.launch({ args:['--no-sandbox','--disable-dev-shm-usage'] });
const initScript=()=>{ try{ for(const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done','moaplan.toastHint.v1':'2'})) localStorage.setItem(k,v);}catch{} };
const ctx=await browser.newContext({viewport:{width:360,height:800},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'ko-KR',timezoneId:'Asia/Seoul'});
await ctx.addInitScript(initScript);
const p=await ctx.newPage();
await p.goto(`${BASE}/`,{waitUntil:'networkidle'}); await p.waitForTimeout(900);
const enter=p.getByRole('button',{name:/둘러보기|게스트로 시작|체험/}).first();
if(await enter.count()){await enter.click(); await p.waitForTimeout(1500);}
if(await p.getByTestId('profile-save').count()){await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200);}
await p.waitForTimeout(1500);
console.log('home testids with guest/backup:', await p.evaluate(()=>[...document.querySelectorAll('[data-testid]')].map(e=>e.getAttribute('data-testid')).filter(x=>/guest|backup|nudge|warn|strip/.test(x))));
console.log('nudge count', await p.getByTestId('home-guest-backup-nudge').count());
console.log('home head text', (await p.evaluate(()=>document.querySelector('[data-testid="home-head"]')?.innerText ?? '')).slice(0,200).replace(/\n/g,' | '));
await ctx.close();
// map 360 debug
const ctx2=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'ko-KR',timezoneId:'Asia/Seoul'});
await ctx2.addInitScript(initScript);
await ctx2.route(/maps\.googleapis\.com|maps\.gstatic\.com/,(r)=>r.abort());
const p2=await ctx2.newPage();
await p2.goto(`${BASE}/`,{waitUntil:'networkidle'}); await p2.waitForTimeout(900);
const e2=p2.getByRole('button',{name:/둘러보기|게스트로 시작|체험/}).first(); if(await e2.count()){await e2.click(); await p2.waitForTimeout(1500);}
if(await p2.getByTestId('profile-save').count()){await p2.getByTestId('profile-save').click(); await p2.waitForTimeout(2200);}
await p2.waitForTimeout(1500);
await p2.getByTestId('home-hero').first().click().catch(()=>{}); await p2.waitForTimeout(2400);
const mt=p2.getByTestId('plan-subtab-map'); if(await mt.count()){await mt.click().catch(()=>{}); await p2.waitForTimeout(1200);}
for(let i=0;i<10;i+=1){ if(await p2.getByTestId('map-note').count()) break; const ob=p2.locator('[aria-label="지도 열기"]').first(); if(await ob.count()){await ob.click().catch(()=>{}); await p2.waitForTimeout(800);} await p2.evaluate(()=>window.scrollBy(0,320)); await p2.waitForTimeout(300);}
await p2.evaluate(()=>document.querySelector('[data-map-scope]')?.scrollIntoView({block:'center'})).catch(()=>{}); await p2.waitForTimeout(900);
await p2.setViewportSize({width:360,height:800}); await p2.waitForTimeout(600);
console.log('note children', await p2.evaluate(()=>{ const n=document.querySelector('[data-testid="map-note"]'); return n? [...n.children].map(c=>({tag:c.tagName, tid:c.getAttribute('data-testid'), h:Math.round(c.getBoundingClientRect().height), t:Math.round(c.getBoundingClientRect().top), text:(c.innerText??'').replace(/\s+/g,' ').slice(0,50)})):null; }));
await p2.screenshot({path:'qa-results/_v23110_debug_map360.png'});
await ctx2.close(); await browser.close(); if(server) await server.close();
