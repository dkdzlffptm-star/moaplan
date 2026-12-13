/**
 * v23.33 라이브 대표 화면 — 390×844, 2026-12-14 04:00 정기 테스트(3라운드 3차).
 *   node scripts/v2333-live-shots.mjs
 * 결과: qa-results/v2333/live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: ① 첫 화면 포지셔닝 문장 ② 페이월 같은 문장 ③ 장소 카드 기본 액션 3개
 *          ④ ⋯ 메뉴(대안·코멘트·바우처, 묶음 배경) ⑤ 동선 지도 하단 안내 톤.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2333', 'live');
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
  console.log('·', step, detail === undefined ? '' : JSON.stringify(detail).slice(0, 500));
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
  // ── 01 첫 진입 — 한 문장 포지셔닝
  {
    const ctx = await mkctx();
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(1500);
    await shot(p, '01-first-entry');
    rec(
      '01 첫 화면 문장',
      await p.evaluate(() => {
        const tag = [...document.querySelectorAll('p')].find((el) => el.innerText.includes('일행과 함께'));
        const r = tag?.getBoundingClientRect();
        return { text: tag?.innerText.replace(/\n/g, ' ') ?? null, w: r ? Math.round(r.width) : null, lines: tag ? Math.round(r.height / parseFloat(getComputedStyle(tag).lineHeight || '22')) : null, color: tag ? getComputedStyle(tag).color : null };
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

  // ── 03 여행 일정 — 카드 기본 액션 3개
  await page.getByText(/오사카 2박 3일/).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  await shot(page, '03-plan-top');
  rec(
    '03 카드 기본 액션',
    await page.evaluate(() => {
      const first = document.querySelector('[data-testid="item-map-open"]');
      const row = first?.parentElement;
      return {
        buttons: row ? [...row.querySelectorAll(':scope > button')].map((b) => ({ id: b.getAttribute('data-testid'), label: b.innerText.trim(), h: Math.round(b.getBoundingClientRect().height) })) : null,
      };
    }),
  );

  // ── 04 ⋯ 메뉴 — 대안은 ⋯ 안
  const hotel = page.locator('[data-item-id]').filter({ hasText: '난바 호텔' }).first();
  await hotel.locator('[data-testid="item-more"]').click().catch(() => undefined);
  await page.waitForTimeout(700);
  const menuBox = await hotel.locator('[data-testid="item-more-actions"]').boundingBox().catch(() => null);
  if (menuBox) {
    await hotel.locator('[data-testid="item-more-actions"]').scrollIntoViewIfNeeded().catch(() => undefined);
    await page.waitForTimeout(300);
  }
  await shot(page, '04-card-more-menu');
  rec(
    '04 ⋯ 메뉴',
    await page.evaluate(() => {
      const box = document.querySelector('[data-testid="item-more-actions"]');
      if (!box) return null;
      return {
        bg: getComputedStyle(box).backgroundColor,
        items: [...box.querySelectorAll('button')].map((b) => ({ id: b.getAttribute('data-testid'), label: b.innerText.trim(), h: Math.round(b.getBoundingClientRect().height) })),
      };
    }),
  );
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(400);

  // ── 05 동선 지도 하단 안내
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(800);
  await shot(page, '05-plan-map');
  rec(
    '05 지도 안내 문구',
    await page.evaluate(() => ({
      note: document.querySelector('[data-testid="map-note"]')?.innerText.replace(/\n/g, ' · ') ?? null,
      failureTone: /못 불러|불러오지 못/.test(document.body.innerText),
    })),
  );

  // ── 06 페이월 — 같은 포지셔닝 문장
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await page.waitForTimeout(1100);
  await shot(page, '06-paywall');
  rec(
    '06 페이월 문장',
    await page.evaluate(() => {
      const p = document.querySelector('[data-testid="pro-positioning"]');
      return { text: p?.innerText.replace(/\n/g, ' ') ?? null, color: p ? getComputedStyle(p).color : null };
    }),
  );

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
