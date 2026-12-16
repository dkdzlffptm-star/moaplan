/**
 * v23.53 — 일정 상단 헤더 밀도 실측(390·360px). 데모 빌드 기준.
 *   node scripts/_v2353-header-probe.mjs
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'http://127.0.0.1:4173';
const OUT = path.join(ROOT, 'qa-results', '_v2353-probe');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const report = {};
for (const width of [390, 360]) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({
        'moaplan:tour:optout': '1',
        'moaplan.profile.skip': '1',
        'moaplan.lang.v1': 'ko',
        'moaplan.storeNotice.v1': 'done',
        'moaplan.guestSaveNudge.v1': 'done',
        'moaplan.guide.v1': 'done',
      })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1800);
  if (await p.getByText('둘러보기').count()) {
    await p.getByText('둘러보기').first().click().catch(() => undefined);
    await p.waitForTimeout(2500);
  }
  // 해외 일정(오사카 예시) 카드 열기 — 여행 모드·현지 시각이 함께 있는 화면
  const cards = p.getByTestId('plan-card');
  const n = await cards.count();
  let opened = false;
  for (let i = 0; i < n; i += 1) {
    const text = (await cards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카|도쿄|여행/.test(text)) {
      await cards.nth(i).click().catch(() => undefined);
      await p.waitForTimeout(2600);
      opened = true;
      break;
    }
  }
  if (!opened && n > 0) {
    await cards.first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  const info = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    };
    const header = document.querySelector('header');
    const dest = document.querySelector('[data-testid="plan-destination-open"]');
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const sw = document.querySelector('[role="switch"][aria-label="여행 모드"]');
    const travelLabel = sw?.closest('label') ?? null;
    const row = dest?.parentElement?.parentElement ?? null;
    return {
      viewport: window.innerWidth,
      header: box(header),
      row: box(row),
      rowScroll: row ? { scrollWidth: row.scrollWidth, clientWidth: row.clientWidth } : null,
      dest: box(dest),
      destText: (dest?.textContent ?? '').trim(),
      live: box(live),
      switch: box(sw),
      travelLabel: box(travelLabel),
      travelText: (travelLabel?.textContent ?? '').trim(),
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  report[width] = info;
  await p.screenshot({ path: path.join(OUT, `header-${width}.png`), clip: { x: 0, y: 0, width, height: 240 } });
  await ctx.close();
}
writeFileSync(path.join(OUT, 'header.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
