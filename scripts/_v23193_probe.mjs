import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.PROBE_BASE ?? 'http://127.0.0.1:4173';
const server = process.env.PROBE_BASE ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const out = {};
try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 200)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const M = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }; };
      const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const restore = document.querySelector('[data-testid="me-restore-file"]');
      const google = document.querySelector('[data-testid="me-backup-login"]');
      const alt = document.querySelector('[data-testid="me-backup-google-alt"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const sub = card?.querySelector('p.text-ink-soft');
      const guestLine = document.querySelector('[data-testid="me-backup-guest-line"]');
      const exportBtn = document.querySelector('[data-testid="me-backup-export"]');
      const kakao = document.querySelector('[data-testid="me-backup-login-kakao"]');
      const orEl = document.querySelector('[data-testid="me-backup-login-or"]');
      const note = document.querySelector('[data-testid="me-storage-note"]');
      const warn = document.querySelector('[data-testid="guest-save-warning"]');
      let cands = null;
      if (alt) {
        const span = alt.querySelector('span.min-w-0');
        const host = span ?? alt;
        const cs = getComputedStyle(span ?? alt);
        const mk = (txt) => {
          const el = document.createElement('span');
          el.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};letter-spacing:${cs.letterSpacing}`;
          el.textContent = txt;
          document.body.appendChild(el);
          const w = Math.round(el.getBoundingClientRect().width * 10) / 10;
          el.remove();
          return w;
        };
        const variants = [
          '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭',
          '또는 · Google은 지금 일정 그대로 — 백업 없이 1탭',
          '또는 · Google은 백업 없이 1탭으로 이어져요',
          '또는 · Google은 지금 일정 그대로',
          '또는 · Google은 그대로 이어져요 — 백업 없이 1탭',
          '또는 · Google은 이어져요 — 백업 없이 1탭',
          '또는 · Google은 지금 그대로 — 백업 없이 1탭',
        ];
        cands = { spanW: span ? Math.round(span.getBoundingClientRect().width) : null, hostW: Math.round(host.getBoundingClientRect().width), variants: variants.map((v) => ({ t: v, w: mk(v) })) };
      }
      return {
        ul: rr(ul), card: rr(card), restore: rr(restore), google: rr(google), alt: rr(alt), altText: alt ? (alt.innerText ?? '').replace(/\s+/g, ' ').trim() : null, altLines: alt ? alt.getClientRects().length : null,
        nav: nav ? { t: Math.round(nav.getBoundingClientRect().top) } : null,
        subText: sub ? sub.innerText : null, sub: rr(sub),
        guestLine: rr(guestLine), guestLineLines: guestLine ? guestLine.getClientRects().length : null, guestLineSW: guestLine?.scrollWidth ?? null, guestLineCW: guestLine?.clientWidth ?? null,
        flow: rr(document.querySelector('[data-testid="me-backup-flow"]')),
        exportBtn: rr(exportBtn), kakao: rr(kakao), orEl: rr(orEl), note: rr(note), warn: rr(warn),
        lis: [...(ul?.querySelectorAll('li') ?? [])].map((li) => rr(li)),
        cands, scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: `qa-results/_probe93_me_${vp.width}.png` });
    const warnT = p.getByTestId('guest-warning-toggle').first();
    if (await warnT.count()) { await warnT.click().catch(() => undefined); await p.waitForTimeout(600); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
    const B = await p.evaluate(() => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const navTop = nav ? nav.getBoundingClientRect().top : null;
      const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
      const restore = document.querySelector('[data-testid="me-restore-file"]');
      const alt = document.querySelector('[data-testid="me-backup-google-alt"]');
      const google = document.querySelector('[data-testid="me-backup-login"]');
      const banner = document.querySelector('[data-testid="guest-save-warning"]');
      /* text rects crossing the tab bar top line */
      const crossing = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        const t = (n.textContent ?? '').trim();
        const par = n.parentElement;
        if (t && par && navTop != null && !nav.contains(par)) {
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const rc of Array.from(rg.getClientRects())) {
            if (rc.height > 0 && rc.top < navTop - 1 && rc.bottom > navTop + 1) crossing.push({ t: t.slice(0, 30), top: Math.round(rc.top), b: Math.round(rc.bottom) });
          }
          rg.detach?.();
        }
        n = walker.nextNode();
      }
      const note = document.querySelector('[data-testid="me-storage-note"]');
      return { banner: rr(banner), navTop, restore: rr(restore), ul: rr(ul), lis: [...(ul?.querySelectorAll('li') ?? [])].map((li) => rr(li)), alt: rr(alt), google: rr(google), note: rr(note), crossing, nextBtn: rr(document.querySelector('[data-testid="guest-warn-next"]')), body: rr(document.querySelector('[data-testid="guest-warning-body"]')), scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: `qa-results/_probe93_banner_${vp.width}.png` });
    out[vp.width] = { M, B, errs };
    await ctx.close();
  }

  /* 320 paywall expanded */
  {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const hb = p.getByTestId('pro-scroll-hint');
    if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1000); }
    const J = await p.evaluate(() => {
      const basis = document.querySelector('[data-testid="pro-free-basis"]');
      const sp = basis?.querySelector('span');
      const note = document.querySelector('[data-testid="pro-free-note"]');
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }; };
      let variants = null;
      if (sp) {
        const cs = getComputedStyle(sp);
        const mk = (txt) => {
          const el = document.createElement('span');
          el.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:${cs.font};letter-spacing:${cs.letterSpacing};font-weight:${cs.fontWeight}`;
          el.textContent = txt;
          document.body.appendChild(el);
          const w = Math.round(el.getBoundingClientRect().width * 10) / 10;
          el.remove();
          return w;
        };
        const vs = [
          '무료는 이 기기 기준 · 항목별 한도는 위 표 참고',
          '무료는 이 기기 기준 · 항목별 한도는 위 표 참고 참고',
          '무료는 이 기기 기준 · 항목별 한도는 위 표 참고와 같아요',
          '무료 한도는 이 기기 기준 · 항목별 한도는 위 비교표 참고',
          '무료는 이 기기 기준 · 항목별 한도는 위 표 참고 그대로',
        ];
        variants = { text: sp.innerText, sw: sp.scrollWidth, cw: sp.clientWidth, nowrapW: mk(sp.innerText), candidates: vs.map((v) => ({ t: v, w: mk(v) })) };
      }
      const fair = document.querySelector('[data-testid="pro-fair-use"]');
      return { basis: rr(basis), note: rr(note), basisSW: basis?.scrollWidth, basisCW: basis?.clientWidth, variants, fair: fair ? (fair.innerText ?? '').replace(/\s+/g, ' ').trim() : null, fairRect: rr(fair), dlg: rr(document.querySelector('[role="dialog"]')), scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: 'qa-results/_probe93_paywall_320.png' });
    out.paywall320 = J;
    await ctx.close();
  }

  /* 360 · 390 plan header title right gap */
  for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    const card = p.getByTestId('plan-card').first();
    if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(1800); }
    const H = await p.evaluate(() => {
      const h1 = document.querySelector('[data-testid="plan-header"] h1');
      const pdf = document.querySelector('[data-testid="plan-pdf"]');
      if (!h1 || !pdf) return null;
      const rg = document.createRange(); rg.selectNodeContents(h1);
      const rects = Array.from(rg.getClientRects()).map((r) => ({ l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }));
      const maxRight = Math.max(...rects.map((r) => r.r));
      const pr = pdf.getBoundingClientRect();
      const cs = getComputedStyle(h1);
      return { title: h1.innerText, lines: rects.length, rects, maxRight, pdfL: Math.round(pr.left), gap: Math.round(pr.left - maxRight), h1Box: { l: Math.round(h1.getBoundingClientRect().left), r: Math.round(h1.getBoundingClientRect().right) }, pr: cs.paddingRight, fs: cs.fontSize, scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: `qa-results/_probe93_plan_${vp.width}.png` });
    out[`plan${vp.width}`] = H;
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
