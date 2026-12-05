/**
 * v22.3 (0.7.3) 일정 내 도시 선택·변경 + 장소에서 도시 자동 제안 — 390×844 실측 UI 검사.
 *
 *   node scripts/v223-check.mjs                                     # 로컬 dist(4223) · vite preview
 *   node scripts/v223-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: 목적지 미설정 표시·탭 → 도시 선택 시트(해외/국내/미정) → 즉시 반영(현지 배지·통화·여행 모드) /
 *      해외 장소 자동 제안 배너·1탭 적용·닫기 기억 / 국내 장소는 제안 없음 /
 *      새 일정 화면 '미정' 힌트·기존 해외 일정 회귀 / 390px 가로 스크롤·콘솔 오류.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4223').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};

const body = async (target) => (await target.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (target, name) => {
  const file = path.join(ROOT, `v223_${name}.png`);
  await target.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};
const wait = (target, ms) => target.waitForTimeout(ms);

async function closeSheets(target) {
  for (let i = 0; i < 6; i += 1) {
    if ((await target.getByRole('dialog').count()) === 0) break;
    await target.keyboard.press('Escape').catch(() => undefined);
    await wait(target, 350);
  }
}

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
      if ((await target.getByTestId('home-new-plan').count()) && !(await target.getByTestId('profile-name').count())) return true;
      await target.waitForTimeout(1200);
    }
  }
  return false;
}

async function openHome(target) {
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(target, 2400);
  await ensureProfile(target, `도시${stamp}`, `ds${stamp}`);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

/** 빠른 시작(오늘) — 목적지 없이 바로 만든다. */
async function quickCreate(target) {
  await openHome(target);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(target, 900);
  await target.getByTestId('newplan-preset-today').click({ timeout: 20000 });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await wait(target, 900);
  await wait(target, 2200);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 600);
  }
  return /#\/plan\//.test(target.url());
}

