/**
 * 외부 AI 평가용 대표 화면 캡처 (라이브 0.8.24, 390×844). 코드 수정·배포 없음.
 * 사용: node scripts/_eval-shots.mjs
 */
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(ROOT, 'qa-results/external-eval');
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
});
const page = await ctx.newPage();
const log = { console: [], http: [] };
page.on('console', (m) => m.type() === 'error' && log.console.push(m.text().slice(0, 300)));
page.on('response', (r) => r.status() >= 400 && log.http.push(`${r.status()} ${r.url().slice(0, 160)}`));

const shot = async (label) => {
  await page.waitForTimeout(600);
  const p = path.join(OUT, `${label}.png`);
  await page.screenshot({ path: p });
  const txt = await page.evaluate(() => document.body.innerText.replace(/\n{2,}/g, '\n').slice(0, 3000));
  writeFileSync(path.join(OUT, `${label}.txt`), txt);
  console.log(`[shot] ${label}`);
  return p;
};

const tap = async (text, label = text) => {
  try {
    const el = page.getByText(text, { exact: false }).first();
    await el.click({ timeout: 5000 });
    console.log(`[tap ok] ${label}`);
    await page.waitForTimeout(1800);
  } catch (e) {
    console.log(`[tap FAIL] ${label}: ${String(e).slice(0, 160)}`);
  }
};

await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 45000 }).catch(() => page.goto(BASE + '/'));
await page.waitForTimeout(4000);
await shot('eval_01-first-open');

await tap('둘러보기', 'browse');
await shot('eval_02-home');

await tap('성수동 실내 데이트', 'sample plan');
await shot('eval_03-plan-tour');
await tap('다음', 'tour next1');
await tap('다음', 'tour next2');
await tap('시작하기', 'tour done');
await shot('eval_04-plan-timeline');

// 타임라인 카드가 보이도록 살짝 스크롤
await page.mouse.wheel(0, 420);
await page.waitForTimeout(800);
await shot('eval_05-plan-timeline-scrolled');

// 준비물 탭
await tap('준비물', 'checklist tab');
await shot('eval_06-checklist');

// 마이/홈으로 돌아가 코스 둘러보기
await page.goto(BASE + '/', { waitUntil: 'networkidle' }).catch(() => {});
await page.waitForTimeout(2500);
await tap('코스 둘러보기', 'explore tab');
await shot('eval_07-explore');

writeFileSync(path.join(OUT, 'console.json'), JSON.stringify(log, null, 2));
await browser.close();
console.log('done');
