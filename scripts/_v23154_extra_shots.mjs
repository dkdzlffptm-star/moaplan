/** v23.159 21탄 평가 보조 컷(데모 빌드) — 페이월 접힘/펼침/약관 + 해외 상세 지도 카드 하단(1곳 390·360 · 여러 곳 오사카 예시) + 지도 출처 배지 상태. */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23154-live', 'raw');
mkdirSync(OUT, { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => existsSync(d) && !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(220); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log('shot', name); };
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(700);
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await enterGuest(p);
/* (1) 페이월 데모 접힘 390·360 · 펼침 · 약관 하단 */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1500);
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1400);
await shot(p, 'demo-01-paywall-folded-390');
await p.setViewportSize({ width: 360, height: 800 });
await p.waitForTimeout(400);
await shot(p, 'demo-01-paywall-folded-360');
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(350);
await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
await p.waitForTimeout(600);
await shot(p, 'demo-02-paywall-open-390');
await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
await p.waitForTimeout(500);
await shot(p, '05d-paywall-terms-open');
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(400);
/* (1b) 06a 마이(데모) — 백업 카드 2단계 자리(데모 안내) */
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1400);
await p.evaluate(() => window.scrollTo(0, 0));
await p.waitForTimeout(250);
await shot(p, 'demo-03-me-backup-step2-390');
/* (2) 해외 상세 1곳(랜드마크 1탭) — 지도 카드 하단(도크 알약 하나) 390·360 */
await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1200);
const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
if (await newBtn.count()) {
  await newBtn.click().catch(() => undefined);
  await p.waitForTimeout(1200);
  if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(3000);
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) await b.click().catch(() => undefined);
    await p.waitForTimeout(300);
  }
}
for (let i = 0; i < 24; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
await p.waitForTimeout(500);
if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
  await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
  for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
  await p.waitForTimeout(500);
}
const scrollMap = async () => { await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); }); };
await scrollMap();
await p.waitForTimeout(650);
await shot(p, '03-map-bottom-390');
await p.setViewportSize({ width: 360, height: 800 });
await p.waitForTimeout(450);
await scrollMap();
await p.waitForTimeout(450);
await shot(p, '03-map-bottom-360');
await ctx.close();
/* (3) 여러 곳(오사카 예시) 지도 탭 — 알약 하나(경유지) · 구간 칩 */
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx2.addInitScript(initScript);
await ctx2.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx2.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p2 = await ctx2.newPage();
await enterGuest(p2);
const sample = p2.getByRole('button', { name: /오사카 2박 3일/ }).first();
if (await sample.count()) { await sample.click().catch(() => undefined); await p2.waitForTimeout(2500); }
const tab = p2.getByTestId('plan-subtab-map');
if (await tab.count()) { await tab.click().catch(() => undefined); await p2.waitForTimeout(1200); }
for (let i = 0; i < 12; i += 1) { if (await p2.getByTestId('map-note').count()) break; await p2.evaluate(() => window.scrollBy(0, 320)); await p2.waitForTimeout(300); }
await p2.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
await p2.waitForTimeout(650);
await shot(p2, '03-map-multi-390');
await ctx2.close();
console.log('extra shots done');
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
