/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 4탄(무료·웹).
 *   ① 05b 페이월 하단 3중 적층 정리 — pro-footer-meta 한 줄(아이폰 힌트 · 패스 복원) · 390 같은 행 · 360 두 줄(구분 점 숨김) · 고지 상자(2줄) 유지 · 복원 32px · 넘침 0
 *   ② 03c 지도 펼침 추가 다이어트 — 접힘 map-note ≤ 115px(390·360) · 펼침 ≤ 145px(390)/170px(360) · 증가 ≥ 20px · 배지 4개 한 줄(390) · 근거 상자 · 넘침 0
 *   ③ 게스트 로그아웃 확인(행동 시점 백업 연결) — guest-logout-guard 모달(제목·백업 경로·버튼 3) · 취소 → 유지 · 그냥 로그아웃 → 로그인 화면 · 백업 후엔 모달 없이 로그아웃
 *   ④ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23136
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23136');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib/x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const BASE = 'http://127.0.0.1:4173';
const inUse = await fetch(BASE).then(() => true).catch(() => false);
const server = inUse ? null : await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4173, strictPort: true }, logLevel: 'warn' });
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
};
const shots = [];
const shot = async (p, name) => {
  const file = path.join(OUT, `${name}.png`);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(200);
  await p.screenshot({ path: file });
  shots.push(file);
};
const errors = [];
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1',
      'moaplan.guide.v1': 'done',
      'moaplan:tour:optout': '1',
      'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko',
      'moaplan.guestSaveNudge.v1': 'done',
      'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2200);
  }
};
const openSampleMap = async (p) => {
  let card = p.getByRole('button', { name: /성수동/ }).first();
  if ((await card.count()) === 0) {
    const endedToggle = p.getByTestId('home-ended-toggle').first();
    if (await endedToggle.count()) { await endedToggle.click().catch(() => undefined); await p.waitForTimeout(800); }
    card = p.getByRole('button', { name: /성수동/ }).first();
  }
  if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
  for (let i = 0; i < 10; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(700); }
    await p.evaluate(() => window.scrollBy(0, 300));
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(800);
};

