/**
 * v23.110 화면 검증 (데모, 390×844 · 360×800) — v23.101 화면 회귀 + v23.110 신규 6항목
 *   ① 홈 예시 일정 정렬 — 첫 방문(예시만): 히어로(성수동 예시) → AI 코스 → 예시 묶음 2장 펼침(토글 '예시 일정 접기')
 *      · 내 일정을 만들면 **내 일정이 최고 히어로**(ex-own-hero · 예시 배지 0 · 성수동 아님)이고
 *      예시(히어로 포함)는 모두 AI 코스 아래 접힘('예시 일정 3개 더 보기' · 예시 카드 0) · 펼치면 3장 복귀
 *   ② 공유 시트 게스트 이전 안내 — 노란 상자 하나(share-guest-transfer) 안에 share-store-note 한 문장
 *      '이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원' · 중복 자동 저장 줄 0
 *      · '백업·복원 안내'(32px) → GuestSaveSheet · 390/360
 *   ③ 카톡 요약 미리보기 잘림 해소 — summary-preview max-height none · overflow non-scroll · scrollHeight ≤ clientHeight
 *      · paddingBottom ≥ 12px · 복사 버튼이 미리보기 아래 6px 이상 · 390/360
 *   ④ 03c 지도 메타 아코디언 펼침 높이 절감 — 접힘 대비 펼침 증가 ≤ 92px · 펼침 전체 ≤ 196px · 배지 4개 한 줄
 *   ⑤ 외부 API(날씨) 실패 상태 UI — Open-Meteo 429 → checklist-weather-fallback + checklist-weather-retry(≥32px) → 다시 시도 회복
 *   ⑥ 05c 견본 리포트 하단 안내 — 12px ink-soft(rgb(78,89,104)) · 문구 유지 · 390/360
 *   ⑦ 08 복원 미리보기 — 복원될 일정 목록 한 줄 하나씩(li 수 = 최대 3 · 각 li top 이 다름 · '·' 나열 0 · '+ N건') · 390/360
 *   ⑩ v23.101 ① 첫 일정 저장 순간 백업 안내 토스트 '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요'(상단 알약)(브라우저당 1회)
 *   ⑪ v23.101 ② 날씨 폴백 연속성 — 2시간 전 성공 캐시 → '2시간 전 기준 · 맑음 18°'(ChecklistTab·TravelBar) + 재시도 실패/성공 피드백
 *   ⑫ v23.101 ③ 05-guest-save-sheet 정보 층위 단순화 — 13px 한 문장 요약 · '자세히 보기' · 다음 할 일이 녹색 카드 안 · 390/360
 *   ⑬ v23.101 ④ 이동 추정치 의미 — 구간 배지 '4km/h 추정'(12px) · title '실제 이동시간 아님' · RouteMap 구간 배지 · 390/360
 *   ⑭ v23.101 ⑤ 05-paywall-boundary 베타 결제 고지 한 상자 유지 회귀
 *   ⑮ v23.110 ① 날씨 재시도 실패 토스트 상단 배치 — 하단 CTA('해외여행 기본팩 7개 한 번에 담기') 가림 0 · 인라인 안내 유지 · 390/360
 *   ⑯ v23.110 ①-b 03c 지도 메타 펼침 자동 스크롤 — 구간 칩 목록이 하단 탭바 위로 · 390
 *   ⑰ v23.110 ② 05-guest-save-sheet 상자 중첩 축소 — 녹색 카드 안 다음 할 일·경로 배경/테두리 상자 0 · 문구·12px/13px 유지 · 390/360
 *   ⑱ v23.110 ③ 로그인 직후 복원 안내 한 줄(me-login-restore-hint) — 데모 전환 시나리오 · 390
 *   ⑲ v23.110 ④ 페이월 무료 → 팀 패스 범례·색 분리 — pro-unlock-legend · 문구 계약 유지 · 카드 ≤ CTA 위 · 390/360
 *   ⑳ v23.110 ④-b 05h 상단 고지 압축 — 랜드마크 후속 안내 중 요약 카드 숨김(첫 장소 카드가 첫 화면 안) · 닫으면 복귀 · 390
 *   ⑧ 버전 0.8.126 (v23.126) · ⑨ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23103
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23103');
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
const createEmptyPlan = async (p) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1300);
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3400);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(200);
    }
  }
};
const readHome = (p) => p.evaluate(() => {
  const box = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right) };
  };
  const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
  const heroEl = document.querySelector('[data-testid="home-hero"]');
  const g = document.querySelector('[data-testid="home-example-group"]');
  const b = document.querySelector('[data-testid="home-example-toggle"]');
  return {
    hero: box(heroEl),
    heroText: (heroEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
    heroExample: Boolean(heroEl?.querySelector('[data-testid="plan-example-badge"]')),
    ai: box(document.querySelector('[data-testid="home-quick-ai"]')),
    firstCard: box(cards[0]),
    cardCount: cards.length,
    exampleCards: cards.filter((c) => c.querySelector('[data-testid="plan-example-badge"]')).length,
    ownCards: cards.filter((c) => !c.querySelector('[data-testid="plan-example-badge"]')).length,
    group: g ? { open: g.getAttribute('data-open'), top: Math.round(g.getBoundingClientRect().top), h: Math.round(g.getBoundingClientRect().height) } : null,
    toggle: b ? { text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), expanded: b.getAttribute('aria-expanded'), h: Math.round(b.getBoundingClientRect().height) } : null,
    list: Boolean(document.querySelector('[data-testid="home-example-list"]')),
    scrollW: document.documentElement.scrollWidth,
  };
});

try {
  /* ① 홈 예시 일정 정렬 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1600);
    const home = await readHome(p);
    record(
      "①-1 390px — 홈(예시만 있는 첫 방문): 예시 히어로 → AI 코스 → 예시 묶음(펼침 2장 + 토글 '예시 일정 접기' · aria-expanded=true) · AI 코스가 예시 카드보다 위 · 넘침 0",
      Boolean(home.hero && home.ai && home.group && home.toggle) && home.heroExample === true && home.cardCount === 2 && home.group?.open === '1' && /^예시 일정 접기$/.test(home.toggle?.text ?? '') && home.toggle?.expanded === 'true' && home.ai.top > home.hero.top && home.ai.top < (home.firstCard?.top ?? 0) && home.group.top > home.ai.top && (home.toggle?.h ?? 0) >= 36 && home.scrollW <= 390,
      `hero "${home.heroText.slice(0, 30)}" example=${home.heroExample} ${home.hero?.top}~${home.hero?.bottom} · ai ${home.ai?.top} · 예시 첫 카드 ${home.firstCard?.top} · group open=${home.group?.open} top=${home.group?.top} · toggle "${home.toggle?.text}" h=${home.toggle?.h} · cards=${home.cardCount} · scrollW=${home.scrollW}`,
    );
    await shot(p, '01-home-examples-open-390');
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const folded = await readHome(p);
    record(
      "①-2 예시 일정 접기 — plan-card 0 · 목록 숨김 · 토글 '예시 일정 2개 더 보기'(aria-expanded=false) · 히어로 유지",
      folded.group?.open === '0' && folded.cardCount === 0 && folded.list === false && /^예시 일정 2개 더 보기$/.test(folded.toggle?.text ?? '') && folded.toggle?.expanded === 'false' && Boolean(folded.hero),
      `open=${folded.group?.open} cards=${folded.cardCount} list=${folded.list} toggle="${folded.toggle?.text}" expanded=${folded.toggle?.expanded} hero=${Boolean(folded.hero)}`,
    );
    await shot(p, '02-home-examples-folded-390');
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const reopened = await readHome(p);
    record("①-3 다시 펼치기 — 예시 카드 2장 복귀 · 토글 '예시 일정 접기'", reopened.group?.open === '1' && reopened.cardCount === 2 && /^예시 일정 접기$/.test(reopened.toggle?.text ?? ''), `open=${reopened.group?.open} cards=${reopened.cardCount} toggle="${reopened.toggle?.text}"`);

    /* 내 일정이 생기면 내 일정이 히어로 · 예시(히어로 포함)는 모두 AI 코스 아래 접힘 */
    await createEmptyPlan(p);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    const afterOwn = await readHome(p);
    record(
      "①-4 내 일정을 만든 뒤 홈 — 내 일정이 최상단 히어로(ex-own-hero: 예시 배지 0 · 성수동 아님 · 오사카) · 예시는 기본 접힘(data-open=0 · '예시 일정 3개 더 보기' · 예시 카드 0 · AI 코스 아래) · 넘침 0",
      Boolean(afterOwn.hero && afterOwn.ai && afterOwn.group && afterOwn.toggle) && afterOwn.heroExample === false && !/성수동/.test(afterOwn.heroText) && /오사카/.test(afterOwn.heroText) && afterOwn.hero.top < afterOwn.ai.top && afterOwn.group?.open === '0' && afterOwn.list === false && /^예시 일정 3개 더 보기$/.test(afterOwn.toggle?.text ?? '') && afterOwn.toggle?.expanded === 'false' && afterOwn.exampleCards === 0 && afterOwn.group.top > afterOwn.ai.top && afterOwn.scrollW <= 390,
      `hero "${afterOwn.heroText.slice(0, 36)}" example=${afterOwn.heroExample} ${afterOwn.hero?.top}~${afterOwn.hero?.bottom} · ai ${afterOwn.ai?.top} · group open=${afterOwn.group?.open} top=${afterOwn.group?.top} · toggle "${afterOwn.toggle?.text}" · exampleCards=${afterOwn.exampleCards} · ownCards=${afterOwn.ownCards} · scrollW=${afterOwn.scrollW}`,
    );
    await shot(p, '03-home-own-plan-examples-folded-390');
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const afterExpand = await readHome(p);
    record('①-5 예시 묶음 펼치기 — 예시 3장(성수동 포함)이 내 일정·AI 코스 아래에 복귀 · 히어로는 여전히 내 일정', afterExpand.group?.open === '1' && afterExpand.exampleCards === 3 && afterExpand.heroExample === false, `open=${afterExpand.group?.open} exampleCards=${afterExpand.exampleCards} heroExample=${afterExpand.heroExample}`);
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const home360 = await p.evaluate(() => document.documentElement.scrollWidth);
    record('①-6 360px — 홈 가로 넘침 0', home360 <= 360, `scrollW=${home360}`);
    await ctx.close();
  }

  /* ② 공유 시트 게스트 안내 통합 + ③ 카톡 요약 미리보기 잘림 해소 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.getByTestId('plan-share').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    const readShare = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor };
      };
      const transfer = document.querySelector('[data-testid="share-guest-transfer"]');
      const note = document.querySelector('[data-testid="share-store-note"]');
      const pre = document.querySelector('[data-testid="summary-preview"]');
      const toggle = document.querySelector('[data-testid="summary-toggle"]');
      const copy = document.querySelector('[data-testid="summary-copy"]');
      const pr = pre?.getBoundingClientRect();
      const tr = toggle?.getBoundingClientRect();
      const cr = copy?.getBoundingClientRect();
      const pcs = pre ? getComputedStyle(pre) : null;
      const dlg = document.querySelector('[role="dialog"]');
      return {
        transfer: one('share-guest-transfer'),
        reopen: one('share-store-reopen'),
        note: one('share-store-note'),
        noteCount: document.querySelectorAll('[data-testid="share-store-note"]').length,
        noteInside: Boolean(transfer && note && transfer.contains(note)),
        oldLine: /일정은 자동 저장돼요 · 기기를 바꾸려면/.test((dlg?.innerText ?? '').replace(/\s+/g, ' ')),
        summary: pre ? { h: Math.round(pr.height), top: Math.round(pr.top), bottom: Math.round(pr.bottom), clientH: pre.clientHeight, scrollH: pre.scrollHeight, overflow: pcs.overflowY, maxH: pcs.maxHeight, pb: parseFloat(pcs.paddingBottom), fs: parseFloat(pcs.fontSize), expanded: pre.getAttribute('data-expanded'), text: (pre.innerText ?? ''), textLen: (pre.innerText ?? '').length } : null,
        toggle: toggle ? { text: (toggle.innerText ?? '').replace(/\s+/g, ' ').trim(), expanded: toggle.getAttribute('aria-expanded'), h: Math.round(tr.height), top: Math.round(tr.top), bottom: Math.round(tr.bottom) } : null,
        copy: copy ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom), h: Math.round(cr.height) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const share = await readShare();
    record(
      "②-1 390px — 공유 시트 게스트 안내 통합: 노란 상자 하나(share-guest-transfer) 안에 share-store-note 한 문장 '이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원' + 32px '백업·복원 안내' · 중복 자동 저장 줄 0",
      Boolean(share.transfer && share.reopen && share.note) && share.noteInside === true && share.noteCount === 1 && /^이 기기에만 자동 저장돼요 · 공유 전에 1 백업 파일 저장 → 2 로그인 → 3 복원$/.test(share.note?.text ?? '') && share.reopen?.text === '백업·복원 안내' && (share.reopen?.h ?? 0) >= 32 && share.oldLine === false && share.note?.fs === 12 && share.note?.color === 'rgb(122, 90, 18)' && share.scrollW <= 390,
      share.transfer ? `transfer "${share.transfer.text}" · note "${share.note?.text}" inside=${share.noteInside} count=${share.noteCount} fs=${share.note?.fs} ${share.note?.color} · reopen ${share.reopen?.h}px · oldLine=${share.oldLine} · scrollW=${share.scrollW}` : '공유 게스트 안내 없음',
    );
    await shot(p, '09-share-guest-transfer-390');
    await p.evaluate(() => document.querySelector('[data-testid="summary-panel"]')?.scrollIntoView({ block: 'start' })).catch(() => undefined);
    await p.waitForTimeout(500);
    const share2 = await readShare();
    record(
      "③-1 390px — 카톡 요약 미리보기 잘림 해소(접힘): 앞 110자까지만 보이고 '…'으로 끝남 · 숨은 줄 0(overflow hidden 클립 아님) · '요약 전체 보기' 토글(32px · aria-expanded=false) · paddingBottom ≥ 12px · 복사 버튼이 토글 아래 ≥ 1px · 화면 안 · 넘침 0",
      Boolean(share2.summary && share2.toggle && share2.copy) && share2.summary?.expanded === '0' && /…$/.test((share2.summary?.text ?? '').trim()) && (share2.summary?.textLen ?? 999) <= 115 && share2.summary?.overflow !== 'hidden' && (share2.summary?.scrollH ?? 9999) <= (share2.summary?.clientH ?? 0) + 1 && (share2.summary?.pb ?? 0) >= 12 && (share2.summary?.h ?? 999) <= 200 && share2.toggle?.text === '요약 전체 보기' && share2.toggle?.expanded === 'false' && (share2.toggle?.h ?? 0) >= 32 && (share2.copy?.top ?? 0) >= (share2.toggle?.bottom ?? share2.summary?.bottom ?? 0) + 1 && (share2.copy?.bottom ?? 9999) <= 844 && share2.scrollW <= 390,
      share2.summary ? `pre h=${share2.summary.h} textLen=${share2.summary.textLen} endsWithEllipsis=${/…$/.test((share2.summary?.text ?? '').trim())} overflow=${share2.summary.overflow} scrollH/clientH=${share2.summary.scrollH}/${share2.summary.clientH} pb=${share2.summary.pb} expanded=${share2.summary.expanded} · toggle "${share2.toggle?.text}" h=${share2.toggle?.h} expanded=${share2.toggle?.expanded} · pre ${share2.summary.top}~${share2.summary.bottom} · toggle ${share2.toggle?.top}~${share2.toggle?.bottom} · copy ${share2.copy?.top}~${share2.copy?.bottom} · scrollW=${share2.scrollW}` : '미리보기 없음',
    );
    await shot(p, '10-share-summary-390');
    await p.getByTestId('summary-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const expanded = await readShare();
    record(
      "③-1b '요약 전체 보기' 펼침 — data-expanded=1 · 전체 요약 표시(textLen > 110 · '…' 끝 아님) · scrollHeight ≤ clientHeight(숨은 줄 0) · paddingBottom ≥ 12px · 토글 '요약 접기' · 복사 버튼이 미리보기 아래 ≥ 5px",
      Boolean(expanded.summary && expanded.toggle && expanded.copy) && expanded.summary?.expanded === '1' && (expanded.summary?.textLen ?? 0) > 110 && !/…$/.test((expanded.summary?.text ?? '').trim()) && (expanded.summary?.h ?? 0) > 300 && (expanded.summary?.scrollH ?? 9999) <= (expanded.summary?.clientH ?? 0) + 1 && (expanded.summary?.pb ?? 0) >= 12 && expanded.toggle?.text === '요약 접기' && expanded.toggle?.expanded === 'true' && (expanded.copy?.top ?? 0) >= (expanded.summary?.bottom ?? 0) + 5,
      expanded.summary ? `pre h=${expanded.summary.h} textLen=${expanded.summary.textLen} scrollH/clientH=${expanded.summary.scrollH}/${expanded.summary.clientH} pb=${expanded.summary.pb} expanded=${expanded.summary.expanded} · toggle "${expanded.toggle?.text}" · pre ${expanded.summary.top}~${expanded.summary.bottom} · copy ${expanded.copy?.top}` : '펼침 없음',
    );
    await p.getByTestId('summary-toggle').click().catch(() => undefined);
    await p.waitForTimeout(350);
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const share360 = await readShare();
    const share360ok = share360.transfer && share360.noteInside && share360.noteCount === 1 && share360.oldLine === false && share360.summary?.expanded === '0' && /…$/.test((share360.summary?.text ?? '').trim()) && (share360.summary?.textLen ?? 999) <= 115 && share360.toggle?.text === '요약 전체 보기' && (share360.copy?.top ?? 0) >= (share360.toggle?.bottom ?? 0) + 1 && share360.scrollW <= 360;
    record('②-2·③-2 360px — 통합 안내·미리보기 7줄 말줄임·토글·복사 버튼 유지 · 가로 넘침 0', Boolean(share360ok), share360.summary ? `transferOk=${Boolean(share360.transfer)} noteInside=${share360.noteInside} count=${share360.noteCount} oldLine=${share360.oldLine} pre textLen=${share360.summary.textLen} h=${share360.summary.h} toggleTop=${share360.toggle?.top} copyTop=${share360.copy?.top} scrollW=${share360.scrollW}` : '없음');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-testid="share-guest-transfer"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    await p.getByTestId('share-store-reopen').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const sheet = await p.evaluate(() => {
      const s = document.querySelector('[data-testid="guest-save-sheet"]');
      return s ? { has: true, nudge: s.getAttribute('data-nudge') ?? '', heading: (s.querySelector('h2')?.innerText ?? '').replace(/\s+/g, ' ').trim() } : { has: false };
    });
    record("②-3 공유 시트 '백업·복원 안내' 탭 → 저장·백업 안내 시트(GuestSaveSheet) 열림", sheet.has === true, sheet.has ? `data-nudge="${sheet.nudge}" heading="${sheet.heading}"` : '열리지 않음');
    await ctx.close();
  }

  /* ④ 03c 지도 메타 아코디언 펼침 높이 절감 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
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
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-testid="map-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(900);
    const readNoteH = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-note"]');
      const body = document.querySelector('[data-testid="map-meta-body"]');
      return {
        noteH: el ? Math.round(el.getBoundingClientRect().height) : null,
        body: Boolean(body),
        bodyH: body ? Math.round(body.getBoundingClientRect().height) : null,
        badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const closed = await readNoteH();
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const open = await readNoteH();
    const delta = (open.noteH ?? 0) - (closed.noteH ?? 0);
    record(
      '④ 390px — 03c 지도 메타 아코디언 펼침 높이 절감: 펼침 증가 ≤ 92px · 펼침 전체 ≤ 196px · 배지 4개 한 줄 · 넘침 0',
      Boolean(closed.body === false && open.body === true && open.noteH && closed.noteH) && delta > 20 && delta <= 92 && (open.noteH ?? 999) <= 196 && open.badges?.length === 4 && open.badges.every((t) => Math.abs(t - open.badges[0]) <= 8) && open.scrollW <= 390,
      `note ${closed.noteH} → ${open.noteH}px (증가 ${delta}px) · body ${open.bodyH}px · badges=${open.badges?.length} · scrollW=${open.scrollW}`,
    );
    await shot(p, '06-map-meta-compact-390');
    await ctx.close();
  }

  /* ⑤ 날씨 API 실패 폴백 + 다시 시도 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    let weatherMode = 'fail';
    const days = Array.from({ length: 16 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const mockWeather = {
      current: { temperature_2m: 18.4, weather_code: 2 },
      daily: {
        time: days,
        weather_code: days.map(() => 2),
        temperature_2m_max: days.map(() => 21),
        temperature_2m_min: days.map(() => 12),
        precipitation_probability_max: days.map(() => 10),
      },
    };
    await p.route('**/api.open-meteo.com/**', async (route) => {
      if (weatherMode === 'fail') {
        await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockWeather) });
      }
    });
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    const fb = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="checklist-weather-fallback"]');
      const btn = document.querySelector('[data-testid="checklist-weather-retry"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const br = btn?.getBoundingClientRect();
      return {
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        h: Math.round(r.height),
        retry: btn ? { text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(br.height), w: Math.round(br.width) } : null,
        card: Boolean(document.querySelector('[data-testid="checklist-weather"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      "⑤-1 390px — Open-Meteo 429 실패: 폴백 줄 '날씨 연결이 안 돼요' + '다시 시도' 버튼(≥32px) · 추정 날씨 카드 0 · 넘침 0",
      Boolean(fb) && /^🌤\s*날씨 연결이 안 돼요\s*다시 시도$/.test(fb?.text ?? '') && fb?.retry?.text === '다시 시도' && (fb?.retry?.h ?? 0) >= 32 && fb?.card === false && fb?.scrollW <= 390,
      fb ? `"${fb.text}" h=${fb.h} · retry "${fb.retry?.text}" ${fb.retry?.w}×${fb.retry?.h} · card=${fb.card} · scrollW=${fb.scrollW}` : '폴백 줄 없음',
    );
    await shot(p, '07-weather-fallback-390');
    weatherMode = 'ok';
    await p.getByTestId('checklist-weather-retry').click().catch(() => undefined);
    let liveCard = null;
    for (let i = 0; i < 12; i += 1) {
      await p.waitForTimeout(400);
      liveCard = await p.evaluate(() => {
        const c = document.querySelector('[data-testid="checklist-weather"]');
        const basis = document.querySelector('[data-testid="checklist-weather-basis"]');
        return {
          card: Boolean(c),
          title: (c?.querySelector('p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          basis: (basis?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          fallback: Boolean(document.querySelector('[data-testid="checklist-weather-fallback"]')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (liveCard.card) break;
    }
    record(
      "⑤-2 '다시 시도' → 정상 응답이면 기존 날씨 맞춤 준비물 카드 복귀 · 폴백 줄 사라짐",
      Boolean(liveCard?.card) && /날씨 맞춤 준비물/.test(liveCard?.title ?? '') && /예보 기준|현재 날씨 기준/.test(liveCard?.basis ?? '') && liveCard?.fallback === false && (liveCard?.scrollW ?? 999) <= 390,
      liveCard ? `card=${liveCard.card} title="${liveCard.title}" basis="${liveCard.basis}" fallback=${liveCard.fallback}` : '카드 복귀 안 함',
    );
    await shot(p, '08-weather-recovered-390');
    await ctx.close();
  }

  /* ⑥ 05c 견본 리포트 하단 안내 12px */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    /* v23.150 ① — 견본 버튼은 접이식 '무료 비교 · 베타 조건 · 견본 보기'(pro-terms-accordion) 안으로 접혔다. 열고 누른다. */
    await p.evaluate(() => { const d = document.querySelector('[data-testid="pro-terms-accordion"]'); if (d && !d.open) d.querySelector('summary')?.click(); }).catch(() => undefined);
    await p.waitForTimeout(350);
    await p.evaluate(() => { try { document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' }); } catch { /* ignore */ } });
    await p.waitForTimeout(350);
    await p.getByTestId('pro-sample-report').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const readFooter = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="sample-preview-footer"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, h: Math.round(r.height), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    const footer = await readFooter();
    record(
      '⑥-1 390px — 05c 견본 리포트 하단 안내 12px ink-soft(rgb(78,89,104)) · 문구 유지 · 넘침 0',
      Boolean(footer) && footer?.fs === 12 && /rgb\(78, 89, 104\)/.test(footer?.color ?? '') && footer?.text === '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.' && (footer?.right ?? 999) <= 390 && footer?.scrollW <= 390,
      footer ? `"${footer.text}" fs=${footer.fs} ${footer.color} h=${footer.h} right=${footer.right} · scrollW=${footer.scrollW}` : '견본 하단 안내 없음',
    );
    await shot(p, '05-sample-report-footer-390');
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const footer360 = await readFooter();
    record('⑥-2 360px — 견본 하단 안내 12px 유지 · 가로 넘침 0', Boolean(footer360) && footer360?.fs === 12 && (footer360?.right ?? 999) <= 360 && (footer360?.scrollW ?? 999) <= 360, footer360 ? `fs=${footer360.fs} right=${footer360.right} scrollW=${footer360.scrollW}` : '없음');
    await ctx.close();
  }

  /* ⑦ 08 복원 미리보기 — 목록 한 줄 하나씩 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await createEmptyPlan(p);
    await p.waitForTimeout(500);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 15000 }).catch(() => null),
      p.getByTestId('me-backup-export').click().catch(() => undefined),
    ]);
    let backupFile = null;
    if (dl) {
      backupFile = path.join(OUT, 'demo-backup.json');
      await dl.saveAs(backupFile).catch(() => undefined);
    }
    const backupJson = backupFile && existsSync(backupFile) ? JSON.parse(readFileSync(backupFile, 'utf8')) : null;
    const backupTitles = (backupJson?.data?.plans ?? []).map((b) => String(b?.plan?.title ?? '').trim());
    const shownTitles = backupTitles.slice(0, 3).map((t) => t || '이름 없는 일정');
    const fileInput = p.locator('[data-testid="me-backup-card"] input[type="file"]');
    if (backupFile && (await fileInput.count())) {
      await fileInput.setInputFiles(backupFile).catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    const readPreview = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="restore-preview"]');
      if (!el) return null;
      const list = document.querySelector('[data-testid="restore-preview-titles-list"]');
      const items = list ? [...list.querySelectorAll(':scope > li')].map((li) => {
        const r = li.getBoundingClientRect();
        const cs = getComputedStyle(li);
        return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(getComputedStyle(li).fontSize), color: cs.color, hasMore: li.getAttribute('data-testid') === 'restore-preview-titles-more' };
      }) : [];
      const r = el.getBoundingClientRect();
      const lr = list?.getBoundingClientRect();
      return {
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        label: (document.querySelector('[data-testid="restore-preview-titles-label"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        tag: list?.tagName ?? null,
        items,
        listText: (list?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        listFs: list ? parseFloat(getComputedStyle(list).fontSize) : null,
        listColor: list ? getComputedStyle(list).color : null,
        listScroll: list ? { sw: list.scrollWidth, cw: list.clientWidth } : null,
        titlesBox: (() => { const x = document.querySelector('[data-testid="restore-preview-titles"]'); return x ? { sw: x.scrollWidth, cw: x.clientWidth } : null; })(),
        h: Math.round(r.height),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      const pv = await readPreview();
      const titleItems = (pv?.items ?? []).filter((i) => !i.hasMore);
      const moreItem = (pv?.items ?? []).find((i) => i.hasMore);
      const onePerLine = titleItems.length >= 1 && titleItems.every((it, idx) => idx === 0 || it.top >= titleItems[idx - 1].bottom + 1);
      const expectedMore = backupTitles.length > 3 ? `+ ${backupTitles.length - 3}건` : null;
      const okPv = Boolean(pv) && backupTitles.length > 0 && pv?.tag === 'UL' && pv?.label === '복원될 일정' && titleItems.length === Math.min(3, backupTitles.length) && titleItems.every((it, idx) => it.text === shownTitles[idx]) && onePerLine && !/ · /.test(pv?.listText ?? '') && (expectedMore === null ? !moreItem : Boolean(moreItem && moreItem.text === expectedMore)) && pv?.listFs === 12.5 && /rgb\(25, 31, 40\)/.test(pv?.listColor ?? '') && (pv?.listScroll?.sw ?? 999) <= (pv?.listScroll?.cw ?? 0) + 1 && (pv?.titlesBox?.sw ?? 999) <= (pv?.titlesBox?.cw ?? 0) + 1 && (pv?.scrollW ?? 999) <= w;
      record(
        w === 390
          ? "⑦ 390px — 08 복원 미리보기: '복원될 일정' 목록 ul > li 한 줄에 하나씩(불릿 · top 이 각기 다름) · 가운뎃점 나열 0 · '+ N건' 줄 · 12.5px text-ink · 잘림 0"
          : '⑦-b 360px — 복원 일정 목록 한 줄씩 유지 · 가로 넘침 0',
        okPv,
        pv ? `tag=${pv.tag} label "${pv.label}" items=[${pv.items.map((i) => `${i.text}@${i.top}${i.hasMore ? '(more)' : ''}`).join(', ')}] onePerLine=${onePerLine} listFs=${pv.listFs} ${pv.listColor} scroll=${pv.listScroll?.sw}/${pv.listScroll?.cw} h=${pv.h} scrollW=${pv.scrollW}` : '미리보기 없음',
      );
      if (w === 390) await shot(p, '04-restore-preview-390');
    }
    await ctx.close();
  }


  /* ⑩ v23.101 ① 첫 일정 저장 순간 백업 안내 한 줄 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1400);
    const beforeKey = await p.evaluate(() => localStorage.getItem('moaplan.firstPlanNudge.v1'));
    const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
    if (await startNew.count()) await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(900);
    const nudge = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="toast"]');
      return { text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(), key: localStorage.getItem('moaplan.firstPlanNudge.v1'), hash: location.hash };
    });
    record(
      "⑩-1 390px — 게스트 첫 일정 저장 순간: 토스트 '백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요'(상단 알약) · 브라우저당 1회 키 기록 · 일정 화면 이동 · 넘침 0",
      beforeKey === null && /백업 파일 저장은 마이에서 · 새 기기에서는 백업 파일로 복원해요/.test(nudge.text) && nudge.key === 'done' && /#\/plan\//.test(nudge.hash) && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390,
      `before=${beforeKey} toast="${nudge.text.slice(0, 70)}" key=${nudge.key} hash=${nudge.hash}`,
    );
    await shot(p, '11-first-plan-nudge-390');
    await ctx.close();
  }

  /* ⑪ v23.101 ② 날씨 폴백 연속성 — 마지막 성공 값·갱신 시각 + 재시도 결과 피드백 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.addInitScript(() => {
      try {
        const at = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        const entry = (loc) => ({ location: loc, current: { temp: 18, text: '맑음', emoji: '☀️', location: loc, source: 'live' }, days: [], source: 'live', fetchedAt: at });
        localStorage.setItem('moaplan:weather:v1', JSON.stringify({ '성수동': entry('서울'), '서울': entry('서울'), '오사카': entry('오사카') }));
      } catch { /* ignore */ }
    });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    let weatherMode = 'fail';
    const days = Array.from({ length: 16 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    const mockWeather = {
      current: { temperature_2m: 18.4, weather_code: 2 },
      daily: { time: days, weather_code: days.map(() => 2), temperature_2m_max: days.map(() => 21), temperature_2m_min: days.map(() => 12), precipitation_probability_max: days.map(() => 10) },
    };
    await p.route('**/api.open-meteo.com/**', async (route) => {
      if (weatherMode === 'fail') await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
      else await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockWeather) });
    });
    await enterGuest(p);
    await p.waitForTimeout(1800);
    /* 여행 모드 일정(오사카 예시 카드)을 열어야 TravelBar(현지 시각·날씨·환율)가 보인다. */
    const osakaCard = p.locator('[data-testid="plan-card"]').filter({ hasText: /오사카/ }).first();
    if (await osakaCard.count()) await osakaCard.click().catch(() => undefined);
    else await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2600);
    const travelbar = await p.evaluate(() => {
      const chip = document.querySelector('[data-testid="travelbar-weather-stale-chip"]');
      const stale = document.querySelector('[data-testid="travelbar-weather-stale"]');
      if (!chip || !stale) return null;
      const r = stale.getBoundingClientRect();
      return { chipText: (chip.innerText ?? '').replace(/\s+/g, ' ').trim(), staleText: (stale.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(stale).fontSize), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑪-1 390px — TravelBar 실패 폴백: 마지막 성공 값 '☀️ 18° 맑음' + '2시간 전 기준' 칩(12px) · 비어 보이지 않음 · 넘침 0",
      Boolean(travelbar) && /18°/.test(travelbar?.chipText ?? '') && /맑음/.test(travelbar?.chipText ?? '') && travelbar?.staleText === '2시간 전 기준' && travelbar?.fs === 12 && (travelbar?.right ?? 999) <= 390 && (travelbar?.scrollW ?? 999) <= 390,
      travelbar ? `chip "${travelbar.chipText}" · stale "${travelbar.staleText}" fs=${travelbar.fs} right=${travelbar.right} scrollW=${travelbar.scrollW}` : 'stale 칩 없음',
    );
    /* 360px — TravelBar 지난 값 칩이 넘치지 않는지 */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const travelbar360 = await p.evaluate(() => {
      const chip = document.querySelector('[data-testid="travelbar-weather-stale-chip"]');
      if (!chip) return null;
      const r = chip.getBoundingClientRect();
      return { right: Math.round(r.right), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑪-1b 360px — TravelBar 지난 값 칩(18° 맑음 + 2시간 전 기준) 잘림·넘침 0",
      Boolean(travelbar360) && (travelbar360?.right ?? 999) <= 360 && (travelbar360?.scrollW ?? 999) <= 360,
      travelbar360 ? `right=${travelbar360.right} h=${travelbar360.h} scrollW=${travelbar360.scrollW}` : '칩 없음',
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    const fb = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="checklist-weather-fallback"]');
      const stale = document.querySelector('[data-testid="checklist-weather-stale"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), stale: (stale?.innerText ?? '').replace(/\s+/g, ' ').trim(), staleFs: stale ? parseFloat(getComputedStyle(stale).fontSize) : null, h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑪-2 390px — ChecklistTab 폴백에 마지막 성공 값 줄: '☀️ 2시간 전 기준 · 맑음 18° · 마지막 성공 값'(12px) + '날씨 연결이 안 돼요' + '다시 시도' · 넘침 0",
      Boolean(fb) && /날씨 연결이 안 돼요/.test(fb?.text ?? '') && /2시간 전 기준 · 맑음 18°/.test(fb?.stale ?? '') && /마지막 성공 값/.test(fb?.stale ?? '') && fb?.staleFs === 12 && (fb?.scrollW ?? 999) <= 390,
      fb ? `fallback "${fb.text.slice(0, 80)}" · stale "${fb.stale}" fs=${fb.staleFs} h=${fb.h} scrollW=${fb.scrollW}` : '폴백 없음',
    );
    await shot(p, '12-weather-stale-fallback-390');

    /* 재시도도 실패 → 폴백 아래 결과 줄 + 오류 토스트 */
    await p.getByTestId('checklist-weather-retry').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const retryFail = await p.evaluate(() => {
      const res = document.querySelector('[data-testid="checklist-weather-retry-result"]');
      const toast = document.querySelector('[data-testid="toast"]');
      return {
        result: (res?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        resultFs: res ? parseFloat(getComputedStyle(res).fontSize) : null,
        toast: (toast?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        fallback: Boolean(document.querySelector('[data-testid="checklist-weather-fallback"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      "⑪-3 390px — '다시 시도'도 실패: 폴백 아래 '다시 시도했지만 아직 불러오지 못했어요…'(12px) + 오류 토스트 피드백 · 넘침 0",
      /잠시 뒤 다시 시도해 주세요/.test(retryFail.result ?? '') && retryFail.resultFs === 12 && /^다시 시도했지만 아직 못 불러왔어요$/.test(retryFail.toast ?? '') && retryFail.fallback === true && (retryFail.scrollW ?? 999) <= 390,
      `result "${retryFail.result}" fs=${retryFail.resultFs} · toast "${retryFail.toast.slice(0, 70)}" · fallback=${retryFail.fallback}`,
    );
    await shot(p, '13-weather-retry-failed-390');

    /* 재시도 성공 → 카드 복귀 + 성공 토스트 */
    weatherMode = 'ok';
    await p.getByTestId('checklist-weather-retry').click().catch(() => undefined);
    let recovered = null;
    for (let i = 0; i < 12; i += 1) {
      await p.waitForTimeout(300);
      recovered = await p.evaluate(() => ({
        card: Boolean(document.querySelector('[data-testid="checklist-weather"]')),
        fallback: Boolean(document.querySelector('[data-testid="checklist-weather-fallback"]')),
        stale: Boolean(document.querySelector('[data-testid="checklist-weather-stale"]')),
        tbStale: Boolean(document.querySelector('[data-testid="travelbar-weather-stale-chip"]')),
        tbDest: (document.querySelector('[data-testid="travelbar-destination"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        toast: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      }));
      if (recovered.fallback === false) break;
    }
    record(
      "⑪-4 '다시 시도' 성공: 폴백·지난 값 줄 0 · TravelBar 가 실시간 값(⛅ 18°)으로 복귀 · 성공 토스트 '날씨를 다시 불러왔어요.'",
      Boolean(recovered) && recovered?.fallback === false && recovered?.stale === false && recovered?.tbStale === false && /18°/.test(recovered?.tbDest ?? '') && /날씨를 다시 불러왔어요/.test(recovered?.toast ?? ''),
      recovered ? `card=${recovered.card} fallback=${recovered.fallback} stale=${recovered.stale} tbStale=${recovered.tbStale} tbDest="${recovered.tbDest}" toast="${recovered.toast.slice(0, 50)}"` : '복귀 없음',
    );
    await ctx.close();
  }

  /* ⑫ v23.101 ③ 05-guest-save-sheet 정보 층위 단순화 */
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
    const readSheet = () => p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const sum = document.querySelector('[data-testid="guest-save-summary"]');
      const more = document.querySelector('[data-testid="guest-sheet-more"]');
      const next = document.querySelector('[data-testid="guest-sheet-next-step"]');
      const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
      const safe = document.querySelector('[data-testid="guest-sheet-safe-card"]');
      const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
      const sumPs = [...(sum?.querySelectorAll('p') ?? [])];
      const r = dlg?.getBoundingClientRect();
      return {
        dlg: Boolean(dlg),
        sumCount: sumPs.length,
        sumText: (sum?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        sumFs: sumPs[0] ? parseFloat(getComputedStyle(sumPs[0]).fontSize) : null,
        moreText: (more?.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        moreOpen: more?.hasAttribute('open'),
        nextInsideSafe: Boolean(steps && safe && safe.contains(steps)),
        nextRole: steps?.getAttribute('role'),
        nextText: (next?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        nextGone: !next,
        stepsText: (steps?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        path: (path?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        pathFs: path ? parseFloat(getComputedStyle(path).fontSize) : null,
        h: r ? Math.round(r.height) : null,
        scrollH: dlg?.scrollHeight,
        clientH: dlg?.clientHeight,
        text: (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      const s = await readSheet();
      record(
        (w === 390 ? '⑫-1 390px' : '⑫-2 360px') + " — 게스트 시트 층위 단순화: 요약 13px 한 문장(1개 p · '임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요') · '자세히 보기' 짧은 토글(닫힘) · 다음 할 일이 녹색 카드 안(role=status) · 경로 12px 유지 · 스크롤 0 · h ≤ 743 · 넘침 0",
        Boolean(s.dlg) && s.sumCount === 1 && s.sumFs === 13 && /임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요/.test(s.sumText ?? '') && s.moreText === '자세히 보기' && s.moreOpen === false && s.nextGone === true && s.nextInsideSafe === true && s.nextRole === 'status' && /^1단계 1 백업 파일 저장/.test(s.stepsText ?? '') && /다운로드/.test(s.path ?? '') && s.pathFs === 12 && (s.scrollH ?? 9999) <= (s.clientH ?? 0) + 1 && (s.h ?? 9999) <= 743 && (s.scrollW ?? 999) <= w,
        s.dlg ? `h=${s.h} scroll=${s.scrollH}/${s.clientH} · sum p=${s.sumCount} fs=${s.sumFs} "${(s.sumText ?? '').slice(0, 44)}" · more "${s.moreText}" open=${s.moreOpen} · nextInSafe=${s.nextInsideSafe} role=${s.nextRole} "${s.nextText}" · path fs=${s.pathFs} · scrollW=${s.scrollW}` : '시트 없음',
      );
      if (w === 390) {
        await shot(p, '04-guest-sheet-simplified-390');
        await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
        await p.waitForTimeout(450);
        const opened = await readSheet();
        record(
          '⑫-3 390px — 자세히 보기 펼침: 어디에 저장되나요 / 이럴 때 사라져요 / 지금 해 두면 안전해요 · 브라우저 기록·사이트 데이터 사실 유지 · 스크롤 0 · 넘침 0',
          /어디에 저장되나요/.test(opened.text ?? '') && /이럴 때 사라져요/.test(opened.text ?? '') && /지금 해 두면 안전해요/.test(opened.text ?? '') && /브라우저 기록·사이트 데이터/.test(opened.text ?? '') && (opened.scrollH ?? 9999) <= (opened.clientH ?? 0) + 1 && (opened.scrollW ?? 999) <= 390,
          `open=${opened.moreOpen} h=${opened.h} scroll=${opened.scrollH}/${opened.clientH} textLen=${(opened.text ?? '').length}`,
        );
        await p.locator('[data-testid="guest-sheet-more"] summary').click().catch(() => undefined);
        await p.waitForTimeout(300);
      }
    }
    await ctx.close();
  }

  /* ⑬ v23.101 ④ 이동 추정치 의미 표시 강화 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('route-gap-estimate').count()) break;
      await p.evaluate(() => window.scrollBy(0, 300));
      await p.waitForTimeout(250);
    }
    const readGap = () => p.evaluate(() => {
      const est = document.querySelector('[data-testid="route-gap-estimate"]');
      const link = document.querySelector('[data-testid="route-go"]');
      const km = document.querySelector('[data-testid="route-gap-km"]');
      if (!est || !link || !km) return null;
      const r = est.getBoundingClientRect();
      const lr = link.getBoundingClientRect();
      return {
        estText: (est.innerText ?? '').replace(/\s+/g, ' ').trim(),
        estFs: parseFloat(getComputedStyle(est).fontSize),
        estH: Math.round(r.height),
        km: (km.innerText ?? '').replace(/\s+/g, ' ').trim(),
        title: link.getAttribute('title') ?? '',
        aria: link.getAttribute('aria-label') ?? '',
        linkH: Math.round(lr.height),
        linkRight: Math.round(lr.right),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      const gap = await readGap();
      record(
        (w === 390 ? '⑬-1 390px' : '⑬-2 360px') + " — 구간 이동 추정 표시: 배지 '4km/h 추정'(12px ink-brand · 9px 아님) · 거리 칩 '직선 약 … · 도심 도보 …' 유지 · title/aria 에 '실제 이동시간 아님' · 링크 32px+ · 잘림/넘침 0",
        Boolean(gap) && gap?.estText === '4km/h 추정' && gap?.estFs === 12 && /직선 약/.test(gap?.km ?? '') && /도심 도보 약/.test(gap?.km ?? '') && /실제 이동시간 아님/.test(gap?.title ?? '') && /추정/.test(gap?.aria ?? '') && (gap?.linkH ?? 0) >= 32 && (gap?.linkRight ?? 999) <= w && (gap?.scrollW ?? 999) <= w,
        gap ? `est "${gap.estText}" fs=${gap.estFs} h=${gap.estH} · km "${gap.km}" · title "${gap.title.slice(0, 60)}" · link h=${gap.linkH} right=${gap.linkRight} · scrollW=${gap.scrollW}` : '구간 표시 없음',
      );
      if (w === 390) { await p.getByTestId('route-gap-estimate').first().scrollIntoViewIfNeeded().catch(() => undefined); await p.waitForTimeout(400); await shot(p, '05-estimate-meaning-390'); }
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    const mapTab = p.getByTestId('plan-subtab-map');
    if (await mapTab.count()) { await mapTab.click().catch(() => undefined); await p.waitForTimeout(1400); }
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('route-map-seg').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(250);
    }
    const seg = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="route-map-seg"]');
      if (!el) return null;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), title: el.getAttribute('title') ?? '', scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑬-3 지도 카드 구간 목록 — '… 4km/h 추정' 배지 + title '실제 이동시간 아님' · 넘침 0",
      Boolean(seg) && !/4km\/h 추정/.test(seg?.text ?? '') && /도보|차로|대중교통|장거리|바로/.test(seg?.text ?? '') && /실제 이동시간 아님/.test(seg?.title ?? '') && /도보 시속 4km 기준/.test(seg?.title ?? '') && (seg?.scrollW ?? 999) <= 390,
      seg ? `"${seg?.text.slice(0, 70)}" · title "${seg?.title.slice(0, 50)}" · scrollW=${seg?.scrollW}` : '구간 목록 없음',
    );
    await ctx.close();
  }

  /* ⑭ v23.101 ⑤ 05-paywall-boundary 베타 결제 고지 회귀 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const note = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor };
      };
      return { row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      "⑭ 390px — 05-paywall-boundary 베타 결제 고지 유지: CTA 아래 한 상자(pro-cta-note-row #FFF9EC) 안에 칩 '실결제 없음' + '누르면 바로 켜져요'(12.5px bold #6B4A08 · 한 줄) · 출시 후 조건은 기준 줄 한 곳 · 넘침 0",
      Boolean(note.row && note.chip && note.note) && note.chip?.text === '실결제·자동 전환 없음' && note.note?.text .startsWith('누르면 바로 켜져요') && !/출시 후/.test(note.note?.text ?? '') && note.note?.fs === 12.5 && note.note?.weight === '700' && (note.note?.h ?? 99) <= 24 && /rgb\(107, 74, 8\)/.test(note.note?.color ?? '') && note.row?.bg === 'rgba(0, 0, 0, 0)' && (note.scrollW ?? 999) <= 390,
      note.note ? `row "${note.row?.text}" bg=${note.row?.bg} h=${note.row?.h} · chip "${note.chip?.text}" · note "${note.note?.text}" fs=${note.note?.fs} w=${note.note?.weight} ${note.note?.color} · scrollW=${note.scrollW}` : '페이월 고지 없음',
    );
    await shot(p, '06-paywall-boundary-390');
    await ctx.close();
  }


  /* ⑮ v23.110 ① — 날씨 재시도 실패 토스트 상단 배치: 하단 CTA('해외여행 기본팩 7개 한 번에 담기') 가림 0 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.route('**/api.open-meteo.com/**', async (route) => {
      await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
    });
    await enterGuest(p);
    await createEmptyPlan(p);
    await p.waitForTimeout(700);
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1600);
    let wave = null;
    for (let i = 0; i < 14; i += 1) {
      wave = await p.evaluate(() => {
        const fb = document.querySelector('[data-testid="checklist-weather-fallback"]');
        const pack = document.querySelector('[data-testid="checklist-empty-overseas-pack"]');
        return fb ? { fb: true, pack: Boolean(pack), text: (fb.innerText ?? '').replace(/\s+/g, ' ').trim() } : { fb: false, pack: Boolean(pack) };
      });
      if (wave.fb) break;
      await p.waitForTimeout(350);
    }
    const readRetry = () => p.evaluate(() => {
      const toast = document.querySelector('[data-testid="toast"]');
      const tr = toast?.getBoundingClientRect();
      const pack = document.querySelector('[data-testid="checklist-empty-overseas-pack"]');
      const pr = pack?.getBoundingClientRect();
      const inline = document.querySelector('[data-testid="checklist-weather-retry-result"]');
      const overlap = tr && pr ? !(tr.right <= pr.left || tr.left >= pr.right || tr.bottom <= pr.top || tr.top >= pr.bottom) : null;
      const span = toast?.querySelector('span.min-w-0');
      const hint = document.querySelector('[data-testid="live-hint"]');
      const hr = hint?.getBoundingClientRect();
      return {
        placement: toast?.getAttribute('data-placement') ?? null,
        toastText: (toast?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        spanText: (span?.innerText ?? '').trim(),
        spanScrollW: span?.scrollWidth ?? null, spanClientW: span?.clientWidth ?? null,
        trunc: span ? span.scrollWidth > span.clientWidth + 1 : null,
        toastTop: tr ? Math.round(tr.top) : null, toastBottom: tr ? Math.round(tr.bottom) : null, toastH: tr ? Math.round(tr.height) : null,
        pack: pr ? { top: Math.round(pr.top), bottom: Math.round(pr.bottom), h: Math.round(pr.height) } : null,
        overlap,
        hint: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), display: getComputedStyle(hint).display } : null,
        gap: hr && tr ? Math.round(hr.top) - Math.round(tr.bottom) : null,
        inline: (inline?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(350);
      await p.getByTestId('checklist-weather-retry').click().catch(() => undefined);
      await p.waitForTimeout(900);
      const r = await readRetry();
      record(
        (w === 390 ? '⑮-1 390px' : '⑮-2 360px') + " — 날씨 '다시 시도' 실패: 토스트가 상단 알약(placement=top) · 문구 한 줄 끝까지(말줄임 0: '다시 시도했지만 아직 못 불러왔어요') · 상단 토스트 동안 '위치 공유' 띠 숨김(v23.132 ①) 또는 보이면 간격 ≥ 16px · 폴백 아래 인라인 '다시 시도했지만 아직 불러오지 못했어요…' · '해외여행 기본팩 7개 한 번에 담기' CTA 와 겹침 0 · 넘침 0",
        wave?.fb === true && r.placement === 'top' && /^다시 시도했지만 아직 못 불러왔어요$/.test(r.spanText ?? '') && !/잠시 뒤/.test(r.toastText ?? '') && r.trunc === false && (r.toastH ?? 99) <= 40 && /잠시 뒤 다시 시도해 주세요/.test(r.inline) && Boolean(r.pack) && r.overlap === false && Boolean(r.hint) && ((r.hint?.display === 'none' || r.hint?.h === 0) || (r.gap ?? -1) >= 16) && (r.scrollW ?? 999) <= w,
        r.placement ? `toast ${r.placement} ${r.toastTop}~${r.toastBottom}(h=${r.toastH}) span ${r.spanScrollW}/${r.spanClientW} trunc=${r.trunc} "${r.spanText}" · hint ${r.hint?.top}~${r.hint?.bottom} gap=${r.gap} · pack ${r.pack?.top}~${r.pack?.bottom} overlap=${r.overlap} · inline "${r.inline.slice(0, 40)}" · scrollW=${r.scrollW}` : `폴백=${wave?.fb} pack=${wave?.pack} 토스트 없음`,
      );
      if (w === 390) await shot(p, '07-weather-retry-top-390');
    }
    await ctx.close();
  }

  /* ⑯ v23.110 ①-b — 03c 지도 메타 펼침 자동 스크롤: 구간 칩 목록이 하단 탭바 위로 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1500);
    await p.getByTestId('home-hero').first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('map-meta-toggle').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(250);
    }
    /* 펼침 직후 구간 목록이 탭바에 걸리도록, 미리 목록 아래 끝을 탭바 위 30px 에 맞춰 둔다. */
    await p.evaluate(() => {
      const segs = document.querySelector('[data-testid="route-map-segments"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
      if (!segs || !nav) return;
      window.scrollBy(0, segs.getBoundingClientRect().bottom - (nav.getBoundingClientRect().top - 30));
    });
    await p.waitForTimeout(400);
    const readSegs = () => p.evaluate(() => {
      const segs = document.querySelector('[data-testid="route-map-segments"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
      const sr = segs?.getBoundingClientRect();
      const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right) }; });
      return { body: Boolean(document.querySelector('[data-testid="map-meta-body"]')), segs: sr ? { top: Math.round(sr.top), bottom: Math.round(sr.bottom) } : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, chips, y: Math.round(window.scrollY), scrollW: document.documentElement.scrollWidth };
    });
    const pre = await readSegs();
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(700);
    const post = await readSegs();
    record(
      '⑯ 390px — 03c 지도 메타 펼침: 구간 칩 목록 아래 끝이 하단 탭바 위(가림 0) · 탭바에 걸릴 때만 펼침 직후 자동 스크롤',
      Boolean(pre.segs && pre.navTop != null && post.body && post.segs) && post.segs.bottom <= post.navTop && post.chips.length >= 1 && post.chips[0]?.right <= 390 && post.scrollW <= 390 && post.y >= pre.y /* v23.143 ① 가로 스크롤 한 줄: 첫 칩만 뷰포트 안 */ ,
      `pre segs ${pre.segs?.top}~${pre.segs?.bottom} nav ${pre.navTop} y=${pre.y} → post segs ${post.segs?.top}~${post.segs?.bottom} nav ${post.navTop} y=${post.y} · chips=${post.chips.length} · scrollW=${post.scrollW}`,
    );
    /* v23.110 보강 — 펼친 뒤 배지 근거를 열어도 마지막 구간 칩이 탭바 위에 남는다 */
    await p.getByTestId('map-badge-source').click().catch(() => undefined);
    await p.waitForTimeout(600);
    const afterDetail = await readSegs();
    record(
      '⑯-2 390px — 펼친 뒤 배지 근거 상자를 열어도 구간 칩 목록 아래 끝이 탭바 위 유지(자동 스크롤 한 번 더) · 넘침 0',
      Boolean(afterDetail.body && afterDetail.segs) && afterDetail.segs.bottom <= afterDetail.navTop && afterDetail.scrollW <= 390,
      `detail open: segs ${afterDetail.segs?.top}~${afterDetail.segs?.bottom} nav ${afterDetail.navTop} y=${afterDetail.y} · scrollW=${afterDetail.scrollW}`,
    );
    await shot(p, '08-map-meta-autoscroll-390');
    await ctx.close();
  }

  /* ⑰ v23.110 ② — 05-guest-save-sheet 남은 상자 중첩 축소(녹색 카드 안 다음 할 일·경로) */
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
      await p.waitForTimeout(400);
      const flat = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const next = document.querySelector('[data-testid="guest-sheet-steps"]');
        const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
        const safe = document.querySelector('[data-testid="guest-sheet-safe-card"]');
        if (!dlg || !next || !path || !safe) return null;
        const ncs = getComputedStyle(next); const pcs = getComputedStyle(path);
        const r = dlg.getBoundingClientRect();
        return {
          nextBg: ncs.backgroundColor, nextShadow: ncs.boxShadow, nextFs: parseFloat(ncs.fontSize), nextColor: ncs.color,
          pathBg: pcs.backgroundColor, pathShadow: pcs.boxShadow, pathFs: parseFloat(pcs.fontSize),
          nextText: (next.innerText ?? '').replace(/\s+/g, ' ').trim(), nextRole: next.getAttribute('role'),
          pathText: (path.innerText ?? '').replace(/\s+/g, ' ').trim(),
          safeBg: getComputedStyle(safe).backgroundColor, nextInSafe: safe.contains(next) && safe.contains(path),
          h: Math.round(r.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        (w === 390 ? '⑰-1 390px' : '⑰-2 360px') + " — 게스트 시트 녹색 카드 안 상자 중첩 축소: 다음 할 일·경로 모두 투명 배경 · 그림자 0 · 다음 할 일 13px/경로 12px · '1단계 — 백업 파일을 먼저 저장해 두세요' · role=status · 구분선 안전 섹션(배경 투명 · v23.143 ②) 안 · 스크롤 0 · h ≤ 743 · 넘침 0",
        Boolean(flat) && flat.nextBg === 'rgba(0, 0, 0, 0)' && flat.nextShadow === 'none' && flat.pathBg === 'rgba(0, 0, 0, 0)' && flat.pathShadow === 'none' && flat.nextFs === 12 && flat.pathFs === 12 && flat.nextRole === 'status' && /^1단계 1 백업 파일 저장/.test(flat.nextText) && /다운로드 › moaplan-backup-날짜\.json/.test(flat.pathText) && /마이 › '백업 파일에서 복원'/.test(flat.pathText) && flat.safeBg === 'rgba(0, 0, 0, 0)' && flat.nextInSafe === true && (flat.scrollH ?? 9999) <= (flat.clientH ?? 0) + 1 && (flat.h ?? 9999) <= 743 && (flat.scrollW ?? 999) <= w,
        flat ? `next bg=${flat.nextBg} shadow=${flat.nextShadow} fs=${flat.nextFs} · path bg=${flat.pathBg} fs=${flat.pathFs} · safe=${flat.safeBg} · h=${flat.h} scroll=${flat.scrollH}/${flat.clientH} · scrollW=${flat.scrollW}` : '시트 없음',
      );
      if (w === 390) await shot(p, '09-guest-sheet-flat-390');
    }
    await ctx.close();
  }

  /* ⑱ v23.110 ③ — 로그인 직후 복원 안내 한 줄(마이 · 데모 전환 시나리오) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
        localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
        localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 3600000).toISOString()); /* v23.110 ④: 체크리스트는 백업 기록이 있을 때만 */
        localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
        localStorage.removeItem('moaplan.restoreComplete.v1');
      } catch { /* ignore */ }
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1900);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1400); }
    await p.waitForTimeout(500);
    const readHint = () => p.evaluate(() => {
      /* v23.110 ② 구계약 갱신 — 중복 한 줄(me-login-restore-hint)은 3단계 체크리스트(me-login-restore-steps)로 흡수했다. */
      const el = document.querySelector('[data-testid="me-login-restore-steps"]');
      const dup = document.querySelector('[data-testid="me-login-restore-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const old = document.querySelector('[data-testid="me-guest-restore-hint"]');
      if (!el) return { hint: null, dup: Boolean(dup), inCard: false, oldHint: Boolean(old), scrollW: document.documentElement.scrollWidth };
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el.querySelector('li') ?? el);
      return { hint: { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, weight: cs.fontWeight, lis: el.querySelectorAll('li').length }, dup: Boolean(dup), inCard: Boolean(card && card.contains(el)), oldHint: Boolean(old), scrollW: document.documentElement.scrollWidth };
    });
    const on = await readHint();
    record(
      "⑱-1 390px — 게스트 → 로그인 직후 마이: 백업·복원 카드 안 3단계 체크리스트(중복 한 줄 0) '예전 게스트 일정이 있다면 마이 › '백업 파일에서 복원'으로 가져올 수 있어요' (12px brand-700 · 백업 파일 없어도 · 기존 me-guest-restore-hint 0) · 넘침 0",
      Boolean(on.hint) && on.hint?.lis === 3 && /백업 파일 저장/.test(on.hint?.text ?? '') && /로그인/.test(on.hint?.text ?? '') && /백업 파일에서 복원/.test(on.hint?.text ?? '') && on.hint?.fs === 12 && on.dup === false && on.inCard === true && on.oldHint === false && (on.scrollW ?? 999) <= 390,
      on.hint ? `"${on.hint.text.slice(0, 60)}" fs=${on.hint.fs} li=${on.hint.lis} dup=${on.dup} inCard=${on.inCard} old=${on.oldHint} scrollW=${on.scrollW}` : '체크리스트 없음',
    );
    if (on.hint) await shot(p, '10-me-login-restore-hint-390');
    /* 전환 기록을 지우면 안내도 사라진다 */
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.guestImport.v1'); localStorage.removeItem('moaplan.guestRestorePrompt.v1'); } catch { /* ignore */ } });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1200); }
    const off = await readHint();
    record(
      '⑱-2 390px — 복원 경로를 다녀와 전환 기록이 지워지면 마이 안내 한 줄도 사라진다',
      off.hint === null && (off.scrollW ?? 999) <= 390,
      `hint=${Boolean(off.hint)} scrollW=${off.scrollW}`,
    );
    await ctx.close();
  }

  /* ⑲ v23.110 ④ — 페이월 무료 vs 팀 패스 비교 명확화(범례·색 분리 · 문구 계약 유지 · 카드 ≤ CTA 위) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    const readLegend = () => p.evaluate(() => {
      const leg = document.querySelector('[data-testid="pro-unlock-legend"]');
      const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
      const glance = document.querySelector('[data-testid="pro-compare-glance"]');
      const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
      const lis = unlocks ? [...unlocks.querySelectorAll('li')] : [];
      const cells = lis.map((li) => {
        const spans = [...li.querySelectorAll('span')];
        const inner = spans.filter((s) => s.children.length === 0 && s.textContent && s.textContent.trim());
        const last = inner.slice(-2).map((s) => ({ t: (s.textContent ?? '').trim(), color: getComputedStyle(s).color, weight: getComputedStyle(s).fontWeight }));
        return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), last };
      });
      const lr = leg?.getBoundingClientRect();
      return {
        legend: leg ? { text: (leg.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(leg).fontSize), h: Math.round(lr.height) } : null,
        title: (unlocks?.querySelector('p')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        cells,
        glanceBottom: glance ? Math.round(glance.getBoundingClientRect().bottom) : null,
        ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const L = await readLegend();
      const c0 = L.cells[0]; const c1 = L.cells[1]; const c4 = L.cells[4];
      const okLegend = Boolean(L.legend && L.legend && c0 && c1 && c4) && /^무료 → 팀 패스$/.test(L.legend?.text ?? '') && L.legend?.fs === 12 && (L.legend?.h ?? 99) <= 16 && L.title === '패스에서 열려요' && c0.text === 'AI 코스 2회 → 무제한' && c1.text === '영수증 3장 → 무제한' && c4.text === '포토북 사진 담기 30장 → 무제한' && c0.last.length === 2 && c0.last[0].t === '2회 →' && c0.last[1].t === '무제한' && /rgb\(78, 89, 104\)/.test(c0.last[0].color) && /rgb/.test(c0.last[1].color) && c0.last[0].color !== c0.last[1].color && c0.last[0].weight === '700' && c0.last[1].weight === '800' && c1.last[0].t === '3장 →' && c4.last[0].t === '30장 →' && (w === 360 || (L.glanceBottom ?? 9999) <= (L.ctaTop ?? 0) - 20) && (L.scrollW ?? 999) <= w;
      record(
        (w === 390 ? '⑲-1 390px' : '⑲-2 360px') + " — 페이월 비교 명확화: '패스에서 열려요' 같은 줄 오른쪽 범례 '무료 → 팀 패스'(12px) · 무료 한도(2회 →·3장 →·30장 →) ink-soft 700 / 패스(무제한) 파랑 800 · 기존 문구·2열 5칸 유지 · 카드 ≤ CTA 위 · 넘침 0",
        okLegend,
        L.legend ? `legend "${L.legend.text}" fs=${L.legend.fs} h=${L.legend.h} · cells ${L.cells.map((c) => `"${c.text}"`).join(' | ')} · c0 ${c0?.last?.map((x) => x.t + ' ' + x.color + ' w' + x.weight).join(' / ')} · glanceBottom ${L.glanceBottom} ≤ CTA ${L.ctaTop} · scrollW=${L.scrollW}` : '페이월 없음',
      );
      if (w === 390) await shot(p, '11-paywall-compare-legend-390');
    }
    await ctx.close();
  }

  /* ⑳ v23.110 ④-b — 05h 상단 고지 압축: 랜드마크 후속 안내 중 요약 카드 숨김(첫 장소 카드 첫 화면 안) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await createEmptyPlan(p);
    await p.waitForTimeout(700);
    /* 첫 일정 안내 토스트가 사라질 때까지 기다린다(상단 토스트 동안 배너는 미뤄진다) */
    for (let i = 0; i < 20; i += 1) {
      if ((await p.getByTestId('toast').count()) === 0) break;
      await p.waitForTimeout(300);
    }
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    const hasChip = (await chip.count()) > 0;
    if (hasChip) await chip.click().catch(() => undefined);
    let follow = null;
    for (let i = 0; i < 40; i += 1) {
      follow = await p.evaluate(() => Boolean(document.querySelector('[data-testid="landmark-next-action"]')));
      if (follow) break;
      await p.waitForTimeout(250);
    }
    await p.waitForTimeout(400);
    const readCompact = () => p.evaluate(() => {
      const item = document.querySelector('[data-item-id]');
      const ir = item?.getBoundingClientRect();
      return {
        summary: Boolean(document.querySelector('[data-testid="timeline-summary"]')),
        follow: Boolean(document.querySelector('[data-testid="landmark-next-action"]')),
        chip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')),
        item: ir ? { top: Math.round(ir.top), bottom: Math.round(ir.bottom) } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const during = await readCompact();
    record(
      '⑳-1 390px — 05h 랜드마크 후속 안내 중 상단 고지 압축: 요약 카드(timeline-summary) 숨김 · 미니 칩 + 배너만 · 첫 장소 카드가 첫 화면 안(bottom ≤ 844) · 넘침 0',
      hasChip && follow === true && during.summary === false && during.follow === true && during.chip === true && Boolean(during.item) && during.item.top < 844 && during.item.bottom <= 844 && (during.scrollW ?? 999) <= 390,
      `summary=${during.summary} follow=${during.follow} chip=${during.chip} item ${during.item?.top}~${during.item?.bottom} · scrollW=${during.scrollW}`,
    );
    await shot(p, '12-landmark-compact-390');
    await p.getByTestId('landmark-next-close').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const after = await readCompact();
    record(
      '⑳-2 390px — 후속 안내를 닫으면 요약 카드(timeline-summary)가 그대로 돌아온다',
      after.follow === false && after.summary === true && (after.scrollW ?? 999) <= 390,
      `follow=${after.follow} summary=${after.summary} scrollW=${after.scrollW}`,
    );
    await ctx.close();
  }

  /* ㉑ v23.110 ② — 05b 페이월 상·하단 중복 고지 축약 + 포토북 행 정렬 통일 (390/360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    const readPay103 = () => p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, bg: cs.backgroundColor };
      };
      const dlg = document.querySelector('[role="dialog"]');
      const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
      const lis = unlocks ? [...unlocks.querySelectorAll('li')] : [];
      const last = lis[lis.length - 1];
      const col = [lis[0], lis[1]].map((el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right) }; });
      const cells = last ? [...last.children].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), radius: parseFloat(cs.borderTopLeftRadius), bg: cs.backgroundColor, justify: cs.justifyContent }; }) : [];
      const inner = last ? [...last.querySelectorAll('span')].filter((sp) => sp.children.length === 0 && (sp.textContent ?? '').trim()).map((sp) => { const r = sp.getBoundingClientRect(); return { t: (sp.textContent ?? '').trim(), left: Math.round(r.left), right: Math.round(r.right) }; }) : [];
      const dlgText = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
      return {
        now: one('pro-status-now'), launch: one('pro-status-launch'), note: one('pro-beta-note'), chip: one('pro-cta-beta-chip'), cta: one('pro-trial-start'),
        countLaunchOne: (dlgText.match(/출시 후[^·]{0,8}1명/g) ?? []).length,
        hasDupNote: /출시 후에만 1명/.test(dlgText),
        liCount: lis.length, lastText: last ? (last.innerText ?? '').replace(/\s+/g, ' ').trim() : null, cells, inner, col,
        lastBox: last ? (() => { const r = last.getBoundingClientRect(); const cs = getComputedStyle(last); return { h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), radius: parseFloat(cs.borderTopLeftRadius), bg: cs.backgroundColor }; })() : null,
        glanceBottom: (() => { const g = document.querySelector('[data-testid="pro-compare-glance"]')?.getBoundingClientRect(); return g ? Math.round(g.bottom) : null; })(),
        ctaWrapTop: (() => { const c = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed')?.getBoundingClientRect(); return c ? Math.round(c.top) : null; })(),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      const P = await readPay103();
      const c0 = P.cells[0];
      const ok = Boolean(P.now && P.launch && P.note && P.chip && P.liCount === 5 && c0) &&
        P.now?.text === '지금 베타 · 이 기기만' && P.launch?.text === '출시 후 1명 결제 · 최대 10명' &&
        P.note?.text .startsWith('누르면 바로 켜져요') && !/출시 후/.test(P.note?.text ?? '') && (P.note?.h ?? 99) <= 24 && P.note?.fs === 12.5 &&
        P.countLaunchOne === 1 && P.hasDupNote === false &&
        P.chip?.text === '실결제·자동 전환 없음' && (P.chip?.top ?? -1) >= (P.cta?.bottom ?? 9999) - 1 && (P.chip?.top ?? 9999) - (P.cta?.bottom ?? 0) <= 40 && /* v23.126 ② — CTA 바로 아래 '실제 결제 없음 — 30일 뒤 …' 한 줄(+17px)이 칩 위에 들어가 24→40 */
        P.cells.length === 2 && /* v23.176 ③ 계약 갱신 — 포토북 칸도 다른 칸과 같은 두 줄 칸(라벨 위/값 아래 · 1열과 같은 왼끝·오른끝 · 가운데 정렬 아님). */ P.cells[0].text === '포토북 사진 담기' && P.cells[1].text === '30장 → 무제한' && P.lastBox?.h === 23 && P.lastBox?.radius === 0 && P.lastBox?.bg === 'rgba(0, 0, 0, 0)' && P.lastBox?.w > (P.col[0]?.w ?? 0) &&
        P.lastText === '포토북 사진 담기 30장 → 무제한' && P.inner.length === 3 && P.inner[0].t === '포토북 사진 담기' && P.inner[1].t === '30장 →' && P.inner[2].t === '무제한' &&
        /* v23.176 ② — 5째 칸 가운데 정렬: 라벨·값 묶음이 전폭 행 가운데(좌우 빈 칸 대칭)이고 값 끝이 오른끝에 붙지 않는다. */ (P.inner[1].left ?? 0) > (P.inner[0].right ?? 0) && Math.abs(((P.cells[0]?.left ?? 0) - (P.lastBox?.left ?? 0)) - ((P.lastBox?.right ?? 0) - (P.cells[1]?.right ?? 0))) <= 3 && (P.cells[0]?.left ?? 0) - (P.lastBox?.left ?? 0) >= 20 &&
        (P.scrollW ?? 999) <= w;
      record(
        (w === 390 ? '㉑-1 390px' : '㉑-2 360px') + " — 05b 페이월 중복 고지 축약: 상단 기준 줄(베타 무료 / 출시 후 1명 결제)만 출시 후 조건 · CTA 옆 고지 '누르면 바로 켜져요' 한 줄(중복 0 · 칩 '실결제 없음' 버튼 바로 아래) · 포토북 행 한 칸(24px) 가운데 정렬 한 줄 · 넘침 0",
        ok,
        P.note ? `now \"${P.now?.text}\" · launch \"${P.launch?.text}\" · note \"${P.note?.text}\" h=${P.note?.h} · 출시후1명 ${P.countLaunchOne}곳 dup=${P.hasDupNote} · chip top=${P.chip?.top} ≥ CTA bottom ${P.cta?.bottom} · photo cells=${P.cells.length} \"${c0?.text}\" ${c0?.left}~${c0?.right} h=${c0?.h} justify=${c0?.justify} inner=[${P.inner.map((x) => `${x.t}@${x.left}~${x.right}`).join(' | ')}] · col ${P.col.map((c) => c ? `${c.left}~${c.right}` : 'x').join(' / ')} · scrollW=${P.scrollW}` : '페이월 없음',
      );
      if (w === 390) await shot(p, '13-paywall-dedupe-390');
    }
    await ctx.close();
  }

  /* ㉒ v23.110 ③ — 상단 띠 2겹 정리: 게스트 백업 띠가 뜨면 '위치 공유' 말풍선은 미룸(동시 2겹 0) · 띠를 접으면 복귀 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await createEmptyPlan(p);
    await p.waitForTimeout(700);
    for (let i = 0; i < 20; i += 1) { if ((await p.getByTestId('toast').count()) === 0) break; await p.waitForTimeout(300); }
    const readRibbons = () => p.evaluate(() => ({
      liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
      guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
      deviceChip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')),
      follow: Boolean(document.querySelector('[data-testid="landmark-next-action"]')),
      ribbons: document.querySelectorAll('[data-testid="live-hint"], [data-testid="guest-first-save-strip"]').length,
      scrollW: document.documentElement.scrollWidth,
    }));
    const before = await readRibbons();
    const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
    if (await chip.count()) await chip.click().catch(() => undefined);
    for (let i = 0; i < 40; i += 1) { if (await p.getByTestId('landmark-next-action').count()) break; await p.waitForTimeout(250); }
    await p.waitForTimeout(350);
    const during = await readRibbons();
    await p.getByTestId('landmark-next-close').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const afterClose = await readRibbons();
    await shot(p, '14-strip-priority-390');
    record(
      "㉒-1 390px — 상단 띠 2겹 정리: 게스트 백업 띠가 뜨면 '위치 공유' 말풍선은 미룸(동시에 뜬 상단 띠 ≤ 1) · 후속 안내 닫으면 게스트 띠만 돌아옴 · 넘침 0",
      before.liveHint === true && before.guestStrip === false && during.liveHint === false && during.guestStrip === false && during.deviceChip === true && during.follow === true && afterClose.follow === false && afterClose.liveHint === false && afterClose.guestStrip === true && afterClose.ribbons === 1 && (afterClose.scrollW ?? 999) <= 390,
      `before live=${before.liveHint} strip=${before.guestStrip} → 동안 live=${during.liveHint} strip=${during.guestStrip} chip=${during.deviceChip} follow=${during.follow} → 닫음 live=${afterClose.liveHint} strip=${afterClose.guestStrip} ribbons=${afterClose.ribbons} scrollW=${afterClose.scrollW}`,
    );
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const afterStripClose = await readRibbons();
    record(
      "㉒-2 390px — 게스트 띠를 접으면 미뤄 둔 '위치 공유' 말풍선이 복귀(닫지 않음 · 상단 띠 1겹 유지) · 넘침 0",
      afterStripClose.guestStrip === false && afterStripClose.liveHint === true && afterStripClose.ribbons === 1 && (afterStripClose.scrollW ?? 999) <= 390,
      `strip=${afterStripClose.guestStrip} live=${afterStripClose.liveHint} ribbons=${afterStripClose.ribbons} scrollW=${afterStripClose.scrollW}`,
    );
    await ctx.close();
  }

  /* ⑧ 버전 */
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
    record(`⑧ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑨ pageerror */
  record('⑨ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.110 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
