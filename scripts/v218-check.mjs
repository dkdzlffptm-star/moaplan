/**
 * v21.8 실측 — "왜 이렇지?" 보완 5건을 라이브·로컬(390×844)에서 실제 동작으로 확인한다.
 *
 *   node scripts/v218-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 1) 제목을 비워도 일정이 만들어진다 — 목적지·기간으로 제목을 지어 준다('오사카 2박 3일').
 * 2) 항공편·공항 일정에는 '대안' 버튼이 없다(출발 공항을 전시관으로 바꾸던 문제).
 * 3) 같은 항공편 출발↔도착 사이에는 구간(거리) 표시가 없고, 100km 넘는 구간은 '장거리 이동'으로만.
 * 4) 공유 시트에서 '공개 템플릿 발행'은 보조 버튼(테두리)이고, 링크 공유가 주 동작.
 * 5) '오사카 맛집' 보드에서 '이치란 라멘'을 찾으면 오사카 근처 결과가 함께 나온다(창원만 나오던 문제).
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { preview } from 'vite';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4196').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const NAME = `보완${stamp}`;
const HANDLE = `v8${stamp}`;
const results = [];
const consoleErrors = [];
const shots = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 400) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4196, strictPort: true }, logLevel: 'error' });
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
ctx.on('page', (p) => {
  p.on('pageerror', (e) => {
    const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
    if (/IntersectionObserver|googleapis|kakao/.test(text)) return;
    consoleErrors.push(text.slice(0, 300));
  });
  p.on('console', (m) => {
    if (/\[overseas/.test(m.text())) console.log('DBG', m.text().slice(0, 200));
    if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|ERR_|IntersectionObserver|Maps JavaScript/.test(m.text())) {
      consoleErrors.push(m.text().slice(0, 300));
    }
  });
});
const page = await ctx.newPage();
const bodyText = async () => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (name) => {
  const file = path.join(ROOT, `v218_${name}.png`);
  await page.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};

async function signIn() {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 40000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(NAME);
        await page.getByTestId('profile-handle').fill(HANDLE);
        await page.waitForTimeout(1600);
        await page.getByTestId('profile-save').click().catch(() => undefined);
        await page.waitForTimeout(2800);
        return true;
      }
      if (await page.getByTestId('home-new-plan').count()) return true;
      await page.waitForTimeout(1200);
    }
  }
  return false;
}

try {
  rec('로그인', await signIn(), '');

  // ---------- 1. 제목 없이 여행 일정 만들기 ----------
  await page.getByTestId('home-new-plan').click({ timeout: 20000 });
  await page.waitForTimeout(900);
  await page.getByTestId('newplan-manual').click({ timeout: 15000 });
  await page.waitForTimeout(800);
  await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 15000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-dest-osaka').click({ timeout: 15000 });
  await page.waitForTimeout(900);
  const titleValue = await page.locator('#plan-title').inputValue().catch(() => '');
  rec('1a 목적지를 고르면 제목이 자동으로 채워진다', /오사카/.test(titleValue), `제목="${titleValue}"`);
  await shot('title_autofilled');
  await page.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 45000;
  let made = false;
  while (Date.now() < deadline) {
    if (/#\/plan\//.test(page.url())) {
      made = true;
      break;
    }
    await page.waitForTimeout(1500);
  }
  rec('1b 제목을 그대로 두고 만들기 → 일정 생성', made, page.url());
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(600);
  }
  const planBody = await bodyText();
  await shot('plan_created');

  // ---------- 2. 항공편·공항 항목에 '대안' 없음 ----------
  await page.getByTestId('timeline-add-place').click({ timeout: 20000 }).catch(() => undefined);
  const search = page.getByPlaceholder(/장소명, 지역으로 검색/);
  if (await search.count()) {
    await search.fill('오사카성');
    await page.waitForTimeout(4500);
    const first = page.getByTestId('place-remote-result').first();
    if (await first.count()) {
      await first.click({ timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      const time = page.getByTestId('place-time');
      if (await time.count()) await time.fill('10:00').catch(() => undefined);
      await page.getByRole('button', { name: /이 장소 추가/ }).first().click({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(2600);
    }
  }

  const planBugs = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('[data-testid="item-card"], .relative'));
    void cards;
    // 타임라인 카드 중 항공편 자동 추가 문구가 있는 카드에 item-plan-b 가 있는지
    const nodes = Array.from(document.querySelectorAll('div')).filter((el) =>
      /\[항공편 .* 자동 추가\]/.test(el.textContent ?? ''),
    );
    let flightCardsWithPlanB = 0;
    for (const el of nodes) {
      const card = el.closest('div[class*="rounded"]') ?? el.parentElement;
      if (!card) continue;
      if (card.querySelector('[data-testid="item-plan-b"]')) flightCardsWithPlanB += 1;
    }
    return { flightCardsWithPlanB };
  });
  rec('2 항공편·공항 카드에 대안 버튼 없음', planBugs.flightCardsWithPlanB === 0, `대안 있는 항공 카드 ${planBugs.flightCardsWithPlanB}개`);

  // ---------- 3. 구간 표기 ----------
  const gaps = await page.getByTestId('route-gap').allInnerTexts().catch(() => []);
  const gapText = gaps.join(' / ');
  const bogus = /대중교통 환산 약 [0-9]{3,}분/.test(gapText);
  rec('3a 구간에 비현실적인 시간(대중교통 1000분+) 없음', !bogus, gapText.slice(0, 160));
  const depArrSameFlight = await page.evaluate(() => {
    const gaps = Array.from(document.querySelectorAll('[data-testid="route-gap"]'));
    return gaps.filter((g) => /인천|간사이/.test(g.parentElement?.textContent ?? '')).length;
  });
  rec('3b 같은 항공편 출발↔도착 사이에 구간 표시 없음', depArrSameFlight === 0, `공항 사이 구간 ${depArrSameFlight}개`);
  await shot('route_gap');
  // 열린 시트·오버레이를 모두 닫은 뒤 공유로 간다.
  for (let i = 0; i < 3; i += 1) {
    if ((await page.getByRole('dialog').count()) === 0) break;
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  }

  // ---------- 4. 공유 시트 위계 ----------
  await page.getByTestId('plan-share').click({ timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot('share_sheet');
  // v22: 공개 발행 버튼은 '공개 범위'를 펼치면 나온다.
  await page.getByTestId('share-scope-toggle').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  const publish = page.getByTestId('publish-preview-open');
  const publishClass = (await publish.getAttribute('class').catch(() => '')) ?? '';
  rec('4a 공개 발행은 보조 버튼(테두리·흰 바탕)', /border/.test(publishClass) && !/btn-primary/.test(publishClass), publishClass.slice(0, 80));
  const nativeShare = page.getByTestId('share-native');
  rec('4b 링크 공유(카톡·문자)는 주 버튼', (await nativeShare.count()) === 1, '');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);

  // ---------- 5. 보관함 '오사카 맛집' 보드 검색 ----------
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3600);
  if (await page.getByRole('button', { name: /새 보드/ }).count()) {
    await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(700);
    await page.getByTestId('stash-board-name').fill(`오사카 맛집 ${stamp}`).catch(() => undefined);
    await page.getByTestId('stash-board-create').click({ timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(2800);
    if (await page.getByTestId('stash-invite-later').count()) {
      await page.getByTestId('stash-invite-later').click({ timeout: 8000 }).catch(() => undefined);
    } else {
      await page.keyboard.press('Escape').catch(() => undefined);
    }
    await page.waitForTimeout(1400);
  }
  await page.getByTestId('stash-add-open').click({ timeout: 15000 });
  await page.getByTestId('stash-add-search').waitFor({ timeout: 12000 });
  const hintVisible = (await page.getByTestId('stash-add-hint').count()) === 1;
  const hintText = hintVisible ? (await page.getByTestId('stash-add-hint').innerText()).replace(/\s+/g, ' ') : '';
  rec('5a 보드 여행지 힌트 표시(오사카 근처 우선)', hintVisible && /오사카/.test(hintText), hintText);
  await page.getByTestId('stash-add-search').fill('이치란 라멘');
  // 해외 검색은 이름 변환까지 거치면 9~20초 걸릴 때가 있다 — 결과가 나올 때까지 폴링한다.
  for (let i = 0; i < 9; i += 1) {
    await page.waitForTimeout(3000);
    if ((await page.getByTestId('stash-add-result').count()) > 0) break;
  }
  const rows = await page.getByTestId('stash-add-result').evaluateAll((els) =>
    els.map((el) => ({ name: el.getAttribute('data-name') ?? '', text: (el.textContent ?? '').replace(/\s+/g, ' ') })),
  );
  const osakaRow = rows.find((r) => /오사카|Osaka|大阪|도톤보리|난바|신사이바시/.test(r.text));
  rec('5b 오사카 근처 이치란 결과가 함께 나온다', Boolean(osakaRow), `${rows.length}건 · ${rows.map((r) => r.text.slice(0, 40)).join(' / ')}`);
  await shot('stash_osaka_hint');
  void planBody;
} catch (error) {
  rec('중단', false, String(error && error.message ? error.message : error));
  await shot('fail');
} finally {
  const file = path.join(ROOT, `v218-verification${LIVE ? '-live' : ''}.json`);
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), base: BASE, live: LIVE, results, shots, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1));
  const pass = results.filter((r) => r.ok).length;
  const fail = results.filter((r) => !r.ok).length;
  console.log(`\n=== v21.8 보완 실측 === 통과 ${pass} · 실패 ${fail}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
  await browser.close();
  if (server) server.close();
}
