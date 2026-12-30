/** v23.172 문구 폭 실측 — 05b 계속 무료 후보 · 06a 구분선 후보 (앱 폰트 그대로) */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const out = await p.evaluate(() => {
    const cands = ["라이브·공유·투표·준비물·지도·N빵 정산", "라이브·공유·투표·준비물·지도·N빵", "라이브 공유 투표 준비물 지도 N빵 정산", "공유·투표·준비물·라이브·지도·N빵 정산", "라이브·공유·투표·준비물·지도·정산", "라이브·공유·투표·준비물·N빵·지도", "라이브·공유·투표·준비물·지도·N빵 정산!"];
    const span = document.createElement('span');
    span.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-size:12px;font-weight:600;letter-spacing:normal';
    document.body.appendChild(span);
    const res = {};
    for (const c of cands) { span.textContent = c; res[c] = Math.round(span.getBoundingClientRect().width * 10) / 10; }
    const fam = getComputedStyle(document.body).fontFamily;
    span.style.fontWeight = '700';
    const res700 = {};
    span.style.letterSpacing='-0.02em'; const resTight={}; for (const c of cands) { span.textContent=c; resTight[c]=Math.round(span.getBoundingClientRect().width*10)/10; } span.style.letterSpacing='normal';
    for (const c of cands.slice(0, 2)) { span.textContent = c; res700[c] = Math.round(span.getBoundingClientRect().width * 10) / 10; }
    return { fam, res, res700, resTight };
  });
  console.log(JSON.stringify(out, null, 1));
} finally {
  await browser.close();
  if (server) await server.close();
}
