/**
 * v23.32 라이브 대표 화면 — 390×844, 2026-12-14 01:00 새벽 3라운드 2차 회차.
 *   node scripts/v2331-live-shots.mjs
 * 결과: qa-results/v2331/live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: ③ 첫 화면·페이월 대비, ② 실시간 환율 칩(¥100 = 821.xx원), ④ 홈 카운터·`예시` 배지,
 *          ⑦ 스크롤 시 상단 칩 접힘, ① 정산 내 줄 `나`.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2332', 'live');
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
const rec = (step, detail) => {
  results.push({ step, ...(detail === undefined ? {} : { detail }) });
  console.log('·', step, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400));
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mkctx = async () => {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'ko-KR',
    timezoneId: 'Asia/Seoul',
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
    } catch {
      /* ignore */
    }
  });
  return ctx;
};
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
  console.log('shot', name);
};

let page = null;
let token = null;
try {
  // ── 01 첫 진입(로그인) — 대비
  {
    const ctx = await mkctx();
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1400);
    await shot(p, '01-first-entry');
    rec(
      '01 첫 화면 문구 색',
      await p.evaluate(() => {
        const note = [...document.querySelectorAll('p')].find((el) => /계정으로 로그인하면|가입 없이 바로/.test(el.innerText));
        const soon = [...document.querySelectorAll('span')].find((el) => el.innerText.trim() === '출시 예정');
        const ready = [...document.querySelectorAll('[data-provider-ready]')].map((el) => el.getAttribute('data-provider-ready'));
        return { note: note ? getComputedStyle(note).color : null, soon: soon ? getComputedStyle(soon).color : null, ready };
      }),
    );
    await ctx.close();
  }

  // ── 게스트 세션
  const ctx = await mkctx();
  page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await page.getByText(/오늘도 가볍게|Good to see/).first().waitFor({ timeout: 20000 }).catch(() => undefined);
  const readToken = () =>
    page.evaluate(() => {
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
  token = await readToken();
  await page.getByText(/둘러보기 모드로 시작합니다/).first().waitFor({ state: 'hidden', timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await shot(page, '02-home');
  rec(
    '02 홈 — 필터 카운터·카드·예시 배지',
    await page.evaluate(() => ({
      filters: [...document.querySelectorAll('.seg-item')].map((el) => el.innerText.replace(/\n/g, ' ').trim()),
      cards: document.querySelectorAll('main button.list-card, main [data-testid="home-hero"]').length,
      badges: [...document.querySelectorAll('[data-testid="plan-example-badge"]')].map((el) => el.innerText.trim()),
      heroInList: Boolean(document.querySelector('[data-testid="home-hero"]')?.closest('section')),
    })),
  );

  // ── 03 여행 일정 상단 — 환율 칩
  await page.getByText(/오사카 2박 3일/).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot(page, '03-plan-top');
  rec(
    '03 환율 칩·도착 현황',
    await page.evaluate(() => {
      const rate = document.querySelector('[data-testid="travelbar-rate"]');
      const live = document.querySelector('[data-testid="plan-live-toggle"]');
      return {
        rate: rate ? rate.innerText.replace(/\n/g, ' ').trim() : null,
        liveColor: live ? getComputedStyle(live).color : null,
        livePressed: live?.getAttribute('aria-pressed') ?? null,
      };
    }),
  );

  // ── 04 스크롤 — 상단 칩 접힘
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.waitForTimeout(700);
  await shot(page, '04-plan-scrolled');
  rec(
    '04 스크롤 접힘',
    await page.evaluate(() => {
      const wrap = document.querySelector('[data-testid="plan-travelbar-wrap"]');
      return { compact: wrap?.getAttribute('data-compact') ?? null, height: wrap?.getBoundingClientRect().height ?? null };
    }),
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(500);

  // ── 05 정산 — 내 줄 이름
  await page.getByTestId('plan-subtab-split').click();
  await page.waitForTimeout(1400);
  await shot(page, '05-split');
  rec(
    '05 정산 이체 목록·참여자 칩',
    await page.evaluate(() => ({
      rows: [...document.querySelectorAll('[data-testid="split-transfer-done"]')]
        .map((el) => el.closest('div.flex')?.innerText.replace(/\n/g, ' ').trim())
        .slice(0, 5),
      chips: [...document.querySelectorAll('[data-testid="split-member-chip"]')].map((el) => el.innerText.replace(/\n/g, ' ').trim()),
    })),
  );

  // ── 06·07 팀 패스 페이월
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await page.waitForTimeout(1100);
  await shot(page, '06-paywall');
  rec(
    '06 페이월 — 무료 한도 기준·조건 접힘',
    await page.evaluate(() => {
      const dlg = [...document.querySelectorAll('[role="dialog"]')].pop();
      const details = dlg?.querySelector('[data-testid="pro-terms-accordion"]');
      return {
        basis: dlg?.querySelector('[data-testid="pro-free-basis"]')?.textContent?.trim() ?? null,
        beta: dlg?.querySelector('[data-testid="pro-beta-note"]')?.textContent?.trim() ?? null,
        detailsOpen: details ? details.hasAttribute('open') : null,
        detailsHeight: details ? Math.round(details.getBoundingClientRect().height) : null,
      };
    }),
  );
  await page.evaluate(() => {
    const dlg = [...document.querySelectorAll('[role="dialog"]')].pop();
    dlg?.querySelector('[data-testid="pro-terms-accordion"] summary')?.click();
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const dlg = [...document.querySelectorAll('[role="dialog"]')].pop();
    dlg?.querySelector('[data-testid="pro-terms-accordion"]')?.scrollIntoView({ block: 'center' });
  });
  await page.waitForTimeout(400);
  await shot(page, '07-paywall-details');

  rec('guest id', await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) {
      if (!k.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(k) ?? '{}');
        return v?.user?.id ?? v?.currentSession?.user?.id ?? null;
      } catch {
        return null;
      }
    }
    return null;
  }));
} catch (error) {
  rec('예외', String(error).slice(0, 400));
} finally {
  let del = 'not attempted';
  try {
    token = token ?? (await page?.evaluate(() => {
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
    }));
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
  rec('guest delete', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
  await browser.close();
  if (del !== '204' && del !== '200') process.exit(1);
}
