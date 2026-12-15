import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2347', 'probe');
mkdirSync(OUT, { recursive: true });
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
if (await enter.count()) { await enter.click(); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200); }
await p.getByRole('button', { name: /성수동/ }).first().click().catch(()=>{});
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(()=>{});
await p.waitForTimeout(1000);
for (let i = 0; i < 10; i += 1) {
  if (await p.getByTestId('map-provider-switch').count()) break;
  const open = p.getByRole('button', { name: /지도 열기/ });
  if (await open.count()) { await open.first().click().catch(()=>{}); await p.waitForTimeout(1200); }
  await p.evaluate(() => window.scrollBy(0, 400));
  await p.waitForTimeout(400);
}
const sw = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="map-provider-switch"]');
  if (!el) return null;
  const btns = [...el.querySelectorAll('button')].map((b) => {
    const cs = getComputedStyle(b);
    return { label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed'), bg: cs.backgroundColor, color: cs.color, shadow: cs.boxShadow };
  });
  return { btns, bg: getComputedStyle(el).backgroundColor, h: Math.round(el.getBoundingClientRect().height) };
});
console.log('switch', JSON.stringify(sw));
if (sw) {
  await p.getByTestId('map-provider-switch').scrollIntoViewIfNeeded().catch(()=>{});
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '08-switch-basic.png') });
  const g = p.getByTestId('map-provider-google');
  if (await g.count()) { await g.click().catch(()=>{}); await p.waitForTimeout(2200); await p.screenshot({ path: path.join(OUT, '09-switch-google.png') }); }
  const k = p.getByTestId('map-provider-kakao');
  if (await k.count()) { await k.click().catch(()=>{}); await p.waitForTimeout(2200); await p.screenshot({ path: path.join(OUT, '10-switch-kakao.png') }); }
}
await browser.close(); await server?.close();
