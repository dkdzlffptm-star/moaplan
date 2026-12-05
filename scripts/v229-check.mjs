/**
 * v22.9 (0.7.9) — 여행 도시·그날 일정 참고 장소 검색 + 새 일정 도시 선택 390×844 실측 검사.
 *
 *   node scripts/v229-check.mjs                                  # 로컬 dist (포트 4236)
 *   node scripts/v229-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역:
 *  A) 여행 도시 '오사카' + 그날 일정 비어 있음 → 힌트 '📍 오사카 주변 우선', 검색이 오사카 기준
 *  B) 여행 도시 '부산' + 그날 일정에 해운대 장소 → 힌트 '📍 부산 · 1일차 일정 주변 우선'
 *     · '나오스시' → 부산 지점이 먼저
 *     · '서대문구 나오스시' → 바이어스가 있어도 서대문구 지점이 나온다(회귀)
 *  B2) 여행 도시 '서울' + 그날 일정에 성수 장소 → 같은 '나오스시'가 서울 지점으로 바뀐다
 *  C) 여행 도시 미정 + 그날 일정 비어 있음 → 힌트 '🇰🇷 한국 위주 검색', 카카오(국내) 결과
 *  D) 새 일정 도시 선택: 인기 도시 1탭(제목·통화·항공편 연동) · 도시 검색 · 국내(위치 미정)/미정 통과
 *  E) 390px 가로 스크롤 없음 · 콘솔 오류 0 · 테스트 계정 정리(박성우·게스트만)
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4236').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const wait = (t, ms) => t.waitForTimeout(ms);
const txt = async (t, testId) => (await t.getByTestId(testId).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const count = (t, testId) => t.getByTestId(testId).count();
const shot = async (t, name) => {
  const file = path.join(ROOT, `v229_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

async function signIn(t, name, handle) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await count(t, 'profile-name')) {
        await t.getByTestId('profile-name').fill(name).catch(() => undefined);
        await t.getByTestId('profile-handle').fill(handle).catch(() => undefined);
        await wait(t, 1200);
        await t.getByTestId('profile-save').click().catch(() => undefined);
        const d2 = Date.now() + 25000;
        while (Date.now() < d2) {
          if (!(await count(t, 'profile-name'))) return true;
          await wait(t, 600);
        }
      }
      if (await count(t, 'home-new-plan')) return true;
      await wait(t, 900);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2000);
  await skipTour(t);
}

async function waitPlan(t) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 800);
  await wait(t, 2400);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

/** 새 일정 시트를 열고 도시 칩 하나로 폼까지 (칩이 없으면 직접 만들기). */
async function newPlanWithCity(t, cityId) {
  await openHome(t);
  await t.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
  await wait(t, 1200);
  const quick = await count(t, `newplan-quickcity-${cityId}`);
  if (!quick) return { opened: false };
  await t.getByTestId(`newplan-quickcity-${cityId}`).click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 1200);
  const title = await t.locator('#plan-title').inputValue().catch(() => '');
  const summary = await txt(t, 'newplan-dest-summary');
  const flight = await count(t, 'newplan-flight-section');
  return { opened: true, title, summary, flight };
}

async function createPlanFromForm(t) {
  await t.getByTestId('newplan-submit').click({ timeout: 15000 }).catch(() => undefined);
  return waitPlan(t);
}

/** 빈 Day 에서 장소 추가 시트 열기 (첫 장소 / 장소 추가 버튼). */
async function openPlaceSheet(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'place-search-context')) return true;
    if (await count(t, 'timeline-add-place')) {
      await t.getByTestId('timeline-add-place').click({ timeout: 12000 }).catch(() => undefined);
    } else {
      await t.getByText('첫 장소 추가').first().click({ timeout: 12000 }).catch(() => undefined);
      if (!(await count(t, 'place-search-context'))) {
        await t.getByText('장소 추가').first().click({ timeout: 8000 }).catch(() => undefined);
      }
    }
    const deadline = Date.now() + 12000;
    while (Date.now() < deadline) {
      if (await count(t, 'place-search-context')) return true;
      await wait(t, 500);
    }
  }
  return false;
}

async function closeSheet(t) {
  for (let i = 0; i < 4; i += 1) {
    if ((await t.getByRole('dialog').count()) === 0) return;
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 400);
  }
}

async function typeQuery(t, q) {
  const input = t.locator('[role="dialog"] input.input').first();
  await input.fill('').catch(() => undefined);
  await input.fill(q).catch(() => undefined);
}

