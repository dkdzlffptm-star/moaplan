/**
 * 드래그 뒤 새로고침에 항목이 사라지는지 확인하는 디버그 프로브
 */
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const PORT = 4194;
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 180)); });
const stateInfo = () =>
  page.evaluate(() => {
    const raw = localStorage.getItem('moaplan.demo.state.v2') ?? '';
    let items = 0;
    let plans = 0;
    try {
      const s = JSON.parse(raw);
      items = (s.items ?? []).length;
      plans = (s.plans ?? []).length;
    } catch {
      /* ignore */
    }
    return { len: raw.length, items, plans, url: location.hash, plansDOM: document.querySelectorAll('[data-item-id]').length };
  });

try {
  await page.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.removeItem('moaplan:place:continue'); } catch {} });
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill('드래그').catch(() => undefined);
    await page.getByTestId('profile-handle').fill('drag1').catch(() => undefined);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(4000);
  }
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-preset-today').click({ timeout: 10000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(2500);
  if (await page.getByTestId('tour-skip-x').count()) await page.getByTestId('tour-skip-x').click().catch(() => undefined);

  const add = async (title, time) => {
    await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
    await page.waitForTimeout(700);
    await page.locator('input[placeholder*="장소명"]').first().fill(title);
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
    await page.locator('#place-title').waitFor({ timeout: 6000 });
    await page.locator('#place-title').fill(title);
    const unset = page.getByTestId('place-time-unset');
    if (await unset.count()) await unset.click({ timeout: 5000 });
    await page.locator('#place-time').fill(time);
    await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
    await page.waitForTimeout(1700);
    if (await page.getByRole('dialog').count()) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      if (await page.getByTestId('place-discard').count()) await page.getByTestId('place-discard').click().catch(() => undefined);
      await page.waitForTimeout(400);
    }
  };
  await add('A', '09:00');
  await add('B', '11:00');
  await add('C', '13:00');
  console.log('추가 후', JSON.stringify(await stateInfo()));

  await page.locator('[data-item-id]').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const handle = page.locator('button[aria-label$="순서 변경 핸들"]').first();
  const target = page.locator('button[aria-label$="순서 변경 핸들"]').nth(2);
  const a = await handle.boundingBox();
  const b = await target.boundingBox();
  console.log('핸들 좌표', JSON.stringify(a), JSON.stringify(b));
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(a.x + a.width / 2, a.y + ((b.y - a.y) * i) / 12, { steps: 3 });
    await page.waitForTimeout(45);
  }
  await page.mouse.up();
  await page.waitForTimeout(1800);
  console.log('드래그 후', JSON.stringify(await stateInfo()));
  console.log('순서', await page.evaluate(() => [...document.querySelectorAll('[data-item-id]')].map((r) => r.querySelector('h4')?.textContent?.trim())));
  console.log('URL', page.url());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  console.log('새로고침 후', JSON.stringify(await stateInfo()));
  console.log('본문', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 220));
} catch (e) {
  console.log('ERR', e instanceof Error ? e.message.split('\n')[0] : e);
} finally {
  await browser.close();
  await server.httpServer.close();
}
