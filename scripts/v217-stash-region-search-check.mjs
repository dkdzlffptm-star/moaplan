/**
 * v21.7 실측 (390×844) — 보관함 장소 담기에서 **같은 상호의 다른 지역 장소가 사라지던 문제**.
 *
 *   npm run build && node scripts/v217-stash-region-search-check.mjs          # 로컬 dist (포트 4173)
 *   node scripts/v217-stash-region-search-check.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 *
 * 확인하는 것
 *  1) '나오스시' — 카카오가 주는 **부산 해운대**와 **서울 서대문구** 두 곳이 모두 결과에 나온다.
 *     (예전에는 이름만 같다고 중복을 지워, 먼저 온 부산만 남고 서대문구가 사라졌다.)
 *  2) '서대문구 나오스시'·'서대문 나오스시' — 서대문구 지점이 결과에 나온다.
 *  3) '나오스시집' — 카카오가 0건인 질의도 지역명·꼬리말을 떼어 다시 찾아 서대문구 지점이 나온다.
 *  4) '오사카 라멘' — 카카오 0건일 때 국내 라멘집으로 가로채지 않고 해외 결과로 넘어간다(폴백 보존).
 *  5) 서대문구 행 → 장소 설명(주소·좌표·지도 앱) → `지도 크게 보기` 전체 지도 → `이 장소 담기` → 담김 ✓.
 */
import { chromium } from 'playwright';
import http from 'node:http';
import path from 'node:path';
import { existsSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const DIST = path.join(ROOT, 'dist');
const argBase = process.argv.find((a) => a.startsWith('--base='));
const LIVE = Boolean(argBase);
const BASE = argBase ? argBase.slice('--base='.length).replace(/\/$/, '') : 'http://127.0.0.1:4173';
const PORT = 4173;
const stamp = Date.now().toString().slice(-6);
const NAME = `검색현장${stamp}`;
const HANDLE = `na${stamp}`;
const BOARD = `검색보드${stamp}`;
const SHOT = path.join(ROOT, 'v217_naosushi_search.png');

const results = [];
const consoleErrors = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 400) });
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
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream' });
      res.end(readFileSync(file));
    });
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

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
      if ((await page.getByTestId('home-new-plan').count()) > 0 && (await page.getByRole('dialog').count()) === 0) return { ok: true, mode: 'home' };
      if (/시작하지 못했어요|Too many|rate limit|잠시 뒤/.test(body)) return { ok: false, error: body.slice(0, 200) };
      await page.waitForTimeout(1200);
    }
  }
  return { ok: false, error: (await bodyText(page)).slice(0, 300) };
}

