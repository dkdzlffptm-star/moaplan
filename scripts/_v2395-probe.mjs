/** v23.94 레이아웃 프로브 — 데모(390/360)에서 토스트 첫 안내·게스트 띠·07b 안내·복원 미리보기·페이월·지도 하단 안내 측정 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2395-probe');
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
const out = {};
const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
    } catch {}
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2200); }

  const createEmptyPlan = async () => {
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => {});
    await p.waitForTimeout(1300);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) {
      await startNew.first().click().catch(() => {});
      await p.waitForTimeout(1400);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => {}); await p.waitForTimeout(1200); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => {});
      await p.waitForTimeout(3400);
      for (const label of ['건너뛰기', '나중에', '닫기']) { const b = p.getByRole('button', { name: label, exact: true }).first(); if (await b.count()) await b.click().catch(() => {}); await p.waitForTimeout(200); }
    }
    await p.waitForTimeout(400);
  };
  await createEmptyPlan();

  // 1) landmark chip -> top toast with first-hint
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip.count()) { await chip.click().catch(() => {}); await p.waitForTimeout(650); }
  const readToast = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const hint = document.querySelector('[data-testid="toast-first-hint"]');
    const bar = document.querySelector('[data-testid="travel-bar"]') ?? document.querySelector('[data-testid="travel-wrap"]');
    const r = (x) => { if (!x) return null; const q = x.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), right: Math.round(q.right), w: Math.round(q.width), h: Math.round(q.height) }; };
    const tr = r(el); const hr = r(document.querySelector('header')); const br = r(bar);
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rect: tr, headerBottom: hr?.bottom ?? null,
      hint: hint ? { text: (hint.innerText ?? '').trim(), rect: r(hint) } : null,
      spacerH: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1),
      topAttr: document.documentElement.getAttribute('data-top-toast'),
      bar: br, overlapHintBar: Boolean(hint && bar) && !(r(hint).bottom <= br.top || r(hint).top >= br.bottom),
      overlapToastBar: Boolean(bar) && !(tr.bottom <= br.top || tr.top >= br.bottom),
      stored: localStorage.getItem('moaplan.toastHint.v1'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  out.toast1 = await readToast();
  await p.screenshot({ path: path.join(OUT, '01-toast-hint-390.png') });
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  out.toast1_360 = await readToast();
  await p.screenshot({ path: path.join(OUT, '01-toast-hint-360.png') });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.getByTestId('toast-close').click().catch(() => {});
  await p.waitForTimeout(300);

  // guest strip after first save (follow-up open state shows chip; close follow-up to see strip)
  await p.getByTestId('landmark-next-close').click().catch(() => {});
  await p.waitForTimeout(400);
  const readStrip = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-first-save-strip"]');
    if (!el) return null;
    const sp = el.querySelector('span');
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), spanScroll: sp ? [sp.scrollWidth, sp.clientWidth] : null, truncated: sp ? sp.scrollWidth > sp.clientWidth + 1 : null, scrollW: document.documentElement.scrollWidth };
  });
  out.strip390 = await readStrip();
  /* v23.95 ① — 띠를 누르면 바로 저장·백업 시트('strip' 이유)가 열린다 */
  const stripBtn = p.getByTestId('guest-first-save-strip-open');
  if (await stripBtn.count()) { await stripBtn.click().catch(() => {}); await p.waitForTimeout(500); }
  out.stripSheet = await p.evaluate(() => { const el = document.querySelector('[data-testid="guest-save-sheet"]'); if (!el) return null; const h = el.querySelector('h2'); return { nudge: el.getAttribute('data-nudge'), headline: (h?.innerText ?? '').replace(/\s+/g, ' ').trim(), sheet: el.getBoundingClientRect().height ? Math.round(el.getBoundingClientRect().height) : null }; });
  await p.screenshot({ path: path.join(OUT, '02b-guest-strip-sheet-390.png') });
  await p.keyboard.press('Escape').catch(() => {});
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  out.strip360 = await readStrip();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  // 2nd and 3rd toast (hint should show on 2nd only)
  await createEmptyPlan();
  const chip2 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip2.count()) { await chip2.click().catch(() => {}); await p.waitForTimeout(650); }
  out.toast2 = await readToast();
  await p.getByTestId('toast-close').click().catch(() => {});
  await p.waitForTimeout(300);
  await createEmptyPlan();
  const chip3 = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip3.count()) { await chip3.click().catch(() => {}); await p.waitForTimeout(650); }
  out.toast3 = await readToast();
  await p.getByTestId('toast-close').click().catch(() => {});
  await p.waitForTimeout(300);
  await p.getByTestId('landmark-next-close').click().catch(() => {});
  await p.waitForTimeout(300);

  // map footer: open map subtab
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => {}); await p.waitForTimeout(1500); }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => {});
  await p.waitForTimeout(1200);
  out.map = await p.evaluate(() => {
    const one = (id) => { const x = document.querySelector(`[data-testid="${id}"]`); if (!x) return null; const r = x.getBoundingClientRect(); const cs = getComputedStyle(x); return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), color: cs.color, cls: x.className }; };
    const host = document.querySelector('[data-map-scope] [data-map-provider]');
    return {
      detail: one('map-note-detail'), limit: one('map-transit-limit'), foot: one('map-note-footnotes'), note: one('map-note'),
      ext: one('map-external-directions'), toggle: one('map-meta-toggle'), source: one('map-source-badge'), block: one('map-fallback-block'),
      load: one('map-loading-notice'), veil: Boolean(document.querySelector('[data-testid="map-loading-veil"]')),
      provider: host?.getAttribute('data-map-provider') ?? null, tiles: host?.getAttribute('data-map-tiles') ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(OUT, '03-map-footer.png') });

  // 3) manual form 07b
  await p.getByTestId('plan-subtab-timeline').click().catch(() => {});
  await p.waitForTimeout(900);
  await p.getByTestId('timeline-add-place').click().catch(() => {});
  await p.waitForTimeout(1000);
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await manual.count()) { await manual.click().catch(() => {}); await p.waitForTimeout(800); }
  out.manual = {};
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    out.manual[w] = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const body = dlg?.querySelector('.overflow-y-auto');
      const footer = dlg?.querySelector(':scope > div:last-child');
      const br = body?.getBoundingClientRect(); const fr = footer?.getBoundingClientRect();
      const costHint = document.querySelector('[data-testid="place-cost-hint"]');
      const hr = costHint?.getBoundingClientRect();
      const hcs = costHint ? getComputedStyle(costHint) : null;
      const note = document.querySelector('[data-testid="place-map-abroad-note"]');
      const nr = note?.getBoundingClientRect();
      return {
        hint: costHint ? { text: (costHint.innerText ?? '').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), fs: parseFloat(hcs.fontSize), color: hcs.color, weight: hcs.fontWeight, scrollW: costHint.scrollWidth, clientW: costHint.clientWidth } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom), scrollH: body.scrollHeight, clientH: body.clientHeight } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: path.join(OUT, `04-manual-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => {});
  await p.waitForTimeout(350);

  // 4) restore preview
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => {}),
  ]);
  let backupFile = null;
  if (dl) { backupFile = path.join(OUT, 'demo-backup.json'); await dl.saveAs(backupFile).catch(() => {}); }
  const inp = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (backupFile && (await inp.count())) { await inp.setInputFiles(backupFile).catch(() => {}); await p.waitForTimeout(1000); }
  out.restore = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-preview"]');
    if (!el) return null;
    const one = (id) => { const x = document.querySelector(`[data-testid="${id}"]`); if (!x) return null; const r = x.getBoundingClientRect(); const cs = getComputedStyle(x); return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, weight: cs.fontWeight, scrollW: x.scrollWidth, clientW: x.clientWidth }; };
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), date: one('restore-preview-date'), count: one('restore-preview-count'), titles: one('restore-preview-titles'), label: one('restore-preview-titles-label'), list: one('restore-preview-titles-list'), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
  });
  await p.screenshot({ path: path.join(OUT, '05-restore-preview.png') });
  await p.getByTestId('restore-preview-cancel').click().catch(() => {});
  await p.waitForTimeout(400);

  // 5) paywall
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) { await pass.click().catch(() => {}); await p.waitForTimeout(1400); }
  out.paywall = await p.evaluate(() => {
    const one = (id) => { const x = document.querySelector(`[data-testid="${id}"]`); if (!x) return null; const r = x.getBoundingClientRect(); const cs = getComputedStyle(x); return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, weight: cs.fontWeight }; };
    const dlg = document.querySelector('[role="dialog"]');
    const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const txt = (dlg?.innerText ?? '');
    return {
      option: one('pro-option-team'), priceSub: one('pro-option-price-sub'), hint: one('pro-option-hint'), hintSub: one('pro-option-hint-sub'),
      now: one('pro-status-now'), launch: one('pro-status-launch'), baseline: one('pro-free-baseline'),
      optionText: document.querySelector('[data-testid="pro-option-team"]')?.innerText?.replace(/\s+/g, ' ').trim(),
      money: (txt.match(/3,900원/g) ?? []).length,
      glanceBottom: glance ? Math.round(glance.getBoundingClientRect().bottom) : null,
      ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(OUT, '06-paywall.png') });

  out.errors = errors;
} catch (e) {
  out.fatal = String(e?.message ?? e);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
