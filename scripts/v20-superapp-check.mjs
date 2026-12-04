/**
 * v20(0.5.0) 슈퍼앱 실측 — 라이브 390×844
 *
 * ① 장소 사진: 국내(카카오) 검색 결과가 실제 사진을 보여 주고, 사진이 없으면 '지도 위치/사진 없음'으로 구분
 *    · 사진 썸네일을 누르면 크게 보기가 열림
 * ② 직관적 UI: 첫 장소 카드가 스크롤 없이 보이고(≤320px), 보조 도구는 '도구' 시트에서 전부 닿음
 * ③ 초보자 숙달: 첫 진입 3단계 가이드 → 건너뛰면 다시 안 뜸 → 상단 ? 로 재시작
 *
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v20-superapp-check.mjs
 *   (BASE 미지정 시 dist 프리뷰로 로컬 실행)
 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4197;
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'v20' : 'v20_local');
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
  await page.waitForTimeout(350);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  return file;
};
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

/** 일정마다 첫 방문에 가이드가 뜬다 — 이어서 도구를 점검할 때는 먼저 닫는다. */
const dismissTour = async () => {
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
};
const openPlan = async (keyword) => {
  await page.locator('main').getByText(keyword).first().click({ timeout: 20000 }).catch(() => undefined);
  await page.waitForURL(/#\/plan\//, { timeout: 30000 }).catch(() => undefined);
  await page.waitForTimeout(3200);
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
  }
  const stamp = String(Date.now()).slice(-5);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`슈퍼앱${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`sp${stamp}`).catch(() => undefined);
    await page.waitForTimeout(600);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(4000);
  }
  rec('0', '게스트 진입', true, BASE);

  // ─────────────────────────────── ③ 초보자 가이드 (국내 일정에서 먼저)
  await openPlan(/성수동/);
  const tourAuto = await page.getByTestId('tour-overlay').count();
  rec('T1', '첫 진입에 3단계 가이드가 자동으로 열림', tourAuto > 0, `overlay=${tourAuto}`);
  await shot('01_tour_step1');
  const step1Title = await page.getByTestId('tour-step-1').innerText().catch(() => '');
  rec('T2', '1단계 — 일정 읽는 법 안내', /시간 순서|일정/.test(step1Title), step1Title.split('\n').slice(0, 2).join(' / ').slice(0, 60));

  await page.getByTestId('tour-next').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  const step2 = await page.getByTestId('tour-step-2').innerText().catch(() => '');
  rec('T3', '2단계 — 장소 추가 위치 안내', /장소를 추가|추가/.test(step2), step2.split('\n')[1] ?? '');
  await shot('02_tour_step2');

  await page.getByTestId('tour-next').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  const step3 = await page.getByTestId('tour-step-3').innerText().catch(() => '');
  rec('T4', '3단계 — 공유 안내', /공유/.test(step3), step3.split('\n')[1] ?? '');
  await shot('03_tour_step3');

  await page.getByTestId('tour-next').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  rec('T5', '완료하면 가이드가 닫힘', (await page.getByTestId('tour-overlay').count()) === 0, '');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(3600);
  rec('T6', '한 번 닫으면 다시 뜨지 않음', (await page.getByTestId('tour-overlay').count()) === 0, '');

  await page.getByTestId('plan-help').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  rec('T7', '상단 ? 로 언제든 다시 보기', (await page.getByTestId('tour-overlay').count()) > 0, '');
  await page.getByTestId('tour-skip-x').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  rec('T8', '건너뛰기 버튼으로 즉시 닫힘', (await page.getByTestId('tour-overlay').count()) === 0, '');

  // ─────────────────────────────── ② 정보 위계 (국내 일정)
  await dismissTour();
  const layout = await page.evaluate(() => {
    const top = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().top) : null;
    };
    const header = document.querySelector('header');
    return {
      headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
      dayTabs: top('[data-testid="plan-tab-all"]'),
      firstItem: top('[data-testid="item-time"]'),
      addPlace: top('[data-testid="timeline-add-place"]'),
      bodyHeight: document.body.scrollHeight,
      inlineTools: document.querySelectorAll('[data-testid="quick-chips"]').length,
    };
  });
  rec('U1', '첫 장소 카드가 390×844 첫 화면 안(≤320px)', layout.firstItem !== null && layout.firstItem <= 320, `firstItem=${layout.firstItem}px · header=${layout.headerBottom}px`);
  rec('U2', '타임라인 위 보조 배너·칩 줄 제거(첫 화면 인라인 도구 0개)', layout.inlineTools === 0, `inline=${layout.inlineTools}`);
  await shot('04_plan_top');

  // 도구 시트 — 기능은 하나도 잃지 않는다
  await page.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  const toolsText = await body();
  const toolIds = {
    offline: await page.getByTestId('offline-pack-strip').count(),
    bulk: await page.getByTestId('more-bulk-order').count(),
    tour: await page.getByTestId('more-tour').count(),
  };
  rec('U3', '도구 시트 — 오프라인·일괄정리·사용법', Object.values(toolIds).every((n) => n > 0), JSON.stringify(toolIds));
  rec('U4', '도구 시트에 일정 관리(수정·삭제) 유지, 중복 공유 줄 없음', /일정 정보 수정/.test(toolsText) && !/지인에게 공유/.test(toolsText) && /일정 삭제/.test(toolsText), '');
  await shot('05_tools_domestic');

  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.getByTestId('plan-pdf').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  rec('U5', '요약 PDF 시트가 헤더 PDF에서 열림', (await page.getByRole('dialog').count()) > 0, '');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  // ─────────────────────────────── ① 국내 장소 사진
  await page.getByTestId('timeline-add-place').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.locator('input[placeholder*="장소명"]').first().fill('성수 카페').catch(() => undefined);
  await page.waitForTimeout(9000);
  const domestic = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-testid="place-remote-result"], [data-testid="place-thumb-btn"]')];
    const thumbs = [...document.querySelectorAll('[data-testid="place-thumb-btn"]')];
    const kinds = thumbs.map((t) => t.querySelector('[data-thumb]')?.getAttribute('data-thumb') ?? 'none');
    const badges = thumbs.map((t) => (t.innerText || '').replace(/\s+/g, ' ').trim());
    return { rows: rows.length, thumbs: thumbs.length, photo: kinds.filter((k) => k === 'photo').length, kinds, badges };
  });
  rec('P1', '국내 검색 결과에 실제 장소 사진 표시', domestic.photo > 0, `사진 ${domestic.photo}/${domestic.thumbs} · kinds=${[...new Set(domestic.kinds)].join(',')}`);
  const domesticNoPhoto = domestic.kinds.filter((k) => k !== 'photo').length;
  rec(
    'P2',
    '사진 없는 곳은 지도/사진없음 배지로 구분',
    domesticNoPhoto === 0 ? true : domestic.badges.some((b) => /지도 위치|사진 없음/.test(b)),
    domesticNoPhoto === 0 ? '모두 실제 사진 — 배지 필요 없음' : domestic.badges.filter(Boolean).slice(0, 3).join(' | '),
  );
  await shot('06_search_domestic');

  // 카카오 사진이 있으면 그것부터 열어 출처 표기까지 확인한다.
  const kakaoThumb = page
    .locator('[data-testid="place-thumb-btn"]')
    .filter({ has: page.locator('img[src*="daumcdn"], img[src*="kakaocdn"]') })
    .first();
  const firstPhoto =
    (await kakaoThumb.count()) > 0
      ? kakaoThumb
      : page.locator('[data-testid="place-thumb-btn"]').filter({ has: page.locator('[data-thumb="photo"]') }).first();
  if (await firstPhoto.count()) {
    await firstPhoto.click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1100);
    const opened = (await page.getByTestId('place-photo-viewer').count()) > 0;
    const src = opened ? await page.getByTestId('place-photo-viewer-img').getAttribute('src') : '';
    const credit = opened ? (await page.getByTestId('place-photo-viewer').innerText()).replace(/\s+/g, ' ') : '';
    rec('P3', '사진 탭 → 크게 보기 시트(출처 표기)', opened && Boolean(src) && /사진 출처/.test(credit), `${(src || '').slice(0, 40)} · ${credit.match(/사진 출처[:：]? ?([^원]*)/)?.[1]?.trim() ?? ''}`);
    await shot('07_photo_viewer');
    await page.getByRole('dialog').getByRole('button', { name: /닫기|Close/ }).first().click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  } else {
    rec('P3', '사진 탭 → 크게 보기 시트', false, '사진 썸네일 없음');
  }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);

  // ─────────────────────────────── 해외 일정 — 여행 도구 · 해외 사진
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: /뒤로/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2200);
  await openPlan(/오사카/);
  await dismissTour();
  const layout2 = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="item-time"]');
    return el ? Math.round(el.getBoundingClientRect().top) : null;
  });
  rec('U6', '여행 일정도 첫 카드가 첫 화면 안', layout2 !== null && layout2 <= 340, `firstItem=${layout2}px`);

  await page.getByTestId('plan-tools').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const tripTools = {
    chips: await page.getByTestId('quick-chips').count(),
    flight: await page.getByTestId('quick-chip-flight').count(),
    pinned: await page.getByTestId('quick-chip-pinned').count(),
    poll: await page.getByTestId('quick-chip-poll').count(),
  };
  rec('U7', '여행 도구(항공편·숙소 정보·투표)가 도구 시트에 있음', Object.values(tripTools).every((n) => n > 0), JSON.stringify(tripTools));
  await shot('08_tools_travel');

  await page.getByTestId('quick-chip-flight').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const flightSheet = await body();
  rec('U8', '도구에서 항공편 등록 시트 열림', /항공편/.test(flightSheet) && (await page.getByRole('dialog').count()) > 0, '');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);

  await page.getByTestId('timeline-add-place').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.locator('input[placeholder*="장소명"]').first().fill('도톤보리').catch(() => undefined);
  await page.waitForTimeout(9000);
  const overseas = await page.evaluate(() => {
    const thumbs = [...document.querySelectorAll('[data-testid="place-thumb-btn"]')];
    const kinds = thumbs.map((t) => t.querySelector('[data-thumb]')?.getAttribute('data-thumb') ?? 'none');
    const badges = thumbs.map((t) => (t.innerText || '').replace(/\s+/g, ' ').trim());
    return {
      thumbs: thumbs.length,
      photo: kinds.filter((k) => k === 'photo').length,
      kinds: [...new Set(kinds)],
      minimapWithBadge: thumbs.filter((t) => t.querySelector('[data-thumb="minimap"]') && /지도 위치/.test(t.innerText || '')).length,
      minimaps: kinds.filter((k) => k === 'minimap').length,
    };
  });
  rec('P4', '해외 검색 결과에 실제 장소 사진 표시', overseas.photo > 0, `사진 ${overseas.photo}/${overseas.thumbs} · kinds=${overseas.kinds.join(',')}`);
  rec(
    'P5',
    '사진 없는 해외 결과는 미니맵 + 지도 위치 배지',
    overseas.minimaps === 0 ? true : overseas.minimapWithBadge === overseas.minimaps,
    `미니맵 ${overseas.minimapWithBadge}/${overseas.minimaps} 배지`,
  );
  await shot('09_search_overseas');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);
} catch (error) {
  rec('run', '스크립트 실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error.png`) }).catch(() => undefined);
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
  console.log(`\n=== v20 슈퍼앱 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${consoleErrors.length}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
}
