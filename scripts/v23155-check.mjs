/**
 * v23.171 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 23탄(무료·웹).
 *   ① 05h 헤더 — 여행 모드 아이콘 지구본(Globe2 → lucide-earth · airplane 아님) · 켜짐 tint/색 유지 · 72×32 · 목적지 ≥ 240/180
 *      다구간 헤더 제목 h1 text-balance — '오사카 2박 3일 먹방 & 감성 여행' 2줄에서 '여행' 외톨이 줄바꿈 0(390·360) · cw=sw · 넘침 0
 *      지도 카드 제목 'Day 1 동선 지도' 360 cw=sw(81/81) 말줄임 0 · 총 37.8km · 구간 ≥ 1
 *   ② 05 페이월 — 격자 화살표 → 통일(2회 → · 3장 → · 30장 → · '↑' 0) · 범례 '무료 → 팀 패스' · 칸 넘침 0 · 대화상자 509(390·360) · 가시 글자 < 400
 *      펼침: 약관 12건 모두 마침표 · 12번에 '30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.' · 12사실 유지 · 3묶음
 *   ③ 06a 마이(게스트 · 데모) — 1→2→3 세로 흐름: ① 백업 파일 저장(브랜드 채움 · 44px · 328/298px) → ② 데모 안내(me-backup-login-demo-note · 36px) → ③ 백업 파일에서 복원(brand-50 · 44px)
 *      번호 배지 1·2·3 · 주 위계 data-backup-primary=save · 카드 bottom ≤ 844/800 · 넘침 0 · 스마트폰 아이콘 0
 *   ④ 05 게스트 저장 시트 — 경로 줄 번호 표식 1/2·2/2 통일(::before 1·2 없음) · 단계 칩·버튼 1/2·2/2 · 단독 숫자 토큰 0 · h ≤ 743 · 스크롤 0
 *   ⑤ 마이 버전 0.8.171 (v23.171) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23156
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23156');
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
  const bx = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, l: Math.round(r.left * 10) / 10, r: Math.round(r.right * 10) / 10, t: Math.round(r.top * 10) / 10, b: Math.round(r.bottom * 10) / 10 }; };
  const live = document.querySelector('[data-testid="plan-live-toggle"]');
  const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
  const dest = document.querySelector('[data-testid="plan-destination-open"]');
  const icon = travel?.querySelector('[data-testid="plan-travel-icon"]');
  const sw = travel?.querySelector('[role="switch"]');
  const h1 = document.querySelector('header h1');
  const lines = [];
  if (h1) {
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    let node;
    let cur = { text: '', top: null };
    while ((node = walker.nextNode())) {
      for (let i = 0; i < node.textContent.length; i += 1) {
        const r = document.createRange();
        r.setStart(node, i); r.setEnd(node, i + 1);
        const rect = r.getBoundingClientRect();
        if (!rect.height) continue;
        const top = Math.round(rect.top);
        if (cur.top === null || Math.abs(top - cur.top) > 3) { if (cur.text) lines.push(cur.text.trim()); cur = { text: '', top }; }
        cur.text += node.textContent[i];
      }
    }
    if (cur.text) lines.push(cur.text.trim());
  }
  return {
    live: bx(live), travel: bx(travel), dest: bx(dest), sw: bx(sw),
    travelOn: travel?.getAttribute('data-on') ?? null,
    travelBg: travel ? getComputedStyle(travel).backgroundColor : null,
    iconClass: icon ? String(icon.getAttribute('class') ?? '') : null,
    iconColor: icon ? getComputedStyle(icon).color : null,
    swAria: sw?.getAttribute('aria-label') ?? null, swChecked: sw?.getAttribute('aria-checked') ?? null,
    h1: h1 ? { text: h1.innerText, lines, cw: h1.clientWidth, sw: h1.scrollWidth, ws: getComputedStyle(h1).textWrap } : null,
    scrollW: document.documentElement.scrollWidth,
  };
};

try {
  /* ① 오사카 예시(다구간 · 긴 제목) — 헤더 지구본 · h1 외톨이 줄바꿈 없음 · 지도 카드 제목 말줄임 0 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const H = await p.evaluate(readHeader);
      if (w === 390) await shot(p, '01-header-osaka-390');
      record(
        `①-${w} 05h 헤더(오사카 예시 · 다구간) — 여행 모드 아이콘 지구본(Globe2 · lucide-earth · plane 아님) · 켜짐 tint rgb(238,245,255) · 색 rgb(22,85,186) · switch aria '여행 모드' checked=true · 72×32 · 목적지 ≥ ${w === 390 ? 240 : 180}(${H.dest?.w}) · 제목 2줄 [${H.h1?.lines.join(' / ')}] 외톨이 0 · text-wrap=${H.h1?.ws} · cw=sw(${H.h1?.cw}/${H.h1?.sw}) · 넘침 0`,
        Boolean(H.live && H.travel && H.dest && H.sw && H.iconClass && H.h1) && H.travelOn === 'true' && H.travelBg === 'rgb(238, 245, 255)' && H.iconColor === 'rgb(22, 85, 186)' &&
          /lucide-earth/.test(H.iconClass ?? '') && !/plane/.test(H.iconClass ?? '') && H.swAria === '여행 모드' && H.swChecked === 'true' &&
          H.travel?.w === 72 && H.travel?.h === 32 && H.live?.w === 55 && (H.dest?.w ?? 0) >= (w === 390 ? 240 : 180) &&
          H.h1?.lines.length === 2 && H.h1?.lines[1] !== '여행' && (H.h1?.lines[1] ?? '').split(/\s+/).length >= 2 && H.h1?.cw === H.h1?.sw && H.scrollW <= w,
        `travel ${H.travel?.w}×${H.travel?.h} on=${H.travelOn} bg=${H.travelBg} icon="${H.iconClass}" color=${H.iconColor} sw=${H.swAria}/${H.swChecked} · live ${H.live?.w}×${H.live?.h} · dest ${H.dest?.w} · h1 [${H.h1?.lines.join(' | ')}] wrap=${H.h1?.ws} cw/sw=${H.h1?.cw}/${H.h1?.sw} · scrollW=${H.scrollW}`,
      );
    }
    /* 지도 탭 다구간 카드 */
    const tab = p.getByTestId('plan-subtab-map');
    if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
    for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 300)); await p.waitForTimeout(300); }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const M = await p.evaluate(() => {
        const title = document.querySelector('[data-testid="route-map-title"]');
        const stat = document.querySelector('[data-testid="route-map-stat"]');
        return {
          title: title ? { text: title.innerText, cw: title.clientWidth, sw: title.scrollWidth, h: Math.round(title.getBoundingClientRect().height) } : null,
          stat: stat ? { text: stat.innerText.trim(), aria: stat.getAttribute('aria-label') ?? '' } : null,
          segs: document.querySelectorAll('[data-testid="route-map-seg"]').length, scrollW: document.documentElement.scrollWidth,
        };
      });
      await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -70); });
      await p.waitForTimeout(450);
      await shot(p, `01b-map-multi-${w}`);
      record(
        `①-b-${w} 다구간 지도 카드 제목 — 'Day 1 동선 지도' 말줄임 0(cw=sw ${M.title?.cw}/${M.title?.sw} · 81/81) · 수치 '${M.stat?.text}'(aria '${M.stat?.aria}') · 구간 ${M.segs} ≥ 1 · 넘침 0`,
        M.title?.text === 'Day 1 동선 지도' && M.title?.cw === 81 && M.title?.sw === 81 && M.title?.h === 20 && /^직선 약 \d+(\.\d+)?(km|m)$/.test(M.stat?.aria ?? '') && M.segs >= 1 && M.scrollW <= w,
        `title cw/sw ${M.title?.cw}/${M.title?.sw} h=${M.title?.h} · stat "${M.stat?.text}" aria "${M.stat?.aria}" · segs ${M.segs} · scrollW=${M.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ② 05 페이월 — 화살표 통일 · 베타 1↔12 문맥 정리 */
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
      const dr = dialog?.getBoundingClientRect();
      const visText = (dialog?.innerText ?? '').replace(/\s+/g, ' ').trim();
      const legend = document.querySelector('[data-testid="pro-unlock-legend"]');
      const cells = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].map((li) => {
        const row = li.classList.contains('h-6') ? li : li.querySelector(':scope > span');
        return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(li.getBoundingClientRect().height), cw: row?.clientWidth ?? null, sw: row?.scrollWidth ?? null };
      });
      return {
        dialog: dr ? { h: Math.round(dr.height), w: Math.round(dr.width) } : null,
        visTextLen: visText.length, arrowUp: (visText.match(/↑/g) ?? []).length,
        legend: legend ? legend.innerText.replace(/\s+/g, ' ').trim() : null,
        cells,
        lis: [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim()),
        groups: document.querySelectorAll('[data-testid^="pro-terms-group-"]').length,
        details: [...document.querySelectorAll('[role="dialog"] details')].map((d) => ({ id: d.getAttribute('data-testid'), open: d.open })),
        money: (visText.match(/3,900원/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
      await p.waitForTimeout(250);
      const P = await readPay();
      if (w === 390) await shot(p, '02-paywall-folded-390');
      if (360 === w) await shot(p, '02b-paywall-folded-360');
      record(
        `②-${w} 05 페이월 기본(접힘) — 격자 화살표 → 통일(${P.cells.map((c) => c.text.replace(/\s+/g, ' ')).join(' / ')}) · '↑' 0 · 범례 '${P.legend}' · 칸 cw=sw(${P.cells.every((c) => c.cw === c.sw)}) · 대화상자 ≤ ${w === 390 ? 510 : 526}(${P.dialog?.h}) · 가시 글자 < 400(${P.visTextLen}자) · details 1개 닫힘 · 3,900원 1곳 · 넘침 0`,
        Boolean(P.dialog) && P.arrowUp === 0 && P.legend === '무료 → 팀 패스' && P.cells.length === 5 &&
          P.cells[0]?.text === 'AI 코스 2회 → 무제한' && P.cells[1]?.text === '영수증 3장 → 무제한' && P.cells[4]?.text === '포토북 사진 담기 30장 → 무제한' &&
          P.cells.every((c) => c.cw === c.sw && c.h === 24) && (P.dialog?.h ?? 999) <= (w === 390 ? 510 : 526) && P.visTextLen < 400 &&
          P.details.length === 1 && P.details[0]?.id === 'pro-terms-accordion' && P.details[0]?.open === false && P.money === 1 && P.scrollW <= w,
        P.dialog ? `dlg ${P.dialog.w}×${P.dialog.h} · 글자 ${P.visTextLen}자 · ↑${P.arrowUp} · legend "${P.legend}" · cells ${P.cells.map((c) => `${c.text}[${c.cw}/${c.sw}]`).join(' | ')} · details=${P.details.map((d) => d.id + ':' + d.open).join(',')} · 3,900원 ${P.money} · scrollW=${P.scrollW}` : '페이월 없음',
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(500);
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
      "②-c-390 펼침 — 약관 불릿 12건 모두 마침표 · 12번에 '30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.' · 12사실 누락 0 · 3묶음 · details 열림 · '↑' 0 · 넘침 0",
      O.details.length === 1 && O.details[0]?.open === true && O.lis.length === 12 && O.groups === 3 && O.lis.every((t) => t.endsWith('.')) &&
        O.lis[11]?.includes('30일 베타 체험은 이 기기에만 열려 복원 대상이 아니에요.') && O.lis[11]?.includes('패스 복원') && O.lis[0]?.startsWith('실결제 없이 이 기기에서만 30일 체험해요.') &&
        facts.every((f) => groupsText.includes(f)) && O.arrowUp === 0 && O.scrollW <= 390,
      `li ${O.lis.length} · 마침표 ${O.lis.filter((t) => t.endsWith('.')).length}/12 · groups ${O.groups} · 누락 ${facts.filter((f) => !groupsText.includes(f)).length} · li12 "${(O.lis[11] ?? '').slice(0, 70)}" · dlg h=${O.dialog?.h} · scrollW=${O.scrollW}`,
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(300);
    await ctx.close();
  }

  /* ③ 06a 마이(게스트 · 데모) — 1→2→3 세로 흐름 · 번호 배지 · 주 위계 유지 */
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
        const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), w: Math.round(r.width), t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), svgs: [...el.querySelectorAll('svg')].map((s) => String(s.getAttribute('class') ?? '')).join(',') }; };
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const flow = document.querySelector('[data-testid="me-backup-flow"]');
        return {
          primary: flow?.getAttribute('data-backup-primary') ?? null,
          cardBottom: card ? Math.round(card.getBoundingClientRect().bottom) : null,
          save: bx('[data-testid="me-backup-export"]'), restore: bx('[data-testid="me-restore-file"]'),
          note: bx('[data-testid="me-backup-login-demo-note"]'), trial: bx('[data-testid="me-backup-trial-hint"]'),
          login: Boolean(document.querySelector('[data-testid="me-backup-login"]')),
          smartphone: Boolean(document.querySelector('[data-testid="me-backup-card"] .lucide-smartphone')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (w === 390) await shot(p, '03-me-backup-flow-123-390');
      record(
        `③-${w} 06a 마이(게스트 · 데모) — 1→2→3 세로 흐름: ① 저장(${B.save?.t}~${B.save?.b} · 브랜드 rgb(23,95,214) · 44px · w ${B.save?.w}) → ② 데모 안내(${B.note?.t}~${B.note?.b} · h ${B.note?.h}) → ③ 복원(${B.restore?.t}~${B.restore?.b} · brand-50 · 44px · w ${B.restore?.w}) · 번호 배지 1·2·3 · data-backup-primary=save · 카드 bottom ≤ ${h}(${B.cardBottom}) · 스마트폰 아이콘 0 · 넘침 0`,
        B.primary === 'save' && B.save?.bg === 'rgb(23, 95, 214)' && B.restore?.bg === 'rgb(238, 245, 255)' && B.save?.h === 44 && B.restore?.h === 44 &&
          B.save?.w === B.restore?.w && (B.save?.w ?? 0) >= (w === 390 ? 328 : 298) && /^1\s/.test(B.save?.text ?? '') && /^2\s/.test(B.note?.text ?? '') && /^3\s/.test(B.restore?.text ?? '') &&
          /2단계 로그인은 데모에서 꺼져 있어요/.test(B.note?.text ?? '') && (B.note?.h ?? 0) >= 32 && B.login === false &&
          (B.save?.b ?? 9999) <= (B.note?.t ?? 0) + 1 && (B.note?.b ?? 9999) <= (B.restore?.t ?? 0) + 1 && (B.restore?.b ?? 9999) <= (B.trial?.t ?? 0) + 1 &&
          (B.cardBottom ?? 9999) <= h && B.smartphone === false && B.scrollW <= w,
        `primary=${B.primary} · save "${B.save?.text}" ${B.save?.w}×${B.save?.h} bg=${B.save?.bg} @${B.save?.t}~${B.save?.b} · note "${(B.note?.text ?? '').slice(0, 24)}" h=${B.note?.h}@${B.note?.t}~${B.note?.b} · restore "${B.restore?.text}" ${B.restore?.w}×${B.restore?.h} bg=${B.restore?.bg} @${B.restore?.t}~${B.restore?.b} · trial.t ${B.trial?.t} · card.bottom=${B.cardBottom} · phone=${B.smartphone} · scrollW=${B.scrollW}`,
      );
    }
    await ctx.close();
  }

  /* ④ 05 게스트 저장 시트(백업 확인 상태) — 번호 표식 1/2·2/2 통일 */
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
      const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
      const firstSpan = path?.querySelector('span');
      const txt = (dlg.innerText ?? '').replace(/\s+/g, ' ').trim();
      return {
        dlgH: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        text: txt, standalone: (txt.match(/(^|\s)[12](\s|$)/g) ?? []).length,
        steps: one('guest-sheet-steps'), confirmed: one('guest-sheet-backup-confirmed'), backup: one('guest-sheet-backup'), path: one('guest-sheet-backup-path'),
        beforeContent: firstSpan ? getComputedStyle(firstSpan, '::before').content : null,
        pathHtml: path?.innerHTML ?? '',
      };
    });
    await shot(p, '04-guest-save-sheet-markers-390');
    record(
      "④-390 05 게스트 저장 시트(백업 확인) — 경로 줄 번호 표식 1/2·2/2 통일(::before 1·2 없음 · '1/2 다운로드 › …' · '2/2 마이 › …') · 단독 숫자 토큰 0 · 단계 칩 '1 백업 파일 저장됨 → 2 로그인 → 3 복원' · 주 버튼 '1/2 백업 파일 다시 저장' · h ≤ 743 · 스크롤 0",
      Boolean(S) && S.path !== null && /^1\/2 다운로드 › /.test(S.path?.text ?? '') && /2\/2 마이 › '백업 파일에서 복원'/.test(S.path?.text ?? '') &&
        /1\/2/.test(S.pathHtml) && /2\/2/.test(S.pathHtml) && (S.beforeContent === 'none' || S.beforeContent === 'normal') && S.standalone === 0 &&
        /1 백업 파일 저장됨/.test(S.steps?.text ?? '') && /2 로그인 → 3단계 3 복원/.test(S.steps?.text ?? '') && /^1\/2 백업 파일 다시 저장/.test(S.backup?.text ?? '') &&
        S.dlgH <= 743 && S.scrollH <= S.clientH + 1 && S.scrollW <= 390,
      S ? `dlg ${S.dlgH}px scroll ${S.scrollH}/${S.clientH} · path "${S.path?.text}" (h=${S.path?.h}) before=${S.beforeContent} · standalone ${S.standalone} · steps "${S.steps?.text}" · backup "${S.backup?.text}" · scrollW=${S.scrollW}` : '시트 없음',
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
    record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, PKG_VERSION === '0.8.171' && PKG_TAG === 'v23.171' && bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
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
console.log(`\n==== v23.171 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
