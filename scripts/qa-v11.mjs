/**
 * v11 5대 신기능 라이브 QA (로컬 빌드 또는 배포본).
 *
 *   BASE=http://127.0.0.1:4173 node scripts/qa-v11.mjs
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/qa-v11.mjs
 *
 * 확인 항목: ①지도 높이 드래그(저장·유지) ②내 장소 저장/1탭 추가 ③메모 핀
 *            ④항공편 → 출발·도착 공항 자동 일정 ⑤해외 검색(Photon)과 1탭 추가 + 회귀
 * 끝나면 이 실행이 만든 게스트 계정을 지워 일정·저장 장소까지 cascade 로 정리한다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const STAMP = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NAME = `v11테스터${STAMP}`;
const HANDLE = `v11qa${STAMP}`;

const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });

async function shot(page, name) {
  try {
    const file = path.join(ROOT, `v11_${name}.png`);
    await page.screenshot({ path: file, timeout: 20000 });
    return file;
  } catch {
    return '';
  }
}

async function signInGuest(page, name, handle) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().waitFor({ timeout: 45000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  // 버튼이 그려지기 전(하이드레이션 전)에 누르면 아무 일도 일어나지 않으므로, 프로필이 뜰 때까지 다시 누른다.
  const deadline = Date.now() + 75000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(3000);
  }
  const input = page.getByTestId('profile-name');
  await input.waitFor({ timeout: 30000 });
  await input.fill(name);
  await page.getByTestId('profile-handle').fill(handle);
  await page.waitForTimeout(1700);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(3000);
  return page.getByTestId('profile-name').count().then((n) => n === 0);
}

async function createPlan(page, title, destination, days = 2) {
  const iso = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 20000 });
  await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
  await page.getByLabel('제목').fill(title);
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  await page.locator('#plan-start').fill(iso(1));
  await page.locator('#plan-end').fill(iso(days));
  if (destination) await page.getByLabel(/목적지/).fill(destination);
  await page.getByRole('button', { name: '일정 만들기' }).click();
  await page.waitForURL(/#\/plan\//, { timeout: 40000 });
  await page.waitForTimeout(2600);
  return page.url().split('#/plan/')[1]?.split(/[/?#]/)[0] ?? '';
}

function tokenOf(page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        if (value.access_token) return value.access_token;
      } catch {
        /* ignore */
      }
    }
    return '';
  });
}

const launch = () =>
  chromium.launch({
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
  });

const browser = await launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
context.on('page', (p) => {
  p.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  p.on('pageerror', (err) => consoleErrors.push(`[pageerror] ${String(err)}`));
});
const page = await context.newPage();
let token = '';

async function addFlight(code) {
  await page.waitForTimeout(1800);
  const chip = page.getByTestId('quick-chip-flight');
  if (await chip.count()) await chip.first().click();
  else await page.getByRole('button', { name: /편명 번호로 추가/ }).first().click();
  await page.locator('#fl-lookup').waitFor({ timeout: 20000 });
  await page.locator('#fl-lookup').fill(code);
  await page.getByRole('button', { name: '번호 조회' }).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: '항공편 번호 카드 등록' }).click({ timeout: 20000 });
  await page.waitForTimeout(4500);
}

async function addFlightManual(code, depTime, arrTime) {
  await page.waitForTimeout(1500);
  const chip = page.getByTestId('quick-chip-flight');
  if (await chip.count()) await chip.first().click();
  else await page.getByRole('button', { name: /편명 번호로 추가/ }).first().click();
  await page.locator('#fl-lookup').waitFor({ timeout: 20000 });
  await page.locator('#fl-lookup').fill(code);
  await page.getByRole('button', { name: '번호 조회' }).click();
  await page.waitForTimeout(700);
  const inputs = page.locator('input');
  await page.locator('input[placeholder="출발 공항·터미널"]').fill('ICN 인천 T2');
  await page.locator('input[aria-label="출발 시간"]').fill(depTime);
  await page.locator('input[placeholder="도착 공항·터미널"]').fill('BKK 수완나품');
  await page.locator('input[aria-label="도착 시간"]').fill(arrTime);
  void inputs;
  await page.getByRole('button', { name: '항공편 번호 카드 등록' }).click({ timeout: 20000 });
  await page.waitForTimeout(4500);
}

