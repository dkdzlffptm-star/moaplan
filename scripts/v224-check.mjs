/**
 * v22.4 (0.7.4) 필리핀 통화·나팔링 한글 검색 — 390×844 실측 UI 검사.
 *
 *   node scripts/v224-check.mjs                                   # 로컬 dist(4224) · vite preview
 *   node scripts/v224-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: 새 일정에서 '보홀' 선택 → 목적지 '필리핀 보홀'·PHP·도착 공항 TAG·현지 시각(Asia/Manila) /
 *      '필리핀 전체' 선택 → PHP·현지 시각, 공항은 도시에서 고르게 안내 /
 *      '나팔링' 검색 → 1페이지 첫 결과가 보홀 나팔링(Napaling, Philippines) → 타임라인 추가 /
 *      보관함에서도 '나팔링' 검색 / 도쿄로 목적지 변경 회귀(JPY) / 390px 가로 스크롤·콘솔 오류.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4224').replace(/\/$/, '');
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
  const file = path.join(ROOT, `v224_${name}.png`);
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
  await ensureProfile(target, `보홀${stamp}`, `bh${stamp}`);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

async function resetPlanView(target) {
  const m = target.url().match(/#\/plan\/([^/?#]+)/);
  if (!m) return;
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 1400);
  await target.goto(`${BASE}/#/plan/${m[1]}`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(target, 2400);
}

/** 새 일정 — 해외 목적지를 검색해 고른 뒤 만든다. 선택한 제안 텍스트를 돌려준다. */
async function createPlanWithDestination(target, title, query, prefer) {
  await openHome(target);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(target, 900);
  await target.getByTestId('newplan-manual').click({ timeout: 15000 });
  await wait(target, 800);
  await target.locator('#plan-title').fill(title);
  await target.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
  await wait(target, 500);
  await target.getByTestId('newplan-dest-input').fill(query);
  await wait(target, 900);
  const rows = target.locator('[data-testid="newplan-dest-suggest"] button');
  const count = await rows.count();
  let index = 0;
  let chosen = '';
  if (prefer) {
    for (let i = 0; i < count; i += 1) {
      const text = (await rows.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' ');
      if (prefer.test(text)) {
        index = i;
        chosen = text;
        break;
      }
    }
  }
  if (!chosen) chosen = (await rows.nth(index).innerText().catch(() => '')).replace(/\s+/g, ' ');
  if (!count) return { created: false, count, chosen: '' };
  await rows.nth(index).click({ timeout: 15000 });
  await wait(target, 900);
  const summary = (await target.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
  await target.getByTestId('newplan-submit').click({ timeout: 15000 });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(target.url())) await wait(target, 900);
  await wait(target, 2200);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 600);
  }
  return { created: /#\/plan\//.test(target.url()), count, chosen, summary };
}

