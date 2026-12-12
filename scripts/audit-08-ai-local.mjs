import { preview } from 'vite';
import * as m from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const QDIR = path.join(ROOT, 'qa-results');
const BASE = 'http://127.0.0.1:4199';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4199, strictPort: true }, logLevel: 'error' });
const { browser, ctx, page, log } = await m.openContext({ state: false });
const t = m.makeTools(page, log, 'audit_ai');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 700) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 300)}`);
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
  for (let i = 0; i < 15; i += 1) {
    if (await page.getByTestId('home-quick-ai').count()) break;
    const later = page.getByRole('button', { name: /나중에 정하고 둘러보기/ });
    if (await later.count()) await later.first().click().catch(() => {});
    const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
    if (await browse.count()) await browse.first().click({ timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(1500);
  }
  await page.getByTestId('home-quick-ai').click();
  await page.waitForTimeout(1200);
  await page.locator('textarea').first().fill('부산 1박2일 맛집 여행');
  await page.getByRole('button', { name: /AI 10초 코스 만들기/ }).first().click();
  const ok = await t.waitText(/AI가 만든 코스|앱 내 생성기/, 30000);
  rec('A1', 'AI 코스 생성(로컬 생성기)', ok, (await t.body()).split('\n').slice(-6).join(' / ').slice(0, 200));
  if (ok) {
    await page.getByTestId('ai-apply').click();
    await page.waitForTimeout(5000);
    await t.dump('01_ai_plan');
    const body = await t.body();
    const dist = (body.match(/총 [\d.]+(km|m)/) || [])[0] || '';
    const legs = body.match(/\d+→\d+ [\d.]+(km|m) · [^\n]+/g) || [];
    rec('A2', 'AI 일정 동선 지도 총거리 표시', Boolean(dist), `${dist} · ${legs.slice(0, 3).join(' | ')}`);
    rec('A3', 'AI 항목 좌표 저장 여부(지도 시트)', false, '아래 지도 시트 확인');
    // 동선 지도가 보이도록 스크롤해 증거 캡처
    const routeMap = page.getByText(/이동 동선 지도/).first();
    if (await routeMap.count()) {
      await routeMap.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(1500);
      await t.shot('01b_route_map_fake');
      await t.dump('01b_route_map_fake');
    }
    await page.getByTestId('item-map-open').first().click();
    await page.waitForTimeout(2200);
    const mt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    rec('A4', 'AI 장소 지도 시트', /좌표가 없/.test(mt), /좌표가 없/.test(mt) ? '좌표 없음 안내' : '핀 표시');
    await t.shot('02_ai_item_map');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    await page.getByTestId('item-directions').first().click().catch(() => {});
    await page.waitForTimeout(1500);
    const sheetCount = await page.getByTestId('directions-sheet').count();
    const dirTarget = await page.getByTestId('directions-target').innerText().catch(() => '');
    rec('A5', 'AI 장소 길찾기 시트', sheetCount > 0, `시트=${sheetCount} · 대상="${dirTarget}"`);
    await t.shot('03_ai_directions');
    await t.dump('03_ai_directions');
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}
writeFileSync(path.join(QDIR, 'audit-08-ai-local.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
await server.close?.();
process.exit(0);
