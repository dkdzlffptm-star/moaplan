import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { localStorage.setItem('moaplan.profile.skip','1'); localStorage.setItem('moaplan.guide.v1',''); localStorage.setItem('moaplan:tour:optout','1'); });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click(); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200); }
await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click();
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(()=>{});
await p.waitForTimeout(1200);
const r = await p.evaluate(() => {
  const at = (x,y) => { const el = document.elementFromPoint(x,y); return el ? `${el.tagName}.${(el.className||'').toString().slice(0,60)} "${(el.textContent||'').trim().slice(0,20)}"` : 'null'; };
  const nav = document.querySelector('nav');
  const cs = nav ? getComputedStyle(nav) : null;
  return { p820: at(200,820), p838: at(200,838), p830: at(80,830), navCS: cs ? { pos: cs.position, bottom: cs.bottom, height: cs.height, overflow: cs.overflow } : null, htmlH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight };
});
console.log(JSON.stringify(r,null,1));
await p.screenshot({ path: 'qa-results/v2347/sweep/03c.png', clip: { x: 0, y: 740, width: 390, height: 104 } });
await browser.close(); await server?.close();
