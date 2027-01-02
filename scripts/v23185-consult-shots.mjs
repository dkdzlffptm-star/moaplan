/**
 * v23.203 금요 컨설팅(협업·공유·N빵 정산·보관함·준비물) — 라이브 1x 캡처·텍스트 실측 프로브.
 * 라이브(https://moaplan-app.vercel.app/)에 게스트로 들어가 오사카 일정 하나를 만들고
 * 공유 시트 · 링크 열기 화면 · 준비물 · N빵 정산 · 보관함 · 일행 현황판 · 05/06a 를 캡처한다.
 *
 *   node scripts/v23185-consult-shots.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23185-consult');
const SRC = path.join(OUT, 'raw');
mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const shots = [];
const notes = {};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  await p.screenshot({ path: path.join(SRC, `${name}.png`) });
  shots.push(name);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
const tokens = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const grabToken = (p) => p.evaluate(() => {
  try {
    const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
    const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
    return v?.access_token ?? v?.currentSession?.access_token ?? null;
  } catch { return null; }
});

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));

  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2400); }
  for (let i = 0; i < 25; i += 1) {
    if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'))) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(2400);
  for (let i = 0; i < 20; i += 1) { if (await p.evaluate(() => document.querySelectorAll('[data-testid="plan-card"]').length >= 1)) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
  let token = await grabToken(p);
  if (token) tokens.push(token);

  /* 00 home */
  await shot(p, 'c01-home-guest');
  notes.home = await p.evaluate(() => (document.querySelector('main')?.innerText ?? document.body.innerText).replace(/\s+/g, ' ').slice(0, 600));

  /* 새 일정 — 오사카 2박 3일 */
  const LONG_TITLE = '오사카 2박 3일 먹방 & 감성 여행';
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  await newBtn.click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
  if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
  if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill(LONG_TITLE).catch(() => undefined); await p.waitForTimeout(250); }
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
  await p.waitForTimeout(1400);
  for (const label of ['건너뛰기', '나중에', '닫기']) {
    const b = p.getByRole('button', { name: label, exact: true }).first();
    if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await shot(p, 'c02-plan-empty-390');
  notes.planEmpty = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 900));

  /* 랜드마크 1곳 (도톤보리) */
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
    const closeNext = p.getByTestId('landmark-next-action').getByRole('button', { name: /닫기/ }).first();
    if (await closeNext.count()) await closeNext.click().catch(() => undefined);
    await p.waitForTimeout(500);
  }
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  await shot(p, 'c03-plan-one-place');
  notes.planOne = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 900));

  /* 일정 공유 시트 */
  if (await p.getByTestId('plan-share').count()) {
    await p.getByTestId('plan-share').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    /* 게스트 저장 안내 시트가 먼저 뜨면 닫는다 */
    if (await p.getByTestId('guest-save-sheet').count()) {
      await shot(p, 'c04-guest-save-nudge');
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(700);
      if (await p.getByTestId('plan-share').count()) await p.getByTestId('plan-share').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    }
    if (!(await p.getByTestId('share-link-panel').count()) && await p.getByTestId('plan-share').count()) {
      await p.getByTestId('plan-share').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    }
    notes.shareSheet = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      return { open: Boolean(dlg), text: (dlg?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400), h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null };
    });
    await shot(p, 'c05-share-sheet-390');
    /* 링크 켜기 */
    const on = p.getByTestId('share-link-on');
    if (await on.count()) {
      await on.click().catch(() => undefined);
      await p.waitForTimeout(1600);
      notes.shareLinkOn = await p.evaluate(() => ({ linkOn: Boolean(document.querySelector('[data-testid="share-link-on"]')), text: (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400) }));
      await shot(p, 'c06-share-link-on');
    }
    /* 링크 주소 읽기 */
    notes.shareUrl = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const t = (dlg?.innerText ?? '').match(/https?:\/\/\S+/);
      return t ? t[0] : null;
    });
    notes.shareSheet2 = await p.evaluate(() => (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400));
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(600);
  }

  /* 준비물 탭 */
  if (await p.getByTestId('plan-subtab-checklist').count()) {
    await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await shot(p, 'c07-checklist-390');
    notes.checklist = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1200));
    const pack = p.getByTestId('checklist-weather-add-all').first();
    if (await pack.count()) {
      await pack.click().catch(() => undefined);
      await p.waitForTimeout(1200);
      await shot(p, 'c08-checklist-added');
      notes.checklistAdded = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1200));
    }
    const pack2 = p.getByTestId('checklist-empty-overseas-pack');
    if (await pack2.count()) {
      await p.evaluate(() => document.querySelector('[data-testid="checklist-empty-overseas-pack"]')?.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(400);
      await shot(p, 'c09-checklist-pack-buttons');
    }
  }

  /* N빵 정산 탭 */
  if (await p.getByTestId('plan-subtab-split').count()) {
    await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await shot(p, 'c10-split-empty-390');
    notes.splitEmpty = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1200));
    const ex = p.getByTestId('split-empty-example');
    if (await ex.count()) {
      await ex.click().catch(() => undefined);
      await p.waitForTimeout(1300);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      await shot(p, 'c11-split-demo-filled');
      notes.splitDemo = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1600));
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await p.waitForTimeout(600);
      await shot(p, 'c12-split-demo-bottom');
      notes.splitDemoBottom = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(-1400));
    }
    const demoStart = p.getByTestId('split-demo-start');
    if (await demoStart.count()) {
      await demoStart.scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(300);
      await demoStart.click().catch(() => undefined);
      await p.waitForTimeout(900);
      const demoEl = p.getByTestId('split-demo');
      if (await demoEl.count()) await demoEl.scrollIntoViewIfNeeded().catch(() => undefined);
      await p.evaluate(() => window.scrollBy(0, -120));
      await p.waitForTimeout(400);
      await shot(p, 'c12b-split-demo-sample');
      notes.splitDemoSample = await p.evaluate(() => (document.querySelector('[data-testid="split-demo"]')?.innerText ?? '').replace(/\s+/g, ' '));
    }
    /* 견본 정산 리포트 */
    const rep = p.getByTestId('report-sample-preview');
    if (await rep.count()) {
      await rep.scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(400);
      await rep.click().catch(() => undefined);
      await p.waitForTimeout(1100);
      await shot(p, 'c12c-sample-report-05c');
      notes.sampleReport = await p.evaluate(() => (document.querySelector('[data-testid="sample-preview-sheet"]')?.innerText ?? document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1200));
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }

  /* 공유 링크 열기(비로그인 새 브라우저) — 받은 사람이 처음 보는 화면 */
  if (notes.shareUrl) {
    try {
      const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await ctx2.addInitScript(initScript);
      const p2 = await ctx2.newPage();
      await p2.goto(notes.shareUrl, { waitUntil: 'networkidle' });
      await p2.waitForTimeout(2600);
      await shot(p2, 'c06b-share-landing-top');
      notes.shareLanding = await p2.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400));
      await p2.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await p2.waitForTimeout(900);
      await shot(p2, 'c06c-share-landing-bottom');
      notes.shareLandingBottom = await p2.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(-1200));
      await ctx2.close();
    } catch (e) { notes.shareLandingError = String(e).slice(0, 300); }
  }

  /* 보관함 */
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  await shot(p, 'c13-stash-390');
  notes.stash = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400));

  /* 홈 → 일행 초대(공유) 진입: 홈 카드의 초대 버튼 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);
  notes.homeWithPlan = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1200));
  await shot(p, 'c14-home-with-plan');

  /* 마이 상단(06a) — 문구 모순 확인용 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  await shot(p, 'c15-me-guest-banner-open');
  notes.me = await p.evaluate(() => (document.body.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400));
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
    await shot(p, 'c16-guest-save-sheet-05');
    notes.guestSheet = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      return { h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, text: (dlg?.innerText ?? '').replace(/\s+/g, ' ').slice(0, 1400) };
    });
    const kb = await p.evaluate(() => {
      const k = document.querySelector('[data-testid="guest-sheet-signin-kakao"]'); const g = document.querySelector('[data-testid="guest-sheet-link-google"]'); const b = document.querySelector('[data-testid="guest-sheet-backup"]');
      const one = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, color: cs.color, top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
      return { kakao: one(k), google: one(g), backup: one(b) };
    });
    notes.guestSheetButtons = kb;
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
  }
  notes.errors = errors.slice(0, 5);
  await ctx.close();
} catch (error) {
  notes.error = error instanceof Error ? error.stack?.slice(0, 800) : String(error);
  console.error('PROBE ERROR', notes.error);
} finally {
  writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, shots, notes, errors }, null, 1));
  for (const t of tokens) {
    if (ENV.url && ENV.anon) {
      const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
      console.log('cleanup delete_my_account', res ? res.status : 'error');
    }
  }
  await browser.close().catch(() => undefined);
}
console.log('SHOTS', shots.join(', '));
console.log(JSON.stringify(notes).slice(0, 6000));
