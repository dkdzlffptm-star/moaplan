/** v23.107 문구 축약 실측 프로브 — 페이월 기준 줄·CTA·칩, 게스트 시트 요약 줄 수, 공유 시트 상단 설명 줄 수 (390/360) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
process.env.LD_LIBRARY_PATH = [...[sysroot, ...deps].filter((d) => existsSync(d)), String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
const BASE = 'http://127.0.0.1:4173';

const lineInfo = (sel) => p.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
  return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), lh: Math.round(lh * 10) / 10, lines: Math.round(r.height / lh), sw: el.scrollWidth, cw: el.clientWidth };
}, sel);

await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1000);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }

/* 1) 페이월 */
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1300);
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  console.log(`\n== paywall ${w} ==`);
  for (const sel of ['[data-testid="pro-status-now"]', '[data-testid="pro-status-launch"]', '[data-testid="pro-trial-start"]', '[data-testid="pro-cta-beta-chip"]', '[data-testid="pro-beta-note"]', '[data-testid="pro-option-team"]']) {
    console.log(sel, JSON.stringify(await lineInfo(sel)));
  }
  const pay = await p.evaluate(() => {
    const t = document.querySelector('[role="dialog"]')?.innerText ?? '';
    return { freeCount: (t.match(/무료/g) ?? []).length, payCount: (t.match(/실결제 없음|결제 없이/g) ?? []).length, dialogText: t.replace(/\s+/g, ' ').slice(0, 400) };
  });
  console.log('counts', JSON.stringify(pay).slice(0, 700));
}
await p.setViewportSize({ width: 390, height: 844 });
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(500);

/* 2) 게스트 저장 시트 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
const gwt = p.getByTestId('guest-warning-toggle');
if (await gwt.count()) { await gwt.first().click().catch(() => undefined); await p.waitForTimeout(500); }
const info = p.getByTestId('me-guest-save-info');
if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  console.log(`\n== guest sheet ${w} ==`);
  console.log('summary', JSON.stringify(await lineInfo('[data-testid="guest-save-summary"] p')));
  const gs = await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { h: Math.round(d.getBoundingClientRect().height), scrollH: d.scrollHeight, clientH: d.clientHeight } : null; });
  console.log('dlg', JSON.stringify(gs));
  await p.locator('[data-testid="guest-sheet-login-fold"] summary').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const gsOpen = await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const f = document.querySelector('[data-testid="guest-sheet-login-fold"]'); return d ? { h: Math.round(d.getBoundingClientRect().height), scrollH: d.scrollHeight, clientH: d.clientHeight, foldOpen: f ? f.hasAttribute('open') : null, note: document.querySelector('[data-testid="guest-sheet-login-note"]')?.innerText?.replace(/\s+/g, ' ').trim()?.slice(0, 50), google: document.querySelector('[data-testid="guest-sheet-link-google"]') ? Math.round(document.querySelector('[data-testid="guest-sheet-link-google"]').getBoundingClientRect().top) : null } : null; });
  console.log('open', JSON.stringify(gsOpen));
  await p.locator('[data-testid="guest-sheet-login-fold"] summary').click().catch(() => undefined);
  await p.waitForTimeout(300);
}
await p.setViewportSize({ width: 390, height: 844 });
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(400);

/* 3) 공유 시트 */
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1300);
const hero = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
if (await hero.count()) { await hero.click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.getByTestId('plan-share').click().catch(() => undefined);
await p.waitForTimeout(900);
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(400);
  console.log(`\n== share ${w} ==`);
  const sh = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sub = [...(dlg?.querySelectorAll('p') ?? [])].find((e) => e.innerText.includes('링크를 아는 사람은') || e.innerText.includes('Anyone with the link'));
    const panel = document.querySelector('[data-testid="share-link-panel"]');
    const desc = panel ? [...panel.querySelectorAll('p')].find((e) => !/링크로 초대|Invite with a link/.test(e.innerText)) : null;
    const btn = document.querySelector('[data-testid="share-native"]');
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), fs: parseFloat(cs.fontSize), lh: Math.round(lh * 10) / 10, lines: Math.round(r.height / lh) }; };
    return { sub: box(sub), desc: box(desc), btn: box(btn) };
  });
  console.log(JSON.stringify(sh, null, 1));
}
await browser.close(); await server.close();
