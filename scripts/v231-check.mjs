/**
 * v23.1 (0.8.1) — 홈 화면 '종료된 일정 따로 모으기' 390×844 실측 검사.
 *
 *   npm run build:demo
 *   node scripts/v231-check.mjs                     # 로컬 dist (4241)
 *   node scripts/v231-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 데모(로컬 저장) 모드로 돌려 Supabase 계정을 만들지 않는다.
 *
 * 영역:
 *  split   다가오는+종료 공존 · 접힘 기본 · 개수 표시 · 펼치기/접기
 *  open    종료된 일정 카드에서 상세 열기(타임라인·정산·사진 그대로)
 *  move    날짜 수정으로 과거→미래·미래→과거 즉시 그룹 이동
 *  solo    종료 일정만 있을 때 '다가오는 일정이 없어요' + 자동 펼침
 *  zero    종료 일정 0개면 묶음 자체가 없음(공간 차지 없음)
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4241').replace(/\/$/, '');
const results = [];
const consoleErrors = [];
const shots = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const shot = async (t, name) => {
  const file = path.join(ROOT, `v231_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
  return file;
};

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

async function closeSheets(t) {
  for (let i = 0; i < 6; i += 1) {
    if ((await t.getByRole('dialog').count()) === 0) break;
    const discard = t.getByTestId('place-discard');
    if (await discard.count()) {
      await discard.click({ timeout: 4000 }).catch(() => undefined);
      await wait(t, 400);
      continue;
    }
    await t.keyboard.press('Escape').catch(() => undefined);
    await wait(t, 350);
  }
}

async function signIn(t) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 40000;
    while (Date.now() < deadline) {
      if (await count(t, 'home-new-plan')) {
        await skipTour(t);
        return true;
      }
      await wait(t, 900);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2000);
  await skipTour(t);
}

async function createPlan(t, { title, start, end }) {
  await openHome(t);
  await t.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
  await wait(t, 900);
  await t.getByTestId('newplan-manual').click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 700);
  await t.locator('#plan-title').fill(title).catch(() => undefined);
  await t.locator('#plan-start').fill(start).catch(() => undefined);
  await wait(t, 250);
  await t.locator('#plan-end').fill(end).catch(() => undefined);
  await wait(t, 250);
  await t.getByTestId('newplan-submit').click({ timeout: 15000 }).catch(() => undefined);
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 600);
  await wait(t, 1600);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

async function backHome(t) {
  const back = t.getByRole('button', { name: /^뒤로$/ }).first();
  if (await back.count()) await back.click({ timeout: 8000 }).catch(() => undefined);
  else await openHome(t);
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline && !/#\/(home)?$/.test(t.url())) await wait(t, 400);
  await wait(t, 1500);
  await skipTour(t);
}

/** 홈의 종료된 일정 묶음 상태 */
async function endedState(t) {
  const section = await count(t, 'home-ended');
  const badge = section ? Number((await txt(t, 'home-ended-count')) || '0') : 0;
  const expanded = (await count(t, 'home-ended-list')) > 0;
  const cards = await count(t, 'plan-card-ended');
  const toggle = section ? await txt(t, 'home-ended-toggle') : '';
  return { section, badge, expanded, cards, toggle };
}

