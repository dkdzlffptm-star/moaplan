/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.107 제3자 외부 평가 후보 3항목의 실제 화면
 *   ① 05c 견본 모달 CTA '결제 없이 30일 체험 켜기' — 페이월 CTA 와 같은 용어 · 40px · 한 줄 · '무료로 써 보기' 0 · 390/360
 *   ② 모달·시트 딤·블러 한 단계 더 — 페이월(Modal) rgba(11,18,32,0.7) + blur 4px · 게스트 저장 시트(Modal) · 공유 시트(Sheet) 0.65 + blur 4px
 *   ③ 지도 하단 안내 1줄 압축(③ 항목, 구글맵 요청 차단) — 폴백 상자 한 줄(고지 13px 왼쪽 + 지도 안내 토글·출처 배지 오른쪽) ·
 *      카드 h ≤ 44 · 파란 구글맵 동선 버튼 0(외부 지도 길찾기 알약 36px 로 통일) · map-note h ≤ 100/120 · 펼침 배지 4개 한 줄
 *   ④ 버전 0.8.126 (v23.126) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23108
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23108');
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
const NEW_CTA = '결제 없이 30일 체험 켜기';
const overlayOf = () => {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return null;
  const o = dlg.parentElement;
  const cs = getComputedStyle(o);
  return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none' };
};

