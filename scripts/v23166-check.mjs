/** v23.186 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 34탄(무료·웹).
 *   ① 05b 390/360 — 대화상자 538 · 5째 칸(포토북) 전폭 가운데 정렬(라벨·값 사이 6px · 좌우 빈 칸 대칭) + >340 머리줄 · 보조문 한 줄 · '계속 무료' 말줄임 0 · 넘침 0
 *   ② 05b 320 — 대화상자 544 · 부제목 둘째 줄이 '팀 패스는 한도 없이'(대시 첫머리 0 · 첫 줄 '링크 하나로 일행과 함께 —') · 보조문 두 줄 · 5행 h18 전부 노출 · 5째 칸 가운데 정렬 · 넘침 0
 *   ③ 06a(데모) 펼침 배너 — '1 백업 파일 저장'(44px · 배지 1 · primary) → 데모 고지 · 중복 Google/나중에 버튼 0 · 높이 ≤ 270
 *   ④ 06b 1단계(예시만) — '내 일정' 줄 없음(0개) · '예시 일정 3개(장소 29곳)도 함께 지워져요.' 별도 줄
 *   ⑤ 06b 2단계(예시만) — '…아래에 삭제를 입력해 주세요.'('삭제 를' 공백 0) · 버튼 '게스트 데이터 영구 삭제' 한 줄(390·360·320) · 높이 46
 *   ⑥ 04b 내 일정 1개 만든 뒤 — 홈 백업 띠 점 무리 role=img + aria-label(진행 3단계) · 누름 띠 after ±6px · 06b 1단계가 '내 일정 1개…' + 예시 별도 줄
 *   ⑦ 03-map-multi — 구간 칩 두 줄('1→2 직선 약 …' / '도보 약 …') · 390·360 두 칩 완전 노출 · aria '추정' · 넘침 0
 *   ⑧ 마이 버전 0.8.186 (v23.186) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23166
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23166');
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
    "③ 04b 히어로 부제 — 날짜 줄은 날짜만('1.2 (토)' · 목적지 없음 · 한 줄 h 18) · 목적지 '성수동' 은 메타 줄 맨 앞('성수동 · 장소 N곳 예시') · 핀 0 · 넘침 0 (v23.186 ①)",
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
      rows, posLines: window.__lines(document.querySelector('[data-testid="pro-positioning"]')),
      posH: document.querySelector('[data-testid="pro-positioning"]') ? Math.round(document.querySelector('[data-testid="pro-positioning"]').getBoundingClientRect().height) : null,
      scrollW: document.documentElement.scrollWidth,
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
      `① 05b ${w} — 대화상자 538 · 5째 칸 전폭 가운데 정렬(라벨·값 사이 ≤8px · 좌우 대칭 · h 23) · >340 머리줄 1px solid rgb(238,241,245) · 보조문 한 줄('—' 구분) · '계속 무료' 말줄임 0 · 넘침 0`,
      P.dlg?.h === 538 && P.rows.length === 5 && P.rows.slice(0, 4).every((r) => r.h === 34) && r5?.h === 23 && r5?.w === P.rows[0]?.w * 2 + 8 &&
        r5?.borderTop === '1px' && r5?.borderTopColor === 'rgb(238, 241, 245)' && r5?.kids?.length === 2 && r5.kids[0].t === r5.kids[1].t &&
        Math.abs((r5.kids[0].l - r5.l) - (r5.r - r5.kids[1].r)) <= 3 && (r5.kids[1].l - r5.kids[0].r) <= 8 && r5.kids[0].l < r5.kids[1].l &&
        P.vs?.lines?.length === 1 && /카톡투표·구글시트대신—한도없이,정산파일까지/.test(P.vs?.lines?.[0] ?? '') && P.posLines?.length === 1 && /링크하나로일행과함께—팀패스는한도없이/.test(P.posLines?.[0] ?? '') &&
        P.free?.truncated === false && /^계속 무료 라이브·공유·투표·준비물·지도·N빵 정산$/.test(P.free?.text ?? '') && P.scrollW <= w,
      `dlg ${JSON.stringify(P.dlg)} · rows h=${P.rows.map((r) => r.h).join(',')} w=${P.rows.map((r) => r.w).join(',')} · 5째 ${JSON.stringify(r5)} · vs ${JSON.stringify(P.vs?.lines)} · pos ${JSON.stringify(P.posLines)} · free trunc=${P.free?.truncated} · scrollW=${P.scrollW}`,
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
    "② 05b 320 — 대화상자 544 · 부제목 둘째 줄 '팀 패스는 한도 없이'(대시 첫머리 0) · 보조문 두 줄('—' 없음) · 5행 h18 전부 노출 · 5째 칸 가운데 정렬 · 넘침 0",
    P3.dlg?.h === 544 && P3.dlg?.top === 12 && P3.vs?.lines?.length === 2 && P3.vs?.lines?.[0] === '카톡투표·구글시트대신' && P3.vs?.lines?.[1] === '한도없이,정산파일까지' && !/—/.test(P3.vs?.text ?? '') && P3.vs?.visible === true &&
      P3.free?.truncated === false && /N빵 정산$/.test(P3.free?.text ?? '') && fullRows === 5 && P3.rows.every((r) => r.h === 18) && P3.rows.every((r) => r.w === P3.rows[4]?.w) &&
      P3.posLines?.length === 2 && P3.posLines?.[0] === '링크하나로일행과함께—' && P3.posLines?.[1] === '팀패스는한도없이' && P3.posH === 33 &&
      (P3.rows[4]?.kids?.length === 2 && Math.abs((P3.rows[4].kids[0].l - P3.rows[4].l) - (P3.rows[4].r - P3.rows[4].kids[1].r)) <= 3) &&
      P3.rows[4]?.borderTop === '0px' && P3.scrollW <= 320 && (P3.dlg?.sw ?? 9) <= (P3.dlg?.cw ?? 0),
    `dlg ${JSON.stringify(P3.dlg)} · vs ${JSON.stringify(P3.vs?.lines)} vis=${P3.vs?.visible} · pos ${JSON.stringify(P3.posLines)} h=${P3.posH} · free trunc=${P3.free?.truncated} · rows ${fullRows}/5 h=${P3.rows.map((r) => r.h).join(',')} border4=${P3.rows[4]?.borderTop} · r5=${JSON.stringify(P3.rows[4]?.kids)} · scrollW=${P3.scrollW}`,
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
  const BANNER = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const bk = document.querySelector('[data-testid="guest-warn-backup"]');
    const nx = document.querySelector('[data-testid="guest-warn-next"]');
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    const body = (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return {
      h: b ? Math.round(b.getBoundingClientRect().height) : null,
      backup: bk ? { text: (bk.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(bk.getBoundingClientRect().height), badge: bk.querySelector('span')?.innerText?.trim() ?? '' } : null,
      next: nx ? { text: (nx.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(nx.getBoundingClientRect().height), bg: getComputedStyle(nx).backgroundColor } : null,
      note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(note.getBoundingClientRect().height) } : null,
      google: Boolean(document.querySelector('[data-testid="guest-link-google"]')), later: Boolean(document.querySelector('[data-testid="guest-warn-later"]')),
      body, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '05a-me-guest-banner-390');
  record(
    "③ 06a(데모) 펼침 배너 — 배너 주 버튼 중복 0(guest-warn-backup 없음) → 카드 이동 보조 버튼(44px 흰 바탕 · '아래 백업·복원 카드에서 — 1 백업 파일 저장 → 2 복원') → '데모에서는 계정 연결이 꺼져 있어요' · 중복 Google·나중에 버튼 0 · 본문 '1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원' · 높이 ≤ 270 · 넘침 0",
    BANNER.backup === null && BANNER.next?.text === "아래 '백업·복원' 카드에서 — 1 백업 파일 저장 → 2 복원" && BANNER.next?.h === 44 && BANNER.next?.bg === 'rgb(255, 255, 255)' && BANNER.note?.text === '데모에서는 계정 연결이 꺼져 있어요' &&
      /* v23.186 ② — 데모 본문은 경고 한 문장 + 배너 버튼(2단계) 한 곳에만 절차. */
      BANNER.google === false && BANNER.later === false && (BANNER.body.match(/이 휴대폰의 임시 게스트 계정에만 저장돼요/g) ?? []).length === 1 && /1 백업 파일 저장 → 2 복원/.test(BANNER.body) && !/1 백업 파일 저장 → 2 로그인/.test(BANNER.body) && BANNER.h <= 270 && BANNER.scrollW <= 390,
    BANNER ? `h=${BANNER.h} backup=${JSON.stringify(BANNER.backup)} note=${JSON.stringify(BANNER.note)} google=${BANNER.google} later=${BANNER.later} · body "${BANNER.body.slice(0, 80)}"` : '배너 없음',
  );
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
    const cnt = dlg.querySelector('[data-testid="delete-count-line"]');
    const smp = dlg.querySelector('[data-testid="delete-sample-line"]');
    return { h2: (h2?.innerText ?? '').trim(), h2Lines: window.__lines(h2), bk: bk ? { text: (bk.innerText ?? '').trim(), h: Math.round(bk.getBoundingClientRect().height), w: Math.round(bk.getBoundingClientRect().width) } : null, cont: cont ? { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, outlineColor: cs.outlineColor } : null, cnt: cnt ? (cnt.innerText ?? '').replace(/\s+/g, ' ').trim() : null, smp: smp ? (smp.innerText ?? '').replace(/\s+/g, ' ').trim() : null, dlgH: Math.round(dlg.getBoundingClientRect().height), dlgCw: dlg.clientWidth };
  });
  await shot(p, '06-me-guest-delete-step1-390');
  record(
    "⑤-a 06b 1단계(예시만) — 제목 '임시 계정 삭제 전 확인해 주세요' 1줄 · '내 일정 0개' 줄 없음 · '예시 일정 3개(장소 29곳)도 함께 지워져요.' 별도 줄 · 백업 바로가기 44px(전폭) · [계속] 비활성 점선 톤(rgb(247,248,250) · rgb(100,112,127) · dashed rgb(201,210,220))",
    DM?.h2 === '임시 계정 삭제 전 확인해 주세요' && DM?.h2Lines?.length === 1 && DM?.cnt === null && DM?.smp === '· 예시 일정 3개(장소 29곳)도 함께 지워져요.' && DM?.bk?.text === '지우기 전에 백업 파일 저장' && DM?.bk?.h === 44 && DM?.bk?.w === (DM?.dlgCw ?? 0) - 40 &&
      DM?.cont?.disabled === true && DM?.cont?.bg === 'rgb(247, 248, 250)' && DM?.cont?.color === 'rgb(100, 112, 127)' && DM?.cont?.outlineStyle === 'dashed' && DM?.cont?.outlineColor === 'rgb(201, 210, 220)',
    DM ? `h2 "${DM.h2}" lines=${DM.h2Lines?.length} · cnt=${JSON.stringify(DM.cnt)} · smp=${JSON.stringify(DM.smp)} · bk=${JSON.stringify(DM.bk)} · cont=${JSON.stringify(DM.cont)} · dlgH=${DM.dlgH}` : '모달 없음',
  );
  if (await p.locator('[role="dialog"] input[type="checkbox"]').count()) { await p.locator('[role="dialog"] input[type="checkbox"]').first().click().catch(() => undefined); await p.waitForTimeout(300); }
  const contBtn = p.locator('[role="dialog"] button', { hasText: '계속' }).first();
  if (await contBtn.count()) { await contBtn.click().catch(() => undefined); await p.waitForTimeout(500); }
  if (await p.locator('[role="dialog"] input.input').count()) { await p.locator('[role="dialog"] input.input').first().fill('삭제').catch(() => undefined); await p.waitForTimeout(350); }
  const readStep2 = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const h2 = dlg?.querySelector('h2');
    const pEl = dlg?.querySelector('p');
    const btn = dlg ? [...dlg.querySelectorAll('button')].find((b) => /영구 삭제/.test(b.innerText ?? '')) : null;
    const back = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '이전') : null;
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return {
      h2: (h2?.innerText ?? '').trim(), phrase: (pEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      disabled: btn.disabled, bg: getComputedStyle(btn).backgroundColor, h: Math.round(r.height), w: Math.round(r.width),
      lines: window.__lines(btn).length, text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(), sw: btn.scrollWidth, cw: btn.clientWidth,
      backW: back ? Math.round(back.getBoundingClientRect().width) : null, scrollW: document.documentElement.scrollWidth,
    };
  });
  const DM3 = await readStep2();
  await shot(p, '07-me-guest-delete-step2-active-390');
  record(
    "⑤-b 06b 2단계(390) — '…아래에 삭제를 입력해 주세요.'('삭제 를' 공백 0) · [게스트 데이터 영구 삭제] 한 줄(높이 46 · 잘림 0) 빨간 활성 rgb(185,47,47) · '이전' 60px",
    DM3?.h2 === '임시 계정 삭제 — 마지막 확인이에요' && DM3?.phrase === '게스트 데이터를 영구 삭제하려면 아래에 삭제를 입력해 주세요.' && !/삭제 를/.test(DM3?.phrase ?? '') &&
      DM3?.disabled === false && DM3?.bg === 'rgb(185, 47, 47)' && DM3?.text === '게스트 데이터 영구 삭제' && DM3?.lines === 1 && DM3?.sw <= DM3?.cw && DM3?.h === 46 && DM3?.backW === 60,
    `step2=${JSON.stringify(DM3)}`,
  );
  for (const [w, h] of [[360, 800], [320, 568]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(420);
    const S2 = await readStep2();
    if (w === 320) await shot(p, '07b-me-guest-delete-step2-320');
    record(
      `⑤-c 06b 2단계 ${w} — [게스트 데이터 영구 삭제] 한 줄(lines 1 · 잘림 0 · 높이 46) · 문장·뒤 넘침 0`,
      S2?.lines === 1 && (S2?.sw ?? 9) <= (S2?.cw ?? 0) && S2?.h === 46 && S2?.text === '게스트 데이터 영구 삭제' && S2?.scrollW <= w && S2?.phrase === '게스트 데이터를 영구 삭제하려면 아래에 삭제를 입력해 주세요.',
      `step2@${w}=${JSON.stringify(S2)}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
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

  /* ⑥ 내 일정 1개를 만들어 04b 진행 점 aria-label · 06b 1단계 own 카운트 실측 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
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
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const DOTS = await p.evaluate(() => {
    const bar = document.querySelector('[data-testid="home-guest-backup-bar"]');
    const nudge = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!bar || !nudge) return null;
    const segs = [...bar.querySelectorAll('[data-seg]')].map((x) => ({ seg: x.getAttribute('data-seg'), bg: getComputedStyle(x).backgroundColor, w: Math.round(x.getBoundingClientRect().width), h: Math.round(x.getBoundingClientRect().height) }));
    const after = getComputedStyle(nudge, '::after');
    return {
      role: bar.getAttribute('role'), aria: bar.getAttribute('aria-label'), ariaHidden: bar.getAttribute('aria-hidden'),
      segs, nudgeH: Math.round(nudge.getBoundingClientRect().height), afterContent: after.content, afterH: parseFloat(after.height) || 0,
      afterTop: parseFloat(after.top) || 0, cta: (document.querySelector('[data-testid="home-guest-backup-cta"]')?.innerText ?? '').trim(),
    };
  });
  await shot(p, '10-home-guest-backup-dots-390');
  /* v23.186 ④ — 04b 진행 점 띠(home-guest-backup-nudge 전체 띠)는 실서버 게스트 전용이다. 데모에서는 내 일정이 생겨도
     실서버 띠가 뜨지 않으므로(guestLive = dataMode !== 'demo') 데모 검사는 '띠 없음 + 넘침 0'만 확인하고,
     role=img · aria-label 실측은 v23166-live-shots(⑤-1/⑤-2)가 맡는다. 데모 첫 방문 light 띠는 홈 화면에서 확인한다. */
  record(
    "⑥-a 04b 진행 점(데모) — 내 일정 생긴 데모에는 실서버 전용 백업 띠가 뜨지 않는다(guestLive) · 홈 넘침 0 · aria-label·role 실측은 라이브(⑤-1/⑤-2) 몫",
    DOTS === null && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390,
    DOTS ? `예상 밖 띠: ${JSON.stringify(DOTS)}` : '데모에는 전체 띠 없음(실서버 전용)',
  );
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const delBtn2 = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn2.count()) { await delBtn2.click().catch(() => undefined); await p.waitForTimeout(650); }
  const OWNDEL = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const cnt = dlg.querySelector('[data-testid="delete-count-line"]');
    const smp = dlg.querySelector('[data-testid="delete-sample-line"]');
    return {
      cnt: cnt ? (cnt.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      smp: smp ? (smp.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      stat: (document.querySelector('[data-testid="me-stat-plans"]')?.innerText ?? '').trim(),
      dlgH: Math.round(dlg.getBoundingClientRect().height), li: dlg.querySelectorAll('ul li').length, scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '11-me-guest-delete-own1-390');
  record(
    "⑥-b 06b 1단계(내 일정 1개) — '내 일정 1개가 모두 삭제돼요.'(own 만 세고 0곳은 생략 · 06a '내 일정 1개'와 일치) + '예시 일정 3개(장소 29곳)도 함께 지워져요.' 별도 줄 · 넘침 0",
    OWNDEL?.stat === '1개' && OWNDEL?.cnt === '· 내 일정 1개가 모두 삭제돼요.' && OWNDEL?.smp === '· 예시 일정 3개(장소 29곳)도 함께 지워져요.' && OWNDEL?.li === 5 && OWNDEL?.scrollW <= 390,
    OWNDEL ? `stat=${OWNDEL.stat} cnt=${JSON.stringify(OWNDEL.cnt)} smp=${JSON.stringify(OWNDEL.smp)} li=${OWNDEL.li} dlgH=${OWNDEL.dlgH}` : '모달 없음',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑧ version */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.186 (v23.186)'));
  record('⑧ 마이 버전 0.8.186 (v23.186) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: `${PKG_VERSION} (${PKG_TAG})`, at: new Date().toISOString(), results, errors, shots }, null, 1));
  console.log(`\n==== v23.186 화면 ${results.length}건 · 통과 ${pass} · 실패 ${fail} ====`);
  if (errors.length) console.log('pageerrors:', errors.slice(0, 5));
  process.exitCode = fail ? 1 : 0;
} catch (error) {
  console.error('FATAL', error);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (server) await server.close();
}
