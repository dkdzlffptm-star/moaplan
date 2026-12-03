/**
 * v18 UX 2건 실측 — ① 해외 지출 원화 환산 강조 ② 삭제 실행취소 8초.
 *
 *   node scripts/v18-ux2-check.mjs              # 로컬 preview(dist) — demo 빌드 상태에서
 *   BASE=https://dkdzlffptm-star.github.io/moaplan/ node scripts/v18-ux2-check.mjs   # 라이브
 *
 * 라이브로 돌릴 때는 게스트 계정이 생기므로 끝나면 delete_my_account 로 지운다(스크립트가 시도).
 */
import { preview } from 'vite';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4192;
const BASE = LIVE || `http://127.0.0.1:${PORT}`;
const SHOT_PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'v18_live_' : 'v18_local_');
const results = [];
const rec = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};
const body = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');
const shot = async (page, name) => {
  const file = path.join(ROOT, `${SHOT_PREFIX}${name}.png`);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  console.log('shot', file);
  return file;
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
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
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 45000 });
  for (let i = 0; i < 6; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  rec('게스트 진입', true, BASE);

  // ── 오사카(JPY 9.4) 일정 열기: 로컬 데모는 기존 샘플, 라이브는 새로 만든다.
  if (LIVE) {
    const run = String(Date.now()).slice(-5);
    await page.getByTestId('profile-name').waitFor({ timeout: 20000 }).catch(() => undefined);
    if (await page.getByTestId('profile-name').count()) {
      await page.getByTestId('profile-name').fill(`UX검증${run}`);
      await page.getByTestId('profile-handle').fill(`ux${run}`);
      await page.waitForTimeout(1600);
      await page.getByTestId('profile-save').click();
      await page.waitForTimeout(2500);
    }
    await page.getByRole('button', { name: /새 일정/ }).first().click({ timeout: 20000 });
    await page.getByRole('button', { name: /직접 만들기/ }).click({ timeout: 15000 });
    await page.getByLabel('제목').fill(`UX2 검증 ${run}`);
    await page.locator('button', { hasText: '여행' }).last().click().catch(() => undefined);
    const iso = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
    await page.locator('#plan-start').fill(iso(3));
    await page.locator('#plan-end').fill(iso(4));
    await page.getByLabel(/목적지/).fill('오사카');
    await page.getByRole('button', { name: '일정 만들기' }).click();
    await page.waitForURL(/#\/plan\//, { timeout: 40000 });
    await page.waitForTimeout(2500);
    // 삭제·실행취소 실측용 항목 두 개(지도 없이 메모로) — 하나는 이탈 확정 검증에 쓴다.
    for (const text of ['UX 삭제 검증 메모', 'UX 이탈 검증 메모']) {
      await page.getByRole('button', { name: /메모 추가/ }).first().click({ timeout: 15000 }).catch(() => undefined);
      await page.waitForTimeout(900);
      if (await page.getByTestId('memo-text').count()) {
        await page.getByTestId('memo-text').fill(text);
        await page.getByTestId('memo-save').click({ timeout: 10000 }).catch(() => undefined);
        await page.waitForTimeout(2200);
      }
    }
  } else {
    await page.getByText('오사카', { exact: false }).first().click({ timeout: 20000 });
    await page.waitForURL(/#\/plan\//, { timeout: 30000 });
    await page.waitForTimeout(2200);
  }
  rec('여행(JPY) 일정 열림', /#\/plan\//.test(page.url()), page.url().split('#')[1]?.slice(0, 20));

  // ── ① 지출 입력 통화 강조
  await page.getByTestId('plan-subtab-split').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const addBtn = page.getByRole('button', { name: /지출 추가/ }).first();
  await addBtn.click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  // 참여자가 없으면 한 명 추가하고 다시 연다.
  if (await page.getByText('먼저 참여자를 추가해 주세요.', { exact: false }).count()) {
    await page.waitForTimeout(800);
    const memberName = page.getByTestId('member-name');
    if (await memberName.count()) {
      await memberName.fill('나');
      await page.getByTestId('member-save').click().catch(() => undefined);
      await page.waitForTimeout(1500);
    }
    await page.getByRole('button', { name: /지출 추가/ }).first().click({ timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(1000);
  }
  const sheetOpen = await page.getByTestId('exp-amount').waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  rec('지출 시트 열림', sheetOpen);

  if (sheetOpen) {
    const defaultCurrency = await page.getByTestId('exp-currency-select').inputValue().catch(() => '');
    const localBtn = page.getByTestId(`exp-currency-${defaultCurrency}`);
    if (await localBtn.count()) await localBtn.click();
    await page.getByTestId('exp-amount').fill('18000');
    await page.waitForTimeout(700);
    const previewText = await page.getByTestId('exp-currency-preview').innerText().catch(() => '');
    const badge = await page.getByTestId('exp-currency-badge').innerText().catch(() => '');
    rec('기본 통화가 현지 통화', defaultCurrency && defaultCurrency !== 'KRW', defaultCurrency);
    rec('통화 배지 표시', /현지 통화/.test(badge), badge);
    rec('원화 환산 강조(≈ 약 169,200원)', /≈\s*약\s*169,200원/.test(previewText.replace(/\s+/g, ' ')), previewText.replace(/\s+/g, ' ').slice(0, 90));
    const bigFont = await page
      .getByTestId('exp-currency-preview')
      .locator('p')
      .nth(1)
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
      .catch(() => 0);
    rec('환산 금액 글자 크기 ≥ 26px', bigFont >= 26, `${bigFont}px`);
    await shot(page, 'currency_jpy');

    await page.getByTestId('exp-currency-KRW').click();
    await page.waitForTimeout(500);
    const krwPreview = await page.getByTestId('exp-currency-preview-krw').innerText().catch(() => '');
    rec('원화 토글로 전환', /원화 그대로/.test(krwPreview), krwPreview.replace(/\s+/g, ' ').slice(0, 60));
    await shot(page, 'currency_krw');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(800);
  }

  // ── ② 삭제 실행취소 8초
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(1500);
  const delBtns = page.getByTestId('timeline-item-delete');
  const count0 = await delBtns.count();
  if (count0 === 0) {
    rec('삭제할 일정 항목 있음', false, '타임라인 카드 없음');
  } else {
    const before = await body(page);
    const targetTitle = (await delBtns.first().getAttribute('aria-label'))?.replace(/ 삭제$/, '') || '';
    await delBtns.first().click();
    await page.waitForTimeout(600);
    const t0 = Date.now();
    const toast = page.getByTestId('toast-action');
    const toastShown = await toast.waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
    rec('삭제 후 실행취소 토스트', toastShown, targetTitle);

    // 5초(기존 한계)를 넘겨 6.2초까지 살아 있는지 — 8초 창 확인 1
    await page.waitForTimeout(5600);
    const aliveAt6s = await toast.count();
    rec('6초 시점에도 실행취소 버튼 유지', aliveAt6s > 0, `+${Date.now() - t0}ms`);
    await shot(page, 'undo_at6s');
    await toast.click().catch(() => undefined);
    await page.waitForTimeout(1500);
    const restored = (await body(page)).includes(targetTitle);
    rec('6초에 실행취소 → 항목 복구', restored, targetTitle);

    // 다시 삭제 → 8초 지나면 사라지고 DB에서도 삭제 확정
    const again = await page.getByTestId('timeline-item-delete').first().count();
    if (again) {
      await page.getByTestId('timeline-item-delete').first().click();
      await page.waitForTimeout(700);
      await page.waitForTimeout(8200);
      const goneAfter8s = !(await body(page)).includes(targetTitle);
      const toastGone = (await page.getByTestId('toast-action').count()) === 0;
      rec('8초 경과 후 영구 삭제·토스트 사라짐', goneAfter8s && toastGone, `항목 ${goneAfter8s ? '삭제' : '남음'} / 토스트 ${toastGone ? '없음' : '있음'}`);

      // 새로고침 후에도 삭제 유지(= 서버 반영)
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(3500);
      const persisted = !(await body(page)).includes(targetTitle);
      rec('새로고침 후에도 삭제 유지', persisted, targetTitle);

      // 실행취소 대기 중 이탈 → 즉시 확정(기존 v18 동작이 8초 창에서도 유지되는지)
      const leaveBtn = page.getByTestId('timeline-item-delete').first();
      if (await leaveBtn.count()) {
        const leaveTitle = (await leaveBtn.getAttribute('aria-label'))?.replace(/ 삭제$/, '') || '';
        const planUrl = page.url();
        const homeUrl = `${BASE}/`;
        await leaveBtn.click();
        await page.waitForTimeout(500);
        await page.goto(homeUrl, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(2500);
        await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(3000);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(3500);
        const goneAfterLeave = !(await body(page)).includes(leaveTitle);
        rec('대기 중 이탈 → 삭제 즉시 확정', goneAfterLeave, leaveTitle);
      } else {
        rec('이탈 확정용 항목 있음', null, '항목 없음');
      }
    } else {
      rec('재삭제용 항목 있음', false, before.slice(0, 40));
    }
  }
} catch (error) {
  rec('스크립트 실행', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
} finally {
  // 라이브 게스트 계정 삭제 — 이 실행이 만든 계정만 지운다(다른 계정·보호 계정과 무관).
  if (LIVE) {
    try {
      const env = {};
      for (const line of (await import('node:fs')).readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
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
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log(`게스트 계정 삭제: HTTP ${res.status}`);
    } catch (error) {
      console.log('게스트 계정 삭제 실패:', error instanceof Error ? error.message.split('\n')[0] : error);
    }
  }
  await browser.close();
  if (server) await server.httpServer.close();
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== v18 UX2 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail} · 콘솔에러 ${consoleErrors.length}`);
  if (consoleErrors.length) console.log([...new Set(consoleErrors)].slice(0, 6).join('\n'));
  process.exitCode = fail > 0 ? 1 : 0;
}
