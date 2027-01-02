/* v23.202 06a 360 배너 펼침 레이아웃 상세 계측 — 로컬 preview(4173) 또는 PROBE_BASE 라이브.
 * 360·390 에서 접힘/펼침 상태의 모든 박스 높이·간격을 덤프한다. */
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
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const out = {};
try {
  for (const vp of [{ width: 360, height: 800 }, { width: 390, height: 844 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 200)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(700);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
    for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const collect = () => {
      const rr = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left), r: Math.round(r.right) }; };
      const q = (s) => document.querySelector(`[data-testid="${s}"]`);
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const navTop = nav ? Math.round(nav.getBoundingClientRect().top * 10) / 10 : null;
      const banner = q('guest-save-warning');
      const body = q('guest-warning-body');
      const actions = q('guest-warn-actions');
      const nextBtn = q('guest-warn-next');
      const prof = q('me-profile-card');
      const card = q('me-backup-card');
      const flow = q('me-backup-flow');
      const ul = q('me-backup-trial-hint');
      const alt = q('me-backup-google-alt');
      const google = q('me-backup-login');
      const exportBtn = q('me-backup-export');
      const kakao = q('me-backup-login-kakao');
      const restore = q('me-restore-file');
      const orEl = q('me-backup-login-or');
      const gl = q('me-backup-guest-line');
      const sub = card?.querySelector('p.text-ink-soft');
      const h2 = card?.querySelector('h2');
      const cs = (el, props) => { if (!el) return null; const c = getComputedStyle(el); return Object.fromEntries(props.map((k) => [k, c[k]])); };
      const crossing = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n = walker.nextNode();
      while (n) {
        const t = (n.textContent ?? '').trim();
        const par = n.parentElement;
        if (t && par && navTop != null && !nav.contains(par)) {
          const rg = document.createRange(); rg.selectNodeContents(n);
          for (const rc of Array.from(rg.getClientRects())) {
            if (rc.height > 0 && rc.top < navTop - 1 && rc.bottom > navTop + 1) crossing.push({ t: t.slice(0, 30), top: Math.round(rc.top), b: Math.round(rc.bottom) });
          }
          rg.detach?.();
        }
        n = walker.nextNode();
      }
      return {
        navTop,
        banner: rr(banner), toggle: rr(q('guest-warning-toggle')), body: rr(body), bodyP: rr(body?.querySelector('p')), saveInfo: rr(q('me-guest-save-info')), actions: rr(actions), nextBtn: rr(nextBtn),
        bannerStyle: cs(banner, ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'marginBottom', 'borderTopWidth']),
        bodyStyle: cs(body, ['marginTop']), actionsStyle: cs(actions, ['marginTop', 'rowGap']), bodyPStyle: cs(body?.querySelector('p'), ['fontSize', 'lineHeight']), nextBtnStyle: cs(nextBtn, ['minHeight', 'height', 'paddingTop', 'paddingBottom', 'fontSize', 'lineHeight']),
        note: rr(q('me-storage-note')),
        prof: rr(prof), profInner: rr(prof?.firstElementChild),
        card: rr(card), cardStyle: cs(card, ['paddingTop', 'paddingBottom']), h2: rr(h2), h2Style: cs(h2, ['fontSize', 'lineHeight']), gl: rr(gl), glStyle: cs(gl, ['fontSize', 'lineHeight', 'marginTop']), sub: rr(sub), subStyle: cs(sub, ['fontSize', 'lineHeight', 'marginTop']), subText: sub ? sub.innerText : null, glText: gl ? gl.innerText : null,
        flow: rr(flow), flowStyle: cs(flow, ['marginTop', 'rowGap']),
        exportBtn: rr(exportBtn), orEl: rr(orEl), kakao: rr(kakao), restore: rr(restore), ul: rr(ul), lis: [...(ul?.querySelectorAll('li') ?? [])].map((li) => rr(li)), ulStyle: cs(ul, ['marginTop', 'paddingTop', 'lineHeight', 'borderTopWidth']), alt: rr(alt), altStyle: cs(alt, ['marginTop', 'fontSize', 'lineHeight']), google: rr(google),
        main: rr(document.querySelector('main')), mainStyle: cs(document.querySelector('main'), ['paddingTop', 'rowGap', 'paddingBottom']),
        crossing, scrollW: document.documentElement.scrollWidth,
      };
    };
    const M = await p.evaluate(collect);
    const warnT = p.getByTestId('guest-warning-toggle').first();
    if (await warnT.count()) { await warnT.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const B = await p.evaluate(collect);
    await p.screenshot({ path: `qa-results/_probe94_open_${vp.width}.png` });
    out[vp.width] = { M, B, errs };
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
