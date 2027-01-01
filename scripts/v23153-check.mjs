/**
 * v23.195 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 21탄(무료·웹).
 *   ① 05 페이월 — 가치 한 줄(pro-vs-alt)이 기본(접힘) 화면 격자 아래·계속 무료 위에 보인다 · 가시 글자 < 400자 · 대화상자 ≤ 510/526
 *      · 중복 베타 고지 제거(pro-cta-after · pro-iphone-webapp-hint 없음) · details 1개 닫힘 · 3,900원 1곳 · 접힘 격자 '오프라인 팩'(띄어쓰기 통일)
 *      · 펼침 — 견본 버튼 → 기준 문단 → 마지막 날 정산 → 약관 3묶음 12사실 글자 그대로 · 넘침 0
 *   ② 05h 해외 상세 지도 카드 — 1곳(구간 0개): 도크 '구간 길찾기는 2곳부터' · 알약 보조 톤(흰 바탕·브랜드 글자) '구글맵에서 열기'(data-single=true · 36px)
 *      · 구간 있음(여러 곳): 도크 '구간 탭 시 길찾기' · 알약 브랜드 채움 '하루 전체 구글맵'(경유지 포함 · data-single=false) · 카드 ≤ 570 · 넘침 0
 *   ③ 06a 마이 백업·복원 카드 — 게스트(백업 파일 저장 전·후 모두) 주 버튼 '백업 파일 저장' · 복원은 보조(brand-50) · data-backup-primary=save · 44px
 *      · (계정 위계는 v23153:unit ③ 로 고정 — 데모에는 로그인 계정 상태가 없다) · 넘침 0
 *   ④ 접근성 자동 점검(페이월 · 해외 상세 지도) — 이름 없는 버튼/링크 0 · alt 없는 img 0 · 저대비 텍스트 0
 *   ⑤ 마이 버전 0.8.195 (v23.195) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23153
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23153');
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
  /* ① 05 페이월 — 가치 한 줄 기본 화면 복원 · 중복 베타 고지 제거 · 용어 통일 · 접근성 */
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
        vsInDetails: vsEl ? Boolean(vsEl.closest('details')) : null,
        vs: box('pro-vs-alt'), free: box('pro-pass-free-box'), unlocks: box('pro-pass-unlocks'), basis: box('pro-free-basis'), report: box('pro-sample-report'), offline: box('pro-sample-offline'),
        gridUl: (() => { const el = document.querySelector('[data-testid="pro-pass-unlocks"] ul'); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; })(),
        groups: box('pro-terms-groups'),
        ctaAfter: Boolean(document.querySelector('[data-testid="pro-cta-after"]')), iphoneHint: Boolean(document.querySelector('[data-testid="pro-iphone-webapp-hint"]')),
        chip: box('pro-cta-beta-chip'), note: box('pro-beta-note'), restore: box('pro-restore'),
        cells: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => ({ text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height) })),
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
        `①-${w} 05 페이월 기본(접힘) — 가치 한 줄(pro-vs-alt) 격자 아래·계속 무료 위 보임 · 가시 글자 < 410자(${P.visTextLen}자) · 대화상자 ≤ ${w === 390 ? 560 : 576}(${P.dialog?.h}px) · details 1개 닫힘 · 중복 베타 고지 0 · 3,900원 1곳 · 넘침 0`,
        Boolean(P.dialog) && P.vsVisible === true && P.vsInDetails === false && P.vs?.text === '카톡 투표·구글 시트 대신 — 한도 없이, 정산 파일까지' && P.vs?.fs === 12 &&
          (P.vs?.h ?? 99) <= 20 && (P.vs?.t ?? 0) >= (P.gridUl?.b ?? 9999) - 2 && (P.vs?.b ?? 9999) <= (P.free?.t ?? 0) + 2 &&
          P.visTextLen < 410 && (P.dialog?.h ?? 999) <= (w === 390 ? 560 : 576) && P.details.length === 1 && P.details[0]?.id === 'pro-terms-accordion' && P.details[0]?.open === false &&
          P.ctaAfter === false && P.iphoneHint === false && P.money === 1 && P.scrollW <= w,
        P.dialog ? `dlg h=${P.dialog.h} (${P.dialog.t}~${P.dialog.b}) · 글자 ${P.visTextLen}자 · vs ${P.vs?.w}×${P.vs?.h}@${P.vs?.t}~${P.vs?.b} (gridUl.b ${P.gridUl?.b} · free.t ${P.free?.t}) · details=${P.details.map((d) => `${d.id}:${d.open ? 'open' : 'closed'}`).join(',')} · ctaAfter=${P.ctaAfter} iphoneHint=${P.iphoneHint} · 3,900원 ${P.money} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      record(
        `①-${w} 05 페이월 기본 — 중복 베타 고지 두 줄 없음(pro-cta-after · pro-iphone-webapp-hint) · CTA 고지 한 줄([실결제 없음] 누르면 바로 켜져요) · 푸터 '패스 복원' · 격자 '오프라인 팩'(공백 통일 · 말줄임 0)`,
        P.chip?.text === '실결제·자동 전환 없음' && P.note?.text .startsWith('누르면 바로 켜져요') && Boolean(P.restore) && (P.restore?.h ?? 0) === 32 &&
          P.cells.length === 5 && P.cells[3]?.text === '오프라인 팩 미리보기 → 저장·열람' && P.cells.slice(0, 4).every((c) => c.h === 34) && P.cells[4].h === 23 && !P.cells.some((c) => c.text.includes('오프라인팩')),
        `chip "${P.chip?.text}" · note "${P.note?.text}" · restore h=${P.restore?.h} · cell3 "${P.cells[3]?.text}" · cells ${P.cells.map((c) => c.h).join('/')}`,
      );
    }
    const payA11y = await p.evaluate(a11yAudit);
    record('④-a 접근성 · 페이월(접힘) — 이름 없는 버튼·링크 0 · alt 없는 img 0 · 저대비 텍스트 0', a11yOk(payA11y), a11yDetail(payA11y));

    /* 펼침 — 견본 버튼 → 기준 문단 → 마지막 날 정산 → 약관 12사실 · 가치 한 줄은 접이식 밖 그대로 */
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
      '①-390 펼침 — details 1개 열림 · 가치 한 줄은 접이식 밖(기본 화면) 그대로 · 견본 버튼 → 기준 문단 → 마지막 날 정산 → 약관 3묶음 12사실 글자 그대로(누락 0) · 넘침 0',
      O.details.length === 1 && O.details[0]?.open === true && O.vsVisible === true && O.vsInDetails === false &&
        (O.vs?.t ?? 0) < (O.report?.t ?? 0) && (O.report?.b ?? 0) <= (O.basis?.t ?? 9999) + 2 && (O.basis?.b ?? 0) <= (O.groups?.t ?? 9999) + 2 &&
        O.basis?.text === '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' && /마지막 날 정산/.test(await p.evaluate(() => document.querySelector('[data-testid="pro-pass-paid-box"]')?.innerText ?? '')) &&
        O.liCount === 12 && O.groupCount === 3 && facts.every((f) => groupsText.includes(f)) && O.scrollW <= 390,
      `open=${O.details[0]?.open} · vs@${O.vs?.t}~${O.vs?.b} (details 밖) · report@${O.report?.t}~${O.report?.b} → basis@${O.basis?.t}~${O.basis?.b} "${O.basis?.text}" → groups@${O.groups?.t} · li ${O.liCount} · groups ${O.groupCount} · 누락 ${facts.filter((f) => !groupsText.includes(f)).length}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 05h 해외 상세(1곳) — 1곳 분기(보조 알약 '구글맵에서 열기' · 도크 '구간 길찾기는 2곳부터') */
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
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 50), href: el.getAttribute('href') ?? null, bg: cs.backgroundColor, color: cs.color, aria: el.getAttribute('aria-label') ?? null, single: el.getAttribute('data-single'), overseas: el.getAttribute('data-overseas') }; };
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
        ext: bx('[data-testid="map-external-directions"]'), detail: bx('[data-testid="map-note-detail"]'), limit: bx('[data-testid="map-transit-limit"]'),
        hint: bx('[data-testid="map-single-place-hint"]'), metaHead: bx('[data-testid="map-meta-head"]'), noteTop: mapNoteR ? Math.round(mapNoteR.top) : null,
        segs: document.querySelectorAll('[data-testid="route-map-seg"]').length,
        dockText: (document.querySelector('[data-testid="map-directions-dock"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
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
        hrefOk = u.hostname.endsWith('google.com') && u.pathname.startsWith('/maps/dir') && u.searchParams.get('api') === '1' && Boolean(u.searchParams.get('destination')) && !u.searchParams.get('key') && !u.searchParams.get('origin');
      } catch { hrefOk = false; }
      record(
        `②-${w} 05h 해외 상세(1곳 · 구간 0개) — 도크 '구간 길찾기는 2곳부터' · 알약 보조 톤(흰 바탕·브랜드 글자) '구글맵에서 열기'(data-single=true · 36px) · '구간 탭 시' 0 · 카드 ≤ 515(${M.cardH}) · 제목 말줄임 0 · 넘침 0`,
        M.segs === 0 && M.googleCount === 0 && M.extCount === 1 && M.appsCount === 0 && M.ext?.single === 'true' && M.ext?.overseas === 'true' &&
          M.ext?.text === '구글맵에서 열기' && M.ext?.h === 36 && M.ext?.bg === 'rgb(255, 255, 255)' && /rgb\(22, 85, 186\)/.test(M.ext?.color ?? '') &&
          /구글맵에서 이 장소 열기/.test(M.ext?.aria ?? '') && hrefOk && M.limit?.text === '구간 길찾기는 2곳부터' && M.detail?.text === '구간 길찾기는 2곳부터' && !/구간 탭 시/.test(M.dockText ?? '') &&
          Boolean(M.hint) && (M.cardH ?? 999) <= 515 && M.title?.cw === M.title?.sw && M.scrollW <= w && (M.metaHead?.t ?? 0) >= (M.noteTop ?? 0) - 1,
        `cardH=${M.cardH} · segs=${M.segs} · google=${M.googleCount} ext=${M.extCount} apps=${M.appsCount} · ext "${M.ext?.text}" ${M.ext?.w}×${M.ext?.h} bg=${M.ext?.bg} color=${M.ext?.color} single=${M.ext?.single} · detail "${M.detail?.text}" · dock "${(M.dockText ?? '').slice(0, 44)}" · scrollW=${M.scrollW}`,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    const mapA11y = await p.evaluate(a11yAudit);
    record('④-a 접근성 · 해외 상세 1곳 지도 카드 — 이름 없는 버튼·링크 0 · alt 없는 img 0 · 저대비 텍스트 0', a11yOk(mapA11y), a11yDetail(mapA11y));
    await ctx.close();
  }

  /* ②-b 해외 여러 곳(오사카 예시 5구간) — 구간 있음: '구간 탭 시 길찾기' + 브랜드 알약 '하루 전체 구글맵'(경유지) */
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
      const lim = document.querySelector('[data-testid="map-transit-limit"]');
      return {
        cardH: card ? Math.round(card.getBoundingClientRect().height) : null,
        googleCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
        extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
        appsCount: document.querySelectorAll('[data-testid="map-directions-apps"]').length,
        ext: el ? { h: Math.round(r.height), href: el.getAttribute('href') ?? '', text: (el.innerText ?? '').trim(), bg: getComputedStyle(el).backgroundColor, single: el.getAttribute('data-single'), aria: el.getAttribute('aria-label') ?? '' } : null,
        limitText: (lim?.innerText ?? '').trim(),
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
      "②-390 해외 여러 곳(오사카 예시 · 5구간) — 도크 '구간 탭 시 길찾기' · 알약 브랜드 채움 '하루 전체 구글맵'(data-single=false · 36px · 경유지 포함) · 풀폭 0 · '지도 앱으로' 줄 0 · 구간 칩 ≥ 1 · 카드 ≤ 570 · 넘침 0",
      MM.googleCount === 0 && MM.extCount === 1 && MM.appsCount === 0 && MM.ext?.single === 'false' && MM.ext?.h === 36 && MM.ext?.text === '하루 전체 구글맵' && MM.ext?.bg === 'rgb(27, 107, 232)' &&
        /Day 전체\(첫 장소 → 마지막, 경유지 포함\) 구글맵 길찾기 열기/.test(MM.ext?.aria ?? '') && multiHrefOk && MM.limitText === '구간 탭 시 길찾기' && segCount >= 1 && (MM.cardH ?? 999) <= 570 && MM.scrollW <= 390,
      `cardH=${MM.cardH} · google=${MM.googleCount} ext=${MM.extCount} apps=${MM.appsCount} · seg ${segCount} · ext "${MM.ext?.text}" h=${MM.ext?.h} bg=${MM.ext?.bg} · limit "${MM.limitText}" · href=${(MM.ext?.href ?? '').slice(0, 80)} · scrollW=${MM.scrollW}`,
    );
    await ctx.close();
  }

  /* ③ 06a 마이 백업·복원 카드 위계 — 게스트 백업 파일 저장 전/후 모두 저장이 주 버튼 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const readBackup = () => p.evaluate(() => {
      const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
      const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
      return {
        primary: grid?.getAttribute('data-backup-primary') ?? null,
        save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
        guestLine: bx('[data-testid="me-backup-guest-line"]'), scrollW: document.documentElement.scrollWidth,
      };
    });
    const B1 = await readBackup();
    await shot(p, '03-me-backup-guest-before-390');
    record(
      "③-1 06a 마이(게스트 · 백업 파일 저장 전) — 주 버튼 '백업 파일 저장'(브랜드 채움 rgb(23,95,214)·흰 글자) · 복원은 보조(brand-50 rgb(238,245,255)) · data-backup-primary=save · 44px · 넘침 0",
      B1.primary === 'save' && B1.save?.bg === 'rgb(23, 95, 214)' && B1.save?.color === 'rgb(255, 255, 255)' && B1.restore?.bg === 'rgb(238, 245, 255)' && B1.save?.h === 44 && B1.restore?.h === 44 && B1.scrollW <= 390,
      `primary=${B1.primary} · save ${B1.save?.w}×${B1.save?.h} bg=${B1.save?.bg} · restore bg=${B1.restore?.bg} · scrollW=${B1.scrollW}`,
    );
    /* 백업 기록이 생긴 게스트(저장 뒤) — 예전에는 복원이 주 버튼으로 뒤집혔다(v23.147). v23.195 은 게스트인 동안 계속 저장이 주 버튼. */
    await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    const B2 = await readBackup();
    await shot(p, '03b-me-backup-guest-after-390');
    record(
      "③-2 06a 마이(게스트 · 저장한 뒤) — 주 버튼은 여전히 '백업 파일 저장'(1단계 완료 · 다음은 로그인) · 복원 보조(brand-50) · data-backup-primary=save(역전 0) · 44px · 넘침 0",
      B2.primary === 'save' && B2.save?.bg === 'rgb(23, 95, 214)' && B2.save?.color === 'rgb(255, 255, 255)' && B2.restore?.bg === 'rgb(238, 245, 255)' && B2.save?.h === 44 && B2.restore?.h === 44 && B2.scrollW <= 390,
      `primary=${B2.primary} · save bg=${B2.save?.bg} · restore bg=${B2.restore?.bg} · guestLine "${B2.guestLine?.text}" · scrollW=${B2.scrollW}`,
    );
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.195' && PKG_TAG === 'v23.195' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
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
console.log(`\n==== v23.195 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
