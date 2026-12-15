/** v23.46 — 라이브 기본 지도에서 1번 핀이 화면 안에 보이는지(겹침·잘림) 실측. */
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'https://moaplan-app.vercel.app';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON = (() => {
  try {
    const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
    return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
  } catch {
    return '';
  }
})();
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  localStorage.setItem('moaplan:tour:optout', '1');
  localStorage.setItem('moaplan.lang.v1', 'ko');
  localStorage.setItem('moaplan.profile.skip', '1');
  localStorage.setItem('moaplan.storeNotice.v1', 'done');
});
const page = await ctx.newPage();
const readToken = () =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (t) return t;
      } catch {}
    }
    return null;
  });
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
for (let i = 0; i < 14; i += 1) {
  const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => {});
    await page.waitForTimeout(1600);
  }
  if (await page.getByTestId('profile-save').count()) {
    await page.getByTestId('profile-save').click().catch(() => {});
    await page.waitForTimeout(2600);
    break;
  }
  if (await page.getByTestId('home-new-plan').count()) break;
  await page.waitForTimeout(700);
}
const tk = await readToken().catch(() => null);
await page.getByRole('button', { name: /성수동|오사카|제주/ }).first().click().catch(() => {});
await page.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2000);
await page.getByText(/Day 1 동선 지도/).first().scrollIntoViewIfNeeded().catch(() => {});
await page.waitForTimeout(2500);
const basic = page.getByTestId('map-provider-basic');
if (await basic.count()) {
  await basic.click().catch(() => {});
  await page.waitForTimeout(2600);
}
const out = await page.evaluate(() => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom) };
  };
  const map = document.querySelector('.leaflet-container');
  const pins = [...document.querySelectorAll('.mp-pin')].map((el) => ({ text: (el.textContent ?? '').trim(), ...box(el) }));
  const zoom = [...document.querySelectorAll('button')].filter((b) => /^＋|^\+$/.test((b.textContent ?? '').trim())).map(box);
  const mapBox = box(map);
  return {
    map: mapBox,
    pins,
    zoom,
    pinsOutsideMap: pins.filter((pin) => mapBox && (pin.top < mapBox.top || pin.bottom > mapBox.bottom || pin.left < mapBox.left || pin.right > mapBox.right)).map((pin) => pin.text),
    winscroll: Math.round(window.scrollY),
  };
});
console.log(JSON.stringify(out, null, 1));
await page.screenshot({ path: 'qa-results/v2346-live/probe-05-map.png' });
if (tk) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${tk}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  console.log('delete guest', res.status);
}
await browser.close();
