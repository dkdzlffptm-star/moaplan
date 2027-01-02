import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu', '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu'];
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
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  for (const w of [390, 360]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
    for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const out = await p.evaluate(() => {
      const node = [...document.querySelectorAll('h2')].find((h) => /백업·복원/.test(h.innerText))?.parentElement?.querySelector('p');
      const cs = node ? getComputedStyle(node) : getComputedStyle(document.body);
      const mk = (t, sz, wt) => { const s = document.createElement('span'); s.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:${cs.fontFamily};font-size:${sz}px;font-weight:${wt};letter-spacing:${cs.letterSpacing};`; s.textContent = t; document.body.appendChild(s); const r = s.getBoundingClientRect().width; s.remove(); return Math.round(r * 10) / 10; };
      const cands = ['일정 3개(예시 포함) · 장소 29곳 · 보관함 3개 백업됨', '숙소 비번·예약번호 포함 — 남에게 보내지 마세요', '13:02:09', ' · 13:02:09', '13:02', ' · 13:02', '2회', ' · 2회', '다시 백업', ' · 다시 백업', '12:34:56 백업', ' · 12:34:56 백업', '백업 2회', '2번째 백업'];
      const fonts = { fontFamily: cs.fontFamily, fontSize: cs.fontSize };
      return { fonts, w: Object.fromEntries(cands.map((t) => [t, mk(t, 12, 800)])), w10: Object.fromEntries(cands.map((t) => [t, mk(t, 10, 700)])), w115: Object.fromEntries(cands.map((t) => [t, mk(t, 11.5, 700)])) };
    });
    console.log(w, JSON.stringify(out));
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
