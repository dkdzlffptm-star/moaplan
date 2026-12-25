/** v23.131 후보 측정 프로브 — ① 홈 하단 여백(링크 줄↔FAB↔탭바) · ② 05h '상태만' 알약 내부 여백/아이콘 · ③ 페이월 아코디언 본문 색 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23131_probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4177';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4177, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
};

try {
  /* ① 홈 하단 여백 (390×844 · 360×800) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const M = await p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const nav = [...document.querySelectorAll('nav')].map((n) => { const r = n.getBoundingClientRect(); const c = n.firstElementChild?.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), inner: c ? Math.round(c.top) : null }; })[0];
        const row = box('[data-testid="home-footer-row"]');
        const store = box('[data-testid="home-store-footer"]');
        const pwa = box('[data-testid="home-pwa-hint"]');
        const fab = box('[data-testid="home-new-plan"]');
        const ex = box('[data-testid="home-example-toggle"]');
        const lastCard = (() => { const els = [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')]; const e = els[els.length - 1]; if (!e) return null; const r = e.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; })();
        const main = document.querySelector('main');
        const mcs = main ? getComputedStyle(main) : null;
        return {
          vh: window.innerHeight, scrollH: document.documentElement.scrollHeight, scrollY: Math.round(window.scrollY),
          ex, lastCard, row, store, pwa, fab, nav,
          mainPadB: mcs?.paddingBottom,
          gaps: {
            exToRow: ex && row ? row.t - ex.b : null,
            rowToFab: row && fab ? fab.t - row.b : null,
            fabToNav: fab && nav ? nav.t - fab.b : null,
            rowToNav: row && nav ? nav.t - row.b : null,
            cardToRow: lastCard && row ? row.t - lastCard.b : null,
          },
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`①-${w} home`, JSON.stringify(M));
      await p.screenshot({ path: path.join(OUT, `home-${w}.png`) });
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await p.waitForTimeout(400);
      const M2 = await p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const row = box('[data-testid="home-footer-row"]'); const fab = box('[data-testid="home-new-plan"]');
        const nav = [...document.querySelectorAll('nav')].map((n) => { const r = n.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom) }; })[0];
        return { scrollY: Math.round(window.scrollY), row, fab, nav, rowToFab: row && fab ? fab.t - row.b : null };
      });
      console.log(`①-${w} home-bottom`, JSON.stringify(M2));
      await p.screenshot({ path: path.join(OUT, `home-bottom-${w}.png`) });
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* ② 05h '위치 공유 / 상태만' 알약 내부 + ③ 페이월 아코디언 (같은 세션) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(() => {
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const icon = document.querySelector('[data-testid="plan-live-state-icon"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const dest = document.querySelector('[data-testid="plan-destination-open"]');
        const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
        const row = st?.parentElement;
        const lr = rect(live); const ir = rect(icon); const sr = rect(st); const br = rect(lb); const rr = rect(row); const gr = rect(group);
        return {
          live: lr, dest: rect(dest), group: gr, travel: rect(travel), label: br, state: sr, icon: ir, row: rr,
          iconToRight: lr && ir ? Math.round((lr.r - ir.r) * 10) / 10 : null,
          labelToRight: lr && br ? Math.round((lr.r - br.r) * 10) / 10 : null,
          stateLeft: lr && sr ? Math.round((sr.l - lr.l) * 10) / 10 : null,
          rowLeft: lr && rr ? Math.round((rr.l - lr.l) * 10) / 10 : null,
          rowRight: lr && rr ? Math.round((lr.r - rr.r) * 10) / 10 : null,
          stateToIcon: sr && ir ? Math.round((ir.l - sr.r) * 10) / 10 : null,
          iconToBottom: lr && ir ? Math.round((lr.b - ir.b) * 10) / 10 : null,
          iconToTop: lr && ir ? Math.round((ir.t - lr.t) * 10) / 10 : null,
          buttonPadL: lr && sr ? Math.round((sr.l - lr.l) * 10) / 10 : null,
          iconSize: icon ? { attrW: icon.getAttribute('width'), attrH: icon.getAttribute('height') } : null,
          headerH: (() => { const hd = live?.closest('header') || live?.closest('div[class*="sticky"]'); return null; })(),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`②-${w} 05h`, JSON.stringify(H));
      await p.screenshot({ path: path.join(OUT, `h-${w}.png`), clip: { x: 0, y: 0, width: w, height: 120 } });
    }
    /* 페이월 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    const proBtn = p.locator('header button').first();
    await proBtn.click().catch(() => undefined);
    await p.waitForTimeout(900);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const T = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        if (!d) return null;
        const g = d.querySelector('[data-testid="pro-terms-groups"]');
        const li = d.querySelector('li');
        const head = d.querySelector('[data-testid="pro-terms-group-now"] p');
        const sum = d.querySelector('summary');
        const dlg = document.querySelector('[role="dialog"]');
        const r = d.getBoundingClientRect();
        const cs = (el) => el ? getComputedStyle(el) : null;
        return {
          open: d.open, h: Math.round(r.height), w: Math.round(r.width),
          groupColor: cs(g)?.color, liColor: cs(li)?.color, liFs: cs(li)?.fontSize, liLh: cs(li)?.lineHeight, liWeight: cs(li)?.fontWeight,
          headColor: cs(head)?.color, headWeight: cs(head)?.fontWeight, sumColor: cs(sum)?.color, sumFs: cs(sum)?.fontSize,
          liCount: d.querySelectorAll('li').length,
          scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollH: dlg ? dlg.scrollHeight : null, clientH: dlg ? dlg.clientHeight : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`③-${w} paywall`, JSON.stringify(T));
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(350);
      await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await new Promise((res) => server.httpServer.close(res));
}
