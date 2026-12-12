/**
 * 7c 로컬 — 목적지 변경·환율 직접 입력·일정표 PDF·앨범 PDF.
 */
import { preview } from 'vite';
import * as m from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const QDIR = path.join(ROOT, 'qa-results');
const BASE = 'http://127.0.0.1:4199';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4199, strictPort: true }, logLevel: 'error' });
const { browser, ctx, page, log } = await m.openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = m.makeTools(page, log, 'audit_lo2');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 260)}`);
};
const closeSheets = async () => {
  for (let i = 0; i < 4; i += 1) {
    const close = page.getByRole('button', { name: /^닫기$|^Close$/ });
    if (await close.count()) {
      await close.last().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
      continue;
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(300);
  }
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
  // 해외 목적지 일정 새로 만들기(오사카 칩)
  await page.getByTestId('home-new-plan').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('newplan-manual').click();
  await page.waitForTimeout(1200);
  if (await page.getByTestId('newplan-quickcity-osaka').count()) {
    await page.getByTestId('newplan-quickcity-osaka').click();
    await page.waitForTimeout(2200);
    await t.dump('01_newplan_osaka');
    rec('D1', '새 일정 목적지 오사카 칩', /오사카|JPY/.test(await t.body()), (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).slice(0, 120));
  } else {
    rec('D1', '오사카 칩', false, '없음');
  }
  await page.locator('#plan-title').fill('감사 해외 점검');
  await page.getByTestId('newplan-submit').click();
  await page.waitForTimeout(3000);
  await t.dump('02_overseas_plan');
  const ob = await t.body();
  rec('D2', '해외 일정 생성·현지 통화 표시', /오사카|JPY|¥/.test(ob), ob.split('\n').slice(0, 10).join(' / ').slice(0, 240));
  // 장소 하나 추가(앨범 PDF용 사진 대상)
  if (await page.getByTestId('timeline-add-place').count()) await page.getByTestId('timeline-add-place').click();
  else await page.getByText('첫 장소 추가').first().click();
  await page.waitForTimeout(1200);
  await page.getByText('내 장소 직접 입력').first().click().catch(() => {});
  await page.waitForTimeout(900);
  await page.locator('#place-title').fill('감사 오사카 장소');
  await page.getByTestId('place-save').click();
  await page.waitForTimeout(1800);

  // 요약 일정표 PDF
  await page.getByTestId('plan-pdf').click();
  await page.waitForTimeout(1500);
  await t.dump('04_pdf_sheet');
  const printBtn = page.getByRole('button', { name: /인쇄 \/ PDF 저장|인쇄\/PDF|인쇄 · PDF/ }).first();
  rec('D3', '일정표 PDF 시트', (await printBtn.count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));
  if (await printBtn.count()) {
    const bp = ctx.pages().length;
    await printBtn.click();
    await page.waitForTimeout(2500);
    const opened = ctx.pages().length > bp ? ctx.pages()[ctx.pages().length - 1] : null;
    if (opened) {
      const txt = (await opened.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
      rec('D4', '일정표 인쇄 문서 내용', txt.length > 30, txt);
      await opened.screenshot({ path: path.join(QDIR, 'audit_lo2_05_plan_print.png') }).catch(() => {});
      await opened.close().catch(() => {});
    } else {
      rec('D4', '일정표 인쇄 새 창', false, '새 창 없음');
    }
  }
  await closeSheets();

  // 환율 설정
  const rateSettings = page.getByTestId('travelbar-rate-settings');
  rec('D5', '환율 설정 버튼(해외 목적지)', (await rateSettings.count()) > 0, (await page.getByTestId('travelbar-rate').innerText().catch(() => '')).slice(0, 60));
  if (await rateSettings.count()) {
    await rateSettings.click();
    await page.waitForTimeout(1200);
    await t.dump('06_rate_settings');
    const input = page.locator('input[placeholder*="9.4"]').first();
    if (await input.count()) {
      await input.fill('9.5');
      await page.getByRole('button', { name: /환율 저장/ }).first().click();
      await page.waitForTimeout(1800);
      await t.dump('07_rate_saved');
      const chip = await page.getByTestId('travelbar-rate').innerText().catch(() => '');
      const note = await page.getByTestId('travelbar-rate-note').innerText().catch(() => '');
      rec('D6', '환율 직접 입력 저장', /9\.5/.test(chip), `chip="${chip}" · ${note.replace(/\n/g, ' ').slice(0, 100)}`);
    } else {
      rec('D6', '환율 입력칸', false, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 200));
    }
  }

  // 앨범 PDF
  await closeSheets();
  await page.getByRole('button', { name: /포토북/ }).first().click();
  await page.waitForTimeout(1800);
  const album = page.getByRole('button', { name: /포토북 앨범 저장/ }).first();
  if (await album.count()) {
    await album.click();
    await page.waitForTimeout(1000);
    const pdf = page.getByTestId('album-export-pdf');
    if (await pdf.count()) {
      const bp = ctx.pages().length;
      await pdf.click();
      await page.waitForTimeout(2500);
      const opened = ctx.pages().length > bp ? ctx.pages()[ctx.pages().length - 1] : null;
      if (opened) {
        const txt = (await opened.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 240);
        rec('D7', '앨범 PDF/인쇄 문서', txt.length > 20, txt);
        await opened.screenshot({ path: path.join(QDIR, 'audit_lo2_08_album_print.png') }).catch(() => {});
        await opened.close().catch(() => {});
      } else {
        rec('D7', '앨범 PDF/인쇄 창', false, '새 창 없음');
      }
    } else {
      rec('D7', '앨범 PDF 버튼', false, 'album-export-pdf 없음');
    }
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}
writeFileSync(path.join(QDIR, 'audit-07c-local.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
await server.close?.();
process.exit(0);