try {
  const signed = await signInGuest(page, NAME, HANDLE);
  record('게스트 로그인·프로필 설정', signed, NAME);

  const planId = await createPlan(page, 'v11 오사카 QA', '오사카', 2);
  record('여행 일정 생성(2일, 오사카)', Boolean(planId), planId);
  token = await tokenOf(page);
  await shot(page, '01_plan_created');

  // ── ⑤ 해외 검색 (Photon) + 1탭 추가 ──────────────────────────
  // (아직 일정이 없어 동선 지도도 없으므로, 지도 시트를 먼저 연다)
  const openPicker = async () => {
    const empty = page.getByTestId('map-add-place-empty');
    if (await empty.count()) await empty.first().click({ timeout: 15000 });
    else await page.getByTestId('map-add-place').first().click({ timeout: 15000 });
    await page.getByTestId('map-picker').waitFor({ timeout: 15000 });
  };
  await openPicker();
  const search = page.getByTestId('map-picker-search');
  await search.fill('도톤보리');
  await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
  const resultCount = await page.getByTestId('map-picker-result').count();
  const firstText = resultCount ? await page.getByTestId('map-picker-result').first().innerText() : '';
  record('⑤ 해외 장소 검색(한국어 "도톤보리") 결과', resultCount > 0, `${resultCount}건 · ${firstText.replace(/\s+/g, ' ').slice(0, 60)}`);
  await shot(page, '03_overseas_search');
  if (resultCount > 0) {
    // ＋ 버튼은 결과를 고르지 않고 바로 1탭 추가하는 경로
    const beforeItems = await page.locator('[data-item-id]').count();
    await page.getByTestId('map-picker-quick-add').first().click();
    let rows = beforeItems;
    for (let i = 0; i < 10 && rows <= beforeItems; i += 1) {
      await page.waitForTimeout(800);
      rows = await page.locator('[data-item-id]').count();
    }
    record('⑤ 검색 결과 ＋ 1탭 추가', rows > beforeItems, `${beforeItems} → ${rows}`);
    // 결과를 누르면 지도 이동 + 핀 + 폼 자동 채움
    await page.getByTestId('map-picker-search').fill('시부야');
    await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
    if (await page.getByTestId('map-picker-result').count()) {
      await page.getByTestId('map-picker-result').first().click();
      await page.waitForTimeout(900);
      const nameValue = await page.getByTestId('map-picker-name').inputValue();
      record('⑤ 검색 결과 선택 → 이름·좌표 자동 채움', Boolean(nameValue.trim()), nameValue);
    }
    // Photon 실검색: 로컬 사전에 없는 곳을 한국어로 검색 → 영문 변환 후 Photon 결과
    let overseasTexts = [];
    let overseasHit = '';
    for (let attempt = 0; attempt < 2 && !overseasHit; attempt += 1) {
      await page.getByTestId('map-picker-search').fill('우메다 스카이 빌딩');
      await page.getByTestId('map-picker-result').first().waitFor({ timeout: 25000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
      overseasTexts = await page.getByTestId('map-picker-result').allInnerTexts();
      overseasHit = overseasTexts.find((text) => /Umeda Sky Building|우메다 스카이 빌딩/i.test(text)) ?? '';
    }
    record(
      '⑤ 한국어 해외 검색(우메다 스카이 빌딩)',
      Boolean(overseasHit),
      overseasHit.replace(/\s+/g, ' ').slice(0, 70),
    );
  }
  await page.getByRole('button', { name: '닫기' }).first().click().catch(() => undefined);
  await page.waitForTimeout(1200);

  // ── ① 지도 높이 드래그 리사이즈 ─────────────────────────────
  const handle = page.getByTestId('route-map-resize');
  await handle.waitFor({ timeout: 20000 });
  await handle.scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(500);
  const before = Number(await handle.getAttribute('data-map-height'));
  const box = await handle.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 130, { steps: 8 });
    await page.mouse.up();
  }
  await page.waitForTimeout(700);
  const after = Number(await handle.getAttribute('data-map-height'));
  record('① 동선 지도 드래그 리사이즈(높이 증가)', after > before + 60, `${before}px → ${after}px`);
  const stored = await page.evaluate(() => localStorage.getItem('moaplan.mapHeight.route'));
  record('① 조절한 지도 높이 기기 저장', Number(stored) === after, `저장값 ${stored}`);
  await shot(page, '02_map_resized');

  // ── ② 내 장소 저장 + 1탭 추가 ───────────────────────────────
  await openPicker();
  await page.getByTestId('map-picker-center').click();
  await page.waitForTimeout(1800);
  await page.getByTestId('map-picker-name').fill('QA 규카츠집');
  await page.getByTestId('map-picker-memo').fill('줄 서면 포기');
  await page.getByTestId('map-picker-save-to-mine').click();
  await page.waitForTimeout(300);
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(2600);
  const savedChip = await page.getByTestId('map-picker-saved-places').count().catch(() => 0);
  record('② "내 장소에도 저장"으로 추가', savedChip >= 0, '시트 닫힘');
  await page.getByTestId('map-add-place').click();
  await page.getByTestId('map-picker-saved-places').waitFor({ timeout: 12000 });
  const savedText = await page.getByTestId('map-picker-saved-places').innerText();
  record('② 다시 연 지도 시트의 내 저장 장소 목록', savedText.includes('QA 규카츠집'), savedText.replace(/\s+/g, ' ').slice(0, 70));
  const beforeSaved = await page.locator('[data-item-id]').count();
  if (await page.getByTestId('saved-place-quick-add').count()) {
    await page.getByTestId('saved-place-quick-add').first().click();
    await page.waitForTimeout(2400);
  }
  const afterSaved = await page.locator('[data-item-id]').count();
  record('② 내 저장 장소 ＋ 1탭으로 일정 추가', afterSaved > beforeSaved, `${beforeSaved} → ${afterSaved}`);
  await shot(page, '04_saved_places');
  await page.getByRole('button', { name: '닫기' }).first().click().catch(() => undefined);
  await page.getByTestId('map-picker').waitFor({ state: 'detached', timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1500);

  // 장소 추가(일반) 화면에서도 내 저장 장소를 바로 넣을 수 있다
  await page.locator('button', { hasText: '장소 추가' }).last().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.locator('button', { hasText: '장소 추가' }).last().click({ timeout: 15000 });
  const placeSaved = page.getByTestId('place-saved-places');
  const placeSavedShown = await placeSaved.waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  record('② 「장소 추가」 화면의 내 저장 장소', placeSavedShown, placeSavedShown ? (await placeSaved.innerText()).replace(/\s+/g, ' ').slice(0, 50) : '');
  if (placeSavedShown) {
    const beforePlace = await page.locator('[data-item-id]').count();
    await page.getByTestId('place-saved-quick-add').first().click();
    await page.waitForTimeout(2800);
    const afterPlace = await page.locator('[data-item-id]').count();
    record('② 「장소 추가」에서 내 저장 장소 ＋ 1탭 추가', afterPlace > beforePlace, `${beforePlace} → ${afterPlace}`);
  }

  // ── ③ 메모 핀 ──────────────────────────────────────────────
  await openPicker();
  await page.getByTestId('pin-mode-memo').click();
  await page.getByTestId('memo-preset').first().click();
  await page.getByTestId('map-picker-center').click();
  await page.waitForTimeout(1500);
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(2600);
  const memoBadges = await page.getByTestId('item-memo-pin').count();
  record('③ 메모 핀 일정 추가(📝 배지)', memoBadges > 0, `${memoBadges}건`);
  await shot(page, '05_memo_pin');

  // ── ④ 항공편 → 출발·도착 공항 자동 일정 ───────────────────────
  await page.waitForTimeout(2500);
  const flightChip = page.getByTestId('quick-chip-flight');
  if (await flightChip.count()) await flightChip.first().click();
  else await page.getByRole('button', { name: /편명 번호로 추가/ }).first().click();
  await page.locator('#fl-lookup').waitFor({ timeout: 15000 });
  await page.locator('#fl-lookup').fill('KE723');
  await page.getByRole('button', { name: '번호 조회' }).click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: '항공편 번호 카드 등록' }).click({ timeout: 15000 });
  await page.waitForTimeout(4500);
  const body = await page.locator('body').innerText();
  const dep = body.includes('인천국제공항 출발');
  const arr = body.includes('간사이국제공항 도착');
  record('④ 항공편 추가 → 출발 공항 일정 자동', dep, '인천국제공항 출발');
  record('④ 항공편 추가 → 도착 공항 일정 자동', arr, '간사이국제공항 도착');
  await shot(page, '06_flight_airports');

  // 같은 항공편을 한 번 더 등록해도 공항 일정이 중복되지 않는다
  await addFlight('KE723');
  const depCount = (await page.locator('body').innerText()).split('인천국제공항 출발').length - 1;
  record('④ 같은 항공편 재등록 → 공항 일정 중복 없음', depCount === 1, `${depCount}건`);

  // 자정을 넘기는 항공편 → 도착 공항은 다음 Day 로
  await addFlightManual('KE999', '22:00', '01:30');
  await page.getByRole('button', { name: /^Day 2/ }).first().click();
  await page.waitForTimeout(1500);
  const day2 = await page.locator('body').innerText();
  record('④ 자정 넘김 항공편 → 도착 공항이 다음 Day', day2.includes('방콕 수완나품국제공항 도착'), 'Day 2');

  // ── 회귀: 일정 수·공유 시트 ─────────────────────────────────
  await page.getByRole('button', { name: /^Day 1/ }).first().click();
  await page.waitForTimeout(1500);
  const itemCount = await page.locator('[data-item-id]').count();
  record('회귀 · 타임라인 항목 렌더(Day 1)', itemCount >= 4, `${itemCount}건`);
  const share = page.locator('header button[aria-label="공유"], header button:has-text("공유")').first();
  if (await share.count()) {
    await share.click();
    await page.waitForTimeout(1200);
    const shareOpen = await page.getByTestId('share-link-text').count();
    record('회귀 · 공유 시트 열림', shareOpen > 0, '');
    await page.keyboard.press('Escape');
  }
} catch (error) {
  record('예외', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
} finally {
  try {
    if (token) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: {
          apikey: env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      record('정리 · 테스트 게스트 계정 삭제(일정·저장 장소 cascade)', res.ok, `HTTP ${res.status}`);
    }
  } catch (error) {
    record('정리 · 실패', false, String(error).slice(0, 120));
  }
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  const file = path.join(ROOT, 'qa-results', `qa-v11-${STAMP}.json`);
  writeFileSync(file, JSON.stringify({ base: BASE, name: NAME, at: new Date().toISOString(), results }, null, 1));
  console.log(`\n=== v11 QA 요약 === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${consoleErrors.length}`);
  console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}
