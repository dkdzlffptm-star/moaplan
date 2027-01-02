/** v23.204 탐침 2 — 오사카 2박 3일 일정의 헤더 날짜 줄(360·390) · 정산 리포트 · 오프라인 팩(무료 체험) · AI 코스 결과. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23195-probe');
mkdirSync(OUT, { recursive: true });
{
  const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = deps.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
async function openOsaka(p) {
  const card = p.locator('[data-testid="plan-card"]', { hasText: '오사카 2박 3일' }).first();
  await card.scrollIntoViewIfNeeded().catch(() => undefined);
  await card.click().catch(() => undefined);
  for (let i = 0; i < 25; i += 1) { if (/#\/plan\//.test(p.url())) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(2200);
  if (await p.getByTestId('tour-overlay').count()) await p.getByTestId('tour-skip-x').click().catch(() => undefined);
  await p.waitForTimeout(300);
}
try {
  for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    await openOsaka(p);
    const H = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-header-date"]');
      const h1 = document.querySelector('[data-testid="plan-header"] h1');
      if (!el) return { none: true, h1: h1?.innerText ?? null };
      const r = el.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(el);
      const rects = Array.from(rg.getClientRects()).filter((x) => x.width > 0 && x.height > 0);
      const maxR = Math.max(...rects.map((x) => x.right));
      rg.detach?.();
      return {
        text: el.innerText, sw: el.scrollWidth, cw: el.clientWidth, overflow: el.scrollWidth - el.clientWidth,
        rect: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width) }, textRight: Math.round(maxR),
        title: h1?.innerText, titleH: h1 ? Math.round(h1.getBoundingClientRect().height) : null,
        fs: getComputedStyle(el).fontSize,
        lineH: getComputedStyle(el).lineHeight,
      };
    });
    console.log(`[osaka header-date ${vp.width}]`, JSON.stringify(H));
    await p.screenshot({ path: path.join(OUT, `osaka-top-${vp.width}.png`) });
    if (vp.width === 390) {
      const splitTab = p.getByTestId('plan-subtab-split');
      if (await splitTab.count()) {
        await splitTab.click().catch(() => undefined);
        await p.waitForTimeout(1200);
        console.log('[osaka split]', JSON.stringify(await p.evaluate(() => ({
          reportCard: (document.querySelector('[data-testid="settlement-report-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 220),
        }))));
        await p.screenshot({ path: path.join(OUT, 'osaka-split.png') });
        await p.getByTestId('settlement-report-card').first().click().catch(() => undefined);
        await p.waitForTimeout(1200);
        console.log('[osaka report]', JSON.stringify(await p.evaluate(() => ({
          sheet: Boolean(document.querySelector('[data-testid="settlement-report-sheet"]')),
          rows: document.querySelectorAll('[data-testid="report-transfer-rows"] > *').length,
          members: document.querySelectorAll('[data-testid="report-member-rows"] > *').length,
          cur: document.querySelectorAll('[data-testid="report-currency-rows"] > *').length,
          text: (document.querySelector('[data-testid="settlement-report-sheet"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 600),
        }))));
        await p.screenshot({ path: path.join(OUT, 'osaka-report.png') });
        await p.keyboard.press('Escape').catch(() => undefined);
        await p.waitForTimeout(500);
      }
      // 오프라인 팩: 게이트 → 팀 패스(무료 체험) 시작 → 저장 → 저장 결과
      await p.getByTestId('plan-tools').click().catch(() => undefined);
      await p.waitForTimeout(700);
      await p.getByTestId('more-offline-pack').click().catch(() => undefined);
      await p.waitForTimeout(900);
      const up = p.getByTestId('offline-pack-upgrade');
      if (await up.count()) {
        await up.click().catch(() => undefined);
        await p.waitForTimeout(1000);
        console.log('[paywall]', JSON.stringify(await p.evaluate(() => ({ trial: Boolean(document.querySelector('[data-testid="pro-trial-start"]')), dlg: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 200) }))));
        await p.screenshot({ path: path.join(OUT, 'paywall-from-offline.png') });
        await p.getByTestId('pro-trial-start').click().catch(() => undefined);
        await p.waitForTimeout(1600);
        await p.screenshot({ path: path.join(OUT, 'after-trial.png') });
        console.log('[after trial]', JSON.stringify(await p.evaluate(() => ({ dlg: Boolean(document.querySelector('[role="dialog"]')), proKeys: Object.keys(localStorage).filter((k) => k.includes('pro')), body: document.body.innerText.includes('패스 사용 중') }))));
        // 시트 다시 열기
        const sheetOpen = await p.getByTestId('offline-pack-sheet').count();
        if (!sheetOpen) {
          await p.keyboard.press('Escape').catch(() => undefined);
          await p.waitForTimeout(500);
          await p.getByTestId('plan-tools').click().catch(() => undefined);
          await p.waitForTimeout(700);
          await p.getByTestId('more-offline-pack').click().catch(() => undefined);
          await p.waitForTimeout(900);
        }
      }
      const save = p.getByTestId('offline-pack-save');
      console.log('[offline save btn]', await save.count());
      if (await save.count()) {
        await save.click().catch(() => undefined);
        await p.waitForTimeout(1800);
        console.log('[offline saved]', JSON.stringify(await p.evaluate(() => ({
          saved: Boolean(document.querySelector('[data-testid="offline-pack-saved"]')),
          text: (document.querySelector('[data-testid="offline-pack-saved"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 220),
        }))));
        await p.screenshot({ path: path.join(OUT, 'offline-saved.png') });
        const open = p.getByTestId('offline-pack-open');
        if (await open.count()) {
          await open.click().catch(() => undefined);
          await p.waitForTimeout(1800);
          console.log('[offline view]', JSON.stringify(await p.evaluate(() => ({
            view: Boolean(document.querySelector('[data-testid="offline-pack-view"]')),
            days: document.querySelectorAll('[data-testid="offline-pack-day"]').length,
            stops: document.querySelectorAll('[data-testid="offline-pack-stop"]').length,
            map: Boolean(document.querySelector('[data-testid="offline-pack-map"]')),
            banner: (document.querySelector('[data-testid="offline-pack-banner"]')?.innerText ?? '').trim(),
            text: (document.querySelector('[data-testid="offline-pack-view"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 300),
          }))));
          await p.screenshot({ path: path.join(OUT, 'offline-view.png') });
          await p.screenshot({ path: path.join(OUT, 'offline-view-full.png'), fullPage: false });
        }
      }
    }
    await ctx.close();
  }
  // AI 코스 결과 (390) — 별도 컨텍스트: 도구 → AI 코스 → 요청 → 결과
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    await enterGuest(p);
    await openOsaka(p);
    await p.getByTestId('plan-tools').click().catch(() => undefined);
    await p.waitForTimeout(700);
    await p.getByTestId('more-ai-fill').click().catch(() => undefined);
    await p.waitForTimeout(900);
    await p.getByTestId('ai-run').click().catch(() => undefined);
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('ai-item-row').count()) break; await p.waitForTimeout(500); }
    await p.waitForTimeout(1200);
    console.log('[ai result]', JSON.stringify(await p.evaluate(() => ({
      rows: document.querySelectorAll('[data-testid="ai-item-row"]').length,
      text: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 600),
    }))));
    await p.screenshot({ path: path.join(OUT, 'ai-result.png') });
    await ctx.close();
  }
} catch (e) {
  console.error('ERR', e);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
