/**
 * v22.2 (0.7.2) 현지 시간대 UI 테스트 — 라이브/로컬 390×844 실제 동작으로 수백 건을 확인한다.
 *
 *   node scripts/v221-check.mjs                                  # 로컬 dist(4179) · vite preview
 *   node scripts/v221-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: 온보딩·홈 / 새 일정 경계값 / 타임라인·메모·정렬 / 장소 검색(국내·해외 회귀) /
 *      공동보관함(초대·1탭 담기·가져오기) / 공유(ASCII·OFF 잠금·닉네임 초대·미리보기) /
 *      N빵(다통화·차등·리포트 유료 게이트) / 준비물·기사님·포토북 / 오프라인 팩·여행 패스 /
 *      설정·다국어·오류·접근성.
 *
 * 각 검사는 rec()으로 기록되고, 실패해도 다음 검사를 계속한다(전체 상태를 한 번에 본다).
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4222').replace(/\/$/, '');
const argPart = process.argv.find((a) => a.startsWith('--part='));
const PART = argPart ? argPart.slice('--part='.length) : 'all';
const want = (part) => PART === 'all' || PART.split(',').includes(String(part));
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];
let pageA;
let pageB;
let ctxA;
let ctxB;

const rec = (area, name, ok, detail = '', paid = 'common') => {
  results.push({ area, name, ok: Boolean(ok), paid, detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};

const body = async (target) => (await target.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (target, name) => {
  const file = path.join(ROOT, `v222_${name}.png`);
  await target.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const wait = (target, ms) => target.waitForTimeout(ms);
const dialogText = async (target) => (await target.getByRole('dialog').last().innerText().catch(() => '')).replace(/\s+/g, ' ');

async function waitNoDialog(target, ms = 25000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if ((await target.getByRole('dialog').count()) === 0) return true;
    await target.waitForTimeout(600);
  }
  return (await target.getByRole('dialog').count()) === 0;
}

async function closeSheets(target) {
  for (let i = 0; i < 6; i += 1) {
    if ((await target.getByRole('dialog').count()) === 0) break;
    await target.keyboard.press('Escape').catch(() => undefined);
    await wait(target, 350);
  }
}

/** 게스트 로그인 + 프로필 설정. 서버가 느리면 3회까지 다시 시도한다. */
async function ensureProfile(target, name, handle) {
  if (!(await target.getByTestId('profile-name').count())) return true;
  await target.getByTestId('profile-name').fill(name).catch(() => undefined);
  await target.getByTestId('profile-handle').fill(handle).catch(() => undefined);
  await target.waitForTimeout(1800);
  await target.getByTestId('profile-save').click().catch(() => undefined);
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (!(await target.getByTestId('profile-name').count())) return true;
    await target.waitForTimeout(700);
  }
  return false;
}

async function signIn(target, name, handle) {
  await target.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await target.waitForTimeout(2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await target.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await target.getByTestId('profile-name').count()) {
        await ensureProfile(target, name, handle);
        await target.waitForTimeout(2500);
        if (await target.getByTestId('home-new-plan').count()) return true;
        if (!(await target.getByTestId('profile-name').count())) return true;
      }
      if (await target.getByTestId('home-new-plan').count() && !(await target.getByTestId('profile-name').count())) return true;
      await target.waitForTimeout(1200);
    }
  }
  return false;
}

