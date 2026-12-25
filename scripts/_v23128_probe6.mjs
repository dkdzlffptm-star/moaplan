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
const init = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} };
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
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const info = await p.evaluate(() => {
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
    const toggle = document.querySelector('[data-testid="map-meta-toggle"]');
    const badges = document.querySelector('[data-testid="map-badges"]');
    const src = document.querySelector('[data-testid="map-badge-source"]');
    const tr = toggle.getBoundingClientRect();
    const probes = [];
    for (const dy of [2, 6, 10, 13, 15, 18, 21, 24]) {
      const el = document.elementFromPoint(tr.left + tr.width / 2, tr.top + dy);
      probes.push({ dy, el: el ? (el.getAttribute('data-testid') || el.tagName + '.' + (el.className || '').toString().slice(0, 30)) : null });
    }
    return { toggle: box(toggle), badges: box(badges), src: box(src), firstBadge: box(document.querySelectorAll('[data-testid="map-badges"] button')[0]), probes, scrollY: Math.round(window.scrollY) };
  });
  console.log(JSON.stringify(info, null, 1));
} finally {
  await browser.close();
  await server.close();
}
