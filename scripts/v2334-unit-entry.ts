/**
 * v23.34 단위 검증 — 카카오 로그인 정식 연동(OIDC id_token)
 *
 *   ① 버전·서비스워커 일치 (0.8.34 / v23.34)
 *   ② 로그인 화면: 카카오 버튼이 '출시 예정'이 아니라 실제 로그인으로 열린다(Apple 만 준비 중)
 *   ③ 카카오 인가는 OIDC(openid) 스코프로 나가고 account_email 을 요청하지 않는다
 *      (account_email 은 비즈 앱 전환 전 카카오가 KOE205 로 거절한다 — supabase/auth#2574)
 *   ④ Edge Function kakao-oidc 가 client_secret 을 서버에만 두고 redirect_uri 허용 목록을 지킨다
 *   ⑤ 게스트 안내 문구가 "Google 연결=이어짐 / 카카오=새 계정"을 정직하게 알린다
 *
 *   npm run verify:v2334:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { t, setLang } from '../src/lib/i18n';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
const HANGUL = /[가-힣]/;

function main() {
  check('VER-1 버전 표기 일치(package.json·version.ts·sw.js)', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, `${SW_CACHE_VERSION} ≠ moaplan-${BUILD_TAG}`);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_NAME()}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  check('KAKAO-1 로그인 화면: 카카오가 실제 로그인, 준비 중은 Apple 뿐', () => {
    const src = read('src/components/LoginScreen.tsx');
    ok(/provider === 'google' \? socialReady : provider === 'kakao' \? socialReady && kakaoLoginAvailable : false/.test(src),
      'providerReady 에 카카오 분기가 없다');
    ok(src.includes('startKakaoLogin()'), '카카오 버튼이 startKakaoLogin 을 부르지 않는다');
    ok(!src.includes('카카오·Apple 로그인은 준비 중'), '옛 "카카오·Apple 준비 중" 문구가 남아 있다');
    ok(/provider === 'apple'\s*\n?\s*\? tr\('Apple 로그인은 준비 중이에요/.test(src), 'Apple 전용 안내 문구가 없다');
    return 'kakao=실제 로그인 / apple=준비 중 안내';
  });

  check('KAKAO-2 인가 요청은 openid 스코프이고 account_email 을 요청하지 않는다', () => {
    const src = read('src/lib/kakaoLogin.ts');
    ok(src.includes("url.searchParams.set('scope', 'openid profile_nickname profile_image')"), 'OIDC 스코프가 아니다');
    // 주석에 이유를 적어 둘 수는 있지만, 요청값으로는 절대 나가면 안 된다.
    ok(!/['"`][^'"`]*account_email[^'"`]*['"`]/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'account_email 이 요청값으로 남아 있다(비즈 앱 전 아님 → KOE205)');
    ok(src.includes('signInWithIdToken'), 'signInWithIdToken 경로가 없다');
    ok(src.includes("url.searchParams.set('state', state)"), 'state(CSRF) 없음');
    ok(src.includes("sessionStorage.setItem(STATE_KEY, state)"), 'state 저장 없음');
    return 'openid profile_nickname profile_image · state 검증 · signInWithIdToken';
  });

  check('KAKAO-3 콜백 마무리는 프로필 조회보다 먼저 실행된다(레이스 방지)', () => {
    const src = read('src/App.tsx');
    const cb = src.indexOf('await completeKakaoLogin(code)');
    const get = src.indexOf('const found = await db.getUser()');
    ok(cb > 0 && get > cb, 'completeKakaoLogin 이 getUser 뒤에 있다');
    ok(src.includes('clearKakaoLoginState()'), 'state 정리 없음');
    ok(src.includes('errorMessage={kakaoError}'), '로그인 화면에 실패 안내가 전달되지 않는다');
    return 'code 교환 → 세션 → getUser 순서';
  });

  check('KAKAO-4 Edge Function: 시크릿은 서버에만, redirect_uri 는 허용 목록', () => {
    const fn = read('supabase/functions/kakao-oidc/index.ts');
    ok(fn.includes("Deno.env.get('KAKAO_CLIENT_SECRET')"), '서버 시크릿을 읽지 않는다');
    ok(!/VITE_|import\.meta/.test(fn), '브라우저 env 를 참조한다');
    ok(fn.includes('ALLOWED_REDIRECT_URIS.has(redirectUri)'), 'redirect_uri 허용 목록 검사 없음');
    ok(fn.includes('https://dkdzlffptm-star.github.io/moaplan/'), '운영 리다이렉트 URI 없음');
    ok(fn.includes('bumpRate('), '레이트리밋 없음');
    // 클라이언트 소스에는 클라이언트 시크릿이 절대 없다(주석 설명은 허용, 값·env 참조는 금지).
    const lib = read('src/lib/kakaoLogin.ts');
    ok(!lib.includes('KAKAO_CLIENT_SECRET'), '클라이언트 코드가 시크릿 env 를 참조한다');
    ok(!/client_secret\s*[:=]/.test(lib), '클라이언트 코드가 client_secret 을 설정한다');
    return 'client_secret=서버 / redirect_uri 화이트리스트 / IP 레이트리밋 20회·분';
  });

  check('KAKAO-5 카카오 로그인 문구가 양 언어로 있다', () => {
    setLang('ko');
    const koFail = t('login.kakaoFail');
    const koRate = t('login.kakaoRateLimit');
    const koGuest = t('me.guestWarnBody');
    setLang('en');
    const enFail = t('login.kakaoFail');
    const enRate = t('login.kakaoRateLimit');
    const enGuest = t('me.guestWarnBody');
    setLang('ko');
    ok(HANGUL.test(koFail) && HANGUL.test(koRate), 'KO 문구 없음');
    ok(!HANGUL.test(enFail) && !HANGUL.test(enRate), 'EN 에 한글');
    /* v23.173 ② — 배너 본문은 경고 한 문장만 남기고, 카카오 새 계정 안내는 카드의 구분선 한 줄이 맡는다. */
    const ssG = read('src/components/SettingsScreen.tsx');
    ok(ssG.includes("{tr('또는 · Google은 지금 일정 그대로 이어져요', 'or · Google keeps your plans here')}") && ssG.includes("<span className=\"whitespace-nowrap\">{tr('카카오는 새 계정이에요', 'Kakao starts a new account')}</span>"), `KO 게스트 안내(카드): ${koGuest}`);
    ok(HANGUL.test(koGuest) && !HANGUL.test(enGuest), `KO/EN 배너 본문: ${koGuest} / ${enGuest}`);
    return '실패·레이트리밋·게스트 안내 KO/EN';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(
    'qa-results/v2334-unit.json',
    JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1),
  );
  console.log(`\n==== v23.34 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

function SW_CACHE_NAME() {
  return SW_CACHE_VERSION;
}

main();
