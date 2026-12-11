/**
 * 6b — 오프라인 팩 저장 → HTML 뷰어 → 오프라인 새로고침. 서비스워커 상태까지 확인.
 *   node scripts/audit-06b-offline.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_off');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 280)}`);
};
const waitFile = async (before, ms = 15000) => {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const now = log.downloads.slice(before);
    if (now.length) return now[0];
    await page.waitForTimeout(400);
  }
  return null;
};
const closeSheets = async () => {
  for (let i = 0; i < 3; i += 1) {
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
  console.log('login', await guestLogin(page));
  await page.waitForTimeout(2500);
  // SW 등록 대기
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((r) => setTimeout(() => r(null), 15000)),
      ]);
      return {
        supported: true,
        scope: reg?.scope ?? null,
        active: Boolean(reg?.active),
        controller: Boolean(navigator.serviceWorker.controller),
      };
    } catch (e) {
      return { supported: true, error: String(e) };
    }
  });
  rec('O1', '서비스워커 등록', sw.active === true, JSON.stringify(sw));

  await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
  await page.waitForTimeout(3000);
  const planUrl = page.url();

  // 패스 켜기(이미 켜져 있으면 그대로)
  const pro = await page.evaluate(() => localStorage.getItem('moaplan.pro.v1'));
  if (pro !== 'pro') {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2200);
    await page.getByRole('button', { name: /여행 패스|Travel Pass/ }).first().click();
    await page.waitForTimeout(1200);
    await page.getByTestId('pro-trial-start').click().catch(() => {});
    await page.waitForTimeout(1500);
    await closeSheets();
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);
  }

  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('more-offline-pack').click();
  await page.waitForTimeout(1500);
  await t.dump('01_offline_sheet');
  rec('O2', '오프라인 팩 시트', (await page.getByTestId('offline-pack-save').count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));

  // HTML 뷰어 다운로드
  const beforeHtml = log.downloads.length;
  const htmlBtn = page.getByTestId('offline-pack-html');
  if (await htmlBtn.count()) {
    await htmlBtn.click();
    const htmlFile = await waitFile(beforeHtml);
    rec('O3', '오프라인 HTML 뷰어 다운로드', Boolean(htmlFile), htmlFile ? `${htmlFile.name} (${statSync(htmlFile.path).size} bytes)` : '없음');
    if (htmlFile) {
      const html = readFileSync(htmlFile.path, 'utf8');
      rec('O3b', 'HTML 뷰어 내용', /오사카|도톤보리|난바/.test(html), `${html.length}자 · ${html.slice(0, 160).replace(/\s+/g, ' ')}`);
      const viewer = await ctx.newPage();
      await viewer.goto('file://' + htmlFile.path).catch((e) => console.log('viewer', e.message));
      await viewer.waitForTimeout(2000);
      const vt = (await viewer.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
      await viewer.screenshot({ path: path.join(QDIR, 'audit_off_02_viewer.png') }).catch(() => {});
      rec('O3c', 'HTML 뷰어 실제 화면', /오사카|난바|도톤보리/.test(vt), vt);
      await viewer.close().catch(() => {});
    }
  } else {
    rec('O3', 'HTML 뷰어 버튼', false, 'offline-pack-html 없음');
  }

  // 이 기기에 저장
  const save = page.getByTestId('offline-pack-save');
  const beforePackDl = log.downloads.length;
  if (await save.count()) {
    await save.click();
    await page.waitForTimeout(6000);
    await t.dump('03_offline_saved');
    const b = await t.body();
    rec('O4', '이 기기에 오프라인 팩 저장', /저장했|저장됨/.test(b) || (await page.getByTestId('offline-pack-saved').count()) > 0, b.split('\n').slice(-10).join(' / ').slice(0, 260));
    const dl = await waitFile(beforePackDl, 5000);
    if (dl) rec('O4b', '저장 시 파일도 내려받는지', true, dl.name);
  } else {
    rec('O4', '오프라인 저장 버튼', false, 'offline-pack-save 없음(패스 꺼짐?)');
  }

  // 저장된 팩 열기
  const openSaved = page.getByTestId('offline-pack-open');
  if (await openSaved.count()) {
    await openSaved.click();
    await page.waitForTimeout(3000);
    await t.dump('04_pack_opened');
    rec('O5', '저장된 팩 바로 열기', /오사카|난바|도톤보리/.test(await t.body()), (await t.body()).split('\n').slice(0, 10).join(' / ').slice(0, 260));
    await page.goBack().catch(() => {});
    await page.waitForTimeout(2000);
  }

  // 오프라인 전환 후 새로고침 (SW 제어 여부 확인)
  const ctrl = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
  rec('O6', '앱 탭이 SW 제어 중인가', ctrl, `controller=${ctrl}`);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => console.log('offline reload', e.message));
  await page.waitForTimeout(7000);
  await t.dump('05_offline_reload');
  const offBody = await t.body();
  await t.shot('05_offline_reload');
  rec('O7', '오프라인 새로고침 후 화면', offBody.trim().length > 20, offBody.replace(/\n/g, ' | ').slice(0, 300));
  const packLink = page.getByTestId('home-offline-pack');
  if (await packLink.count()) {
    await packLink.first().click();
    await page.waitForTimeout(4000);
    await t.dump('06_offline_plan');
    const pb = await t.body();
    rec('O8', '오프라인에서 저장한 일정 열기', /도톤보리|난바|구로몬/.test(pb), pb.split('\n').slice(0, 12).join(' / ').slice(0, 260));
  } else {
    rec('O8', '오프라인 홈의 팩 목록', false, 'home-offline-pack 없음');
  }
  await ctx.setOffline(false);
  // 온라인 복귀
  await page.goto(planUrl, { waitUntil: 'domcontentloaded' }).catch(async () => {
    await page.reload().catch(() => {});
  });
  await page.waitForTimeout(3000);
  rec('O9', '온라인 복귀 후 정상', /오사카/.test(await t.body()), (await t.body()).slice(0, 120));
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_off_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-06b-offline.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
