/**
 * v23.19 2라운드 — 어젯밤 시간·익명 한도 때문에 못 눌렀던 **미검증 실브라우저 흐름**을 390×844 로 직접 완주한다.
 *
 *   S1 공동보관함: A 가 보드를 만들고 → 초대 링크 → B 가 수락 → B 가 검색으로 장소 담기 → A 화면에 함께 보임
 *                  A 가 장소를 선택해 '선택한 곳으로 코스 만들기' → 새 일정이 생긴다
 *   S2 탐색 코스 퍼가기: #/explore 카드의 '내 일정으로 퍼가기' → 내 일정 사본이 생긴다
 *   S3 일괄 순서 변경: 타임라인 '일괄 순서 변경' 시트에서 '순서 뒤집기' → 서버 sort_order 가 뒤집힌다
 *   S4 준비물 담당자 지정: 담당자 배지를 탭하면 다음 사람으로 바뀌고 서버에 저장된다
 *
 * 게스트 2개(A·B)를 만들고 끝나면 둘 다 delete_my_account(204) 로 지운다.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'v2319-r2-browser-e2e.json');
const SHOT = path.join(ROOT, 'qa-results');
const results = [];
const rec = (chain, name, ok, detail = '') => {
  results.push({ chain, name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · [${chain}] ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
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
  return { context, page, errors };
}

const clickText = async (page, re, opts = {}) => {
  const el = page.getByText(re, { exact: false }).first();
  if (await el.count()) {
    await el.click({ force: true, timeout: opts.timeout ?? 8000 }).catch(() => undefined);
    await wait(page, opts.afterWait ?? 700);
    return true;
  }
  return false;
};

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  let a = null;
  let b = null;
  try {
    /* ───────── 준비: 게스트 A·B ───────── */
    a = await guestLogin(browser);
    const tokenA = await accessToken(a.page);
    const uidA = uidOf(tokenA);
    rec('S0', '게스트 A 로그인', Boolean(tokenA && uidA), String(uidA).slice(0, 8));
    b = await guestLogin(browser);
    const tokenB = await accessToken(b.page);
    const uidB = uidOf(tokenB);
    rec('S0', '게스트 B 로그인', Boolean(tokenB && uidB), String(uidB).slice(0, 8));

    /* ───────── S1 공동보관함 ───────── */
    await a.page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await wait(a.page, 3000);
    await skipOverlays(a.page);
    const boardName = `R2 공동보관함 ${Math.random().toString(36).slice(2, 6)}`;
    const newBoard = a.page.getByRole('button', { name: /새 보드|New board/ }).first();
    rec('S1', '보관함 화면 · 새 보드 버튼이 있다', (await newBoard.count()) > 0, '');
    if (await newBoard.count()) {
      await newBoard.click({ force: true }).catch(() => undefined);
      await wait(a.page, 700);
      await a.page.getByTestId('stash-board-name').fill(boardName).catch(() => undefined);
      await a.page.getByTestId('stash-board-create').click({ force: true }).catch(() => undefined);
      await wait(a.page, 1800);
      const boardRow = rows(await rest(tokenA, 'stash_boards?select=id,name,invite_slug,is_shared,members&order=created_at.desc&limit=1'))[0];
      rec('S1', '보드를 만든다(서버 저장)', boardRow?.name === boardName, `${boardRow?.name} slug=${boardRow?.invite_slug}`);
      const stashBody = await body(a.page);
      rec('S1', '만든 보드가 화면에 선택돼 있다', stashBody.includes(boardName), stashBody.slice(0, 90).replace(/\n/g, ' '));
      await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_01_stash_board_390x844.png') });

      /* 초대 링크 — 보드를 만들면 앱이 초대 시트를 자동으로 열어 준다(v23.20).
         그 시트의 딤을 '보드 초대'로 오인해 누르면 시트가 닫히므로, 먼저 열려 있는지 확인한다. */
      const inviteBtn = a.page.getByTestId('stash-invite-open').first();
      let inviteLink = '';
      const autoOpened = (await count(a.page, 'stash-invite-link')) > 0;
      rec('S1', '보드를 만들면 초대 시트가 바로 열린다', autoOpened, autoOpened ? '생성 직후 자동 열림' : '닫혀 있음');
      if (await inviteBtn.count()) {
        for (let attempt = 0; attempt < 4 && !inviteLink; attempt += 1) {
          if ((await count(a.page, 'stash-invite-link')) === 0) {
            await a.page.getByTestId('stash-invite-open').first().click({ force: true, timeout: 5000 }).catch(() => undefined);
            await wait(a.page, 1500);
          }
          if (await count(a.page, 'stash-invite-link')) {
            inviteLink = (await a.page.getByTestId('stash-invite-link').first().innerText().catch(() => '')).trim();
          }
          if (!inviteLink) console.log(`  (초대 시트 재시도 ${attempt + 1})`);
        }
        await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_02_stash_invite_link_390x844.png') });
        await a.page.keyboard.press('Escape').catch(() => undefined);
        await wait(a.page, 800);
      }
      rec('S1', '초대 링크에 #/stash?board= 가 담겨 있다', /#\/stash\?board=/.test(inviteLink), inviteLink.slice(0, 90));

      /* B 가 초대 링크를 연다 */
      if (inviteLink) {
        await b.page.goto(inviteLink, { waitUntil: 'domcontentloaded' });
        await wait(b.page, 3200);
        await skipOverlays(b.page);
        const inviteBody = await body(b.page);
        rec('S1', 'B 에게 초대 시트가 뜬다', (await count(b.page, 'stash-invite-accept')) > 0 || /초대/.test(inviteBody), inviteBody.slice(0, 100).replace(/\n/g, ' '));
        await b.page.screenshot({ path: path.join(SHOT, 'v2319r2_03_stash_invite_preview_390x844.png') });
        if (await count(b.page, 'stash-invite-accept')) {
          await b.page.getByTestId('stash-invite-accept').click({ force: true }).catch(() => undefined);
          await wait(b.page, 2500);
        }
        const afterJoin = await body(b.page);
        rec('S1', 'B 가 초대를 수락하면 같은 보드가 보인다', afterJoin.includes(boardName), afterJoin.slice(0, 100).replace(/\n/g, ' '));
        const membersBoard = rows(await rest(tokenA, `stash_boards?select=id,members,is_shared&id=eq.${boardRow?.id}`))[0];
        const names = Array.isArray(membersBoard?.members) ? membersBoard.members : [];
        rec('S1', '서버 보드 멤버에 두 사람이 있다', names.length >= 2 && membersBoard?.is_shared === true, `members=${names.join('|')} shared=${membersBoard?.is_shared}`);
        await b.page.screenshot({ path: path.join(SHOT, 'v2319r2_04_stash_joined_390x844.png') });

        /* B 가 검색으로 장소 담기 */
        const addOpen = b.page.getByTestId('stash-add-open').first();
        rec('S1', 'B 화면에 + 담기 버튼이 있다', (await addOpen.count()) > 0, '');
        if (await addOpen.count()) {
          await addOpen.click({ force: true }).catch(() => undefined);
          await wait(b.page, 900);
          const search = b.page.getByTestId('stash-add-search').first();
          if (await search.count()) {
            await search.fill('경복궁').catch(() => undefined);
            await wait(b.page, 2600);
            const addBtn = b.page.getByTestId('stash-add-add').first();
            const hasResult = (await addBtn.count()) > 0;
            rec('S1', '검색 결과가 나온다', hasResult, `${await count(b.page, 'stash-add-result')}건`);
            if (hasResult) {
              await addBtn.click({ force: true }).catch(() => undefined);
              await wait(b.page, 1800);
              rec('S1', '담기면 담김 표시가 된다', (await count(b.page, 'stash-add-saved')) > 0, '');
              const done = b.page.getByTestId('stash-add-done').first();
              if (await done.count()) await done.click({ force: true }).catch(() => undefined);
              await wait(b.page, 1800);
              const stashRow = rows(await rest(tokenB, `stash_items?select=id,name,board_id&order=created_at.desc&limit=1`))[0];
              rec('S1', '서버에 B 가 담은 장소가 보드로 저장됐다', Boolean(stashRow?.id) && stashRow?.board_id === boardRow?.id, `${stashRow?.name ?? ''} board=${stashRow?.board_id === boardRow?.id}`);
              await b.page.screenshot({ path: path.join(SHOT, 'v2319r2_05_stash_b_added_390x844.png') });
            }
          }
        }

        /* A 화면에서 B 가 담은 장소가 함께 보인다 */
        await a.page.reload({ waitUntil: 'domcontentloaded' });
        await wait(a.page, 3200);
        await skipOverlays(a.page);
        const aStashBody = await body(a.page);
        rec('S1', 'A 화면에 B 가 담은 장소가 함께 보인다', /경복궁/.test(aStashBody), aStashBody.slice(0, 120).replace(/\n/g, ' '));
        await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_06_stash_shared_view_390x844.png') });

        /* 선택한 곳으로 코스 만들기 */
        const plansBefore = rows(await rest(tokenA, 'plans?select=id,created_at&order=created_at.desc&limit=1'))[0]?.created_at ?? '';
        const sel = a.page.getByRole('button', { name: /경복궁 선택/ }).first();
        if (await sel.count()) {
          await sel.click({ force: true }).catch(() => undefined);
          await wait(a.page, 800);
          const build = a.page.getByRole('button', { name: /코스 만들기/ }).first();
          rec('S1', '장소를 고르면 코스 만들기 버튼이 뜬다', (await build.count()) > 0, '');
          if (await build.count()) {
            const t0 = new Date().toISOString();
            await build.click({ force: true }).catch(() => undefined);
            await wait(a.page, 3500);
            const newest = rows(await rest(tokenA, 'plans?select=id,title,created_at&order=created_at.desc&limit=1'))[0];
            const isNew = Boolean(newest?.created_at) && newest.created_at >= t0;
            rec('S1', '보관함 장소로 새 일정이 만들어진다', isNew, `before=${plansBefore} new=${newest?.created_at} title=${newest?.title ?? ''}`);
            const newItems = rows(await rest(tokenA, `plan_items?select=title,lat,lng&plan_id=eq.${newest?.id}`));
            rec('S1', '만든 일정에 장소가 담겨 있다', newItems.length >= 1, `${newItems.length}곳 · ${newItems.map((i) => i.title).join(',')}`);
            await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_07_stash_course_390x844.png') });
          }
        } else {
          rec('S1', '장소 선택 체크박스', false, '선택 버튼 못 찾음');
        }
      }
    }

    /* ───────── S2 탐색 코스 퍼가기 ───────── */
    const plansA = rows(await rest(tokenA, 'plans?select=id&order=created_at.desc&limit=1'))[0]?.created_at ?? '';
    await a.page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
    await wait(a.page, 3500);
    await skipOverlays(a.page);
    const cards = await count(a.page, 'explore-result');
    rec('S2', '탐색 화면에 코스 카드가 있다', cards > 0, `${cards}건`);
    await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_08_explore_cards_390x844.png') });
    const copyBtn = a.page.getByRole('button', { name: /내 일정으로 퍼가기|Copy to my plans/ }).first();
    if (await copyBtn.count()) {
      await copyBtn.scrollIntoViewIfNeeded().catch(() => undefined);
      const t0 = new Date().toISOString();
      await copyBtn.click({ force: true }).catch(() => undefined);
      await wait(a.page, 900);
      const toastBody = await body(a.page);
      rec('S2', '퍼가기 안내가 뜬다', /퍼왔|퍼가|복사/.test(toastBody), toastBody.match(/.{0,30}퍼왔.{0,20}/)?.[0] ?? '');
      await wait(a.page, 3200);
      const newest = rows(await rest(tokenA, 'plans?select=id,title,created_at&order=created_at.desc&limit=1'))[0];
      const isNew = Boolean(newest?.created_at) && newest.created_at >= t0;
      rec('S2', '탐색 코스가 내 일정으로 퍼온다', isNew, `before=${plansA} new=${newest?.created_at} title=${newest?.title ?? ''}`);
      await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_09_explore_copied_390x844.png') });
    } else {
      rec('S2', '내 일정으로 퍼가기 버튼', false, '버튼 못 찾음');
    }

    /* ───────── S3 일괄 순서 변경 ───────── */
    const slug = `r2${Math.random().toString(36).slice(2, 7)}`;
    const plan = rows(await rest(tokenA, 'plans', {
      method: 'POST',
      body: {
        owner_id: uidA, title: 'R2 일괄 순서', kind: 'travel', start_date: '2026-12-20', end_date: '2026-12-21',
        destination: '서울', memo: '', emoji: '🧭', share_slug: slug, is_public: false, travel_mode: false, currency: 'KRW',
        exchange_rate: 1, checklist: [], budget_krw: 0, flights: [], pinned_info: [], polls: [], photos: [],
        live_status: {}, share_guests: [], split_settled: {},
      },
    }))[0];
    await rest(tokenA, 'plan_members', { method: 'POST', body: { plan_id: plan.id, user_id: uidA, name: '주최자', role: 'owner' } });
    await rest(tokenA, 'plan_members', { method: 'POST', body: { plan_id: plan.id, user_id: uidB, name: '지민', role: 'member' } });
    const titles = ['아침 카페', '점심 식당', '저녁 산책'];
    for (let i = 0; i < titles.length; i += 1) {
      await rest(tokenA, 'plan_items', {
        method: 'POST',
        body: { plan_id: plan.id, day_index: 1, sort_order: i + 1, time: `${String(9 + i * 3).padStart(2, '0')}:00`, title: titles[i], category: 'etc', memo: '', address: '', cost: 0, is_custom_place: true, likes: 0, lat: null, lng: null, open_hours: '', closed_day: '' },
      });
    }
    await a.page.goto(`${BASE}/#/plan/${plan.id}`, { waitUntil: 'domcontentloaded' });
    await wait(a.page, 3400);
    await skipOverlays(a.page);
    const before = rows(await rest(tokenA, `plan_items?select=title,sort_order,time&plan_id=eq.${plan.id}&order=sort_order.asc`));
    rec('S3', '일정에 장소 3개가 있다', before.length === 3, before.map((r) => r.title).join(' → '));
    const bulkBtn = a.page.getByTestId('timeline-bulk-order').first();
    rec('S3', '일괄 순서 변경 버튼이 있다', (await bulkBtn.count()) > 0, '');
    if (await bulkBtn.count()) {
      await bulkBtn.click({ force: true }).catch(() => undefined);
      await wait(a.page, 1200);
      const sheetBody = await body(a.page);
      rec('S3', '순서 변경 시트가 열린다', /대규모 일정 순서 변경|순서·일자 한번에 정리/.test(sheetBody), sheetBody.slice(0, 80).replace(/\n/g, ' '));
      await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_10_bulk_sheet_390x844.png') });
      const reverse = a.page.getByRole('button', { name: /순서 뒤집기|Reverse/ }).first();
      if (await reverse.count()) {
        await reverse.click({ force: true }).catch(() => undefined);
        await wait(a.page, 2800);
        const after = rows(await rest(tokenA, `plan_items?select=title,sort_order,time&plan_id=eq.${plan.id}&order=sort_order.asc`));
        const reversed = after.map((r) => r.title).join(',') === [...titles].reverse().join(',');
        rec('S3', '순서 뒤집기가 서버에 반영된다', reversed, after.map((r) => r.title).join(' → '));
        await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_11_bulk_reversed_390x844.png') });
      } else {
        rec('S3', '순서 뒤집기 버튼', false, '버튼 못 찾음');
      }
      await a.page.keyboard.press('Escape').catch(() => undefined);
      await wait(a.page, 700);
    }

    /* ───────── S4 준비물 담당자 지정 ───────── */
    await rest(tokenA, `plans?id=eq.${plan.id}`, {
      method: 'PATCH',
      body: { checklist: [{ id: 'ck1', text: '여권', done: false, assignee: '공통' }] },
    });
    await a.page.goto(`${BASE}/#/plan/${plan.id}`, { waitUntil: 'domcontentloaded' });
    await wait(a.page, 3200);
    await skipOverlays(a.page);
    const checklistTab = a.page.getByRole('button', { name: /^준비물|Checklist/ }).first();
    let opened = false;
    if (await checklistTab.count()) {
      await checklistTab.click({ force: true }).catch(() => undefined);
      await wait(a.page, 1500);
      opened = true;
    }
    const badge = a.page.getByRole('button', { name: /담당자 변경/ }).first();
    rec('S4', '준비물 탭에서 담당자 배지가 보인다', (await badge.count()) > 0, opened ? '' : '탭 버튼 못 찾음');
    if (await badge.count()) {
      await badge.click({ force: true }).catch(() => undefined);
      await wait(a.page, 2000);
      const planRow = rows(await rest(tokenA, `plans?select=checklist&id=eq.${plan.id}`))[0];
      const assignee = planRow?.checklist?.[0]?.assignee;
      rec('S4', '담당자를 탭하면 다음 사람으로 저장된다', assignee && assignee !== '공통', `assignee=${assignee}`);
      await a.page.screenshot({ path: path.join(SHOT, 'v2319r2_12_checklist_assignee_390x844.png') });
    }

    /* ───────── 정리 ───────── */
    const delB = await deleteGuest(b.page);
    const delA = await deleteGuest(a.page);
    rec('S9', '게스트 B 삭제 204', delB === '204', delB);
    rec('S9', '게스트 A 삭제 204', delA === '204', delA);
  } catch (error) {
    rec('run', '실행 예외', false, String(error).slice(0, 400));
    console.error(error);
  } finally {
    await a?.context.close().catch(() => undefined);
    await b?.context.close().catch(() => undefined);
    await browser.close();
  }
  const summary = { total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length };
  console.log(`\n==== v23.19 2라운드 실브라우저 ${summary.total}건 · 통과 ${summary.passed} · 실패 ${summary.failed} ====`);
  if (summary.failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