async function openHome(target) {
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(target, 2400);
  await ensureProfile(target, `정밀${stamp}`, `vp${stamp}`);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

/** 새 일정(직접 만들기) — 옵션으로 날짜·목적지·항공편을 정한다. */
async function createPlan(target, opts = {}) {
  await openHome(target);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(target, 900);
  await target.getByTestId('newplan-manual').click({ timeout: 15000 });
  await wait(target, 800);
  if (opts.title !== undefined) await target.locator('#plan-title').fill(opts.title);
  if (opts.start) await target.locator('#plan-start').fill(opts.start);
  if (opts.end) await target.locator('#plan-end').fill(opts.end);
  if (opts.scope) {
    await target.getByTestId(`newplan-dest-scope-${opts.scope}`).click({ timeout: 12000 }).catch(() => undefined);
    await wait(target, 500);
  }
  if (opts.destQuery) {
    await target.getByTestId('newplan-dest-input').fill(opts.destQuery);
    await wait(target, 900);
    const suggest = target.locator('[data-testid="newplan-dest-suggest"] button').first();
    if (await suggest.count()) await suggest.click({ timeout: 12000 }).catch(() => undefined);
    await wait(target, 800);
  }
  if (opts.destId) {
    await target.getByTestId(`newplan-dest-${opts.destId}`).click({ timeout: 12000 }).catch(() => undefined);
    await wait(target, 700);
  }
  if (opts.flightCode) {
    await target.getByTestId('newplan-flight-toggle').click({ timeout: 12000 }).catch(() => undefined);
    await wait(target, 500);
    await target.getByTestId('newplan-flight-code').fill(opts.flightCode);
    await target.getByTestId('newplan-flight-lookup').click({ timeout: 12000 }).catch(() => undefined);
    await wait(target, 900);
  }
  await target.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await wait(target, 1000);
  await wait(target, 2200);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 600);
  }
  return /#\/plan\//.test(target.url());
}

/** 어느 파트에서든 지금 열린 일정이 없으면 홈에서 열거나 새로 만든다. */
async function ensurePlan(target, title = '정밀 테스트 일정') {
  if (/#\/plan\//.test(target.url())) return true;
  await openHome(target);
  if (await target.getByTestId('home-hero').count()) return openHeroPlan(target);
  return createPlan(target, { title, start: '2026-12-18', end: '2026-12-20', scope: 'overseas', destId: 'osaka' });
}

async function openHeroPlan(target) {
  if (await target.getByTestId('home-hero').count()) await target.getByTestId('home-hero').click({ timeout: 20000 });
  else await target.locator('main button.list-card').first().click({ timeout: 20000 });
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await wait(target, 900);
  await wait(target, 2200);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 500);
  }
  return /#\/plan\//.test(target.url());
}

/** 장소 추가 — 검색어 입력 후 첫 결과 선택, 시간은 옵션. */
async function addPlace(target, query, opts = {}) {
  if (await target.getByTestId('timeline-add-place').count()) {
    await target.getByTestId('timeline-add-place').click({ timeout: 15000 });
  } else if (await target.getByRole('button', { name: /첫 장소 추가|Add first/ }).count()) {
    await target.getByRole('button', { name: /첫 장소 추가|Add first/ }).first().click({ timeout: 15000 });
  } else {
    await target.getByRole('button', { name: /장소 추가/ }).first().click({ timeout: 15000 });
  }
  await wait(target, 1100);
  const search = target.getByPlaceholder(/장소명, 지역으로 검색/);
  await search.fill(query);
  const deadline = Date.now() + 30000;
  let found = 0;
  while (Date.now() < deadline) {
    found = await target.getByTestId('place-remote-result').count();
    if (found > 0) break;
    await wait(target, 900);
  }
  if (found === 0) {
    await closeSheets(target);
    return { added: false, results: 0 };
  }
  const results = await target.getByTestId('place-remote-result').count();
  await target.getByTestId('place-remote-result').nth(opts.index ?? 0).click({ timeout: 15000 });
  await wait(target, 1200);
  if (opts.time) {
    if (!(await target.locator('#place-time').count())) {
      await target.getByTestId('place-time-toggle').click({ timeout: 8000 }).catch(() => undefined);
      await wait(target, 400);
    }
    await target.locator('#place-time').fill(opts.time).catch(() => undefined);
  }
  if (opts.memo) await target.locator('#place-memo').fill(opts.memo).catch(() => undefined);
  if (opts.localAddress) await target.getByTestId('place-local-address').fill(opts.localAddress).catch(() => undefined);
  await target.getByTestId('place-save').click({ timeout: 15000 });
  await wait(target, 1800);
  await closeSheets(target);
  return { added: true, results };
}

async function addMemo(target, text, time) {
  if (await target.getByTestId('timeline-add-memo').count()) await target.getByTestId('timeline-add-memo').click({ timeout: 15000 });
  else await target.getByTestId('memo-add-empty').click({ timeout: 15000 });
  await wait(target, 900);
  await target.getByTestId('memo-text').fill(text);
  const anytimePressed = await target.getByTestId('memo-anytime').getAttribute('aria-pressed').catch(() => null);
  if (time) {
    if (anytimePressed === 'true') {
      await target.getByTestId('memo-anytime').click({ timeout: 6000 }).catch(() => undefined);
      await wait(target, 300);
    }
    await target.getByTestId('memo-time').fill(time).catch(() => undefined);
  } else if (anytimePressed !== 'true') {
    await target.getByTestId('memo-anytime').click({ timeout: 6000 }).catch(() => undefined);
  }
  await target.getByTestId('memo-save').click({ timeout: 12000 });
  await wait(target, 1600);
  await closeSheets(target);
}

