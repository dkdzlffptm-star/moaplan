/**
 * v23.148 화면 검증 (데모, 390×844 · 360×800) — 디자인·UI 개편 16탄(무료·웹).
 *   ① 지도 카드 하단 추정 문구 3중 반복 통합 — 접힘: '이동시간은 추정' 헤더 칩 0 · '지도 안내' 토글 + '지도 · OSM' 한 줄 ·
 *      도크 '구간 탭 시 길찾기' + '외부 지도 길찾기'(36px) · 구간 칩 '4km/h 추정' 배지 0(거리·도보 시간만 · title/aria 근거 유지) ·
 *      펼침: map-note-estimate 한 줄('도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요') 12px · 배지 4개 · 근거 탭 동작 유지
 *   ② 상세 화면 상단 여백 다이어트 — 헤더 101→99 · Day 탭 줄 −4 · 요약 카드 50→46 · 안내 줄 바닥 269→257(390)/285→273(360) ·
 *      Day 탭 44px 터치 높이 유지 · 넘침 0
 *   ③ 홈 카드 상단 배지 — 공유받음 + 투표·일행이 몰린 카드에서 협업 상태가 글자 중간에서 쪼개지지 않고 한 줄(nowrap)로 다음 줄에 내려온다
 *      (390·360 · overflow 0 · 일반 카드는 지금처럼 한 줄) · 홈 시드 카드 2종은 종전처럼 한 줄
 *   ④ 버전 0.8.148 (v23.148) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23148
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23148');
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

try {
  /* ① 지도 카드 하단 추정 문구 3중 반복 통합 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (route) => route.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (route) => route.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1500); }
    for (let i = 0; i < 14; i += 1) {
      if (await p.getByTestId('route-map-seg').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(250);
    }
    const readClosed = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), fs: parseFloat(cs.fontSize), t: Math.round(r.top), b: Math.round(r.bottom) };
      };
      const segs = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
      return {
        open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null,
        estChip: one('map-fallback-estimate'), block: one('map-fallback-block'), toggle: one('map-meta-toggle'), source: one('map-source-badge'),
        dock: one('map-directions-dock'), detail: one('map-note-detail'), ext: one('map-external-directions'),
        segCount: segs.length,
        segs: segs.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height),
            title: el.getAttribute('title') ?? '', aria: el.getAttribute('aria-label') ?? '',
            dashed: Boolean(el.querySelector('span.border-dashed')), icon: Boolean(el.querySelector('svg')),
          };
        }),
        dockText4km: /4km\/h 추정/.test((document.querySelector('[data-testid="map-directions-dock"]')?.innerText ?? '')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      /* 접힌 기본 상태로 */
      if ((await p.getByTestId('map-meta-toggle').first().getAttribute('aria-expanded')) === 'true') {
        await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
        await p.waitForTimeout(400);
      }
      await p.evaluate(() => document.querySelector('[data-testid="map-directions-dock"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(450);
      const c = await readClosed();
      await shot(p, `01-map-footer-clean-${w}`);
      record(
        `①-${w} 지도 카드 접힘 — 헤더에 '이동시간은 추정' 칩 0 · '지도 안내' 토글 + '지도 · OSM' 한 줄(block ≤ 32) · 도크 '구간 탭 시 길찾기'(4km 문구 0) + '외부 지도 길찾기' 36px · 구간 칩 '4km/h 추정' 점선 배지 0(점선 0 · 거리·도보 시간 · title/aria 4km 근거 유지) · 넘침 0`,
        c.open === 'false' && c.estChip === null && Boolean(c.toggle && c.source && c.block) && (c.block?.h ?? 999) <= 32 &&
          (c.detail?.text ?? '') === '구간 탭 시 길찾기' && c.dockText4km === false && (c.ext?.h ?? 0) >= 36 && (c.dock?.h ?? 0) <= 66 &&
          c.segCount >= 1 && c.segs.every((s) => !/4km\/h/.test(s.text) && s.dashed === false && /(?:도보|차로|대중교통|장거리|바로)/.test(s.text) && /실제 이동시간 아님/.test(s.title) && /도보 시속 4km 기준/.test(s.title) && /추정/.test(s.aria) && s.icon && s.h >= 32) &&
          (c.scrollW ?? 999) <= w,
        c ? `estChip=${c.estChip ? '있음' : '없음'} · toggle "${c.toggle?.text}" · source "${c.source?.text}" · block h=${c.block?.h} · detail "${c.detail?.text}" · dock h=${c.dock?.h} 4km=${c.dockText4km} · ext h=${c.ext?.h} · segs ${c.segCount} [${c.segs.map((s) => `${s.w}px"${s.text.slice(0, 26)}"`).join(' | ')}] · scrollW=${c.scrollW}` : '지도 카드 없음',
      );
      /* 펼침 — 추정 근거가 '지도 안내' 안 한 줄(map-note-estimate) + 배지 4개 */
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await p.waitForTimeout(400);
      const o = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color };
        };
        return {
          open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null,
          body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
          badges: document.querySelectorAll('[data-testid="map-badges"] button').length,
          def: one('map-note-default-line'), est: one('map-note-estimate'), detail: one('map-note-detail'),
          segCount: document.querySelectorAll('[data-testid="route-map-seg"]').length,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      await shot(p, `02-map-guide-open-${w}`);
      record(
        `①-${w} 지도 카드 펼침 — '지도 안내' 안 map-note-estimate '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요' 12px ink-soft · 기본 줄 유지 · 배지 4개 · 도크 힌트 유지 · 넘침 0`,
        o.open === 'true' && o.body === true && o.badges === 4 && (o.def?.text ?? '') === '번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀' &&
          (o.est?.text ?? '') === '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요' && o.est?.fs === 12 && /rgb\(78, 89, 104\)/.test(o.est?.color ?? '') &&
          (o.detail?.text ?? '') === '구간 탭 시 길찾기' && o.segCount >= 1 && (o.scrollW ?? 999) <= w,
        o ? `open=${o.open} badges=${o.badges} · est "${o.est?.text}" ${o.est?.fs}px ${o.est?.color} h=${o.est?.h} · def "${o.def?.text?.slice(0, 20)}…" · detail "${o.detail?.text}" · segs=${o.segCount} · scrollW=${o.scrollW}` : '펼침 없음',
      );
      /* '이동시간 · 추정' 배지 탭 → 근거 상자(추정 근거는 여전히 배지 탭으로도 읽힌다) */
      await p.getByTestId('map-badge-eta').first().click().catch(() => undefined);
      await p.waitForTimeout(400);
      const bd = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="map-badge-detail"]');
        return el ? { badge: el.getAttribute('data-badge'), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), est: Boolean(document.querySelector('[data-testid="map-note-estimate"]')) } : null;
      });
      record(
        `①-${w} '이동시간 · 추정' 배지 근거 — 배지 탭 시 근거 상자 '직선거리와 도보 시속 4km로 어림한 값이에요' · 그동안 map-note-estimate 는 잠시 숨김(중복 0)`,
        Boolean(bd) && bd.badge === 'eta' && /직선거리와 도보 시속 4km로 어림한 값이에요/.test(bd.text) && bd.est === false,
        bd ? `badge=${bd.badge} · "${bd.text.slice(0, 60)}" · estLine=${bd.est ? '있음' : '없음'}` : '근거 상자 없음',
      );
      /* 닫기 → 접힘 복귀 */
      await p.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(350);
    }
    await ctx.close();
  }

  /* ② 상세 화면 상단 여백 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    for (const [w, h, headerMax, noteBottomMax] of [[390, 844, 101, 231], [360, 800, 101, 231]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const d = await p.evaluate(() => {
        const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
        const tab = document.querySelector('[data-testid="plan-tab-all"]');
        return {
          header: box('header'), dayTab: box('[data-testid="plan-tab-all"]'), dayTabH: tab ? Math.round(tab.getBoundingClientRect().height) : null,
          summary: box('[data-testid="timeline-summary"]'), note: box('[data-testid="timeline-data-note"]'),
          toggle: box('[data-testid="timeline-data-note-toggle"]'),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      await shot(p, `03-detail-top-density-${w}`);
      record(
        `②-${w} 상세 상단 여백 — 헤더 101 유지 · Day 탭 줄 −4(탭 자체 44px 유지) · 요약 카드 46 · v23.150 ① 접이식 ⓘ 로 카드 밖 안내 줄 0 · 요약 바닥 230(≤${noteBottomMax} · 전 257) · 넘침 0`,
        (d.header?.h ?? 999) <= headerMax && d.dayTabH === 44 && (d.summary?.h ?? 999) <= 46 && d.note === null && (d.summary?.b ?? 9999) <= noteBottomMax && Boolean(d.toggle) && (d.scrollW ?? 999) <= w,
        d ? `header h=${d.header?.h} · dayTab b=${d.dayTab?.b} h=${d.dayTabH} · summary ${d.summary?.t}~${d.summary?.b} h=${d.summary?.h} · note ${d.note ? '있음' : '0'} · toggle ${d.toggle ? d.toggle.w + '×' + d.toggle.h : '없음'} · scrollW=${d.scrollW}` : '상세 상단 없음',
      );
    }
    await ctx.close();
  }

  /* ③ 홈 카드 상단 배지 — 공유받음 + 투표·일행이 몰려도 협업 상태가 한 줄로 통째로 내려온다 */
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
      if (base && !st.plans.find((x) => x.id === 'plan_stress_v23148')) {
        const clone = JSON.parse(JSON.stringify(base));
        clone.id = 'plan_stress_v23148';
        clone.title = '공유받은 오사카 3박 4일 여행 계획';
        clone.kind = 'travel';
        clone.owner_id = 'u_other_owner_v23148';
        clone.is_public_template = false;
        clone.polls = [{ id: 'poll_v23148', closed: false, options: [] }];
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
      const H = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
        const read = (card) => {
          const row = card.querySelector('h3')?.parentElement?.querySelector(':scope > div');
          const poll = card.querySelector('[data-testid="plan-card-poll-zero"]') ?? card.querySelector('[data-testid="plan-card-poll-badge"]');
          const people = card.querySelector('[data-testid="plan-card-people-zero"]') ?? card.querySelector('[data-testid="plan-card-people-badge"]');
          const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) }; };
          return {
            title: (card.querySelector('h3')?.innerText ?? '').trim().slice(0, 26), cardH: Math.round(card.getBoundingClientRect().height),
            rowOverflow: row ? row.scrollWidth - row.clientWidth : null, row: R(row), poll: R(poll), people: R(people),
            shared: R(card.querySelector('[data-testid="plan-shared-badge"]')),
            sameRow: poll && people ? Math.abs(R(poll).t - R(people).t) <= 2 : null,
            pollW: poll ? Math.round(poll.getBoundingClientRect().width) : null,
          };
        };
        return { cards: cards.map(read), scrollW: document.documentElement.scrollWidth };
      });
      const stress = H.cards.find((c) => /공유받은/.test(c.title));
      const normal = H.cards.filter((c) => !/공유받은/.test(c.title));
      await shot(p, `04-home-badges-${w}`);
      record(
        `③-${w} 홈 카드 상단 배지 — 공유받음+투표·일행이 몰린 카드: 협업 상태 줄바꿈 없음(한 줄 · 높이 18)로 통째로 다음 줄 · D-day·카테고리·공유받음 은 한 줄 · 글자 쪼개짐 0 · 넘침 0 · 일반 카드(2장)는 종전처럼 한 줄`,
        Boolean(stress) && stress.sameRow === true && stress.poll?.h === 18 && stress.people?.h === 18 && (stress.poll?.w ?? 0) >= 40 && (stress.people?.w ?? 0) >= 40 && stress.rowOverflow === 0 && Boolean(stress.shared) && Math.abs((stress.shared?.t ?? 0) - (stress.poll?.t ?? 9)) > 10 &&
          normal.length >= 2 && normal.every((c) => c.sameRow === true && c.poll?.h === 18 && c.rowOverflow === 0) && (H.scrollW ?? 999) <= w,
        stress ? `stress: cardH=${stress.cardH} shared t=${stress.shared?.t} poll "${stress.poll?.w}×${stress.poll?.h}" t=${stress.poll?.t} people t=${stress.people?.t} sameRow=${stress.sameRow} overflow=${stress.rowOverflow} · normal: ${normal.map((c) => `h=${c.cardH} poll ${c.poll?.h} same=${c.sameRow}`).join(' / ')} · scrollW=${H.scrollW}` : '공유 카드 없음',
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
console.log(`\n==== v23.148 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
