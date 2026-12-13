/**
 * v23.29 라이브 390×844 대표 화면 + 이번 수정 실측 — 2026-12-13 17:00 회차.
 *   node scripts/v2329-live-shots.mjs
 * 결과: qa-results/v2329/live/*.png · shots.json (게스트 1개 생성 → delete_my_account 204)
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2329', 'live');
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
  const apple = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('[data-provider-ready]')].find((el) => /Apple/.test(el.innerText));
    if (!btn) return null;
    const svg = btn.querySelector('svg');
    const lum = (rgb) => {
      const [r, g, b] = rgb;
      const f = (v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const parse = (s) => (s.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    const fg = parse(getComputedStyle(svg).color);
    const bg = parse(getComputedStyle(btn).backgroundColor);
    const op = Number(getComputedStyle(svg.parentElement).opacity);
    const mixed = fg.map((v, i) => Math.round(v * op + bg[i] * (1 - op)));
    const la = lum(mixed);
    const lb = lum(bg);
    return { opacity: op, ratio: Number(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)).toFixed(2)), bg: getComputedStyle(btn).backgroundColor };
  });
  results.push({ step: 'apple icon contrast', apple });

  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click();
  await wait(3200);
  await shot('02-home');

  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await wait(1600);
  await shot('03-timeline-top');
  const chips = await page.evaluate((contrastSrc) => {
    void contrastSrc;
    const chip = document.querySelector('[data-testid="travelbar-rate"]');
    const fade = document.querySelector('[data-testid="travelbar-fade"]');
    const row = document.querySelector('[data-testid="travelbar-row"]');
    const localChip = document.querySelector('[data-testid="plan-local-time-value"]');
    return {
      rate: chip ? chip.innerText.replace(/\n/g, ' ').trim() : null,
      fade: Boolean(fade),
      overflow: row ? row.scrollWidth - row.clientWidth : null,
      local: localChip ? localChip.innerText.trim() : null,
    };
  }, '');
  results.push({ step: 'chips', ...chips });
  const cityTop = await page.evaluate(() => {
    let total = 0;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter((r) => r.top < 200 && r.bottom > 0);
      if (rects.length && /오사카/.test(node.textContent ?? '')) total += ((node.textContent ?? '').match(/오사카/g) ?? []).length;
    }
    return total;
  });
  results.push({ step: 'city repeats in top 200px', cityTop });

  const route = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="route-go"]');
    return el ? { text: el.innerText.replace(/\n/g, '').trim(), box: `${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}` } : null;
  });
  results.push({ step: 'route-go', route });
  await page.getByTestId('map-add-place').scrollIntoViewIfNeeded().catch(() => undefined);
  await wait(900);
  await shot('04-route-map');
  const pins = await page.evaluate(() => {
    const box = document.querySelector('[data-map-scope]')?.getBoundingClientRect();
    const marks = [...document.querySelectorAll('.mp-pin')].map((el) => {
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) };
    });
    const inside = box ? marks.every((m) => m.top >= box.top - 1 && m.bottom <= box.bottom + 1 && m.left >= box.left - 1 && m.right <= box.right + 1) : null;
    return { count: marks.length, inside };
  });
  results.push({ step: 'map pins inside', ...pins });

  await page.getByTestId('plan-subtab-split').click();
  await wait(1000);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('05-split');
  results.push({ step: 'travelbar on split', count: await page.getByTestId('travelbar').count() });

  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(900);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await wait(900);
  await shot('06-team-pass');
  const passBody = await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    return d ? d.innerText : '';
  });
  results.push({
    step: 'team pass',
    teamUnlock: /팀 전체 해제|모두 해제돼요/.test(passBody),
    accountCap: /계정당 2회/.test(passBody),
    planCap: /일정당 3장/.test(passBody),
    betaNote: /베타에서는 무료 한도를 기기 기준으로/.test(passBody),
    ios: /아이폰|iPhone/.test(passBody),
    restore: /패스 복원/.test(passBody),
    oldRestore: /구매 복원/.test(passBody),
  });
  await page.evaluate(() => {
    const d = [...document.querySelectorAll('[role="dialog"]')].pop();
    const sc = d?.querySelector('.overflow-y-auto') ?? d;
    if (sc) sc.scrollTop = sc.scrollHeight;
  });
  await wait(500);
  await shot('07-team-pass-bottom');

  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await wait(700);
  await page.getByText('오사카 2박 3일 먹방').first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.getByTestId('plan-subtab-split').click();
  await wait(700);
  await page.getByTestId('receipt-scan-cta').click().catch(async () => {
    await page.getByText('영수증 1초 스캔').first().click();
  });
  await wait(800);
  await shot('08-receipt-limit');
  results.push({ step: 'receipt limit copy', text: await page.getByTestId('receipt-free-limit').innerText().catch(() => '') });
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
