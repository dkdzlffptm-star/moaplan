/**
 * GitHub Pages 서브패스 배포 검증.
 *
 * 실제 GitHub Pages 동작을 흉내 내는 정적 서버를 띄운다.
 *  - GITHUB_PAGES=1 로 만든 dist/ 를 /moaplan/ 아래에서 서비스
 *  - 없는 경로는 404.html(빌드된 index.html 복사본)을 404 상태로 반환
 * 그 위에서 Playwright 로 첫 화면·딥링크 새로고침·법적 문서 페이지를 확인하고
 * 콘솔 에러와 실패한 요청을 모은다.
 *
 * 실행: npm run build:pages && npm run verify:pages
 */
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const PREFIX = '/moaplan';
const PORT = Number(process.env.PORT ?? 4180);
const BASE = `http://127.0.0.1:${PORT}${PREFIX}`;
const SHOT_DIR = process.env.SHOT_DIR ?? ROOT;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

async function resolveFile(urlPath) {
  const rel = path.posix.normalize(decodeURIComponent(urlPath)).replace(/^\/+/, '');
  const target = path.join(DIST, rel);
  if (!target.startsWith(DIST)) return null;
  try {
    const info = await stat(target);
    if (info.isDirectory()) return path.join(target, 'index.html');
    return target;
  } catch {
    return null;
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1');
  if (!url.pathname.startsWith(PREFIX)) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
    return;
  }
  const inner = url.pathname.slice(PREFIX.length) || '/';
  const file = await resolveFile(inner === '/' ? '/index.html' : inner);
  if (file) {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' });
    res.end(body);
    return;
  }
  // GitHub Pages 와 동일하게 404.html 을 돌려준다.
  const fallback = await readFile(path.join(DIST, '404.html'));
  res.writeHead(404, { 'content-type': MIME['.html'] });
  res.end(fallback);
});

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

const results = [];
let consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const failedAssetRequests = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
/**
 * 구글·카카오 지도 키를 넣은 빌드에서도 이 검사는 기본 지도(OSM) 기준으로 본다.
 * (로컬 4180 은 구글 키의 리퍼러 허용 목록에 없어 RefererNotAllowedMapError 가 나고,
 *  카카오 키도 등록 도메인이 아니라 빈 타일이 된다 → 기본 지도를 명시적으로 선택)
 */
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.map.choice.v1', 'basic');
  } catch {
    /* 무시 */
  }
});
/** v23.16: 첫 사용 가이드(투어) 오버레이가 버튼 클릭을 가로채 검사가 멈추던 문제 — 이미 쓰던 사용자로 실행한다. */
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    // v23.25: 협업 첫 동작의 닉네임 한 칸 시트는 v2325 검사에서 본다.
    localStorage.setItem('moaplan.profile.skip', '1');
    // v23.49: 게스트 저장·백업 1회 안내가 공유 시트를 가로채지 않도록 '이미 본' 게스트로 실행한다(v2349 검사가 그 안내를 본다).
    localStorage.setItem('moaplan.guestSaveNudge.v1', 'done');
  } catch {
    /* 무시 */
  }
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() !== 'error') return;
  /* v23.98 — 무료 날씨 API(Open-Meteo) 일일 한도 429 는 외부 요인이라 콘솔 에러에서 제외한다(앱 결함 아님). */
  const loc = typeof msg.location === 'function' ? msg.location()?.url ?? '' : '';
  if (/api\.open-meteo\.com/.test(loc)) return;
  consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('requestfailed', (req) => failedRequests.push(`${req.method()} ${req.url()} — ${req.failure()?.errorText ?? ''}`));
page.on('response', (res) => {
  if (res.status() < 400) return;
  /* v23.98 — 무료 날씨 API(Open-Meteo) 일일 한도 429 는 외부 요인이라 실패 자산으로 세지 않는다. */
  if (res.status() === 429 && /api\.open-meteo\.com/.test(res.url())) return;
  const type = res.request().resourceType();
  const entry = `HTTP ${res.status()} ${res.url()}`;
  if (type === 'document') failedRequests.push(entry);
  else failedAssetRequests.push(entry);
});

const short = (text) => text.slice(0, 70).replace(/\n/g, ' ');

