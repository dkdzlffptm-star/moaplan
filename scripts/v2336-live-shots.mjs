/**
 * v23.36 라이브 대표 화면 — 390×844, 2026-12-14 11:00 정기 테스트(3라운드 4차).
 *   node scripts/v2336-live-shots.mjs
 * 결과: qa-results/v2336-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: ① 비회원 공유 화면의 Day 동선 지도에 핀이 그려진다(이번 수정의 핵심)
 *          ② 공동보관함 선택 바가 하단 탭 위에 고정 ③ 마이 언어·테마 칩·섹션 라벨
 *          ④ 타임라인 시간 칩 크기
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2336-live');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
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
const rec = (step, ok, detail) => { results.push({ step, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${json(detail)}`); };
const json = (v) => JSON.stringify(v).slice(0, 400);

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mkctx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.lang.v1', 'ko'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await mkctx();
const page = await ctx.newPage();
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(320); await p.screenshot({ path: path.join(OUT, `${name}_390x844.png`) }); console.log('shot', name); };
const readToken = () => page.evaluate(() => {
  for (const key of Object.keys(localStorage)) {
    if (!key.includes('auth-token')) continue;
    try {
      const value = JSON.parse(localStorage.getItem(key) ?? '{}');
      const found = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
      if (found) return found;
    } catch { /* ignore */ }
  }
  return null;
});

let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 30000 });
  await page.getByTestId('home-new-plan').waitFor({ timeout: 25000 });
  await page.waitForTimeout(1800);
  await shot(page, '01-home');

  // 샘플 오사카 일정 열기
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click({ timeout: 20000 });
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2200);
  await shot(page, '02-timeline');
  const timeH = await page.locator('[data-testid="item-time"]').first().evaluate((el) => Math.round(el.getBoundingClientRect().height)).catch(() => -1);
  rec('① 타임라인 시간 칩 32px', timeH >= 32, `${timeH}px`);

  // 공유 링크
  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1800);
  await shot(page, '03-share-sheet');
  const link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
  rec('② 공유 링크 표시', /\/s\/|#\/s\//.test(link), link.slice(0, 90));
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  // 비회원 열람
  if (link) {
    const gctx = await mkctx();
    const gp = await gctx.newPage();
    await gp.goto(link, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 30000 });
    await gp.waitForTimeout(2200);
    await shot(gp, '04-share-public-top');
    await gp.getByTestId('share-route-map').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await gp.waitForTimeout(1600);
    await shot(gp, '05-share-public-map');
    const info = await gp.evaluate(() => ({
      pins: document.querySelectorAll('.leaflet-marker-icon').length,
      chip: [...document.querySelectorAll('span')].map((s) => s.textContent?.trim() ?? '').find((t) => /^직선 약 [\d,.]+km$/.test(t) || /^지도에 \d+곳$/.test(t)) ?? '',
      missing: [...document.querySelectorAll('div,span')].map((s) => s.textContent?.trim() ?? '').find((t) => /^위치 미지정 \d+곳/.test(t)) ?? '',
      overflow: document.documentElement.scrollWidth - innerWidth,
    }));
    rec('③ 비회원 공유 Day 지도에 핀', info.pins > 0, `${info.pins}개 · ${info.chip} · ${info.missing} · 넘침 ${info.overflow}`);
    await gctx.close();
  }

  // 마이
  await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await page.waitForTimeout(1400);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(700); }
  await shot(page, '06-mypage-advanced');
  const me = await page.evaluate(() => ({
    version: document.body.innerText.match(/\d\.\d\.\d+ \(v\d+\.\d+\)/)?.[0] ?? null,
    langH: Math.round(document.querySelector('[data-testid="settings-lang-ko"]')?.getBoundingClientRect().height ?? -1),
    themeH: Math.round(document.querySelector('[data-testid="settings-theme-dark"]')?.getBoundingClientRect().height ?? -1),
  }));
  rec('④ 라이브 버전·마이 칩 32px', me.version === '0.8.36 (v23.36)' && me.langH >= 32 && me.themeH >= 32, json(me));

  // 공동보관함
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /공동보관함/ }).first().click();
  await page.waitForTimeout(1800);
  await shot(page, '07-stash');
  // 보관함이 비어 있으면(새 게스트) 장소 하나를 담아 선택 바를 실제로 띄운다.
  if (!(await page.getByTestId('stash-select').count())) {
    const addOpen = page.getByTestId('stash-add-open');
    if (await addOpen.count()) {
      await addOpen.click();
      await page.waitForTimeout(900);
      const name = page.getByTestId('stash-add-name');
      if (await name.count()) {
        await name.fill('검증용 보관함 장소');
        const done = page.getByTestId('stash-add-done');
        if (await done.count()) await done.click();
        await page.waitForTimeout(1600);
      }
    }
  }
  const sel = page.getByTestId('stash-select').first();
  if (await sel.count()) {
    await sel.click();
    await page.waitForTimeout(800);
    await shot(page, '08-stash-selected');
    const geo = await page.evaluate(() => {
      const bar = document.querySelector('[data-testid="stash-add-to-plan"]');
      if (!bar) return null;
      const b = bar.getBoundingClientRect();
      const nav = document.querySelector('nav');
      const navTop = nav ? nav.getBoundingClientRect().top : innerHeight;
      return { barTop: Math.round(b.top), barBottom: Math.round(b.bottom), navTop: Math.round(navTop), inView: b.top >= 0 && b.bottom <= navTop + 1 };
    });
    rec('⑤ 보관함 선택 바가 하단 탭 위', Boolean(geo) && geo.inView, json(geo));
    await sel.click().catch(() => undefined);
  } else rec('⑤ 보관함 선택 바가 하단 탭 위', false, '장소 없음');
} catch (error) {
  rec('예외', false, String(error).slice(0, 400));
  await shot(page, '99-fail').catch(() => undefined);
} finally {
  token = token ?? (await readToken().catch(() => null));
  let del = 'not attempted';
  try {
    if (token && SUPABASE_ANON) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' });
      del = `${res.status}`;
    }
  } catch (error) { del = String(error).slice(0, 120); }
  rec('⑥ 검증 게스트 정리(delete_my_account)', del === '204' || del === '200', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.36 라이브 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}
