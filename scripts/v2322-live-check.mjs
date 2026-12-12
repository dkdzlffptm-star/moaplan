/**
 * v23.22 (0.8.22) 라이브 검증 — 배포된 https://dkdzlffptm-star.github.io/moaplan/ 을 390×844 로 눌러 본다.
 *
 *   node scripts/v2322-live-check.mjs
 *
 * - 게스트 1명만 만들고, 끝나면 delete_my_account(204) 로 지운다(보호 계정 2개 유지).
 * - 라이브는 Gemini 이름 변환이 켜져 있어 해외 검색 결과가 여러 건 나온다(로컬 데모와 다른 점).
 * 결과: qa-results/v2322-live.json · 스크린샷 qa-results/v2322/live_*.png
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const BASE = (process.env.MOA_LIVE ?? 'https://dkdzlffptm-star.github.io/moaplan/').replace(/\/$/, '');
const OUT_DIR = path.join(ROOT, 'qa-results', 'v2322');
mkdirSync(OUT_DIR, { recursive: true });
const OUT = path.join(ROOT, 'qa-results', 'v2322-live.json');
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const env = Object.fromEntries(
  readFileSync(path.join(ROOT, '.env'), 'utf8')
    .split('\n')
    .filter((line) => line.includes('=') && !line.trim().startsWith('#'))
    .map((line) => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]),
);

const results = [];
function rec(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 700) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 220)}` : ''}`);
  writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), total: results.length, passed: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results }, null, 1));
}

const launchOpts = { args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] };
if (process.env.CHROME_PATH) launchOpts.executablePath = process.env.CHROME_PATH;
const browser = await chromium.launch(launchOpts);

async function accessToken(page) {
  return page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.includes('auth-token')) continue;
      try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        const token = value?.access_token ?? value?.currentSession?.access_token ?? value?.session?.access_token ?? null;
        if (token) return token;
      } catch {
        /* ignore */
      }
    }
    return null;
  });
}
async function deleteGuest(token) {
  if (!token) return 'no-token';
  const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  return String(res.status);
}

const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
page.on('dialog', (d) => d.accept().catch(() => undefined));
const wait = (ms) => page.waitForTimeout(ms);
const count = (id) => page.getByTestId(id).count();
const txt = async (id) => ((await count(id)) ? (await page.getByTestId(id).first().innerText()).replace(/\n/g, ' ').trim() : '');
const shot = (name, full = false) => page.screenshot({ path: path.join(OUT_DIR, name), fullPage: full });
const searchInput = () => page.locator('input.input.pl-10').first();

