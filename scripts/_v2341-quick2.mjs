/** v23.41 빠른 계측 2 — 홈 카드 초대 버튼이 공유 시트를 열고, 카드 본문 클릭은 시트 없이 일정을 연다. */
import { preview } from 'vite';
import { chromium } from 'playwright';
process.env.LD_LIBRARY_PATH = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH ?? '');
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
const out = {};
const login = async () => {
  await p.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
  const enter = p.getByRole('button', { name: /둘러보기/ }).first();
  if (await enter.count()) { await enter.click(); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click(); await p.waitForTimeout(2400); }
};
await login();

/* ① 카드 초대 버튼 → 공유 시트 */
await p.getByTestId('plan-share-quick').nth(1).click();
await p.waitForTimeout(1800);
out.quickInvite = {
  url: p.url(),
  shareSheetOpen: await p.getByTestId('share-handle-invite').isVisible().catch(() => false),
  inviteLinkText: await p.getByText(/링크로 초대/).first().isVisible().catch(() => false),
  timelineVisible: await p.getByTestId('item-number').first().isVisible().catch(() => false),
  shareOpenBtn: await p.getByTestId('plan-share').first().isVisible().catch(() => false),
};
await p.screenshot({ path: 'qa-results/v2341/probe/06-quick-invite-sheet.png' });

/* 시트 닫고 홈으로 */
const closeBtn = p.getByRole('button', { name: /닫기|Close/ }).first();
if (await closeBtn.count()) { await closeBtn.click().catch(() => undefined); }
await p.waitForTimeout(600);

/* ② 뒤로 → 같은 카드를 본문 클릭하면 시트 없이 열린다 */
await p.goto('http://127.0.0.1:4174/#/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1500);
await p.getByTestId('plan-card').first().click();
await p.waitForTimeout(2200);
out.plainOpen = {
  url: p.url(),
  shareSheetOpen: await p.getByTestId('share-handle-invite').isVisible().catch(() => false),
  timelineVisible: await p.getByTestId('item-number').first().isVisible().catch(() => false),
};

/* ③ 공유 시트 안에서도 초대 링크가 보이고, 일행 초대 버튼은 32px */
out.quickSizes = await p.evaluate(() => [...document.querySelectorAll('[data-testid="plan-share-quick"]')].map((b) => {
  const r = b.getBoundingClientRect();
  return { w: Math.round(r.width), h: Math.round(r.height), label: b.getAttribute('aria-label') };
}));
out.errors = errors;
console.log(JSON.stringify(out, null, 1));
await browser.close();
await server.close();
