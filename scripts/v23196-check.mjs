/**
 * v23.205 화면 검증 (데모 빌드 · 390×844 · 360×800) — 모아플랜 디자인·UI 개편 63탄(토요 컨설팅 Q1·Q3·Q2).
 *   ① Q3 마이 백업 토스트 꼬리 — '· 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요' · 넘침 0 · 캡처
 *   ② Q3 05 자세히 보기 — 접힌 시트 높이 실측 · 펼침에 '이 파일에는 숙소 비밀번호·예약번호도…' 문장 · 넘침 0
 *   ③ Q2 홈 오프라인 띠 — setOffline(true) → home-offline-strip · setOffline(false) → 자동 재로드 토스트 + 띠 사라짐
 *   ④ Q1 Google 연결 복귀 충돌 — ?error=identity_already_exists → 충돌 토스트(7초) · 주소 정리 · 넘침 0 · 캡처
 *   ⑤ Q1 취소 — linkIntent + ?error=access_denied → 취소 토스트(연결 문구)
 *   ⑥ Q1 실패 — linkIntent + ?error=server_error → 실패 토스트
 *   ⑦ Q1 성공 — linkIntent + provider google 세션 → 'Google 계정과 연결 완료 — …' 토스트 · 표식 소거
 *   ⑧ Q1 표식만 있고 오류 없음(게스트 유지) → 조용히 표식만 지운다(Google 토스트 0)
 *   ⑨ 마이 버전 0.8.205 (v23.205) · ⑩ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23196
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23196');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
/** 토스트가 뜰 때까지 기다려 문구·배경색·넘침을 읽는다. */
async function readToast(p, timeout = 4000) {
  const sel = '[data-testid="toast"]';
  const found = await p.waitForSelector(sel, { timeout }).then(() => true).catch(() => false);
  if (!found) return null;
  await p.waitForTimeout(120);
  const info = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const span = el.querySelector('span');
    const r = el.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      spanText: (span?.innerText ?? '').trim(),
      bg: getComputedStyle(el).backgroundColor,
      color: getComputedStyle(el).color,
      w: Math.round(r.width),
      left: Math.round(r.left), right: Math.round(r.right),
      title: el.getAttribute('title'),
    };
  });
  return info;
}
const setLinkIntent = (p) => p.evaluate(() => sessionStorage.setItem('moaplan.linkIntent', JSON.stringify({ provider: 'google', at: Date.now() })));
const hasLinkIntent = (p) => p.evaluate(() => Boolean(sessionStorage.getItem('moaplan.linkIntent')));
const TOAST_ERR_BG = 'rgba(59, 31, 34, 0.95)';
const TOAST_OK_BG = 'rgba(18, 53, 36, 0.95)';
const TOAST_DEFAULT_BG = 'rgba(25, 31, 40, 0.95)';
const CONFLICT = '이미 다른 계정에 연결된 Google 계정이에요 — 이 일정은 이 기기에 그대로 남아 있어요. 그 Google 계정으로 로그인하거나, 백업 파일로 옮겨 주세요';
const CANCELLED = 'Google 연결을 취소했어요 — 지금 일정은 이 기기에 그대로 있어요';
const FAILED = 'Google 연결을 마치지 못했어요 — 잠시 후 다시 시도해 주세요';
const SUCCESS = 'Google 계정과 연결 완료 — 지금 일정 그대로 이어져요';
const BACKUP_SUFFIX = ' · 숙소 비번·예약번호가 들어 있으니 남에게 보내지 마세요';

