/**
 * 페이월 '지금은 전부 무료' 기준 줄 가림 실측 프로브 (데모 390×844 · 360×800)
 *   node scripts/_probe-v2364-paywall.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2364-probe');
mkdirSync(OUT, { recursive: true });
{
  const deps = [
    '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu',
    '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu',
    '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu',
    '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu',
    '/workspace/.tools/libs/lib/x86_64-linux-gnu',
  ].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = deps.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  for (const [k, v] of Object.entries({
    'moaplan.profile.skip': '1',
    'moaplan.guide.v1': 'done',
    'moaplan:tour:optout': '1',
    'moaplan.storeNotice.v1': 'done',
    'moaplan.lang.v1': 'ko',
    'moaplan.guestSaveNudge.v1': 'done',
  })) localStorage.setItem(k, v);
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
const p = await ctx.newPage();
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
for (const [w, h] of [[390, 844], [360, 800]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1100);
  const chip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await chip.count()) {
    await chip.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sc = dlg?.querySelector('.overflow-y-auto') ?? dlg;
    if (sc) sc.scrollTop = 0;
    const inner = document.querySelector('[role="dialog"] > div') ?? dlg;
    if (inner) inner.scrollTop = 0;
  }).catch(() => undefined);
  await p.waitForTimeout(400);
  const m = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    };
    const dlg = document.querySelector('[role="dialog"]');
    const r = dlg?.getBoundingClientRect();
    return {
      dlg: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), scrollTop: dlg.scrollTop, scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
      baseline: box('[data-testid="pro-free-baseline"]'),
      card: box('[data-testid="pro-compare-glance"]'),
      example: box('[data-testid="pro-pass-example"]'),
      option: box('[data-testid="pro-option-team"]'),
      freeNote: box('[data-testid="pro-free-note"]'),
      pos: box('[data-testid="pro-positioning"]'),
      h2: box('[role="dialog"] h2'),
      ctaWrap: box('[role="dialog"] .sticky'),
      cta: box('[data-testid="pro-trial-start"]'),
      note: box('[data-testid="pro-beta-note"]'),
      toggle: box('[data-testid="pro-compare-toggle"]'),
      terms: box('[data-testid="pro-terms-accordion"]'),
    };
  });
  console.log(`\n=== ${w}×${h} ===`);
  for (const [k, v] of Object.entries(m)) console.log(k, JSON.stringify(v));
  await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
  const close = p.getByRole('button', { name: '닫기', exact: true }).first();
  if (await close.count()) await close.click().catch(() => undefined);
  await p.waitForTimeout(400);
}
await browser.close();
if (server) await server.close();
