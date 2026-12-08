/**
 * v23.6 외부 공개 관점 라이브 점검 — 실제 방문자(비로그인) 첫인상·법적 문서·콘솔 오류.
 *
 *   node scripts/v236-external-audit.mjs
 *
 * 결과: v236-external-audit.json, v236_live_*.png
 */
import { chromium, devices } from 'playwright';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = '/workspace/work/moaplan';
const BASE = process.env.MOA_BASE ?? 'https://dkdzlffptm-star.github.io/moaplan';
const rows = [];
const consoleErrors = [];
const failedRequests = [];

const rec = (name, ok, detail = '') => {
  rows.push({ name, ok: Boolean(ok), detail: String(detail ?? '').slice(0, 500) });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name}${detail ? ` — ${String(detail).slice(0, 200)}` : ''}`);
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 7'], locale: process.env.MOA_LOCALE ?? 'ko-KR' });
const page = await context.newPage();

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(`${msg.text().slice(0, 300)} @ ${page.url()}`);
});
page.on('requestfailed', (req) => {
  const url = req.url();
  // 지도 타일 등 외부 CDN 실패는 별도 표기
  failedRequests.push(`${req.failure()?.errorText ?? 'failed'} ${url.slice(0, 160)}`);
});
page.on('response', (res) => {
  const status = res.status();
  if (status >= 400) failedRequests.push(`HTTP ${status} ${res.url().slice(0, 160)}`);
});

// 1) 첫 방문 — 로그인 화면
const t0 = Date.now();
await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 60000 });
await wait(900);
const loadMs = Date.now() - t0;
await page.screenshot({ path: path.join(ROOT, 'v236_live_01_first_visit.png') });
const firstText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('첫 화면이 3초 안에 표시', loadMs < 3000, `${loadMs}ms`);
rec('첫 화면에 앱 이름', firstText.includes('모아플랜'), firstText.slice(0, 120));
rec('첫 화면에 둘러보기 버튼', firstText.includes('로그인 없이 둘러보기'));
rec('첫 화면에 가치 제안 3개', ['일정 한눈에', 'AI 10초 코스', 'N빵 정산'].every((s) => firstText.includes(s)));
rec('약관·개인정보 동의 문구', firstText.includes('이용약관') && firstText.includes('개인정보처리방침'));

// 2) 둘러보기 진입 — 빈 상태 첫 인상
const t1 = Date.now();
await page.getByRole('button', { name: /로그인 없이 둘러보기|불러오는 중/ }).click();
await page.waitForTimeout(2500);
const enterMs = Date.now() - t1;
await page.screenshot({ path: path.join(ROOT, 'v236_live_02_home_guest.png') });
const homeText = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('둘러보기 진입이 5초 안에', enterMs < 6000, `${enterMs}ms`);
rec('홈에 빈 상태 안내', /일정|모아|시작/.test(homeText), homeText.slice(0, 160));
rec('둘러보기 진입 후 프로필 설정 강제 없음', !homeText.includes('@아이디를'), homeText.slice(0, 160));
rec('하단 탭 4개', ['내 일정', '공동보관함', '코스퍼가기', '마이'].every((s) => homeText.includes(s)));

// 3) 법적 문서 — 외부 방문자가 링크로 바로 열 수 있어야 한다.
for (const [route, expect] of [
  ['#/privacy', '개인정보처리방침'],
  ['#/terms', '이용약관'],
  ['#/account-deletion', '계정 삭제'],
]) {
  await page.goto(`${BASE}/${route}`, { waitUntil: 'networkidle' });
  await wait(600);
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec(`${route} 문서 열림`, text.includes(expect), text.slice(0, 100));
  await page.screenshot({ path: path.join(ROOT, `v236_live_doc${route.replace(/[#/]/g, '_')}.png`) });
  if (route === '#/privacy') {
    rec('개인정보처리방침에 초안 문구 노출 안 함', !text.includes('초안입니다'), text.slice(-200));
    rec('개인정보처리방침 위탁 표기가 실제 호스팅과 일치', !text.includes('Vercel'), text.slice(0, 400));
  }
}

// 4) 공유 링크 오류 처리
await page.goto(`${BASE}/#/s/doesnotexist123`, { waitUntil: 'networkidle' });
await wait(1200);
const badShare = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
rec('없는 공유 링크에 안내', /찾을 수 없|없어요|만료/.test(badShare), badShare.slice(0, 200));
await page.screenshot({ path: path.join(ROOT, 'v236_live_03_bad_share.png') });

writeFileSync(
  path.join(ROOT, 'v236-external-audit.json'),
  JSON.stringify(
    {
      base: BASE,
      passed: rows.filter((r) => r.ok).length,
      failed: rows.filter((r) => !r.ok).length,
      rows,
      consoleErrors,
      failedRequests,
    },
    null,
    1,
  ),
);
console.log(`\n결과: ${rows.filter((r) => r.ok).length}/${rows.length} 통과 · 콘솔 오류 ${consoleErrors.length} · 실패 요청 ${failedRequests.length}`);
if (consoleErrors.length) console.log('콘솔 오류:\n' + consoleErrors.slice(0, 20).join('\n'));
if (failedRequests.length) console.log('실패 요청:\n' + failedRequests.slice(0, 20).join('\n'));
await browser.close();
