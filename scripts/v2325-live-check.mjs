/**
 * v23.25 라이브 검증 — 실제 배포본(390×844)에서 1~5순위 화면 계약을 확인한다.
 * 게스트 1명을 만들어 일정을 직접 만들고, 끝나면 delete_my_account(204).
 *
 *   npm run verify:v2325:live
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const OUT = path.join(ROOT, 'qa-results', 'v2325', 'live');
mkdirSync(OUT, { recursive: true });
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

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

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
const errors = [];
page.on('pageerror', (e) => {
  const text = String(e);
  if (/IntersectionObserver/.test(text)) return; // 구글맵 SDK 알려진 예외
  errors.push(text.slice(0, 200));
});
page.on('console', (m) => {
  if (m.type() === 'error' && !/maps\.googleapis|Maps Demo Key/.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`);
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(300);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};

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

let token = null;
let version = '';
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(900);
  await shot('live-01-entry');
  const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
  if (await browse.count()) {
    await browse.first().click();
    await wait(3200);
  }
  token = await accessToken();
  record('1 첫 진입: 닉네임 시트 없이 홈', (await page.getByTestId('nickname-name').count()) === 0);
  await page.waitForSelector('nav[aria-label]', { timeout: 15000 }).catch(() => undefined);
  const navLabels = await page.locator('nav[aria-label] button').allInnerTexts();
  record(
    '2 하단 탭 3개(둘러보기 없음)',
    navLabels.length === 3 && !navLabels.some((t) => /둘러보기/.test(t)),
    `${navLabels.length}개: ${navLabels.join(' / ')}`,
  );
  await shot('live-02-home');

  // 일상 일정 하나 만들기
  await page.getByRole('button', { name: /\+?\s*새 일정/ }).first().click();
  await wait(700);
  await page.getByTestId('newplan-manual').click();
  await wait(500);
  const titleInput = page.locator('#plan-title');
  await titleInput.fill('v2325 검증 일정');
  await shot('live-03-newplan');
  await page.getByTestId('newplan-submit').click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await wait(900);
  await shot('live-04-timeline');
  record('3 새 일정 진입 · 기본 보기 깔끔', (await page.getByTestId('timeline-item-delete').count()) === 0 && (await page.getByTestId('timeline-edit-toggle').count()) === 1);
  const tabs = await page.locator('[data-testid^="plan-subtab-"]').allInnerTexts();
  record('4 일정 내부 탭 3개(포토북 없음)', tabs.length === 3 && !tabs.some((t) => /포토북/.test(t)), tabs.join(' / '));

  // 준비물 — 일상 분기
  await page.getByTestId('plan-subtab-checklist').click();
  await wait(800);
  const dailyBody = await page.locator('body').innerText();
  const dailyPlaceholder = await page.locator('input[placeholder*="우산"]').count();
  record(
    '5 일상 준비물: 여권·해외팩·여행 예보 없음',
    dailyPlaceholder > 0 && !/여권/.test(dailyBody) && !/해외여행 기본팩/.test(dailyBody) && !/여행 기간 예보/.test(dailyBody),
    `placeholder ${dailyPlaceholder}`,
  );
  await shot('live-05-checklist-daily');

  // 첫 협업 동작 → 닉네임 1칸 (빈 일정이라 빈 상태의 '첫 장소 추가'로 들어간다)
  await page.getByTestId('plan-subtab-timeline').click();
  await wait(700);
  const emptyAdd = page.getByRole('button', { name: /첫 장소|장소 추가/ }).first();
  await emptyAdd.click({ timeout: 12000 });
  await wait(900);
  record('6 첫 편집에 닉네임 1칸 시트', (await page.getByTestId('nickname-name').count()) === 1);
  record('7 @아이디 입력칸 없음', (await page.getByTestId('profile-handle').count()) === 0 && (await page.getByTestId('share-handle').count()) === 0);
  await shot('live-06-nickname-one-field');
  await page.getByTestId('nickname-name').fill('검증이');
  await page.getByTestId('nickname-save').click();
  await wait(1400);
  const afterName = await page.locator('body').innerText();
  record('8 닉네임 저장', /검증이/.test(afterName) || (await page.getByTestId('nickname-name').count()) === 0);
  await shot('live-07-after-nickname');

  // 장소 검색 — 전체 높이 시트 (닉네임 저장 뒤 자동으로 열린다)
  await page.waitForTimeout(800);
  const sheet = page.getByRole('dialog').last();
  const sheetBox = await sheet.boundingBox();
  const searchBox = await sheet.locator('input.input').first().boundingBox();
  record(
    '9 장소 검색: 시트 전체 높이·검색창 상단',
    Boolean(sheetBox && searchBox && sheetBox.height > 700 && searchBox.y - sheetBox.y < 240),
    `시트 ${Math.round(sheetBox?.height ?? 0)}px · 검색창 y+${Math.round((searchBox?.y ?? 0) - (sheetBox?.y ?? 0))}`,
  );
  await sheet.locator('input.input').first().fill('성수 카페');
  await wait(2800);
  await shot('live-08-place-search');
  await page.keyboard.press('Escape');
  await wait(500);

  // 팀 패스
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await wait(1200);
  await shot('live-09-me');
  const meText = await page.locator('body').innerText();
  version = meText.match(/0\.8\.2\d \(v23\.2\d\)/)?.[0] ?? '';
  await page.getByText('모아플랜 팀 패스', { exact: false }).first().click();
  await wait(800);
  const passBody = await page.locator('body').innerText();
  record(
    '10 팀 패스 3,900원·일정 1건·10명·무료 한도',
    /3,900원/.test(passBody) && /일정 1건/.test(passBody) && /10명/.test(passBody) && /계정당 2회/.test(passBody) && /일정당 3장/.test(passBody) && /베타에서는 지금 쓰는 기기에서 세요/.test(passBody) && !/4,900/.test(passBody),
  );
  await shot('live-10-team-pass');
  await page.keyboard.press('Escape');
  await wait(400);

  // AI 무료 한도
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(1200);
  await page.getByText('AI 10초 코스').first().click();
  await wait(1000);
  record('11 AI 무료 한도 안내(2회)', /무료 AI 코스 0\/2|무료 AI 코스 1\/2/.test(await page.getByTestId('ai-free-limit').innerText().catch(() => '')));
  await shot('live-11-ai-limit');
  await page.keyboard.press('Escape');
  await wait(400);

  const swText = await fetch(`${BASE}/sw.js`).then((r) => r.text()).catch(() => '');
  // 기대값은 저장소의 public/sw.js — 배포본이 지금 리포와 같은 서비스워커인지만 본다(버전을 올릴 때마다 이 파일을 고치지 않게, v23.36).
  const localSw = readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  const wantSw = (localSw.match(/VERSION = '([^']+)'/) ?? [, ''])[1];
  record(`12 배포본 서비스워커 ${wantSw}`, Boolean(wantSw) && swText.includes(`'${wantSw}'`), (swText.match(/VERSION = '[^']+'/) ?? ['(none)'])[0] + ` / 기대 ${wantSw}`);
  record('13 콘솔·페이지 오류 없음', errors.length === 0, errors.join(' | ').slice(0, 240));
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 300));
} finally {
  const del = await deleteGuest(token).catch(() => 'error');
  record('게스트 계정 정리(delete_my_account 204)', del === '204' || del === '200', `HTTP ${del}`);
  const passed = results.filter((r) => r.ok).length;
  writeFileSync(path.join(OUT, 'v2325-live.json'), JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), passed, failed: results.length - passed, results, guestDelete: del }, null, 2));
  console.log(`\n==== ${passed}/${results.length} 통과 ====`);
  await browser.close();
  if (passed !== results.length) process.exit(1);
}
