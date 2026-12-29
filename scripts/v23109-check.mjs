/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.108 제3자 외부 평가 후보 4항목의 실제 화면
 *   ① 05b 페이월 하단 노란 알약 1줄 — 390·360 모두 칩('실결제 없음')과 고지('누르면 바로 켜져요')가
 *      같은 행(sameRow) · 줄 높이 ≤ 32 · 넘침 0
 *   ② 03c 지도 펼침 OSM 중복 정리 — 펼침에서 헤더 출처 배지 숨김(헤더 map-source-badge 0) · 배지 줄 map-badge-source 1개 ·
 *      얇은 안내 영역의 '지도 · OSM' 표기 1회 · 근거 상자 경량 문구('무료 공개 지도예요' · '기본 지도로 보는 중이에요' 0)
 *   ③ 지도 폴백 이유 한 줄 — 폴백 상자 안 map-fallback-reason(11px · '구글맵이 지금 안 떠서예요') ·
 *      고지 13px 왼쪽 + 토글·출처 배지 오른쪽 같은 줄 · 상자 h ≤ 56 · map-note h ≤ 125(390)/135(360)
 *   ④ 06b 백업 안내 노출 조건 — 전환+백업기록 → 3단계 체크리스트(①✓②✓③) · 전환+백업없음 → 한 줄 · 일반 계정 → 둘 다 0
 *   ⑤ 버전 0.8.126 (v23.126) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23109
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23109');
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
const NOTE = '누르면 바로 켜져요 · 데모용';
const CHIP = '실결제·자동 전환 없음';

