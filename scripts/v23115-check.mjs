/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.114 3자 평가 후보 6건(무료·웹 범위)의 실제 화면.
 *   ① 05-guest-save-sheet 색상 다이어트(v23.126 ①) — 배경 틴트 중립 회색(요약 #F1F3F5 · 안전 카드 #F4F6F9 · 데모 #F4F5F7) · 옛 노랑/초록/파랑 틴트 0 · 단계 칩 white/ink · 포인트 CTA·카카오
 *   ② 05h 랜드마크 후속 안내(v23.126 ②) — 상단 '지도 보기' 0 · [다음 장소 추가] 브랜드 주 버튼 · 닫기
 *   ③ 06a-me-top 보관 기간 노트(v23.126 ③) — text-ink(rgb 25,31,40) · 12px · 대비 ≥ 12:1
 *   ④ 03-map '구글맵 대체' 탭(v23.126 ④) — aria-disabled · title · 라벨 5.01:1 · 알약 5.46:1 (실측 계산)
 *   ⑤ 05-paywall CTA(v23.126 ⑤) — '결제 없이 30일 체험 켜기' 1줄 · 칩 '실결제 없음' · 노트 '누르면 바로 켜져요' · 3,900원 1곳 · 390/360 넘침 0
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23115
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23115');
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
/* 페이지 안에서 대비 계산(상대 휘도 · WCAG 2.x). */
const contrastFn = `
  const parse = (s) => { const m = String(s).match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100; };
`;

try {
  /* ① 05-guest-save-sheet 색상 다이어트 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warn = p.getByTestId('guest-warning-toggle');
    if (await warn.count()) { await warn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const info = p.getByTestId('me-guest-save-info');
    if (await info.count()) { await info.first().click().catch(() => undefined); await p.waitForTimeout(900); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const C = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const q = (id) => document.querySelector(`[data-testid="${id}"]`);
        if (!dlg) return null;
        const bgOf = (el) => (el ? getComputedStyle(el).backgroundColor : null);
        const fgOf = (el) => (el ? getComputedStyle(el).color : null);
        const sum = q('guest-save-summary'); const safe = q('guest-sheet-safe-card');
        const steps = q('guest-sheet-steps'); const step1 = steps?.querySelector('[data-step="1"]');
        const pill = dlg.querySelector('p.rounded-full');
        const note = q('guest-sheet-steps-note'); const path = q('guest-sheet-backup-path');
        const demo = q('guest-sheet-demo-note');
        const next = q('guest-sheet-next-step'); const backup = q('guest-sheet-backup');
        const oldTints = ['rgb(255, 249, 236)', 'rgb(242, 248, 244)', 'rgb(255, 243, 214)', 'rgb(232, 247, 239)', 'rgb(238, 245, 255)'];
        const tinted = [...dlg.querySelectorAll('*')].filter((el) => oldTints.includes(getComputedStyle(el).backgroundColor)).length;
        const brandText = [...dlg.querySelectorAll('*')].filter((el) => getComputedStyle(el).color === 'rgb(49, 134, 255)' || getComputedStyle(el).color === 'rgb(22, 85, 186)').length;
        const r = dlg.getBoundingClientRect();
        return {
          sumBg: bgOf(sum), safeBg: bgOf(safe), step1Bg: bgOf(step1), pillBg: bgOf(pill),
          sumColor: fgOf(sum?.querySelector('p')), noteColor: fgOf(note), pathColor: fgOf(path),
          demoText: (demo?.innerText ?? '').trim(), demoBg: bgOf(demo), demoColor: fgOf(demo),
          nextColor: fgOf(next), backupBg: bgOf(backup), backupText: (backup?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          tinted, brandText,
          h: Math.round(r.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 05-guest-save-sheet 색상 다이어트 — 경고 흰 카드(#FFFFFF·ring) · 안전 카드 브랜드 틴트 #F3F8FF · 단계 칩 white · 상단 알약 #EEF1F5 · 옛 노랑/초록/파랑 틴트 0 · 본문 ink/ink-soft · CTA brand · 스크롤 0 · h ≤ 743`,
        Boolean(C) && C.sumBg === 'rgb(255, 255, 255)' && C.safeBg === 'rgb(243, 248, 255)' && C.step1Bg === 'rgb(255, 255, 255)' && C.pillBg === 'rgb(238, 241, 245)' &&
          C.tinted === 0 && C.sumColor === 'rgb(25, 31, 40)' && C.noteColor === 'rgb(78, 89, 104)' && C.pathColor === 'rgb(78, 89, 104)' &&
          /데모에서는 계정 연결이 꺼져 있어요/.test(C.demoText ?? '') && C.demoBg === 'rgb(244, 245, 247)' && C.demoColor === 'rgb(78, 89, 104)' &&
          C.nextColor === 'rgb(22, 85, 186)' && C.backupBg === 'rgb(49, 134, 255)' && /백업 파일로 저장하러 가기/.test(C.backupText ?? '') &&
          (C.scrollH ?? 9999) <= (C.clientH ?? 0) + 1 && (C.h ?? 9999) <= 743 && (C.scrollW ?? 999) <= w,
        C ? `sum bg=${C.sumBg} color=${C.sumColor} · safe bg=${C.safeBg} · step1 bg=${C.step1Bg} · pill bg=${C.pillBg} · tinted=${C.tinted} · note=${C.noteColor} · path=${C.pathColor} · demo bg=${C.demoBg} color=${C.demoColor} · next=${C.nextColor} · backup=${C.backupBg} · h=${C.h} scroll=${C.scrollH}/${C.clientH} · scrollW=${C.scrollW}` : '시트 없음',
      );
      if (w === 390) await shot(p, '01-guest-sheet-color-diet-390');
      if (w === 360) await shot(p, '01b-guest-sheet-color-diet-360');
    }
    await ctx.close();
  }

  /* ② 05h 랜드마크 후속 안내 — 상단 '지도 보기' 제거 · 다음 장소 추가 브랜드 주 버튼 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    const newBtn = p.getByTestId('home-new-plan').first();
    if (await newBtn.count()) {
      await newBtn.click().catch(() => undefined);
      await p.waitForTimeout(1400);
      if (await p.getByTestId('newplan-quickcity-osaka').count()) { await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await p.waitForTimeout(1200); }
      if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
      await p.waitForTimeout(3600);
      for (const label of ['건너뛰기', '나중에', '닫기']) {
        const b = p.getByRole('button', { name: label, exact: true }).first();
        if (await b.count()) await b.click().catch(() => undefined);
        await p.waitForTimeout(400);
      }
    }
    await p.waitForTimeout(800);
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) { await chip.click().catch(() => undefined); await p.waitForTimeout(450); }
    for (let i = 0; i < 30; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(200); }
    await p.waitForTimeout(350);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      const F = await p.evaluate(() => {
        const strip = document.querySelector('[data-testid="landmark-next-action"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) }; };
        return { strip: strip ? (() => { const r = strip.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), buttons: strip.querySelectorAll('button').length }; })() : null, text: one('landmark-next-text'), map: one('landmark-next-map'), add: one('landmark-next-add'), close: one('landmark-next-close'), scrollW: document.documentElement.scrollWidth };
      });
      record(
        `②-${w} 05h 랜드마크 후속 안내 — 상단 '지도 보기' 0 · '지도에 1번 핀이 찍혔어요'(12px) + [다음 장소 추가](브랜드 채움·흰 글자·≥30px)·닫기 · 한 줄 h ≤ 48 · 넘침 0`,
        Boolean(F.strip) && F.map === null && F.text?.text === '지도에 1번 핀이 찍혔어요' && F.text?.fs === 12 && F.add?.text === '다음 장소 추가' && F.add?.bg === 'rgb(49, 134, 255)' && F.add?.color === 'rgb(255, 255, 255)' && (F.add?.h ?? 0) >= 30 && Boolean(F.close) && F.strip?.buttons === 2 && (F.strip?.h ?? 999) <= 48 && F.strip?.left >= 0 && (F.strip?.right ?? 9999) <= w && (F.scrollW ?? 999) <= w,
        F.strip ? `strip ${F.strip.w}×${F.strip.h}@${F.strip.left}~${F.strip.right} buttons=${F.strip.buttons} · text "${F.text?.text}" fs=${F.text?.fs} · add ${F.add?.w}×${F.add?.h} ${F.add?.bg}/${F.add?.color} · scrollW=${F.scrollW}` : '후속 안내 없음',
      );
      if (w === 390) await shot(p, '02-landmark-followup-390');
    }
    await ctx.close();
  }

  /* ③ 06a-me-top 보관 기간 노트 대비 상향 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const N = await p.evaluate((fn) => {
      const el = document.querySelector('[data-testid="me-storage-note"]');
      if (!el) return null;
      const cs = getComputedStyle(el);
      const body = document.body ? getComputedStyle(document.body).backgroundColor : null;
      const main = el.closest('main') ?? document.body;
      const screenBg = getComputedStyle(main).backgroundColor;
      // surface(#F4F6F9) 페이지 배경 위에서 계산
      const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2] }; };
      const fg = parse(cs.color); const bg = { r: 244, g: 246, b: 249 };
      const ratio = Math.round(((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)) * 100) / 100;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs.color, fs: parseFloat(cs.fontSize), ratio, h: Math.round(r.height), screenBg, body, scrollW: document.documentElement.scrollWidth };
    });
    record(
      '③-390 06a-me-top 보관 기간 노트 — 13px(v23.126 ①) · text-ink(rgb 25,31,40) · 페이지 배경 대비 ≥ 12:1(종전 ink-soft 6.57:1) · 문구 유지 · 넘침 0',
      Boolean(N) && N.color === 'rgb(25, 31, 40)' && N.fs === 13 && (N.ratio ?? 0) >= 12 && /보관 기간: 앱을 지우기 전까지/.test(N.text ?? '') && /지우기: 브라우저 설정/.test(N.text ?? '') && (N.scrollW ?? 999) <= 390,
      N ? `"${N.text.slice(0, 46)}…" fs=${N.fs} color=${N.color} 대비=${N.ratio}:1 h=${N.h} scrollW=${N.scrollW}` : '보관 기간 노트 없음',
    );
    await shot(p, '03-me-storage-note-contrast-390');
    await ctx.close();
  }

  /* ④ 03-map-basic '구글맵 대체' 탭 — aria-disabled · title · 대비 실측 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1200); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('map-note').count()) break;
      const ob = p.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await p.waitForTimeout(800); }
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(1200);
    const T = await p.evaluate((fn) => {
      const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
      const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
      const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const ratio = (a, b) => Math.round(((Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)) * 100) / 100;
      const g = document.querySelector('[data-testid="map-provider-google"]');
      const tag = document.querySelector('[data-testid="map-provider-fallback-tag"]');
      if (!g) return null;
      const cs = getComputedStyle(g); const ts = tag ? getComputedStyle(tag) : null;
      const group = g.parentElement ? getComputedStyle(g.parentElement).backgroundColor : null;
      const gbg = over(parse(cs.backgroundColor), parse(group ?? 'rgb(255,255,255)'));
      const gcol = parse(cs.color);
      const tcol = ts ? parse(ts.color) : null; const tbg = ts ? parse(ts.backgroundColor) : null;
      return { state: g.getAttribute('data-map-tab-state'), ariaDisabled: g.getAttribute('aria-disabled'), title: g.getAttribute('title') ?? '', labelContrast: ratio(gcol, gbg), tagContrast: tcol && tbg ? ratio(tcol, tbg) : null, labelColor: cs.color, tagColor: ts?.color ?? null, tagBg: ts?.backgroundColor ?? null, visualBg: `rgb(${Math.round(gbg.r)}, ${Math.round(gbg.g)}, ${Math.round(gbg.b)})` };
    }, contrastFn);
    record(
      "④-390 03-map-basic '구글맵 대체' 탭 — aria-disabled=true · title(기본 지도로 보여 주고 있음·복귀 안내) · 라벨 #606B78 실효 배경 대비 5.12:1(v23.135 탭 컨테이너 #EEF2F7) · '대체' 알약 ink-soft/#DCE2EA 5.46:1 (둘 다 AA ≥ 4.5:1)",
      Boolean(T) && T.state === 'fallback' && T.ariaDisabled === 'true' && /기본 지도로 보여 주고 있어요/.test(T.title) && T.visualBg === 'rgb(247, 249, 251)' && Math.abs((T.labelContrast ?? 0) - 5.12) <= 0.03 && Math.abs((T.tagContrast ?? 0) - 5.46) <= 0.03 && (T.labelContrast ?? 0) >= 4.5 && (T.tagContrast ?? 0) >= 4.5,
      T ? `state=${T.state} aria-disabled=${T.ariaDisabled} title="${T.title.slice(0, 34)}…" · 라벨 ${T.labelColor} on ${T.visualBg} = ${T.labelContrast}:1 · 알약 ${T.tagColor} on ${T.tagBg} = ${T.tagContrast}:1` : '대체 탭 없음',
    );
    await shot(p, '04-map-fallback-tab-aria-390');
    await ctx.close();
  }

  /* ⑤ 05-paywall CTA 명확화 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(300);
      const P = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
          const tn = [...el.childNodes].filter((n) => n.nodeType === 3 && (n.textContent ?? '').trim()).map((n) => n.textContent.trim()).join(' ');
          const rg = document.createRange(); rg.selectNodeContents(el);
          let rects = [...rg.getClientRects()];
          if (tn) {
            const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let node = w.nextNode(); let best = null;
            while (node) { if (/\S/.test(node.textContent ?? '')) { const rr = document.createRange(); rr.selectNodeContents(node); const rects2 = [...rr.getClientRects()].filter((x) => x.width > 1); if (rects2.length && (!best || rects2.length > best.length)) best = rects2; } node = w.nextNode(); }
            if (best) rects = best;
          }
          const tops = new Set(rects.map((x) => Math.round(x.top)));
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), fs: parseFloat(cs.fontSize), lines: Math.max(1, tops.size), sw: el.scrollWidth, cw: el.clientWidth, bg: cs.backgroundColor, color: cs.color };
        };
        const txt = (document.querySelector('[role="dialog"]')?.innerText ?? '').replace(/\s+/g, ' ');
        return { cta: one('pro-trial-start'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'), row: one('pro-cta-note-row'), money: (txt.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `⑤-${w} 05-paywall CTA 명확화 — '결제 없이 30일 체험 켜기' 한 줄(h ${P.cta?.h} ≥ 46 · 잘림 0) · 칩 '실결제 없음' · 노트 '누르면 바로 켜져요' · 3,900원 1곳 · 넘침 0`,
        Boolean(P.cta && P.chip && P.note && P.row) && P.cta?.text === '결제 없이 30일 체험 켜기' && P.cta?.lines === 1 && (P.cta?.h ?? 0) >= 46 && (P.cta?.sw ?? 999) <= (P.cta?.cw ?? 0) + 1 && P.cta?.bg === 'rgb(49, 134, 255)' && P.chip?.text === '실결제 없음' && P.note?.text === '누르면 바로 켜져요' && P.money === 1 && (P.scrollW ?? 999) <= w,
        P.cta ? `cta "${P.cta.text}" ${P.cta.w}×${P.cta.h} lines=${P.cta.lines} sw/cw=${P.cta.sw}/${P.cta.cw} bg=${P.cta.bg} · chip "${P.chip?.text}" · note "${P.note?.text}" · money=${P.money} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      if (w === 360) await shot(p, '05-paywall-cta-clarity-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ⑥ 버전 */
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
    record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
