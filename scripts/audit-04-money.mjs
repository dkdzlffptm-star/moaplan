/**
 * 4단계 — 돈(환율·N빵·CSV·영수증) + 준비물(날씨·추천·담당) 끝단.
 *   node scripts/audit-04-money.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR, DL } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_mn');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 260)}`);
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

  // ── 여행 패스(베타 체험) 켜기
  await page.getByRole('button', { name: /여행 패스|Travel Pass/ }).first().click();
  await page.waitForTimeout(1200);
  await t.dump('01_pro_modal');
  const trial = page.getByTestId('pro-trial-start');
  rec('M0', '여행 패스 모달 열림', (await trial.count()) > 0, (await page.getByTestId('pro-active-title').innerText().catch(() => '')) || (await t.body()).slice(-200));
  if (await trial.count()) {
    await trial.click();
    await page.waitForTimeout(1800);
    await t.dump('02_pro_active');
    const proState = await page.evaluate(() => localStorage.getItem('moaplan.pro.v1'));
    rec('M1', '베타 체험 켜기', proState === 'pro', `localStorage moaplan.pro.v1=${proState}`);
    await closeSheets();
  }

  // ── 오사카 일정
  await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
  await page.waitForTimeout(3000);
  await t.dump('03_plan');

  // ── 1초 환율 계산기
  await page.getByTestId('travelbar-fx').click().catch(async () => {
    await page.getByTestId('travelbar-rate').click();
  });
  await page.waitForTimeout(1500);
  await t.dump('04_quickfx');
  const qf = page.getByTestId('quickfx-sheet');
  rec('M2', '1초 환율 계산기 열림', (await qf.count()) > 0, (await page.getByTestId('quickfx-rate').innerText().catch(() => '')).slice(0, 80));
  if (await qf.count()) {
    const rate = await page.getByTestId('quickfx-rate').innerText().catch(() => '');
    const src = await page.getByTestId('quickfx-rate-source').innerText().catch(() => '');
    rec('M2b', '환율 값·출처 표시', /JPY/.test(rate), `${rate} · ${src}`);
    const local = page.getByTestId('quickfx-local');
    await local.fill('1000');
    await page.waitForTimeout(800);
    const krw = await page.getByTestId('quickfx-krw').inputValue().catch(() => '');
    const res = await page.getByTestId('quickfx-result').innerText().catch(() => '');
    rec('M3', '1000 JPY → 원화 계산', /[0-9]/.test(krw.replace(/[^0-9]/g, '')), `krw="${krw}" · ${res}`);
    // 수동 환율
    await page.getByTestId('quickfx-settings').click().catch(() => {});
    await page.waitForTimeout(1000);
    await t.dump('05_quickfx_settings');
    const rateInput = page.locator('input[placeholder*="9.4"], input[type="number"]').first();
    const saveRate = page.getByRole('button', { name: /환율 저장/ }).first();
    if (await saveRate.count()) {
      if (await rateInput.count()) await rateInput.fill('9.5').catch(() => {});
      await saveRate.click();
      await page.waitForTimeout(1500);
      const after = await page.getByTestId('quickfx-krw').inputValue().catch(() => '');
      const srcAfter = await page.getByTestId('quickfx-rate-source').innerText().catch(() => '');
      rec('M4', '환율 직접 입력 저장·재계산', after !== krw, `${krw} → "${after}" · ${srcAfter}`);
    } else {
      rec('M4', '환율 직접 입력', null, '환율 저장 버튼 없음');
    }
    await t.dump('06_quickfx_manual');
    await closeSheets();
  }

  // ── N빵 정산: 참여자 추가 → 지출
  await page.getByRole('button', { name: /N빵 정산/ }).first().click();
  await page.waitForTimeout(2000);
  await t.dump('07_split');
  rec('M5', 'N빵 정산 탭', /정산|지출/.test(await t.body()), (await t.body()).split('\n').slice(-12).join(' / ').slice(0, 260));
  if (await page.getByTestId('split-member-add').count()) {
    await page.getByTestId('split-member-add').click();
    await page.waitForTimeout(900);
    await page.getByTestId('split-member-name').fill('감사친구');
    await page.getByTestId('split-member-add-save').click();
    await page.waitForTimeout(1500);
  }
  await t.dump('08_split_member');
  const addExp = page.getByRole('button', { name: /지출 추가/ }).first();
  if (await addExp.count()) {
    await addExp.click();
    await page.waitForTimeout(1500);
    await t.dump('09_add_expense');
    // 통화 토글 → JPY
    const toggle = page.getByTestId('exp-currency-toggle');
    if (await toggle.count()) {
      await toggle.click();
      await page.waitForTimeout(600);
      const jpy = page.getByTestId('exp-currency-JPY');
      if (await jpy.count()) {
        await jpy.click();
        await page.waitForTimeout(600);
      } else {
        await page.getByTestId('exp-currency-select').selectOption('JPY').catch(() => {});
      }
    }
    await page.getByTestId('exp-amount').fill('12800');
    await page.waitForTimeout(700);
    const preview = await page.getByTestId('exp-currency-preview-krw').innerText().catch(() => '');
    const titleInput = page.locator('#exp-title').first();
    if (await titleInput.count()) await titleInput.fill('감사 라멘').catch(() => {});
    else rec('M6a', '지출 항목명 입력칸', false, '#exp-title 없음');
    await t.dump('10_expense_filled');
    const saveExp = page.getByRole('button', { name: /저장하고 정산하기/ }).first();
    await saveExp.click({ timeout: 8000 }).catch((e) => console.log('save expense', e.message));
    await page.waitForTimeout(2500);
    await t.dump('11_expense_saved');
    const rows = await page.getByTestId('expense-row').count();
    const fx = await page.getByTestId('expense-fx').first().innerText().catch(() => '');
    rec('M6', 'JPY 지출 저장·원화 환산 표시', rows > 0, `rows=${rows} · fx="${fx}" · 미리보기="${preview}"`);
  } else {
    rec('M6', '지출 추가 버튼', false, '없음');
  }

  // ── 정산 리포트 CSV
  await closeSheets();
  await page.waitForTimeout(800);
  await t.dump('12_split_after');
  const reportCard = page.getByTestId('settlement-report-card');
  if (await reportCard.count()) {
    await reportCard.click();
    await page.waitForTimeout(1500);
    await t.dump('13_report_sheet');
    const before = log.downloads.length;
    const csvBtn = page.getByTestId('report-csv');
    rec('M7', '정산 리포트 시트·CSV 버튼(패스)', (await csvBtn.count()) > 0 || (await page.getByTestId('report-gate').count()) > 0, `csv=${await csvBtn.count()} gate=${await page.getByTestId('report-gate').count()}`);
    if (await csvBtn.count()) {
      await csvBtn.click();
      const file = await waitFile(before);
      rec('M8', 'CSV 파일 다운로드', Boolean(file), file ? `${file.name} · ${file.path}` : '다운로드 없음');
      if (file && existsSync(file.path)) {
        const raw = readFileSync(file.path);
        const text = raw.toString('utf8');
        rec('M8b', 'CSV 내용(헤더·금액·BOM)', text.includes(',') && raw[0] === 0xef, `BOM=${raw[0].toString(16)} · ${text.slice(0, 300).replace(/\n/g, ' | ')}`);
      }
    }
    const beforeP = log.downloads.length;
    const printBtn = page.getByTestId('report-print');
    if (await printBtn.count()) {
      const beforePages = ctx.pages().length;
      await printBtn.click();
      await page.waitForTimeout(2500);
      const opened = ctx.pages().length > beforePages ? ctx.pages()[ctx.pages().length - 1] : null;
      if (opened) {
        const txt = (await opened.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
        rec('M9', 'PDF·인쇄 새 창 + 리포트 내용', txt.length > 30, txt);
        await opened.screenshot({ path: path.join(QDIR, 'audit_mn_14_report_print.png') }).catch(() => {});
        await opened.close().catch(() => {});
      } else {
        rec('M9', 'PDF·인쇄 새 창', false, '새 창 없음(팝업 차단/미동작)');
      }
    }
    await closeSheets();
  } else {
    rec('M7', '정산 리포트 카드', false, 'settlement-report-card 없음');
  }

  // ── 영수증 스캔
  await closeSheets();
  await page.waitForTimeout(500);
  const scanBtn = page.getByRole('button', { name: /영수증 1초 스캔/ }).first();
  if (await scanBtn.count()) {
    await scanBtn.click();
    await page.waitForTimeout(1500);
    await t.dump('15_receipt_sheet');
    const fileInput = page.locator('input[type="file"]').last();
    const beforeScan = await t.body();
    rec('M10', '영수증 스캔 시트 열림', /영수증/.test(beforeScan), '');
    if (await fileInput.count()) {
      await fileInput.setInputFiles(path.join(QDIR, 'audit_receipt_sample.png')).catch((e) => console.log('upload', e.message));
      await page.waitForTimeout(12000);
      await t.dump('16_receipt_result');
      const after = await t.body();
      const hasMerchant = /상호명|금액|통화|원/.test(after);
      rec('M11', '영수증 사진 선택 → 판독 결과', hasMerchant, after.split('\n').slice(-18).join(' / ').slice(0, 400));
    }
    await closeSheets();
  } else {
    rec('M10', '영수증 스캔 버튼', false, '없음(참여자 필요?)');
  }

  // ── 준비물
  await page.getByRole('button', { name: /준비물/ }).first().click();
  await page.waitForTimeout(2000);
  await t.dump('17_checklist');
  const pack = page.getByTestId('checklist-pack-basic');
  rec('M12', '준비물 탭·추천 묶음', (await page.getByTestId('checklist-packs').count()) > 0, `기본묶음=${await pack.count()} · ${(await t.body()).split('\n').slice(-12).join(' / ').slice(0, 240)}`);
  if (await pack.count()) {
    await pack.click();
    await page.waitForTimeout(1500);
    await t.dump('18_checklist_added');
    rec('M13', '추천 묶음 담기', /체크|준비물|개/.test(await t.body()), (await t.body()).split('\n').slice(-14).join(' / ').slice(0, 300));
  }
  const weather = page.getByTestId('checklist-weather');
  if (await weather.count()) {
    const basis = await page.getByTestId('checklist-weather-basis').innerText().catch(() => '');
    rec('M14', '날씨 맞춤 준비물 카드', basis.length > 0, basis.slice(0, 160));
    const addAll = page.getByTestId('checklist-weather-add-all');
    if (await addAll.count()) {
      await addAll.click();
      await page.waitForTimeout(1500);
      rec('M15', '날씨 준비물 전체 담기', /담|추가|완료|개/.test(await t.body()), (await t.body()).split('\n').slice(-10).join(' / ').slice(0, 240));
      await t.dump('19_checklist_weather');
    } else {
      rec('M15', '날씨 준비물 전체 담기', null, '버튼 없음(예보 범위 밖)');
    }
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_mn_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-04-money.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
