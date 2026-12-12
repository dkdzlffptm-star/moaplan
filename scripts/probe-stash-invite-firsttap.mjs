/**
 * 관찰 항목 확정 프로브 — '보드를 만든 직후 보드 초대 첫 탭이 시트를 열지 않는다'.
 *
 *   node scripts/probe-stash-invite-firsttap.mjs
 *
 * 390×844 실브라우저(라이브)에서 세 조건을 나눠 같은 탭을 반복한다.
 *   A) 보드 생성 직후(시트가 닫힌 뒤 곧바로) 첫 탭
 *   B) 생성 뒤 2초 쉬었다가 첫 탭
 *   C) 새로고침 뒤 첫 탭
 * 탭 직전에 그 좌표의 elementFromPoint·가림 요소·버튼 rect 를 남겨, 자동화 타이밍인지
 * 앱 결함(오버레이/재렌더)인지 가른다.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results', 'probe-stash-invite-firsttap.json');
const SHOT = path.join(ROOT, 'qa-results');
const wait = (p, ms) => p.waitForTimeout(ms);
const count = (p, id) => p.getByTestId(id).count();
const log = [];
const rec = (step, data) => {
  const row = { at: new Date().toISOString(), step, ...data };
  log.push(row);
  writeFileSync(OUT, JSON.stringify({ base: BASE, log }, null, 1));
  console.log(JSON.stringify(row));
};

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
async function deleteGuest(page) {
  const token = await accessToken(page);
  if (!token) return 'no-token';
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
      await wait(page, 400);
      continue;
    }
    return;
  }
}

/** 탭 직전 그 좌표에서 실제로 무엇이 잡히는지(가림 요소 확인). */
async function probePoint(page, testid) {
  return page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    if (!el) return { found: false };
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const at = document.elementFromPoint(cx, cy);
    const desc = (n) => {
      if (!n) return null;
      const t = n.closest?.('[data-testid]');
      return {
        tag: n.tagName,
        testid: t?.getAttribute('data-testid') ?? null,
        cls: String(n.className ?? '').slice(0, 80),
        text: (n.textContent ?? '').trim().slice(0, 30),
        inButton: Boolean(n.closest?.(`[data-testid="${id}"]`)),
      };
    };
    const chain = [];
    let cur = at;
    for (let i = 0; i < 5 && cur; i += 1) {
      chain.push(desc(cur));
      cur = cur.parentElement;
    }
    return {
      found: true,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      hitIsButton: Boolean(at?.closest?.(`[data-testid="${id}"]`)),
      hit: desc(at),
      chain,
      sheetOpen: Boolean(document.querySelector('[data-testid="stash-invite-link"]')),
      bodyModalOpen: document.body.className.includes('modal-open'),
      scrollY: window.scrollY,
    };
  }, testid);
}

async function tapCenter(page, testid) {
  const box = await page.getByTestId(testid).first().boundingBox();
  if (!box) return { tapped: false };
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.touchscreen.tap(x, y).catch(async () => {
    await page.mouse.click(x, y);
  });
  return { tapped: true, x: Math.round(x), y: Math.round(y) };
}

async function createBoard(page, name) {
  const newBoard = page.getByRole('button', { name: /새 보드|New board/ }).first();
  await newBoard.click({ force: true }).catch(() => undefined);
  await wait(page, 700);
  await page.getByTestId('stash-board-name').fill(name).catch(() => undefined);
  const t0 = Date.now();
  await page.getByTestId('stash-board-create').click({ force: true }).catch(() => undefined);
  // 생성 버튼 클릭 직후부터 초대 버튼이 실제로 눌릴 때까지의 시간을 잰다.
  let visibleMs = null;
  for (let i = 0; i < 40; i += 1) {
    if (await count(page, 'stash-invite-open')) {
      const p = await probePoint(page, 'stash-invite-open');
      if (p.found) {
        visibleMs = Date.now() - t0;
        break;
      }
    }
    await wait(page, 100);
  }
  return { visibleMs, name };
}

async function main() {
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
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
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160));
  });
  try {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await wait(page, 3200);
    for (let i = 0; i < 4; i += 1) {
      if ((await count(page, 'home-new-plan')) > 0) break;
      await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 20000 }).catch(() => undefined);
      const deadline = Date.now() + 20000;
      while (Date.now() < deadline && (await count(page, 'home-new-plan')) === 0) await wait(page, 900);
    }
    await skipOverlays(page);
    rec('guest', { loggedIn: (await count(page, 'home-new-plan')) > 0 });

    for (const scenario of ['A', 'B', 'C']) {
      await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
      await wait(page, 2500);
      await skipOverlays(page);
      const suffix = Math.random().toString(36).slice(2, 6);
      const name = `프로브 ${scenario} ${suffix}`;
      const created = await createBoard(page, name);
      if (scenario === 'B') await wait(page, 2000);
      if (scenario === 'C') {
        await page.reload({ waitUntil: 'domcontentloaded' });
        await wait(page, 2500);
        await skipOverlays(page);
      }
      const before = await probePoint(page, 'stash-invite-open');
      const tap = await tapCenter(page, 'stash-invite-open');
      await wait(page, 1200);
      const after1 = {
        sheet: (await count(page, 'stash-invite-link')) > 0,
        tap,
      };
      let after2 = null;
      if (!after1.sheet) {
        const tap2 = await tapCenter(page, 'stash-invite-open');
        await wait(page, 1200);
        after2 = { sheet: (await count(page, 'stash-invite-link')) > 0, tap: tap2 };
      }
      await page.screenshot({ path: path.join(SHOT, `probe_invite_${scenario}_390x844.png`) });
      rec(`scenario-${scenario}`, { created, before, after1, after2, errors: errors.slice(-3) });
      await page.keyboard.press('Escape').catch(() => undefined);
      await wait(page, 600);
    }
  } catch (error) {
    rec('fatal', { error: String(error).slice(0, 500) });
  } finally {
    const del = await deleteGuest(page).catch((e) => `err:${e}`);
    rec('cleanup', { delete: del });
    await browser.close();
  }
  const summary = log.filter((r) => r.step.startsWith('scenario')).map((r) => ({
    step: r.step,
    visibleMs: r.created?.visibleMs,
    hitIsButton: r.before?.hitIsButton,
    hit: r.before?.hit,
    firstTapOpened: r.after1?.sheet,
    secondTapOpened: r.after2?.sheet ?? null,
  }));
  console.log('\n=== 요약 ===');
  console.log(JSON.stringify(summary, null, 1));
}
await main();
