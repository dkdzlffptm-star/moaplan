/**
 * v23.151 실측 프로브 — ① 05 페이월(기본 접힘 · 펼침) 구조·높이·5칸 격자 리듬 · ② 05h 해외 상세 지도 카드 헤더(제목 말줄임·상단 컨트롤 바)
 *   npm run build:demo 선행 후  node scripts/_v23151_probe.mjs [tag]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'before';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = { at: new Date().toISOString(), tag: TAG, paywall: {}, follow: {} };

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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);

  /* ① 05 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const box = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim() };
    };
    const dr = dialog?.getBoundingClientRect();
    const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
      const r = li.getBoundingClientRect();
      const inner = [...li.querySelectorAll('span')].map((s) => { const sr = s.getBoundingClientRect(); return { l: Math.round(sr.left), r: Math.round(sr.right), w: Math.round(sr.width), text: (s.innerText ?? '').trim().slice(0, 16) }; });
      return { h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), inner };
    });
    return {
      dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), w: Math.round(dr.width), sh: dialog.scrollHeight, ch: dialog.clientHeight } : null,
      visTextLen: visText.length, visText: visText.slice(0, 520),
      boxes: { option: box('pro-option-team'), glance: box('pro-compare-glance'), baseline: box('pro-free-baseline'), unlocks: box('pro-pass-unlocks'), free: box('pro-pass-free-box'), value: box('pro-value-line'), cta: box('pro-trial-start'), footer: box('pro-footer-meta') },
      details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(d.getBoundingClientRect().height) })),
      cells, scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    out.paywall[w] = await readPay();
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23151-${TAG}-paywall-${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.evaluate(() => { for (const d of document.querySelectorAll('[role="dialog"] details')) { if (!d.open) d.querySelector('summary')?.click(); } });
  await p.waitForTimeout(450);
  out.paywallOpen = await readPay();
  await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23151-${TAG}-paywall-open-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ② 05h 해외 상세(오사카) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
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
  for (let i = 0; i < 24; i += 1) {
    if (await p.getByTestId('timeline-add-first').count()) break;
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(500);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) {
      if (await p.getByTestId('landmark-next-action').count()) break;
      await p.waitForTimeout(250);
    }
    await p.waitForTimeout(500);
  }
  const readMap = () => p.evaluate(() => {
    const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), cw: el.clientWidth, sw: el.scrollWidth, fs: parseFloat(cs.fontSize), display: cs.display }; };
    const title = document.querySelector('[data-testid="route-map-title"]');
    const header = title?.closest('.flex.items-center.justify-between');
    const leftGroup = title?.parentElement;
    const rightGroup = leftGroup?.nextElementSibling;
    const bar = document.querySelector('[data-testid="map-controls-bar"]');
    const map = document.querySelector('[data-map-scope]');
    return {
      header: bx('[data-testid="route-map-title"]') ? (() => { const r = header.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })() : null,
      leftGroup: leftGroup ? { w: Math.round(leftGroup.getBoundingClientRect().width), sw: leftGroup.scrollWidth } : null,
      rightGroup: rightGroup ? { w: Math.round(rightGroup.getBoundingClientRect().width) } : null,
      title: title ? { w: Math.round(title.getBoundingClientRect().width), cw: title.clientWidth, sw: title.scrollWidth, text: title.innerText, aria: title.getAttribute('aria-label') } : null,
      stat: (() => { const s = title?.nextElementSibling; if (!s) return null; const r = s.getBoundingClientRect(); return { w: Math.round(r.width), text: (s.innerText ?? '').trim(), display: getComputedStyle(s).display }; })(),
      add: bx('[data-testid="map-add-place"]'),
      bar: bar ? { w: Math.round(bar.getBoundingClientRect().width), h: Math.round(bar.getBoundingClientRect().height) } : null,
      hint: bx('[data-testid="map-immersive-hint"]'), label: bx('[data-testid="map-immersive-label"]'), imm: bx('[data-testid="map-immersive"]'), lock: bx('[data-testid="map-drag-toggle"]'),
      mapTop: map ? Math.round(map.getBoundingClientRect().top) : null, itemTop: (() => { const it = document.querySelector('[data-item-id]'); return it ? Math.round(it.getBoundingClientRect().top) : null; })(),
      vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    out.follow[w] = await readMap();
    await p.screenshot({ path: path.join(ROOT, 'qa-results', `v23151-${TAG}-follow-${w}.png`) });
  }
  await ctx.close();
} catch (e) {
  out.error = String(e?.stack ?? e).slice(0, 500);
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23151_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 0).slice(0, 4000));