// 해시만 바뀌는 이동이면 브라우저가 문서를 다시 받지 않아 response 가 null 이다.
// 그때는 새로고침해서 실제 문서 응답(HTTP 상태)까지 확인한다.
async function visit(url) {
  let res = await page.goto(url, { waitUntil: 'networkidle' });
  if (!res) res = await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(450);
  return res;
}

try {
  // 1) 서브패스 루트 첫 화면
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  let bodyText = await page.locator('body').innerText();
  record('서브패스 루트(/moaplan/) 렌더링', bodyText.includes('모아플랜'), short(bodyText));
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_01_root.png') });

  // 2) 둘러보기 → 홈
  const browse = page.getByText('로그인 없이 둘러보기', { exact: false }).first();
  if (await browse.isVisible().catch(() => false)) {
    await browse.click();
    await page.waitForTimeout(700);
  }
  const homeText = await page.locator('body').innerText();
  record('홈 화면 진입', /성수동 토요일|오사카 2박 3일|제주 1박 2일/.test(homeText), short(homeText));
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_02_home.png') });

  // 3) 일정 카드 → 해시 딥링크
  const card = page.getByText('성수동 토요일 데이트 코스', { exact: false }).first();
  let planHashUrl = '';
  if (await card.isVisible().catch(() => false)) {
    await card.click();
    await page.waitForTimeout(700);
    planHashUrl = page.url();
    record('일정 상세 이동 URL', planHashUrl.includes(`${PREFIX}/#/plan/`), planHashUrl);
    const planText = await page.locator('body').innerText();
    record('일정 상세 렌더링', planText.includes('성수동'), short(planText));
    await page.screenshot({ path: path.join(SHOT_DIR, 'pages_03_plan.png') });
  }

  // 4) 딥링크 새로고침 (해시 → 항상 200)
  if (planHashUrl) {
    consoleErrors = [];
    const res = await visit(planHashUrl);
    const reloaded = await page.locator('body').innerText();
    record('딥링크 새로고침(해시)', Boolean(res && res.status() === 200) && reloaded.includes('성수동'), `HTTP ${res?.status()} · ${short(reloaded)}`);
    record('딥링크 새로고침 콘솔 에러 없음', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 120));
  }

  // 5) 공개 문서·공유 뷰 딥링크
  const deepLinks = [
    ['개인정보처리방침', '/#/privacy', /개인정보처리방침/],
    ['이용약관', '/#/terms', /이용약관/],
    ['계정 삭제 안내', '/#/account-deletion', /계정 및 데이터 삭제|계정 삭제/],
    ['공유 웹 뷰', '/#/s/osaka-2n3d', /오사카/],
    ['공동 보관함', '/#/stash', /보관함|던져/],
    ['코스 퍼가기', '/#/explore', /퍼가기|코스/],
  ];
  for (const [label, suffix, expect] of deepLinks) {
    consoleErrors = [];
    const res = await visit(`${BASE}${suffix}`);
    const text = await page.locator('body').innerText();
    record(`${label} 딥링크(${suffix})`, Boolean(res && res.status() === 200) && expect.test(text), `HTTP ${res?.status()} · ${short(text)}`);
    if (suffix === '/#/privacy') await page.screenshot({ path: path.join(SHOT_DIR, 'pages_04_privacy.png') });
    if (suffix === '/#/s/osaka-2n3d') await page.screenshot({ path: path.join(SHOT_DIR, 'pages_05_share.png') });
  }

  // 6) 이번 업그레이드 기능: 실제 지도 / 지도에서 장소 추가 / 공유·약속 라이브 / 투표 / 퍼가기 필터 / 보관함 지도
  const planUrl = `${BASE}/#/plan/plan_seongsu`;
  await visit(planUrl);
  await page.waitForTimeout(500);
  const planBody = () => page.locator('body').innerText();
  const waitTiles = async () => {
    await page
      .locator('[data-map-tiles="ok"]')
      .first()
      .waitFor({ timeout: 15000 })
      .catch(() => undefined);
    return page.locator('[data-map-tiles]').first().getAttribute('data-map-tiles').catch(() => null);
  };

  // 6-1) 실제 도로 지도 렌더링
  const tiles = await waitTiles();
  const mapBox = await page.locator('.leaflet-container').first().boundingBox();
  const pinCount = await page.locator('.mp-pin').count();
  const routeLines = await page.locator('.leaflet-overlay-pane path').count();
  record(
    '실제 지도 렌더링(타일·핀·동선)',
    Boolean(mapBox && mapBox.width > 200) && tiles === 'ok' && pinCount >= 5 && routeLines >= 1,
    `tiles=${tiles} · pins=${pinCount} · route=${routeLines} · ${Math.round(mapBox?.width ?? 0)}x${Math.round(mapBox?.height ?? 0)}`,
  );
  await page.locator('.leaflet-container').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_06_map.png') });

  // 6-1b) 타일을 못 불러와도 폴백 배경 위에 핀·동선이 보이는지 (오프라인 대비)
  const offlineContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  // v8.1: 소스 체인(OSM → OSM France → Esri)을 모두 막아 폴백을 확인한다.
  await offlineContext.addInitScript(() => {
    try {
      localStorage.setItem('moaplan.map.choice.v1', 'basic');
    } catch {
      /* 무시 */
    }
  });
  await offlineContext.route('**://*.tile.openstreetmap.org/**', (route) => route.abort());
  await offlineContext.route('**://*.tile.openstreetmap.fr/**', (route) => route.abort());
  await offlineContext.route('**://server.arcgisonline.com/**', (route) => route.abort());
  const offlinePage = await offlineContext.newPage();
  await offlinePage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await offlinePage.getByText('로그인 없이 둘러보기', { exact: false }).first().click();
  await offlinePage.waitForTimeout(700);
  await offlinePage.goto(`${BASE}/#/plan/plan_seongsu`, { waitUntil: 'networkidle' });
  await offlinePage.waitForTimeout(1500);
  const offlineTiles = await offlinePage.locator('[data-map-tiles]').first().getAttribute('data-map-tiles').catch(() => null);
  const offlinePins = await offlinePage.locator('.mp-pin').count();
  record('타일 실패 시 폴백 지도(핀 유지)', offlineTiles === 'error' && offlinePins >= 5, `tiles=${offlineTiles} · pins=${offlinePins}`);
  await offlinePage.locator('.leaflet-container').first().scrollIntoViewIfNeeded();
  await offlinePage.waitForTimeout(500);
  await offlinePage.screenshot({ path: path.join(SHOT_DIR, 'pages_06b_map_fallback.png') });
  await offlineContext.close();

  // 6-2) 지도에서 장소 추가 (검색 → 선택 → 저장)
  await page.getByTestId('map-add-place').first().click();
  await page.getByTestId('map-picker').waitFor({ timeout: 5000 });
  await page.getByTestId('map-picker-search').fill('경복궁');
  await page.waitForTimeout(400);
  const searchResultCount = await page.getByTestId('map-picker-result').count();
  await page.getByTestId('map-picker-result').first().click();
  const pickedName = await page.getByTestId('map-picker-name').inputValue();
  record('지도 장소 검색·선택', searchResultCount > 0 && pickedName.includes('경복궁'), `${searchResultCount}건 · ${pickedName}`);
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_07_map_picker.png') });
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(1000);
  const addedText = await planBody();
  record('지도에서 일정 장소 추가', addedText.includes('경복궁'), short(addedText.slice(addedText.indexOf('경복궁') - 40, addedText.indexOf('경복궁') + 40)));

  // 6-3) 공유 시트 — v9.5: 이름 수동 입력 없이 닉네임·@아이디 초대 / 링크 공유만
  await page.getByRole('button', { name: '공유', exact: true }).first().click();
  await page.getByTestId('share-link-panel').waitFor({ timeout: 5000 });
  const manualNameGone = (await page.getByTestId('share-guest-name').count()) === 0;
  const handleInviteShown = await page.getByTestId('invite-search').isVisible().catch(() => false);
  const shareLinkText = (await page.getByTestId('share-link-text').innerText().catch(() => '')).trim();
  record(
    '공유 시트 · 이름 수동 입력 제거(닉네임·@아이디 초대만)',
    manualNameGone && handleInviteShown,
    `이름 입력칸 ${manualNameGone ? '없음' : '있음'} · 닉네임 검색 ${handleInviteShown}`,
  );
  record(
    '공유 시트 · 링크 공유(공유 시트 버튼 + 링크 복사)',
    /#\/s\//.test(shareLinkText) && (await page.getByTestId('share-native').count()) === 1,
    short(shareLinkText),
  );
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_08_share.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const liveText = await page.getByTestId('live-guests').innerText().catch(() => '');
  record('약속 라이브 표시 유지', liveText.trim().length > 0, short(liveText));

  // 주최자가 자기 공유 링크를 열면 미리보기 + '일정 열기' (참여 폼은 초대받은 지인에게만)
  // 실제 지인 참여 흐름은 실서버 E2E(verify:share 2-컨텍스트 40/40)에서 검증한다.
  await visit(`${BASE}/#/s/seongsu-saturday`);
  const ownerOpen = await page.getByRole('button', { name: /편집하기/ }).innerText().catch(() => '');
  record('주최자 공유 링크 · 참여 폼 대신 일정 편집/열기', /편집|열기/.test(ownerOpen), short(ownerOpen));
  await page.getByRole('button', { name: /편집하기/ }).click();
  await page.waitForTimeout(900);
  const liveAfterJoin = await page.getByTestId('live-guests').innerText().catch(() => '');
  record('공유 링크에서 돌아오면 약속 라이브 유지', liveAfterJoin.trim().length > 0, short(liveAfterJoin));

  // 6-4) 투표: 다시 투표해도 1인 1표 유지
  const firstPoll = page.getByTestId('poll-card').first();
  await firstPoll.scrollIntoViewIfNeeded();
  const pollBefore = await firstPoll.innerText();
  // 이미 투표한 상태면 '다시 투표하기', 아직 안 했으면 그대로 선택 — 두 상태 모두에서 1인 1표를 본다(v23.16).
  const revote = firstPoll.getByTestId('poll-revote');
  /* 이미 낸 표가 있으면 다시 투표해도 총 표가 그대로여야 하고, 처음이면 +1 되어야 한다.
     (시드 투표의 표는 다른 일행 것이라 첫 투표에서 1표가 늘어나는 것이 정상이다.) */
  const hadVote = (await revote.count()) > 0;
  const totalBefore = Number(pollBefore.match(/총 (\d+)표/)?.[1] ?? -1);
  if (hadVote) await revote.click();
  else await firstPoll.getByTestId('poll-open').first().click().catch(() => undefined);
  await firstPoll.getByRole('button', { name: '대림창고 옆 숨은 LP 카페 선택' }).click();
  await firstPoll.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(700);
  const pollAfter = await firstPoll.innerText();
  const totalAfter = Number(pollAfter.match(/총 (\d+)표/)?.[1] ?? -2);
  record(
    '투표 1인 1표(처음엔 +1 · 다시 투표는 그대로)',
    totalAfter === totalBefore + (hadVote ? 0 : 1) && /대림창고 옆 숨은 LP 카페[\s\S]*2표/.test(pollAfter) && pollAfter.includes('투표 완료'),
    short(`${totalBefore}표 → ${totalAfter}표 · ${hadVote ? '재투표' : '첫 투표'}`),
  );

  // 새 투표 만들기 (복수 선택)
  await page.getByTestId('poll-create').click();
  await page.getByTestId('poll-question').fill('Day 1 카페 어디 갈까요?');
  await page.getByTestId('poll-mode-multi').click();
  await page.getByPlaceholder('선택지 1').fill('어니언 성수');
  await page.getByPlaceholder('선택지 2').fill('대림창고');
  await page.getByTestId('poll-save').click();
  await page.waitForTimeout(900);
  const lastPoll = page.getByTestId('poll-card').last();
  await lastPoll.scrollIntoViewIfNeeded();
  const createdText = await lastPoll.innerText();
  record(
    '새 투표 만들기(질문·선택지·복수 선택 배지)',
    createdText.includes('Day 1 카페 어디 갈까요?') && createdText.includes('복수 선택') && createdText.includes('어니언 성수'),
    short(createdText),
  );
  await lastPoll.getByRole('button', { name: '어니언 성수 선택' }).click();
  await lastPoll.getByRole('button', { name: '대림창고 선택' }).click();
  await lastPoll.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(700);
  const votedText = await lastPoll.innerText();
  const voterText = await lastPoll.getByTestId('poll-voter-summary').innerText().catch(() => '');
  record(
    '복수 선택 투표 + 투표 완료/미투표자 표시',
    votedText.includes('총 2표') && votedText.includes('투표 완료') && voterText.includes('투표 완료') && voterText.includes('미투표'),
    short(`${votedText.match(/총 \d+표/)?.[0]} | ${voterText.replace(/\n/g, ' ')}`),
  );
  await lastPoll.getByTestId('poll-revote').click();
  await lastPoll.getByTestId('poll-vote-submit').click();
  await page.waitForTimeout(700);
  const reVotedText = await lastPoll.innerText();
  record('이중 투표 방지(재투표 후에도 총 2표)', reVotedText.includes('총 2표'), short(reVotedText.match(/총 \d+표/)?.[0] ?? ''));
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_10_poll.png') });
  await lastPoll.getByTestId('poll-toggle-closed').click();
  await page.waitForTimeout(500);
  record('투표 마감', (await lastPoll.getAttribute('data-poll-closed')) === 'true' && (await lastPoll.innerText()).includes('마감됨'));
  await lastPoll.getByTestId('poll-toggle-closed').click();
  await page.waitForTimeout(500);
  record('투표 재오픈', (await lastPoll.getAttribute('data-poll-closed')) === 'false');

  // 6-5) 코스 퍼가기: 검색·분류·필터·정렬·빈 상태
  await visit(`${BASE}/#/explore`);
  await page.waitForTimeout(700);
  const totalTemplates = await page.getByTestId('explore-result').count();
  record('코스 퍼가기 목록(다양한 카테고리)', totalTemplates >= 10, `${totalTemplates}개`);
  await page.getByTestId('explore-search').fill('협재');
  await page.waitForTimeout(400);
  const searched = await page.getByTestId('explore-result').count();
  const searchedText = await page.getByTestId('explore-result').first().innerText().catch(() => '');
  record('퍼가기 검색(장소명)', searched === 1 && searchedText.includes('제주'), `${searched}건 · ${short(searchedText)}`);
  await page.getByTestId('explore-search').fill('');
  await page.getByTestId('explore-category-domestic').click();
  await page.waitForTimeout(300);
  // v21부터 기간·예산 필터는 기본으로 접혀 있다 — 필요할 때 펼친다.
  if (!(await page.getByTestId('explore-duration-day').count())) {
    await page.getByTestId('explore-filter-toggle').click();
    await page.waitForTimeout(300);
  }
  const domesticCount = await page.getByTestId('explore-result').count();
  await page.getByTestId('explore-duration-day').click();
  await page.waitForTimeout(300);
  const domesticDayCount = await page.getByTestId('explore-result').count();
  record('퍼가기 분류·기간 필터', domesticCount >= 3 && domesticDayCount === 1, `국내 ${domesticCount} · 국내+당일 ${domesticDayCount}`);
  await page.getByTestId('explore-category-overseas').click();
  await page.waitForTimeout(300);
  const emptyVisible = await page.getByTestId('explore-empty').isVisible().catch(() => false);
  record('필터 0건 빈 상태 안내', emptyVisible);
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_11_explore_filter.png') });
  await page.getByTestId('explore-reset').click();
  await page.waitForTimeout(400);
  const resetCount = await page.getByTestId('explore-result').count();
  record('필터 초기화', resetCount === totalTemplates, `${resetCount}개`);
  await page.getByTestId('explore-sort').selectOption('latest');
  await page.waitForTimeout(300);
  const latestFirst = await page.getByTestId('explore-result').first().getAttribute('data-template-id');
  await page.getByTestId('explore-sort').selectOption('cheap');
  await page.waitForTimeout(300);
  const cheapFirst = await page.getByTestId('explore-result').first().getAttribute('data-template-id');
  await page.getByTestId('explore-sort').selectOption('short');
  await page.waitForTimeout(300);
  const shortFirst = await page.getByTestId('explore-result').first().getAttribute('data-template-id');
  record(
    '퍼가기 정렬(최신·비용·기간)',
    latestFirst === 'tpl_osaka_food' && cheapFirst === 'tpl_gyeongju' && shortFirst === 'tpl_yeonnam_date',
    `latest=${latestFirst} · cheap=${cheapFirst} · short=${shortFirst}`,
  );
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_12_explore.png') });

  // 6-6) 공동 보관함: 지도에서 직접 추가 → 카드 저장 → 내 일정으로 이동
  await visit(`${BASE}/#/stash`);
  await page.waitForTimeout(1200);
  await waitTiles();
  const stashPinsBefore = await page.locator('.mp-pin').count();
  record('보관함 지도 표시', stashPinsBefore >= 3, `핀 ${stashPinsBefore}개`);
  await page.getByTestId('stash-map-add').click();
  await page.getByTestId('map-picker').waitFor({ timeout: 5000 });
  await page.waitForTimeout(700);
  const pickerMapEl = page.locator('[data-testid="map-picker"] .leaflet-container').first();
  const pickerSize = await pickerMapEl.boundingBox();
  let pickedByTap = false;
  for (const [fx, fy] of [
    [0.28, 0.24],
    [0.35, 0.74],
    [0.8, 0.32],
  ]) {
    if (!pickerSize || pickedByTap) continue;
    await pickerMapEl.click({ position: { x: pickerSize.width * fx, y: pickerSize.height * fy } });
    pickedByTap = await page
      .waitForFunction(
        () => (document.querySelector('[data-testid="map-picker-name"]')?.value?.length ?? 0) > 0,
        null,
        { timeout: 6000 },
      )
      .then(() => true)
      .catch(() => false);
  }
  const reverseName = await page.getByTestId('map-picker-name').inputValue();
  await page.getByTestId('map-picker-name').fill('성수 팝업 스팟');
  /* v23.23부터 보관함 핀 담기는 '지역·카테고리·메모 더 적기'가 접혀 있어, 먼저 펼쳐야 메모 칸이 있다. */
  if (!(await page.getByTestId('map-picker-memo').isVisible().catch(() => false))) {
    await page.getByTestId('map-picker-details-toggle').click();
    await page.getByTestId('map-picker-memo').waitFor({ timeout: 8000 });
  }
  await page.getByTestId('map-picker-memo').fill('주말 예약제, 지도 핀으로 저장');
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_13_stash_map_picker.png') });
  await page.getByTestId('map-picker-save').click();
  await page.waitForTimeout(1300);
  const stashBody = await page.locator('body').innerText();
  const stashPinsAfter = await page.locator('.mp-pin').count();
  record(
    '보관함에 지도 핀 장소 저장',
    stashBody.includes('성수 팝업 스팟') && stashBody.includes('지도 핀') && stashPinsAfter > stashPinsBefore,
    `역지오코딩=${reverseName} · 핀 ${stashPinsBefore}→${stashPinsAfter}`,
  );
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_14_stash_map.png') });
  await page.getByRole('button', { name: '성수 팝업 스팟 선택' }).click();
  await page.getByRole('button', { name: /선택한 곳으로 코스 만들기/ }).click();
  await page.waitForURL(/\/#\/plan\//, { timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const newPlanBody = await page.locator('body').innerText();
  const newPlanPins = await page.locator('.mp-pin').count();
  record(
    '보관함 장소를 내 일정으로 이동',
    page.url().includes('/#/plan/') && newPlanBody.includes('성수 팝업 스팟') && newPlanPins >= 1,
    `url=${page.url()} · pins=${newPlanPins}`,
  );
  await page.screenshot({ path: path.join(SHOT_DIR, 'pages_15_stash_to_plan.png') });

  // 7) 경로형 URL 도 404.html 폴백으로 렌더링되는지(문서 응답은 404 — Pages 특성)
  failedRequests.length = 0;
  const pathRes = await visit(`${BASE}/privacy`);
  const pathText = await page.locator('body').innerText();
  record('경로형 URL 폴백(/moaplan/privacy)', /개인정보처리방침/.test(pathText), `HTTP ${pathRes?.status()} · ${short(pathText)}`);

  // 7) 정적 자산 응답
  for (const p of ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png', '/fonts/PretendardVariable.woff2']) {
    const res = await page.request.get(`${BASE}${p}`);
    record(`정적 자산 ${p}`, res.status() === 200, `HTTP ${res.status()}`);
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

const failedSteps = results.filter((r) => !r.ok).length;
const report = {
  base: BASE,
  ranAt: new Date().toISOString(),
  passed: results.length - failedSteps,
  failed: failedSteps,
  consoleErrors,
  pageErrors,
  failedRequests,
  failedAssetRequests,
  results,
};
console.log('\n' + JSON.stringify({ ...report, results: undefined }, null, 2));
await writeFile(path.join(ROOT, 'pages-verification.json'), JSON.stringify(report, null, 2));
process.exit(failedSteps > 0 || pageErrors.length > 0 || failedAssetRequests.length > 0 ? 1 : 0);
