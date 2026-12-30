import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const BASE='http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(()=>true).catch(()=>false);
const server = inUse?null:await preview({root:process.cwd(),preview:{host:'127.0.0.1',port:4173,strictPort:true},logLevel:'warn'});
const browser = await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},locale:'ko-KR',timezoneId:'Asia/Seoul'});
 await ctx.addInitScript(()=>{try{for(const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done','moaplan.toastHint.v1':'2'}))localStorage.setItem(k,v);}catch{}});
 const p=await ctx.newPage();
 await p.goto(`${BASE}/`,{waitUntil:'networkidle'}); await p.waitForTimeout(900);
 const e=p.getByRole('button',{name:/둘러보기|게스트로 시작|체험/}).first(); if(await e.count()){await e.click();await p.waitForTimeout(1500);}
 await p.goto(`${BASE}/#/me`,{waitUntil:'networkidle'}); await p.waitForTimeout(1500);
 await p.getByText(/팀 패스/).first().click().catch(()=>{}); await p.waitForTimeout(1300);
 const r=await p.evaluate(()=>{
  const visible=(el)=>{const cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none'||Number(cs.opacity)===0)return false;const b=el.getBoundingClientRect();if(b.width===0&&b.height===0)return false;if(el.closest('.sr-only'))return false;return true;};
  const nameOf=(el)=>{const l=(el.getAttribute('aria-label')??'').trim();if(l)return l;const t=(el.innerText??'').trim();if(t)return t;const ti=(el.getAttribute('title')??'').trim();if(ti)return ti;return '';};
  const out=[];
  for(const el of document.querySelectorAll('button, a[href], [role="button"], [role="switch"], input[type="checkbox"], input[type="radio"]')){
   if(!visible(el))continue; const nm=nameOf(el); const txt=(el.innerText??'').trim();
   if(!nm||(!txt&&nm.length<2)) out.push({tid:el.getAttribute('data-testid'),cls:String(el.className).slice(0,80),html:el.outerHTML.slice(0,200)});
  }
  return out;
 });
 console.log(JSON.stringify(r,null,1));
}finally{await browser.close();if(server)await server.close();}
