/** v23.83 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2383-probe'), { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4175';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4175, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 160)));
  await enterGuest(p);

  /* 빈 일정 — 오사카 새 일정 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor }; };
      const row = document.querySelector('[data-testid="travelbar-row"]');
      const rr = row?.getBoundingClientRect();
      const chips = [...(row?.children ?? [])].map((el) => { const r = el.getBoundingClientRect(); return { tag: el.tagName, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 26), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), wrap: r.height > 0 && el.scrollWidth > el.clientWidth + 1 }; });
      return {
        row: rr ? { w: Math.round(rr.width), h: Math.round(rr.height), left: Math.round(rr.left), right: Math.round(rr.right), scrollW: row.scrollWidth, clientW: row.clientWidth } : null,
        chips,
        card: one('travelbar'),
        hint: one('live-hint'),
        hintEmpty: one('live-hint-empty'),
        summary: one('timeline-summary'),
        flow: one('empty-flow'),
        add: one('timeline-add-first'),
        ai: one('empty-ai-fill'),
        land: one('empty-landmark-suggest'),
        quick: one('empty-quick-fill'),
        art: (() => { const el = document.querySelector('.empty-art'); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; })(),
        scrollW: document.documentElement.scrollWidth,
        docH: document.documentElement.scrollHeight,
      };
    });
    console.log(`EMPTY${w}`, JSON.stringify(m));
    await p.screenshot({ path: path.join(ROOT, `qa-results/v2383-probe/empty${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) { await pass.click().catch(() => undefined); await p.waitForTimeout(1200); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const pay = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right) }; };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky');
      const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { t: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; });
      return { unlocks: one('pro-pass-unlocks'), lis, card: one('pro-compare-glance'), example: one('pro-pass-example'), ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
    });
    console.log(`PAY${w}`, JSON.stringify(pay));
    await p.screenshot({ path: path.join(ROOT, `qa-results/v2383-probe/pay${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* 게스트 시트 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const sheet = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const r = dlg.getBoundingClientRect();
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const rr = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(rr.height), fs: parseFloat(getComputedStyle(el).fontSize) }; };
      return { h: Math.round(r.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, stepsNote: one('guest-sheet-steps-note'), loginNote: one('guest-sheet-login-note'), path: one('guest-sheet-backup-path'), next: one('guest-sheet-next-step'), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`SHEET${w}`, JSON.stringify(sheet));
    await p.screenshot({ path: path.join(ROOT, `qa-results/v2383-probe/sheet${w}.png`) });
  }
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
