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
const shot = async (label) => {
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT, `${label}.png`) });
  writeFileSync(path.join(OUT, `${label}.txt`), await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 4000)));
  console.log(`[shot] ${label}`);
};
const tap = async (text, label = text) => {
  try {
    const loc = page.locator('button:visible, a:visible, [role="button"]:visible').filter({ hasText: text }).first();
    await loc.click({ timeout: 6000 });
    console.log(`[tap ok] ${label}`);
    await page.waitForTimeout(1500);
  } catch (e) {
    console.log(`[tap FAIL] ${label}: ${String(e).split('\n')[0].slice(0, 120)}`);
  }
};

await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(4500);
await tap('성수동', 'open sample plan');
await page.waitForTimeout(1200);
for (const t of ['건너뛰기', '닫기', '확인']) await tap(t, `dismiss ${t}`);
await page.keyboard.press('Escape').catch(() => {});
await shot('eval_12-timeline-clean');
await page.mouse.wheel(0, 300);
await page.waitForTimeout(900);
await shot('eval_13-timeline-clean2');

// 해외(오사카) 일정도 한 장
await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(3000);
await tap('오사카', 'open osaka plan');
await page.waitForTimeout(1500);
for (const t of ['건너뛰기', '닫기']) await tap(t, `dismiss ${t}`);
await shot('eval_14-osaka-timeline');
await browser.close();
console.log('done');
