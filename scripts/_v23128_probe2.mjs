import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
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
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
    } catch {}
  });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.evaluate(() => {
    try { localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 5개', plans: 2, titles: ['오사카 2박 3일', '성수동 저녁'] })); } catch {}
  });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const N = await p.evaluate(() => {
      const three = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(c.fontSize), lh: c.lineHeight, mt: c.marginTop, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
      const sec = document.querySelector('[data-testid="restore-complete-notice"]');
      const sr = sec?.getBoundingClientRect();
      const kids = [...(sec?.querySelectorAll(':scope > div > div > *') ?? [])].map((el) => { const r = el.getBoundingClientRect(); const c = getComputedStyle(el); return { tag: el.tagName, id: el.getAttribute('data-testid') || '', t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), mt: c.marginTop, mb: c.marginBottom, fs: parseFloat(c.fontSize) }; });
      return { secH: sec ? Math.round(sr.height) : null, secT: sec ? Math.round(sr.top) : null, secPad: sec ? getComputedStyle(sec).padding : null, kids, count: three('restore-complete-count'), titles: three('restore-complete-titles'), check: three('restore-complete-check'), home: three('restore-complete-home'), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`\n[RESTORE ${w}]`, JSON.stringify(N));
  }
} finally {
  await browser.close();
  await server.close();
}
