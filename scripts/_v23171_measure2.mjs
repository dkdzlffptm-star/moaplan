/** v23.171 실험 — 목록 카드 날짜 줄에 목적지 붙일 때 줄바꿈 여부 (390/360) */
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
  for (const w of [390, 360, 320]) {
    await p.setViewportSize({ width: w, height: 800 });
    await p.waitForTimeout(400);
    const out = await p.evaluate(() => {
      const res = [];
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
      for (const c of cards) {
        const isHero = c.getAttribute('data-testid') === 'home-hero';
        if (isHero) continue;
        const pEl = c.querySelector('p');
        const meta = [...c.querySelectorAll('div')].find((el) => String(el.className).includes('pr-[48px]'));
        const destSpan = meta?.querySelector('span span.truncate') ?? meta?.querySelector('span[aria-label^="목적지"]');
        const dest = destSpan?.innerText ?? null;
        const before = { pH: Math.round(pEl.getBoundingClientRect().height), cardH: Math.round(c.getBoundingClientRect().height) };
        // 실험: p 를 flex-wrap 으로 바꾸고 목적지 추가
        const dateText = pEl.innerText;
        pEl.className = 'mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium leading-[18px] text-ink-soft max-[380px]:gap-x-1';
        pEl.innerHTML = '';
        const s1 = document.createElement('span'); s1.className = 'whitespace-nowrap'; s1.textContent = dateText; pEl.appendChild(s1);
        if (dest) { const s2 = document.createElement('span'); s2.className = 'inline-flex min-w-0 max-w-full items-center whitespace-nowrap font-semibold'; s2.textContent = dest; pEl.appendChild(s2); }
        const after = { pH: Math.round(pEl.getBoundingClientRect().height), cardH: Math.round(c.getBoundingClientRect().height), pSW: pEl.scrollWidth, pCW: pEl.clientWidth, text: pEl.innerText.replace(/\s+/g, ' ') };
        res.push({ title: c.querySelector('h3')?.innerText, dest, before, after });
      }
      return res;
    });
    console.log('W' + w, JSON.stringify(out, null, 1));
  }
} finally {
  await browser.close();
  if (server) await server.close();
}
