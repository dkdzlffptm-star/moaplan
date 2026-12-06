/**
 * v22.10 (0.7.10) — 희귀·파생 케이스 390×844 실측 검사 (데모 빌드).
 *
 *   npm run build:demo
 *   node scripts/v2210-check.mjs                       # 로컬 dist (포트 4238)
 *   node scripts/v2210-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 영역:
 *  A) 일정 정보 수정에서 목적지를 '파리'로 글자 수정 → 현지 시각·통화가 파리로 (도쿄 meta 잔존 회귀)
 *  B) 기간을 늘리면 귀국편 공항 일정이 새 마지막 Day 로 이동 (옛 Day 에 남지 않음)
 *  C) 1일 일정 23:50 출발 → 01:20 도착: 타임라인 순서가 출발→도착, 도착에 (+1일)
 *  D) 새 일정에서 항공편을 고른 뒤 도시를 바꾸면 편명이 비워진다
 *  E) 390px 가로 스크롤 없음 · 콘솔 오류 0
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = (argBase ? argBase.slice('--base='.length) : 'http://127.0.0.1:4238').replace(/\/$/, '');
const results = [];
const consoleErrors = [];
const shots = [];
const rec = (area, name, ok, detail = '') => {
  results.push({ area, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${area}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
};
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const shot = async (t, name) => {
  const file = path.join(ROOT, `v2210_${name}.png`);
  await t.screenshot({ path: file, timeout: 25000 }).catch(() => undefined);
  shots.push(file);
};

async function skipTour(t) {
  for (let i = 0; i < 3; i += 1) {
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 400);
    } else return;
  }
}

async function signIn(t, name, handle) {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2200);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 45000 }).catch(() => undefined);
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      if (await count(t, 'profile-name')) {
        await t.getByTestId('profile-name').fill(name).catch(() => undefined);
        await t.getByTestId('profile-handle').fill(handle).catch(() => undefined);
        await wait(t, 1200);
        await t.getByTestId('profile-save').click().catch(() => undefined);
        const d2 = Date.now() + 25000;
        while (Date.now() < d2) {
          if (!(await count(t, 'profile-name'))) return true;
          await wait(t, 600);
        }
      }
      if (await count(t, 'home-new-plan')) return true;
      await wait(t, 900);
    }
  }
  return false;
}

async function openHome(t) {
  await t.goto(`${BASE}/#/home`, { waitUntil: 'domcontentloaded' });
  await wait(t, 1800);
  await skipTour(t);
}

/** 인기 도시 칩으로 새 일정 폼까지 연다. */
async function openNewPlanWithCity(t, cityId) {
  await openHome(t);
  await t.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
  await wait(t, 1200);
  const hasQuick = await count(t, `newplan-quickcity-${cityId}`);
  if (!hasQuick) return false;
  await t.getByTestId(`newplan-quickcity-${cityId}`).click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 1200);
  return (await count(t, 'newplan-submit')) > 0;
}

async function setDates(t, start, end) {
  await t.locator('#plan-start').fill(start).catch(() => undefined);
  await wait(t, 300);
  await t.locator('#plan-end').fill(end).catch(() => undefined);
  await wait(t, 300);
}

async function fillFlight(t, { code, leg, dep, arr, depTime, arrTime }) {
  await t.getByTestId('newplan-flight-toggle').click({ timeout: 10000 }).catch(() => undefined);
  await wait(t, 600);
  if (leg) await t.getByTestId('newplan-flight-leg').selectOption({ label: leg }).catch(() => undefined);
  await t.getByTestId('newplan-flight-code').fill(code).catch(() => undefined);
  await t.getByTestId('newplan-flight-lookup').click({ timeout: 8000 }).catch(() => undefined);
  await wait(t, 900);
  if (dep) await t.getByTestId('newplan-flight-dep').fill(dep).catch(() => undefined);
  if (arr) await t.getByTestId('newplan-flight-arr').fill(arr).catch(() => undefined);
  if (depTime) await t.getByTestId('newplan-flight-dep-time').fill(depTime).catch(() => undefined);
  if (arrTime) await t.getByTestId('newplan-flight-arr-time').fill(arrTime).catch(() => undefined);
}

async function submitPlan(t) {
  await t.getByTestId('newplan-submit').click({ timeout: 15000 }).catch(() => undefined);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 700);
  await wait(t, 2200);
  await skipTour(t);
  return /#\/plan\//.test(t.url());
}

async function openEdit(t) {
  await t.getByTestId('plan-tools').click({ timeout: 15000 }).catch(() => undefined);
  await wait(t, 900);
  await t.getByText('일정 정보 수정', { exact: true }).first().click({ timeout: 10000 }).catch(() => undefined);
  await wait(t, 900);
  return (await t.locator('#edit-destination').count()) > 0;
}

