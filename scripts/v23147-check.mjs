/**
 * v23.148 화면 검증 (데모, 390×844 · 360×800) — 새벽 집중 + 디자인·UI 개편 15탄(무료·웹).
 *   ① 마이 백업·복원 카드 주 강조 상태별 정리 — 게스트(백업 파일 저장 전)엔 '백업 파일 저장'이 브랜드 채움(주 강조) · '복원'은 보조 ·
 *      저장 뒤·로그인 계정엔 '복원'이 브랜드 채움 · data-backup-primary=save|restore · 390/360 · ≥44px
 *   ② 구간 칩 '4km/h 추정' 점선 배지 — 좌표 있는 첫 구간에만(route-gap-estimate ×1) · 나머지 구간은 거리·도보 칩과 길찾기 링크만
 *   ③ 빈 상태 마감 — 공동 보관함 새 보드 0건(data-empty-scope=board) · 지역 필터 0건(전용 문구 + '전체 장소 보기' → 전체 복귀) ·
 *      보관함 지도 빈 상자(stash-map-empty) 12px · 정산 리포트 지출 0건 12px
 *   ④ 버전 0.8.148 (v23.148) · pageerror 0
 *
 *   npm run build:demo && npm run verify:v23147
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23147');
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
    if (await p.locator('[data-item-id]').count()) break;
    await p.waitForTimeout(250);
  }
  await p.waitForTimeout(600);
};

try {
  /* ① 마이 백업·복원 카드 주 강조 상태별 정리 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    const readCard = () => p.evaluate(() => {
      const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) };
      };
      return { primary: grid?.getAttribute('data-backup-primary') ?? null, exp: one('me-backup-export'), res: one('me-restore-file'), scrollW: document.documentElement.scrollWidth };
    });
    const g390 = await readCard();
    await shot(p, '01-me-backup-save-primary-390');
    record(
      "①-a 390 게스트(백업 파일 저장 전) — 백업·복원 카드 주 강조가 '백업 파일 저장'(브랜드 채움 rgb(23,95,214) · 흰 글자) · '백업 파일에서 복원'은 보조(brand-50 rgb(238,245,255)) · data-backup-primary=save · 둘 다 ≥44px · 넘침 0",
      Boolean(g390.exp && g390.res) && g390.primary === 'save' && g390.exp?.bg === 'rgb(23, 95, 214)' && /255, 255, 255/.test(g390.exp?.color ?? '') && g390.res?.bg === 'rgb(238, 245, 255)' && (g390.exp?.h ?? 0) >= 44 && (g390.res?.h ?? 0) >= 44 && g390.scrollW <= 390,
      g390.exp ? `primary=${g390.primary} · 저장 bg=${g390.exp.bg} color=${g390.exp.color} h=${g390.exp.h} · 복원 bg=${g390.res?.bg} h=${g390.res?.h} · scrollW=${g390.scrollW}` : '백업 카드 없음',
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const g360 = await readCard();
    await shot(p, '01b-me-backup-save-primary-360');
    record(
      "①-b 360 게스트(백업 파일 저장 전) — 같은 위계(저장 브랜드 채움 · 복원 brand-50) · data-backup-primary=save · 넘침 0",
      Boolean(g360.exp && g360.res) && g360.primary === 'save' && g360.exp?.bg === 'rgb(23, 95, 214)' && g360.res?.bg === 'rgb(238, 245, 255)' && g360.scrollW <= 360,
      g360.exp ? `primary=${g360.primary} · 저장 bg=${g360.exp.bg} · 복원 bg=${g360.res?.bg} · scrollW=${g360.scrollW}` : '백업 카드 없음',
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    /* 저장 클릭 → 백업 파일 다운로드 → 주 강조가 복원으로 바뀐다 */
    const [dl] = await Promise.all([
      p.waitForEvent('download', { timeout: 12000 }).catch(() => null),
      p.getByTestId('me-backup-export').click().catch(() => undefined),
    ]);
    await p.waitForTimeout(900);
    const after = await readCard();
    await shot(p, '01c-me-backup-restore-primary-390');
    record(
      "①-c 저장 뒤(게스트 · v23.174 계약 갱신) — 게스트인 동안은 주 강조가 '백업 파일 저장'(브랜드 채움) 그대로다(1단계 완료 · 다음은 로그인) · 복원은 보조(brand-50) · data-backup-primary=save · 다운로드 moaplan-backup-YYYY-MM-DD.json · 넘침 0",
      Boolean(dl) && /^moaplan-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dl ? dl.suggestedFilename() : '') && after.primary === 'save' && after.exp?.bg === 'rgb(23, 95, 214)' && after.res?.bg === 'rgb(238, 245, 255)' && after.scrollW <= 390,
      `download=${dl ? dl.suggestedFilename() : 'none'} · primary=${after.primary} · 저장 bg=${after.exp?.bg} · 복원 bg=${after.res?.bg} · scrollW=${after.scrollW}`,
    );
    await ctx.close();
  }
  /* ①-d 로그인 계정(게스트 아님 · 백업 기록 없음) → 복원이 주 강조 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.removeItem('moaplan.backup.lastAt');
      localStorage.removeItem('moaplan.guestImport.v1');
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1800);
    if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(1200); }
    const acc = await p.evaluate(() => {
      const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { bg: cs.backgroundColor, h: Math.round(el.getBoundingClientRect().height) }; };
      return { primary: grid?.getAttribute('data-backup-primary') ?? null, exp: one('me-backup-export'), res: one('me-restore-file'), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '01d-me-backup-login-restore-primary-390');
    record(
      "①-d 로그인 계정(백업 기록 없음) — 주 강조는 '복원'(브랜드 채움) · 저장은 보조 · data-backup-primary=restore · ≥44px · 넘침 0",
      Boolean(acc.exp && acc.res) && acc.primary === 'restore' && acc.res?.bg === 'rgb(23, 95, 214)' && acc.exp?.bg === 'rgb(238, 245, 255)' && (acc.res?.h ?? 0) >= 44 && acc.exp?.h >= 44 && acc.scrollW <= 390,
      `primary=${acc.primary} · 복원 bg=${acc.res?.bg} h=${acc.res?.h} · 저장 bg=${acc.exp?.bg} h=${acc.exp?.h} · scrollW=${acc.scrollW}`,
    );
    await ctx.close();
  }

  /* ② 구간 칩 '4km/h 추정' 반복 배지 — 첫 구간에만 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await openPlan(p, /성수동/);
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('route-gap-km').count()) break;
      await p.evaluate(() => window.scrollBy(0, 280));
      await p.waitForTimeout(250);
    }
    const readGaps = () => p.evaluate(() => {
      const ests = [...document.querySelectorAll('[data-testid="route-gap-estimate"]')];
      const kms = [...document.querySelectorAll('[data-testid="route-gap-km"]')];
      const links = [...document.querySelectorAll('[data-testid="route-go"]')];
      const est = ests[0];
      const ecs = est ? getComputedStyle(est) : null;
      const l1 = links[1] ?? null;
      return {
        estCount: ests.length,
        estText: (est?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        estFs: ecs ? parseFloat(ecs.fontSize) : null,
        estInFirstLink: Boolean(est && links[0] && links[0].contains(est)),
        kmCount: kms.length,
        kmTexts: kms.map((k) => (k.innerText ?? '').replace(/\s+/g, ' ').trim()),
        linkCount: links.length,
        secondLinkHasEst: Boolean(l1 && l1.querySelector('[data-testid="route-gap-estimate"]')),
        secondLinkKm: (l1?.querySelector('[data-testid="route-gap-km"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        secondLinkTitle: l1?.getAttribute('title') ?? '',
        secondLinkAria: l1?.getAttribute('aria-label') ?? '',
        secondLinkHref: l1?.getAttribute('href') ?? '',
        firstEstTop: est ? Math.round(est.getBoundingClientRect().top) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const g390 = await readGaps();
    if (g390.estCount) await p.getByTestId('route-gap-estimate').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(350);
    await shot(p, '02-timeline-est-badge-first-only-390');
    record(
      "②-a 390 성수동 타임라인 — '4km/h 추정' 점선 배지는 좌표 있는 첫 구간에만 1개(였던 반복 배지 정리) · 두 번째 구간 링크에는 배지 0 · 거리·도보 칩(직선 약 …)과 길찾기 링크·title/aria 추정 근거는 그대로 · 넘침 0",
      g390.estCount === 1 && g390.estText === '4km/h 추정' && g390.estFs === 12 && g390.estInFirstLink === true && g390.kmCount >= 2 && g390.linkCount >= 2 && g390.secondLinkHasEst === false && /직선 약/.test(g390.secondLinkKm) && /실제 이동시간 아님/.test(g390.secondLinkTitle) && /추정/.test(g390.secondLinkAria) && /^https:\/\/(www\.google\.com\/maps|map\.kakao\.com)/.test(g390.secondLinkHref) && g390.scrollW <= 390,
      `est×${g390.estCount} "${g390.estText}" fs=${g390.estFs} inFirstLink=${g390.estInFirstLink} · km×${g390.kmCount} [${g390.kmTexts.slice(0, 2).join(' / ')}] · link×${g390.linkCount} · second est=${g390.secondLinkHasEst} km="${g390.secondLinkKm}" title「${g390.secondLinkTitle.slice(0, 22)}…」 aria「${g390.secondLinkAria.slice(0, 24)}…」 · scrollW=${g390.scrollW}`,
    );
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(450);
    const g360 = await readGaps();
    await shot(p, '02b-timeline-est-badge-first-only-360');
    record(
      '②-b 360 성수동 타임라인 — 첫 구간 배지 1개 · 나머지 구간 배지 0 · 거리 칩·길찾기 링크 유지 · 넘침 0',
      g360.estCount === 1 && g360.estText === '4km/h 추정' && g360.kmCount >= 2 && g360.secondLinkHasEst === false && g360.scrollW <= 360,
      `est×${g360.estCount} · km×${g360.kmCount} · second est=${g360.secondLinkHasEst} · scrollW=${g360.scrollW}`,
    );
    await ctx.close();
  }

  /* ③-a 공동 보관함 빈 보드 (새 보드 만들기 → 0건) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const newBoard = p.getByRole('button', { name: /\+?\s*새 보드/ }).first();
    if (await newBoard.count()) { await newBoard.click().catch(() => undefined); await p.waitForTimeout(600); }
    await p.getByTestId('stash-board-name').fill('v23147 빈 보드').catch(() => undefined);
    await p.getByTestId('stash-board-create').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(500);
    const readEmpty = () => p.evaluate(() => {
      const box = document.querySelector('[data-testid="stash-empty"]');
      const all = document.querySelector('[data-testid="stash-empty-all"]');
      const ps = box ? [...box.querySelectorAll('p')].map((x) => ({ text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(x).fontSize) })) : [];
      return { exists: Boolean(box), scope: box?.getAttribute('data-empty-scope') ?? null, ps, all: all ? { h: Math.round(all.getBoundingClientRect().height), text: (all.innerText ?? '').replace(/\s+/g, ' ').trim() } : null, scrollW: document.documentElement.scrollWidth };
    });
    const e1 = await readEmpty();
    await shot(p, '03-stash-empty-board-390');
    record(
      '③-a 공동 보관함 빈 보드 — data-empty-scope=board · 📌 아직 담은 장소가 없어요 · 안내 12px(11.5 아님) · 전체 장소 보기 버튼 0 · 넘침 0',
      e1.exists && e1.scope === 'board' && (e1.ps[0]?.text ?? '') === '아직 담은 장소가 없어요' && e1.ps[1]?.fs === 12 && /위의 ‘장소 담기’에서 이름을 검색하거나/.test(e1.ps[1]?.text ?? '') && e1.all === null && e1.scrollW <= 390,
      e1.exists ? `scope=${e1.scope} · "${e1.ps[0]?.text}" / "${e1.ps[1]?.text}" fs=${e1.ps[1]?.fs} · 전체버튼=${e1.all ? '있음' : '없음'} · scrollW=${e1.scrollW}` : '빈 상태 상자 없음',
    );
    await ctx.close();
  }
  /* ③-b 공동 보관함 지역 필터 0건 — 전용 문구 + '전체 장소 보기' → 전체 복귀 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    /* 데모 상태에 '제주' 지역 장소 1개를 더해 지역 칩을 만든다 */
    await p.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      const st = JSON.parse(raw || '{}');
      const board = (st.boards ?? []).find((b) => b.id === 'board_couple') ?? (st.boards ?? [])[0];
      st.stashes = st.stashes ?? [];
      st.stashes.unshift({ id: 'st_jeju_v23147', board_id: board.id, added_by: '나', region: '제주', name: '제주 오션뷰 카페', category: 'cafe', source: '직접', memo: 'v23147 지역 필터 검사', cost: 0, likes: 1, lat: 33.4996, lng: 126.5312, created_at: new Date().toISOString() });
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const jejuChip = p.getByRole('button', { name: /^제주$/ }).first();
    if (await jejuChip.count()) { await jejuChip.click().catch(() => undefined); await p.waitForTimeout(500); }
    /* 필터된 항목 선택 → 선택 삭제 */
    const sel = p.getByTestId('stash-select').first();
    if (await sel.count()) { await sel.click().catch(() => undefined); await p.waitForTimeout(400); }
    const delBtn = p.getByTestId('stash-bulk-delete').first();
    if (await delBtn.count()) { await delBtn.click().catch(() => undefined); await p.waitForTimeout(900); }
    const r1 = await p.evaluate(() => {
      const box = document.querySelector('[data-testid="stash-empty"]');
      const all = document.querySelector('[data-testid="stash-empty-all"]');
      const ps = box ? [...box.querySelectorAll('p')].map((x) => ({ text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(x).fontSize) })) : [];
      return { exists: Boolean(box), scope: box?.getAttribute('data-empty-scope') ?? null, ps, all: all ? { h: Math.round(all.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(all).fontSize), text: (all.innerText ?? '').replace(/\s+/g, ' ').trim() } : null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '03b-stash-empty-region-390');
    record(
      "③-b 공동 보관함 지역 필터 0건 — data-empty-scope=region · ‘제주’에 담은 장소가 없어요 · 안내 '다른 지역을 고르거나 전체 장소를 보세요.' 12px · '전체 장소 보기' 버튼(36px · 12px) · 넘침 0",
      r1.exists && r1.scope === 'region' && (r1.ps[0]?.text ?? '') === '‘제주’에 담은 장소가 없어요' && r1.ps[1]?.fs === 12 && r1.ps[1]?.text === '다른 지역을 고르거나 전체 장소를 보세요.' && Boolean(r1.all) && (r1.all?.h ?? 0) >= 36 && r1.all?.fs === 12 && /전체 장소 보기/.test(r1.all?.text ?? '') && r1.scrollW <= 390,
      r1.exists ? `scope=${r1.scope} · "${r1.ps[0]?.text}" / "${r1.ps[1]?.text}" fs=${r1.ps[1]?.fs} · 버튼 "${r1.all?.text}" h=${r1.all?.h} fs=${r1.all?.fs} · scrollW=${r1.scrollW}` : '지역 빈 상태 상자 없음',
    );
    if (r1.all) { await p.getByTestId('stash-empty-all').click().catch(() => undefined); await p.waitForTimeout(700); }
    const r2 = await p.evaluate(() => ({ empty: Boolean(document.querySelector('[data-testid="stash-empty"]')), cards: document.querySelectorAll('[data-testid="stash-select"]').length, scrollW: document.documentElement.scrollWidth }));
    record(
      "③-b2 '전체 장소 보기' → 필터 해제(전체) → 빈 상자 0 · 장소 카드 ≥ 3 복귀 · 넘침 0",
      r2.empty === false && r2.cards >= 3 && r2.scrollW <= 390,
      `empty=${r2.empty} · cards=${r2.cards} · scrollW=${r2.scrollW}`,
    );
    await ctx.close();
  }
  /* ③-c 보관함 지도 빈 상자 — 장소는 있지만 좌표가 하나도 없을 때 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      const raw = localStorage.getItem('moaplan.demo.state.v2');
      const st = JSON.parse(raw || '{}');
      for (const s of st.stashes ?? []) { if (s.board_id === 'board_couple') { s.lat = null; s.lng = null; } }
      localStorage.setItem('moaplan.demo.state.v2', JSON.stringify(st));
    });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const m1 = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="stash-map-empty"]');
      if (!el) return null;
      const ps = [...el.querySelectorAll('p')].map((x) => ({ text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(x).fontSize) }));
      const b = el.querySelector('button');
      const r = el.getBoundingClientRect();
      return { ps, btn: b ? { text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(b).fontSize), h: Math.round(b.getBoundingClientRect().height) } : null, h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '03c-stash-map-empty-390');
    record(
      "③-c 보관함 지도 빈 상자 — '‘지도에서 첫 장소 찍기’를 누르면 지도가 열려요. 지도를 탭해 핀을 찍으면 보관함에 바로 저장돼요.' 12px · 버튼 '지도에서 첫 장소 찍기' 12px · 넘침 0",
      Boolean(m1) && m1.ps[0]?.text === '아직 지도에 찍은 장소가 없어요' && m1.ps[1]?.fs === 12 && m1.ps[1]?.text === '‘지도에서 첫 장소 찍기’를 누르면 지도가 열려요. 지도를 탭해 핀을 찍으면 보관함에 바로 저장돼요.' && m1.btn?.fs === 12 && /지도에서 첫 장소 찍기/.test(m1.btn?.text ?? '') && m1.scrollW <= 390 && (m1.h ?? 999) <= 190,
      m1 ? `p1 "${m1.ps[0]?.text}" · p2 fs=${m1.ps[1]?.fs} "${m1.ps[1]?.text?.slice(0, 40)}…" · btn ${m1.btn?.fs}px h=${m1.btn?.h} "${m1.btn?.text}" · box h=${m1.h} · scrollW=${m1.scrollW}` : '지도 빈 상자 없음',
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
console.log(`\n==== v23.148 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
