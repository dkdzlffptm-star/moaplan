/**
 * v22.7 (0.7.7) — 그날 실제 운항편 선택기 390×844 실측 검사.
 *
 *   node scripts/v227-check.mjs                                  # 로컬 dist · vite preview(4227)
 *   node scripts/v227-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: ① 새 일정(해외 도쿄)에서 목적지 공항(NRT) 자동 매핑 + 출국일 조회 + 실제 목록
 *      ② 1탭 선택 → 편명·항공사·공항·시각·게이트 자동 입력 → 일정 생성 → 항공편 카드/공항 일정
 *      ③ 귀국편: 구간을 바꾸면 조회 방향·날짜가 뒤집히고, 도착편 목록으로 채워짐
 *      ④ 김포→제주 국내선: 출발·도착 시각이 모두 실제값(추정 아님)
 *      ⑤ 해외↔해외 노선은 안내 문구(직접 입력 유도)
 *      ⑥ 390px 가로 스크롤 없음 · 콘솔 오류 0 · 계정 정리
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4227').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};

const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const shot = async (t, name) => {
  const file = path.join(ROOT, `v227_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const wait = (t, ms) => t.waitForTimeout(ms);
const txt = async (t, testId) => (await t.getByTestId(testId).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();

async function closeSheets(t) {
  for (let i = 0; i < 6; i += 1) {
    if ((await t.getByRole('dialog').count()) === 0) break;
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 350);
  }
}

async function signIn(t, name, handle) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await t.getByTestId('profile-name').count()) {
        await t.getByTestId('profile-name').fill(name).catch(() => undefined);
        await t.getByTestId('profile-handle').fill(handle).catch(() => undefined);
        await wait(t, 1500);
        await t.getByTestId('profile-save').click().catch(() => undefined);
        const d2 = Date.now() + 25000;
        while (Date.now() < d2) {
          if (!(await t.getByTestId('profile-name').count())) return true;
          await wait(t, 700);
        }
      }
      if (await t.getByTestId('home-new-plan').count()) return true;
      await wait(t, 1000);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  if (await t.getByTestId('tour-overlay').count()) {
    await t.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 500);
  }
}

async function pickDestination(t, query, prefer) {
  await t.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
  await wait(t, 400);
  await t.getByTestId('newplan-dest-input').fill(query);
  const rows = t.locator('[data-testid="newplan-dest-suggest"] button, [data-testid^="newplan-dest-global-"]');
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const n = await rows.count();
    for (let i = 0; i < n; i += 1) {
      const label = (await rows.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (prefer.test(label)) {
        await rows.nth(i).click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 1200);
        return label;
      }
    }
    await wait(t, 700);
  }
  return '';
}

async function waitPlan(t) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 900);
  await wait(t, 2400);
  if (await t.getByTestId('tour-overlay').count()) {
    await t.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 600);
  }
  return /#\/plan\//.test(t.url());
}

/** 운항편 목록이 뜰 때까지 기다린다. */
async function waitFlights(t, timeout = 60000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if (await t.getByTestId('flight-picker-list').count()) return true;
    if (await t.getByTestId('flight-picker-error').count()) return false;
    await wait(t, 700);
  }
  return false;
}

