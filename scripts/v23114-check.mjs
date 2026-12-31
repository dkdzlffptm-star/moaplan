/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.113 3자 평가 후보 5건(무료·웹 범위)의 실제 화면.
 *   ① 01-plan-empty 하단 링크 5종 시각 위계(v23.126 ① → v23.183 ④) — 보조 3 흰 바탕·회색 테두리 알약 · 구분점(empty-quick-divider) · 협업 2 브랜드 틴트 알약 · 한 줄 · 넘침 0
 *   ② 00-home-360 게스트 안내문 1줄 압축(v23.126 ②) — '예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내' · h ≤ 22(한 줄) · title/aria 전체 문장 · 넘침 0
 *   ③ 03-map-basic '구글맵 대체' 탭 비활성 시각(v23.126 ③) — 대체 탭 ink-faint·opacity 0.8·회색 테두리 · '대체' 회색 알약 · 기본 지도 활성
 *   ④ 05-paywall-boundary '패스에서 열려요' 설명문 1줄 축약(v23.126 ④) — 390·360 모두 1줄 · fs 12 · 3,900원 1곳 · 넘침 0
 *   ⑤ 06b-guest-restore-prompt 텍스트 다이어트(v23.126 ⑤) — 축약 본문·확인·노트 문구 · 시트 높이 감소 · 넘침 0
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23114
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23114');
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

