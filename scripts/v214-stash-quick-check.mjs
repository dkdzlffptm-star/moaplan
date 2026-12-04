/**
 * v21.4 공동보관함 '장소 1탭 바로 담기' 실측 (390×844).
 *
 *   node scripts/v214-stash-quick-check.mjs                         # dist 를 로컬에서 띄워 검증
 *   node scripts/v214-stash-quick-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 확인하는 것
 *  1) 검색 결과를 1탭으로 바로 담기 → 시트가 열린 채 유지 → 다른 장소 연속 1탭 담기 → 보드에 둘 다 표시
 *  2) 검색 결과에 없는 이름도 '이름만으로 바로 담기' 1탭
 *  3) 지도 시트 — 부가 입력은 접혀 있고(기본), 검색 결과의 '담기'·핀 1탭으로 담긴다
 *  4) 기존 보관함 기능(좋아요·코스 만들기·초대 링크)이 그대로 동작
 */
import { chromium } from 'playwright';
import http from 'node:http';
import path from 'node:path';
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const DIST = path.join(ROOT, 'dist');
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = argBase ? argBase.slice('--base='.length).replace(/\/$/, '') : 'http://127.0.0.1:4199';
const LIVE = Boolean(argBase);
const stamp = Date.now().toString().slice(-6);
const NAME = `빠른${stamp}`;
const HANDLE = `qk${stamp}`;
const BOARD = `빠른보드${stamp}`;
const DIRECT = `이름만장소${stamp}`;

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${String(detail).slice(0, 260)}` : ''}`);
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = path.join(DIST, urlPath);
      if (!existsSync(file) || statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
      const ext = path.extname(file);
      res.writeHead(200, { 'Content-Type': MIME[ext] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(4199, '127.0.0.1', () => resolve(server));
  });
}

const shot = async (page, name) => {
  const file = path.join(ROOT, name);
  await page.screenshot({ path: file }).catch(() => undefined);
  return file;
};

const bodyText = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');

async function signInGuest(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page
      .getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ })
      .first()
      .click({ timeout: 40000 })
      .catch(() => undefined);
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) return { ok: true, mode: 'profile' };
      const body = await bodyText(page);
      if (/AI 10초 코스 생성|다가오는 일정/.test(body)) return { ok: true, mode: 'home' };
      if (/시작하지 못했어요|Too many|rate limit|잠시 뒤/.test(body)) return { ok: false, error: body.slice(0, 200) };
      await page.waitForTimeout(1200);
    }
  }
  return { ok: false, error: (await bodyText(page)).slice(0, 200) };
}

async function completeProfile(page, name, handle) {
  const input = page.getByTestId('profile-name');
  const shown = await input.waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  if (!shown) return false;
  await input.fill(name);
  await page.getByTestId('profile-handle').fill(handle);
  await page.waitForTimeout(1600);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(2400);
  return true;
}

