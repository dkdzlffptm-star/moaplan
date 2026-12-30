/** v23.171 미리 실측 (로컬 데모) — 홈 메타 목적지+점 · 05b 앞점/힌트높이 · 05h 가운뎃점/계산기 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23171-probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(800);

  /* A. 홈 카드 */
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const H = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
      return cards.map((c) => {
        const hero = c.getAttribute('data-testid') === 'home-hero';
        const sub = c.querySelector('[data-testid="home-hero-sub"]');
        const dest = c.querySelector('[data-testid="home-hero-destination"]');
        const meta = hero ? c.querySelector('.mr-\\[100px\\]') : [...c.querySelectorAll('div')].find((d) => String(d.className).includes('pr-[48px]'));
        const kids = meta ? [...meta.children].map((k) => ({ t: k.innerText.replace(/\s+/g, ' '), w: Math.round(k.getBoundingClientRect().width) })) : [];
        return { hero, sub: sub ? sub.innerText.replace(/\s+/g, ' ').trim() : null, subH: sub ? Math.round(sub.getBoundingClientRect().height) : null, dest: dest ? dest.innerText.trim() : null, metaH: meta ? Math.round(meta.getBoundingClientRect().height) : null, metaText: meta ? meta.innerText.replace(/\s+/g, ' ').trim() : null, metaCW: meta ? meta.clientWidth : null, metaSW: meta ? meta.scrollWidth : null, kids, cardH: Math.round(c.getBoundingClientRect().height) };
      }).concat([{ scrollW: document.documentElement.scrollWidth }]);
    });
    console.log('HOME ' + w, JSON.stringify(H));
    await p.screenshot({ path: path.join(OUT, `home-${w}.png`) });
  }

  /* B. 페이월 390 / 360 / 320 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(800); }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const P = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const row = dlg.querySelector('[data-testid="pro-status-now-row"]');
      const now = dlg.querySelector('[data-testid="pro-status-now"]');
      const launch = dlg.querySelector('[data-testid="pro-status-launch"]');
      const dots = [...dlg.querySelectorAll('[data-testid="pro-status-now-row"] span.h-1\\.5')].map((d) => ({ display: getComputedStyle(d).display, bg: getComputedStyle(d).backgroundColor }));
      const hint = dlg.querySelector('[data-testid="pro-scroll-hint"]');
      const hb = hint ? hint.getBoundingClientRect() : null;
      const cta = dlg.querySelector('[data-testid="pro-trial-start"]');
      const cb = cta ? cta.getBoundingClientRect() : null;
      const dr = dlg.getBoundingClientRect();
      return {
        dlgH: Math.round(dr.height), rowW: row ? Math.round(row.getBoundingClientRect().width) : null, rowCW: row ? row.clientWidth : null, rowSW: row ? row.scrollWidth : null, rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
        nowSW: now ? now.scrollWidth : null, nowCW: now ? now.clientWidth : null, launchSW: launch ? launch.scrollWidth : null, launchCW: launch ? launch.clientWidth : null,
        dots, text: row ? row.innerText.replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth,
        hint: hint ? { w: Math.round(hb.width), h: Math.round(hb.height), top: Math.round(hb.top), bottom: Math.round(hb.bottom) } : null, ctaTop: cb ? Math.round(cb.top) : null,
      };
    });
    console.log('PAY ' + w, JSON.stringify(P));
    await p.screenshot({ path: path.join(OUT, `pay-${w}.png`) });
  }
  // 320 expanded
  await p.waitForTimeout(200);
  const hintBtn = p.getByTestId('pro-scroll-hint');
  if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(900); }
  const E = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sum = dlg?.querySelector('summary');
    const li4 = [...(dlg?.querySelectorAll('[data-testid="pro-terms-group-after"] li') ?? [])][3];
    return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, summaryTop: sum ? Math.round(sum.getBoundingClientRect().top) : null, li4: li4 ? li4.innerText : null, li4H: li4 ? Math.round(li4.getBoundingClientRect().height) : null, strongs: li4 ? [...li4.querySelectorAll('strong')].map((s) => s.innerText) : null, scrollW: document.documentElement.scrollWidth };
  });
  console.log('PAY320EXP', JSON.stringify(E));
  await p.screenshot({ path: path.join(OUT, 'pay-320-expanded.png') });

  /* C. 05h — 새 오사카 일정 → 랜드마크 1탭 */
  await p.setViewportSize({ width: 390, height: 844 });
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
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el || !row) return null;
      const out = document.querySelector('[data-testid="travelbar-weather-out"]');
      const dot = document.querySelector('[data-testid="travelbar-weather-out-dot"]');
      const calc = document.querySelector('[data-testid="travelbar-calc-icon"]');
      const kids = [...row.children].map((k) => { const b = k.getBoundingClientRect(); return { tid: k.getAttribute('data-testid'), l: Math.round(b.left), r: Math.round(b.right) }; });
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowW: Math.round(row.getBoundingClientRect().width), rowSW: row.scrollWidth, rowCW: row.clientWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), kids, scrollW: document.documentElement.scrollWidth,
        out: out ? { display: getComputedStyle(out).display, text: out.innerText.trim() } : null,
        dot: dot ? { display: getComputedStyle(dot).display, text: dot.innerText.trim() } : null,
        calc: calc ? { display: getComputedStyle(calc).display, w: Math.round(calc.getBoundingClientRect().width), color: getComputedStyle(calc).color, sw: calc.getAttribute('stroke-width') } : null,
      };
    });
    console.log('STRIP ' + w, JSON.stringify(F));
    await p.screenshot({ path: path.join(OUT, `strip-${w}.png`) });
  }
  console.log('ERRORS', JSON.stringify(errors));
} finally {
  await browser.close();
  if (server) await server.close();
}
