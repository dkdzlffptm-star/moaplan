/**
 * v23.23 카카오맵 핀 흩뿌리기 확인 — 국내 일정에서 같은 자리 3곳이 겹치지 않는지.
 *
 *   node scripts/v2323-kakao-pin-check.mjs
 *
 * 카카오 오버레이는 클래스가 없어, 지도 컨테이너([data-map-provider="kakao"]) 안에서
 * 22×22 원형 div(번호 핀)를 찾아 중심 좌표를 잰다. 게스트 1명 생성 → 종료 시 204.
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2323');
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

const results = [];
const rec = (name, ok, detail = '') => {
  results.push({ name, ok: Boolean(ok), detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${detail}` : ''}`);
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
    localStorage.setItem('moaplan.map.choice.v1', 'kakao');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const count = (id) => page.getByTestId(id).count();

async function accessToken() {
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

let token = null;
let planId = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(3200);
  if (!(await count('home-new-plan'))) {
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 25000 }).catch(() => undefined);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline && !(await count('home-new-plan'))) await wait(900);
  }
  for (let i = 0; i < 6; i += 1) {
    if (await count('profile-save')) {
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await wait(800);
      continue;
    }
    if (await count('tour-skip')) {
      await page.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
      await wait(500);
      continue;
    }
    break;
  }
  token = await accessToken();
  rec('게스트 세션', Boolean(token));

  const uid = JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8')).sub;
  const planRes = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      owner_id: uid,
      title: 'v2323 카카오 핀 점검',
      kind: 'daily',
      start_date: '2026-12-13',
      end_date: '2026-12-13',
      destination: '',
      memo: '',
      emoji: '📅',
      share_slug: `v2323k-${Math.random().toString(36).slice(2, 8)}`,
      is_public: false,
      travel_mode: false,
      currency: 'KRW',
      checklist: [],
      budget_krw: 0,
      flights: [],
    }),
  });
  const planJson = await planRes.json().catch(() => null);
  planId = Array.isArray(planJson) ? planJson[0]?.id : planJson?.id;
  const items = [
    { title: '성수동 카페 A', lat: 37.5445, lng: 127.0558 },
    { title: '성수동 카페 B', lat: 37.54452, lng: 127.05583 },
    { title: '성수동 카페 C', lat: 37.54448, lng: 127.05576 },
    { title: '서울숲', lat: 37.5444, lng: 127.0374 },
  ].map((row, i) => ({
    ...row,
    plan_id: planId,
    day_index: 1,
    sort_order: i,
    time: `1${i}:00`,
    category: 'cafe',
    memo: '',
    address: '서울 성동구',
    cost: 0,
    is_custom_place: false,
    likes: 0,
    open_hours: '',
    closed_day: '연중무휴',
    voucher: null,
  }));
  const itemRes = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plan_items`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(items),
  });
  rec('국내 일정·장소 4곳 심기', itemRes.status === 201 || itemRes.status === 200, `HTTP ${itemRes.status}`);

  await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
  await wait(4500);
  await page.getByTestId('route-map-resize').scrollIntoViewIfNeeded().catch(() => undefined);
  await wait(3500);

  const provider = await page.getByTestId('route-map-resize').evaluate(() => {
    const scope = document.querySelector('[data-map-scope]');
    const el = scope?.querySelector('[data-map-provider]');
    return el?.getAttribute('data-map-provider') ?? 'none';
  });
  const pins = await page.evaluate(() => {
    const host = document.querySelector('[data-map-provider="kakao"]') ?? document.querySelector('[data-map-provider]');
    if (!host) return null;
    return [...host.querySelectorAll('div')]
      .filter((el) => /^[1-9]$/.test(el.textContent?.trim() ?? '') && el.children.length === 0)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.textContent.trim(), x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width) };
      });
  });
  await page.screenshot({ path: path.join(OUT_DIR, 'live_kakao_pins.png') });
  rec('카카오맵으로 그려짐', provider === 'kakao', `provider=${provider}`);
  if (!pins || pins.length < 3) {
    rec('번호 핀 3개 이상', false, JSON.stringify(pins));
  } else {
    const clustered = pins.filter((p) => /^[1-3]$/.test(p.text));
    let min = Infinity;
    for (let i = 0; i < clustered.length; i += 1) {
      for (let j = i + 1; j < clustered.length; j += 1) {
        min = Math.min(min, Math.hypot(clustered[i].x - clustered[j].x, clustered[i].y - clustered[j].y));
      }
    }
    rec('카카오맵 같은 자리 3곳 핀 간격 30px 이상', clustered.length === 3 && min >= 30, `핀 ${JSON.stringify(clustered)} · 최소 간격 ${min.toFixed(1)}px`);
  }
} catch (error) {
  rec('스크립트 실행', false, error instanceof Error ? error.message : String(error));
  await page.screenshot({ path: path.join(OUT_DIR, 'live_kakao_error.png') }).catch(() => undefined);
} finally {
  if (planId && token) {
    await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans?id=eq.${planId}`, {
      method: 'DELETE',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  }
  if (token) {
    const status = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).then((r) => String(r.status)).catch(() => 'err');
    rec('게스트 정리(204)', status === '204', `HTTP ${status}`);
  }
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}

const failed = results.filter((r) => !r.ok).length;
writeFileSync(path.join(OUT_DIR, 'kakao-pins.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
console.log(`\n==== ${results.length - failed}/${results.length} 통과 ====`);
process.exitCode = failed > 0 ? 1 : 0;
