/**
 * v14 점검 — 제미나이가 초안한 코드(IMP-08 한 줄 코멘트, IMP-09 Day 이동, IMP-10 AI 선택 적용) 동작 확인.
 *   BASE=http://127.0.0.1:4173 node scripts/_v14-local-check.mjs
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';

const ROOT = '/workspace/work/moaplan';
const BASE = (process.env.BASE || 'http://127.0.0.1:4173').replace(/\/$/, '');
const OUT = path.join(ROOT, 'v14-shots');
mkdirSync(OUT, { recursive: true });

let server = null;
const inUse = await fetch(`${BASE}/`).then(() => true).catch(() => false);
if (!inUse) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
}

const env = {};
try {
  for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
} catch { /* demo */ }

const results = [];
const record = (step, ok, detail = '') => {
  results.push({ step, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${step}${detail ? ` — ${detail}` : ''}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 2200 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  locale: 'ko-KR', timezoneId: 'Asia/Seoul',
});
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const shot = async (name) => { await page.waitForTimeout(420); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const body = async () => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

/** 목록이 화면에 오도록 마우스 휠로 스크롤하고 요소 상자를 돌려준다(중첩 스크롤·지도 렌더링 회피). */
async function bringIntoView(selector) {
  for (let i = 0; i < 14; i += 1) {
    const box = await page.locator(selector).first().boundingBox();
    if (box && box.y > 140 && box.y + box.height < 700) return box;
    await page.mouse.move(195, 480);
    await page.mouse.wheel(0, box && box.y >= 700 ? 320 : -320);
    await page.waitForTimeout(260);
  }
  return page.locator(selector).first().boundingBox();
}

try {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 15000 });
  await page.waitForTimeout(2500);
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill('v14점검');
    const handle = page.getByTestId('profile-handle');
    if (await handle.count()) await handle.fill(`v14chk${Date.now().toString(36).slice(-5)}`);
    await page.waitForTimeout(900);
    await page.getByTestId('profile-save').click();
    await page.waitForTimeout(3500);
  }

  await page.getByRole('heading', { name: /성수동/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);

  // ── IMP-08 한 줄 코멘트 ─────────────────────────────
  const cbox = await bringIntoView('[data-testid=item-comment]');
  if (cbox) await page.mouse.click(cbox.x + cbox.width / 2, cbox.y + cbox.height / 2);
  await page.waitForTimeout(800);
  record('💬 뱃지 → 코멘트 시트', (await body()).includes('한 줄 코멘트'));
  await page.getByTestId('comment-input').fill('여기 웨이팅 길어요 · 30분 전에 가기');
  await shot('v14_comment_sheet');
  await page.getByTestId('comment-send').click();
  await page.waitForTimeout(1400);
  record('코멘트 등록', (await page.getByTestId('comment-row').count()) === 1, `${await page.getByTestId('comment-row').count()}건`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const badge = await page.getByTestId('item-comment').first().innerText();
  record('카드 💬 뱃지에 개수 반영', badge.trim() === '1', `"${badge.trim()}"`);

  // ── IMP-09 Day 이동 (3일짜리 오사카 일정에서) ─────────
  await page.getByLabel('뒤로').first().click();
  await page.waitForTimeout(1400);
  await page.getByRole('heading', { name: /오사카 2박 3일/ }).click();
  await page.getByText('Day 1').first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(1400);
  const day1CountBefore = await page.locator('[data-item-id]').count();
  const movedTitle = (await page.locator('[data-item-id] h4').first().innerText()).trim();
  await page.getByTestId('item-more').first().click({ timeout: 10000 });
  await page.waitForTimeout(500);
  const moveChips = await page.getByTestId('item-move-days').count();
  record('⋯ 안에 Day 이동 칩', moveChips > 0);
  await page.getByTestId('item-move-days').getByRole('button', { name: 'Day 2' }).first().click();
  await page.waitForTimeout(1800);
  record('Day 2로 이동 토스트', (await body()).includes('옮겼어요'));
  const day1CountAfter = await page.locator('[data-item-id]').count();
  record('Day 1 카드 수 감소', day1CountAfter === day1CountBefore - 1, `${day1CountBefore} → ${day1CountAfter}`);
  await page.getByRole('button', { name: /^Day 2/ }).first().click();
  await page.waitForTimeout(1600);
  const day2Count = await page.locator('[data-item-id]').count();
  record('이동한 항목이 Day 2에 보임', day2Count > 0 && (await body()).includes(movedTitle), `Day 2 카드 ${day2Count}장 · "${movedTitle}"`);
  await shot('v14_day_moved');

  // ── IMP-10 AI 초안 선택 적용 + 되돌리기 ─────────────
  await page.getByLabel('뒤로').first().click();
  await page.waitForTimeout(1500);
  await page.getByText(/AI 10초 코스 생성/).first().click();
  await page.waitForTimeout(900);
  await page.locator('textarea').first().fill('오사카 2박 3일 먹방 여행');
  await page.getByRole('button', { name: /AI 코스 만들기/ }).click();
  for (let i = 0; i < 40; i += 1) {
    if (await page.getByTestId('ai-item-row').count()) break;
    await page.waitForTimeout(1000);
  }
  const rows = await page.getByTestId('ai-item-row').count();
  record('AI 미리보기 체크박스', rows > 0, `${rows}개`);
  await shot('v14_ai_select');
  if (rows > 1) {
    await page.getByTestId('ai-item-row').first().locator('input[type=checkbox]').uncheck();
    await page.waitForTimeout(300);
    const label = await page.getByTestId('ai-apply').innerText();
    record('선택 개수 반영 버튼', /선택 \d+개 반영/.test(label) && label.includes(String(rows - 1)), label);
  }
  await page.getByTestId('ai-apply').click();
  for (let i = 0; i < 20; i += 1) {
    if (await page.getByTestId('ai-undo-bar').count()) break;
    await page.waitForTimeout(500);
  }
  record('저장 후 되돌리기 바', (await page.getByTestId('ai-undo-bar').count()) > 0);
  await shot('v14_ai_undo');
  await page.getByTestId('ai-undo-bar').getByRole('button', { name: /되돌리기/ }).click();
  await page.waitForTimeout(1500);
  record('되돌리기 실행', (await page.getByTestId('ai-undo-bar').count()) === 0 && (await body()).includes('되돌렸어요'));
} catch (error) {
  record('스크립트 실행', false, String(error).slice(0, 200));
} finally {
  // 라이브에서 만든 게스트는 이 실행이 끝나면 지운다.
  try {
    const access = await page.evaluate(() => {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k || !k.includes('auth-token')) continue;
        try { const v = JSON.parse(localStorage.getItem(k) ?? '{}'); if (v.access_token) return v.access_token; } catch {}
      }
      return '';
    });
    if (access && env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
        method: 'POST',
        headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: '{}',
      });
      console.log('cleanup guest account:', res.status);
    }
  } catch (e) {
    console.log('cleanup failed', String(e));
  }
  const pass = results.filter((r) => r.ok).length;
  console.log(`\n=== v14 요약: ${pass}/${results.length} ===`);
  if (errors.length) console.log('console errors:', [...new Set(errors)].slice(0, 3).join(' | '));
  await browser.close();
  if (server) await server.close();
  process.exit(results.some((r) => !r.ok) ? 1 : 0);
}
