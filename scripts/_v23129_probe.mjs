/** v23.131 후보 측정 프로브 — ① 상단 토스트 동안 live-hint 숨김 · ③ 게스트 시트 문구 후보 폭 · ② 출처 줄 링크 폭 · ⑤ 보관 기간 여백 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', '_v23129_probe');
mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:4175';
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4175, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1200); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1800); }
};

try {
  /* ① nudge top toast + live-hint */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    const makePlan = async () => {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(700);
      const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      if (await startNew.count()) await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(800);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(600); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
      await p.waitForTimeout(600);
    };
    await makePlan();
    await p.waitForTimeout(4800);
    await makePlan();
    const m = await p.evaluate(() => {
      const b = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
      const t = document.querySelector('[data-testid="toast"]');
      const hint = document.querySelector('[data-testid="live-hint"]');
      const header = document.querySelector('header');
      const spacer = document.querySelector('[data-plan-toast-spacer]');
      return { topAttr: document.documentElement.getAttribute('data-top-toast'), toast: b(t), header: b(header), spacer: b(spacer), hint: hint ? { ...b(hint), display: getComputedStyle(hint).display } : null, hintExists: Boolean(hint), scrollW: document.documentElement.scrollWidth };
    });
    console.log(`①-${w}`, JSON.stringify(m));
    await p.screenshot({ path: path.join(OUT, `nudge-${w}.png`) });
    await p.waitForTimeout(4800);
    const after = await p.evaluate(() => { const hint = document.querySelector('[data-testid="live-hint"]'); return { topAttr: document.documentElement.getAttribute('data-top-toast'), hint: hint ? { display: getComputedStyle(hint).display, top: Math.round(hint.getBoundingClientRect().top), h: Math.round(hint.getBoundingClientRect().height) } : null, header: (() => { const h = document.querySelector('header')?.getBoundingClientRect(); return h ? Math.round(h.bottom) : null; })() }; });
    console.log(`①-${w} after-toast`, JSON.stringify(after));
    await ctx.close();
  }

  /* ③ guest sheet note 후보 폭 + 시트 높이 (390) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1000);
    const widths = await p.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d');
      const cands = [
        '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료',
        '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료',
        '복원하면 이 계정에 남아요 — 홈에 새 일정이 보이면 완료예요',
        '복원 뒤 홈에 새 일정이 보이면 완료예요',
        '복원까지 마쳐야 이 계정에 남아요 — 완료되면 홈에 새 일정이 보여요',
      ];
      const out = {};
      for (const w of [400, 600, 700]) {
        c.font = `${w} 13px Pretendard, sans-serif`;
        out[w] = cands.map((s) => [Math.round(c.measureText(s).width), s]);
      }
      return out;
    });
    console.log('③ widths', JSON.stringify(widths, null, 1));
    /* 실제 시트 현재 상태 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    const sheet = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
      const nr = note?.getBoundingClientRect();
      return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, noteW: nr ? Math.round(nr.width) : null, noteH: nr ? Math.round(nr.height) : null, text: note?.innerText, count12: (dlg?.innerText.match(/1\/2/g) ?? []).length };
    });
    console.log('③ sheet', JSON.stringify(sheet));
    await p.screenshot({ path: path.join(OUT, 'guest-sheet-390.png') });
    await ctx.close();
  }

  /* ②+⑤ 해외 장소 출처 줄(링크) 폭 + 보관 기간 여백 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.waitForTimeout(1000);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const me = await p.evaluate(() => {
      const note = document.querySelector('[data-testid="me-storage-note"]');
      const prev = note?.previousElementSibling;
      const nr = note?.getBoundingClientRect();
      const pr = prev?.getBoundingClientRect();
      return { note: nr ? { top: Math.round(nr.top), h: Math.round(nr.height), bottom: Math.round(nr.bottom) } : null, prevBottom: pr ? Math.round(pr.bottom) : null, gap: nr && pr ? Math.round(nr.top - pr.bottom) : null, prevTag: prev?.tagName, prevTestid: prev?.getAttribute('data-testid') };
    });
    console.log('⑤ me-storage-note', JSON.stringify(me));
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(800);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(700); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
    await p.waitForTimeout(900);
    for (let i = 0; i < 20; i += 1) { if ((await p.getByTestId('toast').count()) === 0) break; await p.waitForTimeout(300); }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) await chip.click().catch(() => undefined);
    for (let i = 0; i < 40; i += 1) { if (await p.locator('[data-item-id]').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const s = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="item-data-source"]');
        if (!el) return null;
        const a = el.querySelector('a');
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const ar = a?.getBoundingClientRect();
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), sw: el.scrollWidth, cw: el.clientWidth, h: Math.round(r.height), color: cs.color, linkHref: a?.getAttribute('href') ?? null, linkText: a?.innerText, linkRect: ar ? { left: Math.round(ar.left), right: Math.round(ar.right) } : null, inButton: Boolean(el.closest('button')), scrollW: document.documentElement.scrollWidth };
      });
      console.log(`②-${w}`, JSON.stringify(s));
      await p.screenshot({ path: path.join(OUT, `overseas-${w}.png`) });
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await server.close();
}
