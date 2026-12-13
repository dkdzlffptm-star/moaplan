/**
 * v23.34 라이브 끝단 확인 — 390×844 실브라우저에서 카카오 로그인 콜백 → 세션 → 마이 화면.
 *
 * 카카오 로그인 화면의 비밀번호 입력은 사람만 할 수 있으므로, 이 스크립트는 **이미 발급받은**
 * 카카오 인가 코드를 앱에 넘겨 앱의 콜백 처리 · Edge Function(kakao-oidc) 교환 · Supabase 세션 발급
 * · 화면 표시를 실제 라이브 서버로 확인한다.
 *
 *   1) 브라우저에서 카카오 인가 URL 을 열어 code 를 받는다(로그인된 카카오 계정):
 *      https://kauth.kakao.com/oauth/authorize?client_id=<REST키>&redirect_uri=https%3A%2F%2Fdkdzlffptm-star.github.io%2Fmoaplan%2F&response_type=code&scope=openid%20profile_nickname%20profile_image&state=e2e
 *   2) node scripts/_live-kakao-e2e.mjs <code> <state>
 *
 * 결과: qa-results/v2334-live/*.png · probe.json
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const code = process.argv[2] ?? '';
const state = process.argv[3] ?? '';
if (!code || !state) {
  console.error('usage: node scripts/_live-kakao-e2e.mjs <code> <state>');
  process.exit(1);
}
const BASE = 'https://dkdzlffptm-star.github.io/moaplan';
const OUT = path.join(process.cwd(), 'qa-results', 'v2334-live');
mkdirSync(OUT, { recursive: true });

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
    localStorage.setItem('moaplan.profile.skip', '1');
  } catch {
    /* ignore */
  }
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

await page.goto(`${BASE}/`, { waitUntil: 'networkidle', timeout: 45000 });
await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 25000 });
await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT, '01-login-390x844.png') });

const kakaoBtn = await page.evaluate(() => {
  const el = [...document.querySelectorAll('button[data-provider-ready]')].find((b) => (b.innerText || '').includes('카카오'));
  return el ? { text: el.innerText.replace(/\s+/g, ' ').trim(), ready: el.getAttribute('data-provider-ready'), bg: getComputedStyle(el).backgroundColor } : null;
});
record('L1 라이브 로그인 화면 · 카카오 버튼 활성(옐로·배지 없음)', Boolean(kakaoBtn?.ready === 'true') && !kakaoBtn.text.includes('출시 예정'), JSON.stringify(kakaoBtn));

// 콜백 처리 — 앱이 기대하는 state/redirect 를 넣고 실제 카카오 코드로 돌아온다.
await page.evaluate(
  ([s, r]) => {
    sessionStorage.setItem('moaplan.kakaoState', s);
    sessionStorage.setItem('moaplan.kakaoRedirect', r);
  },
  [state, process.env.KAKAO_REDIRECT || `${BASE}/`],
);
const started = Date.now();
await page.goto(`${BASE}/?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.getByText(/AI 10초 코스|오늘도 가볍게|어디로 가시나요/).first().waitFor({ timeout: 60000 });
const seconds = ((Date.now() - started) / 1000).toFixed(1);
await page.waitForTimeout(1800);
const home = await page.evaluate(() => ({ url: location.href, text: document.body.innerText.slice(0, 300) }));
record('L2 카카오 콜백 → 로그인 완료(로그인 화면이 아니라 홈)', !home.text.includes('카카오로 계속하기') && home.text.includes('팀 패스'), `${seconds}초 · ${home.url}`);
record('L3 주소창에서 code·state 가 사라졌다', !/[?&](code|state)=/.test(home.url), home.url);
await page.screenshot({ path: path.join(OUT, '02-home-after-kakao.png') });

// 마이 화면 — 카카오 계정 정보
await page.goto(`${BASE}/#/me`, { waitUntil: 'networkidle', timeout: 45000 });
await page.waitForTimeout(2500);
if (!/마이페이지/.test(await page.locator('body').innerText())) {
  await page.getByRole('button', { name: '마이', exact: true }).first().click().catch(() => undefined);
  await page.waitForTimeout(1500);
}
const me = await page.evaluate(() => document.body.innerText.slice(0, 700));
record('L4 마이 화면에 계정(카카오) 표시', /카카오/.test(me) && !/게스트 \(둘러보기\)/.test(me), me.split('\n').filter(Boolean).slice(0, 8).join(' | '));
record('L5 이메일 없는 연결 계정 표기가 게스트 문구가 아니다', !/이메일 없이 둘러보는 중/.test(me), /이메일 없이 연결된 계정/.test(me) ? '이메일 없이 연결된 계정' : me.split('\n').slice(2, 5).join(' | '));
record('L6 화면 가로 넘침 없음(390)', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));
await page.screenshot({ path: path.join(OUT, '03-me-account.png') });
record('L7 콘솔 페이지 오류 없음', errors.length === 0, errors.slice(0, 3).join(' | ') || 'none');

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results, me }, null, 1));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.34 라이브 카카오 ${results.length - failed}/${results.length} ====`);
if (failed) process.exit(1);
