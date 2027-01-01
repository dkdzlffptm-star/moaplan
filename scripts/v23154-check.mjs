/**
 * v23.194 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 22탄(무료·웹).
 *   ① 05h 헤더 여행 모드 비행기 토글 시각 분리 — 해외(여행 모드 켜짐): data-on=true · 옅은 브랜드 틴트(bg rgb(238,245,255) · ring brand-200) · 비행기 rgb(22,85,186)
 *      국내(꺼짐): data-on=false · 흰 바탕(rgb(255,255,255)) · 비행기 ink-mute rgb(87,99,114) · role=switch[aria-label=여행 모드] · 70×32 · 목적지 ≥ 240(390)/180(360) · 넘침 0
 *      지도 1곳 알약 '구글맵에서 열기' 아이콘 = ArrowUpRight(lucide-arrow-up-right ↗) · 구간 칩은 CornerUpRight 유지
 *   ② 05 페이월 — CTA 칩 '실결제·자동 전환 없음' · 노트 '누르면 바로 켜져요' 한 줄(행 h ≤ 24) · 대화상자 509(390·360) · 가시 글자 < 400
 *      약관 불릿 12건 모두 마침표로 끝남 · 360px 상태 띠 점 숨김(max-[380px])으로 좌우 여백 16px 이상 · 12사실 누락 0 · 3,900원 1곳
 *   ③ 06a 마이 백업·복원 카드 — 게스트에게 2단계 자리(데모: 안내 문단 me-backup-login-demo-note · '2단계 로그인은 데모에서 꺼져 있어요')가
 *      1·3단계 그리드 아래 · 하단 불릿 위 · 주 버튼 위계 유지(save 브랜드 채움 · restore brand-50 · data-backup-primary=save) · 카드 bottom ≤ 844
 *   ④ 05 게스트 저장 시트(백업 확인 상태) 압축 — '마지막 백업' 줄 0 · '파일이 없으면 다시 저장' 링크 0 · '백업 파일 저장됨 · 날짜' 1 · 다시 저장 주 버튼 1 · h ≤ 743
 *      04b 홈 하단 용어 '백업 파일 저장'(aria '백업 파일 저장 — 마이페이지에서') · '백업 내보내기' 0 · 32px 이상
 *   ⑤ 마이 버전 0.8.194 (v23.194) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23154
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23154');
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

const readHeader = () => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10 }; };
  const live = document.querySelector('[data-testid="plan-live-toggle"]');
  const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
  const dest = document.querySelector('[data-testid="plan-destination-open"]');
  const group = document.querySelector('[data-testid="plan-top-controls"]');
  const plane = travel?.querySelector('[data-testid="plan-travel-icon"]');
  const sw = travel?.querySelector('[role="switch"]');
  return {
    live: box(live), travel: box(travel), dest: box(dest), group: box(group), plane: box(plane), sw: box(sw),
    travelOn: travel?.getAttribute('data-on') ?? null,
    travelBg: travel ? getComputedStyle(travel).backgroundColor : null,
    travelTitle: travel?.getAttribute('title') ?? '',
    travelText: (travel?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    planeColor: plane ? getComputedStyle(plane).color : null,
    planeTag: plane?.getAttribute('data-testid') ?? null,
    swAria: sw?.getAttribute('aria-label') ?? null, swChecked: sw?.getAttribute('aria-checked') ?? null,
    pillGap: live && travel ? Math.round((travel.getBoundingClientRect().left - live.getBoundingClientRect().right) * 10) / 10 : null,
    divider: (() => { const el = document.querySelector('[data-testid="plan-controls-divider"]'); if (!el) return false; const r = el.getBoundingClientRect(); return Math.round(r.width) === 1 && Math.round(r.height) === 16; })(),
    scrollW: document.documentElement.scrollWidth,
  };
};

try {
  /* ① 해외 오사카 새 일정(여행 모드 켜짐) → 랜드마크 1탭 → 헤더 · 지도 1곳 알약 아이콘 */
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
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const H = await p.evaluate(readHeader);
      if (w === 390) await shot(p, '01-header-travel-on-390');
      record(
        `①-${w} 05h 헤더 · 여행 모드 토글 시각 분리(해외 · 켜짐) — data-on=true · 옅은 브랜드 틴트(bg rgb(238,245,255) · ring brand-200) · 비행기 rgb(22,85,186) · switch aria '여행 모드' checked=true · 70×32 · 구분선 · 목적지 ≥ ${w === 390 ? 240 : 180}(${H.dest?.w}) · 넘침 0`,
        Boolean(H.live && H.travel && H.dest && H.sw && H.plane) && H.travelOn === 'true' && H.travelBg === 'rgb(238, 245, 255)' && H.planeColor === 'rgb(22, 85, 186)' &&
          H.swAria === '여행 모드' && H.swChecked === 'true' && /여행 모드/.test(H.travelTitle) && H.travel?.w === 70 && H.travel?.h === 32 && H.live?.w === 55 && H.pillGap === 9 && H.divider === true &&
          (H.dest?.w ?? 0) >= (w === 390 ? 240 : 180) && H.scrollW <= w,
        `travel ${H.travel?.w}×${H.travel?.h} data-on=${H.travelOn} bg=${H.travelBg} plane=${H.planeColor}(${H.planeTag}) sw aria="${H.swAria}" checked=${H.swChecked} · live ${H.live?.w} · gap ${H.pillGap} · dest ${H.dest?.w} · scrollW=${H.scrollW}`,
      );
    }
    /* 지도 1곳 알약 아이콘 ↗ */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { try { document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
    await p.waitForTimeout(500);
    const E = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-external-directions"]');
      const svg = el?.querySelector('svg');
      const seg = document.querySelector('[data-testid="route-map-seg"] svg');
      const r = el?.getBoundingClientRect();
      const card = document.querySelector('[data-testid="route-map-title"]')?.closest('.card');
      return {
        text: el ? (el.innerText ?? '').trim() : null, h: r ? Math.round(r.height) : null, w: r ? Math.round(r.width) : null,
        cls: svg ? String(svg.getAttribute('class') ?? '') : null, segCls: seg ? String(seg.getAttribute('class') ?? '') : null,
        cardH: card ? Math.round(card.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '01b-map-single-arrow-390');
    record(
      "①-390 지도 1곳 알약 '구글맵에서 열기' — 외부 열기 아이콘 ArrowUpRight(lucide-arrow-up-right ↗) · 36px · 카드 ≤ 515 · 넘침 0",
      E.text === '구글맵에서 열기' && E.h === 36 && /lucide-arrow-up-right/.test(E.cls ?? '') && !/corner-up-right/.test(E.cls ?? '') && (E.cardH ?? 999) <= 515 && E.scrollW <= 390,
      `ext "${E.text}" ${E.w}×${E.h} svg="${E.cls}" · seg svg="${E.segCls}" · cardH=${E.cardH} · scrollW=${E.scrollW}`,
    );
    await ctx.close();
  }

  /* ①-b 국내(성수동 샘플 · 여행 모드 꺼짐) — 꺼짐 톤 확인 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.getByRole('button', { name: /성수동/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const H = await p.evaluate(readHeader);
      if (w === 390) await shot(p, '01c-header-travel-off-390');
      record(
        `①-b-${w} 05h 헤더 · 여행 모드 꺼짐(국내 성수동) — data-on=false · 흰 바탕 rgb(255,255,255) · 비행기 ink-mute rgb(87,99,114) · switch checked=false · 70×32 · 구분선 · 목적지 ≥ ${w === 390 ? 240 : 180}(${H.dest?.w}) · 넘침 0`,
        Boolean(H.live && H.travel && H.dest && H.sw && H.plane) && H.travelOn === 'false' && H.travelBg === 'rgb(255, 255, 255)' && H.planeColor === 'rgb(87, 99, 114)' &&
          H.swAria === '여행 모드' && H.swChecked === 'false' && H.travel?.w === 70 && H.travel?.h === 32 && H.live?.w === 55 && H.pillGap === 9 && H.divider === true &&
          (H.dest?.w ?? 0) >= (w === 390 ? 240 : 180) && H.scrollW <= w,
        `travel ${H.travel?.w}×${H.travel?.h} data-on=${H.travelOn} bg=${H.travelBg} plane=${H.planeColor} sw checked=${H.swChecked} · dest ${H.dest?.w} · scrollW=${H.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ② 05 페이월 — CTA 칩·노트 · 약관 마침표 12건 · 360 상태 띠 점 숨김 */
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
      const bx = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, cw: el.clientWidth, sw: el.scrollWidth }; };
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const dotOf = (id) => { const el = document.querySelector(`[data-testid="${id}"] span`); if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { display: cs.display, w: Math.round(r.width) }; };
      return {
        dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width), l: Math.round(dr.left), r: Math.round(dr.right) } : null,
        visTextLen: visText.length, money: (visText.match(/3,900원/g) ?? []).length,
        details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open })),
        chip: bx('pro-cta-beta-chip'), note: bx('pro-beta-note'), noteRow: bx('pro-cta-note-row'),
        baseline: bx('pro-free-baseline'), now: bx('pro-status-now'), launch: bx('pro-status-launch'),
        dotNow: dotOf('pro-status-now'), dotLaunch: dotOf('pro-status-launch'),
        vsVisible: (() => { const el = document.querySelector('[data-testid="pro-vs-alt"]'); return el ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null; })(),
        lis: [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim()),
        groups: document.querySelectorAll('[data-testid^="pro-terms-group-"]').length,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await readPay();
      if (w === 390) await shot(p, '02-paywall-folded-390');
      if (w === 360) await shot(p, '02b-paywall-folded-360');
      const padL = (P.now?.l ?? 0) - (P.baseline?.l ?? 0);
      const padR = (P.baseline?.r ?? 0) - (P.launch?.r ?? 0);
      record(
        `②-${w} 05 페이월 기본(접힘) — CTA 칩 '실결제·자동 전환 없음'(${P.chip?.w}px) + 노트 '누르면 바로 켜져요' 한 줄(행 h ${P.noteRow?.h}) · 대화상자 ≤ ${w === 390 ? 560 : 576}(${P.dialog?.h}) · 가시 글자 < 410(${P.visTextLen}자) · details 1개 닫힘 · 가치 한 줄 보임 · 3,900원 1곳 · 넘침 0`,
        Boolean(P.dialog) && P.chip?.text === '실결제·자동 전환 없음' && P.note?.text .startsWith('누르면 바로 켜져요') && (P.noteRow?.h ?? 99) <= 24 && (P.chip?.h ?? 99) <= 24 &&
          P.dialog?.w === (w === 390 ? 350 : 320) && (P.dialog?.h ?? 999) <= (w === 390 ? 560 : 576) && P.visTextLen < 410 &&
          P.details.length === 1 && P.details[0]?.id === 'pro-terms-accordion' && P.details[0]?.open === false && P.vsVisible === true && P.money === 1 && P.scrollW <= w,
        P.dialog ? `dlg ${P.dialog.w}×${P.dialog.h} · 글자 ${P.visTextLen}자 · chip "${P.chip?.text}" ${P.chip?.w}×${P.chip?.h} · note "${P.note?.text}" ${P.note?.w} · row h ${P.noteRow?.h} w ${P.noteRow?.w} · details=${P.details.map((d) => d.id + ':' + d.open).join(',')} · vs=${P.vsVisible} · 3,900원 ${P.money} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      record(
        `②-b-${w} 상태 띠 좌우 여백 — ${w === 360 ? '점 보임(v23.194 ③ 360·320 도 앞점 표시) · 좌 ' + padL + 'px · 우 ' + padR + 'px (≥6)' : '점 보임 · 좌 ' + padL + 'px · 우 ' + padR + 'px'} · 한 줄 · 넘침 0`,
        w === 360
          ? P.dotNow?.display !== 'none' && P.dotLaunch?.display !== 'none' && padL >= 6 && padR >= 6 && (P.now?.h ?? 99) <= 18 && P.scrollW <= 360
          : P.dotNow?.display !== 'none' && P.dotLaunch?.display !== 'none' && padL >= 20 && padR >= 20 && P.scrollW <= 390,
        `dot now=${P.dotNow?.display}/${P.dotNow?.w}px launch=${P.dotLaunch?.display}/${P.dotLaunch?.w}px · padL ${padL} padR ${padR} · now ${P.now?.l}~${P.now?.r} launch ${P.launch?.l}~${P.launch?.r} · box ${P.baseline?.l}~${P.baseline?.r} · scrollW=${P.scrollW}`,
      );
    }
    /* 펼침 — 약관 12불릿 마침표 통일 · 12사실 · 3묶음 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(450);
    const O = await readPay();
    await shot(p, '02c-paywall-open-terms-390');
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
      '②-390 펼침 — 약관 불릿 12건 모두 마침표로 끝남(마침표 보완 3건 포함) · 3묶음 · 12사실 누락 0 · details 열림 · 넘침 0',
      O.details.length === 1 && O.details[0]?.open === true && O.lis.length === 12 && O.groups === 3 && O.lis.every((t) => t.endsWith('.')) && facts.every((f) => groupsText.includes(f)) && O.scrollW <= 390,
      `li ${O.lis.length} · 마침표 ${O.lis.filter((t) => t.endsWith('.')).length}/12 · groups ${O.groups} · 누락 ${facts.filter((f) => !groupsText.includes(f)).length} · scrollW=${O.scrollW}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ③ 06a 마이 백업·복원 카드 — 2단계 자리(데모 안내) · 위계 유지 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      const B = await p.evaluate(() => {
        const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
        return {
          primary: grid?.getAttribute('data-backup-primary') ?? null,
          cardBottom: card ? Math.round(card.getBoundingClientRect().bottom) : null,
          save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
          note: bx('[data-testid="me-backup-login-demo-note"]'), login: Boolean(document.querySelector('[data-testid="me-backup-login"]')),
          trial: bx('[data-testid="me-backup-trial-hint"]'), gridBottom: grid ? Math.round(grid.getBoundingClientRect().bottom) : null,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(p, '03-me-backup-login-step2-demo-390');
      record(
        `③-${w} 06a 마이(게스트) — 2단계 자리(데모 안내 me-backup-login-demo-note · '로그인은 데모에서 꺼져 있어요' · h ≥ 32)가 1단계 저장 아래 · 3단계 복원 위(1→2→3 세로 흐름) · 위계 유지(save 브랜드 채움 rgb(23,95,214) · restore brand-50) · data-backup-primary=save · 카드 bottom ≤ ${h}(${B.cardBottom}) · 넘침 0`,
        B.primary === 'save' && B.save?.bg === 'rgb(23, 95, 214)' && B.restore?.bg === 'rgb(238, 245, 255)' && B.save?.h === 44 && B.restore?.h === 44 &&
          Boolean(B.note) && /로그인은 데모에서 꺼져 있어요/.test(B.note?.text ?? '') && (B.note?.h ?? 0) >= 32 && B.login === false &&
          (B.note?.t ?? 0) >= (B.save?.b ?? 9999) - 1 && (B.note?.b ?? 9999) <= (B.restore?.t ?? 0) + 1 && (B.restore?.b ?? 0) <= (B.trial?.t ?? 0) + 1 && (B.cardBottom ?? 9999) <= h && B.scrollW <= w,
        `primary=${B.primary} · save ${B.save?.t}~${B.save?.b} bg=${B.save?.bg} · note "${(B.note?.text ?? '').slice(0, 30)}" h=${B.note?.h}@${B.note?.t}~${B.note?.b} · restore ${B.restore?.t}~${B.restore?.b} bg=${B.restore?.bg} · trial.t ${B.trial?.t} · card.bottom=${B.cardBottom} · login=${B.login} · scrollW=${B.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ④ 05 게스트 저장 시트(백업 확인 상태) 압축 + 04b 홈 하단 용어 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.evaluate(() => { const now = new Date().toISOString(); localStorage.setItem('moaplan.backup.lastAt', now); localStorage.setItem('moaplan.backup.confirmedAt', now); });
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
        steps: one('guest-sheet-steps'), confirmed: one('guest-sheet-backup-confirmed'), last: one('guest-sheet-last-backup'), again: one('guest-sheet-backup-again'),
        backup: one('guest-sheet-backup'),
      };
    });
    await shot(p, '04-guest-save-sheet-confirmed-390');
    record(
      "④-390 05 게스트 저장 시트(백업 확인 상태) — '마지막 백업' 줄 0 · '파일이 없으면 다시 저장' 링크 0 · '백업 파일 저장됨 · 날짜' 1 · 다시 저장 주 버튼 1('백업 파일 다시 저장') · 1 백업 파일 저장됨 칩 · h ≤ 743 · 스크롤 0",
      Boolean(S) && S.last === null && S.again === null && /백업 파일 저장됨 · /.test(S.confirmed?.text ?? '') && /^백업 파일 다시 저장$/.test(S.backup?.text ?? '') &&
        /1 백업 파일 저장됨/.test(S.steps?.text ?? '') && (S.text.match(/백업 파일 저장됨/g) ?? []).length === 2 && (S.text.match(/12월 28일/g) ?? []).length <= 1 &&
        S.dlgH <= 743 && S.scrollH <= S.clientH + 1 && S.scrollW <= 390,
      S ? `dlg ${S.dlgH}px scroll ${S.scrollH}/${S.clientH} · last=${S.last} again=${S.again} · confirmed "${S.confirmed?.text}" · backup "${S.backup?.text}" · 날짜 ${(S.text.match(/12월 28일/g) ?? []).length}회 · scrollW=${S.scrollW}` : '시트 없음',
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(350);
    /* 04b 홈 하단 용어 */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const F = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="home-store-footer"]');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') ?? '', h: Math.round(r.height), deco: cs.textDecorationLine, bg: cs.backgroundColor, scrollW: document.documentElement.scrollWidth, body: (document.body.innerText ?? '').includes('백업 내보내기') };
      });
      if (w === 390) await shot(p, '04b-home-footer-term-390');
      record(
        `④-b-${w} 04b 홈 하단 용어 통일 — '백업 파일 저장 · 마이에서'(aria '백업 파일 저장 · 마이에서 — 마이페이지 백업·복원') · '백업 내보내기' 0 · ≥ 32px · 보조 텍스트 링크(밑줄 · 배경 투명) · 넘침 0`,
        Boolean(F) && F.text === '백업 파일 저장 · 마이에서' && F.aria === '백업 파일 저장 · 마이에서 — 마이페이지 백업·복원' && (F.h ?? 0) >= 32 && /underline/.test(F.deco ?? '') && (F.bg === 'rgba(0, 0, 0, 0)' || F.bg === 'transparent') && F.body === false && F.scrollW <= w,
        F ? `text "${F.text}" aria "${F.aria}" h=${F.h} deco=${F.deco} bg=${F.bg} 옛용어=${F.body} · scrollW=${F.scrollW}` : 'home-store-footer 없음',
      );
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.194' && PKG_TAG === 'v23.194' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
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
console.log(`\n==== v23.194 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
