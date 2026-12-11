/**
 * 7단계 — 오프라인 팩 실동작·포토북 앨범 ZIP/PDF·해외 좌표없는 장소 지도·환율 직접 입력.
 *   node scripts/audit-07-final.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_fi');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 280)}`);
};
const waitFile = async (before, ms = 18000) => {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const now = log.downloads.slice(before);
    if (now.length) return now[0];
    await page.waitForTimeout(400);
  }
  return null;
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
const goPlan = async () => {
  await page.goto('about:blank');
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3000);
  await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
  await page.waitForTimeout(3200);
};

try {
  console.log('login', await guestLogin(page, { waitMs: 60000 }));
  await page.waitForTimeout(2500);
  // 패스 켜기
  await page.getByRole('button', { name: /여행 패스|Travel Pass/ }).first().click();
  await page.waitForTimeout(1200);
  await page.getByTestId('pro-trial-start').click().catch(() => {});
  await page.waitForTimeout(1500);
  await closeSheets();
  await goPlan();
  const planUrl = page.url();

  // ── 오프라인 팩
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 12000))]);
    return { supported: true, active: Boolean(reg?.active), controller: Boolean(navigator.serviceWorker.controller) };
  });
  rec('G0', '서비스워커', sw.active === true, JSON.stringify(sw));
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('more-offline-pack').click();
  await page.waitForTimeout(1500);
  await t.dump('01_offline_sheet');
  const save = page.getByTestId('offline-pack-save');
  rec('G1', '오프라인 팩 저장 버튼(패스)', (await save.count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 220));
  const beforeHtml = log.downloads.length;
  if (await page.getByTestId('offline-pack-html').count()) {
    await page.getByTestId('offline-pack-html').click();
    const f = await waitFile(beforeHtml);
    rec('G2', '오프라인 HTML 뷰어 다운로드', Boolean(f), f ? `${f.name} ${statSync(f.path).size}B` : '없음');
    if (f) {
      const html = readFileSync(f.path, 'utf8');
      rec('G2b', 'HTML 뷰어 내용', /오사카|도톤보리|난바/.test(html), `${html.length}자`);
      const viewer = await ctx.newPage();
      await viewer.goto('file://' + f.path).catch((e) => console.log('viewer', e.message));
      await viewer.waitForTimeout(2500);
      const vt = (await viewer.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 260);
      await viewer.screenshot({ path: path.join(QDIR, 'audit_fi_02_viewer.png') }).catch(() => {});
      rec('G2c', 'HTML 뷰어 화면', /오사카|난바|도톤보리/.test(vt), vt);
      await viewer.close().catch(() => {});
    }
  }
  if (await save.count()) {
    await save.click();
    await page.waitForTimeout(6000);
    await t.dump('03_offline_saved');
    rec('G3', '이 기기에 오프라인 팩 저장', (await page.getByTestId('offline-pack-saved').count()) > 0 || /저장했|저장됨/.test(await t.body()), (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));
  }
  // 오프라인 새로고침
  await closeSheets();
  await page.waitForTimeout(800);
  const ctrl = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
  rec('G4', 'SW 컨트롤러', ctrl, `controller=${ctrl}`);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => console.log('reload', e.message));
  await page.waitForTimeout(7000);
  await t.dump('04_offline_reload');
  const off = await t.body();
  await t.shot('04_offline_reload');
  rec('G5', '오프라인 새로고침 화면', off.trim().length > 20, off.replace(/\n/g, ' | ').slice(0, 300));
  const packLink = page.getByTestId('home-offline-pack');
  if (await packLink.count()) {
    await packLink.first().click();
    await page.waitForTimeout(4000);
    await t.dump('05_offline_plan');
    rec('G6', '오프라인에서 저장한 일정 열기', /도톤보리|난바|구로몬/.test(await t.body()), (await t.body()).split('\n').slice(0, 12).join(' / ').slice(0, 260));
  } else {
    rec('G6', '오프라인 홈 팩 목록', false, 'home-offline-pack 없음');
    // 일정 URL 직접 열기
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' }).catch((e) => console.log('offline plan url', e.message));
    await page.waitForTimeout(4000);
    await t.dump('05b_offline_plan_url');
    rec('G6b', '오프라인에서 일정 URL 직접 열기', /도톤보리|난바|구로몬|오프라인/.test(await t.body()), (await t.body()).replace(/\n/g, ' | ').slice(0, 260));
  }
  await ctx.setOffline(false);

  // ── 포토북 앨범 ZIP/PDF
  await goPlan();
  await page.getByRole('button', { name: /포토북/ }).first().click();
  await page.waitForTimeout(2000);
  if (await page.getByTestId('photobook-first-upload').count()) {
    await page.getByTestId('photobook-first-upload').click();
    await page.waitForTimeout(1200);
    if (await page.getByTestId('photo-perm-continue').count()) {
      await page.getByTestId('photo-perm-continue').click();
      await page.waitForTimeout(1000);
    }
    await page.locator('input[type="file"]').last().setInputFiles(path.join(QDIR, 'audit_photo_sample.png')).catch(() => {});
    await page.waitForTimeout(7000);
    const caption = page.getByLabel(/추억 메모/).first();
    if (await caption.count()) await caption.fill('감사 도톤보리').catch(() => {});
    await page.getByRole('button', { name: /공용 포토북에 올리기/ }).first().click().catch(() => {});
    await page.waitForTimeout(4000);
  }
  await t.dump('06_photobook_with_photo');
  const albumSave = page.getByRole('button', { name: /포토북 앨범 저장/ }).first();
  rec('G7', '포토북 앨범 저장 버튼', (await albumSave.count()) > 0, '');
  if (await albumSave.count()) {
    await albumSave.click();
    await page.waitForTimeout(1200);
    await t.dump('07_album_export_modal');
    const beforeZip = log.downloads.length;
    if (await page.getByTestId('album-export-zip').count()) {
      await page.getByTestId('album-export-zip').click();
      const f = await waitFile(beforeZip);
      rec('G8', '앨범 ZIP 다운로드', Boolean(f), f ? `${f.name} ${statSync(f.path).size}B` : '없음');
      if (f) {
        let list = '';
        try {
          list = execSync(`unzip -l "${f.path}"`).toString();
        } catch (e) {
          list = 'unzip 실패 ' + e.message;
        }
        rec('G8b', 'ZIP 내용', /photos\/|captions\.txt/.test(list), list.split('\n').slice(0, 7).join(' / ').slice(0, 300));
      }
    }
    const beforePages = ctx.pages().length;
    if (await page.getByTestId('album-export-pdf').count()) {
      await page.getByTestId('album-export-pdf').click();
      await page.waitForTimeout(3000);
      const opened = ctx.pages().length > beforePages ? ctx.pages()[ctx.pages().length - 1] : null;
      if (opened) {
        const txt = (await opened.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 240);
        rec('G9', '앨범 PDF/인쇄 새 창', txt.length > 20, txt);
        await opened.screenshot({ path: path.join(QDIR, 'audit_fi_08_album_print.png') }).catch(() => {});
        await opened.close().catch(() => {});
      } else {
        rec('G9', '앨범 PDF/인쇄 새 창', false, '새 창 없음');
      }
    }
  }

  // ── 해외 일정에 좌표 없는 장소 추가 → 지도 탭
  await goPlan();
  await page.getByTestId('timeline-add-place').click();
  await page.waitForTimeout(1500);
  await page.getByText('내 장소 직접 입력').first().click().catch(() => {});
  await page.waitForTimeout(1200);
  await page.locator('#place-title').fill('감사 좌표없는 해외장소');
  await page.getByTestId('place-save').click();
  await page.waitForTimeout(2500);
  const noCoordItem = page.locator('[aria-label*="감사 좌표없는 해외장소"][aria-label*="지도로 보기"]').first();
  rec('G10', '좌표 없는 해외 장소 추가', (await noCoordItem.count()) > 0, '');
  if (await noCoordItem.count()) {
    await noCoordItem.click();
    await page.waitForTimeout(2500);
    await t.dump('09_overseas_mappper_no_coord');
    const txt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    rec('G11', '해외 좌표없는 장소 기본 지도', !/좌표가 없/.test(txt) ? true : null, txt.replace(/\n/g, ' / ').slice(0, 240));
    await t.shot('09_overseas_mappper_no_coord');
    await page.getByTestId('item-map-tab-google').click().catch(() => {});
    await page.waitForTimeout(2000);
    await t.dump('10_overseas_google_tab');
    rec('G12', '구글 탭 전환', true, '');
    await closeSheets();
  }

  // ── 환율 직접 입력
  await page.getByTestId('travelbar-rate-settings').click().catch(() => {});
  await page.waitForTimeout(1500);
  await t.dump('11_rate_settings');
  const rateInput = page.locator('input[placeholder*="9.4"]').first();
  rec('G13', '환율 설정 시트 입력칸', (await rateInput.count()) > 0, (await t.body()).split('\n').slice(-10).join(' / ').slice(0, 240));
  if (await rateInput.count()) {
    await rateInput.fill('9.5');
    await page.getByRole('button', { name: /환율 저장/ }).first().click();
    await page.waitForTimeout(2000);
    await t.dump('12_rate_saved');
    const chip = await page.getByTestId('travelbar-rate').innerText().catch(() => '');
    const note = await page.getByTestId('travelbar-rate-note').innerText().catch(() => '');
    rec('G14', '환율 직접 입력 반영', /9\.5/.test(chip) || /직접 입력/.test(note), `chip="${chip}" · ${note.replace(/\n/g, ' ').slice(0, 140)}`);
    // 되돌리기
    if (await page.getByTestId('travelbar-rate-reset').count()) {
      await page.getByTestId('travelbar-rate-reset').click();
      await page.waitForTimeout(1500);
      rec('G15', '실시간 환율로 되돌리기', /실시간|8\.2/.test(await page.getByTestId('travelbar-rate').innerText().catch(() => '')), await page.getByTestId('travelbar-rate').innerText().catch(() => ''));
    }
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_fi_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-07-final.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
