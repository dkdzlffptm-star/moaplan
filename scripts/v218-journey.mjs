/**
 * v21.8 — 실제 사용자 여정(E2E) 주행: 2박 3일 오사카 여행을 처음부터 끝까지.
 *
 *   node scripts/v218-journey.mjs --base=https://dkdzlffptm-star.github.io/moaplan/ --part=1
 *   node scripts/v218-journey.mjs --base=... --part=2          (보관함 2계정·공유·정산)
 *
 * 단순 버튼 점검이 아니라 "왜 이렇지? 왜 불편하지?" 를 기록한다:
 *  - 각 단계에서 화면에 보이는 문구·눈에 띄는 요소·필요한 탭 수를 남긴다
 *  - 주요 화면은 v218_*.png 로 저장해 제미나이 UX 감사에 넘긴다
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4173').replace(/\/$/, '');
const PART = process.argv.find((a) => a.startsWith('--part='))?.slice(7) ?? '1';
const stamp = Date.now().toString().slice(-6);
const A = { name: `여행가${stamp}`, handle: `tr${stamp}` };
const B = { name: `동행${stamp}`, handle: `cp${stamp}` };
const BOARD = `오사카 맛집 ${stamp}`;

const results = [];
const frictions = [];
const shots = [];
const consoleErrors = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok: ok === null ? null : Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
};
/** "왜 이렇지?" 발견 기록 — 코드 판단 전에 사용자 눈에 보이는 사실만 적는다. */
const friction = (id, note) => {
  frictions.push({ id, note, at: new Date().toISOString() });
  console.log(`FRICTION · ${id} — ${note}`);
};

const bodyText = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
const shot = async (page, name) => {
  const file = path.join(ROOT, `v218_${name}.png`);
  await page.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
  return file;
};
const tap = async (page, locator, timeout = 15000, what = '') => {
  const el = locator.first();
  const ok = await el.waitFor({ timeout }).then(() => true).catch(() => false);
  if (!ok) throw new Error(`보이지 않음: ${what || '요소'}`);
  await el.click({ timeout });
  await page.waitForTimeout(450);
};
const dismissTour = async (page) => {
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
};
const closeSheets = async (page) => {
  for (let i = 0; i < 3; i += 1) {
    if ((await page.getByRole('dialog').count()) === 0) break;
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(400);
  }
};
/** 화면에서 요소가 세로로 몇 px 아래(스크롤해야 보이는지)인지 — "가장 중요한 버튼이 화면 밖" 판정용. */
const yOf = async (page, testId) => {
  const box = await page.getByTestId(testId).first().boundingBox().catch(() => null);
  return box ? Math.round(box.y) : null;
};

const newContext = async (browser) => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    acceptDownloads: true,
  });
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => {
      const text = String(e.stack ?? e).split('\n').slice(0, 2).join(' | ');
      if (/IntersectionObserver|googleapis|kakao/.test(text)) return;
      consoleErrors.push(text.slice(0, 300));
    });
    p.on('console', (m) => {
      if (m.type() === 'error' && !/카카오|kakao|google|Google|tile|Failed to load resource|ERR_|IntersectionObserver|Maps JavaScript/.test(m.text())) {
        consoleErrors.push(m.text().slice(0, 300));
      }
    });
  });
  return ctx;
};

async function signIn(page, person) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 40000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) {
        await page.getByTestId('profile-name').fill(person.name);
        await page.getByTestId('profile-handle').fill(person.handle);
        await page.waitForTimeout(1600);
        await page.getByTestId('profile-save').click().catch(() => undefined);
        await page.waitForTimeout(2800);
        return { ok: true, mode: 'profile' };
      }
      if (await page.getByTestId('home-new-plan').count()) return { ok: true, mode: 'home' };
      if (/시작하지 못했어요|Too many|rate limit/.test(await bodyText(page))) return { ok: false, error: (await bodyText(page)).slice(0, 200) };
      await page.waitForTimeout(1200);
    }
  }
  return { ok: false, error: (await bodyText(page)).slice(0, 300) };
}

