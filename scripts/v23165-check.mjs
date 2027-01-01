/**
 * v23.192 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 33탄(무료·웹).
 *   ① 05b 390/360 — 대화상자 538 · 5째 칸(포토북) 전폭 좌우 분할(라벨 왼쪽 · 값 오른쪽 · h 23) + >340 위 머리줄 · 보조문 한 줄 '—' 구분 · '계속 무료' 말줄임 0 · 넘침 0
 *   ② 05b 320 — 대화상자 544 · 보조문 두 줄(첫 줄 '카톡 투표·구글 시트 대신' / 둘째 줄 '한도 없이, 정산 파일까지' — '—' 0) · 5행 h18 전부 노출 · 넘침 0
 *   ③ 04b 홈 히어로 부제 — 날짜 옆 목적지 핀·지역명 → 잘림 없음(cw=sw) · 한 줄 high 18(데모 성수동) · 넘침 0
 *   ④ 05 게스트 저장 시트 막대(데모 · 백업 파일 저장 전) — 3칸 · 1칸 지금 rgb(23,95,214) · 2·3칸 남음 rgb(213,219,227) · data-state current/todo/todo
 *   ⑤ 06b 게스트 삭제 — 삭제 전 백업 바로가기 44px · 2단계 '삭제' 입력 후 빨간 활성 · 데모 자동검증
 *   ⑥ 03-map-multi — 구간 칩 두 줄: '1→2 직선 약 …' / '도보 약 …' · 한정어 '직선' 복원 · aria '추정'+전체 라벨 · 칩 안 잘림 0 · ≤390/360 넘침 0
 *   ⑦ 05c 견본 리포트 내보내기 안내 — 두 문장 각각 마침표로 끝 · 두 줄
 *   ⑧ 마이 버전 0.8.192 (v23.192) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23165
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23165');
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

  /* ③ 04b 히어로 부제 (데모 첫 화면: 성수동 예시) */
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  const HERO = await p.evaluate(() => {
    const sub = document.querySelector('[data-testid="home-hero-sub"]');
    const dest = document.querySelector('[data-testid="home-hero-destination"]');
    const hero = document.querySelector('[data-testid="home-hero"]');
    const meta = hero ? [...hero.querySelectorAll('span')].find((sp) => String(sp.className).includes('mr-[100px]')) ?? null : null;
    if (!sub) return null;
    const r = sub.getBoundingClientRect();
    const cs = getComputedStyle(sub);
    return {
      text: (sub.innerText ?? '').replace(/\s+/g, ' ').trim(),
      dest: (dest?.innerText ?? '').trim(),
      destInSub: Boolean(dest && sub.contains(dest)),
      metaText: (meta?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      wrap: cs.flexWrap, cw: sub.clientWidth, sw: sub.scrollWidth, h: Math.round(r.height),
      dTrunc: dest ? dest.scrollWidth > dest.clientWidth + 1 : null, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '01-home-hero-sub-390');
  record(
    "③ 04b 히어로 부제 — 날짜 줄은 날짜만('1.2 (토)' · 목적지 없음 · 한 줄 h 18) · 목적지 '성수동' 은 메타 줄 맨 앞('성수동 · 장소 N곳 예시') · 핀 0 · 넘침 0 (v23.192 ①)",
    Boolean(HERO) && HERO.text === '1.2 (토)' && HERO.destInSub === false && HERO.dest === '성수동' && /^성수동 · 장소 \d+곳 예시$/.test(HERO.metaText) && HERO.h === 18 && HERO.dTrunc === false && HERO.scrollW <= 390,
    HERO ? `text "${HERO.text}" dest "${HERO.dest}" inSub=${HERO.destInSub} meta "${HERO.metaText}" h=${HERO.h} dTrunc=${HERO.dTrunc} scrollW=${HERO.scrollW}` : '히어로 부제 없음',
  );

  /* ① 05b paywall 390 / 360 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1400);
  const readPay = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const dr = dlg?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const fr = foot?.getBoundingClientRect();
    const vs = document.querySelector('[data-testid="pro-vs-alt"]');
    const fb = document.querySelector('[data-testid="pro-pass-free-box"]');
    const fbs = fb?.querySelector('span:last-child');
    const lis = [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')];
    const rows = lis.map((li) => {
      const r = li.getBoundingClientRect();
      const cs = getComputedStyle(li);
      const kids = [...li.children].map((c) => { const cr = c.getBoundingClientRect(); return { text: (c.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(cr.left), r: Math.round(cr.right), t: Math.round(cr.top), b: Math.round(cr.bottom) }; });
      return { h: Math.round(r.height), w: Math.round(r.width), l: Math.round(r.left), r: Math.round(r.right), full: Boolean(dr && fr) && r.top >= dr.top - 1 && r.bottom <= fr.top + 1, borderTop: cs.borderTopWidth, borderTopColor: cs.borderTopColor, kids };
    });
    return {
      dlg: dr ? { top: Math.round(dr.top), h: Math.round(dr.height), sw: dlg.scrollWidth, cw: dlg.clientWidth } : null,
      vs: vs ? { lines: window.__lines(vs), text: (vs.innerText ?? '').replace(/\s+/g, ' ').trim(), visible: Boolean(vs.getBoundingClientRect().top >= (dr?.top ?? 0) && vs.getBoundingClientRect().bottom <= (fr?.top ?? 0) + 1) } : null,
      free: fb ? { text: (fb.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(fb.getBoundingClientRect().height), truncated: fbs ? fbs.scrollWidth > fbs.clientWidth + 1 : null, visible: Boolean(dr && fr) && fb.getBoundingClientRect().bottom <= fr.top + 1 } : null,
      rows, scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
    await p.waitForTimeout(250);
    const P = await readPay();
    if (w === 390) await shot(p, '02-paywall-390');
    const r5 = P.rows[4];
    record(
      `① 05b ${w} — 대화상자 538 · 5째 칸 전폭 가운데 정렬(v23.192 ② · 라벨·값 사이 ≤8px · 좌우 대칭 · h 23) · >340 머리줄 1px solid rgb(238,241,245) · 보조문 한 줄('—' 구분) · '계속 무료' 말줄임 0 · 넘침 0`,
      P.dlg?.h === 538 && P.rows.length === 5 && P.rows.slice(0, 4).every((r) => r.h === 34) && r5?.h === 23 && r5?.w === P.rows[0]?.w * 2 + 8 &&
        r5?.borderTop === '1px' && r5?.borderTopColor === 'rgb(238, 241, 245)' && r5?.kids?.length === 2 && r5.kids[0].t === r5.kids[1].t &&
        Math.abs((r5.kids[0].l - r5.l) - (r5.r - r5.kids[1].r)) <= 3 && (r5.kids[1].l - r5.kids[0].r) <= 8 && r5.kids[0].l < r5.kids[1].l &&
        P.vs?.lines?.length === 1 && /카톡투표·구글시트대신—한도없이,정산파일까지/.test(P.vs?.lines?.[0] ?? '') &&
        P.free?.truncated === false && /^계속 무료 라이브·공유·투표·준비물·지도·N빵 정산$/.test(P.free?.text ?? '') && P.scrollW <= w,
      `dlg ${JSON.stringify(P.dlg)} · rows h=${P.rows.map((r) => r.h).join(',')} w=${P.rows.map((r) => r.w).join(',')} · 5째 ${JSON.stringify(r5)} · vs ${JSON.stringify(P.vs?.lines)} · free trunc=${P.free?.truncated} · scrollW=${P.scrollW}`,
    );
  }
  /* ② 05b 320 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P3 = await readPay();
  await shot(p, '03-paywall-320');
  const fullRows = P3.rows.filter((r) => r.full).length;
  record(
    "② 05b 320 — 대화상자 544 · 보조문 두 줄('카톡 투표·구글 시트 대신' / '한도 없이, 정산 파일까지' · '—' 없음) · 5행 h18 전부 노출 · 1열(5째 칸 1열 폭) · 넘침 0",
    P3.dlg?.h === 544 && P3.dlg?.top === 12 && P3.vs?.lines?.length === 2 && P3.vs?.lines?.[0] === '카톡투표·구글시트대신' && P3.vs?.lines?.[1] === '한도없이,정산파일까지' && !/—/.test(P3.vs?.text ?? '') && P3.vs?.visible === true &&
      P3.free?.truncated === false && /N빵 정산$/.test(P3.free?.text ?? '') && fullRows === 5 && P3.rows.every((r) => r.h === 18) && P3.rows.every((r) => r.w === P3.rows[4]?.w) &&
      P3.rows[4]?.borderTop === '0px' && P3.scrollW <= 320 && (P3.dlg?.sw ?? 9) <= (P3.dlg?.cw ?? 0),
    `dlg ${JSON.stringify(P3.dlg)} · vs ${JSON.stringify(P3.vs?.lines)} vis=${P3.vs?.visible} · free trunc=${P3.free?.truncated} · rows ${fullRows}/5 h=${P3.rows.map((r) => r.h).join(',')} border4=${P3.rows[4]?.borderTop} · scrollW=${P3.scrollW}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);

  /* ⑦ 05c 견본 리포트 내보내기 안내 */
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
  await p.waitForTimeout(350);
  await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
  await p.waitForTimeout(300);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(800);
  const NOTE = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="sample-report-export-note"]');
    if (!el) return null;
    const spans = [...el.querySelectorAll('span.block')].map((s) => (s.innerText ?? '').trim());
    const r = el.getBoundingClientRect();
    return { spans, r: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
  });
  await shot(p, '04-sample-report-note-390');
  record(
    "⑦ 05c 견본 리포트 내보내기 안내 — 두 문장 각각 마침표로 끝('…담겨요.' / '…내보내요.') · 두 줄 · 넘침 0",
    Boolean(NOTE) && NOTE.spans.length === 2 && NOTE.spans[0] === 'PDF·인쇄로 저장하면 A4 한 장에 이렇게 담겨요.' && NOTE.spans[1] === 'CSV는 같은 숫자를 엑셀 표로 내보내요.' && NOTE.scrollW <= 390,
    NOTE ? `spans=${JSON.stringify(NOTE.spans)} scrollW=${NOTE.scrollW}` : 'note 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ④ 05 게스트 저장 시트 막대 + ⑤ 06b */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const info = p.getByTestId('me-guest-save-info').first();
  if (await info.count()) { await info.click().catch(() => undefined); await p.waitForTimeout(950); }
  const BAR = await p.evaluate(() => {
    const bar = document.querySelector('[data-testid="guest-sheet-steps-bar"]');
    if (!bar) return null;
    const segs = [...bar.querySelectorAll('[data-seg]')].map((s) => { const cs = getComputedStyle(s); const r = s.getBoundingClientRect(); return { seg: s.getAttribute('data-seg'), state: s.getAttribute('data-state'), bg: cs.backgroundColor, h: Math.round(r.height), w: Math.round(r.width) }; });
    return { segs, steps: (document.querySelector('[data-testid="guest-sheet-steps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  await shot(p, '05-guest-save-sheet-390');
  record(
    '④ 05 게스트 저장 시트 막대(데모 · 백업 파일 저장 전) — 3칸 · 1칸 지금 rgb(23,95,214) · 2·3칸 남음 rgb(213,219,227) · data-state current/todo/todo · h 6',
    Boolean(BAR) && BAR.segs.length === 3 && BAR.segs.map((s) => s.seg).join(',') === '1,2,3' && BAR.segs.map((s) => s.state).join(',') === 'current,todo,todo' &&
      BAR.segs[0].bg === 'rgb(23, 95, 214)' && BAR.segs[1].bg === 'rgb(213, 219, 227)' && BAR.segs[2].bg === 'rgb(213, 219, 227)' && BAR.segs.every((s) => s.h === 6) && /1 백업 파일 저장/.test(BAR.steps),
    BAR ? `segs=${JSON.stringify(BAR.segs)} steps "${BAR.steps}"` : '막대 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑤ 06b 1·2단계 */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const h2 = dlg.querySelector('h2');
    const cont = [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속');
    const bk = dlg.querySelector('[data-testid="delete-backup-first"]');
    const cs = cont ? getComputedStyle(cont) : null;
    return { h2: (h2?.innerText ?? '').trim(), h2Lines: window.__lines(h2), bk: bk ? { text: (bk.innerText ?? '').trim(), h: Math.round(bk.getBoundingClientRect().height), w: Math.round(bk.getBoundingClientRect().width) } : null, cont: cont ? { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor } : null, dlgH: Math.round(dlg.getBoundingClientRect().height), dlgCw: dlg.clientWidth };
  });
  await shot(p, '06-me-guest-delete-step1-390');
  record(
    "⑤-a 06b 1단계 — 제목 '임시 계정 삭제 전 확인해 주세요' 1줄 · 백업 바로가기 '지우기 전에 백업 파일 저장' 44px(전폭) · [계속] 비활성 점선 톤(rgb(247,248,250) · rgb(100,112,127) · dashed rgb(201,210,220))",
    DM?.h2 === '임시 계정 삭제 전 확인해 주세요' && DM?.h2Lines?.length === 1 && DM?.bk?.text === '지우기 전에 백업 파일 저장' && DM?.bk?.h === 44 && DM?.bk?.w === (DM?.dlgCw ?? 0) - 40 &&
      DM?.cont?.disabled === true && DM?.cont?.bg === 'rgb(247, 248, 250)' && DM?.cont?.color === 'rgb(100, 112, 127)' && DM?.cont?.outlineStyle === 'dashed' && DM?.cont?.outlineColor === 'rgb(201, 210, 220)',
    DM ? `h2 "${DM.h2}" lines=${DM.h2Lines?.length} · bk=${JSON.stringify(DM.bk)} · cont=${JSON.stringify(DM.cont)} · dlgH=${DM.dlgH}` : '모달 없음',
  );
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(300); }
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().fill('삭제').catch(() => undefined); await p.waitForTimeout(350); }
  const DM3 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const h2 = dlg?.querySelector('h2');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    return btn ? { h2: (h2?.innerText ?? '').trim(), disabled: btn.disabled, bg: getComputedStyle(btn).backgroundColor, h: Math.round(btn.getBoundingClientRect().height) } : null;
  });
  await shot(p, '07-me-guest-delete-step2-active-390');
  record(
    "⑤-b 06b 2단계 — 제목 '임시 계정 삭제 — 마지막 확인이에요' · '삭제' 입력 후 [게스트 데이터 영구 삭제] 빨간 활성 rgb(185,47,47)",
    DM3?.h2 === '임시 계정 삭제 — 마지막 확인이에요' && DM3?.disabled === false && DM3?.bg === 'rgb(185, 47, 47)',
    `step2=${JSON.stringify(DM3)}`,
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑥ 03-map-multi 구간 칩 두 줄 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const exToggle = p.getByTestId('home-example-toggle').first();
  if (await exToggle.count()) {
    const openState = await p.getByTestId('home-example-group').first().getAttribute('data-open');
    if (openState !== '1') { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
  }
  const exCards = p.locator('#home-example-list [data-testid="plan-card"]');
  const cnt = await exCards.count();
  for (let i = 0; i < cnt; i += 1) {
    const t = (await exCards.nth(i).innerText().catch(() => '')) ?? '';
    if (/오사카 2박 3일/.test(t)) { await exCards.nth(i).click().catch(() => undefined); break; }
  }
  await p.waitForTimeout(2500);
  const tab = p.getByTestId('plan-subtab-map');
  if (await tab.count()) { await tab.click().catch(() => undefined); await p.waitForTimeout(1300); }
  for (let i = 0; i < 12; i += 1) { if (await p.getByTestId('route-map-title').count()) break; await p.evaluate(() => window.scrollBy(0, 320)); await p.waitForTimeout(300); }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    const M = await p.evaluate(() => {
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((a) => {
        const main = a.querySelector('[data-testid="route-map-seg-main"]');
        const sub = a.querySelector('[data-testid="route-map-seg-sub"]');
        const mr = main?.getBoundingClientRect(); const sr = sub?.getBoundingClientRect(); const ar = a.getBoundingClientRect();
        return {
          main: (main?.innerText ?? '').trim(), sub: (sub?.innerText ?? '').trim(), aria: a.getAttribute('aria-label') ?? '', title: a.getAttribute('title') ?? '',
          gap: main ? a.getAttribute('data-gap-main') : null,
          twoLines: Boolean(mr && sr && Math.round(sr.top) >= Math.round(mr.bottom) - 1), h: Math.round(ar.height), w: Math.round(ar.width),
          cw: a.clientWidth, sw: a.scrollWidth, mainCw: main?.clientWidth ?? null, mainSw: main?.scrollWidth ?? null, subCw: sub?.clientWidth ?? null, subSw: sub?.scrollWidth ?? null,
        };
      });
      return { chips, scrollW: document.documentElement.scrollWidth };
    });
    await p.evaluate(() => { try { document.querySelector('[data-testid="route-map-title"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } window.scrollBy(0, -64); });
    await p.waitForTimeout(500);
    if (w === 390) await shot(p, '08-map-multi-two-line-chips-390');
    if (w === 360) await shot(p, '09-map-multi-two-line-chips-360');
    record(
      `⑥ 03-map-multi ${w} — 구간 칩 두 줄: 윗줄 'N→M 직선 약 …'(한정어 '직선' 복원) · 아랫줄 '도보 약 …' · 칩 높이 ≤ 40 · 칩 안 잘림 0 · aria '추정'·전체 라벨 유지 · 넘침 0`,
      M.chips.length >= 2 &&
        M.chips.every((c) => /^\d→\d 직선 약 (\d+(\.\d+)?(m|km))$/.test(c.main) && /^(도보 약 \d+~\d+분|차로 환산 약 \d+분|대중교통 환산 약 \d+분|공항 ↔ 시내 이동|항공편 이동|걸어서 바로|장거리)$/.test(c.sub) && c.gap === c.main.replace(/^\d→\d /, '') && c.twoLines === true && c.h <= 40 && c.mainCw === c.mainSw && c.subCw === c.subSw) &&
        M.chips.every((c) => /추정/.test(c.aria) && /실제 이동시간 아님/.test(c.title)) &&
        M.chips[1]?.main === '2→3 직선 약 450m' && M.chips[1]?.sub === '도보 약 7~8분' && M.scrollW <= w,
      `chips=${M.chips.map((c) => `[${c.main} / ${c.sub} h${c.h} w${c.w} two=${c.twoLines} gap=${c.gap}]`).join(' ')} · scrollW=${M.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ⑧ version */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.192 (v23.192)'));
  record('⑧ 마이 버전 0.8.192 (v23.192) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: `${PKG_VERSION} (${PKG_TAG})`, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.192 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
