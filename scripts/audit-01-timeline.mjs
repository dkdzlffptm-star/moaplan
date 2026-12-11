/**
 * 1단계 — 타임라인·지도·길찾기 끝단(실서버 라이브, 게스트 세션 재사용).
 *   node scripts/audit-01-timeline.mjs
 */
import { openContext, makeTools, guestLogin, deleteGuest, BASE, report, QDIR } from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const { browser, ctx, page, log } = await openContext({ state: false });
const t = makeTools(page, log, 'audit_tl');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 260)}`);
};

const popupUrl = async (fn) => {
  const before = ctx.pages().length;
  try {
    await fn();
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      if (ctx.pages().length > before) {
        const p = ctx.pages()[ctx.pages().length - 1];
        await p.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
        const url = p.url();
        return { url, page: p };
      }
      await page.waitForTimeout(250);
    }
    return { url: '', page: null, error: '새 창이 열리지 않음' };
  } catch (e) {
    return { url: '', page: null, error: e.message };
  }
};

const inspectExternal = async (url) => {
  const p = await ctx.newPage();
  try {
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p.waitForTimeout(3500);
    const text = (await p.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    return { finalUrl: p.url(), text: text.slice(0, 400) };
  } catch (e) {
    return { finalUrl: '', text: '', error: e.message };
  } finally {
    await p.close().catch(() => {});
  }
};

// ── 진입: 게스트 로그인 후 오사카 여행 일정
const loginState = await guestLogin(page);
console.log('login', loginState);
await page.waitForTimeout(2500);
const travelCard = page.getByTestId('plan-card').filter({ hasText: '오사카' }).first();
if (!(await travelCard.count())) {
  rec('T0', '오사카 샘플 일정 열기', false, (await t.body()).slice(0, 200));
} else {
  await travelCard.click();
  await page.waitForTimeout(3000);
  rec('T0', '오사카 샘플 일정 열기', /오사카/.test(await t.body()), page.url());
}
await t.dump('01_plan');

// ── 지도 시트(기본 지도 + 지도 앱 탭)
const firstItem = page.locator('[data-testid="item-map-open"]').first();
rec('T1', '타임라인 카드에 지도·길 찾기 버튼 존재', (await firstItem.count()) > 0, `지도 ${await page.getByTestId('item-map-open').count()} · 길찾기 ${await page.getByTestId('item-directions').count()}`);
await firstItem.click().catch((e) => rec('T1b', '지도 버튼 클릭', false, e.message));
await page.waitForTimeout(2200);
const mapSheet = await t.has('item-map-sheet');
rec('T2', "'지도' 누르면 지도 시트 열림", mapSheet, mapSheet ? 'item-map-sheet 표시' : (await t.body()).slice(-200));
await t.dump('02_item_map');
const mapTabs = await page.locator('[data-testid^="item-map-tab-"]').allInnerTexts().catch(() => []);
rec('T3', '지도 시트 탭(기본/네이버/카카오/구글)', mapTabs.length === 4, mapTabs.join(' | '));
// 각 지도 앱 탭 → 열기 링크 URL
for (const app of ['naver', 'kakao', 'google']) {
  const tab = page.getByTestId(`item-map-tab-${app}`);
  if (!(await tab.count())) {
    rec(`T4-${app}`, `${app} 탭`, false, '탭 없음');
    continue;
  }
  await tab.click();
  await page.waitForTimeout(700);
  const link = page.getByTestId(`item-map-open-${app}`);
  const href = (await link.getAttribute('href').catch(() => '')) || '';
  const got = await popupUrl(() => link.click());
  rec(`T4-${app}`, `${app} '에서 열기' 새 창`, Boolean(got.url), `${decodeURIComponent(href)} → ${got.url}`);
  if (got.page) {
    const bodyText = (await got.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200);
    console.log(`   ${app} 창 내용:`, bodyText);
    await got.page.close().catch(() => {});
  }
}
// 시트 닫기
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(600);

// ── 카드 '길 찾기' (해외 → 구글맵 바로)
const dirBtn = page.getByTestId('item-directions').first();
if (await dirBtn.count()) {
  const got = await popupUrl(() => dirBtn.click());
  rec('T5', '해외 카드 길 찾기 → 구글맵 창', Boolean(got.url), got.url || got.error);
  if (got.url) {
    const dest = decodeURIComponent(got.url).match(/destination=([^&]+)/);
    rec('T5b', '구글 길안내 URL 에 도착지 이름', Boolean(dest), dest ? dest[1] : got.url);
    const pageText = (await got.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);
    console.log('   구글 길안내 화면:', pageText);
    await t.shot('03_google_directions');
    await got.page.close().catch(() => {});
  }
}

// ── 카드 사이 길찾기
const routeGo = page.getByTestId('route-go').first();
if (await routeGo.count()) {
  const href = (await routeGo.getAttribute('href')) || '';
  const got = await popupUrl(() => routeGo.click());
  rec('T6', '카드 사이 길찾기 새 창', Boolean(got.url), decodeURIComponent(href).slice(0, 400));
  if (got.page) await got.page.close().catch(() => {});
}

// ── 카톡용 요약 복사
let clip = '';
await page.getByTestId('plan-share').click();
await page.waitForTimeout(1200);
await t.dump('04_share');
if (await page.getByTestId('summary-copy').count()) {
  await page.getByTestId('summary-copy').click();
  await page.waitForTimeout(1200);
  clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  rec('T7', '카톡용 요약 복사 → 클립보드에 실제 글', clip.length > 20, clip.slice(0, 500));
  await t.dump('05_summary_copied');
} else {
  rec('T7', '요약 복사 버튼', false, 'summary-copy 없음 · ' + (await t.body()).slice(-300));
}
// 공유 링크
const shareLinkEl = page.getByTestId('share-link-text');
const shareLink = (await shareLinkEl.innerText().catch(() => '')) || '';
rec('T8', '공유 링크 표시', /#\/s\/|http/.test(shareLink), shareLink.slice(0, 200));
await page.keyboard.press('Escape');
await page.waitForTimeout(800);

// ── 요약 일정표 인쇄/PDF
await page.getByTestId('plan-pdf').click();
await page.waitForTimeout(1500);
await t.dump('06_pdf_sheet');
const printButtons = await page.getByRole('button', { name: /인쇄|PDF|저장/ }).allInnerTexts().catch(() => []);
console.log('   PDF 시트 버튼:', JSON.stringify(printButtons));
const printBtn = page.getByRole('button', { name: /인쇄·PDF|인쇄하기|PDF로 저장|인쇄/ }).first();
if (await printBtn.count()) {
  const got = await popupUrl(() => printBtn.click());
  rec('T9', '일정표 인쇄/PDF 새 창', Boolean(got.url), got.url || got.error);
  if (got.page) {
    await got.page.waitForTimeout(2500);
    const txt = (await got.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 500);
    rec('T9b', '인쇄 문서에 일정 내용', txt.length > 40, txt);
    await got.page.screenshot({ path: path.join(QDIR, 'audit_tl_07_print.png') }).catch(() => {});
    await got.page.close().catch(() => {});
  }
} else {
  rec('T9', '일정표 인쇄 버튼', false, (await t.body()).slice(-300));
}

writeFileSync(path.join(QDIR, 'audit_tl_network.json'), JSON.stringify(log, null, 1));
const file = report('audit-01-timeline.json', results);
console.log('report', file);
console.log('delete guest', await deleteGuest(page));
await browser.close();
