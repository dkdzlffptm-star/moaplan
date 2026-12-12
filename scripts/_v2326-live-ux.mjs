/**
 * v23.26 UX 집중 탐색 — 390×844 **라이브**에서 네 가지 여정을 사람 시선으로 눌러 본다.
 *   ① 첫 진입(시트 없이 홈) → 새 일정(여행 일정 스위치) → AI 10초 코스
 *   ② 장소 검색(상단 모달) → 타임라인 편집 ↔ 기본 보기 → 예산/Day 탭/칩 스크롤
 *   ③ 일정 하단 보관함 → 공동보관함(/stash?to=...) → 일정 복귀
 *   ④ N빵 정산 · 영수증 스캔(무료 한도/팀 패스 안내) · 팀 패스 3,900원 모달 · 도구 › 지난 사진 보기
 *
 *   node scripts/_v2326-live-ux.mjs
 * 산출물: qa-results/v2326/ux/*.png · steps-*.json · summary.json
 * 게스트 1명을 만들고 끝나면 delete_my_account(204) 로 지운다.
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
/* 로컬(127.0.0.1)로 돌릴 때는 dist 프리뷰를 이 스크립트가 띄운다. */
let previewServer = null;
if (/^http:\/\/127\.0\.0\.1/.test(BASE)) {
  const port = Number(new URL(BASE).port || 4173);
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) {
    previewServer = await preview({ root: ROOT, preview: { host: '127.0.0.1', port, strictPort: true }, logLevel: 'warn' });
  }
}
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2326', 'ux');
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

const summary = {};
const consoleLog = [];
let stepNo = 0;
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

async function shot(name, extra = {}) {
  stepNo += 1;
  const id = String(stepNo).padStart(2, '0');
  const file = `${id}-${name}`;
  await wait(200);
  await page.screenshot({ path: path.join(OUT_DIR, `${file}.png`) });
  const text = await page.evaluate(() => (document.querySelector('main') ?? document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 2500));
  writeFileSync(path.join(OUT_DIR, `steps-${id}.json`), JSON.stringify({ name, url: page.url(), text, ...extra }, null, 1));
  console.log(`--- ${id} ${name} (${page.url()})`);
}
const tap = async (testid, timeout = 8000) => {
  const loc = page.getByTestId(testid).first();
  await loc.click({ timeout }).catch(async () => loc.click({ force: true, timeout }));
};
const tokenOf = () =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
const deleteGuest = async (token) => {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
};
/** 작은 터치 영역(≤32px) 덤프 — 화면에 실제로 보이는 것만. */
const smallTargets = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('button, a, [role="button"]')]
      .map((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        if (r.height > 32 && r.width > 32) return null;
        return {
          label: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('data-testid') || '').replace(/\s+/g, ' ').trim().slice(0, 30),
          testid: el.getAttribute('data-testid') ?? undefined,
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      })
      .filter(Boolean)
      .slice(0, 20),
  );

