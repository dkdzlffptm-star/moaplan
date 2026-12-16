/**
 * v23.56 ③ 라이브 확인 — 구글맵 데모 키 한도 상태 + OSM 폴백 배지의 '이유·한계' 한 줄.
 *   게스트 1개 → 국내 일정(경복궁) → 동선 지도 → '구글맵' 탭 → 폴백이면 새 why 줄 확인 → 204 정리
 * 결과: qa-results/v2356-live/08-osm-fallback*.png · fallback.json
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2356-live');
mkdirSync(OUT, { recursive: true });
const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
if (existsSync(sysroot)) process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const BASE = process.env.MOA_BASE ?? 'https://moaplan-app.vercel.app';
const envText = readFileSync(path.join(ROOT, '.env'), 'utf8');
const env = (key) => envText.split('\n').find((l) => l.startsWith(`${key}=`))?.split('=').slice(1).join('=').trim() ?? '';
const SUPABASE_URL = env('VITE_SUPABASE_URL');
const SUPABASE_ANON = env('VITE_SUPABASE_ANON_KEY');

const rows = [];
const rec = (step, ok, detail) => {
  rows.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step} — ${JSON.stringify(detail).slice(0, 320)}`);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.addInitScript(() => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan:tour:optout': '1',
      'moaplan.profile.skip': '1',
      'moaplan.lang.v1': 'ko',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.guide.v1': 'done',
      'moaplan.liveHint.v1': 'done',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
});
const p = await ctx.newPage();
const gmap = [];
p.on('console', (m) => {
  const t = m.text();
  if (/Maps Demo Key limit reached|Google Maps JavaScript API error|InvalidKeyMapError/i.test(t)) gmap.push(t.slice(0, 120));
});
let token = null;
let cleanup = null;
try {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(2200);
  if (await p.getByText('로그인 없이 둘러보기').count()) {
    await p.getByText('로그인 없이 둘러보기').first().click().catch(() => undefined);
    await p.waitForTimeout(6500);
  }
  if (await p.getByTestId('nickname-name').count()) {
    await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
    await p.getByTestId('nickname-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  token = await p.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const v = JSON.parse(localStorage.getItem(key) ?? '{}');
        const t = v?.access_token ?? v?.currentSession?.access_token ?? v?.session?.access_token ?? null;
        if (t) return t;
      } catch { /* ignore */ }
    }
    return null;
  });
  rec('게스트 시작', Boolean(token), `token=${Boolean(token)}`);

  /* 국내 일정(목적지 없음) → 경복궁 담기 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  await startNew.first().click().catch(() => undefined);
  await p.waitForTimeout(1600);
  if (await p.getByTestId('newplan-manual').count()) await p.getByTestId('newplan-manual').click().catch(() => undefined);
  await p.waitForTimeout(1200);
  if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
  await p.waitForTimeout(500);
  if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
  await p.waitForTimeout(3400);
  if (await p.getByTestId('nickname-name').count()) {
    await p.getByTestId('nickname-name').fill('성우').catch(() => undefined);
    await p.getByTestId('nickname-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
  rec('국내 일정 생성', p.url().includes('/plan/'), p.url().replace(BASE, ''));

  const add = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
  await add.scrollIntoViewIfNeeded().catch(() => undefined);
  await add.click().catch(() => undefined);
  await p.waitForTimeout(1600);
  await p.locator('input.input').first().fill('경복궁').catch(() => undefined);
  let n = 0;
  for (let i = 0; i < 50; i += 1) {
    await p.waitForTimeout(400);
    n = await p.locator('[data-testid="place-remote-result"]').count();
    if (n > 0) break;
  }
  rec('국내 검색 결과(경복궁)', n > 0, `rows=${n}`);
  if (n > 0) {
    await p.locator('[data-testid="place-remote-result"]').first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('place-save').count()) await p.getByTestId('place-save').click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }

  /* 동선 지도 열기 — 타임라인 지도 토글 */
  const mapToggle = p.locator('[data-testid="route-map-title"]').first();
  if (await mapToggle.count()) await mapToggle.click().catch(() => undefined);
  await p.waitForTimeout(2500);
  const switchRow = await p.getByTestId('map-switch-row').count();
  rec('동선 지도 + 지도 전환 탭이 보인다', switchRow > 0, `switchRow=${switchRow}`);
  let before = null;
  if (switchRow) {
    before = await p.evaluate(() => ({
      active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
      why: (document.querySelector('[data-testid="map-route-fallback-why"]')?.textContent ?? '').trim(),
      notice: (document.querySelector('[data-testid="map-route-fallback-notice"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
    }));
    const googleTab = p.getByTestId('map-provider-google');
    const hasGoogle = (await googleTab.count()) > 0;
    rec('지도 전환 탭에 구글맵이 있다(데모 키 존재)', hasGoogle, `googleTab=${hasGoogle} · before active="${before.active}"`);
    if (hasGoogle) {
      await googleTab.click().catch(() => undefined);
      /* 구글맵 스크립트가 실패하면 앱이 자동으로 기본 지도로 돌아온다 — 최대 12초 관찰 */
      for (let i = 0; i < 24; i += 1) {
        await p.waitForTimeout(500);
        const now = await p.evaluate(() => document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '');
        if (now === 'google') break;
        if (i > 6 && now === 'basic' && (await p.getByTestId('map-route-fallback-notice').count())) break;
      }
      await p.waitForTimeout(1200);
      const after = await p.evaluate(() => ({
        active: document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? '',
        why: (document.querySelector('[data-testid="map-route-fallback-why"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        notice: (document.querySelector('[data-testid="map-route-fallback-notice"]')?.textContent ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      }));
      await p.evaluate(() => document.querySelector('[data-testid="map-route-fallback-notice"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(400);
      const file = path.join(OUT, '08-osm-fallback_390x844.png');
      await p.screenshot({ path: file });
      if (after.active === 'google') {
        rec('③ 구글맵 데모 키 한도 회복 — 구글맵으로 그려졌다(재촬영)', true, `active=google · ${gmap.slice(0, 1).join(' | ') || 'no error'}`);
      } else {
        rec('③ 구글맵 데모 키 한도 미회복 — OSM 폴백', after.active === 'basic', `active="${after.active}" · console=${gmap.slice(0, 2).join(' | ') || '없음'}`);
        rec(
          '③ 폴백 배지에 이유·한계 한 줄(map-route-fallback-why)이 붙는다',
          /구글맵이 지금 안 떠서예요/.test(after.why) && /영업시간·평점은 담기지 않아요/.test(after.why),
          `why="${after.why}" · notice="${after.notice.slice(0, 70)}"`,
        );
        rec('③ 폴백 배지가 390 안에 들어온다(넘침 0)', after.scrollW <= 390, `scrollWidth ${after.scrollW}`);
      }
      writeFileSync(path.join(OUT, 'fallback.json'), JSON.stringify({ at: new Date().toISOString(), before, after, gmap: gmap.slice(0, 5), file }, null, 1));
    }
  }
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  if (token && SUPABASE_URL && SUPABASE_ANON) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  }
  writeFileSync(path.join(OUT, 'fallback-results.json'), JSON.stringify({ at: new Date().toISOString(), rows, cleanup }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = rows.filter((r) => !r.ok);
console.log(`\n==== v23.56 폴백 확인 ${rows.length}건 · 통과 ${rows.length - failed.length} · 실패 ${failed.length} · 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
