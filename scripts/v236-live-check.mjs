/**
 * v23.6 라이브 검증 — 외부 방문자 관점 + 공유 링크/토스트/법적 문서.
 *   node scripts/v236-live-check.mjs
 */
import { chromium, devices } from 'playwright';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const SHARE_SLUG = process.env.MOA_SLUG ?? 'osaka-2n3d-52c1f';
const rows = [];
const consoleErrors = [];
const badRequests = [];
const rec = (name, ok, detail = '') => {
  rows.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 7'], locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${m.text().slice(0, 200)} @ ${page.url()}`); });
page.on('pageerror', (e) => consoleErrors.push(`pageerror ${String(e).slice(0, 200)} @ ${page.url()}`));
page.on('response', (r) => { if (r.status() >= 400) badRequests.push(`HTTP ${r.status()} ${r.url().slice(0, 140)}`); });

// 1) 첫 방문
const t0 = Date.now();
await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 60000 });
await wait(600);
const loadMs = Date.now() - t0;
await page.screenshot({ path: path.join(ROOT, 'v236_01_first_visit.png') });
const loginText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('첫 화면 로드 3초 이내', loadMs < 3000, `${loadMs}ms`);
rec('첫 화면: 앱 소개·둘러보기 버튼', /모아플랜/.test(loginText) && loginText.includes('로그인 없이 둘러보기'));
rec('첫 화면: 약관 동의 문구', loginText.includes('이용약관') && loginText.includes('개인정보처리방침'));

// 2) 둘러보기 — 전체 화면 준비 안내가 뜨는지
const t1 = Date.now();
await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).click();
let overlaySeen = false;
for (let i = 0; i < 40; i += 1) {
  if (await page.getByTestId('guest-entering').count()) { overlaySeen = true; break; }
  if (await page.getByText('내 일정', { exact: true }).count()) break;
  await wait(80);
}
if (overlaySeen) await page.screenshot({ path: path.join(ROOT, 'v236_02_guest_preparing.png') });
await page.getByText('내 일정', { exact: true }).first().waitFor({ timeout: 30000 }).catch(() => undefined);
const enterMs = Date.now() - t1;
await wait(500);
await page.screenshot({ path: path.join(ROOT, 'v236_03_home_guest.png') });
rec('둘러보기 진입 중 전체 화면 안내 표시', overlaySeen, overlaySeen ? '표시됨' : '못 봄(너무 빠름)');
rec('둘러보기 진입 6초 이내', enterMs < 6000, `${enterMs}ms`);

// 3) 공유 링크 — 참여자가 아닌 방문자에게 장소가 보이는지(RLS 축소 후 핵심)
await page.goto(`${BASE}/#/s/${SHARE_SLUG}`, { waitUntil: 'networkidle' });
await wait(1500);
const shareText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
await page.screenshot({ path: path.join(ROOT, 'v236_04_share.png') });
rec('공유 링크: 일정 제목 표시', /오사카|성수동|데이트|여행/.test(shareText), shareText.slice(0, 80));
rec('공유 링크: 장소 목록 표시(비참여자)', (shareText.match(/\d{2}:\d{2}/g) ?? []).length >= 3, `시각 ${(shareText.match(/\d{2}:\d{2}/g) ?? []).length}개`);
rec('공유 링크: 참여 유도 UI', /참여|좋아요|내 일정/.test(shareText));

// 4) 기본 토스트 배경(가독성) — 복사 버튼이 기본 톤 토스트를 띄운다
const copyBtn = page.getByRole('button', { name: /복사|내 일정으로/ }).first();
if (await copyBtn.count()) {
  await copyBtn.click({ trial: false }).catch(() => undefined);
  await wait(400);
  const toastStyle = await page.evaluate(() => {
    const el = document.querySelector('[role="status"].animate-fade-up, [role="status"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { bg: cs.backgroundColor, color: cs.color, text: (el.textContent ?? '').slice(0, 60) };
  });
  rec('토스트가 불투명 배경을 가짐(가독성)', Boolean(toastStyle && !/rgba?\(0, 0, 0, 0\)/.test(toastStyle.bg)), JSON.stringify(toastStyle));
  await page.screenshot({ path: path.join(ROOT, 'v236_05_toast.png') });
} else {
  rec('토스트 확인용 복사 버튼 존재', false, '버튼 없음');
}

// 5) 법적 문서 — 초안 문구·잘못된 위탁사 없음
await page.goto(`${BASE}/#/privacy`, { waitUntil: 'networkidle' });
await wait(700);
const privacy = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('개인정보처리방침: 초안 문구 없음', !privacy.includes('초안입니다'), privacy.slice(-120));
rec('개인정보처리방침: 호스팅 위탁사 표기 정정(GitHub)', privacy.includes('GitHub') && !privacy.includes('Vercel'));
rec('개인정보처리방침: 소셜 로그인 표기(Google 중심)', privacy.includes('Google 로그인') && !privacy.includes('카카오·애플 로그인'));
await page.screenshot({ path: path.join(ROOT, 'v236_06_privacy.png') });

await page.goto(`${BASE}/#/terms`, { waitUntil: 'networkidle' });
await wait(700);
const terms = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('이용약관: 유료 서비스 표기가 베타와 일치', /베타 기간|결제 없이/.test(terms), terms.slice(0, 160));
rec('이용약관: 카카오·Apple 준비 중 표기', terms.includes('카카오·Apple 로그인은 준비 중'));

// 6) 마이페이지 버전
await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' });
await wait(1600);
const adv = page.getByRole('button', { name: /고급/ }).first();
if (await adv.count()) { await adv.click().catch(() => undefined); await wait(600); }
const me = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('마이페이지 버전 0.8.6 (v23.6)', me.includes('0.8.6') && me.includes('v23.6'), me.slice(0, 120));

// 7) 콘솔/네트워크
rec('콘솔 오류 0건', consoleErrors.length === 0, consoleErrors.slice(0, 5).join(' | '));
rec('4xx·5xx 응답 0건', badRequests.length === 0, badRequests.slice(0, 5).join(' | '));

writeFileSync(
  path.join(ROOT, 'v236-live-results.json'),
  JSON.stringify({ base: BASE, shareSlug: SHARE_SLUG, passed: rows.filter((r) => r.ok).length, failed: rows.filter((r) => !r.ok).length, rows, consoleErrors, badRequests }, null, 1),
);
console.log(`\n결과: ${rows.filter((r) => r.ok).length}/${rows.length} 통과 · 콘솔 오류 ${consoleErrors.length} · 4xx/5xx ${badRequests.length}`);
await browser.close();
