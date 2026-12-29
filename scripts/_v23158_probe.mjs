/**
 * v23.161 실측 프로브 — ① 05-guest-save-sheet Google 버튼(흰 바탕 통일) ② 05h 360 슬림 띠 날씨 문구
 *   ③ 05 접힘 페이월 '(정식 결제 후)' 메타 무게중심 ④ 00-home 히어로 화살표·예시 토글 문구
 *   라이브(Vercel) 또는 로컬 데모 어디든 BASE 로 지정 가능:
 *     LIVE_BASE=https://moaplan-app.vercel.app node scripts/_v23158_probe.mjs before
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const TAG = process.argv[2] || 'after';
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.LIVE_BASE ?? 'http://127.0.0.1:4173';
const inUse = BASE.includes('127.0.0.1') ? await fetch(BASE).then(() => true).catch(() => false) : true;
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const ENV = (() => {
  try {
    const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
    const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
    return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
  } catch { return {}; }
})();
const SHOT = path.join(ROOT, 'qa-results', 'v23158-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, base: BASE, paywall: {}, sheet: {}, compact: {}, me: {}, home: {} };
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let token = null;
let cleanup = 'skip';
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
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
  await p.waitForTimeout(2400);
  token = await p.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
      const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
      return v?.access_token ?? v?.currentSession?.access_token ?? null;
    } catch { return null; }
  });
  await p.evaluate(() => window.scrollTo(0, 0));

  /* ④ 00-home */
  out.home = await p.evaluate(() => {
    const hero = document.querySelector('[data-testid="home-hero"]');
    const heroSvgs = hero ? [...hero.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')) : [];
    const card = document.querySelector('[data-testid="plan-card"]');
    const cardSvgs = card ? [...card.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')) : [];
    const tg = document.querySelector('[data-testid="home-example-toggle"]');
    return {
      heroSvgCount: heroSvgs.length, heroChevronRight: heroSvgs.filter((c) => /chevron-right/.test(c)).length,
      cardSvgCount: cardSvgs.length, cardChevronRight: cardSvgs.filter((c) => /chevron-right/.test(c)).length,
      toggleText: (tg?.innerText ?? '').replace(/\s+/g, ' ').trim(), toggleExpanded: tg?.getAttribute('aria-expanded'),
      stats: (document.querySelector('[data-testid="home-stats"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      cards: document.querySelectorAll('[data-testid="plan-card"]').length, hero: Boolean(hero), scrollW: document.documentElement.scrollWidth,
    };
  });
  /* v23.161 ①② — 홈 히어로 2줄 제목 · 통계 분리 · 하단 백업 링크 */
  out.homeV158 = await p.evaluate(() => {
    const t = document.querySelector('[data-testid="home-hero-title"]') ?? document.querySelector('[data-testid="home-hero"] h3');
    let lines = [];
    if (t) {
      const walker = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
      let node; let cur = { text: '', top: null };
      while ((node = walker.nextNode())) {
        for (let i = 0; i < node.textContent.length; i += 1) {
          const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1);
          const rect = r.getBoundingClientRect(); if (!rect.height) continue;
          const top = Math.round(rect.top);
          if (cur.top === null || Math.abs(top - cur.top) > 3) { if (cur.text) lines.push(cur.text.trim()); cur = { text: '', top }; }
          cur.text += node.textContent[i];
        }
      }
      if (cur.text) lines.push(cur.text.trim());
    }
    const st = document.querySelector('[data-testid="home-stats"]');
    const hero = document.querySelector('[data-testid="home-hero"]');
    return {
      title: t ? { text: (t.innerText ?? '').trim(), lines, cw: t.clientWidth, sw: t.scrollWidth, h: Math.round(t.getBoundingClientRect().height), cls: String(t.className ?? ''), wrap: getComputedStyle(t).textWrap } : null,
      stats: st ? { text: (st.innerText ?? '').replace(/\s+/g, ' ').trim(), mode: st.getAttribute('data-mode'), cw: st.clientWidth, sw: st.scrollWidth, trunc: st.scrollWidth > st.clientWidth + 1 } : null,
      heroH: hero ? Math.round(hero.getBoundingClientRect().height) : null,
      footer: Boolean(document.querySelector('[data-testid="home-store-footer"]')),
      pwa: Boolean(document.querySelector('[data-testid="home-pwa-hint"]')),
      nudge: Boolean(document.querySelector('[data-testid="home-guest-backup-nudge"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });

  /* ⑥ 06a 마이 상단 Google 버튼(비교 기준) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  out.me = await p.evaluate(() => {
    const g = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      return { bg: cs.backgroundColor, color: cs.color, h: Math.round(r.height), w: Math.round(r.width), ring: cs.boxShadow.slice(0, 60), cls: String(el.className ?? '').slice(0, 160), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
    };
    return { login: g('me-backup-login'), save: g('me-backup-export'), restore: g('me-restore-file') };
  });
  /* v23.161 ③ — 06 저장소 줄 문구(고급 펼침) */
  {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
    out.meV158 = await p.evaluate(() => {
      const body = document.querySelector('[data-testid="me-advanced-body"]');
      const rows = body ? [...body.querySelectorAll('button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim()) : [];
      const adv = document.querySelector('[data-testid="me-advanced"]');
      return { rows, advText: (adv?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 200), scrollW: document.documentElement.scrollWidth };
    });
    const adv2 = p.getByTestId('me-advanced-toggle').first();
    if (await adv2.count()) { await adv2.click().catch(() => undefined); await p.waitForTimeout(300); }
  }

  /* ③ 05 페이월 접힘 390/360 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const dr = dialog?.getBoundingClientRect();
    const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), text: (el.innerText ?? '').trim() }; };
    const rest = b('pro-restore'); const hint = b('pro-restore-hint'); const meta = b('pro-footer-meta');
    const vw = window.innerWidth;
    const group = rest && hint ? { l: Math.min(rest.l, hint.l), r: Math.max(rest.r, hint.r) } : null;
    return {
      dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width) } : null, visTextLen: visText.length,
      meta, rest, hint, vw,
      restCenterOff: rest ? Math.round((rest.l + rest.r) / 2 - vw / 2) : null,
      groupCenterOff: group ? Math.round((group.l + group.r) / 2 - vw / 2) : null,
      gap: rest && hint ? Math.round(hint.l - rest.r) : null,
      overlap: rest && hint ? !(hint.l >= rest.r || hint.r <= rest.l || hint.t >= rest.b || hint.b <= rest.t) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    out.paywall[`folded${w}`] = await readPay();
    await p.screenshot({ path: path.join(SHOT, `paywall-folded-${TAG}-${w}.png`) });
  }
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* v23.161 ④ — 약관 12불릿 펼침(문체·순서) */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  out.paywallV158 = await p.evaluate(() => {
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim());
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const note = document.querySelector('[data-testid="pro-beta-note"]');
    return { lis, liCount: lis.length, dialogH: dr ? Math.round(dr.height) : null, note: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth };
  });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1900);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
  out.sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const dr = dlg.getBoundingClientRect();
    const g = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      return { bg: cs.backgroundColor, color: cs.color, h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), cls: String(el.className ?? '').slice(0, 200), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), emphasis: el.getAttribute('data-emphasis') };
    };
    const note = document.querySelector('[data-testid="guest-sheet-login-note"]');
    const nr = note?.getBoundingClientRect();
    let lines = null;
    if (note) { lines = Math.round((nr.height) / parseFloat(getComputedStyle(note).lineHeight || '18')); }
    return {
      h: Math.round(dr.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
      google: g('guest-sheet-link-google'), backup: g('guest-sheet-backup'), kakao: g('guest-sheet-signin-kakao'),
      note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(nr.height), lines, fs: getComputedStyle(note).fontSize, lh: getComputedStyle(note).lineHeight } : null,
      noteCount: document.querySelectorAll('[data-testid="guest-sheet-login-note"]').length,
      stepNote: (document.querySelector('[data-testid="guest-sheet-steps-note"]')?.innerText ?? '').trim(),
      googleBadge: (() => { const b = document.querySelector('[data-testid="guest-sheet-link-google"]'); if (!b) return null; return [...b.querySelectorAll('span')].map((s) => (s.innerText ?? '').trim()).filter(Boolean); })(),
      googleIconSize: (() => { const s = document.querySelector('[data-testid="guest-sheet-link-google"] svg'); return s ? Math.round(s.getBoundingClientRect().width) : null; })(),
    };
  });
  await p.screenshot({ path: path.join(SHOT, `sheet-${TAG}-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ② 05h 새 오사카 일정 + 랜드마크 1탭 → 슬림 띠 실측(390/360) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1200);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(500);
  }
  const readBar = () => p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const row = document.querySelector('[data-testid="travelbar-row"]');
    const dest = document.querySelector('[data-testid="travelbar-destination"]');
    const wt = document.querySelector('[data-testid="travelbar-weather-text"]');
    const destSpans = dest ? [...dest.querySelectorAll('span')] : [];
    const lastSpan = destSpans[destSpans.length - 1] ?? null;
    const txtEl = wt ?? lastSpan;
    const fx = document.querySelector('[data-testid="travelbar-fx"]');
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
    const destOpen = document.querySelector('[data-testid="plan-destination-open"]');
    const cs = txtEl ? getComputedStyle(txtEl) : null;
    const tr = txtEl ? txtEl.getBoundingClientRect() : null;
    return {
      rowText: (row?.innerText ?? '').replace(/\s+/g, ' ').trim(), row: r(row), rowCW: row?.clientWidth ?? null, rowSW: row?.scrollWidth ?? null,
      dest: r(dest), destCW: dest?.clientWidth ?? null, destSW: dest?.scrollWidth ?? null,
      weatherText: txtEl ? { text: (txtEl.innerText ?? '').trim(), display: cs.display, cw: txtEl.clientWidth, sw: txtEl.scrollWidth, w: Math.round(tr.width), l: Math.round(tr.left), r: Math.round(tr.right), overflow: txtEl.scrollWidth > txtEl.clientWidth + 1 } : null,
      fx: r(fx), fxCW: fx?.clientWidth ?? null, fxSW: fx?.scrollWidth ?? null,
      live: r(live), travel: r(travel), destOpen: r(destOpen),
      headerDestSlack: destOpen && travel ? Math.round(travel.getBoundingClientRect().left - destOpen.getBoundingClientRect().right) : null,
      controlsW: live && travel ? Math.round(travel.getBoundingClientRect().right - live.getBoundingClientRect().left) : null,
      vw: window.innerWidth, scrollW: document.documentElement.scrollWidth,
      headerDate: (() => { const el = document.querySelector('[data-testid="plan-header-date"]'); return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), cw: el.clientWidth, sw: el.scrollWidth, h: Math.round(el.getBoundingClientRect().height) } : null; })(),
      travelLabel: (() => { const el = document.querySelector('[data-testid="plan-travel-mode-label"]'); return el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(el.getBoundingClientRect().width) } : null; })(),
      mapHint: (() => { const el = document.querySelector('[data-testid="map-single-place-hint"]'); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(550);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    out.compact[`w${w}`] = await readBar();
    await p.screenshot({ path: path.join(SHOT, `compact-${TAG}-${w}.png`) });
  }
  await ctx.close();
} catch (error) {
  out.error = error instanceof Error ? error.message : String(error);
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}',
    }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
  }
  out.cleanup = cleanup;
  writeFileSync(path.join(ROOT, 'qa-results', `_v23158_probe_${TAG}.json`), JSON.stringify(out, null, 1));
  if (server) await server.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}
console.log(JSON.stringify(out, null, 1));
