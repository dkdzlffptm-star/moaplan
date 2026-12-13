/**
 * 5단계 — 타임라인 확장 기능: 대안(플랜B)·바우처·투표·라이브·다른 날·일괄·기사님 화면.
 *   node scripts/audit-05-extras.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_ex');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 260)}`);
};
const popupUrl = async (fn) => {
  const before = ctx.pages().length;
  await fn();
  const deadline = Date.now() + 9000;
  while (Date.now() < deadline) {
    if (ctx.pages().length > before) {
      const p = ctx.pages()[ctx.pages().length - 1];
      await p.waitForLoadState('domcontentloaded', { timeout: 12000 }).catch(() => {});
      return { url: p.url(), page: p };
    }
    await page.waitForTimeout(250);
  }
  return { url: '', page: null };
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
const openTools = async () => {
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(1000);
};

try {
  console.log('login', await guestLogin(page));
  await page.waitForTimeout(2500);
  await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
  await page.waitForTimeout(3000);
  await t.dump('01_plan');

  // ── E1 대안(플랜 B) — v23.33부터는 ⋯ 메뉴 안에 있다
  await page.getByTestId('item-more').first().click();
  await page.waitForTimeout(400);
  await page.getByTestId('item-plan-b').first().click();
  await page.waitForTimeout(1500);
  await t.dump('02_planb');
  const planbText = await t.body();
  rec('E1', '플랜 B 시트 열림', /대안|교체|비 올 때/.test(planbText), planbText.split('\n').slice(-14).join(' / ').slice(0, 300));
  const chips = page.getByRole('button', { name: /비 올 때 실내|웨이팅 길 때|휴무/ });
  if (await chips.count()) {
    await chips.first().click();
    await page.waitForTimeout(9000);
    await t.dump('03_planb_options');
    const swap = page.getByRole('button', { name: /^교체$/ }).first();
    const optCount = await page.getByRole('button', { name: /^교체$/ }).count();
    rec('E2', '상황 맞춤 대안 목록', optCount > 0, `교체 버튼 ${optCount}개 · ` + (await t.body()).split('\n').slice(-14).join(' / ').slice(0, 300));
    if (await swap.count()) {
      await swap.click();
      await page.waitForTimeout(2500);
      await t.dump('04_planb_swapped');
      rec('E3', '대안으로 교체 반영', /교체했어요|장소로 교체/.test(await t.body()) || !/플랜 B/.test(await t.body()), (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 260));
    }
  } else {
    rec('E2', '상황 chips', false, '없음');
  }
  await closeSheets();

  // ── E4 바우처
  const moreBtns = page.getByTestId('item-more');
  await moreBtns.first().click();
  await page.waitForTimeout(600);
  const voucherEntry = page.getByRole('button', { name: /바우처/ }).first();
  rec('E4', '카드 더보기에 바우처 메뉴', (await voucherEntry.count()) > 0, '');
  if (await voucherEntry.count()) {
    await voucherEntry.click();
    await page.waitForTimeout(1200);
    await t.dump('05_voucher_sheet');
    await page.locator('#v-code').fill('RES-2026-8841').catch(() => {});
    await page.locator('#v-note').fill('창가석 예약').catch(() => {});
    const save = page.getByRole('button', { name: /저장|바우처 저장/ }).last();
    await save.click().catch(() => {});
    await page.waitForTimeout(2000);
    await t.dump('06_voucher_saved');
    const walletHow = await t.body();
    rec('E5', '바우처 저장', /RES-2026-8841|바우처/.test(walletHow), walletHow.split('\n').slice(-8).join(' / ').slice(0, 240));
  }
  await closeSheets();

  // ── E6 기사님께 보여주기
  const firstTitle = page.locator('[data-testid="item-map-open"]').first();
  await firstTitle.click();
  await page.waitForTimeout(1200);
  await closeSheets();
  // 장소 상세/수정 시트에서 기사님 화면 열기: 카드 본문(장소명) 탭
  await page.getByText('구로몬 시장 먹거리 투어').first().click().catch(() => {});
  await page.waitForTimeout(1500);
  const driverBtn = page.getByRole('button', { name: /기사님께 보여주기/ }).first();
  rec('E6', '기사님 화면 열기 버튼', (await driverBtn.count()) > 0, (await t.body()).split('\n').slice(-6).join(' / '));
  if (await driverBtn.count()) {
    await driverBtn.click();
    await page.waitForTimeout(1500);
    await t.dump('07_driver');
    const drv = page.getByTestId('driver-screen');
    rec('E7', '기사님 큰 글씨 화면', (await drv.count()) > 0, (await page.getByTestId('driver-phrase').innerText().catch(() => '')).slice(0, 60));
    await page.getByTestId('driver-lang-ja').click().catch(() => {});
    await page.waitForTimeout(800);
    const ja = await page.getByTestId('driver-phrase').innerText().catch(() => '');
    await t.dump('08_driver_ja');
    rec('E7b', '일본어 전환', /[ぁ-んァ-ン]/.test(ja), ja.slice(0, 60));
    const maps = page.getByTestId('driver-maps');
    const got = maps.count() ? await popupUrl(() => maps.click()) : { url: '' };
    rec('E7c', '기사님 화면 구글맵 길안내', Boolean(got.url), String(got.url).slice(0, 200));
    if (got.page) await got.page.close().catch(() => {});
    const copy = page.getByTestId('driver-copy');
    if (await copy.count()) {
      await copy.click();
      await page.waitForTimeout(1000);
      const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      rec('E7d', '기사님 화면 복사', clip.length > 5, clip.slice(0, 120));
    }
    await closeSheets();
  }
  await closeSheets();

  // ── E8 투표
  await openTools();
  const pollChip = page.getByTestId('quick-chip-poll');
  rec('E8', '도구에 투표', (await pollChip.count()) > 0, '');
  if (await pollChip.count()) {
    await pollChip.click();
    await page.waitForTimeout(1500);
    await t.dump('09_poll_editor');
    await page.getByTestId('poll-question').fill('저녁 어디서 먹을까?').catch(() => {});
    const optInputs = page.locator('[data-testid="poll-question"]').locator('xpath=following::input');
    const optionFields = page.locator('input[placeholder*="후보"], input[placeholder*="선택지"], input[placeholder*="장소"]');
    const n = await optionFields.count();
    if (n >= 2) {
      await optionFields.nth(0).fill('이치란 라멘');
      await optionFields.nth(1).fill('오코노미야키집');
    } else {
      const generic = page.locator('input[type="text"]');
      const g = await generic.count();
      await generic.nth(1).fill('이치란 라멘').catch(() => {});
      await generic.nth(2).fill('오코노미야키집').catch(() => {});
    }
    await t.dump('10_poll_filled');
    await page.getByTestId('poll-save').click();
    await page.waitForTimeout(2500);
    await t.dump('11_poll_created');
    const pollCard = page.getByTestId('poll-card');
    rec('E9', '투표 만들기', (await pollCard.count()) > 0, (await pollCard.first().innerText().catch(() => '')).replace(/\n/g, ' / ').slice(0, 260));
    if (await pollCard.count()) {
      const voteOpt = page.getByTestId('poll-voter-select').first();
      if (await voteOpt.count()) await voteOpt.click();
      const submit = page.getByTestId('poll-vote-submit');
      if (await submit.count()) await submit.click();
      await page.waitForTimeout(1600);
      await t.dump('12_poll_voted');
      rec('E10', '투표 참여', /투표했|1표|집계/.test(await t.body()) || (await page.getByTestId('poll-voted-state').count()) > 0, '');
      const confirmOpen = page.getByTestId('poll-confirm-open');
      if (await confirmOpen.count()) {
        await confirmOpen.click();
        await page.waitForTimeout(900);
        const confirmSave = page.getByTestId('poll-confirm-save');
        if (await confirmSave.count()) await confirmSave.click();
        await page.waitForTimeout(2500);
        await t.dump('13_poll_confirmed');
        const body = await t.body();
        rec('E11', '투표 1위 일정 확정', /확정|투표 1위/.test(body), body.split('\n').slice(0, 20).join(' / ').slice(0, 300));
      } else {
        rec('E11', '투표 확정 버튼', false, 'poll-confirm-open 없음');
      }
    }
  }
  await closeSheets();

  // ── E12 약속 라이브
  await page.getByTestId('plan-live-toggle').click().catch(() => {});
  await page.waitForTimeout(1500);
  await t.dump('14_live');
  const selfChip = page.getByTestId('live-self-chip');
  rec('E12', '약속 라이브 열림·내 상태', (await selfChip.count()) > 0, (await selfChip.innerText().catch(() => '')).replace(/\n/g, ' ').slice(0, 80));
  if (await selfChip.count()) {
    await selfChip.click();
    await page.waitForTimeout(1200);
    const after = await selfChip.innerText().catch(() => '');
    rec('E13', '내 상태 변경', /출발|도착/.test(after), after.replace(/\n/g, ' '));
    await t.dump('15_live_changed');
  }

  // ── E14 다른 날로 옮기기
  await page.getByTestId('item-more').first().click();
  await page.waitForTimeout(600);
  const moveEntry = page.getByTestId('item-move-days');
  if (await moveEntry.count()) {
    await moveEntry.click();
    await page.waitForTimeout(1200);
    await t.dump('16_move_day');
    const dayBtns = page.getByRole('button', { name: /Day 2|2일차/ });
    rec('E14', '다른 날로 옮기기 UI', (await dayBtns.count()) > 0, (await t.body()).split('\n').slice(-10).join(' / ').slice(0, 240));
    if (await dayBtns.count()) {
      await dayBtns.first().click();
      await page.waitForTimeout(2000);
      await t.dump('17_move_day_done');
      rec('E15', '다른 날로 이동 반영', /옮겼|이동/.test(await t.body()), (await t.body()).split('\n').slice(0, 14).join(' / ').slice(0, 260));
    }
  } else {
    rec('E14', '다른 날로 옮기기', false, 'item-move-days 없음');
  }
  await closeSheets();

  // ── E16 일괄 순서 변경
  await openTools();
  const bulk = page.getByTestId('more-bulk-order');
  if (await bulk.count()) {
    await bulk.click();
    await page.waitForTimeout(1500);
    await t.dump('18_bulk');
    rec('E16', '일괄 순서 변경 시트', /순서|Day/.test(await t.body()), (await t.body()).split('\n').slice(-12).join(' / ').slice(0, 260));
    const boxes = page.locator('input[type="checkbox"]');
    const cnt = await boxes.count();
    if (cnt >= 2) {
      await boxes.nth(0).check().catch(() => {});
      await boxes.nth(1).check().catch(() => {});
      await page.waitForTimeout(500);
      const swap = page.getByRole('button', { name: /맞바꾸기/ }).first();
      if (await swap.count()) {
        await swap.click();
        await page.waitForTimeout(2000);
        await t.dump('19_bulk_swapped');
        rec('E17', '두 일정 위치 맞바꾸기', /맞바꿨|바꿨어요/.test(await t.body()), (await t.body()).split('\n').slice(-6).join(' / ').slice(0, 200));
      }
    }
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_ex_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-05-extras.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
