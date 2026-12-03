/**
 * v21 후속 UX 개선 실측 (로컬/라이브 공용)
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/verify-time-ux.mjs
 *
 *  U1 '내 장소 직접 입력'에서 이름에 '카페'가 들어가면 카테고리가 카페로 자동 선택
 *  U2 카테고리를 직접 고르면 다음 장소에도 기억됨(기억값 우선)
 *  U3 연속 추가에서 시트 부제가 "N번째 장소 · HH:MM"으로 바뀌고, 다음 기본 시간이 +90분
 *  U4 밤 일정(23:00) 뒤 새 장소 기본 시간이 00:xx로 되돌지 않고 23:30
 *  U5 시간 미정 카드의 '미정'을 누르면 그 항목 수정 창이 바로 열림
 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4196;
const BASE = (LIVE || `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'ux' : 'ux_local');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label}${detail ? ` — ${detail}` : ''}`);
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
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
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
const shot = async (name) => {
  const file = path.join(ROOT, `${PREFIX}_${name}.png`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  return file;
};
const activeCategory = () =>
  page.evaluate(() => {
    const form = document.querySelector('#place-title')?.closest('div[class*="space-y-4"]') ?? document.body;
    const on = [...form.querySelectorAll('button')].find((b) => b.className.includes('bg-ink text-white'));
    return on?.textContent?.trim() ?? '';
  });

try {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.removeItem('moaplan:place:category');
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const stamp = String(Date.now()).slice(-5);
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`UX${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`ux${stamp}`).catch(() => undefined);
    await page.waitForTimeout(400);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(4000);
  }
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-preset-today').click({ timeout: 10000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(2600);
  if (await page.getByTestId('tour-skip-x').count()) await page.getByTestId('tour-skip-x').click().catch(() => undefined);

  const openCustomForm = async (name) => {
    await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
    await page.waitForTimeout(800);
    await page.locator('input[placeholder*="장소명"]').first().fill(name);
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
    await page.locator('#place-title').waitFor({ timeout: 6000 });
    await page.locator('#place-title').fill(name);
    await page.waitForTimeout(500);
  };

  // U1 이름으로 카테고리 짐작
  await openCustomForm('성수 카페 어니언');
  const cat1 = await activeCategory();
  rec('U1', "'성수 카페' 직접 입력 → 카테고리 '카페' 자동 선택", /카페/.test(cat1), cat1);
  await shot('01_category_guess');

  // U3 연속 추가 부제·다음 시간
  await page.getByTestId('place-continue-row').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.locator('#place-time').fill('11:00');
  const subtitle = await page.getByRole('dialog').innerText().catch(() => '');
  rec('U3a', "연속 추가 시트 부제 '1번째 장소 · 11:00'", /1번째 장소/.test(subtitle) && /11:00/.test(subtitle), subtitle.replace(/\s+/g, ' ').slice(0, 70));
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(2000);
  await page.locator('input[placeholder*="장소명"]').first().fill('연속 다음');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  const nextTime = await page.locator('#place-time').inputValue().catch(() => '');
  const subtitle2 = await page.getByRole('dialog').innerText().catch(() => '');
  rec('U3b', '다음 장소 기본 시간 = 방금 시간 +90분(12:30)', nextTime === '12:30', nextTime);
  rec('U3c', "부제가 '2번째 장소'로 갱신", /2번째 장소/.test(subtitle2), subtitle2.replace(/\s+/g, ' ').slice(0, 60));
  // U2 직접 고른 카테고리 기억 (숙소 선택)
  await page.locator('#place-title').fill('조용한 하루');
  await page.getByRole('button', { name: /숙소/ }).first().click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const cat2 = await activeCategory();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  if (await page.getByTestId('place-discard').count()) {
    await page.getByTestId('place-discard').click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(600);
  }
  // 연속 스위치 끄기 + 기억 확인
  await openCustomForm('연속끄기');
  const pressed = await page.getByTestId('place-continue-row').getAttribute('aria-pressed');
  if (pressed === 'true') await page.getByTestId('place-continue-row').click({ timeout: 6000 });
  await page.waitForTimeout(300);
  const cat3 = await activeCategory();
  rec('U2', '직접 고른 카테고리(숙소)가 다음 장소에 기억됨', /숙소/.test(cat2) && /숙소/.test(cat3), `직접 선택 ${cat2} · 다음 시트 ${cat3}`);

  // U4 밤 일정: 23:00 장소를 넣고 다음 기본 시간 확인
  await page.locator('#place-time').fill('23:00');
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(2000);
  await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  await page.locator('input[placeholder*="장소명"]').first().fill('밤 다음');
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  const nightTime = await page.locator('#place-time').inputValue().catch(() => '');
  rec('U4', '23:00 뒤 새 장소 기본 시간이 00:xx가 아니라 23:30', nightTime === '23:30', nightTime);
  await shot('02_night_default');
  // 시간 미정으로 저장해 U5 준비
  await page.getByTestId('place-time-toggle').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(2200);

  // U5 미정 카드의 '미정' 클릭 → 수정 창
  const tbd = page.locator('[data-testid="item-time-missing"]').first();
  const tbdCount = await tbd.count();
  if (tbdCount) {
    await tbd.click({ timeout: 8000 });
    await page.waitForTimeout(1000);
    const dialogText = await page.getByRole('dialog').innerText().catch(() => '');
    rec('U5', "'미정'을 누르면 그 항목 수정 창이 열림", /장소 수정|메모 수정|시간/.test(dialogText), dialogText.replace(/\s+/g, ' ').slice(0, 50));
    await shot('03_tbd_tap_edit');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  } else {
    rec('U5', "'미정'을 누르면 수정 창", false, '미정 카드 없음');
  }

  const realErrors = consoleErrors.filter((line) => !/RefererNotAllowed|Google Maps JavaScript API|maps.googleapis|Maps Demo Key limit/.test(line));
  rec('X1', '콘솔 에러 없음(지도 키 경고 제외)', realErrors.length === 0, realErrors.slice(0, 2).join(' / '));
} catch (error) {
  rec('ERR', '실행 오류', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await shot('99_error');
} finally {
  if (LIVE) {
    try {
      const env = {};
      for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m) env[m[1]] = m[2].trim();
      }
      const token = await page.evaluate(() => {
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (!k || !k.includes('auth-token')) continue;
          try {
            const v = JSON.parse(localStorage.getItem(k) ?? '{}');
            if (v.access_token) return v.access_token;
          } catch {
            /* ignore */
          }
        }
        return '';
      });
      if (token) {
        const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
          method: 'POST',
          headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: '{}',
        });
        console.log(`게스트 계정 삭제: HTTP ${res.status}`);
      }
    } catch (error) {
      console.log('게스트 삭제 실패', error instanceof Error ? error.message.split('\n')[0] : error);
    }
  }
  await browser.close();
  if (server) await server.httpServer.close();
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== UX 개선 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail}`);
}
