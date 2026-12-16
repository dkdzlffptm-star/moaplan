import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const BASE='http://127.0.0.1:4173';
const server = await preview({ root: process.cwd(), preview:{host:'127.0.0.1',port:4173,strictPort:true}, logLevel:'warn'});
const b = await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'ko-KR',timezoneId:'Asia/Seoul'});
await ctx.addInitScript(()=>{ try{localStorage.setItem('moaplan.profile.skip','1');localStorage.setItem('moaplan.guide.v1','');localStorage.setItem('moaplan:tour:optout','1');}catch{} });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, {waitUntil:'networkidle'}); await p.waitForTimeout(900);
const enter = p.getByRole('button',{name:/둘러보기|게스트로 시작|체험/}).first();
if (await enter.count()) { await enter.click().catch(()=>{}); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(()=>{}); await p.waitForTimeout(2200); }
await p.getByRole('button',{name:/오사카 2박 3일 먹방/}).first().click().catch(()=>{});
await p.getByText('Day 1').first().waitFor({timeout:12000}).catch(()=>{});
await p.waitForTimeout(1200);
const info = await p.evaluate(()=>{
  const a=document.querySelector('[data-testid="route-go"]');
  if(!a) return null;
  const cs=getComputedStyle(a,'::after');
  const r=a.getBoundingClientRect();
  const pts=[[0,-14],[0,-10],[0,10],[0,14],[0,18],[0,-18]].map(([dx,dy])=>{
    const el=document.elementFromPoint(r.left+r.width/2+dx, r.top+r.height/2+dy);
    return {dy, tag: el?.tagName, tid: el?.getAttribute?.('data-testid'), cls:(el?.className||'').toString().slice(0,40)};
  });
  return {h:r.height, top:r.top, after:{content:cs.content, position:cs.position, top:cs.top, bottom:cs.bottom, height:cs.height, left:cs.left, right:cs.right}, pos:getComputedStyle(a).position, pts};
});
console.log(JSON.stringify(info,null,1));
await b.close(); await server?.close();
