import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const deps = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu','/workspace/.tools/chromedeps/lib/x86_64-linux-gnu','/workspace/.tools/libs/usr/lib/x86_64-linux-gnu','/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter(existsSync);
process.env.LD_LIBRARY_PATH = [...deps, process.env.LD_LIBRARY_PATH ?? ''].join(':');
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await ctx.addInitScript(() => { try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch {} });
  const p = await ctx.newPage();
  await p.setContent(`<div id="dlg" style="height:544px;overflow:auto;position:relative"><div style="height:800px"></div><div id="line" style="font:12px/17px sans-serif">hello</div><div style="height:800px"></div></div>`);
  const r = await p.evaluate(() => {
    const d = document.getElementById('dlg'); const l = document.getElementById('line');
    const out = {};
    out.at0 = l.getBoundingClientRect().top;
    d.scrollTop = 100;
    out.rightAfter = l.getBoundingClientRect().top;
    return new Promise((res) => requestAnimationFrame(() => { out.inRafAfterSet = l.getBoundingClientRect().top; d.scrollTop = 200; out.inRafAfterSet2 = l.getBoundingClientRect().top; res(out); }));
  });
  console.log(r);
} finally { await browser.close(); }
