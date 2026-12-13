/**
 * v23.30 라이브 390×844 대표 화면 — 2026-12-13 20:00 회차.
 *   node scripts/v2330-live-shots.mjs
 * 결과: qa-results/v2330/live/*.png · shots.json (게스트 1개 생성 → delete_my_account 204)
 *
 * 라이브 시작 일정에는 지출·사진이 없어서,
 *  · 환율 스냅샷 카드는 '지출 추가'로 JPY 지출을 한 건 만들어 확인한다(그 게스트 계정에서만).
 *  · 라이트박스는 라이브에 사진이 없어 데모(`qa-results/v2330/local`)로 확인한다.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2330', 'live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON =
  process.env.MOA_ANON ??
  (() => {
    try {
      const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
      return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
    } catch {
      return '';
    }
  })();
const results = [];

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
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
page.on('pageerror', (e) => {
  if (!/IntersectionObserver/.test(String(e))) errors.push(String(e).slice(0, 160));
});
const wait = (ms) => page.waitForTimeout(ms);
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await wait(260);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
  console.log('shot', name);
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await wait(1200);
  await shot('01-first-entry');

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(3200);
  await shot('02-home');

  // ── ③ 구간 거리 — '도심 도보 약 N~N분'
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await wait(1600);
  const walk = await page.evaluate(() => {
    const els = [...document.querySelectorAll('span')].map((el) => el.textContent ?? '').filter((t) => /도심 도보/.test(t));
    return { count: els.length, sample: (els[0] ?? '').replace(/\s+/g, ' ').trim() };
  });
  results.push({ step: 'walk label', ...walk });
  if (walk.sample) {
    await page.getByText(walk.sample, { exact: false }).first().scrollIntoViewIfNeeded().catch(() => undefined);
    await wait(500);
  }
  await shot('03-timeline-walk');

  // ── ① 환율 스냅샷 — JPY 지출을 한 건 만들어 카드에서 확인
  await page.getByTestId('plan-subtab-split').click();
  await wait(1200);
  const emptySplit = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((el) => /지출 추가/.test(el.innerText));
    return Boolean(b);
  });
  results.push({ step: 'split has add button', emptySplit });
  if (emptySplit) {
    await page.getByText('지출 추가').first().click();
    await wait(900);
    await page.locator('#exp-title').fill('구로몬 시장 간식');
    await wait(200);
    const amountInput = page.getByLabel(/현지 통화 금액|Amount in JPY|엔 현지/).first();
    await amountInput.fill('8000').catch(async () => {
      await page.locator('input[inputmode="decimal"]').last().fill('8000');
    });
    await wait(300);
    await page.getByRole('button', { name: /^저장|추가하기|저장하기/ }).last().click().catch(async () => {
      await page.getByText('저장', { exact: false }).last().click();
    });
    await wait(2800); // 저장 토스트가 사라질 때까지
  }
  const fx = await page.getByTestId('expense-fx').evaluateAll((els) => els.map((el) => el.innerText.replace(/\n/g, ' ').trim())).catch(() => []);
  const nowFx = await page.getByTestId('expense-fx-now').evaluateAll((els) => els.map((el) => el.innerText.replace(/\n/g, ' ').trim())).catch(() => []);
  results.push({ step: 'expense fx', fx, nowFx });
  if (fx.length) {
    await page.evaluate(() => {
      const row = document.querySelector('[data-testid="expense-fx"]')?.closest('[data-testid="expense-row"]') ?? document.querySelector('[data-testid="expense-fx"]');
      row?.scrollIntoView({ block: 'center' });
    });
    await wait(800);
  }
  await shot('04-split-fx');

  // ── ④ 안전 영역: 푸터 없는 시트(더보기 → 여행 준비 시트) 하단 여백
  await page.getByTestId('plan-subtab-timeline').click();
  await wait(700);
  await page.getByTestId('plan-tools').click();
  await wait(800);
  const sheetPad = await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = d?.querySelector('.overflow-y-auto');
    if (!sc) return null;
    return { pb: getComputedStyle(sc).paddingBottom, cls: sc.className };
  });
  results.push({ step: 'tool sheet safe-area', sheetPad });
  await shot('05-tools-sheet');

  const rate = await page.evaluate(() => document.querySelector('[data-testid="travelbar-rate"]')?.innerText.replace(/\n/g, ' ').trim() ?? null);
  results.push({ step: 'rate chip', rate });
} catch (error) {
  results.push({ step: '예외', error: String(error).slice(0, 300) });
} finally {
  // 게스트 정리 — 앱과 같은 RPC(delete_my_account)
  let del = 'skipped';
  try {
    const token = await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) {
        if (!key.includes('auth-token')) continue;
        try {
          const value = JSON.parse(localStorage.getItem(key) ?? '{}');
          const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
          if (found) return found;
        } catch {
          /* ignore */
        }
      }
      return null;
    });
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      del = `${res.status}`;
    }
  } catch (error) {
    del = String(error).slice(0, 120);
  }
  results.push({ step: 'guest delete', del });
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, errors }, null, 1));
  console.log(JSON.stringify(results, null, 1));
  console.log('오류:', errors.slice(0, 3));
  await browser.close();
}
