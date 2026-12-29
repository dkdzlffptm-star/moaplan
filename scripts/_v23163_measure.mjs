/** v23.163 320px 페이월 레이아웃 블록 계측(데모) — 페이월 첫 화면 블록별 top/height · 잔여 공간 확인 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* */ }
});
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1300);
const data = await p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const kids = [...dlg.children].map((c) => ({ tag: c.tagName, testid: c.getAttribute('data-testid'), cls: String(c.className).slice(0, 60), ...r(c), scrollH: c.scrollHeight }));
  const q = (sel) => r(dlg.querySelector(sel));
  return {
    dlg: r(dlg), dlgStyle: { maxH: getComputedStyle(dlg).maxHeight, h: getComputedStyle(dlg).height, p: getComputedStyle(dlg).padding, overflow: getComputedStyle(dlg).overflowY },
    kids,
    parts: {
      h2: q('h2'), positioning: q('[data-testid="pro-positioning"]'), option: q('[data-testid="pro-option-team"]'),
      compare: q('[data-testid="pro-compare-glance"]'), baseline: q('[data-testid="pro-free-baseline"]'), statusRow: q('[data-testid="pro-status-now-row"]'),
      unlocks: q('[data-testid="pro-pass-unlocks"]'), unlockHead: q('[data-testid="pro-pass-unlocks"] > div:first-child'), ul: q('[data-testid="pro-pass-unlocks"] ul'),
      vsAlt: q('[data-testid="pro-vs-alt"]'), freeBox: q('[data-testid="pro-pass-free-box"]'), accordion: q('[data-testid="pro-terms-accordion"]'),
      cta: q('[data-testid="pro-trial-start"]'), noteRow: q('[data-testid="pro-cta-note-row"]'), footerMeta: q('[data-testid="pro-footer-meta"]'),
      foot: (() => { const f = dlg.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky'); return f ? { ...r(f), pt: getComputedStyle(f).paddingTop, pb: getComputedStyle(f).paddingBottom, mt: getComputedStyle(f).marginTop } : null; })(),
      unlockLegend: q('[data-testid="pro-unlock-legend"]'),
      ulStyle: (() => { const u = dlg.querySelector('[data-testid="pro-pass-unlocks"] ul'); if (!u) return null; const cs = getComputedStyle(u); return { rowGap: cs.rowGap, mt: cs.marginTop, fs: cs.fontSize }; })(),
      liStyle: (() => { const li = dlg.querySelector('[data-testid="pro-pass-unlocks"] li'); if (!li) return null; const cs = getComputedStyle(li); return { h: Math.round(li.getBoundingClientRect().height), pt: cs.paddingTop, pb: cs.paddingBottom, lh: getComputedStyle(li.querySelector('span')).lineHeight, fs: getComputedStyle(li.querySelector('span')).fontSize }; })(),
    },
  };
});
console.log(JSON.stringify(data, null, 1));
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
