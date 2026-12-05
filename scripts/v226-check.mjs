/**
 * v22.6 (0.7.6) — 제미나이 교차검증으로 고친 논리·UX 결함의 390×844 실측 검사.
 *
 *   node scripts/v226-check.mjs                                  # 로컬 dist · vite preview(4227)
 *   node scripts/v226-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역: ① 지도 '주변 추천 스팟'이 목적지(레이캬비크)와 무관한 도시(파리 에펠탑 등)를 띄우지 않음 + 국내 회귀
 *      ② 역지오코딩 실패 시 주소에 위경도가 찍히지 않음
 *      ③ 만들 때 임의로 넣던 '남은 예산 80만원' 제거 · 정산 탭 '예산 설정'
 *      ④ 공유 미리보기(비로그인)에 현지 시각·통화·안내 + 일정이 첫 화면에 보임
 *      ⑤ 목적지 변경 시트가 현재 도시를 다시 '설정'하지 않음
 *      ⑥ 해외 일정 장소 검색 힌트·자주 찾는 곳이 목적지 기준
 *      ⑦ 지출 항목 예시가 중립 문구 / 여행 제목 칩 / 1곳일 때 동선 합계 표기
 *      ⑧ 콘솔 오류 0 · 390px 가로 스크롤 없음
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
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};

const body = async (target) => (await target.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (target, name) => {
  const file = path.join(ROOT, `v226_${name}.png`);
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
  await wait(target, 1800);
  await target.getByTestId('profile-save').click().catch(() => undefined);
  const deadline = Date.now() + 25000;
  while (Date.now() < deadline) {
    if (!(await target.getByTestId('profile-name').count())) return true;
    await wait(target, 700);
  }
  return false;
}

async function signIn(target, name, handle) {
  await target.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(target, 2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await target
      .getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ })
      .first()
      .click({ timeout: 45000 })
      .catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await target.getByTestId('profile-name').count()) {
        await ensureProfile(target, name, handle);
        await wait(target, 2500);
        if (await target.getByTestId('home-new-plan').count()) return true;
        if (!(await target.getByTestId('profile-name').count())) return true;
      }
      if ((await target.getByTestId('home-new-plan').count()) && !(await target.getByTestId('profile-name').count())) return true;
      await wait(target, 1200);
    }
  }
  return false;
}

async function openHome(target) {
  await target.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(target, 2400);
  if (await target.getByTestId('tour-overlay').count()) {
    await target.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
    await wait(target, 500);
  }
}

async function openNewPlanForm(target, title) {
  await openHome(target);
  await target.getByTestId('home-new-plan').click({ timeout: 25000 });
  await wait(target, 900);
  await target.getByTestId('newplan-manual').click({ timeout: 15000 });
  await wait(target, 800);
  if (title) await target.locator('#plan-title').fill(title);
}


async function pickSuggestion(target, prefer, opts = {}) {
  const deadline = Date.now() + (opts.timeout ?? 25000);
  const anyRow = target.locator('[data-testid="newplan-dest-suggest"] button, [data-testid^="newplan-dest-global-"]');
  let texts = [];
  while (Date.now() < deadline) {
    const count = await anyRow.count();
    texts = [];
    for (let i = 0; i < count; i += 1) texts.push((await anyRow.nth(i).innerText().catch(() => '')).replace(/\s+/g, ' '));
    const idx = texts.findIndex((t) => prefer.test(t));
    if (idx >= 0) {
      await anyRow.nth(idx).click({ timeout: 15000 });
      await wait(target, 1400);
      return { ok: true, chosen: texts[idx], texts };
    }
    await wait(target, 700);
  }
  return { ok: false, chosen: '', texts };
}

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

const tzTime = (tz) => {
  const parts = {};
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date())) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
  return `${String(hour).padStart(2, '0')}:${parts.minute}`;
};
const nearTime = (text, hhmm) => {
  if (!text) return false;
  if (text.includes(hhmm)) return true;
  const [h, m] = hhmm.split(':').map(Number);
  const shift = (delta) => {
    const t = (((h * 60 + m + delta) % 1440) + 1440) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  };
  return text.includes(shift(1)) || text.includes(shift(-1));
};

/** 관리자 API 로 남은 계정을 확인한다(삭제 뒤 검증용). */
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

