/** v23.203 probe — 측정용 임시 스크립트 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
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
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);

  /* ---- map multi ---- */
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) {
    const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
    if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
  }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  const cnt = await exCards.count();
  for (let i = 0; i < cnt; i += 1) {
    const t = (await exCards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; }
  }
  await p.waitForTimeout(2500);
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('plan-subtab-map').count()) break; await p.waitForTimeout(400); }
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.waitForTimeout(400); }
  const measure = (tag) => p.evaluate((tag) => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height), w: Math.round(b.width) }; };
    const header = document.querySelector('header.sticky');
    const title = document.querySelector('[data-testid="route-map-title"]');
    const card = title?.closest('.card');
    const bar = document.querySelector('.timeline-action-bar');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const segs = document.querySelector('[data-testid="route-map-segments"]');
    return { tag, scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight,
      header: r(header), card: r(card), title: r(title), segs: r(segs), bar: r(bar), nav: r(nav), scrollW: document.documentElement.scrollWidth,
      headerCS: header ? { pos: getComputedStyle(header).position, top: getComputedStyle(header).top } : null };
  }, tag);
  for (const [w, h] of [[360, 800], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    console.log('MAP-after-tab', w, JSON.stringify(await measure('after-tab')));
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(600);
    console.log('MAP-bottom', w, JSON.stringify(await measure('bottom')));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(500);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ---- 05b 320 expanded ---- */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1100);
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(550);
  const hintBtn = p.getByTestId('pro-scroll-hint');
  if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(1100); }
  const P320 = await p.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const dlg = q('[role="dialog"]');
    const bar = dlg?.querySelector('div.sticky');
    const acc = q('[data-testid="pro-terms-accordion"]');
    const now = q('[data-testid="pro-terms-group-now"]');
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-group-now"] li')];
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    return { dlg: r(dlg), scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, bar: r(bar), barCS: bar ? { beforeH: getComputedStyle(bar, '::before').height, beforeBg: getComputedStyle(bar, '::before').backgroundImage, beforeTop: getComputedStyle(bar, '::before').top } : null,
      acc: r(acc), now: r(now), lis: lis.map((li) => ({ t: li.innerText.slice(0, 20), r: r(li) })) };
  });
  console.log('05b-320', JSON.stringify(P320));
  /* status row 320 collapsed */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const SR = await p.evaluate(() => {
    const row = document.querySelector('[data-testid="pro-status-now-row"]');
    const now = document.querySelector('[data-testid="pro-status-now"]');
    const launch = document.querySelector('[data-testid="pro-status-launch"]');
    const dots = [...(row?.querySelectorAll('span.rounded-full') ?? [])].map((d) => ({ cls: d.className, r: Math.round(d.getBoundingClientRect().width), disp: getComputedStyle(d).display }));
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), left: Math.round(b.left), right: Math.round(b.right), h: Math.round(b.height) }; };
    return { row: r(row), now: r(now), launch: r(launch), dots, text: row?.innerText.replace(/\s+/g, ' ').trim() };
  });
  console.log('status320', JSON.stringify(SR));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ---- 05c sample report 390 ---- */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(700);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const S390 = await p.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const dlg = q('[data-testid="sample-preview-sheet"]')?.closest('[role="dialog"]');
    const page = q('[data-testid="sample-report-page"]');
    const note = q('[data-testid="sample-report-rounding-note"]');
    const fx = q('[data-testid="sample-report-fx-note"]');
    const bar = q('[data-testid="sample-preview-footer-bar"]');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    return { dlg: r(dlg), scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, page: r(page), note: r(note), fx: r(fx), bar: r(bar), noteT: note?.innerText.replace(/\s+/g, ' ').trim() };
  });
  console.log('05c-390', JSON.stringify(S390));

  /* ---- 03d empty new plan ---- */
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  }
  await p.waitForSelector('[data-testid="timeline-add-first"]', { timeout: 25000 }).catch(() => undefined);
  await p.waitForTimeout(900);
  const D3 = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    const waiter = [...document.querySelectorAll('div, p, span')].find((e) => /이 기기에만 저장돼요/.test(e.textContent ?? '') && e.children.length === 0);
    const toast = waiter?.closest('div[role="status"], div.pointer-events-auto, .toast') ?? waiter?.parentElement?.parentElement;
    const chips = document.querySelector('[data-testid="empty-quick-fill"]');
    const note = document.querySelector('[data-testid="empty-guest-note"]');
    const header = document.querySelector('header.sticky');
    return { toastText: waiter?.textContent, toast: r(toast), toastHTML: toast ? toast.outerHTML.slice(0, 400) : null, chips: r(chips), note: r(note), header: r(header), toastTopAttr: document.documentElement.getAttribute('data-top-toast') };
  });
  console.log('03d', JSON.stringify(D3));
} finally {
  await browser.close();
  if (server) await server.close().catch(() => undefined);
}
