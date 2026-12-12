import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results/external-eval');
const STATE = path.join(OUT, 'state.json');
mkdirSync(OUT, { recursive: true });
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
  process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', userAgent: MOBILE_UA, storageState: STATE });
const page = await ctx.newPage();
const log = { console: [], http: [] };
page.on('console', (m) => m.type() === 'error' && log.console.push(m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.http.push(`${r.status()} ${r.url().slice(0, 160)}`));

const shot = async (label) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${label}.png`) });
  writeFileSync(path.join(OUT, `${label}.txt`), await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 4000)));
  console.log(`[shot] ${label}`);
};
const tap = async (text, label = text) => {
  try {
    const loc = page.locator('button:visible, a:visible, [role="button"]:visible').filter({ hasText: text }).first();
    await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    await loc.click({ timeout: 6000 });
    console.log(`[tap ok] ${label}`);
    await page.waitForTimeout(1600);
  } catch (e) {
    console.log(`[tap FAIL] ${label}: ${String(e).split('\n')[0].slice(0, 130)}`);
  }
};

await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(4500);
await tap('성수동', 'open sample plan');
await shot('eval_03c-plan-open');
const body = await page.evaluate(() => document.body.innerText);
console.log('--- plan screen text ---');
console.log(body.slice(0, 800));

// 투어 닫기
for (const t of ['다음', '다음', '시작하기', '건너뛰기']) await tap(t, `tour ${t}`);
await shot('eval_04c-plan-timeline');
await page.mouse.wheel(0, 380);
await page.waitForTimeout(900);
await shot('eval_05c-plan-timeline-scrolled');

await tap('지도', 'card map');
await shot('eval_08b-map');
await page.keyboard.press('Escape').catch(() => {});
await page.waitForTimeout(800);

await tap('준비물', 'checklist tab');
await shot('eval_06c-checklist');
await tap('N빵 정산', 'split tab');
await shot('eval_09b-split');
await tap('포토북', 'photobook tab');
await shot('eval_10b-photobook');
await tap('일정', 'timeline tab');

// 코스 둘러보기
await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(3000);
await tap('코스 둘러보기', 'explore tab');
await shot('eval_07b-explore');
await tap('공동보관함', 'stash tab');
await shot('eval_11-stash');

writeFileSync(path.join(OUT, 'console3.json'), JSON.stringify(log, null, 2));
await browser.close();
console.log('done');
