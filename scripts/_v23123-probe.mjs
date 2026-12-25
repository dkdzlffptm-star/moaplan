/**
 * v23.126 실측 프로브 — ① 05h 두 줄 라벨(12px) 폭/목적지 · ② 페이월 CTA 고지 상자 · ③ 토스트 lift ·
 * ④ 로그인 화면 게스트 백업 한 줄 · ⑥ 지도 폴백 힌트 폭(후보 문구 measureText).
 *   node scripts/_v23123-probe.mjs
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
try {
  /* ① 05h toggle + ③ toast lift */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.liveStatusNote.v1'); localStorage.removeItem('moaplan.liveHint.v1'); } catch { /* ignore */ } });
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: +r.width.toFixed(1), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const lbl = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const gl = group?.querySelector('label');
        const plane = gl?.querySelector('svg');
        const sw = gl?.querySelector('[role="switch"]');
        const pr = plane?.getBoundingClientRect(); const sr = sw?.getBoundingClientRect();
        const gr = group?.getBoundingClientRect(); const lr = live?.getBoundingClientRect(); const tr = st?.getBoundingClientRect(); const lbr = lbl?.getBoundingClientRect();
        return {
          live: box(live), dest: box(document.querySelector('[data-testid="plan-destination-open"]')), group: box(group),
          label: lbl ? { text: (lbl.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(lbl).fontSize), weight: getComputedStyle(lbl).fontWeight, lh: getComputedStyle(lbl).lineHeight, w: +lbr.width.toFixed(1) } : null,
          state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), weight: getComputedStyle(st).fontWeight, lh: getComputedStyle(st).lineHeight, color: getComputedStyle(st).color, w: +tr.width.toFixed(1) } : null,
          stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null, labelLeftGap: lr && lbr ? Math.round(lbr.left - lr.left) : null,
          planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null, groupRightPad: sr && gr ? Math.round(gr.right - sr.right) : null,
          destToGroup: (() => { const d = document.querySelector('[data-testid="plan-destination-open"]')?.getBoundingClientRect(); return d && gr ? Math.round(gr.left - d.right) : null; })(),
          rowL: (() => { const r = document.querySelector('[data-plan-destination]')?.getBoundingClientRect(); return r ? Math.round(r.left) : null; })(),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`== ① ${w}px`, JSON.stringify(H));
    }
    /* ③ toast lift — 390에서 토글 켜기 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.getByTestId('plan-live-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(700);
    const T = await p.evaluate(() => {
      const t = document.querySelector('[data-testid="toast"]');
      const bar = document.querySelector('.timeline-action-bar');
      const nav = document.querySelector('nav');
      const wrap = t?.parentElement;
      const r = t?.getBoundingClientRect(); const b = bar?.getBoundingClientRect(); const n = nav?.getBoundingClientRect();
      return {
        toast: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) } : null,
        place: t?.getAttribute('data-placement') ?? null, wrapBottom: wrap ? getComputedStyle(wrap).bottom : null,
        bar: b ? { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) } : null,
        nav: n ? { top: Math.round(n.top) } : null,
        text: (t?.innerText ?? '').replace(/\s+/g, ' ').trim() || null,
        overlap: r && b ? Math.round(Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top)) : null,
        gapToBar: r && b ? Math.round(b.top - r.bottom) : null,
      };
    });
    console.log('== ③ toast lift 390', JSON.stringify(T));
    await ctx.close();
  }

  /* ② paywall CTA */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
      await p.waitForTimeout(300);
      const P = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const dlg = document.querySelector('[role="dialog"]');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        let beta = null;
        if (dlg) { const clone = dlg.cloneNode(true); clone.querySelectorAll('details').forEach((d) => d.remove()); beta = ((clone.textContent ?? '').replace(/\s+/g, ' ').match(/베타/g) ?? []).length; }
        const wrap = document.querySelector('[data-testid="pro-cta-note-row"]')?.parentElement;
        const wrapTxt = (wrap?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, rBottom: dlg ? Math.round(dlg.getBoundingClientRect().bottom) : null, vh: window.innerHeight,
          cta: box('pro-trial-start'), nopay: box('pro-cta-nopay'), row: box('pro-cta-note-row'), chip: box('pro-cta-beta-chip'), note: box('pro-beta-note'), after: box('pro-cta-after'), hint: box('pro-iphone-webapp-hint'),
          nopayCount: (txt.match(/실제 결제 없음/g) ?? []).length, chipPhrase: (txt.match(/실결제 없음/g) ?? []).length, wrapPhrase: (wrapTxt.match(/실제? 결제 없음/g) ?? []).length,
          money: (txt.match(/3,900원/g) ?? []).length, beta, scrollW: document.documentElement.scrollWidth,
          rowLines: (() => { const r = document.querySelector('[data-testid="pro-cta-note-row"]'); return r ? Math.round(r.getBoundingClientRect().height) : null; })(),
        };
      });
      console.log(`== ② ${w}px`, JSON.stringify(P));
    }
    await ctx.close();
  }

  /* ④ login guest backup note */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.addInitScript(() => { try { if (!localStorage.getItem('moaplan.guestImport.v1')) localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'u_demo_moa', at: Date.now() })); } catch { /* ignore */ } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const L = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="login-guest-backup-note"]');
        if (!el) return null;
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), lines: Math.round(r.height / (parseFloat(cs.lineHeight) || 18)), scrollW: document.documentElement.scrollWidth };
      });
      console.log(`== ④ ${w}px`, JSON.stringify(L));
    }
    await ctx.close();
  }

  /* ⑥ fallback hint widths */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const M = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-switch-fallback-hint"]');
        if (!el) return null;
        const span = el.querySelector('span');
        const cs = getComputedStyle(span);
        const r = span.getBoundingClientRect();
        const canvas = document.createElement('canvas');
        const c = canvas.getContext('2d');
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const cands = [
          '지도는 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요',
          'Showing the basic map · switches automatically once connected',
          'Showing the basic map · switches automatically once connected · auto switch',
          'Google Maps unavailable — basic (OSM) · auto-switch when back',
          'Google Maps off — basic (OSM) · auto-switch when back',
        ].map((t) => ({ t, w: +c.measureText(t).width.toFixed(1) }));
        const pEl = el;
        const avail = pEl ? pEl.clientWidth - parseFloat(getComputedStyle(pEl).paddingLeft) - parseFloat(getComputedStyle(pEl).paddingRight) - 12 - 4 : null;
        return { vw: window.innerWidth, avail, text: (span.innerText ?? '').trim(), spanW: +r.width.toFixed(1), clientW: span.clientWidth, scrollW: span.scrollWidth, truncated: span.scrollWidth > span.clientWidth + 1, fs: cs.fontSize, weight: cs.fontWeight, h: Math.round(el.getBoundingClientRect().height), cands };
      });
      console.log(`== ⑥ ${w}px`, JSON.stringify(M));
    }
    await ctx.close();
  }
} catch (e) {
  console.log('ERR', e);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
