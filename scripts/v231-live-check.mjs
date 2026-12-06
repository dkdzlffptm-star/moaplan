/**
 * v23.1 라이브 확인 — GitHub Pages 실서버(Supabase)에서 종료된 일정 묶음 핵심 흐름만 확인.
 * 데모 31건(v231-check.mjs)과 별도로, 실서버 왕복·계정 저장에서도 같은 동작인지 본다.
 *
 *   node scripts/v231-live-check.mjs
 *   node scripts/v231-live-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 주의: 실서버에 게스트 계정을 만든다. 실행 뒤 auth.users 에서 실행 시각 이후 계정을 지운다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const results = [];
const consoleErrors = [];

const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 600) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 180)}` : ''}`);
};
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

async function ensureProfile(t, name, handle) {
  if (!(await count(t, 'profile-name'))) return true;
  await t.getByTestId('profile-name').fill(name).catch(() => undefined);
  await t.getByTestId('profile-handle').fill(handle).catch(() => undefined);
  await wait(t, 1200);
  await t.getByTestId('profile-save').click().catch(() => undefined);
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (!(await count(t, 'profile-name'))) return true;
    await wait(t, 700);
  }
  return false;
}

async function signIn(t, name, handle) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2500);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await count(t, 'profile-name')) await ensureProfile(t, name, handle);
      if (await count(t, 'home-new-plan')) return true;
      await wait(t, 900);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2600);
  await skipTour(t);
}

async function createPlan(t, { title, start, end }) {
  await openHome(t);
  await t.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
  await wait(t, 1000);
  await t.getByTestId('newplan-manual').click({ timeout: 20000 }).catch(() => undefined);
  await wait(t, 800);
  await t.locator('#plan-title').fill(title).catch(() => undefined);
  await t.locator('#plan-start').fill(start).catch(() => undefined);
  await wait(t, 300);
  await t.locator('#plan-end').fill(end).catch(() => undefined);
  await wait(t, 300);
  await t.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 700);
  await wait(t, 2200);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

async function endedState(t) {
  const section = await count(t, 'home-ended');
  const badge = section ? Number((await txt(t, 'home-ended-count')) || '0') : 0;
  const expanded = (await count(t, 'home-ended-list')) > 0;
  const cards = await count(t, 'plan-card-ended');
  return { section, badge, expanded, cards };
}

async function main() {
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
  const stamp = Date.now().toString().slice(-5);

  try {
    rec('live', '게스트 로그인', await signIn(t, 'v231라이브', `v231live${stamp}`), t.url());
    await openHome(t);
    let st = await endedState(t);
    rec('live', '새 계정 홈에 종료 묶음 없음', st.section === 0, JSON.stringify(st));

    const past = `v231 라이브 지난 일정 ${stamp}`;
    const future = `v231 라이브 다음 일정 ${stamp}`;
    rec('live', '지난 일정 만들기', await createPlan(t, { title: past, start: '2026-11-18', end: '2026-11-19' }), t.url());
    rec('live', '다음 일정 만들기', await createPlan(t, { title: future, start: '2026-12-24', end: '2026-12-25' }), t.url());

    await openHome(t);
    await wait(t, 1200);
    st = await endedState(t);
    rec('live', '종료 묶음 1개 표시(접힘)', st.section === 1 && st.badge === 1 && !st.expanded, JSON.stringify(st));
    const homeBody = await body(t);
    rec('live', '다가오는 일정과 분리 표시', homeBody.includes(future) && !(await t.locator('main').innerText()).includes(past), '');

    await t.getByTestId('home-ended-toggle').click({ timeout: 12000 }).catch(() => undefined);
    await wait(t, 700);
    st = await endedState(t);
    rec('live', '펼치면 지난 일정 카드', st.expanded && st.cards === 1 && (await body(t)).includes(past), JSON.stringify(st));

    await t.getByTestId('plan-card-ended').first().click({ timeout: 15000 }).catch(() => undefined);
    const dl = Date.now() + 30000;
    while (Date.now() < dl && !/#\/plan\//.test(t.url())) await wait(t, 600);
    await wait(t, 2000);
    await skipTour(t);
    rec('live', '지난 일정 상세 열림', /#\/plan\//.test(t.url()) && (await body(t)).includes(past), t.url());

    // 날짜 수정: 과거 → 미래 → 홈에서 다가오는 목록으로 이동.
    await t.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
    await wait(t, 800);
    await t.getByRole('button', { name: /일정 정보 수정/ }).first().click({ timeout: 12000 }).catch(() => undefined);
    await wait(t, 1000);
    if (await t.locator('#edit-start').count()) {
      await t.locator('#edit-start').fill('2026-12-26');
      await wait(t, 300);
      await t.locator('#edit-end').fill('2026-12-27');
      await wait(t, 300);
      await t.getByRole('dialog').last().getByRole('button', { name: /^저장$/ }).click({ timeout: 15000 }).catch(() => undefined);
    }
    await wait(t, 3000);
    await t.keyboard.press('Escape').catch(() => undefined);
    await openHome(t);
    await wait(t, 1200);
    st = await endedState(t);
    const movedBody = await body(t);
    rec('live', '날짜 수정 뒤 종료 묶음 사라짐', st.section === 0, JSON.stringify(st));
    rec('live', '수정한 일정이 다가오는 목록으로', movedBody.includes(past), '');

    rec('live', '콘솔 오류 없음', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
    rec('live', '390px 가로 스크롤 없음', await t.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), '');
  } catch (error) {
    rec('live', '전체 실행', false, String(error).slice(0, 300));
  }

  await browser.close();
  const summary = {
    version: 'v23.1',
    base: BASE,
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    consoleErrors,
    results,
  };
  writeFileSync(path.join(ROOT, 'qa-results/v231/v231-live.json'), JSON.stringify(summary, null, 1));
  console.log(`\nLIVE ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed}`);
  if (summary.failed) results.filter((r) => !r.ok).forEach((r) => console.log(` - [${r.area}] ${r.name} — ${r.detail}`));
  process.exitCode = summary.failed ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
