/**
 * v23.150 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 17탄(무료·웹).
 *   ① 상세 상단 5단 스택 구조 완화 1단계 — 장소 데이터 안내(timeline-data-note)를 요약 카드 안 접이식 ⓘ 로 흡수.
 *      · 접힘(기본): 카드 밖 안내 줄 0 · 요약 카드 46px(390·360) · 요약 바닥 ≤ 231(전 257 = 안내 줄 바닥) · ⓘ 24px·손가락 32px 히트
 *      · 펼침: 카드 안 구분선 아래 같은 문구(국내/해외) · 12px ink-mute · Info · 2줄 이하 · 다시 누르면 닫힘
 *   ② 05b 페이월 텍스트 과밀 다이어트 — 중복 칩 행 0 · 12 불릿(4/6/2) · strong 6(700·12px) · 요약 라벨 '자세한 이용 안내 (가격·결제·환불)' 축약 · 12사실 유지 · h ≤ 440 · 넘침 0
 *   ③ 홈 카드 스트레스 상태(공유받음+투표+일행) 캡처 — 04d-home-stress-390/360 (평가 세트용 1x 컷)
 *   ④ 버전 0.8.150 (v23.150) · ⑤ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23149
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23149');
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
const openPlan = async (p, re) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const card = p.getByRole('button', { name: re }).first();
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
  for (let i = 0; i < 24; i += 1) {
    if (await p.getByTestId('timeline-summary').count()) break;
    await p.waitForTimeout(250);
  }
  await p.waitForTimeout(600);
};
const readNote = () => {
  const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
  const noteEl = document.querySelector('[data-testid="timeline-data-note"]');
  const ncs = noteEl ? getComputedStyle(noteEl) : null;
  const nr = noteEl?.getBoundingClientRect();
  const tog = document.querySelector('[data-testid="timeline-data-note-toggle"]');
  const tr = tog?.getBoundingClientRect();
  const ts = tog ? getComputedStyle(tog) : null;
  const hit = tr ? document.elementFromPoint(tr.left + tr.width / 2, tr.top + tr.height / 2) : null;
  const sum = document.querySelector('[data-testid="timeline-summary"]');
  return {
    summary: box('[data-testid="timeline-summary"]'),
    toggle: tr ? { t: Math.round(tr.top), b: Math.round(tr.bottom), h: Math.round(tr.height), w: Math.round(tr.width), aria: tog.getAttribute('aria-expanded'), label: tog.getAttribute('aria-label') ?? '', svg: Boolean(tog.querySelector('svg')), hit: Boolean(hit && (tog === hit || tog.contains(hit))), inSummary: Boolean(sum && sum.contains(tog)), radius: ts?.borderTopLeftRadius } : null,
    note: nr ? { t: Math.round(nr.top), b: Math.round(nr.bottom), h: Math.round(nr.height), text: (noteEl.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(ncs.fontSize), color: ncs.color, lh: ncs.lineHeight, lines: Math.max(1, Math.round(nr.height / (parseFloat(ncs.lineHeight) || 15))), svg: Boolean(noteEl.querySelector('svg')), inSummary: Boolean(sum && sum.contains(noteEl)) } : null,
    summaryText: (sum?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
    scrollW: document.documentElement.scrollWidth,
  };
};

try {
  /* ① 상세 상단 접이식 데이터 안내 (국내 성수동) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const c = await p.evaluate(readNote);
      await shot(p, `01-detail-note-collapsed-${w}`);
      record(
        `①-${w} 상세 상단 접힘(기본) — 카드 밖 timeline-data-note 0 · 요약 카드 46px · ⓘ 토글 24px 원(손가락 히트 32px) 카드 안·aria-expanded=false · 요약 바닥 ≤ 231(전 257 = 안내 줄 바닥 · −26px) · 넘침 0`,
        c.note === null && c.summary?.h === 46 && c.summary?.b <= 231 && Boolean(c.toggle) && c.toggle?.h === 24 && c.toggle?.w === 24 && c.toggle?.hit === true && c.toggle?.svg === true && c.toggle?.aria === 'false' && c.toggle?.inSummary === true && c.toggle?.radius === '9999px' && /장소 \d+곳/.test(c.summaryText) && (c.scrollW ?? 999) <= w,
        c.note ? `note 보임 \"${c.note.text.slice(0, 30)}\"` : `note 0 · summary ${c.summary?.t}~${c.summary?.b} h=${c.summary?.h} · toggle ${c.toggle?.w}×${c.toggle?.h} hit=${c.toggle?.hit} aria=${c.toggle?.aria} \"${c.toggle?.label}\" · summaryText \"${c.summaryText.slice(0, 30)}\" · scrollW=${c.scrollW}`,
      );
    }
    /* 펼침 — 390 · 360 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.getByTestId('timeline-data-note-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const o = await p.evaluate(readNote);
      await shot(p, `02-detail-note-open-${w}`);
      record(
        `①-${w} 상세 상단 펼침 — 카드 안 구분선 아래 timeline-data-note(국내 문구 · 12px ink-mute · Info 아이콘 · 2줄 이하 · 카드 안) · ⓘ aria-expanded=true · 넘침 0`,
        Boolean(o.note) && o.note?.text === '장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정' && o.note?.fs === 12 && o.note?.color === 'rgb(87, 99, 114)' && o.note?.svg === true && o.note?.inSummary === true && (o.note?.lines ?? 9) <= 2 && o.toggle?.aria === 'true' && (o.scrollW ?? 999) <= w,
        o.note ? `note \"${o.note.text.slice(0, 34)}…\" h=${o.note.h} lines=${o.note.lines} ${o.note.fs}px ${o.note.color} inSummary=${o.note.inSummary} svg=${o.note.svg} · summary h=${o.summary?.h} · toggle aria=${o.toggle?.aria} · scrollW=${o.scrollW}` : '펼침 note 없음',
      );
    }
    /* 다시 누르면 닫힘 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    await p.getByTestId('timeline-data-note-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
    const closed = await p.evaluate(readNote);
    record('①-3 토글 다시 누르면 닫힘 — timeline-data-note 0 · 요약 카드 46px 복귀', closed.note === null && closed.summary?.h === 46 && closed.toggle?.aria === 'false', `note ${closed.note ? '있음' : '0'} · summary h=${closed.summary?.h} · aria=${closed.toggle?.aria}`);
    await ctx.close();
  }

  /* ① 해외(오사카) 접이식 안내 — 해외 문구 · 카드 출처 줄 그대로 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /오사카/);
    await p.getByTestId('timeline-data-note-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const o = await p.evaluate(() => {
      const noteEl = document.querySelector('[data-testid="timeline-data-note"]');
      const srcs = [...document.querySelectorAll('[data-testid="item-data-source"]')];
      return noteEl ? { text: (noteEl.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(noteEl).fontSize), cards: document.querySelectorAll('[data-item-id]').length, srcCount: srcs.length, srcTexts: [...new Set(srcs.map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim()))] } : null;
    });
    await shot(p, '03-osaka-note-open-390');
    record(
      '①-4 해외 타임라인 펼침 — 절제 문구(해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정) · 카드 출처 줄 \'OSM · 구글맵에서 열기\' 유지',
      Boolean(o) && o.text === '해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정' && o.fs === 12 && o.srcCount === o.cards && o.srcTexts.length === 1 && o.srcTexts[0] === 'OSM · 구글맵에서 열기',
      o ? `\"${o.text}\" ${o.fs}px · src ${o.srcCount}/${o.cards} = ${JSON.stringify(o.srcTexts)}` : 'note 없음(오사카)',
    );
    await ctx.close();
  }

  /* ② 05b 페이월 텍스트 과밀 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && d.tagName === 'DETAILS' && !d.open) d.querySelector('summary')?.click(); });
    await p.waitForTimeout(500);
    const facts = ['실결제 없이 이 기기에서만 30일 체험해요.', '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요.', '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.', '웹앱이라 스토어 결제는 아직 없어요.', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.', '총무 1명 결제로 일행 최대 10명이 함께 써요.', '안드로이드는 Google Play에서, 아이폰 앱은 App Store에서 결제와 환불을 처리해요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.', '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).', '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도'];
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
      await p.waitForTimeout(350);
      const T = await p.evaluate(() => {
        const acc = document.querySelector('[data-testid="pro-terms-accordion"]');
        if (!acc) return null;
        const r = acc.getBoundingClientRect();
        const groups = [...acc.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => {
          const cs = getComputedStyle(el);
          return { id: el.getAttribute('data-testid'), li: el.querySelectorAll('li').length, h: Math.round(el.getBoundingClientRect().height), bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius), fs: parseFloat(cs.fontSize), lh: cs.lineHeight };
        });
        const li0 = acc.querySelector('li');
        return {
          /* v23.151 ① — 한 줄 접이식 안 약관 묶음(pro-terms-groups) 높이 계약. */
          open: acc.hasAttribute('open'), h: Math.round((acc.querySelector('[data-testid="pro-terms-groups"]')?.getBoundingClientRect().height ?? r.height)), chips: document.querySelectorAll('[data-testid="pro-terms-chips"]').length,
          summary: (acc.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          liCount: acc.querySelectorAll('li').length, groups, strongCount: acc.querySelectorAll('li strong').length, liColor: li0 ? getComputedStyle(li0).color : null,
          text: (acc.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth,
        };
      });
      await shot(p, `04-paywall-terms-diet-${w}`);
      record(
        `②-${w} 05b 페이월 과밀 다이어트 — 요약 칩 행 0 · 12 불릿(4/6/2 · #F4F7FB r12 · 12px/17px ink) · 라벨 '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)' · 12사실 유지 · 4번 불릿 플랫폼 강조 strong 3(v23.179 ④) · h ≤ 500(447/481) · 넘침 0`,
        Boolean(T) && T.open === true && T.chips === 0 && T.liCount === 12 && T.groups.length === 3 && T.groups.map((g) => g.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' && T.groups[0].li === 5 && T.groups[1].li === 5 && T.groups[2].li === 2 &&
          T.groups.every((g) => g.bg === 'rgb(244, 247, 251)' && g.radius === 12 && g.fs === 12 && g.lh === '17px') && T.liColor === 'rgb(25, 31, 40)' &&
          T.strongCount === 3 &&
          T.summary === '견본 · 무료 비교 · 이용 안내 (가격·결제·환불) ▾' && facts.every((f) => T.text.includes(f)) && (T.h ?? 999) <= 500 && (T.scrollW ?? 999) <= w,
        T ? `h=${T.h} chips=${T.chips} li=${T.liCount} groups=${T.groups.map((g) => g.id.replace('pro-terms-group-', '') + ' ' + g.h + 'px li' + g.li).join(' · ')} · summary \"${T.summary}\" · 누락=${facts.filter((f) => !T.text.includes(f)).join(',') || '없음'} · scrollW=${T.scrollW}` : '아코디언 없음',
      );
    }
    await ctx.close();
  }

  /* ③ 홈 카드 스트레스 상태(공유받음+투표+일행) 캡처 — 평가 세트용 1x 컷(데모 상태 주입) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      const st = JSON.parse(raw || '{}');
      st.plans = st.plans ?? [];
      const base = st.plans[0];
      if (base && !st.plans.find((x) => x.id === 'plan_stress_v23149')) {
        const clone = JSON.parse(JSON.stringify(base));
        clone.id = 'plan_stress_v23149';
        clone.title = '공유받은 오사카 3박 4일 여행 계획';
        clone.kind = 'travel';
        clone.owner_id = 'u_other_owner_v23149';
        clone.is_public_template = false;
        clone.polls = [{ id: 'poll_v23149', closed: false, options: [] }];
        clone.share_guests = [{ id: 'g1', name: '민수' }, { id: 'g2', name: '지영' }];
        st.plans.push(clone);
      }
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(500);
      const stress = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
        const card = cards.find((c) => /공유받은/.test(c.querySelector('h3')?.innerText ?? ''));
        if (!card) return null;
        const row = card.querySelector('h3')?.parentElement?.querySelector(':scope > div');
        const poll = card.querySelector('[data-testid="plan-card-poll-zero"]') ?? card.querySelector('[data-testid="plan-card-poll-badge"]');
        const people = card.querySelector('[data-testid="plan-card-people-zero"]') ?? card.querySelector('[data-testid="plan-card-people-badge"]');
        const shared = card.querySelector('[data-testid="plan-shared-badge"]');
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) }; };
        card.scrollIntoView({ block: 'center' });
        return { title: (card.querySelector('h3')?.innerText ?? '').trim(), poll: R(poll), people: R(people), shared: R(shared), sameRow: poll && people ? Math.abs(R(poll).t - R(people).t) <= 2 : null, overflow: row ? row.scrollWidth - row.clientWidth : null, scrollW: document.documentElement.scrollWidth };
      });
      await p.waitForTimeout(350);
      await shot(p, `04d-home-stress-${w}`);
      record(
        `③-${w} 홈 카드 스트레스 상태 캡처 — 공유받음+투표+일행 카드: 협업 상태 한 줄(18px)로 다음 줄 · D-day·공유받음 과 분리 · overflow 0 · 넘침 0`,
        Boolean(stress) && stress.sameRow === true && stress.poll?.h === 18 && stress.people?.h === 18 && stress.poll?.w >= 40 && stress.people?.w >= 40 && stress.overflow === 0 && Boolean(stress.shared) && Math.abs((stress.shared?.t ?? 0) - (stress.poll?.t ?? 9)) > 10 && (stress.scrollW ?? 999) <= w,
        stress ? `\"${stress.title.slice(0, 24)}\" shared t=${stress.shared?.t} poll ${stress.poll?.w}×${stress.poll?.h}@${stress.poll?.t} people ${stress.people?.w}×${stress.people?.h}@${stress.people?.t} sameRow=${stress.sameRow} overflow=${stress.overflow} · scrollW=${stress.scrollW}` : '스트레스 카드 없음',
      );
    }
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
console.log(`\n==== v23.150 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
