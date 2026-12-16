/**
 * v23.53 — 로컬(데모 빌드)에서 검색 흐름만 빠르게 확인한다.
 *   npm run build:demo && npx vite preview --port 4173
 *   node scripts/_v2353-local-search.mjs
 * 보는 것: 국내 질의('성수 카페')가 카카오 REST 직접 호출로 5줄 이상, 몇 초에 뜨는지.
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'http://localhost:4173';
const OUT = path.join(ROOT, 'qa-results', '_v2353-probe');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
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
const net = [];
p.on('request', (r) => {
  const u = r.url();
  if (/dapi\.kakao|photon\.komoot|nominatim|functions\/v1|openapi/.test(u)) net.push({ phase: 'req', url: u.slice(0, 150), t: Date.now() });
});
p.on('response', async (res) => {
  const u = res.url();
  if (/dapi\.kakao|photon\.komoot|nominatim|functions\/v1/.test(u)) net.push({ phase: 'res', status: res.status(), url: u.slice(0, 150), t: Date.now() });
});
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(2000);
if (await p.getByText('둘러보기').count()) {
  await p.getByText('둘러보기').first().click().catch(() => undefined);
  await p.waitForTimeout(2500);
}
if (!(await p.getByTestId('timeline-add-place').count())) {
  const card = p.getByTestId('plan-card').first();
  if (await card.count()) { await card.click({ timeout: 5000 }).catch(() => undefined); await p.waitForTimeout(2500); }
}
if (!(await p.getByTestId('timeline-add-place').count())) {
  await p.getByTestId('home-start-new').first().click({ timeout: 5000 }).catch(() => undefined);
  await p.waitForTimeout(1500);
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(2600);
}
const add = p.getByTestId('timeline-add-place');
console.log('add-place 버튼:', await add.count());
await add.first().click({ timeout: 6000 }).catch((e) => console.log('click fail', String(e).slice(0, 80)));
await p.waitForTimeout(1200);
if (!(await p.getByTestId('place-search-context').count())) {
  console.log('본문:', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(-400));
}
const t0 = Date.now();
await p.locator('input.input').first().fill('성수 카페');
let firstAt = null;
for (let i = 0; i < 24; i += 1) {
  await p.waitForTimeout(400);
  const n = await p.locator('[data-testid="place-remote-result"]').count();
  if (n > 0 && firstAt === null) { firstAt = Date.now() - t0; break; }
}
await p.waitForTimeout(700);
const out = await p.evaluate(() => ({
  rows: [...document.querySelectorAll('[data-testid="place-remote-result"]')].map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').slice(0, 70)),
  source: (document.querySelector('[data-testid="place-remote-source"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  sourceNote: (document.querySelector('[data-testid="place-source-note"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
  broaden: Boolean(document.querySelector('[data-testid="place-search-broaden"]')),
}));
await p.screenshot({ path: path.join(OUT, 'local-search_390x844.png') });
console.log(JSON.stringify({ firstAt, ...out }, null, 2));
console.log('--- net ---');
for (const n of net) console.log(n.phase, n.status ?? '', n.url);
await browser.close();
