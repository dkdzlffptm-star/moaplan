/** v23.150 2차 평가 보조 컷 2장 — (a) 약관 아코디언 펼침(12사실 유지) (b) 견본 모달 오프라인 팩 탭 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23150-live', 'raw');
mkdirSync(OUT, { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => existsSync(d) && !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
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
/* (a) 약관 아코디언 펼침 — 12사실 유지 */
await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); const dd = d; dd?.scrollIntoView?.({ block: 'end' }); });
await p.waitForTimeout(600);
await p.screenshot({ path: path.join(OUT, '05d-paywall-terms-open.png') });
/* (b) 견본 모달 오프라인 팩 탭 */
await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); const m = document.querySelector('[data-testid="pro-more-details"]'); if (m && !m.open) m.querySelector('summary')?.click(); });
await p.waitForTimeout(500);
await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-offline"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
await p.waitForTimeout(300);
await p.getByTestId('pro-sample-offline').click().catch(() => undefined);
await p.waitForTimeout(900);
await p.screenshot({ path: path.join(OUT, '05e-sample-offline.png') });
console.log('extra shots done');
await ctx.close();
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
