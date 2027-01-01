import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.PROBE_BASE ?? 'http://127.0.0.1:4173';
const server = process.env.PROBE_BASE ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {}
};
const out = {};
try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 200)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const M = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const q = (s) => document.querySelector(`[data-testid="${s}"]`);
      const ul = q('me-backup-trial-hint'); const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const alt = q('me-backup-google-alt');
      return { warn: rr(q('guest-save-warning')), note: rr(q('me-storage-note')), profile: rr(q('me-profile-card')), card: rr(q('me-backup-card')), exportBtn: rr(q('me-backup-export')), orEl: rr(q('me-backup-login-or')), kakao: rr(q('me-backup-login-kakao')), restore: rr(q('me-restore-file')), ul: rr(ul), lis: [...(ul?.querySelectorAll('li') ?? [])].map(rr), alt: rr(alt), altText: alt ? alt.innerText.replace(/\s+/g, ' ').trim() : null, altH: alt ? Math.round(alt.getBoundingClientRect().height) : null, google: rr(q('me-backup-login')), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: `qa-results/_probe93b_me_${vp.width}.png` });
    const warnT = p.getByTestId('guest-warning-toggle').first();
    if (await warnT.count()) { await warnT.click().catch(() => undefined); await p.waitForTimeout(600); }
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
    const B = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const q = (s) => document.querySelector(`[data-testid="${s}"]`);
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const navTop = nav ? nav.getBoundingClientRect().top : null;
      const ul = q('me-backup-trial-hint');
      const crossing = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n = walker.nextNode();
      while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && navTop != null && !nav.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) if (rc.height > 0 && rc.top < navTop - 1 && rc.bottom > navTop + 1) crossing.push({ t: t.slice(0, 30), top: Math.round(rc.top), b: Math.round(rc.bottom) }); rg.detach?.(); } n = walker.nextNode(); }
      return { banner: rr(q('guest-save-warning')), navTop: Math.round(navTop), note: rr(q('me-storage-note')), restore: rr(q('me-restore-file')), ul: rr(ul), lis: [...(ul?.querySelectorAll('li') ?? [])].map(rr), alt: rr(q('me-backup-google-alt')), google: rr(q('me-backup-login')), crossing, scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: `qa-results/_probe93b_banner_${vp.width}.png` });
    out[vp.width] = { M, B, errs };
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally { await browser.close().catch(() => undefined); if (server) await server.close().catch(() => undefined); }
