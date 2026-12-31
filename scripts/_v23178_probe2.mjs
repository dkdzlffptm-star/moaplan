import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const ENV = readFileSync(path.join(ROOT, '.env'), 'utf8');
const url = (ENV.match(/^VITE_SUPABASE_URL=(.+)$/m) ?? [])[1]?.trim();
const anon = (ENV.match(/^VITE_SUPABASE_ANON_KEY=(.+)$/m) ?? [])[1]?.trim();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) { if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'))) break; await p.waitForTimeout(600); }
  await p.waitForTimeout(1200);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(400);
  const dump = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('div.sticky[class*="-bottom-5"]');
    if (!dlg || !foot) return null;
    const footTop = foot.getBoundingClientRect().top;
    const lines = [];
    const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const text = node.textContent ?? '';
      const parent = node.parentElement;
      if (text.trim() && parent && !foot.contains(parent)) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const byLine = new Map();
        for (let i = 0; i < text.length; i += 1) {
          range.setStart(node, i); range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (!r || r.height <= 0) continue;
          const key = Math.round(r.top);
          const line = byLine.get(key) ?? { top: r.top, bottom: r.bottom, h: r.height, text: '' };
          line.text += text[i]; byLine.set(key, line);
        }
        range.detach?.();
        byLine.forEach((l) => { if (l.bottom > footTop - 90 && l.top < footTop + 30) lines.push({ ...l, top: +l.top.toFixed(1), bottom: +l.bottom.toFixed(1), h: +l.h.toFixed(1) }); });
      }
      node = walker.nextNode();
    }
    return { scrollTop: +dlg.scrollTop.toFixed(1), footTop: +footTop.toFixed(1), lines: lines.sort((a,b)=>a.top-b.top) };
  });
  await p.getByTestId('pro-scroll-hint').click();
  await p.waitForTimeout(900);
  console.log(JSON.stringify(await dump(), null, 1));
  await p.waitForTimeout(300);
  console.log('AGAIN', JSON.stringify(await dump(), null, 1));
  const token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
  if (token) { const r = await fetch(`${url}/functions/v1/delete-my-account`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, apikey: anon, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null); console.log('cleanup1', r?.status);
    const r2 = await fetch(`${url}/functions/v1/delete_my_account`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, apikey: anon, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null); console.log('cleanup2', r2?.status); }
} finally { await browser.close(); }
