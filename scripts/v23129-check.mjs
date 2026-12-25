/**
 * v23.129 화면 검증 (데모, 390×844 · 360×800) — v23.128 3자 평가(가중 8.5 · 목표 9.5) 후보 5건의 실제 화면.
 *   ① 07-second-plan-nudge 상단 알약 토스트 동안 '위치 공유' 말풍선(live-hint) 숨김 → 두 겹 인상 0 · 토스트 끝나면 다시 보임 (390/360)
 *   ② 해외 장소 출처 줄 — text-ink-soft(#4E5968) · '구글맵에서 확인' 실제 구글맵 검색 딥링크(카드는 버튼 밖 <a>) · 1줄 · 잘림 0 (390/360)
 *   ③ 05-guest-save-sheet 문구 압축 — 13px 안내 1줄(390) · 번호 목록 '다운로드 › …' / \"마이 › '백업 파일에서 복원'\" · 시트 h ≤ 743 · 스크롤 0 (390/360)
 *   ④ 공유 링크 OG·Twitter 메타(head) 14종
 *   05 지도 저작권 표기 대비 — 배경 rgba(255,255,255,0.94) · 글자 rgb(47,57,71) · +/− 와 ≥16px
 *   ⑥ 버전 0.8.129 (v23.129) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23129
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23129');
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
  /* ① 상단 토스트 동안 live-hint 숨김 (390·360) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    const makePlan = async () => {
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(900);
      const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
      if (await startNew.count()) await startNew.first().click().catch(() => undefined);
      await p.waitForTimeout(1000);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) {
        await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
        await p.waitForTimeout(800);
      } else if (await p.getByTestId('newplan-manual').count()) {
        await p.getByTestId('newplan-manual').click().catch(() => undefined);
        await p.waitForTimeout(700);
      }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
      await p.waitForTimeout(900);
      return p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const t = document.querySelector('[data-testid="toast"]');
        const r = t?.getBoundingClientRect();
        const sp = t?.querySelector('span');
        const q = document.querySelector('[data-testid="empty-quick-fill"]')?.getBoundingClientRect();
        const ai = document.querySelector('[data-testid="empty-ai-fill"]')?.getBoundingClientRect();
        const lm = document.querySelector('[data-testid="empty-landmark-suggest"]')?.getBoundingClientRect();
        const ov = (a, b) => (a && b ? !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right) : null);
        const spacer = document.querySelector('[data-plan-toast-spacer]');
        const hint = document.querySelector('[data-testid="live-hint"]');
        const hr = hint?.getBoundingClientRect();
        return {
          text: (t?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          toast: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) } : null,
          trunc: sp ? sp.scrollWidth > sp.clientWidth + 1 : null,
          placement: t?.getAttribute('data-placement') ?? null,
          topAttr: document.documentElement.getAttribute('data-top-toast'),
          spacerH: spacer ? Math.round(spacer.getBoundingClientRect().height) : null,
          headerB: document.querySelector('header') ? Math.round(document.querySelector('header').getBoundingClientRect().bottom) : null,
          quick: box('[data-testid="empty-quick-fill"]'), ai: box('[data-testid="empty-ai-fill"]'), lm: box('[data-testid="empty-landmark-suggest"]'),
          overlapQuick: ov(r, q), overlapAi: ov(r, ai), overlapLm: ov(r, lm),
          hint: hint ? { display: getComputedStyle(hint).display, top: Math.round(hr.top), h: Math.round(hr.height) } : null,
          second: localStorage.getItem('moaplan.secondPlanNudge.v1'), scrollW: document.documentElement.scrollWidth, vh: window.innerHeight,
        };
      });
    };
    const first = await makePlan();
    await p.waitForTimeout(4900);
    const second = await makePlan();
    await shot(p, `01-second-nudge-no-double-${w}`);
    record(
      `①-${w} 상단 토스트(v23.129 ①) — 둘째 일정 알약이 뜬 동안 '위치 공유' 말풍선(live-hint)은 숨김(display none · h=0 · state 유지) · AI 코스·랜드마크·하단 칩 겹침 0 · 헤더 자리 확보 ≥ 38 · toast bottom ≤ header bottom · 넘침 0`,
      first.second === null && second.text === '일정이 쌓였어요 — 백업 저장 → 로그인 → 복원' && second.second === 'done' && Boolean(second.toast) &&
        second.placement === 'top' && second.topAttr === '1' && (second.toast?.top ?? 0) >= 104 && (second.toast?.top ?? 0) <= 112 && (second.toast?.bottom ?? 999) <= (second.headerB ?? 0) && (second.spacerH ?? 0) >= 38 &&
        second.trunc === false && second.overlapQuick === false && second.overlapAi === false && second.overlapLm === false && (second.toast?.h ?? 99) <= 40 &&
        second.hint?.display === 'none' && second.hint?.h === 0 &&
        (second.scrollW ?? 999) <= w && (second.vh ?? 0) === h,
      `toast=${JSON.stringify(second.toast)} headerB=${second.headerB} spacer=${second.spacerH} hint=${JSON.stringify(second.hint)} overlap=${second.overlapQuick}/${second.overlapAi}/${second.overlapLm} scrollW=${second.scrollW}`,
    );
    /* 토스트가 사라지면 말풍선이 그대로 다시 보인다 */
    for (let i = 0; i < 24; i += 1) { if (!(await p.getByTestId('toast').count())) break; await p.waitForTimeout(300); }
    await p.waitForTimeout(400);
    const afterToast = await p.evaluate(() => {
      const hint = document.querySelector('[data-testid="live-hint"]');
      const hr = hint?.getBoundingClientRect();
      return { topAttr: document.documentElement.getAttribute('data-top-toast'), hint: hint ? { display: getComputedStyle(hint).display, h: Math.round(hr.height), top: Math.round(hr.top) } : null, scrollW: document.documentElement.scrollWidth };
    });
    record(
      `①-${w} 토스트가 사라진 뒤 '위치 공유' 말풍선 복귀(v23.129 ①) — display flex · h ≥ 20 · topAttr 해제 · 넘침 0`,
      afterToast.topAttr === null && afterToast.hint?.display !== 'none' && (afterToast.hint?.h ?? 0) >= 20 && (afterToast.scrollW ?? 999) <= w,
      JSON.stringify(afterToast),
    );
    await shot(p, `01b-second-nudge-after-toast-${w}`);
    await ctx.close();
  }

  /* ② 해외 장소 출처 줄 — 링크 + 대비 (390·360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(900);
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(800); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
    await p.waitForTimeout(900);
    for (let i = 0; i < 20; i += 1) { if ((await p.getByTestId('toast').count()) === 0) break; await p.waitForTimeout(300); }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) await chip.click().catch(() => undefined);
    for (let i = 0; i < 40; i += 1) { if (await p.locator('[data-item-id]').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
    const readSrc = (id, linkId) => p.evaluate(([testid, linkTestid]) => {
      const el = document.querySelector(`[data-testid="${testid}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      const a = el.querySelector(`[data-testid="${linkTestid}"]`);
      const ar = a?.getBoundingClientRect();
      return {
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)),
        sw: el.scrollWidth, cw: el.clientWidth, scrollW: document.documentElement.scrollWidth,
        link: a ? { tag: a.tagName, href: a.getAttribute('href') ?? '', target: a.getAttribute('target') ?? '', rel: a.getAttribute('rel') ?? '', text: a.innerText.trim(), w: ar ? Math.round(ar.width) : null, inButton: Boolean(a.closest('button')) } : null,
      };
    }, [id, linkId]);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const s = await readSrc('item-data-source', 'item-data-source-google');
      record(
        `②-1 ${w}px 해외 장소 카드 출처 줄(v23.129 ②) — text-ink-soft rgb(78,89,104) · '구글맵에서 확인' <a> 구글맵 검색 딥링크(target _blank · noreferrer · 버튼 밖) · 12px 1줄 · 잘림 0 · 넘침 0`,
        Boolean(s) && s?.text === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && s?.fs === 12 && s?.color === 'rgb(78, 89, 104)' && s?.lines === 1 && (s?.h ?? 99) <= 18 && (s?.sw ?? 9999) <= (s?.cw ?? 0) + 1 &&
          s?.link?.tag === 'A' && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/.test(s?.link?.href ?? '') && s?.link?.target === '_blank' && /noreferrer/.test(s?.link?.rel ?? '') && s?.link?.text === '구글맵에서 확인' && s?.link?.inButton === false &&
          (s?.scrollW ?? 999) <= w,
        s ? `"${s.text}" fs=${s.fs} color=${s.color} h=${s.h} lines=${s.lines} sw/cw=${s.sw}/${s.cw} · link=${s.link?.tag} href=${(s.link?.href ?? '').slice(0, 64)}… target=${s.link?.target} inButton=${s.link?.inButton} w=${s.link?.w}` : '출처 줄 없음',
      );
      if (w === 390) await shot(p, '02-overseas-link-390');
      if (w === 360) await shot(p, '02b-overseas-link-360');
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    const editBtn = p.getByTestId('item-edit').first();
    if (await editBtn.count()) await editBtn.click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const s = await readSrc('place-data-source', 'place-data-source-google');
      record(
        `②-2 ${w}px 해외 장소 상세 출처 줄(v23.129 ②) — text-ink-soft · '구글맵에서 확인' 구글맵 검색 딥링크 · 12px 1줄 · 잘림 0 · 넘침 0`,
        Boolean(s) && s?.text === 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' && s?.fs === 12 && s?.color === 'rgb(78, 89, 104)' && s?.lines === 1 && (s?.h ?? 99) <= 18 && (s?.sw ?? 9999) <= (s?.cw ?? 0) + 1 &&
          s?.link?.tag === 'A' && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/.test(s?.link?.href ?? '') && s?.link?.target === '_blank' && s?.link?.text === '구글맵에서 확인' && (s?.scrollW ?? 999) <= w,
        s ? `"${s.text}" fs=${s.fs} color=${s.color} h=${s.h} lines=${s.lines} sw/cw=${s.sw}/${s.cw} · href=${(s.link?.href ?? '').slice(0, 70)}…` : '상세 출처 줄 없음',
      );
      if (w === 390) await shot(p, '02c-overseas-link-detail-390');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ③ 05-guest-save-sheet 문구 압축 (390·360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize) }; };
        return {
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
          note: one('guest-sheet-steps-note'), steps: one('guest-sheet-steps'), next: one('guest-sheet-next-step'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'), prog: one('guest-sheet-progress'),
          count12: ((dlg?.innerText ?? '').match(/1\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      const noteLines = S.note ? Math.round(S.note.h / 17) : 0;
      record(
        `③-${w} 05-guest-save-sheet 문구 압축(v23.129 ③) — 13px 안내 '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'(390 1줄 h ≤ 18) · 경로 '다운로드 › moaplan-backup-날짜.json' / \"마이 › '백업 파일에서 복원'\" · 진행 박스(칩·알약) 유지 · 시트 h ≤ 743 · 스크롤 0 · 1/2×3 · 넘침 0`,
        Boolean(S.note && S.steps && S.next && S.path && S.backup && S.prog) && S.note?.text === '복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료' && S.note?.fs === 13 &&
          (w === 360 ? S.note.h <= 36 : S.note.h <= 18) &&
          /^다운로드 › moaplan-backup-날짜\.json\s?마이 › '백업 파일에서 복원'$/.test(S.path?.text ?? '') && !/백업 저장 →/.test(S.path?.text ?? '') && !/로그인 →/.test(S.path?.text ?? '') &&
          S.prog?.text === '계정으로 옮기기 1/2 — 백업 저장' && S.steps?.text.includes('1/2 백업 저장') &&
          S.count12 === 3 && (S.h ?? 9999) <= 743 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w,
        `h=${S.h} scroll=${S.scrollH}/${S.clientH} · note "${S.note?.text}" ${S.note?.fs}px h=${S.note?.h} (${noteLines}줄) · path "${S.path?.text}" · prog "${S.prog?.text}" · 1/2×${S.count12} · scrollW=${S.scrollW}`,
      );
      if (w === 390) await shot(p, '03-guest-sheet-compact-390');
      if (w === 360) await shot(p, '03b-guest-sheet-compact-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ④ Open Graph · Twitter 메타 (head) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    const M = await p.evaluate(() => {
      const prop = (k) => document.head.querySelector(`meta[property="${k}"]`)?.getAttribute('content') ?? null;
      const name = (k) => document.head.querySelector(`meta[name="${k}"]`)?.getAttribute('content') ?? null;
      return {
        type: prop('og:type'), site: prop('og:site_name'), locale: prop('og:locale'), title: prop('og:title'), desc: prop('og:description'), url: prop('og:url'), image: prop('og:image'),
        iw: prop('og:image:width'), ih: prop('og:image:height'), alt: prop('og:image:alt'), card: name('twitter:card'), tt: name('twitter:title'), td: name('twitter:description'), ti: name('twitter:image'), t: document.title, d: name('description'),
      };
    });
    const okMeta = M.type === 'website' && M.site === '모아플랜' && M.locale === 'ko_KR' && M.title === '모아플랜 - 링크로 함께 짜는 모임·여행 일정' &&
      M.desc === '장소 투표 · 지도 · N빵 정산을 일정 한곳에. 링크 하나로 일행과 함께 짜요.' && M.url === 'https://moaplan-app.vercel.app/' && M.image === 'https://moaplan-app.vercel.app/icon-512.png' &&
      M.iw === '512' && M.ih === '512' && Boolean(M.alt) && M.card === 'summary' && M.tt === M.title && M.td === M.desc && M.ti === M.image && /모아플랜/.test(M.t ?? '') && Boolean(M.d);
    record('④ 공유 링크 OG·Twitter 메타(head) — og 10종 + twitter 4종 · 절대 URL(vercel) · 기존 title/description 유지', okMeta, JSON.stringify(M));
    await ctx.close();
  }

  /* ⑤ 지도 저작권 표기 대비 (OSM 기본 지도) */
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
      if (await p.locator('[data-map-scope]').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(1200);
    const A = await p.evaluate(() => {
      const attr = document.querySelector('.leaflet-control-attribution');
      const zoom = document.querySelector('.leaflet-control-zoom');
      if (!attr) return null;
      const cs = getComputedStyle(attr);
      const ar = attr.getBoundingClientRect();
      const zr = zoom ? zoom.getBoundingClientRect() : null;
      const link = attr.querySelector('a');
      return { bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), lh: cs.lineHeight, shadow: cs.boxShadow, linkColor: link ? getComputedStyle(link).color : null, gap: zr ? Math.round(ar.top - zr.bottom) : null };
    });
    record(
      '⑤ 지도 저작권 표기 대비(v23.129 ⑤) — 배경 rgba(255,255,255,0.94) · 글자 rgb(47,57,71) · 9px/12px · 그림자 · +/− 와 간격 ≥ 16px',
      Boolean(A) && A?.bg === 'rgba(255, 255, 255, 0.94)' && A?.color === 'rgb(47, 57, 71)' && A?.fs === 9 && A?.lh === '12px' && A?.shadow !== 'none' && A?.linkColor === 'rgb(47, 57, 71)' && (A?.gap ?? -1) >= 16,
      A ? `bg=${A.bg} color=${A.color} link=${A.linkColor} fs=${A.fs}/${A.lh} gap=${A.gap} shadow=${A.shadow.slice(0, 28)}` : '저작권 표기 없음',
    );
    await shot(p, '05-map-attribution-contrast-390');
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
console.log(`\n==== v23.129 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
