/**
 * v23.8 라이브 연쇄 검증 (실서버 Supabase, 게스트 1개만 생성해 재사용).
 *
 *   node scripts/v238-live-check.mjs
 *
 * 한 흐름이 서버에 저장되고 다른 화면·요약·공유 링크까지 이어질 때 어긋나지 않는지 본다.
 *   L1 일정 생성 → 목적지·현지 시각·Day 탭
 *   L2 목적지를 파리로 → 헤더·통화·제목·카톡 요약
 *   L3 공유 링크 → 비로그인 창에서 열람
 *   L4 기간 단축(마지막 Day 합치기) → Day 탭·제목·요약
 *   L5 과거 일정 → 홈 종료 묶음
 *   L6 깨진 공유 링크 안내
 * 끝나면 게스트 계정을 지우고 보호 계정 2개만 남았는지 확인한다.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v238-live.json');
const results = [];
const consoleErrors = [];
const pageErrors = [];
const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(
    OUT,
    JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results }, null, 1),
  );
};
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();
const countSel = (page, sel) => page.locator(sel).count();
const txt = async (page, id) => (await page.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const domClick = (page, selector) => page.evaluate((sel) => document.querySelector(sel)?.click(), selector);

function readSecrets() {
  try {
    return Object.fromEntries(
      readFileSync('/workspace/.secrets/moaplan.env', 'utf8')
        .split('\n')
        .filter((line) => line.includes('='))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}

function readEnv() {
  try {
    return Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}

async function dbQuery(sql) {
  const secrets = readSecrets();
  if (!secrets.SUPABASE_ACCESS_TOKEN) return { error: 'no-token' };
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${secrets.SUPABASE_PROJECT_REF}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${secrets.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    return { rows: await res.json() };
  } catch (error) {
    return { error: String(error) };
  }
}

async function skipOverlays(page) {
  for (let i = 0; i < 6; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 5000 }).catch(() => undefined);
      await wait(page, 900);
      continue;
    }
    if (await page.getByTestId('tour-overlay').count()) {
      await page.getByTestId('tour-skip').first().click({ force: true, timeout: 5000 }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true, timeout: 3000 }).catch(() => undefined);
      await page.waitForSelector('[data-testid="tour-overlay"]', { state: 'detached', timeout: 5000 }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    return;
  }
}

/** 새 일정 만들기 — title 을 비우면 앱이 자동 제목('오사카 2박 3일')을 짓는다. */
async function createPlan(page, { cityId = 'osaka', title = '', start, end }) {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 2400);
  await skipOverlays(page);
  const deadline0 = Date.now() + 30000;
  while (Date.now() < deadline0 && (await count(page, 'home-new-plan')) === 0) await wait(page, 800);
  await page.getByTestId('home-new-plan').first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(page, 1200);
  const quick = page.getByTestId(`newplan-quickcity-${cityId}`);
  if (await quick.count()) await quick.click({ timeout: 10000 }).catch(() => undefined);
  else await page.getByTestId('newplan-quickcity-none').click({ timeout: 8000 }).catch(() => undefined);
  await wait(page, 900);
  if (title) await page.locator('#plan-title').fill(title).catch(() => undefined);
  await page.locator('#plan-start').fill(start).catch(() => undefined);
  await wait(page, 250);
  await page.locator('#plan-end').fill(end).catch(() => undefined);
  await wait(page, 250);
  await page.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await wait(page, 700);
  await wait(page, 2200);
  await skipOverlays(page);
  return /#\/plan\//.test(page.url());
}

async function openEdit(page) {
  await page.getByTestId('plan-tools').first().click({ force: true, timeout: 15000 }).catch(() => undefined);
  await wait(page, 700);
  await page.getByRole('button', { name: /일정 정보 수정/ }).first().click({ timeout: 12000 }).catch(() => undefined);
  await wait(page, 700);
}

async function addMemo(page, text, time) {
  await skipOverlays(page);
  // 빈 Day 에서는 '메모 추가' 입구가 memo-add-empty 로 하나만 보인다.
  const opener = (await count(page, 'timeline-add-memo')) > 0 ? 'timeline-add-memo' : 'memo-add-empty';
  await page.getByTestId(opener).first().click({ force: true, timeout: 12000 }).catch(() => undefined);
  const ready = await page.waitForSelector('[data-testid="memo-text"]', { state: 'visible', timeout: 12000 }).catch(() => null);
  if (!ready) await domClick(page, `[data-testid="${opener}"]`);
  await page.locator('[data-testid="memo-text"]').fill(text, { timeout: 12000 }).catch(() => undefined);
  if (time) {
    if ((await page.locator('[data-testid="memo-time"]').count()) === 0) {
      await domClick(page, '[data-testid="memo-anytime"]');
      await wait(page, 400);
    }
    await page.locator('[data-testid="memo-time"]').fill(time).catch(() => undefined);
  }
  await page.getByTestId('memo-save').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
  await wait(page, 2400);
  return (await body(page)).includes(text);
}

