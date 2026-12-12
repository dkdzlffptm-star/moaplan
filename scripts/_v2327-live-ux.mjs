/**
 * v23.27 UX 집중 탐색 — 390×844 **라이브**에서 이번 회차 초점 네 곳을 사람처럼 눌러 본다.
 *   ① 장소 검색 결과의 주소 잘림 (v23.26 제미나이 관찰 후보)
 *   ② 지도·동선 화면 (전환 탭 · 핀 안내 · 구간 칩 · 지도 크기)
 *   ③ 도구 시트 (일정 요약/인쇄 · 지난 사진 보기)
 *   ④ 비회원 공유 화면 (#/s/...) — 저장 링크를 로그인 없는 새 컨텍스트로 연다
 *
 *   node scripts/_v2327-live-ux.mjs
 * 산출물: qa-results/v2327/ux/*.png · steps-*.json · summary.json
 * 게스트 1명을 만들고 끝나면 delete_my_account(204) 로 지운다.
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
let previewServer = null;
if (/^http:\/\/127\.0\.0\.1/.test(BASE)) {
  const port = Number(new URL(BASE).port || 4173);
  const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
  if (!inUse) {
    previewServer = await preview({ root: ROOT, preview: { host: '127.0.0.1', port, strictPort: true }, logLevel: 'warn' });
  }
}
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2327', 'ux');
mkdirSync(OUT_DIR, { recursive: true });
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

const summary = {};
const consoleLog = [];
let stepNo = 0;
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
page.on('dialog', (d) => d.accept().catch(() => undefined));
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') consoleLog.push(`${m.type()}: ${m.text().slice(0, 300)}`);
});
page.on('pageerror', (e) => consoleLog.push(`pageerror: ${String(e).slice(0, 300)}`));
const wait = (ms) => page.waitForTimeout(ms);

async function shot(p, name, extra = {}) {
  stepNo += 1;
  const id = String(stepNo).padStart(2, '0');
  await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(OUT_DIR, `${id}-${name}.png`) });
  const text = await p.evaluate(() => (document.querySelector('main') ?? document.body).innerText.replace(/\n{2,}/g, '\n').slice(0, 2500));
  writeFileSync(path.join(OUT_DIR, `steps-${id}.json`), JSON.stringify({ name, url: p.url(), text, ...extra }, null, 1));
  console.log(`--- ${id} ${name} (${p.url()})`);
}
const tap = async (p, testid, timeout = 8000) => {
  const loc = p.getByTestId(testid).first();
  await loc.click({ timeout }).catch(async () => loc.click({ force: true, timeout }));
};
const tokenOf = (p) =>
  p.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
const deleteGuest = async (token) => {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
};
/** 작은 터치 영역(≤32px) 덤프 — 화면에 실제로 보이는 것만. */
const smallTargets = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('button, a, [role="button"], [role="switch"]')]
      .map((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return null;
        if (r.height > 32 && r.width > 32) return null;
        return {
          label: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('data-testid') || '').replace(/\s+/g, ' ').trim().slice(0, 30),
          testid: el.getAttribute('data-testid') ?? undefined,
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      })
      .filter(Boolean)
      .slice(0, 24),
  );

