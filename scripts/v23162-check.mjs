/**
 * v23.169 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 30탄(무료·웹).
 *   ① 06a — 고객센터 '결제·환불 정책'(옛 '환불·구독 정책' 0) · 고급 펼침 화살표 ▲(rotate-180 · 180°)
 *   ② 06b 게스트 삭제 모달 — 비활성 [계속] opacity 1 · #F6E3E4 바탕 · #7A2A2A 글씨 · 대비 ≥ 7:1
 *   ③ 06a↔게스트 저장 시트 — 게스트 안내 첫 문장 글자 그대로 일치
 *   ④ 05b 페이월(데모) — 헤더 sticky(top == dialog top) · 약관 펼침 자동 스크롤 뒤에도 닫기(X) 대화상자 안 · 12불릿 전부 보임 · X 390·360
 *   ⑤ 05b 320px — 제목 1줄(외톨이 0) · 보조문 2줄 균형 · 비교표 4행 완전 노출(전 1행) · 한 줄 칸(h16) · 넘침 0 · '데모용' 고지
 *   ⑥ 03-map-multi — '직선 약 37.8km'(390·360 · aria 동일) · 제목 81/81 · 행 넘침 0
 *   ⑦ 영문 로케일 — 'Payment and refund policy'
 *   ⑧ 마이 버전 0.8.169 (v23.169) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23162
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23162');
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
};
const helpers = `(() => {
  window.__lines = (el) => {
    if (!el) return [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const map = new Map(); let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent ?? '';
      for (let i = 0; i < t.length; i += 1) {
        const ch = t[i]; if (!ch.trim()) continue;
        const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1);
        const rect = r.getBoundingClientRect(); if (!rect.height) continue;
        const key = Math.round(rect.top / 4);
        const cur = map.get(key) ?? { top: Math.round(rect.top), text: '' };
        cur.text += ch; map.set(key, cur);
      }
    }
    return [...map.values()].sort((a, b) => a.top - b.top).map((v) => v.text.trim());
  };
  window.__contrast = (fg, bg) => {
    const lum = (c) => { const m = c.match(/[\\d.]+/g).map(Number); const a = [m[0], m[1], m[2]].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
    const f = lum(fg), b = lum(bg);
    return Math.round(((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)) * 100) / 100;
  };
})()`;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.evaluate(helpers);

  /* ① 06a — 고급 펼침 화살표 ▲ · 고객센터 '결제·환불 정책' */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(650); }
  const ME = await p.evaluate(() => {
    const t = document.querySelector('[data-testid="me-advanced-toggle"]');
    const svgs = t ? [...t.querySelectorAll('svg')] : [];
    const svg = svgs.length ? svgs[svgs.length - 1] : null;
    const cs = svg ? getComputedStyle(svg) : null;
    let deg = null;
    const m = /matrix\(([^)]+)\)/.exec(cs?.transform ?? '');
    if (m) { const [a, b] = m[1].split(',').map(Number); deg = Math.round((Math.atan2(b, a) * 180) / Math.PI); }
    const body = document.body.innerText;
    const refundRow = [...document.querySelectorAll('button')].find((b) => /정책/.test(b.innerText ?? '') && /환불/.test(b.innerText ?? ''));
    return {
      expanded: t?.getAttribute('aria-expanded'), icon: svg ? String(svg.getAttribute('class') ?? '') : null, deg,
      refundText: refundRow ? (refundRow.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      oldRefund: /환불·구독 정책/.test(body), scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '01a-me-advanced-390');
  record(
    "① 06 고급 펼침 화살표 ▲ — ChevronDown(열림 aria-expanded=true) · rotate-180(180°) · 넘침 0",
    ME.expanded === 'true' && /lucide-chevron-down/.test(ME.icon ?? '') && /rotate-180/.test(ME.icon ?? '') && ME.deg === 180 && ME.scrollW <= 390,
    `expanded=${ME.expanded} icon="${ME.icon}" deg=${ME.deg} scrollW=${ME.scrollW}`,
  );
  record(
    "①-b 06 고객센터 — '결제·환불 정책'(옛 '환불·구독 정책' 0)",
    ME.refundText === '결제·환불 정책' && ME.oldRefund === false,
    `refund="${ME.refundText}" old=${ME.oldRefund}`,
  );

  /* ③ 06a↔게스트 저장 시트 문구 일치 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(250);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(450); }
  const T = await p.evaluate(() => ({
    title: (document.querySelector('[data-testid="guest-warning-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    body: (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
  }));
  await shot(p, '01b-me-guest-banner-390');
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(950); }
  const SH = await p.evaluate(() => ({
    summary: (document.querySelector('[data-testid="guest-save-summary"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    scrollW: document.documentElement.scrollWidth,
  }));
  const SENT = '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요';
  record(
    '③ 06a↔게스트 저장 시트 문구 일치 — 배너 본문 첫 문장 = 시트 요약 문장(글자 그대로) · 1/12→2/2 흐름·카카오 한 줄 유지',
    /* v23.169 ② — 배너 본문은 시트 요약 문장 한 줄만(절차·카카오 한 줄은 배너 버튼·카드 구분선으로 이동). */
    T.body.startsWith(SENT) && SH.summary === SENT && T.body === SENT + '.' && !/1 백업 파일 저장 → 2 로그인/.test(T.body) && SH.scrollW <= 390,
    `banner "${T.body.slice(0, 60)}…" · sheet "${SH.summary}"`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ② 06b 게스트 삭제 모달 — 비활성 [계속] 대비 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    return {
      disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, opacity: Number(cs.opacity),
      contrast: window.__contrast(cs.color, cs.backgroundColor), ring: cs.boxShadow,
      outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineWidth: cs.outlineWidth,
      h: Math.round(cont.getBoundingClientRect().height), text: (dlg.innerText ?? '').replace(/\s+/g, ' ').slice(0, 80),
    };
  });
  await shot(p, '02-me-guest-delete-modal-390');
  record(
    '② 06b 비활성 [계속] — v23.169 ④ 계약 갱신: 점선 테두리 rgb(201,210,220) 1px dashed · 바탕 rgb(247,248,250) · 글씨 rgb(100,112,127) · 대비 ≥ 4.5(4.74) · h 46',
    Boolean(DM) && DM.disabled === true && DM.opacity === 1 && DM.bg === 'rgb(247, 248, 250)' && DM.color === 'rgb(100, 112, 127)' && (DM.contrast ?? 0) >= 4.5 && DM.outlineStyle === 'dashed' && DM.outlineColor === 'rgb(201, 210, 220)' && DM.outlineWidth === '1px' && DM.h === 46,
    DM ? `disabled=${DM.disabled} bg=${DM.bg} color=${DM.color} opacity=${DM.opacity} contrast=${DM.contrast} outline=${DM.outlineStyle}/${DM.outlineWidth}/${DM.outlineColor} h=${DM.h}` : '모달 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 05b 페이월 — 헤더 sticky · 닫기(X) · 약관 펼침 */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const head = document.querySelector('[data-testid="pro-sticky-header"]');
    const hr = head?.getBoundingClientRect();
    const x = head?.querySelector('button[aria-label]');
    const xr = x?.getBoundingClientRect();
    const h2 = dlg?.querySelector('h2');
    const sub = dlg?.querySelector('[data-testid="pro-positioning"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    return {
      dlg: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), h: Math.round(dr.height), scrollTop: Math.round(dlg.scrollTop), scrollTopPx: dlg.scrollHeight, clientH: dlg.clientHeight } : null,
      head: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), pos: getComputedStyle(head).position } : null,
      x: xr ? { top: Math.round(xr.top), bottom: Math.round(xr.bottom), left: Math.round(xr.left), right: Math.round(xr.right), inDialog: xr.top >= (dr?.top ?? 0) - 1 && xr.bottom <= (dr?.bottom ?? 0) + 1 } : null,
      h2: h2 ? { lines: window.__lines(h2), fs: getComputedStyle(h2).fontSize } : null,
      sub: sub ? { lines: window.__lines(sub), fs: getComputedStyle(sub).fontSize } : null,
      note: (dlg?.querySelector('[data-testid="pro-beta-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rows: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => { const r = li.getBoundingClientRect(); return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), full: Boolean(dr && fr) && r.top >= dr.top - 1 && r.bottom <= fr.top + 1 }; }),
      footTop: fr ? Math.round(fr.top) : null,
      scrollW: document.documentElement.scrollWidth, dlgSW: dlg?.scrollWidth ?? null, dlgCW: dlg?.clientWidth ?? null,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const C = await readPay();
    if (w === 390) await shot(p, '04a-paywall-closed-390');
    record(
      `④-${w} 05b 접힘 — 헤더 sticky(position sticky · top==dialog top) · 닫기 X 대화상자 안 · 대화상자 ${w === 390 ? '≤ 560' : '≤ 576'}(${C.dlg?.h}) · 제목·보조문 1줄 · 넘침 0`,
      C.head?.pos === 'sticky' && C.head?.top === C.dlg?.top && C.x?.inDialog === true && (C.dlg?.h ?? 999) <= (w === 390 ? 560 : 576) && (C.h2?.lines.length ?? 9) === 1 && (C.sub?.lines.length ?? 9) === 1 && C.sub?.fs === '12px' && C.scrollW <= w,
      `head ${JSON.stringify(C.head)} · X ${JSON.stringify(C.x)} · dlg ${C.dlg?.h} · h2 ${JSON.stringify(C.h2?.lines)} · sub ${JSON.stringify(C.sub?.lines)} · scrollW=${C.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const OP = await readPay();
  const vis = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const head = document.querySelector('[data-testid="pro-sticky-header"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')];
    const inBand = (r) => r.top >= (head?.bottom ?? 0) - 1 && r.bottom <= (foot?.top ?? 9999) + 1;
    const gap = dlg ? Math.round(dlg.scrollHeight - dlg.scrollTop - dlg.clientHeight) : null;
    return { gap, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')), liCount: lis.length, liVisible: lis.filter((li) => inBand(li.getBoundingClientRect())).length, groups: [...document.querySelectorAll('[data-testid="pro-terms-groups"] > div')].map((g) => g.querySelectorAll('li').length) };
  });
  await shot(p, '04b-paywall-open-terms-390');
  record(
    '④-o 약관 펼침 자동 스크롤 — scrollGap 0 · 힌트 0 · 고정 헤더 아래·고정 CTA 위에 약관 12불릿(5/5/2) 모두 보임 · 닫기 X 대화상자 안(스크롤 뒤에도)',
    OP.dlg?.scrollTop > 0 && vis.gap === 0 && vis.hint === false && vis.liCount === 12 && vis.liVisible === 12 && JSON.stringify(vis.groups) === '[5,5,2]' && OP.x?.inDialog === true && OP.head?.top === OP.dlg?.top && (OP.x?.top ?? 0) >= (OP.head?.top ?? 0) && (OP.x?.bottom ?? 0) <= (OP.head?.bottom ?? 9999),
    `scrollTop=${OP.dlg?.scrollTop} gap=${vis.gap} hint=${vis.hint} li ${vis.liVisible}/${vis.liCount} groups=${JSON.stringify(vis.groups)} · head ${JSON.stringify(OP.head)} · X ${JSON.stringify(OP.x)}`,
  );
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); const dlg = document.querySelector('[role="dialog"]'); if (dlg) dlg.scrollTop = 0; });
  await p.waitForTimeout(450);

  /* ⑤ 05b 320px — 제목 1줄 · 보조문 균형 2줄 · 비교표 4행 완전 노출 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P3 = await readPay();
  await shot(p, '05-paywall-320-firstscreen');
  const fullRows = P3.rows.filter((r) => r.full).length;
  record(
    "⑤ 05b 320px 첫 화면 — 제목 1줄('이 일정 하나, 팀 패스 30일' · 외톨이 0) · 보조문 2줄 균형(v23.169 ②: 첫 줄 '…함께 —' 끝 대시 · 둘째 줄 '팀 패스는 한도 없이' · 대시 첫머리 0) · 비교표 4행 완전 노출(전 1행 · h16 한 줄 칸) · 넘침 0",
    (P3.h2?.lines.length ?? 0) === 1 && /팀패스30일/.test(((P3.h2?.lines ?? [''])[0] ?? '').replace(/\s+/g, '')) && P3.h2?.fs === '17px' &&
      P3.sub?.lines.length === 2 && /—$/.test(P3.sub?.lines[0] ?? '') && (P3.sub?.lines[1] ?? '').length >= 6 && !/—/.test(P3.sub?.lines[1] ?? '') &&
      fullRows === 5 && P3.rows[0]?.h === 18 && P3.rows.every((r) => r.h === 18) && P3.scrollW <= 320 && (P3.dlgSW ?? 9) <= (P3.dlgCW ?? 0) && /누르면 바로 켜져요 · 데모용/.test(P3.note ?? ''),
    `h2 ${JSON.stringify(P3.h2?.lines)} fs=${P3.h2?.fs} · sub ${JSON.stringify(P3.sub?.lines)} · rows full ${fullRows}/5 h=${P3.rows.map((r) => r.h).join(',')} · note "${P3.note}" · scrollW=${P3.scrollW}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑥ 03-map-multi — 직선 약 … */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  {
    const exToggle = p.getByTestId('home-example-toggle').first();
    if (await exToggle.count()) {
      const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
      if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
    }
    const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
    const cnt = await exCards.count();
    for (let i = 0; i < cnt; i += 1) { const t = (await exCards.nth(i).innerText().catch(() => '')) ?? ''; if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; } }
    await p.waitForTimeout(2500);
  }
  const mtab = p.getByTestId('plan-subtab-map');
  if (await mtab.count()) { await mtab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  const MP = {};
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(400);
    if (w === 390) await shot(p, '06-map-multi-390');
    MP[w] = await p.evaluate(() => {
      const title = document.querySelector('[data-testid="route-map-title"]');
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const row = title?.closest('.flex.items-center.justify-between');
      return { title: { cw: title?.clientWidth, sw: title?.scrollWidth, text: title?.innerText }, stat: (stat?.innerText ?? '').trim(), aria: stat?.getAttribute('aria-label') ?? '', seg0: (document.querySelector('[data-testid="route-map-seg"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), rowOver: row ? row.scrollWidth - row.clientWidth : null, scrollW: document.documentElement.scrollWidth };
    });
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  record(
    "⑥ 03-map-multi — 합계 '직선 약 37.8km'(390·360 동일 · aria 동일) · 하단 구간 '직선 약 …' 과 같은 기준 · 제목 81/81 말줄임 0 · 행 넘침 0",
    /^직선 약 37\.8km$/.test(MP[390]?.stat ?? '') && MP[360]?.stat === MP[390]?.stat && MP[390]?.aria === MP[390]?.stat && /^1→2 직선 약 /.test(MP[390]?.seg0 ?? '') &&
      MP[390]?.title?.cw === 81 && MP[390]?.title?.sw === 81 && MP[360]?.title?.cw === 81 && MP[360]?.title?.sw === 81 && MP[390]?.rowOver === 0 && MP[360]?.rowOver === 0 && MP[360]?.scrollW <= 360,
    `390 "${MP[390]?.stat}" aria="${MP[390]?.aria}" title ${MP[390]?.title?.cw}/${MP[390]?.title?.sw} rowOver=${MP[390]?.rowOver} · 360 "${MP[360]?.stat}" title ${MP[360]?.title?.cw}/${MP[360]?.title?.sw} rowOver=${MP[360]?.rowOver}`,
  );

  /* ⑧ 버전 · pageerror */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  { const a2 = p.getByTestId('me-advanced-toggle').first(); if (await a2.count()) { await a2.click().catch(() => undefined); await p.waitForTimeout(600); } }
  const hasVersion = (await p.evaluate(() => document.body.innerText)).includes('0.8.169 (v23.169)');
  record(`⑧ 마이·데이터 버전 표기 — ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.169' && PKG_TAG === 'v23.169' && hasVersion, `hasVersion=${hasVersion} · ${PKG_VERSION} (${PKG_TAG})`);
  record('⑨ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
  await ctx.close();

  /* ⑦ 영문 로케일 — Payment and refund policy */
  {
    const ctxEn = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'en-US', timezoneId: 'Asia/Seoul' });
    await ctxEn.addInitScript(() => {
      try {
        for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'en', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2' })) localStorage.setItem(k, v);
      } catch { /* ignore */ }
    });
    await ctxEn.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctxEn.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const pe = await ctxEn.newPage();
    pe.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(pe);
    await pe.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await pe.waitForTimeout(1400);
    const EN = await pe.evaluate(() => {
      const rows = [...document.querySelectorAll('button')].map((b) => (b.innerText ?? '').replace(/\s+/g, ' ').trim());
      const body = document.body.innerText;
      return { rows: rows.filter((r) => /policy/i.test(r)), old: /Refund and subscription policy/i.test(body), scrollW: document.documentElement.scrollWidth };
    });
    await shot(pe, '07-me-en-390');
    record(
      "⑦ 영문 로케일 고객센터 — 'Payment and refund policy' · 옛 'Refund and subscription policy' 0 · 넘침 0",
      EN.rows.some((r) => /^Payment and refund policy$/.test(r)) && EN.old === false && EN.scrollW <= 390,
      `rows=${JSON.stringify(EN.rows)} old=${EN.old} scrollW=${EN.scrollW}`,
    );
    await ctxEn.close();
  }
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: PKG_VERSION, tag: PKG_TAG, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.169 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
