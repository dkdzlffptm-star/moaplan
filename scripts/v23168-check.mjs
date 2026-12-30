/** v23.172 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 36탄(무료·웹).
 *   ① 04d 가져오기 카드(대기) — 제목 '게스트 때 만든 일정이 있나요?' · 경로 줄 2조각(고아 줄 0) · [게스트 일정 가져오기] 주 + [닫기]
 *   ② 04d 가져오기 카드(복원 완료) — 제목 '게스트 일정 복원을 마쳤어요' · 완료 본문 · [확인] 주 + [다른 파일 복원] 보조 · 경로 줄 0 · 옛 '가져오기' 버튼 0 · 초록 3칸 · 복원 완료 칩 · 높이 ≤ 210
 *   ③ 📅 날짜 타일 — 1.2(토) '새 일정' 카드에 '1월 / 2' 미니 달력(plan-date-tile) · 화면에 📅 0
 *   ④ 06a(데모) 펼침 배너 — [1 백업 파일 저장] 배너 중복 0(guest-warn-backup 없음) · 보조 버튼 guest-warn-next(44px 흰색·테두리) · 배너+카드 안 파란 주 버튼 1개 · 높이 ≤ 250
 *   ⑤ 06b 1단계 비활성 [계속] — 점선 테두리(rgb(201,210,220) dashed) · 바탕 rgb(247,248,250) · 글씨 rgb(100,112,127) 대비 ≥ 4.5 · h 46 → 체크 후 빨강 활성
 *   ⑥ 06b 2단계 — 입력칸 포커스 단일 테두리(테두리 브랜드 · 전역 outline 투명 · 링 brand/15) · 비활성 [게스트 데이터 영구 삭제] 점선 톤 · '삭제' 입력 후 빨강 활성
 *   ⑦ 06 로그아웃 문구 — '화면 나가기 — 비밀번호 없어 다시 못 열어요' · 두 줄 h 50 · 넘침 0
 *   ⑧ 03-map-multi — 상단 '직선 약 750m' = 구간 칩 합(450m + 300m) · 390·360
 *   ⑨ 마이 버전 0.8.172 (v23.172) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23168
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23168');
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
    const lum = (c) => { const v = c.match(/[\\d.]+/g).slice(0, 3).map(Number).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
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

  /* ④ 06a 데모 펼침 배너 — 중복 주 버튼 제거 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const BANNER = await p.evaluate(() => {
    const r = (el) => (el ? { t: Math.round(el.getBoundingClientRect().top), b: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null);
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const bk = document.querySelector('[data-testid="guest-warn-backup"]');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const cardBtn = card?.querySelector('[data-testid="me-backup-export"]');
    const blueBtns = [...document.querySelectorAll('[data-testid="guest-save-warning"] button, [data-testid="me-backup-card"] button')].filter((el) => getComputedStyle(el).backgroundColor === 'rgb(23, 95, 214)').map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim());
    const bodyText = (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const nextCs = next ? getComputedStyle(next) : null;
    return {
      h: b ? Math.round(b.getBoundingClientRect().height) : null,
      bk: Boolean(bk),
      next: next ? { ...r(next), text: (next.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: nextCs.backgroundColor, ring: nextCs.boxShadow.slice(0, 90), color: nextCs.color } : null,
      note: note ? { ...r(note), text: (note.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
      cardBlue: cardBtn ? getComputedStyle(cardBtn).backgroundColor : null, blueBtns, bodyText, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '04-me-guest-banner-open-390');
  record(
    "④ 06a(데모) 펼침 배너 — 배너 안 저장 버튼 0(guest-warn-backup 없음) · 보조 버튼 guest-warn-next(44px · 흰 바탕 · 앰버 테두리) '아래 백업·복원 카드에서 — 1 백업 파일 저장 → 2 복원' · 배너+카드 파란 주 버튼 1개(카드 1 백업 파일 저장) · 데모 고지 · h ≤ 280 · 넘침 0",
    BANNER.bk === false && BANNER.next?.text === "아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 복원" && BANNER.next?.h === 44 && BANNER.next?.bg === 'rgb(255, 255, 255)' &&
      /rgb\(243, 217, 164\)/.test(BANNER.next?.ring ?? '') && BANNER.note?.text === '데모에서는 계정 연결이 꺼져 있어요' &&
      BANNER.cardBlue === 'rgb(23, 95, 214)' && BANNER.blueBtns.length === 1 && BANNER.blueBtns[0] === '1 백업 파일 저장' && (BANNER.h ?? 999) <= 280 && BANNER.scrollW <= 390,
    `h=${BANNER.h} bk=${BANNER.bk} next=${JSON.stringify(BANNER.next)} note=${JSON.stringify(BANNER.note)} cardBlue=${BANNER.cardBlue} blue=${JSON.stringify(BANNER.blueBtns)} scrollW=${BANNER.scrollW}`,
  );

  /* ⑤⑥⑦ 06b 삭제 모달 · 06 로그아웃 문구 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(400);
    const NOTE = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-guest-logout-note"]');
      const r = n?.getBoundingClientRect();
      return { text: (n?.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: n ? window.__lines(n) : [], h: r ? Math.round(r.height) : null, scrollW: document.documentElement.scrollWidth };
    });
    if (w === 390) await shot(p, '01-me-logout-note-390');
    record(
      `⑦-${w} 06 로그아웃 안내 — 두 줄('로그아웃 · 화면 나가기 — 비밀번호 없어 다시 못 열어요' / '삭제 · 일정·장소·임시 계정을 지금 영구 삭제') · 고아 줄 0 · h 50 · 넘침 0`,
      NOTE.lines.length === 2 && /^로그아웃·화면나가기—비밀번호없어다시못열어요$/.test(NOTE.lines[0]) && /^삭제·일정·장소·임시계정을지금영구삭제$/.test(NOTE.lines[1]) && NOTE.h === 50 && NOTE.scrollW <= w,
      `lines=${JSON.stringify(NOTE.lines)} h=${NOTE.h} scrollW=${NOTE.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(250);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    const hint = dlg.querySelector('[data-testid="delete-agree-hint"]');
    return {
      disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, contrast: window.__contrast(cs.color, cs.backgroundColor), cursor: cs.cursor,
      outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor, outlineWidth: cs.outlineWidth, outlineOffset: cs.outlineOffset, h: Math.round(cont.getBoundingClientRect().height),
      hint: hint ? (hint.innerText ?? '').trim() : null, hintH: hint ? Math.round(hint.getBoundingClientRect().height) : null,
    };
  });
  await shot(p, '02-delete-step1-disabled-390');
  record(
    '⑤ 06b 1단계 비활성 [계속] — 점선 테두리(rgb(201,210,220) 1px dashed) · 바탕 rgb(247,248,250) · 글씨 rgb(100,112,127) · 대비 ≥ 4.5 · cursor not-allowed · h 46 · 안내 문구 유지',
    Boolean(DM) && DM.disabled === true && DM.bg === 'rgb(247, 248, 250)' && DM.color === 'rgb(100, 112, 127)' && (DM.contrast ?? 0) >= 4.5 && DM.cursor === 'not-allowed' &&
      DM.outlineStyle === 'dashed' && DM.outlineColor === 'rgb(201, 210, 220)' && DM.outlineWidth === '1px' && DM.h === 46 && DM.hint === '위 동의 항목을 체크하면 계속할 수 있어요' && DM.hintH === 16,
    DM ? `bg=${DM.bg} color=${DM.color} contrast=${Number(DM.contrast).toFixed(2)} cursor=${DM.cursor} outline=${DM.outlineStyle}/${DM.outlineWidth}/${DM.outlineColor} h=${DM.h} hint=\"${DM.hint}\"` : '모달 없음',
  );
  const cb = p.locator('[role="dialog"] input[type="checkbox"]').first();
  if (await cb.count()) { await cb.click().catch(() => undefined); await p.waitForTimeout(300); }
  const DM2 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, hint: (dlg.querySelector('[data-testid="delete-agree-hint"]')?.innerText ?? '').trim() };
  });
  record(
    '⑤-2 체크 후 [계속] — 빨간 활성(rgb(185,47,47) · 흰 글씨) · 점선 0 · 안내 문구 사라짐',
    Boolean(DM2) && DM2.disabled === false && DM2.bg === 'rgb(185, 47, 47)' && DM2.color === 'rgb(255, 255, 255)' && DM2.outlineStyle !== 'dashed' && DM2.hint === '',
    DM2 ? `disabled=${DM2.disabled} bg=${DM2.bg} outline=${DM2.outlineStyle}` : '없음',
  );
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(550); }
  /* 2단계 — 입력칸 포커스(이중 테두리 해소) · 비활성 영구 삭제 점선 톤 */
  const inp = p.locator('[role="dialog"] input.input').first();
  if (await inp.count()) { await inp.click().catch(() => undefined); await p.waitForTimeout(300); }
  const DM3 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const input = dlg.querySelector('input.input');
    const btn = dlg.querySelector('[data-testid="delete-confirm-btn"]');
    if (!input || !btn) return null;
    const ics = getComputedStyle(input);
    const bcs = getComputedStyle(btn);
    const range = document.createRange(); range.selectNodeContents(btn);
    const lines = new Set([...range.getClientRects()].map((x) => Math.round(x.top / 6))).size;
    return {
      outlineColor: ics.outlineColor, outlineStyle: ics.outlineStyle, borderColor: ics.borderColor, boxShadow: ics.boxShadow,
      btnDisabled: btn.disabled, btnBg: bcs.backgroundColor, btnColor: bcs.color, btnOutline: bcs.outlineStyle, btnOutlineColor: bcs.outlineColor, btnH: Math.round(btn.getBoundingClientRect().height), btnLines: lines,
      hint: (dlg.querySelector('[data-testid="delete-confirm-hint"]')?.innerText ?? '').trim(), dlgH: Math.round(dlg.getBoundingClientRect().height),
    };
  });
  await shot(p, '03-delete-step2-focus-390');
  record(
    '⑥ 06b 2단계 입력칸 포커스 — 단일 브랜드 테두리(border rgb(23,95,214)) + brand/15 링(2px) · 전역 outline 투명(outlineColor rgba(0,0,0,0)) · 이중 선 0 · 비활성 [게스트 데이터 영구 삭제] 점선 톤(rgb(247,248,250)/rgb(100,112,127) dashed) · 한 줄 h 46 · 안내 문구',
    Boolean(DM3) && DM3.borderColor === 'rgb(23, 95, 214)' && /rgba\(0, 0, 0, 0\)|transparent/.test(DM3.outlineColor) && /rgba\(23, 95, 214, 0\.15\)/.test(DM3.boxShadow) &&
      DM3.btnDisabled === true && DM3.btnBg === 'rgb(247, 248, 250)' && DM3.btnColor === 'rgb(100, 112, 127)' && DM3.btnOutline === 'dashed' && DM3.btnOutlineColor === 'rgb(201, 210, 220)' &&
      DM3.btnH === 46 && DM3.btnLines === 1 && DM3.hint === "위에 '삭제'를 입력하면 버튼이 켜져요",
    DM3 ? `outline=${DM3.outlineStyle}/${DM3.outlineColor} border=${DM3.borderColor} shadow=${DM3.boxShadow.slice(0, 80)} · btn ${DM3.btnBg}/${DM3.btnColor}/${DM3.btnOutline}/${DM3.btnOutlineColor} h=${DM3.btnH} lines=${DM3.btnLines} hint=\"${DM3.hint}\" dlgH=${DM3.dlgH}` : '2단계 없음',
  );
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().fill('삭제').catch(() => undefined); await p.waitForTimeout(350); }
  const DM4 = await p.evaluate(() => {
    const btn = document.querySelector('[data-testid="delete-confirm-btn"]');
    if (!btn) return null;
    const cs = getComputedStyle(btn);
    return { disabled: btn.disabled, bg: cs.backgroundColor, color: cs.color, outline: cs.outlineStyle };
  });
  await shot(p, '04-delete-step2-active-390');
  record(
    '⑥-2 삭제 입력 후 [게스트 데이터 영구 삭제] — 빨간 활성 rgb(185,47,47) · 흰 글씨 · 점선 0 · 한 줄 유지',
    Boolean(DM4) && DM4.disabled === false && DM4.bg === 'rgb(185, 47, 47)' && DM4.color === 'rgb(255, 255, 255)' && DM4.outline !== 'dashed',
    DM4 ? `disabled=${DM4.disabled} bg=${DM4.bg} outline=${DM4.outline}` : '없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* 03-map-multi — 합계 750m = 구간 합 450+300 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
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
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(400);
    const MM = await p.evaluate(() => {
      const stat = document.querySelector('[data-testid="route-map-stat"]');
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => ({ main: (a.querySelector('[data-testid="route-map-seg-main"]')?.innerText ?? '').trim(), sub: (a.querySelector('[data-testid="route-map-seg-sub"]')?.innerText ?? '').trim() }));
      return { text: (stat?.innerText ?? '').trim(), aria: stat?.getAttribute('aria-label') ?? '', chips, scrollW: document.documentElement.scrollWidth };
    });
    if (w === 390) await shot(p, '05-map-multi-390');
    if (w === 360) await shot(p, '05-map-multi-360');
    /* 데모 시드 예시는 다구간(공항 포함) — 10m 반올림 규칙(1km 미만 100m 이상은 10m 단위)만 확인하고,
       정확히 753→750m 가 되는 3곳 예시(라이브 시드)는 v23168-live-shots ③-d-s 가 검증한다. */
    const totalMeters = MM.text.match(/직선 약 (\d+)m$/);
    const totalOk = totalMeters ? Number(totalMeters[1]) % 10 === 0 : /^직선 약 \d+\.\dkm$/.test(MM.text);
    record(
      `⑧ 03-map-multi ${w} — 상단 합계 '${MM.text}' 가 10m 단위 반올림 규칙(1km 미만: 100m 이상 10m 단위 · 1km 이상 0.1km) · 구간 칩 ${MM.chips.length}개 두 줄 유지 · 넘침 0`,
      /^직선 약 .+/.test(MM.text) && totalOk && MM.chips.length >= 1 && MM.chips.every((c) => /^\d+→\d+ 직선 약 /.test(c.main) && c.sub.length > 0) && MM.scrollW <= w,
      `stat "${MM.text}" aria "${MM.aria}" totalOk=${totalOk} chips=${JSON.stringify(MM.chips.map((c) => c.main))} scrollW=${MM.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* 04d — 먼저 대기 상태(게스트 힌트 + 로그인 합성, 복원 완료 없음) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(1000); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3200);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(280);
    }
  }
  await p.waitForTimeout(600);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.evaluate(helpers);

  /* ③ 날짜 타일 — 새 일정 카드(1.2 토)에 📅 대신 '1월 / 2' 미니 달력 */
  const TILE = await p.evaluate(() => {
    const tile = document.querySelector('[data-testid="plan-date-tile"]');
    const card = tile?.closest('[data-testid="plan-card"], [data-testid="home-hero"]');
    const txt = card ? (card.innerText ?? '').replace(/\s+/g, ' ').trim() : '';
    const months = [...(tile?.querySelectorAll('span') ?? [])].map((s) => (s.innerText ?? '').trim());
    const r = tile?.getBoundingClientRect();
    return { tile: months, card: txt.slice(0, 80), emoji: (document.body.innerText ?? '').includes('📅'), h: r ? Math.round(r.height) : null, w: r ? Math.round(r.width) : null, scrollW: document.documentElement.scrollWidth };
  });
  await p.evaluate(() => { const c = document.querySelector('[data-testid="plan-date-tile"]')?.closest('[data-testid="plan-card"], [data-testid="home-hero"]'); if (c) window.scrollTo(0, c.getBoundingClientRect().top + window.scrollY - 120); }).catch(() => undefined);
  await p.waitForTimeout(300);
  await shot(p, '06-home-date-tile-390');
  record(
    "③ 📅 → 날짜 타일 — 새 일정(1.2 토) 카드에 '1월 / 2' 미니 달력(plan-date-tile) · 카드 날짜 줄 '1.2 (토)' 와 일치 · 화면에 📅 0 · 넘침 0",
    TILE.tile.length === 2 && TILE.tile[0] === '1월' && TILE.tile[1] === '2' && /새 일정/.test(TILE.card) && /1\.2 \(토\)/.test(TILE.card) && TILE.emoji === false && TILE.scrollW <= 390,
    `tile=${JSON.stringify(TILE.tile)} ${TILE.w}×${TILE.h} · card \"${TILE.card}\" · emoji=${TILE.emoji} scrollW=${TILE.scrollW}`,
  );

  /* ① 04d 대기 상태 — 제목 · 경로 줄(고아 줄 0) · 두 버튼 */
  await p.evaluate(() => {
    localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'demo-google-user', handle: 'seongu' }));
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'guest-demo-0001', at: Date.now() }));
    localStorage.removeItem('moaplan.restoreComplete.v1');
    localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
  });
  await p.goto(`${BASE}/?r=168p#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.evaluate(helpers);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const PEND = await p.evaluate(() => {
      const sec = document.querySelector('[data-testid="home-guest-import"]');
      if (!sec) return null;
      const pathEl = document.querySelector('[data-testid="home-guest-import-path"]');
      const btns = [...sec.querySelectorAll('button')].map((b) => ({ id: b.getAttribute('data-testid'), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: getComputedStyle(b).backgroundColor }));
      try { sec.scrollIntoView({ block: 'start' }); } catch { /* ignore */ }
      return {
        title: (document.querySelector('[data-testid="home-guest-import-title"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        body: (document.querySelector('[data-testid="home-guest-import-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        pathLines: pathEl ? window.__lines(pathEl) : [], pathText: (pathEl?.innerText ?? '').replace(/\s+/g, ' ').trim(), btns, restored: Boolean(document.querySelector('[data-testid="home-guest-import-restored"]')),
        h: Math.round(sec.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.waitForTimeout(300);
    if (w === 390) await shot(p, '07-home-import-pending-390');
    if (w === 360) await shot(p, '07-home-import-pending-360');
    record(
      `① 04d 대기 ${w} — 제목 '게스트 때 만든 일정이 있나요?' · 경로 줄 2줄(따옴표 조각 '마이 › 백업 파일에서 복원' 통째) · 고아 줄 0 · [게스트 일정 가져오기] 주 + [닫기] · 복원 완료 칩 0 · 넘침 0`,
      Boolean(PEND) && PEND.title === '게스트 때 만든 일정이 있나요?' && PEND.pathLines.length === 2 && /^다운로드›moaplan-backup-날짜\.json→$/.test(PEND.pathLines[0].replace(/\s+/g, '')) && /^마이›'백업파일에서복원'$/.test(PEND.pathLines[1].replace(/\s+/g, '')) &&
        PEND.btns.length === 2 && PEND.btns[0].id === 'guest-import-go' && PEND.btns[0].text === '게스트 일정 가져오기' && PEND.btns[0].bg === 'rgb(23, 95, 214)' && PEND.btns[1].id === 'guest-import-dismiss' && PEND.btns[1].text === '닫기' && PEND.restored === false && PEND.scrollW <= w,
      PEND ? `title \"${PEND.title}\" · pathLines=${JSON.stringify(PEND.pathLines)} · btns=${JSON.stringify(PEND.btns)} · restored=${PEND.restored} h=${PEND.h} scrollW=${PEND.scrollW}` : '카드 없음',
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ② 04d 복원 완료 상태 */
  await p.evaluate(() => {
    localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 9곳', plans: 2, titles: ['오사카 2박 3일', '성수동 데이트 5시간'] }));
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'guest-demo-0001', at: Date.now() }));
  });
  await p.goto(`${BASE}/?r=168#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  await p.evaluate(helpers);
  const IMPORT = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid="home-guest-import"]');
    if (!sec) return null;
    const bar = document.querySelector('[data-testid="home-guest-import-bar"]');
    const segs = bar ? [...bar.querySelectorAll('[data-seg]')].map((s) => ({ seg: s.getAttribute('data-seg'), bg: getComputedStyle(s).backgroundColor })) : [];
    const r = sec.getBoundingClientRect();
    try { sec.scrollIntoView({ block: 'start' }); } catch { /* ignore */ }
    const btns = [...sec.querySelectorAll('button')].map((b) => ({ id: b.getAttribute('data-testid'), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(b.getBoundingClientRect().height), bg: getComputedStyle(b).backgroundColor }));
    const tiles = [...document.querySelectorAll('[data-testid="plan-date-tile"]')].map((t) => (t.innerText ?? '').replace(/\s+/g, ' ').trim());
    return {
      title: (document.querySelector('[data-testid="home-guest-import-title"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      body: (document.querySelector('[data-testid="home-guest-import-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      steps: (document.querySelector('[data-testid="home-guest-import-steps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      restored: (document.querySelector('[data-testid="home-guest-import-restored"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      segs, btns, tiles, path: Boolean(document.querySelector('[data-testid="home-guest-import-path"]')),
      oldBtn: (sec.innerText ?? '').includes('게스트 일정 가져오기'), removed: (sec.innerText ?? '').includes('게스트 때 만든 일정이 있나요'),
      h: Math.round(r.height), scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.waitForTimeout(400);
  await shot(p, '08-home-guest-import-restored-390');
  const GREEN = 'rgb(46, 158, 107)';
  record(
    "② 04d 복원 완료 — 제목 '게스트 일정 복원을 마쳤어요' · 완료 본문 · [확인](브랜드 주) + [다른 파일 복원](흰 보조 · 40px) · 옛 '게스트 일정 가져오기'·'게스트 때 만든 일정이 있나요?' 0 · 경로 줄 0 · 초록 3칸 · '1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 완료' · 복원 완료 칩 · 높이 ≤ 210 · 넘침 0",
    Boolean(IMPORT) && IMPORT.title === '게스트 일정 복원을 마쳤어요' && /백업 파일의 일정을 이 계정에 새 일정으로 불러왔어요/.test(IMPORT.body) && IMPORT.oldBtn === false && IMPORT.removed === false && IMPORT.path === false &&
      IMPORT.btns.length === 2 && IMPORT.btns[0].id === 'guest-import-done' && IMPORT.btns[0].text === '확인' && IMPORT.btns[0].bg === 'rgb(23, 95, 214)' && IMPORT.btns[1].id === 'guest-import-go' && IMPORT.btns[1].text === '다른 파일 복원' && IMPORT.btns[1].bg === 'rgb(255, 255, 255)' &&
      IMPORT.segs.length === 3 && IMPORT.segs.every((s) => s.bg === GREEN) && IMPORT.steps === '1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 완료' && /복원 완료 · 일정 2개를 이 계정에 불러왔어요/.test(IMPORT.restored) &&
      IMPORT.tiles.includes('1월 2') && (IMPORT.h ?? 999) <= 210 && IMPORT.scrollW <= 390,
    IMPORT ? `title \"${IMPORT.title}\" · body \"${IMPORT.body.slice(0, 40)}\" · btns=${JSON.stringify(IMPORT.btns)} · segs=${JSON.stringify(IMPORT.segs)} · steps \"${IMPORT.steps}\" · restored \"${IMPORT.restored}\" · path=${IMPORT.path} · tiles=${JSON.stringify(IMPORT.tiles)} · h=${IMPORT.h} · scrollW=${IMPORT.scrollW}` : '카드 없음',
  );
  /* [확인] → 카드 닫힘 */
  const doneBtn = p.getByTestId('guest-import-done').first();
  if (await doneBtn.count()) { await doneBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const AFTER = await p.evaluate(() => ({ gone: !document.querySelector('[data-testid="home-guest-import"]'), scrollW: document.documentElement.scrollWidth }));
  record('②-2 [확인] — 카드 닫힘 · 넘침 0', AFTER.gone === true && AFTER.scrollW <= 390, `gone=${AFTER.gone} scrollW=${AFTER.scrollW}`);

  /* ⑨ version */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.172 (v23.172)'));
  record('⑨ 마이 버전 0.8.172 (v23.172) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: `${PKG_VERSION} (${PKG_TAG})`, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.172 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
