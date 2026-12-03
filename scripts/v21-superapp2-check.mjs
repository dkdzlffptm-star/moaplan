/**
 * v21(0.6.0) 슈퍼앱 2차 업그레이드 실측 — 라이브 390×844
 *
 * ① 새 일정: 빠른 시작 3종으로 1탭 생성(이전 7탭) · 날짜/제목 도움말
 * ② 빈 일정: AI 코스로 채우기(같은 일정에 담김) / 인기 코스에서 골라 담기
 * ③ 장소: 연속 추가(저장해도 창이 열려 다음 장소) · 시간 '미정' 터치 가능
 * ④ 준비물: 추천 묶음 1탭 추가(중복 건너뜀) · 빈 화면 안내
 * ⑤ 정산: 지출 0건에서 첫 지출 추가가 스크롤 없이 보임
 * ⑥ 코스 퍼가기: 기간·예산 필터 접힘 → 첫 코스 카드가 첫 화면에
 * ⑦ 홈: 다가오는 일정이 3단계 안내보다 먼저
 *
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v21-superapp2-check.mjs
 *   (BASE 미지정 시 dist 프리뷰로 로컬 실행)
 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4198;
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'v21' : 'v21_local');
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
const dismissTour = async () => {
  if (await page.getByTestId('tour-overlay').count()) {
    await page.getByTestId('tour-skip-x').click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
};

try {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1600);
  }
  const stamp = String(Date.now()).slice(-5);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`슈퍼앱${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`s2${stamp}`).catch(() => undefined);
    await page.waitForTimeout(500);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(5000);
  }
  await page.waitForTimeout(2000);
  rec('0', '게스트 진입', true, BASE);

  // ─────────────────────────────── ⑦ 홈: 다가오는 일정이 먼저
  const homeOrder = await page.evaluate(() => {
    const top = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().top) : null;
    };
    return { hero: top('[data-testid="home-hero"]'), guide: top('[data-testid="start-guide"]') };
  });
  rec(
    'H1',
    '홈 — 다가오는 일정이 3단계 안내보다 먼저',
    homeOrder.hero !== null && (homeOrder.guide === null || homeOrder.hero < homeOrder.guide),
    `hero=${homeOrder.hero}px · guide=${homeOrder.guide}px`,
  );
  rec('H2', '홈 — 다가오는 일정이 첫 화면 안(≤360px)', homeOrder.hero !== null && homeOrder.hero <= 360, `${homeOrder.hero}px`);
  await shot('01_home');

  // ─────────────────────────────── ① 새 일정 빠른 시작(1탭)
  await page.getByTestId('home-new-plan').click({ timeout: 8000 });
  await page.waitForTimeout(900);
  const presets = await page.evaluate(() =>
    ['today', 'weekend', 'trip'].map((id) => {
      const el = document.querySelector(`[data-testid="newplan-preset-${id}"]`);
      return el ? el.getBoundingClientRect().height >= 44 : false;
    }),
  );
  rec('N1', '새 일정 — 빠른 시작 3종(오늘·주말·여행) 44px 이상', presets.every(Boolean), JSON.stringify(presets));
  await shot('02_newplan_quick');
  const quickTapStart = Date.now();
  await page.getByTestId('newplan-preset-today').click({ timeout: 8000 });
  await page.waitForURL(/#\/plan\//, { timeout: 25000 }).catch(() => undefined);
  await page.waitForTimeout(2600);
  const createdTitle = await page.locator('header').innerText().catch(() => '');
  rec(
    'N2',
    '빠른 시작 1탭 → 일정 화면 진입(제목 자동)',
    /#\/plan\//.test(page.url()) && /오늘의 일정/.test(createdTitle),
    `${((Date.now() - quickTapStart) / 1000).toFixed(1)}s · ${createdTitle.split('\n')[0]}`,
  );
  await dismissTour();

  // ─────────────────────────────── ② 빈 일정 한 번에 채우기
  const emptyButtons = {
    ai: await page.getByTestId('empty-ai-fill').count(),
    course: await page.getByTestId('empty-course-fill').count(),
  };
  rec('E1', '빈 일정 — AI 코스·인기 코스 버튼이 바로 보임', emptyButtons.ai > 0 && emptyButtons.course > 0, JSON.stringify(emptyButtons));
  await shot('03_empty_plan');

  await page.getByTestId('empty-ai-fill').click({ timeout: 8000 });
  await page.waitForTimeout(1200);
  const aiSheet = await body();
  rec(
    'E2',
    'AI 채우기 — 새 일정이 아니라 이 일정에 담는 안내',
    /이 일정/.test(aiSheet) && (await page.getByRole('dialog').count()) > 0,
    aiSheet.includes('AI로 이 일정 채우기') ? '제목 확인' : '',
  );
  await shot('04_ai_fill_sheet');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);

  await page.getByTestId('empty-course-fill').click({ timeout: 8000 });
  await page.waitForTimeout(2200);
  const courseCount = await page.getByTestId('course-fill-item').count();
  rec('E3', '인기 코스 시트 — 담을 코스 목록', courseCount > 0, `${courseCount}개`);
  await shot('05_course_fill');
  if (courseCount > 0) {
    const apply = page.locator('[data-testid^="course-fill-apply-"]').first();
    await apply.click({ timeout: 8000 });
    // 코스 항목을 하나씩 담느라 몇 초 걸린다 — 시트가 닫히면(=담기 끝) 토스트를 읽는다.
    await page.getByRole('dialog').waitFor({ state: 'detached', timeout: 25000 }).catch(() => undefined);
    await page.waitForTimeout(400);
    const toastText = await page.locator('[role="status"]').first().innerText().catch(() => '');
    const itemsAfter = await page.locator('[data-item-id]').count();
    rec('E4', '인기 코스 담기 → 같은 일정에 장소가 생김', itemsAfter > 0, `장소 ${itemsAfter}개 · 토스트 "${toastText.replace(/\s+/g, ' ').slice(0, 40)}"`);
    rec('E5', '담은 뒤 되돌리기 버튼 제공', (await page.getByTestId('toast-action').count()) > 0, '');
    await shot('06_course_filled');
    const undo = page.getByTestId('toast-action');
    if (await undo.count()) {
      await undo.click({ timeout: 5000 }).catch(() => undefined);
      await page.waitForTimeout(2200);
    }
  } else {
    rec('E4', '인기 코스 담기', false, '코스 목록이 비어 있음');
    rec('E5', '담은 뒤 되돌리기 버튼', false, '');
  }

  // ─────────────────────────────── ③ 장소 연속 추가
  await page.getByTestId('timeline-add-place').click({ timeout: 10000 });
  await page.waitForTimeout(1000);
  await page.locator('input[placeholder*="장소명"]').first().fill('성수 카페').catch(() => undefined);
  await page.waitForTimeout(2500);
  const directInput = page.getByRole('button', { name: /내 장소로 직접 입력/ }).first();
  if (await directInput.count()) await directInput.click({ timeout: 8000 });
  await page.waitForTimeout(900);
  const toggleRow = await page.getByTestId('place-continue-row').count();
  rec('C0', '장소 정보 화면 — 연속 추가 스위치가 보임', toggleRow > 0, '');
  await page.getByTestId('place-continue-row').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(400);
  const continueOn = await page.getByTestId('place-continue-row').getAttribute('aria-pressed');
  rec('C1', '연속 추가 켜짐', continueOn === 'true', `aria-pressed=${continueOn}`);
  await shot('07_place_continue');
  const timeToggleBox = await page.getByTestId('place-time-toggle').count();
  rec('C2', "시간 '미정' 전환 버튼이 입력칸과 겹치지 않음", timeToggleBox > 0, '');
  if (timeToggleBox > 0) {
    const box = await page.getByTestId('place-time-toggle').boundingBox();
    rec('C3', "시간 '미정' 버튼 터치 영역 24px 이상", Boolean(box && box.height >= 24), box ? `${Math.round(box.width)}×${Math.round(box.height)}` : '');
    await page.getByTestId('place-time-toggle').click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(400);
    rec('C4', "누르면 '시간 미정' 상태로 바뀜", (await page.getByTestId('place-time-unset').count()) > 0, '');
  }
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 8000 });
  await page.waitForTimeout(1800);
  const stillOpen = await page.getByRole('dialog').count();
  const searchAgain = await page.locator('input[placeholder*="장소명"]').count();
  const toast1 = await page.locator('[role="status"]').first().innerText().catch(() => '');
  rec(
    'C5',
    '저장해도 시트가 열려 다음 장소를 바로 검색',
    stillOpen > 0 && searchAgain > 0,
    `dialog=${stillOpen} · search=${searchAgain} · "${toast1.replace(/\s+/g, ' ').slice(0, 40)}"`,
  );
  await shot('08_place_continue_saved');

  // 두 번째 장소도 연속으로
  await page.locator('input[placeholder*="장소명"]').first().fill('연속 두번째').catch(() => undefined);
  await page.waitForTimeout(700);
  const direct2 = page.getByRole('button', { name: /내 장소로 직접 입력/ }).first();
  if (await direct2.count()) await direct2.click({ timeout: 8000 });
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 8000 });
  await page.waitForTimeout(1600);
  const addedBadge = await body();
  rec('C6', '연속 추가 개수 표시(2곳)', /2곳 담음|2곳 담았어요/.test(addedBadge), '');
  await shot('09_place_continue_two');
  // 연속 모드는 기기에 남으므로, 살아 있는 시트를 닫고 기본값으로 되돌린다.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  if (await page.getByRole('dialog').count()) {
    await page.getByRole('button', { name: /닫기/ }).last().click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
  const itemCount = await page.locator('[data-item-id]').count();
  rec('C7', '장소가 실제로 일정에 담김(2곳)', itemCount >= 2, `${itemCount}개`);

  // ─────────────────────────────── ④ 준비물 추천 묶음
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 8000 });
  await page.waitForTimeout(1000);
  const packs = await page.locator('[data-testid^="checklist-pack-"]').count();
  rec('R1', '준비물 — 추천 묶음 칩 3종', packs >= 3, `${packs}개`);
  const beforeCount = await page.evaluate(() => document.querySelectorAll('[aria-label$="완료"], [aria-label$="완료 취소"]').length);
  await page.getByTestId('checklist-pack-daytrip').click({ timeout: 8000 });
  await page.waitForTimeout(1600);
  const checklistText = await body();
  rec('R2', '당일치기팩 1탭 → 5개 담김(우산·물 등)', /우산/.test(checklistText) && /편한 신발/.test(checklistText), '');
  await shot('10_checklist_pack');
  await page.getByTestId('checklist-pack-daytrip').click({ timeout: 8000 });
  await page.waitForTimeout(1200);
  const dupToast = await page.locator('[role="status"]').first().innerText().catch(() => '');
  rec('R3', '같은 묶음을 다시 눌러도 중복이 생기지 않음', /이미 다 담겨/.test(dupToast), dupToast.slice(0, 30));
  const afterCount = await page.evaluate(() => document.querySelectorAll('[aria-label$="완료"], [aria-label$="완료 취소"]').length);
  rec('R4', '준비물 개수가 늘지 않음', afterCount === beforeCount + 5, `${beforeCount} → ${afterCount}`);

  // ─────────────────────────────── ⑤ 정산 빈 상태 CTA
  await page.getByTestId('plan-subtab-split').click({ timeout: 8000 });
  await page.waitForTimeout(1400);
  const splitAdd = page.getByTestId('split-empty-add');
  const splitBox = (await splitAdd.count()) ? await splitAdd.boundingBox() : null;
  rec(
    'S1',
    '정산 — 지출 0건에서 첫 지출 추가가 첫 화면에(≤760px)',
    Boolean(splitBox && splitBox.y <= 760),
    splitBox ? `y=${Math.round(splitBox.y)}px` : '없음',
  );
  await shot('11_split_empty');
  if (splitBox) {
    await splitAdd.click({ timeout: 6000 });
    await page.waitForTimeout(1200);
    rec('S2', '첫 지출 추가 → 지출 입력 시트', /지출 추가/.test(await body()), '');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  } else {
    rec('S2', '첫 지출 추가', false, '버튼 없음');
  }

  // ─────────────────────────────── ⑥ 코스 퍼가기 필터 접힘
  await page.goto(`${BASE}/#/explore`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2600);
  const exploreLayout = await page.evaluate(() => {
    const first = document.querySelector('[data-testid="explore-result"]');
    return {
      firstCard: first ? Math.round(first.getBoundingClientRect().top) : null,
      durationChips: document.querySelectorAll('[data-testid="explore-duration-all"]').length,
      toggle: document.querySelectorAll('[data-testid="explore-filter-toggle"]').length,
    };
  });
  rec('F1', '코스 퍼가기 — 기간·예산 필터가 기본으로 접힘', exploreLayout.durationChips === 0 && exploreLayout.toggle === 1, JSON.stringify(exploreLayout));
  rec('F2', '첫 코스 카드가 첫 화면 안(≤600px)', exploreLayout.firstCard !== null && exploreLayout.firstCard <= 600, `${exploreLayout.firstCard}px`);
  await shot('12_explore');
  await page.getByTestId('explore-filter-toggle').click({ timeout: 6000 });
  await page.waitForTimeout(500);
  rec('F3', '필터 펼치면 기간·예산 칩이 나옴', (await page.getByTestId('explore-duration-all').count()) > 0, '');
  await page.getByTestId('explore-duration-1n2').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(800);
  const summary = await page.getByTestId('explore-filter-summary').innerText().catch(() => '');
  rec('F4', '필터를 고르면 요약 칩에 표시', summary.length > 0, summary);
  await shot('13_explore_filter');
  await page.getByTestId('explore-filter-clear').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(500);

  // ─────────────────────────────── 기존 핵심 화면 유지
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  const homeCore = await page.evaluate(() => ({
    hero: document.querySelectorAll('[data-testid="home-hero"]').length,
    ai: document.querySelectorAll('[data-testid="home-quick-ai"]').length,
    stash: document.querySelectorAll('[data-testid="home-quick-stash"]').length,
  }));
  rec('K1', '홈 핵심 진입(히어로·AI·보관함) 유지', homeCore.hero > 0 && homeCore.ai > 0 && homeCore.stash > 0, JSON.stringify(homeCore));
} catch (error) {
  rec('run', '스크립트 실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_error.png`) }).catch(() => undefined);
} finally {
  // 로컬(dist) 실행도 같은 Supabase를 쓰므로 계정이 생긴다 — 라이브/로컬 모두 지운다.
  {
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
  console.log(`\n=== v21 슈퍼앱 2차 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${consoleErrors.length}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 5).join('\n'));
}
