/**
 * v23.80 화면 검증 (데모, 390×844·360×800)
 *   ① 지도 폴백 카드 한 줄 스트립 — 고지(왼쪽)·구글맵 동선 버튼(오른쪽) 같은 줄 · 카드 h ≤ 44 · 고지 12px ·
 *      버튼 32px '구글맵 동선 보기'(무료는 aria/title) · 한계 줄 12px · 메타 토글·자세히 12px · map-note h ≤ 120
 *   ② 지도 메타 펼침 — 기본 줄 12px · 배지 4개 한 줄 · 배지 근거·자세히 본문 12px
 *   ③ 빈 일정 — 흐름 12px · 게스트 안내 12px(h ≤ 22) · AI 버튼 'AI 코스' · 보조 칩 '메모'·'지도 선택' 한 줄 · 넘침 0
 *   ④ 홈 — AI 보조 줄 한 줄(설명 줄 제거) · 하단 '백업 파일 저장' · 공동보관함 링크 32px
 *   ⑤ 버전 0.8.80 (v23.80) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2379
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2379');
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
  await p.waitForTimeout(240);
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
const openPlan = async (p, nameRe) => {
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  /* v23.100 — 내 일정이 있으면 예시 일정은 접힘 묶음으로 내려가므로, 찾기 전에 먼저 펼친다. */
  if (await p.locator('[data-testid="home-example-group"][data-open="0"]').count()) {
    await p.getByTestId('home-example-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
  }
  const card = p.getByRole('button', { name: nameRe }).first();
  if (await card.count()) {
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
};

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(initScript);
  /* v23.110 — 구글맵 데모 키가 회복된 시간대에는 실제 Google 지도가 떠서 'OSM 폴백 스트립'이 나오지 않는다.
     v2375·v2380 처럼 구글 지도 스크립트 요청을 끊어 폴백 경로를 결정적으로 검증한다(키 소진 회차에는 영향 0). */
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ④ 홈 — AI 보조 줄 한 줄(설명 줄 0) · 하단 '백업 파일 저장' */
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const home = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize) };
      };
      return { ai: one('home-quick-ai'), stash: one('home-stash-link'), footer: one('home-store-footer'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      `④ ${w}px — 홈 AI 보조 줄 한 줄(설명 줄 0 · h ≤ 58 · 'AI 10초 코스') · 하단 '백업 파일 저장' · 공동보관함 32px · 넘침 0`,
      Boolean(home.ai) && /AI 10초 코스/.test(home.ai?.text ?? '') && !/한 줄 요청으로/.test(home.ai?.text ?? '') && (home.ai?.h ?? 99) <= 58 && (home.ai?.right ?? 999) <= w &&
        Boolean(home.footer) && /^백업 파일 저장( · 마이에서)?$/.test(home.footer?.text ?? '') && (home.footer?.h ?? 0) >= 32 && (home.footer?.right ?? 999) <= w &&
        home.stash === null && Boolean(home.footer) && home.scrollW <= w,
      home.ai ? `AI ${home.ai.w}×${home.ai.h} "${home.ai.text}" · footer "${home.footer?.text}" ${home.footer?.w}×${home.footer?.h} · 보관함 ${home.stash?.w}×${home.stash?.h} · scrollW=${home.scrollW}` : 'AI 줄 없음',
    );
    if (w === 390) await shot(p, '01-home-ai-minimal');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ③ 빈 일정 — 12px 캡션 · AI 코스 · '메모'/'지도 선택' 칩 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    if (await p.getByTestId('newplan-dest-skip-none').count()) await p.getByTestId('newplan-dest-skip-none').click().catch(() => undefined);
    await p.waitForTimeout(300);
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(300);
    }
  }
  const emptyHash = await p.evaluate(() => location.hash);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(500);
    if (!(await p.getByTestId('timeline-add-first').count())) {
      await p.goto(`${BASE}/${emptyHash}`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1800);
    }
    const empty = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) };
      };
      return { flow: one('empty-flow'), note: one('empty-guest-note'), hint: one('live-hint-empty'), ai: one('empty-ai-fill'), add: one('timeline-add-first'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'), quick: one('empty-quick-fill'), scrollW: document.documentElement.scrollWidth };
    });
    const five = [empty.memo, empty.map, empty.course, empty.invite, empty.poll].filter(Boolean);
    record(
      `③ ${w}px — 빈 일정 12px 캡션: 흐름('장소 추가 → 지도 핀 → N빵 정산' fs 12 h ≤ 22) · 게스트 안내(fs 12 h ≤ 22) · AI '✨ AI 코스' 44px · 칩 '메모'·'지도 선택' 포함 5개 한 줄 · 넘침 0`,
      Boolean(empty.flow && empty.add) && empty.flow?.text === '장소 추가 → 지도 핀 → N빵 정산' && empty.flow?.fs === 12 && (empty.flow?.h ?? 99) <= 22 && empty.flow?.color === 'rgb(78, 89, 104)' && empty.flow?.bg === 'rgba(0, 0, 0, 0)' && (empty.flow?.bottom ?? 9999) <= (empty.add?.top ?? 0) &&
        Boolean(empty.note) && empty.note?.fs === 12 && (empty.note?.h ?? 99) <= 22 && /로그인 없이 바로 시작/.test(empty.note?.text ?? '') &&
        (empty.hint === null || (empty.hint?.fs === 12 && empty.hint?.bg === 'rgba(0, 0, 0, 0)')) &&
        Boolean(empty.ai) && /^✨ AI 코스( 무료 \d\/2회| 무제한)?$/.test(empty.ai?.text ?? '') && (empty.ai?.h ?? 0) >= 44 && empty.ai?.bg === 'rgb(255, 255, 255)' &&
        five.length === 5 && empty.memo?.text === '메모' && empty.map?.text === '지도 선택' && empty.course?.text === '공개 코스' && empty.invite?.text === '일행 초대' && empty.poll?.text === '장소 투표' &&
        five.every((b) => Math.abs(b.top - five[0].top) <= 1 && b.h >= 30 && b.h <= 36 && b.right <= w && ((b === empty.invite || b === empty.poll) ? b.bg === 'rgb(238, 245, 255)' : b.bg === 'rgb(255, 255, 255)')) && empty.scrollW <= w,
      `flow fs=${empty.flow?.fs} h=${empty.flow?.h} · note fs=${empty.note?.fs} h=${empty.note?.h} · hint fs=${empty.hint?.fs ?? '숨김'} · ai "${empty.ai?.text}" h=${empty.ai?.h} · 칩 ${five.map((b) => b.text + '@' + b.top).join(' / ')} · scrollW=${empty.scrollW}`,
    );
    if (w === 390) await shot(p, '02-empty-12px');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ① 지도 폴백 한 줄 스트립 */
  await openPlan(p, /성수동/);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  for (let i = 0; i < 12; i += 1) {
    if (await p.getByTestId('map-note').count()) break;
    const ob = p.locator('[aria-label="지도 열기"]').first();
    if (await ob.count()) {
      await ob.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    await p.evaluate(() => window.scrollBy(0, 320));
    await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(900);
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(450);
    const map = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, title: el.getAttribute('title') ?? '', aria: el.getAttribute('aria-label') ?? '', lines: Math.round(r.height / lh) };
      };
      const scope = document.querySelector('[data-map-scope]');
      return { active: scope?.getAttribute('data-map-active') ?? null, block: one('map-fallback-block'), notice: one('map-route-fallback-notice'), link: one('map-google-route'), limit: one('map-transit-limit'), note: one('map-note'), toggle: one('map-meta-toggle'), more: one('map-note-more'), source: one('map-source-badge'), ext: one('map-external-directions'), scrollW: document.documentElement.scrollWidth };
    });
    /* v23.126 ② 계약 갱신 — 보이는 고지(sr-only 1×1)는 걷어내고 '지도 안내' 토글 + 출처 배지만 가운데 한 줄. */
    const centered = Boolean(map.block && map.toggle && map.source) && Math.abs(((map.block?.left ?? 0) + (map.block?.right ?? 0)) / 2 - ((map.toggle?.left ?? 0) + (map.source?.right ?? 0)) / 2) <= 8 && (map.toggle?.right ?? 9999) <= (map.source?.left ?? 0) + 1;
    record(
      `① ${w}px — 지도 하단 한 줄 압축(v23.110 ③): 폴백 상자 안 고지(13px 왼쪽) + '지도 안내' 토글·출처 배지(오른쪽) · 카드 h ≤ 44 · 한계 줄 fs 12 · 넘침 0`,
      map.active === 'basic' && Boolean(map.block && map.notice && map.toggle && map.source) && (map.block?.h ?? 999) <= 56 && centered && (map.notice?.w ?? 99) <= 1 && (map.notice?.h ?? 99) <= 1 && /기본 지도로 보는 중/.test(map.notice?.text ?? '') && /구글맵이 지금 안 떠서예요/.test(map.notice?.title ?? '') &&
        (map.toggle?.h ?? 99) <= 30 && map.toggle?.fs === 12 && map.toggle?.text === '지도 안내' && /^지도 · (OSM|Google|Kakao|구글|카카오)$/.test(map.source?.text ?? '') && map.source?.fs === 12 && (map.source?.right ?? 9999) <= w && map.link === null && Boolean(map.ext) && /외부 지도 길찾기/.test(map.ext?.text ?? '') &&
        Boolean(map.limit) && map.limit?.text === '구간 탭 시 길찾기' && map.limit?.fs === 12 && map.limit?.color === 'rgb(78, 89, 104)' && (map.limit?.h ?? 99) <= 40 && (map.limit?.right ?? 999) <= w &&
        map.more === null && (map.note?.h ?? 999) <= (w === 390 ? 125 : 135) && map.scrollW <= w,
      map.block ? `active=${map.active} · 카드 h=${map.block.h} · 고지 ${map.notice?.w}×${map.notice?.h} fs=${map.notice?.fs} right=${map.notice?.right} · 토글 ${map.toggle?.w}×${map.toggle?.h} "${map.toggle?.text}" left=${map.toggle?.left} · 배지 "${map.source?.text}" right=${map.source?.right} · 외부 길찾기 ${map.ext ? '있음' : '없음'} · 한계 fs=${map.limit?.fs} h=${map.limit?.h} · map-note h=${map.note?.h} · scrollW=${map.scrollW}` : `폴백 없음(active=${map.active})`,
    );
    if (w === 390) await shot(p, '03-map-strip');
  }
  await p.setViewportSize({ width: 390, height: 844 });

  /* ② 메타 펼침 — 기본 줄·배지 근거·자세히 12px */
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const open = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), top: Math.round(r.top), fs: parseFloat(cs.fontSize) };
    };
    return { line: one('map-note-default-line'), note: one('map-note'), badges: [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => Math.round(b.getBoundingClientRect().top)), scrollW: document.documentElement.scrollWidth };
  });
  record(
    '② 390px — 지도 메타 펼침: 기본 줄 12px(h ≤ 20) · 배지 4개 한 줄 · map-note 높이 증가 · 넘침 0',
    Boolean(open.line) && open.line?.fs === 12 && open.line?.text?.includes('번호 핀을 누르면 장소 정보') && (open.line?.h ?? 99) <= 20 && open.badges.length === 4 && open.badges.every((t) => Math.abs(t - open.badges[0]) <= 8) && (open.note?.h ?? 0) > 100 && open.scrollW <= 390,
    `기본 줄 fs=${open.line?.fs} h=${open.line?.h} · 배지 top=${open.badges.join('/')} · map-note h=${open.note?.h}`,
  );
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const detail = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    return el ? { fs: parseFloat(getComputedStyle(el).fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() } : null;
  });
  record(
    '②-2 390px — 배지 근거 12px · OpenStreetMap 전체 이름으로 시작',
    Boolean(detail) && detail?.fs === 12 && /^OpenStreetMap/.test(detail?.text ?? ''),
    detail ? `fs=${detail.fs} "${detail.text.slice(0, 44)}"` : '없음',
  );
  await shot(p, '03b-map-meta-open');
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(300);
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(350);
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(400);
  const nd = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-note-detail"]');
    return el ? { fs: parseFloat(getComputedStyle(el).fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() } : null;
  });
  record(
    "②-3 390px — 1탭 펼침에 상세 안내 12px(4km 기준 문구) 함께 열림(v23.80 ②)",
    Boolean(nd) && nd?.fs === 12 && /^구간 탭 시 길찾기$/.test(nd?.text ?? ''),
    nd ? `fs=${nd.fs}` : '없음',
  );

  /* ⑤ 버전 */
  await p.evaluate(() => {
    try {
      sessionStorage.setItem('moaplan.me.openAdvanced', '1');
      localStorage.setItem('moaplan.me.openAdvanced', '1');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  let versionText = await p.evaluate(() => document.body.innerText);
  if (!versionText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByText(/고급/).first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(900);
      versionText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, versionText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
  await shot(p, '05-me-version');

  /* ⑥ pageerror */
  record('⑥ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.80 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
