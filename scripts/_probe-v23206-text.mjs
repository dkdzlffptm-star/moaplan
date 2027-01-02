import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(800);
const cands = [
  '3회째 백업 — 계정 연결하면 기기 바꿔도 이어서 써요',
  '3회째 백업 — 계정 연결하면 기기 바꿔도 이어서',
  '3회째 — 계정 연결하면 기기 바꿔도 이어서',
  '3회째 백업 — 계정 연결하면 어디서든 이어서 써요',
  '3회째 백업 — 계정 연결하면 새 기기에서도 이어서',
  '3회째 백업 — 계정 연결하면 기기 바꿔도 이어져요',
  '3회째 백업 — 계정으로 옮기면 기기 바꿔도 이어서',
  '3회째 백업 — 계정 연결하면 어디서든 이어져요',
];
const out = await p.evaluate((list) => {
  const box = document.createElement('div');
  box.className = 'text-[12px] font-bold leading-[17px]';
  box.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;';
  document.body.appendChild(box);
  const measure = (text, width, withTime) => {
    const s = document.createElement('span');
    s.style.cssText = `display:block;width:${width}px;white-space:normal;word-break:keep-all;`;
    s.textContent = text;
    if (withTime) {
      const tm = document.createElement('span');
      tm.className = 'whitespace-nowrap text-[10.5px] font-bold tabular-nums';
      tm.textContent = '\u00A0· 12:34:56';
      s.appendChild(tm);
    }
    box.appendChild(s);
    const h = s.getBoundingClientRect().height;
    const r = document.createRange();
    r.selectNodeContents(s);
    const rects = [...r.getClientRects()].map((x) => Math.round(x.width));
    box.removeChild(s);
    return { h: Math.round(h), lines: Math.round(h / 17), widths: rects };
  };
  return list.map((t) => ({
    t,
    w294: measure(t, 294, false), w294t: measure(t, 294, true),
    w260: measure(t, 260, false), w260t: measure(t, 260, true),
  }));
}, cands);
for (const o of out) console.log(JSON.stringify(o));
await browser.close();
if (server) await server.close().catch(() => undefined);
