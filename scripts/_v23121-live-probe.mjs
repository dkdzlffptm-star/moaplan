import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
const extra = [sysroot, ...deps].filter((d) => existsSync(d));
const cur = String(process.env.LD_LIBRARY_PATH ?? '');
const add = extra.filter((d) => !cur.includes(d));
if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); } catch { /* ignore */ } });
const p = await ctx.newPage();
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 10; i += 1) { if (await p.getByRole('button', { name: /성수동|오사카|제주/ }).count()) break; await p.waitForTimeout(600); }
  await p.getByRole('button', { name: /성수동|오사카/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2500);
  for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('map-meta-toggle').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }
  if (await p.getByTestId('map-meta-toggle').count()) { await p.getByTestId('map-meta-toggle').click().catch(() => undefined); await p.waitForTimeout(700); }
  await p.waitForTimeout(900);
  const before = await p.evaluate(() => ({ y: Math.round(window.scrollY), segs: document.querySelector('[data-testid="route-map-segments"]')?.getBoundingClientRect().bottom, nav: Math.round((document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'))?.getBoundingClientRect().top ?? 0), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0), detail: Boolean(document.querySelector('[data-testid="map-badge-detail"]')) }));
  console.log('AFTER-OPEN', JSON.stringify(before));
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => ({ y: Math.round(window.scrollY), segs: document.querySelector('[data-testid="route-map-segments"]')?.getBoundingClientRect().bottom, segs2: document.querySelector('[data-testid="route-map-seg"]')?.getBoundingClientRect().bottom, nav: Math.round((document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'))?.getBoundingClientRect().top ?? 0), noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0), detail: (document.querySelector('[data-testid="map-badge-detail"]')?.innerText ?? '').slice(0, 60), badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => b.getBoundingClientRect().top) }));
  console.log('AFTER-SOURCE', JSON.stringify(after));
  const M = await p.evaluate(() => {
    const row = document.querySelector('[data-testid="map-badges"]');
    const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => ({ id: b.getAttribute('data-testid'), text: (b.innerText ?? '').trim(), w: Math.round(b.getBoundingClientRect().width), left: Math.round(b.getBoundingClientRect().left), right: Math.round(b.getBoundingClientRect().right), top: Math.round(b.getBoundingClientRect().top) }));
    const cs = row ? getComputedStyle(row) : null;
    return { row: row ? { w: Math.round(row.getBoundingClientRect().width), sw: row.scrollWidth, left: Math.round(row.getBoundingClientRect().left), right: Math.round(row.getBoundingClientRect().right), gap: cs?.gap, padL: cs?.paddingLeft, padR: cs?.paddingRight } : null, badges, scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-scope'), src: (document.querySelector('[data-testid="map-source-badge"]')?.innerText ?? '').trim(), scrollW: document.documentElement.scrollWidth };
  });
  console.log(JSON.stringify(M, null, 1));
} finally {
  await browser.close().catch(() => undefined);
}
