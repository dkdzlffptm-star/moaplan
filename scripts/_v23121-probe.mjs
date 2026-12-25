/**
 * v23.126 사전 계측 프로브(데모 빌드) — 헤더 폭 · 페이월 새 한 줄/대화상자 높이 · 게스트 시트 진행 알약/완료 조건 · 복원 안내 시트 높이 · 토글 1회 안내.
 *   node scripts/_v23121-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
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
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
try {
  /* 1. 헤더 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (r) => r.abort());
    await enterGuest(p);
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('svg');
        const sw = lbl?.querySelector('[role="switch"]');
        const lr = live?.getBoundingClientRect();
        const pr = plane?.getBoundingClientRect();
        const sr = sw?.getBoundingClientRect();
        const gr = group?.getBoundingClientRect();
        return {
          dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
          controls: box(group), live: box(live),
          liveKids: live ? [...live.children].map((c) => ({ text: (c.textContent ?? '').trim(), w: Math.round(c.getBoundingClientRect().width) })) : null,
          planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,
          groupRightPad: sr && gr ? Math.round(gr.right - sr.right) : null,
          liveAria: live?.getAttribute('aria-label'), pressed: live?.getAttribute('aria-pressed'),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`HEADER ${w}`, JSON.stringify(H));
    }
    /* 토글 1회 안내 확인: 끄고 → 다시 켜기 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.evaluate(() => localStorage.removeItem('moaplan.liveStatusNote.v1'));
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(600);
    const offState = await p.evaluate(() => ({ toast: document.querySelector('[data-testid="toast"]')?.innerText ?? null, flag: localStorage.getItem('moaplan.liveStatusNote.v1') }));
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(700);
    const onState = await p.evaluate(() => ({ toast: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim() || null, flag: localStorage.getItem('moaplan.liveStatusNote.v1'), toastCount: document.querySelectorAll('[data-testid="toast"]').length }));
    await p.waitForTimeout(5600);
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(500);
    await p.getByTestId('plan-live-toggle').click();
    await p.waitForTimeout(700);
    const second = await p.evaluate(() => ({ toast: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim() || null }));
    console.log('TOGGLE-NOTICE', JSON.stringify({ offState, onState, second }));
    await ctx.close();
  }
  /* 2. 페이월 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(350);
      const P = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
        const dlg = document.querySelector('[role="dialog"]');
        const foot = dlg?.querySelector('.sticky');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, dlgTop: dlg ? Math.round(dlg.getBoundingClientRect().top) : null,
          dlgScrollH: dlg?.scrollHeight, dlgClientH: dlg?.clientHeight,
          nopay: one('pro-cta-nopay'), cta: one('pro-trial-start'), row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'),
          hint: one('pro-iphone-webapp-hint'), restore: one('pro-restore'), example: one('pro-pass-example'), glance: one('pro-compare-glance'),
          foot: foot ? { t: Math.round(foot.getBoundingClientRect().top), h: Math.round(foot.getBoundingClientRect().height) } : null,
          money: (txt.match(/3,900원/g) ?? []).length, beta: (txt.match(/베타/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      console.log(`PAYWALL ${w}`, JSON.stringify(P));
    }
    await ctx.close();
  }
  /* 3. 게스트 시트 (마이 › 안내) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width) }; };
        return { h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight, progress: one('guest-sheet-progress'), finish: one('guest-sheet-finish'), note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), help: one('guest-sheet-path-help'), backup: one('guest-sheet-backup'), scrollW: document.documentElement.scrollWidth };
      });
      console.log(`GUESTSHEET ${w}`, JSON.stringify(S));
    }
    await ctx.close();
  }
  /* 4. 복원 안내 시트 (로그인 직후) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const G = await p.evaluate(() => {
        const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
        const dlg = prompt?.closest('[role="dialog"]');
        if (!prompt) return null;
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom) }; };
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, progress: one('guest-restore-progress'), steps: one('guest-restore-steps'), body: one('guest-restore-body'), check: one('guest-restore-check'), howto: one('guest-restore-howto'), go: one('guest-restore-go'), scrollW: document.documentElement.scrollWidth };
      });
      console.log(`RESTOREPROMPT ${w}`, JSON.stringify(G));
    }
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
