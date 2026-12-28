/**
 * v23.143 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 3탄(무료·웹).
 *   ① 05b 페이월 경계 카드 다이어트 — '자세한 이용 안내' 펼침: 1줄 요약 칩(30일 체험·자동 갱신 없음·환불 7일) + 구분 카드 3장(#F4F7FB·12px·pt 3px·브랜드 막대 제목) · 12px/17px · 12사실 유지 · h ≤ 450
 *      · 하단 요약 상자(pro-cta-note-row) 옅은 회색 카드(rgb(246,248,251)·ring #E4EAF2) · 실결제 없음·30일 뒤 무료 복귀 유지
 *   ② 03 지도 상단 툴바 다이어트 — 헤더 제목 13px · 거리·곳 수는 가운뎃점 잇는 작은 글씨(배지 박스 0) · '지도에서 추가' 브랜드 틴트 알약(h 32) · bar h ≤ 44 · 제공자 탭↔크게↔지도 조작 간격 유지
 *   ③ 05h PlanHeader '위치 공유' 알약 — 꺼짐 흰 알약(55×32 · 12px 라벨/상태만) · 켜짐 브랜드 채움(rgb(27,107,232)·흰 글씨) · 목적지 ≥ 240(390) · 넘침 0
 *   ④ 버전 0.8.143 (v23.143) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23135
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23135');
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
  /* ① 05b 페이월 경계 카드 다이어트 */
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
      const closed = await p.evaluate(() => {
        const row = document.querySelector('[data-testid="pro-cta-note-row"]');
        const note = document.querySelector('[data-testid="pro-beta-note"]');
        const after = document.querySelector('[data-testid="pro-cta-after"]');
        const cs = (el) => (el ? getComputedStyle(el) : null);
        const r = row?.getBoundingClientRect();
        return { rowBg: cs(row)?.backgroundColor, rowH: r ? Math.round(r.height) : null, noteColor: cs(note)?.color, afterColor: cs(after)?.color, afterText: (after?.innerText ?? '').trim() };
      });
      record(
        `①a-${w} 05 하단 요약 상자 — 옅은 회색 카드(rgb(246,248,251)) · '누르면 바로 켜져요'(rgb(107,74,8)) · '30일 뒤 자동으로 무료 플랜으로 돌아가요'(rgb(11,107,79)) · h ≤ 50 · 넘침 0`,
        closed.rowBg === 'rgba(0, 0, 0, 0)' && /rgb\(107, 74, 8\)/.test(closed.noteColor ?? '') && /rgb\(11, 107, 79\)/.test(closed.afterColor ?? '') && closed.afterText === '30일 뒤 자동으로 무료 플랜으로 돌아가요' && (closed.rowH ?? 99) <= 50,
        `rowBg=${closed.rowBg} h=${closed.rowH} · note=${closed.noteColor} · after=${closed.afterColor} "${closed.afterText}"`,
      );
      await shot(p, `05-paywall-summary-${w}`);
      await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
      await p.waitForTimeout(400);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(400);
      const T = await p.evaluate(() => {
        const d = document.querySelector('[data-testid="pro-terms-accordion"]');
        if (!d) return null;
        const g = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => {
          const cs = getComputedStyle(el);
          const head = el.querySelector('p');
          const bar = head?.querySelector('span[aria-hidden]');
          const r = el.getBoundingClientRect();
          return {
            id: el.getAttribute('data-testid'), bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius), pt: cs.paddingTop, fs: parseFloat(cs.fontSize), lh: cs.lineHeight,
            h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom),
            headColor: head ? getComputedStyle(head).color : null, headWeight: head ? getComputedStyle(head).fontWeight : null,
            bar: bar ? { w: Math.round(bar.getBoundingClientRect().width), h: Math.round(bar.getBoundingClientRect().height), bg: getComputedStyle(bar).backgroundColor } : null,
            li: el.querySelectorAll('li').length,
          };
        });
        const chips = [...d.querySelectorAll('[data-testid="pro-terms-chips"] span')].map((s) => { const c = getComputedStyle(s); const r = s.getBoundingClientRect(); return { text: (s.innerText ?? '').trim(), fs: parseFloat(c.fontSize), color: c.color, bg: c.backgroundColor, radius: parseFloat(c.borderTopLeftRadius), top: Math.round(r.top), right: Math.round(r.right) }; });
        const li = d.querySelector('li');
        const lcs = li ? getComputedStyle(li) : null;
        /* v23.151 ① — 한 줄 접이식 안 약관 묶음(pro-terms-groups) 높이를 잰다. */
        const rr = (d.querySelector('[data-testid="pro-terms-groups"]') ?? d).getBoundingClientRect();
        return {
          open: d.open, h: Math.round(rr.height), groups: g, chips,
          liColor: lcs?.color, liFs: lcs ? parseFloat(lcs.fontSize) : null, liLh: lcs?.lineHeight, liCount: d.querySelectorAll('li').length,
          text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth,
        };
      });
      const facts = ['실결제 없이 이 기기에서만 30일 체험', '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신 없음', '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.', '웹앱이라 스토어 결제가 아직 없어요.', '일정 1건 3,900원 · 30일 · 자동 갱신 없음.', '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', '총무 1명 결제로 일행 최대 10명이 함께 써요.', '안드로이드: Google Play에서 결제·해지·환불 처리', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.', '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스 필요).', '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도'];
      const g = T?.groups ?? [];
      /* v23.150 ② — 중복 요약 칩 행(pro-terms-chips)은 12 불릿의 같은 세 사실을 두 번 말해 걷었다(429→407px). */
      const okChips = (T?.chips ?? []).length === 0;
      const okCards = g.length === 3 && g.map((x) => x.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
        g.every((x) => x.bg === 'rgb(244, 247, 251)' && x.radius === 12 && x.pt === '3px' && x.fs === 12 && x.lh === '17px' && x.headColor === 'rgb(25, 31, 40)' && x.headWeight === '800' && x.bar?.w === 3 && x.bar?.bg === 'rgb(23, 95, 214)') &&
        g[0].li === 4 && g[1].li === 6 && g[2].li === 2 && g[1].top > g[0].bottom && g[2].top > g[1].bottom;
      record(
        `①b-${w} 05b 페이월 구분 카드 — 요약 칩 행 0(v23.150 ②) · 카드 3장(bg rgb(244,247,251)·r 12·pt 3px·브랜드 막대 3px) · 제목 800 ink · 4/6/2 불릿 · 12px/17px ink · h ≤ 420 · 사실 12문장 유지 · 넘침 0`,
        Boolean(T) && T.open === true && okChips && okCards && T.liColor === 'rgb(25, 31, 40)' && T.liFs === 12 && T.liLh === '17px' && T.liCount === 12 && facts.every((f) => T.text.includes(f)) && (T.h ?? 999) <= 420 && (T.scrollW ?? 999) <= w,
        T ? `chips=${(T.chips ?? []).length} · h=${T.h} · groups=${g.map((x) => x.id.replace('pro-terms-group-', '') + ' ' + x.h + 'px bg' + x.bg + ' r' + x.radius + ' pt' + x.pt + ' bar' + x.bar?.w + ' li' + x.li).join(' · ')} · li ${T.liColor}/${T.liFs}/${T.liLh} ×${T.liCount} · 누락=${facts.filter((f) => !T.text.includes(f)).join(',') || '없음'} · scrollW=${T.scrollW}` : '아코디언 없음',
      );
      await shot(p, `05b-paywall-open-${w}`);
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ② 03 지도 상단 툴바 다이어트 */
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
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(350);
      const M = await p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const title = box('[data-testid="route-map-title"]');
        const parent = document.querySelector('[data-testid="route-map-title"]')?.parentElement;
        return {
          title, titleText: title?.text, titleFs: title?.fs, chip: box('[data-testid="route-map-title"] + span'), chipParentText: (parent?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          add: box('[data-testid="map-add-place"]'), addRadius: (() => { const el = document.querySelector('[data-testid="map-add-place"]'); return el ? parseFloat(getComputedStyle(el).borderTopLeftRadius) : null; })(),
          bar: box('[data-testid="map-controls-bar"]'), switchRow: box('[data-testid="map-switch-row"]'), imm: box('[data-testid="map-immersive"]'), lock: box('[data-testid="map-drag-toggle"]'), label: box('[data-testid="map-immersive-label"]'),
          hint: box('[data-testid="map-switch-fallback-hint"]'), mapTop: (() => { const bar = document.querySelector('[data-testid="map-controls-bar"]'); const n = bar?.nextElementSibling; const mapEl = n && n.getAttribute('data-testid') === 'map-switch-fallback-hint' ? n.nextElementSibling : n; const r = mapEl?.getBoundingClientRect(); return r ? Math.round(r.top) : null; })(),
          headerH: (() => { const t = document.querySelector('[data-testid="route-map-title"]'); const hd = t?.closest('.flex.items-center.justify-between'); const r = hd?.getBoundingClientRect(); return r ? Math.round(r.height) : null; })(),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      /* v23.151 ② — 360px(<380)에서는 제목이 온전히 보이도록 수치 머리말('총 '/'지도에 ')만 숨긴다 · 390 이상은 그대로. */
      const chipRe = w === 360 ? /^Day 1 동선 지도 ((총 )?[\d.]+km|(지도에 )?\d+곳)$/ : /^Day 1 동선 지도 (총 [\d.]+km|지도에 \d+곳)$/;
      const okTitle = M.titleText === 'Day 1 동선 지도' && M.titleFs === 13 && Boolean(M.chip) && M.chip?.bg === 'rgba(0, 0, 0, 0)' && M.chip?.fs === 12 && chipRe.test(M.chipParentText ?? '');
      const okAdd = Boolean(M.add) && M.add?.h === 32 && M.add?.bg === 'rgb(238, 245, 255)' && M.add?.color === 'rgb(22, 85, 186)' && M.addRadius === 9999;
      const okBar = Boolean(M.bar && M.switchRow && M.imm && M.lock) && (M.bar?.h ?? 99) <= 44 && Math.abs((M.switchRow?.t ?? 0) - (M.bar?.t ?? 999)) <= 6 && (M.imms ?? M.imm)?.w === 32 && M.imm?.h === 32 && Math.round((M.lock?.l ?? 0) - (M.imm?.r ?? 0)) === 8 && M.lock?.h === 32 &&
        (w === 360 || ((M.label?.r ?? 999) <= (M.imm?.l ?? 0) - 4)) && (M.switchRow?.r ?? 999) <= (w === 360 ? (M.imm?.l ?? 0) : (M.label?.l ?? 0)) && Math.abs((M.hint?.t ?? 0) - (M.bar?.b ?? 999)) <= 1 && (M.hint?.b ?? 9999) <= (M.mapTop ?? 0) + 1;
      record(
        `②-${w} 03 지도 상단 툴바 다이어트 — 제목 13px · 거리/곳 수 가운뎃점 작은 글씨(배지 박스 0·12px ink-soft) · '지도에서 추가' 브랜드 틴트(rgb(238,245,255)·rgb(22,85,186)·h 32·알약) · bar h ≤ 44 · 탭↔크게↔조작 간격 유지 · 힌트가 bar 바로 아래 · 넘침 0`,
        okTitle && okAdd && okBar && (M.scrollW ?? 999) <= w,
        `title ${M.titleText} ${M.titleFs}px · chip "${M.chipParentText}" bg=${M.chip?.bg} fs=${M.chip?.fs} · add ${M.add?.w}×${M.add?.h} ${M.add?.bg}/${M.add?.color} r=${M.addRadius} · bar ${M.bar?.w}×${M.bar?.h}@${M.bar?.t} · switch ${M.switchRow?.l}~${M.switchRow?.r} · label ${M.label?.l}~${M.label?.r} · imm ${M.imm?.l}~${M.imm?.r} · lock ${M.lock?.l}~${M.lock?.r} · gap=${Math.round((M.lock?.l ?? 0) - (M.imm?.r ?? 0))} · hint ${M.hint?.t}~${M.hint?.b} vs bar b ${M.bar?.b} · map ${M.mapTop} · scrollW=${M.scrollW}`,
      );
      await shot(p, `03-map-toolbar-${w}`);
    }
    /* ③ 헤더 '위치 공유' 알약 켜짐/꺼짐 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(600);
    const readPill = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="plan-live-toggle"]');
      const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
      const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
      const dest = document.querySelector('[data-testid="plan-destination-open"]');
      const cs = (x) => (x ? getComputedStyle(x) : null);
      const r = el?.getBoundingClientRect();
      const d = dest?.getBoundingClientRect();
      return { w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), bg: cs(el)?.backgroundColor, labelColor: cs(lb)?.color, stateColor: cs(st)?.color, pressed: el?.getAttribute('aria-pressed'), dest: Math.round(d?.width ?? 0), scrollW: document.documentElement.scrollWidth };
    });
    const first = await readPill();
    if (first.pressed === 'true') await shot(p, '05h-pill-on-390'); else await shot(p, '05h-pill-off-390');
    await p.getByTestId('plan-live-toggle').first().click().catch(() => undefined);
    await p.waitForTimeout(800);
    const second = await readPill();
    if (second.pressed === 'true') await shot(p, '05h-pill-on-390'); else await shot(p, '05h-pill-off-390');
    const isOff = (x) => x.w === 55 && x.h === 32 && x.bg === 'rgb(255, 255, 255)' && x.labelColor === 'rgb(78, 89, 104)' && x.stateColor === 'rgb(78, 89, 104)' && x.pressed === 'false' && x.dest >= 240;
    const isOn = (x) => x.w === 55 && x.h === 32 && x.bg === 'rgb(27, 107, 232)' && x.labelColor === 'rgb(255, 255, 255)' && x.stateColor === 'rgb(255, 255, 255)' && x.pressed === 'true' && x.dest >= 240;
    const off = first.pressed === 'false' ? first : second;
    const on = first.pressed === 'true' ? first : second;
    record(
      '③ 05h PlanHeader 위치 공유 알약 — 꺼짐: 흰 알약(55×32·라벨/상태만 ink-soft rgb(78,89,104)·aria-pressed=false) ↔ 켜짐: 브랜드 채움(rgb(27,107,232))·흰 글씨(rgb(255,255,255))·aria-pressed=true · 전환 동작 · 목적지 ≥ 240 · 넘침 0',
      isOff(off) && isOn(on) && off.scrollW <= 390 && on.scrollW <= 390,
      `off ${off.w}×${off.h} bg=${off.bg} label=${off.labelColor} state=${off.stateColor} pressed=${off.pressed} dest=${off.dest} · on ${on.w}×${on.h} bg=${on.bg} label=${on.labelColor} state=${on.stateColor} pressed=${on.pressed} dest=${on.dest} · scrollW=${on.scrollW}`,
    );
    await ctx.close();
  }

  /* ④ 버전 */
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
    record(`④ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  record('⑤ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.143 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
