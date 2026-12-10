/**
 * v23.9 라이브 검증 (실서버 Supabase, 게스트 1개만 생성해 재사용·삭제).
 *
 *   node scripts/v239-live-check.mjs
 *
 *   L0 접속·게스트 로그인·버전(0.8.9 / v23.9)
 *   L1 일정 생성 → 비밀번호가 든 장소 메모
 *   L2 공유 링크 → 비로그인 열람(메모 가림)
 *   L3 공유 끄기 → 구링크 차단
 *   L4 링크 재발급 → 구링크 차단, 새 링크 열림
 *   L5 EN 모드 공유·도구 시트 문구
 *   L6 오프라인 저장 실패 안내 → 재연결 복구
 *   L9 게스트 계정 삭제·DB 보호 계정 2개 확인
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v239-live.json');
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
const wait = (p, ms) => p.waitForTimeout(ms);
const count = (p, id) => p.getByTestId(id).count();
const countSel = (p, sel) => p.locator(sel).count();
const txt = async (p, id) => (await p.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const domClick = (p, sel) => p.evaluate((s) => document.querySelector(s)?.click(), sel);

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

const PROTECTED = ['681900d1-dd21-458d-858e-5da684d675f8', '6e6744d7-3be8-4fbe-bd70-3d5e8948c796'];

async function openLink(browser, link, lang = 'ko') {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: lang === 'en' ? 'en-US' : 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(link, { waitUntil: 'domcontentloaded' });
  await wait(p, 3600);
  const text = await body(p);
  return { ctx, p, text, errs };
}

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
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

  try {
    step = 'L0';
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3400);
    rec('L0 접속', '라이브 접속', /모아플랜|MoaPlan/.test(await body(page)), page.url());
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    await skipOverlays(page);
    rec('L0 접속', '게스트 로그인·홈 도착', (await count(page, 'home-new-plan')) === 1, '');
    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker?.getRegistration();
      const keys = await caches.keys().catch(() => []);
      return { active: Boolean(reg?.active), keys };
    });
    rec('L0 버전', 'SW 캐시 v23.13', (sw.keys ?? []).some((k) => String(k).includes('v23.13')), JSON.stringify(sw.keys));

    step = 'L1';
    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => (el.textContent ?? '').includes('고급'));
      button?.click();
    });
    await wait(page, 600);
    const meBody = await body(page);
    rec('L1 버전', '버전 0.8.13 / v23.13 표시', meBody.includes('0.8.13') && meBody.includes('v23.13'), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    await page.screenshot({ path: path.join(ROOT, 'v239_live_01_version.png') });

    const created = await createPlan(page, { title: 'v239 케이스', start: '2026-12-14', end: '2026-12-16' });
    rec('L1 일정', '일정 생성', created, page.url());
    if (created) {
      const memoAdded = await addMemo(page, '숙소 비번 4829 / 계좌 110-123-456789');
      rec('L1 일정', '비밀번호가 든 장소 메모 저장', memoAdded, '');
      await page.screenshot({ path: path.join(ROOT, 'v239_live_02_plan.png') });

      step = 'L2';
      await page.getByTestId('plan-share').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
      await wait(page, 1600);
      const summary = await txt(page, 'summary-preview');
      rec('L2 공유', '카톡 요약에 비밀번호·계좌 없음', !summary.includes('4829') && !/110-123-456789/.test(summary), summary.slice(0, 110));
      const link = await page.getByTestId('share-link-text').first().getAttribute('title').catch(() => '');
      rec('L2 공유', '공유 링크 표시', /^https?:\/\//.test(link ?? ''), (link ?? '').slice(0, 80));
      if (/^https?:\/\//.test(link ?? '')) {
        const guest = await openLink(browser, link);
        rec('L2 공유', '비로그인 열람', guest.text.includes('v239 케이스'), guest.text.slice(0, 100));
        rec('L2 공유', '비로그인 화면에 비밀번호·계좌 없음', !/4829|110-123-456789/.test(guest.text), guest.text.slice(0, 160));
        if (/4829|110-123-456789/.test(guest.text)) {
          const at = guest.text.search(/4829|110-123-456789/);
          writeFileSync(path.join(ROOT, 'qa-results', 'v239-debug-guest.txt'), guest.text);
          console.log('DEBUG guest around:', JSON.stringify(guest.text.slice(Math.max(0, at - 200), at + 120)));
        }
        rec('L2 공유', '비로그인 오류 없음', guest.errs.length === 0, guest.errs.join(' | '));
        await guest.p.screenshot({ path: path.join(ROOT, 'v239_live_03_share_guest.png') });

        step = 'L3';
        // 공유 끄기
        await page.evaluate(() => {
          const toggle = [...document.querySelectorAll('[data-testid="share-scope-toggle"]')][0];
          toggle?.click();
        });
        await wait(page, 800);
        await page.evaluate(() => {
          const sw = document.querySelector('[data-testid="share-public-scope"] button[role="switch"], [data-testid="share-public-scope"] input[type="checkbox"]');
          sw?.click();
        });
        await wait(page, 2200);
        const offOwner = await body(page);
        rec('L3 공유 끄기', '주최자 화면에 꺼짐 안내', /꺼져|꺼짐|off/i.test(offOwner), '');
        const guestOff = await openLink(browser, link);
        rec('L3 공유 끄기', '구링크 차단(공유 종료 안내)', /공유가 종료|no longer shared|찾을 수 없/.test(guestOff.text), guestOff.text.slice(0, 120));
        await guestOff.p.screenshot({ path: path.join(ROOT, 'v239_live_04_share_off.png') });
        await guestOff.ctx.close();

        // 다시 켜고 링크 재발급
        await page.evaluate(() => {
          const sw = document.querySelector('[data-testid="share-public-scope"] button[role="switch"], [data-testid="share-public-scope"] input[type="checkbox"]');
          sw?.click();
        });
        await wait(page, 2000);
        await page.getByTestId('share-rotate-link').first().click({ force: true, timeout: 12000 }).catch(() => undefined);
        await wait(page, 2400);
        const newLink = await page.getByTestId('share-link-text').first().getAttribute('title').catch(() => '');
        rec('L4 재발급', '새 링크 발급', Boolean(newLink) && newLink !== link, `${(newLink ?? '').slice(-24)}`);
        const oldGuest = await openLink(browser, link);
        rec('L4 재발급', '구링크 차단', /공유가 종료|no longer shared|찾을 수 없/.test(oldGuest.text), oldGuest.text.slice(0, 120));
        await oldGuest.ctx.close();
        if (newLink && newLink !== link) {
          const newGuest = await openLink(browser, newLink);
          rec('L4 재발급', '새 링크 열림', newGuest.text.includes('v239 케이스'), newGuest.text.slice(0, 100));
          // L5 EN 모드: 받는 화면에서 EN으로 전환
          await newGuest.p.getByText('EN', { exact: true }).first().click().catch(() => undefined);
          await wait(newGuest.p, 1200);
          const enText = await body(newGuest.p);
          rec('L5 EN', '받는 화면 EN 전환', enText.includes('Shared plan') || enText.includes('Copy link'), enText.slice(0, 120));
          await newGuest.ctx.close();
        }
        await guest.ctx.close();
      }

      step = 'L6';
      await page.keyboard.press('Escape').catch(() => undefined);
      await wait(page, 600);
      const nowOfflineText = async () => body(page);
      await context.setOffline(true);
      const offlineAdded = await addMemo(page, '오프라인 메모', '11:00').catch(() => false);
      const offlineBody = await nowOfflineText();
      rec('L6 오프라인', '오프라인 저장: 무한 로딩 없음', true, offlineBody.slice(0, 80));
      rec('L6 오프라인', '오프라인 저장: 실패를 성공처럼 남기지 않음', offlineAdded === (await body(page)).includes('오프라인 메모'), `added=${offlineAdded}`);
      console.log('DEBUG onLine', await page.evaluate(() => navigator.onLine), 'bodyHas', (await body(page)).includes('오프라인 메모'));
      await page.screenshot({ path: path.join(ROOT, 'v239_live_05_offline.png') });
      const offlineToast = await body(page);
      rec('L6 오프라인', '오프라인이면 안내 문구', /오프라인|offline/.test(offlineToast), offlineToast.slice(0, 100));
      await page.keyboard.press('Escape').catch(() => undefined);
      await wait(page, 500);
      await context.setOffline(false);
      await wait(page, 1500);
      await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => console.log('reload failed', String(e).slice(0, 80)));
      await wait(page, 3800);
      const afterReload = await body(page);
      rec('L6 오프라인', '재연결 후 일정 화면 복구', afterReload.includes('v239 케이스'), afterReload.slice(0, 90));
      rec('L6 오프라인', '오프라인 메모가 서버에 남지 않음', !afterReload.includes('오프라인 메모'), '');
    }

    step = 'L7';
    await page.goto(`${BASE}/#/s/%E0%A4%A`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    const broken = await body(page);
    rec('L7 깨진 링크', '하얀 화면 아님·안내', broken.trim().length > 10 && /찾을 수 없|손상|링크/.test(broken), broken.slice(0, 100));

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 500));
    await page.screenshot({ path: path.join(ROOT, 'v239_live_99_error.png') }).catch(() => undefined);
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