/** 새 일정(직접 만들기) — 목적지 미정으로 만든다. */
async function createPlanNoDest(target, title) {
  await openHome(target);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(target, 900);
  await target.getByTestId('newplan-manual').click({ timeout: 15000 });
  await wait(target, 800);
  await target.locator('#plan-title').fill(title);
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

async function resetPlanView(target) {
  const m = target.url().match(/#\/plan\/([^/?#]+)/);
  if (!m) return;
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 1600);
  await target.goto(`${BASE}/#/plan/${m[1]}`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 2600);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

/** 장소 추가 — 검색 후 첫 결과 선택. */
async function addPlace(target, query, opts = {}) {
  await resetPlanView(target);
  if (await target.getByTestId('timeline-add-place').count()) {
    await target.getByTestId('timeline-add-place').click({ timeout: 15000 });
  } else if (await target.getByRole('button', { name: /첫 장소 추가|Add first/ }).count()) {
    await target.getByRole('button', { name: /첫 장소 추가|Add first/ }).first().click({ timeout: 15000 });
  } else {
    await target.getByRole('button', { name: /장소 추가/ }).first().click({ timeout: 15000 });
  }
  await wait(target, 1100);
  const search = target.getByPlaceholder(/장소명, 지역으로 검색|현지 장소·주소 검색/);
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
  const rows = target.getByTestId('place-remote-result');
  const results = await rows.count();
  // 검색 결과 1번이 국내 동명 업소일 수 있다 — 해외 장소를 기대하는 검사는 나라·도시가 보이는 결과를 고른다.
  let pickIndex = opts.index ?? 0;
  if (opts.prefer) {
    for (let i = 0; i < results; i += 1) {
      const text = await rows.nth(i).innerText().catch(() => '');
      if (opts.prefer.test(text)) {
        pickIndex = i;
        break;
      }
    }
  }
  const chosenText = (await rows.nth(pickIndex).innerText().catch(() => '')).replace(/\s+/g, ' ');
  await rows.nth(pickIndex).click({ timeout: 15000 });
  await wait(target, 1200);
  if (opts.time) {
    if (!(await target.locator('#place-time').count())) {
      await target.getByTestId('place-time-toggle').click({ timeout: 8000 }).catch(() => undefined);
      await wait(target, 400);
    }
    await target.locator('#place-time').fill(opts.time).catch(() => undefined);
  }
  await target.getByTestId('place-save').click({ timeout: 15000 });
  await wait(target, 2000);
  await closeSheets(target);
  await wait(target, 900);
  return { added: true, results: found, chosen: chosenText, pickIndex };
}

const tzParts = (tz) => {
  const parts = {};
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date())) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${`${hour}`.padStart(2, '0')}:${parts.minute}` };
};


/** 분이 바뀌는 순간(08:49 → 08:50)의 경합을 피해 ±1분까지 인정한다. */
const nearTime = (text, hhmm) => {
  if (text.includes(hhmm)) return true;
  const [h, m] = hhmm.split(':').map(Number);
  const shifted = (delta) => {
    const t = (((h * 60 + m + delta) % 1440) + 1440) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };
  return text.includes(shifted(1)) || text.includes(shifted(-1));
};

const destOf = async (target) =>
  (await target.locator('[data-plan-destination]').first().getAttribute('data-plan-destination').catch(() => '')) ?? '';
const currencyOf = async (target) =>
  (await target.locator('[data-plan-currency]').first().getAttribute('data-plan-currency').catch(() => '')) ?? '';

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
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4223, strictPort: true }, logLevel: 'error' });
  }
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
  // 이번 회차는 가이드(투어) 오버레이를 끄고 검사한다 — 클릭을 가리지 않도록.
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
  const pageA = await ctx.newPage();
  const NAME_A = `도시A${stamp}`;
  const HANDLE_A = `ds${stamp}`;
  const signed = await signIn(pageA, NAME_A, HANDLE_A);
  rec('계정', '게스트 A 로그인·프로필 저장', signed, `${NAME_A}/${HANDLE_A}`);

  try {
    // ===================================================================
    // 1. 빠른 시작(목적지 없음) → 상단 목적지 탭 → 해외 도시 선택
    // ===================================================================
    const created = await quickCreate(pageA);
    rec('미정 일정', '빠른 시작으로 목적지 없는 일정 생성', created, pageA.url());
    rec('미정 일정', '목적지가 비어 있음', (await destOf(pageA)) === '', `dest=${await destOf(pageA)}`);
    const openBtn = pageA.getByTestId('plan-destination-open');
    rec('미정 일정', '상단 목적지 줄이 탭 가능한 버튼', (await openBtn.count()) === 1, '');
    rec('미정 일정', '미정 문구 표시', /목적지 미정/.test(await body(pageA)), '');
    rec('미정 일정', '현지 시각 배지 없음', (await pageA.getByTestId('plan-local-time').count()) === 0, '');
    await shot(pageA, '01_empty_destination');

    await openBtn.click({ timeout: 15000 });
    await wait(pageA, 900);
    const pickerCount = await pageA.locator('[data-testid="destpicker"]').count();
    rec('도시 선택 시트', '시트가 열림', pickerCount >= 1, `destpicker=${pickerCount} · dialog=${await pageA.getByRole('dialog').count()}`);
    rec('도시 선택 시트', '지금 목적지 = 미정', /지금 목적지\s*미정/.test((await pageA.getByTestId('destpicker-current').innerText().catch(() => '')).replace(/\s+/g, ' ')), '');
    await shot(pageA, '02_picker_open');

    await pageA.getByTestId('destpicker-scope-overseas').click({ timeout: 12000 });
    await wait(pageA, 600);
    rec('도시 선택 시트', '해외 인기 칩 노출', (await pageA.getByTestId('destpicker-chips').count()) === 1, '');
    await pageA.getByTestId('destpicker-bangkok').click({ timeout: 12000 });
    await wait(pageA, 700);
    const preview = (await pageA.getByTestId('destpicker-preview').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const bkk = tzParts('Asia/Bangkok');
    rec('도시 선택 시트', '방콕 미리보기(현지 시각·UTC+7)', /방콕/.test(preview) && nearTime(preview, bkk.time) && /UTC\+7/.test(preview), preview);
    rec('도시 선택 시트', '미리보기에 통화 THB', /THB/.test(preview), preview);
    await shot(pageA, '03_picker_bangkok');

    await pageA.getByTestId('destpicker-submit').click({ timeout: 15000 });
    await wait(pageA, 2000);
    rec('적용', '목적지가 태국 방콕으로 저장', (await destOf(pageA)) === '태국 방콕', `dest=${await destOf(pageA)}`);
    rec('적용', '통화가 THB 로 바뀜', (await currencyOf(pageA)) === 'THB', `currency=${await currencyOf(pageA)}`);
    const badge1 = pageA.getByTestId('plan-local-time');
    const badgeText1 = (await badge1.innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('적용', '현지 시각 배지 즉시 표시', (await badge1.count()) === 1, badgeText1);
    rec('적용', '배지에 방콕 현지 시각', /방콕/.test(badgeText1) && nearTime(badgeText1, tzParts('Asia/Bangkok').time), `${badgeText1} · BKK ${tzParts('Asia/Bangkok').time}`);
    rec('적용', '배지에 시차(한국보다 2시간 느림)', /한국보다 2시간 느림/.test(badgeText1), badgeText1);
    const currencyBar = (await body(pageA)).slice(0, 600);
    rec('적용', '환율 바에 THB 표시', /THB|฿/.test(currencyBar), currencyBar.slice(0, 160));
    await shot(pageA, '04_applied_bangkok');

    // ===================================================================
    // 2. 일정 안에서 다시 도시 변경(파리) → 미정으로 되돌리기
    // ===================================================================
    await pageA.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(pageA, 800);
    await pageA.getByTestId('destpicker-input').fill('파리');
    await wait(pageA, 900);
    const suggestParis = pageA.locator('[data-testid="destpicker-suggest"] button').first();
    if (await suggestParis.count()) await suggestParis.click({ timeout: 12000 });
    await wait(pageA, 800);
    rec('도시 변경', '파리 검색 결과 선택', (await pageA.getByTestId('destpicker-preview').count()) === 1, '');
    await pageA.getByTestId('destpicker-submit').click({ timeout: 15000 });
    await wait(pageA, 2000);
    rec('도시 변경', '목적지 프랑스 파리', (await destOf(pageA)) === '프랑스 파리', `dest=${await destOf(pageA)}`);
    rec('도시 변경', '통화 EUR', (await currencyOf(pageA)) === 'EUR', `currency=${await currencyOf(pageA)}`);
    const badgeText2 = (await pageA.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const paris = tzParts('Europe/Paris');
    rec('도시 변경', '배지가 파리 현지 시각', /파리/.test(badgeText2) && nearTime(badgeText2, paris.time), `${badgeText2} · PAR ${paris.time}`);
    const expectDiff = (() => {
      const off = (tz) => {
        const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date()).find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
        const m = name.match(/([+-])(\d{1,2})(?::?(\d{2}))?/);
        if (!m) return 0;
        return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
      };
      const diff = off('Europe/Paris') - off('Asia/Seoul');
      const abs = Math.abs(diff);
      return `${Math.floor(abs / 60)}시간${abs % 60 ? ` ${abs % 60}분` : ''} ${diff > 0 ? '빠름' : '느림'}`;
    })();
    rec('도시 변경', `배지에 시차(한국보다 ${expectDiff})`, badgeText2.includes(expectDiff), badgeText2);
    await shot(pageA, '05_changed_paris');

    await pageA.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(pageA, 800);
    rec('미정 복귀', '되돌리기 버튼 노출', (await pageA.getByTestId('destpicker-clear').count()) === 1, '');
    await pageA.getByTestId('destpicker-clear').click({ timeout: 15000 });
    await wait(pageA, 2000);
    rec('미정 복귀', '목적지가 다시 미정', (await destOf(pageA)) === '', `dest=${await destOf(pageA)}`);
    rec('미정 복귀', '현지 시각 배지 사라짐', (await pageA.getByTestId('plan-local-time').count()) === 0, '');
    await shot(pageA, '06_cleared');

    // ===================================================================
    // 2b. 국내 도시 선택 — 원화·카카오맵·현지 배지 없음
    // ===================================================================
    await pageA.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(pageA, 800);
    await pageA.getByTestId('destpicker-scope-domestic').click({ timeout: 12000 });
    await wait(pageA, 500);
    await pageA.getByTestId('destpicker-busan').click({ timeout: 12000 });
    await wait(pageA, 600);
    const domPreview = (await pageA.getByTestId('destpicker-preview').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('국내 도시', '국내 미리보기(카카오맵·원화)', /부산/.test(domPreview) && /카카오맵|원화/.test(domPreview), domPreview);
    await pageA.getByTestId('destpicker-submit').click({ timeout: 15000 });
    await wait(pageA, 2000);
    rec('국내 도시', '목적지 부산 저장', (await destOf(pageA)) === '부산', `dest=${await destOf(pageA)}`);
    rec('국내 도시', '통화 KRW', (await currencyOf(pageA)) === 'KRW', `currency=${await currencyOf(pageA)}`);
    rec('국내 도시', '현지 시각 배지 없음', (await pageA.getByTestId('plan-local-time').count()) === 0, '');
    await shot(pageA, '06b_domestic_busan');

    // ===================================================================
    // 3. 미정 일정 + 해외 장소 → 자동 제안 배너 → 1탭 적용
    // ===================================================================
    const planB = await createPlanNoDest(pageA, `자동제안 ${stamp}`);
    rec('자동 제안', '목적지 미정 일정 생성', planB && (await destOf(pageA)) === '', `dest=${await destOf(pageA)}`);
    const added = await addPlace(pageA, '오사카 도톤보리', { time: '18:00', prefer: /일본|Japan|오사카|Osaka/ });
    rec('자동 제안', '해외 장소(도톤보리) 추가', added.added, `결과 ${added.results}건 · 고른 결과 #${added.pickIndex}: ${added.chosen}`);
    const bar = pageA.getByTestId('dest-suggest-bar');
    const barText = (await bar.innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('자동 제안', '제안 배너 표시', (await bar.count()) === 1, barText);
    rec('자동 제안', '배너에 오사카 안내', /오사카/.test(barText) && /현지 시간/.test(barText), barText);
    rec('자동 제안', '배너에 1탭 적용 버튼', /오사카로 맞추기/.test(barText), barText);
    await shot(pageA, '07_suggest_banner');

    await pageA.getByTestId('dest-suggest-apply').click({ timeout: 15000 });
    await wait(pageA, 2200);
    rec('자동 제안', '1탭 적용 후 목적지 일본 오사카', (await destOf(pageA)) === '일본 오사카', `dest=${await destOf(pageA)}`);
    rec('자동 제안', '통화 JPY', (await currencyOf(pageA)) === 'JPY', `currency=${await currencyOf(pageA)}`);
    rec('자동 제안', '배너가 사라짐', (await pageA.getByTestId('dest-suggest-bar').count()) === 0, '');
    const badgeText3 = (await pageA.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const tokyo = tzParts('Asia/Tokyo');
    rec('자동 제안', '현지 시각 배지(오사카 현지 시각·한국과 같은 시간)', /오사카/.test(badgeText3) && badgeText3.includes(tokyo.time) && /한국과 같은 시간/.test(badgeText3), `${badgeText3} · JST ${tokyo.time}`);
    await shot(pageA, '08_suggest_applied');

    // ===================================================================
    // 4. 닫기 → 새로고침해도 다시 뜨지 않음 / 국내 장소는 제안 없음
    // ===================================================================
    const planC = await createPlanNoDest(pageA, `닫기기억 ${stamp}`);
    rec('닫기 기억', '목적지 미정 일정 생성', planC, '');
    await addPlace(pageA, '왓아룬', { time: '10:00', prefer: /태국|Thailand|방콕|Bangkok/ });
    const bar2 = pageA.getByTestId('dest-suggest-bar');
    const barText2 = (await bar2.innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('닫기 기억', '방콕 장소로 제안 배너', (await bar2.count()) === 1 && /방콕/.test(barText2), barText2);
    await pageA.getByTestId('dest-suggest-dismiss').click({ timeout: 15000 });
    await wait(pageA, 700);
    rec('닫기 기억', '닫으면 즉시 사라짐', (await pageA.getByTestId('dest-suggest-bar').count()) === 0, '');
    await resetPlanView(pageA);
    await wait(pageA, 1200);
    rec('닫기 기억', '새로 열어도 다시 뜨지 않음', (await pageA.getByTestId('dest-suggest-bar').count()) === 0, '');
    rec('닫기 기억', '목적지는 여전히 미정', (await destOf(pageA)) === '', `dest=${await destOf(pageA)}`);

    const planD = await createPlanNoDest(pageA, `국내장소 ${stamp}`);
    rec('국내 장소', '목적지 미정 일정 생성', planD, '');
    const dom = await addPlace(pageA, '광장시장', { time: '12:00', prefer: /서울|대한민국|Korea/ });
    rec('국내 장소', '국내 장소 추가', dom.added, `결과 ${dom.results}건 · 고른 결과 #${dom.pickIndex}: ${dom.chosen}`);
    rec('국내 장소', '국내 장소에는 제안 배너 없음', (await pageA.getByTestId('dest-suggest-bar').count()) === 0, '');
    rec('국내 장소', '목적지는 미정 그대로', (await destOf(pageA)) === '', `dest=${await destOf(pageA)}`);
    await shot(pageA, '09_domestic_no_banner');

    // ===================================================================
    // 5. 새 일정 화면 — 미정 힌트·기존 해외 목적지 회귀
    // ===================================================================
    await openHome(pageA);
    await pageA.getByTestId('home-new-plan').click({ timeout: 25000 });
    await wait(pageA, 900);
    await pageA.getByTestId('newplan-manual').click({ timeout: 15000 });
    await wait(pageA, 700);
    const hint = pageA.getByTestId('newplan-dest-none-hint');
    rec('새 일정', '미정 선택 시 한 줄 힌트', (await hint.count()) === 1, (await hint.innerText().catch(() => '')).replace(/\s+/g, ' '));
    await shot(pageA, '10_newplan_hint');
    await pageA.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
    await wait(pageA, 500);
    await pageA.getByTestId('newplan-dest-input').fill('하와이');
    await wait(pageA, 1000);
    const hawaiiHit = pageA.locator('[data-testid="newplan-dest-suggest"] button').first();
    if (await hawaiiHit.count()) await hawaiiHit.click({ timeout: 12000 });
    await wait(pageA, 700);
    rec('새 일정', '검색으로 하와이 선택', /미국 하와이/.test((await pageA.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ')), (await pageA.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' '));
    await pageA.locator('#plan-title').fill(`회귀 하와이 ${stamp}`);
    await pageA.getByTestId('newplan-submit').click({ timeout: 15000 });
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline && !/#\/plan\//.test(pageA.url())) await wait(pageA, 900);
    await wait(pageA, 2400);
    if (await pageA.getByTestId('tour-overlay').count()) {
      await pageA.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 600);
    }
    rec('새 일정', '해외 목적지로 만든 일정이 열림', (await destOf(pageA)) === '미국 하와이', `dest=${await destOf(pageA)}`);
    const badgeText4 = (await pageA.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const hst = tzParts('Pacific/Honolulu');
    rec('새 일정', '하와이 현지 시각 배지', /하와이/.test(badgeText4) && nearTime(badgeText4, hst.time), `${badgeText4} · HST ${hst.time}`);
    await shot(pageA, '11_newplan_hawaii');

    // ===================================================================
    // 6. 품질 — 390px 가로 스크롤·콘솔 오류
    // ===================================================================
    await pageA.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(pageA, 900);
    const pickerWide = await pageA.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    rec('품질', '도시 선택 시트에서 가로 스크롤 없음', pickerWide, '');
    await shot(pageA, '12_picker_quality');
    await closeSheets(pageA);
    rec('품질', '콘솔 치명 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' || '));
  } catch (error) {
    rec('스위트', '실행', false, String(error).slice(0, 400));
  }

  const cleanup = await deleteTestAccount(pageA, 'A');
  rec('정리', '테스트 게스트 계정 삭제', cleanup === 200 || cleanup === 204, String(cleanup));

  const failed = results.filter((r) => !r.ok);
  const out = LIVE ? 'v223-live-results.json' : 'v223-results.json';
  writeFileSync(path.join(ROOT, out), JSON.stringify({ base: BASE, total: results.length, passed: results.length - failed.length, failed: failed.length, shots, consoleErrors, results }, null, 1));
  console.log(`\nUI 테스트 ${results.length}건 중 ${results.length - failed.length} 통과 / ${failed.length} 실패 → ${out}`);
  if (failed.length) console.log(failed.map((f) => `- ${f.area} · ${f.name} (${f.detail})`).join('\n'));
  await browser.close();
  if (server) {
    try {
      server.httpServer.close();
    } catch {
      /* ignore */
    }
  }
}

main().catch((error) => {
  console.error('v223 suite crashed', error);
  process.exit(1);
});