try {
  /* ① 05b 페이월 하단 노란 알약 1줄 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => {
      const d = document.querySelector('[data-testid="pro-terms-accordion"]');
      if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click();
    });
    await p.waitForTimeout(400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(400);
      const S = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) };
        };
        const row = one('pro-cta-note-row');
        const chip = one('pro-cta-beta-chip');
        const note = one('pro-beta-note');
        const dlg = document.querySelector('[role="dialog"]');
        return {
          row, chip, note,
          sameRow: chip && note ? Math.abs((chip.t + chip.b) / 2 - (note.t + note.b) / 2) <= 4 : null,
          noteLines: note ? Math.max(1, Math.round(note.h / 20)) : null,
          overflowX: dlg ? dlg.scrollWidth > dlg.clientWidth + 1 : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05b 페이월 하단 노란 알약 1줄 — 칩 '${CHIP}' + 고지 '${NOTE}' 같은 행(sameRow) · 상자 h ≤ 50(둘째 줄 30일 뒤 무료 전환 포함 · v23.126 ②) · 고지 12.5px · 넘침 0`,
        Boolean(S.row && S.chip && S.note) && S.chip?.text === CHIP && S.note?.text === NOTE && S.sameRow === true && (S.row?.h ?? 99) <= 50 && (S.note?.fs ?? 0) === 12.5 && (S.note?.r ?? 999) <= w && (S.chip?.l ?? 0) >= 0 && S.overflowX === false && (S.scrollW ?? 999) <= w,
        S.row ? `row ${S.row.w}×${S.row.h}@${S.row.t} · chip ${S.chip?.w}px "${S.chip?.text}" · note ${S.note?.w}px "${S.note?.text}" · sameRow=${S.sameRow} · scrollW=${S.scrollW}` : '노란 상자 없음',
      );
      await shot(p, `01-paywall-pill-${w}`);
    }
    await ctx.close();
  }

  /* ②③ 지도 폴백 — 이유 한 줄 + 펼침 OSM 중복 정리 (국내 OSM 폴백 · 구글맵 요청 차단) */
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
    await p.waitForTimeout(900);
    const readNote = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color };
      };
      const noteEl = document.querySelector('[data-testid="map-note"]');
      const noteText = (noteEl?.innerText ?? '').replace(/\s+/g, ' ');
      const hintEl = document.querySelector('[data-testid="map-switch-fallback-hint"]');
      const mapEl = hintEl ? hintEl.nextElementSibling : document.querySelector('[data-testid="map-controls-bar"]')?.nextElementSibling;
      const mr = mapEl ? mapEl.getBoundingClientRect() : null;
      return {
        active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        note: one('map-note'), block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), reason: one('map-fallback-reason'), hint: one('map-switch-fallback-hint'), bar: one('map-controls-bar'), mapTop: mr ? Math.round(mr.top) : null,
        toggle: one('map-meta-toggle'), source: one('map-source-badge'), badgeSource: one('map-badge-source'), detail: one('map-badge-detail'),
        body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
        osmInNote: (noteText.match(/지도 · OSM/g) ?? []).length,
        oldDetail: /기본 지도로 보는 중이에요/.test(noteText),
        badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const M = await readNote();
      /* v23.126 ② 계약 갱신 — 보이는 고지는 sr-only 로 가고 토글 + 출처 배지만 가운데 한 줄. */
      const centered = Boolean(M.block && M.toggle && M.source) &&
        Math.abs((M.block.l + M.block.r) / 2 - (M.toggle.l + M.source.r) / 2) <= 8 &&
        (M.toggle.r ?? 9999) <= (M.source.l ?? 0) + 1;
      record(
        `③-${w} 지도 폴백 이유 한 줄(v23.110 ③ — 탭 직하단으로 이동) — bar 바로 아래 map-switch-fallback-hint('지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' 12px) · 힌트 ≤ 지도 top · 폴백 상자 h ≤ 40(한 줄) · 고지 13px + 토글·출처 배지 같은 행 · 하단 이유 옛 자리 0 · map-note h ≤ 135(v23.126 ③ 앱 링크 줄 +30) · 넘침 0`,
        M.active === 'basic' && Boolean(M.bar && M.hint && M.block && M.notice && M.toggle && M.source) && M.reason === null && (M.block?.h ?? 999) <= 40 && centered &&
          (M.hint?.text ?? '') === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' && (M.hint?.fs ?? 0) === 13 && (M.hint?.t ?? 0) >= (M.bar?.b ?? 9999) - 1 && (M.hint?.b ?? 9999) <= (M.mapTop ?? 0) + 1 &&
          (M.notice?.w ?? 99) <= 1 && /기본 지도로 보는 중/.test(M.notice?.text ?? '') &&
          M.source?.text === '지도 · OSM' && M.body === false && (M.note?.h ?? 999) <= 135 && (M.osmInNote ?? 9) === 1 && M.oldDetail === false && M.scrollW <= w,
        M.block ? `active=${M.active} · bar b=${M.bar?.b} → hint "${M.hint?.text}" fs=${M.hint?.fs} ${M.hint?.t}~${M.hint?.b} ≤ 지도 top=${M.mapTop} · 상자 ${M.block.w}×${M.block.h}@${M.block.t} · 이유 옛 자리=${M.reason ? '있음' : '0'} · notice fs=${M.notice?.fs} r=${M.notice?.r} · toggle l=${M.toggle?.l} · source "${M.source?.text}" l=${M.source?.l} r=${M.source?.r} · map-note h=${M.note?.h} · '지도 · OSM' ${M.osmInNote}회 · scrollW=${M.scrollW}` : `폴백 상자 없음(active=${M.active})`,
      );
      await shot(p, `02-map-fallback-${w}`);
      if (w === 390) {
        await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
        await p.waitForTimeout(500);
        const O = await readNote();
        await p.getByTestId('map-badge-source').click().catch(() => undefined);
        await p.waitForTimeout(450);
        const Od = await readNote();
        const oneRow = Od.badges.length === 4 && Od.badges.every((t) => Math.abs(t - Od.badges[0]) <= 8);
        record(
          '②-390 03c 펼침 OSM 중복 정리 — 헤더 출처 배지 숨김(map-source-badge 0) · 배지 줄 출처 배지 1개 · 안내 영역 "지도 · OSM" 1회 · 근거 상자 "OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요…" · "기본 지도로 보는 중이에요" 0 · 배지 4개 한 줄 · map-note h ≤ 185(v23.126 ③ 간격 +8px) · 넘침 0',
          O.body === true && O.source === null && Boolean(O.badgeSource) && O.badgeSource?.text === '지도 · OSM' && oneRow && (Od.osmInNote ?? 9) === 1 && Od.oldDetail === false &&
            /^OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\.$/.test(Od.detail?.text ?? '') && (Od.detail?.fs ?? 0) === 12 &&
            (Od.note?.h ?? 999) <= 185 && (Od.note?.h ?? 0) > (M.note?.h ?? 0) && Od.scrollW <= 390,
          `header source=${O.source ? O.source.text : '숨김'} · badge "${O.badgeSource?.text}" · '지도 · OSM' ${Od.osmInNote}회 · detail "${(Od.detail?.text ?? '').slice(0, 50)}…" · map-note ${M.note?.h}→${Od.note?.h}px · badgestop=${Od.badges.join('/')}`,
        );
        await shot(p, '03-map-expanded-dedup-390');
        await p.getByTestId('map-badge-source').click().catch(() => undefined);
        await p.waitForTimeout(350);
        await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
        await p.waitForTimeout(350);
      }
    }
    await ctx.close();
  }

  /* ④ 06b 백업 안내 노출 조건 (데모 전환 시나리오 3가지 · 390) */
  {
    const runScenario = async (name, setup) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
      await ctx.addInitScript(initScript);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
      await enterGuest(p);
      await p.waitForTimeout(1000);
      await p.evaluate(setup);
      await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1900);
      if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1200); }
      await p.waitForTimeout(500);
      const R = await p.evaluate(() => {
        const ol = document.querySelector('[data-testid="me-login-restore-steps"]');
        const hint = document.querySelector('[data-testid="me-guest-restore-hint"]');
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const lis = ol ? [...ol.querySelectorAll('li')].map((li) => ({ step: li.getAttribute('data-step'), done: li.getAttribute('data-done'), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim() })) : [];
        return { hasSteps: Boolean(ol), inCard: Boolean(card && ol && card.contains(ol)), lis, hint: hint ? (hint.innerText ?? '').replace(/\s+/g, ' ').trim() : null, scrollW: document.documentElement.scrollWidth };
      });
      return { ctx, p, R, name };
    };
    const demoSession = `
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
    `;
    // A: 전환 + 백업 기록 있음 → 3단계 체크리스트(①✓②✓③)
    const A = await runScenario('A', new Function(`${demoSession}
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date().toISOString());
    `));
    record(
      '④-A 390px 06b 전환+백업 기록 있음 → 3단계 체크리스트(① 백업 저장 ✓ · ② 로그인 ✓ · ③ 복원 남음) · 조건부 한 줄 0 · 카드 안 · 넘침 0',
      A.R.hasSteps && A.R.inCard && A.R.lis.length === 3 && A.R.lis[0]?.step === '1' && A.R.lis[0]?.done === '1' && /백업 파일 저장/.test(A.R.lis[0]?.text ?? '') && A.R.lis[1]?.done === '1' && A.R.lis[2]?.step === '3' && !A.R.lis[2]?.done && /백업 파일에서 복원/.test(A.R.lis[2]?.text ?? '') && A.R.hint === null && (A.R.scrollW ?? 999) <= 390,
      `steps [${A.R.lis.map((l) => `${l.step}:${l.text.slice(0, 24)}${l.done ? '(done)' : ''}`).join(' | ')}] · hint=${A.R.hint === null ? '0' : A.R.hint} · scrollW=${A.R.scrollW}`,
    );
    await shot(A.p, '04-me-restore-steps-with-backup-390');
    await A.ctx.close();
    // B: 전환 + 백업 기록 없음 → 조건부 한 줄만(체크리스트 0)
    const B = await runScenario('B', new Function(`${demoSession}
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.removeItem('moaplan.backup.lastAt');
    `));
    record(
      "④-B 390px 06b 전환+백업 기록 없음 → 조건부 한 줄('게스트 때 백업해 두었다면 …')만 · 체크리스트 0 · 넘침 0",
      B.R.hasSteps === false && /게스트 때 백업해 두었다면/.test(B.R.hint ?? '') && /백업 파일에서 복원/.test(B.R.hint ?? '') && (B.R.scrollW ?? 999) <= 390,
      `steps=${B.R.hasSteps} · hint="${B.R.hint}" · scrollW=${B.R.scrollW}`,
    );
    await shot(B.p, '04-me-restore-hint-no-backup-390');
    await B.ctx.close();
    // C: 일반 계정(전환 기록 없음) + 백업 기록 있음 → 둘 다 0
    const C = await runScenario('C', new Function(`${demoSession}
      localStorage.removeItem('moaplan.guestImport.v1');
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
      localStorage.setItem('moaplan.backup.lastAt', new Date().toISOString());
    `));
    record(
      '④-C 390px 일반 계정(전환 기록 없음) + 백업 기록 있음 → 체크리스트 0 · 조건부 한 줄 0 · 넘침 0',
      C.R.hasSteps === false && C.R.hint === null && (C.R.scrollW ?? 999) <= 390,
      `steps=${C.R.hasSteps} · hint=${C.R.hint === null ? '0' : C.R.hint} · scrollW=${C.R.scrollW}`,
    );
    await C.ctx.close();
  }

  /* ⑤ 버전 */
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.110 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
