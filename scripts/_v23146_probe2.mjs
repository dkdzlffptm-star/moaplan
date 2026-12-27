/** v23.146 probe C — 장소 검색 0건 · 오프라인 실패 화면 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23146-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ } };
const enterGuest = async (p) => { await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }); await p.waitForTimeout(900); const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first(); if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); } if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); } await p.waitForTimeout(900); };
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(180); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); };

try {
  for (const mode of ['empty', 'offline', 'failed']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('PAGEERR', String(e?.message ?? e).slice(0, 120)));
    await enterGuest(p);
    const card = p.getByRole('button', { name: /성수동/ }).first();
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2200);
    const add = p.getByTestId('timeline-add-place').first();
    await add.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    await add.click({ timeout: 4000 }).catch((e) => console.log('ADD ERR', String(e).slice(0, 120)));
    await p.waitForTimeout(900);
    if (mode === 'offline') await ctx.setOffline(true).catch(() => undefined);
    if (mode === 'failed') await ctx.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(BASE)) return route.continue(); return route.abort(); });
    const searchInp = p.getByTestId('place-search-input').first();
    console.log(mode, 'input count', await searchInp.count());
    if (await searchInp.count()) {
      await searchInp.fill(mode === 'empty' ? 'ㅋㅋㅋ없는장소' : '성수 카페').catch((e) => console.log('FILL ERR', String(e).slice(0, 100)));
      await p.waitForTimeout(mode === 'empty' ? 7000 : 4500);
      await shot(p, `C-search-${mode}-390`);
      const t = await p.evaluate(() => ({
        noRes: document.querySelector('[data-testid="place-no-results"]')?.innerText ?? null,
        searching: Boolean(document.querySelector('[data-testid="place-searching"]')),
        nameResolving: Boolean(document.querySelector('[data-testid="place-name-resolving"]')),
        remoteSource: document.querySelector('[data-testid="place-remote-source"]')?.innerText ?? null,
        netState: document.querySelector('[data-testid="place-remote-source"]')?.getAttribute('data-net-state') ?? null,
        retry: document.querySelector('[data-testid="place-search-retry"]')?.innerText ?? null,
        remoteCount: document.querySelectorAll('[data-testid="place-remote-result"]').length,
        broaden: document.querySelector('[data-testid="place-search-broaden"]')?.innerText ?? null,
        moreToggle: document.querySelector('[data-testid="place-more-input-toggle"]')?.innerText ?? null,
        gmaps: document.querySelector('[data-testid="place-google-maps-search"]')?.innerText ?? null,
        scrollW: document.documentElement.scrollWidth,
        sheetText: document.querySelector('[role="dialog"]')?.innerText?.replace(/\s+/g, ' ').slice(0, 500) ?? null,
      }));
      console.log(mode, JSON.stringify(t));
      if (mode === 'failed') {
        await ctx.unroute('**/*').catch(() => undefined);
        const rb = p.getByTestId('place-search-retry');
        if (await rb.count()) { await rb.click().catch(() => undefined); await p.waitForTimeout(4500); }
        const t2 = await p.evaluate(() => ({ netState: document.querySelector('[data-testid="place-remote-source"]')?.getAttribute('data-net-state') ?? null, remoteSource: document.querySelector('[data-testid="place-remote-source"]')?.innerText ?? null, remoteCount: document.querySelectorAll('[data-testid="place-remote-result"]').length, retry: Boolean(document.querySelector('[data-testid="place-search-retry"]')) }));
        console.log('failed-after-retry', JSON.stringify(t2));
      }
    } else {
      console.log(mode, 'body', await p.evaluate(() => document.body.innerText.slice(0, 500)));
      await shot(p, `C-search-${mode}-nofield-390`);
    }
    await ctx.close();
  }
} catch (e) { console.error('ERR', e); } finally { await browser.close().catch(() => undefined); if (server) await server.close().catch(() => undefined); }
