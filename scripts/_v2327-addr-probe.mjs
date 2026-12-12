/**
 * v23.27 후보 검증 — 장소 검색 결과의 주소 줄이 어디서 잘리는지 390×844 에서 잰다.
 *   MOA_BASE=http://127.0.0.1:4173 node scripts/_v2327-addr-probe.mjs
 * (dist 프리뷰를 띄워 두고 돌린다. 데모 모드라 검색은 공개 API 를 그대로 쓴다.)
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'http://127.0.0.1:4173').replace(/\/$/, '');
let previewServer = null;
if (/^http:\/\/127\.0\.0\.1/.test(BASE)) {
  const port = Number(new URL(BASE).port || 4173);
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) previewServer = await preview({ root: ROOT, preview: { host: '127.0.0.1', port, strictPort: true }, logLevel: 'warn' });
}
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2327', 'addr');
mkdirSync(OUT_DIR, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await ctx.newPage();
page.on('dialog', (d) => d.accept().catch(() => undefined));
const wait = (ms) => page.waitForTimeout(ms);
const out = {};

await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await wait(2500);
if (!(await page.getByTestId('home-new-plan').count())) {
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(3000);
}
await page.getByTestId('home-new-plan').first().click();
await wait(800);
await page.getByTestId('newplan-manual').click();
await wait(900);
// 여행 일정으로 전환 + 목적지 오사카
const sw = page.getByRole('switch', { name: '여행 일정' }).first();
if ((await sw.getAttribute('aria-checked')) !== 'true') await sw.click().catch(() => undefined);
await wait(500);
await page.locator('#plan-title').fill('오사카 골목 산책').catch(() => undefined);
const dest = page.getByTestId('newplan-dest-input');
await dest.fill('오사카').catch(() => undefined);
await wait(1600);
const sug = page.getByTestId('newplan-dest-suggest-osaka').first();
if (await sug.count()) await sug.click().catch(() => undefined);
await wait(800);
await page.getByTestId('newplan-submit').click();
await wait(2600);
out.planUrl = page.url();

// 장소 추가 → 검색
const openSheet = async () => {
  if (!(await page.getByTestId('place-search-context').count())) {
    if (await page.getByTestId('timeline-add-place').count()) await page.getByTestId('timeline-add-place').first().click();
    else await page.getByRole('button', { name: /첫 장소 추가/ }).first().click();
    await wait(1200);
    if (await page.getByTestId('nickname-name').count()) {
      await page.getByTestId('nickname-name').fill('성우');
      await page.getByTestId('nickname-save').click();
      await wait(2200);
    }
  }
};
const measure = () =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
    return rows.slice(0, 6).map((row) => {
      const r = row.getBoundingClientRect();
      const nameEl = row.querySelector('span.block.truncate');
      const addrEl = row.querySelector('span.mt-0\\.5');
      const inner = addrEl?.querySelector('span') ?? null;
      const cs = addrEl ? getComputedStyle(addrEl) : null;
      return {
        name: row.getAttribute('data-name'),
        rowW: Math.round(r.width),
        addrText: (addrEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        addrBoxW: addrEl ? Math.round(addrEl.getBoundingClientRect().width) : null,
        addrBoxH: addrEl ? Math.round(addrEl.getBoundingClientRect().height) : null,
        addrClient: addrEl?.clientWidth ?? null,
        addrScrollW: addrEl?.scrollWidth ?? null,
        clipped: addrEl ? addrEl.scrollWidth > addrEl.clientWidth + 1 : null,
        innerClient: inner?.clientWidth ?? null,
        innerScroll: inner?.scrollWidth ?? null,
        overflow: cs?.overflow ?? null,
        textOverflow: cs?.textOverflow ?? null,
        whiteSpace: cs?.whiteSpace ?? null,
        lineClamp: cs?.webkitLineClamp ?? null,
      };
    });
  });

await openSheet();
await page.locator('input[placeholder*="검색"]').first().fill('난바').catch(() => undefined);
await wait(4200);
out.namba = await measure();
await page.screenshot({ path: path.join(OUT_DIR, '01-namba.png') });

await page.locator('input[placeholder*="검색"]').first().fill('하르파').catch(() => undefined);
await wait(4200);
out.harpa = await measure();
await page.screenshot({ path: path.join(OUT_DIR, '02-harpa.png') });

writeFileSync(path.join(OUT_DIR, 'probe.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
await browser.close();
if (previewServer) await previewServer.close().catch(() => undefined);
