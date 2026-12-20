/** v23.93 레이아웃 프로브 — 데모(390/360)에서 직접 입력 폼·토스트·복원 미리보기 측정 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2393-probe');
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

  // create empty plan (Osaka)
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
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

  // 1) landmark chip -> toast
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip.count()) { await chip.click().catch(() => {}); await p.waitForTimeout(650); }
  out.toast = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const close = el.querySelector('[data-testid="toast-close"]');
    const r = el.getBoundingClientRect(); const cr = close?.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      aria: el.getAttribute('aria-label'), role: el.getAttribute('role'),
      rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) },
      close: close ? { aria: close.getAttribute('aria-label'), title: close.getAttribute('title'), w: Math.round(cr.width), h: Math.round(cr.height), top: Math.round(cr.top), right: Math.round(cr.right) } : null,
      svgText: (el.querySelector('svg')?.textContent ?? ''),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(OUT, '01-toast-close.png') });
  // close via ×
  await p.getByTestId('toast-close').click().catch(() => {});
  await p.waitForTimeout(300);
  out.toastClosedByX = await p.evaluate(() => !document.querySelector('[data-testid="toast"]'));

  // close follow-up
  await p.getByTestId('landmark-next-close').click().catch(() => {});
  await p.waitForTimeout(300);

  // 2) manual form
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
      const note = document.querySelector('[data-testid="place-map-abroad-note"]');
      const footer = dlg?.querySelector(':scope > div:last-child');
      const br = body?.getBoundingClientRect(); const nr = note?.getBoundingClientRect(); const fr = footer?.getBoundingClientRect();
      const costHint = document.querySelector('[data-testid="place-cost-hint"]');
      const hr = costHint?.getBoundingClientRect();
      const costLabel = document.querySelector('label[for="place-cost"]');
      const local = document.querySelector('[data-testid="place-local-address"]');
      const lr = local?.getBoundingClientRect();
      const lcs = local ? getComputedStyle(local) : null;
      const lh = local?.getBoundingClientRect().height;
      // measure placeholder width
      let phWidth = null;
      if (local) {
        const c = document.createElement('canvas').getContext('2d');
        c.font = `${lcs.fontSize} ${lcs.fontWeight} ${lcs.fontFamily}`;
        phWidth = Math.round(c.measureText(local.getAttribute('placeholder') ?? '').width);
      }
      return {
        title: document.querySelector('[data-testid="place-title"]')?.getAttribute('placeholder') ?? null,
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height) } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom), scrollTop: Math.round(body.scrollTop), scrollH: body.scrollHeight, clientH: body.clientHeight } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        costLabel: (costLabel?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        costLabelRect: costLabel ? { w: Math.round(costLabel.getBoundingClientRect().width), h: Math.round(costLabel.getBoundingClientRect().height), scrollW: costLabel.scrollWidth, clientW: costLabel.clientWidth } : null,
        costHint: costHint ? { text: (costHint.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), w: Math.round(hr.width), scrollW: costHint.scrollWidth, clientW: costHint.clientWidth, fs: parseFloat(getComputedStyle(costHint).fontSize) } : null,
        local: local ? { placeholder: local.getAttribute('placeholder'), w: Math.round(lr.width), h: Math.round(lh), paddingLeft: lcs.paddingLeft, paddingRight: lcs.paddingRight, fs: lcs.fontSize, phWidth, innerW: Math.round(lr.width - parseFloat(lcs.paddingLeft) - parseFloat(lcs.paddingRight)), scrollW: local.scrollWidth, clientW: local.clientWidth } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.screenshot({ path: path.join(OUT, `02-manual-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => {});
  await p.waitForTimeout(350);

  // 3) restore preview titles — download backup then upload
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => {}),
  ]);
  let backupFile = null;
  if (dl) { backupFile = path.join(OUT, 'demo-backup.json'); await dl.saveAs(backupFile).catch(() => {}); }
  const inp = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (backupFile && (await inp.count())) {
    await inp.setInputFiles(backupFile).catch(() => {});
    await p.waitForTimeout(1000);
  }
  out.restore = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-preview"]');
    if (!el) return null;
    const one = (id) => { const x = document.querySelector(`[data-testid="${id}"]`); if (!x) return null; const r = x.getBoundingClientRect(); return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), scrollW: x.scrollWidth, clientW: x.clientWidth }; };
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), date: one('restore-preview-date'), count: one('restore-preview-count'), titles: one('restore-preview-titles'), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
  });
  await p.screenshot({ path: path.join(OUT, '03-restore-preview.png') });
  await p.getByTestId('restore-preview-cancel').click().catch(() => {});
  await p.waitForTimeout(400);

  out.errors = errors;
} catch (e) {
  out.fatal = String(e?.message ?? e);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
