/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.121 3자 평가(평균 8.1) 후보 5건의 실제 화면.
 *   ① 05h '상태만' 라벨 12px 상향 — 12px semibold leading 13px ink-soft · 토글 폭 ≤ 57 · h ≥ 32 · 목적지 ≥ 240(390) · 두 줄 스택 · 넘침 0 (v23.126 ①)
 *   ② 03c 배지 줄 여유 — 390 줄 348px(-mx-2 · v23.127 ④) · 간격 2px(가로)/4px(세로) · 좌우 6px(390)/4px(360) 제공자 무관 · 배지 shrink-0·nowrap·한 줄 · 여유 ≥ 16px · 360 은 두 줄 래핑 (v23.126 ②)
 *   ③ 마이 게스트 로그아웃 안내 — '게스트 일정이 있으면 먼저 백업하세요 — 로그아웃하면 이 계정은 다시 열 수 없어요' 12px · 로그아웃 행 바로 위 · 390/360 넘침 0 (v23.126 ③)
 *   ④ 무료 vs 팀 패스 문구 일관성 — 체험 켜면 마이 패스 카드 '실결제 없음' + '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요' · Google Play 구독 링크 0 (v23.126 ⑤)
 *   ⑤ AI 무료 한도 도달 — ai-limit-beta '베타 · 실결제 없음 · 30일 체험' 12px 병기 (v23.126 ⑤)
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23122
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23122');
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
const openPlanMap = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1000);
  await p.getByRole('button', { name: re }).first().click().catch(() => undefined);
  await p.waitForTimeout(2300);
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
};

