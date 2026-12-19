/**
 * v23.86 프로브 — 오사카 일정 준비물 탭 상태 · 게스트 시트 details 닫힘/펼침 측정.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2386-probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.waitForTimeout(1000);

// 오사카 일정
const osk = p.getByRole('button', { name: /오사카/ }).first();
console.log('osaka card', await osk.count());
if (await osk.count()) {
  await osk.click();
  await p.waitForTimeout(2200);
  const ck = p.getByTestId('plan-subtab-checklist');
  if (await ck.count()) { await ck.click(); await p.waitForTimeout(800); }
  const info = await p.evaluate(() => {
    const body = document.body.innerText;
    return {
      packs: [...document.querySelectorAll('[data-testid^="checklist-pack-"]')].map((el) => el.getAttribute('data-testid') + ':' + (el.innerText ?? '').replace(/\s+/g, ' ').trim()),
      empty: Boolean(document.querySelector('[data-testid="checklist-empty"]')),
      emptyCta: Boolean(document.querySelector('[data-testid="checklist-empty-overseas-pack"]')),
      bodyHas: /유심/.test(body), items: [...document.querySelectorAll('[data-testid="checklist-empty"] ~ div, .rounded-xl.bg-white')].length,
      list: [...document.querySelectorAll('span.min-w-0.flex-1.truncate')].map((e) => e.textContent),
    };
  });
  console.log('osaka checklist', JSON.stringify(info).slice(0, 1200));
}

// 게스트 시트 details 측정 (마이 → 게스트 저장 안내)
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1400);
const warn = p.getByTestId('guest-warning-toggle');
if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
const infoBtn = p.getByTestId('me-guest-save-info');
if (await infoBtn.count()) { await infoBtn.first().click(); await p.waitForTimeout(1000); }
const measure = () => p.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(getComputedStyle(el).fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 80) }; };
  return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scroll: dlg ? `${dlg.scrollHeight}/${dlg.clientHeight}` : null, summary: box('[data-testid="guest-save-summary"]'), more: box('[data-testid="guest-sheet-more"]'), where: box('[data-testid="guest-save-where"]'), safe: box('[data-testid="guest-sheet-safe-card"]'), bodyTextLen: dlg ? dlg.innerText.length : null };
});
console.log('closed', JSON.stringify(await measure()));
await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
await p.waitForTimeout(500);
console.log('open', JSON.stringify(await measure()));
await p.screenshot({ path: path.join(OUT, 'guest-sheet-open.png') });
await browser.close();
if (server) await server.close().catch(() => undefined);
