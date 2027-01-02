/**
 * v23.205 라이브 검사 (모아플랜 디자인·UI 개편 70탄 — 무료·웹 · 목표 9.5).
 *   v23.205 71탄 신규 — ① 06a 인라인 백업 알림 띠 3줄(72px) → 2줄(≤52px) 압축(12px/17px · py-1.5 · 요약/경고 두 줄)
 *      인라인 알림 띠(me-backup-notice · role=status · data-placement=inline · × 닫기 · 5.2초 자동 숨김) —
 *      헤더/경고 배너/제목 줄/'보관/지우기' 요약/프로필/카드/버튼 겹침 0 · 390 [Google로 로그인 1탭] 노출 여유.
 *      ② '숙소 비번·예약번호' 복합어 한 덩어리(nbsp + U+2060) · 수+단위 nbsp · '·' 행두 0.
 *      ③ 360px 라이브 준비물 실제 스크롤(scrollY 40) — 완료 줄 헤더 경계 여유 ≥4px(mt-1.5).
 *   기존 v23.201~v23.200 — 준비물 탭 상단 잘림 해소 · 17 알약 행말 '·' 0 · 360px 06a 접힘/펼침 · 하단 토스트 '·' 행두 0 · 06a 배지 · 구글 구분선 · 구로몬 '명소' · 보관함 보드 알약 1개 · 끝 스크롤 여유 · 복귀 컷.
 *   ① 번들·SW 버전(Vercel · Pages) — 0.8.205 / v23.205 / moaplan-v23.205
 *   ②~⑦ · ⑩ · ⑪ · ⑬ 기존 화면 회귀 전부 유지
 *   ⑧ pageerror 0 · ⑨ 게스트 정리 delete_my_account 204
 *
 *   npm run v23203-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23204-live');
const SRC = path.join(OUT, 'raw');
mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true });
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
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const PAGES = 'https://dkdzlffptm-star.github.io/moaplan/';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const results = [];
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const shots = [];
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  await p.screenshot({ path: path.join(SRC, `${name}.png`) });
  shots.push(name);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
let token = null;
let cleanup = 'skip';
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const readTitle = () => {
  const h1 = document.querySelector('header h1');
  if (!h1) return null;
  return { text: h1.innerText, cw: h1.clientWidth, sw: h1.scrollWidth, h: Math.round(h1.getBoundingClientRect().height), ws: getComputedStyle(h1).textWrap };
};

/* v23.205 라이브 2부 — 1부가 저장한 게스트 세션(storageState·token·PLAN_URL)으로 ⑫·⑬ 만 이어 달린다. */
const STATE = JSON.parse(readFileSync(path.join(OUT, 'state.json'), 'utf8'));
const PLAN_URL = STATE.planUrl;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true, storageState: STATE.storage });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  token = STATE.token;
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  /* ⑫ v23.205 토요 컨설팅 Q1·Q3·Q2 라이브 검증 (게스트 세션 유지 중) */
  try {
    const toastNow = async (ms = 8000) => {
      const ok = await p.waitForSelector('[data-testid="toast"]', { timeout: ms }).then(() => true).catch(() => false);
      if (!ok) return null;
      await p.waitForTimeout(120);
      return p.evaluate(() => {
        const el = document.querySelector('[data-testid="toast"]');
        if (!el) return null;
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: getComputedStyle(el).backgroundColor };
      });
    };
    const TOAST_ERR = 'rgba(59, 31, 34, 0.95)';
    const TOAST_OK = 'rgba(18, 53, 36, 0.95)';
    const CONFLICT = '이미 다른 계정에 연결된 Google 계정이에요 — 이 일정은 이 기기에 그대로 남아 있어요. 그 Google 계정으로 로그인하거나, 백업 파일로 옮겨 주세요';
    const CANCELLED = 'Google 연결을 취소했어요 — 지금 일정은 이 기기에 그대로 있어요';
    const FAILED = 'Google 연결을 마치지 못했어요 — 잠시 후 다시 시도해 주세요';
    const BACKUP_SUFFIX = '숙소 비번·예약번호 포함 — 남에게 보내지 마세요';
    const setIntent = () => p.evaluate(() => sessionStorage.setItem('moaplan.linkIntent', JSON.stringify({ provider: 'google', at: Date.now() })));
    const hasIntent = () => p.evaluate(() => Boolean(sessionStorage.getItem('moaplan.linkIntent')));

    /* Q1-① 충돌 복귀 */
    await p.goto(`${BASE}/?error=identity_already_exists&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const T1 = await toastNow(9000);
    await shot(p, '18-q1-conflict-live');
    const U1 = await p.evaluate(() => ({ href: window.location.href, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    rec(`⑫-1 Q1 충돌 복귀(라이브 · ?error=identity_already_exists) — 충돌 토스트(error 7초 문구) · 주소 정리 · 넘침 0 · 캡처`,
      Boolean(T1) && T1.text === CONFLICT && T1.bg === TOAST_ERR && !/error=/.test(U1.href) && U1.sw <= U1.iw && !(await hasIntent()),
      JSON.stringify({ toast: T1, url: U1.href }));

    /* Q1-② 취소 복귀 (linkIntent 표식) */
    await p.waitForTimeout(300);
    await setIntent();
    await p.goto(`${BASE}/?error=access_denied&error_code=access_denied&error_description=User+denied+access`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const T2 = await toastNow(9000);
    await shot(p, '19-q1-cancelled-live');
    rec(`⑫-2 Q1 취소 복귀(라이브 · 표식 + ?error=access_denied) — '${CANCELLED}' · 주소 정리 · 표식 소거`,
      Boolean(T2) && T2.text === CANCELLED && !(await hasIntent()) && !/error=/.test(await p.evaluate(() => window.location.href)),
      JSON.stringify(T2));

    /* Q1-③ 실패 복귀 */
    await p.waitForTimeout(300);
    await setIntent();
    await p.goto(`${BASE}/?error=server_error&error_code=unexpected_failure&error_description=Something+went+wrong`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    const T3 = await toastNow(9000);
    await shot(p, '20-q1-failed-live');
    rec(`⑫-3 Q1 실패 복귀(라이브 · 표식 + ?error=server_error) — 실패 토스트(error) · 주소 정리 · 표식 소거`,
      Boolean(T3) && T3.text === FAILED && T3.bg === TOAST_ERR && !(await hasIntent()),
      JSON.stringify(T3));

    /* Q3 마이 백업 토스트 꼬리 */
    await p.waitForTimeout(400);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('me-backup-export').count()) break; await p.waitForTimeout(500); }
    const exp = p.getByTestId('me-backup-export').first();
    await exp.scrollIntoViewIfNeeded().catch(() => undefined);
    await exp.click().catch(() => undefined);
    /* v23.205 ① — 백업 성공 알림은 토스트가 아니라 인라인 알림 띠(me-backup-notice)다. */
    await p.waitForSelector('[data-testid="me-backup-notice"]', { timeout: 8000 }).catch(() => undefined);
    await p.waitForTimeout(150);
    const T4 = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      const t = document.querySelector('[data-testid="toast"]');
      return n ? { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), placement: n.getAttribute('data-placement'), role: n.getAttribute('role'), toast: Boolean(t), bg: getComputedStyle(n).borderColor } : null;
    });
    await shot(p, '21-q3-backup-notice-live');
    const U4 = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    rec(`⑫-4 Q3 마이 백업 알림 꼬리(라이브 · v23.205 인라인 띠) — '${T4?.text ?? ''}' · placement ${T4?.placement ?? 'none'} · role ${T4?.role ?? '-'} · 토스트 ${T4?.toast ? 1 : 0} · 넘침 ${U4.sw}`,
      Boolean(T4) && T4.placement === 'inline' && T4.role === 'status' && T4.toast === false && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 \d+개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요/.test(T4.text) && !/\.\s*·/.test(T4.text) && T4.text.startsWith(BACKUP_SUFFIX) === false && new RegExp(BACKUP_SUFFIX + ' · \\d\\d:\\d\\d:\\d\\d$').test(T4.text) && U4.sw <= U4.iw,
      JSON.stringify(T4));

    /* Q2-① 홈 로드 실패(abort) → 오류 카드 + 다시 불러오기 → 복귀 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.route('**/rest/v1/plans*', (r) => r.abort()).catch(() => undefined);
    await p.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    let errState = { error: 0, retry: 0, empty: 0, title: '', body: '' };
    for (let i = 0; i < 30; i += 1) {
      await p.waitForTimeout(500);
      errState = await p.evaluate(() => {
        const b = (id) => document.querySelector(`[data-testid="${id}"]`);
        const card = b('home-load-error');
        return {
          error: card ? 1 : 0, retry: b('home-load-retry') ? 1 : 0, empty: b('home-empty') ? 1 : 0,
          title: (card?.querySelector('p')?.innerText ?? '').trim(),
          body: (card?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          sw: document.documentElement.scrollWidth,
        };
      });
      if (errState.error) break;
    }
    await shot(p, '22-home-load-error-live');
    rec(`⑫-5 Q2 홈 로드 실패(라이브 · plans abort) — home-load-error 카드 · '${errState.title}' · [다시 불러오기] · home-empty 0 · 넘침 0 · 캡처`,
      errState.error === 1 && errState.retry === 1 && errState.empty === 0 && errState.title === '일정을 불러오지 못했어요' &&
        errState.body.includes('일정이 지워진 게 아니에요') && errState.body.includes('다시 불러오기') && (errState.sw ?? 9999) <= 390,
      JSON.stringify(errState));

    await p.unroute('**/rest/v1/plans*').catch(() => undefined);
    await p.getByTestId('home-load-retry').click().catch(() => undefined);
    let recovered = { error: 1, cards: 0, empty: 0 };
    for (let i = 0; i < 40; i += 1) {
      await p.waitForTimeout(500);
      recovered = await p.evaluate(() => ({
        error: document.querySelectorAll('[data-testid="home-load-error"]').length,
        cards: document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]').length,
        empty: document.querySelectorAll('[data-testid="home-empty"]').length,
      }));
      if (recovered.error === 0 && (recovered.cards > 0 || recovered.empty > 0)) break;
    }
    await shot(p, '23-home-load-retry-recovered-live');
    rec(`⑫-6 Q2 다시 불러오기 복귀(라이브) — 오류 카드 소거(${recovered.error}) · 카드 ${recovered.cards} · 빈 화면 ${recovered.empty} · 캡처`,
      recovered.error === 0 && (recovered.cards > 0 || recovered.empty > 0), JSON.stringify(recovered));

    /* Q2-② 오프라인 띠 + 온라인 자동 복구 (라이브) */
    await p.waitForTimeout(1500);
    await ctx.setOffline(true).catch(() => undefined);
    await p.waitForTimeout(900);
    const off = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="home-offline-strip"]');
      return { n: el ? 1 : 0, text: el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null };
    });
    await shot(p, '24-home-offline-strip-live');
    await ctx.setOffline(false).catch(() => undefined);
    const T5 = await toastNow(9000);
    await shot(p, '25-home-back-online-live');
    await p.waitForTimeout(3600);
    const after = await p.evaluate(() => document.querySelectorAll('[data-testid="home-offline-strip"]').length);
    rec(`⑫-7 Q2 오프라인 띠·자동 복구(라이브) — offline '${off.text}' · online 복귀 토스트(success) · 띠 소거(${after})`,
      off.n === 1 && off.text === '오프라인 · 저장된 사본만 볼 수 있어요' && Boolean(T5) && T5.text === '인터넷이 연결돼 최신으로 다시 불러왔어요' && T5.bg === TOAST_OK && after === 0,
      JSON.stringify({ off, toast: T5, after }));
  } catch (e) {
    rec('⑫ v23.205 라이브 검사', false, String(e).slice(0, 200));
  }


  writeFileSync(path.join(OUT, 'state2.json'), JSON.stringify({ at: new Date().toISOString(), token, planUrl: PLAN_URL, storage: await ctx.storageState() }));
  rec('⑧ pageerror 0 (2부-1)', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
  await ctx.close();
} catch (error) {
  rec('실행 오류 (2부-1)', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'shots-b1.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, raw: SRC, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.205 라이브 2부-1(⑫) ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
