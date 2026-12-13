import { preview } from 'vite';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: process.cwd(), preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout','1'); localStorage.setItem('moaplan.lang.v1','ko'); localStorage.setItem('moaplan.profile.skip','1'); } catch {} });
const page = await ctx.newPage();
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click().catch(()=>{});
await page.waitForTimeout(1500);
await page.getByRole('button', { name: /팀 패스/ }).first().click().catch(()=>{});
await page.waitForTimeout(1000);
const out = await page.evaluate(() => {
  const h = [...document.querySelectorAll('h2,p,span')].find((e) => e.innerText.includes('3,900원으로'));
  const ved = [...document.querySelectorAll('li,span,p')].find((e) => e.innerText.includes('비밀번호'));

  const body = getComputedStyle(document.body);
  // 이 요소에서 실제로 줄이 갈린 위치를 문자 단위로 확인
  const lines = (el) => {
    const t = el.firstChild; if (!t || t.nodeType !== 3) return ['(non-text)'];
    const text = t.textContent; const res = []; let cur = ''; let lastTop = null; let lastRight=null;
    for (let i = 0; i < text.length; i += 1) {
      const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
      const rect = r.getBoundingClientRect(); if (!rect.height) { cur += text[i]; continue; }
      if (lastTop !== null && Math.abs(rect.top - lastTop) > 2) { res.push(cur); cur = ''; }
      cur += text[i]; lastTop = rect.top; lastRight = rect.right;
    }
    if (cur) res.push(cur); return res;
  };
  return {
    bodyWordBreak: body.wordBreak, bodyOverflowWrap: body.overflowWrap,
    benefit: ved ? { text: ved.innerText.slice(0,60), lines: lines(ved) } : null,
    docOverflow: document.documentElement.scrollWidth - innerWidth,
    head: h ? { text: h.innerText.slice(0, 40), wb: getComputedStyle(h).wordBreak, ow: getComputedStyle(h).overflowWrap, lines: lines(h) } : null,
  };
});
console.log(JSON.stringify(out, null, 1));
// 공유 시트 부제 · 정산 환율 줄
await page.keyboard.press('Escape').catch(()=>{});
await page.waitForTimeout(400);
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.getByText('오사카 2박 3일 먹방', { exact: false }).first().click();
await page.waitForTimeout(1400);
await page.getByRole('button', { name: /공유/ }).first().click().catch(()=>{});
await page.waitForTimeout(900);
const share = await page.evaluate(() => {
  const p = [...document.querySelectorAll('p')].find((e) => e.innerText.includes('링크를 아는 사람은'));
  const lines = (el) => { const t = el.firstChild; if (!t) return [String(el.innerText)]; const text = t.textContent; const res=[]; let cur=''; let lastTop=null;
    for (let i=0;i<text.length;i+=1){ const r=document.createRange(); r.setStart(t,i); r.setEnd(t,i+1); const rect=r.getBoundingClientRect(); if(!rect.height){cur+=text[i];continue;} if(lastTop!==null&&Math.abs(rect.top-lastTop)>2){res.push(cur);cur='';} cur+=text[i]; lastTop=rect.top; } if(cur)res.push(cur); return res; };
  return p ? { lines: lines(p) } : null;
});
console.log('share', JSON.stringify(share));
await page.keyboard.press('Escape').catch(()=>{});
await page.waitForTimeout(400);
await page.getByTestId('plan-subtab-split').click().catch(()=>{});
await page.waitForTimeout(1000);
const fx = await page.evaluate(() => {
  const p = document.querySelector('[data-testid="expense-fx-now"]');
  const lines = (el) => { const arr=[]; el.childNodes.forEach(()=>{}); const t=el.firstChild; if(!t) return [el.innerText]; const text=t.textContent; let cur=''; let lastTop=null;
    for(let i=0;i<text.length;i+=1){ const r=document.createRange(); r.setStart(t,i); r.setEnd(t,i+1); const rect=r.getBoundingClientRect(); if(!rect.height){cur+=text[i];continue;} if(lastTop!==null&&Math.abs(rect.top-lastTop)>2){arr.push(cur);cur='';} cur+=text[i]; lastTop=rect.top; } if(cur)arr.push(cur); return arr; };
  return p ? { text: p.innerText, lines: lines(p) } : null;
});
console.log('fx', JSON.stringify(fx));
await browser.close();
if (server) await server.close();
