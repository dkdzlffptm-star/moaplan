/**
 * v23.161 실측 프로브(데모) — RouteMap 헤더 수치('총 ' 접두) 390/360 · 높이/말줄임 · 05b 페이월 비교표 칸.
 *   node scripts/_v23160_probe.mjs [tag]
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'before';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23160-probe');
mkdirSync(SHOT, { recursive: true });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.waitForTimeout(800);
  await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2400);
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }

  const read = () => p.evaluate(() => {
    const title = document.querySelector('[data-testid="route-map-title"]');
    const stat = document.querySelector('[data-testid="route-map-stat"]');
    const row = title?.closest('.flex.items-center.justify-between') ?? null;
    const left = title?.parentElement ?? null;
    const add = document.querySelector('[data-testid="map-add-place"]');
    const toggle = document.querySelector('[data-testid="route-map-toggle"]') ?? [...(row?.querySelectorAll('button') ?? [])].pop();
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), l: Math.round(b.left), r: Math.round(b.right) }; };
    const prefix = stat ? stat.querySelector('span') : null;
    return {
      row: r(row), left: r(left),
      leftKids: left ? [...left.children].map((c) => ({ tag: c.tagName, text: (c.innerText ?? '').trim().slice(0, 20), cw: c.clientWidth, sw: c.scrollWidth, ...r(c), cls: String(c.className ?? '').slice(0, 80) })) : null,
      title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth, ...r(title) } : null,
      stat: stat ? { text: stat.innerText.trim(), cw: stat.clientWidth, sw: stat.scrollWidth, aria: stat.getAttribute('aria-label'), ...r(stat), prefixDisplay: prefix ? getComputedStyle(prefix).display : null } : null,
      add: add ? { text: (add.innerText ?? '').trim(), ...r(add) } : null,
      toggle: r(toggle),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(400);
    const a = await read();
    await p.screenshot({ path: path.join(SHOT, `map-header-${TAG}-${w}.png`) });
    /* 강제로 '총 ' 접두를 보이게 했을 때 */
    const b = await p.evaluate(() => {
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const span = stat?.querySelector('span.hidden');
      if (span) span.classList.remove('hidden');
      const title = document.querySelector('[data-testid="route-map-title"]');
      const row = title?.closest('.flex.items-center.justify-between');
      const r = (el) => { if (!el) return null; const bb = el.getBoundingClientRect(); return { w: Math.round(bb.width), h: Math.round(bb.height), l: Math.round(bb.left), r: Math.round(bb.right) }; };
      const res = {
        statText: stat?.innerText.trim(), titleCw: title?.clientWidth, titleSw: title?.scrollWidth, titleW: r(title),
        stat: r(stat), add: r(document.querySelector('[data-testid="map-add-place"]')),
        rowOverflow: row ? row.scrollWidth - row.clientWidth : null,
      };
      return res;
    });
    console.log(`== ${w} ==`);
    console.log('A (현재)', JSON.stringify(a));
    console.log('B (총 노출)', JSON.stringify(b));
  }
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
