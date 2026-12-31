import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
{
  const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = deps.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const initScript = () => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ }
};
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
for (let i = 0; i < 25; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'))) break; await p.waitForTimeout(600); }
await p.waitForTimeout(1500);
const token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1500);
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1300);
for (const [w, h] of [[320, 568], [390, 844]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const hb = p.getByTestId('pro-scroll-hint');
  if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1000); }
  const R = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const free = document.querySelector('[data-testid="pro-pass-free-box"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const rr = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; };
    const cuts = (() => { const arr = []; if (!dlg || !foot) return arr; const fr = foot.getBoundingClientRect(); const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && !foot.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) { if (rc.height > 0 && rc.top < fr.top - 1 && rc.bottom > fr.top + 1) arr.push(t.slice(0, 20)); } rg.detach?.(); } n = walker.nextNode(); } return arr; })();
    const lines = (() => { const arr = []; if (!dlg || !foot) return arr; const fr = foot.getBoundingClientRect(); const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT); let n = walker.nextNode(); while (n) { const t = (n.textContent ?? '').trim(); const par = n.parentElement; if (t && par && !foot.contains(par)) { const rg = document.createRange(); rg.selectNodeContents(n); for (const rc of Array.from(rg.getClientRects())) if (rc.height > 0 && rc.bottom <= fr.top + 1 && rc.bottom > fr.top - 80) arr.push({ t: t.slice(0, 30), b: Math.round(rc.bottom) }); rg.detach?.(); } n = walker.nextNode(); } arr.sort((a, b) => a.b - b.b); return arr; })();
    return { scrollTop: dlg ? Math.round(dlg.scrollTop) : null, header: rr(hdr), acc: rr(acc), sum: rr(sum), free: rr(free), foot: rr(foot), cuts, lastLine: lines[lines.length - 1] ?? null };
  });
  console.log(`LIVE-320-${w}`, JSON.stringify(R));
  await p.screenshot({ path: path.join(ROOT, 'qa-results', 'v23184-probe', `live-paywall-${w}-expanded.png`) });
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(400);
}
await ctx.close();
if (token) {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  const res = await fetch(`${get('VITE_SUPABASE_URL')}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: get('VITE_SUPABASE_ANON_KEY'), Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
  console.log('cleanup', res ? res.status : 'err');
}
await browser.close();
if (server) server.httpServer?.close?.();
