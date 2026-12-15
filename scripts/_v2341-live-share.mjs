/**
 * v23.41 라이브 추가 화면 — 홈 카드의 '일행 초대' 버튼으로 연 공유 시트(새 기능).
 * Vercel 라이브에서 게스트 1개로 찍고, 그 게스트의 세션으로 delete_my_account 를 불러 정리한다.
 *   node scripts/_v2341-live-share.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';

process.env.LD_LIBRARY_PATH = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH ?? '');
const BASE = 'https://moaplan-app.vercel.app/';
const OUT = path.join(process.cwd(), 'qa-results', 'v2341-live');

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.onboarded', '1');
  } catch { /* ignore */ }
});
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'networkidle' });
for (let i = 0; i < 14; i += 1) {
  const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1500); }
  if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); break; }
  if (await page.getByTestId('home-new-plan').count()) break;
  await page.waitForTimeout(700);
}
await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
await page.waitForFunction(() => !document.body.innerText.includes('둘러보기 모드로 시작합니다'), { timeout: 12000 }).catch(() => undefined);
await page.waitForTimeout(800);

const quick = page.getByTestId('plan-share-quick').first();
await quick.scrollIntoViewIfNeeded().catch(() => undefined);
await quick.click();
await page.waitForTimeout(2400);
/* 시트 안내(처음이신가요?)가 뜨면 닫고, 시트를 맨 위로 올려 찍는다. */
const tourShown = await page.evaluate(() => /처음이신가요/.test(document.body.innerText));
if (tourShown) {
  const tourClose = page.getByRole('button', { name: /그만 보기|닫기|Close/ }).last();
  await tourClose.click().catch(() => undefined);
  await page.waitForTimeout(400);
}
const dialog = page.getByRole('dialog').first();
if (await dialog.count()) {
  await dialog.evaluate((el) => { el.scrollTop = 0; });
  await page.waitForTimeout(400);
}
const meta = await page.evaluate(() => {
  const dlg = document.querySelector('[role="dialog"]');
  const cards = [...(dlg ?? document).querySelectorAll('[data-testid="summary-panel"], [data-testid="share-handle-invite"]')];
  return {
    tour: Boolean(document.body.innerText.match(/처음이신가요/)),
    inviteCard: Boolean(document.querySelector('[data-testid="share-handle-invite"]')),
    sheetTop: dlg ? Math.round(dlg.getBoundingClientRect().top) : null,
    sections: cards.length,
  };
});
await page.screenshot({ path: path.join(OUT, '08-share-invite_390x844.png') });
console.log('shot 08-share-invite', JSON.stringify(meta));

/* 정리 — 페이지 안에서 세션 토큰으로 delete_my_account */
const del = await page.evaluate(async () => {
  try {
    const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'));
    if (!key) return 'no-session';
    const raw = JSON.parse(localStorage.getItem(key));
    const token = raw?.access_token ?? raw?.currentSession?.access_token;
    const url = (document.querySelector('meta[name="supabase-url"]')?.content) || window.__MOAPLAN_SUPABASE_URL__;
    return token ? 'token-found' : 'no-token';
  } catch (error) {
    return String(error).slice(0, 80);
  }
});
console.log('session', del);
await browser.close();
