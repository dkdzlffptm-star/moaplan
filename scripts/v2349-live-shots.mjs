/**
 * v23.49 라이브 대표 화면 — 390×844, Vercel 기준(2026-12-16 05:00 회차).
 *   node scripts/v2349-live-shots.mjs
 * 결과: qa-results/v2349-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것
 *   ① 첫 화면 위계 — 새 일정 카드(home-start-primary)가 AI 보조 줄보다 위, 넘침 0
 *   ② AI 무료 한도 숫자 — '무료 2/2회'
 *   ③ 공유 직전 저장·백업 안내 — 게스트가 공유를 누르면 안내 시트(data-nudge=share) → 닫으면 공유 시트
 *   ④ 정산 — 영수증 '무료 3/3장 남음' · 빈 상태 예시(3명·45,000원 → 15,000원씩)
 *   ⑤ 마이 — 0.8.49 (v23.49) · 게스트 정리 204
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2349-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const SUPABASE_URL = 'https://bjoecnlkgytzybbjbfaj.supabase.co';
const SUPABASE_ANON =
  process.env.MOA_ANON ??
  (() => {
    try {
      const text = readFileSync(path.join(ROOT, '.env'), 'utf8');
      return text.split('\n').find((l) => l.startsWith('VITE_SUPABASE_ANON_KEY='))?.split('=').slice(1).join('=').trim() ?? '';
    } catch {
      return '';
    }
  })();

const results = [];
const rec = (step, ok, detail) => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 300)}`);
};
const errors = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const newCtx = () =>
  browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const readToken = (page) =>
  page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (found) return found;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
const enterGuest = async (page) => {
  for (let i = 0; i < 14; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) {
      await enter.click().catch(() => undefined);
      await page.waitForTimeout(1600);
    }
    if (await page.getByTestId('profile-save').count()) {
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await page.waitForTimeout(2600);
      break;
    }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(800);
  }
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
};
const shot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready).catch(() => undefined);
  await page.waitForTimeout(320);
  await page.screenshot({ path: path.join(OUT, `${name}_390x844.png`) });
};

const tokens = [];
try {
  const ctx = await newCtx();
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.setItem('moaplan.profile.skip', '1');
      localStorage.setItem('moaplan.lang.v1', 'ko');
      localStorage.setItem('moaplan.storeNotice.v1', 'done');
      localStorage.removeItem('moaplan.guestSaveNudge.v1');
    } catch {
      /* ignore */
    }
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await enterGuest(p);
  await p.waitForTimeout(1600);

  /* ① 첫 화면 위계 */
  const home = await p.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { y: Math.round(r.top + window.scrollY), h: Math.round(r.height), w: Math.round(r.width) };
    };
    const badge = document.querySelector('[data-testid="home-ai-free-badge"]');
    const invite = document.querySelector('[data-testid="plan-share-quick"]');
    return {
      start: box('[data-testid="home-start-primary"]'),
      startBtn: box('[data-testid="home-start-new"]'),
      ai: box('[data-testid="home-quick-ai"]'),
      hero: box('[data-testid="home-hero"]'),
      invite: invite ? { w: Math.round(invite.getBoundingClientRect().width), text: (invite.textContent ?? '').trim() } : null,
      badge: badge?.textContent?.trim() ?? '',
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  /* 실서버 새 게스트는 예시 일정이 함께 만들어져 '일정 0건' 화면이 아니므로, 두 경우를 모두 인정한다. */
  const hierarchyOk = home.start
    ? Boolean(home.ai && home.start.y < home.ai.y && (home.startBtn?.h ?? 0) >= 44)
    : Boolean(home.hero && home.ai && home.hero.y < home.ai.y);
  rec(
    '① 첫 화면 — 새 일정(주 행동)이 AI 보조 줄보다 위',
    hierarchyOk,
    home.start
      ? `start y=${home.start.y} · btn ${home.startBtn?.h}px · ai y=${home.ai?.y}`
      : `hero y=${home.hero?.y} · ai y=${home.ai?.y}(일정 있음)`,
  );
  rec('①b 히어로 초대 버튼에 라벨', !home.invite || /일행 초대|Invite/.test(home.invite.text), home.invite ? `${home.invite.text} ${home.invite.w}px` : '히어로 없음');
  rec('② AI 무료 한도 숫자', /무료 \d\/2회|무제한/.test(home.badge), home.badge);
  rec('①c 가로 넘침 0', home.overflow <= 1, `overflow=${home.overflow}px`);
  await shot(p, '01-home');

  /* 일정 하나 만들기 — 빈 일정이라 정산 빈 상태도 함께 본다 */
  await p.getByTestId('home-new-plan').first().click({ timeout: 20000 }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const quickNone = p.getByTestId('newplan-quickcity-none');
  if (await quickNone.count()) await quickNone.click({ timeout: 8000 }).catch(() => undefined);
  await p.waitForTimeout(700);
  if (await p.locator('#plan-title').count()) await p.locator('#plan-title').fill('v23.49 라이브 확인').catch(() => undefined);
  if (await p.locator('#plan-start').count()) await p.locator('#plan-start').fill(iso).catch(() => undefined);
  await p.waitForTimeout(250);
  if (await p.locator('#plan-end').count()) await p.locator('#plan-end').fill(iso).catch(() => undefined);
  await p.waitForTimeout(250);
  await p.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  await p.getByText('Day 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
  await p.waitForTimeout(1500);

  /* ③ 공유 직전 안내 */
  await p.getByTestId('plan-share').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const nudge = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
    return { has: Boolean(sheet), reason: sheet?.getAttribute('data-nudge') ?? '', heading: sheet?.querySelector('h2')?.textContent?.trim() ?? '' };
  });
  await shot(p, '02-guest-nudge');
  rec('③ 공유 직전 저장·백업 안내 1회', nudge.has && nudge.reason === 'share', `${nudge.reason} · ${nudge.heading}`);
  const closeBtn = p.getByRole('button', { name: /^닫기$/ }).first();
  if (await closeBtn.count()) await closeBtn.click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const shareOpen = await p.evaluate(() => Boolean(document.querySelector('[data-testid="share-link-text"]') || document.querySelector('[data-testid="share-handle-invite"]')));
  rec('③b 닫으면 공유 시트가 이어진다', shareOpen, `share sheet ${shareOpen}`);
  await shot(p, '03-share-sheet');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(700);

  /* ④ 정산 빈 상태 */
  await p.getByTestId('plan-subtab-split').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const split = await p.evaluate(() => {
    const ex = document.querySelector('[data-testid="split-empty-example"]');
    const left = document.querySelector('[data-testid="receipt-free-left"]');
    return {
      left: left?.textContent?.trim() ?? '',
      ex: ex?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      hasEx: Boolean(ex),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  rec('④ 영수증 무료 잔여 숫자', /무료 \d\/3장 남음|무제한/.test(split.left), split.left);
  rec('④b 빈 정산 예시', split.hasEx && /45,000원/.test(split.ex) && /15,000원씩/.test(split.ex), split.ex || '없음');
  rec('④c 정산 가로 넘침 0', split.overflow <= 1, `overflow=${split.overflow}px`);
  await shot(p, '04-split-empty');

  /* ⑤ 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1600);
  const adv = p.getByTestId('me-advanced-toggle');
  if (await adv.count()) {
    await adv.scrollIntoViewIfNeeded().catch(() => undefined);
    await adv.click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const ver = await p.evaluate(() => (document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? [])[0] ?? null);
  rec('⑤ 마이 버전 0.8.49 (v23.49)', ver === '0.8.49 (v23.49)', String(ver));
  await shot(p, '05-me-version');
  rec('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');

  const token = await readToken(p).catch(() => null);
  if (token) tokens.push(token);
  await ctx.close();
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  const dels = [];
  for (const token of tokens) {
    let del = 'not attempted';
    try {
      if (token && SUPABASE_ANON) {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
          method: 'POST',
          headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: '{}',
        });
        del = `${res.status}`;
      }
    } catch (error) {
      del = String(error).slice(0, 120);
    }
    dels.push(del);
  }
  rec('⑦ 검증 게스트 정리(delete_my_account)', dels.length > 0 && dels.every((d) => d === '204' || d === '200'), dels.join(','));
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, errors }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.49 라이브 ${results.length - failed}/${results.length} 통과 ====`);
  if (failed) process.exit(1);
}
