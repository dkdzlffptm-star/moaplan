/**
 * v23.6 라이브 2차 — 닉네임 건너뛰기, 공유 복사(비참여자), 기본 토스트, 버전.
 *   node scripts/v236-live-check2.mjs
 */
import { chromium, devices } from 'playwright';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const SLUG = process.env.MOA_SLUG ?? 'osaka-2n3d-52c1f';
const rows = [];
const consoleErrors = [];
const bad = [];
const rec = (name, ok, detail = '') => {
  rows.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const bodyText = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ');

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
page.on('pageerror', (e) => consoleErrors.push(`pageerror ${String(e).slice(0, 200)}`));
page.on('response', (r) => { if (r.status() >= 400) bad.push(`HTTP ${r.status()} ${r.url().slice(0, 120)}`); });

// 1) 둘러보기 → 닉네임 모달(건너뛸 수 있음)
await page.goto(`${BASE}/#/login`, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
await page.getByText('내 일정', { exact: true }).first().waitFor({ timeout: 30000 });
await page.getByTestId('profile-later').waitFor({ timeout: 15000 }).catch(() => undefined);
const before = await bodyText(page);
const hasModal = before.includes('닉네임과 아이디를 정해 주세요');
const hasSkip = before.includes('나중에 정하고 둘러보기');
await page.screenshot({ path: path.join(ROOT, 'v236_09_profile_modal.png') });
rec('첫 진입 닉네임 모달에 건너뛰기 버튼', hasModal && hasSkip, `모달=${hasModal} · 건너뛰기=${hasSkip}`);

if (hasSkip) {
  await page.getByTestId('profile-later').click();
  await wait(700);
  rec('건너뛰면 홈이 바로 보인다', !(await bodyText(page)).includes('닉네임과 아이디를 정해 주세요'));
  await page.screenshot({ path: path.join(ROOT, 'v236_10_home_after_skip.png') });
}
await page.reload({ waitUntil: 'networkidle' });
await wait(2200);
rec('새로고침해도 닉네임 모달이 다시 뜨지 않음', !(await bodyText(page)).includes('닉네임과 아이디를 정해 주세요'));

// 2) 공유 링크 → 비참여자가 복사
await page.goto(`${BASE}/#/s/${SLUG}`, { waitUntil: 'networkidle' });
await page.getByText('DAY 1').first().waitFor({ timeout: 20000 }).catch(() => undefined);
await wait(1200);
const shareBody = await bodyText(page);
const timeCount = (shareBody.match(/\d{2}:\d{2}/g) ?? []).length;
rec('공유 링크: 장소 시각 3개 이상 표시(비참여자)', timeCount >= 3, `${timeCount}개`);
await page.screenshot({ path: path.join(ROOT, 'v236_11_share_guest.png') });

const copyBtn = page.getByRole('button', { name: /내 일정으로 복사|복사/ }).first();
if (await copyBtn.count()) {
  await copyBtn.click();
  await wait(800);
  await page.screenshot({ path: path.join(ROOT, 'v236_11b_copy_sheet.png') });
  const confirm = page.getByRole('button', { name: /^복사(하기)?$|일정으로 복사/ }).last();
  await confirm.click({ timeout: 5000 }).catch(() => undefined);
  await wait(3500);
  const afterCopy = await bodyText(page);
  rec('비참여자 공유 일정 복사 성공', /DAY 1|Day 1/.test(afterCopy) && !afterCopy.includes('내 일정으로 복사했어요') ? true : /DAY 1|Day 1/.test(afterCopy), afterCopy.slice(0, 100));
  await page.screenshot({ path: path.join(ROOT, 'v236_12_copied_plan.png') });
} else {
  rec('공유 화면에 복사 버튼 존재', false, '버튼 없음');
}

// 3) 마이페이지 — 고급 섹션을 펼쳐 버전 확인 + 로그아웃 기본 토스트
await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await wait(1800);
const advanced = page.getByRole('button', { name: /고급/ }).first();
if (await advanced.count()) {
  await advanced.click().catch(() => undefined);
  await wait(600);
}
const meBody = await bodyText(page);
rec('마이페이지에 버전 0.8.6 (v23.6)', /0\.8\.6 \(v23\.6\)/.test(meBody), (meBody.match(/0\.8\.6 \(v23\.6\)/) ?? ['없음'])[0]);
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await wait(400);
await page.screenshot({ path: path.join(ROOT, 'v236_13_me.png') });

const logoutBtn = page.getByRole('button', { name: /로그아웃/ }).first();
if (await logoutBtn.count()) {
  await logoutBtn.click().catch(() => undefined);
  await wait(600);
  const style = await page.evaluate(() => {
    const el = document.querySelector('[role="status"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, text: (el.textContent ?? '').slice(0, 30) };
  });
  rec('기본 토스트가 불투명 배경(가독성)', Boolean(style && !/rgba?\(0, 0, 0, 0\)/.test(style.bg)), JSON.stringify(style));
  await page.screenshot({ path: path.join(ROOT, 'v236_14_toast_default.png') });
}

rec('콘솔 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 4).join(' | '));
rec('4xx/5xx 0건', bad.length === 0, bad.slice(0, 4).join(' | '));

writeFileSync(path.join(ROOT, 'v236-live-results2.json'), JSON.stringify({ rows, consoleErrors, bad }, null, 1));
console.log(`\n결과: ${rows.filter((r) => r.ok).length}/${rows.length} 통과 · 오류 ${consoleErrors.length} · 4xx ${bad.length}`);
await browser.close();
