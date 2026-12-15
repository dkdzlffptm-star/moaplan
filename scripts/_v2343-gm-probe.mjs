/** 구글 지도에서 번호 핀 DOM 을 어떻게 잡을 수 있는지 확인. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(700);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.getByTestId('plan-card').first().click();
await p.getByText('Day 1').first().waitFor({ timeout: 25000 });
await p.waitForTimeout(1200);
await p.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
await p.waitForTimeout(6500);
const info = await p.evaluate(() => {
  const card = [...document.querySelectorAll('section,div')].find((d) => (d.textContent ?? '').includes('Day 1 동선 지도') && d.querySelector('[data-map-provider]'));
  const map = card?.querySelector('[data-map-provider]') ?? document.querySelector('[data-map-provider]');
  const provider = map?.getAttribute('data-map-provider') ?? null;
  const out = { provider, tag: map?.tagName ?? null, classes: (map?.className ?? '').slice(0, 100) };
  if (map) {
    out.marked = [...map.querySelectorAll('[data-testid],[aria-label]')].slice(0, 12).map((el) => `${el.tagName}[${el.dataset.testid ?? ''}|${el.getAttribute('aria-label') ?? ''}]`);
    out.advanced = map.querySelectorAll('gmp-advanced-marker').length;
    out.gmMarkers = map.querySelectorAll('.gm-style img, .gm-style-iw, [role="button"][aria-label]').length;
    out.canvas = map.querySelectorAll('canvas').length;
    out.imgs = map.querySelectorAll('img').length;
    out.text = (map.textContent ?? '').slice(0, 60);
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
await server.close();
