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
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2600);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-meta-toggle').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) { await openMap.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  await p.waitForTimeout(1200);
  const st = async (label) => console.log(label, await p.evaluate(() => {
    const t = document.querySelector('[data-testid="map-meta-toggle"]');
    const r = t?.getBoundingClientRect();
    const el = r ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
    return { exists: Boolean(t), exp: t?.getAttribute('aria-expanded'), rect: r ? { t: Math.round(r.top), b: Math.round(r.bottom) } : null, atCenter: el ? (el.getAttribute('data-testid') || el.tagName) : null, active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active'), scrollY: Math.round(window.scrollY) };
  }));
  await st('initial');
  await p.getByTestId('map-meta-toggle').click().catch((e) => console.log('click1 err', String(e).slice(0, 120)));
  await p.waitForTimeout(450);
  await st('after click1 (open)');
  await p.getByTestId('map-meta-toggle').click().catch((e) => console.log('click2 err', String(e).slice(0, 120)));
  await p.waitForTimeout(450);
  await st('after click2 (close)');
  await p.evaluate(() => document.querySelector('[data-testid="map-meta-toggle"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await st('after scroll center');
  await p.getByTestId('map-meta-toggle').click().catch((e) => console.log('click3 err', String(e).slice(0, 120)));
  await p.waitForTimeout(450);
  await st('after click3');
} finally {
  await browser.close();
  await server.close();
}
