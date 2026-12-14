/**
 * v23.38 제미나이 지적 실측 — ① 구간 라벨 폭 넘침 ② 하단 탭에 마지막 카드가 가리는지 ③ 정산 참여자 칩 줄바꿈
 *   npm run build:demo && node scripts/_v2338-check-gemini.mjs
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
const out = {};
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1400); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2400); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(700);
  }
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1800);

  // ① 구간 라벨 폭
  out.gap = await page.evaluate(() => {
    const row = document.querySelector('[data-testid="route-gap"]');
    const label = document.querySelector('[data-testid="route-gap-km"]');
    const go = document.querySelector('[data-testid="route-go"]');
    if (!row || !label) return null;
    const rr = row.getBoundingClientRect();
    const lr = label.getBoundingClientRect();
    return {
      rowW: Math.round(rr.width),
      labelW: Math.round(lr.width),
      labelScrollW: label.scrollWidth,
      labelClientW: label.clientWidth,
      labelText: label.textContent?.trim(),
      overflow: label.scrollWidth > label.clientWidth + 1,
      childrenRight: Math.round(Math.max(...[...row.children].map((c) => c.getBoundingClientRect().right))),
      rowRight: Math.round(rr.right),
      goW: go ? Math.round(go.getBoundingClientRect().width) : null,
    };
  });
  await page.getByTestId('route-gap').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, 'gap-row.png') });

  // ② 페이지 끝까지 스크롤 — 마지막 카드와 하단 탭
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(900);
  out.bottom = await page.evaluate(() => {
    const nav = [...document.querySelectorAll('nav, [data-testid="bottom-tabs"], [role="tablist"]')].map((el) => { const r = el.getBoundingClientRect(); return { tag: el.tagName, top: Math.round(r.top), h: Math.round(r.height), testid: el.getAttribute('data-testid') }; }).filter((n) => n.h > 40);
    const cards = [...document.querySelectorAll('[data-testid="timeline-item"]')];
    const last = cards[cards.length - 1];
    const lr = last?.getBoundingClientRect();
    return {
      navs: nav,
      lastCardBottom: lr ? Math.round(lr.bottom) : null,
      scrollH: Math.round(document.body.scrollHeight),
      innerH: window.innerHeight,
      scrollY: Math.round(window.scrollY),
    };
  });
  await page.screenshot({ path: path.join(OUT, 'bottom-sheet-end.png') });

  // ③ 정산 참여자 칩 줄바꿈
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(700);
  out.members = await page.evaluate(() => {
    const chips = [...document.querySelectorAll('[data-testid="split-member-chip"]')];
    const add = document.querySelector('[data-testid="split-member-add"]');
    const tops = chips.map((c) => Math.round(c.getBoundingClientRect().top));
    return {
      chipTops: tops,
      addTop: add ? Math.round(add.getBoundingClientRect().top) : null,
      addH: add ? Math.round(add.getBoundingClientRect().height) : null,
      wrapped: new Set([...tops, add ? Math.round(add.getBoundingClientRect().top) : null]).size > 1,
    };
  });
  await page.screenshot({ path: path.join(OUT, 'split-members.png') });
} catch (e) {
  out.fatal = String(e?.message ?? e);
} finally {
  writeFileSync(path.join(OUT, 'gemini-check.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
  if (server) await server.close();
}
