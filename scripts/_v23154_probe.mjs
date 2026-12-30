/**
 * v23.163 실측 프로브 — ① 05h 헤더(위치 공유 알약 · 여행 모드 비행기 토글 · 목적지) ② 페이월 접힘(문구·여백) ③ 마이 백업 카드(2단계 로그인) ④ 게스트 저장 시트(반복)
 *   npm run build:demo 선행 후  node scripts/_v23154_probe.mjs [tag]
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
const SHOT = path.join(ROOT, 'qa-results', 'v23154-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, header: {}, paywall: {}, backup: {}, sheet: {} };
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
  /* ① 헤더 — 성수동 샘플(해외·긴 제목 아님) + 오사카 예시(긴 제목) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    const readHead = () => p.evaluate(() => {
      const bx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10 }; };
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
      const dest = document.querySelector('[data-testid="plan-destination-open"]');
      const group = document.querySelector('[data-testid="plan-top-controls"]');
      const plane = travel?.querySelector('svg');
      const sw = travel?.querySelector('[role="switch"]');
      return {
        live: bx(live), travel: bx(travel), dest: { ...bx(dest), text: (dest?.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: dest?.clientWidth, sw: dest?.scrollWidth },
        group: bx(group), plane: bx(plane), sw: bx(sw),
        travelBg: travel ? getComputedStyle(travel).backgroundColor : null, travelOn: travel?.getAttribute('data-on') ?? null,
        planeColor: plane ? getComputedStyle(plane).color : null, planeIcon: plane?.getAttribute('data-testid') ?? null,
        swAria: sw?.getAttribute('aria-label') ?? null, swChecked: sw?.getAttribute('aria-checked') ?? null,
        travelText: (travel?.innerText ?? '').replace(/\s+/g, ' ').trim(), travelAria: travel?.getAttribute('aria-label'), travelTitle: travel?.getAttribute('title'),
        travelHTML: (travel?.outerHTML ?? '').slice(0, 500),
        liveHTML: (live?.outerHTML ?? '').slice(0, 300),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      out.header[`seongsu-${w}`] = await readHead();
      await p.screenshot({ path: path.join(SHOT, `header-${TAG}-${w}.png`), clip: { x: 0, y: 0, width: w, height: 140 } });
    }
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      out.header[`osaka-${w}`] = await p.evaluate(() => {
        const bx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10 }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
        const dest = document.querySelector('[data-testid="plan-destination-open"]');
        const plane = travel?.querySelector('svg');
        const swi = travel?.querySelector('[role="switch"]');
        return { live: bx(live), travel: bx(travel), dest: bx(dest), destText: (dest?.innerText ?? '').replace(/\s+/g, ' ').trim(), title: document.title, scrollW: document.documentElement.scrollWidth,
          travelBg: travel ? getComputedStyle(travel).backgroundColor : null, travelOn: travel?.getAttribute('data-on') ?? null, planeColor: plane ? getComputedStyle(plane).color : null, swAria: swi?.getAttribute('aria-label') ?? null, swChecked: swi?.getAttribute('aria-checked') ?? null };
      });
      await p.screenshot({ path: path.join(SHOT, `header-osaka-${TAG}-${w}.png`), clip: { x: 0, y: 0, width: w, height: 180 } });
    }
    await ctx.close();
  }

  /* ② 페이월 접힘(390/360) */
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
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), rgt: Math.round(r.right), cw: el.clientWidth, sw: el.scrollWidth, fs: parseFloat(cs.fontSize), pad: cs.paddingLeft + '/' + cs.paddingRight, text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim().slice(0, 140) }; };
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const row = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const kids = [...el.children].map((c) => { const cr = c.getBoundingClientRect(); return { l: Math.round(cr.left), r: Math.round(cr.right), w: Math.round(cr.width), t: Math.round(cr.top), b: Math.round(cr.bottom), h: Math.round(cr.height) }; }); return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), kids }; };
      return {
        dialog: dr ? { h: Math.round(dr.height), t: Math.round(dr.top), b: Math.round(dr.bottom), l: Math.round(dr.left), r: Math.round(dr.right), w: Math.round(dr.width) } : null,
        visTextLen: visText.length,
        chip: bx('[data-testid="pro-cta-beta-chip"]'), note: bx('[data-testid="pro-beta-note"]'), noteRow: bx('[data-testid="pro-cta-note-row"]'),
        statusRow: row('[data-testid="pro-status-now-row"]'), statusNow: bx('[data-testid="pro-status-now"]'), statusLaunch: bx('[data-testid="pro-status-launch"]'),
        statusBox: bx('[data-testid="pro-free-baseline"]'),
        free: bx('[data-testid="pro-pass-free-box"]'), vs: bx('[data-testid="pro-vs-alt"]'),
        lis: [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').trim()),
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
    await p3.keyboard.press('Escape').catch(() => undefined);
    await p3.waitForTimeout(300);
    await c3.close();
  }

  /* ③ 마이 백업 카드(게스트 · 백업 파일 저장 전/후) */
  {
    const c4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c4.addInitScript(initScript);
    const p4 = await c4.newPage();
    await enterGuest(p4);
    await p4.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1500);
    const readBackup = () => p4.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 100), aria: el.getAttribute('aria-label') ?? '' }; };
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const grid = document.querySelector('[data-backup-primary]');
      return {
        primary: grid?.getAttribute('data-backup-primary') ?? null,
        card: card ? { h: Math.round(card.getBoundingClientRect().height), b: Math.round(card.getBoundingClientRect().bottom) } : null,
        save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
        login: bx('[data-testid="me-backup-login"]'), loginNote: bx('[data-testid="me-backup-login-demo-note"]'),
        guestLine: bx('[data-testid="me-backup-guest-line"]'), hint: bx('[data-testid="me-guest-restore-hint"]'), steps: bx('[data-testid="me-login-restore-steps"]'),
        trial: bx('[data-testid="me-backup-trial-hint"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    out.backup.before = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, `backup-before-${TAG}-390.png`) });
    await p4.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p4.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p4.waitForTimeout(1800);
    out.backup.after = await readBackup();
    await p4.screenshot({ path: path.join(SHOT, `backup-after-${TAG}-390.png`) });
    await c4.setViewportSize?.({ width: 360, height: 800 });
    await p4.setViewportSize({ width: 360, height: 800 });
    await p4.waitForTimeout(450);
    out.backup.after360 = await readBackup();
    await c4.close();
  }

  /* ④ 게스트 저장 시트(백업 확인 상태) 반복 문구 */
  {
    const c5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await c5.addInitScript(initScript);
    const p5 = await c5.newPage();
    await enterGuest(p5);
    await p5.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p5.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p5.waitForTimeout(1500);
    const nudge = p5.getByTestId('home-guest-backup-nudge').first();
    if (await nudge.count()) { await nudge.click().catch(() => undefined); await p5.waitForTimeout(900); }
    if (!(await p5.getByTestId('guest-save-sheet').count())) {
      await p5.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p5.waitForTimeout(1400);
      const gt = p5.getByTestId('guest-warning-toggle').first();
      if (await gt.count()) { await gt.click().catch(() => undefined); await p5.waitForTimeout(500); }
      const info = p5.getByTestId('me-guest-save-info').first();
      if (await info.count()) { await info.click().catch(() => undefined); await p5.waitForTimeout(900); }
    }
    out.sheet = await p5.evaluate(() => {
      const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
      if (!sheet) return { none: true, body: document.body.innerText.slice(0, 300) };
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) }; };
      const modal = sheet.closest('[role="dialog"]') ?? sheet.parentElement;
      return {
        modalH: Math.round(modal.getBoundingClientRect().height),
        body: (sheet.innerText ?? '').replace(/\s+/g, ' ').trim(),
        steps: bx('[data-testid="guest-sheet-steps"]'), stepsNote: bx('[data-testid="guest-sheet-steps-note"]'), path: bx('[data-testid="guest-sheet-backup-path"]'),
        lastBackup: bx('[data-testid="guest-sheet-last-backup"]'), confirmed: bx('[data-testid="guest-sheet-backup-confirmed"]'), again: bx('[data-testid="guest-sheet-backup-again"]'),
        backupBtn: bx('[data-testid="guest-sheet-backup"]'), loginGroup: bx('[data-testid="guest-sheet-login-group"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await p5.screenshot({ path: path.join(SHOT, `sheet-confirmed-${TAG}-390.png`) });
    await c5.close();
  }
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 800);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23154_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 12000));
