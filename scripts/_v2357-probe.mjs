/**
 * v23.57 관찰용 프로브 (데모, 390×844)
 *  ① 지도 전환 탭 — 실제로 그려진 지도와 활성 표시가 일치하는지(data-map-drawn / aria-pressed / '대체' 표시)
 *  ② 빈 일정 화면 — 헤더 말풍선이 떠 있는 동안 live-hint-empty 가 숨는지, 닫으면 다시 보이는지
 *  ③ 페이월 5행 상세표를 실제로 펼쳐 줄바꿈·넘침·잘림을 측정(390×844)
 *  ④ pageerror 0
 *
 *   npm run build:demo && node scripts/_v2357-probe.mjs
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
const out = { at: new Date().toISOString(), steps: {} };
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
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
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

  /* ① 데모 일정(성수동) — 지도 전환 탭 상태 */
  const cards = p.getByTestId('plan-card');
  const n = await cards.count();
  for (let i = 0; i < n; i += 1) {
    const text = (await cards.nth(i).innerText().catch(() => '')) ?? '';
    if (/성수|오사카/.test(text)) {
      await cards.nth(i).click().catch(() => undefined);
      await p.waitForTimeout(2600);
      break;
    }
  }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-provider-switch').count()) break;
    const openMap = p.getByRole('button', { name: /지도 열기/ });
    if (await openMap.count()) {
      await openMap.first().click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    await p.evaluate(() => window.scrollBy(0, 400));
    await p.waitForTimeout(300);
  }
  await p.waitForTimeout(1200);
  out.steps.mapSwitch = await p.evaluate(() => {
    const sw = document.querySelector('[data-testid="map-provider-switch"]');
    const host = document.querySelector('[data-map-scope][data-map-active]');
    if (!sw) return null;
    const tabs = [...sw.querySelectorAll('button')].map((b) => ({
      label: (b.textContent ?? '').replace(/\s+/g, ' ').trim(),
      pressed: b.getAttribute('aria-pressed'),
      state: b.getAttribute('data-map-tab-state'),
      box: Math.round(b.getBoundingClientRect().width),
    }));
    return {
      drawn: sw.getAttribute('data-map-drawn'),
      substituted: sw.getAttribute('data-map-substituted'),
      mapActive: host?.getAttribute('data-map-active') ?? null,
      tabs,
      switchW: Math.round(sw.getBoundingClientRect().width),
    };
  });
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  const mapEl = p.getByTestId('map-provider-switch');
  if (await mapEl.count()) await mapEl.scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(OUT, '01-map-switch.png') });

  /* ② 빈 일정 — 말풍선이 떠 있는 동안 빈 화면 한 줄이 숨는지 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
    await p.waitForTimeout(900);
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(400);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    if (await p.getByTestId('nickname-name').count()) {
      await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
      await p.getByTestId('nickname-save').click().catch(() => undefined);
      await p.waitForTimeout(2000);
    }
  }
  const readHints = () =>
    p.evaluate(() => ({
      bubble: document.querySelectorAll('[data-testid="live-hint"]').length,
      empty: document.querySelectorAll('[data-testid="live-hint-empty"]').length,
      emptyText: (document.querySelector('[data-testid="live-hint-empty"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      seen: localStorage.getItem('moaplan.liveHint.v1'),
      body: (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400),
    }));
  out.steps.emptyWithBubble = await readHints();
  await p.screenshot({ path: path.join(OUT, '02-empty-with-bubble.png') });
  if (await p.getByTestId('live-hint-close').count()) {
    await p.getByTestId('live-hint-close').click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  out.steps.emptyAfterClose = await readHints();
  await p.screenshot({ path: path.join(OUT, '03-empty-after-close.png') });

  /* ③ 페이월 5행 상세표 펼침 — 줄바꿈·넘침·잘림 측정 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const proChip = p.getByRole('button', { name: /팀 패스/ }).first();
  if (await proChip.count()) {
    await proChip.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  const summary = p.getByTestId('pro-compare-summary');
  if (await summary.count()) {
    await summary.scrollIntoViewIfNeeded().catch(() => undefined);
    await summary.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  out.steps.compare = await p.evaluate(() => {
    const det = document.querySelector('[data-testid="pro-compare-toggle"]');
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    };
    const cand = document.querySelector('[data-testid="pro-compare-toggle"]');
    const rows = det ? [...det.querySelectorAll('.grid')].map((g) => {
      const cells = [...g.children].map((c) => {
        const cs = getComputedStyle(c);
        const lh = parseFloat(cs.lineHeight) || 0;
        return {
          text: (c.textContent ?? '').replace(/\s+/g, ' ').trim(),
          w: Math.round(c.getBoundingClientRect().width),
          h: Math.round(c.getBoundingClientRect().height),
          lines: lh ? Math.round(c.getBoundingClientRect().height / lh) : null,
          clipped: c.scrollWidth > c.clientWidth + 1,
        };
      });
      return { cells };
    }) : [];
    const dlg = cand?.closest('[role="dialog"]');
    return {
      open: det?.hasAttribute('open') ?? null,
      rows,
      dialog: box(dlg),
      detailH: box(cand),
      scrollW: dlg?.scrollWidth ?? 0,
      clientW: dlg?.clientWidth ?? 0,
      vh: window.innerHeight,
    };
  });
  await p.screenshot({ path: path.join(OUT, '04-paywall-5row.png') });
  /* 5행 표만 확대 캡처 */
  const det = p.getByTestId('pro-compare-toggle');
  if (await det.count()) {
    await det.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, '05-paywall-5row-scrolled.png') });
    await det.screenshot({ path: path.join(OUT, '06-paywall-5row-only.png') }).catch(() => undefined);
  }
  out.steps.errors = errors.slice(0, 5);
  await ctx.close();
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
