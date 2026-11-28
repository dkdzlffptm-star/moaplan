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
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err)));
page.on('requestfailed', (req) => failedRequests.push(`${req.method()} ${req.url()} — ${req.failure()?.errorText ?? ''}`));
page.on('response', (res) => {
  if (res.status() < 400) return;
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

  // 6) 경로형 URL 도 404.html 폴백으로 렌더링되는지(문서 응답은 404 — Pages 특성)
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