/** 현재 검색 결과 행들 — 이름·저장여부·표시 문구(주소·지역 포함). */
const readRows = async (page) =>
  page.getByTestId('stash-add-result').evaluateAll((els) =>
    els.map((el) => ({
      name: el.getAttribute('data-name') ?? '',
      saved: el.getAttribute('data-saved') ?? '',
      text: (el.textContent ?? '').replace(/\s+/g, ' ').trim(),
    })),
  );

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
    p.on('pageerror', (e) => {
      const text = e.stack ? String(e.stack).split('\n').slice(0, 3).join(' | ') : String(e);
      if (/IntersectionObserver|googleapis|kakao/.test(text)) return;
      consoleErrors.push(text);
    });
    p.on('console', (m) => {
      if (m.type() === 'error' && !/카카오|kakao|google|tile|Failed to load resource|ERR_|IntersectionObserver/.test(m.text())) {
        consoleErrors.push(m.text());
      }
    });
  });
  const page = await ctx.newPage();

  try {
    // ---------- 0. 게스트 로그인 + 보드 ----------
    const signin = await signInGuest(page);
    record('게스트 로그인', signin.ok, signin.error ?? signin.mode);
    if (signin.mode === 'profile') {
      await page.getByTestId('profile-name').fill(NAME);
      await page.getByTestId('profile-handle').fill(HANDLE);
      await page.waitForTimeout(1500);
      await page.getByTestId('profile-save').click();
      await page.waitForTimeout(3500);
      await page.getByTestId('home-new-plan').waitFor({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(1200);
    }

    await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3400);
    if (await page.getByRole('button', { name: /새 보드/ }).count()) {
      await page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 20000 }).catch(() => undefined);
      await page.getByTestId('stash-board-name').fill(BOARD).catch(() => undefined);
      await page.getByTestId('stash-board-create').click({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(2800);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(600);
    }
    record('보관함 진입 · 장소 담기 열기 준비', (await page.getByTestId('stash-add-open').count()) > 0, '');

    await page.getByTestId('stash-add-open').first().click({ timeout: 20000 });
    await page.getByTestId('stash-add-sheet').waitFor({ timeout: 15000 });

    // ---------- 1. '나오스시' — 같은 상호 다른 지역이 둘 다 ----------
    await page.getByTestId('stash-add-search').fill('나오스시');
    await page.waitForTimeout(6000);
    const both = await readRows(page);
    const seoulRow = both.find((row) => row.name.includes('나오스시') && row.text.includes('서대문구'));
    const busanRow = both.find((row) => row.name.includes('나오스시') && row.text.includes('부산'));
    record(
      "'나오스시' — 서대문구·부산 두 지점이 모두 표시",
      Boolean(seoulRow) && Boolean(busanRow),
      `${both.length}건 · ${both.map((r) => r.text.slice(0, 46)).join(' / ')}`,
    );
    await page.screenshot({ path: SHOT }).catch(() => undefined);

    // ---------- 2. '서대문구 나오스시' ----------
    await page.getByTestId('stash-add-search').fill('서대문구 나오스시');
    await page.waitForTimeout(5500);
    const gu = await readRows(page);
    const guHit = gu.find((row) => row.name.includes('나오스시') && row.text.includes('서대문구'));
    record(
      "'서대문구 나오스시' — 서대문구 지점 표시",
      Boolean(guHit) && gu.length >= 1,
      `${gu.length}건 · ${gu.map((r) => r.text.slice(0, 46)).join(' / ')}`,
    );

    // ---------- 3. '서대문 나오스시' ----------
    await page.getByTestId('stash-add-search').fill('서대문 나오스시');
    await page.waitForTimeout(5500);
    const short = await readRows(page);
    record(
      "'서대문 나오스시' — 서대문구 지점 표시",
      short.some((row) => row.name.includes('나오스시') && row.text.includes('서대문구')),
      `${short.length}건 · ${short.map((r) => r.text.slice(0, 46)).join(' / ')}`,
    );

    // ---------- 4. 카카오 0건 질의도 지역명·꼬리말을 떼어 재검색 ----------
    await page.getByTestId('stash-add-search').fill('나오스시집');
    await page.waitForTimeout(6500);
    const relaxed = await readRows(page);
    record(
      "'나오스시집'(카카오 0건) — 꼬리말을 떼어 서대문구 지점 표시",
      relaxed.some((row) => row.name.includes('나오스시') && row.text.includes('서대문구')),
      `${relaxed.length}건 · ${relaxed.map((r) => r.text.slice(0, 46)).join(' / ')}`,
    );

    // ---------- 5. 해외 질의를 국내 결과로 가로채지 않는다 ----------
    // (카카오는 '오사카 라멘'에 0건 — 이때 지역명을 떼고 '라멘'으로 재검색하면 서울 라멘집이 나와
    //  해외 소스 폴백이 막힌다. 국내 지역명일 때만 떼도록 막아 둔 것을 확인한다.)
    await page.getByTestId('stash-add-search').fill('오사카 라멘');
    await page.waitForTimeout(9000);
    const overseas = await readRows(page);
    const overseasHit = overseas.some((row) => /오사카|Osaka|일본|나카스|하카타|Nakasu|도쿄|Tokyo/.test(row.text));
    record(
      "'오사카 라멘' — 국내 라멘집으로 막히지 않고 해외 결과로 넘어감",
      overseasHit,
      `${overseas.length}건 · ${overseas.map((r) => r.text.slice(0, 38)).join(' / ')}`,
    );

    // ---------- 6. 서대문구 행 → 장소 설명 → 지도 크게 보기 → 담기 ----------
    await page.getByTestId('stash-add-search').fill('서대문구 나오스시');
    await page.waitForTimeout(5500);
    let target = page.getByTestId('stash-add-result').filter({ hasText: '서대문구' }).first();
    if (!(await target.count())) target = page.getByTestId('stash-add-result').first();
    const targetName = (await target.getAttribute('data-name')) ?? '';
    await target.getByTestId('stash-add-result-body').click();
    await page.waitForTimeout(1800);
    const sheetOpen = (await page.getByTestId('place-detail-sheet').count()) === 1;
    const detailName = (await page.getByTestId('place-detail-name').innerText().catch(() => '')).trim();
    const fullAddr = (await page.getByTestId('place-detail-full-address').innerText().catch(() => '')).trim();
    const coords = (await page.getByTestId('place-detail-coords').innerText().catch(() => '')).trim();
    const openLinks = await page.getByTestId('place-detail-open-row').locator('a').count();
    record(
      '서대문구 행 → 장소 설명 시트(이름·주소·좌표·지도 앱)',
      sheetOpen && detailName.includes(targetName) && /가재울|서대문/.test(fullAddr) && /[0-9]{2}\.[0-9]/.test(coords) && openLinks >= 3,
      `시트=${sheetOpen} · ${detailName} · ${fullAddr.slice(0, 50)} · ${coords} · 앱 ${openLinks}`,
    );
    await page.screenshot({ path: path.join(ROOT, 'v217_naosushi_detail.png') }).catch(() => undefined);

    await page.getByTestId('place-detail-map-expand').click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2600);
    const fullMap = await page.getByTestId('place-detail-full-map').count();
    const fullMapName = (await page.getByTestId('place-detail-full-map-name').innerText().catch(() => '')).trim();
    record('지도 크게 보기 → 전체 화면 지도(이름·주소)', fullMap === 1 && fullMapName.includes('나오스시'), `지도=${fullMap} · ${fullMapName}`);

    await page.getByTestId('place-detail-full-map-close').click({ timeout: 8000 }).catch(async () => {
      await page.keyboard.press('Escape');
    });
    await page.waitForTimeout(1200);
    record('전체 지도 닫아도 장소 설명 시트 유지', (await page.getByTestId('place-detail-full-map').count()) === 0 && (await page.getByTestId('place-detail-sheet').count()) === 1, '');

    await page.getByTestId('place-detail-save').click();
    await page.waitForTimeout(2600);
    const savedNow = await page.getByTestId('place-detail-saved').count();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(900);
    const countText = (await page.getByTestId('stash-add-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
    record('서대문구 나오스시 담기 → 담김 ✓ · 수량 표시', savedNow === 1 && /1곳/.test(countText), `담김=${savedNow} · ${countText}`);

    await page.getByTestId('stash-add-done').click();
    await page.waitForTimeout(2800);
    const board = await bodyText(page);
    record('보관함 보드에 서대문구 나오스시 표시', board.includes('나오스시') && /서대문|가재울/.test(board), '');
  } finally {
    const file = path.join(ROOT, 'v217-region-search-verification.json');
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(
      file,
      JSON.stringify({ at: new Date().toISOString(), base: BASE, live: LIVE, results, consoleErrors: [...new Set(consoleErrors)].slice(0, 20) }, null, 1),
    );
    const pass = results.filter((r) => r.ok).length;
    const fail = results.filter((r) => !r.ok).length;
    console.log(`\n=== v21.7 보관함 지역 검색 실측 === 통과 ${pass} · 실패 ${fail}`);
    if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
    await browser.close();
    if (server) server.close();
  }
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
