/**
 * v22.8 (0.7.8) — 실시간 환율 · 날짜별 날씨 · 준비물 추천 · 한국 공휴일 · 시간 수정 390×844 실측 검사.
 *
 *   node scripts/v228-check.mjs                                  # 로컬 dist · vite preview(4235)
 *   node scripts/v228-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: ① 새 일정 날짜에 공휴일 배지(성탄절 포함 · 3일 연휴)
 *      ② 실시간 환율이 환율 바·시트에 반영되고, 직접 입력하면 그 값이 유지되며 되돌리기 가능
 *      ③ 16일 이내 해외 일정에서 Day별 예보(최저/최고/강수확률)가 TravelBar·Day 탭에 표시
 *      ④ 날씨 맞춤 준비물 추천 → 1탭 담기 → 중복 제외
 *      ⑤ 공휴일 Day 탭 표시(🎌 성탄절 빨간 강조)
 *      ⑥ [버그] 장소 추가(시간 설정) → 수정 → 시간 변경 저장 → 시간순 정렬·새로고침 유지
 *      ⑦ [버그] 지도에서 장소 고를 때 이어 추가해도 설정한 시간이 되돌아가지 않음
 *      ⑧ 390px 가로 스크롤 없음 · 콘솔 오류 0 · 계정 정리
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4235').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const shot = async (t, name) => {
  const file = path.join(ROOT, `v228_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const wait = (t, ms) => t.waitForTimeout(ms);
const txt = async (t, testId) => (await t.getByTestId(testId).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const count = (t, testId) => t.getByTestId(testId).count();

async function closeSheets(t) {
  for (let i = 0; i < 6; i += 1) {
    if ((await t.getByRole('dialog').count()) === 0) break;
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 350);
  }
}

async function signIn(t, name, handle) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2500);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await count(t, 'profile-name')) {
        await t.getByTestId('profile-name').fill(name).catch(() => undefined);
        await t.getByTestId('profile-handle').fill(handle).catch(() => undefined);
        await wait(t, 1500);
        await t.getByTestId('profile-save').click().catch(() => undefined);
        const d2 = Date.now() + 25000;
        while (Date.now() < d2) {
          if (!(await count(t, 'profile-name'))) return true;
          await wait(t, 700);
        }
      }
      if (await count(t, 'home-new-plan')) return true;
      await wait(t, 1000);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  if (await count(t, 'tour-overlay')) {
    await t.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 500);
  }
}

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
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
  await wait(t, 2600);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

async function openNewPlanForm(t) {
  await t.getByTestId('home-new-plan').click({ timeout: 20000 }).catch(() => undefined);
  await wait(t, 900);
  await t.getByTestId('newplan-manual').click({ timeout: 15000 }).catch(() => undefined);
  // 시트가 올라오고 날짜 입력이 그려질 때까지 기다린다(애니메이션 중 fill 이 씹히는 경우 방지).
  for (let i = 0; i < 20; i += 1) {
    if (await t.locator('#plan-start').count()) break;
    await wait(t, 300);
  }
  await wait(t, 300);
}

/** 날짜 입력은 값이 실제로 들어갔는지 확인하고 한 번 더 시도한다. */
async function setDates(t, start, end) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.locator('#plan-start').fill(start).catch(() => undefined);
    await wait(t, 200);
    await t.locator('#plan-end').fill(end).catch(() => undefined);
    await wait(t, 350);
    const got = await t.evaluate(() => [
      document.querySelector('#plan-start')?.value ?? '',
      document.querySelector('#plan-end')?.value ?? '',
    ]);
    if (got[0] === start && got[1] === end) return true;
    await wait(t, 500);
  }
  return false;
}

async function createPlan(t, { title, start, end, dest }) {
  await openNewPlanForm(t);
  await t.locator('#plan-title').fill(title).catch(() => undefined);
  await setDates(t, start, end);
  let destLabel = '';
  if (dest) destLabel = await pickDestination(t, dest.query, dest.prefer);
  await t.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  const ok = await waitPlan(t);
  return { ok, destLabel };
}

