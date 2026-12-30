/** v23.171 미리 실측 — 05b 320 5째 칸 정렬 · 05b 390 가운데 유지 · 06a 배너(데모) 높이/줄 · 04b light */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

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
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23167-probe'); mkdirSync(SHOT, { recursive: true });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
const out = {};
const linesOf = (sel) => p.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const lines = new Map();
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent ?? '';
    for (let i = 0; i < t.length; i += 1) {
      const ch = t[i]; if (!ch.trim()) continue;
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
      const rect = r.getBoundingClientRect(); if (!rect.height) continue;
      const key = Math.round(rect.top / 4);
      const cur = lines.get(key) ?? { top: Math.round(rect.top), text: '' };
      cur.text += ch; lines.set(key, cur);
    }
  }
  return [...lines.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
}, sel);

try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(900);

  /* 05b paywall */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')];
    const rows = lis.map((li) => {
      const r = li.getBoundingClientRect();
      const cs = getComputedStyle(li);
      const kids = [...li.children].map((c) => { const cr = c.getBoundingClientRect(); return { text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(cr.left), r: Math.round(cr.right), t: Math.round(cr.top), b: Math.round(cr.bottom), w: Math.round(cr.width) }; });
      return { h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), disp: cs.display, jc: cs.justifyContent, kids };
    });
    return { dlg: dr ? { top: Math.round(dr.top), h: Math.round(dr.height), sw: dlg.scrollWidth, cw: dlg.clientWidth } : null, rows, scrollW: document.documentElement.scrollWidth };
  });
  for (const [w, h] of [[390, 844], [360, 800], [320, 568], [341, 700]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(200);
    const P = await readPay();
    await p.screenshot({ path: path.join(SHOT, `05b-${w}.png`) });
    out[`pay${w}`] = P;
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* 06a me banner (demo expanded) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  await p.screenshot({ path: path.join(SHOT, '06a-demo-390.png') });
  out.banner = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const br = b?.getBoundingClientRect();
    const body = document.querySelector('[data-testid="guest-warning-body"]');
    const pBody = body?.querySelector('p');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const demo = document.querySelector('[data-testid="guest-link-demo-note"]');
    const note = document.querySelector('[data-testid="guest-warn-login-note"]');
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const btn = card?.querySelector('button');
    const r = (el) => el ? { t: Math.round(el.getBoundingClientRect().top), b: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null;
    return {
      banner: r(b),
      bodyP: { ...r(pBody), lines: pBody ? Math.round(pBody.getBoundingClientRect().height / parseFloat(getComputedStyle(pBody).lineHeight)) : null, lh: pBody ? getComputedStyle(pBody).lineHeight : null },
      note: note ? { ...r(note), text: (note.innerText ?? '').trim() } : null,
      next: next ? { ...r(next), text: (next.innerText ?? '').trim() } : null,
      demo: demo ? { ...r(demo), text: (demo.innerText ?? '').trim() } : null,
      card: r(card), firstBtn: r(btn), vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.bannerLines = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-warning-body"] p');
    if (!el) return null;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const lines = new Map(); let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i += 1) {
        const ch = t[i]; if (!ch.trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const rect = r.getBoundingClientRect(); if (!rect.height) continue;
        const key = Math.round(rect.top / 4);
        const cur = lines.get(key) ?? { top: Math.round(rect.top), text: '' };
        cur.text += ch; lines.set(key, cur);
      }
    }
    return [...lines.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
  });
  for (const [w, h] of [[360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    await p.screenshot({ path: path.join(SHOT, `06a-demo-${w}.png`) });
    out[`banner${w}`] = await p.evaluate(() => {
      const b = document.querySelector('[data-testid="guest-save-warning"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const btn = card?.querySelector('button');
      const r = (el) => el ? { t: Math.round(el.getBoundingClientRect().top), b: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height) } : null;
      return { banner: r(b), card: r(card), firstBtn: r(btn), scrollW: document.documentElement.scrollWidth };
    });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* 00-home footer row (guest demo: light) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  out.home = await p.evaluate(() => {
    const row = document.querySelector('[data-testid="home-footer-row"]');
    const pwa = document.querySelector('[data-testid="home-pwa-hint"]');
    const store = document.querySelector('[data-testid="home-store-footer"]');
    const r = (el) => el ? { l: Math.round(el.getBoundingClientRect().left), r: Math.round(el.getBoundingClientRect().right), t: Math.round(el.getBoundingClientRect().top), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null;
    return { row: r(row), pwa: r(pwa), store: r(store), nearFab: row?.getAttribute('data-footer-near-fab'), scrollW: document.documentElement.scrollWidth };
  });

  out.errors = errors;
  writeFileSync(path.join(SHOT, 'probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 6000));
} catch (e) {
  console.error('FATAL', e);
} finally {
  await browser.close();
  if (server) await server.close();
}
