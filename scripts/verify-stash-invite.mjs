/**
 * 공동보관함 초대 A→B 전 과정 실측.
 *
 *   node scripts/verify-stash-invite.mjs             # dist 를 로컬에서 띄워 검증
 *   node scripts/verify-stash-invite.mjs --base https://dkdzlffptm-star.github.io/moaplan/
 *
 * A(게스트) 보드 생성 → 초대 링크 → B(비로그인) 링크 열기 → 둘러보기 로그인 → 초대 수락
 * → B가 장소 담기 → A 화면에 B의 장소·이름이 반영되는지까지 확인한다.
 */
import { chromium } from 'playwright';
import http from 'node:http';
import path from 'node:path';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const DIST = path.join(ROOT, 'dist');
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = argBase ? argBase.slice('--base='.length).replace(/\/$/, '') : 'http://127.0.0.1:4199';
const LIVE = Boolean(argBase);
const stamp = Date.now().toString().slice(-6);
const NAME_A = `초대A${stamp}`;
const NAME_B = `초대B${stamp}`;
const HANDLE_A = `ia${stamp}`;
const HANDLE_B = `ib${stamp}`;
const BOARD = `초대보드${stamp}`;
const PLACE = `성수동카페${stamp}`;

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${String(detail).slice(0, 240)}` : ''}`);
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
  const file = path.join(ROOT, `stashinv_${name}.png`);
  await page.screenshot({ path: file }).catch(() => undefined);
  return file;
};

const bodyText = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');

async function signInGuest(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  // 앱 번들이 늦게 뜨면 첫 클릭이 무시될 수 있어, 홈/프로필 모달이 보일 때까지 최대 3번까지 눌러 본다.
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
      if ((await page.getByTestId('home-new-plan').count()) > 0 && (await page.getByRole('dialog').count()) === 0) return { ok: true, mode: 'home' };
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
  await page.waitForTimeout(3500);
  await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1000);
  return true;
}

