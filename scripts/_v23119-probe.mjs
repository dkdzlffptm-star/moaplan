/** v23.124 probe — 변경 화면 실측(개발용). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23119-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
};
const log = (name, v) => console.log('PROBE ' + name + ' :: ' + JSON.stringify(v));

try {
  /* 1) 05h hint in first viewport */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(1800); }
    await p.waitForTimeout(700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-single-place-hint"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const bar = document.querySelector('[data-testid="map-controls-bar"]')?.getBoundingClientRect();
        const head = document.querySelector('[data-testid="route-map-title"]')?.closest('div.flex.items-center.justify-between')?.getBoundingClientRect();
        const inNote = Boolean(el.closest('[data-testid="map-note"]'));
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: window.innerHeight, barTop: bar ? Math.round(bar.top) : null, headBottom: head ? Math.round(head.bottom) : null, inNote, right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
      });
      log(`05h-${w}`, H);
      await p.screenshot({ path: path.join(OUT, `05h-${w}.png`) });
    }
    await ctx.close();
  }

  /* 2) 03c badges + detail */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('map-note').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const toggle = p.getByTestId('map-meta-toggle').first();
      if (await toggle.count()) { await toggle.click().catch(() => undefined); await p.waitForTimeout(900); }
      const B0 = await p.evaluate(() => {
        const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => { const r = b.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) }; });
        const row = document.querySelector('[data-testid="map-badges"]')?.getBoundingClientRect();
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        return { n: badges.length, rows: [...new Set(badges.map((b) => b.t))].length, gap: badges.length > 1 ? badges[1].l - badges[0].r : null, rowH: row ? Math.round(row.height) : null, noteH: note ? Math.round(note.height) : null };
      });
      log(`03c-open-${w}`, B0);
      const src = p.getByTestId('map-badge-source').first();
      if (await src.count()) { await src.click().catch(() => undefined); await p.waitForTimeout(600); }
      const B1 = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="map-badge-detail"]');
        if (!d) return null;
        const r = d.getBoundingClientRect();
        const cs = getComputedStyle(d);
        const strong = d.querySelector('strong');
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        return { text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), mt: getComputedStyle(d).marginTop, py: cs.paddingTop, lh: cs.lineHeight, strong: strong ? (strong.innerText ?? '').trim() : null, sw: strong ? getComputedStyle(strong).fontWeight : null, noteH: note ? Math.round(note.height) : null, scrollW: document.documentElement.scrollWidth };
      });
      log(`03c-detail-${w}`, B1);
      if (w === 390) await p.screenshot({ path: path.join(OUT, `03c-detail-390.png`) });
    }
    await ctx.close();
  }

  /* 3) paywall geometry */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(350);
      const P = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
        const dlg = document.querySelector('[role="dialog"]');
        const h2 = dlg?.querySelector('h2');
        const badge = dlg?.querySelector('span.rounded-full');
        const cta = dlg?.querySelector('.sticky');
        return {
          dlg: dlg ? { t: Math.round(dlg.getBoundingClientRect().top), b: Math.round(dlg.getBoundingClientRect().bottom) } : null,
          badgeH: badge ? Math.round(badge.getBoundingClientRect().height) : null,
          h2: h2 ? { t: Math.round(h2.getBoundingClientRect().top), b: Math.round(h2.getBoundingClientRect().bottom), h: Math.round(h2.getBoundingClientRect().height) } : null,
          pos: box('pro-positioning'), option: box('pro-option-team'), example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'),
          glance: box('pro-compare-glance'), baseline: box('pro-free-baseline'), unlocks: box('pro-pass-unlocks'), previews: box('pro-sample-previews'), terms: box('pro-terms-accordion'), cta: box('pro-trial-start'), ctaWrap: cta ? { t: Math.round(cta.getBoundingClientRect().top) } : null,
          lis: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => Math.round(li.getBoundingClientRect().height)),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      log(`paywall-${w}`, P);
      await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
    }
    await ctx.close();
  }

  /* 4) guest sheet + restore prompt */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    const S = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
      const spans = [...document.querySelectorAll('[data-testid="guest-sheet-backup-path"] > span')].map((s) => { const cs = getComputedStyle(s, '::before'); return { text: (s.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(s.getBoundingClientRect().height), beforeContent: cs.content, beforeW: cs.width, beforeH: cs.height }; });
      return { h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, path: one('guest-sheet-backup-path'), help: one('guest-sheet-path-help'), spans, steps: one('guest-sheet-steps'), scrollW: document.documentElement.scrollWidth };
    });
    log('guest-sheet-390', S);
    await p.screenshot({ path: path.join(OUT, 'guest-sheet-390.png') });
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    const G = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom) }; };
      return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, body: one('guest-restore-body'), steps: one('guest-restore-steps'), check: one('guest-restore-check'), file: one('guest-restore-file'), note: one('guest-restore-note'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), later: one('guest-restore-later'), scrollW: document.documentElement.scrollWidth };
    });
    log('restore-prompt-390', G);
    await p.screenshot({ path: path.join(OUT, 'restore-prompt-390.png') });
    await ctx.close();
  }

  /* 5) receipt limit-soon + AI limit-soon */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const planId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
    await p.evaluate((id) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, '2'); localStorage.setItem('moaplan.free.ai.v1.u_demo_moa', '1'); } catch { /* ignore */ } }, planId);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1900);
    const splitTab = p.getByTestId('plan-subtab-split');
    if (await splitTab.count()) { await splitTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
    const cta = p.getByTestId('receipt-scan-cta').first();
    if (await cta.count()) { await cta.click().catch(() => undefined); await p.waitForTimeout(1100); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const R = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), right: Math.round(r.right) }; };
        return { soon: one('receipt-limit-soon'), reached: one('receipt-limit-reached'), free: one('receipt-free-limit'), photoBtn: one('receipt-photo-button'), scrollW: document.documentElement.scrollWidth, planId: (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '' };
      });
      log(`receipt-soon-${w}`, R);
      if (w === 390) await p.screenshot({ path: path.join(OUT, 'receipt-soon-390.png') });
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
    await p.getByTestId('plan-tools').click().catch(() => undefined);
    await p.waitForTimeout(800);
    await p.getByTestId('more-ai-fill').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const A = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), right: Math.round(r.right) }; };
      return { soon: one('ai-limit-soon'), free: one('ai-free-limit'), run: Boolean(document.querySelector('[data-testid="ai-run"]')), scrollW: document.documentElement.scrollWidth };
    });
    log('ai-soon-390', A);
    await p.screenshot({ path: path.join(OUT, 'ai-soon-390.png') });
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
