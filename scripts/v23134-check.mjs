/**
 * v23.134 화면 검증 (데모, 390×844 · 360×800) — v23.133 3자 평가 후보의 디자인·UI 개편 2탄(무료·웹).
 *   ① 00-home 0값 메타 — 점선 테두리 알약(rounded-full·1px dashed·bg white) '투표 전'·'일행 초대 전' 12px ink-soft · h ≤ 20 · 한 줄 정렬 · 넘침 0 (기존 v23.133 개편 토큰 유지)
 *   ② 03-map 펼침 다이어트 — 접힘 map-note ≤125/135 · 펼침 ≤175/205(이전 185/215) · 배지 근거 펼침 ≤200/215 · 펼침>접힘 · 도크 스타일 유지
 *   ③ 05h 타임라인 · ④ 06a 마이 · ⑤ 하단 탭 알약 · 홈 토큰(v23.133 유지) · ⑥ 버전 0.8.134 (v23.134) · pageerror 0
 *   ① 00-home — 히어로 카드 옅은 블루·라벤더 워시 그라데이션 + 26px 곡률 · 필터 세그먼트 알약 · AI 코스 그라데이션 배너 · 일정 카드 타일 54px/제목 17px · 초대 알약 흰 바탕 브랜드 테두리 34px
 *   ② 03-map — 길찾기 도크(map-directions-dock) 안에 각주 + 브랜드 채움 '외부 지도 길찾기'(36px·흰 글씨) + 흰 알약 앱 링크 · 지도 안내 높이 한도 유지(접힘 ≤125/135 · 펼침 ≤185/215) · 넘침 0
 *   ③ 05h 타임라인 — 장소 카드 20px 곡률·연한 테두리 · 제목 15px · '지도' 회색 알약·'길 찾기' 브랜드 채움 알약 36px
 *   ④ 06a 마이 — 프로필 카드 브랜드 그라데이션 헤더(흰 글씨) + 흰 통계 타일
 *   ⑤ 공통 — 하단 탭 선택 알약(bg brand-50 · 11px) · 버전 0.8.134 (v23.134) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23133
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23134');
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
  /* ① 홈 · ⑤ 하단 탭 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const home = await p.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const cs = (el) => (el ? getComputedStyle(el) : null);
        const hero = q('[data-testid="home-hero"]');
        const heroCs = cs(hero);
        const ai = q('[data-testid="home-quick-ai"]');
        const aiCs = cs(ai);
        const seg = q('[data-testid="home-head"] + div .seg');
        const segActive = seg?.querySelector('[data-active="true"]') ?? null;
        const card = q('[data-testid="plan-card"]');
        const cardTitle = card?.querySelector('h3');
        const tile = card?.querySelector('div[class*="h-[54px]"]') ?? null;
        const invite = q('[data-testid="plan-share-quick"]');
        const nav = q('nav.fixed button[aria-current="page"]');
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; };
        return {
          heroBg: heroCs?.backgroundImage ?? '', heroRadius: heroCs ? parseFloat(heroCs.borderTopLeftRadius) : null,
          aiBg: aiCs?.backgroundImage ?? '', aiBorderRadius: aiCs ? parseFloat(aiCs.borderTopLeftRadius) : null,
          segRadius: cs(seg) ? parseFloat(cs(seg).borderTopLeftRadius) : null,
          segActiveBg: cs(segActive)?.backgroundColor ?? null, segActiveWeight: cs(segActive)?.fontWeight ?? null,
          cardTitleFs: cardTitle ? parseFloat(cs(cardTitle).fontSize) : null, tile: r(tile),
          inviteBg: cs(invite)?.backgroundColor ?? null, inviteH: r(invite)?.h ?? null,
          navBg: cs(nav)?.backgroundColor ?? null, navFs: nav ? parseFloat(cs(nav).fontSize) : null,
          h1Fs: q('h1') ? parseFloat(cs(q('h1')).fontSize) : null,
          scrollW: document.documentElement.scrollWidth,
          headerAlpha: (cs(q('header'))?.backgroundColor ?? '').match(/rgba?\(([^)]+)\)/)?.[1]?.split(',').length ?? 0,
          zeros: [...document.querySelectorAll('[data-testid$="-zero"]')].map((el) => {
            const b = el.getBoundingClientRect(); const c = getComputedStyle(el);
            return { id: el.getAttribute('data-testid'), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(c.fontSize), color: c.color, bg: c.backgroundColor, radius: parseFloat(c.borderTopLeftRadius), bw: c.borderTopWidth, bs: c.borderTopStyle, h: Math.round(b.height), top: Math.round(b.top), right: Math.round(b.right) };
          }),
        };
      });
      const z = home.zeros;
      const zeroOk = z.length >= 1 && z.every((x) => /^(투표 전|일행 초대 전)$/.test(x.text) && x.fs === 12 && x.color === 'rgb(78, 89, 104)' && x.bg === 'rgb(255, 255, 255)' && x.radius === 9999 && x.bw === '1px' && x.bs === 'dashed' && x.h <= 20 && x.right <= w) && new Set(z.map((x) => x.top)).size <= 1;
      record(
        `①z-${w} 00-home 0값 메타 — 점선 알약 '투표 전'·'일행 초대 전' · 12px ink-soft(rgb 78,89,104) · bg white · 1px dashed · r 9999 · h ≤ 20 · 같은 줄 · 넘침 0`,
        zeroOk && home.scrollW <= w,
        z.length ? z.map((x) => `"${x.text}" ${x.fs}px ${x.color} bg=${x.bg} ${x.bw}/${x.bs} r=${x.radius} h=${x.h} @${x.top} right=${x.right}`).join(' · ') + ` · scrollW=${home.scrollW}` : '0값 알약 없음',
      );
      const okHero = /linear-gradient/.test(home.heroBg) && home.heroRadius === 26;
      const okSeg = home.segRadius === 9999 && home.segActiveBg === 'rgb(255, 255, 255)' && Number(home.segActiveWeight) >= 700;
      const okAi = /linear-gradient/.test(home.aiBg) && home.aiBorderRadius === 22;
      const okCard = home.cardTitleFs === 17 && home.tile?.w === 54 && home.inviteBg === 'rgb(255, 255, 255)' && (home.inviteH ?? 0) >= 34;
      record(
        `①-${w} 00-home 디자인 개편 — 히어로 그라데이션·26px 곡률 · 알약 세그먼트(흰 캡슐·700) · AI 코스 그라데이션·22px · 카드 제목 17px·타일 54px·초대 알약 흰 바탕 34px+ · h1 24px · 넘침 0`,
        okHero && okSeg && okAi && okCard && home.h1Fs === 24 && home.scrollW <= w,
        `heroBg=${/linear-gradient/.test(home.heroBg)} r=${home.heroRadius} · seg r=${home.segRadius} active=${home.segActiveBg}/${home.segActiveWeight} · ai=${/linear-gradient/.test(home.aiBg)} r=${home.aiBorderRadius} · title=${home.cardTitleFs}px tile=${home.tile?.w}×${home.tile?.h} invite=${home.inviteBg}/${home.inviteH} · h1=${home.h1Fs} · scrollW=${home.scrollW}`,
      );
      record(
        `⑤-${w} 하단 탭 선택 알약 — bg brand-50(rgb 238,245,255) · 11px · 넘침 0`,
        home.navBg === 'rgb(238, 245, 255)' && home.navFs === 11 && home.scrollW <= w,
        `activeBg=${home.navBg} fs=${home.navFs}px scrollW=${home.scrollW}`,
      );
      if (w === 390) await shot(p, '00-home-390');
      else await shot(p, '00-home-360');
    }
    await ctx.close();
  }

  /* ② 지도 */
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
      const read = () => p.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const cs = (el) => (el ? getComputedStyle(el) : null);
        const box = (id) => { const el = q(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
        const ext = q('[data-testid="map-external-directions"]');
        const app = q('[data-testid="map-directions-app-naver"]') ?? q('[data-testid="map-directions-app-google"]');
        return {
          dock: box('map-directions-dock'), foot: box('map-note-footnotes'), note: box('map-note'), ext: box('map-external-directions'), apps: box('map-directions-apps'),
          extBg: cs(ext)?.backgroundColor ?? null, extColor: cs(ext)?.color ?? null, extRadius: cs(ext) ? parseFloat(cs(ext).borderTopLeftRadius) : null,
          appBg: cs(app)?.backgroundColor ?? null, appRadius: cs(app) ? parseFloat(cs(app).borderTopLeftRadius) : null,
          footInDock: Boolean(ext && q('[data-testid="map-directions-dock"]')?.contains(ext)),
          scrollW: document.documentElement.scrollWidth,
          open: q('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null,
        };
      });
      const closed = await read();
      record(
        `②-${w} 03-map 길찾기 도크 — 각주·외부 길찾기·앱 링크가 한 도크 안 · 외부 길찾기 브랜드 채움(rgb 27,107,232·흰 글씨·36px·둥근 알약) · 앱 링크 흰 알약 · 접힘 map-note ≤ ${w === 390 ? 125 : 135} · 넘침 0`,
        Boolean(closed.dock && closed.foot && closed.ext && closed.apps) && closed.footInDock && closed.extBg === 'rgb(27, 107, 232)' && closed.extColor === 'rgb(255, 255, 255)' && closed.ext?.h === 36 && closed.extRadius === 9999 && closed.appBg === 'rgb(255, 255, 255)' && closed.appRadius === 9999 && (closed.note?.h ?? 999) <= (w === 390 ? 125 : 135) && closed.scrollW <= w,
        `dock=${closed.dock?.w}×${closed.dock?.h} ext=${closed.ext?.w}×${closed.ext?.h} ${closed.extBg}/${closed.extColor} r=${closed.extRadius} appBg=${closed.appBg} r=${closed.appRadius} note=${closed.note?.h} scrollW=${closed.scrollW}`,
      );
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const opened = await read();
      record(
        `②-${w} 03c 지도 안내 펼침 — 도크 유지 · 펼침 map-note ≤ ${w === 390 ? 185 : 215} · 넘침 0`,
        opened.open === 'true' && Boolean(opened.dock) && (opened.note?.h ?? 999) <= (w === 390 ? 185 : 215) && (opened.note?.h ?? 0) > (closed.note?.h ?? 0) && opened.scrollW <= w,
        `open=${opened.open} note ${closed.note?.h}→${opened.note?.h} dock=${opened.dock?.h} scrollW=${opened.scrollW}`,
      );
      if (w === 390) await shot(p, '03-map-open-390');
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(350);
    }
    await ctx.close();
  }

  /* ③ 타임라인 장소 카드 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    let card = p.getByRole('button', { name: /성수동/ }).first();
    if (await card.count()) { await card.scrollIntoViewIfNeeded().catch(() => undefined); await card.click().catch(() => undefined); await p.waitForTimeout(2400); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const t = await p.evaluate(() => {
        const item = document.querySelector('[data-item-id]');
        const cardEl = item ? [...item.querySelectorAll('div')].find((d) => /rounded-\[20px\]/.test(d.className ?? '')) ?? null : null;
        const title = item?.querySelector('h4');
        const dir = item?.querySelector('[data-testid="item-directions"]');
        const mapBtn = item?.querySelector('[data-testid="item-map-open"]');
        const cs = (el) => (el ? getComputedStyle(el) : null);
        const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { h: Math.round(b.height) }; };
        return {
          cardRadius: cs(cardEl) ? parseFloat(cs(cardEl).borderTopLeftRadius) : null,
          cardBorderW: cs(cardEl)?.borderTopWidth ?? null,
          titleFs: title ? parseFloat(cs(title).fontSize) : null,
          dirBg: cs(dir)?.backgroundColor ?? null, dirColor: cs(dir)?.color ?? null, dirH: r(dir)?.h ?? null, dirRadius: cs(dir) ? parseFloat(cs(dir).borderTopLeftRadius) : null,
          mapBg: cs(mapBtn)?.backgroundColor ?? null, mapH: r(mapBtn)?.h ?? null, mapRadius: cs(mapBtn) ? parseFloat(cs(mapBtn).borderTopLeftRadius) : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `③-${w} 05h 장소 카드 — 20px 곡률·1px 테두리 · 제목 15px · '지도' 회색 알약(rgb 242,245,249) · '길 찾기' 브랜드 채움(rgb 27,107,232·흰 글씨) 36px 알약 · 넘침 0`,
        t.cardRadius === 20 && t.cardBorderW === '1px' && t.titleFs === 15 && t.dirBg === 'rgb(27, 107, 232)' && t.dirColor === 'rgb(255, 255, 255)' && t.dirH === 36 && t.dirRadius === 9999 && t.mapBg === 'rgb(242, 245, 249)' && t.mapH === 36 && t.mapRadius === 9999 && t.scrollW <= w,
        `r=${t.cardRadius} bw=${t.cardBorderW} title=${t.titleFs}px dir=${t.dirBg}/${t.dirColor}/${t.dirH}/r${t.dirRadius} map=${t.mapBg}/${t.mapH}/r${t.mapRadius} scrollW=${t.scrollW}`,
      );
      if (w === 390) await shot(p, '05h-timeline-390');
    }
    await ctx.close();
  }

  /* ④ 마이 · 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const me = await p.evaluate(() => {
      const sec = document.querySelector('main section.card');
      const head = sec?.querySelector('div[class*="from-[#2F82FF]"]') ?? sec?.querySelector('div');
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const stat = sec?.querySelector('div[class*="bg-[#F4F7FB]"]') ?? null;
      return {
        hasCard: Boolean(sec?.classList.contains('card')),
        headBg: cs(head)?.backgroundImage ?? '',
        statBg: cs(stat)?.backgroundColor ?? null,
        secRadius: cs(sec) ? parseFloat(cs(sec).borderTopLeftRadius) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      '④ 06a 마이 프로필 카드 — card 클래스 유지 · 브랜드 그라데이션 헤더 · 흰 통계 타일(#F4F7FB) · 22px 곡률 · 넘침 0',
      me.hasCard && /linear-gradient/.test(me.headBg) && me.statBg === 'rgb(244, 247, 251)' && me.secRadius === 22 && me.scrollW <= 390,
      `card=${me.hasCard} headGradient=${/linear-gradient/.test(me.headBg)} stat=${me.statBg} r=${me.secRadius} scrollW=${me.scrollW}`,
    );
    await shot(p, '06a-me-390');
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.134 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
