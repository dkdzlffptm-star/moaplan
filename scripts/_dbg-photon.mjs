import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await ctx.newPage();
p.on('console', (m) => console.log('C', m.type(), m.text().slice(0, 200)));
await p.goto('https://dkdzlffptm-star.github.io/moaplan/', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(4000);
const out = await p.evaluate(async () => {
  const started = Date.now();
  try {
    const res = await fetch('https://photon.komoot.io/api/?q=Umeda%20Sky%20Building&limit=3&lang=en', { headers: { Accept: 'application/json' } });
    const text = await res.text();
    return { status: res.status, ms: Date.now() - started, len: text.length, head: text.slice(0, 200) };
  } catch (e) {
    return { error: String(e), ms: Date.now() - started };
  }
});
console.log(out);
await ctx.close();
await b.close();
