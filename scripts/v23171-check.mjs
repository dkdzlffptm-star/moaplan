/** v23.173 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 39탄(무료·웹).
 *   ① 00-home 지역명 배치 통일 — 히어로 날짜 줄은 날짜만('1.2 (토)') · 모든 카드 메타 줄 '목적지 · 📍 장소 N곳 [예시]' ·
 *      목적지 글자에 핀 0 · 390/360 한 줄(h18) · 320 넘침 0
 *   ② 05b 앞점(●) — 390·360·320 모두 점 2개 표시 · 한 줄(390·360 h18) · 320 두 줄(h38, 기존 flex-wrap 그대로) · 넘침 0 · 대화상자 538/538/544
 *   ③ 05b-320 힌트 — h 22(py 3px) · 위쪽 히트 확장(after -top-3) 실측 · CTA 와 2px 간격 · 한 번 누름 → 자동 펼침·헤더 아래 summary·초점·힌트 사라짐
 *   ④ 05b 4번 불릿 — 플랫폼 3개 굵은 강조(안드로이드·아이폰 앱·웹) · '결제로 결제하고' 0 · 12불릿(5/5/2) · 390/360/320 넘침 0
 *   ⑤ 05h 슬림 띠 — '5° · 예보 밖'(가운뎃점 390·360 노출 · ≤340 숨김) · 계산기 아이콘 13px rgb(22,85,186) stroke-width 2.25 · 한 줄 · 넘침 0
 *   ⑥ 마이 버전 0.8.173 (v23.173) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23171
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23171');
mkdirSync(OUT, { recursive: true });
{
  const sysroot = '/workspace/tmp/debs/sysroot/usr/lib/x86_64-linux-gnu';
  const deps = ['/workspace/.tools/chromedeps/usr/lib/x86_64-linux-gnu', '/workspace/.tools/chromedeps/lib/x86_64-linux-gnu', '/workspace/.tools/libs/usr/lib/x86_64-linux-gnu', '/workspace/.tools/libs/lib_x86_64-linux-gnu'];
  const extra = [sysroot, ...deps].filter((d) => existsSync(d));
  const cur = String(process.env.LD_LIBRARY_PATH ?? '');
  const add = extra.filter((d) => !cur.includes(d));
  if (add.length) process.env.LD_LIBRARY_PATH = [...add, cur].filter(Boolean).join(':');
}
const PKG_VERSION = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const PKG_TAG = (readFileSync(path.join(ROOT, 'src/lib/version.ts'), 'utf8').match(/BUILD_TAG = '([^']+)'/) ?? [])[1];
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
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
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험|Try it without signing in|without signing in/i }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
  for (let i = 0; i < 25; i += 1) {
    if (await p.getByTestId('plan-card').count()) break;
    await p.waitForTimeout(400);
  }
  await p.waitForTimeout(600);
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 00-home 지역명 배치 통일 */
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const H = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
      const info = cards.map((c) => {
        const hero = c.getAttribute('data-testid') === 'home-hero';
        const sub = c.querySelector('[data-testid="home-hero-sub"]');
        const meta = hero ? c.querySelector('.mr-\\[100px\\]') : [...c.querySelectorAll('div')].find((d) => String(d.className).includes('pr-[48px]'));
        const dest = c.querySelector('[data-testid="home-hero-destination"]') ?? meta?.querySelector('span[aria-label^="목적지 "]') ?? null;
        const kids = meta ? [...meta.children].map((k) => ({ t: (k.innerText ?? '').replace(/\s+/g, ' ').trim(), tag: k.tagName })) : [];
        const destPin = dest ? dest.closest('span')?.querySelectorAll('svg').length ?? 0 : null;
        const pins = [...c.querySelectorAll('svg')].filter((s) => /lucide-map-pin/.test(String(s.getAttribute('class') ?? '')));
        return {
          hero, title: (c.querySelector('h3')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          sub: sub ? (sub.innerText ?? '').replace(/\s+/g, ' ').trim() : null, subH: sub ? Math.round(sub.getBoundingClientRect().height) : null,
          subHasDest: sub ? /목적지|home-hero-destination/.test(sub.innerHTML) : null,
          dest: dest ? (dest.innerText ?? '').trim() : null, destAria: dest?.getAttribute('aria-label') ?? null, destPin,
          metaText: meta ? (meta.innerText ?? '').replace(/\s+/g, ' ').trim() : null, metaH: meta ? Math.round(meta.getBoundingClientRect().height) : null,
          metaSW: meta ? meta.scrollWidth : null, metaCW: meta ? meta.clientWidth : null, kids,
          pins: pins.length, pinW: pins[0] ? Math.round(pins[0].getBoundingClientRect().width) : null, pinColor: pins[0] ? getComputedStyle(pins[0]).color : null,
          cardH: Math.round(c.getBoundingClientRect().height),
        };
      });
      return { n: cards.length, info, scrollW: document.documentElement.scrollWidth };
    });
    if (w === 390) await shot(p, '01-home-meta-390');
    const h0 = H.info[0];
    const okHero = h0?.hero && h0.sub === '1.2 (토)' && h0.subH === 18 && h0.subHasDest === false && h0.dest === '성수동' && h0.destAria === '목적지 성수동' && h0.destPin === 0 && h0.pins === 1 && h0.pinW === 11 && h0.pinColor === 'rgb(23, 95, 214)';
    const okAll = H.n >= 2 && H.info.every((c) => c.kids.length === (c.dest ? 4 : 3) && (c.dest ? c.kids[0].t === c.dest && c.kids[1].t === '·' : true) && /^장소 \d+곳$/.test(c.kids[c.dest ? 2 : 0]?.t ?? '') && c.kids[c.kids.length - 1]?.t === '예시' && c.pins === 1 && c.destPin === 0 && c.metaSW <= c.metaCW);
    const oneLine = w >= 360 ? H.info.every((c) => c.metaH === 18) : true;
    record(
      `①-${w} 00-home 지역명 배치 통일 — 히어로 날짜 줄 날짜만(목적지 0) · 모든 카드 메타 줄 [목적지, ·, 장소 N곳, 예시] · 목적지 핀 0 · 파란 MapPin 1개(11px) · ${w >= 360 ? '메타 한 줄(h18)' : '320 메타 줄바꿈 허용(넘침 0)'} · 넘침 0`,
      H.n >= 2 && okAll && okHero && oneLine && H.scrollW <= w,
      JSON.stringify({ n: H.n, info: H.info.map((c) => ({ hero: c.hero, sub: c.sub, subH: c.subH, subHasDest: c.subHasDest, dest: c.dest, destAria: c.destAria, destPin: c.destPin, metaText: c.metaText, metaH: c.metaH, pins: c.pins, pinW: c.pinW, pinColor: c.pinColor, cardH: c.cardH })), scrollW: H.scrollW }),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ② 05b 페이월 — 앞점(●) 모든 폭 · 4번 불릿 · 320 힌트 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);

  const readGlance = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const row = dlg.querySelector('[data-testid="pro-status-now-row"]');
    const now = dlg.querySelector('[data-testid="pro-status-now"]');
    const launch = dlg.querySelector('[data-testid="pro-status-launch"]');
    const dots = [...row.querySelectorAll('span.h-1\\.5')].map((d) => ({ display: getComputedStyle(d).display, w: Math.round(d.getBoundingClientRect().width), bg: getComputedStyle(d).backgroundColor }));
    const hint = dlg.querySelector('[data-testid="pro-scroll-hint"]');
    const cta = dlg.querySelector('[data-testid="pro-trial-start"]');
    const hr = hint?.getBoundingClientRect(); const cr = cta?.getBoundingClientRect();
    let hit = null;
    if (hr) {
      const cx = hr.left + hr.width / 2;
      const el = document.elementFromPoint(cx, hr.top - 5);
      hit = el ? (el === hint || hint.contains(el) ? 'hint' : (el.getAttribute('data-testid') ?? el.tagName)) : null;
    }
    return {
      dlgH: Math.round(dlg.getBoundingClientRect().height), dlgTop: Math.round(dlg.getBoundingClientRect().top),
      rowH: Math.round(row.getBoundingClientRect().height), rowSW: row.scrollWidth, rowCW: row.clientWidth, text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
      nowSW: now.scrollWidth, nowCW: now.clientWidth, launchSW: launch.scrollWidth, launchCW: launch.clientWidth, dots,
      hint: hint ? { w: Math.round(hr.width), h: Math.round(hr.height), top: Math.round(hr.top), bottom: Math.round(hr.bottom), text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
      ctaTop: cr ? Math.round(cr.top) : null, hit,
      scrollW: document.documentElement.scrollWidth,
    };
  });

  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const G = await readGlance();
    record(
      `②-${w} 05b 앞점(●) — 360·320 에서도 점 2개 표시(390 과 동일 · rgb(58,123,100)·rgb(176,138,62)) · 두 문구 한 줄(h18) · 넘침 0 · 대화상자 538 · 접힘`,
      Boolean(G) && G.dots.length === 2 && G.dots.every((d) => d.display !== 'none' && d.w === 6) && G.dots[0].bg === 'rgb(58, 123, 100)' && G.dots[1].bg === 'rgb(176, 138, 62)' && G.rowH === 18 && G.rowSW <= G.rowCW && G.nowSW <= G.nowCW && G.launchSW <= G.launchCW && G.dlgH === 538 && G.scrollW <= w &&
        G.text === '지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명',
      JSON.stringify(G),
    );
    if (w === 390) await shot(p, '02-paywall-390-dots');
  }
  /* 390 펼침 — 4번 불릿 문장·강조·12불릿 5/5/2 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const TERMS = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const groups = [...document.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((g) => ({ id: g.getAttribute('data-testid'), li: g.querySelectorAll('li').length }));
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')];
    const li4 = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')][3];
    const strongs = li4 ? [...li4.querySelectorAll('strong')].map((s) => ({ t: (s.innerText ?? '').trim(), fw: getComputedStyle(s).fontWeight })) : [];
    const withdraw = lis.find((li) => /청약철회/.test(li.innerText ?? ''));
    return {
      liCount: lis.length, groups: groups.map((g) => g.li), allDot: lis.every((li) => (li.innerText ?? '').trim().endsWith('.')),
      li4: (li4?.innerText ?? '').replace(/\s+/g, ' ').trim(), li4H: li4 ? Math.round(li4.getBoundingClientRect().height) : null, li4SW: li4?.scrollWidth ?? null, li4CW: li4?.clientWidth ?? null,
      strongs, dialogText: dlg ? dlg.innerText : '',
      withdraw: (withdraw?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      dialogSW: dlg?.scrollWidth ?? null, dialogCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '03-paywall-390-terms');
  const LI4 = '안드로이드는 Google Play에서, 아이폰 앱은 App Store에서 결제와 환불을 처리해요. 웹은 웹에서 결제하고 환불은 고객센터로 요청해요.';
  record(
    `④ 05b 4번 불릿 — '${LI4}' · 플랫폼 3개 굵은 강조(안드로이드·아이폰 앱·웹 · fw 700) · '결제로 결제하고' 0 · 12불릿(5/5/2) · 모두 마침표 · 390 넘침 0`,
    TERMS.liCount === 12 && JSON.stringify(TERMS.groups) === '[5,5,2]' && TERMS.allDot && TERMS.li4 === LI4 && TERMS.strongs.length === 3 && JSON.stringify(TERMS.strongs.map((s) => s.t)) === '["안드로이드","아이폰 앱","웹"]' && TERMS.strongs.every((s) => s.fw === '700') &&
      !TERMS.dialogText.includes('결제로 결제하고') && TERMS.li4SW <= TERMS.li4CW && TERMS.dialogSW === TERMS.dialogCW && TERMS.scrollW <= 390 && /스토어의 환불 정책이 우선해요/.test(TERMS.withdraw),
    JSON.stringify(TERMS),
  );
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  /* 360 펼침 넘침 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(700);
  const T360 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const l4 = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')][3];
    return { li: document.querySelectorAll('[data-testid="pro-terms-groups"] li').length, sw: l4?.scrollWidth ?? null, cw: l4?.clientWidth ?? null, dSW: dlg?.scrollWidth ?? null, dCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth };
  });
  record('④-360 05b 360 펼침 — 12불릿 · 4번 불릿 줄 넘침 0 · 대화상자·창 넘침 0', T360.li === 12 && T360.sw <= T360.cw && T360.dSW === T360.dCW && T360.scrollW <= 360, JSON.stringify(T360));
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);

  /* ③ 05b 320 — 앞점 · 힌트 높이 22 · 히트 확장 · 누름 → 자동 펼침 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(550);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(400);
  const P320 = await readGlance();
  const P320rows = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].filter((li) => { const b = li.getBoundingClientRect(); return dlg && foot && b.top >= dlg.top && b.bottom <= foot.top + 1; }).length;
  });
  await shot(p, '04-paywall-320-top');
  record(
    "③-1 05b 320 접힘 — 앞점 2개 표시 · 두 문구 두 줄(h38) · 힌트 '견본·무료 비교·이용 안내 펼쳐 보기 ▾' h 22(py 3px · 18→22) · 위 5px 지점도 힌트 히트(hit=hint · 히트 29px = 푸터 경계까지) · CTA 와 간격 2px · 대화상자 544 · 비교표 5행 노출 · 넘침 0",
    Boolean(P320) && P320.dots.length === 2 && P320.dots.every((d) => d.display !== 'none' && d.w === 6) && P320.rowH === 38 && P320.rowSW <= P320.rowCW && P320.dlgH === 544 && P320rows === 5 &&
      P320.hint?.h === 22 && P320.hint?.text === '견본·무료 비교·이용 안내 펼쳐 보기 ▾' && P320.hit === 'hint' && P320.ctaTop - P320.hint.bottom === 2 && P320.scrollW <= 320,
    `rows=${P320rows} ${JSON.stringify(P320)}`,
  );
  const hintBtn = p.getByTestId('pro-scroll-hint');
  if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(1100); }
  const AFTERJUMP = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), h: Math.round(b.height) }; };
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const act = document.activeElement;
    const sr = sum?.getBoundingClientRect(); const hr = hdr?.getBoundingClientRect(); const fr = foot?.getBoundingClientRect();
    return {
      open: acc?.open ?? null, hdr: r(hdr), sum: r(sum), foot: r(foot), top: dlg ? Math.round(dlg.scrollTop) : null,
      active: act?.tagName ?? null, activeIsSummary: act === sum, hintGone: !document.querySelector('[data-testid="pro-scroll-hint"]'),
      belowHeader: Boolean(sr && hr) && sr.top >= hr.bottom, aboveFooter: Boolean(sr && fr) && sr.bottom <= fr.top,
      liCount: acc?.querySelectorAll('li').length ?? null,
      dialogSW: dlg?.scrollWidth ?? null, dialogCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '04b-paywall-320-expanded');
  record(
    '③-2 320 힌트 한 번 누름 — 접이식 자동 펼침(open=true) · summary 스티키 헤더 아래 · 고정 띠 위 · 초점(SUMMARY) · 힌트 사라짐 · 320 넘침 0',
    AFTERJUMP.open === true && AFTERJUMP.activeIsSummary === true && AFTERJUMP.belowHeader === true && AFTERJUMP.aboveFooter === true && AFTERJUMP.hintGone === true && (AFTERJUMP.top ?? 0) > 0 && AFTERJUMP.liCount === 12 && AFTERJUMP.dialogSW === AFTERJUMP.dialogCW && AFTERJUMP.scrollW <= 320,
    JSON.stringify(AFTERJUMP),
  );
  /* 320 펼침 4번 불릿 넘침 0 */
  await p.evaluate(() => { const li = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')][3]; if (li) li.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(350);
  const L320 = await p.evaluate(() => {
    const li = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')][3];
    return { text: (li?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: li ? Math.round(li.getBoundingClientRect().height) : null, sw: li?.scrollWidth ?? null, cw: li?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '04c-paywall-320-bullet4');
  record(`③-3 320 4번 불릿 — 새 문장 · ${L320.h}px(4줄) · 줄 넘침 0 · 창 넘침 0`, L320.text === LI4 && L320.sw <= L320.cw && L320.scrollW <= 320, JSON.stringify(L320));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ⑤ 05h — 새 오사카 일정 → 랜드마크 1탭 → 슬림 띠 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-quickcity-osaka"]', { timeout: 8000 }).catch(() => undefined);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="newplan-submit"]', { timeout: 10000 }).catch(() => undefined);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('오사카 2박 3일 먹방 & 감성 여행').catch(() => undefined); await p.waitForTimeout(200); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForSelector('[data-testid="plan-travel-toggle"]', { timeout: 25000 }).catch(() => undefined);
    await p.waitForTimeout(1000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) { await b.click().catch(() => undefined); await p.waitForTimeout(300); }
    }
  }
  for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(700);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(800);
  }
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el || !row) return null;
      const out = document.querySelector('[data-testid="travelbar-weather-out"]');
      const dot = document.querySelector('[data-testid="travelbar-weather-out-dot"]');
      const calc = document.querySelector('[data-testid="travelbar-calc-icon"]');
      const or_ = out?.getBoundingClientRect(); const dr_ = dot?.getBoundingClientRect();
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowW: Math.round(row.getBoundingClientRect().width), rowSW: row.scrollWidth, rowCW: row.clientWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth,
        out: out ? { display: getComputedStyle(out).display, text: (out.innerText ?? '').trim(), left: Math.round(or_.left) } : null,
        dot: dot ? { display: getComputedStyle(dot).display, text: (dot.innerText ?? '').trim(), left: Math.round(dr_.left), right: Math.round(dr_.right) } : null,
        calc: calc ? { display: getComputedStyle(calc).display, w: Math.round(calc.getBoundingClientRect().width), color: getComputedStyle(calc).color, sw: calc.getAttribute('stroke-width'), aria: calc.closest('button')?.getAttribute('aria-label') ?? '' } : null,
      };
    });
    if (w === 390) await shot(p, '05-travelbar-390');
    const visible = w >= 360;
    const okDot = visible ? (F.dot?.display !== 'none' && F.dot?.text === '·' && F.dot.right <= F.out.left && F.out?.display !== 'none') : (F.dot?.display === 'none' && F.out?.display === 'none');
    const okCalc = visible
      ? F.calc?.display !== 'none' && F.calc?.w === 13 && F.calc?.color === 'rgb(22, 85, 186)' && F.calc?.sw === '2.25'
      : F.calc?.display === 'none';
    record(
      `⑤-${w} 05h 슬림 띠 — ${visible ? "'5° · 예보 밖' 가운뎃점 노출(점이 예보 밖 앞) · 계산기 아이콘 13px rgb(22,85,186) sw 2.25" : "≤340 가운뎃점·'예보 밖' 숨김 · 계산기 없음"} · 한 줄 · 넘침 0`,
      Boolean(F) && F.compact === '1' && F.h <= 40 && F.rowSW <= F.rowCW && F.scrollW <= w && okDot && okCalc && (visible ? /° · 예보 밖/.test(F.text) : !/예보 밖/.test(F.text)),
      JSON.stringify(F),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ⑥ 버전 */
  await p.evaluate(() => { localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '게스트', email: '', id: 'u_demo_moa', handle: null })); });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.173 (v23.173)'));
  record(`⑥ 마이 버전 0.8.173 (v23.173) · pageerror 0`, VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: LABEL, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.173 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
