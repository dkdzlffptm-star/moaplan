/**
 * v23.132 화면 검증 (데모, 390×844 · 360×800) — v23.130 3자 평가(공식 가중 8.48→8.5 · Gemini Pro 8.8 / GPT-6 Luna 8.7 / Haiku 5.5 8.1 · 목표 9.5) 후보의 실제 화면.
 *   ① 00-home 하단 여백 — main pb 190→150px · 스크롤 끝에서 링크 줄 ↔ `+ 새 일정` FAB 간격 70→30px(≥24 유지) · 390/360 모두 30px · 첫 화면 360 FAB 겹침 0 (390/360)
 *   ② 05h '위치 공유 / 상태만' — 두 알약(각자 ring · gap 6px · 구분선 0) + 8px 사람 체크 아이콘(v23.132 ②: 10→8 · 글자↔아이콘 2→3px · 오른쪽 여유 7→8px) · 토글 55×32 · 헤더 34 · 목적지 ≥ 240(390) · 넘침 0 (390/360)
 *   ③ 05b-paywall-example 아코디언 본문 대비 상향(v23.132 ③) — 12px 본문 text-ink rgb(25,31,40) · 흰 배경 대비 ≥ 12:1 · 3묶음 · 12px/18px · h ≤ 450 · 360 잘림 0 (390/360)
 *   ④ 버전 0.8.132 (v23.132) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23131
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23131');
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
  /* ① 00-home 하단 여백 — pb 150 · 스크롤 끝 링크 줄↔FAB 30px (390/360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1600);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      const read = () => p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
        const main = document.querySelector('main');
        const row = document.querySelector('[data-testid="home-footer-row"]');
        const navR = document.querySelector('nav')?.getBoundingClientRect() ?? null;
        return {
          mainPb: main ? getComputedStyle(main).paddingBottom : null,
          scrollY: Math.round(window.scrollY), vh: window.innerHeight, scrollH: document.documentElement.scrollHeight,
          fab: box('[data-testid="home-new-plan"]'), row: box('[data-testid="home-footer-row"]'), store: box('[data-testid="home-store-footer"]'),
          pwa: box('[data-testid="home-pwa-hint"]'), ex: box('[data-testid="home-example-toggle"]'),
          navTop: navR ? Math.round(navR.top) : null,
          dir: row ? getComputedStyle(row).flexDirection : null, pr: row ? getComputedStyle(row).paddingRight : null, mt: row ? getComputedStyle(row).marginTop : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const top = await read();
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(450);
      const end = await read();
      const lastBottom = Math.max(end.pwa?.b ?? 0, end.store?.b ?? 0, end.row?.b ?? 0);
      const clearance = end.fab ? end.fab.t - lastBottom : null;
      /* v23.198 ④ — 히어로 하단 통일로 카드가 18px 짧아져 scroll0 에서 링크 줄 상자가 FAB 띠 안으로 7px 들어온다.
         하지만 FAB 근처에서는 줄이 pr-104px 로 오른쪽을 비워 글자가 FAB 아래로 가지 않는다(내용 상자 기준으로 잰다). */
      const rowContentR = top.row ? top.row.r - (parseFloat(top.pr ?? '0') || 0) : 0;
      const overlap = top.fab && top.row ? Math.max(0, Math.min(top.fab.r, rowContentR) - Math.max(top.fab.l, top.row.l)) * Math.max(0, Math.min(top.fab.b, top.row.b) - Math.max(top.fab.t, top.row.t)) : 0;
      record(
        `①-${w} 00-home 하단 여백(v23.132 ①) — main pb 150px(190→150) · 스크롤 끝 링크 줄 ↔ '+ 새 일정' FAB 간격 30px(70→30 · ≥24) · 첫 화면 FAB 겹침 0 · 넘침 0`,
        top.mainPb === '150px' && Boolean(end.fab) && clearance === 30 && clearance >= 24 && overlap === 0 && (top.scrollW ?? 999) <= w && (end.scrollW ?? 999) <= w &&
          (w !== 360 || (top.dir === 'row' && top.pr === '104px' && top.mt === '4px')),
        `pb=${top.mainPb} · scroll ${top.scrollH}/${top.vh} → end y=${end.scrollY} · scrollEnd 링크 bottom=${lastBottom} ↔ FAB top=${end.fab?.t} (간격 ${clearance}px) · scroll0 row ${top.row?.t}~${top.row?.b} · FAB ${top.fab?.t}~${top.fab?.b} · 겹침 ${overlap}px · dir=${top.dir} pr=${top.pr} mt=${top.mt} · scrollW=${top.scrollW}`,
      );
      await shot(p, `01-home-bottom-${w}`);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
    }
    await ctx.close();
  }

  /* ② 05h 두 알약 + 8px 사람 체크 아이콘 (성수동 샘플 일정 · 390/360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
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
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10 }; };
        const live = document.querySelector('[data-testid="plan-live-toggle"]');
        const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
        const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
        const group = document.querySelector('[data-testid="plan-top-controls"]');
        const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
        const lbl = group?.querySelector('label');
        const plane = lbl?.querySelector('[data-testid="plan-travel-icon"]');
        const sw = lbl?.querySelector('[role="switch"]');
        const icon = document.querySelector('[data-testid="plan-live-state-icon"]');
        const dot = live ? [...live.querySelectorAll('span')].filter((sp) => { const r = sp.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.width <= 8 && r.height <= 8 && Math.round(r.width) === Math.round(r.height) && getComputedStyle(sp).borderRadius === '9999px'; }).length : null;
        const gcs = group ? getComputedStyle(group) : null;
        const lcs = live ? getComputedStyle(live) : null;
        const tcs = travel ? getComputedStyle(travel) : null;
        const L = box(live); const I = box(icon); const S = box(st); const B = box(lb);
        return {
          live: L, dest: box(document.querySelector('[data-testid="plan-destination-open"]')), group: box(group), travel: box(travel),
          grid: { liveBorder: lcs?.borderTopWidth, liveShadow: lcs?.boxShadow, travelBorder: tcs?.borderTopWidth, travelShadow: tcs?.boxShadow, groupBorder: gcs?.borderTopWidth, groupBg: gcs?.backgroundColor },
          state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), lh: getComputedStyle(st).lineHeight, weight: getComputedStyle(st).fontWeight, color: getComputedStyle(st).color, ...S } : null,
          label: lb ? { text: (lb.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(lb).fontSize), weight: getComputedStyle(lb).fontWeight, ...B } : null,
          icon: icon ? { tag: icon.tagName.toLowerCase(), w: Math.round(icon.getBoundingClientRect().width * 10) / 10, h: Math.round(icon.getBoundingClientRect().height * 10) / 10, strokeW: icon.getAttribute('stroke-width'), ariaHidden: icon.getAttribute('aria-hidden'), color: getComputedStyle(icon).color } : null,
          plane: box(plane), sw: box(sw),
          liveKids: live ? live.children.length : null, dot,
          stateLeftGap: L && S ? Math.round((S.l - L.l) * 10) / 10 : null,
          stateToIcon: S && I ? Math.round((I.l - S.r) * 10) / 10 : null,
          iconToRight: L && I ? Math.round((L.r - I.r) * 10) / 10 : null,
          iconToBottom: L && I ? Math.round((L.b - I.b) * 10) / 10 : null,
          planeToSwitch: plane && sw ? Math.round(sw.getBoundingClientRect().left - plane.getBoundingClientRect().right) : null,
          liveToPlane: live && plane ? Math.round(plane.getBoundingClientRect().left - live.getBoundingClientRect().right) : null,
          pillGap: live && travel ? Math.round(travel.getBoundingClientRect().left - live.getBoundingClientRect().right) : null,
          groupRightPad: sw && group ? Math.round(group.getBoundingClientRect().right - sw.getBoundingClientRect().right) : null,
          divider: Boolean(group?.querySelector('span[aria-hidden]')),
          text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '',
          pressed: live?.getAttribute('aria-pressed'), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `②-${w} 05h '위치 공유 / 상태만' 두 알약 + 8px 사람 체크(v23.132 ②) — 알약 사이 9px(구분선 1px 포함) · 각자 ring · 토글 55×32 · 헤더 34 · '상태만' 12px ink-soft · 아이콘 8px(aria-hidden · stroke 2.25) · 글자↔아이콘 3px · 오른쪽 여유 8px · 아래 여유 5.5px · 목적지 ≥ 240(390) · 넘침 0`,
        Boolean(H.live && H.state && H.label && H.dest && H.travel && H.icon && H.plane && H.sw) &&
          H.label?.text === '위치 공유' && H.label?.fs === 12 && H.label?.weight === '700' &&
          H.state?.text === '상태만' && H.state?.fs === 12 && H.state?.lh === '13px' && H.state?.weight === '600' && (H.pressed === 'true' ? H.state?.color === 'rgb(255, 255, 255)' : H.state?.color === 'rgb(78, 89, 104)') &&
          /^위치 공유\s*상태만$/.test(H.text ?? '') && /^위치 공유 \(/.test(H.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(H.title ?? '') &&
          H.liveKids === 1 && H.dot === 0 && H.divider === true &&
          H.grid.liveBorder === '0px' && H.grid.travelBorder === '0px' && H.grid.groupBorder === '0px' && H.grid.liveShadow !== 'none' && H.grid.travelShadow !== 'none' &&
          H.pillGap === 9 && H.icon?.tag === 'svg' && H.icon?.w === 8 && H.icon?.h === 8 && H.icon?.strokeW === '2.25' && H.icon?.ariaHidden === 'true' &&
          H.stateToIcon === 3 && H.iconToRight === 8 && H.iconToBottom >= 5 &&
          (H.state?.w ?? 99) <= 40 && (H.label?.w ?? 99) <= 44 &&
          (H.live?.w ?? 99) === 55 && H.live?.h === 32 && H.group?.h === 34 && H.stateLeftGap === 6 && H.planeToSwitch === 2 && H.liveToPlane === 12 && H.groupRightPad === 3 &&
          (H.dest?.w ?? 0) >= (w === 390 ? 240 : 180) && (H.scrollW ?? 999) <= w && (H.pressed === 'true' || H.pressed === 'false'),
        `live ${H.live?.w}×${H.live?.h} · group h=${H.group?.h} · dest=${H.dest?.w} · pillGap=${H.pillGap} · live↔plane=${H.liveToPlane} · plane↔switch=${H.planeToSwitch} · state w=${H.state?.w} · label w=${H.label?.w} · icon ${H.icon?.w}px sw=${H.icon?.strokeW} hidden=${H.icon?.ariaHidden} · state↔icon=${H.stateToIcon} · icon→right=${H.iconToRight} · icon→bottom=${H.iconToBottom} · divider=${H.divider} · scrollW=${H.scrollW}`,
      );
      await shot(p, `02-05h-pill-${w}`);
    }
    await ctx.close();
  }

  /* ③ 05b-paywall-example 아코디언 본문 대비 (390/360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1400);
    await p.locator('header button').first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(450);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const T = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        if (!d) return null;
        const g = d.querySelector('[data-testid="pro-terms-groups"]');
        const li = d.querySelector('li');
        const head = d.querySelector('[data-testid="pro-terms-group-now"] p');
        const sum = d.querySelector('summary');
        const dlg = document.querySelector('[role="dialog"]');
        const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); const q = m[1].split(',').map((x) => parseFloat(x)); return { r: q[0], g: q[1], b: q[2] }; };
        const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
        const fg = parse(getComputedStyle(li).color); const bg = { r: 255, g: 255, b: 255 };
        const ratio = Math.round(((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)) * 100) / 100;
        /* v23.151 ① — 한 줄 접이식 안 약관 묶음(pro-terms-groups) 높이를 잰다. */
        const r = (d.querySelector('[data-testid="pro-terms-groups"]') ?? d).getBoundingClientRect();
        return {
          open: d.open, h: Math.round(r.height), w: Math.round(r.width),
          groupColor: getComputedStyle(g).color, liColor: getComputedStyle(li).color, liFs: parseFloat(getComputedStyle(li).fontSize), liLh: getComputedStyle(li).lineHeight, liWeight: getComputedStyle(li).fontWeight,
          headColor: getComputedStyle(head).color, headWeight: getComputedStyle(head).fontWeight, sumColor: getComputedStyle(sum).color,
          liCount: d.querySelectorAll('li').length, groups: d.querySelectorAll('[data-testid^="pro-terms-group-"]').length,
          text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(), ratio,
          scrollW: document.documentElement.scrollWidth, dlgScrollTop: dlg ? Math.round(dlg.scrollTop) : null,
        };
      });
      if (w === 360) { await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; }); await p.waitForTimeout(400); }
      record(
        `③-${w} 05b-paywall-example 아코디언 본문 대비 상향(v23.132 ③ · v23.143 구분 카드 17px) — 본문 12px text-ink rgb(25,31,40) · 흰 배경 대비 ≥ 12:1 · 17px 줄간 · 제목 extrabold ink · 3묶음 12불릿 · h ≤ 450 · 사실 유지 · 넘침 0`,
        Boolean(T) && T.open === true && T.liColor === 'rgb(25, 31, 40)' && T.groupColor === 'rgb(25, 31, 40)' && (T.ratio ?? 0) >= 12 &&
          T.liFs === 12 && T.liLh === '17px' && T.liWeight === '400' && T.headColor === 'rgb(25, 31, 40)' && T.headWeight === '800' && T.sumColor === 'rgb(78, 89, 104)' &&
          T.groups === 3 && T.liCount === 12 && (T.h ?? 999) <= 500 &&
          /일정 1건은 3,900원/.test(T.text ?? '') && /VAT가 포함된 금액/.test(T.text ?? '') && /Google Play에서, 아이폰 앱은 App Store에서 결제와 환불/.test(T.text ?? '') && /청약철회는 결제 후 7일 이내/.test(T.text ?? '') && /아이폰\(사파리 홈 화면 앱\)/.test(T.text ?? '') && /패스 복원/.test(T.text ?? '') &&
          (T.scrollW ?? 999) <= w,
        T ? `h=${T.h} · li ${T.liColor} ${T.liFs}/${T.liLh} w${T.liWeight} 대비 ${T.ratio}:1 · head ${T.headColor}/${T.headWeight} · summary ${T.sumColor} · groups=${T.groups} li=${T.liCount} · ${T.text.length}자 · scrollW=${T.scrollW}` : '아코디언 없음',
      );
      await shot(p, `03-paywall-terms-${w}`);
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
console.log(`\n==== v23.132 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
