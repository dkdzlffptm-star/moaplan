/** v23.110 라이브 프로브 — 360·390 홈 카드 배지 줄바꿈 실측 + 게스트 정리(delete_my_account) */
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';

const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
process.env.LD_LIBRARY_PATH = [...[sysroot, ...deps].filter((d) => existsSync(d)), String(process.env.LD_LIBRARY_PATH ?? '')].join(':');
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ready) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(3200);
  for (let i = 0; i < 15; i += 1) {
    const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    if (cards > 0) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(700);
  for (const [w, h] of [[360, 800], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(600);
    const m = await p.evaluate(() => {
      const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left * 10) / 10, r: Math.round(b.right * 10) / 10, t: Math.round(b.top * 10) / 10, b: Math.round(b.bottom * 10) / 10, w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 }; };
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      return {
        scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
        cards: cards.map((card) => {
          const h3 = card.querySelector('h3');
          const topRow = h3?.closest('.min-w-0')?.parentElement?.querySelector('.flex.items-center');
          const row = h3?.parentElement?.parentElement?.firstElementChild;
          const pollEl = card.querySelector('[data-testid="plan-card-poll-zero"]') ?? card.querySelector('[data-testid="plan-card-poll-badge"]');
          const peopleEl = card.querySelector('[data-testid="plan-card-people-zero"]') ?? card.querySelector('[data-testid="plan-card-people-badge"]');
          const ex = card.querySelector('[data-testid="plan-example-badge"]');
          const meta = ex?.parentElement;
          const top = row ? [...row.children].map((c) => ({ cls: c.className.slice(0, 36), txt: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), ...r(c) })) : [];
          const cluster = pollEl?.parentElement;
          return {
            title: h3?.innerText ?? '', card: r(card), rowChildren: top, cluster: r(cluster),
            poll: { ...r(pollEl), txt: (pollEl?.innerText ?? '').replace(/\s+/g, ' ').trim() },
            people: { ...r(peopleEl), txt: (peopleEl?.innerText ?? '').replace(/\s+/g, ' ').trim() },
            sameRow: pollEl && peopleEl ? Math.abs(r(pollEl).t - r(peopleEl).t) <= 2 : null,
            ex: r(ex), meta: r(meta),
            metaKids: meta ? [...meta.children].map((c) => ({ txt: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), ...r(c) })) : [],
            exSameLine: ex && meta ? Math.abs(r(ex).t - r(meta).t) <= 4 : null,
          };
        }),
      };
    });
    console.log(`\n== live home ${w} ==`);
    console.log(JSON.stringify(m, null, 1));
  }
  const title = await p.title();
  console.log('title', title);
} finally {
  /* 게스트 정리 — localStorage 토큰으로 delete_my_account */
  const token = await p.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
      const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
      return v?.access_token ?? v?.currentSession?.access_token ?? null;
    } catch { return null; }
  }).catch(() => null);
  if (token) {
    const txt = require('node:fs').readFileSync('/workspace/work/moaplan/.env', 'utf8');
    const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
    const res = await fetch(`${get('VITE_SUPABASE_URL')}/rest/v1/rpc/delete_my_account`, {
      method: 'POST', headers: { apikey: get('VITE_SUPABASE_ANON_KEY'), Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
    }).catch(() => null);
    console.log('cleanup', res?.status);
  } else console.log('cleanup skip (no token)');
  await browser.close().catch(() => undefined);
}
