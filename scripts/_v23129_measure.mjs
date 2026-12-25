import { chromium } from 'playwright';
import { preview } from 'vite';
const server = await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4176, strictPort: true }, logLevel: 'error' });
const b = await chromium.launch({ args: ['--no-sandbox'] });
const p = await b.newPage();
await p.goto('http://127.0.0.1:4176/');
await p.evaluate(() => document.fonts.ready).catch(()=>{});
const r = await p.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d');
  c.font = '400 13px Pretendard, sans-serif';
  const cands = [
    '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료',
    '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료',
    '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 끝',
    '복원하면 계정에 남아요 — 홈에서 새 일정을 확인해요',
    '복원해야 계정에 남아요 — 홈에 새 일정이 보이면 완료예요',
    '복원하면 계정에 남아요 — 홈에 새 일정이 보여요',
    '복원해야 계정에 남아요 — 홈에 새 일정이 보여요',
    '복원 뒤 홈에 새 일정이 보이면 완료예요',
  ];
  return cands.map(s => [Math.round(c.measureText(s).width), s]);
});
console.log(JSON.stringify(r, null, 1));
await b.close(); await server.close();
