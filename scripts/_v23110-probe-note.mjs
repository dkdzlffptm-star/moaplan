import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const ROOT = process.cwd();
{ const deps=['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib/x86_64-linux-gnu']; const extra=['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu',...deps].filter(d=>existsSync(d)); const cur=String(process.env.LD_LIBRARY_PATH??''); const add=extra.filter(d=>!cur.includes(d)); if(add.length) process.env.LD_LIBRARY_PATH=[...add,cur].filter(Boolean).join(':'); }
const BASE='http://127.0.0.1:4173';
const server = await fetch(BASE).then(()=>true).catch(()=>false) ? null : await preview({ root: ROOT, preview:{host:'127.0.0.1',port:4173,strictPort:true}, logLevel:'warn'});
const browser = await chromium.launch({ args:['--no-sandbox','--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:2, isMobile:true, hasTouch:true, locale:'ko-KR', timezoneId:'Asia/Seoul' });
const p = await ctx.newPage();
await p.goto(`${BASE}/`, { waitUntil:'networkidle' });
const TEXTS = {
  old: '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요',
  new: '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요',
};
for (const w of [390, 360]) {
  await p.setViewportSize({ width: w, height: 844 });
  for (const [k, t] of Object.entries(TEXTS)) {
    const r = await p.evaluate(({ t }) => {
      const d = document.createElement('div');
      d.className = 'px-1 text-[13px] font-semibold leading-snug text-[#7A5A12]';
      d.style.cssText = `width:${window.innerWidth - 56}px; position:absolute; left:0; top:0; visibility:hidden;`;
      d.textContent = t;
      document.body.appendChild(d);
      const h = d.getBoundingClientRect().height;
      const lh = parseFloat(getComputedStyle(d).lineHeight);
      d.remove();
      return { h: Math.round(h), lh, lines: Math.round(h / lh) };
    }, { t });
    console.log(w, k, JSON.stringify(r));
  }
}
await ctx.close(); await browser.close(); if(server) await server.close();
