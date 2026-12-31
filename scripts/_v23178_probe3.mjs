import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const BASE = 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
  await ctx.addInitScript(() => {
    window.__rafLog = [];
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => {
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('div.sticky[class*="-bottom-5"]');
      const st = () => dlg ? { top: +dlg.scrollTop.toFixed(1), h: dlg.clientHeight, sh: dlg.scrollHeight, footTop: foot ? +foot.getBoundingClientRect().top.toFixed(1) : null, footH: foot ? +foot.getBoundingClientRect().height.toFixed(1) : null, more: !!document.querySelector('[data-testid="pro-scroll-more"]'), hint: !!document.querySelector('[data-testid="pro-scroll-hint"]'), accOpen: document.querySelector('[data-testid="pro-terms-accordion"]')?.open, accTop: document.querySelector('[data-testid="pro-terms-accordion"]') ? +document.querySelector('[data-testid="pro-terms-accordion"]').getBoundingClientRect().top.toFixed(1) : null } : null;
      const b = st(); const tw0 = window.__tw.length;
      try { cb(t); } finally {
        let sim = null;
        try {
          const d = document.querySelector('[role="dialog"]');
          const ft = d?.querySelector('div.sticky[class*="-bottom-5"]');
          if (d && ft) {
            const fT = ft.getBoundingClientRect().top; const lines = [];
            const wk = document.createTreeWalker(d, NodeFilter.SHOW_TEXT); let nd = wk.nextNode();
            while (nd) { const tx = nd.textContent ?? ''; const pe = nd.parentElement;
              if (tx.trim() && pe && !ft.contains(pe)) { const rg = document.createRange(); rg.selectNodeContents(nd);
                const cross = Array.from(rg.getClientRects()).find((r) => r.height > 0 && r.top < fT - 1 && r.bottom > fT + 1);
                if (cross) { sim = { cross: tx.slice(0, 24), top: cross.top, bottom: cross.bottom, fT }; break; }
                const byLine = new Map();
                for (let i = 0; i < tx.length; i += 1) { rg.setStart(nd, i); rg.setEnd(nd, i + 1); const r = rg.getBoundingClientRect(); if (!r || r.height <= 0) continue; const k = Math.round(r.top); const ln = byLine.get(k) ?? { top: r.top, bottom: r.bottom, text: '' }; ln.text += tx[i]; byLine.set(k, ln); }
                rg.detach?.(); byLine.forEach((l) => lines.push(l)); }
              nd = wk.nextNode(); }
            const vis = lines.filter((l) => l.bottom <= fT + 1 && l.bottom > fT - 80).sort((a, b) => a.bottom - b.bottom);
            const last = vis[vis.length - 1];
            sim = sim ?? { fT, last: last ? { top: +last.top.toFixed(1), bottom: +last.bottom.toFixed(1), text: last.text } : null, re: last ? /[—–\-·,]\s*$/.test(last.text.trim()) : null, n: lines.length };
          }
        } catch (e) { sim = String(e); }
        window.__rafLog.push({ b, a: st(), twInCb: window.__tw.length - tw0, sim });
      }
    });
  });
  await ctx.addInitScript(() => {
    window.__st = [];
    const desc = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
    Object.defineProperty(Element.prototype, 'scrollTop', {
      get() { return desc.get.call(this); },
      set(v) { if (this.getAttribute && this.getAttribute('role') === 'dialog') window.__st.push([Math.round(performance.now()), v, new Error().stack.split('\n').slice(1,3).join(' | ').slice(0,160)]); desc.set.call(this, v); },
      configurable: true,
    });
    window.__tw = [];
    const orig = document.createTreeWalker.bind(document);
    document.createTreeWalker = (...a) => { window.__tw.push(Math.round(performance.now())); return orig(...a); };
  });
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
  await p.evaluate(() => { window.__log = []; const d = document.querySelector('[role="dialog"]'); d.addEventListener('scroll', () => window.__log.push([Math.round(performance.now()), +d.scrollTop.toFixed(1), [...document.querySelectorAll('[data-testid="pro-scroll-more"],[data-testid="pro-scroll-hint"]')].map(e=>e.getAttribute('data-testid')).join(',')]), true); });
  await p.getByTestId('pro-scroll-hint').click();
  await p.waitForTimeout(900);
  console.log('LOG', JSON.stringify(await p.evaluate(() => window.__log))); console.log('RAF', JSON.stringify(await p.evaluate(() => window.__rafLog.slice(-4)))); console.log('ST', JSON.stringify(await p.evaluate(() => window.__st.slice(-12))));
  const sim = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg.querySelector('div.sticky[class*="-bottom-5"]');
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
        const rects = Array.from(range.getClientRects());
        const crossing = rects.find((r) => r.height > 0 && r.top < footTop - 1 && r.bottom > footTop + 1);
        if (crossing) return { crossing: { t: text.slice(0, 30), top: crossing.top, bottom: crossing.bottom }, footTop };
        const byLine = new Map();
        for (let i = 0; i < text.length; i += 1) {
          range.setStart(node, i); range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (!r || r.height <= 0) continue;
          const key = Math.round(r.top);
          const line = byLine.get(key) ?? { top: r.top, bottom: r.bottom, text: '' };
          line.text += text[i]; byLine.set(key, line);
        }
        range.detach?.();
        byLine.forEach((l) => lines.push(l));
      }
      node = walker.nextNode();
    }
    const visible = lines.filter((l) => l.bottom <= footTop + 1 && l.bottom > footTop - 80).sort((a, b) => a.bottom - b.bottom);
    const last = visible[visible.length - 1];
    return { footTop, last: last ? { top: last.top, bottom: last.bottom, text: last.text } : null, regex: last ? /[—–\-·,]\s*$/.test(last.text.trim()) : null };
  });
  console.log(JSON.stringify(sim, null, 1));
} finally { await browser.close(); }
