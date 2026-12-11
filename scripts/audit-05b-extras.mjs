/**
 * 5b단계 — 바우처·기사님 화면·투표 참여/확정·라이브·다른 날·사진 (집중 재확인).
 *   node scripts/audit-05b-extras.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_ex2');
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

try {
  console.log('login', await guestLogin(page));
  await page.waitForTimeout(2500);
  await page.getByTestId('plan-card').filter({ hasText: '오사카' }).first().click();
  await page.waitForTimeout(3000);
  const planUrl = page.url();
  const reloadPlan = async () => {
    await page.goto('about:blank');
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3200);
  };

  // ── 장소 수정 시트(=장소 상세) → 기사님 화면
  await page.getByTestId('item-edit').first().click();
  await page.waitForTimeout(2000);
  await t.dump('01_place_sheet');
  const driverBtn = page.getByRole('button', { name: /기사님께 보여주기/ }).first();
  rec('F1', '장소 상세 시트 + 기사님 버튼', (await driverBtn.count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 260));
  if (await driverBtn.count()) {
    await driverBtn.click();
    await page.waitForTimeout(1800);
    const drv = page.getByTestId('driver-screen');
    rec('F2', '기사님 큰 글씨 화면', (await drv.count()) > 0, (await page.getByTestId('driver-phrase').innerText().catch(() => '')).slice(0, 80));
    await t.dump('02_driver_ko');
    await page.getByTestId('driver-lang-ja').click().catch(() => {});
    await page.waitForTimeout(900);
    const ja = await page.getByTestId('driver-phrase').innerText().catch(() => '');
    rec('F2b', '일본어 문구 전환', /[ぁ-んァ-ン]/.test(ja), ja.slice(0, 80));
    await t.dump('03_driver_ja');
    const maps = page.getByTestId('driver-maps');
    if (await maps.count()) {
      const got = await popupUrl(() => maps.click());
      rec('F3', '기사님 화면 → 구글맵 길안내', Boolean(got.url), String(got.url).slice(0, 220));
      if (got.page) await got.page.close().catch(() => {});
    }
    const copy = page.getByTestId('driver-copy');
    if (await copy.count()) {
      await copy.click();
      await page.waitForTimeout(1200);
      const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
      rec('F4', '기사님 화면 복사 버튼', clip.length > 5, clip.slice(0, 140));
    }
  }
  await reloadPlan();

  // ── 바우처
  await page.getByTestId('item-more').nth(1).click();
  await page.waitForTimeout(800);
  const moreActions = page.getByTestId('item-more-actions');
  const vBtn = moreActions.getByRole('button', { name: /바우처/ }).first();
  rec('F5', '더보기 안 바우처 버튼', (await vBtn.count()) > 0, (await moreActions.innerText().catch(() => '')).replace(/\n/g, ' / '));
  if (await vBtn.count()) {
    await vBtn.click();
    await page.waitForTimeout(1500);
    await t.dump('04_voucher');
    rec('F6', '바우처 시트 열림', (await page.locator('#v-code').count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));
    await page.locator('#v-code').fill('RES-2026-8841');
    await page.locator('#v-note').fill('창가석 예약');
    await page.getByRole('button', { name: /바우처 저장하기/ }).click();
    await page.waitForTimeout(2500);
    await t.dump('05_voucher_saved');
    const chip = await page.getByRole('button', { name: /바우처 보기/ }).count();
    rec('F7', '바우처 저장 → 카드에 바우처 칩', chip > 0, `칩 ${chip}개 · ${(await t.body()).split('\n').filter((l) => /RES|바우처/.test(l)).slice(0, 4).join(' / ')}`);
    if (chip) {
      await page.getByRole('button', { name: /바우처 보기/ }).first().click();
      await page.waitForTimeout(1200);
      await t.dump('06_voucher_view');
      rec('F8', '바우처 다시 열기 · 큰 코드', (await page.getByTestId('voucher-big-code').count()) > 0, (await page.getByTestId('voucher-big-code').innerText().catch(() => '')).replace(/\n/g, ' ').slice(0, 80));
      await closeSheets();
    }
  }

  // ── 사진 첨부
  await page.getByTestId('item-more').nth(1).click();
  await page.waitForTimeout(700);
  const photoBtn = page.getByTestId('item-more-actions').getByRole('button', { name: /사진/ }).first();
  if (await photoBtn.count()) {
    await photoBtn.click();
    await page.waitForTimeout(1200);
    const fileIn = page.locator('input[type="file"]').last();
    await fileIn.setInputFiles(path.join(QDIR, 'audit_receipt_sample.png')).catch((e) => console.log('photo upload', e.message));
    await page.waitForTimeout(6000);
    await t.dump('07_photo');
    rec('F9', '카드 사진 첨부', /사진|첨부|저장/.test(await t.body()), (await t.body()).split('\n').slice(-10).join(' / ').slice(0, 240));
  } else {
    rec('F9', '사진 첨부 버튼', false, '없음');
  }
  await reloadPlan();

  // ── 투표(도구에서 만들고 참여·확정)
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('quick-chip-poll').click();
  await page.waitForTimeout(1500);
  await page.getByTestId('poll-question').fill('저녁 메뉴 투표');
  const optInputs = page.locator('#poll-option-0, input[placeholder*="선택지"], input[placeholder*="후보"]');
  const cnt = await optInputs.count();
  if (cnt >= 2) {
    await optInputs.nth(0).fill('이치란 라멘');
    await optInputs.nth(1).fill('오코노미야키');
  } else {
    const all = page.locator('input[type="text"]');
    await all.nth(1).fill('이치란 라멘').catch(() => {});
    await all.nth(2).fill('오코노미야키').catch(() => {});
  }
  await page.getByTestId('poll-save').click();
  await page.waitForTimeout(2500);
  await t.dump('08_poll_created');
  const card = page.getByTestId('poll-card').first();
  rec('F10', '투표 카드 생성', (await card.count()) > 0, (await card.innerText().catch(() => '')).replace(/\n/g, ' / ').slice(0, 240));
  if (await card.count()) {
    await card.getByText('이치란 라멘').first().click();
    await page.waitForTimeout(700);
    const submit = page.getByTestId('poll-vote-submit');
    const disabled = await submit.getAttribute('disabled').catch(() => null);
    await submit.click({ timeout: 8000 }).catch((e) => console.log('vote', e.message));
    await page.waitForTimeout(2000);
    await t.dump('09_poll_voted');
    rec('F11', '후보 선택 → 투표', (await page.getByTestId('poll-voted-state').count()) > 0, `disabled=${disabled} · ${(await t.body()).split('\n').filter((l) => /표|투표/.test(l)).slice(0, 5).join(' / ')}`);
    const confirmOpen = page.getByTestId('poll-confirm-open');
    if (await confirmOpen.count()) {
      await confirmOpen.click();
      await page.waitForTimeout(1200);
      await t.dump('10_poll_confirm');
      const save = page.getByTestId('poll-confirm-save');
      if (await save.count()) await save.click();
      await page.waitForTimeout(2500);
      await t.dump('11_poll_confirmed');
      const body = await t.body();
      rec('F12', '투표 1위 일정 확정', /투표 1위/.test(body), body.split('\n').filter((l) => /투표|확정/.test(l)).slice(0, 5).join(' / ').slice(0, 240));
      const confirmed = page.getByText('이치란 라멘').first();
      if (await confirmed.count()) {
        await confirmed.click().catch(() => {});
        await page.waitForTimeout(1200);
        await t.dump('12_confirmed_item');
        const dirBtn = page.getByTestId('item-directions');
        if (await dirBtn.count()) {
          const hrefs = await dirBtn.evaluateAll((els) => els.map((e) => e.getAttribute('href')));
          rec('F13', '확정 장소로 길찾기(좌표 유무)', hrefs.some((h) => h && /by\//.test(h)), JSON.stringify(hrefs).slice(0, 300));
        }
      }
    } else {
      rec('F12', '투표 확정 버튼', false, 'poll-confirm-open 없음');
    }
  }
  await reloadPlan();

  // ── 라이브
  await page.getByTestId('plan-live-toggle').click();
  await page.waitForTimeout(1200);
  const self = page.getByTestId('live-self-chip');
  rec('F14', '약속 라이브 내 상태', (await self.count()) > 0, (await self.innerText().catch(() => '')).replace(/\n/g, ' ').slice(0, 80));
  if (await self.count()) {
    const before = await self.innerText();
    await self.click();
    await page.waitForTimeout(1500);
    const after = await self.innerText();
    rec('F15', '내 상태 탭 전환', before !== after, `${before.replace(/\n/g, ' ')} → ${after.replace(/\n/g, ' ')}`);
    await t.dump('13_live');
  }

  // ── 다른 날로 옮기기
  await page.getByTestId('item-more').first().click();
  await page.waitForTimeout(800);
  const moveRow = page.getByText(/다른 날|다른 Day|옮기기/).first();
  rec('F16', '더보기에 다른 날 옮기기', (await moveRow.count()) > 0, (await page.getByTestId('item-more-actions').innerText().catch(() => '')).replace(/\n/g, ' / '));
  if (await moveRow.count()) {
    await moveRow.click();
    await page.waitForTimeout(1000);
    await t.dump('14_move_day');
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_ex2_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-05b-extras.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
