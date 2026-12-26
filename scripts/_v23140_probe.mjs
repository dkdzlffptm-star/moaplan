/**
 * v23.141 전/후 실측 프로브 — 04b 홈('종료된 일정' 펼침)에서 `+ 새 일정` FAB ↔ 하단 링크 줄 겹침.
 * 데모 빌드(dist · 4173 preview)를 띄우고 게스트로 들어가 plan_seongsu 를 과거 날짜로 옮겨 '종료된 일정'을 만든 뒤
 * ① 접힘 ② 펼침 두 상태에서 390×844 · 360×800 의 FAB·footer·스크롤을 잰다.
 *
 *   node scripts/_v23140_probe.mjs [outDirSuffix]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const suffix = process.argv[2] ?? 'before';
const OUT = path.join(ROOT, 'qa-results', `_v23140_probe_${suffix}`);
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
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const measure = (p) => p.evaluate(() => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
  const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
  const fab = box('[data-testid="home-new-plan"]');
  const pwa = box('[data-testid="home-pwa-hint"]');
  const ft = box('[data-testid="home-store-footer"]');
  const row = box('[data-testid="home-footer-row"]');
  const nav = box('nav');
  return {
    scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
    fab, pwa, ft, row, nav,
    ovPwa: ov(fab, pwa), ovFt: ov(fab, ft),
    gapPwaFab: fab && pwa ? fab.t - pwa.b : null,
    gapFtFab: fab && ft ? fab.t - ft.b : null,
    rowPr: row ? getComputedStyle(document.querySelector('[data-testid="home-footer-row"]')).paddingRight : null,
    rowJustify: row ? getComputedStyle(document.querySelector('[data-testid="home-footer-row"]')).justifyContent : null,
    endedOpen: document.querySelector('[data-testid="home-ended-toggle"]')?.getAttribute('aria-expanded') ?? null,
  };
});

try {
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
    await p.waitForTimeout(1500);
    /* plan_seongsu 를 과거 날짜로 옮겨 '종료된 일정'을 만든다(데모 상태는 localStorage) */
    const patched = await p.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      if (!raw) return 'no-state';
      const st = JSON.parse(raw);
      let n = 0;
      for (const pl of st.plans ?? []) {
        if (pl.id === 'plan_seongsu' || /성수동/.test(pl.title ?? '')) { pl.start_date = '2026-12-20'; pl.end_date = '2026-12-20'; n += 1; }
      }
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
      return `patched ${n}`;
    });
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForTimeout(1800);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const out = { w, h, patched, collapsed: await measure(p) };
    await p.screenshot({ path: path.join(OUT, `probe-${w}-collapsed.png`) });
    const tg = p.getByTestId('home-ended-toggle').first();
    if (await tg.count()) { await tg.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.screenshot({ path: path.join(OUT, `probe-${w}-expanded-top.png`) });
    out.expandedTop = await measure(p);
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(500);
    out.expandedBottom = await measure(p);
    await p.screenshot({ path: path.join(OUT, `probe-${w}-expanded-bottom.png`) });
    console.log(JSON.stringify(out, null, 1));
    await ctx.close();
  }
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
