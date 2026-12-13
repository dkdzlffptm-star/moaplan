/**
 * v23.28 라이브 390×844 대표 화면 — 2026-12-13 평가 지적 정리 후.
 *   node scripts/v2328-live-shots.mjs
 * 결과: qa-results/v2328/live/*.png · shots.json (게스트 1개 생성 → delete_my_account 204)
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2328', 'live');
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
  const social = await page.evaluate(() =>
    [...document.querySelectorAll('[data-provider-ready]')].map((el) => ({ ready: el.getAttribute('data-provider-ready'), bg: getComputedStyle(el).backgroundColor })),
  );
  results.push({ step: 'first-entry social', social });

  const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
  await browse.first().click();
  await wait(3200);
  await shot('02-home');
  const headerGear = await page.evaluate(() => [...document.querySelectorAll('header button')].filter((b) => /설정/.test(b.getAttribute('aria-label') ?? '')).length);
  results.push({ step: 'home header gear', headerGear });

  await page.getByText('오사카 2박 3일 먹방').first().click();
  const planLoaded = await page.getByText('Day 1').first().isVisible().catch(() => false);
  results.push({ step: 'plan open', planLoaded });
  await wait(1400);
  await shot('03-timeline-top');
  const fade = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="travelbar-row"]');
    const el = document.querySelector('[data-testid="travelbar-fade"]');
    return { overflow: row ? row.scrollWidth - row.clientWidth : null, fade: Boolean(el) };
  });
  results.push({ step: 'chip fade', ...fade });

  const body = await page.evaluate(() => document.body.innerText);
  results.push({ step: 'distance labels', straight: (body.match(/직선 약/g) ?? []).length, walk: (body.match(/걸어서 약 \d+분|걸어서 바로/g) ?? []).length, old: /도보 약/.test(body) });

  await page.screenshot({ path: path.join(OUT, '04-timeline-scrolled_390x844.png'), fullPage: false });
  await page.getByTestId('plan-subtab-split').click();
  await wait(1000);
  await shot('05-split');
  const note = await page.getByTestId('split-rounding-note').innerText().catch(() => '');
  results.push({ step: 'split rounding note', note });

  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(800);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await wait(900);
  await shot('06-team-pass');
  const passBody = await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    return d ? d.innerText : '';
  });
  results.push({ step: 'team pass', 추천: /추천|Best/.test(passBody), play: /Google Play 구독 관리/.test(passBody), rows: await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] section .grid')].slice(1).length) });
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = d?.querySelector('.overflow-y-auto') ?? d;
    if (sc) sc.scrollTop = sc.scrollHeight;
  });
  await wait(500);
  await shot('07-team-pass-bottom');
} catch (error) {
  results.push({ step: '예외', error: String(error).slice(0, 300) });
} finally {
  // 게스트 정리 — 앱과 같은 RPC(delete_my_account)로 지운다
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
