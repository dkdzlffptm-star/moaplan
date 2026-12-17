/**
 * v23.60 임시 프로브 — 수정한 세 곳(페이월 CTA 베타 칩, 해외 자동 배지 두 줄, 지도 하단 간격)을
 * 390·360 데모에서 재 본다. 검사 스크립트(v2360-check)의 기대값을 정하기 위한 계측용.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2360-probe');
mkdirSync(OUT, { recursive: true });
{
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const report = {};
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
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
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  await enterGuest(p);

  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1100);
    const chip = p.getByRole('button', { name: /팀 패스/ }).first();
    if (await chip.count()) {
      await chip.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    report[`paywall${w}`] = await p.evaluate(() => {
      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: cs.fontSize, text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky');
      const fb = foot ? foot.getBoundingClientRect() : null;
      const det = document.querySelector('[data-testid="pro-compare-toggle"]');
      return {
        ctaChip: box('[data-testid="pro-cta-beta-chip"]'),
        note: box('[data-testid="pro-beta-note"]'),
        footTop: fb ? Math.round(fb.top) : null,
        footH: fb ? Math.round(fb.height) : null,
        chipTop: (() => { const el = document.querySelector('[data-testid="pro-cta-beta-chip"]'); return el ? Math.round(el.getBoundingClientRect().top) : null; })(),
        ctaBtn: box('[data-testid="pro-trial-start"]'),
        money: (dlg?.innerText.match(/3,900원/g) ?? []).length,
        scrollW: document.documentElement.scrollWidth,
        open: det?.hasAttribute('open') ?? null,
        rowsAbove: null,
      };
    });
    // 5행 펼침 — 하단 고정 CTA 위로 전부 보이는가
    await p.getByTestId('pro-compare-summary').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    report[`paywall${w}`].five = await p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('[data-testid="pro-compare-toggle"] .grid.grid-cols-\\[1\\.25fr_1fr_1fr\\]')).slice(1);
      const dlg = document.querySelector('[role="dialog"]');
      const foot = dlg?.querySelector('.sticky');
      const fb = foot ? foot.getBoundingClientRect() : null;
      return {
        n: rows.length,
        bottoms: rows.map((r) => Math.round(r.getBoundingClientRect().bottom)),
        footTop: fb ? Math.round(fb.top) : null,
        hidden: rows.filter((r) => fb && r.getBoundingClientRect().bottom > fb.top + 1).length,
      };
    });
    await p.screenshot({ path: path.join(OUT, `paywall-${w}.png`) });
    const close = p.getByRole('button', { name: '닫기', exact: true }).first();
    if (await close.count()) await close.click().catch(() => undefined);
    await p.waitForTimeout(450);
  }

  /* 해외 일정 — 자동 안내 배지 (구글 스크립트를 막아 폴백을 결정적으로 만든다) */
  await ctx.route(/maps\.googleapis\.com/, (r) => r.abort());
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const osaka = p.getByText(/오사카/).first();
  if (await osaka.count()) {
    await osaka.click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-auto-notice').count()) break;
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(320);
  }
  report.autoNotice = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-auto-notice"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect();
    return {
      text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
      auto: el.getAttribute('data-map-auto'),
      h: Math.round(r.height),
      w: Math.round(r.width),
      right: Math.round(r.right),
      lockLeft: lock ? Math.round(lock.left) : null,
      truncated: el.scrollWidth > el.clientWidth + 1,
    };
  });
  report.mapNote = await p.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) };
    };
    return {
      badges: rect('[data-testid="map-badges"]'),
      defaultLine: rect('[data-testid="map-note-default"]'),
      note: rect('[data-testid="map-note"]'),
      more: rect('[data-testid="map-note-more"]'),
      detailLine: rect('[data-testid="map-note-default-line"]'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.screenshot({ path: path.join(OUT, 'overseas-map.png') });
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
