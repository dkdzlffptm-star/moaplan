/**
 * v22.5 (0.7.5) 전 세계 도시 선택 — 390×844 실측 UI 검사.
 *
 *   node scripts/v225-check.mjs                                   # 로컬 dist · vite preview(4225)
 *   node scripts/v225-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: 사전에 새로 넣은 소도시(그린델발트) 선택 → 스위스 그린델발트·CHF·현지 시각(Europe/Zurich)·지도 중심 /
 *      일정 안 목적지 변경(코론) → 필리핀 코론·PHP·Asia/Manila /
 *      다중 시간대 나라(호주 퍼스) → Australia/Perth /
 *      사전에 없는 도시 실시간 검색(레이캬비크) → 전 세계 결과 선택·저장·새로고침 후 유지 /
 *      지도에서 못 찾는 이름도 그대로 목적지로 쓸 수 있는 안전망 /
 *      국내(제주)·기존 해외(보홀·도쿄) 회귀 / 390px 가로 스크롤·콘솔 오류.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4225').replace(/\/$/, '');
const stamp = Date.now().toString().slice(-6);
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 260)}` : ''}`);
};

const body = async (target) => (await target.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (target, name) => {
  const file = path.join(ROOT, `v225_${name}.png`);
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
  await ensureProfile(target, `세계${stamp}`, `wd${stamp}`);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

/** 새 일정 화면을 열고 해외 목적지 입력칸까지 간다. */
async function openNewPlanForm(target, title) {
  await openHome(target);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(target, 900);
  await target.getByTestId('newplan-manual').click({ timeout: 15000 });
  await wait(target, 800);
  if (title) await target.locator('#plan-title').fill(title);
  await target.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
  await wait(target, 500);
}

/** 목적지 제안(사전 → 전 세계) 중 원하는 줄을 기다려 고른다. */
async function pickSuggestion(target, prefer, opts = {}) {
  const deadline = Date.now() + (opts.timeout ?? 25000);
  const anyRow = target.locator('[data-testid="newplan-dest-suggest"] button');
  let texts = [];
  while (Date.now() < deadline) {
    const count = await anyRow.count();
    texts = [];
    for (let i = 0; i < count; i += 1) texts.push((await anyRow.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' '));
    if (prefer) {
      const idx = texts.findIndex((t) => prefer.test(t));
      if (idx >= 0) {
        await anyRow.nth(idx).click({ timeout: 15000 });
        await wait(target, 1200);
        return { ok: true, chosen: texts[idx], texts };
      }
    } else if (count > 0) {
      await anyRow.nth(0).click({ timeout: 15000 });
      await wait(target, 1200);
      return { ok: true, chosen: texts[0], texts };
    }
    await wait(target, 700);
  }
  return { ok: false, chosen: '', texts };
}

const destOf = async (target) =>
  (await target.locator('[data-plan-destination]').first().getAttribute('data-plan-destination').catch(() => '')) ?? '';
const currencyOf = async (target) =>
  (await target.locator('[data-plan-currency]').first().getAttribute('data-plan-currency').catch(() => '')) ?? '';
const localBadge = async (target) => (await target.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');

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

const nearTime = (text, hhmm) => {
  if (text.includes(hhmm)) return true;
  const [h, m] = hhmm.split(':').map(Number);
  const shifted = (delta) => {
    const t = (((h * 60 + m + delta) % 1440) + 1440) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };
  return text.includes(shifted(1)) || text.includes(shifted(-1));
};

async function waitPlan(target) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await wait(target, 900);
  await wait(target, 2400);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 600);
  }
  return /#\/plan\//.test(target.url());
}

async function reloadPlan(target) {
  const url = target.url();
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 1200);
  await target.goto(url, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 2800);
}

