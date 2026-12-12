/**
 * 외부 AI 평가용 대표 화면 캡처 2차 (라이브 0.8.24, 390×844).
 * 게스트 세션을 state.json에 저장해 재사용한다.
 */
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

const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: MOBILE_UA,
  ...(existsSync(STATE) ? { storageState: STATE } : {}),
});
const page = await ctx.newPage();
const log = { console: [], http: [] };
page.on('console', (m) => m.type() === 'error' && log.console.push(m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.http.push(`${r.status()} ${r.url().slice(0, 160)}`));

const shot = async (label) => {
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, `${label}.png`) });
  const txt = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 3000));
  writeFileSync(path.join(OUT, `${label}.txt`), txt);
  console.log(`[shot] ${label}`);
};

const tap = async (text, label = text) => {
  try {
    await page.getByText(text, { exact: false }).first().click({ timeout: 6000 });
    console.log(`[tap ok] ${label}`);
    await page.waitForTimeout(1800);
  } catch (e) {
    console.log(`[tap FAIL] ${label}: ${String(e).split('\n')[0].slice(0, 120)}`);
  }
};

await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
await page.waitForTimeout(5000);
if (await page.getByText('로그인 없이 둘러보기').count()) {
  await tap('로그인 없이 둘러보기', 'browse');
  await page.waitForTimeout(4000);
}
await shot('eval_02b-home');
await ctx.storageState({ path: STATE });

await tap('성수동 실내 데이트', 'sample plan');
await shot('eval_03b-plan-open');
await tap('다음', 'tour next1');
await tap('다음', 'tour next2');
await tap('시작하기', 'tour done');
await shot('eval_04b-plan-timeline');
await page.mouse.wheel(0, 380);
await page.waitForTimeout(900);
await shot('eval_05b-plan-timeline-scrolled');

// 지도 보기
await tap('지도', 'map button');
await shot('eval_08-map');
await page.keyboard.press('Escape').catch(() => {});

await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(3000);
await tap('성수동 실내 데이트', 'reopen plan');
await page.waitForTimeout(1500);
await tap('준비물', 'checklist tab');
await shot('eval_06b-checklist');
await tap('N빵 정산', 'split tab');
await shot('eval_09-split');
await tap('포토북', 'photobook tab');
await shot('eval_10-photobook');

writeFileSync(path.join(OUT, 'console2.json'), JSON.stringify(log, null, 2));
await browser.close();
console.log('done');
