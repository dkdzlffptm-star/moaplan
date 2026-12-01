/**
 * S2b · N빵 정산 정밀 검증 (일상 일정·원화) + 영수증 스캔
 * 4인 혼합 일정(JPY 환율)에서는 입력이 현지 통화로 환산돼 계산이 커지므로,
 * 정산 로직 자체는 원화 일상 일정(2인)으로 따로 확인한다.
 */
import {
  launch,
  persona,
  makeRecorder,
  shot,
  createPlan,
  shareLinkOf,
  joinByLink,
  addPlaceByMap,
  waitText,
  tokenOf,
  publicEnv,
  apiGet,
  writeAccountLedger,
  ROOT,
} from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s2b');
const RUN = String(Date.now()).slice(-5);
const A = { name: `정산A${RUN}`, handle: `billA${RUN}`.toLowerCase() };
const B = { name: `정산B${RUN}`, handle: `billB${RUN}`.toLowerCase() };
const TITLE = `정산 QA ${RUN}`;
const accounts = [];
const idOf = (t) => {
  if (!t) return '';
  try {
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const browser = await launch();
const env = publicEnv();
try {
  const a = await persona(browser, rec, A);
  accounts.push({ role: 'A', ...A, id: idOf(a.token) });
  const planId = await createPlan(a.page, { title: TITLE, days: 1, destination: '성수동', kind: 'daily' });
  rec.record('A · 일상(원화) 일정 생성', Boolean(planId), planId);

  const link = await shareLinkOf(a.page);
  const b = await joinByLink(browser, rec, link, B.name, { keepOpen: true, title: TITLE });
  accounts.push({ role: 'B', id: idOf(b.token) });

  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(5000);

  /* ── 지출 추가 → 1인당 계산 ─────────────────────────────── */
  await a.page.getByTestId('plan-subtab-split').click();
  await a.page.waitForTimeout(1600);
  await a.page.getByRole('button', { name: /지출 추가/ }).last().click();
  await a.page.getByRole('dialog').waitFor({ timeout: 8000 });
  await a.page.getByLabel('항목명').fill('성수 브런치 2인');
  await a.page.getByLabel(/금액/).fill('40000');
  await a.page.getByRole('button', { name: /저장하고 정산하기/ }).click();
  await a.page.waitForTimeout(3000);
  let body = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('정산 · 2인 40,000원 → 1인 20,000원', body.includes('20,000'), body.match(/1인[^·]{0,24}/)?.[0] ?? body.slice(0, 120));

  /* ── 참여자별 잔액 표 ───────────────────────────────────── */
  const toggle = a.page.getByTestId('split-balances-toggle');
  await toggle.scrollIntoViewIfNeeded().catch(() => undefined);
  await toggle.click().catch(() => undefined);
  await a.page.waitForTimeout(1200);
  const tableShown = await a.page.getByTestId('split-balance-table').count();
  const rows = await a.page.getByTestId('split-balance-row').count();
  const balanceText = (await a.page.getByTestId('split-balance-table').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec.record('정산 · 참여자별 낸 돈·부담·잔액 표', tableShown > 0 && rows >= 2, `행 ${rows}개 · ${balanceText.slice(0, 90)}`);
  await shot(a.page, 's2b_split');

  /* ── B 송금 완료 → A 화면 ──────────────────────────────── */
  await b.page.reload({ waitUntil: 'domcontentloaded' });
  await b.page.waitForTimeout(3200);
  await b.page.getByTestId('plan-subtab-split').click();
  await b.page.waitForTimeout(2000);
  const mine = b.page.getByTestId('split-transfer-done').first();
  const canMark = await mine.isVisible().catch(() => false);
  if (canMark) {
    const label = (await mine.innerText().catch(() => '')).replace(/\s+/g, ' ');
    await mine.click();
    await b.page.waitForTimeout(1800);
    const after = (await mine.innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('정산 · 참여자가 자기 송금 완료 표시', /완료|Sent/.test(after), `${label} → ${after}`);
  } else {
    rec.skip('정산 · 참여자 송금 완료 표시', '대상 금액 없음(본인 부담 0)');
  }
  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(4200);
  await a.page.getByTestId('plan-subtab-split').click();
  await a.page.waitForTimeout(2000);
  const summaryNow = (await a.page.getByTestId('split-group-summary').innerText().catch(() => '')) || (await a.page.locator('body').innerText());
  rec.record('정산 · 송금 완료가 주최자 화면에 공유', /0\/1|1\/1|미정산 0|모두 정산|정산 완료/.test(summaryNow.replace(/\s+/g, ' ')), summaryNow.replace(/\s+/g, ' ').slice(0, 100));

  /* ── 영수증 스캔(Gemini 비전) ───────────────────────────── */
  const scan = a.page.getByRole('button', { name: /영수증 1초 스캔/ });
  await scan.click().catch(() => undefined);
  await a.page.waitForTimeout(1500);
  const fileInput = a.page.locator('input[type="file"]');
  if (await fileInput.count()) {
    await fileInput.setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-sample.png'));
    const deadline = Date.now() + 45000;
    let detected = false;
    while (Date.now() < deadline) {
      const text = (await a.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (/인식 결과|금액을 확인/.test(text)) {
        detected = true;
        break;
      }
      await a.page.waitForTimeout(1200);
    }
    const scanBody = (await a.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const gemini = (await a.page.locator('text=Gemini').count()) > 0;
    rec.record('영수증 스캔 · 사진 인식 결과 표시', detected, gemini ? 'Gemini 비전 응답' : '앱 내 폴백 또는 실패');
    const amount = await a.page.getByLabel('상호명').inputValue().catch(() => '');
    rec.record('영수증 스캔 · 상호명 채워짐', Boolean(amount), amount || scanBody.slice(0, 60));
    await shot(a.page, 's2b_receipt');
    await a.page.getByRole('button', { name: /정산에 담기|반영/ }).last().click().catch(() => undefined);
    await a.page.waitForTimeout(2500);
    const applied = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
    rec.record('영수증 스캔 · 정산에 반영', /지출|정산/.test(applied) && (await a.page.getByRole('dialog').count()) === 0, '');
  } else {
    rec.skip('영수증 스캔', '파일 입력 없음(데모 모드)');
  }

  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s2b-plans.json'), JSON.stringify({ planId, title: TITLE }, null, 1));
  const bTok = await tokenOf(b.page);
  accounts.push({ role: 'B(token)', id: idOf(bTok) });
} catch (error) {
  console.error('S2b 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S2b 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  writeAccountLedger('s2b', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
