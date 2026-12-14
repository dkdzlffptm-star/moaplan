/**
 * v23.34 카카오 로그인 화면 검증 (390×844) — 실서버 빌드 기준
 *   ① 로그인 화면에서 카카오 버튼이 실제 로그인으로 열려 있다(출시 예정 배지 없음, Apple 만 배지)
 *   ② 버튼을 누르면 kauth.kakao.com 으로 이동하며 scope=openid 이고 account_email 이 없다
 *   ③ 돌아온 주소의 code·state 를 앱이 처리하도록 콜백 경로가 살아 있다
 *   ④ Edge Function kakao-oidc 가 배포돼 있고, 빈 요청을 400 missing_code 로 거절한다(시크릿 노출 없음)
 *
 *   npm run build 후: node scripts/v2334-check.mjs
 * 결과: qa-results/v2334/probe.json · 스크린샷 qa-results/v2334/*.png
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { deleteBrowserGuests } from './lib/browser-guest-cleanup.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2334');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  if (existsSync(sysroot) && !String(process.env.LD_LIBRARY_PATH ?? '').includes(sysroot)) {
    process.env.LD_LIBRARY_PATH = [sysroot, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
  }
}
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse
  ? null
  : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};

// .env 의 실서버 값(공개 키) — 함수 스모크 테스트용
const env = {};
for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2].trim();
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
await context.addInitScript(() => {
  try {
    localStorage.setItem('moaplan:tour:optout', '1');
    localStorage.setItem('moaplan.lang.v1', 'ko');
  } catch {
    /* ignore */
  }
});
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
await page.getByRole('heading', { name: '모아플랜' }).first().waitFor({ timeout: 15000 }).catch(() => undefined);
await wait(600);
await page.screenshot({ path: path.join(OUT, '01-login.png') });

// ① 버튼 상태 — 카카오는 열림, Apple 만 '출시 예정'
const buttons = await page.evaluate(() =>
  [...document.querySelectorAll('button[data-provider-ready]')].map((el) => ({
    text: (el.innerText || '').replace(/\s+/g, ' ').trim(),
    ready: el.getAttribute('data-provider-ready') === 'true',
    disabled: el.hasAttribute('disabled'),
    bg: getComputedStyle(el).backgroundColor,
  })),
);
const kakaoBtn = buttons.find((b) => b.text.includes('카카오'));
const appleBtn = buttons.find((b) => b.text.includes('Apple'));
const googleBtn = buttons.find((b) => b.text.includes('Google'));
record(
  'K1 카카오 버튼이 실제 로그인으로 열려 있다(출시 예정 배지 없음·카카오 옐로 톤)',
  Boolean(kakaoBtn) && kakaoBtn.ready && !kakaoBtn.text.includes('출시 예정') && kakaoBtn.bg === 'rgb(254, 229, 0)',
  JSON.stringify(kakaoBtn),
);
record(
  'K2 Google 은 열림 · Apple 만 \"출시 예정\"',
  Boolean(googleBtn?.ready) && Boolean(appleBtn) && !appleBtn.ready && appleBtn.text.includes('출시 예정'),
  `google=${googleBtn?.ready} apple="${appleBtn?.text}"`,
);
record('K3 가로 넘침 없음', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => `${document.documentElement.scrollWidth}/${window.innerWidth}`));

// ② 버튼 → 카카오 인가 화면 (실제 이동)
let authUrl = '';
await page.getByRole('button', { name: /카카오로 계속하기/ }).click({ timeout: 10000 }).catch((e) => record('K4 카카오 버튼 클릭', false, String(e).slice(0, 120)));
await page.waitForURL(/kauth\.kakao\.com/, { timeout: 20000 }).catch(() => undefined);
authUrl = page.url();
await wait(900);
await page.screenshot({ path: path.join(OUT, '02-kakao-authorize.png') });
// 카카오 세션이 없는 브라우저에서는 kauth 가 계정 로그인(accounts.kakao.com)으로 넘기고,
// 그 continue 파라미터에 우리가 만든 authorize 주소가 그대로 담긴다. 둘 다 정상 경로다.
const parsed = (() => {
  try {
    const u = new URL(authUrl);
    if (u.hostname === 'accounts.kakao.com') {
      const cont = u.searchParams.get('continue');
      if (cont) return new URL(cont);
    }
    return u;
  } catch {
    return null;
  }
})();
const scope = parsed?.searchParams.get('scope') ?? '';
record(
  'K4 카카오 버튼 → kauth.kakao.com/oauth/authorize 이동(계정 로그인 경유)',
  Boolean(parsed && parsed.hostname === 'kauth.kakao.com' && parsed.pathname === '/oauth/authorize'),
  authUrl.slice(0, 160),
);
record('K5 인가 스코프가 openid + 프로필(닉네임·사진)이고 account_email 이 없다', scope.includes('openid') && scope.includes('profile_nickname') && !scope.includes('account_email'), `scope=${scope}`);
const expectedRedirect = `${new URL(BASE).origin}/`;
record(
  'K6 client_id·redirect_uri(현재 주소)·state 가 실려 있다',
  Boolean(parsed?.searchParams.get('client_id')) &&
    parsed?.searchParams.get('redirect_uri') === expectedRedirect &&
    Boolean(parsed?.searchParams.get('state')),
  `redirect_uri=${parsed?.searchParams.get('redirect_uri')} (기대 ${expectedRedirect})`,
);

