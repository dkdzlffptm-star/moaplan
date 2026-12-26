/** v23.136 디자인 4탄 프로브 — 05b 하단 메타 행(아이폰+복원) · 03c 펼침 밀도 · 게스트 로그아웃 확인 모달 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.env.PROBE_TAG ?? 'after';
const OUT = path.join(ROOT, 'qa-results', `_v23136_probe_${TAG}`);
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
const log = (...a) => console.log(...a);

try {
  /* 1) 페이월 하단 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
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
        const dlg = document.querySelector('[role="dialog"]');
        const sticky = dlg?.querySelector('.sticky');
        const children = sticky ? [...sticky.children].map((el) => { const r = el.getBoundingClientRect(); return { tag: el.tagName, testid: el.getAttribute('data-testid') ?? '', t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; }) : [];
        return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, children, cta: box('pro-trial-start'), row: box('pro-cta-note-row'), meta: box('pro-footer-meta'), hint: box('pro-iphone-webapp-hint'), restore: box('pro-restore'), scrollW: document.documentElement.scrollWidth };
      });
      log(`paywall ${w}`, JSON.stringify(m));
      await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
    }
    log('pageerrors', errs.length, errs.slice(0, 2));
    await ctx.close();
  }

  /* 2) 지도 펼침 밀도 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await enterGuest(p);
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
    const read = () => p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      return { note: box('map-note'), body: box('map-meta-body'), badges: box('map-badges'), detail: box('map-badge-detail'), dock: box('map-directions-dock'), foot: box('map-note-footnotes'), line: box('map-note-default-line'), segs: box('route-map-segments') };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const closed = await read();
      await p.screenshot({ path: path.join(OUT, `map-closed-${w}.png`) });
      await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
      await p.waitForTimeout(500);
      const open = await read();
      await p.screenshot({ path: path.join(OUT, `map-open-${w}.png`) });
      await p.getByTestId('map-badge-eta').click().catch(() => undefined);
      await p.waitForTimeout(450);
      const det = await read();
      log(`map ${w} closed`, JSON.stringify(closed));
      log(`map ${w} open  `, JSON.stringify(open));
      log(`map ${w} detail`, JSON.stringify(det));
      await p.screenshot({ path: path.join(OUT, `map-detail-${w}.png`) });
      await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
    log('pageerrors', errs.length, errs.slice(0, 2));
    await ctx.close();
  }

  /* 3) 게스트 로그아웃 확인 모달 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const logoutBtn = p.getByRole('button', { name: /^로그아웃$/ }).first();
    await logoutBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => ({ onLogin: Boolean(document.querySelector('[data-testid="me-logout-row"]')) && document.body.innerText.includes('로그아웃'), plansText: (document.querySelector('[data-testid="home-stats"]')?.innerText ?? '').trim() }));
    await logoutBtn.click().catch(() => undefined);
    await p.waitForTimeout(800);
    const guard = await p.evaluate(() => {
      const g = document.querySelector('[data-testid="guest-logout-guard"]');
      const r = g?.getBoundingClientRect();
      const dlg = document.querySelector('[role="dialog"]');
      const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const br = el.getBoundingClientRect(); return { h: Math.round(br.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
      return g ? { has: true, w: Math.round(r.width), h: Math.round(r.height), dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, title: (g.querySelector('h2')?.innerText ?? '').trim(), body: b('guest-logout-guard-body'), backup: b('guest-logout-backup'), anyway: b('guest-logout-anyway'), cancel: b('guest-logout-cancel'), stillMe: Boolean(document.querySelector('[data-testid="me-logout-row"]')) } : { has: false };
    });
    log('logout guard', JSON.stringify(before), JSON.stringify(guard));
    await p.screenshot({ path: path.join(OUT, 'logout-guard-390.png') });
    /* '그냥 로그아웃' → 로그인 화면 */
    await p.getByTestId('guest-logout-anyway').click().catch(() => undefined);
    await p.waitForTimeout(1600);
    const after = await p.evaluate(() => ({ login: Boolean([...document.querySelectorAll('button')].find((b) => /Google로 계속하기/.test(b.innerText ?? ''))), hash: location.hash }));
    log('after anyway', JSON.stringify(after));
    log('pageerrors', errs.length, errs.slice(0, 2));
    await ctx.close();
  }
} catch (e) {
  console.error('PROBE ERROR', e);
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
