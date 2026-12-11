/**
 * v23.19 — 참여자(비주최자)에게 주최자 전용 편집 UI 가 열리지 않는지 **실서버·실브라우저**로 확인한다.
 *
 * 배경(이번 회차 A10 실서버 축에서 드러난 서버 계약):
 *   plans 의 제목·날짜·목적지·공개 여부는 트리거 guard_plan_meta_update 가 주최자만 허용한다(참여자 403/42501).
 *   그런데 앱은 참여자에게도 '일자 추가(+)'·'일정 정보 수정'·'목적지 변경'·'공유 링크 켜기'를 보여 주어,
 *   누르면 영어 DB 오류만 떴다. 0.8.19 에서 주최자로 제한하고 한국어 안내로 바꿨다.
 *
 * 이 스크립트가 하는 일(게스트 2개 생성 → 모두 204 삭제)
 *   M0 주최자 A: 공개 일정 + 2일 + 장소 1개, B 를 참여자로
 *   M1 참여자 B: 일정이 열리고 + 버튼은 있다 → 누르면 한국어 안내, 일수는 그대로
 *   M2 참여자 B: 더보기에 '일정 정보 수정' 항목이 없다 / 목적지 연필 아이콘 없음
 *   M3 참여자 B: 장소 수정 시트는 정상(참여자 권한 유지)
 *   M4 주최자 A: + 버튼이 실제로 일자를 늘린다(회귀)
 *   M9 게스트 2개 삭제 204
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2319-member-ui.json');
const SHOT = path.join(ROOT, 'qa-results');
const results = [];
const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
};
const wait = (p, ms) => p.waitForTimeout(ms);
const body = async (p) => (await p.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');
const count = (p, id) => p.getByTestId(id).count();

function readEnv() {
  try {
    return Object.fromEntries(
      readFileSync(path.join(ROOT, '.env'), 'utf8')
        .split('\n')
        .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
    );
  } catch {
    return {};
  }
}
const env = readEnv();
async function rest(token, pathName, init = {}) {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${pathName}`, {
    method: init.method ?? 'GET',
    headers: {
      apikey: env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: res.status, data, text };
}
const rows = (r) => (Array.isArray(r.data) ? r.data : []);
async function accessToken(page) {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const session = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (session) return session;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
const uidOf = (token) => {
  if (!token) return null;
  try {
    return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
  } catch {
    return null;
  }
};
async function deleteGuest(page) {
  const token = await accessToken(page);
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
async function skipOverlays(page) {
  for (let i = 0; i < 8; i += 1) {
    if (await count(page, 'profile-save')) {
      await page.getByTestId('profile-save').click({ timeout: 4000 }).catch(() => undefined);
      await wait(page, 800);
      continue;
    }
    if (await page.getByTestId('tour-overlay').count()) {
      await page.getByTestId('tour-skip').first().click({ force: true, timeout: 4000 }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true, timeout: 3000 }).catch(() => undefined);
      await wait(page, 400);
      continue;
    }
    const skip = page.getByRole('button', { name: /Skip|건너뛰기/ }).first();
    if (await skip.count()) {
      await skip.click({ force: true }).catch(() => undefined);
      await wait(page, 300);
      continue;
    }
    return;
  }
}
async function guestLogin(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'ko-KR', timezoneId: 'Asia/Seoul',
  });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  page.on('dialog', (d) => d.accept().catch(() => undefined));
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160));
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(page, 3200);
  for (let i = 0; i < 4; i += 1) {
    if ((await count(page, 'home-new-plan')) > 0) break;
    await page.getByRole('button', { name: /Try it without signing in|로그인 없이 둘러보기/ }).first().click({ timeout: 20000 }).catch(() => undefined);
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    if ((await count(page, 'home-new-plan')) > 0) break;
    console.log(`  (게스트 로그인 재시도 ${i + 1}) ${errors.slice(-2).join(' | ')}`);
    if (/429|rate limit/i.test(errors.join(' '))) break;
    await wait(page, 2500);
  }
  await wait(page, 700);
  await skipOverlays(page);
  return { context, page };
}

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  let a = null;
  let b = null;
  try {
    /* M0 — 주최자 A */
    a = await guestLogin(browser);
    const tokenA = await accessToken(a.page);
    const uidA = uidOf(tokenA);
    rec('M0', '게스트 A 로그인', Boolean(tokenA && uidA), String(uidA).slice(0, 8));

    const slug = `v2319${Math.random().toString(36).slice(2, 7)}`;
    const plan = await rest(tokenA, 'plans', {
      method: 'POST',
      body: {
        owner_id: uidA, title: 'v23.19 참여자 권한 확인', kind: 'travel', start_date: '2026-12-20', end_date: '2026-12-21',
        destination: '오사카', memo: '', emoji: '✈️', share_slug: slug, is_public: true, travel_mode: true, currency: 'JPY',
        exchange_rate: 9.4, checklist: [], budget_krw: 0, flights: [], pinned_info: [], polls: [], photos: [],
        live_status: {}, share_guests: [], split_settled: {},
      },
    });
    const planId = rows(plan)[0]?.id;
    rec('M0', '주최자 일정 생성(2일·공개)', plan.status === 201 && Boolean(planId), `${plan.status}`);
    const ownerRow = rows(await rest(tokenA, 'plan_members', { method: 'POST', body: { plan_id: planId, user_id: uidA, name: '주최자', role: 'owner' } }))[0];
    const item = rows(await rest(tokenA, 'plan_items', {
      method: 'POST',
      body: { plan_id: planId, day_index: 1, sort_order: 1, time: '10:00', title: '오사카성', category: 'sight', memo: '', address: '大阪城', cost: 0, is_custom_place: true, likes: 0, open_hours: '', closed_day: '' },
    }))[0];
    rec('M0', '장소 1개 준비', Boolean(item?.id), String(item?.id).slice(0, 8));

    /* 참여자 B */
    b = await guestLogin(browser);
    const tokenB = await accessToken(b.page);
    const uidB = uidOf(tokenB);
    const memB = rows(await rest(tokenA, 'plan_members', { method: 'POST', body: { plan_id: planId, user_id: uidB, name: '지민', role: 'member' } }))[0];
    rec('M0', 'B 참여자 등록', Boolean(memB?.id), `${uidB?.slice(0, 8)}`);
    const seenByB = await rest(tokenB, `plans?select=id&id=eq.${planId}`);
    rec('M0', 'B 가 일정을 볼 수 있다', rows(seenByB).length === 1, `${seenByB.status}`);

    /* M1 — B 화면 */
    await b.page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
    await wait(b.page, 3200);
    await skipOverlays(b.page);
    const timeline = await body(b.page);
    rec('M1', 'B 화면에 일정·장소가 보인다', timeline.includes('오사카성'), timeline.slice(0, 80).replace(/\n/g, ' '));

    const addDay = b.page.getByTestId('plan-add-day').first();
    const hasAddDay = (await addDay.count()) > 0;
    rec('M0', '참여자에게도 + 버튼은 보인다(안내를 위해)', hasAddDay, '');
    if (hasAddDay) {
      const before = (timeline.match(/Day\s*2/g) ?? []).length;
      await addDay.click({ force: true }).catch(() => undefined);
      await wait(b.page, 1200);
      const afterBody = await body(b.page);
      rec('M1', '+ 를 누르면 한국어 안내가 뜬다', /주최자만/.test(afterBody), afterBody.match(/.{0,20}주최자만.{0,30}/)?.[0] ?? afterBody.slice(0, 120));
      rec('M1', '영어 DB 오류 문구가 노출되지 않는다', !/only the host/i.test(afterBody), '');
      const planAfter = rows(await rest(tokenA, `plans?select=end_date&id=eq.${planId}`))[0];
      rec('M1', '참여자가 눌러도 기간은 그대로(서버 확인)', planAfter?.end_date === '2026-12-21', `end=${planAfter?.end_date} before=${before}`);
      await b.page.screenshot({ path: path.join(SHOT, 'v2319_01_member_addday_notice_390x844.png') });
    }

    /* M2 — 더보기: 일정 정보 수정 항목 없음 */
    const more = b.page.getByTestId('plan-tools').first();
    if ((await more.count()) === 0) {
      const alt = b.page.getByRole('button', { name: /더보기|More/i }).first();
      if (await alt.count()) await alt.click({ force: true }).catch(() => undefined);
    } else {
      await more.click({ force: true }).catch(() => undefined);
    }
    await wait(b.page, 900);
    const moreBody = await body(b.page);
    rec('M2', '참여자 더보기에 일정 삭제가 없다', !/일정 삭제/.test(moreBody), '');
    rec('M2', '참여자 더보기에 일정 정보 수정이 없다', !/일정 정보 수정/.test(moreBody), moreBody.slice(0, 100).replace(/\n/g, ' '));
    await b.page.screenshot({ path: path.join(SHOT, 'v2319_02_member_more_390x844.png') });
    await b.page.keyboard.press('Escape').catch(() => undefined);
    await wait(b.page, 400);

    /* M3 — 참여자의 장소 수정은 그대로 가능 */
    const itemRow = b.page.getByText('오사카성').first();
    if (await itemRow.count()) {
      await itemRow.click({ force: true }).catch(() => undefined);
      await wait(b.page, 1000);
      const sheetBody = await body(b.page);
      rec('M3', '참여자는 장소 상세를 연다', /오사카성/.test(sheetBody), '');
      rec('M3', '참여자에게 길 찾기가 있다', (await b.page.getByTestId('directions-kakao').count()) > 0 || /길\s*찾기/.test(sheetBody), '');
    } else {
      rec('M3', '장소 카드 위치 확인', false, '오사카성 텍스트를 못 찾음');
    }
    await b.page.screenshot({ path: path.join(SHOT, 'v2319_03_member_place_390x844.png') });

    /* M4 — 주최자 A: + 가 실제로 기간을 늘린다 */
    await a.page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
    await wait(a.page, 3200);
    await skipOverlays(a.page);
    const ownerAdd = a.page.getByTestId('plan-add-day').first();
    if ((await ownerAdd.count()) > 0) {
      await ownerAdd.click({ force: true }).catch(() => undefined);
      await wait(a.page, 1500);
      const after = rows(await rest(tokenA, `plans?select=end_date&id=eq.${planId}`))[0];
      rec('M4', '주최자는 + 로 기간을 늘린다', after?.end_date === '2026-12-22', `end=${after?.end_date}`);
      await a.page.screenshot({ path: path.join(SHOT, 'v2319_04_owner_addday_390x844.png') });
    } else {
      rec('M4', '주최자에게 + 버튼', false, '버튼 없음');
    }
    const ownerMore = await count(a.page, 'plan-tools');
    if (ownerMore) {
      await a.page.getByTestId('plan-tools').first().click({ force: true }).catch(() => undefined);
      await wait(a.page, 800);
      const ownerMoreBody = await body(a.page);
      rec('M4', '주최자 더보기에는 일정 정보 수정이 있다', /일정 정보 수정/.test(ownerMoreBody), '');
      await a.page.keyboard.press('Escape').catch(() => undefined);
    }

    /* M9 — 정리 */
    const delB = await deleteGuest(b.page);
    const delA = await deleteGuest(a.page);
    rec('M9', '게스트 B 삭제 204', delB === '204', delB);
    rec('M9', '게스트 A 삭제 204', delA === '204', delA);
  } catch (error) {
    rec('run', '실행 예외', false, String(error).slice(0, 400));
    console.error(error);
  } finally {
    await a?.context.close().catch(() => undefined);
    await b?.context.close().catch(() => undefined);
    await browser.close();
  }
  const summary = { total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length };
  console.log(`\n==== v23.19 참여자 권한 ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed} ====`);
  if (summary.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