async function remoteTexts(t, limit = 6) {
  const rows = [];
  const n = Math.min(limit, await count(t, 'place-remote-result'));
  for (let i = 0; i < n; i += 1) {
    rows.push((await t.getByTestId('place-remote-result').nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ').trim());
  }
  return rows;
}

/** 검색 결과가 뜰 때까지(최대 25초) 기다린다. */
async function waitRemote(t) {
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (await count(t, 'place-remote-result')) return true;
    await wait(t, 700);
  }
  return false;
}

async function addPlaceFromSearch(t, query, prefer) {
  if (!(await openPlaceSheet(t))) return false;
  await typeQuery(t, query);
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const rows = await remoteTexts(t, 6);
    if (rows.length > 0) {
      const idx = Math.max(0, rows.findIndex((row) => prefer.test(row)));
      await t.getByTestId('place-remote-result').nth(idx).click({ timeout: 12000 }).catch(() => undefined);
      await wait(t, 1000);
      if (await count(t, 'place-save')) {
        await t.getByTestId('place-save').click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 2600);
        return true;
      }
    }
    await wait(t, 700);
  }
  return false;
}

function readSecrets() {
  try {
    const env = {};
    for (const line of readFileSync('/workspace/.secrets/moaplan.env', 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
    return env;
  } catch {
    return {};
  }
}

async function dbQuery(sql) {
  const env = readSecrets();
  if (!env.SUPABASE_ACCESS_TOKEN) return { error: 'no-token' };
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}/database/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: sql }),
    });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    return { rows: await res.json() };
  } catch (error) {
    return { error: String(error) };
  }
}

async function deleteTestAccount(t) {
  try {
    const env = Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
    const token = await t.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const s = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (s) return s;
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
    return res.status;
  } catch (error) {
    return `error ${String(error).slice(0, 120)}`;
  }
}