/** 홈의 다가오는 일정(히어로·카드)을 위에서부터 지운다 — '종료된 일정만' 상황 만들기. */
async function deleteUpcomingPlans(t) {
  let removed = 0;
  for (let i = 0; i < 8; i += 1) {
    await openHome(t);
    let target = t.getByTestId('home-hero').first();
    if (!(await target.count())) target = t.getByTestId('plan-card').first();
    if (!(await target.count())) break;
    await target.click({ timeout: 12000 }).catch(() => undefined);
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 500);
    if (!/#\/plan\//.test(t.url())) break;
    await wait(t, 1400);
    await skipTour(t);
    await t.getByTestId('plan-tools').click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByTestId('more-delete-plan').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByRole('dialog').last().getByRole('button', { name: /^삭제$/ }).click({ timeout: 10000 }).catch(() => undefined);
    const homeBye = Date.now() + 15000;
    while (Date.now() < homeBye && !/#\/(home)?$/.test(t.url())) await wait(t, 400);
    await wait(t, 900);
    removed += 1;
  }
  return removed;
}

async function main() {
  let server = null;
  if (!argBase) {
    server = await preview({ root: ROOT, preview: { port: 4241, host: '127.0.0.1' }, logLevel: 'error' });
  }
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    locale: 'ko-KR',
  });
  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text().slice(0, 200);
      if (!/Failed to load resource|net::ERR|favicon|manifest/i.test(text)) consoleErrors.push(text);
    }
  });

  try {
    if (!(await signIn(t))) throw new Error('데모 로그인 실패');

    // ① 다가오는 일정 + 종료된 일정 공존 — 접힌 상태로 개수만 보인다.
    const pastTitle = 'v231 지난 부산 여행';
    const futureTitle = 'v231 다가오는 제주 여행';
    if (!(await createPlan(t, { title: pastTitle, start: '2026-11-20', end: '2026-11-22' }))) {
      rec('준비', '지난 일정 만들기', false, t.url());
    }
    if (!(await createPlan(t, { title: futureTitle, start: '2026-12-20', end: '2026-12-22' }))) {
      rec('준비', '다가오는 일정 만들기', false, t.url());
    }
    await openHome(t);
    await wait(t, 1200);
    const homeBody = await body(t);
    let st = await endedState(t);
    rec('split', '종료된 일정 묶음 보임', st.section, JSON.stringify(st));
    rec('split', '묶음에 지난 일정 1개 표시', st.badge === 1, `badge=${st.badge}`);
    rec('split', '기본은 접힘', !st.expanded && st.cards === 0, JSON.stringify(st));
    rec('split', '접힌 상태 문구 유지(펼치기)', /펼치기|Show/.test(st.toggle), st.toggle);
    rec('split', '다가오는 일정은 기본 목록에 보임', homeBody.includes(futureTitle), '');
    rec('split', '지난 일정 카드는 기본 목록에 없음', !(await t.locator('main').innerText()).includes(pastTitle), '');
    // 히어로는 다가오는 일정만 — 지난 일정이 히어로로 승격되지 않는다.
    const heroText = await txt(t, 'home-hero');
    rec('split', '히어로는 다가오는 일정', heroText.length > 0 && !heroText.includes(pastTitle) && /D-\d|D-Day|일차/.test(heroText), heroText);
    // 대표 스크린샷은 다가오는 일정 + 접힌 종료 묶음이 함께 보이는 위치에서.
    await t.getByTestId('home-ended').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(t, 500);
    await shot(t, '01_home_split');

    // ② 펼치기 → 지난 일정 카드와 개수, 다시 접기.
    await t.getByTestId('home-ended-toggle').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 600);
    st = await endedState(t);
    rec('split', '펼치면 지난 일정 카드 표시', st.expanded && st.cards === 1, JSON.stringify(st));
    rec('split', '펼친 카드에 일정 제목', (await body(t)).includes(pastTitle), '');
    rec('split', '펼친 상태 문구는 접기', /접기|Hide/.test(st.toggle), st.toggle);
    await t.getByTestId('home-ended-list').scrollIntoViewIfNeeded().catch(() => undefined);
    await t.evaluate(() => window.scrollBy(0, 260)).catch(() => undefined);
    await wait(t, 600);
    await shot(t, '02_ended_expanded');
    await t.getByTestId('home-ended-toggle').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 500);
    st = await endedState(t);
    rec('split', '다시 접으면 카드 숨김', !st.expanded && st.cards === 0, JSON.stringify(st));

    // ③ 종료된 일정 카드에서 상세 열기 — 기존 기능(타임라인·정산·사진) 그대로.
    await t.getByTestId('home-ended-toggle').click({ timeout: 8000 }).catch(() => undefined);
    await wait(t, 500);
    await t.getByTestId('plan-card-ended').first().click({ timeout: 12000 }).catch(() => undefined);
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 500);
    await wait(t, 1500);
    await skipTour(t);
    const planBody = await body(t);
    rec('open', '종료된 일정 상세 열림', /#\/plan\//.test(t.url()), t.url());
    rec('open', '상세에 일정 제목', planBody.includes(pastTitle), planBody.slice(0, 90));
    rec('open', '정산·포토북 탭 유지', /N빵 정산|Split/.test(planBody) && /포토북|Photos/.test(planBody), planBody.slice(0, 140));
    rec('open', '일정 도구(더보기) 사용 가능', (await count(t, 'plan-tools')) === 1, '');

    // ④ 날짜 수정: 과거 → 미래, 홈에서 다가오는 그룹으로 이동.
    await t.getByTestId('plan-tools').click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByRole('button', { name: /일정 정보 수정/ }).first().click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 900);
    if (await t.locator('#edit-start').count()) {
      await t.locator('#edit-start').fill('2026-12-28');
      await wait(t, 250);
      await t.locator('#edit-end').fill('2026-12-30');
      await wait(t, 250);
      await t.getByRole('dialog').last().getByRole('button', { name: /^저장$/ }).click({ timeout: 12000 }).catch(() => undefined);
    }
    await wait(t, 2500);
    await closeSheets(t);
    await backHome(t);
    st = await endedState(t);
    const homeAfterMove = await body(t);
    rec('move', '과거→미래 수정 후 종료 묶음 사라짐', st.section === 0 && st.badge === 0, JSON.stringify(st));
    rec('move', '수정한 일정이 다가오는 목록으로 이동', homeAfterMove.includes(pastTitle), '');
    await t.locator('main button.list-card').filter({ hasText: pastTitle }).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(t, 500);
    await shot(t, '03_moved_to_upcoming');

    // ⑤ 날짜 수정: 미래 → 과거, 다시 종료된 일정으로 이동(즉시 반영).
    await openHome(t);
    const futureCard = t.locator('main button.list-card').filter({ hasText: pastTitle }).first();
    if (await futureCard.count()) await futureCard.click({ timeout: 10000 }).catch(() => undefined);
    else await t.getByTestId('home-hero').click({ timeout: 10000 }).catch(() => undefined);
    const backDeadline = Date.now() + 20000;
    while (Date.now() < backDeadline && !/#\/plan\//.test(t.url())) await wait(t, 500);
    await wait(t, 1500);
    await skipTour(t);
    await t.getByTestId('plan-tools').click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 700);
    await t.getByRole('button', { name: /일정 정보 수정/ }).first().click({ timeout: 10000 }).catch(() => undefined);
    await wait(t, 900);
    if (await t.locator('#edit-start').count()) {
      await t.locator('#edit-start').fill('2026-11-20');
      await wait(t, 250);
      await t.locator('#edit-end').fill('2026-11-22');
      await wait(t, 250);
      await t.getByRole('dialog').last().getByRole('button', { name: /^저장$/ }).click({ timeout: 12000 }).catch(() => undefined);
    }
    await wait(t, 2500);
    await closeSheets(t);
    // v23.3: 사용자가 펼친 상태는 같은 탭에서 유지된다 — '기본값'을 보려면 저장된 선택을 지운다.
    await t.evaluate(() => sessionStorage.removeItem('moaplan.home.ended.v1'));
    await backHome(t);
    st = await endedState(t);
    rec('move', '미래→과거 수정 후 다시 종료 묶음에 1개', st.section === 1 && st.badge === 1, JSON.stringify(st));
    rec('move', '종료 묶음은 접힌 기본 상태(다가오는 일정 있음)', !st.expanded, JSON.stringify(st));

    // ⑥ 종료 일정만 있는 새 사용자 — 안내 + 자동 펼침.
    const ctx2 = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
      locale: 'ko-KR',
    });
    const t2 = await ctx2.newPage();
    if (await signIn(t2)) {
      await createPlan(t2, { title: 'v231 지난 대구 나들이', start: '2026-11-01', end: '2026-11-02' });
      const removed = await deleteUpcomingPlans(t2);
      rec('solo', '샘플 다가오는 일정 정리', removed >= 1, `deleted=${removed}`);
      await openHome(t2);
      await wait(t, 1200);
      const soloState = await endedState(t2);
      const soloBody = await body(t2);
      rec('solo', '다가오는 일정이 없어요 안내', /다가오는 일정이 없어요/.test(soloBody), soloBody.slice(0, 160));
      rec('solo', '안내 아래 지난 일정 안내 문구', /지난 일정은 아래에서 다시 볼 수 있어요/.test(soloBody), '');
      rec('solo', '종료 묶음이 자동으로 펼쳐짐', soloState.expanded && soloState.cards >= 1, JSON.stringify(soloState));
      rec('solo', '종료 일정 제목 노출', soloBody.includes('v231 지난 대구 나들이'), '');
      rec('solo', '빈 화면(일정 없음) 아님', (await count(t2, 'home-empty')) === 0, '');
      await t2.getByTestId('home-no-upcoming').scrollIntoViewIfNeeded().catch(() => undefined);
      await wait(t2, 500);
      await shot(t2, '04_only_ended');
      // 접었다 펴도 안내는 남는다.
      await t2.getByTestId('home-ended-toggle').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t2, 500);
      const collapsed = await endedState(t2);
      rec('solo', '사용자가 접으면 접힘 유지', !collapsed.expanded && /다가오는 일정이 없어요/.test(await body(t2)), JSON.stringify(collapsed));
    } else {
      rec('solo', '두 번째 데모 계정 시작', false, '');
    }
    await ctx2.close();

    // ⑦ 종료된 일정 0개 — 새 사용자는 묶음 자체가 없다.
    const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'ko-KR' });
    const t3 = await ctx3.newPage();
    if (await signIn(t3)) {
      await openHome(t3);
      const zeroState = await endedState(t3);
      const zeroBody = await body(t3);
      rec('zero', '종료 일정 0개면 묶음 없음', zeroState.section === 0, JSON.stringify(zeroState));
      rec('zero', '다가오는 일정만 있는 기본 홈', (await count(t3, 'home-hero')) + (await count(t3, 'plan-card')) >= 1 && !/종료된 일정/.test(zeroBody), zeroBody.slice(0, 120));
      rec('zero', '종료 안내(없어요)도 뜨지 않음', (await count(t3, 'home-no-upcoming')) === 0, '');
    } else {
      rec('zero', '세 번째 데모 계정 시작', false, '');
    }
    await ctx3.close();

    rec('common', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    rec('common', '390px 가로 스크롤 없음(마지막 홈)', await t.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '');
  } catch (error) {
    rec('common', '전체 실행', false, String(error).slice(0, 300));
  }

  await browser.close();
  if (server) await server.close().catch(() => undefined);

  const summary = {
    version: 'v23.1',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    shots,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results/v231/v231-ui.json'), JSON.stringify(summary, null, 1));
  console.log(`\nUI ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) {
    console.log('실패 목록:');
    results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  }
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
