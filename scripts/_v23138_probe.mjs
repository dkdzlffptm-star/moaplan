/** v23.138 디자인 6탄 프로브 — 03c 팝업 겹침 자동 자리 · 배지 근거 줄바꿈 · 05b 하단 메타 점 간격 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.env.PROBE_TAG ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23138_probe_${TAG}`);
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4177';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4177, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
  for (let i = 0; i < 10; i += 1) {
    const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    if (cards > 0) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(600);
};
const openSampleMap = async (p) => {
  await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(2300);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 300));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(700);
};
const log = (...a) => console.log(...a);

try {
  /* 1) 페이월 하단 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const m = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const meta = document.querySelector('[data-testid="pro-footer-meta"]');
        const dot = meta?.querySelector('span[aria-hidden]');
        const dr = dot ? dot.getBoundingClientRect() : null;
        const dlg = document.querySelector('[role="dialog"]');
        const sticky = dlg?.querySelector('.sticky');
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, meta: box('pro-footer-meta'), hint: box('pro-iphone-webapp-hint'), restore: box('pro-restore'), dot: dr ? { l: Math.round(dr.left), r: Math.round(dr.right), w: Math.round(dr.width), display: getComputedStyle(dot).display } : null, metaKids: meta ? [...meta.children].map((c) => c.getAttribute('data-testid') ?? c.tagName) : [], scrollW: document.documentElement.scrollWidth };
      });
      log(`paywall ${w}`, JSON.stringify(m));
      await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
    }
    await ctx.close();
  }

  /* 2) 지도 팝업 자동 자리 + 배지 근거 줄바꿈 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 160)));
    await enterGuest(p);
    await openSampleMap(p);
    const pins = await p.evaluate(() => [...document.querySelectorAll('.mp-pin-wrap')].map((el, i) => { const r = el.getBoundingClientRect(); return { i, cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2), t: (el.innerText ?? '').trim() }; }));
    log('pins', JSON.stringify(pins));
    const mapBox = await p.evaluate(() => { const el = document.querySelector('[data-map-scope]'); const m = el?.querySelector('.mp-leaflet') ?? el; const r = (m ?? el)?.getBoundingClientRect(); return r ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) } : null; });
    log('mapbox', JSON.stringify(mapBox));
    /* 첫 핀(1번) 탭 → 팝업 */
    const pinEl = p.locator('.mp-pin-wrap').first();
    await pinEl.scrollIntoViewIfNeeded().catch(() => undefined);
    await pinEl.click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(900);
    const pop = await p.evaluate(() => {
      const el = document.querySelector('.leaflet-popup');
      if (!el) return null;
      const w = el.querySelector('.leaflet-popup-content-wrapper');
      const wr = w.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const btn = el.querySelector('.leaflet-popup-close-button');
      const br = btn?.getBoundingClientRect();
      return { pos: el.getAttribute('data-mp-popup-pos'), overlap: el.getAttribute('data-mp-popup-overlap'), below: el.classList.contains('mp-popup-below'), wr: { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom), w: Math.round(wr.width), h: Math.round(wr.height) }, er: { l: Math.round(er.left), t: Math.round(er.top), r: Math.round(er.right), b: Math.round(er.bottom) }, closeBtn: btn ? { w: Math.round(br.width), h: Math.round(br.height), aria: btn.getAttribute('aria-label'), r: Math.round(br.right), t: Math.round(br.top) } : null, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
    });
    log('popup', JSON.stringify(pop));
    await p.screenshot({ path: path.join(OUT, 'map-popup-390.png') });
    /* 닫기 버튼 확인 */
    const closed = await p.evaluate(async () => {
      const btn = document.querySelector('.leaflet-popup-close-button');
      if (!btn) return 'no-btn';
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 300));
      return Boolean(document.querySelector('.leaflet-popup')) ? 'still-open' : 'closed';
    });
    log('close-by-button', closed);
    /* 다른 핀들도 눌러 자리 자동 선택을 본다(3번 핀은 위쪽 1번 핀과 겹치던 자리) */
    for (const idx of [2, 1, 4]) {
      const el2 = p.locator('.mp-pin-wrap').nth(idx);
      if (!(await el2.count())) continue;
      await el2.click({ force: true }).catch(() => undefined);
      await p.waitForTimeout(800);
      const info = await p.evaluate(() => {
        const el = document.querySelector('.leaflet-popup');
        if (!el) return null;
        const w = el.querySelector('.leaflet-popup-content-wrapper');
        const wr = w.getBoundingClientRect();
        return { pos: el.getAttribute('data-mp-popup-pos'), overlap: el.getAttribute('data-mp-popup-overlap'), below: el.classList.contains('mp-popup-below'), wr: { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom), w: Math.round(wr.width), h: Math.round(wr.height) }, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
      });
      log(`popup pin#${idx + 1}`, JSON.stringify(info));
      await p.screenshot({ path: path.join(OUT, `map-popup-pin${idx + 1}-390.png`) });
      await p.evaluate(async () => { const b = document.querySelector('.leaflet-popup-close-button'); b?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 250)); });
    }
    /* 배지 근거 줄바꿈 */
    await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(500);
    await p.getByTestId('map-badge-source').first().click().catch(() => undefined);
    await p.waitForTimeout(500);
    const det = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-badge-detail"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const spans = [...el.querySelectorAll('span')].map((s) => { const sr = s.getBoundingClientRect(); return { text: s.innerText, nowrap: /whitespace-nowrap/.test(s.className ?? ''), w: Math.round(sr.width), t: Math.round(sr.top), h: Math.round(sr.height) }; });
      /* 줄(라인) 구분: 텍스트 노드 Range 로 첫 글자/마지막 글자 좌표 비교는 생략 — 높이·스팬 위치로 본다 */
      return { h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), spans, strong: (el.querySelector('strong')?.innerText ?? '').trim(), html: el.innerHTML.slice(0, 400) };
    });
    log('badge-detail', JSON.stringify(det));
    await p.screenshot({ path: path.join(OUT, 'map-badge-detail-390.png') });
    /* 360 */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    const det360 = await p.evaluate(() => { const el = document.querySelector('[data-testid="map-badge-detail"]'); if (!el) return null; return { h: Math.round(el.getBoundingClientRect().height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; });
    log('badge-detail-360', JSON.stringify(det360));
    await p.screenshot({ path: path.join(OUT, 'map-badge-detail-360.png') });
    log('pageerrors', errs.length, errs.slice(0, 3).join(' | '));
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close().catch(() => undefined);
}
