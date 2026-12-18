/**
 * v23.67 변경점 계측 프로브(임시) — 데모 빌드(4173)에서 수치만 찍는다.
 *   node scripts/_v2367-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2367-probe');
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
const shot = async (name) => {
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }

  /* 빈 일정 만들기 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1300); }
    else if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(400); }
    }
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(900);
    const cta = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), bg: cs.backgroundColor, color: cs.color, fs: cs.fontSize, fw: cs.fontWeight, lines: Math.round(r.height / parseFloat(cs.lineHeight || '16')) };
      };
      return {
        add: one('timeline-add-first'), ai: one('empty-ai-fill'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'),
        flow: one('empty-flow'), scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log(`=== EMPTY ${w}px ===`);
    console.log(JSON.stringify(cta, null, 1));
    await shot(`empty-${w}`);

    /* 빈 일정 → 장소 추가해서 지도 보기 (검색 시트로 장소 추가) */
    if (w === 390) {
      await p.getByTestId('timeline-add-first').click().catch(() => undefined);
      await p.waitForTimeout(1200);
      await p.locator('input.input').first().fill('이치란').catch(() => undefined);
      for (let i = 0; i < 30; i += 1) { await p.waitForTimeout(300); if ((await p.locator('[data-testid="place-remote-result"]').count()) > 0) break; }
      if (await p.locator('[data-testid="place-remote-result"]').count()) {
        await p.locator('[data-testid="place-remote-result"]').first().click().catch(() => undefined);
        await p.waitForTimeout(900);
        if (await p.getByTestId('place-save').count()) { await p.getByTestId('place-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
      }
      for (const label of ['건너뛰기', '나중에', '닫기', '확인']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(400); }
      }
      await p.waitForTimeout(800);
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  await shot('plan-after-add');

  /* 지도 열기 */
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(600); }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(250);
  }
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(600);

  const geom = await p.evaluate(() => {
    const scan = (testid) => {
      const el = document.querySelector(`[data-testid="${testid}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
      const hit = (x, y) => { const h = document.elementFromPoint(x, y); return Boolean(h && (h === el || el.contains(h))); };
      let top = cy, bottom = cy, left = cx, right = cx;
      while (top - 1 >= 0 && hit(cx, top - 1)) top -= 1;
      while (bottom + 1 < innerHeight && hit(cx, bottom + 1)) bottom += 1;
      while (left - 1 >= 0 && hit(left - 1, cy)) left -= 1;
      while (right + 1 < innerWidth && hit(right + 1, cy)) right += 1;
      return { rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }, band: { top, bottom, left, right, w: right - left + 1, h: bottom - top + 1 } };
    };
    const lock = scan('map-drag-toggle');
    const imm = scan('map-immersive');
    const hint = (() => { const el = document.querySelector('[data-testid="map-immersive-hint"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { right: Math.round(r.right), left: Math.round(r.left), top: Math.round(r.top), bottom: Math.round(r.bottom) }; })();
    return { lock, imm, hint, vw: innerWidth, vh: innerHeight };
  });
  console.log('=== MAP GEOM ===');
  console.log(JSON.stringify(geom, null, 1));
  await shot('map-geom');

  /* 배지 펼침 */
  const badgesClosed = await p.evaluate(() => {
    const w = document.querySelector('[data-testid="map-badges"]');
    return { h: Math.round(w.getBoundingClientRect().height), text: (w.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  await p.getByTestId('map-badges-more').evaluate((el) => el.click()).catch(() => undefined);
  await p.waitForTimeout(500);
  const badgesOpen = await p.evaluate(() => {
    const w = document.querySelector('[data-testid="map-badges"]');
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').trim(), top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) }; };
    const r = w.getBoundingClientRect();
    return { h: Math.round(r.height), w: Math.round(r.width), text: (w.innerText ?? '').replace(/\s+/g, ' ').trim(), items: ['map-badge-source', 'map-badge-eta', 'map-badges-more', 'map-badge-place', 'map-badge-transit'].map(one), scrollW: document.documentElement.scrollWidth };
  });
  console.log('=== BADGES closed ===', JSON.stringify(badgesClosed));
  console.log('=== BADGES open ===', JSON.stringify(badgesOpen, null, 1));
  await p.getByTestId('map-note').scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollBy(0, 60)).catch(() => undefined);
  await p.waitForTimeout(400);
  await shot('badges-open');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(600);
  const badgesOpen360 = await p.evaluate(() => {
    const w = document.querySelector('[data-testid="map-badges"]');
    return { h: Math.round(w.getBoundingClientRect().height), text: (w.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth };
  });
  console.log('=== BADGES open 360 ===', JSON.stringify(badgesOpen360));
  await p.getByTestId('map-badges-more').evaluate((el) => el.click()).catch(() => undefined);

  /* 페이월 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(1000); }
  const pay = await p.evaluate(() => {
    const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right) }; };
    return { cta: box('[data-testid="pro-trial-start"]'), chip: box('[data-testid="pro-cta-beta-chip"]'), note: box('[data-testid="pro-beta-note"]'), row: box('[data-testid="pro-cta-note-row"]'), scrollW: document.documentElement.scrollWidth };
  });
  console.log('=== PAYWALL ===', JSON.stringify(pay, null, 1));
  await shot('paywall');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* 게스트 시트 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const r = steps?.getBoundingClientRect();
    const dcs = dlg ? getComputedStyle(dlg) : null;
    return {
      dialog: dlg ? { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, maxH: dcs?.maxHeight, top: Math.round(dlg.getBoundingClientRect().top), bottom: Math.round(dlg.getBoundingClientRect().bottom) } : null,
      steps: steps ? { text: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right) } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  console.log('=== GUEST SHEET ===', JSON.stringify(sheet, null, 1));
  await shot('guest-sheet');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  const sheet360 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    return dlg ? { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, top: Math.round(dlg.getBoundingClientRect().top), bottom: Math.round(dlg.getBoundingClientRect().bottom) } : null;
  });
  console.log('=== GUEST SHEET 360 ===', JSON.stringify(sheet360));
} catch (error) {
  console.log('ERROR', error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