async function saveEdit(t) {
  await t.getByRole('dialog').getByRole('button', { name: /^저장$/ }).first().click({ timeout: 10000 }).catch(() => undefined);
  await wait(t, 2200);
}

async function pickDay(t, day) {
  await t.locator(`[data-day="${day}"]`).first().click({ timeout: 10000 }).catch(() => undefined);
  await wait(t, 1000);
}

async function main() {
  let server = null;
  if (!argBase) {
    server = await preview({ root: ROOT, preview: { port: 4238, host: '127.0.0.1' }, logLevel: 'error' });
  }
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const t = await context.newPage();
  t.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
  });
  t.on('pageerror', (err) => consoleErrors.push(`pageerror: ${String(err).slice(0, 300)}`));

  try {
    const signed = await signIn(t, '박성우', `edge${Date.now().toString().slice(-6)}`);
    rec('준비', '데모 게스트 로그인', signed, t.url());

    // ── A. 목적지 글자 수정 → 현지 시간·통화 ──────────────────────────
    {
      const opened = await openNewPlanWithCity(t, 'tokyo');
      rec('A 목적지 글자', '도쿄 인기 칩으로 새 일정 폼', opened, '');
      const created = await submitPlan(t);
      rec('A 목적지 글자', '도쿄 일정 생성', created, t.url());
      const before = await txt(t, 'plan-local-time-value');
      rec('A 목적지 글자', "생성 직후 '도쿄 현지'", before.includes('도쿄'), before);

      const edit = await openEdit(t);
      rec('A 목적지 글자', '일정 정보 수정 시트 열림', edit, '');
      await t.locator('#edit-destination').fill('파리').catch(() => undefined);
      await saveEdit(t);
      const after = await txt(t, 'plan-local-time-value');
      rec('A 목적지 글자', "저장 뒤 '파리 현지'", after.includes('파리'), after);
      rec('A 목적지 글자', '도쿄가 남지 않음', !after.includes('도쿄'), after);
      const page = await body(t);
      rec('A 목적지 글자', '통화가 EUR 로 바뀜', /EUR|€/.test(page), page.slice(0, 120));
      const badgeTitle = await t.getByTestId('plan-local-time').getAttribute('title').catch(() => '');
      rec('A 목적지 글자', '현지 시간대가 Europe/Paris', (badgeTitle ?? '').includes('Europe/Paris'), badgeTitle ?? '');
      const planTitle = (await t.locator('header').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
      rec('A 목적지 글자', '자동 제목도 파리로 바뀜', /파리/.test(planTitle) && !/도쿄/.test(planTitle), planTitle.slice(0, 100));
      await shot(t, '01_destination_paris');
    }

    // ── B. 기간 확장 → 귀국편 공항 일정 이동 ──────────────────────────
    {
      const opened = await openNewPlanWithCity(t, 'osaka');
      rec('B 기간 확장', '오사카 인기 칩으로 새 일정 폼', opened, '');
      await setDates(t, '2027-01-10', '2027-01-13');
      await fillFlight(t, { code: 'KE724', leg: '귀국편' });
      const codeValue = await t.getByTestId('newplan-flight-code').inputValue().catch(() => '');
      rec('B 기간 확장', 'KE724(귀국편) 입력', codeValue.toUpperCase() === 'KE724', codeValue);
      const created = await submitPlan(t);
      rec('B 기간 확장', '4일 일정 생성', created, t.url());
      await pickDay(t, 4);
      const day4Before = await body(t);
      rec('B 기간 확장', '4일차에 간사이 출발·인천 도착', day4Before.includes('간사이국제공항 출발') && day4Before.includes('인천국제공항 도착'), day4Before.slice(0, 160));

      const edit = await openEdit(t);
      rec('B 기간 확장', '수정 시트 열림', edit, '');
      await t.locator('#edit-end').fill('2027-01-15').catch(() => undefined);
      await wait(t, 400);
      await saveEdit(t);
      await wait(t, 1400);
      await pickDay(t, 6);
      const day6 = await body(t);
      rec('B 기간 확장', '6일차(새 마지막 날)로 공항 일정 이동', day6.includes('간사이국제공항 출발') && day6.includes('인천국제공항 도착'), day6.slice(0, 160));
      await pickDay(t, 4);
      const day4After = await body(t);
      rec('B 기간 확장', '옛 4일차에는 남지 않음', !day4After.includes('간사이국제공항 출발'), day4After.slice(0, 160));
      await pickDay(t, 6);
      await shot(t, '02_date_expand_flight');
    }

    // ── C. 1일 일정 자정 넘김 항공편 ─────────────────────────────────
    {
      const opened = await openNewPlanWithCity(t, 'osaka');
      rec('C 자정 넘김', '오사카 인기 칩으로 새 일정 폼', opened, '');
      await setDates(t, '2027-02-10', '2027-02-10');
      await fillFlight(t, { code: 'KE723', dep: '인천국제공항 (ICN)', arr: '간사이국제공항 (KIX)', depTime: '23:50', arrTime: '01:20' });
      const created = await submitPlan(t);
      rec('C 자정 넘김', '1일 일정 생성', created, t.url());
      await pickDay(t, 1);
      const text = await body(t);
      const depAt = text.indexOf('인천국제공항 출발');
      const arrAt = text.indexOf('간사이국제공항 도착');
      rec('C 자정 넘김', '출발·도착이 모두 보임', depAt >= 0 && arrAt >= 0, `dep=${depAt} arr=${arrAt}`);
      rec('C 자정 넘김', '출발이 도착보다 위', depAt >= 0 && arrAt >= 0 && depAt < arrAt, `dep=${depAt} arr=${arrAt}`);
      rec('C 자정 넘김', '도착에 (+1일) 표시', text.includes('도착 (+1일)'), text.slice(Math.max(0, arrAt - 40), arrAt + 40));
      await shot(t, '03_overnight_order');
    }

    // ── D. 항공편 고른 뒤 도시 변경 → 편명 초기화 ─────────────────────
    {
      await openHome(t);
      await t.getByTestId('home-new-plan').first().click({ timeout: 30000 }).catch(() => undefined);
      await wait(t, 1200);
      await t.getByTestId('newplan-quickcity-osaka').click({ timeout: 12000 }).catch(() => undefined);
      await wait(t, 1200);
      await t.getByTestId('newplan-flight-toggle').click({ timeout: 10000 }).catch(() => undefined);
      await wait(t, 500);
      await t.getByTestId('newplan-flight-code').fill('KE723').catch(() => undefined);
      await t.getByTestId('newplan-flight-lookup').click({ timeout: 8000 }).catch(() => undefined);
      await wait(t, 900);
      const filled = await t.getByTestId('newplan-flight-code').inputValue().catch(() => '');
      rec('D 도시 변경', '항공편 KE723 채움', filled.toUpperCase() === 'KE723', filled);

      const input = t.getByTestId('newplan-dest-input');
      await input.fill('도쿄').catch(() => undefined);
      await wait(t, 1400);
      await t.getByTestId('newplan-dest-suggest-tokyo').click({ timeout: 10000 }).catch(() => undefined);
      await wait(t, 1200);
      const after = await t.getByTestId('newplan-flight-code').inputValue().catch(() => '');
      rec('D 도시 변경', '도시를 도쿄로 바꾸면 편명이 비워짐', after === '', after);
      const destSummary = await txt(t, 'newplan-dest-summary');
      rec('D 도시 변경', '목적지는 도쿄', destSummary.includes('도쿄'), destSummary);
      await shot(t, '04_city_change_flight_reset');
      await t.getByTestId('newplan-submit').click({ timeout: 12000 }).catch(() => undefined);
      const deadline = Date.now() + 30000;
      while (Date.now() < deadline && !/#\/plan\//.test(t.url())) await wait(t, 700);
      await wait(t, 1600);
    }

    // ── G. 공유 링크에서 로그인 → 복귀 표식 ─────────────────────────
    {
      await t.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
      await wait(t, 2200);
      const link = await txt(t, 'share-link-text');
      const slug = (link.match(/#\/s\/([^?\s]+)/)?.[1] ?? '').trim();
      rec('G 공유 복귀', '공유 링크에서 slug 확인', Boolean(slug), link.slice(0, 160));
      await t.keyboard.press('Escape').catch(() => undefined);
      await wait(t, 600);

      await t.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
      await wait(t, 1800);
      await t.getByText(/로그아웃|Sign out|Log out/i).first().click({ timeout: 10000 }).catch(() => undefined);
      await wait(t, 2200);
      const loggedOut = (await count(t, 'home-new-plan')) === 0 || (await body(t)).includes('로그인');
      rec('G 공유 복귀', '로그아웃됨', loggedOut, t.url());

      if (slug) {
        await t.goto(link.includes('?d=') ? link : `${BASE}/#/s/${slug}`, { waitUntil: 'domcontentloaded' });
        await wait(t, 2600);
        const shareBody = await body(t);
        rec('G 공유 복귀', '로그아웃 상태에서도 공유 일정 미리보기', /공유|Shared/.test(shareBody) && !/손상|damaged/.test(shareBody), shareBody.slice(0, 160));
        const signIn = t.getByRole('button', { name: /로그인|Sign in/i });
        const signInCount = await signIn.count();
        const signInTexts = [];
        for (let i = 0; i < Math.min(4, signInCount); i += 1) signInTexts.push((await signIn.nth(i).innerText().catch(() => '')).trim());
        rec('G 공유 복귀', '로그인 버튼 찾음', signInCount > 0, signInTexts.join(' / '));
        if (signInCount > 0) {
          await signIn.first().click({ timeout: 10000 }).catch(() => undefined);
          await wait(t, 600);
        }
        const pending = await t.evaluate(() => sessionStorage.getItem('moaplan.pendingShare'));
        const pendingUrl = await t.evaluate(() => sessionStorage.getItem('moaplan.pendingShareUrl'));
        rec('G 공유 복귀', '로그인 화면으로 보내며 돌아올 slug 기억', pending === slug, `pending=${pending} slug=${slug} at=${t.url()}`);
        rec('G 공유 복귀', '서버 없이 링크로만 연 경우가 아니면 slug 만 기억', link.includes('?d=') ? pendingUrl === null || (pendingUrl ?? '').includes('#/s/') : pendingUrl === null, (pendingUrl ?? '').slice(0, 160));

        // 다른 기기(저장소가 빈 브라우저)에서 스냅샷 링크를 열면 ?d= 가 유일한 데이터다.
        if (link.includes('?d=')) {
          const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
          const p2 = await ctx2.newPage();
          await p2.goto(link, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
          await wait(p2, 2600);
          const p2Body = await body(p2);
          rec('G 공유 복귀', '다른 기기: 링크만으로 일정이 열린다', p2Body.includes('도쿄') && !/손상|damaged/.test(p2Body), p2Body.slice(0, 120));
          const p2SignIn = p2.getByRole('button', { name: /로그인|Sign in/i }).first();
          if (await p2SignIn.count()) await p2SignIn.click({ timeout: 10000 }).catch(() => undefined);
          await wait(p2, 800);
          const p2Pending = await p2.evaluate(() => sessionStorage.getItem('moaplan.pendingShare'));
          const p2Url = await p2.evaluate(() => sessionStorage.getItem('moaplan.pendingShareUrl'));
          rec('G 공유 복귀', '다른 기기: 로그인 후 돌아올 전체 주소(?d=)를 기억', (p2Url ?? '').includes('?d=') && (p2Url ?? '').includes('#/s/'), (p2Url ?? '').slice(0, 120));
          rec('G 공유 복귀', '다른 기기: slug 도 함께 기억', p2Pending === slug, `pending=${p2Pending}`);
          await ctx2.close();
        }
      }
    }

    // ── E. 390px 가로 스크롤 ────────────────────────────────────────
    {
      const overflow = await t.evaluate(() => ({
        doc: document.documentElement.scrollWidth,
        win: window.innerWidth,
        body: document.body.scrollWidth,
      }));
      rec('E 390px', '가로 스크롤 없음(새 일정 시트)', overflow.doc <= overflow.win + 1, JSON.stringify(overflow));
    }

    // ── F. 홈·일정·도구 390px ───────────────────────────────────────
    {
      await openHome(t);
      const home = await t.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
      rec('F 390px', '홈 가로 스크롤 없음', home.doc <= home.win + 1, JSON.stringify(home));
      const firstPlan = t.locator('button.list-card').first();
      if (await firstPlan.count()) {
        await firstPlan.click({ timeout: 12000 }).catch(() => undefined);
        await wait(t, 2000);
      }
      const plan = await t.evaluate(() => ({ doc: document.documentElement.scrollWidth, win: window.innerWidth }));
      rec('F 390px', '일정 화면 가로 스크롤 없음', plan.doc <= plan.win + 1, JSON.stringify(plan));
    }
  } catch (error) {
    rec('실행', '예외 없이 완료', false, error instanceof Error ? error.stack?.slice(0, 500) : String(error));
  }

  const uniqueErrors = [...new Set(consoleErrors)].filter(
    (line) =>
      !/favicon|ERR_INTERNET|Failed to load resource|Google Maps|RefererNotAllowed|maps\.google|IntersectionObserver/i.test(line),
  );
  rec('콘솔', '콘솔 오류 없음', uniqueErrors.length === 0, uniqueErrors.slice(0, 5).join(' | '));

  const out = {
    version: 'v22.10',
    base: BASE,
    at: new Date().toISOString(),
    total: results.length,
    passed: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    results,
    consoleErrors: uniqueErrors,
    shots,
  };
  const fs = await import('node:fs');
  fs.writeFileSync(path.join(ROOT, 'v2210-ui-results.json'), JSON.stringify(out, null, 1));
  console.log(`\nUI ${out.total}건 · 통과 ${out.passed} · 실패 ${out.failed}`);
  await browser.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
  if (out.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
