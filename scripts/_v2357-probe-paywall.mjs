/**
 * v23.57 ④ 페이월 5행 상세표 가독성 실측 (데모, 390×844 · 360×800)
 *  · 펼친 직후 각 행이 고정 CTA 푸터에 가리는지(행 rect ∩ 푸터 rect)
 *  · 스크롤로 모든 행이 온전히 보이는지
 *  · 줄바꿈(행별 line 수)·가로 넘침·글자 잘림
 *
 *   npm run build:demo && node scripts/_v2357-probe-paywall.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2357-probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const out = { at: new Date().toISOString(), sizes: {} };

const read = (p) =>
  p.evaluate(() => {
    const det = document.querySelector('[data-testid="pro-compare-toggle"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const footer = det?.closest('[role="dialog"]')?.querySelector('.sticky');
    const footerBox = box(footer);
    const rows = det ? [...det.querySelectorAll('.grid')].slice(1) : [];
    const detail = (c) => {
      const cs = getComputedStyle(c);
      const lh = parseFloat(cs.lineHeight) || 0;
      const h = c.getBoundingClientRect().height;
      return { text: (c.textContent ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(c.getBoundingClientRect().width), lines: lh ? Math.round(h / lh) : null, clipped: c.scrollWidth > c.clientWidth + 1 };
    };
    return {
      open: det?.hasAttribute('open') ?? null,
      footer: footerBox,
      detail: box(det),
      rows: rows.map((g) => {
        const cells = [...g.children].map(detail);
        const gb = g.getBoundingClientRect();
        const covered = footerBox ? gb.bottom > footerBox.top + 1 && gb.top < footerBox.bottom : false;
        return { top: Math.round(gb.top), bottom: Math.round(gb.bottom), covered, cells };
      }),
      scrollW: document.documentElement.scrollWidth,
    };
  });

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1000);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    const before = await read(p);
    const sum = p.getByTestId('pro-compare-summary');
    if (await sum.count()) {
      await sum.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    const justOpened = await read(p);
    await p.screenshot({ path: path.join(OUT, `paywall-5row-${w}-opened.png`) });
    /* 사용자가 스크롤로 표를 올렸을 때 */
    const det = p.getByTestId('pro-compare-toggle');
    if (await det.count()) await det.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(500);
    const scrolled = await read(p);
    await p.screenshot({ path: path.join(OUT, `paywall-5row-${w}-scrolled.png`) });
    out.sizes[w] = { before, justOpened, scrolled };
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(400);
  }
  await ctx.close();
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  writeFileSync(path.join(OUT, 'paywall-probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
for (const [w, s] of Object.entries(out.sizes ?? {})) {
  console.log(`== ${w} · 열림=${s.before.open} → 펼친 직후 open=${s.justOpened.open} detail=${JSON.stringify(s.justOpened.detail)} footer=${JSON.stringify(s.justOpened.footer)}`);
  for (const [i, r] of s.justOpened.rows.entries()) {
    console.log(`  행${i + 1} top=${r.top} bottom=${r.bottom} 가림=${r.covered ? 'YES' : 'no'} · ${r.cells.map((c) => `${c.text}(${c.lines}줄/${c.w}px${c.clipped ? '!CLIP' : ''})`).join(' | ')}`);
  }
  console.log(`  스크롤 뒤 가림: ${s.scrolled.rows.map((r) => (r.covered ? 'Y' : 'n')).join('')} · 넘침=${s.scrolled.scrollW}`);
}
