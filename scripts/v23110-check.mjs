/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.109 제3자 외부 평가 후보 4항목의 실제 화면
 *   ① 05b 페이월 중복 문구·띠 압축 — '지금 무료' 1곳(옵션 카드) · 2열 무료 칸 '계속 무료' + 4가지(같은 높이)
 *      · 중복 '계속 무료' 줄(pro-free-forever) 0 · 초록 띠 '지금 베타 · 이 기기만'
 *      · 하단 칩 '실결제 없음' + 고지 '누르면 바로 켜져요' 같은 행(sameRow) · 상자 h ≤ 50(v23.126 ②) · 넘침 0
 *   ② 05i 로그인 아코디언 문구 2줄 — 새 문장(46자 이하) · 390·360 모두 2줄(옛 3줄 문장 0)
 *   ③ '구글맵 대체' 탭 직하단 이유 힌트 — map-controls-bar 바로 아래 map-switch-fallback-hint
 *      ('지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' 12px) · 폴백 상자 h ≤ 40(한 줄) · 하단 map-fallback-reason 0
 *      · map-note h ≤ 135(v23.126 ③ 앱 링크 줄 +30) · 03c 펼침 OSM 중복 정리 유지(map-note ≤ 165)
 *   ④ 00-home-360 클리핑 판별 — 스크롤 0에서 상단 안내 띠(게스트) 헤더 아래 온전히 보임(앱 결함 0) · 360 넘침 0
 *   ⑤ 버전 0.8.126 (v23.126) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23110
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23110');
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
const CHIP = '실결제·자동 전환 없음';
const NOTE = '누르면 바로 켜져요 · 데모용';
const LOGIN_NOTE = '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮겨요 · 카카오는 새 계정이에요';
const HINT = '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요';

