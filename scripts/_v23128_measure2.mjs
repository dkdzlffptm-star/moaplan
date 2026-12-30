import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.fonts.ready);
  const res = await p.evaluate(() => {
    const el = document.createElement('div');
    el.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font-family:Pretendard,Apple SD Gothic Neo,system-ui,sans-serif;font-size:13.5px;font-weight:600;letter-spacing:0';
    document.body.appendChild(el);
    const cands = [
      '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 계정에 옮겨 두세요',
      '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원',
      '일정이 쌓였어요 — 백업 → 로그인 → 복원',
      '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 옮겨요',
      '일정이 쌓였어요 · 백업 파일 저장 → 로그인 → 복원',
      '일정이 쌓였어요 — 백업 저장·로그인·복원으로 옮겨요',
      '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 계정에',
      '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원 (계정으로)',
      '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 옮겨 두세요',
    ];
    const out = cands.map((t) => { el.textContent = t; return { t, w: Math.round(el.getBoundingClientRect().width * 10) / 10 }; });
    el.style.fontSize = '13px';
    const out13 = ['일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원'].map((t) => { el.textContent = t; return { t: t + ' @13', w: Math.round(el.getBoundingClientRect().width * 10) / 10 }; });
    el.style.fontSize = '12.5px';
    const out125 = ['일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원'].map((t) => { el.textContent = t; return { t: t + ' @12.5', w: Math.round(el.getBoundingClientRect().width * 10) / 10 }; });
    return [...out, ...out13, ...out125];
  });
  console.log(JSON.stringify(res, null, 1));
} finally {
  await browser.close();
  await server.close();
}