async function addPlace(page, { query, time, detail = false }) {
  await tap(page, page.getByTestId('timeline-add-place'), 15000, '장소 추가');
  const search = page.getByPlaceholder(/장소명, 지역으로 검색/);
  await search.waitFor({ timeout: 15000 });
  await search.fill(query);
  await page.waitForTimeout(4200);
  const remote = page.getByTestId('place-remote-result');
  const saved = page.getByTestId('place-saved-select');
  const nRemote = await remote.count();
  const nSaved = await saved.count();
  if (detail) await shot(page, `journey_place_search_${query.replace(/\s+/g, '_')}`);
  if (nRemote === 0 && nSaved === 0) throw new Error(`검색 결과 0건: ${query}`);
  const target = nRemote ? remote.first() : saved.first();
  const pickedName = (await target.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 60);
  await target.click({ timeout: 12000 });
  await page.waitForTimeout(1000);
  if (time) {
    const timeInput = page.getByTestId('place-time');
    if (await timeInput.count()) {
      await timeInput.fill(time).catch(() => undefined);
      await page.waitForTimeout(300);
    }
  }
  await page.getByRole('button', { name: /이 장소 추가|Add this place/ }).first().click({ timeout: 15000 });
  await page.waitForTimeout(2600);
  return { pickedName, nRemote, nSaved };
}

