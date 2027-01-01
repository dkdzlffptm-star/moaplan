/** v23.188 probe 2 — 세부 측정 */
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

  /* ---- map children 360 ---- */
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
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  const MAP = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) }; };
    const title = document.querySelector('[data-testid="route-map-title"]');
    const card = title?.closest('.card');
    const kids = card ? [...card.children].map((c) => ({ tag: c.tagName, tid: c.getAttribute('data-testid') ?? c.firstElementChild?.getAttribute('data-testid') ?? '', h: Math.round(c.getBoundingClientRect().height), top: Math.round(c.getBoundingClientRect().top) })) : [];
    const main = document.querySelector('main') ?? document.querySelector('.app-shell');
    const mainCS = main ? getComputedStyle(main) : null;
    /* what's after action bar */
    const bar = document.querySelector('.timeline-action-bar');
    const after = bar ? [...bar.parentElement.children].slice([...bar.parentElement.children].indexOf(bar) + 1).map((c) => ({ tag: c.tagName, tid: c.getAttribute('data-testid') ?? '', h: Math.round(c.getBoundingClientRect().height) })) : [];
    return { card: r(card), kids, mainPadBottom: mainCS?.paddingBottom, mainClass: main?.className, barParentClass: bar?.parentElement?.className, after };
  });
  console.log('MAP360', JSON.stringify(MAP));
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* weather width probe (from earlier created plan? we're on example plan). go new plan via home */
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
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(900);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  await p.waitForTimeout(900);
  /* 03d toast geometry & chips */
  const D3 = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height), w: Math.round(b.width) }; };
    const toast = document.querySelector('[data-testid="toast"]');
    const chips = document.querySelector('[data-testid="empty-quick-fill"]');
    const note = document.querySelector('[data-testid="empty-guest-note"]');
    return { toast: r(toast), toastTop: toast?.getAttribute('data-placement'), chips: r(chips), note: r(note), scrollW: document.documentElement.scrollWidth };
  });
  console.log('03d', JSON.stringify(D3));
  /* click landmark chip to go compact bar */
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const TB = await p.evaluate(() => {
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const el = (id) => document.querySelector(`[data-testid="${id}"]`);
      return { cw: row?.clientWidth, sw: row?.scrollWidth, rowW: r(row),
        now: r(el('travelbar-weather-now')), emoji: r(el('travelbar-weather-emoji')), text: el('travelbar-weather-text') ? { ...r(el('travelbar-weather-text')), t: el('travelbar-weather-text').textContent, cls: el('travelbar-weather-text').className } : null,
        out: r(el('travelbar-weather-out')), outCls: el('travelbar-weather-out')?.className, outColor: el('travelbar-weather-out') ? { bg: getComputedStyle(el('travelbar-weather-out')).backgroundColor, fg: getComputedStyle(el('travelbar-weather-out')).color } : null,
        dest: r(el('travelbar-destination')), fx: r(el('travelbar-fx')), rowText: row?.innerText.replace(/\s+/g, ' ').trim() };
    });
    console.log('TB', w, JSON.stringify(TB));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* 05b 320 expanded detail */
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
    const stickies = [...(dlg?.querySelectorAll('div.sticky') ?? [])].map((b) => { const cs = getComputedStyle(b, '::before'); const r = b.getBoundingClientRect(); return { cls: b.className.slice(0, 80), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), beforeH: cs.height, beforeTop: cs.top, beforeBg: cs.backgroundImage.slice(0, 120) }; });
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-group-now"] li')].map((li) => ({ t: li.innerText.slice(0, 16), top: Math.round(li.getBoundingClientRect().top), bottom: Math.round(li.getBoundingClientRect().bottom) }));
    const groups = [...document.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((g) => { const r = g.getBoundingClientRect(); return { tid: g.getAttribute('data-testid'), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
    const more = q('[data-testid="pro-scroll-more"]');
    return { dlg: dlg ? { top: Math.round(dlg.getBoundingClientRect().top), bottom: Math.round(dlg.getBoundingClientRect().bottom) } : null, scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, stickies, lis, groups, more: more ? { top: Math.round(more.getBoundingClientRect().top), bottom: Math.round(more.getBoundingClientRect().bottom) } : null };
  });
  console.log('05b320', JSON.stringify(P320));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 05c children */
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
    const sheet = q('[data-testid="sample-preview-sheet"]');
    const dlg = sheet?.closest('[role="dialog"]');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    const kids = sheet ? [...sheet.children].map((c) => ({ tag: c.tagName, tid: c.getAttribute('data-testid') ?? c.firstElementChild?.getAttribute('data-testid') ?? '', ...r(c) })) : [];
    const page = q('[data-testid="sample-report-page"]');
    const pk = page ? [...page.children].map((c) => ({ tag: c.tagName, tid: c.getAttribute('data-testid') ?? '', ...r(c) })) : [];
    return { dlg: r(dlg), scrollTop: dlg?.scrollTop, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, kids, page: r(page), pk };
  });
  console.log('S390', JSON.stringify(S390));
} finally {
  await browser.close();
  if (server) await server.close().catch(() => undefined);
}
