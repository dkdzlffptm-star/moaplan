/** v23.165 실측 프로브 — 텍스트 폭 후보 측정 (프리뷰 데모) */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync } from 'node:fs';
import path from 'node:path';

process.env.LD_LIBRARY_PATH = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync).concat(String(process.env.LD_LIBRARY_PATH ?? '')).join(':');
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(500);
const res = await p.evaluate(() => {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-9999px;top:0;white-space:nowrap;';
  document.body.appendChild(host);
  const measure = (text, cls) => {
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    host.appendChild(s);
    const w = s.getBoundingClientRect().width;
    host.removeChild(s);
    return Math.round(w * 10) / 10;
  };
  const chip = 'text-[12px] font-semibold';
  const labels = [
    '1→2 450m · 도보 7~8분', '2→3 300m · 도보 5~6분',
    '1→2 직선 450m · 도보 7~8분', '2→3 직선 300m · 도보 5~6분',
    '1→2 직선 450m', '2→3 직선 300m', '1→2 직선 450m · 도보 7~8분',
    '1→2 450m · 도보 약 7~8분', '1→2 직선 450m · 도보 약 7~8분',
    '1→2 450m·추정', '1→2 450m · 추정 7~8분',
    '1→2 추정 450m · 도보 7~8분',
    '1→2 직선 450m · 도보 7~8', '1→2 직선450m·도보7~8분',
    '1→2 450m (직선)', '1→2 직선 450m · 도보 7~8분',
    '1→2 450m · 도보 7~8분(추정)', '1→2 450m 추정 · 도보 7~8분',
  ];
  const out = {};
  for (const l of labels) out[l] = measure(l, chip);
  const out2 = {
    date: measure('1.20 (수) ~ 1.22 (금) · 2박 3일 · 일본 오사카', 'text-[13px] font-medium'),
    dateNo: measure('1.20 (수) ~ 1.22 (금) · 2박 3일', 'text-[13px] font-medium'),
    dst: measure(' · 일본 오사카', 'text-[13px] font-medium'),
    dstShort: measure(' · 오사카', 'text-[13px] font-medium'),
    dstOnly: measure('일본 오사카', 'text-[13px] font-semibold'),
    pricing: measure('카톡 투표·구글 시트 대신 — ', 'text-[12px]'),
    pricing2: measure('한도 없이, 정산 파일까지', 'text-[12px] font-extrabold'),
    pricingNoDash: measure('카톡 투표·구글 시트 대신', 'text-[12px]'),
    pricingLine: measure('카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지', 'text-[12px]'),
  };
  return { out, out2, font: getComputedStyle(document.body).fontFamily };
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
if (server) await server.close();
