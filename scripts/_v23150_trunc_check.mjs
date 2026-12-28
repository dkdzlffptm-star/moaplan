import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v); });
const p = await ctx.newPage();
await p.goto('https://moaplan-app.vercel.app/', { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
if (await enter.count()) { await enter.click().catch(() => {}); await p.waitForTimeout(1800); }
if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => {}); await p.waitForTimeout(2400); }
await p.goto('https://moaplan-app.vercel.app/#/me', { waitUntil: 'networkidle' }).catch(() => {});
await p.waitForTimeout(1800);
await p.getByText(/팀 패스/).first().click().catch(() => {});
await p.waitForTimeout(1500);
for (const w of [390, 360]) {
  await p.setViewportSize({ width: w, height: w === 390 ? 844 : 800 });
  await p.waitForTimeout(450);
  const m = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-pass-free-box"]');
    const sp = el?.querySelector('span:nth-child(2)');
    const r = sp?.getBoundingClientRect();
    return { boxW: Math.round(el?.getBoundingClientRect().width || 0), boxH: Math.round(el?.getBoundingClientRect().height || 0), spanW: Math.round(r?.width || 0), sw: sp?.scrollWidth, cw: sp?.clientWidth, text: sp?.textContent };
  });
  console.log(w, JSON.stringify(m));
}
await b.close();
