import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const ROOT = process.cwd();
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ko-KR' });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const r = await p.evaluate(() => {
    const measure = (text, fs, weight) => {
      const s = document.createElement('span');
      s.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-size:${fs}px;font-weight:${weight};font-family:Pretendard,system-ui,sans-serif;`;
      s.textContent = text;
      document.body.appendChild(s);
      const w = Math.round(s.getBoundingClientRect().width * 10) / 10;
      s.remove();
      return w;
    };
    return {
      label: measure('게스트 일정', 12, 600),
      labelNarrow: measure('게스트 일정', 11.5, 600),
      st1: measure('1/2 백업 저장 전', 11.5, 700),
      st2: measure(' → ', 11.5, 700),
      st3: measure('2/2 로그인 → 복원', 11.5, 700),
      cta: measure('백업 파일 저장', 12, 700),
      stateLong: measure('아직 백업한 적 없어요 · 한 번 받아 두면 새 기기에서도 이어가요', 12, 600),
    };
  });
  console.log(JSON.stringify(r, null, 1));
  console.log('total inner estimate:', Math.round(20 + 6 + r.label + 6 + 24 + 4 + r.st1 + r.st2 + r.st3 + 6 + r.cta));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
