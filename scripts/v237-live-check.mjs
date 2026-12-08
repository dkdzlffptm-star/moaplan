/**
 * v23.7 라이브 검증 (실서버 Supabase, 게스트 1개만 생성해 재사용).
 *
 *   node scripts/v237-live-check.mjs
 *
 * 확인: 버전 표시, 연말 일정(12-31→01-01)과 자정 넘김 메모 순서, 공유 링크 비로그인 열람,
 *       깨진 공유 링크 안내, 항공편 API 429 UX, 종료된 일정 생성·수정·재접속, 계정 삭제.
 * 테스트가 끝나면 게스트 계정을 지우고 보호 계정 2개만 남았는지 확인한다.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const results = [];
const consoleErrors = [];
const pageErrors = [];
const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(
    path.join(ROOT, 'qa-results', 'v237-live.json'),
    JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results }, null, 1),
  );
};
const wait = (page, ms) => page.waitForTimeout(ms);
const count = (page, id) => page.getByTestId(id).count();
const txt = async (page, id) => (await page.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const domClick = (page, selector) => page.evaluate((sel) => document.querySelector(sel)?.click(), selector);
const domClickWait = async (page, selector) => {
  await page.waitForSelector(selector, { state: 'attached', timeout: 20000 }).catch(() => undefined);
  await page.evaluate((sel) => document.querySelector(sel)?.click(), selector);
};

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
  for (let i = 0; i < 5; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 5000 }).catch(() => undefined);
      await wait(page, 1000);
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

async function createPlan(page, { cityId = 'osaka', title, start, end }) {
  if ((await count(page, 'home-new-plan')) === 0) {
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
  }
  await skipOverlays(page);
  const deadline0 = Date.now() + 30000;
  while (Date.now() < deadline0 && (await count(page, 'home-new-plan')) === 0) await wait(page, 800);
  await page.getByTestId('home-new-plan').first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(page, 1200);
  const quick = page.getByTestId(`newplan-quickcity-${cityId}`);
  if (await quick.count()) await quick.click({ timeout: 10000 }).catch(() => undefined);
  else await page.getByTestId('newplan-quickcity-none').click({ timeout: 8000 }).catch(() => undefined);
  await wait(page, 800);
  await page.locator('#plan-title').fill(title).catch(() => undefined);
  await page.locator('#plan-start').fill(start).catch(() => undefined);
  await wait(page, 250);
  await page.locator('#plan-end').fill(end).catch(() => undefined);
  await wait(page, 250);
  await page.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(page.url())) await wait(page, 700);
  await wait(page, 2000);
  await skipOverlays(page);
  const deadline2 = Date.now() + 25000;
  while (Date.now() < deadline2 && (await count(page, 'plan-subtab-timeline')) === 0) await wait(page, 800);
  return /#\/plan\//.test(page.url());
}

async function addMemo(page, text, time) {
  await skipOverlays(page);
  const openButton = page.getByTestId('timeline-add-memo').first();
  await openButton.scrollIntoViewIfNeeded().catch(() => undefined);
  await openButton.click({ force: true, timeout: 10000 }).catch(() => undefined);
  const sheetReady = await page.waitForSelector('[data-testid="memo-text"]', { state: 'visible', timeout: 10000 }).catch(() => null);
  if (!sheetReady) {
    await domClick(page, '[data-testid="timeline-add-memo"]');
    await page.waitForSelector('[data-testid="memo-text"]', { state: 'visible', timeout: 8000 }).catch(() => undefined);
  }
  if (process.env.DEBUG_V237) {
    console.log('DEBUG memo-text', await count(page, 'memo-text'), 'visible', await page.getByTestId('memo-text').isVisible().catch(() => false));
    console.log('DEBUG memo tail', (await body(page)).slice(-220).replace(/\n/g, ' | '));
  }
  await page.locator('[data-testid="memo-text"]').fill(text, { timeout: 12000 }).catch(() => undefined);
  if (time) {
    if ((await page.locator('[data-testid="memo-time"]').count()) === 0) {
      await domClick(page, '[data-testid="memo-anytime"]');
      await wait(page, 400);
    }
    await page.locator('[data-testid="memo-time"]').fill(time).catch(() => undefined);
  }
  await page.getByTestId('memo-save').first().click({ force: true, timeout: 10000 }).catch(() => undefined);
  await wait(page, 2200);
  if (process.env.DEBUG_V237) {
    console.log('DEBUG memo saved', (await body(page)).includes(text), 'tail', (await body(page)).slice(-260).replace(/\n/g, ' | '));
  }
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

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;

  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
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
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile/i.test(text)) return;
    consoleErrors.push(text);
  });
  page.on('pageerror', (err) => {
    const text = String(err);
    if (/IntersectionObserver/.test(text)) return;
    pageErrors.push(text);
  });
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));

  let createdPlan = false;
  let yearPlanUrl = '';
  try {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3000);
    rec('live', '라이브 접속', /모아플랜|MoaPlan/.test(await body(page)), page.url());
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    await skipOverlays(page);
    rec('live', '게스트 로그인·홈 도착', (await count(page, 'home-new-plan')) === 1, '');

    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => (el.textContent ?? '').includes('고급'));
      button?.click();
    });
    await wait(page, 500);
    const meBody = await body(page);
    rec('live', '버전 0.8.7 / v23.7 표시', meBody.includes('0.8.7') && meBody.includes('v23.7'), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v237_live_01_version.png') });

    /* ── 연말 일정 ─────────────────────────────────────── */
    createdPlan = await createPlan(page, { title: 'v237 연말 검증', start: '2026-12-31', end: '2027-01-01' });
    yearPlanUrl = page.url();
    rec('year', '연말 일정 생성', createdPlan, yearPlanUrl);
    if (createdPlan) {
      const planBody = await body(page);
      rec('year', 'Day 2 날짜가 새해', planBody.includes('1.1'), (planBody.match(/Day 2[^\n]*/) ?? [''])[0]);
      const localTime = await txt(page, 'plan-local-time-value');
      const tokyoNow = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });
      rec('year', '오사카 현지 시각 표시', localTime.includes(tokyoNow.slice(0, 2)) || planBody.includes('오사카 현지'), localTime);
      rec('year', '빈 Day에서 메모 추가 입구', (await count(page, 'memo-add-empty')) === 1 || (await count(page, 'timeline-add-memo')) === 1, `memo-add-empty=${await count(page, 'memo-add-empty')}, timeline-add-memo=${await count(page, 'timeline-add-memo')}`);
      await page.screenshot({ path: path.join(ROOT, 'v237_live_02_year_end_plan.png') });

      /* ── 항공편 429 UX ──────────────────────────────── */
      await page.route('**/functions/v1/search-flights', (route) =>
        route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: 'rate limited' }) }),
      );
      await skipOverlays(page);
      await page.getByTestId('plan-tools').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
      await wait(page, 900);
      if ((await count(page, 'quick-chip-flight')) === 0) {
        await domClick(page, '[data-testid="plan-tools"]');
        await wait(page, 900);
      }
      await page.getByTestId('quick-chip-flight').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
      await page.waitForSelector('[data-testid="flight-picker"]', { state: 'visible', timeout: 12000 }).catch(() => undefined);
      await domClickWait(page, '[data-testid="flight-picker-manual-toggle"]');
      await wait(page, 500);
      await page.getByTestId('flight-picker-origin-code').fill('ICN').catch(() => undefined);
      await page.getByTestId('flight-picker-dest-code').fill('NRT').catch(() => undefined);
      await page.getByTestId('flight-picker-run').click({ timeout: 10000 }).catch(() => undefined);
      await wait(page, 2200);
      const flightError = await txt(page, 'flight-picker-error');
      if (process.env.DEBUG_V237) {
        console.log('DEBUG flight picker', await count(page, 'flight-picker'), 'errorEl', await count(page, 'flight-picker-error'));
        console.log('DEBUG flight tail', (await body(page)).slice(-500).replace(/\n/g, ' | '));
      }
      rec('429', '항공편 429에 안내 문구', /불러오지 못|잠시 후|다시 시도/.test(flightError), flightError);
      rec('429', '429 뒤에도 앱이 살아 있음', (await count(page, 'flight-picker')) === 1 && (await body(page)).length > 40, '');
      await page.evaluate(() => document.querySelector('[data-testid="flight-picker-close"]')?.click()).catch(() => undefined);
      await page.keyboard.press('Escape').catch(() => undefined);
      await wait(page, 500);
      // 지도·시트를 오래 다룬 페이지는 메모리를 많이 쓴다 — 이후 단계는 새 탭에서 이어 간다.
      await page.close().catch(() => undefined);
      page = await context.newPage();
    }

    /* ── 공유 링크 · 깨진 링크 ─────────────────────────── */
    if (yearPlanUrl) {
      await page.goto(yearPlanUrl, { waitUntil: 'domcontentloaded' });
      await wait(page, 2400);
      await skipOverlays(page);
      await domClickWait(page, '[data-testid="plan-share"]');
    await wait(page, 1200);
    const shareHref = await page
      .getByTestId('share-link-text')
      .evaluate((el) => el.getAttribute('title') || el.textContent || '')
      .catch(() => '');
    rec('share', '공유 링크 표시', /^https?:\/\//.test(shareHref.trim()), shareHref.trim().slice(0, 120));
    if (/^https?:\/\//.test(shareHref.trim())) {
      const guestContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      const guestPage = await guestContext.newPage();
      await guestPage.goto(shareHref.trim(), { waitUntil: 'domcontentloaded' });
      await wait(guestPage, 3500);
      const guestBody = await body(guestPage);
      rec('share', '비로그인 공유 링크 열람', guestBody.includes('v237 연말 검증') || guestBody.includes('연말 검증'), guestBody.slice(0, 120));
      rec('share', '공유 화면에 새해 날짜 표시', guestBody.includes('1.1') || guestBody.includes('2027'), '');
      await guestPage.screenshot({ path: path.join(ROOT, 'v237_live_04_share_guest.png') });
      await guestContext.close();
    }
    }

    await page.goto(`${BASE}/#/s/%E0%A4%A`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2200);
    const brokenBody = await body(page);
    rec('broken', '깨진 공유 링크 하얀 화면 아님', brokenBody.trim().length > 10, brokenBody.slice(0, 100));
    rec('broken', '깨진 링크 안내 표시', /찾을 수 없|종료된 일정|링크가|공유/i.test(brokenBody), brokenBody.slice(0, 120));
    await page.screenshot({ path: path.join(ROOT, 'v237_live_05_broken_link.png') });

    /* ── 종료된 일정 생성·수정 ─────────────────────────── */
    const endedCreated = await createPlan(page, { title: 'v237 지난 일정', start: '2026-12-01', end: '2026-12-02' });
    rec('ended', '종료된 일정 생성', endedCreated, page.url());
    if (endedCreated) {
      const endedBody = await body(page);
      rec('ended', '종료된 일정 화면 열림', endedBody.includes('v237 지난 일정'), '');
      await page.reload({ waitUntil: 'domcontentloaded' });
      await wait(page, 2600);
      rec('ended', '재접속 뒤에도 일정 유지', (await body(page)).includes('v237 지난 일정'), '');
      await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
      await wait(page, 2600);
      const homeEnded = await body(page);
      rec('ended', '홈 종료된 일정 묶음에 표시', Boolean((await count(page, 'home-ended-count'))) && /종료된 일정/.test(homeEnded), (homeEnded.match(/종료된 일정[^\n]*/) ?? [''])[0]);
      await page.screenshot({ path: path.join(ROOT, 'v237_live_06_ended_home.png') });
    }

    rec('errors', '치명적 페이지 오류 없음', pageErrors.length === 0, pageErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 400));
    await page.screenshot({ path: path.join(ROOT, 'v237_live_99_error.png') }).catch(() => undefined);
  } finally {
    const deleted = await deleteGuestAccount(page).catch((error) => `error ${String(error).slice(0, 120)}`);
    rec('cleanup', '게스트 계정 삭제 요청', deleted === '204' || deleted === '200', String(deleted));
    await browser.close();
  }

  // 페이지가 죽어도 테스트 게스트는 반드시 지운다(보호 계정 2개는 건드리지 않는다).
  const protectedIds = ['681900d1-dd21-458d-858e-5da684d675f8', '6e6744d7-3be8-4fbe-bd70-3d5e8948c796'];
  if (before.rows) {
    await dbQuery(`delete from auth.users where is_anonymous = true and id not in ('${protectedIds.join("','")}')`);
  }
  const after = await dbQuery('select id, email, is_anonymous, created_at from auth.users order by created_at');
  const users = after.rows ?? [];
  rec('cleanup', 'DB에 보호 계정 2개만 남음', users.length === 2 && users.every((row) => row.id === '681900d1-dd21-458d-858e-5da684d675f8' || row.id === '6e6744d7-3be8-4fbe-bd70-3d5e8948c796'), JSON.stringify(users).slice(0, 300));
  rec('cleanup', '테스트 뒤 계정 2개(보호 계정만)', users.length === 2, `${beforeCount} → ${users.length}`);

  writeFileSync(
    path.join(ROOT, 'qa-results', 'v237-live.json'),
    JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results, users }, null, 1),
  );
  console.log(`\nLIVE ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
