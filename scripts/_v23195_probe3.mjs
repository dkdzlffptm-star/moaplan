/** v23.197 탐침 3 — 06a 새 문구 줄 수·높이(390/360) + 360 헤더 날짜 줄 말줄임 해소 실측. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
const cur = String(process.env.LD_LIBRARY_PATH ?? '');
const add = deps.filter((d) => !cur.includes(d));
if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ } };
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(600);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
}
try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const M = await p.evaluate(() => {
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const sub = card?.querySelector('p.text-ink-soft');
      const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      let lines = 0;
      if (sub) { const rg = document.createRange(); rg.selectNodeContents(sub); const rc = Array.from(rg.getClientRects()).filter((x) => x.height > 0); const ys = new Set(rc.map((x) => Math.round(x.top))); lines = ys.size; rg.detach?.(); }
      return { subText: (sub?.innerText ?? '').trim(), sub: rr(sub), lines, card: rr(card), ul: rr(ul), nav: nav ? Math.round(nav.getBoundingClientRect().top) : null, sw: document.documentElement.scrollWidth };
    });
    console.log(`[me ${vp.width}]`, JSON.stringify(M));
    // 오사카 2박 3일 상세 헤더
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1000);
    const card = p.locator('[data-testid="plan-card"]', { hasText: '오사카 2박 3일' }).first();
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await card.click().catch(() => undefined);
    for (let i = 0; i < 25; i += 1) { if (/#\/plan\//.test(p.url())) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(1800);
    if (await p.getByTestId('tour-overlay').count()) await p.getByTestId('tour-skip-x').click().catch(() => undefined);
    const H = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-header-date"]');
      if (!el) return { none: true };
      const r = el.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(el); const rc = Array.from(rg.getClientRects()).filter((x) => x.height > 0);
      const maxR = Math.max(...rc.map((x) => x.right)); rg.detach?.();
      return { text: el.innerText, sw: el.scrollWidth, cw: el.clientWidth, overflow: el.scrollWidth - el.clientWidth, rect: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }, textRight: Math.round(maxR), ls: getComputedStyle(el).letterSpacing };
    });
    console.log(`[header ${vp.width}]`, JSON.stringify(H));
    await ctx.close();
  }
} finally { await browser.close().catch(() => undefined); if (server) await server.close().catch(() => undefined); }
