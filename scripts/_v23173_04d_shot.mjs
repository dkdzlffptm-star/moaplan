/**
 * v23.185 라이브 1x 보조 컷 — 04d-home-import-restored (데모 빌드 · 실서버 OAuth 아님)
 * v23169-check ③ 의 04d 실제 복원 흐름(게스트 일정 2개 → 백업 저장 → 계정 전환 → 복원 완료 카드)만 그대로 재현해
 * qa-results/v23173-live/raw/04d-home-import-restored.png (DPR 2 · 390x844) 를 남긴다.
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23173-live', 'raw');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(600);
};
let backupPath = null;
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  const p = await ctx.newPage();
  p.on('pageerror', () => undefined);
  await enterGuest(p);

  /* (a) 새 일정 1개를 UI 로 만들고, 씨드 장소를 붙인 두 번째 일정을 상태에 넣는다. */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('부산 미식 산책').catch(() => undefined); await p.waitForTimeout(250); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(280);
    }
  }
  await p.waitForTimeout(500);
  const MADE = await p.evaluate(() => {
    const raw = localStorage.getItem('moaplan.demo.state.v2');
    if (!raw) return null;
    const st = JSON.parse(raw);
    const starter = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
    const own = st.plans.filter((pl) => !starter.has(pl.id));
    if (own.length === 0) return { err: 'own plan 0' };
    const first = own[0];
    const seedItems = st.items.filter((it) => it.plan_id === 'plan_osaka').slice(0, 2);
    const added = seedItems.map((it, k) => ({ ...it, id: `itm_busan_${k}`, plan_id: first.id, day_index: 1, sort_order: k }));
    const second = {
      ...first, id: 'plan_restored_osaka', title: '오사카 2박 3일 맛집 여행', kind: 'travel', destination: '오사카', emoji: '✈️',
      share_slug: 'osaka-trip-restored', start_date: '2027-01-20', end_date: '2027-01-22', currency: 'JPY',
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    };
    const secondItems = st.items.filter((it) => it.plan_id === 'plan_osaka').slice(0, 3).map((it, k) => ({ ...it, id: `itm_osaka_r_${k}`, plan_id: 'plan_restored_osaka', day_index: 1, sort_order: k }));
    st.plans = [...st.plans, second];
    st.items = [...st.items, ...added, ...secondItems];
    localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    return { ids: st.plans.map((pl) => pl.id), own: own.map((pl) => pl.id), items: st.items.length };
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);

  /* (b) 백업 파일 저장 → 게스트가 만든 2개 일정만 남기기 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => undefined),
  ]);
  if (dl) {
    const rawPath = path.join(OUT, '_demo-backup-raw.json');
    await dl.saveAs(rawPath).catch(() => undefined);
    backupPath = path.join(OUT, '_demo-backup.json');
    const payload = JSON.parse(readFileSync(rawPath, 'utf8'));
    const starter = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
    payload.data.plans = (payload.data.plans ?? []).filter((bundle) => !starter.has(bundle.plan?.id));
    writeFileSync(backupPath, JSON.stringify(payload, null, 2));
  } else throw new Error('backup download 없음');

  /* (c) Google 계정 전환(데모) — 게스트 일정 제거 */
  await p.evaluate(() => {
    localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: 'seongu' }));
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'guest-0001', at: Date.now() }));
    localStorage.removeItem('moaplan.restoreComplete.v1');
    localStorage.removeItem('moaplan.guestRestorePrompt.v1');
    localStorage.removeItem('moaplan.backup.lastAt');
    localStorage.removeItem('moaplan.backup.confirmedAt');
    const raw = localStorage.getItem('moaplan.demo.state.v2');
    if (raw) {
      const st = JSON.parse(raw);
      const starter = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
      const keepPlans = st.plans.filter((pl) => starter.has(pl.id));
      const keepIds = new Set(keepPlans.map((pl) => pl.id));
      st.plans = keepPlans;
      st.items = st.items.filter((it) => keepIds.has(it.plan_id));
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    }
  });
  await p.goto(`${BASE}/?r=171p#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1900);

  /* (d) 마이에서 실제 복원(업로드 → 미리보기 → 복원하기) → 홈 복원 완료 카드 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const inp = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (await inp.count()) {
    await inp.setInputFiles(backupPath).catch(() => undefined);
    await p.waitForTimeout(1100);
    if (await p.evaluate(() => Boolean(document.querySelector('[data-testid="restore-preview"]')))) {
      await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
      await p.waitForTimeout(3200);
    }
  }
  await p.waitForTimeout(1500);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  const DONE = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid="home-guest-import"]');
    return sec ? {
      title: (document.querySelector('[data-testid="home-guest-import-title"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      chip: (document.querySelector('[data-testid="home-guest-import-restored"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(sec.getBoundingClientRect().height),
      cards: [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((c) => (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 100)),
    } : null;
  });
  await p.evaluate(() => { const el = document.querySelector('[data-testid="home-guest-import"]'); if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 66)); });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  const file = path.join(OUT, '04d-home-import-restored.png');
  await p.screenshot({ path: file });
  writeFileSync(path.join(OUT, '04d-meta.json'), JSON.stringify({ at: new Date().toISOString(), made: MADE, done: DONE }, null, 1));
  console.log('04d shot →', file, JSON.stringify(DONE).slice(0, 400));
  /* 임시 백업 파일 정리 */
  try { (await import('node:fs')).unlinkSync(path.join(OUT, '_demo-backup-raw.json')); (await import('node:fs')).unlinkSync(path.join(OUT, '_demo-backup.json')); } catch { /* ignore */ }
  await ctx.close();
} catch (e) {
  console.error('04d 실패:', e instanceof Error ? e.message : String(e));
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
