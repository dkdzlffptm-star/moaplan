/** v23.199 미리 실측 (로컬 데모) — 05b 계속 무료 폭/줄 · 05h 슬림 띠 폭/여백/아이콘 · 페이월 높이 */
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
const OUT = path.join(ROOT, 'qa-results', 'v23172-probe');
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

  /* A. 홈 카드 목적지 문구 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const H = await p.evaluate(() => [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0).map((c) => ({
      hero: c.getAttribute('data-testid') === 'home-hero',
      title: (c.querySelector('h3')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      meta: (c.querySelector('[data-testid="home-hero-destination"]')?.innerText ?? [...c.querySelectorAll('span[aria-label^="목적지 "]')].map((x) => x.innerText).join('|')),
      metaAll: (c.querySelector('.mr-\\[100px\\]') ?? [...c.querySelectorAll('div')].find((d) => String(d.className).includes('pr-[48px]')))?.innerText.replace(/\s+/g, ' ').trim() ?? null,
      cardH: Math.round(c.getBoundingClientRect().height),
    })));
    console.log('HOME ' + w, JSON.stringify(H));
  }

  /* B. 페이월 390 / 360 / 320 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.evaluate(() => window.scrollTo(0, 0));
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(800); }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const P = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const box = dlg.querySelector('[data-testid="pro-pass-free-box"]');
      const lbl = box?.children?.[0];
      const val = box?.children?.[1];
      const grid = dlg.querySelector('[data-testid="pro-pass-unlocks"] ul');
      const hint = dlg.querySelector('[data-testid="pro-scroll-hint"]');
      const hb = hint ? hint.getBoundingClientRect() : null;
      const dr = dlg.getBoundingClientRect();
      const gb = grid?.getBoundingClientRect();
      const bb = box?.getBoundingClientRect();
      return {
        dlgH: Math.round(dr.height), dlgTop: Math.round(dr.top),
        box: box ? { text: (box.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: box.clientWidth, sw: box.scrollWidth, h: Math.round(bb.height), lblW: lbl ? Math.round(lbl.getBoundingClientRect().width) : null, valW: val ? Math.round(val.getBoundingClientRect().width) : null, valCW: val ? val.clientWidth : null, valSW: val ? val.scrollWidth : null, valH: val ? Math.round(val.getBoundingClientRect().height) : null } : null,
        gridH: gb ? Math.round(gb.height) : null, gridRows: grid ? [...grid.children].map((li) => Math.round(li.getBoundingClientRect().top)) : null,
        hint: hint ? { h: Math.round(hb.height), top: Math.round(hb.top), bottom: Math.round(hb.bottom) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log('PAY ' + w, JSON.stringify(P));
    await p.screenshot({ path: path.join(OUT, `pay-${w}.png`) });
  }
  /* 펼침 상태 */
  const hintBtn = p.getByTestId('pro-scroll-hint');
  if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(900); }
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const E = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const body = dlg?.querySelector('[data-testid="pro-more-body"]');
      const acc = dlg?.querySelector('[data-testid="pro-terms-accordion"]');
      const hint = dlg?.querySelector('[data-testid="pro-scroll-hint"]');
      const free = dlg?.querySelector('[data-testid="pro-free-basis"]');
      const sum = dlg?.querySelector('summary');
      return {
        dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
        open: acc?.hasAttribute('open') ?? null, sumTop: sum ? Math.round(sum.getBoundingClientRect().top) : null,
        bodyH: body ? Math.round(body.getBoundingClientRect().height) : null,
        hint: Boolean(hint), freeText: free ? (free.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        sumText: sum ? (sum.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log('PAY-EXP ' + w, JSON.stringify(E));
    await p.screenshot({ path: path.join(OUT, `pay-exp-${w}.png`) });
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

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
      const now = document.querySelector('[data-testid="travelbar-weather-now"]');
      const dest = document.querySelector('[data-testid="travelbar-destination"]');
      const fx = document.querySelector('[data-testid="travelbar-fx"]');
      const kids = [...row.children].map((k) => { const b = k.getBoundingClientRect(); return { tid: k.getAttribute('data-testid'), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width) }; });
      const inner = dest ? [...dest.children].map((k) => { const b = k.getBoundingClientRect(); return { txt: (k.innerText ?? '').trim().slice(0, 12), tag: k.tagName, w: Math.round(b.width), l: Math.round(b.left), r: Math.round(b.right) }; }) : [];
      const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect();
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowW: Math.round(row.getBoundingClientRect().width), rowSW: row.scrollWidth, rowCW: row.clientWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), kids, inner, gapFx: db && fb ? Math.round(fb.left - db.right) : null, destW: db ? Math.round(db.width) : null, destSW: dest?.scrollWidth, destCW: dest?.clientWidth,
        scrollW: document.documentElement.scrollWidth,
        now: now ? { display: getComputedStyle(now).display, text: now.innerText.trim() } : null,
        out: out ? { display: getComputedStyle(out).display, text: out.innerText.trim() } : null,
        dot: dot ? { display: getComputedStyle(dot).display, text: dot.innerText.trim() } : null,
        calc: calc ? { display: getComputedStyle(calc).display, w: Math.round(calc.getBoundingClientRect().width) } : null,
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