try {
  /* ① 05h '상태만' 12px */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(() => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), right: Math.round(r.right), left: Math.round(r.left) }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('[data-testid="plan-travel-icon"]');
        const sw = lbl?.querySelector('[role="switch"]');
        const pr = plane?.getBoundingClientRect();
        const sr = sw?.getBoundingClientRect();
        const gr = group?.getBoundingClientRect();
        const lr = live?.getBoundingClientRect();
        const tr = st?.getBoundingClientRect();
        return {
          dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
          live: box(live), group: box(group),
          state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), lh: getComputedStyle(st).lineHeight, weight: getComputedStyle(st).fontWeight, color: getComputedStyle(st).color, ...box(st) } : null,
          liveKids: live ? live.children.length : 0,
          stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null,
          planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,
          groupRightPad: sr && gr ? Math.round(gr.right - sr.right) : null,
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '',
          pressed: live?.getAttribute('aria-pressed'), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05h '상태만' 라벨 12px 상향(v23.126 ①) — 12px semibold(600) 행간 13px ink-soft(rgb(78, 89, 104)) · 두 줄 스택(kids 1) · 토글 h ≥ 32 · 폭 ≤ 57 · 비행기↔스위치 4px · 목적지 ≥ 240(390) · title·aria 유지 · 넘침 0`,
        Boolean(H.live && H.state && H.dest) && H.state?.text === '상태만' && H.state?.fs === 12 && H.state?.lh === '13px' && H.state?.weight === '600' && (H.pressed === 'true' ? H.state?.color === 'rgb(255, 255, 255)' : H.state?.color === 'rgb(78, 89, 104)') && H.liveKids === 1 &&
          /^위치 공유\s*상태만$/.test(H.text ?? '') && /^위치 공유 \(/.test(H.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(H.title ?? '') &&
          (H.live?.h ?? 0) >= 32 && (H.live?.w ?? 99) <= 57 && (H.state?.w ?? 99) <= 40 && (H.stateLeftGap ?? 0) >= 5 && (H.planeToSwitch ?? 0) >= 2 && (H.groupRightPad ?? 0) >= 2 &&
          (w !== 390 || ((H.dest?.w ?? 0) >= 240 && (H.live?.right ?? 9999) <= 376)) && (H.scrollW ?? 999) <= w && (H.pressed === 'true' || H.pressed === 'false'),
        `live ${H.live?.w}×${H.live?.h}@${H.live?.left}~${H.live?.right} · state "${H.state?.text}" ${H.state?.fs}px/${H.state?.lh} w${H.state?.weight} ${H.state?.color} w=${H.state?.w} · dest=${H.dest?.w} · scrollW=${H.scrollW}`,
      );
      if (w === 390) await shot(p, '01-state-only-12px-390');
      if (w === 360) await shot(p, '01b-state-only-12px-360');
    }
    await ctx.close();
  }

  /* ② 03c 배지 줄 여유 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await openPlanMap(p, /성수동/);
      const toggle = p.getByTestId('map-meta-toggle').first();
      if (await toggle.count() && (await toggle.getAttribute('aria-expanded')) !== 'true') {
        await toggle.click().catch(() => undefined);
        await p.waitForTimeout(900);
      }
      await p.waitForTimeout(300);
      const B = await p.evaluate(() => {
        const row = document.querySelector('[data-testid="map-badges"]');
        if (!row) return null;
        const rr = row.getBoundingClientRect();
        const rcs = getComputedStyle(row);
        const note = document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect();
        const badges = [...row.querySelectorAll('button')].map((b) => {
          const r = b.getBoundingClientRect(); const c = getComputedStyle(b);
          return { id: b.getAttribute('data-testid'), w: +r.width.toFixed(1), h: Math.round(r.height), top: Math.round(r.top), l: Math.round(r.left), right: Math.round(r.right), padL: c.paddingLeft, ws: c.whiteSpace, shrink: c.flexShrink, fs: parseFloat(c.fontSize) };
        });
        return {
          rowW: +rr.width.toFixed(1), rowL: Math.round(rr.left), rowR: Math.round(rr.right), colGap: rcs.columnGap, rowGap: rcs.rowGap, wrap: rcs.flexWrap,
          noteL: note ? Math.round(note.left) : null, noteR: note ? Math.round(note.right) : null,
          badges, rows: [...new Set(badges.map((b) => b.top))].length, scrollW: document.documentElement.scrollWidth,
        };
      });
      const sum = B ? B.badges.reduce((a, b) => a + b.w, 0) : 0;
      const slack = B ? +(B.rowW - sum - 2 * (B.badges.length - 1)).toFixed(1) : null;
      record(
        `②-${w} 03c 배지 줄 여유(v23.126 ②) — 줄 ${w === 390 ? '348px(-mx-2)' : '302px(mx-0)'} · 간격 가로 2px/세로 4px · 좌우 ${w === 390 ? '6px(px-1.5)' : '4px(px-1)'} 제공자 무관 · 배지 4개 nowrap·shrink 0·12px·높이 ≤ 24 · ${w === 390 ? '한 줄(rows 1) · 여유 ≥ 16px' : '두 줄 래핑(rows 2) · 글자 중간 잘림 0'} · note 안 · 넘침 0`,
        Boolean(B) && B?.badges.length === 4 && B?.colGap === '2px' && B?.rowGap === '4px' && B?.wrap === 'wrap' &&
          B?.badges.every((b) => b.padL === (w === 390 ? '6px' : '4px') && b.ws === 'nowrap' && b.shrink === '0' && b.fs === 12 && b.h <= 24) &&
          (B?.rowW ?? 0) === (w === 390 ? 348 : 302) && B?.rows === (w === 390 ? 1 : 2) &&
          (w !== 390 || (slack != null && slack >= 16)) &&
          (B?.rowL ?? 0) >= (B?.noteL ?? 0) && (B?.rowR ?? 9999) <= (B?.noteR ?? 0) && (B?.scrollW ?? 999) <= w,
        B ? `row ${B.rowW}px (${B.rowL}~${B.rowR}) · badges ${sum.toFixed(1)} + gap 6 → 여유 ${slack}px · rows=${B.rows} · colGap=${B.colGap} rowGap=${B.rowGap} wrap=${B.wrap} · padL=${B.badges.map((b) => b.padL).join('/')} · ws=${B.badges.map((b) => b.ws).join('/')} · shrink=${B.badges.map((b) => b.shrink).join('/')} · h=${B.badges.map((b) => b.h).join('/')} · note ${B.noteL}~${B.noteR} · scrollW=${B.scrollW}` : '배지 줄 없음',
      );
      if (w === 390) await shot(p, '02-map-badges-slack-390');
      if (w === 360) await shot(p, '02b-map-badges-slack-360');
    }
    await ctx.close();
  }

  /* ③ 마이 게스트 로그아웃 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.evaluate(() => document.querySelector('[data-testid="me-guest-logout-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const L = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, l: Math.round(r.left), r: Math.round(r.right) }; };
        return { note: one('me-guest-logout-note'), logout: one('me-logout-row'), scrollW: document.documentElement.scrollWidth, vw: window.innerWidth };
      });
      record(
        `③-${w} 마이 게스트 로그아웃 안내(v23.165 ④) — '로그아웃 · 화면 나가기 — 데이터는 남지만 다시 열 수 없어요 / 삭제 · 일정·장소·임시 계정을 지금 영구 삭제' 12px semibold ink-soft(rgb(78, 89, 104)) · 로그아웃 행 바로 위(bottom ≤ row top · 간격 ≤ 60px) · 좌우 여백 16px · 넘침 0`,
        Boolean(L.note && L.logout) && L.note?.text === '로그아웃 · 화면 나가기 — 데이터는 남지만 다시 열 수 없어요 삭제 · 일정·장소·임시 계정을 지금 영구 삭제' && L.note?.fs === 12 && L.note?.weight === '600' && L.note?.color === 'rgb(78, 89, 104)' &&
          (L.note?.b ?? 9999) <= (L.logout?.t ?? 0) + 1 && (L.logout?.t ?? 9999) - (L.note?.b ?? 0) <= 60 && (L.note?.h ?? 99) <= 52 &&
          (L.note?.l ?? 0) >= 15 && (L.note?.r ?? 9999) <= w - 15 && (L.scrollW ?? 999) <= w,
        `note "${L.note?.text}" ${L.note?.fs}px w${L.note?.weight} ${L.note?.color} h=${L.note?.h} @${L.note?.t}~${L.note?.b} (${L.note?.l}~${L.note?.r}) ≤ logout top ${L.logout?.t} · scrollW=${L.scrollW}`,
      );
      if (w === 390) await shot(p, '03-me-guest-logout-note-390');
      if (w === 360) await shot(p, '03b-me-guest-logout-note-360');
    }
    await ctx.close();
  }

  /* ④⑤ 체험 켜기 → 마이 패스 카드 문구 + AI 한도 도달 베타 줄 */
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
    await p.getByTestId('pro-trial-start').click().catch(() => undefined);
    await p.waitForTimeout(1100);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const P = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), r: Math.round(r.right), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color }; };
        const card = document.querySelector('[data-testid="me-pro-status"]');
        return {
          status: one('me-pro-status'), betaNote: one('me-pro-beta-note'),
          statusText: (card?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          playLinks: [...document.querySelectorAll('a[href*="play.google.com/store/account/subscriptions"]')].length,
          playText: /Google Play 구독 관리/.test(document.body.innerText),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `④-${w} 마이 패스 카드 결제 상태 문구 통일(v23.126 ⑤) — '실결제 없음' + me-pro-beta-note '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요'(12px semibold ink-soft) · Google Play 구독 링크 0 · 넘침 0`,
        Boolean(P.status && P.betaNote) && /실결제 없음/.test(P.statusText ?? '') && !/· 결제 없음/.test(P.statusText ?? '') &&
          P.betaNote?.text === '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요' && P.betaNote?.fs === 12 && P.betaNote?.weight === '600' && /78, 89, 104/.test(P.betaNote?.color ?? '') &&
          P.playLinks === 0 && P.playText === false && (P.betaNote?.r ?? 9999) <= w && (P.scrollW ?? 999) <= w,
        P.status ? `status "${P.statusText.slice(0, 44)}…" · betaNote "${P.betaNote?.text}" ${P.betaNote?.fs}px w${P.betaNote?.weight} ${P.betaNote?.color} · playLinks=${P.playLinks} playText=${P.playText} · scrollW=${P.scrollW}` : '패스 상태 카드 없음',
      );
      if (w === 390) await shot(p, '04-me-pro-beta-note-390');
    }
    await ctx.close();
  }

  /* ⑤ AI 무료 한도 도달 — ai-limit-beta (체험 전 게스트 상태에서 따로) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { try { localStorage.setItem('moaplan.free.ai.v1.u_demo_moa', '2'); } catch { /* ignore */ } });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    await p.getByTestId('plan-tools').click().catch(() => undefined);
    await p.waitForTimeout(800);
    await p.getByTestId('more-ai-fill').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const A = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="ai-limit-reached"]');
      const beta = document.querySelector('[data-testid="ai-limit-beta"]');
      if (!el) return null;
      const b = beta?.getBoundingClientRect();
      const cs = beta ? getComputedStyle(beta) : null;
      return { reached: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), beta: beta ? (beta.innerText ?? '').replace(/\s+/g, ' ').trim() : null, fs: cs ? parseFloat(cs.fontSize) : null, weight: cs?.fontWeight ?? null, inReached: beta ? el.contains(beta) : false, right: b ? Math.round(b.right) : null, scrollW: document.documentElement.scrollWidth };
    });
    record(
      '⑤ AI 무료 한도 도달 베타 줄(v23.126 ⑤) — ai-limit-reached 안 ai-limit-beta "베타 · 실결제 없음 · 30일 체험" 12px bold · 영수증 한도 도달(receipt-limit-beta)과 같은 문구 · 넘침 0',
      Boolean(A) && /무료 AI 코스 2회를 다 썼어요\. 팀 패스를 켜면/.test(A?.reached ?? '') && A?.beta === '베타 · 실결제 없음 · 30일 체험' && A?.fs === 12 && A?.weight === '700' && A?.inReached === true && (A?.right ?? 9999) <= 390 && (A?.scrollW ?? 999) <= 390,
      A ? `"${A.beta}" ${A.fs}px w${A.weight} inReached=${A.inReached} right=${A.right} · scrollW=${A.scrollW}` : 'ai-limit-reached 없음',
    );
    await shot(p, '05-ai-limit-beta-390');
    await p.keyboard.press('Escape').catch(() => undefined);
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
