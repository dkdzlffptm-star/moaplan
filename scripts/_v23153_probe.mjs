/**
 * v23.163 실측 프로브 — ① 지도 1곳(구간 0) 도크 상태 분기 · 해외 알약 앱 단서 · ② 페이월 접힘/펼침(가치 한 줄 위치·글자 수) · ③ 마이 백업 카드 위계(게스트·백업 파일 저장 전/후)
 *   npm run build:demo 선행 후  node scripts/_v23153_probe.mjs [tag]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'after';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const SHOT = path.join(ROOT, 'qa-results');
mkdirSync(path.join(SHOT, 'v23153-probe'), { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, mapSingle: {}, mapMulti: {}, paywall: {}, backup: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};
const readDock = () => {
  const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 70), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), cls: (el.className ?? '').toString().slice(0, 120), href: el.getAttribute('href') ?? null, aria: el.getAttribute('aria-label') ?? null }; };
  const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
  return {
    cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
    dock: bx('[data-testid="map-directions-dock"]'), note: bx('[data-testid="map-note"]'),
    detail: bx('[data-testid="map-note-detail"]'), limit: bx('[data-testid="map-transit-limit"]'),
    ext: bx('[data-testid="map-external-directions"]'), extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
    apps: bx('[data-testid="map-directions-apps"]'), appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length,
    hint: bx('[data-testid="map-single-place-hint"]'),
    segs: document.querySelectorAll('[data-testid="route-map-seg"]').length,
    stat: (document.querySelector('[data-testid="route-map-stat"]')?.innerText ?? '').trim(),
    scrollW: document.documentElement.scrollWidth,
  };
};
try {
  /* ① 지도 1곳(해외 오사카 · 랜드마크 1탭) */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (let i = 0; i < 24; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(500);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
    await p.waitForTimeout(450);
    out.mapSingle[w] = await p.evaluate(readDock);
    await p.screenshot({ path: path.join(SHOT, 'v23153-probe', `map-single-${TAG}-${w}.png`) });
  }
  await ctx.close();

  /* ①-b 지도 여러 곳(오사카 예시 5구간) */
  {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c2.addInitScript(initScript);
    await c2.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await c2.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p2 = await c2.newPage();
    await enterGuest(p2);
    const sample = p2.getByRole('button', { name: /오사카 2박 3일/ }).first();
    if (await sample.count()) { await sample.click().catch(() => undefined); await p2.waitForTimeout(2500); }
    const tab = p2.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p2.waitForTimeout(1200); }
    for (let i = 0; i < 12; i += 1) { if (await p2.getByTestId('map-note').count()) break; await p2.evaluate(() => window.scrollBy(0, 320)); await p2.waitForTimeout(300); }
    await p2.setViewportSize({ width: 390, height: 844 });
    await p2.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
    await p2.waitForTimeout(600);
    out.mapMulti[390] = await p2.evaluate(readDock);
    await p2.screenshot({ path: path.join(SHOT, 'v23153-probe', `map-multi-${TAG}-390.png`) });
    await c2.close();
  }

  /* ② 페이월 접힘 + 펼침 */
  {
    const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c3.addInitScript(initScript);
    const p3 = await c3.newPage();
    await enterGuest(p3);
    await p3.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p3.waitForTimeout(1500);
    await p3.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p3.waitForTimeout(1400);
    const readPay = () => p3.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), cw: el.clientWidth, sw: el.scrollWidth, fs: parseFloat(cs.fontSize), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), vis: el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) }; };
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const clone = dialog ? dialog.cloneNode(true) : null;
      if (clone) clone.querySelectorAll('details:not([open])').forEach((d) => d.remove());
      const foldedText = clone ? (clone.textContent ?? '').replace(/\s+/g, ' ').trim() : '';
      return {
        dialog: dr ? { h: Math.round(dr.height), t: Math.round(dr.top), b: Math.round(dr.bottom) } : null,
        visTextLen: visText.length, foldedTextLen: foldedText.length, foldedText: foldedText.slice(0, 500),
        details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, h: Math.round(d.getBoundingClientRect().height) })),
        vs: bx('[data-testid="pro-vs-alt"]'), free: bx('[data-testid="pro-pass-free-box"]'), cells: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); const lab = li.querySelector('span'); return { h: Math.round(r.height), w: Math.round(r.width), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: lab ? lab.clientWidth : null, sw: lab ? lab.scrollWidth : null }; }),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    out.paywall.folded390 = await readPay();
    await p3.screenshot({ path: path.join(SHOT, 'v23153-probe', `paywall-folded-${TAG}-390.png`) });
    await p3.setViewportSize({ width: 360, height: 800 }); await p3.waitForTimeout(400);
    out.paywall.folded360 = await readPay();
    await p3.screenshot({ path: path.join(SHOT, 'v23153-probe', `paywall-folded-${TAG}-360.png`) });
    await p3.setViewportSize({ width: 390, height: 844 }); await p3.waitForTimeout(350);
    await p3.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p3.waitForTimeout(500);
    out.paywall.open390 = await readPay();
    await p3.screenshot({ path: path.join(SHOT, 'v23153-probe', `paywall-open-${TAG}-390.png`) });
    await p3.keyboard.press('Escape').catch(() => undefined);
    await p3.waitForTimeout(300);
    await c3.close();
  }

  /* ③ 마이 백업 카드 위계 — 게스트(백업 파일 저장 전/후) */
  {
    const c4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c4.addInitScript(initScript);
    const p4 = await c4.newPage();
    await enterGuest(p4);
    await p4.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1500);
    const readBackup = () => p4.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
      const grid = document.querySelector('[data-backup-primary]');
      return {
        primary: grid?.getAttribute('data-backup-primary') ?? null,
        save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
        guestLine: bx('[data-testid="me-backup-guest-line"]'), hint: bx('[data-testid="me-guest-restore-hint"]'), steps: bx('[data-testid="me-login-restore-steps"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    out.backup.before = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, 'v23153-probe', `backup-before-${TAG}-390.png`) });
    await p4.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p4.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1800);
    out.backup.after = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, 'v23153-probe', `backup-after-${TAG}-390.png`) });
    await c4.close();
  }
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 800);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(SHOT, `_v23153_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 9000));
