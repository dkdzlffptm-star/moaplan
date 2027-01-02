/** v23.206 빠른 실측 프로브 — 데모 빌드에서 인라인 알림 띠 높이·줄·넘침 + 준비물 360 스크롤 여유. */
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
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const state = (p) => p.evaluate(() => {
  const n = document.querySelector('[data-testid="me-backup-notice"]');
  if (!n) return null;
  const r = n.getBoundingClientRect();
  const span = n.querySelector('span');
  const lines = [];
  const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const txt = node.textContent ?? '';
    for (let i = 0; i < txt.length; i += 1) {
      const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
      const rc = rg.getBoundingClientRect();
      if (!rc.height) continue;
      const top = Math.round(rc.top);
      let line = lines.find((x) => Math.abs(x.top - top) <= 2);
      if (!line) { line = { top, text: '' }; lines.push(line); }
      line.text += txt[i];
    }
  }
  lines.sort((a, b) => a.top - b.top);
  const blocks = [...span.querySelectorAll(':scope > span')].map((b) => { const br = b.getBoundingClientRect(); return { t: (b.innerText ?? ''), top: Math.round(br.top), bottom: Math.round(br.bottom), h: Math.round(br.height), scrollW: b.scrollWidth, clientW: b.clientWidth }; });
  const card = document.querySelector('[data-testid="me-backup-card"]');
  const nav = document.querySelector('nav.fixed');
  const google = [...document.querySelectorAll('button')].find((b) => /Google로 로그인/.test(b.innerText ?? ''));
  const gr = google ? google.getBoundingClientRect() : null;
  return {
    h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom),
    spanW: Math.round(span.getBoundingClientRect().width),
    lines: lines.map((l) => ({ t: l.text.replace(/\u00A0/g, ' ').replace(/[\u2060]/g, '␠'), top: l.top })),
    blocks, raw: span.textContent, sw: document.documentElement.scrollWidth, vw: window.innerWidth,
    card: card ? { top: Math.round(card.getBoundingClientRect().top), bottom: Math.round(card.getBoundingClientRect().bottom) } : null,
    navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
    google: gr ? { top: Math.round(gr.top), bottom: Math.round(gr.bottom), visible: gr.bottom <= (nav ? nav.getBoundingClientRect().top : window.innerHeight) } : null,
  };
});
for (const vp of [{ w: 390, h: 844 }, { w: 360, h: 800 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dl;
  await p.waitForTimeout(320);
  const S = await state(p);
  console.log(vp.w, JSON.stringify(S, null, 1).slice(0, 2200));
  await p.screenshot({ path: `qa-results/_probe-v23204-${vp.w}.png` });
  /* 준비물 360 스크롤 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1000);
  for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.getByTestId('plan-card').first().click().catch(() => undefined);
  await p.waitForTimeout(1600);
  for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('plan-subtab-checklist').count()) break; await p.waitForTimeout(300); }
  await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const pack = p.getByTestId('checklist-pack-overseas').first();
  const packStay = (await pack.count()) ? pack : p.getByTestId('checklist-pack-stay').first();
  if (await packStay.count()) { await packStay.scrollIntoViewIfNeeded().catch(() => undefined); await packStay.click().catch(() => undefined); await p.waitForTimeout(1300); }
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.evaluate(() => window.scrollTo(0, 40)); await p.waitForTimeout(350);
  const ck = await p.evaluate(() => {
    const hdr = document.querySelector('[data-testid="plan-header"]');
    const prog = document.querySelector('[data-testid="checklist-progress"]');
    const el = [...prog.querySelectorAll('p')].find((x) => /완료/.test(x.innerText ?? ''));
    const r = el.getBoundingClientRect(); const hb = hdr.getBoundingClientRect().bottom;
    return { scrollY: Math.round(window.scrollY), headerBottom: Math.round(hb), titleTop: Math.round(r.top), clear: Math.round(r.top - hb), text: (prog.innerText ?? '').replace(/\s+/g, ' ') };
  });
  console.log(vp.w, 'checklist', JSON.stringify(ck));
  await ctx.close();
}
await browser.close();
if (server) await server.close().catch(() => undefined);
