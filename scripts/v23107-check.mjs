/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.106 제3자 외부 평가 후보 3항목의 실제 화면
 *   ① 05c 견본 리포트 하단 '무료' 반복 정리 — '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.'
 *      12px ink-soft(rgb(78,89,104)) · '지금은 전부 무료예요' 0 · 390 한 줄(h≤24) · 360 ≤2줄(h≤40) · 넘침 0
 *   ② 모달 딤 대비 강화 — 페이월(Modal)·게스트 저장 시트(Modal) 오버레이 rgba(11,18,32,0.7)(v23.110 ②: 60→70%) + blur 4px ·
 *      공유 시트(Sheet) 오버레이 rgba(11,18,32,0.65)(v23.110 ②: 55→65%) + blur 4px
 *   ③ 00-home 360×800 오사카 카드 상단 배지 정렬 — '투표 전'·'초대 전' 한 줄(같은 top) · '예시' 알약 메타 첫 줄 · 카드 h ≤ 130 ·
 *      390px 에서는 기본 간격(gap-x 6/8px) 그대로(회귀 0)
 *   ④ 버전 0.8.126 (v23.126) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23107
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23107');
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
const NEW_FOOTER = '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.';

try {
  /* ① 05c 견본 리포트 하단 '무료' 반복 정리 (390 / 360) */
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
        const el = document.querySelector('[data-testid="sample-preview-footer"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        const sheet = document.querySelector('[data-testid="sample-preview-sheet"]');
        const dlg = sheet?.closest('[role="dialog"]');
        const overflowX = dlg ? dlg.scrollWidth > dlg.clientWidth + 1 : null;
        return {
          text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color,
          h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)), right: Math.round(r.right),
          old: /지금은 전부 무료예요/.test(sheet?.innerText ?? ''), overflowX,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05c 견본 리포트 하단 무료 반복 정리 — '${NEW_FOOTER}' 12px ink-soft · '지금은 전부 무료예요' 0 · ${w === 390 ? '한 줄(h≤24)' : '≤2줄(h≤40)'} · 넘침 0`,
        Boolean(S) && S?.text === NEW_FOOTER && S?.fs === 12 && /rgb\(78, 89, 104\)/.test(S?.color ?? '') && S?.old === false && (w === 390 ? S?.lines === 1 && (S?.h ?? 99) <= 24 : (S?.lines ?? 9) <= 2 && (S?.h ?? 99) <= 40) && (S?.right ?? 999) <= w && S?.overflowX === false && (S?.scrollW ?? 999) <= w,
        S ? `"${S.text}" fs=${S.fs} ${S.color} h=${S.h} lines=${S.lines} old=${S.old} overflowX=${S.overflowX} scrollW=${S.scrollW}` : '견본 리포트 없음',
      );
      if (w === 390) await shot(p, '01-sample-report-390');
      if (w === 360) await shot(p, '01-sample-report-360');
    }
    await ctx.close();
  }

  /* ② 모달 딤 대비 강화 — 페이월(Modal · 0.7 + blur 4px) / 게스트 저장 시트(Modal) / 공유 시트(Sheet · 0.65 + blur 4px) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const payOverlay = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const o = dlg.parentElement; const cs = getComputedStyle(o);
      return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none' };
    });
    record(
      '②-paywall 페이월 모달 딤 — 오버레이 rgba(11,18,32,0.7)(v23.110 ②) + backdrop blur 4px',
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
    const sheetOverlay = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const o = dlg.parentElement; const cs = getComputedStyle(o);
      return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none' };
    });
    record(
      '②-guest-sheet 게스트 저장 시트(모달) 딤 — 오버레이 rgba(11,18,32,0.7) + blur 4px · 뒤 마이 노란 경고 배너 비침 완화',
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
    const shareOverlay = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const o = dlg.parentElement; const cs = getComputedStyle(o);
      return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none' };
    });
    record(
      '②-share 공유 시트(Sheet) 딤 — 오버레이 rgba(11,18,32,0.65)(v23.110 ②) + backdrop blur 4px',
      Boolean(shareOverlay) && /rgba\(11, 18, 32, 0\.65\)/.test(shareOverlay.bg ?? '') && /blur\(4px\)/.test(shareOverlay.blur ?? ''),
      shareOverlay ? `bg=${shareOverlay.bg} blur=${shareOverlay.blur}` : '오버레이 없음',
    );
    await ctx.close();
  }

  /* ③ 00-home 360×800 오사카 카드 배지 정렬 (360 / 390) */
  {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    for (let i = 0; i < 15; i += 1) {
      const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
      if (cards > 0) break;
      await p.waitForTimeout(600);
    }
    await p.waitForTimeout(900);
    for (const [w, h] of [[360, 800], [390, 844]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(550);
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(450);
      const C = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
        const card = cards.find((c) => /오사카/.test(c.querySelector('h3')?.innerText ?? '')) ?? cards[0];
        if (!card) return null;
        const R = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
        const poll = card.querySelector('[data-testid="plan-card-poll-zero"]') ?? card.querySelector('[data-testid="plan-card-poll-badge"]');
        const people = card.querySelector('[data-testid="plan-card-people-zero"]') ?? card.querySelector('[data-testid="plan-card-people-badge"]');
        const ex = card.querySelector('[data-testid="plan-example-badge"]');
        const meta = ex?.parentElement ?? null;
        const cluster = poll?.parentElement ?? null;
        const b = R(card);
        return {
          title: card.querySelector('h3')?.innerText ?? '', cardH: b?.h ?? null,
          poll: R(poll), people: R(people), sameRow: poll && people ? Math.abs(R(poll).t - R(people).t) <= 2 : null,
          clusterGap: cluster ? getComputedStyle(cluster).columnGap : null,
          ex: R(ex), meta: R(meta), exSameLine: ex && meta ? Math.abs(R(ex).t - R(meta).t) <= 4 : null,
          metaGap: meta ? getComputedStyle(meta).columnGap : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `③-${w} 00-home 오사카 카드 배지 정렬 — '투표 전'·'초대 전' 한 줄(같은 top) · '예시' 알약 메타 첫 줄 · 카드 h ≤ 130 · ${w === 360 ? '간격 gap-x 4px로 축소' : '390 기본 간격(6/8px) 유지'} · 넘침 0`,
        Boolean(C) && C.sameRow === true && C.exSameLine === true && (C.cardH ?? 999) <= 130 && (C.scrollW ?? 999) <= w &&
          (w === 360 ? C.clusterGap === '4px' && C.metaGap === '4px' : C.clusterGap === '6px' && C.metaGap === '8px'),
        C ? `"${C.title}" card h=${C.cardH} · poll t=${C.poll?.t} l=${C.poll?.l}~${C.poll?.r} · people t=${C.people?.t} l=${C.people?.l}~${C.people?.r} sameRow=${C.sameRow} · 예시 t=${C.ex?.t} l=${C.ex?.l}~${C.ex?.r} meta t=${C.meta?.t} exSameLine=${C.exSameLine} · gap cluster=${C.clusterGap} meta=${C.metaGap} · scrollW=${C.scrollW}` : '오사카 카드 없음',
      );
      await shot(p, `03-home-card-${w}`);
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
