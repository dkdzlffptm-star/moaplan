/**
 * 6단계 — 포토북 내보내기·공유 링크(비로그인)·오프라인 팩·백업/복원.
 *   node scripts/audit-06-share-offline.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_io');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 260)}`);
};
const waitFile = async (before, ms = 20000) => {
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
const reloadPlan = async (url) => {
  await page.goto('about:blank');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
};

try {
  console.log('login', await guestLogin(page));
  await page.waitForTimeout(2500);
  // 여행 패스 켜기
  await page.getByRole('button', { name: /여행 패스|Travel Pass/ }).first().click();
  await page.waitForTimeout(1200);
  await page.getByTestId('pro-trial-start').click().catch(() => {});
  await page.waitForTimeout(1500);
  await closeSheets();

  await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
  await page.waitForTimeout(3000);
  const planUrl = page.url();

  // ── 포토북: 사진 추가 → 캡션 → ZIP
  await page.getByRole('button', { name: /포토북/ }).first().click();
  await page.waitForTimeout(2000);
  await t.dump('01_photobook');
  rec('I1', '포토북 탭 열림', /포토북|사진/.test(await t.body()), (await t.body()).split('\n').slice(-12).join(' / ').slice(0, 240));
  const firstUpload = page.getByTestId('photobook-first-upload');
  if (await firstUpload.count()) await firstUpload.click();
  else await page.getByRole('button', { name: /내 사진 선택|사진 선택/ }).first().click().catch(() => {});
  await page.waitForTimeout(1200);
  const perm = page.getByTestId('photo-perm-continue');
  if (await perm.count()) {
    await perm.click();
    await page.waitForTimeout(1000);
  }
  const fileIn = page.locator('input[type="file"]').last();
  await fileIn.setInputFiles(path.join(QDIR, 'audit_photo_sample.png')).catch((e) => console.log('photo', e.message));
  await page.waitForTimeout(7000);
  await t.dump('02_photo_preview');
  rec('I2', '사진 선택·압축 미리보기', /압축|미리보기|KB/.test(await t.body()), (await t.body()).split('\n').filter((l) => /KB|압축|사진/.test(l)).slice(0, 4).join(' / ').slice(0, 240));
  const captionInput = page.getByLabel(/추억 메모/).first();
  if (await captionInput.count()) {
    await captionInput.fill('감사 도톤보리 저녁');
    await page.waitForTimeout(500);
  }
  const addPhoto = page.getByRole('button', { name: /공용 포토북에 올리기/ }).first();
  if (await addPhoto.count()) await addPhoto.click();
  else rec('I2b', '포토북 저장 버튼', false, '공용 포토북에 올리기 없음');
  await page.waitForTimeout(4000);
  await t.dump('03_photo_added');
  rec('I3', '포토북에 사진 저장', /감사 도톤봇|감사 도톤보리|사진 1/.test(await t.body()), (await t.body()).split('\n').slice(-10).join(' / ').slice(0, 260));

  // ZIP 내보내기
  const beforeZip = log.downloads.length;
  const zipBtn = page.getByTestId('album-export-zip');
  rec('I4', 'ZIP 내보내기 버튼(패스)', (await zipBtn.count()) > 0, '');
  if (await zipBtn.count()) {
    await zipBtn.click();
    const file = await waitFile(beforeZip);
    rec('I5', 'ZIP 파일 다운로드', Boolean(file), file ? `${file.name} (${statSync(file.path).size} bytes)` : '다운로드 없음');
    if (file && existsSync(file.path)) {
      let list = '';
      try {
        list = execSync(`unzip -l "${file.path}"`).toString();
      } catch (e) {
        list = 'unzip 실패: ' + e.message;
      }
      rec('I5b', 'ZIP 내용(사진·캡션)', /photos\/|captions\.txt/.test(list), list.split('\n').slice(0, 8).join(' / ').slice(0, 400));
    }
  }
  // PDF(인쇄)
  const pdfBtn = page.getByTestId('album-export-pdf');
  if (await pdfBtn.count()) {
    const beforePages = ctx.pages().length;
    await pdfBtn.click();
    await page.waitForTimeout(3000);
    const opened = ctx.pages().length > beforePages ? ctx.pages()[ctx.pages().length - 1] : null;
    if (opened) {
      const txt = (await opened.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 260);
      rec('I6', '포토북 PDF/인쇄 새 창', txt.length > 20, txt);
      await opened.screenshot({ path: path.join(QDIR, 'audit_io_04_album_print.png') }).catch(() => {});
      await opened.close().catch(() => {});
    } else {
      rec('I6', '포토북 PDF/인쇄 새 창', false, '새 창 없음');
    }
  }

  // ── 공유 링크 (비로그인 새 컨텍스트)
  await reloadPlan(planUrl);
  await page.getByTestId('plan-share').click();
  await page.waitForTimeout(1500);
  await t.dump('05_share_sheet');
  let shareLink = (await page.getByTestId('share-link-text').innerText().catch(() => '')) || '';
  if (!/http/.test(shareLink)) {
    // 링크가 꺼져 있으면 켠다
    const on = page.getByTestId('share-link-on');
    if (await on.count()) {
      await on.click();
      await page.waitForTimeout(2000);
      shareLink = (await page.getByTestId('share-link-text').innerText().catch(() => '')) || '';
    }
  }
  rec('I7', '공유 링크 확보', /http/.test(shareLink), shareLink.slice(0, 160));
  if (/http/.test(shareLink)) {
    const url = shareLink.trim().split(/\s+/)[0];
    const anon = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'ko-KR',
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    });
    const ap = await anon.newPage();
    const http = [];
    ap.on('response', (r) => {
      if (r.status() >= 400) http.push(`${r.status()} ${r.url().slice(0, 140)}`);
    });
    await ap.goto(url, { waitUntil: 'domcontentloaded', timeout: 40000 }).catch((e) => console.log('anon goto', e.message));
    await ap.waitForTimeout(5000);
    const anonBody = (await ap.locator('body').innerText().catch(() => '')).replace(/\n{2,}/g, '\n');
    writeFileSync(path.join(QDIR, 'audit_io_06_share_guest.txt'), anonBody);
    await ap.screenshot({ path: path.join(QDIR, 'audit_io_06_share_guest.png') }).catch(() => {});
    rec('I8', '비로그인 공유 링크 열기', /오사카|일정|참여/.test(anonBody), anonBody.split('\n').slice(0, 14).join(' / ').slice(0, 400));
    rec('I9', '공유 화면 네트워크 오류', http.length === 0, http.slice(0, 3).join(' / '));
    // 참여 버튼
    const join = ap.getByRole('button', { name: /참여|일정에 참여|함께 보기|초대 수락/ }).first();
    rec('I10', '공유 화면 참여 버튼', (await join.count()) > 0, (await join.innerText().catch(() => '')) || '없음');
    // 지도 확인
    const mapCanvas = await ap.locator('.leaflet-container').count();
    rec('I11', '공유 화면 지도 렌더링', mapCanvas > 0, `leaflet=${mapCanvas}`);
    await anon.close();
  }

  // ── 오프라인 팩
  await reloadPlan(planUrl);
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(1000);
  const off = page.getByTestId('more-offline-pack');
  rec('I12', '도구에 오프라인 팩', (await off.count()) > 0, '');
  if (await off.count()) {
    await off.click();
    await page.waitForTimeout(1500);
    await t.dump('07_offline_sheet');
    const savePack = page.getByRole('button', { name: /오프라인 팩 저장|팩 저장|저장하기/ }).first();
    rec('I13', '오프라인 팩 시트', (await savePack.count()) > 0, (await t.body()).split('\n').slice(-10).join(' / ').slice(0, 260));
    if (await savePack.count()) {
      const beforePack = log.downloads.length;
      await savePack.click();
      await page.waitForTimeout(5000);
      await t.dump('08_offline_saved');
      rec('I14', '오프라인 팩 저장', /저장했어요|저장됨/.test(await t.body()), (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));
      const dl = await waitFile(beforePack, 8000);
      if (dl) {
        const html = readFileSync(dl.path, 'utf8');
        rec('I15', '오프라인 HTML 뷰어 다운로드', html.includes('오사카') || html.includes('moaplan'), `${dl.name} (${html.length}자)`);
        // 뷰어 열기(파일)
        const viewer = await ctx.newPage();
        await viewer.goto('file://' + dl.path).catch((e) => console.log('viewer', e.message));
        await viewer.waitForTimeout(2500);
        const vt = (await viewer.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
        writeFileSync(path.join(QDIR, 'audit_io_09_offline_viewer.txt'), vt);
        await viewer.screenshot({ path: path.join(QDIR, 'audit_io_09_offline_viewer.png') }).catch(() => {});
        rec('I16', '오프라인 HTML 뷰어 내용', /오사카|난바|도톤보리/.test(vt), vt.slice(0, 300));
        await viewer.close().catch(() => {});
      } else {
        rec('I15', '오프라인 HTML 뷰어 다운로드', null, '다운로드 없음(뷰어 없이 저장만?)');
      }
    }
  }
  // 오프라인 전환 → 새로고침
  await page.waitForTimeout(1500);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => console.log('offline reload', e.message));
  await page.waitForTimeout(6000);
  await t.dump('10_offline_home');
  const offBody = await t.body();
  rec('I17', '오프라인 새로고침 후 화면', /오프라인|저장된|오사카|일정/.test(offBody), offBody.split('\n').slice(0, 12).join(' / ').slice(0, 300));
  if (/오프라인|오사카/.test(offBody)) {
    const packLink = page.getByTestId('home-offline-pack').first();
    if (await packLink.count()) {
      await packLink.click();
      await page.waitForTimeout(4000);
      await t.dump('11_offline_plan');
      const pb = await t.body();
      rec('I18', '오프라인 팩으로 일정 열기', /도톤보리|난바|구로몬/.test(pb), pb.split('\n').slice(0, 14).join(' / ').slice(0, 300));
    } else {
      rec('I18', '홈 오프라인 팩 목록', false, 'home-offline-pack 없음');
    }
  }
  await ctx.setOffline(false);

  // ── 백업 내보내기/가져오기
  await page.goto('about:blank');
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  if (!(await page.getByTestId('me-advanced-toggle').count())) {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(2500);
    await page.getByText('마이').last().click();
    await page.waitForTimeout(2000);
  }
  await page.getByTestId('me-advanced-toggle').click().catch(() => {});
  await page.waitForTimeout(1200);
  await t.dump('12_settings_advanced');
  const beforeBackup = log.downloads.length;
  const exportRow = page.getByText(/일정 백업 파일 저장|백업 파일 저장/).first();
  rec('I19', '백업 내보내기 메뉴', (await exportRow.count()) > 0, '');
  if (await exportRow.count()) {
    await exportRow.click();
    const file = await waitFile(beforeBackup);
    rec('I20', '백업 JSON 다운로드', Boolean(file), file ? `${file.name} (${statSync(file.path).size} bytes)` : '다운로드 없음');
    if (file) {
      const json = JSON.parse(readFileSync(file.path, 'utf8'));
      rec('I20b', '백업 JSON 구조(일정 포함)', Array.isArray(json.plans) ? json.plans.length > 0 : Boolean(json.plan), Object.keys(json).slice(0, 8).join(',') + ` · plans=${Array.isArray(json.plans) ? json.plans.length : '?'}`);
      // 복원
      const restoreRow = page.getByText(/백업 파일에서 복원|복원/).first();
      if (await restoreRow.count()) {
        await restoreRow.click();
        await page.waitForTimeout(800);
        const fi = page.locator('input[type="file"]').last();
        await fi.setInputFiles(file.path).catch((e) => console.log('restore upload', e.message));
        await page.waitForTimeout(3500);
        await t.dump('13_restore');
        rec('I21', '백업 복원(내 백업)', /복원|가져왔|완료|덮어/.test(await t.body()), (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 260));
      }
    }
  }
  // ── 구매 복원
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: /여행 패스|Travel Pass/ }).first().click();
  await page.waitForTimeout(1200);
  const restoreBtn = page.getByTestId('pro-restore');
  if (await restoreBtn.count()) {
    await restoreBtn.click();
    await page.waitForTimeout(2500);
    const b = await t.body();
    rec('I22', '여행 패스 구매 복원', /복원|패스/.test(b), b.split('\n').filter((l) => /복원|패스/.test(l)).slice(0, 4).join(' / ').slice(0, 200));
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_io_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-06-share-offline.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
