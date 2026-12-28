/** v23.151 2차 평가 보조 컷(데모 빌드) — 페이월 펼침·약관·오프라인 견본 + 지도 컨트롤 상태(몰입·1회 안내 뒤 '크게' 라벨). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23151-live', 'raw');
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
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
await p.waitForTimeout(1500);
await p.getByText(/팀 패스/).first().click().catch(() => undefined);
await p.waitForTimeout(1400);
/* (1) 데모 접힘 390·360 */
await shot(p, 'demo-01-paywall-folded-390');
await p.setViewportSize({ width: 360, height: 800 });
await p.waitForTimeout(400);
await shot(p, 'demo-01-paywall-folded-360');
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(350);
/* (2) 펼침 — 한 줄 접이식(견본·기준 문단·효용 예시·약관) */
await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
await p.waitForTimeout(600);
await shot(p, 'demo-02-paywall-more-open-390');
/* (3) 약관 3묶음까지 스크롤 */
await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
await p.waitForTimeout(500);
await shot(p, '05d-paywall-terms-open');
await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
await p.waitForTimeout(300);
/* (4) 오프라인 팩 견본 */
await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-offline"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
await p.waitForTimeout(300);
await p.getByTestId('pro-sample-offline').click().catch(() => undefined);
await p.waitForTimeout(900);
await shot(p, '05e-sample-offline');
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(300);
await p.keyboard.press('Escape').catch(() => undefined);
await p.waitForTimeout(300);
/* (5) 05h 해외 상세 → 지도 컨트롤: 몰입 켜짐·1회 안내 뒤 라벨('크게') */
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
await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
await p.waitForTimeout(700);
/* 1회 안내(힌트 라벨) 상태 그대로 한 컷 */
await shot(p, 'demo-03-follow-390');
await p.getByTestId('map-immersive').click().catch(() => undefined);
await p.waitForTimeout(800);
await shot(p, '03-map-immersive-on-390');
await p.getByTestId('map-immersive').click().catch(() => undefined);
await p.waitForTimeout(700);
await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
await p.waitForTimeout(400);
await shot(p, '03-map-after-hint-390');
await p.setViewportSize({ width: 360, height: 800 });
await p.waitForTimeout(450);
await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
await p.waitForTimeout(400);
await shot(p, '03-map-after-hint-360');
console.log('extra shots done');
await ctx.close();
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
