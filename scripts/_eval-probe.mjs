import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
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
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', userAgent: MOBILE_UA, storageState: STATE });
const page = await ctx.newPage();
await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(4000);
const info = await page.evaluate(() => {
  const res = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode.textContent?.trim() ?? '';
    if (t.includes('성수동')) {
      let el = walk.currentNode.parentElement;
      const chain = [];
      for (let i = 0; i < 6 && el; i++, el = el.parentElement) {
        const r = el.getBoundingClientRect();
        chain.push({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 60), role: el.getAttribute('role'), pe: getComputedStyle(el).pointerEvents, box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] });
      }
      res.push({ text: t.slice(0, 40), chain });
    }
  }
  return res;
});
console.log(JSON.stringify(info, null, 1).slice(0, 4000));
await browser.close();
