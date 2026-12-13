/**
 * v23.27 라이브 대표 화면 — 390×844 실서버(v23.27).
 *   계정 흐름: 게스트 1명 생성 → 시작 일정 열기 → 장소 검색 → 타임라인·지도 → 공유 링크 → 비회원 화면 → 204 삭제
 *   node scripts/_v2327-live-shots.mjs
 * 산출물: qa-results/v2327/live/*.png · summary.json
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const OUT = path.join(ROOT, 'qa-results', 'v2327', 'live');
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
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const summary = {};
const logs = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mk = (lang = 'ko') =>
  browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: lang === 'ko' ? 'ko-KR' : 'en-US',
    timezoneId: 'Asia/Seoul',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  });
const ctx = await mk();
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await ctx.newPage();
page.on('pageerror', (e) => logs.push(`pageerror ${String(e).slice(0, 160)}`));
page.on('console', (m) => {
  if (m.type() === 'error') logs.push(`console ${m.text().slice(0, 160)}`);
});
page.on('dialog', (d) => d.accept().catch(() => undefined));
const wait = (ms) => page.waitForTimeout(ms);
let n = 0;
const shot = async (p, name) => {
  n += 1;
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(OUT, `${String(n).padStart(2, '0')}-${name}.png`) });
  console.log(`--- ${String(n).padStart(2, '0')} ${name} ${p.url()}`);
};
const tokenOf = (p) =>
  p.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token;
        if (t) return t;
      } catch {
        /* ignore */
      }
    }
    return null;
  });

let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(2600);
  if (!(await page.getByTestId('home-new-plan').count())) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 25000 });
  }
  token = await tokenOf(page);
  // 시작 일정(시드)이 만들어질 때까지 기다린다.
  await wait(5000);
  for (let i = 0; i < 8 && (await page.locator('a[href*="#/plan/"]').count()) === 0; i += 1) await wait(1500);
  summary.home = {
    cards: await page.locator('a[href*="#/plan/"]').count(),
    text: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 220),
  };
  await shot(page, 'home');

  const card = page.locator('a[href*="#/plan/"]').first();
  if (await card.count()) {
    await card.click({ timeout: 10000 });
    await wait(3200);
  } else {
    // 시작 일정이 없으면 하나 만든다.
    await page.getByTestId('home-new-plan').first().click();
    await wait(800);
    await page.getByTestId('newplan-manual').click();
    await wait(800);
    await page.locator('#plan-title').fill('성수동 토요일 데이트 코스');
    await page.getByTestId('newplan-submit').click();
    await wait(3200);
  }
  summary.planUrl = page.url();
  await shot(page, 'timeline');

  // 장소 검색 — 시트 열기(첫 1회는 닉네임)
  const openSearch = async () => {
    if (await page.getByTestId('place-search-context').count()) return true;
    if (await page.getByTestId('timeline-add-place').count()) await page.getByTestId('timeline-add-place').first().click();
    else if (await page.getByTestId('timeline-add-first').count()) await page.getByTestId('timeline-add-first').first().click();
    else if (await page.getByRole('button', { name: /첫 장소 추가/ }).count()) await page.getByRole('button', { name: /첫 장소 추가/ }).first().click();
    await wait(1400);
    if (await page.getByTestId('nickname-name').count()) {
      const nick = `검증${Math.floor(1000 + Math.random() * 9000)}`;
      await page.getByTestId('nickname-name').fill(nick);
      await page.getByTestId('nickname-save').click();
      await wait(2600);
      summary.nickname = { tried: nick, sheetStillOpen: await page.getByTestId('nickname-name').count() };
    }
    return (await page.getByTestId('place-search-context').count()) > 0;
  };
  summary.sheetOpened = await openSearch();
  const input = page.locator('input[placeholder*="검색"]').first();
  if (await input.count()) {
    await input.fill('성수동 카페');
    await wait(4200);
    summary.search = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid="place-remote-result"]')].slice(0, 3).map((row) => {
        const addr = row.querySelector('[data-testid="place-remote-address"]');
        return {
          name: row.getAttribute('data-name'),
          addrH: addr ? Math.round(addr.getBoundingClientRect().height) : null,
          addrClamp: addr ? getComputedStyle(addr).webkitLineClamp : null,
        };
      }),
    );
    await shot(page, 'place-search');
    const firstRow = page.locator('[data-testid="place-remote-result"]').first();
    if (await firstRow.count()) {
      await firstRow.click();
      await wait(1500);
      if (await page.getByTestId('place-save').count()) await page.getByTestId('place-save').click();
      await wait(2600);
    }
  }
  await shot(page, 'timeline-place');

  // 공유 링크
  if (await page.getByTestId('plan-share').count()) {
    await page.getByTestId('plan-share').first().click();
    await wait(2000);
    if (await page.getByTestId('share-link-on').count()) {
      await page.getByTestId('share-link-on').click();
      await wait(1800);
    }
    const link = (await page.getByTestId('share-link-text').innerText().catch(() => '')).trim();
    summary.link = link.slice(0, 90);
    summary.shareTools = await page.evaluate(() =>
      ['share-print', 'share-copy-open'].map((id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { id, w: Math.round(r.width), h: Math.round(r.height) };
      }).filter(Boolean),
    );
    await shot(page, 'share-sheet');
    await page.keyboard.press('Escape').catch(() => undefined);
    await wait(800);

    if (/^https?:/.test(link)) {
      const anon = await mk();
      const ap = await anon.newPage();
      await ap.goto(link, { waitUntil: 'domcontentloaded' });
      await ap.waitForTimeout(4200);
      summary.guest = {
        overflowX: await ap.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
        tools: await ap.evaluate(() =>
          ['share-print'].map((id) => {
            const el = document.querySelector(`[data-testid="${id}"]`);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            return { id, w: Math.round(r.width), h: Math.round(r.height) };
          }).filter(Boolean),
        ),
        mapPills: await ap.evaluate(() => {
          const box = document.querySelector('[data-testid="map-provider-switch"]');
          return box ? [...box.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().height)) : [];
        }),
      };
      await shot(ap, 'share-guest');
      await ap.getByTestId('share-print').first().click().catch(() => undefined);
      await ap.waitForTimeout(1500);
      await shot(ap, 'share-guest-print');
      await anon.close();
    }
  }
} catch (error) {
  summary.error = String(error?.message ?? error).slice(0, 300);
  await page.screenshot({ path: path.join(OUT, `99-error-${Date.now()}.png`) }).catch(() => undefined);
} finally {
  writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify({ summary, logs: logs.slice(0, 20) }, null, 1));
  console.log(JSON.stringify(summary, null, 1));
  if (token) {
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    console.log('delete guest:', res.status);
  }
  await browser.close();
}
