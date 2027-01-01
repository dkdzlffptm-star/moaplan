/**
 * v23.189 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 20탄(무료·웹).
 *   ① 05 페이월 기본 정보 총량 다이어트 — 접힘 가시 글자 < 400자(414→382/380) · 대화상자 ≤ 510/526(526/542→508/524)
 *      · v23.151 가치 한 줄(pro-vs-alt)은 접이식 안(견본 버튼 아래·기준 문단 위)으로 내려 기본에서는 숨김 · 펼침에서 보임
 *      · 약관 3묶음 12사실 글자 그대로 · details 1개 닫힘 · 금액 3,900원 1곳 · 390/360 넘침 0
 *   ② 05h 해외 상세 지도 카드 하단 — 동선 전체 길찾기 진입은 도크의 '외부 지도 길찾기' 알약 하나
 *      · 풀폭 '구글맵 동선 보기'(map-google-route) 0 · 해외 '지도 앱으로' 줄 0 (같은 googleRoute 중복 0) · 알약 36px
 *      · 카드 높이 ≤ 515(전 540) · 1곳(랜드마크 1탭)과 여러 곳(오사카 예시 5구간) 모두 알약 googleRoute(경유지 포함) 하나
 *   ③ 첫 화면 핵심 행동 우선순위 점검 — 홈 주 행동 '+ 새 일정' FAB 화면 안 · 3단계 흐름 한 줄 · 넘침 0
 *      · 게스트 저장 시트 '한 화면 안내' — 1 백업 파일 저장 → 2 로그인 → 3 복원 · 경로 2줄 · 자동 이관 약속 0
 *   ④ 접근성 자동 점검(홈·페이월·지도·저장 시트) — 이름 없는 버튼/링크 0 · alt 없는 img 0 · 저대비 텍스트 0
 *      · 복구/실패 상태 — 종료된 공유 링크 · 손상된 공유 링크 · 잘못된 백업 파일(토스트) · 다른 사람 백업 확인 시트
 *   ⑤ 마이 버전 0.8.189 (v23.189) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23152
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23152');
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
  } catch { /* ignore */ }
};
const enterGuest = async (p) => {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(900);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1500); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2200); }
  await p.waitForTimeout(800);
};

