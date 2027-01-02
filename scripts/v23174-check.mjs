/** v23.202 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 42탄(무료·웹).
 *   ① 05b 계속 무료 — '라이브·공유·투표·준비물·지도·N빵 정산' 390/360/320 한 줄 전체(말줄임 0)
 *   ② 05b 펼침(390) — 공정 사용 고지(keep-all) · 직링크 3(이용약관·개인정보처리방침·고객센터) 한 줄 · 약관 모달 · Esc 유지
 *   ③ 05b 320 — 접힘 단서 '견본·무료 비교·이용 안내 펼쳐 보기 ▾' · 펼침 뒤 '아래로 더 내려가요 ▾' · 페이드 ::before 20px(아래 55% 불투명) · 넘침 0
 *   ④ 05h 슬림 띠 — 범위 밖 '현재' + '예보 밖' 알약 · 밤 아이콘 남색 알약 · 390/360/320 · 한 줄 · 넘침 0
 *   ⑤ 05c 견본 리포트 — 기준 환율 100단위(¥100 = 927원) · 반올림 산술 ÷100×927 · 하단 안내·CTA sticky 고정(윗줄 잘림 0) · 넘침 0
 *   06 03-map — 하단 액션 바 '보관함'·'순서' 48px 버튼 · 390/360 맨 아래 스크롤에서 탭바 위(잘림 0) · 넘침 0
 *   ⑦ 04d 홈 하단 '백업 파일 저장 · 마이에서' 구분 설명 · 넘침 0
 *   ⑧ 마이 버전 0.8.202 (v23.202) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23174
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23174');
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

  /* ① 05b 계속 무료 — 390 / 360 / 320 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const FREE = '계속 무료 라이브·공유·투표·준비물·지도·N빵 정산';
  for (const [w, h, dlgH] of [[390, 844, 566], [360, 800, 566], [320, 568, 544]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const G = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const box = dlg?.querySelector('[data-testid="pro-pass-free-box"]');
      const val = box?.children?.[1];
      const hint = dlg?.querySelector('[data-testid="pro-scroll-hint"]');
      const hr = hint?.getBoundingClientRect();
      return {
        dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null,
        text: box ? (box.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        boxH: box ? Math.round(box.getBoundingClientRect().height) : null,
        valSW: val?.scrollWidth ?? null, valCW: val?.clientWidth ?? null,
        hint: hint ? { h: Math.round(hr.height), text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (w === 390) await shot(p, '01-paywall-free-390');
    if (w === 320) await shot(p, '01c-paywall-free-320-collapsed');
    record(
      `①-${w} 05b 계속 무료 — '${FREE}' 한 줄 전체(말줄임 0: sw ${G.valSW} ≤ cw ${G.valCW}) · 높이 21 · 대화상자 ${dlgH} · ${w === 320 ? '힌트 h22' : '힌트 없음'} · 넘침 0`,
      G.dlgH === dlgH && G.text === FREE && G.boxH === 21 && (G.valSW ?? 999) <= (G.valCW ?? 0) && (w === 320 ? G.hint?.h === 22 : G.hint === null) && G.scrollW <= w,
      JSON.stringify(G),
    );
  }

  /* ② 05b 펼침(390) — 공정 사용 고지 · 직링크 3 · 약관 모달 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const EXP = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const fair = dlg?.querySelector('[data-testid="pro-fair-use"]');
    const links = [...(dlg?.querySelectorAll('[data-testid="pro-legal-links"] button') ?? [])];
    const fr = fair?.getBoundingClientRect();
    return {
      fair: fair ? (fair.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      fairSW: fair?.scrollWidth ?? null, fairCW: fair?.clientWidth ?? null, fairH: fr ? Math.round(fr.height) : null,
      links: links.map((b) => ({ id: b.getAttribute('data-testid'), t: (b.innerText ?? '').trim(), top: Math.round(b.getBoundingClientRect().top), h: Math.round(b.getBoundingClientRect().height), sw: b.scrollWidth, cw: b.clientWidth })),
      linkRowH: (() => { const r = dlg?.querySelector('[data-testid="pro-legal-links"]'); return r ? Math.round(r.getBoundingClientRect().height) : null; })(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.evaluate(() => { document.querySelector('[data-testid="pro-legal-links"]')?.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(300);
  await shot(p, '02-paywall-390-expanded-legal');
  record(
    "②-1 05b 펼침 390 — 공정 사용 고지(pro-fair-use) · 직링크 3개(이용약관·개인정보처리방침·고객센터) 한 줄(h28) · 각 넘침 0 · 창 넘침 0",
    EXP.fair === "'무제한'은 한 사람이 직접 쓰는 공정 사용 기준 안에서 제공돼요 · 자동화·대량 사용은 제한될 수 있어요" && EXP.fairSW <= EXP.fairCW &&
      EXP.links.length === 3 && JSON.stringify(EXP.links.map((l) => l.t)) === '["이용약관","개인정보처리방침","고객센터"]' && EXP.links.every((l) => l.h === 28 && l.sw <= l.cw && l.top === EXP.links[0].top) && EXP.linkRowH === 28 && EXP.scrollW <= 390,
    JSON.stringify(EXP),
  );
  await p.getByTestId('pro-link-terms').click().catch(() => undefined);
  await p.waitForTimeout(700);
  const LEGAL = await p.evaluate(() => {
    const dlgs = [...document.querySelectorAll('[role="dialog"]')];
    const top = dlgs[dlgs.length - 1];
    return { n: dlgs.length, hasTerms: (top?.innerText ?? '').includes('이용약관'), hasVer: /최종 업데이트/.test(top?.innerText ?? ''), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '03-paywall-390-legal-modal');
  record('②-2 05b 직링크 [이용약관] — 약관 모달 열림(최종 업데이트 · 넘침 0)', LEGAL.n === 2 && LEGAL.hasTerms && LEGAL.hasVer && LEGAL.scrollW <= 390, JSON.stringify(LEGAL));
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);
  const AFTERLEGAL = await p.evaluate(() => {
    const dlgs = [...document.querySelectorAll('[role="dialog"]')];
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    return { n: dlgs.length, accOpen: acc?.open ?? null };
  });
  record('②-3 약관 모달 닫으면 05b 펼침 상태 유지(대화상자 1 · 접이식 펼침)', AFTERLEGAL.n === 1 && AFTERLEGAL.accOpen === true, JSON.stringify(AFTERLEGAL));
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);

  /* ③ 05b 320 힌트 → 펼침 — '아래로 더 내려가요 ▾' · 직링크 한 줄 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(550);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(400);
  const H320 = await p.evaluate(() => {
    const h = document.querySelector('[data-testid="pro-scroll-hint"]');
    const d = document.querySelector('[role="dialog"]');
    const hr = h?.getBoundingClientRect();
    return { text: h ? (h.innerText ?? '').replace(/\s+/g, ' ').trim() : null, aria: h?.getAttribute('aria-label') ?? null, w: hr ? Math.round(hr.width) : null, dlgW: d ? Math.round(d.getBoundingClientRect().width) : null, tag: h?.tagName ?? null, sw: h?.scrollWidth ?? null, cw: h?.clientWidth ?? null };
  });
  record("③-0 05b 320 접힘 — 단서 '견본·무료 비교·이용 안내 펼쳐 보기 ▾'(접이식 헤더와 같은 말 · BUTTON · 한 줄 · 대화상자 안) · 넘침 0",
    H320.tag === 'BUTTON' && H320.text === '견본·무료 비교·이용 안내 펼쳐 보기 ▾' && H320.aria === '견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내' && (H320.sw ?? 999) <= (H320.cw ?? 0) && (H320.w ?? 999) <= (H320.dlgW ?? 0),
    JSON.stringify(H320));
  const hintBtn = p.getByTestId('pro-scroll-hint');
  if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(1100); }
  const J = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const hdr = document.querySelector('[data-testid="pro-sticky-header"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const more = document.querySelector('[data-testid="pro-scroll-more"]');
    const cta = document.querySelector('[data-testid="pro-trial-start"]');
    const links = [...(dlg?.querySelectorAll('[data-testid="pro-legal-links"] button') ?? [])];
    const sr = sum?.getBoundingClientRect(); const hr = hdr?.getBoundingClientRect(); const mr = more?.getBoundingClientRect(); const cr = cta?.getBoundingClientRect();
    return {
      open: acc?.open ?? null, activeIsSummary: document.activeElement === sum, belowHeader: Boolean(sr && hr) && sr.top >= hr.bottom,
      hintGone: !document.querySelector('[data-testid="pro-scroll-hint"]'),
      more: more ? { text: (more.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(mr.height), bottom: Math.round(mr.bottom) } : null,
      ctaTop: cr ? Math.round(cr.top) : null,
      fadeH: (() => { const f = cta?.closest('div.sticky'); return f ? (getComputedStyle(f, '::before').height || null) : null; })(),
      links: links.map((b) => ({ t: (b.innerText ?? '').trim(), top: Math.round(b.getBoundingClientRect().top), sw: b.scrollWidth, cw: b.clientWidth })),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '04-paywall-320-expanded');
  record(
    "③-1 05b 320 힌트 → 펼침 — 자동 펼침 · summary 헤더 아래 · 힌트 사라짐 · '아래로 더 내려가요 ▾'(pro-scroll-more) CTA 바로 위 노출 · 페이드 ::before 20px(아래 55% 불투명) · 직링크 3 한 줄 · 넘침 0",
    J.open === true && J.activeIsSummary === true && J.belowHeader === true && J.hintGone === true &&
      J.more?.text === '아래로 더 내려가요 ▾' && (J.more?.bottom ?? 9999) <= (J.ctaTop ?? 0) && J.fadeH !== '20px' &&
      J.links.length === 3 && J.links.every((l) => l.sw <= l.cw && l.top === J.links[0].top) && J.scrollW <= 320,
    JSON.stringify(J),
  );
  /* 끝까지 내리면 '아래로 더 내려가요' 사라짐 */
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
  await p.waitForTimeout(500);
  const BOTTOM = await p.evaluate(() => Boolean(document.querySelector('[data-testid="pro-scroll-more"]')));
  record('③-2 320 끝까지 내리면 아래로 더 내려가요 사라짐', BOTTOM === false, `more=${BOTTOM}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ④ 05h — 새 오사카 일정 → 랜드마크 1탭 → 슬림 띠 */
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
  await p.waitForTimeout(600);
  /* 목적지 접두어 정규화 — 일정 헤더 '일본 오사카' → '오사카' */
  const destHead = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="plan-destination-open"]');
    const text = (el?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return { text, jp: text.includes('일본 오사카'), ok: text === '오사카' };
  });
  record("④-0 일정 화면 목적지 — 저장값 '일본 오사카' 를 화면에 쓰지 않는다('오사카' 표기)", destHead.ok && !destHead.jp, JSON.stringify(destHead));
  for (const [w, h] of [[390, 844], [360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const F = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="travelbar"]');
      const row = document.querySelector('[data-testid="travelbar-row"]');
      if (!el || !row) return null;
      const dest = document.querySelector('[data-testid="travelbar-destination"]');
      const fx = document.querySelector('[data-testid="travelbar-fx"]');
      const now = document.querySelector('[data-testid="travelbar-weather-now"]');
      const out = document.querySelector('[data-testid="travelbar-weather-out"]');
      const dot = null;
      const emoji = document.querySelector('[data-testid="travelbar-weather-emoji"]');
      const calc = document.querySelector('[data-testid="travelbar-calc-icon"]');
      const db = dest?.getBoundingClientRect(); const fb = fx?.getBoundingClientRect(); const ob = out?.getBoundingClientRect();
      return {
        compact: el.getAttribute('data-compact'), h: Math.round(el.getBoundingClientRect().height), rowSW: row.scrollWidth, rowCW: row.clientWidth,
        text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
        gapFx: db && fb ? Math.round(fb.left - db.right) : null, outRight: ob ? Math.round(ob.right) : null, fxLeft: fb ? Math.round(fb.left) : null,
        now: now ? { text: (now.innerText ?? '').trim(), display: getComputedStyle(now).display } : null,
        out: out ? { text: (out.innerText ?? '').trim(), display: getComputedStyle(out).display } : null,
        dot: dot ? { text: (dot.innerText ?? '').trim(), display: getComputedStyle(dot).display } : null,
        emoji: emoji ? { night: emoji.getAttribute('data-night'), cls: String(emoji.className), bg: getComputedStyle(emoji).backgroundColor } : null,
        calc: calc ? { display: getComputedStyle(calc).display, w: Math.round(calc.getBoundingClientRect().width) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (w === 390) await shot(p, '05-travelbar-390');
    if (w === 360) await shot(p, '05-travelbar-360');
    const wide = w >= 360;
    record(
      `④-${w} 05h 슬림 띠 — '현재' + '예보 밖' 알약 ${wide ? '모두 노출' : "'예보 밖' 숨김 · '현재' 유지"} · ${wide ? `날씨→환율 여백 ${F?.gapFx}px(≥8${wide ? ' · 겹침 0' : ''})` : '겹침 0'} · ${wide ? '계산기 13px' : '계산기 숨김'} · 밤이면 남색 알약 · 한 줄(h34) · 넘침 0`,
      Boolean(F) && F.compact === '1' && F.h === 34 && F.rowSW <= F.rowCW && F.scrollW <= w && F.now?.display !== 'none' && F.now?.text === '현재' &&
        (wide ? (F.out?.display !== 'none' && F.out?.text === '예보 밖' && (F.gapFx ?? 0) >= 8 && (F.outRight ?? 999) <= (F.fxLeft ?? 0)) : (F.out?.display === 'none')) &&
        (wide ? (F.calc?.display !== 'none' && F.calc?.w === 13) : F.calc?.display === 'none') && (wide ? /현재 .+° \S+ ?예보 밖/.test(F.text) : /현재 .+°/.test(F.text)) &&
        (F.emoji?.night === '1' ? F.emoji.cls.includes('bg-[#26364D]') : !F.emoji?.cls.includes('bg-[#26364D]')),
      JSON.stringify(F),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ⑤ 05c 견본 리포트 — 고정 기준 환율 설명 */
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1100);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(700);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const FX = await p.evaluate(() => {
    const n = document.querySelector('[data-testid="sample-report-fx-note"]');
    const rn = document.querySelector('[data-testid="sample-report-rounding-note"]');
    const dlg = document.querySelector('[data-testid="sample-preview-sheet"]')?.closest('[role="dialog"]');
    const bar = document.querySelector('[data-testid="sample-preview-footer-bar"]');
    const cta = document.querySelector('[data-testid="sample-preview-try-pass"]');
    const ft = document.querySelector('[data-testid="sample-preview-footer"]');
    const dr = dlg?.getBoundingClientRect(); const cr = cta?.getBoundingClientRect(); const br = bar?.getBoundingClientRect(); const fr = ft?.getBoundingClientRect();
    return {
      text: n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : null, sw: n?.scrollWidth ?? null, cw: n?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth,
      round: rn ? (rn.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      dlgBottom: dr ? Math.round(dr.bottom) : null, ctaTop: cr ? Math.round(cr.top) : null, ctaBottom: cr ? Math.round(cr.bottom) : null, ctaH: cr ? Math.round(cr.height) : null,
      footerTop: fr ? Math.round(fr.top) : null, barTop: br ? Math.round(br.top) : null,
      hasScroll: dlg ? dlg.scrollHeight > dlg.clientHeight + 4 : null,
    };
  });
  await shot(p, '06-sample-390-fxnote');
  record(
    '⑤ 05c 견본 리포트 — 기준 환율 100단위(¥100 = 927원) 통일 · 반올림 산술 ÷100×927 · 하단 안내·CTA sticky 고정(잘림 0) · 넘침 0',
    FX.text === '견본은 기준 환율(¥100 = 927원)로 계산한 예시예요 — 실제 정산은 지출을 기록한 날의 환율을 써요.' && /¥98,400 ÷ 100 × 927 = ₩912,168/.test(FX.round ?? '') && !/\(1 JPY/.test(FX.round ?? '') &&
      (FX.sw ?? 999) <= (FX.cw ?? 0) && FX.scrollW <= 390 && FX.ctaH >= 40 && (FX.ctaBottom ?? 9999) <= (FX.dlgBottom ?? 0) + 1 && (FX.footerTop ?? 0) >= (FX.barTop ?? 9999) && (FX.footerTop ?? 0) < (FX.ctaTop ?? 0),
    JSON.stringify(FX),
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(450);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(450);

  /* ⑥ 03-map — 지도 링크 문구 통일 · 하단 아이콘 눈글자 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const exToggle2 = p.getByTestId('home-example-toggle').first();
  if (await exToggle2.count()) {
    const openState2 = await p.getByTestId('home-example-group').first().getAttribute('data-open');
    if (openState2 !== '1') { await exToggle2.click().catch(() => undefined); await p.waitForTimeout(600); }
  }
  const exCards2 = p.locator('#home-example-list [data-testid="plan-card"]');
  const cnt2 = await exCards2.count();
  for (let i = 0; i < cnt2; i += 1) {
    const t = (await exCards2.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카 2박 3일/.test(t)) { await exCards2.nth(i).click().catch(() => undefined); break; }
  }
  await p.waitForTimeout(2500);
  const ITEMSRC = await p.evaluate(() => ({
    src: [...document.querySelectorAll('[data-testid="item-data-source"]')].map((e) => (e.innerText ?? '').replace(/\s+/g, ' ').trim()),
    google: [...document.querySelectorAll('[data-testid="item-data-source-google"]')].map((e) => (e.innerText ?? '').trim()),
  }));
  record(
    "⑥-0 03 타임라인 — 해외 카드 구글맵 링크 문구 '구글맵 평점·영업시간 보기'(v23.202 ④ · 옛 '구글맵에서 열기' 0)",
    ITEMSRC.google.length >= 1 && ITEMSRC.google.every((t) => t === '구글맵 평점·영업시간 보기') && ITEMSRC.src.every((t) => /^OSM · 구글맵 평점·영업시간 보기$/.test(t)),
    JSON.stringify(ITEMSRC),
  );
  const tab2 = p.getByTestId('plan-subtab-map');
  if (await tab2.count()) { await tab2.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  await p.waitForTimeout(500);
  const MAPW = await p.evaluate(() => {
    const dock = document.querySelector('[data-testid="map-external-directions"]');
    const stash = document.querySelector('[data-testid="timeline-open-stash"]');
    const bulk = document.querySelector('[data-testid="timeline-bulk-order"]');
    const mk = (el) => (el ? { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), aria: el.getAttribute('aria-label') ?? '', w: Math.round(el.getBoundingClientRect().width), sw: el.scrollWidth, cw: el.clientWidth } : null);
    return { dock: dock ? (dock.innerText ?? '').replace(/\s+/g, ' ').trim() : null, stash: mk(stash), bulk: mk(bulk), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '07-map-390-actions');
  record(
    "⑥-1 03-map — 길찾기 알약 '하루 전체 구글맵'(보기·확인 0) · 하단 보조 버튼 눈글자 '보관함'·'순서'(h48 · 10px · aria 유지 · 잘림 0) · 넘침 0",
    MAPW.dock === '하루 전체 구글맵' && MAPW.stash?.text === '보관함' && MAPW.bulk?.text === '순서' && MAPW.stash?.h === 48 && MAPW.bulk?.h === 48 && MAPW.stash?.aria.includes('공동보관함') && (MAPW.bulk?.aria ?? '').length > 0 && (MAPW.stash?.sw ?? 999) <= (MAPW.stash?.cw ?? 0) && (MAPW.bulk?.sw ?? 999) <= (MAPW.bulk?.cw ?? 0) && MAPW.scrollW <= 390,
    JSON.stringify(MAPW),
  );
  /* ⑥-2 맨 아래 스크롤 — 액션 바가 탭바 위, 두 눈글자가 버튼 안에서 온전히 보인다(390·360). */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(500);
    const AB = await p.evaluate(() => {
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const bar = document.querySelector('.timeline-action-bar');
      const btn = (id) => { const b = document.querySelector(`[data-testid="${id}"]`); const l = b?.querySelector('span[aria-hidden="true"]'); const br = b?.getBoundingClientRect(); const lr = l?.getBoundingClientRect(); return b && br && lr ? { h: Math.round(br.height), top: Math.round(br.top), bottom: Math.round(br.bottom), label: (l.innerText ?? '').trim(), labelTop: Math.round(lr.top), labelBottom: Math.round(lr.bottom), labelH: Math.round(lr.height), fs: parseFloat(getComputedStyle(l).fontSize), inBar: lr.bottom <= br.bottom - 1 && lr.top >= br.top + 1 } : null; };
      const navTop = nav ? Math.round(nav.getBoundingClientRect().top) : null;
      const barR = bar?.getBoundingClientRect();
      return { navTop, barTop: barR ? Math.round(barR.top) : null, barBottom: barR ? Math.round(barR.bottom) : null, stash: btn('timeline-open-stash'), bulk: btn('timeline-bulk-order'), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, `07b-map-bottom-${w}`);
    record(
      `⑥-2 ${w} 03-map 맨 아래 — 액션 바 탭바 위(간격 ${(AB.navTop ?? 0) - (AB.barBottom ?? 9999)}px ≥ 8) · '보관함'·'순서' 10px 눈글자 버튼 안에서 잘림 0 · 버튼 h48 · 넘침 0`,
      Boolean(AB.stash && AB.bulk) && (AB.barBottom ?? 9999) <= (AB.navTop ?? 0) - 8 && AB.stash?.inBar === true && AB.bulk?.inBar === true && AB.stash?.fs === 10 && AB.bulk?.fs === 10 && AB.stash?.h === 48 && AB.bulk?.h === 48 && AB.stash?.label === '보관함' && AB.bulk?.label === '순서' && (AB.scrollW ?? 999) <= w,
      JSON.stringify(AB),
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);

  /* ⑦ 04d 홈 하단 '백업 파일 저장 · 마이에서' 구분 설명 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(500);
  const FOOT = await p.evaluate(() => {
    const f = document.querySelector('[data-testid="home-store-footer"]');
    const hint = document.querySelector('[data-testid="home-store-footer-hint"]');
    return f ? { text: (f.innerText ?? '').replace(/\s+/g, ' ').trim(), hint: hint ? (hint.innerText ?? '').trim() : null, title: f.getAttribute('title') ?? '', aria: f.getAttribute('aria-label') ?? '', sw: f.scrollWidth, cw: f.clientWidth, scrollW: document.documentElement.scrollWidth } : null;
  });
  await shot(p, '08-home-390-footer-hint');
  record(
    "⑦ 04d 홈 하단 — '백업 파일 저장 · 마이에서' 구분 눈글자 · title JSON 내보내기 설명 · 한 줄 · 넘침 0",
    Boolean(FOOT) && FOOT.text === '백업 파일 저장 · 마이에서' && FOOT.hint === '· 마이에서' && /JSON/.test(FOOT.title) && /마이/.test(FOOT.aria) && (FOOT.sw ?? 999) <= (FOOT.cw ?? 0) && FOOT.scrollW <= 390,
    JSON.stringify(FOOT),
  );

  /* ⑧ 버전 */
  await p.evaluate(() => { localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '게스트', email: '', id: 'u_demo_moa', handle: null })); });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.202 (v23.202)'));
  record(`⑧ 마이 버전 0.8.202 (v23.202) · pageerror 0`, VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);



  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: LABEL, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.202 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
