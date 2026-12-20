/** v23.89 데모 프로브 — ① 문구 일원화·시트 토큰 ② 상단 띠 중첩·토스트/타일 안내 ③ 지도 각주 한 줄·터치 44 ④ 장소 예시 컷 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2389-probe');
mkdirSync(OUT, { recursive: true });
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
const out = { at: new Date().toISOString() };
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const openPlan = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const card = p.getByRole('button', { name: re }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) await b.click().catch(() => undefined);
    await p.waitForTimeout(200);
  }
};
const createEmptyPlan = async (p) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  await p.waitForTimeout(800);

  /* ③ 지도 안내 — 성수동 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(700);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
  const readMap = () => p.evaluate(() => {
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize) };
    };
    const note = document.querySelector('[data-testid="map-note"]');
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    return {
      noteH: Math.round(note?.getBoundingClientRect().height ?? 0),
      head: box('map-meta-head'), toggle: box('map-meta-toggle'), source: box('map-source-badge'),
      detail: box('map-note-detail'), ext: box('map-external-directions'), limit: box('map-transit-limit'),
      seg: seg ? { top: Math.round(seg.getBoundingClientRect().top), bottom: Math.round(seg.getBoundingClientRect().bottom), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.map = {};
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    const closed = await readMap();
    await p.screenshot({ path: path.join(OUT, `map-closed-${w}.png`) });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const opened = await readMap();
    await p.screenshot({ path: path.join(OUT, `map-open-${w}.png`) });
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(300);
    out.map[w] = { closed, opened };
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ① 마이 문구 + 게스트 시트 토큰 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  out.me = await p.evaluate(() => ({
    body: (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    bannerH: Math.round(document.querySelector('[data-testid="guest-save-warning"]')?.getBoundingClientRect().height ?? 0),
  }));
  await p.screenshot({ path: path.join(OUT, 'me-banner-open.png') });
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  out.sheet = {};
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    out.sheet[w] = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const text = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
      return {
        h: Math.round(dlg.getBoundingClientRect().height),
        scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
        count12: (text.match(/1\/2/g) ?? []).length,
        count22: (text.match(/2\/2/g) ?? []).length,
        text,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: path.join(OUT, `guest-sheet-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ② 빈 오사카 일정 → 랜드마크 1탭 → 상단 띠 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const before = await p.evaluate(() => ({
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    travelBar: Boolean(document.querySelector('[data-testid="plan-travelbar-wrap"]')),
    chips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()),
    scrollW: document.documentElement.scrollWidth,
  }));
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  const after = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    };
    const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
    const loadEl = document.querySelector('[data-testid="map-loading-notice"]');
    const autoEl = document.querySelector('[data-testid="map-auto-notice"]');
    const tr = toastEl?.getBoundingClientRect();
    const lr = loadEl?.getBoundingClientRect();
    const ar = autoEl?.getBoundingClientRect();
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
      guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
      travelBar: Boolean(document.querySelector('[data-testid="plan-travelbar-wrap"]')),
      follow: one('landmark-next-action'),
      toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      toastRect: tr ? { top: Math.round(tr.top), bottom: Math.round(tr.bottom), left: Math.round(tr.left), right: Math.round(tr.right) } : null,
      loadNotice: loadEl ? { text: (loadEl.innerText ?? '').trim(), top: Math.round(lr.top), bottom: Math.round(lr.bottom), left: Math.round(lr.left), right: Math.round(lr.right) } : null,
      autoNotice: autoEl ? { text: (autoEl.innerText ?? '').trim(), top: Math.round(ar.top), bottom: Math.round(ar.bottom), left: Math.round(ar.left), right: Math.round(ar.right) } : null,
      toastLoadOverlap: overlap(tr, lr),
      autoLoadOverlap: overlap(ar, lr),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.follow = { before, after };
  await p.screenshot({ path: path.join(OUT, '05h-after-followup.png') });

  /* ④ 장소 검색/직접 입력 예시 컷 후보 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  /* 방금 만든 오사카 일정(빈 일정) 열기 */
  await createEmptyPlan(p);
  await p.waitForTimeout(500);
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  out.placeSearch = await p.evaluate(() => {
    const inp = document.querySelector('[data-testid="place-search-input"]');
    const dlg = document.querySelector('[role="dialog"]');
    return { placeholder: inp?.getAttribute('placeholder') ?? null, dialogH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, text: dlg ? (dlg.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 300) : null };
  });
  await p.screenshot({ path: path.join(OUT, '07-place-search.png') });
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(700);
    out.placeManual = await p.evaluate(() => ({
      title: document.querySelector('[data-testid="place-title"]')?.getAttribute('placeholder') ?? document.querySelector('#place-title')?.getAttribute('placeholder') ?? null,
      address: document.querySelector('[data-testid="place-address"]')?.getAttribute('placeholder') ?? document.querySelector('#place-address')?.getAttribute('placeholder') ?? null,
    }));
    await p.screenshot({ path: path.join(OUT, '07b-place-manual.png') });
  }
  out.errors = errors;
} catch (e) {
  out.error = String(e?.stack ?? e);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
