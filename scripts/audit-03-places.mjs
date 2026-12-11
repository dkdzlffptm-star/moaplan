/**
 * 3단계 — 장소 추가 6경로 + 국내 지도·길찾기 끝단.
 *   node scripts/audit-03-places.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 37.5445, longitude: 127.0558 } });
const t = makeTools(page, log, 'audit_pl');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 260)}`);
};
const popupUrl = async (fn) => {
  const before = ctx.pages().length;
  await fn();
  const deadline = Date.now() + 10000;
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
      await page.waitForTimeout(600);
      const discard = page.getByRole('button', { name: /작성 취소|Discard/ });
      if (await discard.count()) {
        await discard.last().click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(500);
      }
      continue;
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(400);
  }
};

try {
  console.log('login', await guestLogin(page));
  await page.waitForTimeout(2500);
  // 성수동(국내) 일정
  const domesticCard = (await page.getByTestId('home-hero').count())
    ? page.getByTestId('home-hero')
    : page.getByTestId('plan-card').filter({ hasText: '성수동' }).first();
  await domesticCard.first().click();
  await page.waitForTimeout(3000);
  await t.dump('01_domestic_plan');
  let body = await t.body();
  rec('P0', '국내 성수동 일정 열기', /성수동/.test(body), page.url());

  // P1 국내 카드 '길 찾기' → 앱 선택 시트
  const dirBtn = page.getByTestId('item-directions').first();
  rec('P1', '국내 카드 길 찾기 버튼', (await dirBtn.count()) > 0, '');
  await dirBtn.click();
  await page.waitForTimeout(1800);
  const sheet = await page.getByTestId('directions-sheet').count();
  rec('P2', '국내 길찾기 = 지도 앱 선택 시트', sheet > 0, sheet ? await page.getByTestId('directions-target').innerText() : (await t.body()).slice(-200));
  await t.dump('02_directions_sheet');
  const originTxt = await page.getByTestId('directions-origin').innerText().catch(() => '');
  rec('P2b', '출발지(현재 위치) 인식', /지금 있는 곳/.test(originTxt), originTxt);
  await closeSheets();
  for (const app of ['kakao', 'naver', 'google']) {
    await page.getByTestId('item-directions').first().click();
    await page.waitForTimeout(1500);
    const link = page.getByTestId(`directions-${app}`);
    if (!(await link.count())) {
      rec(`P3-${app}`, `${app} 길안내 링크`, false, '시트에 링크 없음');
      await closeSheets();
      continue;
    }
    const href = (await link.getAttribute('href').catch(() => '')) || '';
    const got = await popupUrl(() => link.click());
    rec(`P3-${app}`, `${app} 길안내 새 창`, Boolean(got.url), `${decodeURIComponent(href).slice(0, 240)} → ${got.url.slice(0, 120)}`);
    if (got.page) {
      await got.page.waitForTimeout(3000);
      const txt = (await got.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 260);
      console.log(`   ${app}:`, txt);
      await got.page.screenshot({ path: path.join(QDIR, `audit_pl_03_${app}.png`) }).catch(() => {});
      await got.page.close().catch(() => {});
    }
    await closeSheets();
    await page.waitForTimeout(500);
  }
  await page.waitForTimeout(800);

  // P4 카드 사이 길찾기(국내)
  const routeGo = page.getByTestId('route-go').first();
  if (await routeGo.count()) {
    const href = await routeGo.getAttribute('href');
    const got = await popupUrl(() => routeGo.click());
    rec('P4', '국내 카드 사이 길찾기', Boolean(got.url), decodeURIComponent(String(href)).slice(0, 300));
    if (got.page) await got.page.close().catch(() => {});
  } else {
    rec('P4', '국내 카드 사이 길찾기', false, 'route-go 없음(장소 1개?)');
  }

  // P5 장소 추가: 실시간 검색
  await page.getByTestId('timeline-add-place').click();
  await page.waitForTimeout(1500);
  await t.dump('04_add_place');
  const search = page.locator('input[type="search"], input[placeholder*="검색"]').first();
  await search.fill('성수 카페');
  await page.waitForTimeout(4500);
  await t.dump('05_search_results');
  const rr = page.getByTestId('place-remote-result');
  rec('P5', '실시간 검색 결과', (await rr.count()) > 0, `결과 ${await rr.count()}개 · ` + (await page.getByTestId('place-remote-results').innerText().catch(() => '')).split('\n').slice(0, 6).join(' / '));
  if (await rr.count()) {
    await rr.first().click();
    await page.waitForTimeout(1500);
    await t.dump('06_search_picked');
    const coordsTxt = await page.getByTestId('place-coords').innerText().catch(() => '');
    rec('P6', '검색으로 고른 장소 좌표 채움', /지도 위치/.test(coordsTxt), coordsTxt);
    await page.getByTestId('place-save').click();
    await page.waitForTimeout(2500);
    await t.dump('07_search_saved');
    const items = await page.locator('[data-testid="item-directionless"], [data-testid="item-map-open"]').count();
    rec('P7', '검색 장소 일정에 저장', /카페|추가/.test(await t.body()), `buttons=${items}`);
  }

  // P8 장소 추가: 직접 입력
  await closeSheets();
  await page.waitForTimeout(600);
  await page.getByTestId('timeline-add-place').click();
  await page.waitForTimeout(1500);
  await page.getByText('내 장소 직접 입력').first().click().catch(() => {});
  await page.waitForTimeout(1200);
  await t.dump('08_manual_form');
  const nameInput = page.locator('#place-title').first();
  if (await nameInput.count()) {
    await nameInput.fill('감사 직접입력 장소');
    await page.getByTestId('place-save').click();
    await page.waitForTimeout(2000);
    rec('P8', '직접 입력 장소 저장', (await t.body()).includes('감사 직접입력 장소'), '');
  } else {
    rec('P8', '직접 입력 폼', false, 'place-name 없음');
  }

  // P9 지도 링크 붙여넣기
  await closeSheets();
  await page.waitForTimeout(600);
  await page.getByTestId('timeline-add-place').click();
  await page.waitForTimeout(1500);
  await page.getByTestId('place-link-open').click().catch(() => {});
  await page.waitForTimeout(800);
  const linkInput = page.getByTestId('place-link-input');
  if (await linkInput.count()) {
    await linkInput.fill('https://map.naver.com/p/search/성수동%20어니언');
    await page.getByTestId('place-link-apply').click();
    await page.waitForTimeout(5000);
    await t.dump('09_link_parsed');
    const parsedName = await page.locator('#place-title').first().inputValue().catch(() => '');
    rec('P9', '지도 링크로 장소명 채움', Boolean(parsedName), `name="${parsedName}" · ${(await t.body()).split('\n').filter((l) => /링크|채웠|읽/.test(l)).join(' / ')}`);
  } else {
    rec('P9', '지도 링크 패널', false, 'place-link-input 없음');
  }
  await closeSheets();
  await page.waitForTimeout(600);

  // P10 지도에서 핀으로 추가
  const mapAdd = page.getByTestId('map-add-place').first();
  if (await mapAdd.count()) {
    await mapAdd.click();
    await page.waitForTimeout(2000);
    await t.dump('10_map_picker');
    const pin = page.getByTestId('map-picker-center');
    const nameEl = page.getByTestId('map-picker-name');
    await pin.click({ timeout: 8000 }).catch((e) => console.log('pin-center', e.message));
    await page.waitForTimeout(1200);
    const addrAfter = await page.getByTestId('map-picker-address').inputValue().catch(() => '');
    await nameEl.fill('감사 핀 장소').catch(() => {});
    await page.getByTestId('map-picker-save').click();
    await page.waitForTimeout(3000);
    await t.dump('11_map_picker_saved');
    rec('P10', '지도 핀으로 장소 추가', (await t.body()).includes('감사 핀 장소'), `핀 선택 후 주소="${addrAfter}"`);
  } else {
    rec('P10', '지도 추가 버튼', false, 'map-add-place 없음');
  }

  // P11 추가한 장소(좌표有) 지도 핀 표시 확인
  const mapOpen = page.getByTestId('item-map-open');
  const mapCount = await mapOpen.count();
  rec('P11', '타임라인 장소 버튼 수', mapCount > 0, `items=${mapCount}`);
  if (mapCount) {
    await closeSheets();
    await page.waitForTimeout(800);
    await mapOpen.last().click();
    await page.waitForTimeout(2000);
    const txt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    rec('P12', '마지막(시간미정) 장소 지도 시트', txt.length > 0, /좌표가 없/.test(txt) ? '좌표 없음 안내' : '핀 표시');
    await t.dump('12_added_item_map');
    await closeSheets();
    await page.waitForTimeout(800);
    // 검색으로 넣은(좌표 있는) 장소의 지도·길찾기
    const searchItemMap = page.locator('[aria-label*="슈퍼말차"][aria-label*="지도로 보기"], [aria-label*="성수"][aria-label*="지도로 보기"]').first();
    if (await searchItemMap.count()) {
      await searchItemMap.click();
      await page.waitForTimeout(2000);
      const t2 = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
      rec('P12b', '검색 추가 장소(좌표) 지도 시트', !/좌표가 없/.test(t2), t2.slice(0, 200).replace(/\n/g, ' / '));
      await t.dump('13_search_item_map');
      await closeSheets();
    } else {
      rec('P12b', '검색 추가 장소 카드 찾기', false, 'aria-label 없음');
    }
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_pl_network.json'), JSON.stringify(log, null, 1));
console.log('report', report('audit-03-places.json', results));
console.log('delete', await deleteGuest(page));
await browser.close();
