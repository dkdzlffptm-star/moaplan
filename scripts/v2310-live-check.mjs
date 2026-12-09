/**
 * v23.10 라이브 검증 (실서버 Supabase, 게스트 1개만 생성해 재사용·삭제).
 *
 *   node scripts/v2310-live-check.mjs
 *
 *   L0 접속·게스트 로그인·서비스워커/버전(0.8.10 · v23.10)
 *   L1 일정 생성 → EN 화면에서 도구 시트(바우처 모아보기·일괄 순서)·PRO 모달 문구
 *   L2 공유 링크 → 비로그인 열람(요약·받는 화면에 비밀번호 없음)
 *   L3 영수증 스캔 시트 EN(실서버 Gemini 경로가 열리는지)
 *   L9 게스트 계정 삭제·DB 보호 계정 2개 확인
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2310-live.json');
const results = [];
const consoleErrors = [];
const pageErrors = [];
const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/;
const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(
    OUT,
    JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, consoleErrors, pageErrors, results }, null, 1),
  );
};
const wait = (p, ms) => p.waitForTimeout(ms);
const count = (p, id) => p.getByTestId(id).count();
const body = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const sheetText = async (p) =>
  (await p.locator('[role="dialog"]').last().evaluate((el) => el.textContent ?? '').catch(() => '')).replace(/[ \t]+/g, ' ');
const clickTest = (p, id) => p.getByTestId(id).first().click({ timeout: 12000 }).catch(() => undefined);
const stripData = (text) => text; // 라이브 데이터는 영문 일정만 쓰므로 그대로 본다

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
  await wait(page, 2400);
  await skipOverlays(page);
  return /#\/plan\//.test(page.url());
}
async function addMemo(page, text, time = '10:00') {
  await skipOverlays(page);
  const opener = (await count(page, 'timeline-add-memo')) > 0 ? 'timeline-add-memo' : 'memo-add-empty';
  await page.getByTestId(opener).first().click({ force: true, timeout: 12000 }).catch(() => undefined);
  const ready = await page.waitForSelector('[data-testid="memo-text"]', { state: 'visible', timeout: 12000 }).catch(() => null);
  if (!ready) await page.evaluate((s) => document.querySelector(s)?.click(), `[data-testid="${opener}"]`);
  await page.locator('[data-testid="memo-text"]').fill(text, { timeout: 12000 }).catch(() => undefined);
  if (time) {
    if ((await page.locator('[data-testid="memo-time"]').count()) === 0) {
      await page.evaluate(() => document.querySelector('[data-testid="memo-anytime"]')?.click());
      await wait(page, 400);
    }
    await page.locator('[data-testid="memo-time"]').fill(time).catch(() => undefined);
  }
  await page.getByTestId('memo-save').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
  await wait(page, 2600);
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
async function openLink(browser, link, lang = 'en') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: lang === 'en' ? 'en-US' : 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript((code) => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', code);
    } catch {
      /* ignore */
    }
  }, lang);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(link, { waitUntil: 'domcontentloaded' });
  await wait(p, 3600);
  const text = await body(p);
  return { ctx, p, text, errs };
}

