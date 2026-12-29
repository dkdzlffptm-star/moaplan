/**
 * v23.164 실측 프로브(데모) — 05b 320 가치 줄·계속 무료 줄 · 05 비교표 5째 칸 · 06a 단계 표기 · 06b 모달 · 05c 줄바꿈 · demo 안내 줄
 *   node scripts/_v23164_probe.mjs [tag]
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'run';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23164-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, pay: {}, me: {}, del: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const lineHelper = `(() => {
  window.__lines = (el) => {
    if (!el) return [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const map = new Map(); let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i += 1) {
        const ch = t[i]; if (!ch.trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const rect = r.getBoundingClientRect(); if (!rect.height) continue;
        const key = Math.round(rect.top / 4);
        const cur = map.get(key) ?? { top: Math.round(rect.top), text: '' };
        cur.text += ch; map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
  };
})()`;
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.waitForTimeout(700);
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.evaluate(lineHelper);

  /* 05b paywall */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const vs = document.querySelector('[data-testid="pro-vs-alt"]');
    const fb = document.querySelector('[data-testid="pro-pass-free-box"]');
    const fbs = fb?.querySelector('span:last-child');
    const rows = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), full: Boolean(dr && fr) && r.top >= dr.top - 1 && r.bottom <= fr.top + 1 }; });
    const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); const cs = getComputedStyle(li); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), col: cs.gridColumn }; });
    return {
      dlg: dr ? { top: Math.round(dr.top), h: Math.round(dr.height), sw: dlg.scrollWidth, cw: dlg.clientWidth } : null,
      vs: vs ? { lines: window.__lines(vs), h: Math.round(vs.getBoundingClientRect().height), text: (vs.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
      free: fb ? { text: (fb.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(fb.getBoundingClientRect().height), spanW: fbs ? Math.round(fbs.getBoundingClientRect().width) : null, spanSW: fbs?.scrollWidth, spanCW: fbs?.clientWidth, truncated: fbs ? fbs.scrollWidth > fbs.clientWidth : null, visible: Boolean(dr && fr) && fb.getBoundingClientRect().bottom <= fr.top + 1 } : null,
      rows, lis, footTop: fr ? Math.round(fr.top) : null, scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    out.pay[w] = await readPay();
    await p.screenshot({ path: path.join(SHOT, `pay-${w}-${TAG}.png`) });
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);

  /* 06a / 06b */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  out.me.banner = await p.evaluate(() => {
    const flow = document.querySelector('[data-testid="me-backup-flow"]');
    const note = document.querySelector('[data-testid="me-backup-login-demo-note"]');
    const nc = note ? getComputedStyle(note) : null;
    return {
      flow: flow ? [...flow.children].map((c) => ({ testid: c.getAttribute('data-testid'), step: c.getAttribute('data-step'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), badge: c.querySelector('span') ? (c.querySelector('span').innerText ?? '').trim() : null, h: Math.round(c.getBoundingClientRect().height) })) : null,
      demoNote: note ? { text: (note.innerText ?? '').trim(), bg: nc.backgroundColor, ring: nc.boxShadow, h: Math.round(note.getBoundingClientRect().height) } : null,
      body: (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    };
  });
  await p.screenshot({ path: path.join(SHOT, `me-${TAG}.png`) });
  /* banner open → collapse; open sheet via info */
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(950); }
  out.me.sheet = await p.evaluate(() => {
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    return {
      steps: steps ? { text: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(steps.getBoundingClientRect().height), kids: [...steps.querySelectorAll('[data-step]')].map((c) => ({ step: c.getAttribute('data-step'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(c.getBoundingClientRect().height) })) } : null,
      bar: bar ? [...bar.children].map((c) => getComputedStyle(c).backgroundColor) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(SHOT, `sheet-${TAG}.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 06b modal */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  out.me.account = await p.evaluate(() => ({
    note: (document.querySelector('[data-testid="me-guest-logout-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    noteLines: window.__lines(document.querySelector('[data-testid="me-guest-logout-note"]')),
    noteH: Math.round(document.querySelector('[data-testid="me-guest-logout-note"]')?.getBoundingClientRect().height ?? 0),
  }));
  await p.screenshot({ path: path.join(SHOT, `account-${TAG}.png`) });
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  out.del.step1 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const r = dlg.getBoundingClientRect();
    return { dlgH: Math.round(r.height), dlgTop: Math.round(r.top), h2: (dlg.querySelector('h2')?.innerText ?? '').trim(), h2Lines: window.__lines(dlg.querySelector('h2')), backupBtn: (dlg.querySelector('[data-testid="delete-backup-first"]')?.innerText ?? '').trim(), backupH: Math.round(dlg.querySelector('[data-testid="delete-backup-first"]')?.getBoundingClientRect().height ?? 0), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight };
  });
  await p.screenshot({ path: path.join(SHOT, `del1-${TAG}.png`) });
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(250); }
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(450); }
  out.del.step2 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    return { h2: (dlg.querySelector('h2')?.innerText ?? '').trim(), h2Lines: window.__lines(dlg.querySelector('h2')), dlgH: Math.round(dlg.getBoundingClientRect().height) };
  });
  await p.screenshot({ path: path.join(SHOT, `del2-${TAG}.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
} finally {
  writeFileSync(path.join(ROOT, 'qa-results', `_v23164_probe_${TAG}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
  if (server) await server.close();
}
