/**
 * v23.121 사전 계측 프로브(데모 빌드) — 헤더 폭 · 페이월 2열 예시 높이/줄수 · 폴백 힌트 폭.
 *   node scripts/_v23120-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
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
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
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
try {
  /* 1. 헤더 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (r) => r.abort());
    await enterGuest(p);
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        return {
          dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
          controls: box(document.querySelector('[data-testid="plan-top-controls"]')),
          live: box(live), liveText: (live?.textContent ?? '').replace(/\s+/g, ' ').trim(), liveAria: live?.getAttribute('aria-label'),
          liveSpans: live ? [...live.children].map((c) => ({ tag: c.tagName, text: (c.textContent ?? '').trim(), w: Math.round(c.getBoundingClientRect().width), h: Math.round(c.getBoundingClientRect().height) })) : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`HEADER ${w}`, JSON.stringify(H));
    }
    await ctx.close();
  }
  /* 2. 페이월 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1100);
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
        const cta = dlg?.querySelector('.sticky');
        const linesOf = (el) => (el ? [...el.querySelectorAll('p')].map((q) => ({ text: (q.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(q.getBoundingClientRect().height), w: Math.round(q.getBoundingClientRect().width), sw: q.scrollWidth })) : null);
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
          dlgScrollH: dlg?.scrollHeight, dlgClientH: dlg?.clientHeight,
          badgeH: (() => { const b = dlg?.querySelector('span.rounded-full'); return b ? Math.round(b.getBoundingClientRect().height) : null; })(),
          option: box('pro-option-team'), example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'),
          glance: box('pro-compare-glance'), baseline: box('pro-free-baseline'), unlocks: box('pro-pass-unlocks'),
          previews: box('pro-sample-previews'), terms: box('pro-terms-accordion'),
          ctaWrap: cta ? { t: Math.round(cta.getBoundingClientRect().top), h: Math.round(cta.getBoundingClientRect().height) } : null,
          freeLines: linesOf(document.querySelector('[data-testid="pro-pass-free-box"]')),
          paidLines: linesOf(document.querySelector('[data-testid="pro-pass-paid-box"]')),
          money: (txt.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`PAYWALL ${w}`, JSON.stringify(P));
    }
    await ctx.close();
  }
  /* 3. 폴백 힌트 폭 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (r) => r.abort());
    await enterGuest(p);
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      for (let i = 0; i < 12; i += 1) {
        if (await p.getByTestId('map-note').count()) break;
        await p.evaluate(() => window.scrollBy(0, 320));
        await p.waitForTimeout(250);
      }
      const M = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        if (!el) return null;
        const sp = el.querySelector('span');
        const r = el.getBoundingClientRect();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), sw: sp?.scrollWidth, cw: sp?.clientWidth, fs: parseFloat(getComputedStyle(el).fontSize) };
      });
      console.log(`FALLBACK ${w}`, JSON.stringify(M));
    }
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
