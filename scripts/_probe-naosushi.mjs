/**
 * 일회성 진단 — 보관함 장소 담기에서 '나오스시' / '서대문구 나오스시' 가 왜 안 나오는지.
 *   node scripts/_probe-naosushi.mjs --base=https://dkdzlffptm-star.github.io/moaplan/
 */
import { chromium } from 'playwright';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const argBase = process.argv.find((a) => a.startsWith('--base='));
const BASE = argBase ? argBase.slice('--base='.length).replace(/\/$/, '') : 'https://dkdzlffptm-star.github.io/moaplan';
const QUERIES = (process.argv.find((a) => a.startsWith('--q='))?.slice(4) ?? '나오스시,서대문구 나오스시').split(',');
const stamp = Date.now().toString().slice(-6);

const bodyText = async (page) => (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');

async function signInGuest(page) {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page
      .getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ })
      .first()
      .click({ timeout: 40000 })
      .catch(() => undefined);
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      if (await page.getByTestId('profile-name').count()) return { ok: true, mode: 'profile' };
      const body = await bodyText(page);
      if (/AI 10초 코스 생성|다가오는 일정/.test(body)) return { ok: true, mode: 'home' };
      if (/시작하지 못했어요|Too many|rate limit|잠시 뒤/.test(body)) return { ok: false, error: body.slice(0, 200) };
      await page.waitForTimeout(1200);
    }
  }
  return { ok: false, error: (await bodyText(page)).slice(0, 300) };
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text().slice(0, 200)}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${String(e).slice(0, 300)}`));

try {
  const signin = await signInGuest(page);
  console.log('signin', JSON.stringify(signin));
  if (signin.mode === 'profile') {
    await page.getByTestId('profile-name').fill(`진단${stamp}`);
    await page.getByTestId('profile-handle').fill(`pr${stamp}`);
    await page.waitForTimeout(1200);
    await page.getByTestId('profile-save').click();
    await page.waitForTimeout(2600);
  }

  // 앱이 쓰는 카카오 SDK 상태
  const kakaoState = await page.evaluate(() => {
    const k = window.kakao;
    return {
      hasKakao: Boolean(k),
      hasServices: Boolean(k?.maps?.services),
      keyInBundle: Boolean(window.__moaplanKakaoKeyProbe),
    };
  });
  console.log('kakaoState', JSON.stringify(kakaoState));

  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3500);
  const openBtn = page.getByTestId('stash-add-open').first();
  if (!(await openBtn.count())) {
    console.log('no stash-add-open · body:', (await bodyText(page)).slice(0, 500));
  }
  await openBtn.click({ timeout: 25000 });
  await page.getByTestId('stash-add-sheet').waitFor({ timeout: 15000 });

  for (const q of QUERIES) {
    await page.getByTestId('stash-add-search').fill(q);
    await page.waitForTimeout(6500);
    const rows = await page.getByTestId('stash-add-result').evaluateAll((els) =>
      els.map((el) => ({
        name: el.getAttribute('data-name'),
        saved: el.getAttribute('data-saved'),
        text: (el.textContent || '').replace(/\s+/g, ' ').slice(0, 120),
      })),
    );
    const foot = await page.getByTestId('stash-add-results').innerText().catch(() => '');
    console.log(`\n=== query: ${q} ===`);
    console.log('rows', JSON.stringify(rows, null, 1));
    console.log('foot', foot.replace(/\s+/g, ' ').slice(-200));
    await page.screenshot({ path: path.join(ROOT, `_probe_${q.replace(/\s+/g, '_')}.png`) }).catch(() => undefined);
  }

  // 카카오 SDK 원시 결과 (시트에서 SDK 가 로드된 뒤)
  const raw = await page.evaluate(async (queries) => {
    const out = {};
    const k = window.kakao;
    if (!k?.maps?.services?.Places) return { error: 'no kakao sdk' };
    for (const q of queries) {
      out[q] = await new Promise((resolve) => {
        const timer = setTimeout(() => resolve({ status: 'TIMEOUT' }), 8000);
        try {
          new k.maps.services.Places().keywordSearch(
            q,
            (data, status) => {
              clearTimeout(timer);
              resolve({
                status,
                count: data?.length ?? 0,
                rows: (data ?? []).slice(0, 8).map((r) => ({
                  name: r.place_name,
                  addr: r.road_address_name || r.address_name,
                  cat: r.category_name,
                  x: r.x,
                  y: r.y,
                })),
              });
            },
            { size: 6 },
          );
        } catch (e) {
          clearTimeout(timer);
          resolve({ status: 'THROW', error: String(e) });
        }
      });
    }
    return out;
  }, QUERIES);
  console.log('\n=== kakao raw ===');
  console.log(JSON.stringify(raw, null, 1));
} finally {
  console.log('\n--- console (filtered) ---');
  console.log(logs.filter((l) => !/tile|Failed to load resource|ERR_|IntersectionObserver/.test(l)).slice(-25).join('\n'));
  await browser.close();
}
