/** v23.88 데모 프로브 — 홈 헤더 불투명 · 지도 안내(출처 배지·각주·외부 길찾기) · 게스트 1/2→2/2 · 장소 예시 실측 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2388-probe');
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
  } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(1000);

  /* ① 홈 헤더·필터 바 */
  out.home = await p.evaluate(() => {
    const h = document.querySelector('header');
    const hcs = h ? getComputedStyle(h) : null;
    const hr = h?.getBoundingClientRect();
    const filter = document.querySelector('main > div.sticky') ?? [...document.querySelectorAll('div')].find((el) => getComputedStyle(el).position === 'sticky' && /seg/.test(el.innerHTML));
    const fr = filter?.getBoundingClientRect();
    const fcs = filter ? getComputedStyle(filter) : null;
    return {
      header: h ? { h: Math.round(hr.height), bottom: Math.round(hr.bottom), bg: hcs.backgroundColor, backdrop: hcs.backdropFilter, cls: h.className } : null,
      filter: filter ? { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height), bg: fcs.backgroundColor, backdrop: fcs.backdropFilter } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.evaluate(() => window.scrollBy(0, 600));
  await p.waitForTimeout(500);
  out.homeScrolled = await p.evaluate(() => {
    const h = document.querySelector('header');
    const hr = h?.getBoundingClientRect();
    const filter = [...document.querySelectorAll('div')].find((el) => getComputedStyle(el).position === 'sticky' && /seg/.test(el.innerHTML) && el.getBoundingClientRect().top < 200);
    const fr = filter?.getBoundingClientRect();
    const hcs = h ? getComputedStyle(h) : null;
    return {
      scrollY: Math.round(window.scrollY),
      headerBottom: hr ? Math.round(hr.bottom) : null,
      filterTop: fr ? Math.round(fr.top) : null,
      gap: fr && hr ? Math.round(fr.top - hr.bottom) : null,
      headerBg: hcs?.backgroundColor,
      headerBackdrop: hcs?.backdropFilter,
    };
  });
  await p.screenshot({ path: path.join(OUT, 'home-scrolled.png') });

  /* ⑤ 빈 일정(오사카 빠른 선택) → 랜드마크 추가 → 지도 안내 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await startNew.count()) {
    await startNew.click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
  await p.waitForTimeout(700);
  out.empty = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="empty-search-example"]');
    const chip = document.querySelector('[data-testid^="empty-landmark-chip-"]');
    const r = el?.getBoundingClientRect();
    return {
      example: el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), h: Math.round(r.height), fs: parseFloat(getComputedStyle(el).fontSize) } : null,
      chipText: chip ? (chip.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(OUT, 'empty-plan.png') });
  /* [첫 장소 추가] → PlaceSheet 검색 placeholder */
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(900);
  out.placeSearch = await p.evaluate(() => {
    const inp = document.querySelector('[data-testid="place-search-input"]') ?? document.querySelector('input[placeholder*="검색"]');
    const dlg = document.querySelector('[role="dialog"]');
    return { placeholder: inp?.getAttribute('placeholder') ?? null, dlg: Boolean(dlg), scrollW: document.documentElement.scrollWidth };
  });
  await p.screenshot({ path: path.join(OUT, 'place-search.png') });
  /* '내 장소 직접 입력' 버튼이 있으면 눌러 form placeholder 확인 */
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(700);
    out.placeForm = await p.evaluate(() => {
      const t = document.querySelector('[data-testid="place-title"]') ?? document.querySelector('#place-title');
      const a = document.querySelector('[data-testid="place-address"]') ?? document.querySelector('#place-address');
      const m = document.querySelector('#place-memo');
      return { title: t?.getAttribute('placeholder') ?? null, address: a?.getAttribute('placeholder') ?? null, memo: m?.getAttribute('placeholder') ?? null };
    });
    await p.screenshot({ path: path.join(OUT, 'place-form.png') });
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 랜드마크 1탭 → 지도 안내(데모: 성수 예시 일정도 있다) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const card = p.getByRole('button', { name: /성수동/ }).first();
  if (await card.count()) { await card.click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) await b.click().catch(() => undefined);
    await p.waitForTimeout(200);
  }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
  const readMap = () => p.evaluate(() => {
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color }; };
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    return {
      noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0),
      toggle: box('map-meta-toggle'), source: box('map-source-badge'), detail: box('map-note-detail'), ext: box('map-external-directions'), limit: box('map-transit-limit'), line: box('map-note-default-line'),
      footnotes: box('map-note-footnotes'),
      metaBody: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
      badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].length,
      seg: seg ? { top: Math.round(seg.getBoundingClientRect().top), bottom: Math.round(seg.getBoundingClientRect().bottom), navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.mapClosed = await readMap();
  await p.screenshot({ path: path.join(OUT, 'map-closed.png') });
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(450);
  out.mapOpen = await readMap();
  await p.screenshot({ path: path.join(OUT, 'map-open.png') });

  /* ④ 게스트 시트 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(400); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  out.guestSheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const status = document.querySelector('[data-testid="guest-sheet-backup-status"]');
    const next = document.querySelector('[data-testid="guest-sheet-next-step"]');
    const pathEl = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    const backup = document.querySelector('[data-testid="guest-sheet-backup"]');
    return dlg ? {
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
      steps: steps ? (steps.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      stepsH: steps ? Math.round(steps.getBoundingClientRect().height) : null,
      stepsKids: [...(steps?.children ?? [])].map((c) => ({ text: (c.innerText ?? '').trim(), step: c.getAttribute('data-step'), active: c.getAttribute('data-active') })),
      status: status ? (status.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      next: next ? (next.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      path: pathEl ? (pathEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      backupText: backup ? (backup.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      scrollW: document.documentElement.scrollWidth,
    } : null;
  });
  await p.screenshot({ path: path.join(OUT, 'guest-sheet.png') });
  out.errors = errs;
} catch (e) {
  out.error = e instanceof Error ? e.message : String(e);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