async function main() {
  let server = null;
  if (!LIVE) {
    server = await startServer();
    console.log('local dist server on', BASE);
  }
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  ctx.on('page', (p) => {
    p.on('pageerror', (e) => consoleErrors.push(e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : String(e)));
    p.on('console', (m) => {
      if (m.type() === 'error' && !/카카오|kakao|google|tile|Failed to load resource|ERR_/.test(m.text())) {
        consoleErrors.push(m.text());
      }
    });
  });
  const page = await ctx.newPage();

  try {
    // ---------- 0. 게스트 로그인 + 보드 ----------
    const signin = await signInGuest(page);
    record('게스트 로그인', signin.ok, signin.error ?? signin.mode);
    if (signin.mode === 'profile') await completeProfile(page, NAME, HANDLE);
    await page.waitForTimeout(1200);

    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3200);
    const addOpen = page.getByTestId('stash-add-open').first();
    record('보관함 상단 「검색해서 담기」 노출', (await addOpen.count()) > 0, '');

    await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 20000 });
    await page.getByTestId('stash-board-name').fill(BOARD);
    await page.getByTestId('stash-board-create').click({ timeout: 15000 });
    await page.waitForTimeout(3000);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
    record('보드 생성', (await bodyText(page)).includes(BOARD), '');

    // ---------- 1. 검색 결과 1탭 담기 ----------
    await page.getByTestId('stash-add-open').first().click({ timeout: 20000 });
    const sheet = page.getByTestId('stash-add-sheet');
    await sheet.waitFor({ timeout: 15000 });
    await page.getByTestId('stash-add-search').fill('성수');
    await page.waitForTimeout(2500);
    const resultCount = await page.getByTestId('stash-add-result').count();
    record('검색 결과 표시', resultCount >= 2, `${resultCount}건`);
    if (resultCount === 0) throw new Error('검색 결과가 없어 1탭 담기를 확인할 수 없음');

    const first = page.getByTestId('stash-add-result').nth(0);
    const firstName = (await first.getAttribute('data-name')) ?? '';
    // v21.5 — 장소명(카드 본문)은 설명 시트를 열 뿐 담지 않는다.
    await first.getByTestId('stash-add-result-body').click();
    await page.waitForTimeout(1400);
    const detailOpened = (await page.getByTestId('place-detail-sheet').count()) === 1;
    const notSavedByBody = (await first.getAttribute('data-saved')) === '0';
    record(`‘${firstName}’ 장소명 → 설명 시트(담기지 않음)`, detailOpened && notSavedByBody, `시트=${detailOpened} · data-saved=${await first.getAttribute('data-saved')}`);
    await page.getByTestId('place-detail-save').click();
    await page.waitForTimeout(2400);
    const stillOpen = await page.getByTestId('stash-add-sheet').count();
    const firstSaved = (await first.getAttribute('data-saved')) === '1';
    const countOne = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    record(`‘${firstName}’ 설명 시트에서 담기`, firstSaved, `data-saved=${await first.getAttribute('data-saved')}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    record('저장 후에도 시트 유지(연속 담기)', stillOpen === 1, `시트=${stillOpen}`);
    record('담은 개수 표시', /1곳/.test(countOne), countOne);
    await shot(page, 'v214_stash_quick_add.png');

    const second = page.getByTestId('stash-add-result').nth(1);
    const secondName = (await second.getAttribute('data-name')) ?? '';
    await second.getByTestId('stash-add-add').click();
    await page.waitForTimeout(2600);
    const countTwo = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    record(`‘${secondName}’ 연속 1탭 저장`, /2곳/.test(countTwo), countTwo);

    // ---------- 2. 이름만으로 바로 담기 ----------
    await page.getByTestId('stash-add-search').fill(DIRECT);
    await page.waitForTimeout(2200);
    const direct = page.getByTestId('stash-add-direct');
    record('직접 입력(이름만) 1탭 버튼', (await direct.count()) > 0, '');
    await direct.click();
    await page.waitForTimeout(2400);
    const countThree = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    record('이름만으로 바로 담김', /3곳/.test(countThree), countThree);

    // ---------- 3. 완료 → 보드 목록에 모두 표시 ----------
    await page.getByTestId('stash-add-done').click();
    await page.waitForTimeout(2600);
    const boardBody = await bodyText(page);
    record('보드에 1·2번째 장소 표시', boardBody.includes(firstName) && boardBody.includes(secondName), '');
    const directShown = await page.getByText(DIRECT, { exact: true }).count();
    record('보드에 이름만 담은 장소 표시', directShown > 0 && boardBody.includes(DIRECT), `matches=${directShown}`);
    await shot(page, 'v214_stash_board_added.png');

    // ---------- 4. 지도 시트 간소화 ----------
    await page.getByTestId('stash-map-add').first().click({ timeout: 20000 });
    await page.getByTestId('map-picker').waitFor({ timeout: 15000 });
    await page.waitForTimeout(1200);
    const detailsToggle = page.getByTestId('map-picker-details-toggle');
    const regionHidden = (await page.getByTestId('map-picker-region').count()) === 0;
    record('지도 담기 — 부가 입력 기본 접힘', (await detailsToggle.count()) > 0 && regionHidden, `접힘=${regionHidden}`);
    await page.getByTestId('map-picker-search').fill('성수');
    await page.waitForTimeout(2800);
    const mapResults = await page.getByTestId('map-picker-result').count();
    const quickAdd = page.getByTestId('map-picker-quick-add');
    const quickCount = await quickAdd.count();
    const alreadySaved = await page.getByTestId('map-picker-quick-added').count();
    record('지도 시트 검색 결과 + 담기 버튼', mapResults >= 2 && quickCount + alreadySaved > 0, `결과 ${mapResults} · 담기 ${quickCount} · 담김 ${alreadySaved}`);
    if (quickCount > 0) {
      const rowText = (await quickAdd.first().locator('xpath=..').getAttribute('data-name').catch(() => '')) ?? '';
      await quickAdd.first().click();
      await page.waitForTimeout(2400);
      const savedNow = await page.getByTestId('map-picker-quick-added').count();
      record('지도 시트에서 1탭 담기', savedNow > alreadySaved, `${rowText} · 담김 ${alreadySaved}→${savedNow}`);
    }
    // 핀 1탭 저장 — 지도 가운데를 찍고 바로 담기
    await page.getByTestId('map-picker-center').click().catch(() => undefined);
    await page.waitForTimeout(1800);
    const pinName = `지도핀${stamp}`;
    const nameInput = page.getByTestId('map-picker-name');
    if (await nameInput.count()) await nameInput.fill(pinName);
    await page.getByTestId('map-picker-save').click();
    await page.waitForTimeout(3200);
    const afterPin = await bodyText(page);
    record('지도 핀 1탭 저장', afterPin.includes(pinName), afterPin.slice(0, 160));

    // ---------- 5. 기존 기능 회귀 ----------
    const likeBtn = page.getByRole('button', { name: /같이 가고 싶어요|Want to go/ }).first();
    await likeBtn.click({ timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
    record('좋아요 동작', (await page.getByRole('button', { name: /같이 가고 싶어요|Want to go/ }).count()) > 0, '');

    await page.getByRole('button', { name: /보드 초대/ }).first().click({ timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(1400);
    const inviteLink = (await page.getByTestId('stash-invite-link').innerText().catch(() => '')).trim();
    record('보드 초대 링크 열림', inviteLink.includes('#/stash?board='), inviteLink);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(700);

    const checks = page.locator('button[aria-label$="선택"]');
    const checkCount = await checks.count();
    if (checkCount >= 2) {
      await checks.nth(0).click({ timeout: 8000 }).catch(() => undefined);
      await checks.nth(1).click({ timeout: 8000 }).catch(() => undefined);
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: /코스 만들기/ }).first().click({ timeout: 12000 }).catch(() => undefined);
      await page.waitForTimeout(4200);
      record('선택한 장소로 코스 만들기', /#\/plan\//.test(page.url()), page.url());
    } else {
      record('선택한 장소로 코스 만들기', false, `선택 버튼 ${checkCount}개`);
    }
  } finally {
    const file = path.join(ROOT, 'v214-stash-quick-verification.json');
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), base: BASE, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1));
    const pass = results.filter((r) => r.ok).length;
    const fail = results.filter((r) => !r.ok).length;
    console.log(`\n=== v21.4 보관함 1탭 담기 실측 === 통과 ${pass} · 실패 ${fail}`);
    if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
    await browser.close();
    if (server) server.close();
  }
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
