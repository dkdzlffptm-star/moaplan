/**
 * v23.50 ① — 마이페이지 상단 스티키 헤더 겹침 실측(390×844).
 * 스크롤 위치별로 헤더 띠 안에 본문 글자가 비치는지, 헤더 배경이 불투명한지,
 * 헤더 아래 첫 카드가 헤더에 가리는지 재고 스크린샷을 남긴다.
 *
 *   node scripts/_v2350-meheader.mjs [--tag before|after]
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv.includes('--tag') ? process.argv[process.argv.indexOf('--tag') + 1] : 'before';
const OUT = path.join(ROOT, 'qa-results', `v2350-meheader-${TAG}`);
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
    localStorage.setItem('moaplan.guide.v1', 'done');
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.storeNotice.v1', 'done');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) {
  await enter.click().catch(() => undefined);
  await p.waitForTimeout(1200);
}
if (await p.getByTestId('profile-save').count()) {
  await p.getByTestId('profile-save').click().catch(() => undefined);
  await p.waitForTimeout(1800);
}
await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);

const report = [];
for (const scroll of [0, 240, 520, 900]) {
  const info = await p.evaluate((y) => {
    const header = document.querySelector('header');
    window.scrollTo(0, y);
    const hb = header?.getBoundingClientRect();
    const cs = header ? getComputedStyle(header) : null;
    /* 헤더 띠 안에 실제로 걸치는 본문 요소를 찾는다(헤더 자식 제외). */
    const covering = [];
    if (hb) {
      document.querySelectorAll('main *').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height < 6 || r.width < 6) return;
        if (r.top < hb.bottom - 1 && r.bottom > hb.top + 1) {
          const text = (el.textContent || '').trim().slice(0, 40);
          if (!text) return;
          covering.push({ tag: el.tagName.toLowerCase(), top: Math.round(r.top), bottom: Math.round(r.bottom), text });
        }
      });
    }
    return {
      scrollY: Math.round(window.scrollY),
      header: hb ? { top: Math.round(hb.top), bottom: Math.round(hb.bottom), h: Math.round(hb.height) } : null,
      headerBg: cs?.backgroundColor,
      headerBackdrop: cs?.backdropFilter,
      headerBorder: cs?.borderBottomColor,
      covering: covering.slice(0, 6),
      coveringCount: covering.length,
    };
  }, scroll);
  report.push(info);
  await p.waitForTimeout(320);
  await p.screenshot({ path: path.join(OUT, `me-scroll-${scroll}.png`) });
  console.log(JSON.stringify(info));
}

/* 헤더 띠 픽셀이 실제로 배경색인지 — 스크린샷에서 헤더 안쪽 세로띠 평균 RGB. */
await p.evaluate(() => window.scrollTo(0, 520));
await p.waitForTimeout(300);
const headerBox = await p.evaluate(() => {
  const hb = document.querySelector('header')?.getBoundingClientRect();
  return hb ? { x: 0, y: Math.round(hb.top), w: 390, h: Math.round(hb.height) } : null;
});
if (headerBox) {
  await p.screenshot({ path: path.join(OUT, 'me-header-band.png'), clip: { x: headerBox.x, y: headerBox.y, width: headerBox.w, height: headerBox.h } });
}
console.log('TAG', TAG, 'shots', OUT, 'headerBox', JSON.stringify(headerBox));
await browser.close();
if (server) await server.close();
