import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = '/workspace/work/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2356-probe');
mkdirSync(OUT, { recursive: true });
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const b = await chromium.launch({ args: ['--no-sandbox', '--font-render-hinting=none'] });
for (const width of [390, 360]) {
  const ctx = await b.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.liveHint.v1': 'done' })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  await p.goto(BASE, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2200); }
  const cards = p.getByTestId('plan-card');
  const n = await cards.count();
  for (let i = 0; i < n; i += 1) {
    if (/오사카/.test((await cards.nth(i).innerText().catch(() => '')) ?? '')) { await cards.nth(i).click(); await p.waitForTimeout(2600); break; }
  }
  const box = await p.locator('[data-plan-destination]').first().boundingBox();
  const file = path.join(OUT, `header-${width}.png`);
  if (box) {
    await p.screenshot({ path: file, clip: { x: 0, y: Math.max(0, box.y - 30), width, height: box.height + 46 } });
    console.log(width, file, JSON.stringify(box));
  }
  await ctx.close();
}
await b.close();
if (server) await server.close();