// ③ 콜백 경로 — 같은 브라우저에서 code/state 를 붙여 열면 앱이 그 화면을 로그인 화면으로 되돌린다(크래시 없음)
const consoleErrors = [];
page.on('pageerror', (err) => consoleErrors.push(String(err)));
await page.goto(`${BASE}/?code=fake-code-for-shape&state=fake-state`, { waitUntil: 'networkidle' }).catch(() => undefined);
await wait(1500);
const afterCallback = await page.evaluate(() => ({ text: document.body.innerText.slice(0, 200), url: location.href }));
record(
  'K7 위조 콜백(?code=&state=)이어도 흰 화면·크래시 없이 로그인 화면으로 돌아온다',
  afterCallback.text.includes('모아플랜') && !afterCallback.url.includes('code=') && consoleErrors.length === 0,
  `url=${afterCallback.url} · errors=${consoleErrors.length}`,
);
await page.screenshot({ path: path.join(OUT, '03-callback-safe.png') });

// ④ Edge Function 배포·동작 스모크 (시크릿은 응답에 없다)
let fnStatus = 0;
let fnBody = '';
try {
  const res = await fetch(`${env.VITE_SUPABASE_URL}/functions/v1/kakao-oidc`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: env.VITE_SUPABASE_ANON_KEY },
    body: JSON.stringify({}),
  });
  fnStatus = res.status;
  fnBody = await res.text();
} catch (error) {
  fnBody = String(error);
}
record('K8 kakao-oidc 함수가 살아 있고 빈 요청을 400 missing_code 로 거절한다', fnStatus === 400 && fnBody.includes('missing_code'), `${fnStatus} ${fnBody.slice(0, 120)}`);
record('K9 함수 응답에 클라이언트 시크릿·카카오 토큰이 없다', !/secret|access_token|refresh_token/i.test(fnBody), fnBody.slice(0, 120));
record(
  'K10 엣지 함수가 허용 목록에 없는 redirect_uri 를 거절한다',
  await (async () => {
    try {
      const res = await fetch(`${env.VITE_SUPABASE_URL}/functions/v1/kakao-oidc`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: env.VITE_SUPABASE_ANON_KEY },
        body: JSON.stringify({ code: 'x', redirect_uri: 'https://evil.example.com/cb' }),
      });
      return res.status === 400 && (await res.text()).includes('redirect_uri_not_allowed');
    } catch {
      return false;
    }
  })(),
  '등록되지 않은 redirect_uri = 400',
);

// ⑤ 번들 회귀 — 옛 "카카오·Apple 준비 중" 문구가 사라지고 OIDC 스코프가 들어갔다
const assets = path.join(ROOT, 'dist', 'assets');
const bundles = existsSync(assets) ? readdirSync(assets).filter((f) => f.endsWith('.js')) : [];
const bundleText = bundles.map((f) => readFileSync(path.join(assets, f), 'utf8')).join('\n');
record('K11 번들에 OIDC 인가 경로·스코프가 있다', bundleText.includes('kauth.kakao.com/oauth/authorize') && bundleText.includes('openid profile_nickname profile_image'), `${bundles.length}개 번들`);
record('K12 번들에 account_email 요청이 없다', !bundleText.includes('account_email'), 'account_email 미포함');
record('K13 번들에 옛 "카카오·Apple 로그인은 준비 중" 문구가 없다', !/카카오·Apple 로그인은 준비 중/.test(bundleText), '옛 문구 제거');

// v23.37: 화면이 스스로 만든 익명 게스트도 검사가 지운다 — 남은 계정이 DB 에 쌓이던 문제.
await deleteBrowserGuests([page], {
  url: env.VITE_SUPABASE_URL,
  key: env.VITE_SUPABASE_ANON_KEY,
  log: (line) => record('K14 브라우저 게스트 정리(delete_my_account)', true, line.trim()),
}).catch(() => undefined);

writeFileSync(path.join(OUT, 'probe.json'), JSON.stringify({ at: new Date().toISOString(), results }, null, 1));
await browser.close();
if (server) await server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.34 카카오 ${results.length - failed}/${results.length} ====`);
if (failed) process.exit(1);
