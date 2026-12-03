/**
 * v19 한 손 동선 스트레스 테스트 (라이브 390×844, 게스트)
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/v19-flow-check.mjs
 * 일정 생성 → 장소 → 메모 → 준비물 → 지출 → 공유 → 오프라인 팩/PDF 를 실제로 눌러 보고,
 * 각 단계의 탭 수와 걸린 시간을 기록한다. 게스트 계정은 끝에 지운다.
 */
import { chromium } from 'playwright';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'https://dkdzlffptm-star.github.io/moaplan').replace(/\/$/, '');
const PREFIX = process.env.SHOT_PREFIX || 'v19_flow';
const results = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const stamp = String(Date.now()).slice(-5);

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
// v20: 첫 방문 가이드가 클릭을 가리지 않도록 '이미 쓰던 사용자'로 실행한다.
await ctx.addInitScript(() => {
  try { window.localStorage.setItem('moaplan:tour:optout', '1'); } catch { /* ignore */ }
});
const page = await ctx.newPage();
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const shot = async (name) => {
  await page.addStyleTag({ content: '*{animation:none!important;transition:none!important}' }).catch(() => undefined);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(ROOT, `${PREFIX}_${name}.png`), timeout: 20000 }).catch(() => undefined);
};

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(2000);
  }
  await page.getByTestId('profile-name').fill(`동선${stamp}`);
  await page.getByTestId('profile-handle').fill(`fl${stamp}`);
  await page.waitForTimeout(700);
  await page.getByTestId('profile-save').click();
  await page.waitForTimeout(4000);

  // ── 1) 일정 만들기 (홈 → 새 일정 → 직접 만들기 → 저장)
  let taps = 0;
  await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 15000 });
  taps += 1;
  await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
  taps += 1;
  await page.getByLabel('제목').fill(`동선 점검 ${stamp}`);
  await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
  const iso = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
  await page.locator('#plan-start').fill(iso(2));
  await page.locator('#plan-end').fill(iso(3));
  await page.getByLabel(/목적지/).fill('부산');
  await page.getByRole('button', { name: '일정 만들기' }).click({ timeout: 20000 });
  taps += 1;
  await page.waitForURL(/#\/plan\//, { timeout: 40000 }).catch(() => undefined);
  await page.waitForTimeout(3000);
  rec('1 일정 생성', /#\/plan\//.test(page.url()), `탭 ${taps}회 · ${page.url().split('#')[1]?.slice(0, 20)}`);
  await shot('01_created');

  // ── 2) 장소 추가 (하단 고정 바 → 검색 → 결과 선택)
  await page.getByTestId('timeline-add-place').first().click({ timeout: 12000 });
  await page.waitForTimeout(1400);
  const focused = await page.evaluate(() => document.activeElement?.getAttribute('placeholder') ?? '');
  const search = page.locator('input[placeholder*="장소명"]').first();
  await search.fill('부산역');
  await page.waitForTimeout(6000);
  const hits = await page.getByTestId('place-remote-result').count();
  rec('2 장소 검색', hits > 0, `검색창 자동 포커스=${/장소명/.test(focused)} · 결과 ${hits}건`);
  if (hits > 0) {
    await page.getByTestId('place-remote-result').first().click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
    const saveBtn = page.getByRole('button', { name: /추가|저장/ }).last();
    await saveBtn.click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(2500);
  }
  rec('3 장소 저장', (await body()).includes('부산역'), '');
  await shot('02_place');

  // ── 3) 메모 추가 (자동 포커스 → 입력 → 저장)
  await page.getByTestId('timeline-add-memo').first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const memoFocused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '');
  await page.getByTestId('memo-text').fill('동선 점검 메모');
  await page.getByTestId('memo-save').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(2200);
  rec('4 메모 추가', (await body()).includes('동선 점검 메모'), `자동 포커스=${memoFocused || '없음'}`);

  // ── 4) 준비물 추가
  await page.getByTestId('plan-subtab-checklist').click({ timeout: 12000 });
  await page.waitForTimeout(1500);
  const chk = page.locator('input[placeholder*="여권"]').first();
  await chk.fill('여권');
  await page.getByRole('button', { name: '체크리스트 추가' }).click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  rec('5 준비물 추가', (await body()).includes('여권'), '');
  await shot('03_checklist');

  // ── 5-1) 항공편 추가 (편명 자동완성) — v20: 도구 시트 안
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 });
  await page.waitForTimeout(1200);
  await page.getByTestId('plan-tools').click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  await page.getByTestId('quick-chip-flight').first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1400);
  const flFocused = await page.evaluate(() => document.activeElement?.id ?? '');
  await page.locator('#fl-lookup').fill('KE723').catch(() => undefined);
  await page.getByRole('button', { name: /번호 조회/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /카드 등록/ }).last().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(2200);
  rec('5-1 항공편 추가', /인천|간사이|KE723/.test(await body()), `편명 자동 포커스=${flFocused || '없음'}`);
  await shot('03b_flight');

  // ── 5) 지출 추가 (자동 포커스 → 저장)
  await page.getByTestId('plan-subtab-split').click({ timeout: 12000 });
  await page.waitForTimeout(1500);
  const cta = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].filter((x) => /지출 추가/.test(x.textContent || '')).pop();
    const nav = document.querySelector('nav');
    const r = b?.getBoundingClientRect();
    return r && nav ? { bottom: Math.round(r.bottom), barTop: Math.round(nav.getBoundingClientRect().top) } : null;
  });
  await page.getByRole('button', { name: /지출 추가/ }).first().click({ timeout: 12000 });
  await page.waitForTimeout(1500);
  // 새 일정은 참여자가 없어 '먼저 참여자를 추가해 주세요' 시트가 먼저 뜨다 — 한 단계 더 필요하다.
  let extraStep = false;
  if (await page.getByTestId('split-member-name').count()) {
    extraStep = true;
    await page.getByTestId('split-member-name').fill('나');
    await page.getByTestId('split-member-add-save').click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(1800);
    await page.getByRole('button', { name: /지출 추가/ }).first().click({ timeout: 12000 }).catch(() => undefined);
    await page.waitForTimeout(1400);
  }
  const expFocused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '');
  await page.getByTestId('exp-amount').fill('12000');
  await page.locator('#exp-title').fill('점심');
  await page.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(2600);
  rec('6 지출 저장', (await body()).includes('12,000'), `자동 포커스=${expFocused} · 참여자 선추가=${extraStep} · CTA ${JSON.stringify(cta)}`);
  await shot('04_split');

  // ── 6) 공유 링크 · 오프라인 팩 · 요약 PDF
  await page.getByRole('button', { name: /공유/ }).first().click({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  rec('7 공유 시트', (await page.getByTestId('share-link-panel').count()) > 0, '');
  await shot('05_share');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(800);
  await page.getByLabel('더보기').first().click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await page.getByTestId('more-offline-pack').click({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(1800);
  rec('8 오프라인 팩 시트', (await body()).includes('오프라인'), '');
  await shot('06_offline');
} catch (error) {
  rec('동선 실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await shot('error');
} finally {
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
        } catch { /* ignore */ }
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
  await browser.close();
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v19 동선 점검 === 통과 ${pass} · 실패 ${fail}`);
  process.exitCode = fail ? 1 : 0;
}
