/**
 * v23.162 실측 프로브(데모) — ① 06 마이 게스트 용어·꺾쇠(저장 방식·앱 버전) ② 04b 홈 통계 중복(같음/다름)
 *   ③ 05b 페이월 320px 비교표 넘침 실측 · 펼침 페이드가 글줄을 가로지르는지(390) ④ 영문 로케일 게스트 칩.
 *   node scripts/_v23161_probe.mjs [tag]
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'run';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23161-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, me: {}, home: {}, paywall: {}, en: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  await p.waitForTimeout(700);
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);

  /* ① 06 마이 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  out.me = await p.evaluate(() => {
    const rowInfo = (el) => {
      if (!el) return null;
      const svgs = [...el.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? ''));
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), chevrons: svgs.filter((c) => /chevron-right/.test(c)).length, svgs: svgs.length };
    };
    const rows = [...document.querySelectorAll('button')].map(rowInfo).filter((r) => r && /데이터 저장 방식|앱 버전/.test(r.text));
    const acct = document.querySelector('[data-testid="me-account-actions"]');
    const acctRows = acct ? [...acct.querySelectorAll('button')].map(rowInfo) : [];
    const del = acct ? [...acct.querySelectorAll('button')].find((b) => /삭제|탈퇴/.test(b.innerText ?? '')) : null;
    return { rows, acctRows, deleteText: del ? (del.innerText ?? '').replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth };
  });
  await p.evaluate(() => document.querySelector('[data-testid="me-advanced-body"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, `me-advanced-${TAG}-390.png`) });
  await p.evaluate(() => document.querySelector('[data-testid="me-account-actions"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, `me-account-${TAG}-390.png`) });

  /* ② 홈 통계: 예시만 → 내 일정 1건 추가(같음) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  out.home.sample = await p.evaluate(() => {
    const st = document.querySelector('[data-testid="home-stats"]');
    return st ? { text: (st.innerText ?? '').replace(/\s+/g, ' ').trim(), mode: st.getAttribute('data-mode'), cw: st.clientWidth, sw: st.scrollWidth } : null;
  });
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(250);
    }
  }
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  out.home.ownEqual = await p.evaluate(() => {
    const st = document.querySelector('[data-testid="home-stats"]');
    return st ? { text: (st.innerText ?? '').replace(/\s+/g, ' ').trim(), mode: st.getAttribute('data-mode'), cw: st.clientWidth, sw: st.scrollWidth } : null;
  });
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(SHOT, `home-own-${TAG}-390.png`) });

  /* ③ 페이월: 390/360/320 + 펼침 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const R = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
      const spans = [...li.querySelectorAll('span')];
      const rowSpan = li.querySelector(':scope > span');
      const cs = rowSpan ? getComputedStyle(rowSpan) : null;
      return {
        text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height),
        cw: rowSpan?.clientWidth ?? null, sw: rowSpan?.scrollWidth ?? null,
        liCW: li.clientWidth, liSW: li.scrollWidth, ws: cs?.whiteSpace ?? null,
      };
    });
    const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    let fade = null;
    if (sticky) {
      const b = sticky.getBoundingClientRect();
      const cs = getComputedStyle(sticky, '::before');
      fade = { stickyTop: Math.round(b.top), stickyH: Math.round(b.height), content: cs.content, h: cs.height, top: cs.top, bg: cs.backgroundImage.slice(0, 90) };
    }
    return {
      dialog: R(dlg), dialogW: Math.round(dr?.width ?? 0), visLen: (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim().length,
      cells, overflows: [...(dlg?.querySelectorAll('*') ?? [])].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).slice(0, 8).map((e) => ({ tag: e.tagName, tid: e.getAttribute('data-testid') ?? '', cls: String(e.className ?? '').slice(0, 70), cw: e.clientWidth, sw: e.scrollWidth, text: (e.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) })),
      scrollW: document.documentElement.scrollWidth, fade, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
      scrollGap: dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(200);
    out.paywall[`closed-${w}`] = await readPay();
    await p.screenshot({ path: path.join(SHOT, `paywall-closed-${TAG}-${w}.png`) });
  }
  /* 320 펼침: 넘침·가로 스크롤 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(600);
  out.paywall['open-320'] = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-320.png`) });
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
  await p.waitForTimeout(500);
  out.paywall['open-320-bottom'] = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-320-bottom.png`) });

  /* 390 펼침: 펼친 직후 자동 스크롤 상태 → 위로 올렸을 때(수동 스크롤) 페이드 띠와 글줄 교차 측정 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(700);
  const bandProbe = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    if (!dlg || !sticky) return null;
    const st = sticky.getBoundingClientRect();
    const bandTop = st.top - 20;
    const bandBottom = st.top;
    const hits = [];
    const walker = document.createTreeWalker(dlg, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const txt = (n.textContent ?? '').trim();
      if (!txt) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const rect of [...r.getClientRects()]) {
        if (rect.height <= 0) continue;
        if (rect.bottom > bandTop && rect.top < bandBottom) {
          hits.push({ text: txt.slice(0, 70), top: Math.round(rect.top), bottom: Math.round(rect.bottom), overlap: Math.round(Math.min(rect.bottom, bandBottom) - Math.max(rect.top, bandTop)) });
        }
      }
    }
    return { scrollTop: Math.round(dlg.scrollTop), scrollGap: Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight), bandTop: Math.round(bandTop), bandBottom: Math.round(bandBottom), hits: hits.slice(0, 8) };
  });
  out.paywall['open-390'] = await readPay();
  out.paywall['open-390'].bandLines = await bandProbe();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-390.png`) });
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(450);
  out.paywall['open-390-top'] = await readPay();
  out.paywall['open-390-top'].bandLines = await bandProbe();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-top-${TAG}-390.png`) });
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = dlg.scrollHeight; });
  await p.waitForTimeout(500);
  out.paywall['open-390-bottom'] = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-390-bottom.png`) });
  /* 360 펼침 자동 스크롤 상태 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(450);
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) { d.open = false; d.open = true; } });
  await p.waitForTimeout(700);
  out.paywall['open-360'] = await readPay();
  out.paywall['open-360'].bandLines = await bandProbe();
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-360.png`) });
  await ctx.close();

  /* ④ 영문 로케일 게스트 칩 */
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
  await ctx2.addInitScript(() => {
    try {
      for (const [k, v] of Object.entries({
        'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
        'moaplan.lang.v1': 'en', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
      })) localStorage.setItem(k, v);
    } catch { /* ignore */ }
  });
  await ctx2.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx2.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p2 = await ctx2.newPage();
  await enterGuest(p2);
  await p2.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p2.waitForTimeout(1400);
  out.en = await p2.evaluate(() => {
    const card = document.querySelector('[data-testid="me-profile-card"]');
    const head = card?.querySelector('div');
    const name = head?.querySelector('h2')?.innerText ?? null;
    const chips = [...(head?.querySelectorAll('span') ?? [])].map((s) => (s.innerText ?? '').trim()).filter(Boolean).slice(0, 4);
    const adv = document.querySelector('[data-testid="me-advanced-toggle"]'); if (adv) adv.click();
    return { name, chips, scrollW: document.documentElement.scrollWidth };
  });
  await p2.waitForTimeout(500);
  await p2.evaluate(() => document.querySelector('[data-testid="me-profile-card"]')?.scrollIntoView({ block: 'start' }));
  await p2.waitForTimeout(250);
  await p2.screenshot({ path: path.join(SHOT, `me-en-${TAG}-390.png`) });
  await ctx2.close();
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
writeFileSync(path.join(ROOT, 'qa-results', `_v23161_probe_${TAG}.json`), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
