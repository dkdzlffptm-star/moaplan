import { preview } from 'vite';
import { chromium } from 'playwright';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4311, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
const page = await ctx.newPage();
await page.addInitScript(() => localStorage.setItem('moaplan:tour:optout', '1'));
await page.goto('http://127.0.0.1:4311/', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(() => {});
await page.waitForTimeout(2500);
const state = await page.evaluate(() => JSON.parse(localStorage.getItem('moaplan.demo.state.v2') || '{}'));
console.log('boards', (state.boards || []).map((b) => `${b.id}:${b.name}`).join(','));
console.log('stashes', (state.stashes || []).length);
if (!(state.stashes || []).length) {
  await page.evaluate(() => {
    const key = 'moaplan.demo.state.v2';
    const st = JSON.parse(localStorage.getItem(key));
    const boardId = st.boards?.[0]?.id ?? 'board_x';
    if (!st.boards?.length) st.boards = [{ id: boardId, name: '내 보관함', owner_id: 'u_demo_moa', created_at: new Date().toISOString() }];
    st.stashes = [{ id: 'stash_v', board_id: boardId, name: '이치란 라멘', region: '오사카', category: 'food', source: '장소 검색', memo: 'm', cost: 0, lat: 34.6687, lng: 135.5013, likes: 0, added_by: '나' }];
    localStorage.setItem(key, JSON.stringify(st));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
}
await page.getByRole('button', { name: '보관함' }).first().click().catch(() => {});
await page.waitForTimeout(2500);
console.log('select count', await page.getByTestId('stash-select').count());
console.log('select box', await page.getByTestId('stash-select').first().boundingBox().catch(() => null));
console.log('delete box', await page.getByTestId('stash-delete').first().boundingBox().catch(() => null));
await page.screenshot({ path: 'qa-results/v2322/probe_stash.png' });
await browser.close();
await server.close();
