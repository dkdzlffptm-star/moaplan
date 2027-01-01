/**
 * v23.191 야간 날씨 픽스처 컷 (데모 빌드 · 외부 호출 0) — 05h·03d 밤 알약(#26364D)·'밤' 눈표기 실증.
 *   Open-Meteo 응답을 라우트 목으로 고정: current.is_day=0 · weather_code=51(이슬비) · 4.2° · daily 는 오늘 하루치(예보 범위 밖).
 *   결과: qa-results/v23175-live/raw/03d-night-fixture.png (390×844 dsf2) — 외부 평가 20장 세트의 데모 보조 컷 1장.
 *
 *   npm run build:demo && node scripts/_v23175_night_fixture.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'qa-results', 'v23175-live', 'raw');
mkdirSync(SRC, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://api.open-meteo.com/**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      current: { temperature_2m: 4.2, weather_code: 51, is_day: 0 },
      daily: { time: ['2026-12-31'], weather_code: [51], temperature_2m_max: [6], temperature_2m_min: [1], precipitation_probability_max: [30] },
    }),
  })).catch(() => undefined);
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1000);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(700);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(250); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(350); }
  /* 첫 일정 토스트가 사라진 뒤 깨끗한 03d 화면을 찍는다. */
  for (let i = 0; i < 30; i += 1) { if (!(await p.locator('[data-testid="toast"]').count())) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  const meta = await p.evaluate(() => {
    const row = document.querySelector('[data-testid="travelbar-row"]');
    const emo = document.querySelector('[data-testid="travelbar-weather-emoji-lg"]');
    const night = document.querySelector('[data-testid="travelbar-weather-night"]');
    const note = document.querySelector('[data-testid="travelbar-weather-note"]');
    const ecs = emo ? getComputedStyle(emo) : null;
    const ncs = note ? getComputedStyle(note) : null;
    return {
      rowText: row ? (row.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      emoji: emo ? { text: (emo.innerText ?? '').trim(), night: emo.getAttribute('data-night'), bg: ecs.backgroundColor, color: ecs.color, title: emo.getAttribute('title') ?? '' } : null,
      nightChip: night ? { text: (night.innerText ?? '').trim(), bg: getComputedStyle(night).backgroundColor } : null,
      notePill: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: ncs.backgroundColor, fg: ncs.color } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.screenshot({ path: path.join(SRC, '03d-night-fixture.png') });
  writeFileSync(path.join(SRC, '03d-night-fixture.meta.json'), JSON.stringify({ at: new Date().toISOString(), fixture: 'open-meteo route mock: current.is_day=0 · weather_code=51 · temperature_2m=4.2 · daily today-only (out of forecast)', meta }, null, 1));
  console.log('fixture shot:', path.join(SRC, '03d-night-fixture.png'));
  console.log(JSON.stringify(meta));
  await ctx.close();
} finally {
  await browser.close();
  if (server) await server.close().catch(() => undefined);
}
