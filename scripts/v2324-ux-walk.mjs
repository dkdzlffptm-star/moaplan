/**
 * v23.24 UX 반복 점검 — 390×844 라이브에서 **공유 화면 · 공동보관함 · 준비물/투표 · 포토북** 흐름을
 * 사람이 폰에서 누르듯 한 단계씩 눌러 보고, 단계마다 스크린샷 + 화면 요소(위치·크기) 덤프를 남긴다.
 *
 *   node scripts/v2324-ux-walk.mjs                # 라이브(배포본)
 *   MOA_BASE=http://127.0.0.1:4173 node scripts/v2324-ux-walk.mjs   # 로컬 프리뷰
 *
 * - 게스트 1명(주최자)을 만들고 일정·장소·준비물·투표를 REST 로 심은 뒤 화면을 눌러 본다.
 * - 끝나면 게스트를 delete_my_account(204) 로 지운다.
 * - 산출물: qa-results/v2324/ux/*.png · steps-*.json · console.json
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2324', 'ux');
mkdirSync(OUT_DIR, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const env = Object.fromEntries(
  readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);

let stepNo = 0;
const steps = [];
const consoleLog = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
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
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') consoleLog.push(`${m.type()}: ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => consoleLog.push(`pageerror: ${String(e).slice(0, 300)}`));
const wait = (ms) => page.waitForTimeout(ms);

/** 화면에 보이는 버튼·링크·입력의 라벨과 크기 — 작은 터치 영역·중복 버튼을 눈으로 찾기 위한 덤프 */
async function dump() {
  return page.evaluate(() => {
    const nodes = [...document.querySelectorAll('button, a, [role="button"], input, textarea')];
    return nodes
      .map((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        const label = (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.getAttribute('data-testid') || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 60);
        return {
          tag: el.tagName.toLowerCase(),
          testid: el.getAttribute('data-testid') ?? undefined,
          label,
          x: Math.round(r.x),
          y: Math.round(r.y),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      })
      .filter(Boolean);
  });
}

async function step(name, extra = {}) {
  stepNo += 1;
  const id = String(stepNo).padStart(2, '0');
  const file = `${id}-${name}`;
  await page.screenshot({ path: path.join(OUT_DIR, `${file}.png`) });
  const bodyText = await page.evaluate(() => (document.querySelector('main') ?? document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 4000));
  const elements = await dump();
  writeFileSync(path.join(OUT_DIR, `steps-${id}.json`), JSON.stringify({ name, url: page.url(), bodyText, elements, ...extra }, null, 1));
  steps.push({ id, name, url: page.url(), small: elements.filter((e) => e.w <= 30 || e.h <= 30).length });
  console.log(`--- ${id} ${name} (${page.url()})`);
}

async function tap(testid, timeout = 8000) {
  const loc = page.getByTestId(testid).first();
  await loc.click({ timeout }).catch(async () => {
    await loc.click({ force: true, timeout });
  });
}
async function tapText(re, timeout = 8000) {
  await page.getByText(re).first().click({ timeout }).catch(async () => {
    await page.getByText(re).first().click({ force: true, timeout });
  });
}

function accessToken() {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
async function deleteGuest(token) {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}
const api = (token, pathname, init = {}) =>
  fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${pathname}`, {
    ...init,
    headers: {
      apikey: env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });

let token = null;
let planId = null;
let slug = null;
const shots = [];
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(3000);
  if (!(await page.getByTestId('home-new-plan').count())) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 25000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !(await page.getByTestId('home-new-plan').count())) await wait(900);
  }
  for (let i = 0; i < 6; i += 1) {
    if (await page.getByTestId('tour-skip-x').count()) {
      await page.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
      await wait(400);
      continue;
    }
    break;
  }
  token = await accessToken();
  const uid = (() => {
    try {
      return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
    } catch {
      return null;
    }
  })();
  console.log('guest', uid, Boolean(token));

  // ─── 심기: 부산 1박 2일(국내) + 장소 4 + 준비물 3 + 투표 1
  slug = `v2324-${Math.random().toString(36).slice(2, 8)}`;
  const planRes = await api(token, 'plans', {
    method: 'POST',
    body: JSON.stringify({
      owner_id: uid,
      title: '부산 먹방 1박 2일',
      kind: 'travel',
      start_date: '2026-12-19',
      end_date: '2026-12-20',
      destination: '부산',
      memo: '',
      emoji: '🍜',
      share_slug: slug,
      is_public: true,
      travel_mode: true,
      currency: 'KRW',
      exchange_rate: 1,
      checklist: [],
      budget_krw: 400000,
      flights: [],
    }),
  });
  const planJson = await planRes.json().catch(() => null);
  planId = Array.isArray(planJson) ? planJson[0]?.id : planJson?.id;
  console.log('plan', planId, planRes.status);
  const ITEMS = [
    { day_index: 1, sort_order: 0, time: '10:00', title: '해운대 해수욕장', category: 'sight', address: '부산 해운대구', lat: 35.1587, lng: 129.1603 },
    { day_index: 1, sort_order: 1, time: '12:30', title: '광안리 밀면집', category: 'food', address: '부산 수영구', lat: 35.1532, lng: 129.1186 },
    { day_index: 1, sort_order: 2, time: '15:00', title: '감천문화마을 산책', category: 'sight', address: '부산 사하구', lat: null, lng: null },
    { day_index: 2, sort_order: 0, time: '11:00', title: '부산역 회센터', category: 'food', address: '부산 동구', lat: 35.1151, lng: 129.0419 },
  ];
  const itemRes = await api(token, 'plan_items', {
    method: 'POST',
    body: JSON.stringify(
      ITEMS.map((row) => ({ ...row, plan_id: planId, memo: '', cost: 0, is_custom_place: Boolean(row.lat), likes: 0, open_hours: '', closed_day: '연중무휴', voucher: null })),
    ),
  });
  console.log('items', itemRes.status, itemRes.ok ? '' : (await itemRes.text()).slice(0, 200));

  const polls = [
    {
      id: 'p1',
      question: '둘째 날 점심 뭐 먹지?',
      mode: 'single',
      closed: false,
      options: [
        { id: 'o1', text: '돼지국밥', votes: 1 },
        { id: 'o2', text: '밀면', votes: 0 },
        { id: 'o3', text: '회', votes: 0 },
      ],
      ballots: { 주최자: ['o1'] },
    },
  ];
  const checklist = [
    { id: 'c1', text: '여권/신분증', done: false, assignee: '공통' },
    { id: 'c2', text: '보조배터리', done: true, assignee: '주최자' },
    { id: 'c3', text: '우산', done: false, assignee: '공통' },
  ];
  const patch = await api(token, `plans?id=eq.${planId}`, { method: 'PATCH', body: JSON.stringify({ polls, checklist }) });
  console.log('patch polls/checklist', patch.status);

  const members = await api(token, 'plan_members', {
    method: 'POST',
    body: JSON.stringify([
      { plan_id: planId, name: '주최자', user_id: uid, role: 'owner' },
      { plan_id: planId, name: '민지', user_id: null, role: 'member' },
      { plan_id: planId, name: '현우', user_id: null, role: 'member' },
    ]),
  });
  console.log('members', members.status, members.ok ? '' : (await members.text()).slice(0, 200));

  // ─── 1) 준비물 탭
  await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await wait(3500);
  await step('plan-top');
  await page.getByRole('button', { name: /^준비물$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1200);
  await step('checklist', { note: '준비물 탭 첫 화면' });
  if (await page.getByTestId('checklist-weather').count()) {
    await page.getByTestId('checklist-weather').scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(500);
    await step('checklist-weather');
  }
  // 담당자 배지 → 다음 사람으로
  const assignee = page.locator('button[aria-label*="담당자 변경"]').first();
  if (await assignee.count()) {
    const box = await assignee.boundingBox();
    await assignee.click({ timeout: 6000 }).catch(() => undefined);
    await wait(900);
    await step('checklist-assignee-tap', { assigneeBox: box });
  }
  // 체크 토글
  const checkRow = page.locator('button[aria-label$="완료"], button[aria-label$="완료 취소"]').first();
  if (await checkRow.count()) {
    await checkRow.click({ timeout: 6000 }).catch(() => undefined);
    await wait(800);
    await step('checklist-toggle');
  }
  // 추천 묶음 하나 담기
  const packBtn = page.locator('[data-testid^="checklist-pack-"]').first();
  if (await packBtn.count()) {
    await packBtn.click({ timeout: 6000 }).catch(() => undefined);
    await wait(1600);
    await step('checklist-pack-added');
  }

  // ─── 2) 투표 (약속 라이브 카드 안)
  await page.getByRole('button', { name: /^일정$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1200);
  const pollCard = page.getByTestId('poll-card').first();
  if (await pollCard.count()) {
    await pollCard.scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(500);
    await step('poll-card');
    const opt = page.getByTestId('poll-vote-submit').first();
    if (await opt.count()) {
      await page.getByTestId('poll-card').first().locator('button').nth(1).click({ timeout: 6000 }).catch(() => undefined);
      await wait(500);
      await step('poll-option-picked');
    }
    if (await page.getByTestId('poll-voters-toggle').count()) {
      await page.getByTestId('poll-voters-toggle').first().click({ timeout: 6000 }).catch(() => undefined);
      await wait(700);
      await step('poll-voters');
    }
  } else {
    await step('poll-missing', { note: 'poll-card 없음' });
  }

  // ─── 3) 포토북 탭
  await page.getByRole('button', { name: /^포토북$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1500);
  await step('photobook');
  if (await page.getByTestId('photobook-pro-preview-cta').count()) {
    await page.getByTestId('photobook-pro-preview-cta').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(900);
    await step('photobook-pro-preview');
    await page.keyboard.press('Escape').catch(() => undefined);
    await wait(500);
  }

  // ─── 4) 공유 시트(일정 화면 → 공유)
  await page.getByRole('button', { name: /^일정$/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(900);
  const shareBtn = page.locator('[data-testid="plan-share"]').first();
  if (await shareBtn.count()) {
    await shareBtn.click({ timeout: 6000 }).catch(() => undefined);
  } else {
    await page.locator('header button').nth(2).click({ timeout: 6000 }).catch(() => undefined);
  }
  await wait(1200);
  await step('share-sheet');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(600);

  // ─── 5) 공유 화면(#/s/...) — 방문자(로그아웃) 시점
  const visitor = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  });
  await visitor.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {
      /* ignore */
    }
  });
  const vpage = await visitor.newPage();
  vpage.on('dialog', (d) => d.accept().catch(() => undefined));
  vpage.on('console', (m) => {
    if (m.type() === 'error') consoleLog.push(`visitor error: ${m.text().slice(0, 200)}`);
  });
  await vpage.goto(`${BASE}/#/s/${slug}`, { waitUntil: 'domcontentloaded' });
  await vpage.waitForTimeout(4000);
  await vpage.screenshot({ path: path.join(OUT_DIR, `${String(++stepNo).padStart(2, '0')}-share-visitor-top.png`) });
  {
    const bodyText = await vpage.evaluate(() => (document.querySelector('main') ?? document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 4000));
    const elements = await vpage.evaluate(() => {
      return [...document.querySelectorAll('button, a, [role="button"]')]
        .map((el) => {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return null;
          return { tag: el.tagName.toLowerCase(), testid: el.getAttribute('data-testid') ?? undefined, label: (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 60), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
        })
        .filter(Boolean);
    });
    writeFileSync(path.join(OUT_DIR, `steps-${String(stepNo).padStart(2, '0')}.json`), JSON.stringify({ name: 'share-visitor-top', url: vpage.url(), bodyText, elements }, null, 1));
    steps.push({ id: String(stepNo).padStart(2, '0'), name: 'share-visitor-top', url: vpage.url() });
  }
  await vpage.evaluate(() => window.scrollTo(0, 900));
  await vpage.waitForTimeout(900);
  await vpage.screenshot({ path: path.join(OUT_DIR, `${String(++stepNo).padStart(2, '0')}-share-visitor-mid.png`) });
  await vpage.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await vpage.waitForTimeout(900);
  await vpage.screenshot({ path: path.join(OUT_DIR, `${String(++stepNo).padStart(2, '0')}-share-visitor-bottom.png`) });
  await visitor.close();

  // ─── 6) 공동보관함
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await wait(3000);
  await step('stash-empty');
  const newBoard = page.getByText(/새 보드/).first();
  if (await newBoard.count()) {
    await newBoard.click({ timeout: 6000 }).catch(() => undefined);
    await wait(800);
    await step('stash-board-sheet');
    const nameInput = page.locator('[data-testid="stash-board-name"]').first();
    if (await nameInput.count()) {
      await nameInput.fill('부산 맛집 모음').catch(() => undefined);
      await wait(300);
      await tap('stash-board-create');
      await wait(1800);
      await step('stash-board-created');
      // 초대 시트가 자동으로 열린다
      if (await page.getByTestId('stash-invite-sheet').count()) {
        await step('stash-invite-sheet');
        if (await page.getByTestId('stash-invite-later').count()) {
          await page.getByTestId('stash-invite-later').first().click({ timeout: 6000 }).catch(() => undefined);
          await wait(700);
        } else {
          await page.keyboard.press('Escape').catch(() => undefined);
          await wait(600);
        }
      }
    }
  }
  if (await page.getByTestId('stash-invite-open').count()) {
    await page.getByTestId('stash-invite-open').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(900);
    await step('stash-invite-reopen');
    await page.keyboard.press('Escape').catch(() => undefined);
    await wait(600);
  }
  if (await page.getByTestId('stash-add-open').count()) {
    await page.getByTestId('stash-add-open').first().click({ timeout: 6000 }).catch(() => undefined);
    await wait(1000);
    await step('stash-add-sheet');
    const search = page.locator('[data-testid="stash-add-search"]').first();
    if (await search.count()) {
      await search.fill('광안리').catch(() => undefined);
      await wait(2600);
      await step('stash-add-search');
      const firstResult = page.locator('[data-testid="stash-add-result"]').first();
      if (await firstResult.count()) {
        await firstResult.click({ timeout: 6000 }).catch(() => undefined);
        await wait(1400);
        await step('stash-item-added');
      }
    }
    await page.keyboard.press('Escape').catch(() => undefined);
    await wait(600);
  }
  await step('stash-list');
} catch (error) {
  consoleLog.push(`walk error: ${String(error).slice(0, 400)}`);
  await step('walk-error').catch(() => undefined);
} finally {
  const del = await deleteGuest(token).catch(() => 'error');
  console.log('guest delete', del);
  writeFileSync(path.join(OUT_DIR, 'steps-all.json'), JSON.stringify({ base: BASE, at: new Date().toISOString(), steps, consoleLog, guestDelete: del }, null, 1));
  writeFileSync(path.join(OUT_DIR, 'console.json'), JSON.stringify(consoleLog, null, 1));
  await browser.close();
}