async function part1(browser) {
  const ctx = await newContext(browser);
  const page = await ctx.newPage();
  try {
    const s = await signIn(page, A);
    rec('A1 게스트 로그인', s.ok, s.error ?? s.mode);
    await page.waitForTimeout(1800);
    await shot(page, 'journey_01_home');

    // ---------- 새 일정: 여행(해외) + 항공편 ----------
    await tap(page, page.getByTestId('home-new-plan'), 15000, '새 일정');
    await page.waitForTimeout(900);
    await shot(page, 'journey_02_newplan_top');
    const quickCount = await page.getByTestId('newplan-quick').locator('button').count();
    rec('A2 새 일정 시트 — 빠른 시작 3종', quickCount >= 3, `빠른 시작 ${quickCount}개`);

    // 목적지(여행)를 정하려면 '직접 만들기'를 한 번 더 열어야 한다 — 실제 사용자 탭 수를 기록.
    let taps = 1; // 새 일정
    await tap(page, page.getByTestId('newplan-manual'), 10000, '직접 만들기');
    taps += 1;
    await page.waitForTimeout(900);
    await shot(page, 'journey_02b_newplan_manual');
    const destY = await yOf(page, 'newplan-dest');
    rec('A3 직접 만들기 → 목적지 영역', destY !== null, `목적지 y=${destY}`);
    if (destY !== null && destY > 700) friction('newplan-dest-fold', `직접 만들기에서도 목적지 선택이 y=${destY}px — 스크롤해야 보인다`);

    await tap(page, page.getByTestId('newplan-dest-scope-overseas'), 10000, '해외');
    taps += 1;
    await page.waitForTimeout(700);
    await shot(page, 'journey_03_newplan_overseas');
    await tap(page, page.getByTestId('newplan-dest-osaka'), 10000, '오사카 칩');
    taps += 1;
    await page.waitForTimeout(800);
    const summary = (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('A4 해외(오사카) 선택 → 통화·공항·기사님 언어 요약', /JPY|엔/.test(summary), summary);
    await shot(page, 'journey_04_newplan_summary');

    // 항공편 함께 넣기
    const flightToggle = page.getByTestId('newplan-flight-toggle');
    if (await flightToggle.count()) {
      await flightToggle.click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(600);
      await page.getByTestId('newplan-flight-code').fill('KE723').catch(() => undefined);
      await page.getByTestId('newplan-flight-lookup').click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(2600);
      const dep = (await page.getByTestId('newplan-flight-dep').inputValue().catch(() => '')).trim();
      rec('A5 항공편 편명 조회 → 공항 자동 채움', Boolean(dep), `출발=${dep}`);
      await shot(page, 'journey_05_newplan_flight');
    } else {
      friction('newplan-flight-missing', '해외 목적지를 골랐는데 항공편 함께 넣기 항목이 보이지 않음');
    }

    // 제목 없이 '일정 만들기'를 누르면? — 실제 사용자는 목적지·날짜만 고르고 누르기 쉽다.
    await page.getByTestId('newplan-submit').click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(900);
    const noTitleBody = await bodyText(page);
    await shot(page, 'journey_05b_submit_no_title');
    if (/제목을 입력|요청/.test(noTitleBody)) {
      friction('newplan-title-required', `해외·날짜를 다 골라도 제목이 비어 있으면 생성이 막히고 토스트만 뜸 — "${noTitleBody.match(/[^ ]*제목을 입력[^.]*/)?.[0] ?? '제목을 입력해 주세요.'}". 제목은 선택처럼 보이는 입력인데 필수다.`);
      rec('A5c 제목 없이 만들기 — 막힘 확인', false, '제목을 입력해 주세요 토스트 · 화면 유지');
    } else {
      rec('A5c 제목 없이 만들기 — 자동 제목으로 생성', /#\/plan\//.test(page.url()), page.url());
    }
    if (!/#\/plan\//.test(page.url())) {
      await page.getByPlaceholder(/예\) 성수동 토요일 데이트 코스/).fill('오사카 먹방 여행').catch(() => undefined);
      taps += 1;
    }

    await tap(page, page.getByTestId('newplan-submit'), 20000, '일정 만들기');
    taps += 1;
    rec('A5b 여행 일정 생성까지 탭 수', taps <= 6, `${taps}탭 (새 일정→직접 만들기→해외→오사카→항공편→만들기)`);
    if (taps > 6) friction('newplan-taps', `목적지가 있는 여행 일정 하나를 만드는 데 ${taps}탭이 필요하다`);
    // 네트워크가 느린 환경: 생성 응답을 넉넉히 기다리고, 실패 문구가 보이면 한 번만 다시 누른다.
    let made = false;
    for (let attempt = 0; attempt < 3 && !made; attempt += 1) {
      const deadline = Date.now() + 30000;
      while (Date.now() < deadline) {
        if (/#\/plan\//.test(page.url())) { made = true; break; }
        if (attempt < 2 && /만들지 못|실패|다시 시도/.test(await bodyText(page))) break;
        await page.waitForTimeout(1500);
      }
      if (!made && attempt < 2) {
        await page.getByTestId('newplan-submit').click({ timeout: 8000 }).catch(() => undefined);
        await page.waitForTimeout(2500);
      }
    }
    await page.waitForTimeout(2800);
    await dismissTour(page);
    await page.waitForTimeout(600);
    const planUrl = page.url();
    rec('A6 일정 생성', /#\/plan\//.test(planUrl), planUrl);
    await shot(page, 'journey_06_plan_empty');

    // 빈 일정 첫 화면 — "다음에 뭘 해야 하는지" 한눈에 보이는가
    const emptyBody = await bodyText(page);
    const addPlaceY = await yOf(page, 'timeline-add-place');
    const emptyAiY = await yOf(page, 'empty-ai-fill');
    rec('A7 빈 일정 — 장소 추가 진입점', addPlaceY !== null, `장소추가 y=${addPlaceY} · AI채우기 y=${emptyAiY}`);
    if (addPlaceY !== null && addPlaceY > 844) friction('empty-add-below-fold', `빈 일정에서 '장소 추가' 버튼이 y=${addPlaceY}px(화면 높이 844) — 첫 화면에 안 보인다`);
    if (/Day 1/.test(emptyBody) && /항공편|공항/.test(emptyBody)) rec('A7b 항공편 카드가 1일차에 자동 배치', true, '');

    // ---------- 타임라인: 장소 2곳 ----------
    const first = await addPlace(page, { query: '오사카성', time: '10:00', detail: true });
    rec('B1 장소 검색·추가(오사카성)', true, first.pickedName);
    await shot(page, 'journey_07_timeline_one');
    const second = await addPlace(page, { query: '도톤보리', time: '13:00', detail: true });
    rec('B2 두 번째 장소(도톤보리)', true, second.pickedName);
    await page.waitForTimeout(1200);
    await shot(page, 'journey_08_timeline_two');
    const timelineBody = await bodyText(page);
    rec('B3 구간 거리·길찾기 표시', /분|km|길찾기/.test(timelineBody), (await page.getByTestId('route-gap').first().innerText().catch(() => '')).replace(/\s+/g, ' '));

    // 카드 액션: 더보기 → Day 이동 / 플랜B / 지도 / 메모
    const moreY = await yOf(page, 'item-more');
    if (moreY !== null && moreY > 844) friction('item-actions-below-fold', `카드 액션(더보기)이 y=${moreY}px — 첫 카드의 부가 기능이 화면 밖`);
    await tap(page, page.getByTestId('item-more'), 10000, '더보기');
    await page.waitForTimeout(600);
    await shot(page, 'journey_09_item_more');
    await tap(page, page.getByTestId('item-plan-b'), 8000, '플랜B').catch(() => undefined);
    await page.waitForTimeout(1200);
    await shot(page, 'journey_10_planb');
    const planbBody = await bodyText(page);
    rec('B4 플랜B 시트', /플랜 ?B|대안/.test(planbBody), planbBody.slice(0, 120));
    await closeSheets(page);

    await tap(page, page.getByTestId('item-like'), 8000, '좋아요').catch(() => undefined);
    await tap(page, page.getByTestId('item-comment'), 8000, '코멘트').catch(() => undefined);
    await page.waitForTimeout(900);
    const commentInput = page.getByTestId('comment-input');
    if (await commentInput.count()) {
      await commentInput.fill('여기 10시에 입장!');
      await page.getByTestId('comment-send').click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(1400);
    }
    await shot(page, 'journey_11_comment');
    rec('B5 코멘트 남기기', (await page.getByTestId('comment-row').count()) > 0, '');
    await closeSheets(page);

    await tap(page, page.getByTestId('item-map-open'), 8000, '지도').catch(() => undefined);
    await page.waitForTimeout(1600);
    await shot(page, 'journey_12_item_map');
    rec('B6 카드에서 지도 보기', (await page.getByTestId('item-map-sheet').count()) > 0, '');
    await closeSheets(page);

    // 전체표
    await tap(page, page.getByTestId('plan-tab-all'), 10000, '전체표').catch(() => undefined);
    await page.waitForTimeout(1400);
    await shot(page, 'journey_13_overview');
    rec('B7 전체표', (await page.getByTestId('overview-table').count()) > 0, '');

    // 기사님 화면
    await tap(page, page.getByTestId('plan-tab-timeline'), 8000, '타임라인').catch(() => undefined);
    await page.waitForTimeout(800);

    // ---------- 도구 ----------
    await tap(page, page.getByTestId('plan-tools'), 10000, '도구');
    await page.waitForTimeout(900);
    await shot(page, 'journey_14_tools');
    const toolsBody = await bodyText(page);
    rec('B8 도구 시트', /투표|정산|준비물|포토북|오프라인/.test(toolsBody), toolsBody.slice(0, 160));
    await closeSheets(page);

    // 간단 숙소/투표는 도구 시트의 testId 로
    writeFileSync(path.join(ROOT, `v218_part1_${stamp}.json`), JSON.stringify({ planUrl, results }, null, 1));
  } catch (error) {
    rec('PART1 중단', false, String(error && error.message ? error.message : error));
    await shot(page, 'journey_fail').catch(() => undefined);
  } finally {
    await ctx.close();
  }
}

async function part2(browser) {
  // 두 계정: A 는 이미 계정이 있다고 보고 새로 로그인 (여정을 단독 재현)
  const ctxA = await newContext(browser);
  const ctxB = await newContext(browser);
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  try {
    const sa = await signIn(a, A);
    const sb = await signIn(b, B);
    rec('C0 두 계정 로그인', sa.ok && sb.ok, `A=${sa.mode} B=${sb.mode}`);

    // ---------- 공동보관함: 보드 만들고 초대 ----------
    await a.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await a.waitForTimeout(3500);
    if (await a.getByRole('button', { name: /새 보드/ }).count()) {
      await a.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 12000 }).catch(() => undefined);
      await a.waitForTimeout(700);
      await a.getByTestId('stash-board-name').fill(BOARD).catch(() => undefined);
      await a.getByTestId('stash-board-create').click({ timeout: 12000 }).catch(() => undefined);
      await a.waitForTimeout(2600);
    }
    await shot(a, 'journey_20_stash_board');
    const inviteLink = (await a.getByTestId('stash-invite-link').inputValue().catch(() => '')) || (await a.getByTestId('stash-invite-link').innerText().catch(() => ''));
    rec('C1 보드 생성 + 초대 링크 노출', /#\/stash\?board=/.test(inviteLink), inviteLink.slice(0, 120));
    await shot(a, 'journey_21_stash_invite');
    // 초대 시트를 닫고 보드로 돌아간다(나중에 하기 우선, 없으면 Escape).
    if (await a.getByTestId('stash-invite-later').count()) {
      await a.getByTestId('stash-invite-later').click({ timeout: 8000 }).catch(() => undefined);
    } else {
      await a.keyboard.press('Escape').catch(() => undefined);
    }
    await a.waitForTimeout(1400);

    // A 가 장소 담기
    await a.getByTestId('stash-add-open').click({ timeout: 12000 }).catch(() => undefined);
    await a.getByTestId('stash-add-search').waitFor({ timeout: 12000 });
    await a.getByTestId('stash-add-search').fill('이치란 라멘');
    await a.waitForTimeout(5000);
    await shot(a, 'journey_22_stash_search');
    const rowCount = await a.getByTestId('stash-add-result').count();
    rec('C2 보관함 장소 검색', rowCount > 0, `${rowCount}건`);
    if (rowCount > 0) {
      await a.getByTestId('stash-add-result').first().getByTestId('stash-add-result-body').click({ timeout: 10000 }).catch(() => undefined);
      await a.waitForTimeout(1200);
      await a.getByTestId('place-detail-save').click({ timeout: 8000 }).catch(() => undefined);
      await a.waitForTimeout(1600);
      await shot(a, 'journey_23_stash_detail');
      await closeSheets(a);
      await a.getByTestId('stash-add-done').click({ timeout: 8000 }).catch(() => undefined);
      await a.waitForTimeout(2000);
    }

    // B 가 초대 링크로 들어와 수락
    const joinUrl = inviteLink || `${BASE}/#/stash`;
    await b.goto(joinUrl, { waitUntil: 'domcontentloaded' });
    await b.waitForTimeout(3600);
    await shot(b, 'journey_24_b_invite');
    if (await b.getByTestId('stash-invite-accept').count()) {
      await b.getByTestId('stash-invite-accept').click({ timeout: 8000 }).catch(() => undefined);
      await b.waitForTimeout(3200);
    }
    await shot(b, 'journey_25_b_joined');
    const bBody = await bodyText(b);
    rec('C3 B 초대 수락 → 보드 열람', bBody.includes(BOARD.replace(/ \d+$/, '')) || /공동보관함|보드/.test(bBody), bBody.slice(0, 140));
    if (/로그인|초대.*받|invite/i.test(bBody) && !bBody.includes('이치란')) friction('stash-invite-relogin', 'B가 초대 링크를 열었을 때 이미 로그인돼 있는데도 다시 로그인/닉네임을 요구하는 화면이 보임');

    // B 가 장소 담기 (검색)
    const addOpenB = b.getByTestId('stash-add-open');
    if (await addOpenB.count()) {
      await addOpenB.click({ timeout: 10000 }).catch(() => undefined);
      await b.getByTestId('stash-add-search').waitFor({ timeout: 10000 }).catch(() => undefined);
      await b.getByTestId('stash-add-search').fill('도톤보리 타코야키');
      await b.waitForTimeout(5200);
      const rowsB = await b.getByTestId('stash-add-result').count();
      if (rowsB > 0) {
        await b.getByTestId('stash-add-result').first().getByTestId('stash-add-result-body').click({ timeout: 8000 }).catch(() => undefined);
        await b.waitForTimeout(1000);
        await b.getByTestId('place-detail-save').click({ timeout: 8000 }).catch(() => undefined);
        await b.waitForTimeout(1500);
        await closeSheets(b);
        await b.getByTestId('stash-add-done').click({ timeout: 8000 }).catch(() => undefined);
        await b.waitForTimeout(1800);
      }
      rec('C4 B가 장소 담기', rowsB > 0, `${rowsB}건`);
      await shot(b, 'journey_26_b_added');
    }

    // A 화면에 실시간 반영
    await a.waitForTimeout(2600);
    await shot(a, 'journey_27_a_realtime');
    const aBody = await bodyText(a);
    const liveHit = /타코야키|도톤보리/.test(aBody);
    rec('C5 A 화면에 B의 장소 실시간 표시', liveHit, liveHit ? '' : aBody.slice(0, 180));
    if (!liveHit) {
      friction('stash-realtime-miss', 'B가 담은 장소가 A 화면에 새로고침 없이 나타나지 않음');
      await a.reload({ waitUntil: 'domcontentloaded' });
      await a.waitForTimeout(4000);
      const afterReload = await bodyText(a);
      rec('C5b 새로고침 후 표시', /타코야키|도톤보리/.test(afterReload), afterReload.slice(0, 160));
      await shot(a, 'journey_27b_a_after_reload');
    }

    // A 가 B의 장소에 좋아요 + 체크 → 코스
    const anyCard = a.getByTestId('stash-map-card').first();
    if (await anyCard.count()) {
      await anyCard.click({ timeout: 8000 }).catch(() => undefined);
      await a.waitForTimeout(1500);
      await shot(a, 'journey_28_stash_card');
      await a.keyboard.press('Escape');
      await a.waitForTimeout(500);
    }
    const checkable = a.locator('[data-testid="stash-bulk-move"], [data-testid="stash-map-card"]').first();
    rec('C6 보관함 카드 상호작용', (await checkable.count()) > 0, '');

    // ---------- 일정 공유: A → B ----------
    await a.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await a.waitForTimeout(2400);
    const planLink = a.getByRole('link').filter({ hasText: /오사카|여행/ }).first();
    if (await planLink.count()) {
      await planLink.click({ timeout: 10000 }).catch(() => undefined);
    } else {
      // 이 계정에는 일정이 없다 — 빠른 시작으로 하나 만든 뒤 공유한다.
      await tap(a, a.getByTestId('home-new-plan'), 12000, '새 일정').catch(() => undefined);
      await a.waitForTimeout(900);
      await a.getByRole('button', { name: /2박 3일 여행/ }).first().click({ timeout: 12000 }).catch(() => undefined);
      await a.waitForTimeout(3800);
    }
    await a.waitForTimeout(2500);
    await dismissTour(a);
    await shot(a, 'journey_29_plan_for_share');
    await tap(a, a.getByTestId('plan-share'), 10000, '공유');
    await a.waitForTimeout(1600);
    await shot(a, 'journey_30_share_sheet');
    const shareLink = (await a.getByTestId('share-link-text').innerText().catch(() => '')).trim();
    rec('D1 공유 시트 · 링크', /#\//.test(shareLink), shareLink.slice(0, 100));
    await closeSheets(a);

    if (shareLink) {
      await b.goto(shareLink, { waitUntil: 'domcontentloaded' });
      await b.waitForTimeout(3600);
      await shot(b, 'journey_31_b_share_view');
      const accept = b.getByTestId('share-accept-cta');
      if (await accept.count()) {
        await accept.click({ timeout: 8000 }).catch(() => undefined);
        await b.waitForTimeout(3200);
      }
      await b.waitForTimeout(2500);
      await shot(b, 'journey_32_b_share_joined');
      const joinedBody = await bodyText(b);
      rec('D2 B 일정 공유 수락', /일정|Day 1/.test(joinedBody), joinedBody.slice(0, 140));
      if (await b.getByTestId('share-handle-invite').count()) friction('share-relogin', 'B가 공유 링크를 열었을 때 로그인/닉네임 입력을 다시 요구받음');
    }
  } catch (error) {
    rec('PART2 중단', false, String(error && error.message ? error.message : error));
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  if (PART === '1') await part1(browser);
  else await part2(browser);
} finally {
  const file = path.join(ROOT, `v218-journey-part${PART}-${stamp}.json`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), base: BASE, part: PART, results, frictions, shots, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1));
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v21.8 여정 part${PART} === 통과 ${pass} · 실패 ${fail} · 불편 ${frictions.length}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
  await browser.close();
}
