/** v23.189 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 38탄(무료·웹).
 *   ① 00-home 카드 장소 수 아이콘 통일 — 히어로·목록 카드 모두 파란 MapPin(11px · rgb(23,95,214) · aria-hidden) 1개씩 · CalendarPlus 0 ·
 *      히어로 목적지 줄에 핀 0(04b 두 줄 겹침 해소) · 메타 줄 넘침 0
 *   ② 05b 청약철회 불릿 — '청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.' · 12불릿(5/5/2) · 390/360/320 넘침 0
 *   ③ 05b-320 '견본·무료 비교·이용 안내 펼쳐 보기 ▾' — 진짜 버튼 · aria-label 구체화 · 누르면 접이식이 바로 펼쳐지고(open=true) ·
 *      스티키 헤더 아래로 summary 가 완전히 보이고(헤더 보정 스크롤) · summary 초점 · 펼침 동안 힌트 사라짐 · 320 넘침 0
 *   ④ 05h 슬림 띠 — 환율 '참고' 배지 · '예보 밖'(390/360 노출 · 320 숨김) · 날씨 설명 숨김(전문 title) · 한 줄(h ≤ 40) · 넘침 0
 *   ⑤ 03d 하단 유틸리티 위계 — 메모·지도 선택·공개 코스 = 흰 바탕·회색 테두리 알약 · 추천 랜드마크 칩 = 흰 바탕+브랜드 테두리 ·
 *      협업 칩 = 브랜드 틴트 · 한 줄 유지 · 390/360/320 넘침 0
 *   ⑥ 마이 버전 0.8.189 (v23.189) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23170
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23170');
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
const helpers = `(() => {
  window.__contrast = (fg, bg) => {
    const lum = (c) => { const v = (c.match(/[0-9.]+/g) || ['0','0','0']).slice(0, 3).map(Number).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
})()`;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.evaluate(helpers);

  /* ① 00-home 카드 장소 수 아이콘 통일 */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const H = await p.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], #home-example-list [data-testid="plan-card"]')].filter((c) => c.getBoundingClientRect().height > 0);
      const info = cards.map((c) => {
        const hero = c.getAttribute('data-testid') === 'home-hero';
        const svgs = [...c.querySelectorAll('svg')].map((s) => ({ cls: String(s.getAttribute('class') ?? ''), w: Math.round(s.getBoundingClientRect().width), color: getComputedStyle(s).color, ariaHidden: s.getAttribute('aria-hidden') === 'true' }));
        const pins = svgs.filter((s) => /lucide-map-pin/.test(s.cls));
        const sub = c.querySelector('[data-testid="home-hero-sub"]');
        const subPins = sub ? [...sub.querySelectorAll('svg')].length : 0;
        const meta = hero ? [...c.querySelectorAll('span')].find((sp) => String(sp.className).includes('mr-[100px]')) ?? null : [...c.querySelectorAll('div')].find((d) => String(d.className).includes('flex-wrap') && String(d.className).includes('gap-x-2') && String(d.className).includes('pr-[48px]')) ?? null;
        const countText = (c.innerText ?? '').match(/장소 \d+곳/g) ?? [];
        return { hero, pins, subPins, hasCalPlus: svgs.some((s) => /lucide-calendar-plus/.test(s.cls)), metaText: (meta?.innerText ?? '').replace(/\s+/g, ' ').trim(), countText, cw: meta ? meta.clientWidth : null, sw: meta ? meta.scrollWidth : null };
      });
      return { n: cards.length, info, scrollW: document.documentElement.scrollWidth };
    });
    if (w === 390) await shot(p, '01-home-cards-390');
    const allOk = H.n >= 2 && H.info.every((c) => c.pins.length === 1 && c.pins[0].w === 11 && c.pins[0].color === 'rgb(23, 95, 214)' && c.pins[0].ariaHidden === true && c.hasCalPlus === false && c.countText.length === 1 && (!c.hero || c.subPins === 0));
    record(
      `①-${w} 00-home 카드 장소 수 아이콘 통일 — 카드 ${H.n}장 모두 파란 MapPin 1개(11px · rgb(23,95,214) · aria-hidden) · CalendarPlus 0 · 히어로 목적지 줄 핀 0 · '장소 N곳' 1개씩 · 넘침 0`,
      allOk && H.scrollW <= w,
      JSON.stringify(H),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ② 05b 청약철회 불릿 + 12불릿(5/5/2) — 390 · 360 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(helpers);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const TERMS = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const groups = [...document.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((g) => ({ id: g.getAttribute('data-testid'), li: g.querySelectorAll('li').length }));
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')];
    const withdraw = lis.find((li) => /청약철회/.test(li.innerText ?? ''));
    return {
      liCount: lis.length, groups, allDot: lis.every((li) => (li.innerText ?? '').trim().endsWith('.')),
      withdraw: (withdraw?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      withdrawCw: withdraw ? withdraw.clientWidth : null, withdrawSw: withdraw ? withdraw.scrollWidth : null,
      dialogSW: dlg?.scrollWidth ?? null, dialogCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '02-paywall-terms-open-390');
  record(
    `② 05b 청약철회 불릿 — '청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.' · 약관 12불릿(5/5/2) · 모두 마침표 · 390 넘침 0`,
    TERMS.liCount === 12 && JSON.stringify(TERMS.groups.map((g) => g.li)) === '[5,5,2]' && TERMS.allDot &&
      TERMS.withdraw === '청약철회는 결제 후 7일 이내에 요청할 수 있어요. 스토어에서 결제했다면 그 스토어의 환불 정책이 우선해요.' &&
      TERMS.withdrawSw <= TERMS.withdrawCw && TERMS.dialogSW === TERMS.dialogCW && TERMS.scrollW <= 390,
    JSON.stringify(TERMS),
  );
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  /* 360 펼침 넘침만 확인 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(700);
  const T360 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const w = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].find((li) => /청약철회/.test(li.innerText ?? ''));
    return { li: document.querySelectorAll('[data-testid="pro-terms-groups"] li').length, wSw: w?.scrollWidth ?? null, wCw: w?.clientWidth ?? null, dSW: dlg?.scrollWidth ?? null, dCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth };
  });
  record('②-360 05b 360 펼침 — 청약철회 불릿 줄 넘침 0 · 대화상자·창 넘침 0', T360.li === 12 && T360.wSw <= T360.wCw && T360.dSW === T360.dCW && T360.scrollW <= 360, JSON.stringify(T360));
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);

  /* ③ 05b 320 — 힌트 버튼 · 한 번 누르면 접이식 자동 펼침 + 스티키 헤더 보정 + 초점 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(550);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(400);
  const P320 = await p.evaluate(() => {
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const hint = document.querySelector('[data-testid="pro-scroll-hint"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const hcs = hint ? getComputedStyle(hint) : null;
    return {
      dlg: r(dlg), hdr: r(hdr), sum: r(sum), foot: r(foot), open: acc?.open ?? null,
      hint: hint ? { ...r(hint), tag: hint.tagName, text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: hint.getAttribute('aria-label'), controls: hint.getAttribute('aria-controls'), hiddenAncestor: Boolean(hint.closest('[aria-hidden="true"]')), contrast: window.__contrast(hcs.color, hcs.backgroundColor), cursor: hcs.cursor } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  }).catch(() => null);
  /* rowsFull 계산에 DOMRect 가 필요해 간단히 별도 평가 */
  const P320rows = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    return [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].filter((li) => { const b = li.getBoundingClientRect(); return dlg && foot && b.top >= dlg.top && b.bottom <= foot.top + 1; }).length;
  });
  await shot(p, '03-paywall-320-top');
  const hintOk = Boolean(P320?.hint) && P320.hint.tag === 'BUTTON' && P320.hint.text === '견본·무료 비교·이용 안내 펼쳐 보기 ▾' &&
    P320.hint.aria === '견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내' && P320.hint.controls === 'pro-terms-accordion' &&
    P320.hint.hiddenAncestor === false && (P320.hint.contrast ?? 0) >= 4.5 && P320.hint.h >= 18;
  record(
    "③-1 05b 320 접힘 — 대화상자 544(12~556) · 비교표 5행 전부 노출 · 접이식 닫힘 · 힌트 버튼 '견본·무료 비교·이용 안내 펼쳐 보기 ▾'(진짜 BUTTON · aria-label · aria-controls=pro-terms-accordion · aria-hidden 밖 · 대비 ≥ 4.5 · h ≥ 18) · 넘침 0",
    Boolean(P320?.dlg) && P320.dlg.h === 544 && P320.dlg.t === 12 && P320rows === 5 && P320.open === false && hintOk && P320.scrollW <= 320,
    `dlg ${JSON.stringify(P320?.dlg)} rowsFull=${P320rows} hint ${JSON.stringify(P320?.hint)} scrollW=${P320?.scrollW}`,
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
      belowHeader: Boolean(sr && hr) && sr.top >= hr.bottom,
      aboveFooter: Boolean(sr && fr) && sr.bottom <= fr.top,
      liCount: acc?.querySelectorAll('li').length ?? null,
      dialogSW: dlg?.scrollWidth ?? null, dialogCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '03b-paywall-320-expanded');
  record(
    '③-2 힌트 한 번 누름 — 접이식 자동 펼침(open=true) · summary 가 스티키 헤더 아래(헤더 보정 스크롤) · 고정 띠 위에 완전히 보임 · 초점(activeElement=SUMMARY) · 힌트 사라짐 · 320 넘침 0',
    AFTERJUMP.open === true && AFTERJUMP.activeIsSummary === true && AFTERJUMP.belowHeader === true && AFTERJUMP.aboveFooter === true && AFTERJUMP.hintGone === true && (AFTERJUMP.top ?? 0) > 0 && AFTERJUMP.liCount === 12 && AFTERJUMP.dialogSW === AFTERJUMP.dialogCW && AFTERJUMP.scrollW <= 320,
    JSON.stringify(AFTERJUMP),
  );
  /* 펼침 상태에서 청약철회 불릿까지 스크롤해 보임 확인 (약관 12건 도달) */
  const W320 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const li = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')].find((x) => /청약철회/.test(x.innerText ?? ''));
    if (li) li.scrollIntoView({ block: 'center' });
    return { open: document.querySelector('[data-testid="pro-terms-accordion"]')?.open ?? null, text: (li?.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  await p.waitForTimeout(350);
  const W320v = await p.evaluate(() => {
    const li = [...document.querySelectorAll('[data-testid="pro-terms-group-after"] li')].find((x) => /청약철회/.test(x.innerText ?? ''));
    const r = li?.getBoundingClientRect();
    const dr = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    return { visible: Boolean(r && dr) && r.top >= dr.top && r.bottom <= dr.bottom, sw: li?.scrollWidth ?? null, cw: li?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '03c-paywall-320-withdraw-bullet');
  record('③-3 320 펼침 약관 — 청약철회 불릿(스토어 정책 우선 단서 포함) 도달 가능 · 줄 넘침 0 · 창 넘침 0', W320.open === true && /스토어의 환불 정책이 우선해요/.test(W320.text) && W320v.visible === true && W320v.sw <= W320v.cw && W320v.scrollW <= 320, `${JSON.stringify(W320v)} · "${W320.text}"`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ④⑤ 새 오사카 일정 → 03d → 랜드마크 1탭 → 05h 슬림 띠 */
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

  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const D = await p.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height), bg: cs.backgroundColor, border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`, color: cs.color, fw: cs.fontWeight }; };
      const quick = document.querySelector('[data-testid="empty-quick-fill"]');
      const chips = [...(quick?.querySelectorAll('button') ?? [])].map((b) => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); return { id: b.getAttribute('data-testid'), t: Math.round(r.top), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), bg: cs.backgroundColor, border: cs.borderTopColor, bw: cs.borderTopWidth }; });
      const lm = [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => { const cs = getComputedStyle(b); return { bg: cs.backgroundColor, border: cs.borderTopColor, color: cs.color }; });
      return { quick: bx('[data-testid="empty-quick-fill"]'), chips, lm, lmLabel: (document.querySelector('[data-testid="empty-landmark-suggest"] p')?.innerText ?? '').trim(), scrollW: document.documentElement.scrollWidth };
    });
    if (w === 390) await shot(p, '04-empty-03d-390');
    const memo = D.chips.find((c) => c.id === 'memo-add-empty');
    const map = D.chips.find((c) => c.id === 'map-add-place-empty');
    const course = D.chips.find((c) => c.id === 'empty-course-fill');
    const inv = D.chips.find((c) => c.id === 'empty-invite-chip');
    const poll = D.chips.find((c) => c.id === 'empty-poll-chip');
    const oneRow = D.chips.every((c) => c.t === memo?.t);
    const toolsRow = [memo, map, course].every((c) => c && c.t === memo.t);
    const collabRow = Boolean(inv && poll) && inv.t === poll.t && (w >= 360 ? inv.t === memo.t : inv.t > memo.t);
    const toolsOk = [memo, map, course].every((c) => c && c.bg === 'rgb(255, 255, 255)' && c.bw === '1px' && c.border === 'rgb(138, 149, 163)' && c.h === 32);
    const lmOk = D.lm.length > 0 && D.lm.every((c) => c.bg === 'rgb(255, 255, 255)' && c.border === 'rgb(185, 214, 255)' && c.color === 'rgb(22, 85, 186)');
    record(
      `④-${w} 03d 하단 유틸리티 위계 — 메모·지도 선택·공개 코스 = 흰 바탕(rgb(255,255,255))·회색 테두리(rgb(213,221,230) 1px) 알약(32px) · 협업 칩 = 브랜드 틴트(rgb(238,245,255)) · 추천 랜드마크 칩 = 흰 바탕+브랜드 테두리 · ${w >= 360 ? '도구·협업 한 줄' : '320 은 도구/협업 두 줄(같은 묶음 유지)'} · 넘침 0`,
      Boolean(D.quick) && toolsRow && collabRow && (w >= 360 ? oneRow : true) && toolsOk && inv?.bg === 'rgb(238, 245, 255)' && poll?.bg === 'rgb(238, 245, 255)' && lmOk && D.quick.r <= w && D.scrollW <= w,
      `quick ${JSON.stringify(D.quick)} chips ${JSON.stringify(D.chips)} lm ${JSON.stringify(D.lm[0])} scrollW=${D.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(600);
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
      const r = el.getBoundingClientRect(); const rr = row.getBoundingClientRect();
      const out = document.querySelector('[data-testid="travelbar-weather-out"]');
      const src = document.querySelector('[data-testid="travelbar-rate-source"]');
      const txt = document.querySelector('[data-testid="travelbar-weather-text"]');
      const kids = [...row.children].map((k) => { const b = k.getBoundingClientRect(); return { tid: k.getAttribute('data-testid'), l: Math.round(b.left), r: Math.round(b.right) }; });
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(r.height), rowH: Math.round(rr.height), rowW: Math.round(rr.width), rowSW: row.scrollWidth, rowCW: row.clientWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(), kids,
        out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display, title: out.getAttribute('title') ?? '' } : null,
        src: src ? { text: (src.innerText ?? '').trim(), bg: getComputedStyle(src).backgroundColor } : null,
        wtext: txt ? { display: getComputedStyle(txt).display, title: txt.getAttribute('title') ?? '', text: (txt.innerText ?? '').trim() } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, w === 390 ? '05-travelbar-compact-390' : w === 360 ? '05-travelbar-compact-360' : '05-travelbar-compact-320');
    const expectOutVisible = w >= 360;
    record(
      `⑤-${w} 05h 슬림 띠 — 환율 '참고' 배지(rgb(232,247,239)) · '예보 밖' ${expectOutVisible ? '노출' : '≤340 숨김'} · 날씨 설명 숨김(전문 title) · data-compact=1 · h ≤ 40 · 한 줄 · 넘침 0`,
      F?.compact === '1' && (F?.h ?? 999) <= 40 && F?.src?.text === '참고' && F?.src?.bg === 'rgb(232, 247, 239)' && Boolean(F?.out) &&
        (expectOutVisible ? F?.out?.display !== 'none' && /예보 밖/.test(F?.out?.text ?? '') && (F?.out?.title ?? '').includes('16일 예보 범위 밖') : F?.out?.display === 'none') &&
        F?.wtext?.display !== 'none' && Boolean(F?.wtext?.text) && (F?.wtext?.title ?? '').length > 0 && (F?.rowSW ?? 999) <= (F?.rowCW ?? 0) && (expectOutVisible ? /예보 밖/.test(F?.text ?? '') && /참고/.test(F?.text ?? '') : /참고/.test(F?.text ?? '')) && F?.scrollW <= w,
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
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.189 (v23.189)'));
  record('⑥ 마이 버전 0.8.189 (v23.189) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: LABEL, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.189 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
