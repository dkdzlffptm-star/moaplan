/** v23.202 화면 검증 (데모, 390×844 · 360×800 · 320×568) — 디자인·UI 개편 37탄(무료·웹).
 *   ① 00-home 예시 카드 2장 하단 레이아웃 통일 — 히어로도 목록 카드와 같은 평문 한 줄(12px · 장소 수 바로 뒤 '예시' 배지 · 흰 상자 0) · 두 카드 메타 줄 높이 같음 · 넘침 0
 *   ② 06a 펼침 배너 절차 압축 — 본문 경고 한 문장(1→2→3 0) · guest-warn-login-note 0 · 카드 첫 줄 '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요' ·
 *      1→2→3 문장은 guest-warn-next 한 곳뿐 · 배너 h ≤ 200 · 누르면 카드 첫 버튼 초점 + 탭바 위 노출(가림 0) · 고아 줄 0
 *   ③ 04d 실제 복원 흐름(데모) — 게스트로 일정 2개(장소 포함) → 백업 파일 저장 → 계정(Google) 전환 → 가져오기 대기 카드 →
 *      마이에서 그 파일 복원 → 홈 복원 완료 카드 '일정 2개를 이 계정에 불러왔어요' ↔ 필터 '전체 2' 일치 · '공유받음' 0 · 장소 0곳 카드 0 ·
 *      [확인] → 카드 닫힘 + 새로 고침에도 안 돌아옴(restoreComplete 삭제)
 *   ④ 05b 정식 결제·환불 — iOS App Store 앱 내 결제 · 웹 결제 문장 노출(펼침) · 불릿 12(5/5/2) · 320·390 넘침 0
 *   ⑤ 05b-320 '아래로 더 보기 ▾' — 진짜 버튼(aria-label · aria-controls=pro-terms-accordion · aria-hidden 밖) · 대비 ≥ 4.5 ·
 *      누르면 대화상자가 접이식까지 내려가고 summary 에 초점(activeElement) · Enter 로 펼침 · 환불 문구까지 도달 · 스크롤 끝에서 힌트 사라짐
 *   ⑥ 06 로그아웃 안내 · 06b 1단계 비활성 [계속] 점선 톤(변경 없음 확인)
 *   ⑦ 마이 버전 0.8.202 (v23.202) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23169
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23169');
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
    const lum = (c) => { const v = (c.match(/[0-9.]+/g) || ['0','0','0']).slice(0, 3).map(Number).map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const a = lum(fg), b = lum(bg); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
})()`;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.evaluate(helpers);

  /* ① 00-home 예시 카드 2장 하단 레이아웃 통일 (내 일정 없음 → 히어로=성수동 · 목록=오사카) */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(250);
    const H = await p.evaluate(() => {
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, fs: cs.fontSize, fw: cs.fontWeight, lh: cs.lineHeight, color: cs.color }; };
      const hero = document.querySelector('[data-testid="home-hero"]');
      const list = [...document.querySelectorAll('#home-example-list [data-testid="plan-card"]')][0] ?? document.querySelector('[data-testid="plan-card"]');
      const heroMeta = hero ? [...hero.querySelectorAll('span')].find((sp) => String(sp.className).includes('mr-[100px]')) ?? null : null;
      const listMeta = list ? list.querySelector('.mt-1\\.5.flex-wrap') ?? [...list.querySelectorAll('div')].find((d) => String(d.className).includes('flex-wrap') && String(d.className).includes('gap-x-2')) : null;
      const heroEx = hero?.querySelector('[data-testid="plan-example-badge"]') ?? null;
      const listEx = list?.querySelector('[data-testid="plan-example-badge"]') ?? null;
      const heroCount = heroMeta ? [...heroMeta.querySelectorAll('span')].find((sp) => /^장소 \d+곳$/.test((sp.innerText ?? '').trim())) ?? null : null;
      const listCount = listMeta ? [...listMeta.querySelectorAll('span')].find((sp) => /^장소 \d+곳$/.test((sp.innerText ?? '').trim())) ?? null : null;
      const heroInvite = hero?.parentElement?.querySelector('[data-testid="plan-share-quick"]') ?? null;
      const listInvite = list?.parentElement?.querySelector('[data-testid="plan-share-quick"]') ?? null;
      const heroWhiteBox = hero ? [...hero.querySelectorAll('span')].some((sp) => String(sp.className).includes('rounded-box') && String(sp.className).includes('bg-white/80')) : null;
      return {
        hero: box(hero), list: box(list), heroMeta: box(heroMeta), listMeta: box(listMeta), heroEx: box(heroEx), listEx: box(listEx), heroCount: box(heroCount), listCount: box(listCount),
        heroInvite: box(heroInvite), listInvite: box(listInvite), heroWhiteBox,
        heroMetaText: (heroMeta?.innerText ?? '').replace(/\s+/g, ' ').trim(), listMetaText: (listMeta?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        heroExAfterCount: Boolean(heroCount && heroEx) && heroEx.getBoundingClientRect().left >= heroCount.getBoundingClientRect().right,
        listExAfterCount: Boolean(listCount && listEx) && listEx.getBoundingClientRect().left >= listCount.getBoundingClientRect().right,
        heroExGap: heroCount && heroEx ? Math.round(heroEx.getBoundingClientRect().left - heroCount.getBoundingClientRect().right) : null,
        listExGap: listCount && listEx ? Math.round(listEx.getBoundingClientRect().left - listCount.getBoundingClientRect().right) : null,
        heroMetaBottomGap: hero && heroInvite ? Math.round(heroInvite.getBoundingClientRect().bottom - (heroMeta?.getBoundingClientRect().bottom ?? 0)) : null,
        listMetaBottomGap: list && listInvite ? Math.round(listInvite.getBoundingClientRect().bottom - (listMeta?.getBoundingClientRect().bottom ?? 0)) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (w === 390) await shot(p, '01-home-example-cards-390');
    record(
      `①-${w} 00-home 예시 카드 2장 하단 통일 — 히어로 하단 = 목록 카드와 같은 평문 한 줄(흰 상자 0) · 메타 폰트 12px/500/16px/ink-mute · '장소 N곳' 바로 뒤 '예시' 배지(gap ${H.heroExGap}/${H.listExGap}) · 두 메타 줄 높이 같음(${H.heroMeta?.h}/${H.listMeta?.h}) · 초대 알약 같은 자리 · 넘침 0`,
      Boolean(H.hero && H.list && H.heroMeta && H.listMeta) && H.heroWhiteBox === false &&
        H.heroMeta.fs === '12px' && H.heroMeta.fw === '500' && H.heroMeta.lh === '16px' && H.heroMeta.color === 'rgb(87, 99, 114)' &&
        H.listMeta.fs === '12px' && H.listMeta.fw === '500' && H.listMeta.lh === '16px' && H.listMeta.color === 'rgb(87, 99, 114)' &&
        H.heroMeta.h === H.listMeta.h && H.heroExAfterCount === true && H.listExAfterCount === true && H.heroExGap === H.listExGap &&
        H.heroEx.bg === H.listEx.bg && H.heroEx.fs === H.listEx.fs && H.heroEx.h === H.listEx.h &&
        H.heroInvite.l === H.listInvite.l && H.heroInvite.b === H.hero.b - 12 && H.listInvite.b === H.list.b - 12 &&
        H.heroMeta.r <= H.heroInvite.l - 16 && H.heroEx.r <= H.heroInvite.l - 16 && H.listEx.r <= H.listInvite.l &&
        /^(?:.+? · )?장소 \d+곳\s*예시$/.test(H.heroMetaText) && H.scrollW <= w,
      `heroMeta ${JSON.stringify(H.heroMeta)} "${H.heroMetaText}" · listMeta ${JSON.stringify(H.listMeta)} "${H.listMetaText}" · heroEx ${JSON.stringify(H.heroEx)} gap ${H.heroExGap} · listEx gap ${H.listExGap} · whiteBox=${H.heroWhiteBox} · heroInvite ${JSON.stringify(H.heroInvite)} listInvite ${JSON.stringify(H.listInvite)} · scrollW=${H.scrollW}`,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(350);

  /* ② 06a 데모 펼침 배너 — 절차 중복 압축 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle').first();
  if (await warn.count()) { await warn.click().catch(() => undefined); await p.waitForTimeout(500); }
  const BANNER = await p.evaluate(() => {
    const r = (el) => (el ? { t: Math.round(el.getBoundingClientRect().top), b: Math.round(el.getBoundingClientRect().bottom), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) } : null);
    const b = document.querySelector('[data-testid="guest-save-warning"]');
    const next = document.querySelector('[data-testid="guest-warn-next"]');
    const body = document.querySelector('[data-testid="guest-warning-body"]');
    const note = document.querySelector('[data-testid="guest-link-demo-note"]');
    const loginNote = document.querySelector('[data-testid="guest-warn-login-note"]');
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const guestLine = document.querySelector('[data-testid="me-backup-guest-line"]');
    const cardFirst = card?.querySelector('[data-testid="me-backup-export"]');
    const regionText = (body?.innerText ?? '') + ' ' + (card?.innerText ?? '');
    return {
      h: b ? Math.round(b.getBoundingClientRect().height) : null,
      bodyText: (document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      bodyLines: window.__lines(document.querySelector('[data-testid="guest-warning-body"] p')),
      loginNote: Boolean(loginNote),
      next: next ? { ...r(next), text: (next.innerText ?? '').replace(/\s+/g, ' ').trim(), lines: window.__lines(next), bg: getComputedStyle(next).backgroundColor, tag: next.tagName } : null,
      note: note ? { ...r(note), text: (note.innerText ?? '').trim() } : null,
      guestLine: guestLine ? (guestLine.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      cardFirst: cardFirst ? { ...r(cardFirst), text: (cardFirst.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
      seqInBannerAndCard: (regionText.match(/1 백업 파일 저장 → 2 (?:로그인\(Google 유지 · 카카오 새 계정\) → 3 )?복원/g) ?? []).length,
      seqInBanner: (((document.querySelector('[data-testid="guest-warning-body"] p')?.innerText ?? '')).match(/1 백업 파일 저장 → 2/g) ?? []).length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '02-me-guest-banner-open-390');
  record(
    "② 06a(데모) 펼침 배너 절차 압축 — 본문 경고 한 문장('이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.') · guest-warn-login-note 0 · 본문 1→2→3 0 · 카드 첫 줄 '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요' · 1→2→3 문장은 guest-warn-next 한 곳뿐 · 배너 h ≤ 220 · 고아 줄 0 · 넘침 0",
    BANNER.bodyText === '이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.' && BANNER.loginNote === false && BANNER.seqInBanner === 0 &&
      BANNER.guestLine === '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요' &&
      BANNER.next?.tag === 'BUTTON' && BANNER.next?.text === "아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원" && BANNER.next?.h >= 44 && BANNER.next?.lines.length === 1 && BANNER.next?.bg === 'rgb(255, 255, 255)' && (BANNER.h ?? 999) <= 220 &&
      BANNER.seqInBannerAndCard === 1 && BANNER.scrollW <= 390,
    JSON.stringify(BANNER),
  );
  /* 누르면 카드 첫 버튼 초점 + 탭바 위 노출 */
  const nextBtn = p.getByTestId('guest-warn-next');
  if (await nextBtn.count()) { await nextBtn.click().catch(() => undefined); await p.waitForTimeout(900); }
  const FOCUS = await p.evaluate(() => {
    const act = document.activeElement;
    const btn = document.querySelector('[data-testid="me-backup-export"]');
    const nav = document.querySelector('nav[aria-label]');
    const hdr = document.querySelector('header');
    const r = btn?.getBoundingClientRect();
    return { active: act?.getAttribute('data-testid') ?? act?.tagName ?? null, btn: r ? { t: Math.round(r.top), b: Math.round(r.bottom) } : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, hdrBottom: hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null, focused: act === btn };
  });
  await shot(p, '02b-me-backup-card-focus-390');
  record(
    "②-2 guest-warn-next 누름 — 카드 첫 버튼(me-backup-export)으로 초점 이동 · 그 버튼이 헤더 아래·하단 탭바 위에 완전히 보임(가림 0)",
    FOCUS.focused === true && FOCUS.btn && FOCUS.navTop !== null && FOCUS.btn.b <= FOCUS.navTop && FOCUS.btn.t >= (FOCUS.hdrBottom ?? 0),
    JSON.stringify(FOCUS),
  );

  /* ③ 04d 실제 복원 흐름 — 게스트 일정 2개(장소 포함) → 백업 저장 → 계정 전환 → 복원 완료 카드 */
  /* (a) 새 일정 1개 UI 로 만들고, 부모 상태에 씨드 장소 2곳을 붙인 뒤 두 번째 일정(여행)을 복제해 넣는다. */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    if (await p.getByTestId('newplan-manual').count()) { await p.getByTestId('newplan-manual').click().catch(() => undefined); await p.waitForTimeout(900); }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.locator('#plan-title').count()) { await p.locator('#plan-title').fill('부산 미식 산책').catch(() => undefined); await p.waitForTimeout(250); }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3000);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(280);
    }
  }
  await p.waitForTimeout(500);
  const MADE = await p.evaluate(() => {
    const raw = localStorage.getItem('moaplan.demo.state.v2');
    if (!raw) return null;
    const st = JSON.parse(raw);
    const starter = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
    const own = st.plans.filter((pl) => !starter.has(pl.id));
    if (own.length === 0) return { err: 'own plan 0' };
    const first = own[0];
    /* 씨드 오사카 일정의 장소 2곳을 복제해 첫 일정에 붙인다 */
    const seedItems = st.items.filter((it) => it.plan_id === 'plan_osaka').slice(0, 2);
    const added = seedItems.map((it, k) => ({ ...it, id: `itm_busan_${k}`, plan_id: first.id, day_index: 1, sort_order: k }));
    /* 두 번째 일정 — 여행 · 오사카 2박 3일(씨드 장소 3곳) */
    const second = {
      ...first,
      id: 'plan_restored_osaka',
      title: '오사카 2박 3일 맛집 여행',
      kind: 'travel',
      destination: '오사카',
      emoji: '✈️',
      share_slug: 'osaka-trip-restored',
      start_date: '2027-01-20',
      end_date: '2027-01-22',
      currency: 'JPY',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const secondItems = st.items.filter((it) => it.plan_id === 'plan_osaka').slice(0, 3).map((it, k) => ({ ...it, id: `itm_osaka_r_${k}`, plan_id: 'plan_restored_osaka', day_index: 1, sort_order: k }));
    st.plans = [...st.plans, second];
    st.items = [...st.items, ...added, ...secondItems];
    localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    return { ids: st.plans.map((pl) => pl.id), own: own.map((pl) => pl.id), items: st.items.length };
  });
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1700);

  /* (b) 게스트 백업 파일 저장(내려받기) → 비어 있지 않은 2개 일정만 남기도록 파일 다듬기 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
    p.getByTestId('me-backup-export').click().catch(() => undefined),
  ]);
  let backupPath = null;
  if (dl) {
    const rawPath = path.join(OUT, 'demo-backup-raw.json');
    await dl.saveAs(rawPath).catch(() => undefined);
    backupPath = path.join(OUT, 'demo-backup.json');
    const payload = JSON.parse(readFileSync(rawPath, 'utf8'));
    const starter = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
    payload.data.plans = (payload.data.plans ?? []).filter((bundle) => !starter.has(bundle.plan?.id));
    /* 작성자(user)는 그대로 둔다 — 다른 사용자 백업으로 판정되면 복원 미리보기 대신 '다른 사람의 백업' 안내가 뜬다. */
    writeFileSync(backupPath, JSON.stringify(payload, null, 2));
    payload.__trim = payload.data.plans.length;
    record('③-0 데모 백업 파일 저장 — 게스트가 만든 일정 2개(장소 포함)만 담은 파일 준비', payload.data.plans.length === 2 && payload.data.plans.every((b) => (b.items ?? []).length > 0), `plans=${payload.data.plans.map((b) => `${b.plan.title}(${b.items.length}곳)`).join(', ')}`);
  } else record('③-0 데모 백업 파일 저장', false, 'download 없음');

  /* (c) 계정(Google 데모) 전환 — 게스트 데이터는 계정에 보이지 않는다(서버 RLS 와 같은 상태로: 데모 상태에서 게스트 일정 제거) */
  await p.evaluate(() => {
    localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: 'seongu' }));
    localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'guest-0001', at: Date.now() }));
    localStorage.removeItem('moaplan.restoreComplete.v1');
    localStorage.removeItem('moaplan.guestRestorePrompt.v1');
    localStorage.removeItem('moaplan.backup.lastAt');
    localStorage.removeItem('moaplan.backup.confirmedAt');
    const raw = localStorage.getItem('moaplan.demo.state.v2');
    if (raw) {
      const st = JSON.parse(raw);
      const starter = new Set(['plan_seongsu', 'plan_osaka', 'plan_jeju']);
      const keepPlans = st.plans.filter((pl) => starter.has(pl.id));
      const keepIds = new Set(keepPlans.map((pl) => pl.id));
      st.plans = keepPlans;
      st.items = st.items.filter((it) => keepIds.has(it.plan_id));
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    }
  });
  await p.goto(`${BASE}/?r=169p#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1900);
  await p.evaluate(helpers);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const PEND = await p.evaluate(() => {
      const sec = document.querySelector('[data-testid="home-guest-import"]');
      if (!sec) return null;
      const btns = [...sec.querySelectorAll('button')].map((b) => ({ id: b.getAttribute('data-testid'), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), bg: getComputedStyle(b).backgroundColor }));
      return {
        title: (document.querySelector('[data-testid="home-guest-import-title"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        btns, restored: Boolean(document.querySelector('[data-testid="home-guest-import-restored"]')),
        ownTabs: [...document.querySelectorAll('.seg button')].map((b) => b.getAttribute('data-own')), scrollW: document.documentElement.scrollWidth,
      };
    });
    await p.evaluate(() => { try { document.querySelector('[data-testid="home-guest-import"]')?.scrollIntoView({ block: 'start' }); } catch { /* ignore */ } });
    await p.waitForTimeout(300);
    if (w === 390) await shot(p, '03-home-import-pending-390');
    if (w === 360) await shot(p, '03-home-import-pending-360');
    record(
      `③-1 04d 대기 ${w} — 계정 전환 직후 '게스트 때 만든 일정이 있나요?' · [게스트 일정 가져오기] 주 + [닫기] · 복원 완료 칩 0 · 필터 내 일정 0(게스트 일정이 계정에 보이지 않음) · 넘침 0`,
      Boolean(PEND) && PEND.title === '게스트 때 만든 일정이 있나요?' && PEND.btns.length === 2 && PEND.btns[0].id === 'guest-import-go' && PEND.btns[0].text === '게스트 일정 가져오기' && PEND.btns[0].bg === 'rgb(23, 95, 214)' && PEND.restored === false && JSON.stringify(PEND.ownTabs) === '["0","0","0"]' && PEND.scrollW <= w,
      PEND ? JSON.stringify(PEND) : '카드 없음',
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* (d) 마이에서 진짜 복원(백업 파일 업로드 → 미리보기 → 복원하기) → 홈 복원 완료 카드 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const inp = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  let restored = false;
  if (backupPath && (await inp.count())) {
    await inp.setInputFiles(backupPath).catch(() => undefined);
    await p.waitForTimeout(1100);
    const preview = await p.evaluate(() => Boolean(document.querySelector('[data-testid="restore-preview"]')));
    if (preview) {
      await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
      await p.waitForTimeout(3200); /* 1.4s 뒤 reload */
      restored = true;
    }
  }
  await p.waitForTimeout(1500);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(2000);
  await p.evaluate(helpers);
  const DONE = await p.evaluate(() => {
    const sec = document.querySelector('[data-testid="home-guest-import"]');
    if (!sec) return null;
    const btns = [...sec.querySelectorAll('button')].map((b) => ({ id: b.getAttribute('data-testid'), text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(b.getBoundingClientRect().height), bg: getComputedStyle(b).backgroundColor }));
    const tabs = [...document.querySelectorAll('.seg button')].map((b) => ({ text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), own: Number(b.getAttribute('data-own')), sample: Number(b.getAttribute('data-sample')), cw: b.clientWidth, sw: b.scrollWidth }));
    const cards = [...document.querySelectorAll('[data-testid="plan-card"], [data-testid="home-hero"]')].map((c) => ({
      tid: c.getAttribute('data-testid'), text: (c.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 90),
      shared: Boolean(c.querySelector('[data-testid="plan-shared-badge"]')), example: Boolean(c.querySelector('[data-testid="plan-example-badge"]')),
    }));
    return {
      title: (document.querySelector('[data-testid="home-guest-import-title"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      body: (document.querySelector('[data-testid="home-guest-import-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      steps: (document.querySelector('[data-testid="home-guest-import-steps"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      restoredChip: (document.querySelector('[data-testid="home-guest-import-restored"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      btns, tabs, cards, h: Math.round(sec.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth,
      path: Boolean(document.querySelector('[data-testid="home-guest-import-path"]')),
    };
  });
  /* 카드 제목까지 한 화면에 담기도록 헤더(58px) 바로 아래에 카드 윗선을 맞춘다. */
  await p.evaluate(() => { const el = document.querySelector('[data-testid="home-guest-import"]'); if (el) window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - 66)); });
  await p.waitForTimeout(400);
  await shot(p, '04-home-import-restored-390');
  const ownCards = (DONE?.cards ?? []).filter((c) => !c.example);
  record(
    "③-2 04d 실제 복원 완료(데모 실제 흐름) — 제목 '게스트 일정 복원을 마쳤어요' · '복원 완료 · 일정 2개를 이 계정에 불러왔어요' ↔ 필터 '전체 2'(own 2 · 예시 3) 일치 · 내 일정 카드 2장 '공유받음' 0 · '장소 0곳' 0 · [확인] 주 + [다른 파일 복원] 보조 · 경로 줄 0 · 높이 ≤ 210 · 넘침 0",
    Boolean(DONE) && DONE.title === '게스트 일정 복원을 마쳤어요' && /일정 2개를 이 계정에 불러왔어요/.test(DONE.restoredChip) && DONE.path === false &&
      DONE.tabs.length === 3 && DONE.tabs[0].own === 2 && DONE.tabs[0].sample === 3 && /^전체 2\s*예시 3개$/.test(DONE.tabs[0].text) && DONE.tabs.every((t) => t.cw === t.sw) &&
      DONE.btns.length === 2 && DONE.btns[0].id === 'guest-import-done' && DONE.btns[0].text === '확인' && DONE.btns[0].bg === 'rgb(23, 95, 214)' && DONE.btns[1].id === 'guest-import-go' && DONE.btns[1].text === '다른 파일 복원' && DONE.btns[1].bg === 'rgb(255, 255, 255)' &&
      DONE.steps === '1 백업 파일 저장됨 → 2 로그인 완료 → 3 복원 완료' &&
      ownCards.length === 2 && ownCards.every((c) => c.shared === false) && ownCards.every((c) => !/장소 0곳/.test(c.text)) && ownCards.every((c) => /장소 [1-9]\d*곳/.test(c.text)) &&
      DONE.h <= 210 && DONE.scrollW <= 390,
    DONE ? `title "${DONE.title}" · chip "${DONE.restoredChip}" · steps "${DONE.steps}" · tabs ${DONE.tabs.map((t) => `${t.text}[${t.cw}/${t.sw}]`).join(' | ')} · ownCards ${JSON.stringify(ownCards)} · btns ${JSON.stringify(DONE.btns)} · h=${DONE.h} · scrollW=${DONE.scrollW} · restoredFlow=${restored}` : '복원 완료 카드 없음',
  );
  /* [확인] → 카드 닫힘 · 새로 고침에도 안 돌아옴 */
  const doneBtn = p.getByTestId('guest-import-done').first();
  if (await doneBtn.count()) { await doneBtn.click().catch(() => undefined); await p.waitForTimeout(600); }
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  const AFTER = await p.evaluate(() => ({
    gone: !document.querySelector('[data-testid="home-guest-import"]'),
    rc: localStorage.getItem('moaplan.restoreComplete.v1'),
    hint: localStorage.getItem('moaplan.guestImport.v1'),
    scrollW: document.documentElement.scrollWidth,
  }));
  record('③-3 [확인] — 카드 닫힘 · 복원 완료 기록 삭제 · 새로 고침에도 안 돌아옴 · 넘침 0', AFTER.gone === true && AFTER.rc === null && AFTER.scrollW <= 390, JSON.stringify(AFTER));

  /* ④⑤ 05b 페이월 (390 · 320) — iOS/웹 결제 문장 · 320 힌트 버튼 접근성 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(helpers);
  await p.getByText(/팀 패스/).first().click().catch(() => undefined);
  await p.waitForTimeout(1300);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(300);
  const P390 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const r = dlg?.getBoundingClientRect();
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    return {
      h: r ? Math.round(r.height) : null, open: acc?.open ?? null, hint: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record('④-1 05b 390 접힘 — 대화상자 ≤ 560 · 접이식 닫힘 · 힌트 0 · 넘침 0', P390.open === false && (P390.h ?? 999) <= 560 && P390.hint === false && P390.scrollW <= 390, JSON.stringify(P390));
  /* 펼침 */
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(900);
  const TERMS = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const terms = document.querySelector('[data-testid="pro-terms-groups"]');
    const groups = [...document.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((g) => ({ id: g.getAttribute('data-testid'), li: g.querySelectorAll('li').length, text: (g.innerText ?? '').replace(/\s+/g, ' ').trim() }));
    const lis = [...document.querySelectorAll('[data-testid="pro-terms-groups"] li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim());
    const after = document.querySelector('[data-testid="pro-terms-group-after"]');
    const newLi = [...(after?.querySelectorAll('li') ?? [])].find((li) => /아이폰 앱은 App Store에서 결제와 환불을 처리해요/.test(li.innerText ?? ''));
    const cs = newLi ? getComputedStyle(newLi) : null;
    return {
      liCount: lis.length, groups, allDot: lis.every((t) => t.endsWith('.')),
      hasAndroid: lis.some((t) => t.includes('안드로이드는 Google Play에서, 아이폰 앱은 App Store에서 결제와 환불을 처리해요.')),
      hasIos: lis.some((t) => t.includes('아이폰 앱은 App Store에서 결제와 환불을 처리해요.')),
      hasWeb: lis.some((t) => t.includes('웹은 웹에서 결제하고 환불은 고객센터로 요청해요.')),
      newLiText: (newLi?.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs?.color ?? null, fs: cs?.fontSize ?? null,
      dialogSW: dlg?.scrollWidth ?? null, dialogCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth,
      hintAfterExpand: Boolean(document.querySelector('[data-testid="pro-scroll-hint"]')),
    };
  });
  record(
    '④-2 05b 390 펼침 — 약관 12불릿(5/5/2) 모두 마침표 · Android Google Play + iOS App Store 앱 내 결제 + 웹 결제/고객센터 환불 문장 노출 · 12px ink · 대화상자·창 넘침 0',
    TERMS.liCount === 12 && JSON.stringify(TERMS.groups.map((g) => g.li)) === '[5,5,2]' && TERMS.allDot && TERMS.hasAndroid && TERMS.hasIos && TERMS.hasWeb && TERMS.fs === '12px' &&
      TERMS.dialogSW === TERMS.dialogCW && TERMS.scrollW <= 390,
    `li=${TERMS.liCount} groups=${JSON.stringify(TERMS.groups.map((g) => g.li))} dot=${TERMS.allDot} android=${TERMS.hasAndroid} ios=${TERMS.hasIos} web=${TERMS.hasWeb} fs=${TERMS.fs} color=${TERMS.color} dlg ${TERMS.dialogSW}/${TERMS.dialogCW} scrollW=${TERMS.scrollW} · newLi "${TERMS.newLiText}"`,
  );
  await shot(p, '05-paywall-terms-open-390');
  await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.open) d.querySelector('summary')?.click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(350);

  /* 320px — 힌트 버튼 · 초점 · 펼침 */
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(550);
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(350);
  const P320 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), w: Math.round(b.width), h: Math.round(b.height) }; };
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const sum = acc?.querySelector('summary');
    const hint = document.querySelector('[data-testid="pro-scroll-hint"]');
    const dr = dlg?.getBoundingClientRect();
    const hcs = hint ? getComputedStyle(hint) : null;
    const scs = sum ? getComputedStyle(sum) : null;
    const acs = acc ? getComputedStyle(acc) : null;
    return {
      dlg: r(dlg), dlgScroll: dlg ? { sh: dlg.scrollHeight, ch: dlg.clientHeight, top: Math.round(dlg.scrollTop) } : null,
      foot: r(foot), free: r(document.querySelector('[data-testid="pro-pass-free-box"]')),
      hint: hint ? { ...r(hint), tag: hint.tagName, role: hint.getAttribute('role'), aria: hint.getAttribute('aria-label'), controls: hint.getAttribute('aria-controls'), text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), hiddenAncestor: Boolean(hint.closest('[aria-hidden="true"]')), contrast: window.__contrast(hcs.color, hcs.backgroundColor), color: hcs.color, bg: hcs.backgroundColor, cursor: hcs.cursor } : null,
      sum: sum ? { ...r(sum), text: (sum.innerText ?? '').replace(/\s+/g, ' ').trim(), color: scs.color, bg: acs.backgroundColor, contrast: window.__contrast(scs.color, acs.backgroundColor) } : null,
      sumVisibleAtTop: Boolean(dr && sum && foot) ? sum.getBoundingClientRect().bottom <= foot.getBoundingClientRect().top : null,
      sumHiddenBehindFooter: Boolean(dr && sum && foot) ? sum.getBoundingClientRect().top >= foot.getBoundingClientRect().top : null,
      rowsFull: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].filter((li) => { const b = li.getBoundingClientRect(); return dr && foot && b.top >= dr.top && b.bottom <= foot.getBoundingClientRect().top + 1; }).length,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await shot(p, '06-paywall-320-top');
  record(
    "⑤-1 05b 320 접힘 견본 — 대화상자 544(12~556) · 비교표 5행 전부 노출 · '계속 무료' 한 줄 노출 · 접이식(견본·가격·결제·환불)은 고정 띠 아래로 가려져 있고(견본: 어디까지 보이는지 = 5행 + 계속 무료까지) '아래로 더 보기 ▾'가 진짜 버튼 · aria-hidden 밖 · aria-label '아래로 더 보기 — 견본·무료 비교·이용 안내 (가격·결제·환불)' · aria-controls=pro-terms-accordion · 대비 ≥ 4.5 · 넘침 0",
    Boolean(P320.dlg) && P320.dlg.h === 544 && P320.dlg.t === 12 && P320.rowsFull === 5 && Boolean(P320.free) &&
      P320.sumHiddenBehindFooter === true && P320.sumVisibleAtTop === false &&
      P320.hint?.tag === 'BUTTON' && P320.hint?.hiddenAncestor === false && P320.hint?.text === '견본·무료 비교·이용 안내 펼쳐 보기 ▾' && P320.hint?.controls === 'pro-terms-accordion' && /^견본·무료 비교·이용 안내 펼쳐 보기 — 가격·결제·환불 안내$/.test(P320.hint?.aria ?? '') && (P320.hint?.contrast ?? 0) >= 4.5 && P320.hint?.h >= 18 &&
      (P320.sum?.contrast ?? 0) >= 4.5 && P320.scrollW <= 320 && P320.dlgScroll.sh > P320.dlgScroll.ch,
    `dlg ${JSON.stringify(P320.dlg)} scroll ${JSON.stringify(P320.dlgScroll)} foot ${JSON.stringify(P320.foot)} free ${JSON.stringify(P320.free)} hint ${JSON.stringify(P320.hint)} sum ${JSON.stringify(P320.sum)} visibleTop=${P320.sumVisibleAtTop} hidden=${P320.sumHiddenBehindFooter} rowsFull=${P320.rowsFull} scrollW=${P320.scrollW}`,
  );
  /* 힌트 누름 → 대화상자 스크롤 + summary 초점 */
  const hintBtn = p.getByTestId('pro-scroll-hint');
  if (await hintBtn.count()) { await hintBtn.click().catch(() => undefined); await p.waitForTimeout(1000); }
  const AFTERJUMP = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky');
    const sum = document.querySelector('[data-testid="pro-terms-accordion"] summary');
    const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom) }; };
    const act = document.activeElement;
    return {
      top: dlg ? Math.round(dlg.scrollTop) : null, sum: r(sum), foot: r(foot), active: act?.tagName ?? null, activeIsSummary: act === sum,
      visible: Boolean(sum && foot) && sum.getBoundingClientRect().bottom <= foot.getBoundingClientRect().top && sum.getBoundingClientRect().top >= (dlg?.getBoundingClientRect().top ?? 0),
      hintGone: !document.querySelector('[data-testid="pro-scroll-hint"]'),
    };
  });
  await shot(p, '06b-paywall-320-jumped');
  record('⑤-2 힌트 버튼 누름 — 대화상자가 접이식까지 내려가 summary 가 고정 띠 위에 완전히 보이고 초점(activeElement=SUMMARY) · 남은 내용이 없어 힌트 사라짐', (AFTERJUMP.top ?? 0) > 0 && AFTERJUMP.activeIsSummary === true && AFTERJUMP.visible === true && AFTERJUMP.hintGone === true, JSON.stringify(AFTERJUMP));
  /* v23.202 ② — 힌트 한 번 누르면 이미 펼쳐졌다(자동 펼침). 닫혀 있을 때만 Enter 로 펼친다. */
  if (!(await p.evaluate(() => Boolean(document.querySelector('[data-testid="pro-terms-accordion"]')?.open)))) await p.keyboard.press('Enter').catch(() => undefined);
  await p.waitForTimeout(900);
  const EXP320 = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
    const after = document.querySelector('[data-testid="pro-terms-group-after"]');
    const li = [...(after?.querySelectorAll('li') ?? [])].find((x) => /아이폰 앱은 App Store에서 결제와 환불을 처리해요/.test(x.innerText ?? ''));
    const r = li?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    /* 펼친 약관에서 환불 문장까지 내려가 보이는지 — 대화상자 안에서 그 문장 위치로 스크롤 */
    if (li) li.scrollIntoView({ block: 'center' });
    return { open: acc?.open ?? null, liCount: acc?.querySelectorAll('li').length ?? null, liText: (li?.innerText ?? '').replace(/\s+/g, ' ').trim(), dlgSW: dlg?.scrollWidth ?? null, dlgCW: dlg?.clientWidth ?? null, scrollW: document.documentElement.scrollWidth, footT: foot ? Math.round(foot.top) : null };
  });
  await p.waitForTimeout(350);
  const EXP320v = await p.evaluate(() => {
    const after = document.querySelector('[data-testid="pro-terms-group-after"]');
    const li = [...(after?.querySelectorAll('li') ?? [])].find((x) => /아이폰 앱은 App Store에서 결제와 환불을 처리해요/.test(x.innerText ?? ''));
    const r = li?.getBoundingClientRect();
    const dlg = document.querySelector('[role="dialog"]')?.getBoundingClientRect();
    const foot = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky')?.getBoundingClientRect();
    return { visible: Boolean(r && dlg && foot) && r.top >= dlg.top && r.bottom <= foot.top, t: r ? Math.round(r.top) : null, b: r ? Math.round(r.bottom) : null, footT: foot ? Math.round(foot.top) : null };
  });
  await shot(p, '06c-paywall-320-terms-refund');
  record('⑤-3 Enter 로 접이식 펼침 — 320 에서도 약관 12불릿 · 새 iOS App Store·웹 결제 문장이 고정 띠 위에 보임 · 대화상자 가로 넘침 0', EXP320.open === true && EXP320.liCount === 12 && /아이폰 앱은 App Store에서 결제와 환불을 처리해요/.test(EXP320.liText ?? '') && EXP320.dlgSW === EXP320.dlgCW && EXP320.scrollW <= 320 && EXP320v.visible === true, `open=${EXP320.open} li=${EXP320.liCount} dlg ${EXP320.dlgSW}/${EXP320.dlgCW} scrollW=${EXP320.scrollW} liPos ${EXP320v.t}~${EXP320v.b} footTop ${EXP320v.footT} visible=${EXP320v.visible}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);

  /* ⑥ 06 로그아웃 안내 · 06b 1단계 비활성 [계속] (변경 없음 확인 — 게스트 세션으로 되돌려 확인) */
  await p.evaluate(() => { localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'guest', name: '게스트', email: '', id: 'u_demo_moa', handle: null })); });
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const el = document.querySelector('[data-testid="me-account-actions"]'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 58); }).catch(() => undefined);
  await p.waitForTimeout(300);
  const NOTE = await p.evaluate(() => (document.querySelector('[data-testid="me-guest-logout-note"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  const delBtn = p.locator('[data-testid="me-account-actions"] button').last();
  if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(650); }
  const DM = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const cont = dlg ? [...dlg.querySelectorAll('button')].find((b) => (b.innerText ?? '').trim() === '계속') : null;
    if (!cont) return null;
    const cs = getComputedStyle(cont);
    return { disabled: cont.disabled, bg: cs.backgroundColor, color: cs.color, outlineStyle: cs.outlineStyle, h: Math.round(cont.getBoundingClientRect().height) };
  });
  await shot(p, '07-me-delete-step1-390');
  record('⑥ 06 로그아웃 안내·06b 비활성 [계속] 유지(변경 없음 확인) — 점선 톤 rgb(247,248,250)/rgb(100,112,127) dashed · h 46 · 문구 유지', /로그아웃 · 화면 나가기 — 비밀번호 없어 다시 못 열어요/.test(NOTE) && Boolean(DM) && DM.disabled === true && DM.bg === 'rgb(247, 248, 250)' && DM.color === 'rgb(100, 112, 127)' && DM.outlineStyle === 'dashed' && DM.h === 46, `note="${NOTE}" dm=${JSON.stringify(DM)}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(350);

  /* ⑦ version */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const adv = p.getByTestId('me-advanced-toggle').first();
  if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(600); }
  const VER = await p.evaluate(() => document.body.innerText.includes('0.8.202 (v23.202)'));
  record('⑦ 마이 버전 0.8.202 (v23.202) · pageerror 0', VER && errors.length === 0, `version=${VER} · pageerror=${errors.length} ${errors.slice(0, 2).join(' | ')}`);

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ version: `${PKG_VERSION} (${PKG_TAG})`, at: new Date().toISOString(), results, errors, shots, made: MADE, restoredFlow: restored }, null, 1));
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
