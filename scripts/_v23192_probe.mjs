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
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const out = {};
try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 200)));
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
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right) }; };
      const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const restore = document.querySelector('[data-testid="me-restore-file"]');
      const google = document.querySelector('[data-testid="me-backup-login"]');
      const alt = document.querySelector('[data-testid="me-backup-google-alt"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const sub = card?.querySelector('p.text-ink-soft');
      const guestLine = document.querySelector('[data-testid="me-backup-guest-line"]');
      return {
        ul: rr(ul), card: rr(card), restore: rr(restore), google: rr(google), alt: rr(alt), nav: nav ? { t: Math.round(nav.getBoundingClientRect().top) } : null,
        subText: sub ? sub.innerText : null, sub: rr(sub),
        flow: rr(document.querySelector('[data-testid="me-backup-flow"]')),
        lis: [...(ul?.querySelectorAll('li') ?? [])].map((li) => rr(li)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: `qa-results/_probe_me_${vp.width}.png` });
    const warn = p.getByTestId('guest-warning-toggle').first();
    if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(600); }
    const B = await p.evaluate(() => {
      const b = document.querySelector('[data-testid="guest-save-warning"]');
      const next = document.querySelector('[data-testid="guest-warn-next"]');
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
      return { banner: rr(b), next: rr(next), txt: (next?.innerText ?? '').replace(/\s+/g, ' ').trim(), nextHtml: next?.innerText, scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: `qa-results/_probe_banner_${vp.width}.png` });
    const info = p.getByTestId('me-guest-save-info');
    let S = null;
    if (await info.count()) {
      await info.first().click().catch(() => undefined); await p.waitForTimeout(1000);
      S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
        return {
          open: Boolean(document.querySelector('[data-testid="guest-save-sheet"]')),
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
          googleTrack: document.querySelector('[data-testid="guest-sheet-google-track"]')?.innerText ?? null,
          googleTrackBox: rr(document.querySelector('[data-testid="guest-sheet-google-track"]')),
          kakaoTrack: document.querySelector('[data-testid="guest-sheet-kakao-track"]')?.innerText ?? null,
          googleBtn: rr(document.querySelector('[data-testid="guest-sheet-link-google"]')),
          kakaoBtn: rr(document.querySelector('[data-testid="guest-sheet-signin-kakao"]')),
          loginGroup: rr(document.querySelector('[data-testid="guest-sheet-login-group"]')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      await p.screenshot({ path: `qa-results/_probe_sheet_${vp.width}.png` });
    }
    out[vp.width] = { M, B, S, errs };
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
