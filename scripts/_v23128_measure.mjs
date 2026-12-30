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
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
await p.setContent('<div id="x" style="font-family: Pretendard, -apple-system, system-ui, sans-serif; font-size:13.5px; font-weight:600; position:absolute; white-space:nowrap; visibility:hidden"></div>');
const res = await p.evaluate(() => {
  const el = document.getElementById('x');
  const cands = [
    '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 계정에 옮겨 두세요',
    '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원',
    '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 옮겨 두세요',
    '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 이어요',
    '일정이 쌓였어요 — 백업·로그인·복원으로 옮겨요',
    '일정이 쌓였어요 — 백업 → 로그인 → 복원으로 옮겨 두세요',
    '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원 (계정으로)',
    '일정 2개 — 백업 파일 저장 → 로그인 → 복원으로 계정에 옮겨 두세요',
  ];
  return cands.map((t) => { el.textContent = t; return { t, w: Math.round(el.getBoundingClientRect().width * 10) / 10 }; });
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
