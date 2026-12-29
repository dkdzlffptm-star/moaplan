/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.105 제3자 외부 평가 후보 3항목의 실제 화면
 *   ① 페이월 무료 문구 다이어트(4곳 → 2곳) — '지금 무료' 2곳(가격 박스 + CTA 칩)만 · 기준 줄 '지금 베타 · 이 기기만' 1줄 ·
 *      CTA '결제 없이 30일 체험 켜기'(v23.126 ⑤ — 무료 0 · 결제 없이 포함) · 칩 '실결제 없음' · 노트 '누르면 바로 켜져요' ·
 *      아코디언 펼침 끝까지 스크롤 시 약관 마지막 줄이 고정 CTA 위로 ≥12px · pt 10px/pb 16px · 넘침 0
 *   ② 게스트 저장 시트 상단 설명 축약 — '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요' 13px ·
 *      390·360 모두 2줄(h≤38) · 시트 h≤743 · 스크롤 0 · '자세히 보기' 안 원래 사실 문장 유지
 *   ③ 공유 시트 상단 설명 1줄 — 부제 '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' 1줄(h≤22) · 링크 패널 설명
 *      '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.' 1줄(h≤18) · 390·360 · 넘침 0
 *   ④ 버전 0.8.126 (v23.126) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23106
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23106');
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
const LINE = (sel) => `(() => { const el = document.querySelector('${sel}'); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; return { text: (el.innerText || '').replace(/\\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), lines: Math.max(1, Math.round(r.height / lh)), sw: el.scrollWidth, cw: el.clientWidth }; })()`;