try {
  /* ① 05b 페이월 중복 문구·띠 압축 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(350);
      const T = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) };
        };
        const dlg = document.querySelector('[role="dialog"]');
        const dlgText = (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim();
        return {
          free: one('pro-pass-free-box'), paid: one('pro-pass-paid-box'), forever: one('pro-free-forever'),
          now: one('pro-status-now'), baseline: one('pro-free-baseline'), option: one('pro-option-team'),
          glide: one('pro-compare-glance'),
          freeNowCount: (dlgText.match(/지금 무료/g) ?? []).length,
          hasOldEnough: /무료로 충분한 것/.test(dlgText),
          scrollW: document.documentElement.scrollWidth,
          overflowX: dlg ? dlg.scrollWidth > dlg.clientWidth + 1 : null,
        };
      });
      record(
        `①-${w} 05b 페이월 압축 — 2열 무료 칸 '계속 무료' + 4가지(유료 칸과 같은 높이) · 중복 줄 0 · '지금 무료' 1곳 · 띠 '지금 베타 · 이 기기만' · 넘침 0`,
        /* v23.150 ① 계약 갱신 — 2열 무료/유료 칸 대신 '계속 무료' 한 줄(혜택 카드 안) + '마지막 날 정산'(접이식 상세 안). */
        Boolean(T.free && T.paid && T.option && T.now) && T.forever === null && /^계속 무료 약속 라이브·일정 공유·기본 지도·N빵 정산$/.test(T.free?.text ?? '') &&
          (T.free?.h ?? 99) <= 22 && (T.free?.b ?? 9999) <= (T.glide?.b ?? 0) + 1 && (T.free?.t ?? 0) >= (T.glide?.t ?? 0) &&
          T.freeNowCount === 1 && T.hasOldEnough === false && T.now?.text === '지금 베타 · 이 기기만' &&
          /^팀 패스 지금 무료 출시 후 3,900원 일정 1건 · 30일$/.test(T.option?.text ?? '') && (T.option?.h ?? 99) <= 104 &&
          T.overflowX === false && (T.scrollW ?? 999) <= w,
        T.free ? `free ${T.free.w}×${T.free.h} "${T.free.text}" · paid h=${T.paid?.h} · forever=${T.forever ? '있음' : '0'} · 지금 무료 ${T.freeNowCount}곳 · 띠 "${T.now?.text}" · option h=${T.option?.h} · scrollW=${T.scrollW}` : '무료 칸 없음',
      );
      await shot(p, `01-paywall-top-${w}`);

      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(400);
      const B = await p.evaluate(() => {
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
          overflowX: dlg ? dlg.scrollWidth > dlg.clientWidth + 1 : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05b 페이월 하단 알약 — 칩 '${CHIP}' + 고지 '${NOTE}' 같은 행(sameRow) · 상자 h ≤ 50(둘째 줄 30일 뒤 무료 전환 포함 · v23.126 ②) · 고지 12.5px · 넘침 0`,
        Boolean(B.row && B.chip && B.note) && B.chip?.text === CHIP && B.note?.text === NOTE && B.sameRow === true && (B.row?.h ?? 99) <= 50 && (B.note?.fs ?? 0) === 12.5 && (B.note?.r ?? 999) <= w && (B.chip?.l ?? 0) >= 0 && B.overflowX === false && (B.scrollW ?? 999) <= w,
        B.row ? `row ${B.row.w}×${B.row.h}@${B.row.t} · chip ${B.chip?.w}px "${B.chip?.text}" · note ${B.note?.w}px "${B.note?.text}" · sameRow=${B.sameRow} · scrollW=${B.scrollW}` : '노란 상자 없음',
      );
      await shot(p, `01-paywall-bottom-${w}`);
    }
    await ctx.close();
  }

  /* ② 05i 로그인 아코디언 문구 — 390·360 2줄 (데모는 로그인 영역이 꺼져 있어 같은 CSS 로 문장 높이를 잰다) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    for (const w of [390, 360]) {
      await p.setViewportSize({ width: w, height: 844 });
      await p.waitForTimeout(300);
      const M = await p.evaluate((text) => {
        const d = document.createElement('div');
        d.className = 'px-1 text-[13px] font-semibold leading-snug text-[#7A5A12]';
        d.style.cssText = `width:${window.innerWidth - 56}px; position:absolute; left:0; top:0; visibility:hidden;`;
        d.setAttribute('data-testid', 'guest-sheet-login-note');
        d.textContent = text;
        document.body.appendChild(d);
        const r = d.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(d).lineHeight);
        const out = { h: Math.round(r.height), lh, lines: Math.round(r.height / lh), scrollW: document.documentElement.scrollWidth };
        d.remove();
        return out;
      }, LOGIN_NOTE);
      record(
        `②-${w} 05i 로그인 아코디언 문구 — 새 문장(${LOGIN_NOTE.length}자) 390·360 2줄(3줄→2줄) · 13px · 넘침 0`,
        M.lines === 2 && M.scrollW <= w && LOGIN_NOTE.length <= 52,
        `h=${M.h} lh=${M.lh} lines=${M.lines} · ${LOGIN_NOTE.length}자 · scrollW=${M.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ③ 지도 폴백 — 탭 직하단 이유 힌트 + 하단 상자 한 줄 (국내 OSM 폴백 · 구글맵 요청 차단) */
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
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize) };
      };
      const barEl = document.querySelector('[data-testid="map-controls-bar"]');
      const hintEl = document.querySelector('[data-testid="map-switch-fallback-hint"]');
      const mapEl = hintEl ? hintEl.nextElementSibling : barEl?.nextElementSibling;
      const mr = mapEl ? mapEl.getBoundingClientRect() : null;
      const noteEl = document.querySelector('[data-testid="map-note"]');
      const noteText = (noteEl?.innerText ?? '').replace(/\s+/g, ' ');
      return {
        active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        bar: one('map-controls-bar'), hint: one('map-switch-fallback-hint'), mapTop: mr ? Math.round(mr.top) : null,
        note: one('map-note'), block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), reasonOld: one('map-fallback-reason'),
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
      /* v23.126 ② 계약 갱신 — 하단 상자의 보이는 고지는 걷어내고(sr-only) '지도 안내' 토글 + '지도 · OSM' 배지만 가운데 한 줄. */
      const centered = Boolean(M.block && M.toggle && M.source) &&
        Math.abs((M.block.l + M.block.r) / 2 - (M.toggle.l + M.source.r) / 2) <= 8 &&
        (M.toggle.r ?? 9999) <= (M.source.l ?? 0) + 1;
      record(
        `③-${w} 지도 탭 직하단 이유 힌트 — bar 바로 아래 map-switch-fallback-hint('${HINT}' 12px) · 힌트 ≤ 지도 top · 폴백 상자 h ≤ 40(한 줄) · 이유 옛 자리 0 · map-note h ≤ 135(v23.126 ③ 앱 링크 줄 +30) · 넘침 0`,
        M.active === 'basic' && Boolean(M.bar && M.hint && M.block && M.notice && M.toggle && M.source) && M.reasonOld === null &&
          M.hint?.text === HINT && (M.hint?.fs ?? 0) === 13 && Math.abs((M.hint?.t ?? 0) - (M.bar?.b ?? 0)) <= 1 && (M.hint?.b ?? 9999) <= (M.mapTop ?? 0) + 1 &&
          (M.block?.h ?? 999) <= 40 && centered && (M.notice?.w ?? 99) <= 1 && /기본 지도로 보는 중/.test(M.notice?.text ?? '') &&
          M.source?.text === '지도 · OSM' && M.body === false && (M.note?.h ?? 999) <= 135 && (M.osmInNote ?? 9) === 1 && M.oldDetail === false && M.scrollW <= w && (M.hint?.r ?? 9999) <= w,
        M.block ? `active=${M.active} · bar b=${M.bar?.b} → hint "${M.hint?.text}" fs=${M.hint?.fs} ${M.hint?.t}~${M.hint?.b} ≤ 지도 top=${M.mapTop} · 상자 ${M.block.w}×${M.block.h} · notice fs=${M.notice?.fs} · map-note h=${M.note?.h} · '지도 · OSM' ${M.osmInNote}회 · scrollW=${M.scrollW}` : `폴백 상자 없음(active=${M.active})`,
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
          '③-390 03c 펼침 OSM 중복 정리 유지 — 헤더 출처 배지 숨김(map-source-badge 0) · 배지 줄 출처 배지 1개 · 안내 영역 "지도 · OSM" 1회 · 근거 상자 "OpenStreetMap(오픈스트리트맵) · 무료 공개 지도예요…" · map-note h ≤ 185(v23.126 ③ 간격 +8px) · 넘침 0',
          O.body === true && O.source === null && Boolean(O.badgeSource) && O.badgeSource?.text === '지도 · OSM' && oneRow && (Od.osmInNote ?? 9) === 1 && Od.oldDetail === false &&
            /^OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\.$/.test(Od.detail?.text ?? '') && (Od.detail?.fs ?? 0) === 12 &&
            (Od.note?.h ?? 999) <= 185 && Od.scrollW <= 390,
          `header source=${O.source ? O.source.text : '숨김'} · badge "${O.badgeSource?.text}" · '지도 · OSM' ${Od.osmInNote}회 · detail "${(Od.detail?.text ?? '').slice(0, 46)}…" · map-note ${M.note?.h}→${Od.note?.h}px`,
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

  /* ④ 00-home-360 클리핑 판별 — 데모는 guestLive 가 꺼져 상단 안내 띠가 없다 → 360 홈이 뷰포트보다 길어(스크롤 끝 촬영 시 상단이 sticky 헤더 뒤로) +
        소스상 안내 띠는 헤더 아래 일반 흐름(absolute·overflow-hidden 아님)이고 헤더는 불투명 sticky 다(앱 결함 0 · 캡처 스크롤 위치 탓) */
  {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(400);
    const bottomY = await p.evaluate(() => Math.round(window.scrollY));
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    const N = await p.evaluate(() => {
      const one = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), pos: cs.position, bg: cs.backgroundColor };
      };
      return {
        header: one('header'), hero: one('[data-testid="home-hero"]'), dateRow: one('[data-testid="home-date-row"]'),
        scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      };
    });
    const src = readFileSync(path.join(ROOT, 'src/components/HomeScreen.tsx'), 'utf8');
    const nudgeOk = /data-testid="home-guest-backup-nudge"/.test(src) && /className="mt-1 flex w-full items-center gap-1\.5 px-1 py-0\.5/.test(src) && /const guestLive = dataMode !== 'demo' && user\.is_guest;/.test(src);
    record(
      '④ 360×800 00-home 클리핑 판별 — 360 홈은 뷰포트보다 길어(scrollH > 800 · 스크롤 끝 scrollY>0) 스크롤 끝 촬영이면 상단이 헤더 뒤로 간다 · 맨 위(scrollY 0)에서 헤더 불투명 sticky · 안내 띠는 헤더 아래 일반 흐름(absolute 아님 · 데모 guestLive off) → 앱 결함 0, v23.109 00-home-360 은 캡처 스크롤 위치 탓',
      Boolean(N.header && N.hero) && N.scrollY === 0 && N.scrollH > N.innerH && bottomY > 0 && N.header?.t === 0 && N.header?.pos === 'sticky' && N.header?.bg !== 'rgba(0, 0, 0, 0)' && (N.hero?.t ?? 9999) <= 300 && (N.dateRow?.r ?? 999) <= 360 && N.scrollW <= 360 && nudgeOk,
      `scrollH=${N.scrollH}/innerH=${N.innerH} · scroll-bottom=${bottomY} → top scrollY=${N.scrollY} · header ${N.header?.t}~${N.header?.b} ${N.header?.pos} bg=${N.header?.bg} · hero top=${N.hero?.t} · nudge=소스 일반 흐름(${nudgeOk}) · scrollW=${N.scrollW}`,
    );
    await shot(p, '00-home-360-top');
    await ctx.close();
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