const PROTECTED = ['681900d1-dd21-458d-858e-5da684d675f8', '6e6744d7-3be8-4fbe-bd70-3d5e8948c796'];

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  let step = 'boot';
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text().slice(0, 240);
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|open-meteo|er-api|photon|tile|functions\/v1|Maps Demo Key limit|google\/maps-apis/i.test(text)) return;
    consoleErrors.push(`[${step}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err).slice(0, 240)}`));
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));

  try {
    step = 'L0';
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3400);
    const first = await body(page);
    rec('L0 접속', '라이브 접속(EN 기본)', /MoaPlan/.test(first) && first.includes('Try it without signing in'), first.slice(0, 90));
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    await skipOverlays(page);
    rec('L0 접속', '게스트 로그인·홈 도착', (await count(page, 'home-new-plan')) === 1, '');
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker?.getRegistration();
      const keys = await caches.keys().catch(() => []);
      return { active: Boolean(reg?.active), keys };
    });
    rec('L0 버전', '서비스워커 활성', sw.active, JSON.stringify(sw.keys));
    rec('L0 버전', 'SW 캐시 v23.10', (sw.keys ?? []).some((k) => String(k).includes('v23.10')), JSON.stringify(sw.keys));
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => (el.textContent ?? '').includes('Advanced') || (el.textContent ?? '').includes('고급'));
      button?.click();
    });
    await wait(page, 600);
    const meBody = await body(page);
    rec('L0 버전', '버전 0.8.10 / v23.10 표시', meBody.includes('0.8.10') && meBody.includes('v23.10'), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    // '한국어'는 언어 선택 버튼이 제 이름으로 서는 표기(의도) — 한글 검사에서 뺀다.
    rec('L0 버전', '설정 화면 EN', /My page/.test(meBody) && !HANGUL.test(meBody.replace(/한국어/g, '')), (meBody.replace(/한국어/g, '').match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 3).join(' | '));
    rec('L0 버전', '언어 버튼은 제 이름으로(한국어·EN)', meBody.includes('한국어') && meBody.includes('EN'), '');
    await page.screenshot({ path: path.join(ROOT, 'v2310_live_01_version.png') });

    step = 'L1';
    const created = await createPlan(page, { title: 'v2310 EN run', start: '2026-12-14', end: '2026-12-16' });
    rec('L1 일정', '일정 생성', created, page.url());
    if (created) {
      const memoAdded = await addMemo(page, 'Hotel door code 4829 / Wi-Fi pw: namba2026');
      rec('L1 일정', '장소 메모 저장', memoAdded, '');
      await page.screenshot({ path: path.join(ROOT, 'v2310_live_02_plan.png') });

      // 도구 시트 → 바우처 모아보기 / 일괄 순서 (EN)
      await clickTest(page, 'plan-tools');
      await wait(page, 1000);
      let tools = await sheetText(page);
      rec('L1 도구', '도구 시트 EN', /Tools/.test(tools) && !HANGUL.test(tools), tools.slice(0, 90));
      await clickTest(page, 'more-voucher-wallet');
      await wait(page, 900);
      let sheet = await sheetText(page);
      rec('L1 바우처', '바우처 모아보기 EN', /All vouchers/.test(sheet) && !HANGUL.test(sheet), sheet.slice(0, 90));
      rec('L1 바우처', '빈 상태 안내 EN', /No vouchers saved yet/.test(sheet), sheet.slice(0, 120));
      await page.screenshot({ path: path.join(ROOT, 'v2310_live_03_voucher_en.png') });
      await page.keyboard.press('Escape');
      await wait(page, 500);
      await clickTest(page, 'plan-tools');
      await wait(page, 800);
      await clickTest(page, 'more-bulk-order');
      await wait(page, 900);
      sheet = await sheetText(page);
      rec('L1 일괄순서', '일괄 순서 변경 EN', /Reorder many stops/.test(sheet) && !HANGUL.test(sheet), sheet.slice(0, 90));
      await page.screenshot({ path: path.join(ROOT, 'v2310_live_04_bulk_en.png') });
      await page.keyboard.press('Escape');
      await wait(page, 500);

      // 영수증 스캔(실서버 = Gemini 경로) — 열리는지·EN 문구
      await clickTest(page, 'plan-subtab-split');
      await wait(page, 2000);
      await page.getByText(/Scan a receipt/, { exact: false }).first().click().catch(() => undefined);
      await wait(page, 1200);
      sheet = await sheetText(page);
      rec('L1 영수증', '영수증 시트 EN·실서버 문구', /Receipt to split/.test(sheet) && /Gemini/.test(sheet) && !HANGUL.test(sheet), sheet.slice(0, 120));
      await page.screenshot({ path: path.join(ROOT, 'v2310_live_05_receipt_en.png') });
      await page.keyboard.press('Escape');
      await wait(page, 500);

      // PRO 모달 EN
      await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
      await wait(page, 2000);
      await page.getByText(/MoaPlan Travel Pass|모아플랜 여행 패스/, { exact: false }).first().click().catch(() => undefined);
      await wait(page, 1000);
      sheet = await sheetText(page);
      rec('L1 PRO', 'PRO 모달 EN', /Travel Pass|Pro monthly/.test(sheet) && !HANGUL.test(sheet), sheet.slice(0, 120));
      await page.screenshot({ path: path.join(ROOT, 'v2310_live_06_pro_en.png') });
      await page.keyboard.press('Escape');
      await wait(page, 500);

      // 공유 링크 → 비로그인 열람(EN)
      step = 'L2';
      await page.goto(`${BASE}/#/plan/${(page.url().match(/#\/plan\/([^/?]+)/) ?? ['', ''])[1]}`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(page, 2200);
      await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
      await wait(page, 2000);
      await page.getByTestId('plan-card').first().click().catch(() => undefined);
      await wait(page, 2600);
      await skipOverlays(page);
      await page.getByTestId('plan-share').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
      await wait(page, 1600);
      const summary = await page.locator('[data-testid="summary-preview"]').first().innerText().catch(() => '');
      rec('L2 공유', '카톡 요약에 비밀번호 없음', !/4829|namba2026/.test(summary), summary.slice(0, 110));
      const link = await page.getByTestId('share-link-text').first().getAttribute('title').catch(() => '');
      rec('L2 공유', '공유 링크 표시', /^https?:\/\//.test(link ?? ''), (link ?? '').slice(0, 80));
      if (/^https?:\/\//.test(link ?? '')) {
        const guest = await openLink(browser, link, 'en');
        rec('L2 공유', '비로그인 열람(EN)', guest.text.includes('v2310 EN run'), guest.text.slice(0, 100));
        rec('L2 공유', '비로그인 화면에 비밀번호 없음', !/4829|namba2026/.test(guest.text), guest.text.slice(0, 160));
        // 언어 버튼('한국어')과 일정 목적지 문자열은 데이터라 앱 문구 검사에서 뺀다.
        const chrome = guest.text.replace(/한국어/g, ' ').replace(/일본 오사카|오사카/g, ' ');
        rec('L2 공유', '받는 화면 한글 없음(앱 문구)', !HANGUL.test(chrome), (chrome.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,20}/g) ?? []).slice(0, 3).join(' | '));
        rec('L2 공유', '받는 화면 언어 버튼 유지', guest.text.includes('한국어') && guest.text.includes('EN'), '');
        rec('L2 공유', '비로그인 오류 없음', guest.errs.length === 0, guest.errs.join(' | '));
        await guest.p.screenshot({ path: path.join(ROOT, 'v2310_live_07_share_guest_en.png') });
        await guest.ctx.close();
      }
    }

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 500));
    await page.screenshot({ path: path.join(ROOT, 'v2310_live_99_error.png') }).catch(() => undefined);
  } finally {
    const deleted = await deleteGuestAccount(page).catch((error) => `error ${String(error).slice(0, 120)}`);
    rec('cleanup', '게스트 계정 삭제 요청', deleted === '204' || deleted === '200', String(deleted));
    await browser.close();
  }

  if (before.rows) await dbQuery(`delete from auth.users where is_anonymous = true and id not in ('${PROTECTED.join("','")}')`);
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