try {
  /* ① 페이월 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const P = await p.evaluate(() => {
        const q = (s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), lines: Math.max(1, Math.round(r.height / lh)) }; };
        const dlg = document.querySelector('[role="dialog"]');
        const flat = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          now: q('[data-testid="pro-status-now"]'),
          launch: q('[data-testid="pro-status-launch"]'),
          cta: q('[data-testid="pro-trial-start"]'),
          chip: q('[data-testid="pro-cta-beta-chip"]'),
          note: q('[data-testid="pro-beta-note"]'),
          option: q('[data-testid="pro-option-team"]'),
          nowFree: (flat.match(/지금 무료/g) ?? []).length,
          ctaNoFree: /무료/.test(q('[data-testid="pro-trial-start"]')?.text ?? ''),
          ctaNoPay: /결제 없이/.test(q('[data-testid="pro-trial-start"]')?.text ?? ''),
          nowFreeWord: /무료/.test(q('[data-testid="pro-status-now"]')?.text ?? ''),
          chipFree: /실결제·자동 전환 없음/.test(q('[data-testid="pro-cta-beta-chip"]')?.text ?? ''),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 390px 페이월 무료 문구 다이어트(v23.110 ① · v23.126 ⑤ CTA 조건 명시) — '지금 무료' 1곳(가격 박스)만 · 칩 '실결제 없음' · 기준 줄 '지금 베타 · 이 기기만' 1줄(h≤16) · CTA '결제 없이 30일 체험 켜기' · 노트 '누르면 바로 켜져요' · 넘침 0`,
        Boolean(P.now && P.cta && P.chip && P.note) &&
          P.nowFree === 1 && P.nowFreeWord === false && P.ctaNoFree === false && P.ctaNoPay === true && P.chipFree === true &&
          P.now?.text === '지금 베타 · 이 기기만' && P.now?.lines === 1 && (P.now?.h ?? 99) <= 16 &&
          P.cta?.text === '결제 없이 30일 체험 켜기' && (P.cta?.h ?? 0) >= 46 &&
          P.chip?.text === '실결제·자동 전환 없음' && P.note?.text .startsWith('누르면 바로 켜져요') &&
          /^팀 패스 지금 무료 출시 후 3,900원 일정 1건 · 30일$/.test(P.option?.text ?? '') &&
          (P.scrollW ?? 999) <= w,
        P.now ? `'지금 무료' ${P.nowFree}곳 · now "${P.now.text}" h=${P.now.h} lines=${P.now.lines} · cta "${P.cta?.text}" h=${P.cta?.h} · chip "${P.chip?.text}" · note "${P.note?.text}" · scrollW=${P.scrollW}` : '페이월 없음',
      );
      /* 아코디언 펼침 → 끝까지 스크롤: 약관 마지막 줄이 고정 CTA 위로 12px+ 여유 (390·360) */
      await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
      await p.waitForTimeout(350);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(400);
      const A = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const terms = document.querySelector('[data-testid="pro-terms-accordion"]');
        const tail = document.querySelector('[data-testid="pro-terms-group-data"]');
        const sticky = dlg?.querySelector('.sticky.-bottom-5');
        const b = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
        const scs = sticky ? getComputedStyle(sticky) : null;
        return { dlgScroll: dlg ? { top: Math.round(dlg.scrollTop), max: dlg.scrollHeight - dlg.clientHeight } : null, tail: b(tail), sticky: b(sticky), pt: scs?.paddingTop ?? null, pb: scs?.paddingBottom ?? null, scrollW: document.documentElement.scrollWidth };
      });
      const gap = A.tail && A.sticky ? A.sticky.top - A.tail.bottom : null;
      record(
        `①-${w} 페이월 아코디언 펼침 — 끝까지 스크롤 시 약관 마지막 줄 아래 여유 ≥12px · 고정 CTA pt 10px · pb 16px · 넘침 0`,
        Boolean(A.sticky && A.tail) && A.dlgScroll?.top === A.dlgScroll?.max && (gap ?? -1) >= 12 && A.pt === '10px' && A.pb === '16px' && (A.scrollW ?? 999) <= w,
        A.sticky ? `scroll ${A.dlgScroll?.top}/${A.dlgScroll?.max} · tail bottom=${A.tail?.bottom} ≤ sticky top=${A.sticky?.top} (여유 ${gap}px) · pt=${A.pt} pb=${A.pb} · scrollW=${A.scrollW}` : '아코디언 없음',
      );
      await shot(p, w === 360 ? '02-paywall-example-360' : '02-paywall-example-390');
      /* 다음 뷰포트를 위해 아코디언을 접고 맨 위로 */
      await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* ② 게스트 저장 시트 상단 설명 축약 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const gwt = p.getByTestId('guest-warning-toggle');
    if (await gwt.count()) { await gwt.first().click().catch(() => undefined); await p.waitForTimeout(450); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const G = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const sum = document.querySelector('[data-testid="guest-save-summary"]');
        const title = sum?.querySelector('p');
        const more = document.querySelector('[data-testid="guest-sheet-more"]');
        if (!dlg || !title || !more) return null;
        const r = title.getBoundingClientRect();
        const cs = getComputedStyle(title);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        return {
          text: (title.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)),
          dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight,
          moreOpen: more.hasAttribute('open'), hasWhere: /어디에 저장되나요/.test(dlg.innerText ?? ''), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `②-${w} 게스트 저장 시트 상단 설명 축약 — '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요' 13px · 2줄(h≤38) · 자세히 보기 접힘 · 시트 h≤743 · 스크롤 0 · 넘침 0`,
        Boolean(G) && G?.text === '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요' && G?.fs === 13 && G?.lines === 2 && (G?.h ?? 99) <= 38 && G?.moreOpen === false && G?.hasWhere === false && (G?.dlgH ?? 9999) <= 743 && (G?.scrollH ?? 9999) <= (G?.clientH ?? 0) + 1 && (G?.scrollW ?? 999) <= w,
        G ? `"${G.text}" fs=${G.fs} h=${G.h} lines=${G.lines} · dlg h=${G.dlgH} scroll=${G.scrollH}/${G.clientH} · open=${G.moreOpen} · scrollW=${G.scrollW}` : '게스트 시트 없음',
      );
      if (w === 390) {
        await shot(p, '03-guest-sheet-390');
        /* 자세히 보기 펼침 → 원래 사실 문장 유지 */
        await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
        await p.waitForTimeout(400);
        const D = await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return d ? { hasRisk: /브라우저 기록·사이트 데이터 삭제, 기기 변경, 시크릿 창을 닫으면 사라져요/.test(d.innerText ?? ''), scrollH: d.scrollHeight, clientH: d.clientHeight } : null; });
        record('②-more 자세히 보기 펼침 — 원래 사실 문장(브라우저 기록·사이트 데이터 삭제, 기기 변경, 시크릿 창…) 유지', Boolean(D) && D?.hasRisk === true, `risk=${D?.hasRisk} scroll=${D?.scrollH}/${D?.clientH}`);
        await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    await ctx.close();
  }

  /* ③ 공유 시트 상단 설명 1줄 (390 / 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.getByTestId('plan-share').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        if (!dlg) return null;
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), fs: parseFloat(cs.fontSize), lines: Math.max(1, Math.round(r.height / lh)) }; };
        const sub = [...dlg.querySelectorAll('p')].find((e) => /링크를 아는 사람은/.test(e.innerText));
        const panel = dlg.querySelector('[data-testid="share-link-panel"]');
        const desc = panel ? [...panel.querySelectorAll('p')].find((e) => !/링크로 초대/.test(e.innerText)) : null;
        const btn = panel?.querySelector('[data-testid="share-native"]');
        return { sub: box(sub), desc: box(desc), btn: box(btn), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `③-${w} 공유 시트 상단 설명 한 줄 — 부제 '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' 1줄(h≤22) · 링크 패널 '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.' 1줄(h≤18) · '카톡·문자로 링크 보내기' 버튼 top ≤ 245 · 넘침 0`,
        Boolean(S?.sub && S?.desc && S?.btn) &&
          S?.sub?.text === '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' && S?.sub?.lines === 1 && (S?.sub?.h ?? 99) <= 22 &&
          S?.desc?.text === '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.' && S?.desc?.lines === 1 && (S?.desc?.h ?? 99) <= 18 &&
          /카톡·문자로 링크 보내기/.test(S?.btn?.text ?? '') && (S?.btn?.top ?? 999) <= 245 && (S?.scrollW ?? 999) <= w,
        S?.sub ? `sub "${S.sub.text}" h=${S.sub.h} lines=${S.sub.lines} · desc "${S.desc?.text}" h=${S.desc?.h} lines=${S.desc?.lines} · btn top=${S.btn?.top} · scrollW=${S.scrollW}` : '공유 시트 없음',
      );
      await shot(p, w === 360 ? '04-share-sheet-360' : '04-share-sheet-390');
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
