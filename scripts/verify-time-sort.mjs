/**
 * v21 후속 · 장소·메모 시간순 자동 정렬 실측 (로컬 빌드 또는 라이브)
 *
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/verify-time-sort.mjs
 *   (BASE 미지정 시 dist 프리뷰로 로컬 실행)
 *
 * 확인 항목
 *  S1 15:00 장소가 있는 날에 11:00 장소를 넣으면 09:00 메모보다 뒤, 15:00보다 앞에 온다
 *  S2 시간 미정 장소는 그날 맨 뒤
 *  S3 15:00 장소를 08:00으로 고치면 맨 위로 올라온다
 *  S4 새로고침(다시 열기) 뒤에도 같은 순서
 *  S5 '전체' 보기(OverviewTable) 순서도 타임라인과 같다
 *  S6 시간을 넣고 저장하면 "OO:OO 순서에 넣었어요" 토스트로 자리를 알려 준다
 *  S7 드래그로 바꾼 순서는 새로고침해도 유지된다(수동 순서 보존)
 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4199;
const BASE = (LIVE || `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'ts' : 'ts_local');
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
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const dismissTour = async () => {
  const skip = page.getByTestId('tour-skip-x');
  if (await skip.count()) {
    await skip.click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
};

/** 타임라인 카드 순서·시간 읽기 */
const readRows = () =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-item-id]')];
    return rows.map((row) => {
      const title = row.querySelector('h4')?.textContent?.trim() ?? '';
      const timed = row.querySelector('[data-testid="item-time"]');
      const badge = row.querySelector('[data-testid="item-time-missing"]');
      return { title, time: timed ? timed.textContent.trim() : badge ? '미정' : '' };
    });
  });

async function addPlace(title, time) {
  await page.getByTestId('timeline-add-place').click({ timeout: 12000 });
  await page.waitForTimeout(900);
  await page.locator('input[placeholder*="장소명"]').first().fill(title);
  await page.waitForTimeout(700);
  const direct = page.getByRole('button', { name: /내 장소로 직접 입력/ }).first();
  await direct.click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  await page.locator('#place-title').fill(title);
  if (time) {
    const unset = page.getByTestId('place-time-unset');
    if (await unset.count()) await unset.click({ timeout: 5000 });
    await page.locator('#place-time').fill(time);
  } else {
    const toggle = page.getByTestId('place-time-toggle');
    if (await toggle.count()) await toggle.click({ timeout: 5000 });
    await page.waitForTimeout(300);
  }
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await page.waitForTimeout(1100);
  const seen = await body();
  await page.waitForTimeout(1400);
  return seen;
}

async function addMemo(text, time) {
  await page.getByTestId('timeline-add-memo').click({ timeout: 12000 });
  await page.getByTestId('memo-text').fill(text);
  if (time) {
    await page.getByTestId('memo-anytime').click({ timeout: 6000 });
    await page.getByTestId('memo-time').fill(time);
  }
  await page.getByTestId('memo-save').click({ timeout: 8000 });
  await page.waitForTimeout(1100);
  const seen = await body();
  await page.waitForTimeout(1400);
  return seen;
}

