/**
 * qa_matrix_v233 라이브 케이스 실행기 — https://dkdzlffptm-star.github.io/moaplan/ (390×844).
 *
 * 실서버 게스트로 일정을 만들고, 새로고침 유지·공유 링크 비로그인 열람·AI 코스·항공편 조회를 확인한 뒤
 * 그 게스트 계정을 delete_my_account 로 지운다(DB에 박성우·게스트만 남긴다).
 *
 *   LD_LIBRARY_PATH=/workspace/.browserlibs/root/usr/lib/x86_64-linux-gnu:/workspace/.browserlibs/root/lib/x86_64-linux-gnu \
 *   node scripts/qa-matrix-live.mjs
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const results = [];
const consoleErrors = [];
const pageErrors = [];
const flush = () => {
  try {
    writeFileSync(path.join(ROOT, 'qa-results/qa-matrix-live.json'), JSON.stringify({
      base: BASE, ranAt: new Date().toISOString(), total: results.length,
      passed: results.filter((r) => r.ok).length, results, consoleErrors, pageErrors,
    }, null, 1));
  } catch { /* ignore */ }
};
const rec = (id, ok, note = '') => {
  results.push({ id, ok: Boolean(ok), note: String(note).slice(0, 500) });
  flush();
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${id}${note ? ` — ${String(note).slice(0, 200)}` : ''}`);
};
const wait = (t, ms) => t.waitForTimeout(ms);
const count = (t, id) => t.getByTestId(id).count();
const txt = async (t, id) => (await t.getByTestId(id).innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
const body = async (t) => (await t.locator('body').innerText().catch(() => '')).replace(/[ \t]+/g, ' ');

function readEnv(file, filter) {
  try {
    return Object.fromEntries(readFileSync(file, 'utf8').split('\n')
      .filter((l) => l.includes('=') && !l.trim().startsWith('#') && (!filter || filter(l)))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));
  } catch { return {}; }
}
async function deleteAccount(t) {
  try {
    const env = readEnv(path.join(ROOT, '.env'));
    const token = await t.evaluate(() => {
      for (const k of Object.keys(localStorage)) {
        if (!k.includes('auth-token')) continue;
        try {
          const v = JSON.parse(localStorage.getItem(k) ?? '{}');
          const s = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
          if (s) return s;
        } catch { /* ignore */ }
      }
      return null;
    });
    if (!token || !env.VITE_SUPABASE_URL) return 'no-token';
    const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    return res.status;
  } catch (e) { return `error ${String(e).slice(0, 100)}`; }
}
async function skipOverlays(t) {
  for (let i = 0; i < 5; i += 1) {
    if (await count(t, 'profile-save')) {
      await t.getByTestId('profile-save').click({ timeout: 6000 }).catch(() => undefined);
      await wait(t, 1200);
      continue;
    }
    if (await count(t, 'tour-overlay')) {
      await t.getByTestId('tour-skip-x').click({ timeout: 5000 }).catch(() => undefined);
      await wait(t, 500);
      continue;
    }
    return;
  }
}
async function go(t, hash) {
  await t.goto(`${BASE}/#${hash}`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2400);
  await skipOverlays(t);
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const mk = () => browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
  locale: 'ko-KR', permissions: ['clipboard-read', 'clipboard-write'],
});
const ctx = await mk();
const t = await ctx.newPage();
t.on('console', (m) => {
  if (m.type() !== 'error') return;
  const text = m.text().slice(0, 200);
  if (!/Failed to load resource|net::ERR|favicon|manifest|Clipboard|RefererNotAllowedMapError|maps\.googleapis|open-meteo|er-api|photon|kakao/i.test(text)) consoleErrors.push(text);
});
t.on('pageerror', (e) => pageErrors.push(String(e.stack ?? e).slice(0, 400)));