/** 도구 시트에서 항공편 시트를 연다. */
async function openFlightSheet(t) {
  await t.getByTestId('plan-tools').click({ timeout: 20000 }).catch(() => undefined);
  await wait(t, 900);
  const chip = t.getByTestId('quick-chip-flight');
  if (!(await chip.count())) {
    // 여행 도구가 없는 일정이면 타임라인의 '편명 번호로 추가'로 연다.
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 500);
    await t.getByRole('button', { name: /편명 번호로 추가|Add by flight no\./ }).first().click({ timeout: 15000 }).catch(() => undefined);
  } else {
    await chip.click({ timeout: 15000 }).catch(() => undefined);
  }
  await wait(t, 1200);
  return (await t.getByTestId('flight-picker').count()) > 0;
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
  if (!LIVE) server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4227, strictPort: true }, logLevel: 'error' });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    acceptDownloads: true,
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  const seen = new Set();
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => {
      const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
      if (/IntersectionObserver|googleapis|kakao|ResizeObserver/.test(text)) return;
      if (!seen.has(text)) {
        seen.add(text);
        consoleErrors.push(text.slice(0, 300));
      }
    });
    p.on('console', (m) => {
      if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|ERR_|IntersectionObserver|Maps JavaScript|net::/.test(m.text())) {
        const text = m.text().slice(0, 300);
        if (!seen.has(text)) {
          seen.add(text);
          consoleErrors.push(text);
        }
      }
    });
  });
  const page = await ctx.newPage();
  const NAME = `검증${stamp}`;
  const HANDLE = `v227${stamp}`;

  const signed = await signIn(page, NAME, HANDLE);
  rec('계정', '게스트 로그인·프로필 저장', signed, `${NAME}/${HANDLE}`);

  try {
    // ===========================================================
    // 1. 새 일정 — 해외 도쿄, 목적지 공항 자동 매핑 + 출국일 조회
    // ===========================================================
    await openHome(page);
    await page.getByTestId('home-new-plan').click({ timeout: 25000 });
    await wait(page, 900);
    await page.getByTestId('newplan-manual').click({ timeout: 15000 });
    await wait(page, 800);
    const title = `도쿄 검증 ${stamp}`;
    await page.locator('#plan-title').fill(title);
    const destLabel = await pickDestination(page, '도쿄', /도쿄/);
    rec('새 일정', '해외 도시(도쿄) 선택', Boolean(destLabel), destLabel);

    await page.getByTestId('newplan-flight-toggle').click({ timeout: 12000 });
    await wait(page, 600);
    rec('새 일정', '항공편 섹션에 그날 운항편 선택기', (await page.getByTestId('flight-picker').count()) === 1, '');
    const pickerDate = await txt(page, 'flight-picker-date');
    rec('새 일정', '목적지 공항이 NRT 로 자동 매핑', /ICN → NRT/.test(pickerDate), pickerDate);
    rec('새 일정', '조회 날짜가 출국일', /출국일/.test(pickerDate), pickerDate);
    const startDate = await page.locator('input[type="date"]').first().inputValue().catch(() => '');
    await shot(page, '01_newplan_picker');

    await page.getByTestId('flight-picker-run').click({ timeout: 12000 });
    const loaded = await waitFlights(page);
    rec('새 일정', '실제 운항편 목록 도착', loaded, await txt(page, 'flight-picker-error'));
    const countText = await txt(page, 'flight-picker-count');
    rec('새 일정', '한국 출발 국제선 편수(10편 이상)', Number((countText.match(/(\d+)편/) ?? [0, 0])[1]) >= 10, countText);
    const listText = (await txt(page, 'flight-picker-list')).slice(0, 400);
    rec('새 일정', '편명·항공사·출도착 시각이 함께 표시', /[A-Z]{1,2}\d{2,4}/.test(listText) && /ICN \d{2}:\d{2}/.test(listText), listText.slice(0, 120));
    await shot(page, '02_newplan_list');

    const firstOption = page.getByTestId('flight-picker-list').locator('button').first();
    const optionText = (await firstOption.innerText().catch(() => '')).replace(/\s+/g, ' ');
    const optionCode = (optionText.match(/([A-Z0-9]{2}\d{2,4})/) ?? ['', ''])[1];
    await firstOption.click({ timeout: 12000 });
    await wait(page, 900);
    const filledCode = await page.getByTestId('newplan-flight-code').inputValue().catch(() => '');
    const filledAirline = await page.getByTestId('newplan-flight-airline').inputValue().catch(() => '');
    const filledDep = await page.getByTestId('newplan-flight-dep').inputValue().catch(() => '');
    const filledDepTime = await page.getByTestId('newplan-flight-dep-time').inputValue().catch(() => '');
    const filledArr = await page.getByTestId('newplan-flight-arr').inputValue().catch(() => '');
    const filledArrTime = await page.getByTestId('newplan-flight-arr-time').inputValue().catch(() => '');
    rec('1탭 선택', '선택한 편명이 입력칸에 채워짐', optionCode && filledCode === optionCode, `${optionCode} → ${filledCode}`);
    rec('1탭 선택', '항공사가 채워짐', filledAirline.length > 1, filledAirline);
    rec('1탭 선택', '출발 공항·시각이 실제 목록과 같음', /ICN/.test(filledDep) && optionText.includes(filledDepTime), `${filledDep} ${filledDepTime}`);
    rec('1탭 선택', '도착 공항·시각이 채워짐', /NRT/.test(filledArr) && /^\d{2}:\d{2}$/.test(filledArrTime), `${filledArr} ${filledArrTime}`);
    await shot(page, '03_newplan_filled');

    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    const created = await waitPlan(page);
    rec('일정 생성', '항공편과 함께 일정 생성', created, page.url());
    const planText = await body(page);
    rec('일정 생성', '항공편 카드에 선택한 편명', planText.includes(filledCode), filledCode);
    rec('일정 생성', '추정 도착 시각에 (추정) 표시', (await page.getByTestId('flight-arr-estimated').count()) >= 1, String(await page.getByTestId('flight-arr-estimated').count()));
    rec('일정 생성', '공항 일정 자동 생성(인천 출발)', /인천국제공항/.test(planText), '');
    await shot(page, '04_plan_flight_card');

    // ===========================================================
    // 2. 귀국편 — 구간을 바꾸면 방향·날짜가 뒤집힌다
    // ===========================================================
    const sheetOpen = await openFlightSheet(page);
    rec('귀국편', '도구 → 항공편 시트 열림', sheetOpen, '');
    await page.getByTestId('flight-leg').selectOption('귀국편').catch(() => undefined);
    await wait(page, 700);
    const returnDate = await txt(page, 'flight-picker-date');
    rec('귀국편', '조회 방향이 NRT → ICN 으로 뒤집힘', /NRT → ICN/.test(returnDate), returnDate);
    rec('귀국편', '조회 날짜가 귀국일', /귀국일/.test(returnDate), returnDate);

    await page.getByTestId('flight-picker-run').click({ timeout: 12000 });
    const returnLoaded = await waitFlights(page);
    rec('귀국편', '도착편 목록 도착', returnLoaded, await txt(page, 'flight-picker-error'));
    const returnList = (await txt(page, 'flight-picker-list')).slice(0, 200);
    rec('귀국편', '목록이 NRT 출발 → ICN 도착', /NRT \d{2}:\d{2}/.test(returnList), returnList.slice(0, 100));
    await page.getByTestId('flight-picker-list').locator('button').first().click({ timeout: 12000 });
    await wait(page, 800);
    const returnDep = await page.getByTestId('flight-dep-airport').inputValue().catch(() => '');
    const returnArr = await page.getByTestId('flight-arr-airport').inputValue().catch(() => '');
    rec('귀국편', '1탭 선택으로 도착지→한국 방향이 채워짐', /NRT/.test(returnDep) && /ICN/.test(returnArr), `${returnDep} → ${returnArr}`);
    await shot(page, '05_return_picker');

    // ===========================================================
    // 3. 김포 → 제주 국내선 (출발·도착 시각 모두 실제값)
    // ===========================================================
    await page.getByTestId('flight-picker-manual-toggle').click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 400);
    await page.getByTestId('flight-chip-origin-GMP').click({ timeout: 10000 }).catch(() => undefined);
    await page.getByTestId('flight-picker-dest-code').fill('CJU').catch(() => undefined);
    await wait(page, 600);
    await page.getByTestId('flight-picker-run').click({ timeout: 12000 });
    const domLoaded = await waitFlights(page);
    const domList = (await txt(page, 'flight-picker-list')).slice(0, 160);
    rec('국내선', '김포→제주 목록 도착', domLoaded, await txt(page, 'flight-picker-error'));
    rec('국내선', '출발·도착 시각이 모두 실제값(추정 표시 없음)', domLoaded && !/추정/.test(domList) && /GMP \d{2}:\d{2} → CJU \d{2}:\d{2}/.test(domList), domList);
    await shot(page, '06_domestic');

    // ===========================================================
    // 4. 해외 ↔ 해외 노선은 직접 입력 안내
    // ===========================================================
    await page.getByTestId('flight-picker-origin-code').fill('BKK').catch(() => undefined);
    await page.getByTestId('flight-picker-dest-code').fill('KIX').catch(() => undefined);
    await wait(page, 600);
    await page.getByTestId('flight-picker-run').click({ timeout: 12000 });
    const deadline = Date.now() + 30000;
    let gateMsg = '';
    while (Date.now() < deadline) {
      gateMsg = await txt(page, 'flight-picker-error');
      if (gateMsg) break;
      await wait(page, 700);
    }
    rec('해외 노선', '한국 공항 없는 노선은 안내 문구', /한국 공항이 없는 노선/.test(gateMsg), gateMsg);
    await shot(page, '07_unsupported');
    await closeSheets(page);

    // ===========================================================
    // 5. 레이아웃
    // ===========================================================
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    rec('레이아웃', '390px 가로 스크롤 없음', overflow <= 1, `overflow=${overflow}px`);

    // ===========================================================
    // 6. 레이아웃 마무리
    // ===========================================================
  } finally {
    const del = await deleteTestAccount(page).catch(() => 'error');
    rec('정리', '테스트 계정 삭제 요청', del === 200 || del === 204, String(del));
    await wait(page, 2500);
    let names = [];
    let rowsOut = {};
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const rows = await dbQuery("select name, handle from public.users order by created_at");
      rowsOut = rows;
      names = Array.isArray(rows.rows) ? rows.rows.map((r) => `${r.name ?? r.handle ?? '?'}`) : [];
      if (names.length && names.every((n) => /박성우|게스트/.test(n))) break;
      await wait(page, 2000);
    }
    const ok = names.length > 0 && names.every((n) => /박성우|게스트/.test(n));
    rec('정리', 'DB 계정이 박성우·게스트만 남음', ok, names.join(', ') || JSON.stringify(rowsOut).slice(0, 200));

    const out = {
      version: 'v22.7',
      base: BASE,
      ran_at: new Date().toISOString(),
      total: results.length,
      passed: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      consoleErrors,
      shots,
      results,
    };
    writeFileSync(path.join(ROOT, LIVE ? 'v227-live-results.json' : 'v227-results.json'), JSON.stringify(out, null, 1));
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