try {
  for (const vp of [{ width: 390, height: 844 }, { width: 360, height: 800 }]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);

    if (vp.width === 390) {
      /* ① Q3 마이 백업 토스트 꼬리 */
      await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1300);
      const exp = p.getByTestId('me-backup-export').first();
      await exp.scrollIntoViewIfNeeded().catch(() => undefined);
      await exp.click().catch(() => undefined);
      /* v23.205 계약 갱신 — v23.203 인라인 띠 전환 이후 이 화면의 백업 성공 알림은 하단 토스트가 아니라
         백업·복원 카드 직상단 인라인 띠(me-backup-notice)다. 띠 문구에 '백업됨'과 '숙소 비번·예약번호' 경고가 들어가고 넘침 0. */
      await p.waitForSelector('[data-testid="me-backup-notice"]', { timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(250);
      await shot(p, '01-me-backup-toast-390');
      const T1 = await p.evaluate(() => {
        const n = document.querySelector('[data-testid="me-backup-notice"]');
        return n ? { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(n.getBoundingClientRect().height) } : null;
      });
      const vw1 = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
      record('① Q3 마이 백업 알림(인라인 띠) — 본문 + 경고(숙소 비번·예약번호) · 2줄 ≤52px · 넘침 0 · 390 캡처',
        Boolean(T1) && T1.text.includes('보관함') && T1.text.includes('백업됨') && T1.text.includes('숙소 비번·예약번호') && /남에게 보내지 마세요/.test(T1.text) && T1.h <= 52 && vw1.sw <= vw1.iw,
        JSON.stringify(T1));

      /* ② Q3 05 자세히 보기 — 접힌 높이 · 펼침 문장 */
      await p.waitForTimeout(600);
      /* 05 시트는 게스트 경고 배너를 펼친 뒤 '저장·백업 안내 다시 보기'로 연다. */
      const warnToggle = p.getByTestId('guest-warning-toggle').first();
      if (await warnToggle.count()) { await warnToggle.click().catch(() => undefined); await p.waitForTimeout(500); }
      const info = p.getByTestId('me-guest-save-info');
      if (await info.count()) { await info.first().scrollIntoViewIfNeeded().catch(() => undefined); await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
      const closed = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const sheet = document.querySelector('[data-testid="guest-save-sheet"]');
        const more = document.querySelector('[data-testid="guest-sheet-more"]');
        const keep = document.querySelector('[data-testid="guest-save-keep"]');
        return {
          open: Boolean(sheet),
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
          detailsOpen: more ? more.hasAttribute('open') : null,
          keepVisible: keep ? (typeof keep.checkVisibility === 'function' ? keep.checkVisibility() : keep.getClientRects().length > 0) : null,
        };
      });
      await shot(p, '02-guest-save-sheet-closed-390');
      const more = p.locator('[data-testid="guest-sheet-more"] summary').first();
      if (await more.count()) { await more.click().catch(() => undefined); await p.waitForTimeout(500); }
      const opened = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const keep = document.querySelector('[data-testid="guest-save-keep"]');
        const pEl = keep?.querySelector('p:last-of-type');
        const text = (pEl?.innerText ?? '').replace(/\s+/g, ' ').trim();
        return {
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
          text,
          hasSentence: text.includes('이 파일에는 숙소 비밀번호·예약번호도 들어 있으니 다른 사람에게 보내지 마세요.'),
          sw: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '03-guest-save-details-390');
      record('② Q3 05 시트 — 접힘 상태 문장 숨김(높이 유지) · 자세히 보기 펼침에 민감정보 경고 문장 · 넘침 0 · 390 캡처',
        closed.open === true && closed.detailsOpen === false && closed.keepVisible === false && typeof closed.h === 'number' &&
          opened.hasSentence === true && opened.sw <= 390,
        JSON.stringify({ closed, opened: { ...opened, text: opened.text.slice(0, 120) } }));
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);

      /* ⑨ 마이 버전 */
      await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
      await p.waitForTimeout(300);
      let bodyText = await p.evaluate(() => document.body.innerText);
      if (!bodyText.includes(LABEL)) {
        const adv = p.getByTestId('me-advanced-toggle').first();
        if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
      }
      await shot(p, '04-me-version-390');
      record(`⑨ 마이 버전 — ${LABEL} 노출`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);

      /* 홈으로 */
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1000);
    }

    /* ③ Q2 오프라인 띠 + 자동 복구 */
    const online0 = await p.evaluate(() => document.querySelectorAll('[data-testid="home-offline-strip"]').length);
    await ctx.setOffline(true).catch(() => undefined);
    await p.waitForTimeout(700);
    const off = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-offline-strip"]');
      const r = el?.getBoundingClientRect();
      return { n: el ? 1 : 0, text: el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null, h: r ? Math.round(r.height) : null, sw: document.documentElement.scrollWidth };
    });
    await shot(p, `05-home-offline-strip-${vp.width}`);
    await ctx.setOffline(false).catch(() => undefined);
    const T2 = await readToast(p, 5000);
    await shot(p, `06-home-back-online-${vp.width}`);
    await p.waitForTimeout(3600);
    const online1 = await p.evaluate(() => ({
      n: document.querySelectorAll('[data-testid="home-offline-strip"]').length,
      sw: document.documentElement.scrollWidth,
    }));
    record(`③ Q2 홈 오프라인 띠 ${vp.width} — offline 띠('오프라인 · 저장된 사본만 볼 수 있어요') · online 자동 재로드 성공 토스트 · 띠 소거 · 넘침 0`,
      online0 === 0 && off.n === 1 && off.text === '오프라인 · 저장된 사본만 볼 수 있어요' && (off.h ?? 0) >= 28 && off.sw <= vp.width &&
        Boolean(T2) && T2.text === '인터넷이 연결돼 최신으로 다시 불러왔어요' && T2.bg === TOAST_OK_BG && online1.n === 0 && online1.sw <= vp.width,
      JSON.stringify({ offline: off, toast: T2, online1 }));

    /* ④ Q1 충돌 복귀 */
    await p.goto(`${BASE}/?error=identity_already_exists&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`, { waitUntil: 'networkidle' }).catch(() => undefined);
    const T3 = await readToast(p, 5000);
    const url3 = await p.evaluate(() => window.location.href);
    const vw3 = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    await shot(p, `07-q1-conflict-toast-${vp.width}`);
    record(`④ Q1 충돌 복귀 ${vp.width} — '?error=identity_already_exists' → 충돌 토스트(error 7초 문구) · 주소 error 파라미터 정리 · 넘침 0 · 캡처`,
      Boolean(T3) && T3.text === CONFLICT && T3.bg === TOAST_ERR_BG && !/error=/.test(url3) && vw3.sw <= vw3.iw && !(await hasLinkIntent(p)),
      JSON.stringify({ toast: T3?.text, bg: T3?.bg, url: url3, vw3 }));

    /* ⑧ 표식만 있고 오류 없음(게스트 유지) → 조용히 표식만 지운다 */
    await p.waitForTimeout(200);
    await p.evaluate(() => document.querySelector('[data-testid="toast"]')?.remove()).catch(() => undefined);
    await setLinkIntent(p);
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    const quiet = await p.evaluate(() => document.querySelector('[data-testid="toast"]')?.innerText ?? null);
    record(`⑧ Q1 표식만 있고 오류 없음(게스트 유지) ${vp.width} — Google 토스트 0 · 표식 소거`,
      quiet === null && !(await hasLinkIntent(p)), JSON.stringify({ toast: quiet, intent: await hasLinkIntent(p) }));

    /* ⑤ Q1 취소 복귀 */
    await setLinkIntent(p);
    await p.goto(`${BASE}/?error=access_denied&error_code=access_denied&error_description=User+denied+access`, { waitUntil: 'networkidle' }).catch(() => undefined);
    const T4 = await readToast(p, 5000);
    await shot(p, `08-q1-cancelled-toast-${vp.width}`);
    record(`⑤ Q1 취소 복귀 ${vp.width} — linkIntent + '?error=access_denied' → 취소 토스트(일정 유지 문구) · 주소 정리 · 표식 소거`,
      Boolean(T4) && T4.text === CANCELLED && !/error=/.test(await p.evaluate(() => window.location.href)) && !(await hasLinkIntent(p)),
      JSON.stringify(T4));

    /* ⑥ Q1 실패 복귀 */
    await p.waitForTimeout(300);
    await setLinkIntent(p);
    await p.goto(`${BASE}/?error=server_error&error_code=unexpected_failure&error_description=Something+went+wrong`, { waitUntil: 'networkidle' }).catch(() => undefined);
    const T5 = await readToast(p, 5000);
    await shot(p, `09-q1-failed-toast-${vp.width}`);
    record(`⑥ Q1 실패 복귀 ${vp.width} — linkIntent + '?error=server_error' → 실패 토스트(error) · 주소 정리`,
      Boolean(T5) && T5.text === FAILED && T5.bg === TOAST_ERR_BG && !(await hasLinkIntent(p)),
      JSON.stringify(T5));

    /* ⑦ Q1 성공 복귀 — 데모 세션 provider 를 google 로 바꿔 fixture */
    await p.waitForTimeout(300);
    await p.evaluate(() => {
      const s = { provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: 'seongwoo' };
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify(s));
      if (localStorage.getItem('moaplan.demo.profile.v1') === null) localStorage.setItem('moaplan.demo.profile.v1', JSON.stringify({ name: '박성우', handle: 'seongwoo' }));
    });
    await setLinkIntent(p);
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    const T6 = await readToast(p, 5000);
    await shot(p, `10-q1-success-toast-${vp.width}`);
    record(`⑦ Q1 성공 복귀 ${vp.width} — linkIntent + provider google → 연결 완료 토스트(success 4초) · 표식 소거`,
      Boolean(T6) && T6.text === SUCCESS && T6.bg === TOAST_OK_BG && !(await hasLinkIntent(p)),
      JSON.stringify(T6));

    await ctx.close();
  }
  record('⑩ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.205 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length > 0) process.exit(1);
