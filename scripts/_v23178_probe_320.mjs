/**
 * v23.185 ① — 05b-320-expanded 라이브 경계 걸침 재현 프로브.
 * 라이브에서 320 페이월 → 힌트 버튼 한 번 누름 → 시간대별 scrollTop·footTop·경계 걸친 줄 기록.
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23178-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';

const probe = (label) => {
  const dlg = document.querySelector('[role="dialog"]');
  const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
  if (!dlg || !foot) return { label, none: true };
  const fr = foot.getBoundingClientRect();
  const cuts = [];
  const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
  let n = walker.nextNode();
  while (n) {
    const t = (n.textContent ?? '').trim();
    const par = n.parentElement;
    if (t && par && !foot.contains(par)) {
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const rc of Array.from(rg.getClientRects())) {
        if (rc.height > 0 && rc.top < fr.top - 1 && rc.bottom > fr.top + 1) cuts.push({ t: t.slice(0, 24), top: +rc.top.toFixed(1), bottom: +rc.bottom.toFixed(1) });
      }
      rg.detach?.();
    }
    n = walker.nextNode();
  }
  const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
  return { label, scrollTop: +dlg.scrollTop.toFixed(1), max: dlg.scrollHeight - dlg.clientHeight, footTop: +fr.top.toFixed(1), footH: +fr.height.toFixed(1), open: acc?.open ?? null, cuts, more: Boolean(document.querySelector('[data-testid="pro-scroll-more"]')), hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), fonts: document.fonts.status, dlgH: +dlg.clientHeight.toFixed(1) };
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 200)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'))) break; await p.waitForTimeout(600); }
  await p.waitForTimeout(1500);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  if (process.env.FULL) {
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      const w = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].find((li) => /청약철회/.test(li.innerText ?? ''));
      if (w) w.scrollIntoView({ block: 'center' });
    });
    await p.waitForTimeout(450);
    await p.screenshot({ path: path.join(OUT, 'example.png') });
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, '360top.png') });
  }
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(400);
  console.log('BEFORE', JSON.stringify(await p.evaluate(probe, 'before')));
  await p.screenshot({ path: path.join(OUT, 'before.png') });
  const hb = p.getByTestId('pro-scroll-hint');
  console.log('hint count', await hb.count());
  await hb.click().catch((e) => console.log('click err', String(e).slice(0, 200)));
  const times = [0, 30, 80, 160, 300, 600, 1000, 1500, 2200];
  let prev = 0;
  for (const t of times) {
    await p.waitForTimeout(t - prev); prev = t;
    console.log(`T+${t}`, JSON.stringify(await p.evaluate(probe, `T+${t}`)));
  }
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(250);
  console.log('AFTER_FONTS', JSON.stringify(await p.evaluate(probe, 'after_fonts')));
  await p.screenshot({ path: path.join(OUT, 'after.png') });
  await p.waitForTimeout(800);
  console.log('AFTER+800', JSON.stringify(await p.evaluate(probe, 'after+800')));
  await p.screenshot({ path: path.join(OUT, 'after2.png') });
  // cleanup guest
  const token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
  const env = (await import('node:fs')).readFileSync(path.join(ROOT, '.env'), 'utf8');
  const url = (env.match(/^VITE_SUPABASE_URL=(.+)$/m) ?? [])[1]?.trim();
  const anon = (env.match(/^VITE_SUPABASE_ANON_KEY=(.+)$/m) ?? [])[1]?.trim();
  if (token && url && anon) {
    const r = await fetch(`${url}/functions/v1/delete_my_account`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, apikey: anon, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    console.log('cleanup', r?.status);
  }
} finally {
  await browser.close();
}
