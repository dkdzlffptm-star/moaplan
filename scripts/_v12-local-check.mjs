/**
 * v12 UX/검색 로컬 점검 (프리뷰 또는 라이브). 임시 게스트 1개를 만들고 끝나면 삭제한다.
 *   BASE=http://127.0.0.1:4173 node scripts/_v12-local-check.mjs
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'http://127.0.0.1:4173').replace(/\/$/, '');
const STAMP = new Date().toISOString().slice(11, 19).replace(/:/g, '');
const NAME = `v12점검${STAMP}`;
const HANDLE = `v12chk${STAMP}`;
const OUT = path.join(ROOT, 'v12-shots');
mkdirSync(OUT, { recursive: true });

const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const shot = async (name) => { await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const token = () => page.evaluate(() => {
  for (let i = 0; i < localStorage.length; i += 1) {
    const k = localStorage.key(i);
    if (!k || !k.includes('auth-token')) continue;
    try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.access_token) return v.access_token; } catch {}
  }
  return '';
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(2200);
  }
  await page.getByTestId('profile-name').fill(NAME);
  await page.getByTestId('profile-handle').fill(HANDLE);
  await page.waitForTimeout(1400);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4500);
  record('게스트 시작', (await body()).includes('모아플랜'));
  record('홈 AI 배지가 FREE가 아님', !(await body()).includes('FREE'));
  await shot('01_home');

  // ── 일정: 메모 추가 ────────────────────────────────────────────
  await page.getByText(/성수동 실내 데이트/).first().click();
  await page.waitForTimeout(3500);
  record('일정 진입', (await body()).includes('일정'));
  const addMemo = page.getByTestId('timeline-add-memo');
  record('타임라인 메모 추가 버튼', await addMemo.count() > 0);
  await shot('02_plan_before_memo');

  // 1인 일정이면 약속 라이브는 접혀 있어야 한다
  const liveExpanded = (await body()).includes('함께하는 멤버');
  record('1인 일정 약속 라이브 기본 접힘', !liveExpanded, liveExpanded ? '펼쳐짐' : '접힘');

  await addMemo.click();
  await page.waitForTimeout(900);
  await page.getByTestId('memo-text').fill('10분 휴식 · 발 마사지');
  await shot('03_memo_sheet');
  await page.getByTestId('memo-save').click();
  await page.waitForTimeout(2600);
  const memoCard = page.locator('[data-memo="true"]').first();
  record('메모 카드 생성', await memoCard.count() > 0);
  record('메모 카드에 📝 메모 배지', (await body()).includes('메모'));
  const summary = (await body()).match(/장소 \d+곳(?: · 메모 \d+개)?/);
  record('요약 장소/메모 분리', Boolean(summary), summary?.[0] ?? '없음');
  await shot('04_memo_added');

  // 메모 카드 탭 → 메모 시트(수정)
  if (await memoCard.count()) {
    await memoCard.getByText('10분 휴식', { exact: false }).first().click().catch(() => undefined);
    await page.waitForTimeout(700);
    const memoSheet = await page.getByTestId('memo-text').count();
    record('메모 카드 탭 → 메모 수정 시트', memoSheet > 0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }

  // ── 포토북 빈 화면 ─────────────────────────────────────────────
  await page.getByTestId('plan-subtab-photobook').click();
  await page.waitForTimeout(1200);
  const pb = await body();
  record('포토북 빈 화면에 0.0MB 수치 없음', !pb.includes('0.0MB') && !pb.includes('0.00MB'));
  record('포토북 빈 화면 단일 CTA', pb.includes('첫 사진 올리기'));
  await shot('05_photobook_empty');

  // ── PRO 모달 (홈 헤더의 PRO 배지) ─────────────────────────────
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await page.getByRole('button', { name: /PRO/ }).first().click();
  await page.waitForTimeout(900);
  const proText = await body();
  record('PRO 비교표 정직 표기(무료 포함)', proText.includes('무료 포함'));
  record('PRO 모달에 기본 기능 무료 안내', proText.includes('계속 무료'));
  const ctaVisible = await page.getByRole('button', { name: /베타 PRO 체험 켜기/ }).isVisible().catch(() => false);
  record('PRO CTA가 스크롤 없이 보임', ctaVisible);
  await shot('06_pro_modal');
  if (ctaVisible) {
    await page.getByRole('button', { name: /베타 PRO 체험 켜기/ }).click();
    await page.waitForTimeout(1200);
  }

  // ── 마이: 게스트 경고 + PRO 상태 ───────────────────────────────
  await page.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const me = await body();
  record('마이 게스트 저장 경고', me.includes('이 기기에만 저장'));
  record('마이 PRO 상태 카드', (await page.getByTestId('me-pro-status').count()) > 0);
  record('마이 PRO 배너 정직 문구', me.includes('앨범 PDF/ZIP'));
  await shot('07_settings_pro');

  // ── 공동보관함 빈 화면 ─────────────────────────────────────────
  await page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const st = await body();
  record('보관함 용어 순화(장소 담기/직접 입력)', st.includes('장소 담기') || st.includes('직접 입력'));
  record('보관함 빈 화면 CTA 2개', st.includes('지도에서 고르기') && st.includes('직접 입력'));
  await shot('08_stash_empty');

  // ── 해외 한국어 검색 ──────────────────────────────────────────
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const osaka = page.getByText(/오사카/).first();
  if (await osaka.count()) {
    await osaka.click();
    await page.waitForTimeout(3500);
    const pickerOpen = async () => {
      const empty = page.getByTestId('map-add-place-empty');
      if (await empty.count()) await empty.first().click({ timeout: 10000 }).catch(() => undefined);
      else await page.getByTestId('map-add-place').first().click({ timeout: 10000 }).catch(() => undefined);
      await page.getByTestId('map-picker').waitFor({ timeout: 15000 }).catch(() => undefined);
    };
    for (const query of ['이치란 도톤보리', '도쿄 시부야 스카이']) {
      await pickerOpen();
      const search = page.getByTestId('map-picker-search');
      if (!(await search.count())) { record(`해외 검색 "${query}"`, false, '검색창 없음'); continue; }
      await search.fill('');
      await search.fill(query);
      const started = Date.now();
      let count = 0;
      for (let i = 0; i < 30; i += 1) {
        await page.waitForTimeout(500);
        count = await page.getByTestId('map-picker-result').count();
        if (count > 0) break;
      }
      const elapsed = ((Date.now() - started) / 1000).toFixed(1);
      const first = count ? (await page.getByTestId('map-picker-result').first().innerText()).replace(/\s+/g, ' ').slice(0, 80) : '';
      record(`해외 한국어 검색 "${query}"`, count > 0, `${count}건 · ${elapsed}s · ${first}`);
      await shot(`09_search_${query.includes('이치란') ? 'ichiran' : 'shibuya'}`);
      await page.getByRole('button', { name: /닫기/ }).first().click().catch(() => undefined);
      await page.keyboard.press('Escape').catch(() => undefined);
      await page.waitForTimeout(600);
    }
  } else {
    record('오사카 샘플 일정', false, '없음');
  }

  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ base: BASE, results, errors: [...new Set(errors)].slice(0, 10) }, null, 1));
  const pass = results.filter((r) => r.ok).length;
  console.log(`\n=== v12 로컬 점검 === 통과 ${pass} / ${results.length} · 콘솔에러 ${new Set(errors).size}`);
  console.log([...new Set(errors)].slice(0, 6).join('\n'));
} finally {
  try {
    const access = await token();
    if (access) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log('cleanup', NAME, res.status);
    }
  } catch (e) { console.log('cleanup failed', String(e)); }
  await browser.close();
}