let token = null;
let guestTokenHolder = null;
try {
  // ── 진입 ───────────────────────────────────────────────────────
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(2600);
  if (!(await page.getByTestId('home-new-plan').count())) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 25000 });
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !(await page.getByTestId('home-new-plan').count())) await wait(900);
  }
  token = await tokenOf(page);
  guestTokenHolder = token;
  await wait(1500);
  summary.entry = {
    homeNewPlan: await page.getByTestId('home-new-plan').count(),
    planCards: await page.locator('a[href*="#/plan/"]').count(),
    bodyHead: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 200),
  };
  await shot(page, '01-home');

  // ── 일정 만들기(게스트는 시작 일정이 없다) → 두 장소 추가 ──────────
  await tap(page, 'home-new-plan');
  await wait(800);
  await tap(page, 'newplan-manual');
  await wait(900);
  await page.locator('#plan-title').fill('성수동 토요일 데이트 코스').catch(() => undefined);
  await wait(400);
  await tap(page, 'newplan-submit');
  await wait(3000);
  if (!/#\/plan\//.test(page.url())) summary.openPlanFailed = page.url();

  // 장소 추가(첫 시도에 닉네임 시트) — 검색으로 두 곳
  const searchInput = () => page.locator('input[placeholder*="검색"]').first();
  const addPlace = async (q) => {
    if (!(await page.getByTestId('place-search-context').count())) {
      if (await page.getByTestId('timeline-add-place').count()) {
        await tap(page, 'timeline-add-place');
      } else if (await page.getByRole('button', { name: /첫 장소 추가/ }).count()) {
        // 빈 일정의 첫 장소 추가 버튼에는 testid 가 없다(v23.27 후보)
        await page.getByRole('button', { name: /첫 장소 추가/ }).first().click({ timeout: 8000 }).catch(() => undefined);
      } else {
        await tap(page, 'map-add-place-empty', 6000).catch(() => undefined);
      }
      await wait(1200);
      if (await page.getByTestId('nickname-name').count()) {
        await page.getByTestId('nickname-name').fill('성우');
        await page.getByTestId('nickname-save').click();
        await wait(2400);
      }
    }
    const input = searchInput();
    await input.waitFor({ timeout: 15000 }).catch(() => undefined);
    await input.fill(q).catch(() => undefined);
    await wait(3400);
  };
  await addPlace('성수동 카페');
  summary.firstSearch = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
    return rows.slice(0, 4).map((row) => {
      const addrEl = row.querySelector('span.mt-0\\.5');
      return { name: row.getAttribute('data-name'), text: (addrEl?.innerText ?? '').replace(/\s+/g, ' ').trim() };
    });
  });
  await page.locator('[data-testid="place-remote-result"]').first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1600);
  await tap(page, 'place-save', 8000).catch(() => undefined);
  await wait(2200);
  await addPlace('서울숲');
  summary.secondSearch = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
    return rows.slice(0, 3).map((row) => ({ name: row.getAttribute('data-name') }));
  });
  await page.locator('[data-testid="place-remote-result"]').first().click({ timeout: 8000 }).catch(() => undefined);
  await wait(1600);
  await tap(page, 'place-save', 8000).catch(() => undefined);
  await wait(2400);
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(700);
  await shot(page, '02b-timeline-with-places');
  summary.plan = { url: page.url() };
  summary.plan.timeline = {
    items: await page.locator('[data-testid="item-number"]').count(),
    mapSwitch: await page.getByTestId('map-provider-switch').count(),
    mapBox: await page.evaluate(() => {
      const el = document.querySelector('[data-map-scope]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { scope: el.getAttribute('data-map-scope'), active: el.getAttribute('data-map-active'), h: Math.round(r.height) };
    }),
    switchPills: await page.evaluate(() => {
      const box = document.querySelector('[data-testid="map-provider-switch"]');
      if (!box) return [];
      return [...box.querySelectorAll('button')].map((b) => {
        const r = b.getBoundingClientRect();
        return { label: b.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height) };
      });
    }),
    small: await smallTargets(page),
  };
  await shot(page, '02-timeline');

  // ── ① 장소 검색 결과 주소 ────────────────────────────────────
  await tap(page, 'timeline-add-place');
  await wait(1200);
  if (await page.getByTestId('nickname-name').count()) {
    await page.getByTestId('nickname-name').fill('성우');
    await page.getByTestId('nickname-save').click();
    await wait(1800);
    await tap(page, 'timeline-add-place');
    await wait(900);
  }
  const placeSearch = page.getByPlaceholder(/현지 장소|장소명|search|Search/i).first();
  await placeSearch.waitFor({ timeout: 15000 }).catch(() => undefined);
  await placeSearch.fill('우메다').catch(() => undefined);
  await wait(3500);
  summary.search = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
    return rows.slice(0, 5).map((row) => {
      const r = row.getBoundingClientRect();
      const nameEl = row.querySelector('span.block.truncate');
      const addrEl = row.querySelector('span.mt-0\\.5');
      const chip = row.querySelector('span.chip');
      const cs = addrEl ? getComputedStyle(addrEl) : null;
      return {
        name: row.getAttribute('data-name'),
        text: (addrEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        rowW: Math.round(r.width),
        nameClipped: nameEl ? nameEl.scrollWidth > nameEl.clientWidth + 1 : null,
        addrClipped: addrEl ? addrEl.scrollWidth > addrEl.clientWidth + 1 : null,
        addrClient: addrEl ? addrEl.clientWidth : null,
        addrScroll: addrEl ? addrEl.scrollWidth : null,
        addrOverflow: cs?.textOverflow ?? null,
        addrWhiteSpace: cs?.whiteSpace ?? null,
        addrH: addrEl ? Math.round(addrEl.getBoundingClientRect().height) : null,
        chipW: chip ? Math.round(chip.getBoundingClientRect().width) : null,
      };
    });
  });
  await shot(page, '03-place-search-umeda');

  await placeSearch.fill('성수동 카페').catch(() => undefined);
  await wait(3500);
  summary.searchDomestic = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="place-remote-result"]')];
    return rows.slice(0, 4).map((row) => {
      const addrEl = row.querySelector('span.mt-0\\.5');
      return {
        name: row.getAttribute('data-name'),
        text: (addrEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        addrClipped: addrEl ? addrEl.scrollWidth > addrEl.clientWidth + 1 : null,
        addrClient: addrEl?.clientWidth ?? null,
        addrScroll: addrEl?.scrollWidth ?? null,
      };
    });
  });
  await shot(page, '04-place-search-seongsu');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(900);
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(900);

  // ── ③ 도구 시트: 일정 요약/인쇄 · 지난 사진 ───────────────────
  await tap(page, 'plan-tools');
  await wait(900);
  summary.tools = {
    rows: await page.evaluate(() => {
      const host = document.querySelector('[role="dialog"]') ?? document.body;
      return [...host.querySelectorAll('button')]
        .map((b) => {
          const r = b.getBoundingClientRect();
          if (r.height === 0) return null;
          return { label: (b.innerText || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 26), h: Math.round(r.height), w: Math.round(r.width) };
        })
        .filter(Boolean)
        .slice(0, 24);
    }),
  };
  await shot(page, '05-tools');
  await tap(page, 'plan-tools');
  await wait(600);
  await tap(page, 'plan-pdf');
  await wait(1200);
  summary.print = {
    text: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400),
    small: await smallTargets(page),
  };
  await shot(page, '06-print-summary');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(800);
  if (await page.getByTestId('plan-tools').count()) {
    await tap(page, 'plan-tools');
    await wait(800);
  }
  await tap(page, 'more-photo-archive', 8000).catch(() => undefined);
  await wait(1200);
  summary.photoArchive = { text: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300) };
  await shot(page, '07-photo-archive');
  await page.keyboard.press('Escape').catch(() => undefined);
  await wait(900);

  // ── ② 지도 · 길찾기 ──────────────────────────────────────────
  if (await page.getByTestId('item-directions').count()) {
    await tap(page, 'item-directions');
    await wait(1600);
    summary.directions = {
      text: (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300),
      small: await smallTargets(page),
    };
    await shot(page, '08-directions');
    await page.keyboard.press('Escape').catch(() => undefined);
    await wait(900);
  }
  if (await page.getByTestId('route-gap').count()) {
    summary.routeGap = {
      count: await page.getByTestId('route-gap').count(),
      boxes: await page.evaluate(() => [...document.querySelectorAll('[data-testid="route-gap"]')].slice(0, 4).map((el) => {
        const r = el.getBoundingClientRect();
        return { h: Math.round(r.height), w: Math.round(r.width), text: el.innerText.replace(/\s+/g, ' ').slice(0, 40) };
      })),
    };
  }

  // ── ④ 공유 링크 → 비회원 화면 ────────────────────────────────
  await tap(page, 'plan-share');
  await wait(1600);
  if (await page.getByTestId('share-link-on').count()) {
    await tap(page, 'share-link-on');
    await wait(1600);
  }
  const link = await page.getByTestId('share-link-text').innerText().catch(() => '');
  summary.share = { link: link.trim().slice(0, 120), small: await smallTargets(page) };
  await shot(page, '09-share-sheet');

  if (/^https?:/.test(link.trim())) {
    const anon = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    });
    const anonPage = await anon.newPage();
    anonPage.on('dialog', (d) => d.accept().catch(() => undefined));
    const anonErrors = [];
    anonPage.on('pageerror', (e) => anonErrors.push(String(e).slice(0, 200)));
    await anonPage.goto(link.trim(), { waitUntil: 'domcontentloaded' });
    await anonPage.waitForTimeout(4000);
    summary.shareGuest = {
      url: anonPage.url(),
      lang: await anonPage.evaluate(() => document.documentElement.lang),
      text: (await anonPage.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 600),
      small: await smallTargets(anonPage),
      errors: anonErrors,
      overflowX: await anonPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      printBtn: await anonPage.getByTestId('share-print').count(),
      ctaBoxes: await anonPage.evaluate(() =>
        ['share-accept-cta', 'share-open-plan', 'share-print', 'share-route-map'].map((id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { id, w: Math.round(r.width), h: Math.round(r.height) };
        }).filter(Boolean),
      ),
    };
    await anonPage.screenshot({ path: path.join(OUT_DIR, `${String(++stepNo).padStart(2, '0')}-10-share-guest.png`) });
    writeFileSync(path.join(OUT_DIR, `steps-${String(stepNo).padStart(2, '0')}.json`), JSON.stringify({ name: 'share-guest', url: anonPage.url(), text: summary.shareGuest.text }, null, 1));
    console.log(`--- ${String(stepNo).padStart(2, '0')} share-guest`);
    // 인쇄 버튼(비회원) → 인쇄 영역
    if (await anonPage.getByTestId('share-print').count()) {
      await anonPage.getByTestId('share-print').first().click().catch(() => undefined);
      await anonPage.waitForTimeout(1500);
      await anonPage.screenshot({ path: path.join(OUT_DIR, `${String(++stepNo).padStart(2, '0')}-11-share-guest-print.png`) });
      console.log(`--- ${String(stepNo).padStart(2, '0')} share-guest-print`);
    }
    await anon.close();

    // 같은 링크를 EN 화면으로 — 칩이 2줄로 깨지지 않는지(영문 문구가 길다)
    const anonEn = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: 'en-US',
      timezoneId: 'Asia/Seoul',
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
    });
    await anonEn.addInitScript(() => {
      try {
        localStorage.setItem('moaplan.lang.v1', 'en');
        localStorage.setItem('moaplan:tour:optout', '1');
      } catch {
        /* ignore */
      }
    });
    const enPage = await anonEn.newPage();
    await enPage.goto(link.trim(), { waitUntil: 'domcontentloaded' });
    await enPage.waitForTimeout(4200);
    summary.shareGuestEn = {
      lang: await enPage.evaluate(() => document.documentElement.lang),
      overflowX: await enPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      tools: await enPage.evaluate(() => {
        const ids = ['share-copy-open', 'share-print'];
        const found = ids.map((id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { id, w: Math.round(r.width), h: Math.round(r.height), text: el.innerText.replace(/\s+/g, ' ').trim() };
        }).filter(Boolean);
        const copy = [...document.querySelectorAll('button')].find((b) => /Copy link|Copy the link/i.test(b.innerText));
        if (copy) {
          const r = copy.getBoundingClientRect();
          found.push({ id: 'copy-link', w: Math.round(r.width), h: Math.round(r.height), text: copy.innerText.replace(/\s+/g, ' ').trim() });
        }
        return found;
      }),
    };
    await enPage.screenshot({ path: path.join(OUT_DIR, `${String(++stepNo).padStart(2, '0')}-12-share-guest-en.png`) });
    console.log(`--- ${String(stepNo).padStart(2, '0')} share-guest-en`);
    await anonEn.close();
  }
} catch (error) {
  summary.error = String(error?.message ?? error).slice(0, 400);
  await page.screenshot({ path: path.join(OUT_DIR, `99-error-${Date.now()}.png`) }).catch(() => undefined);
  console.error(error);
} finally {
  writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify({ summary, consoleErrors: consoleLog.slice(0, 40) }, null, 1));
  console.log(JSON.stringify({ summary, consoleErrors: consoleLog.length }, null, 1));
  console.log('delete guest:', await deleteGuest(guestTokenHolder));
  await browser.close();
  if (previewServer) await previewServer.close().catch(() => undefined);
}
