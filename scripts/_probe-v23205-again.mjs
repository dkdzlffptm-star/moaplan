import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ }
};
const read = (p) => p.evaluate(() => {
  const n = document.querySelector('[data-testid="me-backup-notice"]');
  if (!n) return null;
  const r = n.getBoundingClientRect();
  const span = [...n.querySelectorAll('span')].find((s) => s.classList.contains('flex-1'));
  const lines = {};
  if (span) {
    const w = document.createTreeWalker(span, NodeFilter.SHOW_TEXT); let nd;
    while ((nd = w.nextNode())) { const t = nd.textContent ?? ''; for (let i = 0; i < t.length; i++) { const rg = document.createRange(); rg.setStart(nd, i); rg.setEnd(nd, i + 1); const rc = rg.getBoundingClientRect(); if (!rc.height) continue; const top = Math.round(rc.top); lines[top] = (lines[top] ?? '') + t[i]; rg.detach?.(); } }
  }
  const pill = n.querySelector('[data-testid="me-backup-notice-count"]');
  return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), lines: Object.entries(lines).sort((a, b) => a[0] - b[0]).map(([, v]) => v.trim()), count: n.getAttribute('data-backup-count'), rebackup: n.getAttribute('data-rebackup'), pill: pill ? { text: (pill.innerText ?? '').trim(), w: Math.round(pill.getBoundingClientRect().width), h: Math.round(pill.getBoundingClientRect().height) } : null, spanW: span ? Math.round(span.getBoundingClientRect().width) : null, sw: document.documentElement.scrollWidth };
});
try {
  for (const w of [390, 360]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
    for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    for (let k = 0; k < 3; k += 1) {
      const dl = p.waitForEvent('download', { timeout: 12000 }).catch(() => null);
      await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
      await dl;
      await p.waitForTimeout(320);
      const r = await read(p);
      console.log(w, '#' + (k + 1), JSON.stringify(r));
      const btn = p.getByTestId('me-backup-notice-close');
      if (await btn.count()) { await btn.click().catch(() => undefined); await p.waitForTimeout(200); }
    }
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