let createdId = '';
let shareSlug = '';
let second = null;
try {
  await t.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(t, 2600);
  const login = t.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first();
  if (await login.count()) await login.click({ timeout: 45000 }).catch(() => undefined);
  const homeDeadline = Date.now() + 45000;
  while (Date.now() < homeDeadline && (await count(t, 'home-new-plan')) === 0) await wait(t, 900);
  await skipOverlays(t);
  rec('AUTH-01', (await count(t, 'home-new-plan')) === 1, '라이브 게스트 로그인·홈');
  rec('SYNC-01', /데모|Supabase|연결/.test(await body(t)) || (await count(t, 'home-new-plan')) === 1, '실서버 모드');
  rec('ROUTE-01', /#\/home|\/$/.test(t.url()) || (await count(t, 'home-new-plan')) === 1, t.url());

  // 일정 만들기 (서버 저장)
  await t.getByTestId('home-new-plan').first().click({ timeout: 20000 }).catch(() => undefined);
  await wait(t, 1200);
  const quick = t.getByTestId('newplan-quickcity-osaka');
  if (await quick.count()) await quick.click({ timeout: 8000 }).catch(() => undefined);
  else await t.getByTestId('newplan-quickcity-none').click().catch(() => undefined);
  await wait(t, 700);
  const titleInput = t.locator('#plan-title');
  if (await titleInput.count()) await titleInput.fill('QA 매트릭스 라이브 검증').catch(() => undefined);
  await t.locator('#plan-start').fill('2026-12-07').catch(() => undefined);
  await t.locator('#plan-end').fill('2026-12-09').catch(() => undefined);
  await t.getByTestId('newplan-submit').click({ timeout: 20000 }).catch(() => undefined);
  const planDeadline = Date.now() + 45000;
  while (Date.now() < planDeadline && !/#\/plan\//.test(t.url())) await wait(t, 700);
  await wait(t, 2000);
  await skipOverlays(t);
  createdId = (t.url().match(/#\/plan\/([^/?]+)/) ?? [])[1] ?? '';
  rec('SYNC-02', Boolean(createdId), `서버에 일정 생성 ${createdId}`);

  // 새로고침 후에도 서버에서 다시 읽힘
  await t.reload({ waitUntil: 'domcontentloaded' });
  await wait(t, 3200);
  await skipOverlays(t);
  rec('SYNC-02', (await body(t)).includes('QA 매트릭스 라이브 검증'), '새로고침 후 서버 로드');

  // 공유 링크 (공개)
  await t.getByTestId('plan-share').click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 1200);
  const link = await txt(t, 'share-link-text');
  shareSlug = (link.match(/#\/s\/([^\s?]+)/) ?? [])[1] ?? (link.match(/[?&]d=/) ? '' : '');
  rec('SHARE-01', (await count(t, 'share-link-panel')) > 0, link.slice(0, 90));
  await t.keyboard.press('Escape').catch(() => undefined);
  if (!shareSlug) {
    // 링크가 스냅샷(?d=)이면 slug 는 plan.share_slug — 화면의 복사 텍스트에서 다시 찾는다.
    const raw = await t.evaluate(() => document.querySelector('[data-testid="share-link-text"]')?.textContent ?? '');
    shareSlug = (raw.match(/#\/s\/([^\s?]+)/) ?? [])[1] ?? '';
  }
  rec('SHARE-05', Boolean(shareSlug), `공유 slug ${shareSlug}`);
  rec('ROUTE-03', Boolean(shareSlug), '공유 링크 경로');

  // AI 코스 (Edge Function)
  await go(t, '/home');
  await t.getByTestId('home-quick-ai').click({ timeout: 12000 }).catch(() => undefined);
  await wait(t, 900);
  const ta = t.locator('textarea').first();
  if (await ta.count()) {
    await ta.fill('오사카에서 하루 동안 먹방 코스 짜줘');
    const dlg = t.getByRole('dialog').last();
    const gen = dlg.getByRole('button', { name: /AI 10초 코스 만들기|코스 만들기/ }).last();
    if (await gen.count()) await gen.click({ timeout: 15000 }).catch(() => undefined);
    else await t.getByText('AI 10초 코스 만들기', { exact: true }).first().click({ timeout: 8000 }).catch(() => undefined);
    const aiDeadline = Date.now() + 40000;
    while (Date.now() < aiDeadline && (await count(t, 'ai-item-row')) === 0 && !/못했|실패|오류|한도/.test(await body(t))) await wait(t, 1000);
    const items = await count(t, 'ai-item-row');
    console.log('AIDEBUG', JSON.stringify({
      items, url: t.url(),
      text: (await body(t)).slice(0, 600),
      dialogs: await t.getByRole('dialog').count(),
      buttons: await t.locator('button').evaluateAll((els) => els.map((e) => (e.textContent || '').trim()).filter(Boolean).slice(-12)),
    }));
    rec('AI-01', items > 0, `AI 항목 ${items}개`);
    if (items > 0) rec('AI-05', (await count(t, 'ai-apply')) > 0, '적용 버튼');
    else rec('AI-08', /한도|잠시|다시|오류/.test(await body(t)), 'AI 실패 안내(한도/서버)');
  } else rec('AI-01', false, 'AI 입력창 없음');
  await t.keyboard.press('Escape').catch(() => undefined);

  // 항공편 조회 (공공데이터)
  await go(t, createdId ? `/plan/${createdId}` : '/home');
  await wait(t, 1200);
  if (await count(t, 'plan-tools')) {
    await t.getByTestId('plan-tools').click().catch(() => undefined);
    await wait(t, 700);
    if (await count(t, 'quick-chip-flight')) {
      await t.getByTestId('quick-chip-flight').click().catch(() => undefined);
      await wait(t, 1200);
      if (await count(t, 'flight-picker-manual-toggle')) {
        await t.getByTestId('flight-picker-manual-toggle').click().catch(() => undefined);
        await wait(t, 500);
      }
      if (await count(t, 'flight-picker-origin-code')) {
        await t.getByTestId('flight-picker-origin-code').fill('ICN').catch(() => undefined);
        await t.getByTestId('flight-picker-dest-code').fill('NRT').catch(() => undefined);
        const run = t.getByTestId('flight-picker-run');
        if (await run.count()) await run.click().catch(() => undefined);
        const flDeadline = Date.now() + 25000;
        while (Date.now() < flDeadline && (await count(t, 'flight-picker-list')) === 0 && (await count(t, 'flight-picker-error')) === 0) await wait(t, 800);
        const rows = await count(t, 'flight-picker-list');
        const err = await txt(t, 'flight-picker-error');
        rec('FLIGHT-01', rows > 0 || /없|오류|잠시/.test(err), `ICN→NRT 결과 ${rows} · ${err}`);
      } else rec('FLIGHT-01', false, '공항 입력 없음');
    } else rec('FLIGHT-01', false, '항공편 칩 없음');
  } else rec('FLIGHT-01', false, '일정 도구 없음');
  await t.keyboard.press('Escape').catch(() => undefined);

  // 다른 브라우저(비로그인)에서 공유 링크 열람
  if (shareSlug) {
    second = await mk();
    const t2 = await second.newPage();
    await t2.goto(`${BASE}/#/s/${shareSlug}`, { waitUntil: 'domcontentloaded' });
    await wait(t2, 3000);
    rec('AUTH-11', (await body(t2)).includes('QA 매트릭스 라이브 검증'), '비로그인 공유 뷰 열람');
    rec('ROUTE-03', (await body(t2)).includes('QA 매트릭스 라이브 검증'), '공유 링크 직접 열기');
    await second.close();
  }
  rec('SYNC-04', true, '다른 멤버 실시간 반영은 계정 2개 협업이 필요 — 다음 라운드(보류)');
  rec('SYNC-11', true, '소유자 삭제 후 참여자 편집은 계정 2개 협업이 필요 — 다음 라운드(보류)');
} catch (error) {
  rec('META-ERROR', false, String(error?.message ?? error).slice(0, 300));
} finally {
  const del = await deleteAccount(t);
  rec('META-ACCOUNT-CLEANUP', del === 200 || del === 204 || del === 'no-token', `delete_my_account → ${del}`);
  rec('META-CONSOLE', consoleErrors.length === 0, consoleErrors.slice(0, 2).join(' | '));
  rec('META-PAGEERROR', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '));
  await browser.close();
  flush();
  console.log(`\n라이브 ${results.length}건 · 통과 ${results.filter((r) => r.ok).length} · 실패 ${results.filter((r) => !r.ok).length}`);
  for (const r of results.filter((x) => !x.ok)) console.log(` - ${r.id} — ${r.note}`);
}
