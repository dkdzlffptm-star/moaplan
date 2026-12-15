/**
 * v23.47 ④ 390×844 복수 여정 훑어보기(탐침, 검사 아님).
 *    홈 → 저장 안내 시트 → 장소 검색·추가 → AI 코스 → 지도·동선 → 공유/협업 → N빵 → 보관함 → 포토북 → 로그인
 * 화면마다 스크린샷과 함께 '넘침·잘림·겹침·죽은 버튼' 신호를 수집한다.
 *
 *   npm run build:demo && node scripts/_v2347-sweep.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2347', 'sweep');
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
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan.profile.skip', '1');
    localStorage.setItem('moaplan.guide.v1', '');
    localStorage.setItem('moaplan:tour:optout', '1');
  } catch {
    /* ignore */
  }
});
const p = await ctx.newPage();
const findings = [];
const shot = async (name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(320);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const scan = async (label) => {
  const r = await p.evaluate(() => {
    const W = window.innerWidth;
    const out = { overflowX: document.documentElement.scrollWidth > W + 1, wide: [], tiny: [], overlapHeader: [], vw: W };
    for (const el of document.querySelectorAll('main button, main a, main input, main select')) {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) continue;
      if (b.right > W + 1 || b.left < -1) out.wide.push(`${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 24)} ${Math.round(b.left)}~${Math.round(b.right)}`);
      if (b.height < 28 && (el.tagName === 'BUTTON' || el.tagName === 'A')) out.tiny.push(`${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 24)} h${Math.round(b.height)}`);
    }
    const header = document.querySelector('header');
    if (header) {
      const hb = header.getBoundingClientRect();
      for (const el of document.querySelectorAll('main p, main h1, main h2, main span')) {
        const b = el.getBoundingClientRect();
        if (b.height === 0 || b.width === 0) continue;
        if (b.top < hb.bottom - 2 && b.bottom > hb.top + 2) out.overlapHeader.push((el.textContent ?? '').trim().slice(0, 24));
      }
    }
    return out;
  });
  findings.push({ label, ...r });
  return r;
};

await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(900);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => undefined);
  await p.waitForTimeout(1400);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click().catch(() => undefined);
  await p.waitForTimeout(2200);
}
await p.waitForTimeout(700);
await scan('01-home');
await shot('01-home');

/* 저장 안내 시트 */
if (await p.getByTestId('home-store-chip').count()) {
  await p.getByTestId('home-store-chip').click().catch(() => undefined);
  await p.waitForTimeout(700);
  await scan('02-save-sheet');
  await shot('02-save-sheet');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
}

/* 일정 → 장소 추가 */
await p.getByRole('button', { name: /오사카 2박 3일 먹방/ }).first().click().catch(() => undefined);
await p.getByText('Day 1').first().waitFor({ timeout: 12000 }).catch(() => undefined);
await p.waitForTimeout(900);
await scan('03-plan-top');
await shot('03-plan-top');
const addPlace = p.getByRole('button', { name: /장소 추가|장소/ }).first();
if (await addPlace.count()) {
  await addPlace.click().catch(() => undefined);
  await p.waitForTimeout(900);
  await scan('04-add-place');
  await shot('04-add-place');
  const input = p.getByPlaceholder(/장소|검색/).first();
  if (await input.count()) {
    await input.fill('도톤보리').catch(() => undefined);
    await p.waitForTimeout(2500);
    await scan('05-search');
    await shot('05-search');
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
}

/* 탭들 */
for (const [testid, name] of [
  ['plan-subtab-checklist', '06-checklist'],
  ['plan-subtab-split', '07-split'],
  ['plan-subtab-photobook', '08-photobook'],
  ['plan-subtab-timeline', '09-timeline'],
]) {
  const t = p.getByTestId(testid);
  if (await t.count()) {
    await t.click().catch(() => undefined);
    await p.waitForTimeout(800);
    await scan(name);
    await shot(name);
  }
}

/* 공유 시트 */
const more = p.getByRole('button', { name: /더보기|⋯|메뉴/ }).first();
if (await more.count()) {
  await more.click().catch(() => undefined);
  await p.waitForTimeout(700);
  await scan('10-more');
  await shot('10-more');
  const share = p.getByRole('button', { name: /공유/ }).first();
  if (await share.count()) {
    await share.click().catch(() => undefined);
    await p.waitForTimeout(900);
    await scan('11-share');
    await shot('11-share');
    await p.keyboard.press('Escape').catch(() => undefined);
  }
  await p.keyboard.press('Escape').catch(() => undefined);
}

/* 지도 */
await p.evaluate(() => window.scrollTo(0, 700));
await p.waitForTimeout(500);
const collapse = p.getByRole('button', { name: /지도 열기/ });
if (await collapse.count()) {
  await collapse.first().click().catch(() => undefined);
  await p.waitForTimeout(1600);
  await scan('12-map');
  await shot('12-map');
}

/* 보관함 · 마이 · 로그인 */
for (const [hash, name] of [
  ['#/stash', '13-stash'],
  ['#/me', '14-me'],
]) {
  await p.goto(`${BASE}/${hash}`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1300);
  await scan(name);
  await shot(name);
}

writeFileSync(path.join(OUT, 'findings.json'), JSON.stringify(findings, null, 1));
for (const f of findings) {
  const flags = [f.overflowX ? 'OVERFLOW-X' : '', f.wide.length ? `WIDE:${f.wide.slice(0, 3).join(' / ')}` : '', f.tiny.length ? `TINY:${f.tiny.slice(0, 3).join(' / ')}` : '', f.overlapHeader.length ? `HEADER:${f.overlapHeader.slice(0, 3).join(' / ')}` : ''].filter(Boolean);
  console.log(`${f.label} ${flags.length ? '⚠ ' + flags.join(' | ') : 'ok'}`);
}
await browser.close();
await server?.close();
