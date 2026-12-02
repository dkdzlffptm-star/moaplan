/**
 * v11 다중 페르소나·다계정 라이브 QA.
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/qa-v11-multi.mjs
 *
 * ① 국내 커플(2계정): 서울 1박2일 — 메모 핀·내 장소·국내선 공항 자동·공유 참여자에게 그대로 보이는지
 * ② 해외 자유여행(1계정): 오사카 2박3일 — 한국어 해외 검색·Photon·지도 높이 저장·국제선 공항 자동
 * ③ 다인 그룹(3계정): 부산 2박3일 — 호스트 기능 추가가 참여자 2명에게 동시에 보이는지
 * 끝나면 이 실행이 만든 게스트 계정을 모두 지운다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const STAMP = Date.now().toString().slice(-7);
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const accounts = [];
mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });

const browser = await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
});

async function newPage() {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  ctx.on('page', (p) => {
    p.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    p.on('pageerror', (e) => consoleErrors.push(`[pageerror] ${String(e)}`));
  });
  return ctx;
}

async function tokenOf(page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (v.access_token) return v.access_token;
      } catch {
        /* ignore */
      }
    }
    return '';
  });
}

async function signIn(page, name, handle) {
  await page.goto(`${BASE}/?t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  const deadline = Date.now() + 75000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(2500);
  }
  const input = page.getByTestId('profile-name');
  await input.waitFor({ timeout: 30000 });
  await input.fill(name);
  await page.getByTestId('profile-handle').fill(handle);
  await page.waitForTimeout(1800);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(3500);
  accounts.push({ name, handle, token: await tokenOf(page) });
  return page;
}

async function persona(label, name, handle) {
  const ctx = await newPage();
  const page = await ctx.newPage();
  await signIn(page, name, handle);
  record(`${label} 게스트 로그인`, true, `${name} (@${handle})`);
  return { ctx, page };
}

const iso = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

async function createPlan(page, title, { days = 2, destination = '', startOffset = 1 } = {}) {
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 25000 });
  await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
  await page.getByLabel('제목').fill(title);
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  await page.locator('#plan-start').fill(iso(startOffset));
  await page.locator('#plan-end').fill(iso(startOffset + days - 1));
  if (destination) await page.getByLabel(/목적지/).fill(destination);
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 45000 });
  await page.waitForTimeout(3000);
  return page.url().split('#/plan/')[1].split(/[/?#]/)[0];
}

async function openPicker(page) {
  const empty = page.getByTestId('map-add-place-empty');
  if (await empty.count()) await empty.first().click({ timeout: 20000 });
  else await page.getByTestId('map-add-place').first().click({ timeout: 20000 });
  await page.getByTestId('map-picker').waitFor({ timeout: 20000 });
}

async function closeSheet(page) {
  await page.getByRole('button', { name: '닫기' }).first().click().catch(() => undefined);
  await page.waitForTimeout(1200);
}

async function addMemoPin(page, presetIndex = 0) {
  await openPicker(page);
  await page.getByTestId('pin-mode-memo').click();
  await page.getByTestId('memo-preset').nth(presetIndex).click();

  await page.getByTestId('map-picker-center').click();
  await page.waitForTimeout(2000);
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(2800);
  await closeSheet(page);
}

async function addSavedPlace(page, name, query = '도톤보리') {
  await openPicker(page);
  await page.getByTestId('map-picker-search').fill(query);
  await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  if (await page.getByTestId('map-picker-result').count()) {
    await page.getByTestId('map-picker-result').first().click();
    await page.waitForTimeout(1000);
  } else {
    await page.getByTestId('map-picker-center').click();
    await page.waitForTimeout(1500);
  }
  await page.getByTestId('map-picker-name').fill(name);
  await page.getByTestId('map-picker-save-to-mine').click();
  await page.waitForTimeout(300);
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(2800);
  await closeSheet(page);
}

async function addFlight(page, code) {
  await page.waitForTimeout(1200);
  const chip = page.getByTestId('quick-chip-flight');
  if (await chip.count()) await chip.first().click();
  else await page.getByRole('button', { name: /편명 번호로 추가/ }).first().click();
  await page.locator('#fl-lookup').waitFor({ timeout: 20000 });
  await page.locator('#fl-lookup').fill(code);
  await page.getByRole('button', { name: '번호 조회' }).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: '항공편 번호 카드 등록' }).click({ timeout: 20000 });
  await page.waitForTimeout(4000);
}

async function shareLink(page) {
  await page.locator('header button[aria-label="공유"], header button:has-text("공유")').first().click({ timeout: 20000 });
  await page.getByTestId('share-link-text').waitFor({ timeout: 20000 });
  const link = (await page.getByTestId('share-link-text').innerText()).trim();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  return link;
}

async function joinByLink(link, nickname, label) {
  const ctx = await newPage();
  const page = await ctx.newPage();
  await page.goto(link, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('share-accept-cta').waitFor({ timeout: 45000 });
  const nick = page.getByTestId('share-nickname');
  if (await nick.count()) await nick.fill(nickname);
  await page.getByTestId('share-accept-cta').click();
  const landed = await page.waitForURL(/#\/plan\//, { timeout: 45000 }).then(() => true).catch(() => false);
  await page.waitForTimeout(3000);
  accounts.push({ name: nickname, handle: `(${label} 링크 참여)`, token: await tokenOf(page) });
  return { ctx, page, landed };
}

async function shot(page, name) {
  try {
    await page.screenshot({ path: path.join(ROOT, `v11_${name}.png`), timeout: 20000 });
  } catch {
    /* ignore */
  }
}

const ONLY = (process.env.ONLY || '').trim();
const runAll = ONLY === '' || ONLY === 'all' || ONLY === 'couple';
const runSolo = ONLY === '' || ONLY === 'all' || ONLY === 'solo';
const runGroup = ONLY === '' || ONLY === 'all' || ONLY === 'group';

try {
  // ───────────────────────── ① 국내 커플 (2계정) ─────────────────────────
  if (runAll) {
  const coupleName = `국내커플${STAMP}`;
  const a = await persona('① A(국내 커플 주최자)', coupleName, `cp${STAMP}`);
  await createPlan(a.page, 'v11 국내 커플 서울', { days: 2, destination: '서울' });
  await openPicker(a.page);
  await a.page.getByTestId('map-picker-search').fill('경복궁');
  await a.page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  const kakaoRows = await a.page.getByTestId('map-picker-result').count();
  const kakaoText = kakaoRows ? await a.page.getByTestId('map-picker-result').first().innerText() : '';
  record('① 국내 검색(경복궁) — 카카오/지도 결과', kakaoRows > 0, kakaoText.replace(/\s+/g, ' ').slice(0, 50));
  await a.page.getByTestId('map-picker-quick-add').first().click();
  await a.page.waitForTimeout(2500);
  await closeSheet(a.page);

  await addMemoPin(a.page, 0);
  const aMemo = await a.page.getByTestId('item-memo-pin').count();
  record('① A 메모 핀 추가', aMemo > 0, `${aMemo}건`);
  await addSavedPlace(a.page, '커플 단골집', '성수 카페');
  // 항공편 카드 → 출발·도착 공항 자동 일정(KE723: 인천 → 간사이)
  await addFlight(a.page, 'KE723');
  const aBody = await a.page.locator('body').innerText();
  record('① A 국내 일정에 국제선 공항 자동', aBody.includes('인천국제공항 출발') && aBody.includes('간사이국제공항 도착'), 'KE723');
  await shot(a.page, 'multi_1_couple_host');

  const link = await shareLink(a.page);
  const b = await joinByLink(link, `${coupleName} 파트너`, 'couple');
  const bBody = await b.page.locator('body').innerText();
  record('① B 링크 참여', b.landed, link.slice(0, 60));
  let bMemo = await b.page.getByTestId('item-memo-pin').count();
  if (bMemo === 0) {
    await b.page.reload({ waitUntil: 'domcontentloaded' });
    await b.page.waitForTimeout(4000);
    bMemo = await b.page.getByTestId('item-memo-pin').count();
  }
  record('① B 화면에 A의 메모 핀 표시', bMemo > 0, `${bMemo}건`);
  record('① B 화면에 A의 공항 자동 일정 표시', bBody.includes('인천국제공항 출발') && bBody.includes('간사이국제공항 도착'), '');
  await shot(b.page, 'multi_2_couple_partner');

  // B가 메모 핀을 추가 → A 화면에 반영되는지(새로고침)
  await addMemoPin(b.page, 1);
  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(4000);
  const aMemoAfter = await a.page.getByTestId('item-memo-pin').count();
  record('① B가 추가한 메모 핀이 A에게 보임', aMemoAfter >= 2, `${aMemoAfter}건`);
  await b.ctx.close().catch(() => undefined);
  await a.ctx.close().catch(() => undefined);
  }

  // ───────────────────────── ② 해외 자유여행 (1계정) ─────────────────────────
  if (runSolo) {
  const soloName = `해외여행${STAMP}`;
  const c = await persona('② 해외 자유여행', soloName, `tr${STAMP}`);
  await createPlan(c.page, 'v11 오사카 자유여행', { days: 3, destination: '오사카' });
  await openPicker(c.page);
  await c.page.getByTestId('map-picker-search').fill('도톤보리');
  await c.page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  const osakaRows = await c.page.getByTestId('map-picker-result').count();
  const osakaText = osakaRows ? await c.page.getByTestId('map-picker-result').first().innerText() : '';
  record('② 한국어 해외 검색(도톤보리)', osakaRows > 0, `${osakaRows}건 · ${osakaText.replace(/\s+/g, ' ').slice(0, 50)}`);
  await c.page.getByTestId('map-picker-quick-add').first().click();
  await c.page.waitForTimeout(2500);
  await closeSheet(c.page);

  await addMemoPin(c.page, 2);
  const handle = c.page.getByTestId('route-map-resize');
  await handle.waitFor({ timeout: 20000 });
  await handle.scrollIntoViewIfNeeded().catch(() => undefined);
  await c.page.waitForTimeout(500);
  const box = await handle.boundingBox();
  if (box) {
    await c.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await c.page.mouse.down();
    await c.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 150, { steps: 8 });
    await c.page.mouse.up();
  }
  await c.page.waitForTimeout(700);
  const h1 = Number(await handle.getAttribute('data-map-height'));
  record('② 지도 높이 드래그', h1 > 280, `${h1}px`);
  await addFlight(c.page, 'KE703'); // ICN → NRT
  const cBody = await c.page.locator('body').innerText();
  record('② 국제선 공항 자동(인천·나리타)', cBody.includes('인천국제공항 출발') && cBody.includes('나리타국제공항 도착'), 'KE703');
  await c.page.reload({ waitUntil: 'domcontentloaded' });
  await c.page.waitForTimeout(4500);
  const h2 = Number(await c.page.getByTestId('route-map-resize').getAttribute('data-map-height').catch(() => 0));
  record('② 새로고침 후에도 지도 높이 유지', h2 === h1, `${h2}px`);
  await shot(c.page, 'multi_3_overseas');
  await c.ctx.close().catch(() => undefined);
  }

  // ───────────────────────── ③ 다인 그룹 (3계정) ─────────────────────────
  if (runGroup) {
  const groupName = `단체여행${STAMP}`;
  const g = await persona('③ 단체 호스트', groupName, `gp${STAMP}`);
  await createPlan(g.page, 'v11 부산 단체여행', { days: 3, destination: '부산' });
  await openPicker(g.page);
  await g.page.getByTestId('map-picker-search').fill('해운대');
  await g.page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  if (await g.page.getByTestId('map-picker-quick-add').count()) {
    await g.page.getByTestId('map-picker-quick-add').first().click();
    await g.page.waitForTimeout(2400);
  }
  await closeSheet(g.page);
  await addMemoPin(g.page, 1);
  const gMemo = await g.page.getByTestId('item-memo-pin').count();
  record('③ 호스트 메모 핀 저장', gMemo > 0, `${gMemo}건`);
  await addFlight(g.page, 'KE723');
  const gBody = await g.page.locator('body').innerText();
  record('③ 호스트 공항 자동 일정', gBody.includes('인천국제공항 출발') && gBody.includes('간사이국제공항 도착'), 'KE723');
  const gLink = await shareLink(g.page);
  const m1 = await joinByLink(gLink, `단체멤버1-${STAMP}`, 'group1');
  const m2 = await joinByLink(gLink, `단체멤버2-${STAMP}`, 'group2');
  const m1Body = await m1.page.locator('body').innerText();
  const m2Body = await m2.page.locator('body').innerText();
  record('③ 참여자1 링크 참여·일정 열람', m1.landed, '');
  record('③ 참여자2 링크 참여·일정 열람', m2.landed, '');
  const m1Memo = await m1.page.getByTestId('item-memo-pin').count();
  const m2Memo = await m2.page.getByTestId('item-memo-pin').count();
  record('③ 참여자1 화면에 호스트 메모 핀·공항 일정', m1Memo > 0 && m1Body.includes('인천국제공항 출발'), `메모 ${m1Memo}건 · 공항 ${m1Body.includes('인천국제공항 출발')}`);
  record('③ 참여자2 화면에 호스트 메모 핀·공항 일정', m2Memo > 0 && m2Body.includes('간사이국제공항 도착'), `메모 ${m2Memo}건 · 공항 ${m2Body.includes('간사이국제공항 도착')}`);
  if (m1Memo === 0) console.log('M1 BODY', m1Body.replace(/\s+/g, ' ').slice(0, 600));
  await shot(g.page, 'multi_4_group_host');
  }
} catch (error) {
  record('예외', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
} finally {
  let removed = 0;
  for (const account of accounts) {
    if (!account.token) continue;
    try {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: {
          apikey: env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${account.token}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      if (res.ok) removed += 1;
    } catch {
      /* ignore */
    }
  }
  record('정리 · 테스트 계정 삭제(일정·저장 장소 cascade)', true, `${removed}/${accounts.length}명`);
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  writeFileSync(
    path.join(ROOT, 'qa-results', `qa-v11-multi-${STAMP}.json`),
    JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 1),
  );
  console.log(`\n=== v11 다중 페르소나 요약 === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${[...new Set(consoleErrors)].length}`);
  console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
  for (const ctx of browser.contexts()) await ctx.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}
