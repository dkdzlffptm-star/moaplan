/** v23.165 미리 실측 — 360 칩 폭 / 04b 히어로 날짜 줄 / 05b 320 '—' 줄바꿈 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

process.env.LD_LIBRARY_PATH = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync).concat(String(process.env.LD_LIBRARY_PATH ?? '')).join(':');
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23165-probe'); mkdirSync(SHOT, { recursive: true });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
const out = {};
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 0));
  out.home390 = await p.evaluate(() => {
    const hero = document.querySelector('[data-testid="home-hero"]');
    const line = hero?.querySelector('h3')?.nextElementSibling;
    const lr = line?.getBoundingClientRect();
    return line ? { text: line.innerText, html: line.innerHTML.slice(0, 400), cw: line.clientWidth, sw: line.scrollWidth, w: Math.round(lr.width), h: Math.round(lr.height), fs: getComputedStyle(line).fontSize } : null;
  });
  await p.screenshot({ path: path.join(SHOT, 'home-390.png') });

  /* 오사카 예시 → 지도 탭 */
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) {
    const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
    if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
  }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  const cnt = await exCards.count();
  for (let i = 0; i < cnt; i += 1) {
    const t = (await exCards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; }
  }
  await p.waitForTimeout(2500);
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    out[`map${w}`] = await p.evaluate(() => {
      const wrap = document.querySelector('[data-testid="route-map-segments"]');
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => { const r = a.getBoundingClientRect(); return { text: (a.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), cw: a.clientWidth, sw: a.scrollWidth }; });
      const hint = document.querySelector('[data-testid="route-map-segments-hint"]');
      const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      return {
        segs: chips, scrollLeft: wrap?.scrollLeft, cw: wrap?.clientWidth, sw: wrap?.scrollWidth, segMore: wrap?.getAttribute('data-seg-more'),
        hint: hint ? Math.round(hint.getBoundingClientRect().right) : null,
        hintL: hint ? Math.round(hint.getBoundingClientRect().left) : null,
        fadeL: fade ? Math.round(fade.getBoundingClientRect().left) : null, fadeW: fade ? Math.round(fade.getBoundingClientRect().width) : null,
        stat: stat ? { text: (stat.innerText ?? '').trim(), cw: stat.clientWidth, sw: stat.scrollWidth } : null,
      };
    });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  /* 05b paywall */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  for (const [w, h] of [[320, 568], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    out[`pay${w}`] = await p.evaluate(() => {
      const vs = document.querySelector('[data-testid="pro-vs-alt"]');
      const ul = document.querySelector('[data-testid="pro-pass-unlocks"] ul');
      const lis = ul ? [...ul.querySelectorAll('li')].map((li) => { const r = li.getBoundingClientRect(); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; }) : null;
      const dlg = document.querySelector('[role="dialog"]');
      const dr = dlg?.getBoundingClientRect();
      const lines = (el) => {
        if (!el) return [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const map = new Map(); let n;
        while ((n = walker.nextNode())) { const t = n.textContent ?? ''; for (let i = 0; i < t.length; i += 1) { const ch = t[i]; if (!ch.trim()) continue; const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1); const rect = rg.getBoundingClientRect(); if (!rect.height) continue; const key = Math.round(rect.top / 4); const cur = map.get(key) ?? { top: Math.round(rect.top), text: '' }; cur.text += ch; map.set(key, cur); } }
        return [...map.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
      };
      return { vs: vs ? { text: (vs.innerText ?? '').trim(), lines: lines(vs), h: Math.round(vs.getBoundingClientRect().height) } : null, lis, dlg: dr ? { h: Math.round(dr.height) } : null };
    });
  }
  await p.screenshot({ path: path.join(SHOT, 'pay-390.png') });
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, 'pay-320.png') });
} finally {
  writeFileSync(path.join(SHOT, 'probe1.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
  if (server) await server.close();
}