let token = null;
try {
  // ── 진입 ───────────────────────────────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(2600);
  if (!(await page.getByTestId('home-new-plan').count())) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 25000 });
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !(await page.getByTestId('home-new-plan').count())) await wait(900);
  }
  token = await tokenOf();
  await wait(1500);
  summary.entry = {
    homeNewPlan: await page.getByTestId('home-new-plan').count(),
    nicknameSheet: await page.getByTestId('nickname-name').count(),
    bottomNav: await page.locator('nav[aria-label] button').allInnerTexts().catch(() => []),
    small: await smallTargets(),
  };
  await shot('01-home');

  // ── ① 새 일정: 여행 일정 스위치 → 도시 → AI 10초 코스 ─────────────
  await tap('home-new-plan');
  await wait(700);
  await shot('02-newplan-pick');
  await tap('newplan-manual');
  await wait(700);
  const travelSwitch = page.getByRole('switch', { name: '여행 일정' }).first();
  const switchBefore = await travelSwitch.getAttribute('aria-checked').catch(() => null);
  await travelSwitch.click({ timeout: 6000 }).catch(() => undefined);
  await wait(500);
  summary.travelSwitch = { before: switchBefore, after: await travelSwitch.getAttribute('aria-checked').catch(() => null) };
  await shot('03-newplan-form-travel');
  await page.getByTestId('newplan-dest-input').fill('오사카');
  await wait(1400);
  const osaka = page.getByTestId('newplan-dest-suggest-osaka').first();
  const osakaSeen = await osaka.isVisible().catch(() => false);
  if (osakaSeen) await osaka.click({ timeout: 5000 }).catch(() => undefined);
  await wait(900);
  summary.osakaPick = {
    suggested: osakaSeen,
    destination: (await page.getByTestId('newplan-dest-summary').innerText().catch(() => '')).replace(/\s+/g, ' '),
    flightSection: await page.getByTestId('newplan-flight-section').count(),
  };
  await shot('04-newplan-osaka');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(600);
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(700);

  await tap('home-new-plan');
  await wait(700);
  await tap('newplan-ai', 8000);
  await wait(1000);
  const aiInput = page.getByPlaceholder(/오사카|한 줄|예\)/).first();
  await aiInput.fill('부산 1박 2일 먹방 여행').catch(() => undefined);
  await shot('05-ai-prompt');
  summary.ai = {
    limitText: (await page.getByTestId('ai-free-limit').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120),
    paywall: await page.getByTestId('ai-limit-paywall').count(),
  };
  await tap('ai-run', 15000).catch(() => undefined);
  await wait(9000);
  summary.ai.afterRun = {
    rows: await page.getByTestId('ai-item-row').count(),
    apply: await page.getByTestId('ai-apply').count(),
    limitReached: await page.getByTestId('ai-limit-reached').count(),
  };
  await shot('06-ai-result');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(600);
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(600);

  // ── ② 오사카 일정 ──────────────────────────────────────────────
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await wait(1500);
  await page.getByText('오사카', { exact: false }).first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1800);
  if (!/#\/plan\//.test(page.url())) {
    await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(1800);
  }
  summary.plan = { url: page.url() };
  summary.plan.defaultView = {
    deleteButtons: await page.getByTestId('timeline-item-delete').count(),
    dragHandles: await page.locator('.drag-handle').count(),
    budget: (await page.getByTestId('timeline-budget-total').innerText().catch(() => '')).replace(/\s+/g, ' '),
    small: await smallTargets(),
  };
  summary.plan.dayTabBoxes = await page.evaluate(() =>
    [...document.querySelectorAll('[data-day]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { day: el.getAttribute('data-day'), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) };
    }),
  );
  await shot('07-timeline-default');
  await tap('timeline-edit-toggle');
  await wait(600);
  summary.plan.editView = {
    deleteButtons: await page.getByTestId('timeline-item-delete').count(),
    dragHandles: await page.locator('.drag-handle').count(),
  };
  await shot('08-timeline-edit');
  await tap('timeline-edit-toggle');
  await wait(500);

  // 장소 추가 → (처음이면 닉네임 시트) → 검색
  await tap('timeline-add-place');
  await wait(900);
  summary.nickname = { shownOnAddPlace: await page.getByTestId('nickname-name').count() };
  if (summary.nickname.shownOnAddPlace) {
    await shot('09a-nickname-sheet');
    await page.getByTestId('nickname-name').fill('성우');
    await page.getByTestId('nickname-save').click();
    await wait(1600);
    summary.nickname.saved = true;
  }
  const placeSearch = page.getByPlaceholder(/현지 장소/).first();
  await placeSearch.waitFor({ timeout: 15000 }).catch(() => undefined);
  await placeSearch.fill('우메다').catch(() => undefined);
  await wait(3000);
  summary.search = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid^="place-candidate"], [data-testid^="search-"][data-testid$="-result"], li')];
    const first = rows.find((el) => el.getBoundingClientRect().height > 0);
    const r = first?.getBoundingClientRect();
    return { firstResultY: r ? Math.round(r.y) : null };
  });
  await shot('09-place-search');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(800);

  // ── ③ 보관함 → /stash?to= ─────────────────────────────────────
  await tap('timeline-open-stash');
  await wait(2400);
  summary.stash = { url: page.url(), isStash: /#\/stash/.test(page.url()) };
  await shot('10-stash');
  summary.stash.toParam = new URL(page.url().replace('/#/', '/')).hash.includes('to=') || page.url().includes('to=');
  summary.stash.small = await smallTargets();
  // 인앱 뒤로(스크린 헤더) → 일정 복귀
  await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await wait(1600);
  summary.stash.backUrl = page.url();
  summary.stash.backToPlan = /#\/plan\//.test(page.url());
  await shot('11-back-to-plan');

  // ── ④ N빵 · 영수증 · 팀 패스 · 도구 ────────────────────────────
  await tap('plan-subtab-split');
  await wait(1200);
  summary.split = {
    small: await smallTargets(),
    receiptCta: await page.getByTestId('receipt-scan-cta').count(),
  };
  await shot('12-split');
  await tap('receipt-scan-cta', 10000).catch(() => undefined);
  await wait(1200);
  const receiptBody = await page.locator('body').innerText();
  summary.receipt = {
    open: (await page.getByTestId('receipt-free-limit').count()) > 0,
    limitText: (await page.getByTestId('receipt-free-limit').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 80),
    limitMentions: (receiptBody.match(/[^\n]*(3장|한도|팀 패스)[^\n]*/g) ?? []).slice(0, 4),
  };
  await shot('13-receipt-scan');
  await tap('receipt-limit-paywall', 8000).catch(() => undefined);
  await wait(1200);
  const passBody = await page.locator('body').innerText();
  summary.teamPass = {
    price: (passBody.match(/3,900원[^\n]{0,40}/) ?? [''])[0],
    caps: { ai2: /계정당 2회/.test(passBody), receipt3: /일정당 3장/.test(passBody), ten: /10명/.test(passBody), device: /기기/.test(passBody) },
  };
  await shot('14-team-pass');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(700);
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(700);
  if (!(await page.getByTestId('plan-tools').count())) {
    await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await wait(1500);
    await page.getByText('오사카', { exact: false }).first().click({ timeout: 8000 }).catch(() => undefined);
    await wait(1800);
  }
  await tap('plan-tools');
  await wait(900);
  summary.tools = { photoArchiveRow: await page.getByTestId('more-photo-archive').count() };
  await shot('15-tools');
} catch (error) {
  summary.error = String(error?.message ?? error).slice(0, 400);
  await page.screenshot({ path: path.join(OUT_DIR, `99-error-${Date.now()}.png`) }).catch(() => undefined);
  console.error(error);
} finally {
  writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify({ summary, consoleErrors: consoleLog.slice(0, 40) }, null, 1));
  console.log(JSON.stringify({ summary, consoleErrors: consoleLog.length }, null, 1));
  console.log('delete guest:', await deleteGuest(token));
  await browser.close();
  if (previewServer) await previewServer.close().catch(() => undefined);
}