async function deleteGuestAccount(page) {
  const env = readEnv();
  const token = await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const session = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (session) return session;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
  if (!token || !env.VITE_SUPABASE_URL) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}

const PROTECTED = ['681900d1-dd21-458d-858e-5da684d675f8', '6e6744d7-3be8-4fbe-bd70-3d5e8948c796'];

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;

  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  let page = await context.newPage();
  const isKnownMapError = (text) => /IntersectionObserver/.test(text) && /maps\.googleapis\.com/.test(text);
  let step = 'boot';
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|functions\/v1/i.test(text)) return;
    consoleErrors.push(`[${step}] ${text}`);
  });
  page.on('pageerror', (err) => {
    const text = String(err.stack ?? err);
    if (isKnownMapError(text)) return;
    pageErrors.push(`[${step}] ${text.slice(0, 240)}`);
  });
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));

  let created = false;
  let planUrl = '';
  try {
    step = 'L0';
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3200);
    rec('L0 접속', '라이브 접속', /모아플랜|MoaPlan/.test(await body(page)), page.url());
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    await skipOverlays(page);
    rec('L0 접속', '게스트 로그인·홈 도착', (await count(page, 'home-new-plan')) === 1, '');

    step = 'L1';
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => (el.textContent ?? '').includes('고급'));
      button?.click();
    });
    await wait(page, 600);
    const meBody = await body(page);
    rec('L1 버전', '버전 0.8.8 / v23.8 표시', meBody.includes('0.8.8') && meBody.includes('v23.8'), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v238_live_01_version.png') });

    created = await createPlan(page, { start: '2026-12-14', end: '2026-12-18' });
    planUrl = page.url();
    rec('L1 일정', '해외 일정 생성(자동 제목)', created, planUrl);
    if (created) {
      const planBody = await body(page);
      rec('L1 일정', '목적지·현지 시각', planBody.includes('오사카') && planBody.includes('현지'), (planBody.match(/오사카 현지[^\n]*/) ?? [''])[0]);
      const tabs = await countSel(page, '[data-day]');
      rec('L1 일정', 'Day 탭 5개', tabs === 5, String(tabs));
      rec('L1 일정', '통화 JPY', (await txt(page, 'travelbar-rate')).includes('JPY') || (await txt(page, 'travelbar-fx')).includes('¥'), await txt(page, 'travelbar-rate'));
      const day5 = page.locator('[data-day="5"]').first();
      if (await day5.count()) await day5.click({ force: true }).catch(() => undefined);
      await wait(page, 900);
      const memoAdded = await addMemo(page, 'v238 마지막 날 메모', '10:00');
      rec('L1 일정', 'Day 5에 메모 추가', memoAdded, '');
      await page.screenshot({ path: path.join(ROOT, 'v238_live_02_plan.png') });

      step = 'L2';
      await openEdit(page);
      await page.locator('#edit-destination').fill('파리');
      await page.getByRole('button', { name: /^저장$/ }).last().click({ timeout: 12000 }).catch(() => undefined);
      await wait(page, 2600);
      const parisBody = await body(page);
      rec('L2 도시 변경', '헤더 목적지가 파리', parisBody.includes('파리'), '');
      const fxText = `${await txt(page, 'travelbar-rate')} ${await txt(page, 'travelbar-fx')}`;
      rec('L2 도시 변경', '통화가 유로로', /EUR|€/.test(fxText), fxText.slice(0, 80));
      rec('L2 도시 변경', '현지 시각 유지', parisBody.includes('파리 현지') || (await count(page, 'plan-local-time')) > 0, '');
      await page.getByTestId('plan-share').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
      await wait(page, 1400);
      const summary = await txt(page, 'summary-preview');
      rec('L2 도시 변경', '카톡 요약도 파리', summary.includes('파리'), summary.slice(0, 90));
      await page.screenshot({ path: path.join(ROOT, 'v238_live_03_paris.png') });

      step = 'L3';
      const link = await page.getByTestId('share-link-text').first().getAttribute('title').catch(() => '');
      rec('L3 공유', '공유 링크 표시', /^https?:\/\//.test(link ?? ''), (link ?? '').slice(0, 90));
      if (/^https?:\/\//.test(link ?? '')) {
        const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
        const guestPage = await guestContext.newPage();
        const guestErrors = [];
        guestPage.on('pageerror', (err) => {
          if (!isKnownMapError(String(err))) guestErrors.push(String(err).slice(0, 120));
        });
        await guestPage.goto(link, { waitUntil: 'domcontentloaded' });
        await wait(guestPage, 3600);
        const guestBody = await body(guestPage);
        rec('L3 공유', '비로그인 열람·파리 표시', guestBody.includes('파리'), guestBody.slice(0, 110));
        rec('L3 공유', '비로그인 창 오류 없음', guestErrors.length === 0, guestErrors.join(' | '));
        await guestPage.screenshot({ path: path.join(ROOT, 'v238_live_04_share_guest.png') });
        await guestContext.close();
      }

      step = 'L4';
      await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
      await wait(page, 2600);
      await skipOverlays(page);
      await openEdit(page);
      await page.locator('#edit-end').fill('2026-12-16');
      await page.getByRole('button', { name: /^저장$/ }).last().click({ timeout: 12000 }).catch(() => undefined);
      await wait(page, 1400);
      const shrink = await count(page, 'shrink-merge');
      rec('L4 기간 단축', '넘치는 Day 확인 창(장소가 있을 때)', shrink === 1, String(shrink));
      if (shrink) await page.getByTestId('shrink-merge').first().click({ force: true }).catch(() => undefined);
      await wait(page, 3200);
      const mergedBody = await body(page);
      rec('L4 기간 단축', '마지막 Day 메모가 합쳐져 남음', mergedBody.includes('v238 마지막 날 메모') || (await page.getByTestId('plan-tab-all').first().click({ force: true }).then(async () => { await wait(page, 800); return (await body(page)).includes('v238 마지막 날 메모'); }).catch(() => false)), '');
      const tabsAfter = await countSel(page, '[data-day]');
      rec('L4 기간 단축', 'Day 탭 3개', tabsAfter === 3, String(tabsAfter));
      const shortBody = await body(page);
      rec('L4 기간 단축', '제목이 2박 3일로', shortBody.includes('파리 2박 3일'), (shortBody.match(/파리 \d박 \d일/) ?? [''])[0]);
      await page.getByTestId('plan-share').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
      await wait(page, 1200);
      const summaryShort = await txt(page, 'summary-preview');
      rec('L4 기간 단축', '요약도 2박 3일', summaryShort.includes('2박 3일') && !/Day 5/.test(summaryShort), summaryShort.slice(0, 90));
      await page.screenshot({ path: path.join(ROOT, 'v238_live_05_short.png') });

      step = 'L5';
      await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
      await wait(page, 2600);
      await skipOverlays(page);
      const homeBody = await body(page);
      rec('L5 홈', '다가오는 일정에 표시', homeBody.includes('파리 2박 3일'), (homeBody.match(/파리 \d박 \d일/g) ?? []).slice(0, 3).join(','));
      await page.screenshot({ path: path.join(ROOT, 'v238_live_06_home.png') });
    }

    step = 'L6';
    await page.goto(`${BASE}/#/s/%E0%A4%A`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    const brokenBody = await body(page);
    rec('L6 깨진 링크', '하얀 화면 아님', brokenBody.trim().length > 10, brokenBody.slice(0, 90));
    rec('L6 깨진 링크', '안내 문구', /찾을 수 없|손상|링크/.test(brokenBody), brokenBody.slice(0, 110));

    rec('errors', '치명적 페이지 오류 없음', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 400));
    await page.screenshot({ path: path.join(ROOT, 'v238_live_99_error.png') }).catch(() => undefined);
  } finally {
    const deleted = await deleteGuestAccount(page).catch((error) => `error ${String(error).slice(0, 120)}`);
    rec('cleanup', '게스트 계정 삭제 요청', deleted === '204' || deleted === '200', String(deleted));
    await browser.close();
  }

  if (before.rows) {
    await dbQuery(`delete from auth.users where is_anonymous = true and id not in ('${PROTECTED.join("','")}')`);
  }
  const after = await dbQuery('select id, email, is_anonymous, created_at from auth.users order by created_at');
  const users = after.rows ?? [];
  rec('cleanup', 'DB에 보호 계정 2개만 남음', users.length === 2 && users.every((row) => PROTECTED.includes(row.id)), JSON.stringify(users).slice(0, 300));
  rec('cleanup', '테스트 뒤 계정 수', users.length === 2, `${beforeCount} → ${users.length}`);

  writeFileSync(
    OUT,
    JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results, users }, null, 1),
  );
  console.log(`\nLIVE ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