try {
  /* ① 01-plan-empty 하단 링크 5종 시각 위계 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    const newBtn = p.getByTestId('home-new-plan').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1400);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) {
        await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
        await p.waitForTimeout(1200);
      } else if (await p.getByTestId('newplan-manual').count()) {
        await p.getByTestId('newplan-manual').click().catch(() => undefined);
        await p.waitForTimeout(1000);
      }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3600);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(400);
      }
    }
    await p.waitForTimeout(800);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const C = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), radius: parseFloat(cs.borderTopLeftRadius), shadow: cs.boxShadow };
        };
        return {
          quick: one('empty-quick-fill'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'),
          invite: one('empty-invite-chip'), poll: one('empty-poll-chip'), div: one('empty-quick-divider'), chips: one('empty-collab-chips'),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const five = [C.memo, C.map, C.course, C.invite, C.poll].filter(Boolean);
      const sameRow = five.length === 5 && five.every((b) => Math.abs(b.t - C.memo.t) <= 2);
      record(
        `①-${w} 01-plan-empty 하단 링크 5종 — 보조 3(흰 바탕·회색 테두리 알약) ↔ 구분점(${C.div?.w}×${C.div?.h}) ↔ 협업 2(브랜드 틴트 알약 bg=${C.invite?.bg} · radius ${C.invite?.radius} · ring) · 한 줄 · 넘침 0`,
        Boolean(C.quick && C.div && C.invite && C.poll) && five.length === 5 && sameRow &&
          C.memo?.text === '메모' && C.map?.text === '지도 선택' && /공개 코스/.test(C.course?.text ?? '') && /일행 초대/.test(C.invite?.text ?? '') && /장소 투표/.test(C.poll?.text ?? '') &&
          C.memo?.bg === 'rgb(255, 255, 255)' && C.map?.bg === 'rgb(255, 255, 255)' && C.course?.bg === 'rgb(255, 255, 255)' &&
          C.invite?.bg === C.poll?.bg && C.invite?.bg !== 'rgba(0, 0, 0, 0)' && C.invite?.radius === 9999 && /rgb/.test(C.invite?.shadow ?? '') &&
          (C.div?.h ?? 0) >= 8 && (C.div?.w ?? 0) >= 1 && (C.div?.r ?? 0) <= (C.invite?.l ?? 0) &&
          five.every((b) => b.h >= 30 && b.h <= 36 && b.fs === 12 && b.r <= w) && (C.poll?.r ?? 999) <= w && (C.scrollW ?? 999) <= w,
        C.memo ? `5칩 top=${five.map((b) => b.t).join('/')} · w=${five.map((b) => b.w).join('/')} · memo bg=${C.memo.bg} · invite bg=${C.invite?.bg} r=${C.invite?.radius} ring=${(C.invite?.shadow ?? '').slice(0, 28)} · divider ${C.div?.w}×${C.div?.h}@${C.div?.l}~${C.div?.r} · poll right=${C.poll?.r} · scrollW=${C.scrollW}` : '빈 일정 칩 없음',
      );
      if (w === 360) await shot(p, '01-plan-empty-quick-hierarchy-360');
    }
    await ctx.close();
  }

  /* ② 00-home-360 게스트 안내문 1줄 압축 — 데모 빌드는 guestLive=false 라 이 한 줄이 렌더되지 않는다(dataMode==='demo').
     실화면 실측은 라이브 검사 v23114-live-shots ⑦-0·⑮-2(360px nudge 높이·한 줄)가 맡는다. */

  /* ③ 03-map-basic '구글맵 대체' 탭 비활성 시각 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(1200);
    const T = await p.evaluate(() => {
      const g = document.querySelector('[data-testid="map-provider-google"]');
      const tag = document.querySelector('[data-testid="map-provider-fallback-tag"]');
      const basic = document.querySelector('[data-testid="map-provider-basic"]');
      if (!g) return { active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null, tabs: document.querySelectorAll('[data-testid^="map-provider-"][data-map-tab-state]').length };
      const cs = getComputedStyle(g);
      const ts = tag ? getComputedStyle(tag) : null;
      const bs = basic ? getComputedStyle(basic) : null;
      const lock = document.querySelector('[data-testid="map-drag-toggle"]')?.getBoundingClientRect(); const bar = document.querySelector('[data-testid="map-controls-bar"]')?.getBoundingClientRect();
      return { active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null, state: g.getAttribute('data-map-tab-state'), color: cs.color, opacity: cs.opacity, bg: cs.backgroundColor, tagText: tag ? (tag.innerText ?? '').trim() : null, tagBg: ts?.backgroundColor ?? null, tagColor: ts?.color ?? null, tagRadius: ts ? parseFloat(ts.borderTopLeftRadius) : null, basicBg: bs?.backgroundColor ?? null, aria: g.getAttribute('aria-label') ?? '', lockRight: lock ? Math.round(lock.right) : null, barRight: bar ? Math.round(bar.right) : null, scrollW: document.documentElement.scrollWidth };
    });
    record(
      "③-390 03-map-basic '구글맵 대체' 탭 비활성 시각 — 대체 탭 #606B78(rgb 96,107,120 · 대비 5.0:1)·회색 배경/테두리 · '대체' 회색 알약(ink-soft) · 기본 지도 탭 활성(브랜드 채움) · 상단 바 넘침 0(지도 조작 버튼 bar 안) · 접근 이름 유지",
      Boolean(T && T.state) && T.state === 'fallback' && T.color === 'rgb(96, 107, 120)' && Number(T.opacity) === 1 && T.bg === 'rgba(255, 255, 255, 0.5)' && T.tagText === '대체' && T.tagBg === 'rgb(220, 226, 234)' && T.tagColor === 'rgb(78, 89, 104)' && (T.tagRadius ?? 0) >= 4 && T.basicBg === 'rgb(22, 85, 186)' && /기본 지도로 보여 주고 있어요/.test(T.aria ?? '') && (T.lockRight ?? 999) <= (T.barRight ?? 0) + 1 && (T.scrollW ?? 999) <= 390,
      T && T.state ? `active=${T.active} state=${T.state} · color=${T.color} opacity=${T.opacity} bg=${T.bg} · tag "${T.tagText}" bg=${T.tagBg} color=${T.tagColor} r=${T.tagRadius} · basic bg=${T.basicBg} · lockRight=${T.lockRight} ≤ barRight=${T.barRight} · aria="${(T.aria ?? '').slice(0, 34)}"` : `대체 탭 없음(active=${T?.active}, tabs=${T?.tabs})`,
    );
    await shot(p, '03-map-fallback-tab-dimmed-390');
    await ctx.close();
  }

  /* ④ 05-paywall-boundary 설명문 1줄 축약 (390 · 360) */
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
      const P = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
          /* v23.150 ① — 기준 설명문은 접이식 pro-terms-accordion 안이라 innerText 가 빈 문자열 → textContent 로 읽는다. */
          return { text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), lines: Math.round(r.height / lh), sw: el.scrollWidth, cw: el.clientWidth, t: Math.round(r.top), b: Math.round(r.bottom) };
        };
        const txt = (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ');
        const unlocks = one('pro-pass-unlocks');
        const cta = one('pro-trial-start');
        return { basis: one('pro-free-basis'), unlocks, cta, money: (txt.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 05-paywall-boundary 기준 설명문 1줄 축약 — "${P.basis?.text}" · lines=${P.basis?.lines} h=${P.basis?.h} fs=${P.basis?.fs} · 격자 안 · 3,900원 1곳 · 넘침 0`,
        Boolean(P.basis && P.unlocks && P.cta) && P.basis?.text === '무료 한도는 이 기기 기준 · 항목별 한도는 위 표' && P.basis?.lines === 1 && (P.basis?.h ?? 99) <= 18 && P.basis?.fs === 12 && (P.basis?.sw ?? 999) <= (P.basis?.cw ?? 0) + 1 && (P.basis?.right ?? 999) <= w && P.basis?.t >= (P.unlocks?.t ?? 0) && (P.unlocks?.b ?? 0) <= (P.cta?.t ?? 0) && P.money === 1 && (P.scrollW ?? 999) <= w,
        P.basis ? `"${P.basis.text}" lines=${P.basis.lines} h=${P.basis.h} sw/cw=${P.basis.sw}/${P.basis.cw} right=${P.basis.right} · unlocks ${P.unlocks?.t}~${P.unlocks?.b} ≤ CTA ${P.cta?.t} · money=${P.money} · scrollW=${P.scrollW}` : '기준 설명문 없음',
      );
      if (w === 360) await shot(p, '04-paywall-basis-oneline-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ⑤ 06b-guest-restore-prompt 텍스트 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1300); }
    await p.waitForTimeout(700);
    const G = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
      return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, body: one('guest-restore-body'), steps: one('guest-restore-steps'), check: one('guest-restore-check'), file: one('guest-restore-file'), note: one('guest-restore-note'), go: one('guest-restore-go'), later: one('guest-restore-later'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      `⑤-390 06b-guest-restore-prompt 텍스트 다이어트(v23.146 ②) — 별도 확인 상자 0 · 본문·노트 축약 문구 · 시트 h=${G?.dlgH} ≤ 640 · 요소 순서(단계→파일→노트) · 넘침 0`,
      Boolean(G) && G.check === null && G.body?.text === '게스트 백업 파일을 이 계정에 불러와요 — 자동으로 넘어오지 않아요.' && G.note?.text === '누르면 마이로 이동해 파일 선택 창이 바로 열려요.' &&
        /1 백업 파일 저장됨/.test(G.steps?.text ?? '') && /3 복원 남음/.test(G.steps?.text ?? '') && /moaplan-backup-날짜\.json/.test(G.file?.text ?? '') &&
        G.body?.fs === 13 && G.note?.fs === 13 && (G.dlgH ?? 999) <= 640 && (G.file?.top ?? 0) >= (G.steps?.bottom ?? 0) - 1 && (G.note?.top ?? 0) >= (G.file?.bottom ?? 0) - 1 &&
        (G.go?.h ?? 0) >= 44 && /복원하러 가기/.test(G.go?.text ?? '') && /나중에/.test(G.later?.text ?? '') && (G.scrollW ?? 999) <= 390,
      G?.body ? `dlg h=${G.dlgH} · body ${G.body.h}px "${G.body.text.slice(0, 24)}…" · check ${G.check?.h}px "${G.check?.text.slice(0, 22)}…" · note "${G.note?.text}" · file "${G.file?.text.slice(0, 30)}…" · scrollW=${G.scrollW}` : '복원 안내 시트 없음',
    );
    await shot(p, '05-guest-restore-prompt-diet-390');
    await ctx.close();
  }

  /* ⑥ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