/** 장소 추가 시트의 지도 중심(목적지 기준)을 읽는다. */
async function mapCenterOfPlan(target) {
  // '지도에서 선택' 시트는 목적지 중심으로 열린다(빈 일정: map-add-place-empty, 항목이 있으면 timeline-add-place).
  if (await target.getByTestId('map-add-place-empty').count()) {
    await target.getByTestId('map-add-place-empty').click({ timeout: 15000 });
  } else if (await target.getByTestId('timeline-add-place').count()) {
    await target.getByTestId('timeline-add-place').click({ timeout: 15000 });
  } else {
    await target.getByRole('button', { name: /지도에서 선택|On map/ }).first().click({ timeout: 15000 });
  }
  await wait(target, 3200);
  const raw = (await target.locator('[data-map-center]').first().getAttribute('data-map-center').catch(() => '')) ?? '';
  await shot(target, 'map-center');
  await closeSheets(target);
  await wait(target, 700);
  const [lat, lng] = raw.split(',').map(Number);
  return { raw, lat, lng };
}

const near = (a, b, tol) => Number.isFinite(a) && Math.abs(a - b) <= tol;

/** Supabase Management API — 저장된 destination_meta 를 직접 확인한다(검사 전용). */
async function dbQuery(sql) {
  try {
    const env = {};
    for (const line of readFileSync('/workspace/.secrets/moaplan.env', 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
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
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4225, strictPort: true }, logLevel: 'error' });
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
  const NAME = `세계${stamp}`;
  const HANDLE = `wd${stamp}`;
  const signed = await signIn(page, NAME, HANDLE);
  rec('계정', '게스트 로그인·프로필 저장', signed, `${NAME}/${HANDLE}`);

  try {
    // ===========================================================
    // 1. 사전에 새로 넣은 소도시 — 스위스 그린델발트
    // ===========================================================
    await openNewPlanForm(page, `그린델발트 ${stamp}`);
    const instant = Date.now();
    await page.getByTestId('newplan-dest-input').fill('그린델발트');
    await wait(page, 550);
    const earlyRows = await page.locator('[data-testid="newplan-dest-suggest"] button').count();
    const earlyText = (await page.locator('[data-testid="newplan-dest-suggest"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('즉시 결과', '입력 0.55초 안에 사전 결과 표시', earlyRows > 0 && /그린델발트/.test(earlyText), `${earlyRows}건 · ${Date.now() - instant}ms · ${earlyText.slice(0, 120)}`);
    const g = await pickSuggestion(page, /그린델발트/);
    rec('그린델발트', '검색 결과 선택', g.ok, g.chosen);
    const gSummary = (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('그린델발트', '요약에 스위스 그린델발트', /스위스 그린델발트/.test(gSummary), gSummary);
    rec('그린델발트', '요약에 CHF', /CHF/.test(gSummary), gSummary);
    await shot(page, '01_newplan_grindelwald');
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    const created = await waitPlan(page);
    rec('그린델발트', '일정 생성', created, page.url());
    rec('그린델발트', '목적지 스위스 그린델발트', (await destOf(page)) === '스위스 그린델발트', `dest=${await destOf(page)}`);
    rec('그린델발트', '통화 CHF', (await currencyOf(page)) === 'CHF', `currency=${await currencyOf(page)}`);
    const gBadge = await localBadge(page);
    rec('그린델발트', '현지 시각 배지(그린델발트)', /그린델발트/.test(gBadge) && /현지/.test(gBadge), gBadge);
    rec('그린델발트', `배지가 Europe/Zurich(${tzParts('Europe/Zurich').time})`, nearTime(gBadge, tzParts('Europe/Zurich').time), gBadge);
    const gBar = (await page.getByTestId('travelbar-destination').locator('..').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('그린델발트', '환율 바에 CHF·그린델발트 날씨', /CHF/.test(gBar) && /그린델발트/.test(gBar) && /°/.test(gBar), gBar.slice(0, 160));
    const gCenter = await mapCenterOfPlan(page);
    rec('그린델발트', `지도 중심이 그린델발트(46.62,8.04) — ${gCenter.raw}`, near(gCenter.lat, 46.62, 0.12) && near(gCenter.lng, 8.04, 0.12), gCenter.raw);
    await shot(page, '02_grindelwald_plan');

    // ===========================================================
    // 2. 일정 안 목적지 변경 — 필리핀 코론 (Asia/Manila)
    // ===========================================================
    await page.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(page, 900);
    await page.getByTestId('destpicker-input').fill('코론');
    const c = await (async () => {
      const deadline = Date.now() + 25000;
      const rows = page.locator('[data-testid="destpicker-suggest"] button');
      while (Date.now() < deadline) {
        const n = await rows.count();
        for (let i = 0; i < n; i += 1) {
          const text = (await rows.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ');
          if (/코론/.test(text)) {
            await rows.nth(i).click({ timeout: 15000 });
            await wait(page, 900);
            return { ok: true, text };
          }
        }
        await wait(page, 700);
      }
      return { ok: false, text: '' };
    })();
    rec('코론', '목적지 변경 시트에서 코론 선택', c.ok, c.text);
    await shot(page, '03_destpicker_coron');
    await page.getByTestId('destpicker-submit').click({ timeout: 15000 });
    await wait(page, 2600);
    rec('코론', '목적지 필리핀 코론', (await destOf(page)) === '필리핀 코론', `dest=${await destOf(page)}`);
    rec('코론', '통화 PHP', (await currencyOf(page)) === 'PHP', `currency=${await currencyOf(page)}`);
    const cBadge = await localBadge(page);
    rec('코론', `배지가 Asia/Manila(${tzParts('Asia/Manila').time})`, /코론/.test(cBadge) && nearTime(cBadge, tzParts('Asia/Manila').time), cBadge);
    await shot(page, '04_coron_plan');

    // ===========================================================
    // 3. 다중 시간대 나라 — 호주 퍼스(Australia/Perth)
    // ===========================================================
    await openNewPlanForm(page, `퍼스 ${stamp}`);
    await page.getByTestId('newplan-dest-input').fill('퍼스');
    const perth = await pickSuggestion(page, /퍼스/);
    rec('퍼스', '검색 결과 선택', perth.ok, perth.chosen);
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    await waitPlan(page);
    rec('퍼스', '목적지 호주 퍼스', (await destOf(page)) === '호주 퍼스', `dest=${await destOf(page)}`);
    rec('퍼스', '통화 AUD', (await currencyOf(page)) === 'AUD', `currency=${await currencyOf(page)}`);
    const pBadge = await localBadge(page);
    rec('퍼스', `배지가 Australia/Perth(${tzParts('Australia/Perth').time})`, nearTime(pBadge, tzParts('Australia/Perth').time), pBadge);
    rec('퍼스', '시드니 시간이 아님(다중 시간대 구분)', !nearTime(pBadge, tzParts('Australia/Sydney').time) || tzParts('Australia/Perth').time === tzParts('Australia/Sydney').time, pBadge);
    await shot(page, '05_perth_plan');

    // ===========================================================
    // 4. 사전에 없는 도시 실시간 검색 — 레이캬비크(아이슬란드)
    // ===========================================================
    await openNewPlanForm(page, `레이캬비크 ${stamp}`);
    const t0 = Date.now();
    await page.getByTestId('newplan-dest-input').fill('레이캬비크');
    const globalDeadline = Date.now() + 40000;
    let globalText = '';
    while (Date.now() < globalDeadline) {
      globalText = (await page.locator('[data-testid="newplan-dest-suggest"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (/레이캬비크/.test(globalText) && /전 세계/.test(globalText)) break;
      await wait(page, 800);
    }
    const globalMs = Date.now() - t0;
    rec('실시간 검색', '전 세계 도시 결과 표시', /레이캬비크/.test(globalText) && /전 세계/.test(globalText), `${globalMs}ms · ${globalText.slice(0, 160)}`);
    const globalRows = page.locator('[data-testid^="newplan-dest-global-"]');
    let pickedGlobal = '';
    const growCount = await globalRows.count();
    if (growCount > 0) {
      pickedGlobal = (await globalRows.first().innerText().catch(() => '')).replace(/\s+/g, ' ');
      await globalRows.first().click({ timeout: 15000 });
      await wait(page, 1800);
    }
    rec('실시간 검색', '전 세계 결과 선택(아이슬란드)', /아이슬란드|Reykjavik/.test(pickedGlobal), `${growCount}건 · ${pickedGlobal}`);
    const rSummary = (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('실시간 검색', '요약에 아이슬란드·ISK', /아이슬란드/.test(rSummary) && /ISK/.test(rSummary), rSummary);
    await shot(page, '06_newplan_reykjavik');
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    await waitPlan(page);
    const rDest = await destOf(page);
    rec('실시간 검색', '목적지 아이슬란드 레이캬비크', /아이슬란드/.test(rDest) && /레이캬비크/.test(rDest), `dest=${rDest}`);
    rec('실시간 검색', '통화 ISK', (await currencyOf(page)) === 'ISK', `currency=${await currencyOf(page)}`);
    const rBadge = await localBadge(page);
    rec('실시간 검색', `배지가 Atlantic/Reykjavik(${tzParts('Atlantic/Reykjavik').time})`, nearTime(rBadge, tzParts('Atlantic/Reykjavik').time), rBadge);
    const rCenter = await mapCenterOfPlan(page);
    rec('실시간 검색', `지도 중심이 레이캬비크(64.15,-21.94) — ${rCenter.raw}`, near(rCenter.lat, 64.15, 0.2) && near(rCenter.lng, -21.94, 0.2), rCenter.raw);
    await shot(page, '07_reykjavik_plan');

    // 새로고침 후에도 유지(기기 캐시+일정 메타)
    await reloadPlan(page);
    rec('유지', '새로고침 후 목적지 유지', /아이슬란드/.test(await destOf(page)), `dest=${await destOf(page)}`);
    rec('유지', '새로고침 후 통화 ISK', (await currencyOf(page)) === 'ISK', `currency=${await currencyOf(page)}`);
    const reloadBadge = await localBadge(page);
    rec('유지', '새로고침 후 현지 시각 유지', nearTime(reloadBadge, tzParts('Atlantic/Reykjavik').time), reloadBadge);

    // 저장된 메타(destination_meta)가 DB에 남았는지 — 다른 기기·공유에서도 같은 도시로 열린다
    const metaRow = await dbQuery(
      `select destination, destination_meta from public.plans where title like '%레이캬비크 ${stamp}%' order by created_at desc limit 1;`,
    );
    const metaObj = metaRow.rows?.[0]?.destination_meta ?? null;
    rec(
      '유지',
      'DB에 destination_meta 저장(좌표·시간대)',
      Boolean(metaObj && near(Number(metaObj.lat), 64.15, 0.2) && metaObj.tz === 'Atlantic/Reykjavik'),
      JSON.stringify(metaObj)?.slice(0, 300) ?? JSON.stringify(metaRow).slice(0, 200),
    );

    // ===========================================================
    // 5. 안전망 — 지도에서 못 찾는 이름도 그대로 목적지
    // ===========================================================
    await openNewPlanForm(page, `안전망 ${stamp}`);
    await page.getByTestId('newplan-dest-input').fill('ㅁㄴㅇㄹ없는도시');
    await wait(page, 5000);
    const fallbackText = (await page.locator('[data-testid="newplan-dest-suggest"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('안전망', '못 찾은 이름은 안내 문구를 보여 준다', /찾지 못했어요|그대로/.test(fallbackText), fallbackText.slice(0, 160));
    await closeSheets(page);
    await wait(page, 600);

    // ===========================================================
    // 6. 회귀 — 국내(제주)·기존 해외(보홀·도쿄)
    // ===========================================================
    await openNewPlanForm(page, `제주 ${stamp}`);
    await page.getByTestId('newplan-dest-scope-domestic').click({ timeout: 12000 });
    await wait(page, 500);
    await page.getByTestId('newplan-dest-input').fill('제주');
    const jeju = await pickSuggestion(page, /제주/);
    rec('회귀', '국내 제주 선택', jeju.ok, jeju.chosen);
    const jejuSummary = (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('회귀', '제주 요약에 원화', /₩|KRW/.test(jejuSummary), jejuSummary);
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    await waitPlan(page);
    rec('회귀', '제주 일정 통화 KRW', (await currencyOf(page)) === 'KRW', `currency=${await currencyOf(page)}`);
    rec('회귀', '국내는 현지 시각 배지 없음', (await page.getByTestId('plan-local-time').count()) === 0, '');

    await openNewPlanForm(page, `보홀 ${stamp}`);
    await page.getByTestId('newplan-dest-input').fill('보홀');
    const bohol = await pickSuggestion(page, /보홀/);
    rec('회귀', '보홀 선택', bohol.ok, bohol.chosen);
    const boholSummary = (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('회귀', '보홀 요약에 PHP·TAG', /PHP|₱/.test(boholSummary) && /TAG/.test(boholSummary), boholSummary);
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    await waitPlan(page);
    rec('회귀', '보홀 목적지·통화', (await destOf(page)) === '필리핀 보홀' && (await currencyOf(page)) === 'PHP', `${await destOf(page)}/${await currencyOf(page)}`);

    // 도쿄로 목적지 변경 — JPY·Asia/Tokyo
    await page.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(page, 900);
    await page.getByTestId('destpicker-input').fill('도쿄');
    await wait(page, 1200);
    const tokyoRow = page.locator('[data-testid="destpicker-suggest"] button').first();
    if (await tokyoRow.count()) await tokyoRow.click({ timeout: 12000 });
    await wait(page, 800);
    await page.getByTestId('destpicker-submit').click({ timeout: 15000 });
    await wait(page, 2600);
    rec('회귀', '도쿄로 변경 → 일본 도쿄/JPY', (await destOf(page)) === '일본 도쿄' && (await currencyOf(page)) === 'JPY', `${await destOf(page)}/${await currencyOf(page)}`);
    const tBadge = await localBadge(page);
    rec('회귀', `도쿄 현지 시각(${tzParts('Asia/Tokyo').time})`, nearTime(tBadge, tzParts('Asia/Tokyo').time), tBadge);
    await shot(page, '08_tokyo_regression');

    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    rec('레이아웃', '390px 가로 스크롤 없음', noOverflow, '');
    rec('콘솔', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } finally {
    const cleanup = await deleteTestAccount(page, NAME);
    rec('정리', '테스트 계정 삭제', cleanup === 200 || cleanup === 204, `HTTP ${cleanup}`);
    await browser.close();
    if (server) await server.close();
  }

  const failed = results.filter((r) => !r.ok);
  const payload = {
    version: 'v22.5',
    base: LIVE ? BASE : 'local preview 4225',
    viewport: '390x844',
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    shots,
    results,
  };
  const out = path.join(ROOT, LIVE ? 'v225-live-results.json' : 'v225-results.json');
  writeFileSync(out, JSON.stringify(payload, null, 1));
  console.log(`\nUI 검사 ${results.length}건 중 ${results.length - failed.length} 통과 / ${failed.length} 실패 → ${out}`);
  if (failed.length) console.log(failed.map((f) => `- [${f.area}] ${f.name} (${f.detail})`).join('\n'));
  process.exit(failed.length ? 1 : 0);
}

main().catch((error) => {
  console.error('v225-check crashed', error);
  process.exit(1);
});
