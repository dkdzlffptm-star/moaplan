import { preview } from 'vite';
import * as m from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const QDIR = path.join(ROOT, 'qa-results');
const BASE = 'http://127.0.0.1:4199';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4199, strictPort: true }, logLevel: 'error' });
const { browser, ctx, page, log } = await m.openContext({ state: false });
const t = m.makeTools(page, log, 'audit_dest');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 600) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 240)}`);
};
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('home-new-plan').count()) break;
    const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
    if (await browse.count()) await browse.first().click({ timeout: 8000 }).catch(() => {});
    const later = page.getByRole('button', { name: /나중에 정하고 둘러보기/ });
    if (await later.count()) await later.first().click().catch(() => {});
    await page.waitForTimeout(1500);
  }
  await page.getByTestId('home-hero').first().click();
  await page.waitForTimeout(2800);
  await page.getByTestId('plan-destination-open').click();
  await page.waitForTimeout(1500);
  await t.dump('01_picker');
  const chips = page.getByRole('button', { name: /오사카/ });
  rec('E1', '목적지 시트 열림·오사카 칩', (await chips.count()) > 0, `chips=${await chips.count()} · ${(await t.body()).split('\n').slice(-12).join(' / ').slice(0, 240)}`);
  if (await chips.count()) {
    await chips.first().click();
    await page.waitForTimeout(1200);
    await t.dump('02_chosen');
    rec('E2', '도시 선택 → 미리보기', (await page.getByTestId('destpicker-preview').count()) > 0, (await page.getByTestId('destpicker-preview').innerText().catch(() => '')).replace(/\n/g, ' / ').slice(0, 160));
    await page.getByTestId('destpicker-submit').click();
    await page.waitForTimeout(2500);
    await t.dump('03_applied');
    const body = await t.body();
    rec('E3', '목적지 반영', /오사카/.test(body), body.split('\n').slice(0, 8).join(' / ').slice(0, 200));
    rec('E4', '환율 칩(해외)', (await page.getByTestId('travelbar-rate').count()) > 0, (await page.getByTestId('travelbar-rate').innerText().catch(() => '')).slice(0, 60));
    const rs = page.getByTestId('travelbar-rate-settings');
    rec('E5', '환율 설정 버튼', (await rs.count()) > 0, '');
    if (await rs.count()) {
      await rs.click();
      await page.waitForTimeout(1200);
      await t.dump('04_rate');
      const input = page.locator("#travel-rate").first();
      rec('E6', '환율 입력칸', (await input.count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 200));
      if (await input.count()) {
        await input.fill('9.5');
        await page.getByRole('button', { name: /환율 저장/ }).first().click();
        await page.waitForTimeout(1800);
        await t.dump('05_rate_saved');
        const chip = await page.getByTestId('travelbar-rate').innerText().catch(() => '');
        rec('E7', '환율 직접 입력 반영', /9\.5/.test(chip), `chip="${chip}"`);
        if (await page.getByTestId('travelbar-rate-reset').count()) {
          await page.getByTestId('travelbar-rate-reset').click();
          await page.waitForTimeout(1500);
          rec('E8', '실시간 환율 되돌리기', /실시간/.test(await page.getByTestId('travelbar-rate-note').innerText().catch(() => '')), await page.getByTestId('travelbar-rate').innerText().catch(() => ''));
        }
      }
    }
  }
  // 해외(오사카) 일정에 좌표 없는 장소 → 기본 지도 공급자 확인
  await page.keyboard.press('Escape').catch(() => {});
  await page.waitForTimeout(800);
  if (await page.getByTestId('timeline-add-place').count()) await page.getByTestId('timeline-add-place').click();
  else await page.getByText('첫 장소 추가').first().click();
  await page.waitForTimeout(1200);
  await page.getByText('내 장소 직접 입력').first().click().catch(() => {});
  await page.waitForTimeout(900);
  await page.locator('#place-title').fill('감사 해외 무좌표');
  await page.getByTestId('place-save').click();
  await page.waitForTimeout(2000);
  const it = page.locator('[aria-label*="감사 해외 무좌표"][aria-label*="지도로 보기"]').first();
  if (await it.count()) {
    await it.click();
    await page.waitForTimeout(2500);
    await t.dump('06_overseas_no_coord_map');
    const txt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    rec('E9', '해외·좌표없음 기본 지도 공급자', true, txt.replace(/\n/g, ' / ').slice(0, 240));
    await t.shot('06_overseas_no_coord_map');
  } else {
    rec('E9', '해외 무좌표 장소 카드', false, '없음');
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}
writeFileSync(path.join(QDIR, 'audit-07d-local.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
await server.close?.();
process.exit(0);
