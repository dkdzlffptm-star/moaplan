import { preview } from 'vite';
import { chromium } from 'playwright';
const ROOT=process.cwd();
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, isMobile:true, hasTouch:true, locale:'ko-KR', timezoneId:'Asia/Seoul' });
await ctx.addInitScript(() => { for (const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done','moaplan.toastHint.v1':'2'})) localStorage.setItem(k,v); });
const p = await ctx.newPage();
await p.goto('http://127.0.0.1:4173/', { waitUntil:'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(()=>undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(()=>undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(800);
await p.goto('http://127.0.0.1:4173/#/me', { waitUntil:'networkidle' });
await p.waitForTimeout(1500);
await p.getByText(/팀 패스/).first().click().catch(()=>undefined);
await p.waitForTimeout(1200);
for (const [w,h] of [[390,844],[360,800]]) {
  await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(450);
  const S = await p.evaluate(() => {
    const dlg=document.querySelector('[role="dialog"]');
    const acc=document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum=acc?.querySelector('summary');
    const inner=sum?.querySelector('span');
    return { dlgW: Math.round(dlg.getBoundingClientRect().width), sumW: sum? Math.round(sum.getBoundingClientRect().width):null, sumSW: sum?.scrollWidth, sumH: sum?Math.round(sum.getBoundingClientRect().height):null, innerW: inner? Math.round(inner.getBoundingClientRect().width):null, text: sum?.innerText.replace(/\s+/g,' ').trim() };
  });
  console.log('SUM', w, JSON.stringify(S));
}
await browser.close(); await server.close();
