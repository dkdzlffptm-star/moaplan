import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const init = () => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {}
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(init);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1200);
  await p.getByTestId('home-hero').first().click().catch(() => undefined);
  await p.waitForTimeout(2200);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const info = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="item-data-source"]');
      const h1 = document.querySelector('header h1');
      const h1r = h1?.getBoundingClientRect();
      const hs = h1 ? getComputedStyle(h1) : null;
      const r = el?.getBoundingClientRect();
      return {
        hasSrc: Boolean(el),
        src: el ? { text: (el.innerText??'').trim(), w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), right: Math.round(r.right), sw: el.scrollWidth, cw: el.clientWidth } : null,
        title: h1 ? { text: h1.innerText, w: Math.round(h1r.width), h: Math.round(h1r.height), fs: hs.fontSize, lh: hs.lineHeight } : null,
        items: [...document.querySelectorAll('[data-testid="item-data-source"]')].length,
        hash: location.hash,
      };
    });
    console.log(`\n[PLAN ${w}]`, JSON.stringify(info));
  }
  await p.screenshot({ path: 'qa-results/_v23128_probe/plan-hero-360.png' });
} finally {
  await browser.close();
  await server.close();
}
