/** v23.90 데모 프로브 — ① 상단 컴팩트 토스트 ② 마이 배너 슬림화 ③ 후속 안내 중 기기 저장 미니 칩 ④ 외부 길찾기 36px · 07b 하단 안내 잘림 실측 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2390-probe');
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

  /* ④ 지도 안내 — 성수동 */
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
      const a = getComputedStyle(el, '::after');
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), afterTop: parseFloat(a.top) || 0, afterBottom: parseFloat(a.bottom) || 0, touchH: Math.round(r.height - (parseFloat(a.top) || 0) - (parseFloat(a.bottom) || 0)) };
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

  /* ② 마이 배너 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const collapsed = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-save-warning"]');
    const r = el?.getBoundingClientRect();
    return { h: Math.round(r?.height ?? 0), top: Math.round(r?.top ?? 0), bottom: Math.round(r?.bottom ?? 0) };
  });
  await p.screenshot({ path: path.join(OUT, 'me-banner-collapsed.png') });
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  out.me = await p.evaluate(() => {
    const bodyEl = document.querySelector('[data-testid="guest-warning-body"] p');
    const el = document.querySelector('[data-testid="guest-save-warning"]');
    const br = el?.getBoundingClientRect();
    const pr = bodyEl?.getBoundingClientRect();
    const lh = bodyEl ? parseFloat(getComputedStyle(bodyEl).lineHeight) || parseFloat(getComputedStyle(bodyEl).fontSize) * 1.5 : 0;
    return {
      body: (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      bodyH: Math.round(pr?.height ?? 0),
      bodyLines: pr && lh ? Math.round(pr.height / lh) : null,
      bannerH: Math.round(br?.height ?? 0),
      bannerTop: Math.round(br?.top ?? 0),
      bannerBottom: Math.round(br?.bottom ?? 0),
    };
  });
  out.me.collapsed = collapsed;
  await p.screenshot({ path: path.join(OUT, 'me-banner-open.png') });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* ①③ 빈 오사카 일정 → 랜드마크 1탭 → 상단 토스트 + 미니 칩 */
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  const before = await p.evaluate(() => ({
    liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
    guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
    deviceChip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')),
    chips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()),
  }));
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(550);
  }
  out.follow = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), radius: parseFloat(cs.borderTopLeftRadius), aria: el.getAttribute('aria-label') ?? '' };
    };
    const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
    const tr = toastEl?.getBoundingClientRect();
    const header = document.querySelector('header')?.getBoundingClientRect();
    const mapEl = document.querySelector('[data-map-scope]');
    const mr = mapEl?.getBoundingClientRect();
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
      guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
      deviceChip: one('guest-device-chip'),
      follow: one('landmark-next-action'),
      toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      toastRect: tr ? { top: Math.round(tr.top), bottom: Math.round(tr.bottom), left: Math.round(tr.left), right: Math.round(tr.right), h: Math.round(tr.height), placement: toastEl.getAttribute('data-placement'), radius: parseFloat(getComputedStyle(toastEl).borderTopLeftRadius), fs: parseFloat(getComputedStyle(toastEl).fontSize) } : null,
      header: header ? { top: Math.round(header.top), bottom: Math.round(header.bottom), h: Math.round(header.height) } : null,
      mapRect: mr ? { top: Math.round(mr.top), bottom: Math.round(mr.bottom) } : null,
      toastHeaderOverlap: overlap(tr, header),
      toastFollowOverlap: overlap(tr, document.querySelector('[data-testid="landmark-next-action"]')?.getBoundingClientRect()),
      toastMapOverlap: overlap(tr, mr),
      chipFollowOverlap: overlap(document.querySelector('[data-testid="guest-device-chip"]')?.getBoundingClientRect(), document.querySelector('[data-testid="landmark-next-action"]')?.getBoundingClientRect()),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.follow.before = before;
  await p.screenshot({ path: path.join(OUT, '05h-after-followup.png') });

  /* ④ 07b 직접 입력 폼 — 하단 안내 잘림 실측 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await createEmptyPlan(p);
  await p.waitForTimeout(500);
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  out.placeManual = {};
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      out.placeManual[w] = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const body = dlg.querySelector('.overflow-y-auto');
        const q = (sel) => document.querySelector(sel);
        const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
        const footer = dlg.querySelector(':scope > div:last-child');
        return {
          dlg: rect(dlg),
          body: body ? { scrollTop: Math.round(body.scrollTop), scrollH: body.scrollHeight, clientH: body.clientHeight, top: Math.round(body.getBoundingClientRect().top), bottom: Math.round(body.getBoundingClientRect().bottom) } : null,
          footer: rect(footer),
          abroadNote: rect(q('[data-testid="place-map-abroad-note"]')),
          abroadText: q('[data-testid="place-map-abroad-note"]')?.innerText ?? null,
          mapRow: rect(q('[data-testid="place-map-row"]')),
          coordPanel: rect(q('[data-testid="place-coord-panel"]')),
          title: q('[data-testid="place-title"]')?.getAttribute('placeholder') ?? null,
          address: q('[data-testid="place-address"]')?.getAttribute('placeholder') ?? null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await p.screenshot({ path: path.join(OUT, '07b-place-manual-390.png') });
      if (w === 360) await p.screenshot({ path: path.join(OUT, '07b-place-manual-360.png') });
    }
    await p.setViewportSize({ width: 390, height: 844 });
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