/** 장소 추가 — 검색 후 결과를 고른다. */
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
  const deadline = Date.now() + 35000;
  let found = 0;
  while (Date.now() < deadline) {
    found = await target.getByTestId('place-remote-result').count();
    if (found > 0) break;
    await wait(target, 900);
  }
  if (found === 0) {
    const google = await target.getByTestId('place-google-maps-search').count();
    const emptyText = (await target.locator('[data-testid="place-remote-results"]').innerText().catch(() => '')).replace(/\s+/g, ' ');
    await shot(target, '99_no_result');
    await closeSheets(target);
    return { added: false, results: 0, google, emptyText };
  }
  const rows = target.getByTestId('place-remote-result');
  const results = await rows.count();
  let pickIndex = opts.index ?? 0;
  const texts = [];
  for (let i = 0; i < results; i += 1) texts.push((await rows.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' '));
  if (opts.prefer) {
    for (let i = 0; i < results; i += 1) {
      if (opts.prefer.test(texts[i])) {
        pickIndex = i;
        break;
      }
    }
  }
  const chosenText = texts[pickIndex];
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
  await wait(target, 2200);
  await closeSheets(target);
  await wait(target, 900);
  return { added: true, results: found, chosen: chosenText, pickIndex, texts };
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
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4224, strictPort: true }, logLevel: 'error' });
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
  const NAME = `보홀${stamp}`;
  const HANDLE = `bh${stamp}`;
  const signed = await signIn(page, NAME, HANDLE);
  rec('계정', '게스트 로그인·프로필 저장', signed, `${NAME}/${HANDLE}`);

  try {
    // ===========================================================
    // 1. 새 일정 — '보홀' 검색 → 필리핀 보홀 · PHP · TAG
    // ===========================================================
    const bohol = await createPlanWithDestination(page, `보홀 ${stamp}`, '보홀', /보홀|Bohol/);
    rec('새 일정', '보홀 검색 결과 선택', bohol.created && Boolean(bohol.chosen), `결과 ${bohol.count}건 · 고른 결과: ${bohol.chosen}`);
    rec('새 일정', '요약에 필리핀 보홀', /필리핀 보홀/.test(bohol.summary), bohol.summary);
    rec('새 일정', '요약에 PHP(₱)', /PHP|₱/.test(bohol.summary), bohol.summary);
    rec('새 일정', '요약에 도착 공항 TAG', /TAG/.test(bohol.summary), bohol.summary);
    rec('일정 상단', '목적지 필리핀 보홀', (await destOf(page)) === '필리핀 보홀', `dest=${await destOf(page)}`);
    rec('일정 상단', '통화 PHP', (await currencyOf(page)) === 'PHP', `currency=${await currencyOf(page)}`);
    const boholBadge = (await page.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
    const manila = tzParts('Asia/Manila');
    rec('일정 상단', '현지 시각 배지(보홀 현지)', /보홀/.test(boholBadge) && /현지/.test(boholBadge), boholBadge);
    rec('일정 상단', `배지 시각이 Asia/Manila(${manila.time})`, nearTime(boholBadge, manila.time), boholBadge);
    const barText = (await page.locator('[data-testid="travelbar-destination"]').locator('..').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('환율 바', '환율 바에 ₱ PHP', /PHP|₱/.test(barText), barText.slice(0, 200));
    rec('환율 바', '기본 환율 1 PHP = 24원', /1 PHP = 24원|1 PHP = ₩24/.test(barText), barText.slice(0, 200));
    const noOverflow1 = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    rec('레이아웃', '390px 가로 스크롤 없음(보홀 일정)', noOverflow1, '');
    await shot(page, '01_bohol_plan');

    // 필리핀 나팔링 검색 — 명소 사전 1순위
    const napaling = await addPlace(page, '나팔링', { prefer: /나팔링|Napaling|Philippines|필리핀/ });
    rec('나팔링 검색', '검색 결과 있음', napaling.added, `결과 ${napaling.results}건 · 고른 결과: ${napaling.chosen}`);
    rec('나팔링 검색', '첫 결과가 나팔링(보홀)', /나팔링|Napaling/.test(napaling.texts?.[0] ?? ''), String(napaling.texts?.[0] ?? napaling.chosen));
    rec('나팔링 검색', '첫 결과 주소가 필리핀 보홀', /Philippines|Panglao|Bohol|필리핀/i.test(napaling.texts?.[0] ?? ''), String(napaling.texts?.[0] ?? ''));
    rec('나팔링 검색', '결과가 1건 이상(주변 명소 포함 가능)', (napaling.results ?? 0) >= 1, `results=${napaling.results}`);
    await wait(page, 900);
    const timelineText = await body(page);
    rec('타임라인', '나팔링 리프가 일정에 담김', /나팔링 리프/.test(timelineText), timelineText.slice(0, 400));
    rec('타임라인', '카드에 현지 주소(Panglao)', /Panglao|Bohol|Philippines/.test(timelineText), timelineText.slice(0, 400));
    await shot(page, '02_napaling_added');

    // ===========================================================
    // 2. 보관함에서도 '나팔링' 검색
    // ===========================================================
    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await wait(page, 2600);
    const addOpen = page.getByTestId('stash-add-open');
    if (await addOpen.count()) {
      await addOpen.click({ timeout: 15000 });
      await wait(page, 900);
      await page.getByTestId('stash-add-search').fill('나팔링');
      const deadline = Date.now() + 30000;
      let rows = 0;
      while (Date.now() < deadline) {
        rows = await page.getByTestId('stash-add-result').count();
        if (rows > 0) break;
        await wait(page, 900);
      }
      const stashFirst = (await page.getByTestId('stash-add-result').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
      rec('보관함', "'나팔링' 검색 결과", rows > 0, `${rows}건 · ${stashFirst}`);
      rec('보관함', '보관함 첫 결과가 나팔링', /나팔링|Napaling/.test(stashFirst), stashFirst);
      await shot(page, '03_stash_napaling');
      await closeSheets(page);
    } else {
      rec('보관함', '보관함 장소 담기 열기', false, 'stash-add-open 없음');
    }

    // ===========================================================
    // 3. '필리핀'만 고른 일정 — 나라 전체(통화·현지 시각, 공항은 도시에서)
    // ===========================================================
    const ph = await createPlanWithDestination(page, `필리핀 ${stamp}`, '필리핀', /전체|country/i);
    rec('나라 전체', "'필리핀' 검색에 나라 전체 항목", ph.created && Boolean(ph.chosen), `결과 ${ph.count}건 · 고른 결과: ${ph.chosen}`);
    rec('나라 전체', '요약에 PHP', /PHP|₱/.test(ph.summary), ph.summary);
    rec('나라 전체', '요약에 공항 없음(도시에서 고르게)', !/TAG|CEB|MNL|MPH/.test(ph.summary), ph.summary);
    rec('나라 전체', "목적지 '필리핀'", (await destOf(page)) === '필리핀', `dest=${await destOf(page)}`);
    rec('나라 전체', '통화 PHP', (await currencyOf(page)) === 'PHP', `currency=${await currencyOf(page)}`);
    const phBadge = (await page.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('나라 전체', '현지 시각 배지(필리핀 현지)', /필리핀/.test(phBadge) && nearTime(phBadge, manila.time), phBadge);
    const phBody = await body(page);
    rec('나라 전체', '필리핀 환율 바', /PHP|₱/.test(phBody.slice(0, 900)), phBody.slice(0, 300));
    await shot(page, '04_philippines_country');

    // ===========================================================
    // 4. 목적지 변경 회귀 — 도쿄로 바꾸면 JPY·Asia/Tokyo
    // ===========================================================
    await page.getByTestId('plan-destination-open').click({ timeout: 15000 });
    await wait(page, 900);
    await page.getByTestId('destpicker-input').fill('도쿄');
    await wait(page, 900);
    const tokyoRow = page.locator('[data-testid="destpicker-suggest"] button').first();
    if (await tokyoRow.count()) await tokyoRow.click({ timeout: 12000 });
    await wait(page, 700);
    await page.getByTestId('destpicker-submit').click({ timeout: 15000 });
    await wait(page, 2200);
    rec('회귀', '도쿄로 바꾸면 목적지 일본 도쿄', (await destOf(page)) === '일본 도쿄', `dest=${await destOf(page)}`);
    rec('회귀', '통화 JPY', (await currencyOf(page)) === 'JPY', `currency=${await currencyOf(page)}`);
    const tokyoBadge = (await page.getByTestId('plan-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('회귀', '배지가 도쿄 현지 시각', /도쿄/.test(tokyoBadge) && nearTime(tokyoBadge, tzParts('Asia/Tokyo').time), tokyoBadge);
    await shot(page, '05_tokyo_regression');

    rec('콘솔', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
  } finally {
    const cleanup = await deleteTestAccount(page, NAME);
    rec('정리', '테스트 계정 삭제', cleanup === 200 || cleanup === 204, `HTTP ${cleanup}`);
    await browser.close();
    if (server) await server.close();
  }

  const failed = results.filter((r) => !r.ok);
  const payload = {
    version: 'v22.4',
    base: LIVE ? BASE : 'local preview 4224',
    viewport: '390x844',
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    shots,
    results,
  };
  const out = path.join(ROOT, LIVE ? 'v224-live-results.json' : 'v224-results.json');
  writeFileSync(out, JSON.stringify(payload, null, 1));
  console.log(`\nUI 검사 ${results.length}건 중 ${results.length - failed.length} 통과 / ${failed.length} 실패 → ${out}`);
  if (failed.length) console.log(failed.map((f) => `- [${f.area}] ${f.name} (${f.detail})`).join('\n'));
  process.exit(failed.length ? 1 : 0);
}

main().catch((error) => {
  console.error('v224-check crashed', error);
  process.exit(1);
});