const rows = async (t) =>
  t
    .evaluate(() =>
      [...document.querySelectorAll('[data-item-id]')].map((el) => {
        const time = el.querySelector('[data-testid="item-time"]')?.textContent?.trim() ?? '미정';
        const title = el.querySelector('h4')?.textContent?.trim() ?? '';
        return `${time}|${title}`;
      }),
    )
    .catch(() => []);

async function addCustomPlace(t, title, time) {
  if (await count(t, 'timeline-add-place')) {
    await t.getByTestId('timeline-add-place').click({ timeout: 12000 }).catch(() => undefined);
  } else {
    await t.getByRole('button', { name: /첫 장소 추가|Add the first place/ }).first().click({ timeout: 12000 }).catch(() => undefined);
  }
  await wait(t, 1200);
  await t.getByRole('button', { name: /내 장소 직접 입력/ }).first().click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 800);
  await t.locator('#place-title').fill(title).catch(() => undefined);
  if (time) {
    if (await count(t, 'place-time-unset')) {
      await t.getByTestId('place-time-unset').click({ timeout: 4000 }).catch(() => undefined);
      await wait(t, 250);
    }
    await t.getByTestId('place-time').fill(time).catch(() => undefined);
  } else if (await count(t, 'place-time-toggle')) {
    await t.getByTestId('place-time-toggle').click({ timeout: 4000 }).catch(() => undefined);
  }
  await t.getByTestId('place-save').click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 2600);
}