let token = null;
try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await wait(3500);
  for (let i = 0; i < 4; i += 1) {
    if (await count('home-new-plan')) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 20000 }).catch(() => undefined);
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline && !(await count('home-new-plan'))) await wait(900);
    if (await count('home-new-plan')) break;
    await wait(2500);
  }
  for (let i = 0; i < 6; i += 1) {
    if (await count('profile-save')) {
      await page.getByTestId('profile-save').click().catch(() => undefined);
      await wait(800);
      continue;
    }
    if (await count('tour-skip')) {
      await page.getByTestId('tour-skip').first().click({ force: true }).catch(() => undefined);
      await page.getByTestId('tour-skip-x').first().click({ force: true }).catch(() => undefined);
      await wait(500);
      continue;
    }
    break;
  }
  token = await accessToken(page);
  rec('라이브 게스트 로그인', Boolean(token) && (await count('home-new-plan')) > 0, token ? '게스트 세션 생성' : '세션 없음');

  // 버전·서비스워커 — 마이 > 고급 안에 있다
  await page.locator('nav[aria-label] button').filter({ hasText: '마이' }).first().click().catch(() => undefined);
  await wait(2200);
  if (await count('me-advanced-toggle')) {
    await page.getByTestId('me-advanced-toggle').click().catch(() => undefined);
    await wait(800);
  }
  const bodyText = (await count('me-advanced-body'))
    ? await page.getByTestId('me-advanced-body').innerText()
    : await page.locator('body').innerText();
  rec('라이브 버전 표기 0.8.22 (v23.22)', /0\.8\.22 \(v23\.22\)/.test(bodyText), (bodyText.match(/0\.8\.[0-9]+ \(v[0-9.]+\)/) ?? ['없음'])[0]);
  const swInfo = await page.evaluate(async () => {
    const regs = (await navigator.serviceWorker?.getRegistrations?.()) ?? [];
    const keys = (await caches?.keys?.()) ?? [];
    return { regs: regs.length, keys: keys.filter((k) => k.startsWith('moaplan-')) };
  });
  rec('서비스워커 캐시 moaplan-v23.22', swInfo.keys.includes('moaplan-v23.22'), `SW ${swInfo.regs}개 · ${swInfo.keys.join(',') || '캐시 없음'}`);

  // 일정은 REST 로 하나 만들고(빠르고 확실), 장소·AI·공유는 앱 화면에서 누른다.
  const uid = (() => {
    try {
      return JSON.parse(Buffer.from(String(token).split('.')[1], 'base64url').toString('utf8'))?.sub ?? null;
    } catch {
      return null;
    }
  })();
  const createRes = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/plans`, {
    method: 'POST',
    headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({
      owner_id: uid,
      title: 'v2322 라이브 점검',
      kind: 'travel',
      start_date: '2026-12-20',
      end_date: '2026-12-22',
      destination: '오사카',
      memo: '',
      emoji: '🍜',
      share_slug: `v2322-${Math.random().toString(36).slice(2, 8)}`,
      is_public: false,
      travel_mode: false,
      currency: 'JPY',
      exchange_rate: 9.4,
      checklist: [],
      budget_krw: 0,
      flights: [],
    }),
  });
  const createJson = await createRes.json().catch(() => null);
  const planId = Array.isArray(createJson) ? createJson[0]?.id : createJson?.id;
  if (planId) {
    await page.goto(`${BASE}/#/plan/${planId}`, { waitUntil: 'domcontentloaded' });
    await wait(3500);
  }
  const created = Boolean(planId) && (await count('plan-tools')) > 0;
  rec('라이브에서 일정 열기', created, created ? `#/plan/${planId}` : `HTTP ${createRes.status}`);

  if (created) {
    await page.getByRole('button', { name: /장소 추가|첫 장소 추가/ }).first().click();
    await searchInput().waitFor({ timeout: 15000 });
    await searchInput().fill('이치란');
    await wait(9000);
    const remote = await page.getByTestId('place-remote-result').count();
    const recommended = await page.getByTestId('place-recommended-result').count();
    const yInput = (await searchInput().boundingBox())?.y ?? 0;
    const yFirst = (await page.getByTestId('place-remote-result').first().boundingBox())?.y ?? 9999;
    const yLink = (await page.getByTestId('place-link-open').boundingBox())?.y ?? 9999;
    const names = await page.getByTestId('place-remote-result').evaluateAll((els) => els.slice(0, 6).map((el) => el.getAttribute('data-name') || ''));
    const firstBox = await page.getByTestId('place-remote-result').first().boundingBox();
    rec(
      '라이브 검색 결과가 입력창 바로 아래에 온전히 보인다',
      yFirst > yInput && yFirst < yLink && remote + recommended >= 1 && Boolean(firstBox) && firstBox.height >= 56 && firstBox.y + firstBox.height <= 844,
      `지도 ${remote} · 추천 ${recommended} · y ${Math.round(yInput)}→${Math.round(yFirst)}(높이 ${Math.round(firstBox?.height ?? 0)}) · 링크 ${Math.round(yLink)} · ${names.join(' / ').slice(0, 80)}`,
    );
    rec('라이브 검색에 국내·타지역 혼입 없음', !names.some((n) => /부천|서울|성수|강남|후쿠오카|하카타/.test(n)), names.join(' / ').slice(0, 120));
    await shot('live_01_search_results_top.png');

    if (remote > 0) {
      await page.getByTestId('place-remote-result').first().click();
      await page.locator('#place-title').waitFor({ timeout: 8000 });
      await wait(600);
      const coordsText = await txt('place-coords');
      rec('라이브 수정 화면에 좌표 패널·다시 고르기', (await count('place-coord-panel')) > 0 && (await count('place-coord-map-open')) > 0, coordsText || '좌표 없음');
      await shot('live_02_coord_panel.png');
      await page.keyboard.press('Escape');
      await wait(500);
      if (await count('place-discard')) await page.getByTestId('place-discard').click().catch(() => undefined);
      await wait(800);
    }

    // AI 코스 진입점(도구) + Day 지정
    await page.getByTestId('plan-tools').click();
    const aiEntry = await count('more-ai-fill');
    rec('도구 시트에 AI 코스 진입점', aiEntry === 1, aiEntry ? 'more-ai-fill' : '없음');
    if (aiEntry) {
      await page.getByTestId('more-ai-fill').click();
      await wait(800);
      const aiSheet = await page.getByRole('button', { name: /AI 10초 코스 만들기/ }).count();
      await page.locator('textarea').first().fill('오사카 둘째 날 먹방 코스').catch(() => undefined);
      await page.getByRole('button', { name: /AI 10초 코스 만들기/ }).click().catch(() => undefined);
      let previewOk = false;
      try {
        await page.getByTestId('ai-day-target').waitFor({ timeout: 40000 });
        previewOk = true;
      } catch {
        previewOk = false;
      }
      rec('라이브 AI 코스 — Day 지정 패널', previewOk && /2일차/.test(await txt('ai-day-target')), previewOk ? (await txt('ai-existing-note')).slice(0, 80) : `시트 ${aiSheet} · 생성 실패/지연`);
      if (previewOk) await shot('live_03_ai_preview.png');
      await page.keyboard.press('Escape');
      await wait(600);
    }

    // 공유 — 초대 링크 재발급 확인
    await page.getByTestId('plan-share').click();
    await wait(1200);
    if (await count('share-rotate-link')) {
      await page.getByTestId('share-rotate-link').click();
      await wait(500);
      rec('라이브 초대 링크 재발급 경고', (await count('share-rotate-confirm')) > 0, (await txt('share-rotate-confirm')).slice(0, 80));
      await shot('live_04_rotate_confirm.png');
      if (await count('share-rotate-cancel')) await page.getByTestId('share-rotate-cancel').click().catch(() => undefined);
    } else {
      rec('라이브 초대 링크 재발급 경고', false, '주최자 컨트롤을 찾지 못함');
    }
    await page.keyboard.press('Escape');
  }
} catch (error) {
  rec('라이브 스크립트 실행', false, error instanceof Error ? error.message : String(error));
  await shot('live_99_error.png').catch(() => undefined);
} finally {
  const status = await deleteGuest(token);
  rec('게스트 계정 정리(delete_my_account 204)', status === '204' || status === 'no-token', `HTTP ${status}`);
  await context.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== ${results.length - failed}/${results.length} 통과 ====`);
if (failed > 0) process.exitCode = 1;
