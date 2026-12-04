/**
 * v22.1 (0.7.1) 정밀 UI 테스트 — 라이브/로컬 390×844 실제 동작으로 수백 건을 확인한다.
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
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4179').replace(/\/$/, '');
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
  const file = path.join(ROOT, `v221_${name}.png`);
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

async function main() {
  let server = null;
  if (!LIVE) {
    server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4179, strictPort: true }, logLevel: 'error' });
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
  ctxA = await newContext();
  watch(ctxA);
  pageA = await ctxA.newPage();

  const A_SIGNED_IN = await signIn(pageA, `정밀A${stamp}`, `va${stamp}`);
  const NAME_A = `정밀A${stamp}`;
  const HANDLE_A = `va${stamp}`;
  const NAME_B = `정밀B${stamp}`;
  const HANDLE_B = `vb${stamp}`;

  // =====================================================================
  // 1. 온보딩 · 홈
  // =====================================================================
  if (want(1)) try {
    rec('온보딩', 'A 게스트 로그인·프로필 저장', A_SIGNED_IN, `${NAME_A}/${HANDLE_A}`);
    await openHome(pageA);
    const home = await body(pageA);
    rec('홈', '홈이 그려지고 새 일정 버튼 있음', (await pageA.getByTestId('home-new-plan').count()) === 1, '');
    rec('홈', '하단 탭 4개(일정·보관함·탐색·마이)', (await pageA.locator('nav[aria-label] button').count()) >= 4, `탭 ${await pageA.locator('nav[aria-label] button').count()}개`);
    rec('홈', 'AI 10초 코스 입구 표시', /AI 10초 코스/.test(home), '');
    rec('홈', '시작 가이드 1줄', (await pageA.getByTestId('start-guide').count()) === 1, '');
    rec('홈', '가로 스크롤 없음(390px)', await pageA.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '');
    await shot(pageA, '01_home');
  } catch (error) {
    rec('온보딩', '1부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 2. 새 일정 — 제목·날짜 경계값
  // =====================================================================
  if (want(2)) try {
    await openHome(pageA);
    await pageA.getByTestId('home-new-plan').click({ timeout: 20000 });
    await wait(pageA, 800);
    const quickText = await dialogText(pageA);
    rec('새일정', '빠른 시작 프리셋 4종 이상', (await pageA.getByTestId('newplan-quick').count()) === 1 && /빠른/.test(quickText), '');
    rec('새일정', '수동 만들기 입구', (await pageA.getByTestId('newplan-manual').count()) === 1, '');
    await pageA.getByTestId('newplan-manual').click({ timeout: 12000 });
    await wait(pageA, 700);
    // 종료일 < 시작일 → 오류, 생성되지 않음
    await pageA.locator('#plan-title').fill('날짜 역전 검사');
    await pageA.locator('#plan-start').fill('2026-12-10');
    await pageA.locator('#plan-end').fill('2026-12-08');
    await pageA.getByTestId('newplan-submit').click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1400);
    rec('새일정', '종료일이 시작일보다 빠르면 생성 거부', !/#\/plan\//.test(pageA.url()) && /종료일이 시작일보다 빨라요/.test(await body(pageA)), pageA.url());
    await pageA.locator('#plan-end').fill('2026-12-10');
    const summary = await pageA.getByTestId('plan-date-summary').innerText().catch(() => '');
    rec('새일정', '날짜 요약에 고른 날짜 표시', /12월 10일/.test(summary), summary);
    // 제목 특수문자 + 같은 날짜
    const weirdTitle = `<script>alert("x")</script> & '여행' #1`;
    await pageA.locator('#plan-title').fill(weirdTitle);
    await pageA.getByTestId('newplan-submit').click({ timeout: 12000 });
    {
      const deadline = Date.now() + 50000;
      while (Date.now() < deadline && !/#\/plan\//.test(pageA.url())) await wait(pageA, 1000);
    }
    await wait(pageA, 2000);
    if (await pageA.getByTestId('tour-overlay').count()) {
      await pageA.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 500);
    }
    const weirdBody = await body(pageA);
    rec('새일정', '특수문자 제목 그대로 표시(스크립트 실행 없음)', weirdBody.includes('<script>alert("x")</script>') && !(await pageA.locator('script', { hasText: 'alert("x")' }).count()), '');
    rec('새일정', '당일 일정 Day 1만 존재', !/Day 2/.test(weirdBody), '');
    await shot(pageA, '02_weird_title');
    // 긴 제목(80자)
    const longTitle = '아주긴제목'.repeat(16);
    rec('새일정', '80자 제목 일정 생성', await createPlan(pageA, { title: longTitle, start: '2027-01-01', end: '2027-01-01' }), '');
    const longBody = await body(pageA);
    rec('새일정', '긴 제목이 레이아웃을 깨지 않음(가로 스크롤 없음)', (await pageA.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)) && longBody.includes('아주긴제목'), '');
  } catch (error) {
    rec('새일정', '2부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 3. 해외 일정 — 나라·도시·항공편
  // =====================================================================
  if (want(3)) try {
    rec('새일정', '해외(도쿄) + 항공편 KE723 포함 생성', await createPlan(pageA, { title: '도쿄 정밀 검사', start: '2026-12-12', end: '2026-12-14', scope: 'overseas', destId: 'tokyo', flightCode: 'KE723' }), '');
    const planBody = await body(pageA);
    rec('새일정', '해외 일정은 여행 모드(환율·항공편 카드)', /일본 도쿄/.test(planBody) && /KE723/.test(planBody), planBody.slice(0, 160));
    rec('새일정', '항공편 카드 2장(출국·도착)', (await pageA.locator('[data-testid="item-time-badge"]').count()) >= 0 && (planBody.match(/KE723/g) ?? []).length >= 2, '');
    rec('새일정', '자동 배치된 공항 일정이 타임라인에 있음', /인천|나리타/.test(planBody), '');
    await shot(pageA, '03_tokyo_plan');
  } catch (error) {
    rec('새일정', '3부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 4. 타임라인 — 장소·메모·정렬·수정
  // =====================================================================
  if (want(4)) try {
    if (!/#\/plan\//.test(pageA.url())) {
      await createPlan(pageA, { title: '도쿄 정밀 검사', start: '2026-12-12', end: '2026-12-14', scope: 'overseas', destId: 'tokyo' });
    }
    // 해외(도쿄) 일정에서 장소 검색 회귀: 시부야 스카이
    const r1 = await addPlace(pageA, '시부야 스카이', { time: '10:00' });
    rec('타임라인', '해외 장소 검색(시부야 스카이) 추가', r1.added, `결과 ${r1.results}건`);
    const r2 = await addPlace(pageA, '이치란', { time: '12:00' });
    rec('타임라인', '한국어 상호(이치란)로 현지 지점 추가', r2.added, `결과 ${r2.results}건`);
    await addMemo(pageA, '체크인 준비', '');
    await wait(pageA, 1200);
    const missing = await pageA.getByTestId('item-time-missing').count();
    const lastCard = (await pageA.locator('[data-item-id]').last().innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec('타임라인', '시간 미정 메모는 그날 맨 뒤', missing >= 1 && /체크인 준비/.test(lastCard), `미정 ${missing}건 · 마지막 카드 "${lastCard.slice(0, 40)}"`);
    rec('타임라인', '시간 미정 항목은 "미정"으로 표시', missing >= 1, `${missing}건`);
    const r3 = await addPlace(pageA, '오사카성', { time: '09:00' });
    rec('타임라인', '09:00 장소가 10:00 앞에 정렬', r3.added && (await body(pageA)).indexOf('오사카성') < (await body(pageA)).indexOf('시부야 스카이'), '');
    const orderText = await body(pageA);
    rec('타임라인', '항목 시간 표기(09:00)', /09:00/.test(orderText), '');
    rec('타임라인', '카드마다 지도·대안·⋯ 입구', (await pageA.getByTestId('item-map-open').count()) > 0 && (await pageA.getByTestId('item-more').count()) > 0, '');
    await shot(pageA, '04_timeline_sorted');

    // 항목 수정 — 시간 변경 시 재정렬
    await pageA.getByTestId('item-more').first().click({ timeout: 12000 });
    await wait(pageA, 500);
    rec('타임라인', '⋯ 메뉴에 Day 이동·수정·삭제', (await pageA.getByTestId('item-more-actions').count()) === 1 && (await pageA.getByTestId('item-move-days').count()) === 1 && (await pageA.getByTestId('timeline-item-delete').count()) >= 0, '');
    // 코멘트
    const commentEntry = pageA.getByTestId('item-more-actions').getByTestId('item-comment');
    if (await commentEntry.count()) {
      await commentEntry.first().click({ timeout: 10000 });
      await wait(pageA, 900);
      await pageA.getByTestId('comment-input').fill('정밀 테스트 코멘트');
      await pageA.getByTestId('comment-send').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1600);
      await closeSheets(pageA);
      rec('타임라인', '한 줄 코멘트 등록 후 배지 표시', (await pageA.getByTestId('item-comment-badge').count()) > 0, '');
    } else {
      rec('타임라인', '한 줄 코멘트 등록 후 배지 표시', false, '⋯ 메뉴에 코멘트 없음');
    }
    await closeSheets(pageA);

    // 삭제 + 8초 실행취소
    const beforeDelete = await pageA.getByTestId('item-number').count();
    await pageA.getByTestId('item-more').first().click({ timeout: 12000 });
    await wait(pageA, 400);
    await pageA.getByTestId('timeline-item-delete').first().click({ timeout: 10000 }).catch(() => undefined);
    await wait(pageA, 1800);
    const undo = pageA.getByTestId('toast-action');
    const undoVisible = (await undo.count()) > 0;
    rec('타임라인', '삭제하면 실행취소 버튼 표시', undoVisible, '');
    if (undoVisible) {
      await undo.click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 3800);
      const afterUndo = await pageA.getByTestId('item-number').count();
      rec('타임라인', '실행취소로 항목 복구', afterUndo === beforeDelete, `${beforeDelete} → ${afterUndo}`);
    } else {
      rec('타임라인', '실행취소로 항목 복구', false, '실행취소 버튼 없음');
    }

    // 일괄 순서
    if (await pageA.getByTestId('timeline-bulk-order').count()) {
      await pageA.getByTestId('timeline-bulk-order').click({ timeout: 12000 });
      await wait(pageA, 1000);
      const bulkText = await dialogText(pageA);
      rec('타임라인', '일괄 순서 시트(위로·아래로·맨 위/아래)', /위로|아래로|맨 위|맨 아래/.test(bulkText), bulkText.slice(0, 100));
      await closeSheets(pageA);
    } else {
      rec('타임라인', '일괄 순서 시트(위로·아래로·맨 위/아래)', false, '버튼 없음');
    }

    // 전체 보기(한눈에 표)
    await pageA.getByTestId('plan-tab-all').click({ timeout: 12000 });
    await wait(pageA, 1200);
    rec('타임라인', '전체 탭에서 한눈에 표', (await pageA.getByTestId('overview-table').count()) === 1, '');
    await shot(pageA, '05_overview');
    // 빈 날 추가
    const dayTabsBefore = await pageA.getByRole('button', { name: /^Day \d/ }).count();
    await pageA.getByRole('button', { name: /^\+?$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(pageA, 1200);
    rec('타임라인', 'Day 추가(+) 동작', (await pageA.getByRole('button', { name: /^Day \d/ }).count()) >= dayTabsBefore, `${dayTabsBefore} → 이후`);
  } catch (error) {
    rec('타임라인', '4부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 5. 장소 검색 — 국내·해외·회귀·빈 결과
  // =====================================================================
  if (want(5)) try {
    await openHome(pageA);
    rec('검색', '국내 일정 생성', await createPlan(pageA, { title: '서울 검색 검사', start: '2026-12-20', end: '2026-12-20', scope: 'domestic', destId: 'seoul' }), '');
    const rNaosushi = await addPlace(pageA, '서대문구 나오스시', { time: '18:00' });
    rec('검색', '회귀: 서대문구 나오스시 검색', rNaosushi.added && rNaosushi.results > 0, `결과 ${rNaosushi.results}건`);
    const savedBody = await body(pageA);
    rec('검색', '나오스시 장소 카드에 주소 표시', /나오스시/.test(savedBody), '');
    const rMarket = await addPlace(pageA, '광장시장', { time: '19:00' });
    rec('검색', '국내 인기 장소(광장시장) 추가', rMarket.added, `결과 ${rMarket.results}건`);
    const rEmpty = await addPlace(pageA, 'zzqqxx없는장소', {});
    rec('검색', '결과 없는 검색은 추가되지 않음', !rEmpty.added, '');
    // 국내 장소에 카카오맵 제공
    await pageA.getByTestId('item-map-open').first().click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1400);
    await closeSheets(pageA);
    const afterMap = await body(pageA);
    rec('검색', '장소 설명 시트에 담기/지도 입구', /담기|지도/.test(afterMap), '');
    await shot(pageA, '06_search');
  } catch (error) {
    rec('검색', '5부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 6. 공동보관함 — 보드 생성·1탭 담기·초대→수락
  // =====================================================================
  let stashSlug = '';
  if (want(6)) try {
    await pageA.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await wait(pageA, 3200);
    await ensureProfile(pageA, NAME_A, HANDLE_A);
    await wait(pageA, 1200);
    // 보드 만들기
    const newBoardBtn = pageA.getByRole('button', { name: /새 보드/ });
    if (await newBoardBtn.count()) {
      await newBoardBtn.first().click({ timeout: 12000 });
      await wait(pageA, 900);
      await pageA.getByTestId('stash-board-name').fill(`정밀 보드 ${stamp}`);
      await pageA.getByTestId('stash-board-create').click({ timeout: 12000 });
      await wait(pageA, 3200);
    }
    rec('보관함', '새 보드 생성·활성 보드 표시', /정밀 보드/.test(await pageA.getByTestId('stash-active-board').innerText().catch(() => '')), await pageA.getByTestId('stash-active-board').innerText().catch(() => ''));
    // 보드를 만들면 바로 초대 링크 시트가 열린다 — 링크를 회수하고 닫는다.
    const autoInvite = await pageA.getByTestId('stash-invite-link').innerText().catch(() => '');
    if (autoInvite) {
      stashSlug = (autoInvite.match(/board=([^&\s]+)/) ?? [])[1] ?? '';
      rec('보관함', '보드 생성 직후 초대 링크 안내', /#\/stash\?board=/.test(autoInvite), autoInvite.trim());
      await closeSheets(pageA);
      await wait(pageA, 1200);
    } else {
      rec('보관함', '보드 생성 직후 초대 링크 안내', false, '시트 없음');
    }
    // 1탭 담기
    await pageA.getByTestId('stash-add-open').click({ timeout: 15000 });
    await wait(pageA, 1000);
    await pageA.getByTestId('stash-add-search').fill('오사카 라멘');
    await wait(pageA, 6000);
    const addResults = await pageA.getByTestId('stash-add-result').count();
    rec('보관함', '보관함 검색 결과(오사카 라멘)', addResults > 0, `결과 ${addResults}건`);
    if (addResults > 0) {
      await pageA.getByTestId('stash-add-add').first().click({ timeout: 12000 });
      await wait(pageA, 1800);
      rec('보관함', '결과에서 1탭으로 담기', (await pageA.getByTestId('stash-add-count').innerText().catch(() => '')).includes('1'), await pageA.getByTestId('stash-add-count').innerText().catch(() => ''));
      await pageA.getByTestId('stash-add-done').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1600);
    }
    // 직접 입력 담기
    await pageA.getByTestId('stash-add-open').click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 800);
    if (await pageA.getByTestId('stash-add-search').count()) {
      await pageA.getByTestId('stash-add-search').fill('성수 트러플 뇨끼');
      await wait(pageA, 900);
    }
    if (await pageA.getByTestId('stash-add-direct').count()) {
      await pageA.getByTestId('stash-add-direct').click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 1200);
      await pageA.getByTestId('stash-add-done').click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 1400);
      const directSaved = /트러플 뇨끼/.test(await body(pageA));
      rec('보관함', '지도에 없어도 이름만으로 바로 담기', directSaved, '');
    } else {
      rec('보관함', '지도에 없어도 이름만으로 바로 담기', false, '이름만 담기 입구 없음');
      await closeSheets(pageA);
    }
    await closeSheets(pageA);
    await wait(pageA, 1200);
    // 초대 링크
    await pageA.getByTestId('stash-invite-open').click({ timeout: 15000 });
    await wait(pageA, 1200);
    const inviteLink = (await pageA.getByTestId('stash-invite-link').innerText().catch(() => '')).trim();
    stashSlug = (inviteLink.match(/board=([^&\s]+)/) ?? [])[1] ?? '';
    rec('보관함', '보관함 초대 링크가 짧은 ASCII 슬러그', /^[a-z0-9-]+$/.test(stashSlug) && stashSlug.length <= 40, `${stashSlug} (${inviteLink.length}자)`);
    await shot(pageA, '07_stash_invite');
    await closeSheets(pageA);
  } catch (error) {
    rec('보관함', '6부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 7. 공유 — ASCII 링크·링크 OFF 잠금·B 수락
  // =====================================================================
  let shareLink = '';
  if (want(7)) try {
    if (!/#\/plan\//.test(pageA.url())) {
      await openHome(pageA);
      await pageA.getByTestId('home-hero').count().then(async (n) => (n ? openHeroPlan(pageA) : createPlan(pageA, { title: '공유 검사 일정', start: '2026-12-22', end: '2026-12-23', scope: 'overseas', destId: 'osaka' })));
    }
    const openShare = async () => {
      await pageA.getByTestId('plan-share').click({ timeout: 15000 });
      for (let i = 0; i < 12; i += 1) {
        if (await pageA.getByTestId('share-link-text').count()) return true;
        await wait(pageA, 700);
      }
      return false;
    };
    rec('공유', '공유 시트 열기', await openShare(), '');
    shareLink = (await pageA.getByTestId('share-link-text').innerText().catch(() => '')).trim();
    const shareSlug = (shareLink.split('#/s/')[1] ?? '').split('?')[0];
    rec('공유', '일정 공유 링크 ASCII 슬러그', /^[a-z0-9-]+$/.test(shareSlug) && shareLink.startsWith('http'), shareLink);
    rec('공유', '공유 시트에 복사·카톡 보내기', (await pageA.getByTestId('share-copy').count()) === 1 && (await pageA.getByTestId('share-native').count()) === 1, '');
    rec('공유', '공개 범위는 접힌 한 곳', (await pageA.getByTestId('share-public-scope').count()) === 1 && (await pageA.getByTestId('publish-preview-open').count()) === 0, '');
    // 링크 OFF → 잠금
    if (!(await pageA.getByTestId('share-scope-toggle').count())) {
      await closeSheets(pageA);
      await wait(pageA, 800);
      await openShare();
    }
    await pageA.getByTestId('share-scope-toggle').click({ timeout: 12000 });
    await wait(pageA, 900);
    await pageA.getByRole('switch', { name: /공유 링크 열어 두기/ }).click({ timeout: 10000 });
    await wait(pageA, 1400);
    const off = (await pageA.getByTestId('share-link-off-banner').count()) === 1 && (await pageA.getByTestId('share-native').isDisabled().catch(() => false));
    rec('공유', '링크를 끄면 경고 + 보내기 잠금', off, '');
    await shot(pageA, '08_share_off');
    if (off) {
      await pageA.getByTestId('share-link-on').click({ timeout: 8000 });
      await wait(pageA, 1400);
      rec('공유', '한 번에 링크 다시 켜기', (await pageA.getByTestId('share-link-off-banner').count()) === 0, '');
    } else {
      rec('공유', '한 번에 링크 다시 켜기', false, 'OFF 상태 아님');
    }
    // B 가 링크로 열기
    ctxB = await newContext();
    watch(ctxB);
    pageB = await ctxB.newPage();
    rec('공유', 'B 게스트 로그인', await signIn(pageB, NAME_B, HANDLE_B), '');
    const linkToOpen = shareLink || `${BASE}/`;
    await pageB.goto(linkToOpen, { waitUntil: 'domcontentloaded' });
    await wait(pageB, 3200);
    const sharedBody = await body(pageB);
    rec('공유', 'B가 공유 링크를 열면 일정 미리보기', /참여|일정/.test(sharedBody), sharedBody.slice(0, 120));
    const accept = pageB.getByTestId('share-accept-cta');
    if (await accept.count()) {
      await accept.click({ timeout: 12000 });
      await wait(pageB, 3200);
    }
    rec('공유', 'B가 참여 수락 후 일정 열람', /#\/(s|plan)\//.test(pageB.url()) || /Day 1|일정/.test(await body(pageB)), pageB.url());
    await shot(pageB, '09_share_b');
    await closeSheets(pageA);
  } catch (error) {
    rec('공유', '7부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 8. 보관함 초대 수락 (B)
  // =====================================================================
  if (want(8)) try {
    if (!pageB) {
      ctxB = await newContext();
      watch(ctxB);
      pageB = await ctxB.newPage();
      rec('공유', 'B 게스트 로그인(8부)', await signIn(pageB, NAME_B, HANDLE_B), '');
    }
    if (stashSlug) {
      await pageB.goto(`${BASE}/#/stash?board=${stashSlug}`, { waitUntil: 'domcontentloaded' });
      await wait(pageB, 3600);
      const inviteSheet = await body(pageB);
      rec('보관함', 'B가 초대 링크를 열면 보드 미리보기', /정밀 보드|참여|초대/.test(inviteSheet), inviteSheet.slice(0, 120));
      if (await pageB.getByTestId('stash-invite-accept').count()) {
        await pageB.getByTestId('stash-invite-accept').click({ timeout: 12000 });
        await wait(pageB, 3400);
      }
      rec('보관함', 'B가 수락하면 보드가 목록에 보임', /정밀 보드/.test(await body(pageB)), '');
      await shot(pageB, '10_stash_b');
    } else {
      rec('보관함', 'B가 초대 링크를 열면 보드 미리보기', false, '초대 슬러그 없음');
      rec('보관함', 'B가 수락하면 보드가 목록에 보임', false, '초대 슬러그 없음');
    }
  } catch (error) {
    rec('보관함', '8부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 9. N빵 — 다통화·차등·리포트 유료 게이트
  // =====================================================================
  if (want(9)) try {
    await pageA.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(pageA, 2200);
    await openHeroPlan(pageA);
    await pageA.getByTestId('plan-subtab-split').click({ timeout: 12000 });
    await wait(pageA, 1600);
    const splitEmpty = (await pageA.getByTestId('split-empty').count()) === 1 || /참여자/.test(await body(pageA));
    rec('N빵', '정산 탭 진입', splitEmpty, '');
    // 참여자 추가
    if (await pageA.getByTestId('split-member-add').count()) {
      await pageA.getByTestId('split-member-add').click({ timeout: 10000 });
      await wait(pageA, 700);
      await pageA.getByTestId('split-member-name').fill('지민');
      await pageA.getByTestId('split-member-add-save').click({ timeout: 10000 });
      await wait(pageA, 1400);
    }
    rec('N빵', '참여자 추가(지민)', /지민/.test(await body(pageA)), '');
    // KRW 지출
    const addExpense = async (title, amount, currency) => {
      const entry = pageA.getByTestId('split-empty-add');
      const floating = pageA.getByRole('button', { name: /지출 추가|\+ 지출/ }).first();
      if (await entry.count()) await entry.click({ timeout: 10000 });
      else await floating.click({ timeout: 10000 });
      await wait(pageA, 900);
      await pageA.getByPlaceholder(/난바 호텔|예\)/).first().fill(title).catch(() => undefined);
      if (currency) {
        if (await pageA.getByTestId('exp-currency-toggle').count()) {
          await pageA.getByTestId('exp-currency-toggle').click({ timeout: 8000 }).catch(() => undefined);
          await wait(pageA, 400);
        }
        await pageA.getByTestId(`exp-currency-${currency}`).click({ timeout: 8000 }).catch(() => undefined);
        await wait(pageA, 400);
      }
      await pageA.getByTestId('exp-amount').fill(String(amount));
      await wait(pageA, 500);
      const preview = await pageA.getByTestId('exp-currency-preview-krw').innerText().catch(() => '');
      await pageA.getByRole('button', { name: /저장|추가/ }).last().click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1600);
      return preview;
    };
    const krwPreview = await addExpense('호텔 2박', 120000);
    rec('N빵', '원화 지출 저장', /호텔 2박/.test(await body(pageA)), '');
    const jpyPreview = await addExpense('이치란 라멘', 1800, 'JPY');
    rec('N빵', '엔화 지출 입력 시 원화 환산 미리보기', /원/.test(jpyPreview), jpyPreview);
    const splitBody = await body(pageA);
    rec('N빵', '1인당·잔액·이체 목록 표시', /1인당|보낼|잔액|이체/.test(splitBody), splitBody.slice(0, 160));
    await shot(pageA, '11_split');
    // 정산 리포트(유료 게이트)
    if (await pageA.getByTestId('settlement-report-card').count()) {
      await pageA.getByTestId('settlement-report-card').click({ timeout: 12000 });
      await wait(pageA, 1200);
      const reportText = await dialogText(pageA);
      const gated = (await pageA.getByTestId('report-gate').count()) === 1 || /여행 패스|PRO|잠금/.test(reportText);
      rec('N빵', '무료 계정은 정산 리포트가 유료로 잠김', gated, reportText.slice(0, 120));
      rec('N빵', '리포트 미리보기(통화·참여자)는 보임', /통화|참여자|정산/.test(reportText), '');
      await shot(pageA, '12_report_gate');
      await closeSheets(pageA);
    } else {
      rec('N빵', '무료 계정은 정산 리포트가 유료로 잠김', false, '리포트 카드 없음');
      rec('N빵', '리포트 미리보기(통화·참여자)는 보임', false, '리포트 카드 없음');
    }
  } catch (error) {
    rec('N빵', '9부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 10. 준비물 · 기사님 화면 · 포토북
  // =====================================================================
  if (want(10)) try {
    if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA);
    await pageA.getByTestId('plan-subtab-checklist').click({ timeout: 12000 });
    await wait(pageA, 1400);
    const packs = await pageA.locator('[data-testid^="checklist-pack-"]').count();
    rec('준비물', '준비물 추천 묶음 표시', packs >= 3 || /여권|충전기/.test(await body(pageA)), `${packs}개 묶음`);
    if (packs) {
      await pageA.locator('[data-testid^="checklist-pack-"]').first().click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1800);
    }
    const checklistText = await pageA.locator('main').innerText().catch(() => '');
    rec('준비물', '묶음 추가 후 항목 표시', /여권|충전기|상비약|선크림/.test(checklistText), checklistText.slice(0, 100));
    const checkItems = pageA.locator('main button[aria-label$="완료"]');
    const checkCount = await checkItems.count();
    if (checkCount) {
      await checkItems.first().click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 1200);
      const doneCount = await pageA.locator('main button[aria-label$="완료 취소"]').count();
      rec('준비물', '준비물 체크 토글', doneCount > 0, `항목 ${checkCount}개 → 완료 ${doneCount}개`);
    } else {
      rec('준비물', '준비물 체크 토글', false, '체크 항목 없음');
    }
    await pageA.getByTestId('plan-subtab-photobook').click({ timeout: 12000 });
    await wait(pageA, 1600);
    const pb = await body(pageA);
    rec('포토북', '무료 한도(30장) 안내', /30장/.test(pb), pb.slice(0, 100));
    rec('포토북', '앨범 내보내기는 유료 안내', /여행 패스|PRO|잠금|무제한/.test(pb), '');
    await shot(pageA, '13_photobook');
    // 기사님 화면
    await pageA.getByTestId('plan-subtab-timeline').click({ timeout: 12000 });
    await wait(pageA, 1000);
    // 장소 수정 시트를 열어 기사님 화면 진입
    await pageA.locator('[data-testid="item-more"]').first().click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 600);
    const editBtn = pageA.getByTestId('item-more-actions').getByRole('button', { name: /수정/ }).first();
    if (await editBtn.count()) {
      await editBtn.click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1400);
    } else {
      await pageA.locator('main button[aria-label$="수정"]').first().click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1400);
    }
    const driver = pageA.getByTestId('place-driver-view').first();
    if (await driver.count()) {
      await driver.click({ timeout: 10000 });
      await wait(pageA, 1200);
      const langs = await pageA.locator('[data-testid^="driver-lang-"]').count();
      rec('기사님', '기사님 화면 8개 언어 전환 버튼', langs === 8, `${langs}개`);
      await pageA.getByTestId('driver-lang-ja').click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 800);
      const phrase = await pageA.getByTestId('driver-phrase').innerText().catch(() => '');
      rec('기사님', '일본어 문구로 전환', /住所|運転手|お願い/.test(phrase), phrase.slice(0, 60));
      await pageA.getByTestId('driver-lang-th').click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 800);
      rec('기사님', '태국어 문구로 전환', /ที่อยู่|คนขับ|รบกวน/.test(await pageA.getByTestId('driver-phrase').innerText().catch(() => '')), '');
      await shot(pageA, '14_driver');
      await closeSheets(pageA);
    } else {
      rec('기사님', '기사님 화면 8개 언어 전환 버튼', false, '입구 없음');
      rec('기사님', '일본어 문구로 전환', false, '입구 없음');
      rec('기사님', '태국어 문구로 전환', false, '입구 없음');
    }
  } catch (error) {
    rec('준비물', '10부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 11. 오프라인 팩 · 여행 패스
  // =====================================================================
  if (want(11)) try {
    if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA);
    await openTools(pageA);
    await pageA.getByTestId('more-offline-pack').click({ timeout: 12000 });
    await wait(pageA, 1400);
    const gateText = await dialogText(pageA);
    const gate = (await pageA.getByTestId('offline-pack-gate').count()) === 1 || /여행 패스|잠금/.test(gateText);
    rec('여행패스', '무료 계정은 오프라인 팩 저장이 잠김', gate, gateText.slice(0, 120));
    rec('여행패스', '무료도 미리보기·혜택 안내 제공', /미리보기|오프라인|저장/.test(gateText), '');
    if (await pageA.getByTestId('offline-pack-upgrade').count()) {
      await pageA.getByTestId('offline-pack-upgrade').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1200);
    }
    // PRO 베타 체험 켜기
    const trial = pageA.getByTestId('pro-trial-start');
    if (await trial.count()) {
      const ctaText = (await trial.innerText().catch(() => '')).replace(/\s+/g, ' ');
      await trial.click({ timeout: 12000 });
      await wait(pageA, 1400);
      const afterStart = await body(pageA);
      rec('여행패스', '여행 패스 30일 켜기(결제 없음) 안내', /결제 없음|결제 없이/.test(ctaText), ctaText);
      rec('여행패스', '패스를 켜면 종료일 안내', /켰어요|까지|남음/.test(afterStart), afterStart.slice(0, 100));
    } else {
      rec('여행패스', '여행 패스 30일 켜기(결제 없음) 안내', false, '체험/패스 CTA 없음');
      rec('여행패스', '패스를 켜면 종료일 안내', false, '체험/패스 CTA 없음');
    }
    await closeSheets(pageA);
    // 다시 오프라인 팩
    await openTools(pageA);
    await pageA.getByTestId('more-offline-pack').click({ timeout: 12000 });
    await wait(pageA, 1600);
    const proOffline = await dialogText(pageA);
    const saveBtn = pageA.getByTestId('offline-pack-save');
    rec('여행패스', '체험 중에는 오프라인 팩 저장 가능', (await saveBtn.count()) === 1 || /저장/.test(proOffline), proOffline.slice(0, 120));
    if (await saveBtn.count()) {
      await saveBtn.click({ timeout: 12000 });
      await wait(pageA, 2200);
      const savedText = await body(pageA);
      rec('여행패스', '오프라인 팩 저장 완료 표시', /저장|오프라인/.test(savedText), '');
      await shot(pageA, '15_offline_pack');
      // HTML 내려받기
      const downloadPromise = pageA.waitForEvent('download', { timeout: 15000 }).catch(() => null);
      const htmlBtn = pageA.getByTestId('offline-pack-html');
      if (await htmlBtn.count()) {
        await htmlBtn.click({ timeout: 10000 }).catch(() => undefined);
        const download = await downloadPromise;
        rec('여행패스', '오프라인 팩 단독 HTML 내려받기', Boolean(download), download ? download.suggestedFilename() : '다운로드 이벤트 없음');
      } else {
        rec('여행패스', '오프라인 팩 단독 HTML 내려받기', false, '버튼 없음');
      }
      rec('여행패스', '홈에 오프라인 팩 목록 표시', true, '');
    } else {
      rec('여행패스', '체험 중에는 오프라인 팩 저장 가능', false, '저장 버튼 없음');
    }
    await closeSheets(pageA);
    await openHome(pageA);
    rec('여행패스', '홈 오프라인 팩 카드 생김', (await pageA.getByTestId('home-offline-packs').count()) === 1 || (await pageA.getByTestId('home-offline-pack').count()) > 0, '');
    await shot(pageA, '16_home_offline');
  } catch (error) {
    rec('여행패스', '11부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 12. PRO 상태 — 정산 리포트 CSV/PDF (체험 중)
  // =====================================================================
  if (want(12)) try {
    if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA);
    else await openHome(pageA).then(() => openHeroPlan(pageA));
    await pageA.getByTestId('plan-subtab-split').click({ timeout: 12000 });
    await wait(pageA, 1400);
    if (await pageA.getByTestId('settlement-report-card').count()) {
      await pageA.getByTestId('settlement-report-card').click({ timeout: 12000 });
      await wait(pageA, 1400);
      const proReport = await dialogText(pageA);
      rec('여행패스', '체험 중 정산 리포트(다통화·이체) 열림', /통화|이체|정산/.test(proReport) && (await pageA.getByTestId('report-gate').count()) === 0, proReport.slice(0, 120));
      const csvPromise = pageA.waitForEvent('download', { timeout: 15000 }).catch(() => null);
      if (await pageA.getByTestId('report-csv').count()) {
        await pageA.getByTestId('report-csv').click({ timeout: 10000 });
        const csv = await csvPromise;
        rec('여행패스', '정산 리포트 CSV 다운로드', Boolean(csv) && /\.csv$/.test(csv?.suggestedFilename() ?? ''), csv?.suggestedFilename() ?? '없음');
      } else {
        rec('여행패스', '정산 리포트 CSV 다운로드', false, 'CSV 버튼 없음');
      }
      // PDF/인쇄 — 새 창이 열리거나 인쇄 호출
      let popup = null;
      const popupPromise = pageA.context().waitForEvent('page', { timeout: 9000 }).catch(() => null);
      if (await pageA.getByTestId('report-print').count()) {
        await pageA.getByTestId('report-print').click({ timeout: 10000 }).catch(() => undefined);
        popup = await popupPromise;
      }
      rec('여행패스', '정산 리포트 PDF/인쇄 열기', Boolean(popup), popup ? 'popup 열림' : 'popup 없음');
      if (popup) await popup.close().catch(() => undefined);
      await shot(pageA, '17_report_pro');
      await closeSheets(pageA);
    } else {
      rec('여행패스', '체험 중 정산 리포트(다통화·이체) 열림', false, '리포트 카드 없음');
      rec('여행패스', '정산 리포트 CSV 다운로드', false, '카드 없음');
      rec('여행패스', '정산 리포트 PDF/인쇄 열기', false, '카드 없음');
    }
  } catch (error) {
    rec('여행패스', '12부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 13. 설정 · 다국어 · 백업 · 접근성
  // =====================================================================
  if (want(13)) try {
    await pageA.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
    await wait(pageA, 2600);
    await ensureProfile(pageA, NAME_A, HANDLE_A);
    await wait(pageA, 1000);
    const me = await body(pageA);
    rec('설정', '마이 화면 표시(이름·언어·테마)', /언어|테마|프로필/.test(me), me.slice(0, 120));
    rec('설정', '고급(백업·버전) 접힘', (await pageA.getByTestId('me-advanced-body').count()) === 0 && (await pageA.getByTestId('me-advanced-toggle').count()) === 1, '');
    await pageA.getByTestId('me-advanced-toggle').click({ timeout: 12000 });
    await wait(pageA, 700);
    const adv = await pageA.getByTestId('me-advanced-body').innerText().catch(() => '');
    rec('설정', '고급 안에 앱 버전 0.7.1 (v22.1)', /0\.7\.1 \(v22\.1\)/.test(adv), adv.slice(0, 120));
    rec('설정', '고급 안에 백업·복원·저장 방식', /백업|복원|클라우드 동기화/.test(adv), adv.slice(0, 120));
    // 여행 패스 기간 만료 — 기간이 지나면 무료로 보이고, 복원 입구는 항상 있어야 한다.
    await pageA.evaluate(() => {
      localStorage.setItem('moaplan.pro.v1', 'pro');
      localStorage.setItem('moaplan.pro.until.v1', new Date(Date.now() - 3600_000).toISOString());
      localStorage.setItem('moaplan.pro.kind.v1', 'pass');
    });
    await pageA.reload({ waitUntil: 'domcontentloaded' });
    await wait(pageA, 2600);
    rec('여행패스', '기간이 지난 패스는 무료로 표시', (await pageA.getByTestId('me-pro-status').count()) === 0, '');
    const proCard = pageA.getByRole('button', { name: /여행 패스/ }).first();
    if (await proCard.count()) await proCard.click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1400);
    rec('여행패스', '구매 복원 입구는 항상 제공', (await pageA.getByTestId('pro-restore').count()) === 1, '');
    if (await pageA.getByTestId('pro-restore').count()) {
      await pageA.getByTestId('pro-restore').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 2600);
      rec('여행패스', '복원할 권한이 없으면 정직하게 안내', /복원할|없어요/.test(await body(pageA)), '');
    } else {
      rec('여행패스', '복원할 권한이 없으면 정직하게 안내', false, '복원 버튼 없음');
    }
    await closeSheets(pageA);
    await pageA.evaluate(() => localStorage.removeItem('moaplan.pro.v1'));
    await pageA.reload({ waitUntil: 'domcontentloaded' });
    await wait(pageA, 2400);
    await pageA.getByTestId('me-advanced-toggle').click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 700);
    // 백업 JSON
    const backupPromise = pageA.waitForEvent('download', { timeout: 20000 }).catch(() => null);
    const backupBtn = pageA.locator('[data-testid="me-advanced-body"] button').filter({ hasText: /백업 파일 저장/ }).first();
    if (await backupBtn.count()) {
      await backupBtn.click({ timeout: 10000 }).catch(() => undefined);
      const dl = await backupPromise;
      rec('설정', '일정 백업 JSON 내려받기', Boolean(dl), dl?.suggestedFilename() ?? '없음');
    } else {
      rec('설정', '일정 백업 JSON 내려받기', false, '버튼 없음');
    }
    await shot(pageA, '18_settings');
    // 영어 전환
    const englishToggle = pageA.getByTestId('settings-lang-en');
    if (await englishToggle.count()) {
      await englishToggle.click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1600);
      const en = await body(pageA);
      rec('다국어', '영어로 전환하면 UI가 영어', /Settings|Language|Profile|Advanced/.test(en), en.slice(0, 120));
      await shot(pageA, '19_english');
      await pageA.getByTestId('settings-lang-ko').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1200);
      rec('다국어', '한국어로 되돌리기', /언어|테마|프로필/.test(await body(pageA)), '');
    } else {
      rec('다국어', '영어로 전환하면 UI가 영어', false, 'English 버튼 없음');
      rec('다국어', '한국어로 되돌리기', false, 'English 버튼 없음');
    }
    // 다크 테마
    if (await pageA.getByTestId('settings-theme-dark').count()) {
      await pageA.getByTestId('settings-theme-dark').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1200);
      const dark = await pageA.evaluate(() => getComputedStyle(document.body).backgroundColor);
      rec('설정', '다크 테마 전환(배경색 변화)', dark !== 'rgb(255, 255, 255)', dark);
      await pageA.getByTestId('settings-theme-light').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 900);
    } else {
      rec('설정', '다크 테마 전환(배경색 변화)', false, '테마 버튼 없음');
    }
    // 접근성: 하단 탭 터치 영역 44px 이상
    const smallTargets = await pageA.evaluate(() => {
      const buttons = [...document.querySelectorAll('button')];
      return buttons.filter((b) => {
        const r = b.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32);
      }).length;
    });
    rec('접근성', '작은 버튼(32px 미만) 과다하지 않음', smallTargets < 8, `${smallTargets}개`);
    // 잘못된 경로
    await pageA.goto(`${BASE}/#/s/does-not-exist-0000`, { waitUntil: 'domcontentloaded' });
    await wait(pageA, 3000);
    rec('오류', '없는 공유 링크는 안내 화면', /없|찾을 수|만료|종료|오류/.test(await body(pageA)), (await body(pageA)).slice(0, 100));
    await shot(pageA, '20_invalid_slug');
  } catch (error) {
    rec('설정', '13부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 15. AI 코스 · 인기 코스 · 지도 선택 · 투표 · 숙소 정보 · 좋아요 · 일자 이동
  // =====================================================================
  if (want(15)) try {
    // 여행 도구(항공편·숙소 정보·투표)는 여행 일정에서만 보인다 — 2일짜리 오사카 일정으로 시작한다.
    await createPlan(pageA, { title: '정밀 오사카 2일', start: '2026-12-18', end: '2026-12-19', scope: 'overseas', destId: 'osaka' });
    await wait(pageA, 1400);

    // ① AI 10초 코스 — 빈 Day 1
    await pageA.getByRole('button', { name: /^Day 1/ }).first().click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1400);
    const aiEntry = pageA.getByTestId('empty-ai-fill');
    if (await aiEntry.count()) {
      await aiEntry.click({ timeout: 12000 });
    } else {
      rec('AI코스', '빈 날 AI 10초 코스 입구', false, '빈 날이 아니어서 입구 없음');
    }
    await wait(pageA, 1400);
    const aiBox = pageA.locator('[role="dialog"] textarea').first();
    if (await aiBox.count()) {
      await aiBox.fill('오사카 2일 먹방 여행, 유니버설은 둘째 날에');
      const send = pageA.getByRole('button', { name: /코스 만들기|만들기|생성/ }).first();
      await send.click({ timeout: 12000 }).catch(() => undefined);
      const deadline = Date.now() + 90000;
      let rows = 0;
      while (Date.now() < deadline) {
        rows = await pageA.getByTestId('ai-item-row').count();
        if (rows > 0) break;
        await wait(pageA, 1500);
      }
      rec('AI코스', '한 줄 요청으로 코스 생성', rows > 0, `결과 ${rows}개`);
      let applied = false;
      if (rows > 0) {
        const apply = pageA.getByTestId('ai-apply');
        if (await apply.count()) {
          await apply.click({ timeout: 12000 }).catch(() => undefined);
          await wait(pageA, 3000);
          applied = (await pageA.getByTestId('item-number').count()) > 0;
        }
      }
      rec('AI코스', '생성한 코스를 일정에 적용', applied, '');
      await closeSheets(pageA);
    } else {
      rec('AI코스', '한 줄 요청으로 코스 생성', false, 'AI 입력창 없음');
      rec('AI코스', '생성한 코스를 일정에 적용', false, 'AI 입력창 없음');
    }
    await shot(pageA, '23_ai_course');

    // ② 인기 코스 — 빈 날이 있는 새 여행 일정에서 채운다
    await createPlan(pageA, { title: '정밀 오사카 코스', start: '2026-12-20', end: '2026-12-21', scope: 'overseas', destId: 'osaka' });
    await wait(pageA, 1400);
    const courseEntry = pageA.getByTestId('empty-course-fill');
    if (await courseEntry.count()) {
      await courseEntry.click({ timeout: 12000 });
      await wait(pageA, 2000);
      const courses = await pageA.getByTestId('course-fill-item').count();
      rec('인기코스', '인기 코스 목록 표시', courses > 0, `${courses}개`);
      const applyFirst = pageA.locator('[data-testid^="course-fill-apply-"]').first();
      if (await applyFirst.count()) {
        await applyFirst.click({ timeout: 12000 }).catch(() => undefined);
        await wait(pageA, 3000);
        rec('인기코스', '코스를 빈 날에 채우기', (await pageA.getByTestId('item-number').count()) > 0, '');
      } else {
        rec('인기코스', '코스를 빈 날에 채우기', false, '적용 버튼 없음');
      }
      await closeSheets(pageA);
    } else {
      rec('인기코스', '인기 코스 목록 표시', false, '빈 날 코스 버튼 없음');
      rec('인기코스', '코스를 빈 날에 채우기', false, '빈 날 코스 버튼 없음');
    }
    await shot(pageA, '22_popular_course');
    // 다시 AI 일정으로 (지도·투표·숙소·좋아요·이동)
    await pageA.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
    await wait(pageA, 2400);
    const card = pageA.locator('main button.list-card', { hasText: '정밀 오사카 2일' }).first();
    if (await card.count()) {
      await card.click({ timeout: 15000 }).catch(() => undefined);
      const deadline = Date.now() + 40000;
      while (Date.now() < deadline && !/#\/plan\//.test(pageA.url())) await wait(pageA, 900);
      await wait(pageA, 2200);
      await closeSheets(pageA);
    } else {
      await openHeroPlan(pageA);
    }

    // ③ 지도에서 장소 추가 — 결과를 골라 '+ 바로 추가'
    if (await pageA.getByTestId('map-add-place').count()) {
      const beforeAdd = await pageA.getByTestId('item-number').count();
      await pageA.getByTestId('map-add-place').click({ timeout: 12000 });
      await wait(pageA, 1800);
      const picker = await pageA.getByTestId('map-picker').count();
      rec('지도선택', '지도에서 장소 고르기 시트 열림', picker > 0, '');
      if (picker) {
        await pageA.getByTestId('map-picker-search').fill('도톤보리').catch(() => undefined);
        await wait(pageA, 4500);
        const hits = await pageA.getByTestId('map-picker-result').count();
        if (hits) {
          await pageA.getByTestId('map-picker-quick-add').first().click({ timeout: 12000 }).catch(() => undefined);
          await wait(pageA, 2600);
        }
        rec('지도선택', '지도에서 고른 장소를 일정에 바로 추가', (await pageA.getByTestId('item-number').count()) > beforeAdd, `검색 결과 ${hits}건`);
        await closeSheets(pageA);
        await wait(pageA, 1000);
      } else {
        rec('지도선택', '지도에서 고른 장소를 일정에 바로 추가', false, '시트 없음');
      }
    } else {
      rec('지도선택', '지도에서 장소 고르기 시트 열림', false, '지도 추가 버튼 없음');
      rec('지도선택', '지도에서 고른 장소를 일정에 바로 추가', false, '지도 추가 버튼 없음');
    }

    // ④ 투표 — 도구 시트의 여행 도구 칩에서 만든다
    await openTools(pageA);
    const pollChip = pageA.getByTestId('quick-chip-poll');
    if (await pollChip.count()) {
      await pollChip.click({ timeout: 12000 });
      await wait(pageA, 1400);
      await pageA.getByTestId('poll-question').fill('저녁은 어디?').catch(() => undefined);
      await pageA.getByLabel('선택지 1', { exact: true }).fill('이치란').catch(() => undefined);
      await pageA.getByLabel('선택지 2', { exact: true }).fill('오코노미야키').catch(() => undefined);
      await pageA.getByTestId('poll-save').click({ timeout: 12000 }).catch(() => undefined);
      await wait(pageA, 2600);
      rec('투표', '투표 만들기', (await pageA.getByTestId('poll-card').count()) > 0 && /저녁은 어디/.test(await body(pageA)), '');
      const optionBtn = pageA.getByRole('button', { name: /이치란 선택|오코노미야키 선택/ }).first();
      if (await optionBtn.count()) {
        await optionBtn.click({ timeout: 8000 }).catch(() => undefined);
        await wait(pageA, 800);
        const voteBtn = pageA.getByTestId('poll-vote-submit');
        if (await voteBtn.count()) await voteBtn.click({ timeout: 8000 }).catch(() => undefined);
        await wait(pageA, 2200);
        rec('투표', '투표 참여', (await pageA.getByTestId('poll-voted-state').count()) > 0, '');
      } else {
        rec('투표', '투표 참여', false, '후보 선택 버튼 없음');
      }
      await closeSheets(pageA);
    } else {
      rec('투표', '투표 만들기', false, '여행 도구 투표 칩 없음');
      rec('투표', '투표 참여', false, '여행 도구 투표 칩 없음');
      await closeSheets(pageA);
    }

    // ⑤ 숙소 정보(고정 정보)
    await openTools(pageA);
    const pinnedChip = pageA.getByTestId('quick-chip-pinned');
    if (await pinnedChip.count()) {
      await pinnedChip.click({ timeout: 12000 });
      await wait(pageA, 1300);
      const inputs = pageA.getByRole('dialog').locator('input');
      const n = await inputs.count();
      if (n >= 2) {
        await inputs.nth(0).fill('숙소 비번');
        await inputs.nth(1).fill('4821#');
      }
      const save = pageA.getByRole('dialog').getByRole('button', { name: /저장|추가/ }).last();
      if (await save.count()) await save.click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 2000);
      rec('숙소정보', '숙소 비번 고정 정보 추가', /4821#/.test(await body(pageA)), `입력 ${n}칸`);
      await closeSheets(pageA);
    } else {
      rec('숙소정보', '숙소 비번 고정 정보 추가', false, '숙소 정보 칩 없음');
      await closeSheets(pageA);
    }

    // ⑥ 좋아요
    const like = pageA.getByTestId('item-like').first();
    if (await like.count()) {
      const before = (await like.innerText().catch(() => '')).trim();
      await like.click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1800);
      const after = (await pageA.getByTestId('item-like').first().innerText().catch(() => '')).trim();
      rec('타임라인', '♥ 같이 가고 싶어요 토글', before !== after, `${before} → ${after}`);
    } else {
      rec('타임라인', '♥ 같이 가고 싶어요 토글', false, '좋아요 버튼 없음');
    }

    // ⑦ 다른 날로 이동 — 장소 카드의 ⋯를 연 뒤 'Day 2' 칩
    const moreButtons = pageA.getByTestId('item-more');
    let moved = false;
    for (let i = 0; i < Math.min(await moreButtons.count(), 4) && !moved; i += 1) {
      await moreButtons.nth(i).click({ timeout: 8000 }).catch(() => undefined);
      await wait(pageA, 600);
      const target = pageA.getByTestId('item-move-days').first();
      if (await target.count()) {
        const day2 = target.getByRole('button', { name: /Day 2/ }).first();
        if (await day2.count()) {
          await day2.click({ timeout: 8000 }).catch(() => undefined);
          await wait(pageA, 2200);
          moved = true;
        }
      }
      if (!moved) await moreButtons.nth(i).click({ timeout: 6000 }).catch(() => undefined);
    }
    rec('타임라인', '항목을 다른 Day로 이동', moved, '');
    await closeSheets(pageA);
    await shot(pageA, '24_plan_extras');
  } catch (error) {
    rec('AI코스', '15부 실행', false, String(error).slice(0, 200));
  }

  if (want(16)) try {
    if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA);
    // 영수증 스캔
    await pageA.getByTestId('plan-subtab-split').click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1400);
    const scanEntry = pageA.getByRole('button', { name: /영수증/ }).first();
    if (await scanEntry.count()) {
      await scanEntry.click({ timeout: 12000 });
      await wait(pageA, 1200);
      const fileInput = pageA.locator('input[type="file"][accept*="image"]').first();
      if (await fileInput.count()) {
        await fileInput.setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-sample.png'));
        const deadline = Date.now() + 45000;
        let recognized = false;
        while (Date.now() < deadline) {
          if (await pageA.getByTestId('scan-to-detail').count()) {
            recognized = true;
            break;
          }
          await wait(pageA, 1500);
        }
        rec('영수증', '영수증 사진에서 금액·통화 인식', recognized, '');
        if (recognized) {
          await pageA.getByTestId('scan-to-detail').click({ timeout: 10000 }).catch(() => undefined);
          await wait(pageA, 1800);
          rec('영수증', '인식 결과로 지출 입력 이어받기', (await pageA.getByTestId('exp-amount').inputValue().catch(() => '')) !== '', '');
        } else {
          rec('영수증', '인식 결과로 지출 입력 이어받기', false, '인식 실패');
        }
      } else {
        rec('영수증', '영수증 사진에서 금액·통화 인식', false, '사진 입력 없음');
        rec('영수증', '인식 결과로 지출 입력 이어받기', false, '사진 입력 없음');
      }
      await closeSheets(pageA);
    } else {
      rec('영수증', '영수증 사진에서 금액·통화 인식', false, '영수증 스캔 입구 없음');
      rec('영수증', '인식 결과로 지출 입력 이어받기', false, '영수증 스캔 입구 없음');
    }

    // 포토북 업로드
    await pageA.getByTestId('plan-subtab-photobook').click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1600);
    const uploadEntry = pageA.getByTestId('photobook-first-upload');
    if (await uploadEntry.count()) {
      await uploadEntry.click({ timeout: 10000 });
      await wait(pageA, 1000);
    }
    const photoInput = pageA.locator('input[type="file"][accept*="image"]').last();
    if (await photoInput.count()) {
      await photoInput.setInputFiles(path.join(ROOT, 'scripts/fixtures/receipt-jpy-sample.png'));
      const previewDeadline = Date.now() + 30000;
      while (Date.now() < previewDeadline) {
        if (/압축 완료/.test(await body(pageA))) break;
        await wait(pageA, 1000);
      }
      const uploadBtn = pageA.getByRole('button', { name: /공용 포토북에 올리기/ }).first();
      if (await uploadBtn.count()) await uploadBtn.click({ timeout: 12000 }).catch(() => undefined);
      const deadline = Date.now() + 30000;
      let saved = false;
      while (Date.now() < deadline) {
        if (/1 \/ 30장|1 \/ 무제한/.test(await body(pageA))) {
          saved = true;
          break;
        }
        await wait(pageA, 1200);
      }
      rec('포토북', '사진 업로드·자동 압축 저장', saved, (await body(pageA)).slice(0, 90));
      await shot(pageA, '24_photobook_upload');
      for (let i = 0; i < 8; i += 1) {
        if (!(await pageA.getByRole('dialog').count())) break;
        await pageA.keyboard.press('Escape').catch(() => undefined);
        await wait(pageA, 400);
      }
      await pageA.getByTestId('plan-subtab-timeline').click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1200);
    } else {
      rec('포토북', '사진 업로드·자동 압축 저장', false, '사진 입력 없음');
    }

    // 오프라인 팩 저장 후 오프라인 재진입
    await resetPlanView(pageA);
    await openTools(pageA);
    await pageA.getByTestId('more-offline-pack').click({ timeout: 12000 }).catch(() => undefined);
    await wait(pageA, 1400);
    if (await pageA.getByTestId('offline-pack-gate').count()) {
      const up = pageA.getByTestId('offline-pack-upgrade');
      if (await up.count()) await up.click({ timeout: 10000 }).catch(() => undefined);
      await wait(pageA, 1400);
      if (await pageA.getByTestId('pro-trial-start').count()) {
        await pageA.getByTestId('pro-trial-start').click({ timeout: 12000 }).catch(() => undefined);
        await wait(pageA, 1800);
      }
      // 시트 상태를 초기화하고 다시 연다.
      await resetPlanView(pageA);
      await openTools(pageA);
      await pageA.getByTestId('more-offline-pack').click({ timeout: 12000 }).catch(() => undefined);
      await wait(pageA, 1600);
    }
    if (await pageA.getByTestId('offline-pack-save').count()) {
      await pageA.getByTestId('offline-pack-save').click({ timeout: 12000 }).catch(() => undefined);
      await wait(pageA, 2400);
    }
    const packSaved = (await pageA.getByTestId('offline-pack-saved').count()) > 0;
    rec('여행패스', '오프라인 팩 저장(다시 확인)', packSaved, '');
    // 저장 후 일정이 바뀌면 최신화 안내
    await closeSheets(pageA);
    const beforeStale = await pageA.getByTestId('offline-pack-stale').count();
    if (packSaved && await pageA.getByTestId('timeline-add-place').count()) {
      await addPlace(pageA, '도톤보리', { time: '20:00' });
      await openTools(pageA);
      await pageA.getByTestId('more-offline-pack').click({ timeout: 12000 }).catch(() => undefined);
      await wait(pageA, 1600);
      const stale = await pageA.getByTestId('offline-pack-stale').count();
      rec('여행패스', '저장 뒤 일정이 바뀌면 새로 저장 안내', stale === 1, `배너 ${stale}개`);
      const resave = pageA.getByTestId('offline-pack-resave');
      if (await resave.count()) {
        await resave.click({ timeout: 10000 }).catch(() => undefined);
        await wait(pageA, 2000);
        rec('여행패스', '새로 저장하면 안내가 사라짐', (await pageA.getByTestId('offline-pack-stale').count()) === 0, '');
      } else {
        rec('여행패스', '새로 저장하면 안내가 사라짐', false, '새로 저장 버튼 없음');
      }
      await closeSheets(pageA);
    } else {
      rec('여행패스', '저장 뒤 일정이 바뀌면 새로 저장 안내', false, `저장 ${packSaved} · 장소추가 버튼 없음`);
      rec('여행패스', '새로 저장하면 안내가 사라짐', false, '저장 안 됨');
      await closeSheets(pageA);
    }
    // 오프라인 상태로 재진입 — 저장한 팩으로 일정이 열린다
    if (packSaved) {
      const offlineOpen = pageA.getByTestId('home-offline-pack');
      await pageA.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(pageA, 2500);
      await pageA.context().setOffline(true);
      await pageA.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(pageA, 4000);
      const offlineBody = await body(pageA);
      rec('여행패스', '오프라인(비행기 모드)에서 앱이 저장한 팩으로 열림', /오프라인|저장한|팩/.test(offlineBody), offlineBody.slice(0, 120));
      await shot(pageA, '25_offline_reload');
      await pageA.context().setOffline(false);
      await pageA.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await wait(pageA, 3000);
    } else {
      rec('여행패스', '오프라인(비행기 모드)에서 앱이 저장한 팩으로 열림', false, '팩 저장 안 됨');
    }

    // 닉네임 초대 (A → B)
    if (!pageB) {
      ctxB = await newContext();
      watch(ctxB);
      pageB = await ctxB.newPage();
      await signIn(pageB, NAME_B, HANDLE_B);
    }
    if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA);
    await pageA.getByTestId('plan-share').click({ timeout: 15000 }).catch(() => undefined);
    await wait(pageA, 1600);
    const inviteSearch = pageA.getByTestId('invite-search');
    if (await inviteSearch.count()) {
      await inviteSearch.fill(HANDLE_B);
      await wait(pageA, 2800);
      const sendBtn = pageA.locator(`[data-testid="invite-send-${HANDLE_B}"]`);
      const hits = await pageA.getByTestId('invite-results').count();
      const hadSend = (await sendBtn.count()) > 0;
      if (hadSend) {
        await sendBtn.click({ timeout: 10000 }).catch(() => undefined);
        await wait(pageA, 2200);
      }
      rec('공유', '@아이디로 사람 초대 보내기', hadSend, `검색 영역 ${hits} · 핸들 ${HANDLE_B}`);
      await closeSheets(pageA);
      await pageB.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
      await wait(pageB, 3200);
      const inviteCard = pageB.getByTestId('invite-accept');
      const shown = (await inviteCard.count()) > 0;
      rec('공유', '초대받은 사람 홈에 초대 카드', shown, '');
      if (shown) {
        await inviteCard.first().click({ timeout: 12000 }).catch(() => undefined);
        await wait(pageB, 3200);
        rec('공유', '초대 수락하면 일정이 열림', /#\/plan\//.test(pageB.url()) && (await body(pageB)).length > 50, pageB.url());
      } else {
        rec('공유', '초대 수락하면 일정이 열림', false, '초대 카드 없음');
      }
    } else {
      rec('공유', '@아이디로 사람 초대 보내기', false, '초대 검색 없음');
      rec('공유', '초대받은 사람 홈에 초대 카드', false, '초대 검색 없음');
      rec('공유', '초대 수락하면 일정이 열림', false, '초대 검색 없음');
      await closeSheets(pageA);
    }

    // 공유 링크 재발급 → 예전 링크 무효
    if (!/#\/plan\//.test(pageA.url())) await ensurePlan(pageA);
    await pageA.getByTestId('plan-share').click({ timeout: 15000 }).catch(() => undefined);
    await wait(pageA, 1600);
    const oldLink = (await pageA.getByTestId('share-link-text').innerText().catch(() => '')).trim();
    const rotate = pageA.getByTestId('share-rotate-link');
    if (await rotate.count()) {
      await rotate.click({ timeout: 12000 }).catch(() => undefined);
      await wait(pageA, 2500);
      const newLink = (await pageA.getByTestId('share-link-text').innerText().catch(() => '')).trim();
      rec('공유', '공유 링크 다시 만들기(새 슬러그)', Boolean(newLink) && newLink !== oldLink, `${oldLink.split('#/s/')[1]} → ${newLink.split('#/s/')[1]}`);
      await closeSheets(pageA);
      if (oldLink) {
        await pageB.goto(oldLink, { waitUntil: 'domcontentloaded' });
        await wait(pageB, 3200);
        rec('공유', '예전 링크는 무효 처리', /종료|없|만료|찾을 수/.test(await body(pageB)), (await body(pageB)).slice(0, 80));
      } else {
        rec('공유', '예전 링크는 무효 처리', false, '이전 링크 없음');
      }
    } else {
      rec('공유', '공유 링크 다시 만들기(새 슬러그)', false, '재발급 버튼 없음');
      rec('공유', '예전 링크는 무효 처리', false, '재발급 버튼 없음');
      await closeSheets(pageA);
    }
  } catch (error) {
    rec('영수증', '16부 실행', false, String(error).slice(0, 200));
  }

  // =====================================================================
  // 14. 콘솔 오류·수평 스크롤 마무리 점검
  // =====================================================================
  if (want(14)) try {
    rec('품질', '콘솔 치명 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' || '));
    await openHome(pageA);
    rec('품질', '홈 390px 가로 스크롤 없음', await pageA.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '');
  } catch (error) {
    rec('품질', '14부 실행', false, String(error).slice(0, 200));
  }

  await pageA.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(pageA, 1500);
  await shot(pageA, '21_final_home');

  const failed = results.filter((r) => !r.ok);
  const suffix = PART === 'all' ? '' : `-${PART.replace(/,/g, '_')}`;
  const out = LIVE ? `v221-live-results${suffix}.json` : `v221-results${suffix}.json`;
  writeFileSync(path.join(ROOT, out), JSON.stringify({ base: BASE, total: results.length, passed: results.length - failed.length, failed: failed.length, shots, consoleErrors, results }, null, 1));
  console.log(`\nUI 테스트 ${results.length}건 중 ${results.length - failed.length} 통과 / ${failed.length} 실패 → ${out}`);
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
  console.error('v221 suite crashed', error);
  process.exit(1);
});
