/**
 * v13 트랩플랜 벤치마킹 점검 — 데모 빌드(프리뷰)에서 실행.
 *   1) 홈 3단계 가이드 접힘  2) '전체' 보기 표·Day 점프  3) 카드 액션 위계  4) 카드 사이 길찾기
 *   5) 시간 미정 필터  6) 예산 칩  7) 카드 높이(가독성)
 *   BASE=http://127.0.0.1:4173 node scripts/_v13-local-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'http://127.0.0.1:4173').replace(/\/$/, '');
const OUT = path.join(ROOT, 'v13-shots');
mkdirSync(OUT, { recursive: true });

let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({
    root: ROOT,
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    logLevel: 'warn',
  });
}

const env = {};
try {
  for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
} catch { /* .env 없으면 데모 모드 */ }

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const shot = async (name) => { await page.waitForTimeout(420); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 });
  await page.waitForTimeout(2500);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill('v13점검');
    const handle = page.getByTestId('profile-handle');
    if (await handle.count()) await handle.fill(`v13chk${Date.now().toString(36).slice(-5)}`);
    await page.waitForTimeout(900);
    await page.getByTestId('profile-save').click();
    await page.waitForTimeout(3500);
  }

  // 1) 홈: 가이드 접힘
  const guide = page.getByTestId('start-guide');
  const guideVisible = await guide.count();
  const stepsHidden = !(await body()).includes('샘플 일정을 열어 타임라인과 지도를 봐요');
  record('홈 3단계 가이드 자동 접힘', guideVisible > 0 && stepsHidden, `가이드 ${guideVisible} · 단계 숨김 ${stepsHidden}`);
  await shot('v13_home_guide_collapsed');
  if (guideVisible > 0) {
    await page.getByTestId('guide-toggle').click();
    await page.waitForTimeout(350);
    record('가이드 펼치기', (await body()).includes('샘플 일정을 열어 타임라인과 지도를 봐요'));
    await page.getByTestId('guide-toggle').click();
  }

  // 2) 일정 진입 (오사카 = 해외)
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);

  // 3) 카드 액션 위계 + 높이
  const firstCard = page.locator('[data-item-id]').first();
  const cardBox = await firstCard.boundingBox();
  record('장소 카드 높이 190px 이하', Boolean(cardBox && cardBox.height <= 190), `${cardBox ? Math.round(cardBox.height) : '?'}px`);
  record('카드 하단 액션: 플랜B·지도 + 사진/바우처 접힘', (await page.getByTestId('item-more').count()) > 0 && (await page.getByTestId('item-more-actions').count()) === 0);
  await page.getByTestId('item-more').first().click();
  await page.waitForTimeout(300);
  record('⋯ 펼치면 사진·바우처', (await page.getByTestId('item-more-actions').count()) > 0);
  await page.getByTestId('item-more').first().click();
  record('좋아요는 카드에 그대로', (await page.getByRole('button', { name: /좋아요/ }).count()) > 0);

  // 4) 카드 사이 길찾기
  const route = page.getByTestId('route-go').first();
  const href = (await route.count()) ? await route.getAttribute('href') : '';
  record('구간 길찾기 칩', Boolean(href && /google\.com\/maps\/dir|map\.kakao\.com\/link\/to/.test(href)), href?.slice(0, 90) ?? '없음');
  record('길찾기: 해외는 구글 경로(출발·도착 좌표)', /google\.com\/maps\/dir/.test(href) && /origin=/.test(href) && /destination=/.test(href));
  await shot('v13_timeline_compact');

  // 5) 시간 미정 필터 — 시간 없는 메모를 하나 넣어 확인한다.
  await page.getByTestId('timeline-add-memo').click();
  await page.waitForTimeout(900);
  await page.getByTestId('memo-text').fill('v13 점검 메모 · 시간 미정');
  await page.getByTestId('memo-save').click();
  await page.waitForTimeout(2400);
  const filter = page.getByTestId('filter-tbd');
  const hasFilter = await filter.count();
  if (hasFilter) {
    await filter.click();
    await page.waitForTimeout(400);
    const rows = await page.locator('[data-item-id]').count();
    const tbdChips = await page.getByTestId('item-time-missing').count();
    record('시간 미정만 보기', rows > 0 && rows === tbdChips, `행 ${rows} · 미정 ${tbdChips}`);
    await shot('v13_tbd_filter');
    await filter.click();
    await page.waitForTimeout(300);
  } else {
    record('시간 미정만 보기', false, '필터 없음(미정 항목 0)');
  }

  // 6) '전체' 보기
  const allTab = page.getByTestId('plan-tab-all');
  record('Day 탭 맨 앞 전체 보기', (await allTab.count()) > 0);
  await allTab.click();
  await page.waitForTimeout(600);
  const overviewRows = await page.getByTestId('overview-row').count();
  const dayHeaders = await page.locator('[data-testid^="overview-day-"]').count();
  record('전체 표에 모든 Day·일정', overviewRows > 0 && dayHeaders === 3, `행 ${overviewRows} · Day ${dayHeaders}`);
  await shot('v13_overview_all');
  await page.getByTestId('overview-row').nth(2).click();
  await page.waitForTimeout(600);
  record('전체 행 → 해당 Day 타임라인 복귀', (await page.getByTestId('overview-table').count()) === 0 && (await page.getByText('Day 1').first().count()) > 0);

  // 7) 예산 칩
  const budgetChip = page.getByTestId('budget-chip');
  if ((await budgetChip.count()) === 0) {
    // 예산이 없으면 정산 탭에서 목표 예산을 넣고 돌아온다.
    await page.getByTestId('plan-subtab-split').click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: /예산 수정/ }).first().click();
    await page.waitForTimeout(500);
    const input = page.getByLabel('목표 예산').first();
    await input.fill('500000');
    await page.getByRole('button', { name: '저장' }).first().click();
    await page.waitForTimeout(1200);
    await page.getByTestId('plan-subtab-timeline').click();
    await page.waitForTimeout(1200);
  }
  const chipText = (await page.getByTestId('budget-chip').count()) ? (await page.getByTestId('budget-chip').first().innerText()) : '';
  record('타임라인 요약의 예산 칩', /남은 예산|초과/.test(chipText), chipText);
  if (chipText) {
    await page.getByTestId('budget-chip').first().click();
    await page.waitForTimeout(700);
    record('예산 칩 → 정산 탭 이동', (await page.getByText('총 예산 대비 지출 현황').count()) > 0);
  }

  // 8) 국내 일정: 길찾기는 카카오맵(현재 위치 → 도착지)
  await page.getByLabel('뒤로').first().click();
  await page.waitForTimeout(1500);
  await page.getByRole('heading', { name: /성수동/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1000);
  const krHref = (await page.getByTestId('route-go').first().getAttribute('href').catch(() => '')) ?? '';
  record('국내 구간 길찾기 = 카카오맵 길찾기', /map\.kakao\.com\/link\/to/.test(krHref), krHref.slice(0, 70));

  // 9) 1화면 2.5카드 법칙 — 화면 안에 카드가 몇 장 보이는지
  const density = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-item-id]')];
    const heights = cards.map((c) => Math.round(c.getBoundingClientRect().height));
    const avg = heights.length ? Math.round(heights.reduce((a, b) => a + b, 0) / heights.length) : 0;
    return { count: heights.length, avg, heights };
  });
  record('카드 평균 높이 190px 이하(400px 화면에 2장 이상)', density.count >= 2 && density.avg <= 190, `${density.count}장 · 평균 ${density.avg}px`);
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 200));
} finally {
  // 실서버(라이브)에서 만든 게스트는 이 실행이 끝나면 지운다.
  try {
    const access = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k || !k.includes('auth-token')) continue;
        try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.access_token) return v.access_token; } catch {}
      }
      return '';
    });
    if (access && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log('cleanup guest account:', res.status);
    }
  } catch (e) {
    console.log('cleanup failed', String(e));
  }
  const pass = results.filter((r) => r.ok).length;
  console.log(`\n=== v13 요약: ${pass}/${results.length} ===`);
  if (errors.length) console.log('console errors:', errors.slice(0, 3).join(' | '));
  await browser.close();
  if (server) await server.close();
  process.exit(results.some((r) => !r.ok) ? 1 : 0);
}