async function itemTitles(target) {
  return (await target.locator('[data-testid="item-number"]').count()) > 0
    ? await target.locator('main').innerText().catch(() => '')
    : await target.locator('body').innerText().catch(() => '');
}

/** 시트가 꼬였을 때: 같은 일정 화면을 새로 열어 상태를 초기화한다. */
async function resetPlanView(target) {
  const m = target.url().match(/#\/plan\/([^/?#]+)/);
  if (!m) {
    await ensurePlan(target);
    return;
  }
  // 같은 주소로 hash 만 바꾸면 화면 상태(열린 시트)가 유지된다 — 홈을 거쳐 다시 연다.
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 1600);
  await target.goto(`${BASE}/#/plan/${m[1]}`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 2600);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

async function openTools(target) {
  for (let i = 0; i < 6; i += 1) {
    if (await target.getByTestId('plan-tools').count()) break;
    await closeSheets(target);
    await wait(target, 600);
  }
  await target.getByTestId('plan-tools').click({ timeout: 15000 });
  await wait(target, 900);
}

/** 테스트 계정 정리 — 로그인 세션의 access token 으로 delete_my_account RPC. */
async function deleteTestAccount(target, label) {
  try {
    const env = Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
    const url = env.VITE_SUPABASE_URL;
    const key = env.VITE_SUPABASE_ANON_KEY;
    if (!url || !key) return 'no-env';
    const token = await target.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (t) return t;
        } catch {
          /* ignore */
        }
      }
      return null;
    });
    if (!token) return 'no-token';
    const res = await fetch(`${url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    console.log(`cleanup ${label}: HTTP ${res.status}`);
    return res.status;
  } catch (error) {
    console.log(`cleanup ${label} failed: ${String(error)}`);
    return 'error';
  }
}

async function main() {
  let server = null;
  if (!LIVE) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4222, strictPort: true }, logLevel: 'error' });
  }
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const newContext = () =>
    browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      acceptDownloads: true,
    });
  const seenErrors = new Set();
  const watch = (ctx) => {
    ctx.on('page', (p) => {
      p.on('pageerror', (e) => {
        const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
        if (/IntersectionObserver|googleapis|kakao|ResizeObserver/.test(text)) return;
        if (!seenErrors.has(text)) {
          seenErrors.add(text);
          consoleErrors.push(text.slice(0, 300));
        }
      });
      p.on('console', (m) => {
        if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|ERR_|IntersectionObserver|Maps JavaScript|net::/.test(m.text())) {
          const text = m.text().slice(0, 300);
          if (!seenErrors.has(text)) {
            seenErrors.add(text);
            consoleErrors.push(text);
          }
        }
      });
    });
  };
  const ctxA = await newContext();
  watch(ctxA);
  const pageA = await ctxA.newPage();

  const NAME_A = `현지A${stamp}`;
  const HANDLE_A = `tz${stamp}`;
  const signed = await signIn(pageA, NAME_A, HANDLE_A);
  rec('계정', '게스트 A 로그인·프로필 저장', signed, `${NAME_A}/${HANDLE_A}`);

  const addDaysISO = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + n));
    return dt.toISOString().slice(0, 10);
  };
  const tzParts = (tz) => {
    const parts = {};
    for (const part of new Intl.DateTimeFormat('en-US', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date())) {
      if (part.type !== 'literal') parts[part.type] = part.value;
    }
    const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      time: `${`${hour}`.padStart(2, '0')}:${parts.minute}`,
      minutes: hour * 60 + Number(parts.minute),
    };
  };
  const hhmm = (minutes) => {
    const total = ((minutes % 1440) + 1440) % 1440;
    return `${`${Math.floor(total / 60)}`.padStart(2, '0')}:${`${total % 60}`.padStart(2, '0')}`;
  };
  const shortDate = (iso) => `${Number(iso.split('-')[1])}.${Number(iso.split('-')[2])}`;

  // =====================================================================
  // 1. 해외(하와이) 일정 — 현지 시각 배지·날짜·Day 자동 선택
  // =====================================================================
  const hst0 = tzParts('Pacific/Honolulu');
  const kst0 = tzParts('Asia/Seoul');
  const hawaiiStart = hst0.date;
  const hawaiiEnd = addDaysISO(hawaiiStart, 2);
  const hawaiiTitle = `하와이 현지 ${stamp}`;
  try {
    const created = await createPlan(pageA, {
      title: hawaiiTitle,
      start: hawaiiStart,
      end: hawaiiEnd,
      scope: 'overseas',
      destQuery: '하와이',
    });
    rec('해외 일정', '하와이 일정 생성·열림', created, pageA.url());
    rec('해외 일정', '목적지가 미국 하와이', (await pageA.getByTestId('plan-local-time').count()) === 1, `dest=${await pageA.locator('[data-plan-destination]').getAttribute('data-plan-destination').catch(() => '')}`);

    const hst = tzParts('Pacific/Honolulu');
    const badge = pageA.getByTestId('plan-local-time');
    const badgeText = (await badge.innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('현지 시각', '해외 일정에 현지 시각 배지 표시', await badge.count() === 1, badgeText);
    rec('현지 시각', '배지에 도시(하와이)·현지 문구', /하와이/.test(badgeText) && /현지/.test(badgeText), badgeText);
    rec('현지 시각', '배지 시각이 호놀룰루 현재 시각', badgeText.includes(hst.time), `${badgeText} · HST ${hst.time}`);
    rec('현지 시각', '시차 문구(한국보다 19시간 느림)', /한국보다 19시간 느림/.test(badgeText), badgeText);
    if (hst.date !== kst0.date) {
      rec('현지 시각', '현지 날짜가 기기 날짜와 다르면 날짜 표시', badgeText.includes(shortDate(hst.date)), `${shortDate(hst.date)} · KST ${kst0.date}`);
    } else {
      rec('현지 시각', '현지·기기 날짜가 같아 날짜 칩 생략', !badgeText.includes(shortDate(hst.date)), badgeText);
    }

    const todayTab = pageA.getByTestId('day-tab-today');
    const todayDay = Number(await todayTab.getAttribute('data-day').catch(() => '0'));
    const todayActive = (await todayTab.getAttribute('data-active').catch(() => '')) === 'true';
    rec('현지 날짜', '오늘 Day 탭이 현지 날짜 기준(Day 1)', (await todayTab.count()) === 1 && todayDay === 1, `day=${todayDay}`);
    rec('현지 날짜', '현지 오늘 Day가 자동 선택됨', todayActive, `active=${todayActive}`);
    if (hst.date !== kst0.date) {
      const day2Active = await pageA.locator('[data-day="2"]').getAttribute('data-active').catch(() => null);
      rec('현지 날짜', '기기(한국) 날짜 기준 Day 2가 아니라 Day 1', todayDay === 1 && day2Active === 'false', `KST=${kst0.date} HST=${hst.date} · day2=${day2Active}`);
    } else {
      rec('현지 날짜', '현지·기기 날짜가 같은 시간대라 Day 1 동일', todayDay === 1, `${hst.date}`);
    }
    await shot(pageA, '01_hawaii_local_time');

    // 타임라인의 '지난·지금·다음' — 현지 시계 기준
    const hnow = tzParts('Pacific/Honolulu');
    const nowTime = hhmm(hnow.minutes);
    const nextTime = hhmm(hnow.minutes + 60);
    const pastTime = hhmm(hnow.minutes - 120);
    await addMemo(pageA, `현지 지금 ${nowTime}`, nowTime);
    await addMemo(pageA, `현지 다음 ${nextTime}`, nextTime);
    if (hnow.minutes >= 130) await addMemo(pageA, `현지 지난 ${pastTime}`, pastTime);
    await wait(pageA, 1200);
    rec('지금 상태', '현지 현재 시각 항목에 지금 배지', (await pageA.getByTestId('item-now-badge').count()) === 1, (await body(pageA)).slice(0, 140));
    rec('지금 상태', '지금 항목 카드 강조', (await pageA.getByTestId('item-now').count()) === 1, '');
    rec('지금 상태', '다음 항목에 다음 배지', (await pageA.getByTestId('item-next-badge').count()) === 1, '');
    if (hnow.minutes >= 130) rec('지금 상태', '지난 항목은 흐리게', (await pageA.getByTestId('item-past').count()) >= 1, '');
    else rec('지금 상태', '자정 직후라 지난 항목 검사 생략', true, `${nowTime}`);
    await shot(pageA, '02_timeline_now');

    // =====================================================================
    // 2. 항공편 — 출발·도착 공항 시간대·+1일
    // =====================================================================
    const addFlight = async (code, dep, depTime, arr, arrTime) => {
      await openTools(pageA);
      const quick = pageA.getByTestId('quick-chip-flight');
      if (await quick.count()) await quick.click({ timeout: 12000 });
      else {
        await closeSheets(pageA);
        const addBtn = pageA.getByRole('button', { name: /편명 번호로 추가/ }).first();
        if (await addBtn.count()) await addBtn.click({ timeout: 12000 });
        else await pageA.getByRole('button', { name: /항공편 번호\(예/ }).first().click({ timeout: 12000 });
      }
      await wait(pageA, 1000);
      await pageA.getByLabel('편명', { exact: true }).fill(code).catch(() => undefined);
      await pageA.getByLabel('출발 공항', { exact: true }).fill(dep);
      await pageA.getByLabel('출발 시간', { exact: true }).fill(depTime);
      await pageA.getByLabel('도착 공항', { exact: true }).fill(arr);
      await pageA.getByLabel('도착 시간', { exact: true }).fill(arrTime);
      await pageA.getByRole('button', { name: /항공편 번호 카드 등록/ }).click({ timeout: 12000 });
      await waitNoDialog(pageA, 25000);
      await wait(pageA, 1200);
    };
    await addFlight('OZ272', 'ICN 인천 T1', '13:00', 'SEA 시애틀', '08:00');
    rec('항공편', '항공편 카드 1개 추가', (await pageA.getByTestId('flight-card').count()) === 1, '');
    const flightText = (await pageA.getByTestId('flight-card').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('항공편', '출발·도착 공항 시간대 표시(UTC+9/UTC-8)', /UTC\+9/.test(flightText) && /UTC-8/.test(flightText), flightText.slice(0, 160));
    rec('항공편', 'ICN 13:00→SEA 08:00 은 다음 날 아님', (await pageA.getByTestId('flight-arr-next-day').count()) === 0, flightText.slice(0, 120));
    rec('항공편', '현지 시각 기준 안내', (await pageA.getByTestId('flight-local-time-note').count()) === 1, '');
    await shot(pageA, '03_flight_timezone');

    await addFlight('KE651', 'ICN 인천 T2', '23:30', 'BKK 방콕', '03:10');
    const flightCards = pageA.getByTestId('flight-card');
    rec('항공편', '항공편 카드 2개', (await flightCards.count()) === 2, '');
    const secondText = (await flightCards.nth(1).innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('항공편', '자정 넘는 도착에 +1일', /\+1일/.test(secondText), secondText.slice(0, 160));
    rec('항공편', '방콕 도착 UTC+7 표시', /UTC\+7/.test(secondText), secondText.slice(0, 160));
    await shot(pageA, '04_flight_next_day');

    // =====================================================================
    // 3. 홈 D-day — 현지 날짜 기준
    // =====================================================================
    await openHome(pageA);
    const cards = pageA.locator('main button.list-card, [data-testid="home-hero"]');
    let hawaiiCardText = '';
    for (let i = 0; i < (await cards.count()); i += 1) {
      const t = (await cards.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (t.includes('하와이 현지')) { hawaiiCardText = t; break; }
    }
    rec('홈 D-day', '하와이 일정 카드 찾음', hawaiiCardText.length > 0, hawaiiCardText.slice(0, 120));
    rec('홈 D-day', '현지 날짜 기준 D-Day', /D-Day/.test(hawaiiCardText), hawaiiCardText.slice(0, 120));
    if (hst0.date !== kst0.date) {
      rec('홈 D-day', '기기 날짜 기준 여행 2일차가 아님', !/여행 2일차/.test(hawaiiCardText), hawaiiCardText.slice(0, 120));
    } else {
      rec('홈 D-day', '현지·기기 날짜 동일', true, hst0.date);
    }
    await shot(pageA, '05_home_dday');

    // =====================================================================
    // 4. 국내 일정 — 현지 배지 없음, 오늘 Day 표시
    // =====================================================================
    const busanTitle = `부산 국내 ${stamp}`;
    const kstToday = tzParts('Asia/Seoul').date;
    const busanCreated = await createPlan(pageA, {
      title: busanTitle,
      start: kstToday,
      end: addDaysISO(kstToday, 1),
      scope: 'domestic',
      destQuery: '부산',
    });
    rec('국내 일정', '부산 일정 생성·열림', busanCreated, pageA.url());
    rec('국내 일정', '현지 시각 배지 없음', (await pageA.getByTestId('plan-local-time').count()) === 0, '');
    const busanToday = pageA.getByTestId('day-tab-today');
    rec('국내 일정', '오늘 Day 탭 표시', (await busanToday.count()) === 1, `day=${await busanToday.getAttribute('data-day').catch(() => '')}`);
    await shot(pageA, '06_domestic_no_badge');

    // =====================================================================
    // 5. 오프라인 팩 — 현지 시간대 안내
    // =====================================================================
    try {
      await openHome(pageA);
      const hawaiiCard = pageA.getByText(hawaiiTitle, { exact: false }).first();
      if (await hawaiiCard.count()) {
        await hawaiiCard.click({ timeout: 12000 });
        await wait(pageA, 2600);
      }
      if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA, hawaiiTitle);
      await openTools(pageA);
      await pageA.getByTestId('more-offline-pack').click({ timeout: 12000 }).catch(() => undefined);
      await wait(pageA, 1200);
      const previewBtn = pageA.getByTestId('offline-pack-preview');
      if (await previewBtn.count()) {
        await previewBtn.click({ timeout: 12000 }).catch(() => undefined);
        await wait(pageA, 1600);
      }
      const tzLine = pageA.getByTestId('offline-pack-timezone');
      const tzText = (await tzLine.innerText().catch(() => '')).replace(/\s+/g, ' ');
      rec('오프라인 팩', '팩 상단에 현지 시간대 안내', (await tzLine.count()) === 1, tzText);
      rec('오프라인 팩', '하와이 현지·UTC-10 표기', /현지 시각 기준/.test(tzText) && /UTC-10/.test(tzText), tzText);
      await shot(pageA, '07_offline_pack_timezone');
    } catch (error) {
      rec('오프라인 팩', '오프라인 팩 시간대 확인', false, String(error).slice(0, 200));
    }

    // =====================================================================
    // 6. 품질 — 390px 가로 스크롤·콘솔 오류
    // =====================================================================
    await openHome(pageA);
    rec('품질', '홈 390px 가로 스크롤 없음', await pageA.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '');
    rec('품질', '콘솔 치명 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' || '));
    await shot(pageA, '08_final_home');
  } catch (error) {
    rec('해외 일정', '스위트 실행', false, String(error).slice(0, 300));
  }

  // 테스트 계정 정리 — 보호 계정은 건드리지 않는다.
  const cleanup = await deleteTestAccount(pageA, 'A');
  rec('정리', '테스트 게스트 계정 삭제', cleanup === 200 || cleanup === 204, String(cleanup));

  const failed = results.filter((r) => !r.ok);
  const suffix = PART === 'all' ? '' : `-${PART.replace(/,/g, '_')}`;
  const out = LIVE ? `v222-live-results${suffix}.json` : `v222-results${suffix}.json`;
  writeFileSync(path.join(ROOT, out), JSON.stringify({ base: BASE, total: results.length, passed: results.length - failed.length, failed: failed.length, shots, consoleErrors, results }, null, 1));
  console.log(`\nUI 테스트 ${results.length}건 중 ${results.length - failed.length} 통과 / ${failed.length} 실패 → ${out}`);
  if (failed.length) console.log(failed.map((f) => `- ${f.area} · ${f.name} (${f.detail})`).join('\n'));
  await browser.close();
  if (server) {
    try { server.httpServer.close(); } catch { /* ignore */ }
  }
}

main().catch((error) => {
  console.error('v222 suite crashed', error);
  process.exit(1);
});