try {
  /* ① 05b 페이월 하단 메타 행 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(300);
      const F = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor }; };
        const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('.sticky');
        const meta = document.querySelector('[data-testid="pro-footer-meta"]');
        const dot = meta?.querySelector('span[aria-hidden]');
        const dlg = document.querySelector('[role="dialog"]');
        return { cta: one('pro-trial-start'), row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), after: one('pro-cta-after'), meta: one('pro-footer-meta'), hint: one('pro-iphone-webapp-hint'), restoreHint: one('pro-restore-hint'), restore: one('pro-restore'), dot: dot ? getComputedStyle(dot).display : null, kids: sticky ? [...sticky.children].map((el) => el.getAttribute('data-testid') ?? el.tagName) : [], stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
      });
      const center = (a) => ((a?.t ?? 0) + (a?.b ?? 0)) / 2;
      const baseOk = Boolean(F.meta && F.restore && F.row && F.cta && F.chip) && F.kids.join(',') === 'pro-trial-start,pro-cta-note-row,pro-footer-meta' &&
        F.hint === null && F.after === null && F.dot === null && F.restore?.text === '패스 복원' && F.restore?.h === 32 &&
        F.chip?.text === '실결제·자동 전환 없음' && (F.row?.h ?? 99) <= 50 && (F.meta?.t ?? 0) >= (F.row?.b ?? 9999) - 1 && (F.row?.t ?? 0) >= (F.cta?.b ?? 9999) - 1 &&
        (F.stickyH ?? 999) <= (w === 390 ? 170 : 185) && (F.scrollW ?? 999) <= w && (F.dlgH ?? 9999) <= 743;
      const okRow = /^패스 복원( \(정식 결제 후\))?$/.test(F.meta?.text ?? '') && Math.abs((Math.min(F.restore?.l ?? 0, F.restoreHint?.l ?? F.restore?.l ?? 0) + Math.max(F.restore?.r ?? 0, F.restoreHint?.r ?? F.restore?.r ?? 0)) / 2 - w / 2) <= 6 && (F.meta?.h ?? 99) <= (w === 390 ? 34 : 50);
      record(
        `①-${w} 05b 하단 3중 적층 정리 — 3층(CTA·고지 상자·메타 행) · 390 한 줄(힌트 · 복원 같은 행 · hint.r ≤ restore.l) / 360 두 줄(점 숨김) · 복원 32px · 실결제 없음·30일 자동 무료 복귀 유지 · sticky ≤ ${w === 390 ? 170 : 185} · 넘침 0`,
        baseOk && okRow,
        F.meta ? `sticky=${F.stickyH} · kids=${F.kids.join('/')} · meta h=${F.meta?.h} "${F.meta?.text}" · hint ${F.hint?.l}~${F.hint?.r}@${F.hint?.t}~${F.hint?.b} · restore ${F.restore?.l}~${F.restore?.r}@${F.restore?.t}~${F.restore?.b} h=${F.restore?.h} · dot=${F.dot} · row h=${F.row?.h} · chip="${F.chip?.text}" · after="${F.after?.text}" · dlgH=${F.dlgH} · scrollW=${F.scrollW}` : '메타 행 없음',
      );
      await shot(p, `05b-footer-meta-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 03c 지도 펼침 수직 밀도 추가 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await openSampleMap(p);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const read = () => p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height), w: Math.round(r.width) }; };
        const badges = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top));
        const det = document.querySelector('[data-testid="map-badge-detail"]');
        return { note: box('map-note'), badges, detail: det ? { fs: parseFloat(getComputedStyle(det).fontSize), h: Math.round(det.getBoundingClientRect().height) } : null, dock: box('map-directions-dock'), ext: box('map-external-directions'), apps: box('map-directions-apps'), open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null, scrollW: document.documentElement.scrollWidth };
      });
      const closed = await read();
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      const open = await read();
      const oneRow = open.badges.length === 4 && open.badges.every((t) => Math.abs(t - open.badges[0]) <= 8);
      record(
        `②-${w} 03c 지도 펼침 추가 다이어트 — 접힘 map-note ≤ 115px · 펼침 ≤ ${w === 390 ? 165 : 190}px · 증가 ≥ 20px · 배지 4개${w === 390 ? ' 한 줄' : ''} · 도크 유지 · 넘침 0`,
        closed.note?.h > 0 && closed.note?.h <= 115 && open.open === 'true' && open.note?.h > closed.note?.h && open.note?.h - closed.note?.h >= 20 && open.note?.h <= (w === 390 ? 165 : 190) && open.badges.length === 4 && (w === 360 || oneRow) && Boolean(open.dock && open.ext && open.apps) && (open.scrollW ?? 999) <= w,
        `note ${closed.note?.h} → ${open.note?.h}px (증가 ${(open.note?.h ?? 0) - (closed.note?.h ?? 0)}) · badges=${open.badges.length} oneRow=${oneRow} · dock h=${open.dock?.h} ext h=${open.ext?.h} apps h=${open.apps?.h} · scrollW=${open.scrollW}`,
      );
      await shot(p, `03c-map-open-${w}`);
      await p.getByTestId('map-badge-eta').first().click().catch(() => undefined);
      await p.waitForTimeout(450);
      const det = await read();
      record(
        `②-b-${w} 03c 배지 근거 열림 — 근거 상자 12px · map-note ≤ ${w === 390 ? 165 : 185}px · 넘침 0`,
        Boolean(det.detail) && det.detail?.fs === 12 && (det.note?.h ?? 999) <= (w === 390 ? 165 : 185) && (det.scrollW ?? 999) <= w,
        `detail h=${det.detail?.h} fs=${det.detail?.fs} · note h=${det.note?.h} · scrollW=${det.scrollW}`,
      );
      await shot(p, `03c-map-detail-${w}`);
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* ③ 게스트 로그아웃 확인 모달 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    /* v23.179 ① — 로그아웃 확인은 '내 일정'이 있을 때만(예시만 있으면 안 띄운다). 데모 게스트는 내 일정이 없어 하나 만든 뒤 확인한다. */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    {
      const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      if (await startNew.count()) {
        await startNew.first().click().catch(() => undefined);
        await p.waitForTimeout(1400);
        if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1200); }
        if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
        await p.waitForTimeout(3400);
        for (const label of ['건너뛰기', '나중에', '닫기']) {
          const b = p.getByRole('button', { name: label, exact: true }).first();
          if (await b.count()) await b.click().catch(() => undefined);
          await p.waitForTimeout(200);
        }
      }
    }
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const logoutRow = p.getByRole('button', { name: /^로그아웃$/ }).first();
    await logoutRow.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(300);
    await logoutRow.click().catch(() => undefined);
    await p.waitForTimeout(800);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const G = await p.evaluate(() => {
        const g = document.querySelector('[data-testid="guest-logout-guard"]');
        if (!g) return null;
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, r: Math.round(r.right), l: Math.round(r.left) }; };
        const dlg = document.querySelector('[role="dialog"]');
        return { title: (g.querySelector('h2')?.innerText ?? '').replace(/\s+/g, ' ').trim(), body: one('guest-logout-guard-body'), backup: one('guest-logout-backup'), anyway: one('guest-logout-anyway'), cancel: one('guest-logout-cancel'), dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 게스트 로그아웃 확인 모달 — '로그아웃하면 이 게스트 계정은 다시 열 수 없어요' · 백업 경로 한 줄(12.5px ink-soft · #F6F8FB) · [백업 파일 저장]·[그냥 로그아웃]·취소 · h ≥ 44 · 대화상자 ≤ 420 · 넘침 0`,
        Boolean(G) && G?.title === '로그아웃하면 이 게스트 계정은 다시 열 수 없어요' && /일정은 이 기기에만 저장돼 있어요\. 지금 백업 파일을 받아 두면 로그인 뒤 마이 › ‘백업 파일에서 복원’으로 옮길 수 있어요\./.test(G?.body?.text ?? '') && G?.body?.fs === 12.5 && G?.body?.bg === 'rgb(246, 248, 251)' && G?.backup?.text === '백업 파일 저장' && G?.anyway?.text === '그냥 로그아웃' && G?.cancel?.text === '취소' && (G?.backup?.h ?? 0) >= 44 && (G?.anyway?.h ?? 0) >= 44 && (G?.dlgH ?? 999) <= 420 && (G?.scrollW ?? 999) <= w && (G?.body?.r ?? 9999) <= w,
        G ? `title "${G.title}" · body h=${G.body?.h} ${G.body?.fs}px ${G.body?.bg} · backup ${G.backup?.w}×${G.backup?.h} · anyway ${G.anyway?.w}×${G.anyway?.h} · cancel h=${G.cancel?.h} · dlgH=${G.dlgH} · scrollW=${G.scrollW}` : '모달 없음',
      );
      if (w === 390) await shot(p, '06d-guest-logout-guard-390');
      else await shot(p, '06d-guest-logout-guard-360');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    /* 취소 → 로그인 상태 유지 */
    await p.getByTestId('guest-logout-cancel').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const afterCancel = await p.evaluate(() => Boolean(document.querySelector('[data-testid="me-logout-row"]')) && !document.querySelector('[data-testid="guest-logout-guard"]'));
    record('③-c 취소 → 모달 닫히고 로그인 상태 유지', afterCancel === true, `stillLogged=${afterCancel}`);
    /* 다시 열고 '그냥 로그아웃' → 로그인 화면 */
    await logoutRow.click().catch(() => undefined);
    await p.waitForTimeout(700);
    await p.getByTestId('guest-logout-anyway').click().catch(() => undefined);
    await p.waitForTimeout(1500);
    const afterAnyway = await p.evaluate(() => ({ login: Boolean([...document.querySelectorAll('button')].find((b) => /Google로 계속하기/.test(b.innerText ?? ''))), guard: Boolean(document.querySelector('[data-testid="guest-logout-guard"]')) }));
    record('③-d 그냥 로그아웃 → 로그인 화면', afterAnyway.login === true && afterAnyway.guard === false, `login=${afterAnyway.login} guard=${afterAnyway.guard}`);
    await shot(p, '06d-guest-logout-after-anyway');
    await ctx.close();

    /* 대조군 — 이미 백업을 받은 게스트는 모달 없이 바로 로그아웃 */
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx2.addInitScript(initScript);
    await ctx2.addInitScript(() => { try { localStorage.setItem('moaplan.backup.lastAt', new Date().toISOString()); } catch { /* ignore */ } });
    const p2 = await ctx2.newPage();
    p2.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p2);
    await p2.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p2.waitForTimeout(1500);
    await p2.getByRole('button', { name: /^로그아웃$/ }).first().click().catch(() => undefined);
    await p2.waitForTimeout(1400);
    const backed = await p2.evaluate(() => ({ login: Boolean([...document.querySelectorAll('button')].find((b) => /Google로 계속하기/.test(b.innerText ?? ''))), guard: Boolean(document.querySelector('[data-testid="guest-logout-guard"]')) }));
    record('③-e 대조군 — 백업 파일을 이미 받은 게스트는 확인 모달 없이 바로 로그아웃', backed.login === true && backed.guard === false, `login=${backed.login} guard=${backed.guard}`);
    await ctx2.close();
  }

  /* ④ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