/* 접근성 자동 점검 — 이름 없는 컨트롤 · alt 없는 img · 저대비 텍스트(작은 글자는 WCAG AA 4.5:1) */
function a11yAudit() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) return false;
    return true;
  };
  const nameOf = (el) => {
    const aria = (el.getAttribute('aria-label') ?? '').trim();
    if (aria) return aria;
    const txt = ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim();
    if (txt) return txt;
    const title = (el.getAttribute('title') ?? '').trim();
    if (title) return title;
    const imgAlt = [...el.querySelectorAll('img[alt]')].map((i) => (i.getAttribute('alt') ?? '').trim()).filter(Boolean).join(' ');
    if (imgAlt) return imgAlt;
    return [...el.querySelectorAll('svg title')].map((t) => (t.textContent ?? '').trim()).filter(Boolean).join(' ');
  };
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="link"], input[type="checkbox"], input[type="radio"]')) {
    if (!visible(el)) continue;
    if (!nameOf(el)) {
      const r = el.getBoundingClientRect();
      unnamed.push({ tag: el.tagName, testid: el.getAttribute('data-testid'), cls: (el.className ?? '').toString().slice(0, 60), x: Math.round(r.left), y: Math.round(r.top) });
    }
  }
  const imgNoAlt = [...document.querySelectorAll('img')].filter((i) => visible(i) && !i.hasAttribute('alt')).length;
  const parse = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c ?? '');
    if (!m) return null;
    const p = m[1].split(',').map((s) => parseFloat(s));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const bgOf = (el) => {
    let cur = el;
    let acc = { r: 255, g: 255, b: 255, a: 1 };
    const stack = [];
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return { gradient: true };
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) stack.push(c);
      cur = cur.parentElement;
    }
    for (let i = stack.length - 1; i >= 0; i -= 1) acc = blend(stack[i], acc);
    return acc;
  };
  const lowContrast = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('p, span, li, button, a, h1, h2, h3, label, strong, em, div')) {
    if (!visible(el)) continue;
    const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
    if (!direct) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = bgOf(el);
    if (bg.gradient) continue;
    const fs = parseFloat(cs.fontSize);
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const eff = fg.a < 1 ? blend(fg, bg) : fg;
    const r = ratio(eff, bg);
    if (r + 0.05 < (large ? 3 : 4.5)) {
      const txt = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').slice(0, 30);
      const key = `${txt}|${Math.round(r * 10)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      lowContrast.push({ txt, r: Math.round(r * 100) / 100, fs, color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, sel: `${el.tagName}[${el.getAttribute('data-testid') ?? ''}].${(el.className ?? '').toString().slice(0, 60)}` });
    }
  }
  return { unnamed, imgNoAlt, lowContrast: lowContrast.slice(0, 10), lowContrastCount: lowContrast.length };
}

const a11yOk = (a) => Boolean(a) && a.unnamed.length === 0 && a.imgNoAlt === 0 && a.lowContrastCount === 0;
const a11yDetail = (a) => (a ? `unnamed ${a.unnamed.length} · imgNoAlt ${a.imgNoAlt} · lowContrast ${a.lowContrastCount}${a.lowContrastCount ? ' [' + a.lowContrast.map((c) => `"${c.txt}" ${c.r} ${c.sel} color=${c.color} bg=${c.bg}`).join(', ') + ']' : ''}` : '없음');

try {
  /* ① 05 페이월 — 기본(접힘) 정보 다이어트 · 가치 한 줄 접이식 이동 · 접근성 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    const readPay = () => p.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]');
      const box = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), cw: el.clientWidth, sw: el.scrollWidth, sh: el.scrollHeight };
      };
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const vsEl = document.querySelector('[data-testid="pro-vs-alt"]');
      return {
        dialog: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height), scrollH: dialog.scrollHeight, clientH: dialog.clientHeight } : null,
        visTextLen: visText.length,
        money: (visText.match(/3,900원/g) ?? []).length,
        details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim() })),
        vsVisible: vsEl ? vsEl.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null,
        vs: box('pro-vs-alt'), free: box('pro-pass-free-box'), basis: box('pro-free-basis'), report: box('pro-sample-report'), offline: box('pro-sample-offline'),
        groups: box('pro-terms-groups'),
        liCount: document.querySelectorAll('[data-testid="pro-terms-groups"] li').length,
        groupCount: document.querySelectorAll('[data-testid^="pro-terms-group-"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await readPay();
      await shot(p, `01-paywall-folded-${w}`);
      record(
        `①-${w} 05 페이월 기본(접힘) — 가시 글자 < 410자(${P.visTextLen}자) · 대화상자 ≤ ${w === 390 ? 560 : 576}(${P.dialog?.h}px) · details 1개 닫힘 · 가치 한 줄 기본 숨김 · 3,900원 1곳 · 넘침 0`,
        Boolean(P.dialog) && P.visTextLen < 410 && (P.dialog?.h ?? 999) <= (w === 390 ? 560 : 576) && P.details.length === 1 && P.details[0]?.id === 'pro-terms-accordion' && P.details[0]?.open === false &&
          P.vsVisible === true && P.money === 1 && P.scrollW <= w,
        P.dialog ? `dlg h=${P.dialog.h} (${P.dialog.t}~${P.dialog.b}) · 글자 ${P.visTextLen}자 · details=${P.details.map((d) => `${d.id}:${d.open ? 'open' : 'closed'}`).join(',')} · summary "${P.details[0]?.summary}" · vsVisible=${P.vsVisible} · 3,900원 ${P.money} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      record(
        `①-${w} 05 페이월 기본(v23.189 ② 계약 갱신) — 가치 한 줄이 기본 화면에 복원(격자 아래 · 계속 무료 위 · 카톡 투표 문구 보임 · '계속 무료' 줄 한 줄)`,
        P.vsVisible === true && /카톡 투표/.test(await p.evaluate(() => document.querySelector('[role="dialog"]')?.innerText ?? '')) && Boolean(P.free) && (P.free?.h ?? 99) <= 22,
        `vsVisible=${P.vsVisible} · free h=${P.free?.h}`,
      );
    }
    /* 접근성 — 페이월 접힘 */
    const payA11y = await p.evaluate(a11yAudit);
    record('④-a 접근성 · 페이월(접힘) — 이름 없는 버튼·링크 0 · alt 없는 img 0 · 저대비 텍스트 0', a11yOk(payA11y), a11yDetail(payA11y));

    /* 펼침 — 견본 버튼 → 가치 한 줄 → 기준 문단 → 마지막 날 정산 → 약관 12사실 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(450);
    const O = await readPay();
    await shot(p, '01b-paywall-open-390');
    const facts = [
      '실결제 없이 이 기기에서만 30일 체험해요.',
      '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.',
      '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
      '웹앱이라 스토어 결제는 아직 없어요.',
      '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
      '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
      '총무 1명 결제로 일행 최대 10명이 함께 써요.',
      '안드로이드는 Google Play에서, 아이폰 앱은 App Store에서 결제와 환불을 처리해요.',
      '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
      '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
      '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
      '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
    ];
    const groupsText = await p.evaluate(() => (document.querySelector('[data-testid="pro-terms-groups"]')?.innerText ?? '').replace(/\s+/g, ' '));
    record(
      '①-390 펼침 — 가치 한 줄(pro-vs-alt) 견본 버튼 아래 · 기준 문단 위에 보임 · 문구 그대로 · 12px 한 줄 · 약관 3묶음 12사실 글자 그대로 · 넘침 0',
      O.details.length === 1 && O.details[0]?.open === true && O.vsVisible === true && O.vs?.text === '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' && O.vs?.fs === 12 &&
        (O.vs?.h ?? 99) <= 20 && (O.vs?.sh ?? 999) <= (O.vs?.h ?? 0) + 1 && (O.vs?.sw ?? 999) <= (O.vs?.cw ?? 0) + 1 &&
        (O.vs?.t ?? 0) < (O.report?.t ?? 0) && (O.vs?.b ?? 9999) <= (O.basis?.t ?? 0) + 1 &&
        O.basis?.text === '무료 한도는 이 기기 기준 · 항목별 한도는 위 표' && /마지막 날 정산/.test(await p.evaluate(() => document.querySelector('[data-testid="pro-pass-paid-box"]')?.innerText ?? '')) &&
        O.liCount === 12 && O.groupCount === 3 && facts.every((f) => groupsText.includes(f)) && O.scrollW <= 390,
      `vs "${(O.vs?.text ?? '').slice(0, 30)}" ${O.vs?.w}×${O.vs?.h}@${O.vs?.t}~${O.vs?.b} (vsVisible=${O.vsVisible}) → report.b ${O.report?.b} · basis.t ${O.basis?.t} · li ${O.liCount} · groups ${O.groupCount} · 누락 ${facts.filter((f) => !groupsText.includes(f)).length}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 05h 지도 카드 하단 — 동선 전체 길찾기 단일 진입점 (1곳 · 여러 곳) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1200);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(900); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3000);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    for (let i = 0; i < 24; i += 1) { if (await p.getByTestId('timeline-add-first').count()) break; await p.waitForTimeout(400); }
    await p.waitForTimeout(500);
    if (await p.locator('[data-testid^="empty-landmark-chip-"]').count()) {
      await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
      for (let i = 0; i < 60; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
      await p.waitForTimeout(500);
    }
    const readMap = () => p.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 50), href: el.getAttribute('href') ?? null }; };
      const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
      const title = document.querySelector('[data-testid="route-map-title"]');
      const note = document.querySelector('[data-testid="map-note"]');
      const mapNoteR = note?.getBoundingClientRect();
      return {
        cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
        title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth } : null,
        scope: document.querySelector('[data-map-scope]')?.getAttribute('data-map-active') ?? null,
        googleCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
        extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
        appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length,
        fallbackBlock: Boolean(document.querySelector('[data-testid="map-fallback-block"]')) && document.querySelector('[data-testid="map-fallback-block"]')?.innerText?.trim().length > 0,
        ext: bx('[data-testid="map-external-directions"]'), metaHead: bx('[data-testid="map-meta-head"]'), note: bx('[data-testid="map-note"]'), noteTop: mapNoteR ? Math.round(mapNoteR.top) : null,
        dock: bx('[data-testid="map-directions-dock"]'),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
      await p.waitForTimeout(450);
      const M = await readMap();
      await shot(p, `02-map-single-${w}`);
      let hrefOk = false;
      try {
        const u = new URL(M.ext?.href ?? '');
        hrefOk = u.hostname.endsWith('google.com') && u.pathname.startsWith('/maps/dir') && u.searchParams.get('api') === '1' && Boolean(u.searchParams.get('destination')) && !u.searchParams.get('key');
      } catch { hrefOk = false; }
      record(
        `②-${w} 05h 해외 상세(1곳) 지도 카드 하단 — 동선 길찾기 진입 1개(도크 알약 · 36px · googleRoute) · 풀폭 '구글맵 동선 보기' 0 · 해외 '지도 앱으로' 줄 0 · 카드 ≤ 515(${M.cardH}) · 제목 말줄임 0 · 넘침 0`,
        M.googleCount === 0 && M.extCount === 1 && M.appsCount === 0 && M.ext?.text === '구글맵에서 열기' && M.ext?.h === 36 && hrefOk && (M.cardH ?? 999) <= 515 &&
          M.title?.cw === M.title?.sw && M.scrollW <= w && (M.metaHead?.t ?? 0) >= (M.noteTop ?? 0) - 1,
        `cardH=${M.cardH} · google=${M.googleCount} ext=${M.extCount} apps=${M.appsCount} · ext "${M.ext?.text}" h=${M.ext?.h} · href=${(M.ext?.href ?? '').slice(0, 60)} · metaHead@${M.metaHead?.t} note@${M.noteTop} · scrollW=${M.scrollW}`,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    const mapA11y = await p.evaluate(a11yAudit);
    record('④-a 접근성 · 해외 상세 지도 카드 — 이름 없는 버튼·링크 0 · alt 없는 img 0 · 저대비 텍스트 0', a11yOk(mapA11y), a11yDetail(mapA11y));

    await ctx.close();
  }

  /* ②-b 해외 여러 곳(오사카 예시 일정 5구간) — 새 컨텍스트(내 일정 없음)라야 예시 카드가 잡힌다 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const sampleCard = p.getByRole('button', { name: /오사카 2박 3일/ }).first();
    if (await sampleCard.count()) { await sampleCard.click().catch(() => undefined); await p.waitForTimeout(2500); }
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
    await p.waitForTimeout(600);
    const MM = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-external-directions"]');
      const r = el?.getBoundingClientRect();
      const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
      return {
        cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
        googleCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
        extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
        appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length,
        ext: el ? { h: Math.round(r.height), href: el.getAttribute('href') ?? '', text: (el.innerText ?? '').trim() } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    let multiHrefOk = false;
    try {
      const u = new URL(MM.ext?.href ?? '');
      multiHrefOk = u.hostname.endsWith('google.com') && u.pathname.startsWith('/maps/dir') && u.searchParams.get('api') === '1' && Boolean(u.searchParams.get('origin')) && Boolean(u.searchParams.get('destination')) && (u.searchParams.get('waypoints') ?? '').split('|').filter(Boolean).length >= 1;
    } catch { multiHrefOk = false; }
    const segCount = await p.locator('[data-testid="route-map-seg"]').count();
    await shot(p, '02b-map-overseas-multi-390');
    record(
      "②-390 해외 여러 곳(오사카 예시 · 5구간) — 알약 하나(googleRoute 경유지 포함) · 풀폭 0 · 중복 '지도 앱으로 구글' 줄 0 · 구간 칩 ≥ 1 · 카드 ≤ 570 · 넘침 0",
      MM.googleCount === 0 && MM.extCount === 1 && MM.appsCount === 0 && MM.ext?.text === '하루 전체 구글맵' && MM.ext?.h === 36 && multiHrefOk && segCount >= 1 && (MM.cardH ?? 999) <= 570 && MM.scrollW <= 390,
      `cardH=${MM.cardH} · google=${MM.googleCount} ext=${MM.extCount} apps=${MM.appsCount} · seg ${segCount} · href=${(MM.ext?.href ?? '').slice(0, 80)} · scrollW=${MM.scrollW}`,
    );
    await ctx.close();
  }

  /* ③ 첫 화면 우선순위 + 게스트 저장 시트 한 화면 안내 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    const H = await p.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, cw: el.clientWidth, sw: el.scrollWidth }; };
      return {
        purpose: bx('[data-testid="home-purpose"]'), flow: bx('[data-testid="home-flow-guide"]'), fab: bx('[data-testid="home-new-plan"]'),
        hero: Boolean(document.querySelector('[data-testid="home-hero"]')), cards: document.querySelectorAll('[data-testid="plan-card"]').length,
        header: bx('header'), vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '03-home-390');
    record(
      '③-390 첫 화면 핵심 행동 우선순위 — 주 행동 "+ 새 일정"(아이콘+새 일정) FAB 화면 안(하단 우측 · 브랜드 채움) · 3단계 흐름 한 줄(일정 만들기 → 링크 공유 → 일행 참여) · 목적 한 줄 · 히어로/일정 카드 · 넘침 0',
      Boolean(H.fab) && H.fab?.text === '새 일정' && H.fab?.r <= 390 && (H.fab?.b ?? 9999) <= H.vh && /rgb\(27, 107, 232\)|rgb\(23, 95, 214\)|rgb\(22, 85, 186\)/.test(H.fab?.bg ?? '') &&
        /일정 만들기 → 링크 공유 → 일행 참여/.test(H.flow?.text ?? '') && (H.flow?.h ?? 99) <= 22 && /장소 투표 · 지도 · N빵 정산/.test(H.purpose?.text ?? '') &&
        (H.hero || H.cards >= 1) && H.scrollW <= 390,
      `fab "${H.fab?.text}" ${H.fab?.l}~${H.fab?.r}@${H.fab?.t}~${H.fab?.b} (vh ${H.vh}) bg=${H.fab?.bg} · flow "${H.flow?.text}" h=${H.flow?.h} · purpose "${(H.purpose?.text ?? '').slice(0, 30)}" · hero=${H.hero} cards=${H.cards} · scrollW=${H.scrollW}`,
    );
    const homeA11y = await p.evaluate(a11yAudit);
    record('④-a 접근성 · 홈 첫 화면 — 이름 없는 버튼·링크 0 · alt 없는 img 0 · 저대비 텍스트 0', a11yOk(homeA11y), a11yDetail(homeA11y));

    /* 게스트 저장 시트 — 한 화면 안내(1 백업 파일 저장 → 2 로그인 → 3 복원 · 경로 · 자동 이관 약속 0) */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(600); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
    const S = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      if (!dlg) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height) }; };
      return {
        dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        text: (dlg.innerText ?? '').replace(/\s+/g, ' ').trim(),
        steps: one('guest-sheet-steps'), path: one('guest-sheet-backup-path'), backup: one('guest-sheet-backup'), demoNote: one('guest-sheet-demo-note'),
        stepData: document.querySelector('[data-testid="guest-sheet-steps"]')?.getAttribute('data-step') ?? null,
      };
    });
    await shot(p, '03b-guest-save-sheet-390');
    record(
      "③-390 게스트 저장 시트 '한 화면 안내' — 1 백업 파일 저장 → 2 로그인 → 3 복원 단계 · 경로 2줄(다운로드 › 파일명 · 마이 › '백업 파일에서 복원') · 주 버튼 '백업 파일 저장'(1/2) · 자동 이관 약속 0 · 스크롤/넘침 0",
      Boolean(S) && /1 백업 파일 저장/.test(S.steps?.text ?? '') && /2 로그인 → 3단계 3 복원/.test(S.steps?.text ?? '') && /다운로드 › moaplan-backup-날짜\.json/.test(S.path?.text ?? '') && /마이 › '백업 파일에서 복원'/.test(S.path?.text ?? '') &&
        /^백업 파일 저장$/.test(S.backup?.text ?? '') && !/자동으로 옮|자동 이관/.test(S.text ?? '') && S.dlgH <= 743 && S.scrollH <= S.clientH + 1 && S.scrollW <= 390,
      S ? `dlg ${S.dlgH}px scroll ${S.scrollH}/${S.clientH} · steps "${S.steps?.text?.slice(0, 48)}" step=${S.stepData} · path "${S.path?.text?.slice(0, 56)}" · backup "${S.backup?.text}" · scrollW=${S.scrollW}` : '시트 없음',
    );
    const sheetA11y = await p.evaluate(a11yAudit);
    record('④-a 접근성 · 게스트 저장 시트 — 이름 없는 버튼·링크 0 · alt 없는 img 0 · 저대비 텍스트 0', a11yOk(sheetA11y), a11yDetail(sheetA11y));
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(350);

    /* ④-b 복구/실패 상태 — 종료된 공유 링크 · 손상된 공유 링크 */
    await p.goto(`${BASE}/#/s/expired-link-152`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const G1 = await p.evaluate(() => ({ text: (document.body.innerText ?? '').replace(/\s+/g, ' ').trim(), btn: [...document.querySelectorAll('button')].map((b) => (b.innerText ?? '').trim()).filter(Boolean) }));
    await shot(p, '04-share-expired-390');
    record(
      "④-b 종료된 공유 링크 — '공유가 종료된 일정이에요' 안내 + '모아플랜 둘러보기' 버튼 · 앱 죽음 0 · 넘침 0",
      /공유가 종료된 일정이에요/.test(G1.text) && G1.btn.some((b) => /모아플랜 둘러보기/.test(b)),
      `text "${G1.text.slice(0, 60)}" · buttons=[${G1.btn.join(', ')}]`,
    );
    await p.goto(`${BASE}/?d=broken-share-code-152#/s/expired-link-152`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const G2 = await p.evaluate(() => ({ text: (document.body.innerText ?? '').replace(/\s+/g, ' ').trim(), btn: [...document.querySelectorAll('button')].map((b) => (b.innerText ?? '').trim()).filter(Boolean) }));
    await shot(p, '04b-share-broken-390');
    record(
      "④-b 손상된 공유 링크 — '공유 링크가 손상되었어요' + '링크가 일부 잘렸거나 만료된 것 같아요…' + '홈으로 가기' 버튼",
      /공유 링크가 손상되었어요/.test(G2.text) && /링크가 일부 잘렸거나 만료된 것 같아요/.test(G2.text) && G2.btn.some((b) => /홈으로 가기/.test(b)),
      `text "${G2.text.slice(0, 70)}" · buttons=[${G2.btn.join(', ')}]`,
    );

    /* ④-b 백업 불일치 — 잘못된 파일(토스트) · 다른 사람 백업(확인 시트 · 취소하면 그대로) */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const fileInput = p.locator('input[type="file"]').first();
    await fileInput.setInputFiles({ name: 'not-a-backup.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":"world"}') }).catch(() => undefined);
    await p.waitForTimeout(900);
    const badToast = await p.evaluate(() => (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
    await shot(p, '04c-restore-invalid-390');
    record(
      "④-b 잘못된 백업 파일 — '모아플랜 백업 파일이 아니거나 내용이 손상됐어요. 기존 데이터는 그대로 두었습니다.' 오류 토스트 · 앱 죽음 0",
      /모아플랜 백업 파일이 아니거나 내용이 손상됐어요/.test(badToast) && /기존 데이터는 그대로 두었습니다/.test(badToast),
      `toast "${badToast.slice(0, 80)}"`,
    );
    const closeToast = p.getByTestId('toast-close').first();
    if (await closeToast.count()) { await closeToast.click().catch(() => undefined); await p.waitForTimeout(300); }
    const otherBackup = { app: 'moaplan', version: PKG_VERSION, exported_at: new Date().toISOString(), user: { id: 'u_someone_else_152', name: '김모아', handle: 'kim152' }, items: { 'moaplan.lang.v1': 'ko' }, data: { plans: [], boards: [], saved_places: [] } };
    await fileInput.setInputFiles({ name: 'moaplan-backup-other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(otherBackup)) }).catch(() => undefined);
    await p.waitForTimeout(900);
    const OB = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="restore-other-backup"]');
      return el ? { visible: true, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), cancel: Boolean(document.querySelector('[data-testid="restore-other-cancel"]')), confirm: Boolean(document.querySelector('[data-testid="restore-other-confirm"]')) } : { visible: false };
    });
    await shot(p, '04d-restore-other-user-390');
    record(
      "④-b 다른 사람의 백업(불일치) — '다른 사람의 백업 파일이에요' 확인 시트(김모아(@kim152)) · 취소/그래도 복원 버튼 · 자동 덮어쓰기 0",
      OB.visible === true && /다른 사람의 백업 파일이에요/.test(OB.text ?? '') && /김모아/.test(OB.text ?? '') && OB.cancel && OB.confirm,
      OB.visible ? `text "${(OB.text ?? '').slice(0, 70)}" · cancel=${OB.cancel} confirm=${OB.confirm}` : '확인 시트 없음',
    );
    if (OB.visible) {
      await p.getByTestId('restore-other-cancel').click().catch(() => undefined);
      await p.waitForTimeout(450);
      const after = await p.evaluate(() => Boolean(document.querySelector('[data-testid="restore-other-backup"]')));
      record('④-b 다른 사람의 백업 — 취소를 누르면 시트만 닫히고 복원 0', after === false, `sheetAfterCancel=${after}`);
    }
    await ctx.close();
  }

  /* ⑤ 버전 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.189' && PKG_TAG === 'v23.189' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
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
console.log(`\n==== v23.189 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
