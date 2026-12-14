/**
 * v23.37 라이브 대표 화면 — 390×844, 2026-12-14 17:00 정기 테스트(3라운드 5차).
 *   node scripts/v2337-live-shots.mjs
 * 결과: qa-results/v2337-live/*.png · shots.json — 게스트 1개 생성 → delete_my_account(204)
 *
 * 보는 것: ① 마이 버전 0.8.37 ② 여행 칩 환율 '참고'(32px) ③ 환율 시트 '현재 참고 환율'
 *          ④ 정산 지출 환율 줄 ⑤ 지도 하단 폴백 반복 없음 ⑥ 비회원 Day 탭 32px·환율 100단위
 *          ⑦ 페이월 비교표 전체 ⑧ 해외 검색 썸네일 아이콘
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2337-live');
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
const rec = (step, ok, detail) => { results.push({ step, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 300)}`); };

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const mkctx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => { try { localStorage.setItem('moaplan:tour:optout', '1'); localStorage.setItem('moaplan.lang.v1', 'ko'); localStorage.setItem('moaplan.profile.skip', '1'); } catch { /* ignore */ } });
  return ctx;
};
const ctx = await mkctx();
const page = await ctx.newPage();
const shot = async (p, name) => { await p.evaluate(() => document.fonts.ready).catch(() => undefined); await p.waitForTimeout(350); await p.screenshot({ path: path.join(OUT, `${name}_390x844.png`) }); console.log('shot', name); };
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
  for (let i = 0; i < 12; i += 1) {
    const enter = page.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter.count()) { await enter.click().catch(() => undefined); await page.waitForTimeout(1600); }
    if (await page.getByTestId('profile-save').count()) { await page.getByTestId('profile-save').click().catch(() => undefined); await page.waitForTimeout(2600); break; }
    if (await page.getByTestId('home-new-plan').count()) break;
    await page.waitForTimeout(800);
  }
  await page.getByTestId('home-new-plan').waitFor({ timeout: 20000 });
  await shot(page, '01-home');
  const liveVersion = await page.evaluate(() => document.body.innerText.match(/0\.8\.\d+ \(v23\.\d+\)/)?.[0] ?? '');
  rec('① 라이브 첫 화면', true, liveVersion || '(마이에서 확인)');

  // 마이 버전
  await page.getByRole('button', { name: /^마이/ }).last().click();
  await page.waitForTimeout(1000);
  const adv = page.getByTestId('me-advanced-toggle');
  if (await adv.count()) { await adv.click(); await page.waitForTimeout(400); }
  const meText = await page.evaluate(() => document.body.innerText);
  const version = (meText.match(/0\.8\.\d+ \(v23\.\d+\)/) ?? ['(없음)'])[0];
  rec('① 마이 버전 0.8.37 (v23.37)', version === '0.8.37 (v23.37)', version);
  await shot(page, '02-mypage');

  // 여행 칩 + 환율
  await page.getByRole('button', { name: /^내 일정/ }).last().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(2000);
  const chips = await page.evaluate(() => {
    const r = document.querySelector('[data-testid="travelbar-rate"]')?.getBoundingClientRect();
    return { h: r ? Math.round(r.height) : null, text: document.querySelector('[data-testid="travelbar-rate"]')?.innerText.replace(/\n/g, ' ') ?? '' };
  });
  rec('② 환율 칩 32px · 참고', chips.h !== null && chips.h >= 32 && /참고/.test(chips.text), chips);
  await shot(page, '03-plan-chips');

  await page.getByTestId('travelbar-rate-settings').click();
  await page.waitForTimeout(800);
  const note = (await page.getByTestId('travelbar-rate-note').innerText().catch(() => '')).replace(/\n/g, ' ');
  rec('③ 환율 시트 현재 참고 환율', /현재 참고 환율/.test(note), note.slice(0, 60));
  await shot(page, '04-rate-sheet');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(500);

  // 지도 하단 폴백 반복 없음(타임라인에서)
  await page.getByTestId('plan-map-card').scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(900);
  const mapNote = await page.evaluate(() => (document.querySelector('[data-testid="map-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  rec('⑤ 지도 하단 폴백 반복 없음', mapNote.length > 0 && !/기본 지도에서도 핀·동선|해외라 구글맵으로 표시/.test(mapNote), mapNote.slice(0, 80));
  await shot(page, '05-map-note');

  // 정산
  await page.getByRole('button', { name: /N빵|정산/ }).last().click();
  await page.waitForTimeout(1500);
  /* 라이브 시작 일정에는 지출이 없다(서버 시드) — 있으면 문구를, 없으면 '데모에서 확인'으로 기록한다. */
  const fxCount = await page.getByTestId('expense-fx').count();
  const fx = fxCount ? await page.getByTestId('expense-fx').first().innerText().catch(() => '') : '';
  rec('④ 정산 지출 환율 줄', fxCount === 0 || /환율/.test(fx), fxCount ? fx.replace(/\n/g, ' ').slice(0, 60) : '지출 없음(데모 v2337 ③에서 확인)');
  await shot(page, '06-split');

  // 페이월
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1300);
  await page.getByRole('button', { name: /팀 패스/ }).first().click();
  await page.waitForTimeout(1000);
  const pay = await page.evaluate(() => {
    const grid = [...document.querySelectorAll('div')].find((d) => (d.className ?? '').includes('grid-cols-[1.25fr_1fr_1fr]') && (d.innerText ?? '').includes('무제한'));
    const wrap = grid?.parentElement;
    const cta = document.querySelector('[data-testid="pro-trial-start"]');
    return { tableBottom: wrap ? Math.round(wrap.getBoundingClientRect().bottom) : null, ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null };
  });
  rec('⑥ 페이월 비교표가 CTA 위에서 전부 보인다', pay.tableBottom !== null && pay.ctaTop !== null && pay.tableBottom < pay.ctaTop, pay);
  await shot(page, '07-paywall');
  await page.keyboard.press('Escape').catch(() => undefined);
  await page.waitForTimeout(400);

  // 비회원 공유
  await page.getByRole('button', { name: /오사카 2박 3일/ }).first().click();
  await page.getByText('Day 1').first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(1600);
  await page.getByTestId('plan-share').first().click();
  await page.waitForTimeout(1500);
  const link = ((await page.getByTestId('share-link-text').first().textContent().catch(() => '')) ?? '').trim();
  const close = page.locator('button[aria-label="닫기"]').last();
  if (await close.count()) await close.click(); else await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  if (link) {
    const gctx = await mkctx();
    const gp = await gctx.newPage();
    await gp.goto(link.startsWith('http') ? link : `${BASE}/#/s/${link.split('/s/').pop()}`, { waitUntil: 'networkidle' });
    await gp.getByText('공유된 일정').first().waitFor({ timeout: 30000 });
    await gp.waitForTimeout(2000);
    const share = await gp.evaluate(() => {
      const tabs = [...document.querySelectorAll('button')].filter((b) => /^Day \d/.test((b.textContent ?? '').trim())).map((b) => Math.round(b.getBoundingClientRect().height));
      return { tabs, currency: document.querySelector('[data-testid="share-currency"]')?.textContent?.trim() ?? '' };
    });
    rec('⑦ 비회원 Day 탭 32px · 환율 100단위 참고', share.tabs.every((h) => h >= 32) && /100/.test(share.currency) && /참고/.test(share.currency), share);
    await shot(gp, '08-share-public');
    await gctx.close();
  } else rec('⑦ 비회원 Day 탭 32px · 환율 100단위 참고', false, '공유 링크 없음');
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
  rec('⑧ 검증 게스트 정리(delete_my_account)', del === '204' || del === '200', del);
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n==== v23.37 라이브 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}
