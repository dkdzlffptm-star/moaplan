/**
 * v21.3(0.6.3) 새 일정 — 나라·도시 선택 + 해외 항공편 동시 추가 실측 (라이브 390×844)
 *
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v213-newplan-check.mjs
 *   (BASE 미지정 시 dist 프리뷰로 로컬 실행 — 같은 Supabase 를 쓰므로 게스트 계정은 끝에 지운다)
 *
 * ① 미정 — 예전처럼 가볍게 생성(항공편 영역 없음, 목적지 미설정)
 * ② 국내(제주) — 칩으로 고르면 KRW · 항공편 영역 숨김 · 생성 후 국내 지도(카카오 탭)
 * ③ 해외(일본 오사카) — 항공편 토글 노출 · KE723 조회 → 공항 일정 자동 추가 · JPY · 해외 지도 · 기사님 화면 日本語
 * ④ 나라·도시 직접 입력 검색(다낭·타이베이 등) · 기존 빠른 시작 유지
 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4199;
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'v213' : 'v213_local');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label}${detail ? ` — ${detail}` : ''}`);
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
const shot = async (name) => {
  const file = path.join(ROOT, `${PREFIX}_${name}.png`);
  await page.waitForTimeout(350);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  return file;
};
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const count = async (testId) => page.locator(`[data-testid="${testId}"]`).count();
const openNewPlan = async () => {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  await page.getByTestId('newplan-manual').click({ timeout: 8000 });
  await page.waitForTimeout(600);
};
const ensureMapOpen = async () => {
  if ((await page.locator('[data-map-scope]').count()) > 0) return;
  const toggle = page.getByRole('button', { name: /지도 열기/ });
  if (await toggle.count()) {
    await toggle.first().click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
};

try {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 14; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
  }
  const stamp = String(Date.now()).slice(-5);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`여행${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`v213${stamp}`).catch(() => undefined);
    await page.waitForTimeout(500);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(5000);
  }
  await page.waitForTimeout(1800);
  rec('0', '게스트 진입', true, BASE);

  /* ───────────────────────── ① 새 일정 화면 구조 + 미정 */
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(900);
  rec(
    'N1',
    '빠른 시작 3종 유지(오늘·이번 주말·2박 3일)',
    (await count('newplan-preset-today')) === 1 && (await count('newplan-preset-weekend')) === 1 && (await count('newplan-preset-trip')) === 1,
    '',
  );
  await page.getByTestId('newplan-manual').click({ timeout: 8000 });
  await page.waitForTimeout(600);
  const scopeButtons = (await count('newplan-dest-scope-none')) + (await count('newplan-dest-scope-domestic')) + (await count('newplan-dest-scope-overseas'));
  rec('N2', '목적지 구분 — 미정·국내·해외 3택', scopeButtons === 3, `${scopeButtons}개`);
  // v22.9: '미정'이어도 1탭 인기 도시 칩(서울·부산·제주·도쿄·오사카)은 보인다 — 도시 선택을 숨기지 않는다.
  rec(
    'N3',
    '미정 — 인기 도시 칩은 노출(1탭 선택) · 항공편 영역은 숨김',
    (await count('newplan-dest-chips')) === 1 && (await count('newplan-flight-section')) === 0,
    `chips=${await count('newplan-dest-chips')} flight=${await count('newplan-flight-section')}`,
  );
  await page.locator('#plan-title').fill('미정 검증');
  await shot('01_newplan_default');
  await page.getByTestId('newplan-submit').click({ timeout: 8000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(2800);
  const noneBody = await body();
  const nonePlan = await page.evaluate(() => {
    const el = document.querySelector('[data-plan-destination]');
    return { destination: el?.getAttribute('data-plan-destination') ?? null, currency: el?.getAttribute('data-plan-currency') ?? null };
  });
  rec(
    'N4',
    '미정 — 목적지 없이 바로 생성(목적지 미정 · KRW · 환율 바 없음)',
    nonePlan.destination === '' && nonePlan.currency === 'KRW' && /미정 검증/.test(noneBody) && !/원화 사용|1 JPY/.test(noneBody),
    JSON.stringify(nonePlan),
  );
  await shot('02_created_none');

  /* ───────────────────────── ② 국내(제주) */
  await openNewPlan();
  await page.getByTestId('newplan-dest-scope-domestic').click({ timeout: 6000 });
  await page.waitForTimeout(400);
  const domesticChips = await page.evaluate(() =>
    ['seoul', 'busan', 'jeju', 'gangneung'].map((id) => Boolean(document.querySelector(`[data-testid="newplan-dest-${id}"]`))),
  );
  rec('D1', '국내 칩 — 서울·부산·제주·강릉', domesticChips.every(Boolean), JSON.stringify(domesticChips));
  await page.getByTestId('newplan-dest-jeju').click({ timeout: 6000 });
  await page.waitForTimeout(400);
  const jejuSummary = await page.getByTestId('newplan-dest-summary').innerText().catch(() => '');
  rec('D2', '국내(제주) — 요약에 제주 + ₩ KRW', /제주/.test(jejuSummary) && /KRW/.test(jejuSummary), jejuSummary);
  rec('D3', '국내 — 항공편 영역은 숨김', (await count('newplan-flight-section')) === 0, '');
  await page.locator('#plan-title').fill('제주 검증');
  await shot('03_newplan_domestic');
  await page.getByTestId('newplan-submit').click({ timeout: 8000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(2800);
  const jejuBody = await body();
  const jejuPlan = await page.evaluate(() => {
    const el = document.querySelector('[data-plan-destination]');
    return { destination: el?.getAttribute('data-plan-destination') ?? null, currency: el?.getAttribute('data-plan-currency') ?? null };
  });
  rec('D4', '국내 생성 — 목적지 "제주" · 통화 KRW', jejuPlan.destination === '제주' && jejuPlan.currency === 'KRW' && /제주 검증/.test(jejuBody), JSON.stringify(jejuPlan));
  // 국내 Day 에 장소를 하나 넣어야 지도가 그려진다(빈 Day 는 지도 대신 '이 날은 아직 일정이 없어요').
  if (await count('timeline-add-place')) {
    await page.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
  } else {
    // v22.0 부터 빈 Day 는 하단 바 대신 빈 상태 카드의 '첫 장소 추가'를 쓴다.
    await page.getByText('첫 장소 추가').first().click({ timeout: 8000 }).catch(() => undefined);
  }
  await page.waitForTimeout(1600);
  const jejuSearch = page.locator('input[placeholder*="장소명, 지역으로 검색"], input[placeholder*="한국 장소·지역으로 검색"]').first();
  if (await jejuSearch.count()) {
    await jejuSearch.fill('협재');
    await page.waitForTimeout(4000);
    await page.getByText('협재 해변').first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(900);
  }
  rec('D5a', '국내 Day 에 장소 추가(지도 확인용)', (await page.locator('#place-title').count()) > 0 || (await page.locator('input[id="place-title"]').count()) > 0, '');
  // 장소 정보 화면이면 바로 저장
  const addBtn = page.getByRole('button', { name: /이 장소 추가/ });
  if (await addBtn.count()) {
    await addBtn.first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(3500);
  }
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(1200);
  await ensureMapOpen();
  const domesticScope = await page.locator('[data-map-scope]').first().getAttribute('data-map-scope').catch(() => null);
  rec('D5', '국내 지도 — 국내 범위(카카오맵 선택 가능)', domesticScope === 'domestic' && (await count('map-provider-kakao')) > 0, `scope=${domesticScope} kakao=${await count('map-provider-kakao')}`);
  await shot('04_created_domestic');

  /* ───────────────────────── ③ 해외(일본 오사카) + 항공편 */
  await openNewPlan();
  await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 6000 });
  await page.waitForTimeout(400);
  const overseasChips = await page.evaluate(() =>
    ['osaka', 'tokyo', 'fukuoka', 'danang', 'bangkok', 'taipei', 'newyork', 'paris'].map((id) =>
      Boolean(document.querySelector(`[data-testid="newplan-dest-${id}"]`)),
    ),
  );
  rec('O1', '해외 칩 — 오사카·도쿄·후쿠오카·다낭·방콕·타이베이·뉴욕·파리', overseasChips.every(Boolean), JSON.stringify(overseasChips));
  await page.getByTestId('newplan-dest-osaka').click({ timeout: 6000 });
  await page.waitForTimeout(500);
  const osakaSummary = await page.getByTestId('newplan-dest-summary').innerText().catch(() => '');
  rec(
    'O2',
    '해외(오사카) — 요약에 일본 오사카 · ¥ JPY · 도착 공항 KIX · 기사님 日本語',
    /일본 오사카/.test(osakaSummary) && /JPY/.test(osakaSummary) && /KIX/.test(osakaSummary) && /日本語/.test(osakaSummary),
    osakaSummary,
  );
  rec('O3', '해외 — 항공편 함께 넣기 토글 노출', (await count('newplan-flight-toggle')) === 1, '');
  await shot('05_newplan_overseas');
  await page.getByTestId('newplan-flight-toggle').click({ timeout: 6000 });
  await page.waitForTimeout(500);
  const arrPrefill = await page.getByTestId('newplan-flight-arr').inputValue().catch(() => '');
  rec('O4', '항공편 펼치면 도착 공항이 목적지 공항으로 미리 채워짐', /KIX/.test(arrPrefill), arrPrefill);
  await page.getByTestId('newplan-flight-code').fill('KE723');
  await page.getByTestId('newplan-flight-lookup').click({ timeout: 6000 });
  await page.waitForTimeout(700);
  const dep = await page.getByTestId('newplan-flight-dep').inputValue().catch(() => '');
  const depTime = await page.getByTestId('newplan-flight-dep-time').inputValue().catch(() => '');
  const arr = await page.getByTestId('newplan-flight-arr').inputValue().catch(() => '');
  const arrTime = await page.getByTestId('newplan-flight-arr-time').inputValue().catch(() => '');
  rec('O5', '편명 조회 — 출발·도착 공항/시간 자동 입력', /ICN/.test(dep) && /KIX/.test(arr) && depTime === '09:00' && arrTime === '10:50', `${dep} ${depTime} → ${arr} ${arrTime}`);
  await page.locator('#plan-title').fill('오사카 검증');
  await shot('06_newplan_flight_filled');
  await page.getByTestId('newplan-submit').click({ timeout: 10000 });
  await page.waitForURL(/#\/plan\//, { timeout: 35000 }).catch(() => undefined);
  await page.waitForTimeout(3200);
  const osakaBody = await body();
  rec('O6', '해외 생성 — 목적지 "일본 오사카" 저장', /일본 오사카/.test(osakaBody), osakaBody.slice(0, 140));
  rec('O7', '해외 생성 — 환율 바가 JPY(1 JPY = …원)', /1 JPY/.test(osakaBody) && /1 JPY\s*=\s*[\d.,]+\s*원/.test(osakaBody), (osakaBody.match(/1 JPY[^원]*원/) ?? [''])[0]);
  const timeline = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-item-id]')];
    return cards.slice(0, 4).map((el) => (el.innerText || '').replace(/\s+/g, ' ').slice(0, 60));
  });
  const airportRows = await page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((el) => el.children.length === 0)
      .map((el) => (el.textContent || '').trim())
      .filter((text) => /인천국제공항 출발|간사이국제공항 도착/.test(text))
      .slice(0, 4),
  );
  rec('O8', '항공편 카드 저장', /KE723/.test(osakaBody) && /간사이국제공항/.test(osakaBody), '');
  rec('O9', '출발·도착 공항 일정 자동 추가', airportRows.length >= 2, JSON.stringify(airportRows));
  const ordered = await page.evaluate(() => {
    const texts = [...document.querySelectorAll('[data-item-id]')].map((el) => (el.innerText || '').replace(/\s+/g, ' '));
    const depIdx = texts.findIndex((t) => /인천국제공항 출발/.test(t));
    const arrIdx = texts.findIndex((t) => /간사이국제공항 도착/.test(t));
    return { depIdx, arrIdx, first: texts[0]?.slice(0, 40) ?? '' };
  });
  rec('O10', '공항 일정이 시간순(출발 → 도착)으로 배치', ordered.depIdx >= 0 && ordered.arrIdx > ordered.depIdx, JSON.stringify(ordered));
  const driverLang = await page.evaluate(() => localStorage.getItem('moaplan.driverLang.v1'));
  rec('O11', '기사님 화면 기본 언어가 일본어(ja)로 저장', driverLang === 'ja', String(driverLang));
  await ensureMapOpen();
  const overseasScope = await page.locator('[data-map-scope]').first().getAttribute('data-map-scope').catch(() => null);
  rec('O12', '해외 지도 — 카카오맵 탭 숨김(구글/기본 지도)', overseasScope === 'overseas' && (await count('map-provider-kakao')) === 0, `scope=${overseasScope}`);
  await shot('07_created_flight');

  /* ───────────────────────── ③-b 해외 검색 연동 (목적지 근처 우선) */
  await page.getByTestId('timeline-add-place').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const searchInput = page
    .locator('input[placeholder*="장소명, 지역으로 검색"], input[placeholder*="현지 장소·주소 검색"], input[placeholder*="한국 장소·지역으로 검색"]')
    .first();
  if (await searchInput.count()) {
    await searchInput.fill('도톤보리');
    await page.waitForTimeout(6500);
    const searchBody = await body();
    const remoteRows = await page.locator('[data-testid="place-remote-result"]').count();
    const overseasLabel = /해외 장소 검색 결과|전세계 장소 검색 중/.test(searchBody);
    rec(
      'O13',
      '해외 일정 장소 검색 — "도톤보리"가 해외 결과로 표시(목적지 오사카 연동)',
      remoteRows > 0 && overseasLabel && /도톤보리/.test(searchBody),
      `${remoteRows}건 · ${searchBody.slice(0, 160)}`,
    );
    await shot('08_overseas_search');
  } else {
    rec('O13', '해외 일정 장소 검색 — 검색창 진입', false, '검색 입력 없음');
  }
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(600);

  /* ───────────────────────── ④ 직접 입력 검색 + 빠른 시작 유지 */
  await openNewPlan();
  await page.getByTestId('newplan-dest-scope-overseas').click({ timeout: 6000 });
  await page.getByTestId('newplan-dest-input').fill('다낭');
  await page.waitForTimeout(600);
  const suggestCount = await page.locator('[data-testid^="newplan-dest-suggest-"]').count();
  rec('S1', '직접 입력 "다낭" — 나라·도시 추천 표시', suggestCount > 0, `${suggestCount}건`);
  const firstSuggest = page.locator('[data-testid^="newplan-dest-suggest-"]').first();
  if (suggestCount > 0) await firstSuggest.click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  const danangSummary = await page.getByTestId('newplan-dest-summary').innerText().catch(() => '');
  rec('S2', '추천 선택 — 베트남 다낭 · VND', /다낭/.test(danangSummary) && /VND/.test(danangSummary), danangSummary);
  await shot('09_newplan_search');

  // 사전에 있는 다른 도시(프라하)를 직접 입력 — 통화까지 함께 정해지는지
  await page.getByTestId('newplan-dest-input').fill('프라하');
  await page.waitForTimeout(600);
  const pragueSuggest = page.locator('[data-testid="newplan-dest-suggest-prague"]');
  if (await pragueSuggest.count()) await pragueSuggest.click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  const pragueSummary = await page.getByTestId('newplan-dest-summary').innerText().catch(() => '');
  rec('S3', '직접 입력 "프라하" — 체코 프라하 · CZK', /프라하/.test(pragueSummary) && /CZK/.test(pragueSummary), pragueSummary);

  // 빠른 시작(미정)이 여전히 1탭으로 만들어지는지
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  await page.getByTestId('home-new-plan').click({ timeout: 10000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-preset-today').click({ timeout: 8000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  rec('Q1', '빠른 시작(오늘) 1탭 생성 유지', /#\/plan\//.test(page.url()), page.url());
} catch (error) {
  rec('run', '스크립트 실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error.png`) }).catch(() => undefined);
} finally {
  // 로컬(dist) 실행도 같은 Supabase를 쓰므로 계정이 생긴다 — 라이브/로컬 모두 지운다.
  try {
    const env = {};
    for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
      if (m) env[m[1]] = m[2].trim();
    }
    const token = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k || !k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          if (v.access_token) return v.access_token;
        } catch {
          /* ignore */
        }
      }
      return '';
    });
    if (token) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log(`게스트 계정 삭제: HTTP ${res.status}`);
    }
  } catch (error) {
    console.log('게스트 삭제 실패', error instanceof Error ? error.message.split('\n')[0] : error);
  }
  await browser.close();
  if (server) await server.httpServer.close();
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v21.3 새 일정 나라·도시·항공편 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${consoleErrors.length}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
}
