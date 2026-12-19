/** v23.78 레이아웃 실측용 임시 프로브 (데모). */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
mkdirSync(path.join(ROOT, 'qa-results', 'v2378-probe'), { recursive: true });
{
  const extra = ['/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4174';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4174, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
  } catch { /* */ }
};
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', String(e?.message ?? e).slice(0, 160)));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }

  /* ① 홈 0 상태 힌트 색 */
  const home = await p.evaluate(() => {
    const z = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs.color, fs: parseFloat(cs.fontSize), h: Math.round(r.height), right: Math.round(r.right) }; };
    const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => ({ title: c.querySelector('h3')?.innerText ?? '', h: Math.round(c.getBoundingClientRect().height), pollZero: !!c.querySelector('[data-testid="plan-card-poll-zero"]'), peopleZero: !!c.querySelector('[data-testid="plan-card-people-zero"]') }));
    return { cardPollZero: z('plan-card-poll-zero'), cardPeopleZero: z('plan-card-people-zero'), heroPoll: z('hero-poll-badge'), heroPeople: z('hero-people-badge'), cards, scrollW: document.documentElement.scrollWidth };
  });
  console.log('HOME390', JSON.stringify(home));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2378-probe/home390.png') });

  /* ② 새 일정 → 빈 일정 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const empty = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), fw: Number(cs.fontWeight), lines: Math.round(r.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4)) };
      };
      return {
        guide: one('day-tab-empty-guide'), flow: one('empty-flow'), hint: one('live-hint-empty'), note: one('empty-guest-note'),
        add: one('timeline-add-first'), ai: one('empty-ai-fill'), quick: one('empty-quick-fill'), memo: one('memo-add-empty'),
        body: one('empty-body') ?? null, art: (() => { const el = document.querySelector('.empty-art'); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom) }; })(),
        cardText: (document.querySelector('.empty-art')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
        flowKids: [...document.querySelectorAll('[data-testid="empty-flow"] > span')].map((s) => ({ text: (s.innerText ?? '').trim(), bg: getComputedStyle(s).backgroundColor, ring: getComputedStyle(s).boxShadow })),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    console.log(`EMPTY${w}`, JSON.stringify(empty));
    await p.screenshot({ path: path.join(ROOT, `qa-results/v2378-probe/empty${w}.png`) });
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 오사카 일정 → 해외 장소 편집 → 메모 템플릿 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const osaka = p.getByRole('button', { name: /오사카/ }).first();
  if (await osaka.count()) { await osaka.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const firstItem = p.locator('[data-testid^="timeline-item-"]').first();
  const itemCount = await firstItem.count();
  console.log('OSAKA items', itemCount, await p.evaluate(() => location.hash));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2378-probe/osaka-plan.png') });
  /* 장소 카드의 편집/X 버튼 찾기: 타임라인 항목 클릭 → 편집 메뉴 시도 */
  const editTry = await p.evaluate(() => [...document.querySelectorAll('button')].map((b) => ({ t: (b.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 20), id: b.getAttribute('data-testid') })).filter((x) => /편집|수정|메모/.test(x.t) || /edit/.test(x.id ?? '')).slice(0, 20));
  console.log('EDIT BTNS', JSON.stringify(editTry));

  /* ④ 마이 → 게스트 시트 → 백업 버튼 클릭 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1400);
  await p.evaluate(() => { try { localStorage.removeItem('moaplan.backup.lastAt'); localStorage.removeItem('moaplan.backup.confirmedAt'); localStorage.removeItem('moaplan.backup.count'); } catch {} });
  await p.reload({ waitUntil: 'networkidle' });
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
  const readSheet = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    if (!dlg || !steps) return { dlg: false };
    const b = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, step: el.getAttribute('data-step'), emphasis: el.getAttribute('data-emphasis') }; };
    const g = document.querySelector('[data-testid="guest-sheet-link-google"]');
    return { dlg: { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight }, next: b('guest-sheet-next-step'), backup: b('guest-sheet-backup'), google: g ? { text: (g.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(g.getBoundingClientRect().height), bg: getComputedStyle(g).backgroundColor, color: getComputedStyle(g).color, emphasis: g.getAttribute('data-emphasis') } : null, scrollW: document.documentElement.scrollWidth };
  });
  console.log('SHEET BEFORE', JSON.stringify(await readSheet()));
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 8000 }).catch(() => null),
    p.getByTestId('guest-sheet-backup').click().catch((e) => console.log('CLICK ERR', String(e).slice(0, 120))),
  ]);
  await p.waitForTimeout(1500);
  console.log('DOWNLOAD', download ? download.suggestedFilename() : 'none');
  console.log('SHEET AFTER', JSON.stringify(await readSheet()));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2378-probe/sheet-after.png') });
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  console.log('SHEET AFTER 360', JSON.stringify(await readSheet()));
  await p.screenshot({ path: path.join(ROOT, 'qa-results/v2378-probe/sheet-after-360.png') });
} finally {
  await browser.close().catch(() => undefined);
  await server.close().catch(() => undefined);
}