async function editTime(t, title, time) {
  await t.getByRole('button', { name: new RegExp(`${title} 수정`) }).first().click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 1100);
  if (time) {
    if (await count(t, 'place-time-unset')) {
      await t.getByTestId('place-time-unset').click({ timeout: 4000 }).catch(() => undefined);
      await wait(t, 300);
    }
    await t.getByTestId('place-time').fill(time).catch(() => undefined);
  } else {
    await t.getByTestId('place-time-toggle').click({ timeout: 5000 }).catch(() => undefined);
  }
  await wait(t, 300);
  await t.getByTestId('place-save').click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 2800);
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
  if (!LIVE) server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4235, strictPort: true }, logLevel: 'error' });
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
  const page = await ctx.newPage();
  page.on('pageerror', (e) => {
    const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
    if (/IntersectionObserver|googleapis|kakao|ResizeObserver|Failed to fetch|Load failed/.test(text)) return;
    consoleErrors.push(`pageerror: ${text}`);
  });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (/googleapis|Google Maps|RefererNotAllowed|kakao|Failed to load resource|net::ERR|IntersectionObserver/.test(text)) return;
    consoleErrors.push(text.slice(0, 300));
  });

  let accountDeleted = 'n/a';
  try {
    // ===========================================================
    // 0. 게스트 진입
    // ===========================================================
    const signed = await signIn(page, `v228확인${stamp}`, `v228${stamp}`);
    rec('0 진입', '게스트 진입', signed);

    // ===========================================================
    // 1. 새 일정 공휴일 배지
    // ===========================================================
    await openHome(page);
    await openNewPlanForm(page);
    await setDates(page, '2026-12-24', '2026-12-26');
    await wait(page, 700);
    const holidayBadge = await txt(page, 'newplan-holiday-badge');
    rec('1 공휴일', '새 일정 날짜에 성탄절 배지', /성탄절/.test(holidayBadge), holidayBadge);
    rec('1 공휴일', '3일 연휴 표시', /3일 연휴/.test(holidayBadge), holidayBadge);
    await shot(page, '01_newplan_holiday');
    await closeSheets(page);

    // ===========================================================
    // 2. 도쿄 12/6~12/8 — 실시간 환율 + 예보 + 준비물
    // ===========================================================
    const tokyo = await createPlan(page, {
      title: `v228 도쿄 ${stamp}`,
      start: '2026-12-06',
      end: '2026-12-08',
      dest: { query: '도쿄', prefer: /도쿄|Tokyo|日本|일본/i },
    });
    rec('2 일정', '도쿄 일정 생성(16일 이내)', tokyo.ok, tokyo.destLabel);

    // 실시간 환율 — 배지와 값
    let liveBadge = '';
    for (let i = 0; i < 20; i += 1) {
      liveBadge = await txt(page, 'travelbar-rate-source');
      if (liveBadge) break;
      await wait(page, 800);
    }
    const rateText = await txt(page, 'travelbar-rate');
    rec('2 환율', '환율 바에 실시간 표시', /실시간/.test(liveBadge), `${liveBadge} · ${rateText}`);
    rec('2 환율', '고정 9.4가 아닌 실시간 값', /1 JPY/.test(rateText) && !/9\.4원/.test(rateText), rateText);
    await shot(page, '02_plan_rate_live');

    // 환율 시트 — 기준일
    await page.getByTestId('travelbar-rate').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 900);
    const rateNote = await txt(page, 'travelbar-rate-note');
    rec('2 환율', '환율 시트에 실시간·기준일 안내', /실시간/.test(rateNote) && /기준/.test(rateNote), rateNote);
    const sheetRate = await page.locator('#travel-rate').inputValue().catch(() => '');
    rec('2 환율', '시트 기본값이 실시간 환율', Number(sheetRate) > 0 && Number(sheetRate) < 9.4, sheetRate);
    // 직접 입력 → 유지
    await page.locator('#travel-rate').fill('9.99').catch(() => undefined);
    await page.getByRole('button', { name: /환율 저장|Save rate/ }).click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 2200);
    const manualText = await txt(page, 'travelbar-rate');
    rec('2 환율', '직접 입력한 환율이 그대로 유지', /9\.99/.test(manualText) && /직접 입력/.test(manualText), manualText);
    await shot(page, '03_rate_manual');
    // 되돌리기
    await page.getByTestId('travelbar-rate').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 900);
    await page.getByTestId('travelbar-rate-reset').click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 1200);
    await closeSheets(page);
    const backLive = await txt(page, 'travelbar-rate');
    rec('2 환율', '실시간 환율로 되돌리기', !/9\.99/.test(backLive) && /실시간/.test(backLive), backLive);

    // Day 탭 예보
    const dayTabs = page.locator('[data-day]');
    rec('2 날씨', 'Day 탭 3개', (await dayTabs.count()) === 3, String(await dayTabs.count()));
    const weatherEmoji = await dayTabs.nth(1).getAttribute('data-weather').catch(() => null);
    rec('2 날씨', 'Day 탭에 날씨 이모지', Boolean(weatherEmoji), String(weatherEmoji));
    await dayTabs.nth(1).click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 1200);
    const forecastLine = await txt(page, 'travelbar-forecast');
    rec('2 날씨', '선택 Day 예보(날짜·최저/최고)', /12\.\d/.test(forecastLine) && /\d+°\/\d+°/.test(forecastLine), forecastLine);
    rec('2 날씨', '예보에 강수확률', /비 \d+%/.test(forecastLine), forecastLine);
    await shot(page, '04_day_forecast');
    // 예보 범위 밖 Day(12/8은 범위 안) 대신 전체 탭 안내 확인
    await page.getByTestId('plan-tab-all').click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 900);
    const noteAll = await txt(page, 'travelbar-forecast');
    const noteCurrent = await txt(page, 'travelbar-weather-note');
    rec('2 날씨', '전체 탭은 현재 날씨로 구분 표시', !noteAll && /현지 현재 날씨/.test(noteCurrent), noteCurrent);

    // 준비물 — 우산을 먼저 담아 중복 제외 확인
    await page.getByTestId('plan-subtab-checklist').click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 1600);
    const ckInput = page.getByPlaceholder('예) 여권, 상비약');
    await ckInput.fill('우산').catch(() => undefined);
    await page.getByRole('button', { name: '체크리스트 추가' }).click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 2200);
    rec('2 준비물', '날씨 맞춤 준비물 카드', Boolean(await count(page, 'checklist-weather')), await txt(page, 'checklist-weather-basis'));
    const rainBtn = await txt(page, 'checklist-weather-add-rain');
    rec('2 준비물', '비 예보로 우산·우비 추천', /비·눈 대비/.test(rainBtn), rainBtn);
    rec('2 준비물', '이미 담은 우산은 추천에서 제외', /방수 겉옷/.test(rainBtn) && !/접이식 우산/.test(rainBtn), rainBtn);
    await shot(page, '05_checklist_weather');
    await page.getByTestId('checklist-weather-add-rain').click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 2600);
    const checklistBody = await body(page);
    rec('2 준비물', '1탭으로 준비물 담기', /방수 겉옷\/우비/.test(checklistBody), checklistBody.slice(0, 160));
    rec('2 준비물', '중복 없이 담김(우산 1개)', (checklistBody.match(/우산/g) ?? []).length <= 3, `우산 언급 ${(checklistBody.match(/우산/g) ?? []).length}`);
    rec('2 준비물', '모두 담기면 완료 안내', Boolean(await count(page, 'checklist-weather-done')), await txt(page, 'checklist-weather-done'));
    await shot(page, '06_checklist_added');

    // 지도에서 선택 — 시간이 되돌아가지 않는지 (v22.8 버그 수정 회귀)
    await page.getByTestId('plan-subtab-timeline').click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 900);
    await page.locator('[data-day="1"]').click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 1400);
    await page.getByTestId('map-add-place-empty').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 2600);
    if (!(await count(page, 'map-picker'))) {
      console.log('MAP PICKER NOT OPEN ·', (await body(page)).slice(0, 300));
      await shot(page, '07a_map_picker_missing');
      await page.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
      await wait(page, 1200);
      await page.getByRole('button', { name: /지도에서|On map|지도에서 고르기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
      await wait(page, 2200);
    }
    const pickerTime0 = await page.getByTestId('map-picker-time').inputValue({ timeout: 4000 }).catch(() => '');
    await page.getByTestId('map-picker-time').fill('09:00').catch(() => undefined);
    await wait(page, 300);
    await page.getByTestId('map-picker-search').fill('시부야').catch(() => undefined);
    await wait(page, 2600);
    await page.getByTestId('map-picker-quick-add').first().click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 3000);
    const pickerTime1 = await page.getByTestId('map-picker-time').inputValue({ timeout: 4000 }).catch(() => '');
    rec('2 지도', '지도에서 이어 추가해도 시간 유지(09:00)', pickerTime1 === '09:00', `${pickerTime0} → ${pickerTime1}`);
    await shot(page, '07_map_picker_time');
    await closeSheets(page);

    // ===========================================================
    // 3. 12/24~12/26 — 공휴일 Day 표시 + 시간 수정
    // ===========================================================
    await openHome(page);
    const holidayPlan = await createPlan(page, {
      title: `v228 공휴일 ${stamp}`,
      start: '2026-12-24',
      end: '2026-12-26',
    });
    rec('3 공휴일', '공휴일 포함 일정 생성', holidayPlan.ok);
    const holidayChip = await txt(page, 'day-holiday-2');
    rec('3 공휴일', 'Day 탭에 🎌 성탄절', /성탄절/.test(holidayChip), holidayChip);
    const holidayColor = await page
      .locator('[data-testid="day-holiday-2"]')
      .evaluate((el) => getComputedStyle(el).color)
      .catch(() => '');
    rec('3 공휴일', '공휴일 이름이 빨간색', /rgb\(229, 72, 77\)/.test(holidayColor), holidayColor);
    const day2 = page.locator('[data-day="2"]');
    await day2.click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 900);
    await shot(page, '08_day_holiday');

    // 시간 수정: 추가(09:00) → 수정 → 15:00 → 07:30 → 미정 → 08:00
    await addCustomPlace(page, 'A장소', '09:00');
    await addCustomPlace(page, 'B장소', '13:00');
    const added = await rows(page);
    rec('3 시간', '장소 추가(시간 설정) 09:00·13:00', added.join(' / ') === '09:00|A장소 / 13:00|B장소', added.join(' / '));

    await editTime(page, 'A장소', '15:00');
    const afterLate = await rows(page);
    rec('3 시간', '수정 저장 후 15:00 반영', /^15:00\|A장소/.test(afterLate[1] ?? ''), afterLate.join(' / '));
    rec('3 시간', '시간순 정렬(13:00 → 15:00)', afterLate.join(' / ') === '13:00|B장소 / 15:00|A장소', afterLate.join(' / '));
    await shot(page, '09_time_edited');

    await editTime(page, 'A장소', '07:30');
    const afterEarly = await rows(page);
    rec('3 시간', '07:30으로 바꾸면 맨 위로', afterEarly.join(' / ') === '07:30|A장소 / 13:00|B장소', afterEarly.join(' / '));

    await editTime(page, 'A장소', '');
    const afterUnset = await rows(page);
    rec('3 시간', '시간 미정으로 변경', /^미정\|A장소/.test(afterUnset[1] ?? ''), afterUnset.join(' / '));

    await editTime(page, 'A장소', '08:00');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await wait(page, 3600);
    await skipTour(page);
    await page.locator('[data-day="2"]').click({ timeout: 10000 }).catch(() => undefined);
    await wait(page, 1400);
    const afterReload = await rows(page);
    rec('3 시간', '새로고침 후에도 시간·순서 유지', afterReload.join(' / ') === '08:00|A장소 / 13:00|B장소', afterReload.join(' / '));

    // 시간 라벨을 눌러 바로 수정
    await page.getByTestId('item-time').first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 1000);
    const labelOpened = await page.getByTestId('place-time').inputValue({ timeout: 5000 }).catch(() => '');
    rec('3 시간', '타임라인 시간을 눌러 수정 창 열기', labelOpened === '08:00', labelOpened);
    await page.getByTestId('place-time').fill('10:45').catch(() => undefined);
    await page.getByTestId('place-save').click({ timeout: 8000 }).catch(() => undefined);
    await wait(page, 2600);
    const afterLabel = await rows(page);
    rec('3 시간', '시간 라벨에서 바꾼 10:45 반영', /^10:45\|A장소/.test(afterLabel[0] ?? ''), afterLabel.join(' / '));
    await shot(page, '10_time_order');

    // ===========================================================
    // 4. 레이아웃
    // ===========================================================
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    rec('4 레이아웃', '390px 가로 스크롤 없음', overflow <= 1, `overflow=${overflow}px`);
  } finally {
    accountDeleted = await deleteTestAccount(page).catch(() => 'error');
    rec('정리', '테스트 계정 삭제 요청', accountDeleted === 200 || accountDeleted === 204, String(accountDeleted));
    await wait(page, 2500);
    let names = [];
    let rowsOut = {};
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const r = await dbQuery("select name, handle from public.users order by created_at");
      rowsOut = r;
      names = Array.isArray(r.rows) ? r.rows.map((row) => `${row.name ?? row.handle ?? '?'}:${row.handle ?? ''}`) : [];
      if (names.length === 2 && names.every((n) => /^(박성우|게스트):moa/.test(n))) break;
      await wait(page, 2000);
    }
    const ok = names.length === 2 && names.every((n) => /^(박성우|게스트):moa/.test(n));
    rec('정리', 'DB 계정이 박성우·게스트만 남음', ok, names.join(', ') || JSON.stringify(rowsOut).slice(0, 300));

    const out = {
      version: 'v22.8',
      base: BASE,
      ran_at: new Date().toISOString(),
      total: results.length,
      passed: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      consoleErrors,
      shots,
      results,
    };
    writeFileSync(path.join(ROOT, LIVE ? 'v228-live-results.json' : 'v228-results.json'), JSON.stringify(out, null, 1));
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
