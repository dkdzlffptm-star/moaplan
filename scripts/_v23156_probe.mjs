/**
 * v23.158 실측 프로브 — ① 06a 백업 카드(카카오 말풍선·또는·공통 안내·데모 안내 중복 숫자) ② 05 페이월(패스 복원 힌트)
 *   ③ 05-guest-save-sheet 번호 배지 다이어트 ④ 05h 슬림 띠 '현재' 표기 + 지도 좌상단 칩 지구본
 *   npm run build:demo 선행 후  node scripts/_v23156_probe.mjs [tag]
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
const SHOT = path.join(ROOT, 'qa-results', 'v23156-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, paywall: {}, backup: {}, sheet: {}, compact: {} };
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
try {
  /* ① 페이월 접힘(390/360) */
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
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const meta = document.querySelector('[data-testid="pro-footer-meta"]');
      const rest = document.querySelector('[data-testid="pro-restore"]');
      const hint = document.querySelector('[data-testid="pro-restore-hint"]');
      return {
        dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width), t: Math.round(dr.top), b: Math.round(dr.bottom) } : null,
        visTextLen: visText.length,
        meta: meta ? { h: Math.round(meta.getBoundingClientRect().height), w: Math.round(meta.getBoundingClientRect().width), text: (meta.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: Math.round(meta.getBoundingClientRect().height / 20) } : null,
        restore: rest ? { w: Math.round(rest.getBoundingClientRect().width), h: Math.round(rest.getBoundingClientRect().height), text: (rest.innerText ?? '').trim() } : null,
        hint: hint ? { text: (hint.innerText ?? '').trim(), h: Math.round(hint.getBoundingClientRect().height), fs: getComputedStyle(hint).fontSize } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p3.setViewportSize({ width: w, height: h });
      await p3.waitForTimeout(450);
      await p3.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p3.waitForTimeout(250);
      out.paywall[`folded${w}`] = await readPay();
      await p3.screenshot({ path: path.join(SHOT, `paywall-folded-${TAG}-${w}.png`) });
    }
    await c3.close();
  }

  /* ② 마이 백업 카드(게스트 · 데모) */
  {
    const c4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c4.addInitScript(initScript);
    const p4 = await c4.newPage();
    await enterGuest(p4);
    await p4.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1500);
    const readBackup = () => p4.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), aria: el.getAttribute('aria-label') ?? '', svg: el.querySelector('svg') ? [...el.querySelectorAll('svg')].map((s) => s.getAttribute('class') ?? '').join(',') : '' }; };
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const grid = document.querySelector('[data-backup-primary]');
      return {
        primary: grid?.getAttribute('data-backup-primary') ?? null,
        card: card ? { h: Math.round(card.getBoundingClientRect().height), b: Math.round(card.getBoundingClientRect().bottom) } : null,
        save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
        login: bx('[data-testid="me-backup-login"]'), loginNote: bx('[data-testid="me-backup-login-demo-note"]'),
        flow: bx('[data-testid="me-backup-flow"]'),
        flowText: (document.querySelector('[data-testid="me-backup-flow"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    out.backup.after = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, `backup-${TAG}-390.png`) });
    await p4.setViewportSize({ width: 360, height: 800 });
    await p4.waitForTimeout(450);
    out.backup.after360 = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, `backup-${TAG}-360.png`) });
    await c4.close();
  }

  /* ③ 게스트 저장 시트(백업 확인 상태) 번호 배지 */
  {
    const c5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c5.addInitScript(initScript);
    const p5 = await c5.newPage();
    await enterGuest(p5);
    await p5.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p5.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p5.waitForTimeout(1500);
    const warn = p5.getByTestId('guest-warning-toggle').first();
    if (await warn.count()) { await warn.click().catch(() => undefined); await p5.waitForTimeout(500); }
    const info = p5.getByTestId('me-guest-save-info').first();
    if (await info.count()) { await info.click().catch(() => undefined); await p5.waitForTimeout(1000); }
    out.sheet = await p5.evaluate(() => {
      const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
      if (!sheet) return { none: true };
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 160), badges: [...el.querySelectorAll('span')].filter((s) => /^[12]\/2$/.test((s.innerText ?? '').trim())).length }; };
      const modal = sheet.closest('[role="dialog"]') ?? sheet.parentElement;
      const txt = (sheet.innerText ?? '').replace(/\s+/g, ' ').trim();
      return {
        modalH: Math.round(modal.getBoundingClientRect().height),
        tokens: { slash: (txt.match(/1\/2|2\/2/g) ?? []).length, total: txt.length },
        steps: bx('[data-testid="guest-sheet-steps"]'), path: bx('[data-testid="guest-sheet-backup-path"]'),
        backupBtn: bx('[data-testid="guest-sheet-backup"]'),
        loginGoogle: bx('[data-testid="guest-sheet-link-google"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p5.screenshot({ path: path.join(SHOT, `sheet-${TAG}-390.png`) });
    await c5.close();
  }

  /* ④ 05h 새 일정(기본 시작일이 3주 뒤) + 랜드마크 1탭 → 슬림 띠 '현재' + 지도 좌상단 칩 */
  {
    const c6 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c6.addInitScript(initScript);
    await c6.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await c6.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p6 = await c6.newPage();
    await enterGuest(p6);
    const newBtn = (await p6.getByTestId('home-new-plan').count()) ? p6.getByTestId('home-new-plan').first() : p6.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p6.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
      if (await p6.getByTestId('newplan-quickcity-osaka').count()) await p6.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p6.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
      if (await p6.getByTestId('newplan-submit').count()) await p6.getByTestId('newplan-submit').click().catch(() => undefined);
      await p6.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
      await p6.waitForTimeout(1200);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p6.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p6.waitForTimeout(300);
      }
    }
    for (let i = 0; i < 30; i += 1) { if (await p6.getByTestId('timeline-add-first').count()) break; await p6.waitForTimeout(400); }
    await p6.waitForTimeout(500);
    if (await p6.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p6.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) { if (await p6.getByTestId('landmark-next-action').count()) break; await p6.waitForTimeout(250); }
      await p6.waitForTimeout(500);
    }
    out.compact = await p6.evaluate(() => {
      const tbar = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const nowLbl = document.querySelector('[data-testid="travelbar-weather-now"]');
      const dest = document.querySelector('[data-testid="travelbar-destination"]');
      const notice = document.querySelector('[data-testid="map-auto-notice"]');
      const icon = notice?.querySelector('svg');
      const h1 = document.querySelector('header h1');
      return {
        compact: tbar?.getAttribute('data-compact') ?? null,
        tbarH: tbar ? Math.round(tbar.getBoundingClientRect().height) : null,
        rowText: (row?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        rowH: row ? Math.round(row.getBoundingClientRect().height) : null,
        rowCW: row?.clientWidth ?? null, rowSW: row?.scrollWidth ?? null,
        nowLabel: nowLbl ? { text: (nowLbl.innerText ?? '').trim(), h: Math.round(nowLbl.getBoundingClientRect().height), fs: getComputedStyle(nowLbl).fontSize, color: getComputedStyle(nowLbl).color } : null,
        destText: (dest?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        destCW: dest?.clientWidth ?? null, destSW: dest?.scrollWidth ?? null,
        notice: notice ? { text: (notice.innerText ?? '').replace(/\s+/g, ' ').trim(), iconClass: icon ? String(icon.getAttribute('class') ?? '') : null, w: Math.round(notice.getBoundingClientRect().width), h: Math.round(notice.getBoundingClientRect().height) } : null,
        title: h1?.innerText ?? null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p6.screenshot({ path: path.join(SHOT, `compact-${TAG}-390.png`) });
    await c6.close();
  }
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 800);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23156_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 15000));
