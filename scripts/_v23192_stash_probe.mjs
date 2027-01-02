/** v23.199 ① 인라인 저장 알림 띠 로컬 프로브(데모 빌드 · 390×844) — 겹침 0 실측 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.PROBE_BASE ?? 'http://127.0.0.1:4173';
const server = process.env.PROBE_BASE ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  if (await p.getByTestId('stash-empty-batch').count()) await p.getByTestId('stash-empty-batch').click().catch(() => undefined);
  else await p.getByTestId('stash-add-open').click().catch(() => undefined);
  await p.waitForTimeout(900);
  if (!(await p.getByTestId('stash-batch-input').count())) { await p.getByTestId('stash-batch-toggle').click().catch(() => undefined); await p.waitForTimeout(500); }
  await p.getByTestId('stash-batch-input').fill('도톤보리 & 글리코상\n구로몬 시장\n오코노미야키 미즈노').catch(() => undefined);
  await p.waitForTimeout(450);
  await p.getByTestId('stash-batch-save').click().catch(() => undefined);
  let saved = false;
  for (let k = 0; k < 70; k += 1) {
    await p.waitForTimeout(500);
    const t = await p.evaluate(() => (document.querySelector('[data-testid="stash-add-count"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
    if (/담았어요/.test(t)) { saved = true; break; }
  }
  const inSheet = await p.evaluate(() => {
    const t = document.querySelector('[data-testid="toast"]');
    const n = document.querySelector('[data-testid="stash-save-notice"]');
    return { savedText: (document.querySelector('[data-testid="stash-add-count"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), toast: Boolean(t), noticeInDom: Boolean(n), noticeText: (n?.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  await p.screenshot({ path: 'qa-results/_probe_stash_sheet_390.png' });
  await p.getByTestId('stash-add-done').click().catch(() => undefined);
  await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  const after = await p.evaluate(() => {
    const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
    const inter = (a, b) => (a && b) ? Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) * Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) : 0;
    const n = document.querySelector('[data-testid="stash-save-notice"]');
    const nr = rr(n);
    const targets = [...document.querySelectorAll('header button, [data-testid="stash-course-import"], [data-testid="stash-map-card"], [data-testid="stash-map-add"], main section, main h3')].map((el) => ({ id: el.getAttribute('data-testid') || (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), r: rr(el) }));
    const overlaps = nr ? targets.filter((x) => x.r && inter(nr, x.r) > 0).map((x) => ({ id: x.id, r: x.r, area: inter(nr, x.r) })) : [];
    const toast = document.querySelector('[data-testid="toast"]');
    return {
      placement: n?.getAttribute('data-placement') ?? null, notice: nr, noticeText: (n?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      toast: toast ? { placement: toast.getAttribute('data-placement'), r: rr(toast) } : null,
      importBtn: rr(document.querySelector('[data-testid="stash-course-import"]')),
      addOpen: rr(document.querySelector('[data-testid="stash-add-open"]')),
      mapCard: rr(document.querySelector('[data-testid="stash-map-card"]')),
      overlaps, scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: 'qa-results/_probe_stash_after_390.png' });
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'qa-results/_probe_stash_after2_390.png' });
  console.log(JSON.stringify({ saved, inSheet, after }, null, 1));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
