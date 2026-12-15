/**
 * v23.42 탐침 — 무료 범위 후보 5건을 390×844 데모 실화면에서 잰다(수정 전/후 같은 스크립트).
 *   ① 홈 안내 배너 — 줄 수·높이·첫 카드 y
 *   ② 공유 시트 — 블록 순서(링크 초대가 첫 블록인가)·카톡 요약 글자 크기
 *   ③ 게스트 저장·백업 안내 — 홈/공유 시트에서 보이나
 *   ④ 지도 핀 — 아이콘 상자·최소 중심 간격·히트 상자 겹침 수 · 저작권 표기와 +/− 버튼 사이 간격
 *   ⑤ 페이월 비교표 글자 대비 · 카톡 요약 가독성
 *
 *   npm run build:demo && node scripts/_v2342-probe.mjs [before|after]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const TAG = process.argv[2] ?? 'before';
const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2342', 'probe');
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
const newCtx = () => browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const report = { at: new Date().toISOString(), tag: TAG, base: BASE };

const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, `${TAG}-${name}.png`) });
};

const CONTRAST = `
  (function(fg, bg){
    const lum = (c) => {
      const v = c.map((x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
      return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
    };
    const a = lum(fg), b = lum(bg);
    const hi = Math.max(a, b), lo = Math.min(a, b);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  })
`;

try {
  /* ── 홈 ───────────────────────────────────────────────── */
  const ctx = await newCtx();
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.guide.v1', '');
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 200)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2600); }
  await p.waitForTimeout(1200);

  report.home = await p.evaluate(() => {
    const guide = document.querySelector('[data-testid="start-guide"]');
    const lines = guide
      ? [...guide.querySelectorAll('p,button')].filter((el) => el.getBoundingClientRect().height > 0).map((el) => {
          const cs = getComputedStyle(el);
          restate(el);
          return { text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 46), h: Math.round(el.getBoundingClientRect().height), fs: cs.fontSize };
        })
      : [];
    function restate() { /* noop */ }
    const firstCard = document.querySelector('[data-testid="home-hero"], [data-testid="plan-card"]');
    const g = guide ? guide.getBoundingClientRect() : null;
    const c = firstCard ? firstCard.getBoundingClientRect() : null;
    const footer = [...document.querySelectorAll('p')].map((el) => (el.textContent ?? '').trim()).find((t) => /기기에 임시 저장|기기 저장|자동 저장|로그인/.test(t) && t.length < 160) ?? null;
    return {
      guide: g ? { h: Math.round(g.height), top: Math.round(g.top), bottom: Math.round(g.bottom) } : null,
      guideLines: lines,
      guideBlockCount: guide ? [...guide.children].length : 0,
      firstCardTop: c ? Math.round(c.top) : null,
      pwaHint: Boolean(document.querySelector('[data-testid="home-pwa-hint"]')),
      footer,
    };
  });
  await shot(p, '01-home');

  /* ── 공유 시트 ─────────────────────────────────────────── */
  await p.getByTestId('plan-share-quick').first().click();
  await p.waitForTimeout(2600);
  report.share = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]') ?? document.body;
    const order = [...dlg.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid'))
      .filter((t) => ['share-link-panel', 'share-handle-invite', 'summary-panel', 'share-link-text', 'share-demo-note', 'share-link-off-banner'].includes(t));
    const uniq = order.filter((v, i) => order.indexOf(v) === i);
    const pre = document.querySelector('[data-testid="summary-preview"]');
    const linkBtn = document.querySelector('[data-testid="share-native"]');
    const handle = document.querySelector('[data-testid="share-handle-invite"]');
    const link = document.querySelector('[data-testid="share-link-panel"]');
    const r = (el) => (el ? Math.round(el.getBoundingClientRect().top) : null);
    const guestNote = [...dlg.querySelectorAll('p')].map((el) => (el.textContent ?? '').trim()).find((t) => /기기|브라우저|로그인하면/.test(t) && t.length < 200) ?? null;
    return {
      order: uniq,
      linkTop: r(link),
      handleTop: r(handle),
      linkBtnTop: r(linkBtn),
      summary: pre ? { fs: getComputedStyle(pre).fontSize, h: Math.round(pre.getBoundingClientRect().height) } : null,
      guestNote,
    };
  });
  await shot(p, '02-share');
  await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);

  /* ── 일정 지도 ────────────────────────────────────────── */
  await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await p.getByText('Day 1').first().waitFor({ timeout: 25000 });
  await p.waitForTimeout(2200);
  await p.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(3200);
  report.map = await p.evaluate(() => {
    const pins = [...document.querySelectorAll('.mp-pin')].map((el) => {
      const r = el.getBoundingClientRect();
      const wrap = el.parentElement?.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.round(r.width), wrapW: wrap ? Math.round(wrap.width) : null, wrapH: wrap ? Math.round(wrap.height) : null };
    });
    let min = null;
    let pairs = 0;
    for (let i = 0; i < pins.length; i += 1) {
      for (let j = i + 1; j < pins.length; j += 1) {
        const d = Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y);
        min = min === null ? d : Math.min(min, d);
        if (pins[i].wrapW && d < pins[i].wrapW) pairs += 1;
      }
    }
    const box = pins[0] ?? null;
    const zoom = document.querySelector('.leaflet-control-zoom');
    const attr = document.querySelector('.leaflet-control-attribution');
    const zr = zoom ? zoom.getBoundingClientRect() : null;
    const ar = attr ? attr.getBoundingClientRect() : null;
    let attrHit = null;
    if (ar) {
      const cx = ar.left + Math.min(30, ar.width / 2);
      attrHit = { top: document.elementFromPoint(cx, ar.top + 2)?.className?.toString().slice(0, 40) ?? null };
    }
    return {
      pins: pins.length,
      minGap: min === null ? null : Math.round(min * 10) / 10,
      pinW: box?.w ?? null,
      wrap: box ? `${box.wrapW}×${box.wrapH}` : null,
      hitOverlapPairs: pairs,
      zoom: zr ? { top: Math.round(zr.top), bottom: Math.round(zr.bottom), h: Math.round(zr.height), right: Math.round(zr.right) } : null,
      attr: ar ? { top: Math.round(ar.top), bottom: Math.round(ar.bottom), h: Math.round(ar.height), right: Math.round(ar.right), fs: getComputedStyle(attr).fontSize } : null,
      gapZoomAttr: zr && ar ? Math.round(ar.top - zr.bottom) : null,
      attrHit,
    };
  });
  await shot(p, '03-map');

  /* ── 페이월 ───────────────────────────────────────────── */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  const proBtn = p.getByRole('button', { name: /팀 패스|여행 패스/ }).first();
  if (await proBtn.count()) {
    await proBtn.click();
    await p.waitForTimeout(1600);
    report.paywall = await p.evaluate((CONTRAST_SRC) => {
      const contrast = eval(CONTRAST_SRC);
      const parse = (c) => (c.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);
      const dlg = document.querySelector('[role="dialog"]') ?? document.body;
      const nodes = [...dlg.querySelectorAll('span,p')].filter((el) => el.children.length === 0 && (el.textContent ?? '').trim());
      const measured = nodes.slice(0, 60).map((el) => {
        const cs = getComputedStyle(el);
        let bgEl = el;
        let bg = 'rgba(0, 0, 0, 0)';
        while (bgEl && /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement; }
        const fg = parse(cs.color);
        const b = parse(bg);
        return {
          text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24),
          fs: parseFloat(cs.fontSize),
          ratio: fg.length === 3 && b.length === 3 ? contrast(fg, b) : null,
        };
      });
      const low = measured.filter((m) => m.ratio !== null && m.ratio < 4.5 && m.fs < 18);
      return { nodes: measured.length, low: low.slice(0, 8), minRatio: Math.min(...measured.filter((m) => m.ratio !== null).map((m) => m.ratio)) };
    }, CONTRAST);
    await shot(p, '04-paywall');
  }
  report.errors = errors.slice(0, 4);
} catch (error) {
  report.error = String(error).slice(0, 400);
} finally {
  writeFileSync(path.join(OUT, `${TAG}.json`), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report, null, 1));
  await browser.close();
  await server?.close();
}
