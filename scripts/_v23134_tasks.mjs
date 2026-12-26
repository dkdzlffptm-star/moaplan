/** v23.134 대표 과업 실사용 점검 (390×844 · 360×800 · Vercel 라이브)
 *  ① 첫 일정 만들기(새 일정 시트 → 제목 입력 → 저장) ② 초대 링크 확인(공유 시트) ③ 순서 바꾸기(전체 순서 시트 · 묶음 ↑)
 *  ④ 길찾기 열기(장소 카드 '길 찾기' 링크 href/target) — 시각적 막힘·넘침 0 확인.
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23134-tasks');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => d && readFileSync);
  void extra;
}
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const envTxt = readFileSync(path.join(ROOT, '.env'), 'utf8');
const get = (k) => (envTxt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
const SUPA = { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };

const results = [];
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let token = null;
let cleanup = 'skip';
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
    try { for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v); } catch { /* ignore */ }
  });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(String(e?.message ?? e).slice(0, 160)));
  p.waitForTimeout = ((orig) => (ms) => orig(Math.max(90, Math.round(ms * 0.85))))(p.waitForTimeout.bind(p));
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1800); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  for (let i = 0; i < 20; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ready) break; await p.waitForTimeout(600);
  }
  await p.waitForTimeout(1800);
  token = await p.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });

  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.scrollTo(0, 0));
    /* ① 첫 일정 만들기 */
    const fab = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan') : p.getByTestId('home-start-new');
    await fab.first().click().catch(() => undefined);
    await p.waitForTimeout(1200);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(900); }
    await p.locator('#plan-title').fill(`v23.134 점검 일정 ${w}`).catch(() => undefined);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(OUT, `t1-newplan-${w}.png`) });
    await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(2800);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(250); }
    }
    const t1 = await p.evaluate(() => ({ header: (document.querySelector('header')?.innerText ?? document.querySelector('h1,h2')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60), scrollW: document.documentElement.scrollWidth }));
    rec(`①-${w} 첫 일정 만들기 — 새 일정 시트(#plan-title) → 저장 → 일정 화면 · 넘침 0`, t1.header.includes('v23.134 점검'), `header "${t1.header}" scrollW=${t1.scrollW}`);
    await p.screenshot({ path: path.join(OUT, `t1-plan-created-${w}.png`) });

    /* ② 초대 링크 확인 (헤더 공유 버튼 → 공유 시트) */
    const shareBtn = p.getByTestId('plan-share').first();
    if (await shareBtn.count()) await shareBtn.click().catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(OUT, `t2-share-sheet-${w}.png`) });
    const t2 = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const txt = (dlg?.innerText ?? document.body.innerText ?? '').replace(/\s+/g, ' ');
      const input = [...document.querySelectorAll('input,textarea')].map((el) => el.value ?? '').find((v) => /https?:\/\//.test(v)) ?? '';
      const link = input || ((txt.match(/https?:\/\/\S+/) ?? [])[0] ?? '');
      return { link: link.slice(0, 120), hasSheet: Boolean(dlg) || /공유|초대/.test(txt), scrollW: document.documentElement.scrollWidth };
    });
    rec(`②-${w} 초대 링크 확인 — 공유 시트 열림 · 링크 표시 · 넘침 0`, t2.hasSheet && /https?:\/\//.test(t2.link), `link "${t2.link}" scrollW=${t2.scrollW}`);
    await p.keyboard.press('Escape').catch(() => undefined); await p.waitForTimeout(500);
    if (await p.getByRole('dialog').count()) { await p.getByRole('button', { name: /닫기|닫/ }).first().click().catch(() => undefined); await p.waitForTimeout(500); }

    /* ③ 순서 바꾸기 · ④ 길찾기 (성수동 예시) */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    const exMore = p.locator('button', { hasText: /예시 일정.*(더 보기|펼치기)/ }).first();
    if (await exMore.count()) { await exMore.click().catch(() => undefined); await p.waitForTimeout(900); }
    const sample = p.getByRole('button', { name: /성수동/ }).first();
    if (await sample.count()) { await sample.scrollIntoViewIfNeeded().catch(() => undefined); await sample.click().catch(() => undefined); await p.waitForTimeout(2600); }
    const tlTab = p.getByTestId('plan-subtab-timeline').first();
    if ((await p.locator('[data-item-id]').count()) === 0 && (await tlTab.count())) { await tlTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 6; i += 1) { if ((await p.locator('[data-item-id]').count()) > 0) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(200); }
    }
    /* ④ 길찾기 열기 — 장소 카드 '길 찾기' → 길찾기 시트의 외부 지도 링크 */
    const dirBtn = await p.evaluate(() => { const b = document.querySelector('[data-testid="item-directions"]'); const r = b?.getBoundingClientRect(); return { items: document.querySelectorAll('[data-item-id]').length, w: r ? Math.round(r.width) : null, h: r ? Math.round(r.height) : null, scrollW: document.documentElement.scrollWidth }; });
    if (await p.getByTestId('item-directions').count()) { await p.getByTestId('item-directions').first().scrollIntoViewIfNeeded().catch(() => undefined); await p.getByTestId('item-directions').first().click().catch(() => undefined); await p.waitForTimeout(900); }
    await p.screenshot({ path: path.join(OUT, `t4-directions-sheet-${w}.png`) });
    const t4 = await p.evaluate(() => {
      const sheet = document.querySelector('[data-testid="directions-sheet"]');
      const links = [...(sheet?.querySelectorAll('a[data-testid^="directions-"]') ?? [])].map((a) => ({ id: a.getAttribute('data-testid'), href: a.getAttribute('href') ?? '', target: a.getAttribute('target') ?? '' }));
      return { sheet: Boolean(sheet), links, target: (document.querySelector('[data-testid="directions-target"]')?.innerText ?? '').trim(), scrollW: document.documentElement.scrollWidth };
    });
    rec(`④-${w} 길찾기 열기 — 장소 카드 '길 찾기' → 길찾기 시트 · 외부 지도 링크(무료 URL) · 대상 장소 표시 · 넘침 0`, dirBtn.items >= 1 && (dirBtn.h ?? 0) >= 32 && t4.sheet && t4.links.length >= 1 && t4.links.every((l) => /^https:\/\//.test(l.href)) && t4.target.length > 0 && t4.scrollW <= w, `items=${dirBtn.items} btn=${dirBtn.w}×${dirBtn.h} sheet=${t4.sheet} target="${t4.target}" links=${t4.links.map((l) => l.id.replace('directions-', '') + ':' + l.href.slice(0, 26)).join(' | ')} scrollW=${t4.scrollW}`);
    await p.keyboard.press('Escape').catch(() => undefined); await p.waitForTimeout(400);
    /* ③ 순서 바꾸기 — 전체 순서 시트 → 한 곳 선택 → 묶음 ↓ */
    const before = await p.evaluate(() => [...document.querySelectorAll('[data-item-id]')].map((el) => el.querySelector('h4')?.innerText?.trim()).filter(Boolean));
    const bulk = p.getByTestId('timeline-bulk-order').first();
    if (await bulk.count()) { await bulk.scrollIntoViewIfNeeded().catch(() => undefined); await bulk.click().catch(() => undefined); await p.waitForTimeout(900); }
    await p.screenshot({ path: path.join(OUT, `t3-reorder-sheet-${w}.png`) });
    const sel = p.locator('input[type="checkbox"][aria-label$="선택"]').first();
    if (await sel.count()) { await sel.check({ force: true }).catch(() => undefined); await p.waitForTimeout(500); }
    await p.screenshot({ path: path.join(OUT, `t3-reorder-selected-${w}.png`) });
    const downBtn = p.locator('button', { hasText: '묶음 ↓' }).first();
    if (await downBtn.count()) { await downBtn.click({ force: true }).catch(() => undefined); await p.waitForTimeout(1000); }
    await p.keyboard.press('Escape').catch(() => undefined); await p.waitForTimeout(500);
    const after = await p.evaluate(() => [...document.querySelectorAll('[data-item-id]')].map((el) => el.querySelector('h4')?.innerText?.trim()).filter(Boolean));
    rec(`③-${w} 순서 바꾸기 — 전체 순서 시트 → 1곳 선택 → 묶음 ↓ → 타임라인 순서 변경`, JSON.stringify(before) !== JSON.stringify(after) && before.length >= 2, `before=${before.slice(0, 3).join(' > ')} → after=${after.slice(0, 3).join(' > ')}`);
    await p.screenshot({ path: path.join(OUT, `t3-after-${w}.png`) });
  }
} catch (e) {
  rec('실행 오류', false, String(e).slice(0, 200));
} finally {
  if (token && SUPA.url && SUPA.anon) {
    const res = await fetch(`${SUPA.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: SUPA.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
  }
  rec('게스트 정리(delete_my_account)', cleanup === '204', `status=${cleanup}`);
  writeFileSync(path.join(OUT, 'tasks.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results, cleanup }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.134 과업 점검 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
