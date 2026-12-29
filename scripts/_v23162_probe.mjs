/**
 * v23.162 실측 프로브(데모) — ① 06 고급 펼침 화살표 방향 · 고객센터 '결제·환불 정책'
 *   ② 05b 페이월 헤더 고정/닫기(X) 위치 · 320 첫 화면 외톨이 줄바꿈·비교표 노출·'데모용'
 *   ③ 03-map-multi 총 거리 '직선' 표기 · ④ 06b 비활성 [계속] 대비 · 06a↔시트 게스트 문구.
 *   node scripts/_v23162_probe.mjs [tag]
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
const SHOT = path.join(ROOT, 'qa-results', 'v23162-probe');
mkdirSync(SHOT, { recursive: true });
const out = { at: new Date().toISOString(), tag: TAG, me: {}, pay: {}, p320: {}, del: {}, map: {}, texts: {} };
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
const lineHelper = `(() => {
  window.__lines = (el) => {
    if (!el) return [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const map = new Map();
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i += 1) {
        const ch = t[i];
        if (!ch.trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const rect = r.getBoundingClientRect();
        if (!rect.height) continue;
        const key = Math.round(rect.top / 4);
        const cur = map.get(key) ?? { top: Math.round(rect.top), text: '' };
        cur.text += ch;
        map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
  };
  window.__contrast = (fg, bg) => {
    const lum = (c) => {
      const m = c.match(/[\\d.]+/g).map(Number);
      const a = [m[0], m[1], m[2]].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    };
    const f = lum(fg), b = lum(bg);
    return Math.round(((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)) * 100) / 100;
  };
})()`;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  await enterGuest(p);
  await p.evaluate(lineHelper);

  /* ① 06 마이 — 고급 펼침 화살표 · 고객센터 행 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  out.me = await p.evaluate(() => {
    const t = document.querySelector('[data-testid="me-advanced-toggle"]');
    const allSvg = t ? [...t.querySelectorAll('svg')] : [];
    const svg = allSvg.length ? allSvg[allSvg.length - 1] : null;
    const cs = svg ? getComputedStyle(svg) : null;
    const matrix = cs?.transform ?? '';
    let deg = null;
    const m = /matrix\(([^)]+)\)/.exec(matrix);
    if (m) { const [a, b] = m[1].split(',').map(Number); deg = Math.round((Math.atan2(b, a) * 180) / Math.PI); }
    const rows = [...document.querySelectorAll('button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim());
    const help = rows.filter((x) => /정책|FAQ|자주 묻는|1:1/.test(x));
    const body = document.body.innerText;
    // 펼친 상태에서 고급 토글 화살표의 시각 방향(deg): 0=오른쪽(>), 90=아래(v), -90/270=위(^)
    return { expanded: t?.getAttribute('aria-expanded'), class: svg ? String(svg.getAttribute('class') ?? '') : null, deg, help, hasRefundOld: /환불·구독 정책/.test(body), hasRefundNew: /결제·환불 정책/.test(body), scrollW: document.documentElement.scrollWidth };
  });
  await p.evaluate(() => document.querySelector('[data-testid="me-advanced"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, `me-advanced-${TAG}-390.png`) });
  // 고객센터 영역
  await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((b) => /결제·환불 정책|환불·구독 정책/.test(b.innerText ?? '')); if (el) el.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(250);
  await p.screenshot({ path: path.join(SHOT, `me-help-${TAG}-390.png`) });

  /* 06a 게스트 배너 · 05 게스트 저장 시트 문구 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(250);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(450); }
  out.texts.bannerTitle = await p.evaluate(() => (document.querySelector('[data-testid="guest-warning-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  out.texts.bannerBody = await p.evaluate(() => (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(900); }
  out.texts.sheetSummary = await p.evaluate(() => (document.querySelector('[data-testid="guest-save-summary"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  out.texts.sheetInfoLine = await p.evaluate(() => {
    const dlg = document.querySelector('[data-testid="guest-save-sheet"]');
    return dlg ? (dlg.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) : null;
  });
  await p.screenshot({ path: path.join(SHOT, `sheet-${TAG}-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 06b 게스트 삭제 확인 모달 — 비활성 [계속] 대비 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  out.del = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const btns = [...dlg.querySelectorAll('button')];
    const cont = btns.find((b) => (b.innerText ?? '').trim() === '계속');
    if (!cont) return { text: (dlg.innerText ?? '').slice(0, 200), btns: btns.map((b) => (b.innerText ?? '').trim()) };
    const cs = getComputedStyle(cont);
    // 반투명 배경을 흰 모달 위로 합성한 실제 배경색
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    const [r, g, b] = parse(cs.backgroundColor);
    const [tr, tg, tb] = parse(cs.color);
    const op = Number(cs.opacity);
    const br = parse(getComputedStyle(dlg).backgroundColor);
    const mix = (ch, bg, alpha) => Math.round(ch * alpha + bg * (1 - alpha));
    const bgF = [mix(r, br[0], op), mix(g, br[1], op), mix(b, br[2], op)];
    const effBg = `rgb(${bgF.join(', ')})`;
    const effFg = `rgb(${[0, 1, 2].map((i) => mix([tr, tg, tb][i], bgF[i], op)).join(', ')})`;
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, opacity: op, effBg, effFg, contrast: window.__contrast(effFg, effBg), buse: cs.boxShadow.slice(0, 80), h: Math.round(cont.getBoundingClientRect().height) };
  });
  await p.screenshot({ path: path.join(SHOT, `delete-modal-${TAG}-390.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ② 05b 페이월 — 390 헤더 sticky / X 위치 / 320 가독성 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const head = dlg?.querySelector(':scope > div:first-child');
    const hr = head?.getBoundingClientRect();
    const x = head?.querySelector('button');
    const xr = x?.getBoundingClientRect();
    const h2 = dlg?.querySelector('h2');
    const sub = dlg?.querySelector('[data-testid="pro-positioning"]');
    const note = dlg?.querySelector('[data-testid="pro-beta-note"]');
    const dlgCS = dlg ? getComputedStyle(dlg) : null;
    return {
      dlg: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height), scrollTop: Math.round(dlg.scrollTop), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
      headPos: head ? getComputedStyle(head).position : null,
      head: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height) } : null,
      x: xr ? { top: Math.round(xr.top), bottom: Math.round(xr.bottom), left: Math.round(xr.left), right: Math.round(xr.right), visible: xr.top >= (dr?.top ?? 0) - 1 && xr.bottom <= (dr?.bottom ?? 0) + 1 } : null,
      h2: h2 ? { text: h2.innerText, lines: window.__lines(h2), fs: getComputedStyle(h2).fontSize } : null,
      sub: sub ? { text: sub.innerText, tc: sub.textContent, html: sub.outerHTML.slice(0, 260), rect: (() => { const r = sub.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; })(), disp: getComputedStyle(sub).display, lines: window.__lines(sub), fs: getComputedStyle(sub).fontSize } : null,
      note: note ? (note.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      scrollW: document.documentElement.scrollWidth, dlgPad: dlgCS?.paddingTop,
    };
  });
  out.pay.closed390 = await readPay();
  await p.screenshot({ path: path.join(SHOT, `paywall-closed-${TAG}-390.png`) });
  // 약관 펼침 → 자동 스크롤 뒤 X가 보이는지
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  out.pay.open390 = await readPay();
  out.pay.open390.rowsVisible = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const ftop = fr ? fr.top : (dlg?.getBoundingClientRect().bottom ?? 0);
    return [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return Math.round(r.bottom) <= ftop + 1 && Math.round(r.top) >= (dlg?.getBoundingClientRect().top ?? 0); });
  });
  await p.screenshot({ path: path.join(SHOT, `paywall-open-${TAG}-390.png`) });
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(500);

  /* 320 첫 화면 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(300);
  out.p320.closed = await readPay();
  out.p320.closed.rows = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const ftop = foot ? foot.getBoundingClientRect().top : (dlg?.getBoundingClientRect().bottom ?? 0);
    const dt = dlg?.getBoundingClientRect().top ?? 0;
    return [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 16), top: Math.round(r.top), bottom: Math.round(r.bottom), full: Math.round(r.top) >= dt && Math.round(r.bottom) <= ftop + 1, part: Math.round(r.top) < ftop && Math.round(r.bottom) > dt }; });
  });
  out.p320.closed.footTop = await p.evaluate(() => { const f = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky'); const r = f?.getBoundingClientRect(); return r ? { top: Math.round(r.top), h: Math.round(r.height) } : null; });
  await p.screenshot({ path: path.join(SHOT, `paywall-closed-${TAG}-320.png`) });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ③ 03-map-multi — 오사카 예시 일정 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  {
    const exToggle = p.getByTestId('home-example-toggle').first();
    if (await exToggle.count()) {
      const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
      if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
    }
    const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
    const cnt = await exCards.count();
    for (let i = 0; i < cnt; i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
    await p.waitForTimeout(2500);
  }
  const mtab = p.getByTestId('plan-subtab-map');
  if (await mtab.count()) { await mtab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(400);
    out.map[w] = await p.evaluate(() => {
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const segs = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => (a.innerText ?? '').replace(/\s+/g, ' ').trim());
      const title = document.querySelector('[data-testid="route-map-title"]');
      const row = title?.closest('.flex.items-center.justify-between');
      return { stat: stat?.innerText.trim() ?? null, aria: stat?.getAttribute('aria-label') ?? null, segs: segs.slice(0, 3), titleW: title ? `${title.clientWidth}/${title.scrollWidth}` : null, rowOver: row ? row.scrollWidth - row.clientWidth : null, scrollW: document.documentElement.scrollWidth };
    });
    await p.screenshot({ path: path.join(SHOT, `map-multi-${TAG}-${w}.png`) });
  }
  await ctx.close();
} catch (e) {
  out.error = e instanceof Error ? `${e.message}\n${e.stack?.slice(0, 400)}` : String(e);
} finally {
  writeFileSync(path.join(SHOT, `probe-${TAG}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
