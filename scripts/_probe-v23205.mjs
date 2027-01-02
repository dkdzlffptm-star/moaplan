/** v23.206 390·360 마이(게스트) 세로 치수 프로브 — 임시 측정용 */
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

const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const probe = (p) => p.evaluate(() => {
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }; };
  const q = (s) => document.querySelector(`[data-testid="${s}"]`);
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
  const n = q('me-backup-notice');
  const span = n?.querySelector('span');
  let lineW = null;
  if (span) {
    const rgs = [];
    span.querySelectorAll('span.block').forEach((b) => {
      const rg = document.createRange(); rg.selectNodeContents(b);
      for (const rc of rg.getClientRects()) if (rc.height > 0) rgs.push({ t: Math.round(rc.top), l: Math.round(rc.left), r: Math.round(rc.right), w: Math.round(rc.width) });
    });
    lineW = rgs;
  }
  const prof = q('me-profile-card');
  const profKids = prof ? [...prof.children].map((c) => ({ tag: c.tagName, ...R(c) })) : [];
  const grid = prof?.querySelector('.grid');
  const gridKids = grid ? [...grid.children].map((c) => ({ ...R(c), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 20) })) : [];
  const card = q('me-backup-card');
  const cardKids = card ? [...card.children].map((c) => ({ tag: c.tagName, tid: c.getAttribute('data-testid'), ...R(c) })) : [];
  const flow = q('me-backup-flow');
  const flowKids = flow ? [...flow.children].map((c) => ({ tag: c.tagName, tid: c.getAttribute('data-testid'), ...R(c), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 26) })) : [];
  return {
    vw: window.innerWidth, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
    banner: R(q('guest-save-warning')), toggle: R(q('guest-warning-toggle')),
    note: R(q('me-storage-note')), noteSpans: [...(q('me-storage-note')?.querySelectorAll('span') ?? [])].map((s) => R(s)),
    profile: R(prof), profKids, gridKids,
    notice: R(n), noticeLineW: lineW, noticeSpan: R(span), noticeClose: R(q('me-backup-notice-close')), noticeText: n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
    card: R(card), cardPad: card ? getComputedStyle(card).padding : null, cardKids, flowKids,
    google: R(q('me-backup-login')), export: R(q('me-backup-export')), kakao: R(q('me-backup-login-kakao')), restore: R(q('me-restore-file')),
    alt: R(q('me-backup-google-alt')), ul: R(q('me-backup-trial-hint')), lis: [...(q('me-backup-trial-hint')?.querySelectorAll('li') ?? [])].map((li) => R(li)),
    badge: R(q('me-last-backup')), badgeText: (q('me-last-backup')?.innerText ?? '').trim(),
    sw: document.documentElement.scrollWidth, scrollY: Math.round(window.scrollY),
  };
});
try {
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.evaluate(() => window.scrollTo(0, 0));
    const before = await probe(p);
    const dl = p.waitForEvent('download', { timeout: 12000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    await dl;
    await p.waitForTimeout(320);
    const after = await probe(p);
    console.log(`\n===== ${w}x${h} =====`);
    console.log('BEFORE', JSON.stringify(before));
    console.log('AFTER', JSON.stringify(after));
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
