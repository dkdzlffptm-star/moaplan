/** v23.170 미리 실측 — 04d 복원 완료 카드 · 06a 배너/카드 중복 제거 · 06b 비활성/입력칸 · 06 로그아웃 문구 · PlanEmoji 날짜 타일 · 03-map-multi 750m */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const ROOT = process.cwd();
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'error' });
const SHOT = path.join(ROOT, 'qa-results', 'v23168-probe'); mkdirSync(SHOT, { recursive: true });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(initScript);
await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
const out = {};
const linesOf = (sel) => p.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const lines = new Map();
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent ?? '';
    for (let i = 0; i < t.length; i += 1) {
      const ch = t[i]; if (!ch.trim()) continue;
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
      const rect = r.getBoundingClientRect(); if (!rect.height) continue;
      const key = Math.round(rect.top / 4);
      const cur = lines.get(key) ?? { top: Math.round(rect.top), text: '' };
      cur.text += ch; lines.set(key, cur);
    }
  }
  return [...lines.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
}, sel);

try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(900);

  /* 06a me banner (demo expanded) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  await p.screenshot({ path: path.join(SHOT, '06a-demo-390.png') });
  out.banner = await p.evaluate(() => {
    const r = (el) => el ? { t: Math.round(el.getBoundingClientRect().top), b: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null;
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const demo = document.querySelector('[data-testid="guest-link-demo-note"]');
    const bk = document.querySelector('[data-testid="guest-warn-backup"]');
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const first = card?.querySelector('[data-testid="me-backup-export"]');
    const primaries = [...document.querySelectorAll('button, a')].filter((el) => { const cs = getComputedStyle(el); const rc = el.getBoundingClientRect(); return rc.width > 0 && rc.top < window.innerHeight && rc.bottom > 0 && cs.backgroundColor === 'rgb(27, 107, 232)'; }).length;
    return {
      banner: r(b), next: next ? { ...r(next), text: (next.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: getComputedStyle(next).backgroundColor, color: getComputedStyle(next).color } : null,
      demo: demo ? { ...r(demo), text: (demo.innerText ?? '').trim() } : null,
      bk: Boolean(bk), card: r(card), first: r(first), primariesVisible: primaries, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
    };
  });
  out.bannerLines = await linesOf('[data-testid="guest-warn-next"]');
  out.bodyLines = await linesOf('[data-testid="guest-warning-body"]');

  /* 06 logout note */
  await p.evaluate(() => document.querySelector('[data-testid="me-account-actions"]')?.scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(350);
  await p.screenshot({ path: path.join(SHOT, '06-logout-390.png') });
  out.logout = await p.evaluate(() => {
    const n = document.querySelector('[data-testid="me-guest-logout-note"]');
    const r = n?.getBoundingClientRect();
    return { text: (n?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: r ? Math.round(r.height) : null, scrollW: document.documentElement.scrollWidth };
  });
  out.logoutLines = await linesOf('[data-testid="me-guest-logout-note"]');

  /* 06b delete modal step1 disabled */
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  out.deleteStep1 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const r = cont.getBoundingClientRect();
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outline: cs.outlineStyle, outlineColor: cs.outlineColor, outlineW: cs.outlineWidth, h: Math.round(r.height), dlgH: Math.round(dlg.getBoundingClientRect().height) };
  });
  await p.screenshot({ path: path.join(SHOT, '06b-step1-390.png') });
  const cb = p.locator('[role="dialog"] input[type="checkbox"]').first();
  if (await cb.count()) { await cb.click().catch(() => undefined); await p.waitForTimeout(300); }
  out.deleteStep1Agreed = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    return cont ? { disabled: cont.disabled, bg: getComputedStyle(cont).backgroundColor } : null;
  });
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  out.deleteStep2 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const inp = dlg?.querySelector('input.input, input');
    if (!inp) return null;
    const cs = getComputedStyle(inp);
    const btn = dlg.querySelector('[data-testid="delete-confirm-btn"]');
    const bcs = btn ? getComputedStyle(btn) : null;
    return { outline: cs.outlineStyle, outlineW: cs.outlineWidth, border: cs.borderColor, boxShadow: cs.boxShadow, h: Math.round(inp.getBoundingClientRect().height), btn: btn ? { disabled: btn.disabled, bg: bcs.backgroundColor, color: bcs.color, outline: bcs.outlineStyle } : null, dlgH: Math.round(dlg.getBoundingClientRect().height) };
  });
  await p.screenshot({ path: path.join(SHOT, '06b-step2-390.png') });
  /* focus check */
  const inp = p.locator('[role="dialog"] input').first();
  if (await inp.count()) { await inp.click().catch(() => undefined); await p.waitForTimeout(250); }
  out.deleteStep2Focus = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const inp = dlg?.querySelector('input.input, input');
    if (!inp) return null;
    const cs = getComputedStyle(inp);
    return { outline: cs.outlineStyle, outlineW: cs.outlineWidth, border: cs.borderColor, boxShadow: cs.boxShadow };
  });
  await p.screenshot({ path: path.join(SHOT, '06b-step2-focus-390.png') });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(300);

  /* create a daily plan so the home card with 📅 appears */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(250);
    }
  }
  await p.waitForTimeout(1200);

  /* 04d restored card (demo composite) */
  await p.evaluate(() => {
    localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'demo-google-user', handle: 'seongu' }));
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'guest-demo-0001', at: Date.now() }));
    localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 9곳', plans: 2, titles: ['오사카 2박 3일', '성수동 데이트 5시간'] }));
    localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
  });
  await p.goto(`${BASE}/?r=168#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  out.importRestored = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid="home-guest-import"]');
    if (!sec) return null;
    const title = (document.querySelector('[data-testid="home-guest-import-title"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const body = (document.querySelector('[data-testid="home-guest-import-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const steps = (document.querySelector('[data-testid="home-guest-import-steps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const restored = (document.querySelector('[data-testid="home-guest-import-restored"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const pathEl = document.querySelector('[data-testid="home-guest-import-path"]');
    const buttons = [...sec.querySelectorAll('button')].map((b) => ({ id: b.getAttribute('data-testid'), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(b.getBoundingClientRect().height) }));
    const tiles = [...document.querySelectorAll('[data-testid="plan-date-tile"]')].map((t) => ({ text: (t.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(t.getBoundingClientRect().height), w: Math.round(t.getBoundingClientRect().width) }));
    const emojiCalendar = (sec.innerText ?? '').includes('📅') || (document.body.innerText ?? '').includes('📅');
    return { h: Math.round(sec.getBoundingClientRect().height), title, body, steps, restored, path: Boolean(pathEl), buttons, tiles, emojiCalendar, scrollW: document.documentElement.scrollWidth };
  });
  await p.evaluate(() => document.querySelector('[data-testid="home-guest-import"]')?.scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOT, '04d-restored-390.png') });
  out.importLines = await linesOf('[data-testid="home-guest-import"]');

  /* 03-map-multi via o사카 예시 */
  const back = await p.evaluate(() => location.href);
  out.back = back;
  const plan = p.locator('[data-testid="plan-card"]', { hasText: '오사카' }).first();
  if (await plan.count()) {
    await plan.click().catch(() => undefined);
    await p.waitForTimeout(1800);
    const stat = p.evaluate(() => { const el = document.querySelector('[data-testid="route-map-stat"]'); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
    out.mapStat = await stat;
    await p.waitForTimeout(1500);
    out.mapStat2 = await p.evaluate(() => { const el = document.querySelector('[data-testid="route-map-stat"]'); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
    await p.evaluate(() => document.querySelector('[data-testid="route-map-stat"]')?.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(SHOT, '03-map-multi-390.png') });
  }

  out.errors = errors;
  writeFileSync(path.join(SHOT, 'probe.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out, null, 1));
} catch (error) {
  console.error('FATAL', error);
} finally {
  await browser.close();
  if (server) await server.close();
}