try {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const stamp = String(Date.now()).slice(-5);
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
  }
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`정렬${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`ts${stamp}`).catch(() => undefined);
    await page.waitForTimeout(400);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(4500);
  }
  rec('0', '게스트 진입', true, BASE);

  // 오늘 하루 일정 만들기
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(800);
  await page.getByTestId('newplan-preset-today').click({ timeout: 10000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(2600);
  await dismissTour();

  const toast15 = await addPlace('장소15시', '15:00');
  rec('S0', '15:00 장소를 먼저 넣음', (await readRows()).length === 1, toast15.replace(/\s+/g, ' ').slice(0, 50));

  const toast11 = await addPlace('장소11시', '11:00');
  rec('S6', '시간을 넣으면 "OO:OO 순서에 넣었어요" 안내', /11:00 순서에 넣었어요/.test(toast11), (toast11.match(/[^.]*순서에 넣었어요[^.]*/) ?? [''])[0].trim().slice(0, 60));

  const toastMemo = await addMemo('메모9시', '09:00');
  const toastTbd = await addPlace('장소미정', '');
  rec(
    'S0b',
    '메모도 시간 자리에 · 시간 미정은 맨 뒤 안내',
    /09:00 순서에 넣었어요/.test(toastMemo) && /맨 뒤에 추가했어요/.test(toastTbd),
    `메모 ${/09:00 순서에 넣었어요/.test(toastMemo)} · 미정 ${/맨 뒤에 추가했어요/.test(toastTbd)}`,
  );

  let rows = await readRows();
  const order1 = rows.map((r) => `${r.title}(${r.time})`).join(' → ');
  rec(
    'S1',
    '09:00 메모 → 11:00 → 15:00 → 시간 미정 순서',
    JSON.stringify(rows.map((r) => r.title)) === JSON.stringify(['메모9시', '장소11시', '장소15시', '장소미정']),
    order1,
  );
  rec('S2', '시간 미정 장소는 그날 맨 뒤', rows[rows.length - 1]?.time === '미정', rows[rows.length - 1]?.time ?? '');
  await shot('01_after_add');
  // 리포트용 대표 스크린샷(라이브 390×844) — 목록 맨 위(09:00·11:00)가 보이게 올린다.
  await page.locator('[data-item-id]').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(ROOT, 'v21_time_sort.png'), timeout: 20000 }).catch(() => undefined);
  // 아래쪽(15:00 → 미정)도 한 장 — 순서 전체를 두 장으로 남긴다.
  await page.locator('[data-item-id]').last().scrollIntoViewIfNeeded().catch(() => undefined);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(ROOT, 'v21_time_sort_tail.png'), timeout: 20000 }).catch(() => undefined);

  // 15:00 → 08:00 으로 수정
  const target = page.locator('[data-item-id]', { hasText: '장소15시' }).first();
  await target.locator('button[aria-label$="수정"]').first().click({ timeout: 8000 });
  await page.locator('#place-time').waitFor({ timeout: 6000 });
  await page.locator('#place-time').fill('08:00');
  await page.getByRole('button', { name: /수정 완료/ }).click({ timeout: 8000 });
  await page.waitForTimeout(2400);
  rows = await readRows();
  rec(
    'S3',
    '15:00을 08:00으로 고치면 맨 위로',
    rows[0]?.title === '장소15시' && rows[0]?.time === '08:00',
    rows.map((r) => `${r.title}(${r.time})`).join(' → '),
  );
  await shot('02_after_edit_time');

  // 새로고침 뒤 유지
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3200);
  rows = await readRows();
  rec(
    'S4',
    '다시 열어도 같은 순서',
    JSON.stringify(rows.map((r) => r.title)) === JSON.stringify(['장소15시', '메모9시', '장소11시', '장소미정']),
    rows.map((r) => `${r.title}(${r.time})`).join(' → '),
  );

  // 전체 보기 순서
  await page.getByTestId('plan-tab-all').click({ timeout: 8000 });
  await page.waitForTimeout(1200);
  const overview = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="overview-row"]')].map((row) => row.innerText.replace(/\s+/g, ' ').trim()),
  );
  rec(
    'S5',
    '전체 보기 순서도 타임라인과 같다',
    overview.length === 4 && /08:00/.test(overview[0] ?? '') && /메모9시/.test(overview[1] ?? '') && /미정/.test(overview[3] ?? ''),
    overview.map((t) => t.slice(0, 18)).join(' | '),
  );
  await shot('03_overview');

  // 수동 드래그 순서 보존(가능하면) — 타임라인으로 돌아가 첫 카드를 세 번째로
  await page.getByRole('button', { name: /^Day 1/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1000);
  const handle = page.locator('button[aria-label$="순서 변경 핸들"]').first();
  if (await handle.count()) {
    const third = page.locator('button[aria-label$="순서 변경 핸들"]').nth(2);
    const a = await handle.boundingBox();
    const b = await third.boundingBox();
    if (a && b) {
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(200);
      for (let step = 1; step <= 10; step += 1) {
        await page.mouse.move(a.x + a.width / 2, a.y + ((b.y - a.y) * step) / 10, { steps: 2 });
        await page.waitForTimeout(40);
      }
      await page.mouse.up();
      await page.waitForTimeout(1600);
      const dragged = (await readRows()).map((r) => r.title);
      const changed = JSON.stringify(dragged) !== JSON.stringify(['장소15시', '메모9시', '장소11시', '장소미정']);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3200);
      const kept = (await readRows()).map((r) => r.title);
      rec(
        'S7',
        '드래그로 바꾼 수동 순서는 새로고침해도 유지',
        changed ? JSON.stringify(dragged) === JSON.stringify(kept) : null,
        changed ? `${dragged.join(',')} → ${kept.join(',')}` : '드래그가 적용되지 않음(기존 드래그 회귀 verify:ui 에서 확인)',
      );
      await shot('04_after_drag');
    }
  }

  const realErrors = consoleErrors.filter((line) => !/RefererNotAllowed|Google Maps JavaScript API|maps.googleapis|Maps Demo Key limit/.test(line));
  rec('X1', '콘솔 에러 없음(지도 키 리퍼러 경고 제외)', realErrors.length === 0, realErrors.slice(0, 2).join(' / '));
} catch (error) {
  rec('ERR', '실행 오류', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await shot('99_error');
} finally {
  // 이 실행이 만든 게스트 계정 정리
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
  console.log(`\n=== 시간순 자동 정렬 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail}`);
}