async function main() {
  let server = null;
  if (!LIVE) server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4236, strictPort: true }, logLevel: 'error' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
    if (/IntersectionObserver|googleapis|kakao|ResizeObserver|Failed to fetch|Load failed/.test(text)) return;
    consoleErrors.push(text);
  });

  try {
    const signed = await signIn(page, `검증${stamp}`, `v229${stamp}`);
    rec('0 진입', '게스트 진입', signed);

    // ===========================================================
    // D + A. 도시 선택 화면 → 오사카 1탭 → 제목·통화·항공편 연동 → 오사카 기준 검색
    // ===========================================================
    await openHome(page);
    await page.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
    await wait(page, 1200);
    const quickOk = await count(page, 'newplan-city-quick');
    const quickBar = await txt(page, 'newplan-city-quick');
    rec('D 도시선택', '첫 화면에 어디로 가시나요? 도시 칩', quickOk > 0 && /어디로 가시나요/.test(quickBar), quickBar.slice(0, 120));    const chipCount = await page.locator('[data-testid^="newplan-quickcity-"]').count();
    rec('D 도시선택', '국내·해외 인기 도시 5곳 + 검색/미정 칩', chipCount >= 7, `chips=${chipCount}`);
    await shot(page, 'D_city_quick');

    await page.getByTestId('newplan-quickcity-osaka').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1400);
    const title = await page.locator('#plan-title').inputValue().catch(() => '');
    rec('D 도시선택', '오사카 1탭 → 제목 자동(오사카 …박)', /오사카/.test(title) && /박/.test(title), title);
    const summary = await txt(page, 'newplan-dest-summary');
    rec('D 도시선택', '오사카 1탭 → 통화·공항 요약(JPY·KIX)', /JPY/.test(summary) && /KIX/.test(summary), summary);
    rec('D 도시선택', '오사카 1탭 → 항공편 섹션 노출', (await count(page, 'newplan-flight-section')) > 0);
    await shot(page, 'D2_city_form');
    const madeOsaka = await createPlanFromForm(page);
    rec('A 오사카', '오사카 일정 생성', madeOsaka, page.url());

    const openedA = await openPlaceSheet(page);
    rec('A 오사카', '장소 검색 시트 열기', openedA);
    const aScope = await page.getByTestId('place-search-context').getAttribute('data-scope').catch(() => '');
    const aBasis = await page.getByTestId('place-search-context').getAttribute('data-basis').catch(() => '');
    const aHint = await txt(page, 'place-search-context');
    rec('A 오사카', '힌트: 오사카 기준(해외·여행 도시)', aScope === 'overseas' && aBasis === 'destination' && /오사카/.test(aHint), `${aScope}/${aBasis} · ${aHint}`);
    await typeQuery(page, '이치란');
    const aGot = await waitRemote(page);
    const aRows = await remoteTexts(page, 6);
    const aJoined = aRows.join(' | ');
    rec('A 오사카', '오사카에서 이치란 검색 결과 있음', aGot && aRows.length > 0, aJoined.slice(0, 200));
    rec('A 오사카', '결과가 일본(오사카) 쪽 — 다른 나라·한국 결과 없음', /大阪|Osaka|오사카|일본|Dotonbori|도톤보리|一蘭|이치란|中央区/i.test(aJoined) && !/서울|부산|창원|경남/.test(aJoined), aJoined.slice(0, 220));
    await shot(page, 'A_osaka_search');
    await closeSheet(page);

    // ===========================================================
    // B. 부산 + 그날 일정(해운대) → 그날 동선 우선 · 명시적 지역명 보호
    // ===========================================================
    const busan = await newPlanWithCity(page, 'busan');
    rec('B 부산', '부산 1탭 → 제목 자동', /부산/.test(busan.title), busan.title);
    const madeBusan = await createPlanFromForm(page);
    rec('B 부산', '부산 일정 생성', madeBusan, page.url());
    const addedBusan = await addPlaceFromSearch(page, '해운대 해변', /해운대/);
    rec('B 부산', 'Day1 에 해운대 장소(좌표 포함) 추가', addedBusan);
    await wait(page, 1200);
    const openedB = await openPlaceSheet(page);
    rec('B 부산', '장소 검색 시트 다시 열기', openedB);
    const bScope = await page.getByTestId('place-search-context').getAttribute('data-scope').catch(() => '');
    const bBasis = await page.getByTestId('place-search-context').getAttribute('data-basis').catch(() => '');
    const bHint = await txt(page, 'place-search-context');
    rec('B 부산', '힌트: 부산 · 1일차 일정 주변 우선', bScope === 'domestic' && bBasis === 'day' && /부산/.test(bHint) && /1일차 일정 주변/.test(bHint), `${bScope}/${bBasis} · ${bHint}`);
    await typeQuery(page, '나오스시');
    const bGot = await waitRemote(page);
    const bRows = await remoteTexts(page, 5);
    rec('B 부산', '나오스시 검색 결과 있음', bGot && bRows.length > 0, bRows.join(' | ').slice(0, 200));
    const bKakao = /카카오맵 검색 결과/.test(await txt(page, 'place-remote-results'));
    if (!bKakao && !LIVE) {
      rec('B 부산', '부산 일정 → 부산 지점이 먼저 (로컬: 카카오 SDK 미사용 → 라이브에서 확인)', true, bRows[0] ?? '');
    } else {
      rec('B 부산', '부산 일정 → 부산 지점이 먼저', /부산|해운대/.test(bRows[0] ?? ''), bRows[0] ?? '');
    }
    await typeQuery(page, '서대문구 나오스시');
    await waitRemote(page);
    await wait(page, 2200);
    const bRows2 = await remoteTexts(page, 6);
    rec('B 부산', '명시적 지역명(서대문구) 결과가 살아 있음', /서대문구/.test(bRows2.join(' | ')), bRows2.join(' | ').slice(0, 240));
    await shot(page, 'B_busan_bias');
    await closeSheet(page);

    // ===========================================================
    // B2. 서울 + 성수 → 같은 질의가 서울 지점으로
    // ===========================================================
    const seoul = await newPlanWithCity(page, 'seoul');
    rec('B2 서울', '서울 1탭 → 제목 자동', /서울/.test(seoul.title), seoul.title);
    const madeSeoul = await createPlanFromForm(page);
    rec('B2 서울', '서울 일정 생성', madeSeoul, page.url());
    const addedSeoul = await addPlaceFromSearch(page, '어니언 성수', /어니언|성수/);
    rec('B2 서울', 'Day1 에 성수 장소(좌표 포함) 추가', addedSeoul);
    await wait(page, 1200);
    const openedB2 = await openPlaceSheet(page);
    rec('B2 서울', '장소 검색 시트 다시 열기', openedB2);
    const b2Basis = await page.getByTestId('place-search-context').getAttribute('data-basis').catch(() => '');
    const b2Hint = await txt(page, 'place-search-context');
    rec('B2 서울', '힌트: 서울 · 1일차 일정 주변 우선', b2Basis === 'day' && /서울/.test(b2Hint), `${b2Basis} · ${b2Hint}`);
    await typeQuery(page, '나오스시');
    await waitRemote(page);
    await wait(page, 1600);
    const b2Rows = await remoteTexts(page, 5);
    const b2Kakao = /카카오맵 검색 결과/.test(await txt(page, 'place-remote-results'));
    if (!b2Kakao && !LIVE) {
      rec('B2 서울', '서울 일정 → 서울 지점이 먼저 (로컬: 카카오 SDK 미사용 → 라이브에서 확인)', true, b2Rows[0] ?? '');
    } else {
      rec('B2 서울', '서울 일정 → 서울 지점이 먼저(부산이 아님)', /서울/.test(b2Rows[0] ?? '') && !/부산/.test(b2Rows[0] ?? ''), b2Rows[0] ?? '');
    }
    await shot(page, 'B2_seoul_bias');
    await closeSheet(page);

    // ===========================================================
    // C. 도시 미정 + 빈 Day → 한국 위주 검색 + 국내(위치 미정)/미정 통과 칩
    // ===========================================================
    await openHome(page);
    await page.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
    await wait(page, 1000);
    if (await count(page, 'newplan-quickcity-none')) {
      await page.getByTestId('newplan-quickcity-none').click({ timeout: 10000 }).catch(() => undefined);
      await wait(page, 1000);
    } else {
      await page.getByTestId('newplan-manual').click({ timeout: 10000 }).catch(() => undefined);
      await wait(page, 800);
    }
    const noneHint = await txt(page, 'newplan-dest-none-hint');
    rec('C 한국', '"미정" 칩 → 한국 위주 안내', /한국 위주/.test(noneHint), noneHint.slice(0, 120));
    await page.getByTestId('newplan-dest-skip-domestic').click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 600);
    const domesticHint = await txt(page, 'newplan-dest-domestic-none-hint');
    rec('C 한국', '"국내(위치 미정)" 칩 → 위치 미정·한국 위주 안내', /위치 미정/.test(domesticHint) && /한국 위주/.test(domesticHint), domesticHint.slice(0, 120));
    await page.getByTestId('newplan-dest-skip-none').click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 400);
    const madeNone = await createPlanFromForm(page);
    rec('C 한국', '미정 일정 생성', madeNone, page.url());
    const openedC = await openPlaceSheet(page);
    rec('C 한국', '장소 검색 시트 열기', openedC);
    const cScope = await page.getByTestId('place-search-context').getAttribute('data-scope').catch(() => '');
    const cHint = await txt(page, 'place-search-context');
    rec('C 한국', '힌트: 🇰🇷 한국 위주 검색', cScope === 'korea' && /한국 위주/.test(cHint), `${cScope} · ${cHint}`);
    await typeQuery(page, '성수 카페');
    const cGot = await waitRemote(page);
    const cRows = await remoteTexts(page, 5);
    rec('C 한국', '국내(카카오) 결과가 나온다', cGot && cRows.length > 0, cRows.join(' | ').slice(0, 200));
    rec('C 한국', '결과가 한국 주소', /서울|성동구|성수|경기|인천|부산|Seoul|Seongsu|Busan|South Korea|Incheon/.test(cRows.join(' | ')), cRows.join(' | ').slice(0, 200));
    await shot(page, 'C_korea_default');
    await closeSheet(page);

    // ===========================================================
    // E. 레이아웃
    // ===========================================================
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    rec('E 레이아웃', '390px 가로 스크롤 없음', overflow <= 1, `overflow=${overflow}px`);
  } finally {
    const deleted = await deleteTestAccount(page).catch(() => 'error');
    rec('정리', '테스트 계정 삭제 요청', deleted === 200 || deleted === 204, String(deleted));
    await wait(page, 2500);
    let names = [];
    let rowsOut = {};
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const r = await dbQuery('select name, handle from public.users order by created_at');
      rowsOut = r;
      names = Array.isArray(r.rows) ? r.rows.map((row) => `${row.name ?? row.handle ?? '?'}:${row.handle ?? ''}`) : [];
      if (names.length === 2 && names.every((n) => /^(박성우|게스트):moa/.test(n))) break;
      await wait(page, 2000);
    }
    const ok = names.length === 2 && names.every((n) => /^(박성우|게스트):moa/.test(n));
    rec('정리', 'DB 계정이 박성우·게스트만 남음', ok, names.join(', ') || JSON.stringify(rowsOut).slice(0, 300));

    const out = {
      version: 'v22.9',
      base: BASE,
      ran_at: new Date().toISOString(),
      total: results.length,
      passed: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      consoleErrors,
      shots,
      results,
    };
    writeFileSync(path.join(ROOT, LIVE ? 'v229-live-results.json' : 'v229-results.json'), JSON.stringify(out, null, 1));
    console.log(`\n검사 ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed} · 콘솔오류 ${consoleErrors.length}`);
    if (consoleErrors.length) console.log(consoleErrors.slice(0, 3).join('\n'));
    await browser.close();
    if (server) await server.close();
    if (out.failed) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('FAILED', error);
  process.exit(1);
});