async function deleteTestAccount(target) {
  try {
    const env = Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
        .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
    );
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
  if (!LIVE) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4227, strictPort: true }, logLevel: 'error' });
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
  const NAME = `검증${stamp}`;
  const HANDLE = `v226${stamp}`;

  const signed = await signIn(page, NAME, HANDLE);
  rec('계정', '게스트 로그인·프로필 저장', signed, `${NAME}/${HANDLE}`);

  try {
    // ===========================================================
    // 1. 해외(레이캬비크) 일정 — 지도 '주변 추천 스팟'
    // ===========================================================
    await openNewPlanForm(page, `레이캬비크 ${stamp}`);
    await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 12000 });
    await wait(page, 500);
    await page.getByTestId('newplan-dest-input').fill('레이캬비크');
    const picked = await pickSuggestion(page, /레이캬비크/, { timeout: 40000 });
    rec('해외 일정', '레이캬비크 검색 결과 선택', picked.ok, picked.chosen);
    rec('해외 일정', '여행 종류로 자동 전환', (await page.getByRole('button', { name: '여행', exact: true }).count()) > 0, '');
    const travelChips = (await body(page)).slice(0, 4000);
    rec('해외 일정', '제목 칩이 여행용(주말 여행·휴가)', /주말 여행/.test(travelChips) && /휴가/.test(travelChips), '');
    rec('해외 일정', '여행인데 일상 칩(데이트·가족 외식) 없음', !/가족 외식/.test(travelChips), '');
    await shot(page, '01_newplan_travel_chips');
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    const created = await waitPlan(page);
    rec('해외 일정', '일정 생성', created, page.url());

    // 예산 미설정
    rec('예산', "만들자마자 '남은 예산 80만원' 없음", (await page.getByTestId('budget-chip').count()) === 0, (await page.getByTestId('budget-chip').innerText().catch(() => '')).slice(0, 80));
    await page.getByTestId('plan-subtab-split').click({ timeout: 12000 });
    await wait(page, 1400);
    const splitText = await body(page);
    rec('예산', "정산 탭에 '목표 예산 없음'", /목표 예산 없음/.test(splitText), '');
    rec('예산', "정산 탭에 '예산 설정' 버튼", (await page.getByTestId('split-budget-edit').innerText().catch(() => '')).includes('예산 설정'), await page.getByTestId('split-budget-edit').innerText().catch(() => ''));
    await shot(page, '02_split_no_budget');
    await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 });
    await wait(page, 1000);

    // 지도 선택 시트 — 주변 추천 스팟
    await page.getByTestId('map-add-place-empty').click({ timeout: 15000 }).catch(async () => {
      await page.getByTestId('timeline-add-place').click({ timeout: 15000 }).catch(() => undefined);
    });
    await wait(page, 3200);
    const nearbyText = (await page.getByTestId('map-picker-nearby').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('지도 추천', '레이캬비크에서 파리 에펠탑이 뜨지 않음', !/파리 에펠탑|방콕 왓아룬|연남동/.test(nearbyText), nearbyText.slice(0, 160));
    rec('지도 추천', '추천 스팟이 없으면 안내 문구', (await page.getByTestId('map-picker-nearby-empty').count()) === 1, nearbyText.slice(0, 120));
    const pickerPlaceholder = await page.getByTestId('map-picker-search').getAttribute('placeholder').catch(() => '');
    rec('지도 추천', '검색 힌트가 현지 기준', /현지/.test(pickerPlaceholder || ''), pickerPlaceholder || '');
    await shot(page, '03_mappicker_nearby_empty');

    // 역지오코딩 실패 시 주소에 위경도 금지
    await page.getByTestId('map-picker-center').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 2600);
    await page.getByTestId('map-picker-name').fill('할그림스키르카 교회').catch(() => undefined);
    await wait(page, 400);
    const saveBtn = page.getByRole('button', { name: /Day 1 .*일정에 추가/ }).first();
    await saveBtn.click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 2800);
    await closeSheets(page);
    await wait(page, 1200);
    const cardText = await body(page);
    rec('주소', '카드에 위경도(64.14…)가 주소로 찍히지 않음', !/6\d\.\d{4,}\s*,\s*-?\d/.test(cardText), (cardText.match(/-?\d{1,3}\.\d{4,},\s*-?\d{1,3}\.\d{4,}/) ?? [''])[0]);
    rec('동선', "장소 1곳이면 '총 0m' 대신 '장소 1곳'", !/총\s*0m/.test(cardText), (cardText.match(/총\s*\d+m|장소 \d+곳/) ?? [''])[0]);
    await shot(page, '04_timeline_no_coords');

    // 장소 검색 시트 — 해외 힌트
    await page.getByTestId('timeline-add-place').click({ timeout: 15000 }).catch(() => undefined);
    await wait(page, 2600);
    const sheetText = await body(page);
    rec('장소 검색', "해외 일정은 '이 여행지에서 찾기'", /이 여행지에서 찾기/.test(sheetText), '');
    rec('장소 검색', '자주 찾는 국내 기본값(성수·오사카·제주) 없음', !/자주 찾는 장소/.test(sheetText), '');
    rec('장소 검색', '현지어·영문 힌트', (await page.getByTestId('place-overseas-hint').count()) === 1, '');
    await shot(page, '05_place_search_overseas');
    await closeSheets(page);
    await wait(page, 900);

    // 지출 항목 예시 — 중립 문구
    await page.getByTestId('plan-subtab-split').click({ timeout: 12000 });
    await wait(page, 1200);
    await page.getByTestId('split-empty-add').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1400);
    const expensePlaceholder = await page.locator('#exp-title').getAttribute('placeholder').catch(() => '');
    rec('지출', "'난바 호텔 2박' 예시가 사라지고 중립 문구", /숙소, 현지 식당, 투어비/.test(expensePlaceholder || '') && !/난바/.test(expensePlaceholder || ''), expensePlaceholder || '');
    await closeSheets(page);
    await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 });
    await wait(page, 1000);

    // ===========================================================
    // 2. 목적지 변경 시트 — 현재 도시를 다시 '설정'하지 않음
    // ===========================================================
    await page.getByTestId('plan-destination-open').click({ timeout: 12000 });
    await wait(page, 1300);
    const submitBefore = page.getByTestId('destpicker-submit');
    const labelBefore = (await submitBefore.innerText().catch(() => '')).replace(/\s+/g, ' ');
    const disabledBefore = await submitBefore.isDisabled().catch(() => false);
    rec('목적지 변경', "현재 목적지면 '지금 목적지예요' + 비활성", /지금 목적지/.test(labelBefore) && disabledBefore, `${labelBefore} / disabled=${disabledBefore}`);
    await shot(page, '06_destpicker_current');
    await page.getByTestId('destpicker-input').fill('도쿄');
    await wait(page, 1200);
    const tokyoRow = page.locator('[data-testid="destpicker-suggest"] button').first();
    if (await tokyoRow.count()) await tokyoRow.click({ timeout: 12000 });
    await wait(page, 800);
    const labelAfter = (await submitBefore.innerText().catch(() => '')).replace(/\s+/g, ' ');
    const disabledAfter = await submitBefore.isDisabled().catch(() => true);
    rec('목적지 변경', '다른 도시를 고르면 다시 설정 가능', !disabledAfter && /도쿄/.test(labelAfter), `${labelAfter} / disabled=${disabledAfter}`);
    await closeSheets(page);
    await wait(page, 800);

    // ===========================================================
    // 3. 공유 미리보기(비로그인) — 현지 시각·통화·첫 화면
    // ===========================================================
    await page.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 1600);
    const linkText = (await page.getByTestId('share-link-text').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    rec('공유', '초대 링크 생성', /https?:\/\//.test(linkText), linkText.slice(0, 90));
    await closeSheets(page);
    await wait(page, 700);

    if (/https?:\/\//.test(linkText)) {
      const guestCtx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: 'ko-KR',
        timezoneId: 'Asia/Seoul',
      });
      await guestCtx.addInitScript(() => {
        try {
          localStorage.setItem('moaplan:tour:optout', '1');
        } catch {
          /* ignore */
        }
      });
      const guest = await guestCtx.newPage();
      await guest.goto(linkText, { waitUntil: 'domcontentloaded' });
      await wait(guest, 3800);
      const guestBody = await body(guest);
      const localBadge = (await guest.getByTestId('share-local-time').innerText().catch(() => '')).replace(/\s+/g, ' ');
      rec('공유 미리보기', '현지 시각 배지 표시', /레이캬비크/.test(localBadge) && /현지/.test(localBadge), localBadge);
      rec('공유 미리보기', `현지 시각이 Atlantic/Reykjavik(${tzTime('Atlantic/Reykjavik')})`, nearTime(localBadge, tzTime('Atlantic/Reykjavik')), localBadge);
      rec('공유 미리보기', '한국보다 9시간 느림 표기', /9시간 느림/.test(localBadge), localBadge);
      const currency = (await guest.getByTestId('share-currency').innerText().catch(() => '')).replace(/\s+/g, ' ');
      rec('공유 미리보기', '통화 ISK·환율 표시', /ISK/.test(currency), currency);
      rec('공유 미리보기', '아래 시간이 현지 시각이라는 안내', (await guest.getByTestId('share-local-time-note').count()) === 1, '');
      // 첫 화면(참여 폼보다 일정이 위) — Day 탭과 장소 카드가 첫 844px 안에 보이는지
      const dayTabBox = await guest.getByRole('button', { name: /^Day 1/ }).first().boundingBox().catch(() => null);
      const joinBox = await guest.getByTestId('share-live-panel').boundingBox().catch(() => null);
      rec(
        '공유 미리보기',
        '첫 화면에 일정(Day)이 보이고 참여 폼은 아래',
        Boolean(dayTabBox) && dayTabBox.height > 0 && dayTabBox.y < 700 && Boolean(joinBox) && joinBox.y > dayTabBox.y,
        `day.y=${dayTabBox?.y} join.y=${joinBox?.y}`,
      );
      rec('공유 미리보기', '일정 장소 카드가 첫 화면에 보임', /할그림스키르카 교회/.test(guestBody), '');
      await guest.screenshot({ path: path.join(ROOT, 'v226_07_share_guest.png'), timeout: 25000 }).catch(() => undefined);
      shots.push(path.join(ROOT, 'v226_07_share_guest.png'));
      await guestCtx.close();
    }

    // ===========================================================
    // 4. 국내(성수) 회귀 — 주변 추천 스팟은 그대로 보여 준다
    // ===========================================================
    await openNewPlanForm(page, `성수 ${stamp}`);
    await page.getByTestId('newplan-dest-scope-domestic').click({ timeout: 12000 }).catch(() => undefined);
    await wait(page, 500);
    await page.getByTestId('newplan-submit').click({ timeout: 15000 });
    await waitPlan(page);
    await page.getByTestId('map-add-place-empty').click({ timeout: 15000 }).catch(() => undefined);
    await wait(page, 3000);
    const domNearby = (await page.getByTestId('map-picker-nearby').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('국내 회귀', '국내 일정에서는 주변 추천 스팟이 그대로', (await page.getByTestId('map-picker-nearby-empty').count()) === 0 && domNearby.length > 6, domNearby.slice(0, 140));
    await shot(page, '08_domestic_nearby');
    await closeSheets(page);

    // 390px 가로 스크롤
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    rec('레이아웃', '390px 가로 스크롤 없음', overflow <= 2, `overflow=${overflow}px`);
  } catch (error) {
    rec('진행', '검사 중 예외 없이 완료', false, String(error).slice(0, 300));
    await shot(page, '99_error');
  }

  // 콘솔 오류
  rec('콘솔', '콘솔 오류 0', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 400));

  // 테스트 계정 정리
  const cleanup = await deleteTestAccount(page);
  console.log(`cleanup account: ${cleanup}`);

  const out = {
    version: 'v22.6',
    base: BASE,
    at: new Date().toISOString(),
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    shots,
    results,
  };
  const file = path.join(ROOT, LIVE ? 'v226-live-results.json' : 'v226-results.json');
  writeFileSync(file, JSON.stringify(out, null, 1));
  console.log(`\n${LIVE ? '라이브' : '로컬'} 검사 ${out.total}건 중 ${out.passed} 통과 / ${out.failed} 실패 → ${file}`);

  await browser.close();
  if (server) await server.close();
  if (out.failed) process.exit(1);
}

main().catch((error) => {
  console.error('v226 check crashed', error);
  process.exit(1);
});
