/** v23.171 치수 측정 — 홈 카드 날짜+목적지 폭, 톤 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(800);
  for (const w of [390, 360]) {
    await p.setViewportSize({ width: w, height: 800 });
    await p.waitForTimeout(400);
    const out = await p.evaluate(() => {
      const res = [];
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
      for (const c of cards) {
        const col = c.querySelector('.min-w-0.flex-1') ?? c.querySelector('span.min-w-0.flex-1');
        const colW = col ? Math.round(col.getBoundingClientRect().width) : null;
        const pEl = c.querySelector('p');
        const meta = [...c.querySelectorAll('div,span')].find((el) => String(el.className).includes('pr-[48px]') || String(el.className).includes('mr-[100px]'));
        res.push({ hero: c.getAttribute('data-testid') === 'home-hero', colW, pW: pEl ? Math.round(pEl.getBoundingClientRect().width) : null, pSW: pEl ? pEl.scrollWidth : null, pText: pEl?.innerText, metaW: meta ? Math.round(meta.getBoundingClientRect().width) : null, metaSW: meta ? meta.scrollWidth : null, metaText: meta?.innerText.replace(/\s+/g, ' ') });
      }
      // 가상 폭 측정
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-family:Pretendard,sans-serif;font-size:13px;font-weight:500;';
      document.body.appendChild(probe);
      const m = (t, wgt) => { probe.style.fontWeight = wgt; probe.textContent = t; return Math.round(probe.getBoundingClientRect().width * 10) / 10; };
      const measures = {
        d1: m('1.2 (토)', 500), d2: m('1.20 (수) ~ 1.22 (금) · 2박 3일', 500), d3: m('1.6 (수) ~ 1.7 (목) · 1박 2일', 500),
        dst: Object.fromEntries(['성수동', '오사카', '일본 오사카', '제주'].map((t) => [t, m(t, 600)])),
      };
      probe.remove();
      return { res, measures };
    });
    console.log('W' + w, JSON.stringify(out));
  }
} finally {
  await browser.close();
  if (server) await server.close();
}
