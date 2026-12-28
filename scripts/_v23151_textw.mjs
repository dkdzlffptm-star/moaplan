import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
const res = await p.evaluate(() => {
  const strs = [
    '카톡 투표·구글 시트 대신 — 한도 없이 파일로',
    '카톡 투표·구글 시트 대신 — 정산 리포트를 파일로',
    '카톡 투표·구글 시트 대신, 정산은 파일로 남겨요',
    '카톡 투표·구글 시트 대신 — 일정·투표·정산이 한 링크에',
    '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지',
    '카톡 투표·구글 시트 대신 — 한도 없이 정산 파일로',
    '견본 · 무료 비교 · 이용 안내 (가격·환불)',
    '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)',
    '무료 비교 · 견본 · 이용 안내 (가격·결제·환불)',
    '견본 · 무료 비교 · 이용 안내 (가격·결제·환불) ▾',
    '자세한 이용 안내 · 견본 · 무료 비교 (가격·환불)',
    '포토북 사진 담기 · 30장 → 무제한',
    '지도 크게 보기',
    'Day 1 동선 지도',
    '지도에 1곳',
  ];
  const out = {};
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:nowrap;visibility:hidden';
  document.body.appendChild(d);
  for (const s of strs) {
    out[s] = {};
    for (const [w, fw] of [[700, '700'], [800, '800'], [600, '600']]) {
      const sp = document.createElement('span');
      sp.style.cssText = `font-size:12px;font-weight:${fw};letter-spacing:normal`;
      sp.textContent = s;
      d.appendChild(sp);
      out[s][fw] = Math.round(sp.getBoundingClientRect().width * 10) / 10;
      d.removeChild(sp);
    }
  }
  return { font: getComputedStyle(document.body).fontFamily, out };
});
console.log(res.font);
for (const [k, v] of Object.entries(res.out)) console.log(v['600'], v['700'], v['800'], k);
await browser.close().catch(() => undefined);
if (server) await server.close().catch(() => undefined);
