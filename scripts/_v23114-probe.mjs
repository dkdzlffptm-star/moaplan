import { preview } from 'vite';
import { chromium } from 'playwright';
const BASE='http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k,v] of Object.entries({'moaplan.profile.skip':'1','moaplan.guide.v1':'done','moaplan:tour:optout':'1','moaplan.storeNotice.v1':'done','moaplan.lang.v1':'ko','moaplan.guestSaveNudge.v1':'done','moaplan.toastHint.v1':'2'})) localStorage.setItem(k,v); } catch {} });
const p = await ctx.newPage();
p.on('pageerror', e => console.log('PAGEERR', String(e).slice(0,200)));
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(()=>{}); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(()=>{}); await p.waitForTimeout(2200); }
await p.waitForTimeout(2000);
const info = await p.evaluate(() => ({
  url: location.hash,
  nudge: Boolean(document.querySelector('[data-testid="home-guest-backup-nudge"]')),
  ids: [...document.querySelectorAll('[data-testid]')].map(e=>e.getAttribute('data-testid')).filter(t=>/nudge|guest|home/.test(t)).slice(0,30),
  body: (document.body.innerText||'').slice(0,300),
  ls: Object.fromEntries(Object.keys(localStorage).filter(k=>/moaplan/.test(k)).map(k=>[k, String(localStorage.getItem(k)).slice(0,60)])),
}));
console.log(JSON.stringify(info, null, 1));
await browser.close().catch(()=>{});
if (server) await server.close().catch(()=>{});
