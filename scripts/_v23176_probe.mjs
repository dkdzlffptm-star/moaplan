/** v23.206 probe — 03d TravelBar 시차·예보 안내 · 06a-me-top 저장 안내 줄바꿈/불릿 · 05b-320-expanded 하드 컷 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* */ } };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ current: { temperature_2m: 6.1, weather_code: 3, is_day: 1 }, daily: { time: ['2026-12-31'], weather_code: [3], temperature_2m_max: [7], temperature_2m_min: [2], precipitation_probability_max: [10] } }) })).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  /* 03d */
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  await newBtn.click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
  await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
  await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined);
  await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const label of ['건너뛰기', '나중에', '닫기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); } }
  await p.waitForTimeout(900);
  for (const w of [390, 360]) {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 800 });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const T = await p.evaluate(() => {
      const tb = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const lt = document.querySelector('[data-testid="plan-local-time"]');
      const off = document.querySelector('[data-testid="plan-local-time-offset"]');
      const note = document.querySelector('[data-testid="travelbar-forecast-range-note"]');
      const pill = document.querySelector('[data-testid="travelbar-weather-note"]');
      const toast = document.querySelector('[data-testid="toast"]');
      const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
      return {
        tbH: tb ? Math.round(tb.getBoundingClientRect().height) : null,
        rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
        rowCW: row?.clientWidth, rowSW: row?.scrollWidth,
        lt: R(lt), ltText: lt ? (lt.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        off: off ? { text: (off.innerText ?? '').trim(), w: Math.round(off.getBoundingClientRect().width), lines: off.getClientRects().length } : null,
        ltLines: lt ? lt.getClientRects().length : null,
        note: note ? { text: (note.innerText ?? '').trim(), h: Math.round(note.getBoundingClientRect().height), sw: note.scrollWidth, cw: note.clientWidth } : null,
        pill: pill ? (pill.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        toast: toast ? { text: (toast.innerText ?? '').replace(/\s+/g, ' ').trim(), placement: toast.getAttribute('data-placement'), t: Math.round(toast.getBoundingClientRect().top), b: Math.round(toast.getBoundingClientRect().bottom), sw: toast.scrollWidth, cw: toast.clientWidth, h: Math.round(toast.getBoundingClientRect().height) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log('03d@' + w, JSON.stringify(T));
  }
  /* 06a-me-top */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const M = await p.evaluate(() => {
    const note = document.querySelector('[data-testid="me-storage-note"]');
    const span1 = note?.querySelector('span.block');
    const ul = document.querySelector('[data-testid="me-backup-trial-hint"]');
    const lis = [...(ul?.querySelectorAll('li') ?? [])].map((li) => { const r = li.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), text: (li.innerText ?? '').trim() }; });
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const navTop = nav ? Math.round(nav.getBoundingClientRect().top) : null;
    const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), sw: el.scrollWidth, cw: el.clientWidth }; };
    return {
      noteH: note ? Math.round(note.getBoundingClientRect().height) : null,
      noteText: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      span1Lines: span1 ? span1.getClientRects().length : null, span1: R(span1),
      spans: note ? [...note.querySelectorAll('span.block')].map((s) => ({ text: (s.innerText ?? '').trim(), lines: s.getClientRects().length, w: Math.round(s.getBoundingClientRect().width), sw: s.scrollWidth, cw: s.clientWidth })) : [],
      ul: R(ul), lis, navTop,
      docH: document.documentElement.scrollHeight,
    };
  });
  console.log('06a@390', JSON.stringify(M));
  await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await p.waitForTimeout(400);
  const M2 = await p.evaluate(() => {
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const navTop = nav ? Math.round(nav.getBoundingClientRect().top) : null;
    const items = [...document.querySelectorAll('[data-testid="me-backup-trial-hint"] li')].map((li) => { const r = li.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), text: (li.innerText ?? '').trim().slice(0, 20) }; });
    return { navTop, items, scrollY: Math.round(window.scrollY) };
  });
  console.log('06a@bottom', JSON.stringify(M2));
  /* 05b-320-expanded */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const hb = p.getByTestId('pro-scroll-hint');
  if (await hb.count()) { await hb.click().catch(() => undefined); await p.waitForTimeout(1200); }
  const J = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const footTop = foot ? foot.getBoundingClientRect().top : null;
    let cut = null;
    if (dlg && footTop != null) {
      const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        const t = (n.textContent ?? '').trim();
        const par = n.parentElement;
        if (t && par && !foot.contains(par)) {
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const rc of Array.from(rg.getClientRects())) {
            if (rc.height > 0 && rc.top < footTop - 1 && rc.bottom > footTop + 1) cut = { text: t.slice(0, 30), t: Math.round(rc.top), b: Math.round(rc.bottom) };
          }
        }
        n = walker.nextNode();
      }
    }
    const more = document.querySelector('[data-testid="pro-scroll-more"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const sum = document.querySelector('[data-testid="pro-terms-accordion"] summary');
    return { scrollTop: dlg ? Math.round(dlg.scrollTop) : null, footTop: footTop != null ? Math.round(footTop) : null, cut, more: more ? (more.innerText ?? '').trim() : null, hdrBottom: hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null, sumTop: sum ? Math.round(sum.getBoundingClientRect().top) : null, open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open, scrollW: document.documentElement.scrollWidth };
  });
  console.log('05b-320-expanded', JSON.stringify(J));
  await p.screenshot({ path: '/workspace/tmp/_v23176_probe_05b.png' });
  await p.keyboard.press('Escape').catch(() => undefined);
} finally {
  await browser.close();
  await server.close().catch(() => undefined);
}