try {
  /* ① 05c 견본 모달 CTA '결제 없이 30일 체험 켜기' (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    /* v23.150 ① — 견본 버튼은 접이식 '무료 비교 · 베타 조건 · 견본 보기'(pro-terms-accordion) 안으로 접혔다. 열고 누른다. */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
    await p.waitForTimeout(350);
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(350);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(700);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="sample-preview-try-pass"]');
        const done = document.querySelector('[data-testid="sample-preview-done"]');
        const sheet = document.querySelector('[data-testid="sample-preview-sheet"]');
        const dlg = sheet?.closest('[role="dialog"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const dr = done?.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        const tn = [...el.childNodes].find((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
        let textH = 0;
        if (tn) {
          const rg = document.createRange();
          rg.selectNodeContents(tn);
          textH = rg.getBoundingClientRect().height;
        }
        return {
          text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
          h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize),
          lines: textH ? Math.max(1, Math.round(textH / lh)) : Math.max(1, Math.round(r.height / lh)),
          sameRow: dr ? Math.abs(dr.top - r.top) <= 2 : false,
          old: /무료로 써 보기/.test(sheet?.innerText ?? ''),
          overflowX: dlg ? dlg.scrollWidth > dlg.clientWidth + 1 : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05c 견본 모달 CTA — '${NEW_CTA}' · 페이월 용어 통일 · 닫기와 나란히 · 40px · 한 줄 · '무료로 써 보기' 0 · 넘침 0`,
        Boolean(S) && S?.text === NEW_CTA && S?.h >= 40 && S?.h <= 44 && S?.sameRow === true && S?.lines === 1 && S?.old === false && (S?.right ?? 999) <= w && S?.overflowX === false && (S?.scrollW ?? 999) <= w,
        S ? `"${S.text}" h=${S.h} fs=${S.fs} lines=${S.lines} sameRow=${S.sameRow} old=${S.old} right=${S.right} scrollW=${S.scrollW}` : 'CTA 없음',
      );
      await shot(p, `01-sample-cta-${w}`);
    }
    await ctx.close();
  }

  /* ② 모달·시트 딤·블러 한 단계 더 — Modal 0.7 + blur 4px / Sheet 0.65 + blur 4px */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const payOverlay = await p.evaluate(overlayOf);
    record(
      '②-paywall 페이월 모달 딤 — 오버레이 rgba(11,18,32,0.7)(v23.110 ②: 60→70%) + backdrop blur 4px',
      Boolean(payOverlay) && /rgba\(11, 18, 32, 0\.7\)/.test(payOverlay.bg ?? '') && /blur\(4px\)/.test(payOverlay.blur ?? ''),
      payOverlay ? `bg=${payOverlay.bg} blur=${payOverlay.blur}` : '오버레이 없음',
    );
    await shot(p, '02-paywall-overlay-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);

    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const gwt = p.getByTestId('guest-warning-toggle');
    if (await gwt.count()) { await gwt.first().click().catch(() => undefined); await p.waitForTimeout(450); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
    const sheetOverlay = await p.evaluate(overlayOf);
    record(
      '②-guest-sheet 게스트 저장 시트(모달) 딤 — 오버레이 rgba(11,18,32,0.7) + blur 4px · 뒤 마이 노란 경고 배너 잔상 완화',
      Boolean(sheetOverlay) && /rgba\(11, 18, 32, 0\.7\)/.test(sheetOverlay.bg ?? '') && /blur\(4px\)/.test(sheetOverlay.blur ?? ''),
      sheetOverlay ? `bg=${sheetOverlay.bg} blur=${sheetOverlay.blur}` : '오버레이 없음',
    );
    await p.locator('[data-testid="guest-sheet-login-fold"] summary').click().catch(() => undefined);
    await p.waitForTimeout(450);
    await shot(p, '02-guest-sheet-login-open-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);

    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const hero = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
    if (await hero.count()) { await hero.click().catch(() => undefined); await p.waitForTimeout(2200); }
    await p.getByTestId('plan-share').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const shareOverlay = await p.evaluate(overlayOf);
    record(
      '②-share 공유 시트(Sheet) 딤 — 오버레이 rgba(11,18,32,0.65)(v23.110 ②: 55→65%) + backdrop blur 4px',
      Boolean(shareOverlay) && /rgba\(11, 18, 32, 0\.65\)/.test(shareOverlay.bg ?? '') && /blur\(4px\)/.test(shareOverlay.blur ?? ''),
      shareOverlay ? `bg=${shareOverlay.bg} blur=${shareOverlay.blur}` : '오버레이 없음',
    );
    await ctx.close();
  }

  /* ③ 지도 하단 안내 1줄 압축 (국내 OSM 폴백 · 구글맵 요청 차단) */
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
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, title: el.getAttribute('title') ?? '' };
      };
      return {
        active: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        note: one('map-note'), block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
        link: one('map-google-route'), ext: one('map-external-directions'), detail: one('map-note-detail'), limit: one('map-transit-limit'),
        body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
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
      const inBlock = Boolean(M.block && M.notice && M.toggle && M.source) && M.notice.t >= M.block.t - 1 && M.source.b <= M.block.b + 1 && M.toggle.t >= M.block.t - 1;
      record(
        `③-${w} 지도 하단 안내 1줄 압축 — 폴백 상자 h ≤ 56 안에 고지(13px 왼쪽) + 지도 안내 토글·출처 배지(오른쪽 같은 줄) · 파란 구글맵 버튼 0 · map-note h ≤ ${w === 390 ? 125 : 135} · 외부 지도 길찾기 알약 36px · 넘침 0`,
        M.active === 'basic' && Boolean(M.block && M.notice && M.toggle && M.source && M.ext && M.detail && M.limit) && (M.block?.h ?? 999) <= 56 && centered && inBlock &&
          (M.notice?.w ?? 99) <= 1 && /기본 지도로 보는 중/.test(M.notice?.text ?? '') && /구글맵이 지금 안 떠서예요/.test(M.notice?.title ?? '') &&
          (M.toggle?.text ?? '') === '지도 안내' && (M.toggle?.h ?? 99) <= 30 && /^지도 · (OSM|Google|Kakao|구글|카카오)$/.test(M.source?.text ?? '') && (M.source?.r ?? 9999) <= w && (M.toggle?.r ?? 9999) <= (M.source?.l ?? 0) + 1 &&
          M.link === null && (M.ext?.h ?? 0) === 36 && /외부 지도 길찾기/.test(M.ext?.text ?? '') && M.ext?.r <= w && /^구간 탭 시 길찾기$/.test(M.detail?.text ?? '') &&
          M.body === false && (M.note?.h ?? 999) <= (w === 390 ? 125 : 135) && M.scrollW <= w,
        M.block ? `active=${M.active} · 상자 ${M.block.w}×${M.block.h}@${M.block.t} · 고지 "${M.notice?.text}" fs=${M.notice?.fs} r=${M.notice?.r} · 토글 "${M.toggle?.text}" h=${M.toggle?.h} l=${M.toggle?.l} · 배지 "${M.source?.text}" l=${M.source?.l} r=${M.source?.r} · 파란 링크=${M.link ? '있음' : '없음'} · 길찾기 ${M.ext?.w}×${M.ext?.h} · map-note h=${M.note?.h} · scrollW=${M.scrollW}` : `폴백 상자 없음(active=${M.active})`,
      );
      await shot(p, `03-map-one-line-${w}`);
      if (w === 390) {
        await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
        await p.waitForTimeout(500);
        const O = await readNote();
        const oneRow = O.badges.length === 4 && O.badges.every((t) => Math.abs(t - O.badges[0]) <= 8);
        record(
          '③-펼침 지도 메타 — 배지 4개 한 줄 · 안내 접기 · map-note h ≤ 185(v23.126 ③ 간격 +8px) · 늘린 안내 상자에서도 파란 링크 0 유지 · 넘침 0',
          O.body === true && (O.toggle?.text ?? '') === '안내 접기' && oneRow && (O.note?.h ?? 999) > (M.note?.h ?? 0) && (O.note?.h ?? 999) <= 185 && O.link === null && Boolean(O.ext) && O.scrollW <= 390,
          `map-note ${M.note?.h} → ${O.note?.h}px · 배지 top=${O.badges.join('/')} oneRow=${oneRow} · toggle "${O.toggle?.text}" · 파란 링크=${O.link ? '있음' : '없음'} · scrollW=${O.scrollW}`,
        );
        await shot(p, '03-map-one-line-open-390');
        await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
        await p.waitForTimeout(350);
      }
    }
    await ctx.close();
  }

  /* ④ 버전 */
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
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑤ pageerror */
  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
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