async function main() {
  let server = null;
  if (!LIVE) {
    server = await startServer();
    console.log('local dist server on', BASE);
  }
  const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const mk = async (label) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
    });
    ctx.on('page', (p) => {
      p.on('pageerror', (e) => consoleErrors.push(`[${label}] ${String(e)}`));
      p.on('console', (m) => {
        if (m.type() === 'error' && !/카카오|kakao|google|tile|Failed to load resource/.test(m.text())) consoleErrors.push(`[${label}] ${m.text()}`);
      });
    });
    return ctx.newPage();
  };

  try {
    // ---------- A: 보드 만들기 + 초대 링크 ----------
    const A = await mk('A');
    const signinA = await signInGuest(A);
    record('A 게스트 로그인', signinA.ok, signinA.error ?? signinA.mode);
    if (signinA.mode === 'profile') await completeProfile(A, NAME_A, HANDLE_A);
    await A.waitForTimeout(1200);
    await A.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await A.waitForTimeout(3000);
    await shot(A, '01_a_stash');

    await A.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 20000 });
    await A.getByTestId('stash-board-name').fill(BOARD);
    await A.getByTestId('stash-board-create').click();
    await A.waitForTimeout(3200);
    await shot(A, '02_a_invite_sheet');

    const inviteLink = (await A.getByTestId('stash-invite-link').innerText({ timeout: 15000 }).catch(() => '')).trim();
    record('A 보드 생성 후 초대 시트 자동 표시', Boolean(inviteLink), inviteLink);
    const linkOk = inviteLink.includes('#/stash?board=') && inviteLink.includes(LIVE ? '/moaplan/' : BASE.replace(/^https?:\/\/[^/]+/, ''));
    record('초대 링크가 하위경로+해시 라우팅 형식', linkOk, inviteLink);

    // 링크 복사 버튼도 실제로 눌러 본다
    await A.getByTestId('stash-invite-copy').click();
    await A.waitForTimeout(900);
    record('링크 복사 버튼 반응', /복사/.test(await bodyText(A)), (await bodyText(A)).slice(-80));
    await A.keyboard.press('Escape');
    await A.waitForTimeout(500);

    // ---------- B: 비로그인 상태로 링크 열기 ----------
    const B = await mk('B');
    const resp = await B.goto(inviteLink, { waitUntil: 'domcontentloaded' });
    await B.waitForTimeout(2600);
    await shot(B, '03_b_link_open');
    const bBody = await bodyText(B);
    record('B 초대 링크 HTTP 200', resp?.status() === 200, `HTTP ${resp?.status()}`);
    record('B 링크 열면 로그인 화면', /로그인 없이 둘러보기/.test(bBody), bBody.slice(0, 120));

    await B.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 });
    await B.waitForTimeout(2500);
    const profiled = await completeProfile(B, NAME_B, HANDLE_B);
    record('B 둘러보기 로그인 + 프로필', profiled, '');
    await B.waitForTimeout(2500);
    await shot(B, '04_b_after_login');
    record(
      'B 로그인 후 초대 화면으로 복귀',
      /초대받았어요|초대 수락/.test(await bodyText(B)),
      `${B.url()} · ${(await bodyText(B)).slice(0, 160)}`,
    );

    const sheetShown = await B.getByTestId('stash-invite-sheet').waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
    record('B 초대 미리보기 시트', sheetShown, await B.getByTestId('stash-invite-board-name').innerText().catch(() => ''));

    await B.getByTestId('stash-invite-accept').click();
    await B.waitForTimeout(3500);
    await shot(B, '05_b_joined');
    const joinedBody = await bodyText(B);
    record('B 초대 수락 → 보드 열림', joinedBody.includes(BOARD), `${B.url()} · ${joinedBody.slice(0, 160)}`);
    record('B 화면 보드 이름 표시', (await B.getByTestId('stash-active-board').innerText().catch(() => '')) === BOARD, '');

    // ---------- B: 보드에 장소 담기 (v21.4 — 검색해서 1탭) ----------
    await B.getByTestId('stash-add-open').first().click({ timeout: 20000 });
    await B.getByTestId('stash-add-search').fill(PLACE);
    await B.getByTestId('stash-add-direct').click({ timeout: 15000 });
    await B.waitForTimeout(3000);
    record('B 1탭 담기 — 시트 유지', (await B.getByTestId('stash-add-sheet').count()) === 1, '');
    await B.getByTestId('stash-add-done').click({ timeout: 10000 });
    await B.waitForTimeout(2800);
    await shot(B, '06_b_place_added');
    record('B 보드에 장소 저장', (await bodyText(B)).includes(PLACE), (await bodyText(B)).slice(0, 200));

    // 예전 '직접 입력' 폼(지역·메모까지)도 그대로 동작해야 한다.
    const detailPlace = `${PLACE}상세`;
    await B.getByTestId('stash-add-open').first().click({ timeout: 20000 });
    await B.getByTestId('stash-add-details-toggle').click({ timeout: 12000 });
    await B.getByLabel('장소명 또는 링크').fill(detailPlace);
    await B.getByLabel('지역').fill('성수동');
    await B.getByLabel('메모').fill('B가 담은 곳');
    await B.getByRole('button', { name: /보관함에 저장하기/ }).click({ timeout: 12000 });
    await B.waitForTimeout(3200);
    record('B 상세 입력(지역·메모) 저장', (await bodyText(B)).includes(detailPlace), (await bodyText(B)).slice(-160));

    // ---------- A: 새로고침 후 B의 장소·이름 확인 ----------
    await A.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await A.waitForTimeout(3200);
    await shot(A, '07_a_sees_b');
    const aBody = await bodyText(A);
    record('A 화면에 B가 담은 장소', aBody.includes(PLACE), aBody.slice(0, 200));
    record('A 보드 멤버에 B 이름', aBody.includes(NAME_B), await A.getByTestId('stash-board-members').innerText().catch(() => ''));

    // ---------- B: 잘못된 초대 링크 (로그인 후 안내) ----------
    const B2 = await mk('B2');
    await B2.goto(`${BASE}/#/stash?board=does-not-exist-${stamp}`, { waitUntil: 'domcontentloaded' });
    await B2.waitForTimeout(2600);
    if (/로그인 없이 둘러보기/.test(await bodyText(B2))) {
      await signInGuest(B2);
      await completeProfile(B2, `오류B${stamp}`, `eb${stamp}`);
      await B2.waitForTimeout(2500);
    }
    await shot(B2, '08_b_bad_link');
    record('잘못된 초대 링크 안내', /찾을 수 없어요/.test(await bodyText(B2)), (await bodyText(B2)).slice(0, 160));

    // ---------- A: 초대 링크 재사용(이미 멤버) ----------
    const B3 = await mk('B3');
    await B3.goto(inviteLink, { waitUntil: 'domcontentloaded' });
    await B3.waitForTimeout(2600);
    record('비로그인 상태 재방문도 로그인 화면', /로그인 없이 둘러보기/.test(await bodyText(B3)), '');
  } finally {
    const file = path.join(ROOT, 'stash-invite-verification.json');
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), base: BASE, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1));
    const pass = results.filter((r) => r.ok).length;
    const fail = results.filter((r) => !r.ok).length;
    console.log(`\n=== 공동보관함 초대 실측 === 통과 ${pass} · 실패 ${fail}`);
    if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
    await browser.close();
    if (server) server.close();
  }
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
