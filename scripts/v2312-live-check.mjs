/**
 * v23.12 라이브 검증 (실서버 Supabase, 게스트 1개만 생성해 삭제).
 *
 *   node scripts/v2312-live-check.mjs
 *
 *   L0 접속·게스트 로그인·버전(0.8.12 · v23.12)·서비스워커
 *   L1 EN 모드 실서버 플랜 B(plan-b) — 2회 호출, 응답에 한글이 섞이지 않는지
 *   L2 EN 탐색(Explore) 화면 — 코스가 없어도 화면 문구는 영문
 *   L3 EN 홈·일정 화면 스모크(한글 UI 문구 없음)
 *   L9 게스트 계정 삭제(204) · DB 보호 계정만 남는지
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2312-live.json');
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
const hangulBits = (text) => (text.match(/[\u3131-\u318E\uAC00-\uD7A3][^\n]{0,24}/g) ?? []).slice(0, 4).join(' | ');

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
      await wait(page, 500);
      continue;
    }
    const skip = page.getByRole('button', { name: /Skip|건너뛰기/ }).first();
    if (await skip.count()) {
      await skip.click({ force: true }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    return;
  }
}

async function main() {
  const before = await dbQuery('select count(*)::int as count from auth.users');
  const beforeCount = before.rows?.[0]?.count ?? null;
  const env = readEnv();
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
    if (/Failed to load resource|net::ERR|favicon|manifest|Clipboard|maps\.googleapis|RefererNotAllowed|Google Maps JavaScript API|Maps Demo Key limit|open-meteo|er-api|photon|tile|functions\/v1/i.test(text)) return;
    consoleErrors.push(`[${step}] ${text}`);
  });
  page.on('pageerror', (err) => pageErrors.push(`[${step}] ${String(err.stack ?? err).slice(0, 240)}`));
  page.on('dialog', (dialog) => dialog.accept().catch(() => undefined));

  try {
    step = 'L0';
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3400);
    const first = await body(page);
    rec('L0 접속', '라이브 접속(EN 기본)', /MoaPlan/.test(first) && /Try it without signing in|로그인 없이/.test(first), first.slice(0, 90));
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const homeDeadline = Date.now() + 45000;
    while (Date.now() < homeDeadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    await wait(page, 700);
    await skipOverlays(page);
    rec('L0 접속', '게스트 로그인·홈 도착', (await count(page, 'home-new-plan')) > 0, '');

    const sw = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker?.getRegistration();
      const keys = await caches.keys().catch(() => []);
      return { active: Boolean(reg?.active), keys };
    });
    rec('L0 버전', '서비스워커 활성', sw.active, JSON.stringify(sw.keys));
    rec('L0 버전', 'SW 캐시 v23.12', (sw.keys ?? []).some((k) => String(k).includes('v23.12')), JSON.stringify(sw.keys));

    await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2800);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((el) => (el.textContent ?? '').includes('Advanced') || (el.textContent ?? '').includes('고급'));
      button?.click();
    });
    await wait(page, 700);
    const meBody = await body(page);
    rec('L0 버전', '버전 0.8.12 / v23.12 표시', meBody.includes('0.8.12') && meBody.includes('v23.12'), (meBody.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [''])[0]);
    const guestName = (meBody.match(/Guest\d{4}/) ?? [''])[0];
    rec('L0 버전', '게스트 기본 이름 Guest####', /^Guest\d{4}$/.test(guestName), guestName || meBody.slice(0, 100));
    await page.screenshot({ path: path.join(ROOT, 'v2312_live_01_me_version.png') });

    /* L1 실서버 플랜 B — EN 응답 2회 */
    step = 'L1';
    for (let i = 1; i <= 2; i += 1) {
      const result = await page.evaluate(async ({ url, key, place }) => {
        try {
          const res = await fetch(`${url}/functions/v1/plan-b`, {
            method: 'POST',
            headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ destination: '일본 오사카', placeName: place, reason: 'rain', lang: 'en' }),
          });
          return { status: res.status, data: await res.json() };
        } catch (error) {
          return { status: 0, error: String(error) };
        }
      }, { url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_ANON_KEY, place: i === 1 ? '도톤보리 글리코상' : '오사카성' });
      const text = JSON.stringify(result.data ?? {});
      const options = result.data?.options ?? [];
      rec('L1 플랜 B(EN)', `호출 ${i} — 200 응답`, result.status === 200 && options.length === 3, `${result.status} ${text.slice(0, 180)}`);
      rec('L1 플랜 B(EN)', `호출 ${i} — 대체안이 영문(한글 없음)`, options.length > 0 && !HANGUL.test(text), hangulBits(text));
      await wait(page, 2500);
    }

    /* L2 탐색 화면 — 라이브에는 공개 코스가 없을 수 있다. 화면 문구가 영문인지만 본다. */
    step = 'L2';
    await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3000);
    await skipOverlays(page);
    const exploreBody = await body(page);
    rec('L2 탐색(EN)', '탐색 화면이 열림', /Copy a public course|public course/i.test(exploreBody), exploreBody.slice(0, 90));
    // 내장 코스 카드 — 제목·지역·태그·장소명이 영문인지(작성자 닉네임은 한국어일 수 있다).
    rec('L2 탐색(EN)', '카드 제목이 영문', /Busan Haeundae|Osaka 2-day food crawl|Jeju west/.test(exploreBody), hangulBits(exploreBody));
    rec('L2 탐색(EN)', '카드 장소명이 영문', /Haeundae Blue Line Park|Kuromon Market food tour|Truffle pasta/.test(exploreBody), '');
    rec('L2 탐색(EN)', '화면 조작 문구 영문', /Search title, area, tag or place|Length & budget|Copy to my plans/.test(exploreBody), '');
    await page.screenshot({ path: path.join(ROOT, 'v2312_live_02_explore_en.png') });

    /* L3 홈 스모크 */
    step = 'L3';
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2400);
    await skipOverlays(page);
    const homeBody = await body(page);
    rec('L3 홈(EN)', '홈이 열리고 새 일정 버튼', (await count(page, 'home-new-plan')) > 0, homeBody.slice(0, 80));
    // 시작 일정(서버가 만들어 주는 샘플)의 제목·장소는 아직 한국어 — 화면 조작 문구만 본다.
    rec('L3 홈(EN)', '홈 조작 문구 영문', /What shall we gather today|Upcoming|New plan/.test(homeBody), hangulBits(homeBody));
    await page.screenshot({ path: path.join(ROOT, 'v2312_live_03_home_en.png') });

    const realErrors = pageErrors.filter((t) => !/IntersectionObserver/.test(t));
    rec('errors', '치명적 페이지 오류 없음', realErrors.length === 0, realErrors.join(' | ').slice(0, 300));
    rec('errors', '예상 밖 콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 300));

    /* L9 게스트 계정 정리 */
    step = 'L9';
    const del = await deleteGuestAccount(page);
    rec('L9 정리', '게스트 계정 삭제 204', del === '204', del);
    await wait(page, 1500);
    const after = await dbQuery("select count(*)::int as count, string_agg(coalesce(raw_user_meta_data->>'name', email, '?'), ', ') as names from auth.users");
    const afterCount = after.rows?.[0]?.count ?? null;
    rec('L9 정리', 'DB 에 보호 계정 2개만 남음', afterCount === 2, `${beforeCount}→${afterCount} · ${after.rows?.[0]?.names ?? after.error ?? ''}`);
  } catch (error) {
    rec('run', '라이브 검증 예외', false, String(error).slice(0, 500));
    console.error(error);
  } finally {
    await browser.close();
  }

  const out = {
    version: 'v23.12',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    pageErrors,
    results,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 1));
  console.log(`\nLIVE ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
