/**
 * v23.38 사전 탐색 2 — AI 10초 코스(데모)로 실제 좌표 매칭 결과를 본다.
 *   · 코스 항목별로 매칭된 이름·좌표·주소, 그리고 앞 항목과의 거리
 *   · 같은 이름의 먼 POI 가 잡히는지(목적지 중심에서 몇 km 떨어졌는지)
 *
 *   npm run build:demo && node scripts/_v2338-ai-probe.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2338', 'probe');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
const page = await ctx.newPage();
const out = { errors: [] };
page.on('pageerror', (e) => out.errors.push(String(e?.message ?? e).slice(0, 200)));
const shot = async (name) => { await page.evaluate(() => document.fonts.ready).catch(() => undefined); await page.waitForTimeout(300); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };

try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1400); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2400); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  // 보관함 지도 첫 페인트
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(600);
  out.stash600 = await page.evaluate(() => ({ tiles: document.querySelectorAll('img.leaflet-tile').length, gray: [...document.querySelectorAll('.leaflet-container')].map((el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), bg: getComputedStyle(el).backgroundColor }; }) }));
  await shot('11-stash-600ms');
  await page.waitForTimeout(2500);
  out.stash3000 = await page.evaluate(() => ({ tiles: document.querySelectorAll('img.leaflet-tile').length }));
  await shot('12-stash-3000ms');

  // 새 일정 → AI 코스
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByTestId('home-new-plan').click();
  await page.waitForTimeout(1200);
  const dest = page.getByPlaceholder(/어디로|목적지|도시/).first();
  if (await dest.count()) { await dest.fill('오사카').catch(() => undefined); await page.waitForTimeout(900); }
  // 목적지 후보 첫 항목
  const cand = page.getByText(/^오사카/).first();
  if (await cand.count()) await cand.click().catch(() => undefined);
  await page.waitForTimeout(800);
  const create = page.getByRole('button', { name: /만들기|시작|다음/ }).last();
  if (await create.count()) await create.click().catch(() => undefined);
  await page.waitForTimeout(2000);
  await shot('13-newplan');
  const aiBtn = page.getByRole('button', { name: /AI.*코스|AI 10초/ }).first();
  out.aiBtnCount = await aiBtn.count();
  if (await aiBtn.count()) {
    await aiBtn.click();
    await page.waitForTimeout(900);
    await shot('14-ai-sheet');
    const ta = page.locator('textarea').first();
    if (await ta.count()) await ta.fill('오사카 2박 3일, 도톤보리 근처 먹거리 위주로');
    const runBtn = page.getByRole('button', { name: /코스 만들기|만들기|생성/ }).last();
    if (await runBtn.count()) await runBtn.click();
    await page.waitForTimeout(4000);
    await shot('15-ai-result');
    out.aiResult = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid="ai-course-item"], li, label')].map((el) => (el.innerText ?? '').replace(/\n/g, ' | ')).filter((t) => /\d{1,2}:\d{2}/.test(t) && t.length < 120);
      return rows.slice(0, 24);
    });
    const saveBtn = page.getByRole('button', { name: /담기|저장/ }).last();
    if (await saveBtn.count()) { await saveBtn.click(); await page.waitForTimeout(16000); }
    await shot('16-ai-applied');
    out.items = await page.evaluate(() => {
      const keys = Object.keys(localStorage);
      return keys.filter((k) => /plan|item|moaplan/i.test(k)).slice(0, 12);
    });
  }
} catch (err) {
  out.fatal = String(err?.message ?? err);
} finally {
  writeFileSync(path.join(OUT, 'ai-probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1).slice(0, 4000));
  await browser.close();
  if (server) await server.close();
}
