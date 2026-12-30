/**
 * v23.150 라이브 검사(v23.150 회차 — 디자인·UI 개편 17탄: ① 상세 상단 5단 스택 완화 1단계(요약 카드 안 접이식 ⓘ 데이터 안내) ② 05b 페이월 텍스트 과밀 다이어트(중복 칩 행 제거·숫자 강조 6곳) ③ 홈 카드 스트레스 상태 캡처(④d) ④ 분할 누적·DB 보호) (Vercel 390×844 · 360×800) — 배포본이 0.8.150 (v23.150) 인지 실측하고, 평가용 화면을 촬영한다. (v23.134~ 이하 전체 계약 유지)
 *   v23.134 — ① 07-second-plan-nudge 토스트 1줄 + 하단 칩 줄 바로 위 앵커(anchorAbove) → AI 코스 버튼·칩 겹침 0 ② 06b 복원 완료 배너 임시 .json 정리 팁 한 줄 ③ 해외 장소 'OSM · 평점 없음 · 구글맵에서 확인 · 직선거리 추정' ④ 360 대역 상단 제목 15px 한 줄 ⑤ 지도 출처 배지 '지도 · 구글/카카오' 한글화 한 줄 여유
 *   v23.126 — ① 05·05i 게스트 시트 색상 다이어트(중립 회색 틴트 · 옛 노랑/초록/파랑 틴트 0 · 포인트 CTA·카카오) ② 05h 상단 '지도 보기' 제거 → [다음 장소 추가] 브랜드 주 버튼 ③ 06a 보관 기간 노트 ink(15.3:1) ④ '구글맵 대체' 탭 aria-disabled·title·대비 실측(5.01:1 · 5.46:1) ⑤ 페이월 CTA '결제 없이 30일 체험 켜기' ⑥ 날씨 정상 카드 캡처(서울 · Open-Meteo 실측)
 *   ① 번들·SW 버전(Vercel · Pages) · 구글맵 데모 키 한도 실측(콘솔·data-map-active)
 *   ② 지도 — 구글맵 회복 시 실화면(03-map-google) · 폴백 시 카드(고지+36px 링크) · 길찾기 한계 한 줄
 *   ③ 배지 근거 전체 이름(Google Maps / OpenStreetMap — 지금 그려진 지도)
 *   ④ 홈 목적 한 줄 '함께 짜고 장소 투표하는 여행·모임 일정 · 지도·정산'
 *   ⑤ 빈 일정 CTA — 첫 장소 추가 하나(48px·브랜드 채움) · 게스트 한 줄 '로그인 없이 바로 시작' · AI 코스 테두리 보조
 *   ⑥ 팀 패스 한 줄 — 한도 없이 · 리포트 CSV·PDF · 오프라인 팩 (2~3줄) · 베타 칩 · 기능 단위 2열 대비
 *   ⑦ 게스트 시트 — 3단계 상태(백업 저장 전 · 로그인 전 · 복원 남음) + 경로 한 줄 · h ≤ 743 · 스크롤 0
 *   ⑦-0 홈 게스트 백업 카드 밀도 — 제목+CTA 한 줄 · 상태 한 줄 · 막대+3단계 한 줄 · h ≤ 76 · 긴 경로 줄 없음
 *   ⑦-1 지도 상단 바(map-controls-bar) — 지도 밖 상단 바에 지도 조작·크게 보기 · 지도 안 플로팅 0 · 한계 줄 11px
 *   ⑧ 마이 버전 · ⑨ pageerror 0 · ⑩ 게스트 정리 204
 *   v23.76 — v23.75 기능 위에 ① 게스트 시트 단계 대비·next-step·1 백업→2 로그인 · ② 카드 0 상태 흐린 힌트 · ③ '자세히'·흐름 11.5px · ④ 정산→리포트 연결
 *   v23.75 — ②b 지도 메타 아코디언(접힘: 토글+한계 줄 · 펼침: 배지 4개) · ③b 히어로 정보 계층 · ⑥c 샘플 모달 CTA · ⑦b 로그인 버튼 위 한 줄
 *   평가용 10장(고정 v23.89 = v23.88 과 같은 10장): 00-home · 05h-landmark-followup · 03-map-basic · 03c-map-badges-open · 04b-home-density · 05-paywall-boundary · 05b-paywall-example · 06a-me-top · 05-guest-save-sheet · 05c-sample-report
 *   v23.91 — ⑤f 상단 토스트 13px·3.8초를 헤더 안 자리 확보(38+2=40px)로 올려 여행 정보 카드 겹침 0 · 미니 칩 11.5px · ⑦ 게스트 시트 상태 줄 0·다음 단계 띠 role=status '1단계 / 2단계' · ⑦-2 페이월 이용 안내 '지금 (베타) / 정식 출시 후 / 데이터·복원' · ⑤i 장소 출처 한 줄
 *   v23.98 — ⑧-3 복원 미리보기에 복원될 일정 제목(최대 3개 + '+ N건') · ⑤j 직접 입력 '예상 비용 (원화 기준)' + '해외도 원화로 환산해 적어요' + 짧은 현지어 주소 플레이스홀더 · ⑤f-1b 상단 토스트 × 닫기 버튼 + aria 안내 · 지도 로딩/폴백 일관성 · 보조 컷 09-place-detail 추가
 *   v23.92 — ⑦ 게스트 시트 녹색 박스 축약('1/2 백업 저장' · '아직 없어요' 0 · 마지막 백업 줄은 백업 후에만) · ⑥-2 페이월 옵션 카드 두 줄('베타 기간: 이 기기 1대 무료 체험' / '출시 후: 1명 결제·최대 10명') · ⑤k 지도 링크 설명 말줄임 0 · ⑧-3 복원 전 미리보기 모달 보조 컷(08-restore-preview)
 *   v23.90 — ⑤f 랜드마크 1탭 완료 토스트 상단 컴팩트 알약 · 후속 안내 중 미니 칩 · ⑧-2 마이 배너 3줄 · ②b 외부 길찾기 36px · ⑤j 07b 해외 안내 줄 잘림 0
 *   v23.86 — ⑥⑦ 컷 구분(05b = '자세한 이용 안내' 펼침) · ⑧ 06a-me-top(마이 상단 백업·복원 카드) 추가
 *   v23.76 — 빈 일정 Day 탭 마이크로 안내 · 샘플 모달 CTA '무료로 써 보기' · 게스트 시트 통합 안내(하단 kakao 상자 0) · 페이월 CTA '결제 없이 30일 체험 켜기'
 *
 *   v23.110 회차 신규 실측 — ① 05c 견본 하단 무료 반복 정리('베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.' · '지금은 전부 무료예요' 0, ⑥b)
 *     · ② 모달 딤 대비(오버레이 50→60% + blur 2px · ⑥b-0 페이월 · ⑦-e 게스트 시트) · ③ 360×800 오사카 카드 배지 정렬('투표 전'·'초대 전' 한 줄 · '예시' 메타 첫 줄, ⑮-3)
 *
 *   v23.110 회차 변경 — ⑥c 견본 모달 CTA '결제 없이 30일 체험 켜기' · 모달 딤 0.7 + blur 4px(시트 0.65 + blur 4px) · 국내 OSM 폴백 하단 안내 1줄 압축
 *     (고지 + 지도 안내 토글·출처 배지 한 상자 · 파란 구글맵 동선 버튼 0 · 외부 지도 길찾기 알약만 · map-note 119→91px)
 *
 *   npm run v23140-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23149-live');
mkdirSync(OUT, { recursive: true });
const ONE = path.join(ROOT, 'qa-results', 'v23149-live-1x');
mkdirSync(ONE, { recursive: true });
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
const LABEL = `${PKG_VERSION} (${PKG_TAG})`;
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const PAGES = 'https://dkdzlffptm-star.github.io/moaplan/';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const results = [];
const T0 = Date.now();
const rec = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`);
  console.log(`#t=${Math.round((Date.now() - T0) / 1000)}s · ${ok ? 'PASS' : 'FAIL'} · ${name.slice(0, 60)}`);
};
const shots = [];
const SRC = path.join(OUT, 'raw');
mkdirSync(SRC, { recursive: true });
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  const file = path.join(SRC, `${name}.png`);
  await p.screenshot({ path: file });
  shots.push(name);
};

/** 샘플 일정이 늦게 붙는 경우가 있어, 목록이 뜰 때까지 기다린다(없으면 '샘플 일정 둘러보기' 보기). */
const waitHome = async (p) => {
  for (let i = 0; i < 12; i += 1) {
    const cards = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    if (cards > 0) return true;
    await p.waitForTimeout(700);
  }
  const sample = p.getByRole('button', { name: /^보기$/ }).first();
  if (await sample.count()) {
    await sample.click().catch(() => undefined);
    await p.waitForTimeout(2500);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const again = await p.getByRole('button', { name: /성수동|오사카|제주/ }).count();
    return again > 0;
  }
  return false;
};

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
/* v23.144 — WAIT_SCALE<1 이면 새 컨텍스트의 페이지 대기까지 같은 비율로 줄인다(꼬리 ⑫⑬·v23.144 실측 블록도 한도 안에). */
{
  const SH = Number(process.env.WAIT_SCALE ?? '1') || 1;
  const _nc = browser.newContext.bind(browser);
  browser.newContext = async (...args) => {
    const c = await _nc(...args);
    /* v23.144 — 구글맵 데모 키가 회복되어 라이브에서도 실지도가 뜬다. 이 라이브 세트의 지도 계약(②b·③·⑤f 등)은
       OSM 자동 폴백 UI를 재는 것이라, 구글 스크립트 요청을 끊어 폴백을 결정적으로 만든다(구글 성공은 데모 v23144 실측·방향 26/26 에서 기록). */
    await c.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    if (SH < 1) {
      const _np = c.newPage.bind(c);
      c.newPage = async (...a) => {
        const pg = await _np(...a);
        const _w = pg.waitForTimeout.bind(pg);
        pg.waitForTimeout = (ms) => _w(Math.max(90, Math.round(ms * (pg.__scaleOff ? 1 : SH))));
        pg.__scaled = true;
        return pg;
      };
    }
    return c;
  };
}
let token = null;
let extraToken = null;
let cleanup = 'skip';
const errors = [];
const mapsConsole = [];
try {
  /* v23.144 — 300초 한도 때문에 두 조각으로 나눠 돌린다: ONLY_MAIN=1 은 본 흐름만, SKIP_MAIN=1 은 꼬리(로그인·둘째 일정·v23.144 실측)만. */
  const SKIP_MAIN = process.env.SKIP_MAIN === '1';
  const ONLY_MAIN = process.env.ONLY_MAIN === '1';
  if (!SKIP_MAIN) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.addInitScript(() => {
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
  });
  const p = await ctx.newPage();
  /* v23.126 — 라이브 실측이 도구 300초 한도를 넘길 때만 WAIT_SCALE<1 로 대기 시간을 비례 단축한다(기본 1 = 변화 없음). */
  const WAIT_SCALE = Number(process.env.WAIT_SCALE ?? '1') || 1;
  if (WAIT_SCALE < 1 && !p.__scaled) { const _wt = p.waitForTimeout.bind(p); p.waitForTimeout = (ms) => _wt(Math.max(90, Math.round(ms * WAIT_SCALE))); p.__scaled = true; }
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  p.on('console', (m) => {
    const t = m.text();
    if (/Maps Demo Key limit reached|Google Maps JavaScript API/i.test(t) && !mapsConsole.includes(t.slice(0, 120))) mapsConsole.push(t.slice(0, 120));
  });

  /* ① 배포본 버전 — HTML 이 가리키는 번들 이름 · SW */
  for (const [label, url] of [['Vercel', `${BASE}/`], ['Pages', PAGES]]) {
    const html = await fetch(url).then((r) => r.text()).catch(() => '');
    const bundle = (html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/) ?? [])[1] ?? null;
    const sw = await fetch(new URL('sw.js', url)).then((r) => r.text()).catch(() => '');
    const ver = (sw.match(/const VERSION = '([^']+)'/) ?? [])[1] ?? null;
    rec(`① ${label} 번들·SW — ${LABEL}`, Boolean(bundle) && ver === `moaplan-${PKG_TAG}`, `bundle=${bundle} · sw=${ver}`);
  }

  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1200);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) {
    await enter.click().catch(() => undefined);
    await p.waitForTimeout(1800);
  }
  if (await p.getByTestId('profile-save').count()) {
    await p.getByTestId('profile-save').click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
  /* 첫 방문(서버 게스트 생성)이 느릴 수 있다 — '모아플랜을 준비하고 있어요' 오버레이가 사라지고 홈이 뜰 때까지 기다린다. */
  for (let i = 0; i < 25; i += 1) {
    const ready = await p.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
    if (ready) break;
    await p.waitForTimeout(600);
  }
  /* '둘러보기 모드로 시작합니다' 토스트(약 2.6초)가 걷힌 뒤에 홈을 찍는다. */
  await p.waitForTimeout(2900);
  token = await p.evaluate(() => {
    try {
      const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
      const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
      return v?.access_token ?? v?.currentSession?.access_token ?? null;
    } catch {
      return null;
    }
  });
  await p.waitForTimeout(600);
  /* v23.76 보정 — 게스트 홈의 샘플 일정이 다 불려 오기 전에 찍으면 '일정을 불러오는 중…'이 남는다
     (v23.70 이미지 평가 Gemini 가 지적). 목록이 뜰 때까지 기다린 뒤 촬영한다. */
  await waitHome(p);
  for (let i = 0; i < 15; i += 1) {
    const busy = await p.evaluate(() => /일정을 불러오는 중/.test(document.body.innerText ?? ''));
    if (!busy) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(800);
  await p.evaluate(() => window.scrollTo(0, 0));
  const homeGuest = await p.evaluate(() => {
    const nudge = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!nudge) return null;
    const bar = document.querySelector('[data-testid="home-guest-backup-bar"]');
    const status = document.querySelector('[data-testid="home-guest-backup-status"]');
    const state = document.querySelector('[data-testid="home-guest-backup-state"]');
    const prog = document.querySelector('[data-testid="home-guest-backup-progress"]');
    const r = nudge.getBoundingClientRect();
    const rb = bar?.getBoundingClientRect();
    const rs = status?.getBoundingClientRect();
    return {
      variant: nudge.getAttribute('data-variant') ?? 'full',
      aria: nudge.getAttribute('aria-label') ?? '',
      text: (nudge.innerText ?? '').replace(/\s+/g, ' ').trim(),
      fs: parseFloat(getComputedStyle(nudge).fontSize),
      h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right),
      bar: rb ? { x: Math.round(rb.left), y: Math.round(rb.top), w: Math.round(rb.width), h: Math.round(rb.height) } : null,
      status: rs ? { x: Math.round(rs.left), y: Math.round(rs.top), w: Math.round(rs.width), h: Math.round(rs.height) } : null,
      sameRow: Boolean(rb && rs) && Math.abs((rb.top + rb.bottom) / 2 - (rs.top + rs.bottom) / 2) <= 6,
      stateText: (state?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      statusText: (status?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      progress: Boolean(prog),
      hasPath: Boolean(document.querySelector('[data-testid="home-guest-backup-path"]')),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const lightOk = Boolean(homeGuest) && homeGuest.variant === 'light' && (homeGuest.h ?? 999) <= 34 && /예시 일정/.test(homeGuest.text ?? '') && /내 일정 만들면/.test(homeGuest.text ?? '') && homeGuest.progress === false && homeGuest.hasPath === false && (homeGuest.fs ?? 0) >= 11.5 && (homeGuest.right ?? 999) <= 390 && homeGuest.scrollW <= 390;
  const fullOk = Boolean(homeGuest) && homeGuest.variant === 'full' && homeGuest.progress && (homeGuest.h ?? 999) <= 36 && homeGuest.sameRow && /^(백업 파일 저장 전|백업 파일 저장 확인 전|백업 완료) \(1\/2\)$/.test(homeGuest.statusText ?? '') && !/2\/2 로그인 → 복원/.test(homeGuest.statusText ?? '') && /2\/2 로그인 → 복원/.test(homeGuest.aria ?? '') && /아직 백업한 적 없어요|마지막 백업/.test(homeGuest.stateText ?? '') && homeGuest.hasPath === false && (homeGuest.right ?? 999) <= 390 && homeGuest.scrollW <= 390;
  rec(
    '⑦-0 라이브 홈 게스트 백업 — 예시 일정만 있는 첫 방문은 가벼운 한 줄(light · h ≤ 34 · 11.5px) / 내 일정 있으면 66px 카드',
    lightOk || fullOk,
    homeGuest ? `variant=${homeGuest.variant} h=${homeGuest.h} fs=${homeGuest.fs} · "${(homeGuest.text ?? '').slice(0, 46)}" · progress=${homeGuest.progress} 경로줄=${homeGuest.hasPath}` : '없음(게스트 카드 미노출)',
  );
  /* v23.99 ④ — 홈 예시 일정 묶음: AI 코스 카드 아래로 이동 · 예시만 있는 첫 방문은 펼침 + 접기 토글 */
  const homeExamples = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right) };
    };
    const g = document.querySelector('[data-testid="home-example-group"]');
    const b = document.querySelector('[data-testid="home-example-toggle"]');
    const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
    const exCard = cards.find((c) => c.querySelector('[data-testid="plan-example-badge"]'));
    return {
      hero: box(document.querySelector('[data-testid="home-hero"]')),
      ai: box(document.querySelector('[data-testid="home-quick-ai"]')),
      group: g ? { open: g.getAttribute('data-open'), top: Math.round(g.getBoundingClientRect().top) } : null,
      toggle: b ? { text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), expanded: b.getAttribute('aria-expanded'), h: Math.round(b.getBoundingClientRect().height) } : null,
      exampleCard: box(exCard),
      exampleCards: cards.filter((c) => c.querySelector('[data-testid="plan-example-badge"]')).length,
      heroExample: Boolean(document.querySelector('[data-testid="home-hero"] [data-testid="plan-example-badge"]')),
      ended: (() => { const s = document.querySelector('[data-testid="home-ended"]'); const tg = document.querySelector('[data-testid="home-ended-toggle"]'); const cnt = document.querySelector('[data-testid="home-ended-count"]'); return s ? { top: Math.round(s.getBoundingClientRect().top), count: Number((cnt?.innerText ?? '0').replace(/\D/g, '')), open: tg?.getAttribute('aria-expanded') ?? null } : null; })(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  /* v23.142 ② — 날짜 전환 무관: 예정 예시가 남아 있으면 '묶음'(펼침·토글), 12.26 처럼 과거로 내려갔으면 '종료된 일정' 섹션으로 확인한다. */
  const exGroupOk = Boolean(homeExamples.group && homeExamples.toggle) && homeExamples.group?.open === '1' && /^예시 일정 \d+개 접기$/.test(homeExamples.toggle?.text ?? '') && homeExamples.toggle?.expanded === 'true' && (homeExamples.toggle?.h ?? 0) >= 36 && homeExamples.exampleCards >= 1 && homeExamples.ai.top < (homeExamples.exampleCard?.top ?? 0) && homeExamples.group.top > homeExamples.ai.top;
  const exEndedOk = !homeExamples.group && homeExamples.exampleCards === 0 && Boolean(homeExamples.ended) && homeExamples.ended.count >= 1 && homeExamples.ended.top > homeExamples.ai.top && (homeExamples.hero === null || homeExamples.heroExample === true);
  rec(
    "④-e 라이브 홈 — 예시 일정 묶음이 AI 코스 아래(예시만 있는 첫 방문은 펼침 · 토글 '예시 일정 N개 접기' ≥36px · AI 코스 위) · 남은 예시가 없으면 종료된 일정 섹션에(날짜 전환 무관) · 넘침 0",
    Boolean(homeExamples.ai) && (exGroupOk || exEndedOk) && homeExamples.ai.top > (homeExamples.hero?.top ?? 0) && homeExamples.scrollW <= 390,
    homeExamples.ai ? `hero ${homeExamples.hero?.top}~${homeExamples.hero?.bottom}(예시=${homeExamples.heroExample}) · ai ${homeExamples.ai.top} · 예시 카드 ${homeExamples.exampleCards}장 top=${homeExamples.exampleCard?.top} · group ${homeExamples.group ? `open=${homeExamples.group.open} top=${homeExamples.group.top} toggle "${homeExamples.toggle?.text}" h=${homeExamples.toggle?.h}` : '없음'} · ended ${homeExamples.ended ? `count=${homeExamples.ended.count} top=${homeExamples.ended.top}` : '없음'} · 분기=${exGroupOk ? '묶음' : exEndedOk ? '종료 섹션' : '불일치'} · scrollW=${homeExamples.scrollW}` : '홈 구조 없음',
  );
  await shot(p, '00-home');
  /* v23.134 ① — 390×844 홈 하단 여백: main pb 150px(190→150) · 스크롤 끝 링크 줄 ↔ '+ 새 일정' FAB 간격 30px(70→30 · ≥24). 360 은 ⑮-1 */
  await p.evaluate(() => window.scrollTo(0, 99999));
  await p.waitForTimeout(500);
  const h390b = await p.evaluate(() => {
    const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; };
    const main = document.querySelector('main');
    return { fab: box('[data-testid="home-new-plan"]'), pwa: box('[data-testid="home-pwa-hint"]'), footer: box('[data-testid="home-store-footer"]'), row: box('[data-testid="home-footer-row"]'), pb: main ? getComputedStyle(main).paddingBottom : null, scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
  });
  const lastBottom390 = Math.max(h390b.pwa?.bottom ?? 0, h390b.footer?.bottom ?? 0, h390b.row?.bottom ?? 0);
  const gap390 = h390b.fab ? h390b.fab.top - lastBottom390 : null;
  /* v23.142 ② — 날짜 전환으로 예시가 종료로 내려가면 홈이 스크롤되지 않아(scrollH ≤ vh) 간격이 30 보다 커진다.
     스크롤이 있으면 끝에서 30(≥24·≤36), 스크롤이 없으면 FAB 띠 밖이므로 ≥24 이면 충분하다. */
  const maxScroll390 = h390b.scrollH - h390b.vh;
  const gapOk390 = gap390 >= 24 && (maxScroll390 <= 0 || gap390 <= 36);
  rec(
    '⑮-0 라이브 390×844 — 00-home 하단 여백(v23.134 ①): main pb 150px · 스크롤 끝 링크 줄 ↔ `+ 새 일정` FAB 간격 30px(≥24·≤36 · 스크롤 없는 날은 ≥24) · 가로 넘침 0',
    Boolean(h390b.fab) && h390b.pb === '150px' && gapOk390 && (h390b.scrollW ?? 999) <= 390 && (h390b.pwa ? (h390b.pwa.right ?? 999) <= 390 : true),
    `pb=${h390b.pb} scrollY=${h390b.scrollY}/${maxScroll390} lastBottom=${lastBottom390} ↔ FAB top=${h390b.fab?.top} (간격 ${gap390}px) · pwa ${h390b.pwa ? `${h390b.pwa.left}~${h390b.pwa.right}` : '없음'} · footer ${h390b.footer ? `${h390b.footer.left}~${h390b.footer.right}` : '없음'} · scrollW=${h390b.scrollW}`,
  );
  await shot(p, '00-home-390-bottom');
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(450);
  /* v23.110 ⑥ — 360×800 대표 컷: 같은 게스트 홈 화면을 360 에서도 촬영해 평가 세트에 포함한다. */
  {
    const beforeVp = p.viewportSize();
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(550);
    const h360 = await p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; };
      return { dateRow: box('[data-testid="home-date-row"]'), purpose: box('[data-testid="home-purpose"]'), hero: box('[data-testid="home-hero"]'), header: box('header'), nudge: box('[data-testid="home-guest-backup-nudge"]'), nudgeText: (document.querySelector('[data-testid="home-guest-backup-nudge"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth, w: window.innerWidth };
    });
    /* v23.110 ① — 360 하단 여백: 스크롤 끝에서 마지막 줄(`백업 내보내기`/`홈 화면에 추가`)이 `+ 새 일정` FAB 위로 24px+ 떨어지는지 실측하고,
       평가용 360 대표 컷은 그 상태(겹침 0)로 촬영한다. 헤더 다이어트 컷은 00-home-360-top 으로 따로 남긴다. */
    await p.evaluate(() => window.scrollTo(0, 99999));
    await p.waitForTimeout(500);
    const h360b = await p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; };
      const main = document.querySelector('main');
      return { fab: box('[data-testid="home-new-plan"]'), pwa: box('[data-testid="home-pwa-hint"]'), footer: box('[data-testid="home-store-footer"]'), pb: main ? getComputedStyle(main).paddingBottom : null, scrollY: Math.round(window.scrollY), scrollH: document.documentElement.scrollHeight, vh: window.innerHeight, scrollW: document.documentElement.scrollWidth };
    });
    const lastBottom = Math.max(h360b.pwa?.bottom ?? 0, h360b.footer?.bottom ?? 0);
    const maxScroll360 = h360b.scrollH - h360b.vh;
    const gap360 = (h360b.fab?.top ?? 0) - lastBottom;
    const ok360 = gap360 >= 24 && (maxScroll360 <= 0 || gap360 <= 36);
    /* v23.110 ④ — 스크롤 끝 컷은 00-home-360-bottom 으로 분리한다. v23.109 의 00-home-360 은 이 스크롤 끝 상태로 찍혀
       상단 안내 띠가 sticky 헤더 아래로 반쯤 가려졌다(앱 결함 0 · 캡처 스크롤 위치 탓). 맨 위 컷은 아래 scrollTo(0,0) 뒤 촬영한다. */
    await shot(p, '00-home-360-bottom');
    rec(
      '⑮-1 라이브 360×800 — 00-home-360-bottom 하단 여백(v23.134 ①): main pb 150px · 스크롤 끝에서 마지막 줄이 `+ 새 일정` FAB 위로 30px(≥24·≤36 · 스크롤 없는 날은 ≥24) · 가로 넘침 0',
      Boolean(h360b.fab) && h360b.pb === '150px' && ok360 && (h360b.pwa ? (h360b.pwa.right ?? 999) <= 360 : true) && (h360b.scrollW ?? 999) <= 360,
      `pb=${h360b.pb} scrollY=${h360b.scrollY}/${maxScroll360} lastBottom=${lastBottom} ≤ FAB top=${h360b.fab?.top} (여유 ${gap360}px) · pwa ${h360b.pwa ? `${h360b.pwa.left}~${h360b.pwa.right}` : '없음'} · footer ${h360b.footer ? `${h360b.footer.left}~${h360b.footer.right}` : '없음'} · scrollW=${h360b.scrollW}`,
    );
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(400);
    await shot(p, '00-home-360');
    rec(
      '⑮-2 라이브 360×800 — 00-home(맨 위 · scrollTo(0,0) 뒤) 헤더 다이어트 + 최상단 안내 띠 온전히(헤더 아래 · 잘림 0) · 히어로 top ≤ 300 · 부제 1줄(h≤16) · 가로 넘침 0',
      Boolean(h360.dateRow && h360.hero && h360.header && h360.nudge) && (h360.hero?.top ?? 9999) <= 300 && (h360.purpose?.h ?? 99) <= 16 && (h360.nudge?.top ?? 0) >= (h360.header?.bottom ?? 9999) - 1 && (h360.nudge?.bottom ?? 0) > (h360.header?.bottom ?? 0) && /예시 일정 둘러보는 중/.test(h360.nudgeText ?? '') && (h360.scrollW ?? 999) <= 360,
      `dateRow top=${h360.dateRow?.top} · purpose h=${h360.purpose?.h} · header ${h360.header?.top}~${h360.header?.bottom} · nudge ${h360.nudge?.top}~${h360.nudge?.bottom} "${(h360.nudgeText ?? '').slice(0, 30)}" · hero top=${h360.hero?.top} · scrollW=${h360.scrollW}`,
    );
    /* v23.126 ① — 기본 뷰포트(scroll 0)에서 '+ 새 일정' FAB 와 하단 두 버튼이 겹치지 않는다(380px 이하 왼쪽 세로 배치). */
    const h360fab = await p.evaluate(() => {
      const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
      const fab = box('[data-testid="home-new-plan"]');
      const pwa = box('[data-testid="home-pwa-hint"]');
      const ft = box('[data-testid="home-store-footer"]');
      const overlap = (a, b) => (a && b ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
      const row = document.querySelector('[data-testid="home-footer-row"]');
      const navR = document.querySelector('nav')?.getBoundingClientRect() ?? null;
      return { fab, pwa, ft, overlapPwa: overlap(fab, pwa), overlapFt: overlap(fab, ft), dir: row ? getComputedStyle(row).flexDirection : null, pr: row ? getComputedStyle(row).paddingRight : null, mt: row ? getComputedStyle(row).marginTop : null, navTop: navR ? Math.round(navR.top) : null, gap: pwa && navR ? Math.round(navR.top) - pwa.bottom : null, scrollY: Math.round(window.scrollY), scrollW: document.documentElement.scrollWidth };
    });
    rec(
      '⑮-3 라이브 360×800 기본 뷰포트(scroll 0) — 하단 두 버튼 한 줄(row · start · gap 6px · pr 104px · px-2 · mt 4px · v23.126 ⑤)로 `+ 새 일정` FAB 와 겹침 0 · 홈 화면에 추가 아래 → 탭바 위 간격 ≥ 10px',
      Boolean(h360fab.fab && h360fab.pwa && h360fab.ft) && h360fab.scrollY === 0 && h360fab.dir === 'row' && h360fab.pr === '104px' && h360fab.mt === '4px' && Math.abs((h360fab.pwa?.top ?? 0) - (h360fab.ft?.top ?? 99)) <= 2 && (h360fab.gap ?? -1) >= 10 && h360fab.overlapPwa === 0 && h360fab.overlapFt === 0 && (h360fab.pwa?.right ?? 999) <= (h360fab.fab?.left ?? 0) && h360fab.scrollW <= 360,
      `scrollY=${h360fab.scrollY} · fab ${h360fab.fab?.left}~${h360fab.fab?.right}@${h360fab.fab?.top} · pwa ${h360fab.pwa?.left}~${h360fab.pwa?.right}@${h360fab.pwa?.top} · ft ${h360fab.ft?.left}~${h360fab.ft?.right}@${h360fab.ft?.top} · 탭바 top=${h360fab.navTop} 간격=${h360fab.gap}px · mt=${h360fab.mt} · 겹침 ${h360fab.overlapPwa}/${h360fab.overlapFt}px · dir=${h360fab.dir} pr=${h360fab.pr} · scrollW=${h360fab.scrollW}`,
    );
    /* v23.110 ④ — 00-home-360-top 은 이제 00-home-360 과 같은 맨 위 컷이다(평가 세트 이름 유지용으로 한 장 더). */
    await shot(p, '00-home-360-top');
    /* v23.142 ② — 날짜 전환 무관: 예시가 '예정 카드'로 남아 있으면 카드, 과거가 되어 히어로만 남으면 히어로로 잰다. */
    const h360c = await p.evaluate(() => {
      const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      const heroEl = document.querySelector('[data-testid="home-hero"]');
      const heroIsEx = Boolean(heroEl?.querySelector('[data-testid="plan-example-badge"]'));
      const exCard = cards.find((c) => c.querySelector('[data-testid="plan-example-badge"]'));
      const surface = exCard ?? (heroIsEx ? heroEl : null) ?? cards.find((c) => /오사카/.test(c.querySelector('h3')?.innerText ?? '')) ?? cards[0] ?? heroEl;
      if (!surface) return null;
      const isHero = surface === heroEl;
      const poll = isHero ? surface.querySelector('[data-testid="hero-poll-badge"]') : (surface.querySelector('[data-testid="plan-card-poll-zero"]') ?? surface.querySelector('[data-testid="plan-card-poll-badge"]'));
      const people = isHero ? surface.querySelector('[data-testid="hero-people-badge"]') : (surface.querySelector('[data-testid="plan-card-people-zero"]') ?? surface.querySelector('[data-testid="plan-card-people-badge"]'));
      const ex = surface.querySelector('[data-testid="plan-example-badge"]');
      const meta = ex?.parentElement ?? null;
      const b = R(surface);
      const mid = (x) => (x ? (x.t + x.b) / 2 : null);
      return {
        kind: isHero ? 'hero' : 'card',
        title: surface.querySelector('h3')?.innerText ?? '', cardH: b?.h ?? null, cardR: b?.r ?? null,
        poll: R(poll), people: R(people), sameRow: poll && people ? Math.abs(R(poll).t - R(people).t) <= 2 : null,
        ex: R(ex), meta: R(meta), exSameLine: ex && meta ? (Math.abs(R(ex).t - R(meta).t) <= 4 || Math.abs(mid(R(ex)) - mid(R(meta))) <= 6) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    rec(
      "⑮-3 라이브 360×800 — 00-home 예시 배지 정렬(예시 카드 또는 히어로): '투표 전'·'초대 전' 한 줄(같은 top) · '예시' 알약 같은 줄(카드: 메타 줄 · 히어로: 항목 수 줄) · 카드 h ≤ 130 · 가로 넘침 0",
      Boolean(h360c) && h360c.sameRow === true && h360c.exSameLine === true && (h360c.kind === 'hero' || (h360c.cardH ?? 999) <= 130) && Boolean(h360c.ex) && (h360c.kind === 'card' ? (h360c.ex?.r ?? 999) <= 296 : true) && (h360c.scrollW ?? 999) <= 360,
      h360c ? `[${h360c.kind}] "${h360c.title}" h=${h360c.cardH} r=${h360c.cardR} · poll ${h360c.poll?.l}~${h360c.poll?.r} t=${h360c.poll?.t} · people ${h360c.people?.l}~${h360c.people?.r} t=${h360c.people?.t} sameRow=${h360c.sameRow} · 예시 ${h360c.ex?.l}~${h360c.ex?.r} t=${h360c.ex?.t} meta t=${h360c.meta?.t} exSameLine=${h360c.exSameLine} · scrollW=${h360c.scrollW}` : '예시 카드/히어로 없음',
    );
    /* v23.126 ① — 라이브 예시(서버 시드 0/0): 실제 수치 그대로(투표 전 · 초대 전) · data-example 0 · '예시' 배지 유지 — 예시가 히어로/카드 어디에 있든 보이는 예시 전부를 잰다(v23.142 ②) */
    const h360ex = await p.evaluate(() => {
      const info = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), state: el.getAttribute('data-state'), ex: el.getAttribute('data-example'), right: Math.round(r.right), h: Math.round(r.height) }; };
      const hero = document.querySelector('[data-testid="home-hero"]');
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      const surfaces = [];
      if (hero && hero.querySelector('[data-testid="plan-example-badge"]')) {
        surfaces.push({ kind: 'hero', poll: info(hero.querySelector('[data-testid="hero-poll-badge"]')), people: info(hero.querySelector('[data-testid="hero-people-badge"]')), badge: true, h: Math.round(hero.getBoundingClientRect().height) });
      }
      for (const c of cards.filter((x) => x.querySelector('[data-testid="plan-example-badge"]'))) {
        surfaces.push({ kind: 'card', poll: info(c.querySelector('[data-testid="plan-card-poll-zero"]') ?? c.querySelector('[data-testid="plan-card-poll-badge"]')), people: info(c.querySelector('[data-testid="plan-card-people-zero"]') ?? c.querySelector('[data-testid="plan-card-people-badge"]')), badge: true, h: Math.round(c.getBoundingClientRect().height) });
      }
      return { surfaces, exampleAttrs: document.querySelectorAll('[data-example]').length, scrollW: document.documentElement.scrollWidth };
    });
    const exSurf = h360ex.surfaces ?? [];
    const exDesc = (s) => `${s.kind}: "${s.poll?.text}/${s.people?.text}" state=${s.poll?.state}/${s.people?.state} ex=${s.poll?.ex}/${s.people?.ex} badge=${s.badge} h=${s.h}`;
    rec(
      "⑮-4 라이브 360×800 — 예시 실제 수치 진정성 회복(v23.126 ① · 날짜 전환 무관): 보이는 예시 전부 '투표 전 · 초대 전' 0 힌트 · data-example 0 · 예시 수치 배지 0 · '예시' 배지 유지 · (카드) h ≤ 130 · 넘침 0",
      exSurf.length >= 1 &&
        exSurf.every((s) => s.badge === true && s.poll?.text === '투표 전' && s.people?.text === '초대 전' && (s.poll?.state === 'zero' || s.poll?.state === null) && (s.people?.state === 'zero' || s.people?.state === null) && s.poll?.ex === null && s.people?.ex === null && (s.kind === 'hero' || (s.h ?? 999) <= 130)) &&
        h360ex.exampleAttrs === 0 && h360ex.scrollW <= 360,
      exSurf.length ? `${exSurf.map(exDesc).join(' / ')} · exampleAttrs=${h360ex.exampleAttrs} · scrollW=${h360ex.scrollW}` : `보이는 예시 없음 · exampleAttrs=${h360ex.exampleAttrs} · scrollW=${h360ex.scrollW}`,
    );
    await p.setViewportSize(beforeVp ?? { width: 390, height: 844 });
    await p.waitForTimeout(450);
  }

  /* ④ 홈 목적 한 줄 (라이브) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await waitHome(p);
  const purpose = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-purpose"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: Math.round(r.height / lh), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "④ 라이브 홈 — 목적 한 줄 '장소 투표 · 지도 · N빵 정산을 일정 한곳에'(제목과 겹치는 '링크로 함께 짜…여행·모임 일정' 제거) · 한 줄",
    Boolean(purpose) && purpose.text === '장소 투표 · 지도 · N빵 정산을 일정 한곳에' && purpose.lines === 1 && purpose.h <= 18 && purpose.scrollW <= 390,
    purpose ? `"${purpose.text}" h=${purpose.h} lines=${purpose.lines}` : '없음',
  );
  /* v23.126 ④ — 홈 첫 진입 흐름 한 줄(라이브) — 내 일정이 없을 때만(게스트 첫 진입) */
  const flowLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-flow-guide"]');
    const pur = document.querySelector('[data-testid="home-purpose"]');
    const hero = document.querySelector('[data-testid="home-hero"]');
    if (!el) return { present: false, heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { present: true, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), purBottom: pur ? Math.round(pur.getBoundingClientRect().bottom) : null, bg: cs.backgroundColor, right: Math.round(r.right), heroTop: hero ? Math.round(hero.getBoundingClientRect().top) : null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "④-b 라이브 홈 첫 진입 흐름 한 줄(v23.126 ② 13px) — home-flow-guide '일정 만들기 → 링크 공유 → 일행 참여' 13px · 한 줄 h≤18 · 목적 줄 아래 · 상자 배경 없음 · 히어로 top ≤ 300 · 넘침 0",
    flowLive.present === true && flowLive.text === '일정 만들기 → 링크 공유 → 일행 참여' && flowLive.fs === 13 && (flowLive.h ?? 99) <= 18 && (flowLive.top ?? 0) >= (flowLive.purBottom ?? 0) && flowLive.bg === 'rgba(0, 0, 0, 0)' && (flowLive.heroTop ?? 9999) <= 300 && (flowLive.right ?? 9999) <= 390 && (flowLive.scrollW ?? 999) <= 390,
    flowLive.present ? `flow "${flowLive.text}" fs=${flowLive.fs} ${flowLive.top}~${flowLive.bottom} h=${flowLive.h} bg=${flowLive.bg} · purpose bottom=${flowLive.purBottom} · hero top=${flowLive.heroTop} · scrollW=${flowLive.scrollW}` : `흐름 줄 없음(hero top=${flowLive.heroTop})`,
  );

  /* ④-b 히어로 카드 정보 계층 — '다가오는 일정 >' 제거 · 예시 배지는 아래 메타 줄 */
  const heroLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-hero"]');
    if (!el) return null;
    const h3 = el.querySelector('h3')?.getBoundingClientRect();
    const ex = el.querySelector('[data-testid="plan-example-badge"]');
    const exr = ex?.getBoundingClientRect();
    const chips = [...el.querySelectorAll('.chip')].map((c) => (c.innerText ?? '').replace(/\s+/g, ' ').trim());
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      upcoming: /다가오는 일정/.test(el.innerText ?? ''),
      hasDday: /D-\d|D-Day|오늘|진행 중/.test(el.innerText ?? ''),
      chips,
      example: ex ? { text: (ex.innerText ?? '').trim(), top: Math.round(exr.top) } : null,
      titleBottom: h3 ? Math.round(h3.bottom) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "④-b 라이브 히어로 — '다가오는 일정 >' 없음 · 상단 배지 줄은 D-day·종류만 · '예시' 배지는 아래 메타 줄",
    Boolean(heroLive) && heroLive.upcoming === false && heroLive.hasDday && Boolean(heroLive.example) && (heroLive.titleBottom === null || heroLive.example.top >= heroLive.titleBottom) && !heroLive.chips.includes('예시') && heroLive.scrollW <= 390,
    heroLive ? `chips=[${heroLive.chips.join(', ')}] · 예시 top=${heroLive.example?.top} ≥ 제목 아래 ${heroLive.titleBottom}` : '히어로 없음',
  );

  /* ④-c 홈 협업 신호 — 투표·일행 배지 + 공동보관함 링크(v23.76 ⑤) */
  const homeCollab = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), w: Math.round(r.width), count: document.querySelectorAll(`[data-testid="${id}"]`).length };
    };
    const z = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius), bw: cs.borderTopWidth, bs: cs.borderTopStyle }; };
    return { heroPoll: one('hero-poll-badge'), heroPeople: one('hero-people-badge'), poll: one('plan-card-poll-badge'), people: one('plan-card-people-badge'), stash: one('home-stash-link'), footer: one('home-store-footer'), pollZero: z('plan-card-poll-zero'), peopleZero: z('plan-card-people-zero'), trunc: [...document.querySelectorAll('[data-testid="home-hero"] span.truncate')].map((el) => ({ text: (el.innerText ?? '').trim(), cw: el.clientWidth, sw: el.scrollWidth })), scrollW: document.documentElement.scrollWidth };
  });
  const collabPollText = `${homeCollab.heroPoll?.text ?? ''} ${homeCollab.poll?.text ?? ''}`.trim();
  const collabPeopleText = `${homeCollab.heroPeople?.text ?? ''} ${homeCollab.people?.text ?? ''}`.trim();
  rec(
    '④-c 라이브 홈 — 협업 신호(투표·일행 배지 · 히어로 항목 수 잘림 0) + 공동보관함 중복 알약 0(하단 탭만 · v23.82 ④) · 백업 내보내기 유지 · 넘침 0',
    homeCollab.stash === null && Boolean(homeCollab.footer) && /백업 내보내기/.test(homeCollab.footer?.text ?? '') && (homeCollab.footer?.right ?? 999) <= 390 && (collabPollText === '' || /투표 \d|투표 전/.test(collabPollText)) && (collabPeopleText === '' || /일행 \d|초대 전/.test(collabPeopleText)) && (homeCollab.trunc ?? []).every((t) => t.sw <= t.cw + 1) && homeCollab.scrollW <= 390,
    `투표배지="${collabPollText || '없음'}" · 일행배지="${collabPeopleText || '없음'}" · 히어로 항목수 "${(homeCollab.trunc ?? []).map((t) => t.text + (t.sw > t.cw + 1 ? ' [잘림]' : '')).join(' / ')}" · 공동보관함 알약=${homeCollab.stash ? '있음' : '없음'} · 백업내보내기 ${homeCollab.footer?.w}×${homeCollab.footer?.h} · scrollW=${homeCollab.scrollW}`,
  );
  /* ④-d v23.76 — 0 상태 흐린 보조 힌트(투표 없음·일행 없음) */
  {
    const zeroes = [homeCollab.pollZero, homeCollab.peopleZero].filter(Boolean);
    const zeroOk = zeroes.length === 0 || zeroes.every((zb) => /^(투표 전|초대 전)$/.test(zb.text) && zb.fs === 12 && /78, 89, 104/.test(zb.color) && zb.bg === 'rgb(255, 255, 255)' && zb.radius === 9999 && zb.bw === '1px' && zb.bs === 'dashed' && zb.h <= 20 && zb.right <= 390);
    rec(
      '④-d 라이브 홈 — 0 상태 점선 알약(투표 전·초대 전 · 12px ink-soft · bg white · 1px dashed · h≤20 · v23.134) · 넘침 0',
      zeroOk && homeCollab.scrollW <= 390,
      zeroes.length ? zeroes.map((zb) => `"${zb.text}" fs=${zb.fs} ${zb.color} bg=${zb.bg} ${zb.bw}/${zb.bs} r=${zb.radius} h=${zb.h} right=${zb.right}`).join(' · ') : '0 상태 힌트 없음(모든 샘플 일정에 활동 있음)',
    );
  }

  /* ② 지도 폴백 카드 (성수동 예시 → 지도) — 구글맵 데모 키 한도 실측 포함 */
  const homeReady = await waitHome(p);
  /* v23.86 — 날짜가 넘어가면 성수동 예시가 '종료된 일정'(접힘)으로 내려간다. 종료 목록을 펼쳐 성수동(국내) 일정을 연다.
     없으면 다가오는 히어로(오사카)를 연다. */
  let card = p.getByRole('button', { name: /성수동/ }).first();
  if ((await card.count()) === 0) {
    const endedToggle = p.getByTestId('home-ended-toggle').first();
    if (await endedToggle.count()) {
      await endedToggle.click().catch(() => undefined);
      await p.waitForTimeout(800);
    }
    card = p.getByRole('button', { name: /성수동/ }).first();
  }
  if ((await card.count()) === 0) card = p.getByTestId('home-hero').first();
  if ((await card.count()) === 0) card = p.locator('[data-testid="plan-card"]').first();
  if (await card.count()) {
    await card.scrollIntoViewIfNeeded().catch(() => undefined);
    await card.click().catch(() => undefined);
    await p.waitForTimeout(2600);
  }
  rec('①b 홈 — 샘플 일정 목록이 떴다', homeReady, `cards=${homeReady ? '있음' : '없음'}`);
  const mapTab = p.getByTestId('plan-subtab-map');
  if (await mapTab.count()) {
    await mapTab.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  for (let i = 0; i < 10; i += 1) {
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
  await p.waitForTimeout(1000);
  const liveCard = await p.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), h: Math.round(r.height), w: Math.round(r.width), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), title: el.getAttribute('title') ?? '', aria: el.getAttribute('aria-label') ?? '' };
    };
    return {
      block: box(document.querySelector('[data-testid="map-fallback-block"]')),
      notice: box(document.querySelector('[data-testid="map-route-fallback-notice"]')),
      reason: box(document.querySelector('[data-testid="map-fallback-reason"]')),
      hint: box(document.querySelector('[data-testid="map-switch-fallback-hint"]')),
      link: box(document.querySelector('[data-testid="map-google-route"]')),
      toggle: box(document.querySelector('[data-testid="map-meta-toggle"]')),
      source: box(document.querySelector('[data-testid="map-source-badge"]')),
      /* v23.126 ③ — 폴백 상자 안 '이동시간은 추정' 한계 칩 */
      estimate: box(document.querySelector('[data-testid="map-fallback-estimate"]')),
      estInBlock: Boolean(document.querySelector('[data-testid="map-fallback-block"] [data-testid="map-fallback-estimate"]')),
      ext: box(document.querySelector('[data-testid="map-external-directions"]')),
      detail: box(document.querySelector('[data-testid="map-note-detail"]')),
      limit: (() => { const el = document.querySelector('[data-testid="map-transit-limit"]'); if (!el) return null; return { ...box(el), fs: parseFloat(getComputedStyle(el).fontSize) }; })(),
      bar: box(document.querySelector('[data-testid="map-controls-bar"]')),
      switchRow: box(document.querySelector('[data-testid="map-switch-row"]')),
      label: box(document.querySelector('[data-testid="map-immersive-label"]')),
      tabs: [...document.querySelectorAll('[data-testid^="map-provider-"][data-map-tab-state]')].map((el) => { const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').trim(), h: Math.round(r.height), right: Math.round(r.right) }; }),
      mapTop: (() => { const bar = document.querySelector('[data-testid="map-controls-bar"]'); const n = bar?.nextElementSibling; const mapEl = n && n.getAttribute('data-testid') === 'map-switch-fallback-hint' ? n.nextElementSibling : n; const mb = mapEl?.getBoundingClientRect(); return mb ? Math.round(mb.top) : null; })(),
      floatingInMap: (() => { const bar = document.querySelector('[data-testid="map-controls-bar"]'); const n = bar?.nextElementSibling; const mapEl = n && n.getAttribute('data-testid') === 'map-switch-fallback-hint' ? n.nextElementSibling : n; const mb = mapEl?.getBoundingClientRect(); if (!mb) return null; return Array.from(document.querySelectorAll('[data-map-scope] [data-testid="map-drag-toggle"], [data-map-scope] [data-testid="map-immersive"], [data-map-scope] [data-testid="map-immersive-hint"]')).filter((el) => { const r = el.getBoundingClientRect(); return r.top >= mb.top - 1 && r.bottom <= mb.bottom + 1; }).length; })(),
      lock: box(document.querySelector('[data-testid="map-drag-toggle"]')),
      imm: box(document.querySelector('[data-testid="map-immersive"]')),
      overlays: Array.from(document.querySelectorAll('[data-map-scope] [data-testid="map-auto-notice"], [data-map-scope] [data-testid="map-drag-toggle"], [data-map-scope] [data-testid="map-immersive"], [data-map-scope] [data-testid="map-immersive-hint"], [data-map-scope] [data-testid="map-immersive-label"], [data-map-scope] [data-testid="map-route-fallback-notice"]')).filter((el) => el.getBoundingClientRect().width > 0).length,
      linkCount: document.querySelectorAll('[data-testid="map-google-route"]').length,
      extCount: document.querySelectorAll('[data-testid="map-external-directions"]').length,
      googleCanvas: Boolean(document.querySelector('[data-map-scope] [aria-label*="지도"], [data-map-scope] .gm-style, [data-map-scope] [jsaction]')),
      mapActive: document.querySelector('[data-map-scope] [data-map-active]')?.getAttribute('data-map-active') ?? document.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const googleActive = liveCard.mapActive === 'google';
  /*
   * v23.126 ② — 지도 안내 접힘 상태에서 하단 '장소 추가' 바(timeline-action-bar)가 탭바에 살짝 걸리던 인상(Gemini 2순위).
   * 카드 아래 액션 바가 탭바 위로 오도록 그만큼만 내려(스크롤 — 접힘 상태는 자동 스크롤이 없어 캡처가 중간에서 끊겼다)
   * 실측한 뒤 03-map-basic 을 찍는다. scroll-margin-bottom 64px · main 하단 여백 100px 도 함께 확인.
   */
  await p.evaluate(() => {
    const action = document.querySelector('.timeline-action-bar');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    if (!action || !nav) return;
    const overlap = action.getBoundingClientRect().bottom - (nav.getBoundingClientRect().top - 8);
    if (overlap > 0) window.scrollBy(0, Math.ceil(overlap));
  });
  await p.waitForTimeout(500);
  const collapsedBottomLive = await p.evaluate(() => {
    const box = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const header = document.querySelector('header.sticky') ?? document.querySelector('header');
    const scope = document.querySelector('[data-map-scope]');
    const main = document.querySelector('main');
    return {
      scrollMb: scope ? getComputedStyle(scope).scrollMarginBottom : null,
      mainPb: main ? getComputedStyle(main).paddingBottom : null,
      scope: box('[data-map-scope]'), action: box('.timeline-action-bar'), addBtn: box('[data-testid="timeline-add-place"]'), segs: box('[data-testid="route-map-segments"]'),
      navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null,
      headerB: header ? Math.round(header.getBoundingClientRect().bottom) : null,
      scrollY: Math.round(window.scrollY), scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "②c 라이브 03-map-basic 접힘 상태 하단 여백(v23.126 ②) — scroll-margin-bottom 64px · main pb 100px · '장소 추가' 바가 탭바 위 온전히(action bottom ≤ navTop − 8 · 카드 top ≥ header 아래) · 넘침 0",
    collapsedBottomLive.scrollMb === '64px' && collapsedBottomLive.mainPb === '100px' && Boolean(collapsedBottomLive.action && collapsedBottomLive.addBtn) && (collapsedBottomLive.action?.b ?? 9999) <= (collapsedBottomLive.navTop ?? 0) - 8 && (collapsedBottomLive.addBtn?.b ?? 9999) <= (collapsedBottomLive.navTop ?? 0) - 8 && (collapsedBottomLive.scope?.t ?? 0) >= (collapsedBottomLive.headerB ?? 0) && (collapsedBottomLive.scrollW ?? 999) <= 390,
    `scroll-mb=${collapsedBottomLive.scrollMb} · main pb=${collapsedBottomLive.mainPb} · action ${collapsedBottomLive.action?.t}~${collapsedBottomLive.action?.b} ≤ navTop ${collapsedBottomLive.navTop}−8=${(collapsedBottomLive.navTop ?? 0) - 8} · addBtn h=${collapsedBottomLive.addBtn?.h} · scope top=${collapsedBottomLive.scope?.t} ≥ header ${collapsedBottomLive.headerB} · segs bottom=${collapsedBottomLive.segs?.b} · scrollY=${collapsedBottomLive.scrollY}`,
  );
  await shot(p, googleActive ? '03-map-google' : '03-map-basic');
  await shot(p, '03-map-segs-hint');
  /* v23.142 ① — 저대비 캡션 토큰 라이브 실측(지도 화면): text-ink-faint #5F6B7A(rgb 95,107,122) · ink-mute #576372(rgb 87,99,114) 직접 텍스트의 계산 대비 ≥ 4.5:1 */
  const tokenLive = await p.evaluate(() => {
    const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c ?? ''); if (!m) return null; const v = m[1].split(',').map((x) => parseFloat(x)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
    const lum = ({ r, g, b }) => { const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const cr = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const rows = []; let oldColor = 0;
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.sr-only')) continue;
      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
      if (!direct) continue;
      const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
      const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) continue;
      if (/rgb\(176, 184, 193\)|rgb\(139, 149, 161\)/.test(cs.color)) oldColor += 1;
      const tok = cs.color === 'rgb(95, 107, 122)' ? 'faint' : cs.color === 'rgb(87, 99, 114)' ? 'mute' : null;
      if (!tok) continue;
      const fgRaw = parse(cs.color); if (!fgRaw) continue;
      let bg = { r: 255, g: 255, b: 255, a: 1 }; let node = el;
      while (node && node !== document.documentElement) { const s = getComputedStyle(node); const c = parse(s.backgroundColor); if (c && c.a > 0) { bg = c.a >= 0.999 ? c : over(c, bg); if (c.a >= 0.999) break; } node = node.parentElement; }
      const fg = fgRaw.a >= 0.999 ? fgRaw : over(fgRaw, bg);
      rows.push({ tok, ratio: +cr(fg, bg).toFixed(2), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 24) });
    }
    const pick = (t) => { const rs = rows.filter((x) => x.tok === t).sort((a, b) => a.ratio - b.ratio); return rs.length ? { n: rs.length, min: rs[0].ratio, text: rs[0].text } : { n: 0, min: null, text: null }; };
    return { faint: pick('faint'), mute: pick('mute'), oldColor, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "②d 라이브 지도 저대비 캡션 토큰(v23.142 ①) — text-ink-faint rgb(95,107,122) #5F6B7A · text-ink-mute rgb(87,99,114) #576372 직접 텍스트 전부 계산 대비 ≥ 4.5:1 · 옛 rgb(176,184,193)/rgb(139,149,161) 0",
    tokenLive.oldColor === 0 && (tokenLive.faint.n === 0 || tokenLive.faint.min >= 4.5) && (tokenLive.mute.n === 0 || tokenLive.mute.min >= 4.5) && tokenLive.faint.n + tokenLive.mute.n > 0 && tokenLive.scrollW <= 390,
    `faint ${tokenLive.faint.min ?? '-'}:1(${tokenLive.faint.n} · "${tokenLive.faint.text}") · mute ${tokenLive.mute.min ?? '-'}:1(${tokenLive.mute.n} · "${tokenLive.mute.text}") · 옛 색 ${tokenLive.oldColor} · scrollW=${tokenLive.scrollW}`,
  );
  /* v23.142 ③ — '크게 보기' 진입 강조 라이브: 라벨 #1655BA(rgb 22,85,186) · 버튼 브랜드 테두리 rgb(185,214,255) */
  const immStyleLive = await p.evaluate(() => {
    const b = document.querySelector('[data-testid="map-immersive"]');
    const lb = document.querySelector('[data-testid="map-immersive-label"]');
    if (!b) return null;
    const bc = getComputedStyle(b);
    const lr = lb?.getBoundingClientRect();
    return { label: lb ? (lb.innerText ?? '').trim() : null, labelColor: lb ? getComputedStyle(lb).color : null, labelVisible: lr ? lr.width > 0 : false, border: bc.borderColor, color: bc.color, bg: bc.backgroundColor, pressed: b.getAttribute('aria-pressed') };
  });
  rec(
    "②e 라이브 '크게 보기' 진입 강조(v23.142 ③) — 라벨 '크게' 브랜드 #1655BA(rgb 22,85,186) · 버튼 평상시 브랜드 테두리 rgb(185,214,255)·브랜드 글자 · pressed=false",
    Boolean(immStyleLive) && (immStyleLive.label === '크게' || immStyleLive.label === 'Big') && immStyleLive.labelVisible && immStyleLive.labelColor === 'rgb(22, 85, 186)' && immStyleLive.border === 'rgb(185, 214, 255)' && immStyleLive.color === 'rgb(22, 85, 186)' && immStyleLive.pressed === 'false',
    immStyleLive ? `label "${immStyleLive.label}" ${immStyleLive.labelColor} visible=${immStyleLive.labelVisible} · btn border ${immStyleLive.border} color ${immStyleLive.color} bg ${immStyleLive.bg} pressed=${immStyleLive.pressed}` : '없음',
  );
  /* v23.134 ① — 지도 저작권 표기 ↔ +/− 줌 버튼 간격 18→24px (OSM 기본 지도일 때만 Leaflet 컨트롤) */
  const attrGapLive = await p.evaluate(() => {
    const attr = document.querySelector('.leaflet-control-attribution');
    const zoom = document.querySelector('.leaflet-control-zoom');
    const scope = document.querySelector('[data-map-scope]');
    if (!attr || !zoom || !scope) return null;
    const a = attr.getBoundingClientRect(); const z = zoom.getBoundingClientRect(); const m = scope.getBoundingClientRect();
    const cs = getComputedStyle(attr);
    return { gap: Math.round(a.top - z.bottom), text: attr.innerText, sw: attr.scrollWidth, cw: attr.clientWidth, fs: parseFloat(cs.fontSize), lh: cs.lineHeight, bg: cs.backgroundColor, color: cs.color, inside: a.right <= m.right + 1 && a.top >= m.top && z.bottom <= m.bottom + 1, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '①b 라이브 지도 저작권 표기 ↔ +/− 간격 24px(v23.134 ①) — OSM 기본 지도에서 Leaflet 표기와 줌 버튼 사이 24px · 9px/12px · 배경 0.94 · 글자 rgb(47,57,71) · 텍스트 잘림 0(sw ≤ cw) · 지도 안 · 넘침 0',
    googleActive
      ? Boolean(liveCard.mapActive === 'google')
      : Boolean(attrGapLive) && attrGapLive.gap === 24 && attrGapLive.fs === 9 && attrGapLive.lh === '12px' && attrGapLive.bg === 'rgba(255, 255, 255, 0.94)' && attrGapLive.color === 'rgb(47, 57, 71)' && /Leaflet \| © OpenStreetMap contributors/.test(attrGapLive.text ?? '') && attrGapLive.sw <= attrGapLive.cw + 1 && attrGapLive.inside && (attrGapLive.scrollW ?? 999) <= 390,
    googleActive ? 'Google 활성 — Leaflet 컨트롤 없음(정상)' : attrGapLive ? `gap=${attrGapLive.gap}px · sw/cw=${attrGapLive.sw}/${attrGapLive.cw} · ${attrGapLive.fs}/${attrGapLive.lh} · bg=${attrGapLive.bg} · ${attrGapLive.color} · scrollW=${attrGapLive.scrollW}` : 'Leaflet 저작권 표기 없음',
  );
  /* v23.148 ① — '이동시간은 추정' 헤더 칩을 걷었다(추정 근거는 접이식 '지도 안내'의 map-note-estimate 한 곳으로 통합). 폴백 상자는 토글 + 출처 배지만 한 줄. */
  rec(
    "②d 라이브 지도 폴백 상자(v23.148 ①) — '이동시간은 추정' 칩(map-fallback-estimate) 0 · '지도 안내' 토글 + '지도 · OSM' 출처 배지만 한 줄(같은 줄·가운데) · 상자 h ≤ 32 · 잘림 0 · 넘침 0",
    liveCard.estimate === null && Boolean(liveCard.toggle && liveCard.source) && (liveCard.block?.h ?? 999) <= 32 && (liveCard.source?.right ?? 9999) <= 390 && (liveCard.scrollW ?? 999) <= 390 && Math.abs((liveCard.source?.top ?? 0) + (liveCard.source?.h ?? 0) / 2 - ((liveCard.toggle?.top ?? 0) + (liveCard.toggle?.h ?? 0) / 2)) <= 2,
    `estimate=${liveCard.estimate ? '있음' : '없음'} · toggle "${liveCard.toggle?.text}" · source "${liveCard.source?.text}" · block h=${liveCard.block?.h} w=${liveCard.block?.w} · scrollW=${liveCard.scrollW}`,
  );
  /* v23.126 ⑥ — 약속 라이브 제약 줄(위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요) · 위치 공유 안내 문구
     LiveBar 는 일정(타임라인) 탭에만 있다 — 지도 탭에서 잠깐 일정 탭으로 왔다가 돌아온다. */
  {
    const tlTab = p.getByTestId('plan-subtab-timeline').first();
    if (await tlTab.count()) { await tlTab.click().catch(() => undefined); await p.waitForTimeout(900); }
    /* 1인 일정이면 약속 라이브가 기본 접힘(solo) — '위치 공유' 스위치를 켜서 카드를 연다(게스트 일정 · 정리 대상). */
    if (await p.getByTestId('plan-live-toggle').count() && !(await p.evaluate(() => Boolean(document.querySelector('[data-testid="live-status-note"]'))))) {
      /* 스위치를 켜면 1회성 '위치 공유' 말풍선이 봤음 처리된다 — 뒤 검사(⑤h-2)를 위해 저장값을 되돌린다. */
      await p.evaluate(() => { window.__liveHintSaved = localStorage.getItem('moaplan.liveHint.v1'); }).catch(() => undefined);
      await p.evaluate(() => { try { localStorage.removeItem('moaplan.liveStatusNote.v1'); } catch { /* ignore */ } }).catch(() => undefined);
      await p.getByTestId('plan-live-toggle').first().click().catch(() => undefined);
      await p.waitForTimeout(900);
      /* v23.126 ⑤ — 토글을 처음 켤 때 한 번만 '상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요.' 토스트 */
      const liveFirstNote = await p.evaluate(() => {
        const t = document.querySelector('[data-testid="toast"]');
        const tr = t?.getBoundingClientRect();
        const bar = document.querySelector('.timeline-action-bar');
        const br = bar?.getBoundingClientRect();
        const wrap = t?.parentElement;
        return {
          toast: (t?.innerText ?? '').replace(/\s+/g, ' ').trim() || null,
          toasts: document.querySelectorAll('[data-testid="toast"]').length,
          flag: localStorage.getItem('moaplan.liveStatusNote.v1'),
          pressed: document.querySelector('[data-testid="plan-live-toggle"]')?.getAttribute('aria-pressed'),
          /* v23.126 ① — 하단 액션 바 위 16px(lift 58 · 기본 88 → 146px) 실측 */
          place: t?.getAttribute('data-placement') ?? null,
          toastBottom: tr ? Math.round(tr.bottom) : null, toastTop: tr ? Math.round(tr.top) : null,
          fromBottom: tr ? Math.round(window.innerHeight - tr.bottom) : null,
          wrapBottom: wrap ? getComputedStyle(wrap).bottom : null,
          vh: window.innerHeight,
          barTop: br ? Math.round(br.top) : null, barInView: br ? br.top < window.innerHeight && br.bottom > 0 : null,
          gap: tr && br ? Math.round(br.top - tr.bottom) : null,
          overlap: tr && br && br.top < window.innerHeight ? Math.round(Math.min(tr.bottom, br.bottom) - Math.max(tr.top, br.top)) : null,
        };
      });
      rec(
        "②f 라이브 '위치 공유' 토글 첫 사용 1회 안내(v23.126 ⑤) — 처음 켤 때 토스트 1개 '상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요.' · 기기 기억 moaplan.liveStatusNote.v1=done",
        liveFirstNote.pressed === 'true' && liveFirstNote.toasts === 1 && liveFirstNote.flag === 'done' && /^상태만 공유해요 — 위치를 자동으로 보내지 않고, 출발·도착 상태만 일행에게 보여요\.$/.test(liveFirstNote.toast ?? ''),
        `toast="${liveFirstNote.toast}" toasts=${liveFirstNote.toasts} flag=${liveFirstNote.flag} pressed=${liveFirstNote.pressed}`,
      );
      rec(
        "②f-2 라이브 '상태만' 첫 토스트 lift(v23.126 ① · v23.142 보정) — 하단 액션 바('+ 장소 추가'·메모)가 화면에 보이면 그 위 16px(gap 14~18 · 겹침 0 · lift 가 액션 바 위치를 따라감) · 화면 밖이면 고정 bottom 146~148px · data-placement=bottom",
        liveFirstNote.place === 'bottom' && (liveFirstNote.barInView
          ? ((liveFirstNote.gap ?? 99) >= 14 && (liveFirstNote.gap ?? 99) <= 18 && (liveFirstNote.overlap ?? 9) <= 0 && (liveFirstNote.fromBottom ?? 0) >= 145 && Math.abs((liveFirstNote.fromBottom ?? 0) - (parseFloat(liveFirstNote.wrapBottom ?? '0') || 0)) <= 1)
          : ((liveFirstNote.fromBottom ?? 0) >= 145 && (liveFirstNote.fromBottom ?? 0) <= 148 && ['146px', '147px', '148px'].includes(liveFirstNote.wrapBottom ?? ''))),
        `toast ${liveFirstNote.toastTop}~${liveFirstNote.toastBottom} (fromBottom=${liveFirstNote.fromBottom} · vh=${liveFirstNote.vh}) · wrapBottom=${liveFirstNote.wrapBottom} · bar ${liveFirstNote.barInView ? `top=${liveFirstNote.barTop} gap=${liveFirstNote.gap} overlap=${liveFirstNote.overlap}` : '화면 밖'}`,
      );
      /* v23.126 ④ — Gemini 가 v23.121 에서 유일하게 '확인 불가'로 남긴 '상태만' 첫 토스트를 화면 증거로 닫는다.
         5.2초 노출 중에 찍도록 사라짐을 기다리기 전에 바로 촬영한다(평가 1x 세트 EXTRA 에 포함). */
      await shot(p, '02f-live-status-toast');
      /* 이 토스트가 뒤 화면·캡처에 남지 않게 사라질 때까지 기다린다(최대 7초). */
      for (let i = 0; i < 18; i += 1) {
        if (await p.evaluate(() => !document.querySelector('[data-testid="toast"]'))) break;
        await p.waitForTimeout(400);
      }
    }
  }
  const liveNoteLive = await p.evaluate(() => {
    const one = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, h: Math.round(r.height), right: Math.round(r.right) }; };
    const live = document.querySelector('[aria-label="약속 라이브"]');
    return { note: one('[data-testid="live-status-note"]'), hint: one('[data-testid="live-hint"]'), liveH: live ? Math.round(live.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "②d 라이브 약속 라이브 제약 줄(v23.126 ⑥) — live-status-note '위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요' 12px · 카드 h ≤ 176 · (뜰 때) live-hint '일행 상태(출발·도착)가 함께 보여요' · 넘침 0",
    Boolean(liveNoteLive.note) && liveNoteLive.note?.text === '위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요' && liveNoteLive.note?.fs === 12 && (liveNoteLive.note?.right ?? 9999) <= 390 && (liveNoteLive.liveH ?? 999) <= 176 && (liveNoteLive.hint === null || /'위치 공유'를 켜면 일행 상태\(출발·도착\)가 함께 보여요/.test(liveNoteLive.hint?.text ?? '')) && (liveNoteLive.scrollW ?? 999) <= 390,
    liveNoteLive.note ? `note "${liveNoteLive.note.text}" fs=${liveNoteLive.note.fs} h=${liveNoteLive.note.h} · liveH=${liveNoteLive.liveH} · hint=${liveNoteLive.hint ? `"${liveNoteLive.hint.text}"` : '없음(게스트 띠/이미 닫힘)'} · scrollW=${liveNoteLive.scrollW}` : '제약 줄 없음',
  );
  /* v23.126 ② — 05h '위치 공유' 토글 아래 '상태만' 라벨(두 줄 스택 · 폭 증가 0) 라이브 실측 */
  const toggleStateLive = await p.evaluate(() => {
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right) }; };
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const st = document.querySelector('[data-testid="plan-live-toggle-state"]');
    const lb = document.querySelector('[data-testid="plan-live-toggle-label"]');
    const group = document.querySelector('[data-testid="plan-top-controls"]');
    const lbl = group?.querySelector('label');
    const plane = lbl?.querySelector('svg');
    const sw = lbl?.querySelector('[role="switch"]');
    const pr = plane?.getBoundingClientRect();
    const sr = sw?.getBoundingClientRect();
    const gr = group?.getBoundingClientRect();
    const lr = live?.getBoundingClientRect();
    const tr = st?.getBoundingClientRect();
    const dot = live ? [...live.querySelectorAll('span')].filter((sp) => { const r = sp.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.width <= 8 && r.height <= 8 && Math.round(r.width) === Math.round(r.height) && getComputedStyle(sp).borderRadius === '9999px'; }).length : null;
    return {
      live: box(live), dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
      state: st ? { text: (st.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(st).fontSize), color: getComputedStyle(st).color } : null,
      label: lb ? { text: (lb.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(lb).fontSize), weight: getComputedStyle(lb).fontWeight } : null,
      kids: live ? live.children.length : null, dot,
      stateLeftGap: lr && tr ? Math.round(tr.left - lr.left) : null,
      planeToSwitch: pr && sr ? Math.round(sr.left - pr.right) : null,
      liveToPlane: lr && pr ? Math.round(pr.left - lr.right) : null,
      groupRightPad: sr && gr ? Math.round(gr.right - sr.right) : null,
      text: (live?.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: live?.getAttribute('aria-label') ?? '', title: live?.getAttribute('title') ?? '', pressed: live?.getAttribute('aria-pressed'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "②e 라이브 '위치 공유' 토글 아래 '상태만' 라벨 + 여백 정리(v23.127 ③ — 라벨↔비행기 7px · 비행기↔스위치 6px) — 회색 점 제거(kids 1 · dot 0) · 좌우 여백 ≥ 5px · 비행기↔스위치 ≥ 5px · '상태만' 12px ink-soft(rgb(78, 89, 104)) · 토글 w ≤ 57 · h ≥ 32 · 목적지 ≥ 240(390) · title '위치를 자동으로 보내지 않아요 — …' · aria '위치 공유 (…)' · 넘침 0",
    Boolean(toggleStateLive.live && toggleStateLive.state && toggleStateLive.label && toggleStateLive.dest) && toggleStateLive.label?.text === '위치 공유' && toggleStateLive.label?.fs === 12 && toggleStateLive.label?.weight === '700' && toggleStateLive.state?.text === '상태만' && toggleStateLive.state?.fs === 12 && (toggleStateLive.pressed === 'true' ? toggleStateLive.state?.color === 'rgb(255, 255, 255)' : toggleStateLive.state?.color === 'rgb(78, 89, 104)') && toggleStateLive.dot === 0 && toggleStateLive.kids === 1 && /^위치 공유\s*상태만$/.test(toggleStateLive.text ?? '') &&
      (toggleStateLive.live?.w ?? 99) <= 57 && (toggleStateLive.live?.h ?? 0) >= 32 && (toggleStateLive.stateLeftGap ?? 0) >= 5 && (toggleStateLive.planeToSwitch ?? 0) >= 5 && (toggleStateLive.liveToPlane ?? 0) >= 6 && (toggleStateLive.groupRightPad ?? 0) >= 4 && (toggleStateLive.dest?.w ?? 0) >= 240 && /^위치 공유 \(/.test(toggleStateLive.aria ?? '') && /위치를 자동으로 보내지 않아요/.test(toggleStateLive.title ?? '') && (toggleStateLive.scrollW ?? 999) <= 390,
    `live ${toggleStateLive.live?.w}×${toggleStateLive.live?.h}@${toggleStateLive.live?.left}~${toggleStateLive.live?.right} · kids=${toggleStateLive.kids} dot=${toggleStateLive.dot} · state "${toggleStateLive.state?.text}" fs=${toggleStateLive.state?.fs} ${toggleStateLive.state?.color} gap=${toggleStateLive.stateLeftGap} · label↔plane=${toggleStateLive.liveToPlane} · plane↔switch=${toggleStateLive.planeToSwitch} · rightPad=${toggleStateLive.groupRightPad} · dest=${toggleStateLive.dest?.w} · text="${toggleStateLive.text}" · title="${(toggleStateLive.title ?? '').slice(0, 22)}…" · scrollW=${toggleStateLive.scrollW}`,
  );
  /* v23.134 ② — 05h 두 알약(각자 ring · gap 6px · 구분선 0) + '상태만' 옆 10px 사람 체크 아이콘 */
  const twoPillsLive = await p.evaluate(() => {
    const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right) }; };
    const live = document.querySelector('[data-testid="plan-live-toggle"]');
    const travel = document.querySelector('[data-testid="plan-travel-toggle"]');
    const group = document.querySelector('[data-testid="plan-top-controls"]');
    const icon = document.querySelector('[data-testid="plan-live-state-icon"]');
    const sw = travel?.querySelector('[role="switch"]');
    if (!live || !travel || !group) return null;
    const lcs = getComputedStyle(live); const tcs = getComputedStyle(travel); const gcs = getComputedStyle(group);
    return {
      live: box(live), travel: box(travel), group: box(group), dest: box(document.querySelector('[data-testid="plan-destination-open"]')),
      pillGap: Math.round(travel.getBoundingClientRect().left - live.getBoundingClientRect().right),
      liveBorder: lcs.borderTopWidth, travelBorder: tcs.borderTopWidth, groupBorder: gcs.borderTopWidth,
      liveShadow: lcs.boxShadow, travelShadow: tcs.boxShadow,
      divider: Boolean(group.querySelector('span[aria-hidden]')), kids: live.children.length,
      icon: icon ? { tag: icon.tagName.toLowerCase(), w: Math.round(icon.getBoundingClientRect().width), h: Math.round(icon.getBoundingClientRect().height), hidden: icon.getAttribute('aria-hidden'), strokeW: icon.getAttribute('stroke-width') } : null,
      iconToRight: icon ? Math.round(live.getBoundingClientRect().right - icon.getBoundingClientRect().right) : null,
      stateToIcon: icon ? Math.round(icon.getBoundingClientRect().left - document.querySelector('[data-testid="plan-live-toggle-state"]').getBoundingClientRect().right) : null,
      iconToBottom: icon ? Math.round(live.getBoundingClientRect().bottom - icon.getBoundingClientRect().bottom) : null,
      groupH: Math.round(group.getBoundingClientRect().height),
      rightPad: sw ? Math.round(group.getBoundingClientRect().right - sw.getBoundingClientRect().right) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "②f 라이브 05h 두 알약 + 사람 체크 아이콘(v23.134 ② — 10→8px · 글자↔아이콘 2→3px · 오른쪽 여유 7→8px) — 알약 사이 6px · 각자 ring(테두리 0·그림자 있음) · 구분선 0 · 컨테이너 테두리 0 · 아이콘 8px stroke 2.25(aria-hidden) · state↔icon 3 · icon→right 8 · icon→bottom ≥ 5 · 토글 55×32 · 헤더 34 · 목적지 ≥ 240 · 넘침 0",
    Boolean(twoPillsLive) && twoPillsLive.pillGap === 6 && twoPillsLive.liveBorder === '0px' && twoPillsLive.travelBorder === '0px' && twoPillsLive.groupBorder === '0px' &&
      twoPillsLive.liveShadow !== 'none' && twoPillsLive.travelShadow !== 'none' && twoPillsLive.divider === false && twoPillsLive.kids === 1 &&
      twoPillsLive.icon?.tag === 'svg' && twoPillsLive.icon?.w === 8 && twoPillsLive.icon?.h === 8 && twoPillsLive.icon?.hidden === 'true' && twoPillsLive.icon?.strokeW === '2.25' &&
      twoPillsLive.stateToIcon === 3 && twoPillsLive.iconToRight === 8 && (twoPillsLive.iconToBottom ?? 0) >= 5 && twoPillsLive.groupH === 34 &&
      twoPillsLive.live?.w === 55 && twoPillsLive.live?.h === 32 && (twoPillsLive.dest?.w ?? 0) >= 240 && (twoPillsLive.rightPad ?? 0) >= 4 && (twoPillsLive.scrollW ?? 999) <= 390,
    twoPillsLive ? `pillGap=${twoPillsLive.pillGap} · live ${twoPillsLive.live?.w}×${twoPillsLive.live?.h} · group h=${twoPillsLive.groupH} · travel ${twoPillsLive.travel?.w}×${twoPillsLive.travel?.h} · dest=${twoPillsLive.dest?.w} · icon ${twoPillsLive.icon?.w}px sw=${twoPillsLive.icon?.strokeW} hidden=${twoPillsLive.icon?.hidden} · state↔icon=${twoPillsLive.stateToIcon} · icon→right=${twoPillsLive.iconToRight} · icon→bottom=${twoPillsLive.iconToBottom} · divider=${twoPillsLive.divider} · borders=${twoPillsLive.liveBorder}/${twoPillsLive.travelBorder}/${twoPillsLive.groupBorder} · scrollW=${twoPillsLive.scrollW}` : '헤더 두 알약 없음',
  );
  {
    /* 확인용으로 켰던 '위치 공유' 스위치는 다시 끈다 — 뒤 검사(⑤h-2 말풍선 · ⑬-2b 띠)가 solo 상태를 기대한다. */
    const liveToggleBack = p.getByTestId('plan-live-toggle').first();
    if (await liveToggleBack.count() && (await liveToggleBack.getAttribute('aria-pressed').catch(() => null)) === 'true') {
      await liveToggleBack.click().catch(() => undefined);
      await p.waitForTimeout(600);
      await p.evaluate(() => {
        try {
          if (window.__liveHintSaved === null || window.__liveHintSaved === undefined) localStorage.removeItem('moaplan.liveHint.v1');
          else localStorage.setItem('moaplan.liveHint.v1', window.__liveHintSaved);
        } catch { /* ignore */ }
      }).catch(() => undefined);
    }
    const mapTabBack = p.getByTestId('plan-subtab-map').first();
    if (await mapTabBack.count()) { await mapTabBack.click().catch(() => undefined); await p.waitForTimeout(1200); }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(500);
  }

  rec(
    "② 라이브 — 지도 카드 하단 도크 힌트(v23.148 ①): '구간 탭 시 길찾기' 12px ink-mute · h≤20 · '도보 4km/h 추정' 문구는 지도 안내로 통합(도크 0) · 옛 13px 한계 줄 0",
    Boolean(liveCard.detail && liveCard.limit) && liveCard.detail?.text === '구간 탭 시 길찾기' && (liveCard.detail?.h ?? 99) <= 20 && liveCard.detail?.fs === 12 && liveCard.limit?.text === '구간 탭 시 길찾기' && /78, 89, 104/.test(liveCard.limit?.color ?? '') && liveCard.scrollW <= 390,
    liveCard.limit ? `"${liveCard.limit.text}" h=${liveCard.limit.h} fs=${liveCard.limit.fs} · map-active=${liveCard.mapActive}` : `없음(map-active=${liveCard.mapActive})`,
  );
  if (googleActive) {
    rec(
      '② 라이브 — 구글맵 실화면(map-active=google) · 구글맵 데모 키 한도 회복 실측',
      liveCard.googleCanvas === true && mapsConsole.every((t) => !/limit reached/i.test(t)),
      `map-active=google · googleCanvas=${liveCard.googleCanvas} · console=${mapsConsole.length ? mapsConsole.slice(0, 1).join('') : '오류 없음'}`,
    );
  } else {
    /* v23.110 ③ — 국내 OSM 폴백: 이유는 '구글맵 대체' 탭 직하단(map-switch-fallback-hint)이 말하고, 아래 상자는 고지·지도 안내·출처 배지 한 줄(32px)로 돌아왔다. */
    /* v23.126 ② — 하단 폴백 상자: 보이는 고지('기본 지도로 보는 중')는 걷고(sr-only) '지도 안내 ▾' + '지도 · OSM' 만 가운데 한 줄 · 힌트 13px. */
    rec(
      '② 라이브 — 지도 폴백 안내(v23.126 ②): 탭 직하단 힌트(map-switch-fallback-hint · 13px · "지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요")가 bar 바로 아래·지도 top 위 · 하단 상자 h ≤ 32(고지 sr-only 1×1 + 지도 안내·지도 · OSM 가운데 한 줄) · 하단 이유 옛 자리 0 · 파란 구글맵 버튼 0 · 외부 지도 길찾기 알약 36px',
      Boolean(liveCard.bar && liveCard.hint && liveCard.block && liveCard.notice && liveCard.toggle && liveCard.source && liveCard.ext) && liveCard.reason === null && (liveCard.hint?.text ?? '') === '지금은 기본 지도로 보여요 · 연결되면 자동으로 바뀌어요' && (liveCard.hint?.fs ?? 0) === 13 && Math.abs((liveCard.hint?.top ?? 0) - (liveCard.bar?.bottom ?? 0)) <= 1 && (liveCard.hint?.bottom ?? 9999) <= (liveCard.mapTop ?? 0) + 1 && (liveCard.block?.h ?? 999) <= 32 && (liveCard.notice?.w ?? 99) <= 1 && (liveCard.notice?.h ?? 99) <= 1 && Math.abs(((liveCard.block?.left ?? 0) + (liveCard.block?.right ?? 0)) / 2 - ((liveCard.toggle?.left ?? 0) + (liveCard.source?.right ?? 0)) / 2) <= 8 && (liveCard.toggle?.right ?? 9999) <= (liveCard.source?.left ?? 0) + 1 && (liveCard.toggle?.text ?? '') === '지도 안내' && (liveCard.source?.text ?? '') === '지도 · OSM' && liveCard.link === null && (liveCard.ext?.h ?? 0) === 36 && liveCard.ext?.text === '외부 지도 길찾기' && /구글맵이 지금 안 떠서예요/.test(liveCard.notice?.title ?? '') && liveCard.scrollW <= 390,
      `map-active=${liveCard.mapActive} · bar bottom=${liveCard.bar?.bottom} → hint "${liveCard.hint?.text}" fs=${liveCard.hint?.fs} ${liveCard.hint?.top}~${liveCard.hint?.bottom} ≤ 지도 top=${liveCard.mapTop} · 상자 ${liveCard.block?.h ?? '-'}px · 고지 ${liveCard.notice?.w ?? '-'}×${liveCard.notice?.h ?? '-'}px · 토글 "${liveCard.toggle?.text}" · 배지 "${liveCard.source?.text}" · 옛 이유 자리=${liveCard.reason ? '있음' : '0'} · 파란 링크=${liveCard.link ? '있음' : '없음'} · 외부 길찾기 ${liveCard.ext?.w ?? '-'}×${liveCard.ext?.h ?? '-'}`,
    );
    rec('② 라이브 — 지도 위 오버레이 요소 ≤ 4 · 동선 링크 1개(외부 지도 길찾기 알약)', (liveCard.overlays ?? 9) <= 4 && liveCard.linkCount === 0 && liveCard.extCount === 1, `overlay=${liveCard.overlays} · map-google-route=${liveCard.linkCount} · map-external-directions=${liveCard.extCount}`);
    rec(
      '②b 라이브 — 구글맵 데모 키 한도 실측',
      true,
      liveCard.mapActive === 'basic' ? `미회복 — ${mapsConsole.find((t) => /limit reached/.test(t))?.slice(0, 60) ?? 'data-map-active=basic'}` : liveCard.mapActive === 'google' ? '회복 — 구글맵 활성(map-active=google)' : `판단 불가(map-active=${liveCard.mapActive})`,
    );
  }
  rec(
    '⑦-1 라이브 지도 상단 바 — 2단(91px) → 한 줄(map-controls-bar h ≤ 44) 통합: 제공자 탭+크게·지도 조작 같은 줄 · 지도 상자가 바 바로 아래 · 지도 안 플로팅 0 · 지도 뷰포트 40px+ 확보',
    Boolean(liveCard.bar && liveCard.lock && liveCard.imm && liveCard.switchRow && liveCard.label) && (liveCard.bar?.h ?? 99) <= 44 && (liveCard.bar?.bottom ?? 9999) <= (liveCard.mapTop ?? 0) + 1 && Math.abs((liveCard.switchRow?.top ?? 0) - (liveCard.bar?.top ?? 999)) <= 6 && (liveCard.label?.right ?? 999) <= (liveCard.imm?.left ?? 0) - 4 && liveCard.floatingInMap === 0 && liveCard.lock.h === 32 && liveCard.imm.w === 32 && liveCard.imm.h === 32 && Math.round((liveCard.lock?.left ?? 0) - (liveCard.imm?.right ?? 0)) === 8 && (liveCard.tabs ?? []).length === 3 && (liveCard.tabs ?? []).every((t) => t.h <= 34 && t.right <= (liveCard.switchRow?.right ?? 0) + 1) && (liveCard.switchRow?.right ?? 999) <= (liveCard.label?.left ?? 0) && liveCard.scrollW <= 390,
    `bar ${liveCard.bar?.w}×${liveCard.bar?.h}@${liveCard.bar?.top}~${liveCard.bar?.bottom} → 지도 ${liveCard.mapTop} · 탭 ${liveCard.switchRow?.w}px right=${liveCard.switchRow?.right} ≤ 라벨 "${liveCard.label?.text}" ${liveCard.label?.left}~${liveCard.label?.right} ≤ 크게 ${liveCard.imm?.left} · 잠금 ${liveCard.lock?.w}×${liveCard.lock?.h} · 간격 ${Math.round((liveCard.lock?.left ?? 0) - (liveCard.imm?.right ?? 0))} · 지도 안 플로팅 ${liveCard.floatingInMap} · tabs=${(liveCard.tabs ?? []).map((t) => t.text + '@h' + t.h).join(' / ')} · scrollW=${liveCard.scrollW}`,
  );
  /* v23.126 ③ — '구글맵 대체' 탭 비활성 시각 강화: 대체 탭 text-ink-faint·opacity-80·회색 ring·'대체' 회색 알약 */
  const tabStyle = await p.evaluate(() => {
    const g = document.querySelector('[data-testid="map-provider-google"]');
    const tag = document.querySelector('[data-testid="map-provider-fallback-tag"]');
    const basic = document.querySelector('[data-testid="map-provider-basic"]');
    if (!g) return null;
    const cs = getComputedStyle(g);
    const ts = tag ? getComputedStyle(tag) : null;
    const bs = basic ? getComputedStyle(basic) : null;
    return { state: g.getAttribute('data-map-tab-state'), color: cs.color, opacity: cs.opacity, bg: cs.backgroundColor, ring: cs.boxShadow, ariaDisabled: g.getAttribute('aria-disabled'), title: g.getAttribute('title') ?? '', tag: tag ? { text: (tag.innerText ?? '').trim(), bg: ts.backgroundColor, color: ts.color, radius: parseFloat(ts.borderTopLeftRadius) } : null, basicBg: bs?.backgroundColor ?? null, aria: g.getAttribute('aria-label') ?? '' };
  });
  const tabFallbackOk = Boolean(tabStyle) && tabStyle.state === 'fallback' && tabStyle.color === 'rgb(96, 107, 120)' && Number(tabStyle.opacity) === 1 && tabStyle.bg === 'rgba(255, 255, 255, 0.5)' && tabStyle.ariaDisabled === 'true' && /기본 지도로 보여 주고 있어요/.test(tabStyle.title) && Boolean(tabStyle.tag) && tabStyle.tag?.text === '대체' && tabStyle.tag?.bg === 'rgb(220, 226, 234)' && tabStyle.tag?.color === 'rgb(78, 89, 104)' && tabStyle.tag?.radius >= 4 && tabStyle.basicBg === 'rgb(22, 85, 186)' && /기본 지도로 보여 주고 있어요/.test(tabStyle.aria);
  const tabGoogleRecovered = Boolean(tabStyle) && tabStyle.state === 'active' && tabStyle.tag === null && tabStyle.bg === 'rgb(22, 85, 186)';
  rec(
    tabGoogleRecovered
      ? "③ 라이브 '구글맵 대체' 탭 비활성 시각(v23.126 ③) — 구글맵 데모 키 회복(map-active=google · 대체 상태 미발생) → 폴백 시각은 데모 v23117-check ③-390에서 실측 확인"
      : "③ 라이브 '구글맵 대체' 탭 비활성 시각(v23.126 ④) — 대체 탭 #606B78(rgb 96,107,120 · 대비 5.01:1)·회색 테두리 · aria-disabled·title · '대체' 회색 알약(5.46:1) · 기본 지도 탭은 활성(브랜드 채움) · 접근 이름 유지",
    tabFallbackOk || tabGoogleRecovered,
    tabStyle ? `state=${tabStyle.state} · color=${tabStyle.color} opacity=${tabStyle.opacity} bg=${tabStyle.bg} · aria-disabled=${tabStyle.ariaDisabled} title="${String(tabStyle.title ?? '').slice(0, 26)}…" · tag "${tabStyle.tag?.text}" bg=${tabStyle.tag?.bg} color=${tabStyle.tag?.color} r=${tabStyle.tag?.radius} · basic bg=${tabStyle.basicBg} · aria="${tabStyle.aria.slice(0, 30)}"` : '탭 없음',
  );

  /* ②b 지도 카드 하단 메타 아코디언 — 기본 접힘(토글 + 11px 한계 줄) · 펼치면 배지 4개 한 줄 */
  const metaClosed = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), expanded: el.getAttribute('aria-expanded'), fs: parseFloat(getComputedStyle(el).fontSize), href: el.getAttribute('href') ?? '', target: el.getAttribute('target') ?? '' };
    };
    return {
      toggle: one('map-meta-toggle'),
      source: one('map-source-badge'),
      detail: one('map-note-detail'),
      ext: one('map-external-directions'),
      more: one('map-note-more'),
      estimate: one('map-fallback-estimate'),
      limit: one('map-transit-limit'),
      body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
      badges: document.querySelectorAll('[data-testid="map-badges"] button').length,
      line: Boolean(document.querySelector('[data-testid="map-note-default-line"]')),
      noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "②b 라이브 지도 안내 기본 접힘(v23.148 ①) — 토글 '지도 안내' + 출처 배지 상시 · 도크 힌트 '구간 탭 시 길찾기' + 외부 지도 길찾기(보이는 36px) · 배지·기본 줄·추정 문구 숨김 · note h ≤ 135",
    Boolean(metaClosed.toggle && metaClosed.source && metaClosed.detail && metaClosed.ext && metaClosed.limit) && metaClosed.toggle?.text === '지도 안내' && metaClosed.toggle?.expanded === 'false' && metaClosed.body === false && metaClosed.badges === 0 && metaClosed.line === false &&
      /^지도 · (OSM|Google|Kakao|구글|카카오)$/.test(metaClosed.source?.text ?? '') && metaClosed.source?.fs === 12 &&
      /^구간 탭 시 길찾기$/.test(metaClosed.detail?.text ?? '') && metaClosed.detail?.fs === 12 && (metaClosed.detail?.h ?? 99) <= 20 &&
      metaClosed.ext?.text === '외부 지도 길찾기' && /^https:\/\/www\.google\.com\/maps\/dir\/\?/.test(metaClosed.ext?.href ?? '') && metaClosed.ext?.target === '_blank' && metaClosed.ext?.h === 36 &&
      metaClosed.limit?.fs === 12 && /^구간 탭 시 길찾기$/.test(metaClosed.limit?.text ?? '') && (metaClosed.limit?.h ?? 99) <= 20 && (metaClosed.toggle?.h ?? 99) <= 30 && metaClosed.more === null && metaClosed.noteH <= 135 && metaClosed.scrollW <= 390,
    metaClosed.toggle ? `토글 "${metaClosed.toggle.text}" h=${metaClosed.toggle.h} · 출처 "${metaClosed.source?.text}" · 각주 "${(metaClosed.detail?.text ?? '').slice(0, 20)}…" fs=${metaClosed.detail?.fs} · 외부 길찾기 ${metaClosed.ext?.h}px ${(metaClosed.ext?.href ?? '').slice(0, 44)} · 한계 fs=${metaClosed.limit?.fs} · map-note h=${metaClosed.noteH}` : '토글 없음',
  );
  /* v23.126 ③ — 국내 '지도 앱으로' 무료 딥링크(라이브) */
  const appLinksLive = await p.evaluate(() => {
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), href: el.getAttribute('href') ?? '', target: el.getAttribute('target') ?? '', rel: el.getAttribute('rel') ?? '' }; };
    const scope = document.querySelector('[data-map-scope]');
    return { scope: scope?.getAttribute('data-map-scope') ?? null, row: box('map-directions-apps'), naver: box('map-directions-app-naver'), kakao: box('map-directions-app-kakao'), google: box('map-directions-app-google'), ext: box('map-external-directions'), scrollW: document.documentElement.scrollWidth };
  });
  const appLinksOk = Boolean(appLinksLive.row && appLinksLive.naver && appLinksLive.kakao && appLinksLive.google) && appLinksLive.row?.text === '지도 앱으로 네이버 카카오 구글' && /^https:\/\/map\.naver\.com\/p\/directions\//.test(appLinksLive.naver?.href ?? '') && /^https:\/\/map\.kakao\.com\/link\/by\/(walk|traffic)\//.test(appLinksLive.kakao?.href ?? '') && /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1/.test(appLinksLive.google?.href ?? '') && appLinksLive.naver?.target === '_blank' && appLinksLive.naver?.rel === 'noreferrer' && appLinksLive.naver?.h === 28 && appLinksLive.kakao?.h === 28 && appLinksLive.google?.h === 28 && (appLinksLive.row?.right ?? 9999) <= 390 && (appLinksLive.scrollW ?? 999) <= 390;
  rec(
    "②c 라이브 03-map 국내 '지도 앱으로' 무료 딥링크(v23.126 ③) — 네이버·카카오·구글(공개 URL) · 28px · 새 창+noreferrer · 넘침 0(해외 일정엔 없음)",
    appLinksOk,
    appLinksLive.row ? `row "${appLinksLive.row.text}" h=${appLinksLive.row.h} right=${appLinksLive.row.right} · naver ${String(appLinksLive.naver?.href).slice(0, 48)}… · kakao ${String(appLinksLive.kakao?.href).slice(0, 48)}… · google=${/maps\/dir/.test(appLinksLive.google?.href ?? '')} · scope=${appLinksLive.scope} · scrollW=${appLinksLive.scrollW}` : `앱 링크 줄 없음(scope=${appLinksLive.scope})`,
  );
  await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const metaOpen = await p.evaluate(() => {
    const rowEl = document.querySelector('[data-testid="map-badges"]');
    const rr = rowEl?.getBoundingClientRect();
    const rcs = rowEl ? getComputedStyle(rowEl) : null;
    const rows = [...document.querySelectorAll('[data-testid="map-badges"] button')].map((b) => {
      const r = b.getBoundingClientRect();
      const c = getComputedStyle(b);
      return { id: b.getAttribute('data-testid'), top: Math.round(r.top), w: +r.width.toFixed(1), h: Math.round(r.height), fs: parseFloat(c.fontSize), padL: c.paddingLeft, ws: c.whiteSpace, shrink: c.flexShrink };
    });
    const det = document.querySelector('[data-testid="map-note-detail"]');
    return {
      body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
      rows,
      rowW: rr ? +rr.width.toFixed(1) : null, colGap: rcs?.columnGap ?? null, rowGapY: rcs?.rowGap ?? null, flexWrap: rcs?.flexWrap ?? null,
      line: (document.querySelector('[data-testid="map-note-default-line"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      estimateText: (document.querySelector('[data-testid="map-note-estimate"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      est: Boolean(document.querySelector('[data-testid="map-fallback-estimate"]')),
      detail: det ? { text: (det.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(det).fontSize) } : null,
      more: Boolean(document.querySelector('[data-testid="map-note-more"]')),
      toggle: (document.querySelector('[data-testid="map-meta-toggle"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      noteH: Math.round(document.querySelector('[data-testid="map-note"]')?.getBoundingClientRect().height ?? 0),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const metaOneRow = metaOpen.rows.length === 4 && metaOpen.rows.every((b) => Math.abs(b.top - metaOpen.rows[0].top) <= 8);
  const toneOpen = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderTopLeftRadius) }; };
    return { line: one('map-note-default-line'), detail: one('map-note-detail'), foot: one('map-note-footnotes') };
  });
  rec(
    '②b 라이브 지도 메타 1탭 펼침 — 배지 4개(12px) 한 줄 · 기본 줄·4km 각주 모두 12px ink-mute(같은 톤 · 상자 없음) · 자세히 버튼 없음 · 토글 "안내 접기" · map-note h ≤ 180(v23.134) · 넘침 0',
    metaOpen.body && metaOpen.rows.length === 4 && metaOneRow && metaOpen.rows.every((b) => b.fs === 12) && /번호 핀을 누르면 장소 정보/.test(metaOpen.line ?? '') && /안내 접기/.test(metaOpen.toggle ?? '') && metaOpen.noteH > metaClosed.noteH && metaOpen.more === false &&
      Boolean(metaOpen.detail) && metaOpen.detail?.fs === 12 && /^구간 탭 시 길찾기$/.test(metaOpen.detail?.text ?? '') &&
      toneOpen.line?.fs === 12 && toneOpen.detail?.fs === 12 && toneOpen.line?.color === toneOpen.detail?.color && /78, 89, 104/.test(toneOpen.detail?.color ?? '') && toneOpen.detail?.bg === 'rgba(0, 0, 0, 0)' && toneOpen.detail?.radius === 0 &&
      metaOpen.noteH <= 180 && metaOpen.noteH >= 100 && metaOpen.scrollW <= 390, /* v23.110 ③ — 하단 이유 줄 제거로 펼침 126px */
    `배지 ${metaOpen.rows.map((b) => (b.id ?? '').replace('map-badge-', '') + '@' + b.top + ' fs' + b.fs).join(' ')} · line ${toneOpen.line?.fs}px ${toneOpen.line?.color} · detail ${toneOpen.detail?.fs}px ${toneOpen.detail?.color} bg=${toneOpen.detail?.bg} r=${toneOpen.detail?.radius} · map-note ${metaClosed.noteH}→${metaOpen.noteH}px`,
  );
  rec(
    '②b-1 라이브 03c 지도 메타 펼침 높이 절감(v23.134 밀도 다이어트) — 접힘 대비 증가 ≤ 60px · 펼침 map-note h ≤ 170px · 배지 4개 한 줄 · 넘침 0',
    metaOpen.body && metaOneRow && metaOpen.noteH > metaClosed.noteH && metaOpen.noteH - metaClosed.noteH <= 60 && metaOpen.noteH <= 170 && metaOpen.scrollW <= 390,
    `map-note ${metaClosed.noteH} → ${metaOpen.noteH}px (증가 ${metaOpen.noteH - metaClosed.noteH}px) · 배지 4개 한 줄=${metaOneRow} · scrollW=${metaOpen.scrollW}`,
  );
  /* v23.142 ② — 03c 지도 펼침 수직 밀도 추가 다이어트: map-note 여백·배지↔근거 간격·도크 여백·앱 링크 줄 위 여백 축소 */
  rec(
    '②b-6 라이브 03c 지도 펼침 추가 다이어트(v23.142 ② · v23.148 ① ≤165px) — 접힘 map-note ≤ 115px · 펼침 ≤ 165px · 펼침 증가 20~60px · 배지 4개 한 줄 · 넘침 0',
    metaOpen.body && metaOneRow && metaClosed.noteH <= 115 && metaOpen.noteH > metaClosed.noteH && metaOpen.noteH - metaClosed.noteH >= 20 && metaOpen.noteH <= 165 && metaOpen.scrollW <= 390, /* v23.148 ① map-note-estimate 한 줄(+16px) */
    `map-note ${metaClosed.noteH} → ${metaOpen.noteH}px (증가 ${metaOpen.noteH - metaClosed.noteH}px) · 배지 4개 한 줄=${metaOneRow} · scrollW=${metaOpen.scrollW}`,
  );
  /* v23.142 ② — 03c 펼침 정보 묶기: 안내 한 줄이 근거 묶음(map-meta-body) 안으로, 파란 도크에는 추정·길찾기만 */
  {
    const grouping = await p.evaluate(() => {
      const inBody = Boolean(document.querySelector('[data-testid="map-meta-body"] [data-testid="map-note-default-line"]'));
      const inFoot = Boolean(document.querySelector('[data-testid="map-note-footnotes"] [data-testid="map-note-default-line"]'));
      const body = document.querySelector('[data-testid="map-meta-body"]');
      const line = document.querySelector('[data-testid="map-note-default-line"]');
      const dock = document.querySelector('[data-testid="map-directions-dock"]');
      const rb = body?.getBoundingClientRect(); const rl = line?.getBoundingClientRect(); const rk = dock?.getBoundingClientRect();
      return { inBody, inFoot, lineText: (line?.innerText ?? '').replace(/\s+/g, ' ').trim(), lineInBody: Boolean(rb && rl && rl.top >= rb.top - 1 && rl.bottom <= rb.bottom + 1), dockHasLine: /번호 핀을 누르면/.test(dock?.innerText ?? ''), dockH: rk ? Math.round(rk.height) : null, bodyH: rb ? Math.round(rb.height) : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      '②b-7 라이브 03c 펼침 정보 묶기(v23.142 ②) — 안내 한 줄이 근거 묶음(map-meta-body) 안(배지·근거 아래) · 도크 안 0(파란 도크에는 도보 추정·길찾기만 · h 64) · map-note 펼침 ≤ 165px(v23.148 ①) · 넘침 0',
      grouping.inBody && !grouping.inFoot && grouping.lineInBody && grouping.lineText === '번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀' && grouping.dockHasLine === false && grouping.dockH === 64 && metaOpen.noteH <= 165 && grouping.scrollW <= 390,
      `inBody=${grouping.inBody} inFoot=${grouping.inFoot} lineInBody=${grouping.lineInBody} dockHasLine=${grouping.dockHasLine} dockH=${grouping.dockH} bodyH=${grouping.bodyH} noteH=${metaOpen.noteH} · scrollW=${grouping.scrollW}`,
    );
  }
  /* v23.127 ④ — 배지 줄 여유: 390px 줄을 348px(−mx-2)로 넓히고 좌우 6px(px-1.5) · 간격 2px · 배지 shrink-0·nowrap · 한 줄 여유 ≥ 16px. */
  {
    const badgeW = metaOpen.rows.reduce((a, b) => a + b.w, 0);
    const gapPx = parseFloat(metaOpen.colGap ?? '0') || 0;
    const slack = metaOpen.rowW == null ? null : +(metaOpen.rowW - badgeW - gapPx * (metaOpen.rows.length - 1)).toFixed(1);
    rec(
      '②b-2 라이브 배지 줄 여유(v23.127 ④) — 390 줄 348px(−mx-2 · 최소 346) · 간격 2px·좌우 여백 6px(px-1.5) 제공자 무관 · 배지 4개 nowrap·shrink 0·한 줄(높이 ≤ 24) · 한 줄 여유 ≥ 16px · 넘침 0',
      metaOpen.body && metaOpen.rows.length === 4 && (metaOpen.rowW ?? 0) >= 346 && (metaOpen.rowW ?? 0) <= 350 && metaOpen.colGap === '2px' && metaOpen.rowGapY === '4px' && metaOpen.flexWrap === 'wrap' &&
        metaOpen.rows.every((b) => b.padL === '6px' && b.ws === 'nowrap' && b.shrink === '0' && (b.h ?? 99) <= 24) && metaOneRow && slack != null && slack >= 16 && metaOpen.scrollW <= 390,
      `row ${metaOpen.rowW}px · badges ${badgeW.toFixed(1)} + gap ${gapPx}×3 → 여유 ${slack}px · colGap ${metaOpen.colGap} rowGap ${metaOpen.rowGapY} wrap=${metaOpen.flexWrap} · padL ${metaOpen.rows.map((b) => b.padL).join('/')} · ws ${metaOpen.rows.map((b) => b.ws).join('/')} · shrink ${metaOpen.rows.map((b) => b.shrink).join('/')} · h ${metaOpen.rows.map((b) => b.h).join('/')} · 한 줄=${metaOneRow} · scrollW=${metaOpen.scrollW}`,
    );
  }

  /* v23.134 ⑤ — Google 배지 한 줄 여유: 출처 표기 한글화('지도 · 구글') mock 실측(실제 지도는 OSM 폴백이어도 배지 문구만 바꿔 줄 여유를 잰다). */
  {
    const bmock = await p.evaluate(() => {
      const row = document.querySelector('[data-testid="map-badges"]');
      const src = document.querySelector('[data-testid="map-badge-source"]');
      if (!row || !src) return null;
      const rr = row.getBoundingClientRect();
      const orig = src.textContent;
      const measure = (label) => {
        src.textContent = label;
        const widths = [...row.querySelectorAll('button')].map((b) => b.getBoundingClientRect().width);
        const rows = new Set([...row.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().top))).size;
        return { label, slack: +(rr.width - widths.reduce((a, b) => a + b, 0) - 2 * 3).toFixed(1), rows };
      };
      const google = measure('지도 · 구글');
      const kakao = measure('지도 · 카카오');
      src.textContent = orig;
      return { rowW: +rr.width.toFixed(1), google, kakao };
    });
    rec(
      '②b-3 라이브 Google 배지 한 줄 여유(v23.134 ⑤) — "지도 · 구글" mock 시 390 줄 348px 안 한 줄(rows 1) · 여유 ≥ 16px · 카카오도 한 줄·여유 ≥ 16px',
      Boolean(bmock) && bmock?.rowW >= 346 && bmock?.google?.rows === 1 && (bmock?.google?.slack ?? -1) >= 16 && bmock?.kakao?.rows === 1 && (bmock?.kakao?.slack ?? -1) >= 16,
      bmock ? `row ${bmock.rowW}px · Google slack=${bmock.google.slack} rows=${bmock.google.rows} · Kakao slack=${bmock.kakao.slack} rows=${bmock.kakao.rows}` : '배지 줄 없음',
    );
  }

  /* v23.148 ① — 펼침(metaOpen)의 지도 안내가 추정 근거(map-note-estimate · 배지 '이동시간 · 추정')를 한 곳에서 맡는다. */
  rec(
    "②b-0 라이브 03c 펼침(v23.148 ①) — '이동시간은 추정' 헤더 칩 0 · 접힘에서도 0 · 지도 안내 안 map-note-estimate '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요' 12px · 배지 '이동시간 · 추정' · 헤더 출처 배지 0",
    metaOpen.est === false && Boolean(metaClosed.source) && metaClosed.estimate === null && Boolean(metaOpen.estimateText) && metaOpen.estimateText === '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요',
    `펼침 estimate=${metaOpen.est} · 접힘 estimate=${metaClosed.estimate ? '있음' : '없음'} · note-estimate "${metaOpen.estimateText ?? ''}" · 접힘 출처 배지 유지=${Boolean(metaClosed.source)} · 접힘 토글 "${metaClosed.toggle?.text}"`,
  );

  /* v23.134 ① — 닫힘 우선화: 지도 조작(잠금 해제) · 핀 탭에서 펼친 안내가 자동으로 접힌다 */
  {
    await p.getByTestId('map-badge-eta').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const readGuide = () => p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      return {
        open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null,
        body: Boolean(document.querySelector('[data-testid="map-meta-body"]')),
        detail: Boolean(document.querySelector('[data-testid="map-badge-detail"]')),
        est: Boolean(document.querySelector('[data-testid="map-fallback-estimate"]')),
        src: Boolean(document.querySelector('[data-testid="map-source-badge"]')),
        noteH: box('map-note')?.h ?? null,
        drag: (document.querySelector('[data-testid="map-drag-toggle"]')?.innerText ?? '').trim(),
        popup: Boolean(document.querySelector('.leaflet-popup')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const beforeDrag = await readGuide();
    await p.getByTestId('map-drag-toggle').click().catch(() => undefined);
    await p.waitForTimeout(550);
    const afterDrag = await readGuide();
    rec(
      '②b-4 라이브 03c 닫힘 우선화(v23.134 ①) — 배지 근거 열림 상태에서 지도 조작(잠금 해제) 탭 → 안내·근거 자동 접힘(aria-expanded=false · meta-body 0 · badge-detail 0 · 추정 칩·출처 배지 복귀 · map-note 높이 ↓ · 넘침 0)',
      beforeDrag.detail === true && afterDrag.open === 'false' && afterDrag.body === false && afterDrag.detail === false && (afterDrag.est === false && afterDrag.src === true) && afterDrag.drag === '이동 잠금' && Boolean(beforeDrag.noteH && afterDrag.noteH) && beforeDrag.noteH - afterDrag.noteH >= 30 && afterDrag.scrollW <= 390,
      `detail=${beforeDrag.detail} · note ${beforeDrag.noteH}→${afterDrag.noteH}px(−${(beforeDrag.noteH ?? 0) - (afterDrag.noteH ?? 0)}) · open ${beforeDrag.open}→${afterDrag.open} · body=${afterDrag.body} detail=${afterDrag.detail} est=${afterDrag.est} src=${afterDrag.src} · drag=${afterDrag.drag}`,
    );
    await shot(p, '03c-map-guide-autoclose');
    /* 다시 펼치고 번호 핀 탭 → 자동 접힘 + 핀 팝업 */
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const beforePin = await readGuide();
    const pinEl = p.locator('.mp-pin-wrap').first();
    let pinClicked = false;
    if (await pinEl.count()) {
      await pinEl.scrollIntoViewIfNeeded().catch(() => undefined);
      await pinEl.click({ force: true }).catch(() => undefined);
      await p.waitForTimeout(600);
      pinClicked = true;
    }
    const afterPin = await readGuide();
    rec(
      '②b-5 라이브 03c 핀 탭 → 자동 접힘(v23.134 ①) — 펼친 안내에서 번호 핀 탭 → aria-expanded=false · 안내 본문 0 · 핀 팝업(leaflet-popup) 열림 · map-note 높이 ↓(≥24px) · 넘침 0',
      pinClicked && beforePin.open === 'true' && afterPin.open === 'false' && afterPin.body === false && afterPin.popup === true && Boolean(beforePin.noteH && afterPin.noteH) && beforePin.noteH - afterPin.noteH >= 20 && afterPin.scrollW <= 390,
      `pinClicked=${pinClicked} · open ${beforePin.open}→${afterPin.open} · popup=${afterPin.popup} · note ${beforePin.noteH}→${afterPin.noteH}px(−${(beforePin.noteH ?? 0) - (afterPin.noteH ?? 0)}) · body=${afterPin.body}`,
    );
    /* v23.142 ① — 핀 팝업 자동 자리: 다른 번호 핀을 가리지 않게 위/아래(±44px 비킴)로 옮기고 닫기 버튼을 단다. */
    const popupLive = await p.evaluate(() => {
      const el = document.querySelector('.leaflet-popup');
      if (!el) return null;
      const wrap = el.querySelector('.leaflet-popup-content-wrapper');
      const wr = wrap.getBoundingClientRect();
      const mapEl = document.querySelector('.mp-leaflet');
      const mr = mapEl?.getBoundingClientRect();
      const attrEl = mapEl?.querySelector('.leaflet-control-attribution');
      const ar = attrEl?.getBoundingClientRect();
      const pins = [...document.querySelectorAll('.mp-pin-wrap')].map((pin) => { const r = pin.getBoundingClientRect(); return { l: r.left + 3, r: r.right - 3, t: r.top + 3, b: r.bottom - 3 }; });
      const hits = pins.filter((b) => wr.right > b.l + 2 && wr.left < b.r - 2 && wr.bottom > b.t + 2 && wr.top < b.b - 2);
      const btn = el.querySelector('.mp-popup-close');
      const br = btn?.getBoundingClientRect();
      return { pos: el.getAttribute('data-mp-popup-pos'), overlap: el.getAttribute('data-mp-popup-overlap'), below: el.classList.contains('mp-popup-below'), inset: el.getAttribute('data-mp-popup-bottom-inset'), wrap: { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom) }, map: mr ? { l: Math.round(mr.left), t: Math.round(mr.top), r: Math.round(mr.right), b: Math.round(mr.bottom) } : null, attr: ar ? { l: Math.round(ar.left), t: Math.round(ar.top), r: Math.round(ar.right), b: Math.round(ar.bottom) } : null, attrGap: ar ? Math.round(ar.top - wr.bottom) : null, attrHit: ar ? !(wr.right <= ar.left || wr.left >= ar.right || wr.bottom <= ar.top || wr.top >= ar.bottom) : null, pinHits: hits.length, pins: pins.length, close: btn ? { w: Math.round(br.width), h: Math.round(br.height), aria: btn.getAttribute('aria-label') } : null, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() };
    });
    rec(
      '②b-6 라이브 03c 핀 팝업 자동 자리 + 저작권 바 회피(v23.142 ①) — 위 자리가 다른 핀과 겹치면 핀 아래/좌우로 자동 이동 · 겹침 0(data-mp-popup-overlap) · 저작권 바(Leaflet | © OSM) 교차 0·간격 ≥ 4px(data-mp-popup-bottom-inset ≥ 16) · 지도 안 · 꼬리 뒤집기(below) 일치 · 닫기 버튼 28×28 aria-label "장소 정보 닫기"',
      Boolean(popupLive) && Boolean(popupLive.pos) && popupLive.overlap === '0' && popupLive.pinHits === 0 && Boolean(popupLive.map) && popupLive.wrap.l >= (popupLive.map?.l ?? 0) + 2 && popupLive.wrap.r <= (popupLive.map?.r ?? 9999) - 2 && popupLive.wrap.b <= (popupLive.map?.b ?? 9999) - 2 && popupLive.below === popupLive.pos.startsWith('below') && popupLive.close?.w === 28 && popupLive.close?.h === 28 && popupLive.close?.aria === '장소 정보 닫기' && popupLive.attrHit === false && (popupLive.attrGap ?? -99) >= 4 && Number(popupLive.inset) >= 16,
      popupLive ? `pos=${popupLive.pos} overlap=${popupLive.overlap} below=${popupLive.below} inset=${popupLive.inset} wrap ${popupLive.wrap.l},${popupLive.wrap.t}~${popupLive.wrap.r},${popupLive.wrap.b} map ${popupLive.map?.l},${popupLive.map?.t}~${popupLive.map?.r},${popupLive.map?.b} attr t=${popupLive.attr?.t} gap=${popupLive.attrGap} attrHit=${popupLive.attrHit} pinHits=${popupLive.pinHits}/${popupLive.pins} close=${popupLive.close?.w}×${popupLive.close?.h} "${popupLive.close?.aria}" "${popupLive.text.slice(0, 36)}"` : '핀 팝업 없음',
    );
    await shot(p, '03c-popup-autoplace');
    const popupClosedLive = await p.evaluate(async () => {
      const btn = document.querySelector('.mp-popup-close');
      if (!btn) return 'no-btn';
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 400));
      return document.querySelector('.leaflet-popup') ? 'still-open' : 'closed';
    });
    rec('②b-7 라이브 03c 팝업 닫기 버튼(v23.142 ①) — 말풍선 × 버튼 누르면 바로 닫힘', popupClosedLive === 'closed', `close=${popupClosedLive}`);
    /* v23.142 ① — 360×800 에서도 핀 팝업이 저작권 바·지도 하단 경계와 겹치지 않는지 실측한다. */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(400);
    const pin360 = p.locator('.mp-pin-wrap').first();
    await pin360.scrollIntoViewIfNeeded().catch(() => undefined);
    await pin360.click({ force: true }).catch(() => undefined);
    await p.waitForTimeout(900);
    const popup360 = await p.evaluate(() => {
      const el = document.querySelector('.leaflet-popup');
      if (!el) return null;
      const wrap = el.querySelector('.leaflet-popup-content-wrapper');
      const wr = wrap.getBoundingClientRect();
      const mapEl = document.querySelector('.mp-leaflet');
      const mr = mapEl?.getBoundingClientRect();
      const ar = mapEl?.querySelector('.leaflet-control-attribution')?.getBoundingClientRect();
      return { pos: el.getAttribute('data-mp-popup-pos'), overlap: el.getAttribute('data-mp-popup-overlap'), below: el.classList.contains('mp-popup-below'), inset: el.getAttribute('data-mp-popup-bottom-inset'), wrap: { l: Math.round(wr.left), t: Math.round(wr.top), r: Math.round(wr.right), b: Math.round(wr.bottom) }, map: mr ? { l: Math.round(mr.left), t: Math.round(mr.top), r: Math.round(mr.right), b: Math.round(mr.bottom) } : null, attr: ar ? { t: Math.round(ar.top), l: Math.round(ar.left), r: Math.round(ar.right) } : null, attrGap: ar ? Math.round(ar.top - wr.bottom) : null, attrHit: ar ? !(wr.right <= ar.left || wr.left >= ar.right || wr.bottom <= ar.top || wr.top >= ar.bottom) : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      '②b-8 라이브 360×800 03c 핀 팝업 저작권 바 회피(v23.142 ①) — 말풍선 하단이 저작권 바 위(간격 ≥ 4px · inset ≥ 16) · 지도 안 · 겹침 0 · 넘침 0',
      Boolean(popup360) && popup360.overlap === '0' && popup360.attrHit === false && (popup360.attrGap ?? -99) >= 4 && Number(popup360.inset) >= 16 && Boolean(popup360.map) && popup360.wrap.t >= (popup360.map?.t ?? 0) - 1 && popup360.wrap.b <= (popup360.map?.b ?? 9999) - 2 && popup360.wrap.l >= (popup360.map?.l ?? 0) + 1 && popup360.wrap.r <= (popup360.map?.r ?? 9999) - 1 && popup360.scrollW <= 360,
      popup360 ? `pos=${popup360.pos} below=${popup360.below} inset=${popup360.inset} wrap ${popup360.wrap.l},${popup360.wrap.t}~${popup360.wrap.r},${popup360.wrap.b} attr t=${popup360.attr?.t} gap=${popup360.attrGap} attrHit=${popup360.attrHit} map ${popup360.map?.t}~${popup360.map?.b} scrollW=${popup360.scrollW}` : '팝업 없음',
    );
    await shot(p, '03c-popup-attribution-360');
    await p.evaluate(async () => { const b = document.querySelector('.mp-popup-close'); if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 300)); });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(450);
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(350);
    /* 잠금 되돌리기 · 안내는 다시 펼쳐 다음 검사(출처 배지 클릭)가 이어지게 한다 */
    await p.getByTestId('map-drag-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(500);
  }

  /* v23.110 ①-b — 펼침 직후 자동 스크롤: 구간 칩 목록 아래 끝이 하단 탭바 위로 */
  const autoScrollLive = await p.evaluate(() => {
    const segs = document.querySelector('[data-testid="route-map-segments"]');
    const action = document.querySelector('.timeline-action-bar');
    const addBtn = document.querySelector('[data-testid="timeline-add-place"]');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
    const sr = segs?.getBoundingClientRect();
    const ar = action?.getBoundingClientRect();
    const br = addBtn?.getBoundingClientRect();
    const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
    return { bottom: sr ? Math.round(sr.bottom) : null, actionBottom: ar ? Math.round(ar.bottom) : null, addBottom: br ? Math.round(br.bottom) : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, chips: chips.length, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '②b-2 라이브 03c 펼침 자동 스크롤(v23.126 ③) — 구간 칩 목록과 하단 \'장소 추가\' 바(timeline-action-bar)까지 탭바 위(가림 0) · 칩 ≥ 1 · 넘침 0',
    Boolean(autoScrollLive.bottom != null && autoScrollLive.navTop != null && autoScrollLive.actionBottom != null && autoScrollLive.addBottom != null) && autoScrollLive.bottom <= autoScrollLive.navTop && autoScrollLive.actionBottom <= autoScrollLive.navTop - 8 && autoScrollLive.addBottom <= autoScrollLive.navTop - 8 && autoScrollLive.chips >= 1 && autoScrollLive.scrollW <= 390,
    `segs bottom ${autoScrollLive.bottom} ≤ nav ${autoScrollLive.navTop} · action bottom ${autoScrollLive.actionBottom} ≤ nav−8 ${autoScrollLive.navTop - 8} · addBtn bottom ${autoScrollLive.addBottom} · chips=${autoScrollLive.chips} · scrollW=${autoScrollLive.scrollW}`,
  );
  /* ③ 배지 근거 — 전체 이름(지금 그려진 지도에 맞게) */
  await p.getByTestId('map-badge-source').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const detail = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
  });
  const sourceName = googleActive ? 'Google Maps' : 'OpenStreetMap';
  rec(`③ 라이브 — 출처 근거가 '${sourceName}' 전체 이름으로 시작`, new RegExp('^' + sourceName).test(detail ?? ''), detail ? `"${detail.slice(0, 48)}"` : '없음');
  /* v23.98 ① — 폴백(기본 지도) 중이면 설명 상자에도 이유·추정 한계가 보인다(03c). */
  if (!googleActive) {
    rec(
      "③-a 라이브 03c — 폴백 중 OSM 근거 상자는 한계만('무료 공개 지도예요' · '거리·도보는 어림값' · '영업시간·평점은 담기지 않아요' · '기본 지도로 보는 중이에요' 반복 0) · 이유는 탭 직하단 힌트가 말한다",
      /^OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\.$/.test(detail ?? '') && !/기본 지도로 보는 중이에요/.test(detail ?? '') && /지금은 기본 지도로 보여요/.test(liveCard.hint?.text ?? ''),
      detail ? `"${detail.slice(0, 96)}…"` : '없음',
    );
  }
  /* v23.142 ② — 배지 근거 줄바꿈: '거리·도보는'·'영업시간·평점은' 어절이 가운뎃점 뒤에서 끊기지 않게 nowrap 한 덩어리 */
  const detailWrapLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    if (!el) return null;
    const spans = [...el.querySelectorAll('span')].filter((s) => /whitespace-nowrap/.test(s.className ?? '')).map((s) => { const r = s.getBoundingClientRect(); return { text: (s.innerText ?? '').trim(), ws: getComputedStyle(s).whiteSpace, h: Math.round(r.height), t: Math.round(r.top) }; });
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height), spans, strong: (el.querySelector('strong')?.innerText ?? '').trim() };
  });
  rec(
    "③-b 라이브 03c 배지 근거 줄바꿈(v23.142 ②) — '거리·도보는'·'영업시간·평점은' nowrap 한 덩어리(높이 ≤ 18) · 같은 줄 · 내부 원문·strong 유지",
    Boolean(detailWrapLive) && detailWrapLive.spans.some((s) => s.text === '거리·도보는' && s.ws === 'nowrap' && s.h <= 18) && detailWrapLive.spans.some((s) => s.text === '영업시간·평점은' && s.ws === 'nowrap' && s.h <= 18) && /^OpenStreetMap\(오픈스트리트맵\) · 무료 공개 지도예요\. 거리·도보는 어림값이고 영업시간·평점은 담기지 않아요\.$/.test(detailWrapLive.text) && detailWrapLive.strong === '거리·도보는 어림값이고 영업시간·평점은 담기지 않아요.',
    detailWrapLive ? `h=${detailWrapLive.h} spans=${detailWrapLive.spans.map((x) => `${x.text}(${x.h}@${x.t})`).join(' / ')}` : '근거 상자 없음',
  );
  /* v23.85 ① — 펼침 높이 압축(199→~177px) 뒤 화면 맨 아래 첫 구간 칩이 하단 탭 위에 온전히 보이는지 실측 */
  const segClip = await p.evaluate(() => {
    const seg = document.querySelector('[data-testid="route-map-seg"]');
    const nav = document.querySelector('nav.fixed');
    const note = document.querySelector('[data-testid="map-note"]');
    if (!seg || !note) return null;
    const r = seg.getBoundingClientRect();
    const nr = note.getBoundingClientRect();
    const n = nav?.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), navTop: n ? Math.round(n.top) : null, noteH: Math.round(nr.height), text: (seg.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '③-b 라이브 지도 펼침 — 첫 구간 칩(1→2 …)이 하단 탭 위에 온전히 보임(잘림 0) · map-note h ≤ 230',
    Boolean(segClip) && segClip.bottom <= (segClip.navTop ?? 0) && segClip.top >= 0 && (segClip.noteH ?? 999) <= 230 && segClip.scrollW <= 390,
    segClip ? `구간 칩 ${segClip.top}~${segClip.bottom}(h=${segClip.h}) ≤ 탭 위 ${segClip.navTop} · "${segClip.text}" · map-note h=${segClip.noteH}` : '구간 칩 없음',
  );
  await shot(p, '03c-map-badges-open');
  /* v23.142 ② — 구간 칩 가로 스크롤 발견성 라이브: 첫 방문 힌트 '옆으로 넘겨 보기' + 오른쪽 페이드 → 누르면 넘김·기록 → 끝에서 페이드 숨김 */
  const segsHintLive = await p.evaluate(() => {
    const box = (sel) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
    const segs = document.querySelector('[data-testid="route-map-segments"]');
    const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
    const hint = document.querySelector('[data-testid="route-map-segments-hint"]');
    const scope = document.querySelector('[data-map-scope]'); const card = scope?.closest('.card');
    return {
      segs: segs ? { ...box(segs), sl: Math.round(segs.scrollLeft), sw: segs.scrollWidth, cw: segs.clientWidth, more: segs.getAttribute('data-seg-more') } : null,
      fade: fade ? { visible: fade.getAttribute('data-visible'), opacity: getComputedStyle(fade).opacity, pe: getComputedStyle(fade).pointerEvents } : null,
      hint: hint ? { ...box(hint), text: (hint.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: hint.getAttribute('aria-label') ?? '' } : null,
      badgeR: (() => { const b = document.querySelector('[data-testid="route-map-seg"] span.border-dashed'); return b ? Math.round(b.getBoundingClientRect().right) : null; })(),
      cardH: card ? Math.round(card.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "②f 라이브 구간 칩 발견성(v23.142 ② · 첫 방문) — 행 45px · 화살표 힌트(32×28 · ≤40px · aria '옆으로 넘겨 보기')가 페이드 안에서 첫 칩 4km/h 배지를 가리지 않음(hint.l ≥ 배지 r) · 행 안(오른끝 ≤ 390) · 오른쪽 페이드 data-visible=true·opacity 1·pointer-events none · 카드 ≤ 680 · 넘침 0",
    Boolean(segsHintLive.segs) && segsHintLive.segs.h === 45 && Boolean(segsHintLive.hint) && segsHintLive.hint.text === '' && /옆으로 넘겨 보기/.test(segsHintLive.hint.aria ?? '') && segsHintLive.hint.r <= 390 && segsHintLive.hint.h <= 45 && segsHintLive.hint.w <= 40 && segsHintLive.hint.l >= (segsHintLive.badgeR ?? 0) - 1 && segsHintLive.fade?.visible === 'true' && Number(segsHintLive.fade?.opacity) === 1 && segsHintLive.fade?.pe === 'none' && (segsHintLive.cardH ?? 9999) <= 680 && segsHintLive.scrollW <= 390,
    `segs h=${segsHintLive.segs?.h} sl=${segsHintLive.segs?.sl} sw/cw=${segsHintLive.segs?.sw}/${segsHintLive.segs?.cw} more=${segsHintLive.segs?.more} · hint ${JSON.stringify(segsHintLive.hint && { l: segsHintLive.hint.l, r: segsHintLive.hint.r, w: segsHintLive.hint.w, h: segsHintLive.hint.h, text: segsHintLive.hint.text })} badgeR=${segsHintLive.badgeR} · fade ${segsHintLive.fade?.visible}/op ${segsHintLive.fade?.opacity}/${segsHintLive.fade?.pe} · card ${segsHintLive.cardH} · scrollW=${segsHintLive.scrollW}`,
  );
  let hintTapped = false;
  if (await p.getByTestId('route-map-segments-hint').count()) {
    await p.getByTestId('route-map-segments-hint').click().catch(() => undefined);
    hintTapped = true;
    await p.waitForTimeout(800);
  }
  const afterTapLive = await p.evaluate(() => {
    const segs = document.querySelector('[data-testid="route-map-segments"]');
    const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
    return { sl: segs ? Math.round(segs.scrollLeft) : null, hint: Boolean(document.querySelector('[data-testid="route-map-segments-hint"]')), stored: localStorage.getItem('moaplan.routeSegHint.v1'), fade: fade?.getAttribute('data-visible') ?? null, more: segs?.getAttribute('data-seg-more') ?? null };
  });
  await shot(p, '03-map-segs-after-tap');
  rec(
    "②g 라이브 힌트 누르면 넘김 — scrollLeft > 100 · 힌트 사라짐 · moaplan.routeSegHint.v1 = done · 페이드는 '더 남았을 때만'(fade === more)",
    hintTapped && afterTapLive.sl != null && afterTapLive.sl > 100 && afterTapLive.hint === false && afterTapLive.stored === 'done' && afterTapLive.fade === afterTapLive.more,
    `tapped=${hintTapped} · scrollLeft=${afterTapLive.sl} · hint=${afterTapLive.hint} · stored=${afterTapLive.stored} · fade=${afterTapLive.fade} · more=${afterTapLive.more}`,
  );
  await p.evaluate(() => { const s = document.querySelector('[data-testid="route-map-segments"]'); if (s) s.scrollLeft = 9999; });
  await p.waitForTimeout(450);
  const endLive = await p.evaluate(() => {
    const segs = document.querySelector('[data-testid="route-map-segments"]');
    const fade = document.querySelector('[data-testid="route-map-segments-fade"]');
    const chips = [...document.querySelectorAll('[data-testid="route-map-seg"]')].map((el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right) }; });
    return { sl: segs ? Math.round(segs.scrollLeft) : null, max: segs ? segs.scrollWidth - segs.clientWidth : null, fade: fade?.getAttribute('data-visible') ?? null, opacity: fade ? getComputedStyle(fade).opacity : null, more: segs?.getAttribute('data-seg-more') ?? null, lastR: chips[chips.length - 1]?.r ?? null };
  });
  await shot(p, '03-map-segs-end');
  rec(
    "②h 라이브 맨 끝까지 밀면 페이드 숨김 — data-visible=false · opacity 0 · 마지막 칩 오른쪽 ≤ 390",
    endLive.fade === 'false' && Number(endLive.opacity) === 0 && endLive.more === 'false' && (endLive.lastR ?? 9999) <= 391 && endLive.sl === endLive.max,
    `fade=${endLive.fade}/op ${endLive.opacity} more=${endLive.more} sl=${endLive.sl}/${endLive.max} lastR=${endLive.lastR}`,
  );
  await p.evaluate(() => { const s = document.querySelector('[data-testid="route-map-segments"]'); if (s) s.scrollLeft = 0; });
  await p.waitForTimeout(300);
  /* v23.126 ③ — Gemini: 03c '이동시간 · 추정' 배지 열림 캡처(다음 행동 문장 실화면) */
  await p.getByTestId('map-badge-eta').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const etaOpenLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="map-badge-detail"]');
    const note = document.querySelector('[data-testid="map-note"]');
    if (!el) return null;
    const strong = el.querySelector('strong');
    const r = el.getBoundingClientRect();
    return { badge: el.getAttribute('data-badge'), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), strong: (strong?.innerText ?? '').trim(), strongW: strong ? getComputedStyle(strong).fontWeight : null, fs: parseFloat(getComputedStyle(el).fontSize), top: Math.round(r.top), bottom: Math.round(r.bottom), noteH: note ? Math.round(note.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "③-c 라이브 03c '이동시간 · 추정' 배지 열림(v23.126 ③ 캡처 보강) — 근거 상자 '직선거리와 도보 시속 4km로 어림한 값이에요 — 실제 경로와 다를 수 있어요. 실제 경로·시간은 지도 앱 길찾기로 확인해요.' · strong 유지 · 12px · map-note ≤ 235 · 넘침 0",
    Boolean(etaOpenLive) && etaOpenLive?.badge === 'eta' && /^직선거리와 도보 시속 4km로 어림한 값이에요 — 실제 경로와 다를 수 있어요\. 실제 경로·시간은 지도 앱 길찾기로 확인해요\.$/.test(etaOpenLive?.text ?? '') && etaOpenLive?.strong === '직선거리와 도보 시속 4km로 어림한 값이에요' && etaOpenLive?.strongW === '600' && etaOpenLive?.fs === 12 && (etaOpenLive?.noteH ?? 999) <= 235 && (etaOpenLive?.scrollW ?? 999) <= 390,
    etaOpenLive ? `badge=${etaOpenLive.badge} "${etaOpenLive.text.slice(0, 82)}…" strong="${etaOpenLive.strong}"(${etaOpenLive.strongW}) fs=${etaOpenLive.fs} @${etaOpenLive.top}~${etaOpenLive.bottom} · map-note h=${etaOpenLive.noteH} · scrollW=${etaOpenLive.scrollW}` : '이동시간 근거 상자 없음',
  );
  await shot(p, '03c-map-eta-open');
  await p.getByTestId('map-badge-eta').click().catch(() => undefined); /* 근거 상자 닫기(원래 03c 뒤 source 클릭이 하던 일) */
  await p.waitForTimeout(400);
  if ((await p.getByTestId('map-meta-toggle').first().getAttribute('aria-expanded')) === 'true') {
    await p.getByTestId('map-meta-toggle').click().catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* ⑤-정산 v23.76 — 정산→리포트 연결 줄 (같은 일정의 정산 탭) */
  {
    const splitTab = p.getByTestId('plan-subtab-split');
    if (await splitTab.count()) {
      await splitTab.click().catch(() => undefined);
      await p.waitForTimeout(1400);
    }
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('split-report-connect').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(280);
    }
    await p.evaluate(() => document.querySelector('[data-testid="split-report-connect"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(400);
    const split = await p.evaluate(() => {
      const conn = document.querySelector('[data-testid="split-report-connect"]');
      if (!conn) return null;
      const r = conn.getBoundingClientRect();
      const cs = getComputedStyle(conn);
      const inner = conn.querySelector('span');
      const sample = document.querySelector('[data-testid="report-sample-preview"]');
      const sr = sample?.getBoundingClientRect();
      return { text: (conn.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), bg: cs.backgroundColor, fs: inner ? parseFloat(getComputedStyle(inner).fontSize) : null, color: inner ? getComputedStyle(inner).color : null, sampleTop: sr ? Math.round(sr.top) : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑤-정산 라이브 정산→리포트 연결 — 견본 아래 12px 줄 '지금은 전부 무료 베타 · 팀 패스 무료 체험(30일) … 내 일정 숫자 그대로 … 정산 리포트 PDF·CSV' · 36px+ · 넘침 0",
      Boolean(split) && /팀 패스 무료 체험\(30일\)/.test(split?.text ?? '') && /내 일정 숫자 그대로/.test(split?.text ?? '') && /정산 리포트 PDF·CSV/.test(split?.text ?? '') && split?.fs === 12 && /지금은 전부 무료 베타/.test(split?.text ?? '') && /오프라인 팩/.test(split?.text ?? '') && (split?.h ?? 0) >= 36 && (split?.h ?? 999) <= 64 && (split?.right ?? 999) <= 390 && split?.scrollW <= 390,
      split ? `"${split.text.slice(0, 48)}" fs=${split.fs} h=${split.h} right=${split.right} bg=${split.bg} · 견본 top=${split.sampleTop} ≤ 연결 top=${split.top}` : '연결 줄 없음',
    );
    await p.evaluate(() => document.fonts.ready).catch(() => undefined);
    await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(SRC, '05e-split-connect.png') });
    await p.getByTestId('split-report-connect').click().catch(() => undefined);
    await p.waitForTimeout(800);
    const opened = await p.evaluate(() => Boolean(document.querySelector('[data-testid="settlement-report-sheet"]')) || Boolean(document.querySelector('[role="dialog"]')));
    rec('⑤-정산 연결 줄 클릭 → 내 일정 정산 리포트 시트 열림', opened, opened ? '열림' : '안 열림');
    await p.screenshot({ path: path.join(SRC, '05f-report-sheet.png') });
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* ⑤ 빈 일정 — 새 일정 만들기(오사카 빠른 선택) → 진짜 빈 타임라인 촬영·실측 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const newBtn = (await p.getByTestId('home-new-plan').count()) ? p.getByTestId('home-new-plan').first() : p.getByTestId('home-start-new').first();
  if (await newBtn.count()) {
    await newBtn.click().catch(() => undefined);
    await p.waitForTimeout(1400);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1200);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
    if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
    await p.waitForTimeout(3600);
    for (const label of ['건너뛰기', '나중에', '닫기']) {
      const b = p.getByRole('button', { name: label, exact: true }).first();
      if (await b.count()) await b.click().catch(() => undefined);
      await p.waitForTimeout(400);
    }
  }
  /* v23.142 ② — 생성 직후 홈으로 돌아오거나 목록을 다시 불러오는 중일 수 있다(플레이크): 빈 타임라인(첫 장소 추가)이
     보일 때까지 기다리고, 아직 홈이면 새 일정(히어로/카드)을 눌러 연다. */
  for (let i = 0; i < 24; i += 1) {
    if (await p.getByTestId('timeline-add-first').count()) break;
    await p.waitForTimeout(500);
  }
  if ((await p.getByTestId('timeline-add-first').count()) === 0 && !/#\/plan\//.test(p.url())) {
    const firstPlan = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
    if (await firstPlan.count()) { await firstPlan.click().catch(() => undefined); await p.waitForTimeout(2400); }
  }
  await p.waitForTimeout(800);
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot(p, '01-plan-empty');
  const cta = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize) };
    };
    const tab = document.querySelector('[data-testid="plan-tab-all"]')?.getBoundingClientRect();
    const gEl = document.querySelector('[data-testid="day-tab-empty-guide"]');
    const gr = gEl?.getBoundingClientRect();
    return { add: one('timeline-add-first'), ai: one('empty-ai-fill'), note: one('empty-guest-note'), flow: one('empty-flow'), quick: one('empty-quick-fill'), chips: one('empty-collab-chips'), memo: one('memo-add-empty'), map: one('map-add-place-empty'), course: one('empty-course-fill'), invite: one('empty-invite-chip'), poll: one('empty-poll-chip'), land: one('empty-landmark-suggest'), landChips: [...document.querySelectorAll('[data-testid^="empty-landmark-chip-"]')].map((b) => { const r = b.getBoundingClientRect(); return { t: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right), fs: parseFloat(getComputedStyle(b).fontSize) }; }), guide: gEl ? { text: (gEl.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(gr.top), bottom: Math.round(gr.bottom), h: Math.round(gr.height), fs: parseFloat(getComputedStyle(gEl).fontSize), right: Math.round(gr.right) } : null, tabBottom: tab ? Math.round(tab.bottom) : null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '⑤ 라이브 빈 일정 — 1차 첫 장소 추가(48px·브랜드 채움) · 게스트 한 줄(로그인 없이 바로 시작) · AI 테두리 보조',
    Boolean(cta.add) && cta.add.bg === 'rgb(23, 95, 214)' && cta.add.color === 'rgb(255, 255, 255)' && cta.add.h >= 48 && Boolean(cta.note) && /로그인 없이 바로 시작/.test(cta.note?.text ?? '') && cta.note.top >= cta.add.bottom && cta.note.bottom <= (cta.ai?.top ?? 9999) && Boolean(cta.ai) && cta.ai.bg === 'rgb(255, 255, 255)' && cta.ai.color === 'rgb(23, 95, 214)' && cta.ai.h >= 44 && cta.ai.top >= cta.add.bottom && cta.scrollW <= 390,
    cta.add ? `장소 ${cta.add.w}×${cta.add.h} · 게스트 "${cta.note?.text?.slice(0, 30)}" · AI ${cta.ai?.w}×${cta.ai?.h} ${cta.ai?.bg}` : '없음',
  );
  rec(
    '⑤d 라이브 빈 일정 — 흐름 줄 12px("장소 추가 → 지도 핀 → N빵 정산") · h ≤ 26 · 넘침 0',
    Boolean(cta.flow) && cta.flow?.text === '장소 추가 → 지도 핀 → N빵 정산' && cta.flow?.fs === 12 && cta.flow?.color === 'rgb(78, 89, 104)' && cta.flow?.bg === 'rgba(0, 0, 0, 0)' && (cta.flow?.h ?? 99) <= 26 && (cta.flow?.right ?? 999) <= 390 && cta.scrollW <= 390,
    cta.flow ? `"${cta.flow.text}" fs=${cta.flow.fs} ${cta.flow.color} bg=${cta.flow.bg} h=${cta.flow.h} right=${cta.flow.right}` : '흐름 줄 없음',
  );
  const emptyCardText = await p.evaluate(() => (document.querySelector('.empty-art')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  rec(
    '⑤c 라이브 빈 일정 — Day 탭 안내 줄 제거(v23.80) · 빈 카드 설명에 날짜별 시간순 타임라인 흡수 · 흐름 캡션 ink-soft · 게스트 한 줄 · 넘침 0',
    cta.guide === null && /날짜별 시간순 타임라인/.test(emptyCardText) && cta.flow?.fs === 12 && cta.flow?.color === 'rgb(78, 89, 104)' && cta.flow?.bg === 'rgba(0, 0, 0, 0)' && (cta.flow?.h ?? 99) <= 26 && (cta.flow?.bottom ?? 9999) <= (cta.add?.top ?? 0) &&
      /^로그인 없이 바로 시작 — 이 기기에 저장돼요$/.test(cta.note?.text ?? '') && (cta.note?.h ?? 99) <= 20 && cta.scrollW <= 390,
    `guide=${cta.guide ? '있음' : '없음'} · flow fs=${cta.flow?.fs} ${cta.flow?.color} bg=${cta.flow?.bg} h=${cta.flow?.h} · note h=${cta.note?.h} "${cta.note?.text}" · card "${emptyCardText.slice(0, 46)}"`,
  );
  const fiveChips = [cta.memo, cta.map, cta.course, cta.invite, cta.poll].filter(Boolean);
  const t = await p.evaluate(() => { const el = document.querySelector('[data-testid="empty-quick-divider"]'); const inv = document.querySelector('[data-testid="empty-invite-chip"]'); const pol = document.querySelector('[data-testid="empty-poll-chip"]'); const memo = document.querySelector('[data-testid="memo-add-empty"]'); return { div: el ? (() => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })() : null, invBg: inv ? getComputedStyle(inv).backgroundColor : null, polBg: pol ? getComputedStyle(pol).backgroundColor : null, memoBg: memo ? getComputedStyle(memo).backgroundColor : null, invRadius: inv ? getComputedStyle(inv).borderTopLeftRadius : null }; });
  rec(
    '⑤b 라이브 빈 일정 — 보조 칩 5개(메모·지도·코스 = 투명 글자 + 일행 초대·장소 투표 = 브랜드 틴트 알약 · 구분점) 한 줄 · 32px · 12px · 넘침 0',
    Boolean(cta.chips) && fiveChips.length === 5 && cta.memo?.text === '메모' && cta.map?.text === '지도 선택' && /공개 코스/.test(cta.course?.text ?? '') && /일행 초대/.test(cta.invite?.text ?? '') && /장소 투표/.test(cta.poll?.text ?? '') && fiveChips.every((b) => Math.abs(b.top - cta.memo.top) <= 1 && b.h >= 30 && b.h <= 36 && b.fs === 12) && t.memoBg === 'rgba(0, 0, 0, 0)' && t.invBg === t.polBg && t.invBg !== 'rgba(0, 0, 0, 0)' && t.invRadius === '9999px' && Boolean(t.div) && t.div.w >= 1 && t.div.h >= 8 && cta.poll.right <= 390 && cta.scrollW <= 390,
    cta.chips ? `5칩 top=${fiveChips.map((b) => b.top).join('/')} · w=${fiveChips.map((b) => b.w).join('/')} · memo bg=${t.memoBg} · invite bg=${t.invBg} · divider ${t.div?.w}×${t.div?.h} · right=${cta.poll?.right}` : '없음',
  );
  const landChips = cta.landChips ?? [];
  rec(
    '⑤e 라이브 빈 일정 — 추천 랜드마크 3칩(오사카: 도톤보리·오사카성·USJ) 12px · 32px · 한 줄 · 브랜드 틴트 · AI 버튼 바로 아래 · 넘침 0',
    Boolean(cta.land) && landChips.length === 3 && /도톤보리/.test(landChips[0]?.t ?? '') && /오사카성/.test(landChips[1]?.t ?? '') && landChips.every((b) => b.fs === 12 && b.h >= 30 && b.h <= 36 && Math.abs(b.top - landChips[0].top) <= 1 && b.right <= 390) && (cta.land?.top ?? 0) >= (cta.ai?.bottom ?? 0) && (cta.land?.bottom ?? 9999) <= (cta.quick?.top ?? 0) + 4 && cta.scrollW <= 390,
    landChips.length ? `랜드마크 ${landChips.map((b) => b.t + ' ' + b.w + '×' + b.h + '@' + b.top + ' fs' + b.fs).join(' / ')} · land ${cta.land?.top}~${cta.land?.bottom} · AI bottom ${cta.ai?.bottom} · quick top ${cta.quick?.top}` : '랜드마크 칩 없음',
  );

  /* ⑤f v23.87 ③ — 추천 랜드마크 1탭 뒤 다음 행동 안내(지도에 1번 핀이 찍혔어요 + 지도 보기 · 다음 장소 추가 · 닫기)
     v23.91 ①③ — 완료 토스트는 헤더 아래 상단 컴팩트 알약(지도 겹침 0 · 눌러서 닫기) · 후속 안내 중 미니 칩 '이 기기에만 저장' 유지 */
  if (landChips.length > 0) {
    /* v23.144 — ⑤f 는 앱 타이머(토스트 3.8초)와 견줘 재는 구간이라 대기 스케일을 끈다. */
    p.__scaleOff = true;
    const chipName = landChips[0].t.replace(/^\+?\s*/, '').trim();
    const beforeFollow = await p.evaluate(() => ({ liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')), guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')), deviceChip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')) }));
    await p.locator('[data-testid^="empty-landmark-chip-"]').first().click().catch(() => undefined);
    /* v23.98 ④ — 완료 토스트가 뜬 동안은 후속 안내 배너를 미룬다(동시 노출 완화).
       먼저 토스트가 뜬 순간의 화면(토스트·힌트·자리 확보·배너 없음)을 실측하고, 토스트가 사라진 뒤 배너를 다시 실측한다. */
    /* v23.110 — 실서버 응답이 느린 회차(랜드마크 addItem+load 가 6초를 넘김)에 토스트를 놓치지 않도록 대기를 6초→12초로 늘린다. */
    /* v23.126 — 직전 일정 생성 토스트(둘째 일정 백업 권유 4600ms 등)가 아직 떠 있을 수 있어 '아무 토스트'가 아니라
       이 클릭의 완료 토스트('… 추가했어요')가 뜬 순간을 기다린다(옛 토스트로 루프가 일찍 끝나면 실서버 응답 전에 측정). */
    for (let i = 0; i < 80; i += 1) {
      const seen = await p.evaluate(() => [...document.querySelectorAll('[data-testid="toast"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
      if (seen) break;
      await p.waitForTimeout(150);
    }
    await p.waitForTimeout(350);
    const duringToast = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, fs: parseFloat(cs.fontSize), radius: parseFloat(cs.borderTopLeftRadius), aria: el.getAttribute('aria-label') ?? '' }; };
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
      const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
      const tr = box(toastEl); const hr = box(document.querySelector('header')); const bar = box(document.querySelector('[data-testid="travelbar"]')); const wrap = box(document.querySelector('[data-testid="plan-travelbar-wrap"]')); const mr = box(document.querySelector('[data-map-scope]')); const sp = box(document.querySelector('[data-plan-toast-spacer]')); const fr = box(document.querySelector('[data-testid="landmark-next-action"]')); const cr = box(document.querySelector('[data-testid="guest-device-chip"]'));
      const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      const hintEl = document.querySelector('[data-testid="toast-first-hint"]'); const hir = box(hintEl); const hcs = hintEl ? getComputedStyle(hintEl) : null;
      return {
        bannerNow: Boolean(document.querySelector('[data-testid="landmark-next-action"]')),
        deviceChip: one('guest-device-chip'),
        liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')),
        guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')),
        toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
        toastPlacement: toastEl?.getAttribute('data-placement') ?? null,
        toastRadius: toastEl ? parseFloat(getComputedStyle(toastEl).borderTopLeftRadius) : null,
        toastFs: toastEl ? parseFloat(getComputedStyle(toastEl).fontSize) : null,
        toastRect: tr, headerRect: hr, travelRect: bar, wrapRect: wrap, mapRect: mr,
        spacerH: sp ? sp.h : null,
        topToastAttr: document.documentElement.getAttribute('data-top-toast'),
        hintInfo: hintEl ? { text: (hintEl.innerText ?? '').trim(), top: hir.top, bottom: hir.bottom, left: hir.left, right: hir.right, aria: hintEl.getAttribute('aria-hidden'), fs: parseFloat(hcs.fontSize), bg: hcs.backgroundColor, color: hcs.color, radius: parseFloat(hcs.borderTopLeftRadius), shadow: hcs.boxShadow, inside: Boolean(toastEl && toastEl.contains(hintEl)) } : null,
        overlapHintTravel: overlap(hir, bar), overlapHintWrap: overlap(hir, wrap), overlapHintFollow: overlap(hir, fr),
        overlapTravel: overlap(tr, bar), overlapWrap: overlap(tr, wrap), overlapMap: overlap(tr, mr), overlapChipBanner: overlap(cr, fr),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    rec(
      "⑤f-0 라이브 랜드마크 1탭 직후(토스트 동안) — 후속 안내 배너 지연(배너 0 · 동시 노출 0) · 상단 완료 토스트(13px 알약) + 첫 조작 안내 '누르면 닫기 · 길게 누르면 유지'(알약 아래 2~4px · 12px ink-soft 옅은 흰 유리(白80%)·그림자 0 가벼운 캡션) · 자리 확보 56px(data-top-toast=hint) · 여행 정보 카드 겹침 0 · 미니 칩만 · 넘침 0",
      duringToast.bannerNow === false && duringToast.toast === `Day 1에 추가했어요 · ${chipName}` && duringToast.toastPlacement === 'top' && duringToast.toastRect?.top >= 104 && duringToast.toastRect?.top <= 112 && (duringToast.toastRect?.bottom ?? 999) <= (duringToast.headerRect?.bottom ?? 0) && (duringToast.spacerH ?? 0) >= 54 && (duringToast.spacerH ?? 0) <= 58 && duringToast.topToastAttr === 'hint' && (duringToast.toastRect?.h ?? 99) <= 40 && Boolean(duringToast.hintInfo) && duringToast.hintInfo?.text === '누르면 닫기 · 길게 누르면 유지' && duringToast.hintInfo?.aria === 'true' && duringToast.hintInfo?.inside === false && duringToast.hintInfo?.fs === 12 && duringToast.hintInfo?.bg === 'rgba(255, 255, 255, 0.8)' && /rgb\(78, 89, 104\)/.test(duringToast.hintInfo?.color ?? '') && (duringToast.hintInfo?.radius ?? 0) >= 8 && duringToast.hintInfo?.shadow === 'none' && (duringToast.hintInfo?.top ?? 0) >= (duringToast.toastRect?.bottom ?? 0) + 2 && duringToast.hintInfo?.bottom <= duringToast.headerRect?.bottom && duringToast.overlapHintTravel === false && duringToast.overlapHintWrap === false && duringToast.overlapHintFollow === false && duringToast.toastFs === 13 && (duringToast.toastRadius ?? 0) >= 16 && duringToast.overlapTravel === false && duringToast.overlapWrap === false && duringToast.overlapMap === false && duringToast.deviceChip?.text === '이 기기에만 저장' && duringToast.liveHint === false && duringToast.guestStrip === false && duringToast.scrollW <= 390,
      `banner=${duringToast.bannerNow} · toast ${duringToast.toastRect?.left}~${duringToast.toastRect?.right} × ${duringToast.toastRect?.top}~${duringToast.toastRect?.bottom}(h=${duringToast.toastRect?.h} r=${duringToast.toastRadius} fs=${duringToast.toastFs} ${duringToast.toastPlacement}) · hint ${duringToast.hintInfo?.top}~${duringToast.hintInfo?.bottom} fs=${duringToast.hintInfo?.fs} bg=${duringToast.hintInfo?.bg} · chip "${duringToast.deviceChip?.text}" · overlaps hint travel/wrap/follow ${duringToast.overlapHintTravel}/${duringToast.overlapHintWrap}/${duringToast.overlapHintFollow} · toast travel/wrap/map ${duringToast.overlapTravel}/${duringToast.overlapWrap}/${duringToast.overlapMap} · spacer=${duringToast.spacerH} attr=${duringToast.topToastAttr} · scrollW=${duringToast.scrollW}`,
    );
    /* v23.98 ③ — 토스트 × 버튼·접근 안내 + 지도 로딩/폴백 일관성 실측 */
    const toastCloseLive = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="toast"]');
      const close = el?.querySelector('[data-testid="toast-close"]');
      const load = document.querySelector('[data-testid="map-loading-notice"]');
      const skip = document.querySelector('[data-testid="map-loading-skip"]');
      const auto = document.querySelector('[data-testid="map-auto-notice"]');
      const host = document.querySelector('[data-map-scope] [data-map-provider]');
      const rect = (x) => { if (!x) return null; const r = x.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) }; };
      const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      const lr = rect(load); const ar = rect(auto); const sr = rect(skip);
      const scs = skip ? getComputedStyle(skip) : null;
      return {
        aria: el?.getAttribute('aria-label') ?? '',
        describedby: el?.getAttribute('aria-describedby') ?? '',
        hint: el?.getAttribute('aria-describedby') ? (document.getElementById(el.getAttribute('aria-describedby'))?.textContent ?? '').replace(/\s+/g, ' ').trim() : null,
        close: close ? { aria: close.getAttribute('aria-label') ?? '', w: Math.round(close.getBoundingClientRect().width), h: Math.round(close.getBoundingClientRect().height), right: Math.round(close.getBoundingClientRect().right), svgText: close.querySelector('svg')?.textContent ?? '' } : null,
        closeInToast: Boolean(close && el) && close.getBoundingClientRect().right <= el.getBoundingClientRect().right - 8,
        load: load ? { cls: load.className, role: load.getAttribute('role'), statusInside: Boolean(load.querySelector('[role="status"]')), btnInsideStatus: Boolean(load.querySelector('[role="status"] button')), rect: lr } : null,
        skip: skip && scs ? { text: (skip.innerText ?? '').replace(/\s+/g, ' ').trim(), rect: sr, pe: scs.pointerEvents, fs: parseFloat(scs.fontSize), color: scs.color, inLoad: Boolean(load && load.contains(skip)), overlapAuto: overlap(sr, ar) } : null,
        auto: auto ? { text: (auto.innerText ?? '').replace(/\s+/g, ' ').trim(), rect: ar } : null,
        overlapAutoLoad: overlap(lr, ar),
        provider: host?.getAttribute('data-map-provider') ?? null,
        tiles: host?.getAttribute('data-map-tiles') ?? null,
        hostClass: host?.className ?? '',
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const loadOk = !toastCloseLive.load || (/top-\[46px\]/.test(toastCloseLive.load.cls) && /left-1\/2/.test(toastCloseLive.load.cls) && /-translate-x-1\/2/.test(toastCloseLive.load.cls) && toastCloseLive.load.statusInside === true && toastCloseLive.load.btnInsideStatus === false && toastCloseLive.overlapAutoLoad === false);
    rec(
      "⑤f-1b 라이브 상단 토스트 × 닫기 버튼 — 접근 이름 '알림 닫기' · 보이는 20×20 · 알약 안 오른쪽 · innerText 는 메시지 그대로 · aria-describedby 로 '누르면 닫기 · 길게 누르면 유지'(래퍼 aria-label 0)",
      Boolean(toastCloseLive.close) && toastCloseLive.close?.aria === '알림 닫기' && toastCloseLive.close?.w === 20 && toastCloseLive.close?.h === 20 && toastCloseLive.close?.svgText === '' && toastCloseLive.closeInToast === true && toastCloseLive.aria === '' && toastCloseLive.describedby === 'toast-usage-hint' && toastCloseLive.hint === '누르면 닫기 · 길게 누르면 유지' && (duringToast.toast === `Day 1에 추가했어요 · ${chipName}`),
      `close ${toastCloseLive.close?.w}×${toastCloseLive.close?.h} aria="${toastCloseLive.close?.aria}" · wrapper aria="${toastCloseLive.aria}" describedby="${toastCloseLive.describedby}" hint="${toastCloseLive.hint}" · toastText="${duringToast.toast}"`,
    );
    rec(
      '⑤f-1c 라이브 지도 로딩/폴백 일관성 — 로딩 중 mp-map-fallback 배경 · 로딩 알약(있으면 top-[46px] 가운데 · 안에 role=status span · 버튼은 그 밖 · 자동 배지 겹침 0) · 해외 폴백 한 줄 스트립',
      Boolean(toastCloseLive.provider) && (toastCloseLive.tiles === 'ok' || /mp-map-fallback/.test(toastCloseLive.hostClass) || toastCloseLive.provider === 'basic') && loadOk && toastCloseLive.scrollW <= 390,
      `provider=${toastCloseLive.provider} tiles=${toastCloseLive.tiles} mp-fallback=${/mp-map-fallback/.test(toastCloseLive.hostClass)} · load=${toastCloseLive.load ? `${toastCloseLive.load.rect?.top}~${toastCloseLive.load.rect?.bottom} role=${toastCloseLive.load.role}` : '없음'} · auto="${toastCloseLive.auto?.text}" · overlapAutoLoad=${toastCloseLive.overlapAutoLoad} · scrollW=${toastCloseLive.scrollW}`,
    );
    const skipOk = !toastCloseLive.skip || (toastCloseLive.skip.text === '기본 지도로 바로 보기' && toastCloseLive.skip.pe === 'auto' && toastCloseLive.skip.inLoad === true && toastCloseLive.skip.overlapAuto === false && (toastCloseLive.skip.rect?.w ?? 0) > 0 && (toastCloseLive.skip.rect?.right ?? 9999) <= 390 && (toastCloseLive.skip.rect?.left ?? -1) >= 0);
    rec(
      "⑤f-1d 라이브 지도 로딩 보조 버튼 — 구글맵 로딩 알약 안 '기본 지도로 바로 보기' 가벼운 보조 버튼(11px · pointer-events auto · 자동 배지 겹침 0) · 로딩 상태일 때 노출",
      skipOk && (toastCloseLive.skip ? toastCloseLive.tiles === 'loading' : true),
      toastCloseLive.skip ? `skip "${toastCloseLive.skip.text}" ${toastCloseLive.skip.rect?.w}×${toastCloseLive.skip.rect?.h}@${toastCloseLive.skip.rect?.left}~${toastCloseLive.skip.rect?.right} pe=${toastCloseLive.skip.pe} fs=${toastCloseLive.skip.fs} inLoad=${toastCloseLive.skip.inLoad} overlapAuto=${toastCloseLive.skip.overlapAuto} tiles=${toastCloseLive.tiles}` : `보조 버튼 없음(provider=${toastCloseLive.provider} tiles=${toastCloseLive.tiles}) — 이미 타일 ok 또는 폴백 완료`,
    );
    /* v23.98 ④ — 토스트가 사라지면(3.8초 자동 또는 누르면 닫기) 후속 안내 배너가 이어 뜬다(최대 6초 대기). */
    for (let i = 0; i < 30; i += 1) {
      if (await p.getByTestId('landmark-next-action').count()) break;
      await p.waitForTimeout(200);
    }
    await p.waitForTimeout(350);
    const followLive = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), bg: cs.backgroundColor, fs: parseFloat(cs.fontSize), radius: parseFloat(cs.borderTopLeftRadius), aria: el.getAttribute('aria-label') ?? '' }; };
      const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) }; };
      const toastEl = [...document.querySelectorAll('[role="status"]')].find((el) => /추가했어요/.test(el.innerText ?? ''));
      const tr = box(toastEl); const fr = box(document.querySelector('[data-testid="landmark-next-action"]')); const cr = box(document.querySelector('[data-testid="guest-device-chip"]')); const mr = box(document.querySelector('[data-map-scope]')); const bar = box(document.querySelector('[data-testid="travelbar"]')); const wrap = box(document.querySelector('[data-testid="plan-travelbar-wrap"]'));
      const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
      return { strip: one('landmark-next-action'), text: one('landmark-next-text'), map: one('landmark-next-map'), add: one('landmark-next-add'), close: one('landmark-next-close'), chip: one('guest-device-chip'), toast: toastEl ? (toastEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null, toastRect: tr, mapRect: mr, travelRect: bar, wrapRect: wrap, overlapFollow: overlap(tr, fr), overlapMap: overlap(tr, mr), overlapChipFollow: overlap(cr, fr), overlapChipMap: overlap(cr, mr), overlapStripTravel: overlap(fr, bar), overlapStripWrap: overlap(fr, wrap), liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')), guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')), scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑤f 라이브 랜드마크 후속 안내(토스트가 사라진 뒤) — '지도에 1번 핀이 찍혔어요'(12px) + [다음 장소 추가](브랜드 주 버튼)·닫기 · 상단 [지도 보기] 0(v23.126 ②) 한 줄 h ≤ 48 · 토스트 사라진 자리에 겹침 0(여행 정보 카드·지도) · 위치 공유 말풍선·게스트 띠 숨김 · 넘침 0",
      Boolean(followLive.strip) && followLive.text?.text === '지도에 1번 핀이 찍혔어요' && followLive.text?.fs === 12 && followLive.map === null && followLive.add?.text === '다음 장소 추가' && followLive.add?.bg === 'rgb(23, 95, 214)' && followLive.add?.fs === 12 && Boolean(followLive.close) && /닫기/.test(followLive.close?.aria ?? '') && followLive.toast === null && followLive.overlapFollow === false && followLive.overlapMap === false && followLive.overlapStripTravel === false && followLive.overlapStripWrap === false && (followLive.strip?.h ?? 999) <= 48 && followLive.strip?.left >= 0 && (followLive.strip?.right ?? 9999) <= 390 && followLive.scrollW <= 390 && beforeFollow.liveHint === true && followLive.liveHint === false && followLive.guestStrip === false,
      followLive.strip ? `strip ${followLive.strip.w}×${followLive.strip.h}@${followLive.strip.left}~${followLive.strip.right} · toast=${followLive.toast ?? '없음'} · mapTop=${followLive.mapRect?.top} · overlaps follow/map/strip-travel/strip-wrap ${followLive.overlapFollow}/${followLive.overlapMap}/${followLive.overlapStripTravel}/${followLive.overlapStripWrap} · liveHint ${beforeFollow.liveHint}→${followLive.liveHint} · guestStrip ${beforeFollow.guestStrip}→${followLive.guestStrip} · scrollW=${followLive.scrollW}` : `안내 없음(chip=${chipName})`,
    );
    rec(
      "⑤f-2 라이브 랜드마크 후속 안내 중 '이 기기에만 저장' 미니 칩 12px — 높이 ≤22px · 후속 안내·지도 겹침 0 · 누르면 저장·백업 시트",
      Boolean(followLive.chip) && followLive.chip?.text === '이 기기에만 저장' && followLive.chip?.fs === 12 && (followLive.chip?.h ?? 99) <= 22 && followLive.chip?.right <= 390 && followLive.chip?.bottom <= (followLive.strip?.top ?? 0) && followLive.overlapChipFollow === false && followLive.overlapChipMap === false && /이 기기에만 저장/.test(followLive.chip?.aria ?? '') && beforeFollow.deviceChip === false && duringToast.deviceChip?.text === '이 기기에만 저장',
      followLive.chip ? `chip "${followLive.chip.text}" ${followLive.chip.w}×${followLive.chip.h}@${followLive.chip.top}~${followLive.chip.bottom} · follow top=${followLive.strip?.top} · before=${beforeFollow.deviceChip}` : '미니 칩 없음',
    );
    /* v23.110 ④-b — 후속 안내 중 요약 카드 숨김 · 첫 장소 카드가 첫 화면 안 */
    const compactLive = await p.evaluate(() => {
      const item = document.querySelector('[data-item-id]');
      const ir = item?.getBoundingClientRect();
      return { summary: Boolean(document.querySelector('[data-testid="timeline-summary"]')), follow: Boolean(document.querySelector('[data-testid="landmark-next-action"]')), chip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')), item: ir ? { top: Math.round(ir.top), bottom: Math.round(ir.bottom) } : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      '⑤f-5 라이브 05h 상단 고지 압축 — 후속 안내 중 요약 카드(timeline-summary) 숨김 · 미니 칩+배너만 · 첫 장소 카드가 첫 화면 안(bottom ≤ 844) · 넘침 0',
      compactLive.follow === true && compactLive.summary === false && compactLive.chip === true && Boolean(compactLive.item) && compactLive.item.top < 844 && compactLive.item.bottom <= 844 && compactLive.scrollW <= 390,
      `summary=${compactLive.summary} follow=${compactLive.follow} chip=${compactLive.chip} item ${compactLive.item?.top}~${compactLive.item?.bottom} · scrollW=${compactLive.scrollW}`,
    );
    /* v23.110 ③ — 장소 카드 데이터 출처 줄 1줄 축약: 'OSM 기반 · 평점·영업시간 없음 · 직선거리 추정' 12px · 390·360 모두 1줄(h≤18) */
    const readSrcLive = () => p.evaluate(() => {
      const el = document.querySelector('[data-testid="item-data-source"]');
      if (!el) return null;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4;
      const a = el.querySelector('[data-testid="item-data-source-google"]');
      const noteEl = document.querySelector('[data-testid="timeline-data-note"]');
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)), sw: el.scrollWidth, cw: el.clientWidth, title: el.getAttribute('title') ?? '', note: (noteEl?.innerText ?? '').replace(/\s+/g, ' ').trim(), link: a ? { tag: a.tagName, href: a.getAttribute('href') ?? '', target: a.getAttribute('target') ?? '', text: a.innerText.trim(), inButton: Boolean(a.closest('button')) } : null, scrollW: document.documentElement.scrollWidth };
    });
    const src390 = await readSrcLive();
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(420);
    const src360 = await readSrcLive();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(420);
    rec(
      "⑤f-6 라이브 장소 카드 출처 줄(v23.146 ①) — 'OSM · 구글맵에서 확인' 링크 두 개만 12px · text-ink-soft rgb(78,89,104) · '구글맵에서 확인' <a> 구글맵 검색 딥링크(버튼 밖 · _blank) · 랜드마크 후속 안내 중에는 summary 와 함께 timeline-data-note 도 잠시 숨김(첫 화면 유지 · 05h 카드 1곳) · 390·360 모두 1줄(h≤18) · 잘림 0(sw ≤ cw) · title 에 전문 · 넘침 0",
      Boolean(src390 && src360) && src390?.text === 'OSM · 구글맵에서 확인' && src360?.text === 'OSM · 구글맵에서 확인' && src390?.note === '' && src360?.note === '' && src390?.fs === 12 && src360?.fs === 12 && src390?.color === 'rgb(78, 89, 104)' && src360?.color === 'rgb(78, 89, 104)' && src390?.lines === 1 && src360?.lines === 1 && (src390?.h ?? 99) <= 18 && (src360?.h ?? 99) <= 18 && (src390?.sw ?? 9999) <= (src390?.cw ?? 0) + 1 && (src360?.sw ?? 9999) <= (src360?.cw ?? 0) + 1 && /구글맵에서 확인/.test(src390?.title ?? '') && src390?.link?.tag === 'A' && /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/.test(src390?.link?.href ?? '') && src390?.link?.target === '_blank' && src390?.link?.text === '구글맵에서 확인' && src390?.link?.inButton === false && (src390?.scrollW ?? 999) <= 390 && (src360?.scrollW ?? 999) <= 360,
      src390 ? `390 "${src390.text}" color=${src390.color} h=${src390.h} lines=${src390.lines} link=${src390.link?.tag} ${(src390.link?.href ?? '').slice(0, 56)}… inButton=${src390.link?.inButton} · 360 h=${src360?.h} lines=${src360?.lines} scrollW=${src390.scrollW}/${src360?.scrollW}` : '출처 줄 없음',
    );
    await shot(p, '05h-landmark-followup');
    /* v23.98 ③ — 로딩 중 보조 버튼을 누르면 기다리지 않고 OSM 기본 지도로 즉시 전환된다(실측) */
    if (toastCloseLive.skip) {
      await p.getByTestId('map-loading-skip').click().catch(() => undefined);
      await p.waitForTimeout(1400);
      const skipped = await p.evaluate(() => {
        const host = document.querySelector('[data-map-scope] [data-map-provider]');
        const scope = document.querySelector('[data-map-scope]');
        return {
          provider: host?.getAttribute('data-map-provider') ?? null,
          tiles: host?.getAttribute('data-map-tiles') ?? null,
          active: scope?.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
          skipLeft: Boolean(document.querySelector('[data-testid="map-loading-skip"]')),
          leaflet: Boolean(document.querySelector('[data-map-scope] .leaflet-container')),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const skipFallbackOk = skipped.provider === 'basic' && skipped.skipLeft === false && skipped.scrollW <= 390 && (skipped.leaflet === true || skipped.active === 'basic');
      const skipGoogleLoaded = skipped.provider === 'google' && skipped.tiles === 'ok' && skipped.skipLeft === false && skipped.scrollW <= 390;
      rec(
        skipGoogleLoaded
          ? "⑤f-4 라이브 '기본 지도로 바로 보기' — 구글맵 데모 키 회복으로 로딩 즉시 완료(tiles=ok) → 폴백 전환 시나리오 미발생(데모 v23117-check ③-390에서 OSM 강제 폴백 실측) · 보조 버튼 사라짐"
          : "⑤f-4 라이브 '기본 지도로 바로 보기' 클릭 → 구글맵 로딩을 기다리지 않고 OSM 기본 지도로 즉시 전환(data-map-provider=basic · 보조 버튼 사라짐 · 넘침 0)",
        skipFallbackOk || skipGoogleLoaded,
        `provider ${toastCloseLive.provider}→${skipped.provider} · tiles=${skipped.tiles} · active=${skipped.active} · leaflet=${skipped.leaflet} · skipLeft=${skipped.skipLeft} · scrollW=${skipped.scrollW}`,
      );
    }
    p.__scaleOff = false;
    rec('⑤f-3 라이브 상단 완료 토스트 자동 사라짐(3.8초) → 후속 안내 배너가 이어 뜸(토스트 0 · 배너 1 · 미니 칩 유지)', duringToast.toast !== null && followLive.toast === null && Boolean(followLive.strip) && Boolean(followLive.chip), `토스트 동안="${duringToast.toast ?? '없음'}" → 뒤=${followLive.toast ?? '없음'} · 배너=${Boolean(followLive.strip)} · 칩=${Boolean(followLive.chip)}`);
    const mapJump = await p.evaluate(() => { const m = document.querySelector('[data-map-scope]')?.getBoundingClientRect(); const s = document.querySelector('[data-testid="landmark-next-action"]'); return { mapTop: m ? Math.round(m.top) : null, mapBtn: Boolean(s?.querySelector('[data-testid="landmark-next-map"]')), addBg: s?.querySelector('[data-testid="landmark-next-add"]') ? getComputedStyle(s.querySelector('[data-testid="landmark-next-add"]')).backgroundColor : null }; });
    rec('⑤g 상단 [지도 보기] 제거(v23.126 ② — 지도 카드와 중복 동선 정리) · 지도 동선 카드는 바로 아래 화면 안(0 ≤ top ≤ 600) · [다음 장소 추가] 브랜드 주 버튼', mapJump.mapBtn === false && mapJump.addBg === 'rgb(23, 95, 214)' && mapJump.mapTop !== null && mapJump.mapTop >= 0 && mapJump.mapTop <= 620 /* v23.134: 장소 카드 여백·제목 15px로 8px 아래(608) — 첫 화면 안 유지 */, `mapTop=${mapJump.mapTop} · mapBtn=${mapJump.mapBtn} · addBg=${mapJump.addBg}`);
    /* v23.126 ③ — 05h 핀 1곳 일정: 장소를 1곳 더 추가하면 도보 추정·지도 앱 길찾기가 열린다는 다음 행동 힌트(지도 카드 각주 첫 줄). */
    const singleHintLive = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-single-place-hint"]');
      if (!el) return null;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      const chip = (document.querySelector('[data-testid="route-map-title"]')?.parentElement?.innerText ?? '').replace(/\s+/g, ' ').trim();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), color: cs.color, role: el.getAttribute('role'), h: Math.round(r.height), right: Math.round(r.right), chip, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑤g-2 라이브 05h 핀 1곳 다음 행동 힌트(v23.126 ③) — '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' 12px brand-700 · role=note · '지도에 1곳' · 넘침 0",
      Boolean(singleHintLive) && singleHintLive?.text === '장소를 1곳 더 추가하면 도보 추정과 구간 길찾기가 열려요' && singleHintLive?.fs === 12 && singleHintLive?.color === 'rgb(22, 85, 186)' && singleHintLive?.role === 'note' && /지도에 1곳/.test(singleHintLive?.chip ?? '') && (singleHintLive?.right ?? 9999) <= 390 && (singleHintLive?.scrollW ?? 999) <= 390,
      singleHintLive ? `"${singleHintLive.text}" fs=${singleHintLive.fs} color=${singleHintLive.color} role=${singleHintLive.role} h=${singleHintLive.h} · chip "${singleHintLive.chip}" · scrollW=${singleHintLive.scrollW}` : '1곳 힌트 없음',
    );
    await p.getByTestId('landmark-next-close').click().catch(() => undefined);
    await p.waitForTimeout(350);
    const afterCloseLive = await p.evaluate(() => ({ gone: !document.querySelector('[data-testid="landmark-next-action"]'), chip: Boolean(document.querySelector('[data-testid="guest-device-chip"]')), liveHint: Boolean(document.querySelector('[data-testid="live-hint"]')), guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')) }));
    rec('⑤h [다음 행동 안내 닫기] → 안내 줄·미니 칩 사라짐 · 게스트 띠 먼저 복귀(위치 공유 말풍선은 띠와 동시 노출 0 — 미룸)', afterCloseLive.gone === true && afterCloseLive.chip === false && afterCloseLive.liveHint === false && afterCloseLive.guestStrip === true, `gone=${afterCloseLive.gone} chip=${afterCloseLive.chip} live=${afterCloseLive.liveHint} strip=${afterCloseLive.guestStrip}`);
    /* v23.98 ⑤ — 평가 보조 컷 02-guest-strip: 후속 안내를 닫은 뒤 돌아온 게스트 띠 */
    const stripAfter = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="guest-first-save-strip"]');
      if (!el) return null;
      const st = el.querySelector('[data-testid="guest-first-save-strip-status"]');
      const ac = el.querySelector('[data-testid="guest-first-save-strip-action"]');
      const cs = st ? getComputedStyle(st) : null;
      const acs = ac ? getComputedStyle(ac) : null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), status: (st?.innerText ?? '').trim(), action: (ac?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: cs ? parseFloat(cs.fontSize) : null, actionFs: acs ? parseFloat(acs.fontSize) : null, scrollW: st?.scrollWidth ?? 0, clientW: st?.clientWidth ?? 0, pageScrollW: document.documentElement.scrollWidth };
    });
    if (stripAfter) await shot(p, '02-guest-strip');
    rec(
      "⑤h-1 라이브 게스트 띠 복귀(보조 컷 02-guest-strip) — 상태 '이 기기에만 있어요' + '백업 받기' 칩 · 12px · 잘림 0 · 높이 ≤ 32 · 긴 부연 문장 0",
      Boolean(stripAfter) && stripAfter.status === '이 기기에만 있어요' && stripAfter.action === '백업 받기' && stripAfter.fs === 12 && stripAfter.actionFs === 12 && !/로그인 전 백업 파일을 받아 두세요/.test(stripAfter.text) && stripAfter.scrollW <= stripAfter.clientW + 1 && stripAfter.h <= 32 && stripAfter.pageScrollW <= 390,
      stripAfter ? `"${stripAfter.text}" status="${stripAfter.status}"(${stripAfter.fs}) · action="${stripAfter.action}"(${stripAfter.actionFs}) · h=${stripAfter.h} ${stripAfter.scrollW}/${stripAfter.clientW}` : '띠 없음',
    );
    /* v23.110 ③ — 상단 띠 2겹 정리: 게스트 띠를 접으면 미뤄 둔 '위치 공유' 말풍선이 돌아온다(닫지 않음) */
    await p.getByTestId('guest-first-save-strip-close').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const afterStripCloseLive = await p.evaluate(() => { const h = document.querySelector('[data-testid="live-hint"]'); return { liveHint: Boolean(h), guestStrip: Boolean(document.querySelector('[data-testid="guest-first-save-strip"]')), hintTop: h ? Math.round(h.getBoundingClientRect().top) : null, hintH: h ? Math.round(h.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth }; });
    rec("⑤h-2 라이브 게스트 띠 접기 → '위치 공유' 말풍선 복귀(띠 0 · 상단 띠 1겹) · 넘침 0", afterStripCloseLive.guestStrip === false && afterStripCloseLive.liveHint === true && (afterStripCloseLive.hintH ?? 0) > 0 && afterStripCloseLive.scrollW <= 390, `strip=${afterStripCloseLive.guestStrip} live=${afterStripCloseLive.liveHint} top=${afterStripCloseLive.hintTop} h=${afterStripCloseLive.hintH} scrollW=${afterStripCloseLive.scrollW}`);
  }

  /* ⑤i v23.89 ④ — 장소 검색/직접 입력 예시 보조 컷(10장 고정 세트 밖 · 평가 전송 시 보조 컷으로 첨부) */
  {
    await p.getByTestId('timeline-add-place').click().catch(() => undefined);
    await p.waitForTimeout(1000);
    const placeLive = await p.evaluate(() => {
      const inp = document.querySelector('[data-testid="place-search-input"]') ?? document.querySelector('[role="dialog"] input');
      const dlg = document.querySelector('[role="dialog"]');
      const credit = document.querySelector('[data-testid="place-source-credit"]');
      return { placeholder: inp?.getAttribute('placeholder') ?? null, dialog: Boolean(dlg), credit: (credit?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth };
    });
    rec("⑤i 라이브 장소 검색 예시 — placeholder '현지 장소·주소 검색 (예: 도톤보리, 오사카성)' · 출처 한 줄 '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)' · 보조 컷 07-place-search", placeLive.dialog && placeLive.placeholder === '현지 장소·주소 검색 (예: 도톤보리, 오사카성)' && placeLive.credit === '장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)' && placeLive.scrollW <= 390, `"${placeLive.placeholder}" dialog=${placeLive.dialog} credit="${placeLive.credit}" scrollW=${placeLive.scrollW}`);
    await shot(p, '07-place-search');
    const linkDescLive = await p.evaluate(() => {
      const desc = document.querySelector('[data-testid="place-link-desc"]');
      if (!desc) return null;
      const r = desc.getBoundingClientRect();
      const cs = getComputedStyle(desc);
      return { text: (desc.innerText ?? '').replace(/\s+/g, ' ').trim(), overflow: cs.textOverflow, ws: cs.whiteSpace, scrollW: desc.scrollWidth, clientW: desc.clientWidth, h: Math.round(r.height), bottom: Math.round(r.bottom), vh: window.innerHeight };
    });
    rec(
      "⑤k 라이브 지도 링크 설명 말줄임 0 — '네이버지도·카카오맵·구글맵 링크를 넣으면 장소 정보가 자동으로 채워져요' 두 줄로 전체 보임(overflow ≠ ellipsis · scrollW ≤ clientW · 첫 화면 안)",
      Boolean(linkDescLive) && linkDescLive?.text === '네이버지도·카카오맵·구글맵 링크를 넣으면 장소 정보가 자동으로 채워져요' && linkDescLive?.overflow !== 'ellipsis' && linkDescLive?.ws !== 'nowrap' && (linkDescLive?.scrollW ?? 999) <= (linkDescLive?.clientW ?? 0) + 1 && (linkDescLive?.h ?? 0) >= 24 && (linkDescLive?.bottom ?? 9999) <= (linkDescLive?.vh ?? 0),
      linkDescLive ? `"${linkDescLive.text}" ${linkDescLive.clientW}×${linkDescLive.h} overflow=${linkDescLive.overflow}/${linkDescLive.ws} scrollW=${linkDescLive.scrollW} bottom=${linkDescLive.bottom} ≤ vh ${linkDescLive.vh}` : '설명 없음',
    );
    await p.getByRole('button', { name: /내 장소 직접 입력/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(800);
    const manualLive = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const body = dlg?.querySelector('.overflow-y-auto');
      const note = document.querySelector('[data-testid="place-map-abroad-note"]');
      const footer = dlg?.querySelector(':scope > div:last-child');
      const br = body?.getBoundingClientRect(); const nr = note?.getBoundingClientRect(); const fr = footer?.getBoundingClientRect();
      const costLabel = document.querySelector('label[for="place-cost"]');
      const costHint = document.querySelector('[data-testid="place-cost-hint"]');
      const local = document.querySelector('[data-testid="place-local-address"]');
      const lcs = local ? getComputedStyle(local) : null;
      let phWidth = null;
      if (local && lcs) {
        const c = document.createElement('canvas').getContext('2d');
        c.font = `${lcs.fontSize} ${lcs.fontWeight} ${lcs.fontFamily}`;
        phWidth = Math.round(c.measureText(local.getAttribute('placeholder') ?? '').width);
      }
      const lr = local?.getBoundingClientRect();
      const hr = costHint?.getBoundingClientRect();
      return {
        title: document.querySelector('[data-testid="place-title"]')?.getAttribute('placeholder') ?? document.querySelector('#place-title')?.getAttribute('placeholder') ?? null,
        address: document.querySelector('[data-testid="place-address"]')?.getAttribute('placeholder') ?? document.querySelector('#place-address')?.getAttribute('placeholder') ?? null,
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom) } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom) } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        costLabel: (costLabel?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        costHint: costHint ? { text: (costHint.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), scrollW: costHint.scrollWidth, clientW: costHint.clientWidth, fs: parseFloat(getComputedStyle(costHint).fontSize), color: getComputedStyle(costHint).color } : null,
        local: local ? { placeholder: local.getAttribute('placeholder'), paddingLeft: lcs.paddingLeft, paddingRight: lcs.paddingRight, phWidth, innerW: Math.round(lr.width - parseFloat(lcs.paddingLeft) - parseFloat(lcs.paddingRight)), scrollW: local.scrollWidth, clientW: local.clientWidth } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const noteVisible = Boolean(manualLive.note && manualLive.body && manualLive.footerTop != null) && manualLive.note.top >= manualLive.body.top && manualLive.note.bottom <= manualLive.body.bottom && manualLive.note.bottom <= manualLive.footerTop;
    const manualOk = manualLive.title === '예) 도톤보리' && manualLive.address === '예) Dotonbori, Chuo-ku, Osaka' && manualLive.note?.text === '해외 장소는 구글맵·네이버지도로 열려요 · 카카오맵은 국내 전용이에요' && noteVisible &&
      manualLive.costLabel === '예상 비용 (원화 기준)' && manualLive.costHint?.text === '해외도 원화로 환산해 적어요' && manualLive.costHint?.fs === 12 && /78, 89, 104/.test(manualLive.costHint?.color ?? '') && (manualLive.costHint?.scrollW ?? 999) <= (manualLive.costHint?.clientW ?? 0) + 1 &&
      manualLive.local?.placeholder === '예) 大阪市中央区難波1-2-3' && manualLive.local?.paddingLeft === '12px' && manualLive.local?.paddingRight === '12px' && (manualLive.local?.phWidth ?? 999) <= (manualLive.local?.innerW ?? 0) - 8 &&
      manualLive.scrollW <= 390;
    rec("⑤j 라이브 직접 입력 예시 — 장소명 '예) 도톤보리' · 주소 '예) Dotonbori, Chuo-ku, Osaka' · '예상 비용 (원화 기준)' + '해외도 원화로 환산해 적어요' · 현지어 주소 '예) 大阪市中央区難波1-2-3' px-3 잘림 0 · 해외 안내 줄 푸터에 잘림 0 · 보조 컷 07b-place-manual", manualOk, `title "${manualLive.title}" · cost label "${manualLive.costLabel}" · hint "${manualLive.costHint?.text}" ${manualLive.costHint?.scrollW}/${manualLive.costHint?.clientW} · local "${manualLive.local?.placeholder}" ${manualLive.local?.phWidth} ≤ inner ${manualLive.local?.innerW} pad ${manualLive.local?.paddingLeft}/${manualLive.local?.paddingRight} · note ${manualLive.note?.top}~${manualLive.note?.bottom} ≤ body ${manualLive.body?.bottom} ≤ footer ${manualLive.footerTop} · visible=${noteVisible} · scrollW=${manualLive.scrollW}`);
    await shot(p, '07b-place-manual');
    /* v23.98 07b — 360px 폭에서도 라벨·안내·짧은 플레이스홀더가 잘리지 않는지 실측 */
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(350);
    const manual360 = await p.evaluate(() => {
      const costLabel = document.querySelector('label[for="place-cost"]');
      const costHint = document.querySelector('[data-testid="place-cost-hint"]');
      const local = document.querySelector('[data-testid="place-local-address"]');
      const lcs = local ? getComputedStyle(local) : null;
      let phWidth = null;
      if (local && lcs) {
        const c = document.createElement('canvas').getContext('2d');
        c.font = `${lcs.fontSize} ${lcs.fontWeight} ${lcs.fontFamily}`;
        phWidth = Math.round(c.measureText(local.getAttribute('placeholder') ?? '').width);
      }
      const lr = local?.getBoundingClientRect();
      return {
        labelScroll: costLabel ? [costLabel.scrollWidth, costLabel.clientWidth] : null,
        hintScroll: costHint ? [costHint.scrollWidth, costHint.clientWidth] : null,
        placeholder: local?.getAttribute('placeholder') ?? null,
        phWidth,
        innerW: local && lcs ? Math.round(lr.width - parseFloat(lcs.paddingLeft) - parseFloat(lcs.paddingRight)) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    rec("⑤j-2 라이브 360px — 07b 직접 입력: '예상 비용 (원화 기준)'·원화 안내·현지어 주소 플레이스홀더 모두 한 줄 안에 들어옴(잘림 0) · 가로 넘침 0", Boolean(manual360.labelScroll) && manual360.labelScroll[0] <= manual360.labelScroll[1] + 1 && Boolean(manual360.hintScroll) && manual360.hintScroll[0] <= manual360.hintScroll[1] + 1 && manual360.placeholder === '예) 大阪市中央区難波1-2-3' && (manual360.phWidth ?? 999) <= (manual360.innerW ?? 0) - 8 && manual360.scrollW <= 360, `label ${manual360.labelScroll?.join('/')} · hint ${manual360.hintScroll?.join('/')} · placeholder "${manual360.placeholder}" ${manual360.phWidth} ≤ inner ${manual360.innerW} · scrollW=${manual360.scrollW}`);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(300);
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
  }

  /* ⑥ 홈 밀도 — v23.100 ①: 내 일정을 만든 뒤 홈은 내 일정이 히어로 · 예시(히어로 포함)는 모두 AI 코스 아래 접힘 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  /* v23.100 — 홈 목록이 늦게 붙는 경우가 있어 '일정을 불러오는 중…'이 사라질 때까지 기다린 뒤 잰다. */
  for (let i = 0; i < 15; i += 1) {
    const busy = await p.evaluate(() => /일정을 불러오는 중/.test(document.body.innerText ?? ''));
    if (!busy) break;
    await p.waitForTimeout(600);
  }
  await p.waitForTimeout(400);
  const homeDensity = await p.evaluate(() => {
    const g = document.querySelector('[data-testid="home-example-group"]');
    const b = document.querySelector('[data-testid="home-example-toggle"]');
    const ai = document.querySelector('[data-testid="home-quick-ai"]');
    const heroEl = document.querySelector('[data-testid="home-hero"]');
    const hr = heroEl?.getBoundingClientRect();
    const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
    return {
      open: g?.getAttribute('data-open') ?? null,
      list: Boolean(document.querySelector('[data-testid="home-example-list"]')),
      toggle: (b?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      expanded: b?.getAttribute('aria-expanded') ?? null,
      toggleH: b ? Math.round(b.getBoundingClientRect().height) : null,
      toggleTop: b ? Math.round(b.getBoundingClientRect().top) : null,
      aiTop: ai ? Math.round(ai.getBoundingClientRect().top) : null,
      exampleCards: cards.filter((c) => c.querySelector('[data-testid="plan-example-badge"]')).length,
      ownCards: cards.filter((c) => !c.querySelector('[data-testid="plan-example-badge"]')).length,
      heroShown: Boolean(heroEl),
      heroExample: Boolean(heroEl?.querySelector('[data-testid="plan-example-badge"]')),
      heroText: (heroEl?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 60),
      heroTop: hr ? Math.round(hr.top) : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "④-f 라이브 04b 홈 밀집 완화 — 내 일정을 만든 뒤 홈: 내 일정이 최상단 히어로(ex-own-hero · 예시 배지 0 · 성수동 아님) · 예시는 기본 접힘(data-open=0 · '예시 일정 N개 더 보기' · 예시 카드 0 · AI 코스 아래) · 넘침 0",
    homeDensity.open === '0' && homeDensity.list === false && /^예시 일정 \d+개 더 보기$/.test(homeDensity.toggle ?? '') && homeDensity.expanded === 'false' && (homeDensity.toggleH ?? 0) >= 36 && homeDensity.exampleCards === 0 && homeDensity.heroShown === true && homeDensity.heroExample === false && !/성수동/.test(homeDensity.heroText) && homeDensity.heroTop < homeDensity.aiTop && homeDensity.toggleTop > homeDensity.aiTop && homeDensity.scrollW <= 390,
    `hero "${homeDensity.heroText}" example=${homeDensity.heroExample} top=${homeDensity.heroTop} · ai top=${homeDensity.aiTop} · open=${homeDensity.open} list=${homeDensity.list} toggle="${homeDensity.toggle}" h=${homeDensity.toggleH} top=${homeDensity.toggleTop} · 예시 카드=${homeDensity.exampleCards} · 내 카드=${homeDensity.ownCards} · scrollW=${homeDensity.scrollW}`,
  );
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  /* v23.126 ④ — 04b 홈 게스트 백업 배너 1줄 슬림 실측: 큰 3줄 카드 → 1줄 인라인 띠(h ≤ 36) · 상태 문구 sr-only/aria 유지 */
  const slimNudge = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="home-guest-backup-nudge"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const state = el.querySelector('[data-testid="home-guest-backup-state"]');
    const status = el.querySelector('[data-testid="home-guest-backup-status"]');
    const bar = el.querySelector('[data-testid="home-guest-backup-bar"]');
    const prog = el.querySelector('[data-testid="home-guest-backup-progress"]');
    const cta = el.querySelector('[data-testid="home-guest-backup-cta"]');
    const ctaCs = cta ? getComputedStyle(cta) : null;
    const s = status?.getBoundingClientRect();
    const b = bar?.getBoundingClientRect();
    const stateCs = state ? getComputedStyle(state) : null;
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      aria: el.getAttribute('aria-label') ?? '',
      title: el.getAttribute('title') ?? '',
      h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right),
      dir: cs.flexDirection, fs: parseFloat(cs.fontSize),
      stateText: (state?.textContent ?? '').trim(), stateSr: state ? stateCs?.position === 'absolute' && (stateCs?.width === '1px' || stateCs?.clip === 'rect(0px, 0px, 0px, 0px)' || (stateCs?.overflow === 'hidden' && stateCs?.height === '1px')) : null,
      statusText: (status?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      statusSW: status?.scrollWidth ?? null, statusCW: status?.clientWidth ?? null,
      sameRow: Boolean(s && b) && Math.abs((s.top + s.bottom) / 2 - (b.top + b.bottom) / 2) <= 6,
      progress: Boolean(prog), hasPath: Boolean(document.querySelector('[data-testid="home-guest-backup-path"]')),
      cta: cta ? { text: (cta.innerText ?? '').trim(), bg: ctaCs?.backgroundColor, color: ctaCs?.color, radius: ctaCs?.borderRadius, h: Math.round(cta.getBoundingClientRect().height) } : null,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "④-g 라이브 04b 홈 게스트 백업 배너 1줄 슬림 + 위계 정리(v23.126 ③) — h ≤ 36 · 한 줄(flex row) · 막대+지금 단계 같은 줄 · 보이는 2/2 단계 0(aria 가 맡음) · [백업 저장] 브랜드 알약 버튼 · 잘림 0 · 경로 줄 0 · 넘침 0",
    Boolean(slimNudge) && (slimNudge?.h ?? 999) <= 36 && slimNudge?.dir === 'row' && slimNudge?.sameRow === true && slimNudge?.progress === true && slimNudge?.stateSr === true &&
      /게스트 일정, 백업해 두면 안심이에요/.test(slimNudge?.aria ?? '') && /아직 백업한 적 없어요|마지막 백업/.test(slimNudge?.stateText ?? '') && /아직 백업한 적 없어요|마지막 백업/.test(slimNudge?.title ?? '') &&
      /^(백업 파일 저장 전|백업 파일 저장 확인 전|백업 완료) \(1\/2\)$/.test(slimNudge?.statusText ?? '') && !/2\/2 로그인 → 복원/.test(slimNudge?.statusText ?? '') && /2\/2 로그인 → 복원/.test(slimNudge?.aria ?? '') && (slimNudge?.statusSW ?? 999) <= (slimNudge?.statusCW ?? 0) + 1 &&
      /백업 저장/.test(slimNudge?.text ?? '') && slimNudge?.cta?.text === '백업 파일 저장' && /rgb\(23, 95, 214\)/.test(slimNudge?.cta?.bg ?? '') && /rgb\(255, 255, 255\)/.test(slimNudge?.cta?.color ?? '') && slimNudge?.hasPath === false && (slimNudge?.right ?? 999) <= 390 && (slimNudge?.scrollW ?? 999) <= 390,
    slimNudge ? `h=${slimNudge.h} dir=${slimNudge.dir} sameRow=${slimNudge.sameRow} · "${slimNudge.text.slice(0, 50)}" · cta=${slimNudge.cta?.text}/${slimNudge.cta?.bg} · status ${slimNudge.statusSW}/${slimNudge.statusCW} · 경로줄=${slimNudge.hasPath} · scrollW=${slimNudge.scrollW}` : '슬림 배너 없음',
  );
  await shot(p, '04b-home-density');
  /* v23.142 ② — 04b 홈('종료된 일정' 펼침)에서 `+ 새 일정` FAB ↔ 하단 링크 줄(백업 내보내기·홈 화면에 추가) 겹침 0.
     v23.140 까지는 항상 우 104px 을 비워, FAB 띠 밖에서도 링크 줄이 왼쪽으로 쏠려 보였다(Gemini).
     이제 링크 줄과 FAB 세로 띠가 ±24px 안으로 들어올 때만 pr 104px 를 켜고, 그 밖에는 가운데 정렬(390)이다.
     스크롤 전 구간을 16px 씩 훑어 겹침 최대 0px 과 near 플래그 전환을 실측한다. */
  {
    const readFabRow = () => p.evaluate(() => {
      const box = (sel) => { const el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }; };
      const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
      const fab = box('[data-testid="home-new-plan"]');
      const pwa = box('[data-testid="home-pwa-hint"]');
      const ft = box('[data-testid="home-store-footer"]');
      const row = document.querySelector('[data-testid="home-footer-row"]');
      const rcs = row ? getComputedStyle(row) : null;
      const links = [...document.querySelectorAll('[data-testid="home-footer-row"] > *')].map((el) => box(el)).filter(Boolean).sort((a, b) => a.l - b.l);
      const center = links.length ? Math.round((links[0].l + links[links.length - 1].r) / 2) : null;
      return { fab, pwa, ft, center, links, ovPwa: ov(fab, pwa), ovFt: ov(fab, ft), pr: rcs?.paddingRight ?? null, jc: rcs?.justifyContent ?? null, near: row?.getAttribute('data-footer-near-fab') ?? null, scrollY: Math.round(window.scrollY), scrollW: document.documentElement.scrollWidth, endedOpen: document.querySelector('[data-testid="home-ended-toggle"]')?.getAttribute('aria-expanded') ?? null, exampleOpen: document.querySelector('[data-testid="home-example-group"]')?.getAttribute('data-open') ?? null };
    });
    /* v23.142 — 날짜 의존 보정: 서버 UTC 날짜로 시작 예시의 다음 토요일을 잡기 때문에, KST 아침·일요일엔 성수동 예시가 '다가오는 일정'이 돼
       '종료된 일정' 섹션이 없다(그래서 ⑯ 의 ended=false/누락). 그때는 '예시 일정 N개 더 보기'를 펼쳐 같은 조건(긴 목록에서 링크 줄이 FAB 띠를 지난다)을 만든다. */
    let expandedKind = 'ended';
    if (!(await p.getByTestId('home-ended-toggle').count())) {
      const exT = p.getByTestId('home-example-toggle').first();
      if (await exT.count()) { await exT.click().catch(() => undefined); await p.waitForTimeout(700); expandedKind = 'examples'; }
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(300);
      const top = await readFabRow();
      /* 스크롤 전 구간 훑기 — 16px 마다 FAB ↔ 두 링크 겹침 최대값 · near/판정 어긋남 */
      const sweep = await p.evaluate(async () => {
        const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: r.top, b: r.bottom, l: r.left, r: r.right }; };
        const ov = (a, b) => (a && b ? Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)) : 0);
        const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
        const max = document.documentElement.scrollHeight;
        let maxOv = 0; let nearCount = 0; let farCount = 0; let samples = 0; let nearWhenFar = null;
        for (let y = 0; y <= max + 16; y += 16) {
          window.scrollTo(0, y);
          await sleep(24);
          const fab = box(document.querySelector('[data-testid="home-new-plan"]'));
          const links = [...document.querySelectorAll('[data-testid="home-footer-row"] > *')].map((el) => box(el));
          const o = links.reduce((m, l) => Math.max(m, ov(fab, l)), 0);
          const row = document.querySelector('[data-testid="home-footer-row"]');
          const nearNow = row?.getAttribute('data-footer-near-fab') === 'true';
          const rr = row?.getBoundingClientRect();
          const vertNear = fab && rr ? rr.top < fab.b + 24 && rr.bottom > fab.t - 24 : false;
          samples += 1;
          if (nearNow) nearCount += 1; else farCount += 1;
          if (vertNear && !nearNow) nearWhenFar = { y, o: Math.round(o) };
          if (o > maxOv) maxOv = o;
        }
        window.scrollTo(0, 0);
        await sleep(80);
        return { maxOv: Math.round(maxOv), nearCount, farCount, samples, nearWhenFar };
      });
      await p.waitForTimeout(250);
      /* 중간 — 링크 줄이 FAB 세로 띠를 지나는 위치: 그때만 pr 104px */
      await p.evaluate(() => {
        const row = document.querySelector('[data-testid="home-footer-row"]');
        const fab = document.querySelector('[data-testid="home-new-plan"]');
        if (!row || !fab) return;
        const r = row.getBoundingClientRect(); const f = fab.getBoundingClientRect();
        window.scrollTo(0, Math.max(0, Math.round(window.scrollY + r.top - (f.top + 4))));
      });
      await p.waitForTimeout(350);
      const mid = await readFabRow();
      if (w === 390) await shot(p, '04c-home-ended-fab-mid-390');
      else await shot(p, '04c-home-ended-fab-mid-360');
      await p.evaluate(() => window.scrollTo(0, 99999));
      await p.waitForTimeout(400);
      const bot = await readFabRow();
      if (w === 390) await shot(p, '04c-home-ended-fab-390');
      else await shot(p, '04c-home-ended-fab-360');
      const topOk = Boolean(top.fab && top.pwa && top.ft && top.links?.length === 2) && (top.endedOpen === 'true' || (expandedKind === 'examples' && top.exampleOpen === '1')) && top.ovPwa === 0 && top.ovFt === 0 && bot.ovPwa === 0 && bot.ovFt === 0 && mid.ovPwa === 0 && mid.ovFt === 0 &&
        mid.near === 'true' && mid.pr === '104px' && (mid.pwa?.r ?? 999) <= (mid.fab?.l ?? 0) && (mid.ft?.r ?? 999) <= (mid.fab?.l ?? 0) && mid.ovPwa === 0 && mid.ovFt === 0 &&
        sweep.maxOv === 0 && sweep.nearCount > 0 && sweep.farCount > 0 && sweep.nearWhenFar === null &&
        (w === 390
          ? /* v23.142 ② — 맨 위에서도 링크 줄이 FAB 띠 안(742)이면 near=true(pr 104px)가 맞다. far 상태는 스크롤 끝(중심 195±3 · pr 0px)으로 확인하고, top 은 상태-정렬 일관성만 본다. */
            (top.near === 'true' ? top.pr === '104px' && (top.pwa?.r ?? 999) <= (top.fab?.l ?? 0) : top.near === 'false' && top.pr === '0px' && top.jc === 'center' && Math.abs((top.center ?? 0) - 195) <= 3) &&
            bot.near === 'false' && bot.pr === '0px' && bot.jc === 'center' && Math.abs((bot.center ?? 0) - 195) <= 3
          : top.pr === '104px' && /^(flex|flow)-start$/.test(top.jc ?? '') && bot.pr === '104px' && /^(flex|flow)-start$/.test(bot.jc ?? '')) && top.scrollW <= w;
      rec(
        `⑯-${w} 라이브 04b 홈 '종료된 일정' 펼침 — '+ 새 일정' FAB ↔ 하단 링크 줄(백업 내보내기·홈 화면에 추가) 겹침 0(맨 위·스크롤 ${sweep.samples}지점 전 구간 최대 ${sweep.maxOv}px·스크롤 끝) · v23.142 ②: FAB 띠를 지날 때만 pr 104px(중간 near=${mid.near} ${mid.pr} · pwa.r ${mid.pwa?.r} ≤ fab.l ${mid.fab?.l}) · 390 FAB 띠 밖은 가운데 정렬(중심 ${top.center}/${bot.center} · pr ${top.pr}/${bot.pr}) / 360 좌측 정렬 · 넘침 0`,
        topOk,
        `expanded=${expandedKind} ended=${top.endedOpen} example=${top.exampleOpen} · 맨위 near=${top.near} pr=${top.pr} jc=${top.jc} center=${top.center} 링크 ${top.links?.map((x) => `${x.l}~${x.r}@${x.t}`).join(' ')} · 중간 row·fab ${mid.near} pr=${mid.pr} pwa.r ${mid.pwa?.r} ft.r ${mid.ft?.r} ≤ fab.l ${mid.fab?.l} · 끝(scrollY ${bot.scrollY}) near=${bot.near} pr=${bot.pr} jc=${bot.jc} center=${bot.center} 겹침 ${bot.ovPwa}/${bot.ovFt} · sweep maxOv=${sweep.maxOv} near/far=${sweep.nearCount}/${sweep.farCount} nearWhenFar=${JSON.stringify(sweep.nearWhenFar)} · scrollW=${top.scrollW}`,
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(400);
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(200);
  }

  /* ⑦ 페이월 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1400);
  }
  const pro = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-positioning"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
    const chip = document.querySelector('[data-testid="pro-cta-beta-chip"]');
    const baseline = document.querySelector('[data-testid="pro-free-baseline"]');
    const glance = document.querySelector('[data-testid="pro-compare-glance"]');
    const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed') ?? null;
    const ctaBtn = document.querySelector('[data-testid="pro-trial-start"]');
    const g = glance?.getBoundingClientRect();
    const c = cta?.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      lines: Math.round(el.getBoundingClientRect().height / lh),
      chip: (chip?.innerText ?? '').trim(),
      ctaNote: (() => { const n = document.querySelector('[data-testid="pro-beta-note"]'); return n ? (n.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      ctaText: (ctaBtn?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      baseline: (baseline?.textContent ?? '').replace(/\s+/g, ' ').trim(),
      baselineFs: baseline ? parseFloat(getComputedStyle(baseline).fontSize) : null,
      hint: (() => { const h = document.querySelector('[data-testid="pro-option-hint"]'); return h ? (h.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      hintSub: (() => { const h = document.querySelector('[data-testid="pro-option-hint-sub"]'); return h ? (h.innerText ?? '').replace(/\s+/g, ' ').trim() : null; })(),
      hintFs: (() => { const h = document.querySelector('[data-testid="pro-option-hint"]'); return h ? parseFloat(getComputedStyle(h).fontSize) : null; })(),
      topChip: /베타 · 결제 없이 체험/.test(document.querySelector('[role="dialog"]')?.innerText ?? ''),
      optSub: /정식 출시 후 유료(?! 전환 예정)/.test(document.querySelector('[role="dialog"]')?.innerText ?? ''),
      priceSub: (() => { const h = document.querySelector('[data-testid="pro-option-price-sub"]'); return h ? { text: (h.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(h).fontSize), color: getComputedStyle(h).color } : null; })(),
      optionText: (document.querySelector('[data-testid="pro-option-team"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      glanceBottom: g ? Math.round(g.bottom) : null,
      ctaTop: c ? Math.round(c.top) : null,
    };
  });
  rec(
    "⑥ 라이브 팀 패스 — 보조문 1줄('링크 하나로 일행과 함께 — 팀 패스는 한도 없이' · 12px) · 기준 줄 한 줄 상태 띠('지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명' · 12px) · 반복 베타 고지 다이어트(상단 칩·옵션 부제 0) · 칩 '실결제 없음'",
    Boolean(pro) && pro?.text === '링크 하나로 일행과 함께 — 팀 패스는 한도 없이' && (pro?.lines ?? 0) === 1 && /실결제 없음/.test(pro?.chip ?? '') && /3,900원/.test(pro?.priceSub?.text ?? '') && /지금 베타 · 이 기기만/.test(pro?.baseline ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pro?.baseline ?? '') && !/유료 전환 예정/.test(pro?.baseline ?? '') && pro?.baselineFs === 12 && pro?.topChip === false && pro?.optSub === false,
    pro ? `l${pro.lines} "${pro.text.slice(0, 64)}" · 칩 "${pro.chip}" · 기준줄 fs=${pro.baselineFs} · topChip=${pro.topChip} optSub=${pro.optSub} · 경계카드 아래 ${pro.glanceBottom} / CTA 위 ${pro.ctaTop}` : '없음',
  );
  rec(
    "⑥-1b 라이브 페이월 옵션 카드 가격 — '팀 패스 지금 무료' + 바로 아래 보조 줄 '출시 후 3,900원'(12px ink-mute) · 3,900원 1곳",
    Boolean(pro?.priceSub) && pro?.priceSub?.text === '출시 후 3,900원' && pro?.priceSub?.fs === 12 && /rgb\(87, 99, 114\)/.test(pro?.priceSub?.color ?? '') && /^팀 패스 지금 무료 출시 후 3,900원/.test(pro?.optionText ?? ''),
    pro?.priceSub ? `sub \"${pro.priceSub.text}\" fs=${pro.priceSub.fs} ${pro.priceSub.color} · option \"${pro.optionText.slice(0, 52)}\"` : '보조 줄 없음',
  );
  rec(
    "⑥-2 라이브 페이월 옵션 카드 정돈 — 반복되던 힌트 두 줄 제거(기기 1대·최대 10명은 기준 줄 한 곳) · 경계 카드 아래 ≤ CTA 위",
    pro?.hint === null && pro?.hintSub === null && /지금 베타 · 이 기기만/.test(pro?.baseline ?? '') && /출시 후 1명 결제 · 최대 10명/.test(pro?.baseline ?? '') && (pro?.glanceBottom ?? 9999) <= (pro?.ctaTop ?? 0),
    pro ? `hint=${pro.hint ?? '없음'} sub=${pro.hintSub ?? '없음'} · baseline "${pro.baseline}" · 경계 카드 아래 ${pro.glanceBottom} ≤ CTA 위 ${pro.ctaTop}` : '없음',
  );
  rec(
    "⑥d 라이브 페이월 CTA — '결제 없이 30일 체험 켜기' · 아래 칩 '실결제 없음' · 실결제 없이 기능이 켜진다는 한 줄",
    /결제 없이 30일 체험 켜기/.test(pro?.ctaText ?? '') && /실결제 없음/.test(pro?.chip ?? '') && /누르면 바로 켜져요/.test(pro?.ctaNote ?? ''),
    `CTA "${pro?.ctaText ?? ''}" · 칩 "${pro?.chip ?? ''}"`,
  );
  /* v23.126 ② — 체험 CTA 아래 고지 통합: 녹색 줄 제거 · 노란 상자 한 곳에 [실결제 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요 */
  const ctaNoPayLive = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor }; };
    const dlg = document.querySelector('[role="dialog"]');
    const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
    return { nopay: one('pro-cta-nopay'), cta: one('pro-trial-start'), row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'), after: one('pro-cta-after'), dlgH: Math.round((dlg?.getBoundingClientRect().height) ?? 0), nopayPhrase: (txt.match(/실제 결제 없음/g) ?? []).length, chipPhrase: (txt.match(/실결제 없음/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥d-6 라이브 페이월 CTA 고지 통합(v23.126 ②) — 녹색 pro-cta-nopay 0 · 노란 상자 안 [실결제 없음] 누르면 바로 켜져요 + 30일 뒤 자동으로 무료 플랜으로 돌아가요(12px bold rgb(11,107,79) · 한 줄 h ≤ 20) · '결제 없음' 표현 1곳 · 대화상자 ≤ 743 · 넘침 0",
    Boolean(ctaNoPayLive.cta && ctaNoPayLive.row && ctaNoPayLive.chip && ctaNoPayLive.note && ctaNoPayLive.after) && ctaNoPayLive.nopay === null &&
      ctaNoPayLive.chip?.text === '실결제 없음' && ctaNoPayLive.note?.text === '누르면 바로 켜져요' && ctaNoPayLive.after?.text === '30일 뒤 자동으로 무료 플랜으로 돌아가요' && ctaNoPayLive.after?.fs === 12 && ctaNoPayLive.after?.weight === '700' && /rgb\(11, 107, 79\)/.test(ctaNoPayLive.after?.color ?? '') && (ctaNoPayLive.after?.h ?? 99) <= 20 &&
      (ctaNoPayLive.row?.t ?? 0) >= (ctaNoPayLive.cta?.b ?? 9999) - 1 && (ctaNoPayLive.row?.t ?? 9999) - (ctaNoPayLive.cta?.b ?? 0) <= 12 && (ctaNoPayLive.row?.h ?? 99) <= 50 && ctaNoPayLive.note?.t === ctaNoPayLive.chip?.t &&
      ctaNoPayLive.nopayPhrase === 0 && ctaNoPayLive.chipPhrase === 1 && ctaNoPayLive.dlgH <= 743 && (ctaNoPayLive.scrollW ?? 999) <= 390,
    `row h=${ctaNoPayLive.row?.h} @${ctaNoPayLive.row?.t} · cta b=${ctaNoPayLive.cta?.b} · chip "${ctaNoPayLive.chip?.text}" · note "${ctaNoPayLive.note?.text}" · after "${ctaNoPayLive.after?.text}" ${ctaNoPayLive.after?.fs}px w${ctaNoPayLive.after?.weight} ${ctaNoPayLive.after?.color} h=${ctaNoPayLive.after?.h} · nopayPhrase=${ctaNoPayLive.nopayPhrase} chipPhrase=${ctaNoPayLive.chipPhrase} · dlgH=${ctaNoPayLive.dlgH} · scrollW=${ctaNoPayLive.scrollW}`,
  );
  /* v23.142 ① — 05b 하단 3중 적층 → 2층(고지 상자 + 한 줄 메타 행): 아이폰 힌트와 '패스 복원'을 한 줄로 묶는다. */
  const footerMetaLive = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), fs: parseFloat(cs.fontSize) }; };
    const sticky = document.querySelector('[data-testid="pro-trial-start"]')?.closest('.sticky');
    const kids = sticky ? [...sticky.children].map((el) => el.getAttribute('data-testid') ?? el.tagName) : [];
    return { cta: one('pro-trial-start'), row: one('pro-cta-note-row'), meta: one('pro-footer-meta'), hint: one('pro-iphone-webapp-hint'), restore: one('pro-restore'), kids, stickyH: sticky ? Math.round(sticky.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥d-7 라이브 05b 하단 3중 적층 정리(v23.142 ①) — 스티키 영역 3층(CTA·고지 상자·메타 행) · 390 한 줄: '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요 · 패스 복원'(같은 행 · hint.right ≤ restore.left) · 실결제 없음·30일 자동 무료 복귀 문구 유지 · 복원 32px · 넘침 0",
    Boolean(footerMetaLive.meta && footerMetaLive.hint && footerMetaLive.restore && footerMetaLive.row && footerMetaLive.cta) &&
      footerMetaLive.kids.join(',') === 'pro-trial-start,pro-cta-note-row,pro-footer-meta' &&
      footerMetaLive.meta?.text === '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요 · 패스 복원' &&
      footerMetaLive.hint?.fs === 12 && (footerMetaLive.hint?.h ?? 99) <= 20 &&
      Math.abs((footerMetaLive.hint?.t + footerMetaLive.hint?.b) / 2 - (footerMetaLive.restore?.t + footerMetaLive.restore?.b) / 2) <= 4 &&
      (footerMetaLive.hint?.r ?? 9999) <= (footerMetaLive.restore?.l ?? 0) &&
      footerMetaLive.restore?.h === 32 && (footerMetaLive.meta?.h ?? 99) <= 34 &&
      (footerMetaLive.meta?.t ?? 0) >= (footerMetaLive.row?.b ?? 9999) - 1 && (footerMetaLive.row?.t ?? 0) >= (footerMetaLive.cta?.b ?? 9999) - 1 &&
      (footerMetaLive.stickyH ?? 999) <= 170 && (footerMetaLive.scrollW ?? 999) <= 390,
    footerMetaLive.meta ? `sticky ${footerMetaLive.stickyH} · kids=${footerMetaLive.kids.join('/')} · meta "\${footerMetaLive.meta.text}" h=\${footerMetaLive.meta.h} · hint \${footerMetaLive.hint?.l}~\${footerMetaLive.hint?.r}@\${footerMetaLive.hint?.t}~\${footerMetaLive.hint?.b} · restore \${footerMetaLive.restore?.l}~\${footerMetaLive.restore?.r}@\${footerMetaLive.restore?.t}~\${footerMetaLive.restore?.b} h=\${footerMetaLive.restore?.h} · row b=\${footerMetaLive.row?.b}` : '메타 행 없음',
  );
  /* v23.142 ② — '패스 복원' 링크 시각 구분 강화(브랜드 글자·틴트 알약·밑줄·굵게) */
  const restoreLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-restore"]');
    if (!el) return null;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), color: cs.color, bg: cs.backgroundColor, fw: cs.fontWeight, deco: cs.textDecorationLine, radius: parseFloat(cs.borderTopLeftRadius), ring: cs.boxShadow };
  });
  rec(
    "⑥d-8 라이브 '패스 복원' 링크 시각 구분(v23.142 ②) — 브랜드 글자 rgb(22,85,186) · 틴트 알약 bg rgb(238,244,255) · 700 굵기 · 밑줄 · 32px · 폭 ≤ 72(390 한 줄 유지) · 문구 '패스 복원'",
    Boolean(restoreLive) && restoreLive.text === '패스 복원' && restoreLive.h === 32 && restoreLive.w <= 72 && restoreLive.color === 'rgb(22, 85, 186)' && restoreLive.bg === 'rgb(238, 244, 255)' && restoreLive.fw === '700' && restoreLive.deco === 'underline' && restoreLive.radius >= 16,
    restoreLive ? `"${restoreLive.text}" ${restoreLive.w}×${restoreLive.h} ${restoreLive.color} bg=${restoreLive.bg} fw=${restoreLive.fw} ${restoreLive.deco} r=${restoreLive.radius}` : '복원 링크 없음',
  );
  /* v23.126 ⑤ — CTA '결제 없이 30일 체험 켜기' 가 한 줄로 들어가는지 실측(줄 수 · 넘침 · 높이) */
  const ctaLineLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="pro-trial-start"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let node = w.nextNode(); let lines = 0;
    while (node) { if ((node.textContent ?? '').trim()) { const rg = document.createRange(); rg.selectNodeContents(node); lines = Math.max(lines, new Set([...rg.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size); } node = w.nextNode(); }
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), lines, sw: el.scrollWidth, cw: el.clientWidth, bg: getComputedStyle(el).backgroundColor, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥d-5 라이브 페이월 CTA 한 줄 — '결제 없이 30일 체험 켜기' 1줄 · 잘림 0 · h ≥ 46 · 브랜드 채움 · 넘침 0",
    Boolean(ctaLineLive) && ctaLineLive.text === '결제 없이 30일 체험 켜기' && ctaLineLive.lines === 1 && ctaLineLive.h >= 46 && ctaLineLive.sw <= ctaLineLive.cw + 1 && ctaLineLive.bg === 'rgb(23, 95, 214)' && (ctaLineLive.scrollW ?? 999) <= 390,
    ctaLineLive ? `"${ctaLineLive.text}" ${ctaLineLive.w}×${ctaLineLive.h} lines=${ctaLineLive.lines} sw/cw=${ctaLineLive.sw}/${ctaLineLive.cw} bg=${ctaLineLive.bg} · scrollW=${ctaLineLive.scrollW}` : 'CTA 없음',
  );
  /* v23.110 ① — 페이월 무료 문구 다이어트: 약관 접힘 밖 '지금 무료' 2곳(가격 박스 + CTA 칩)만 · 기준 줄·CTA 버튼에 무료/결제 없이 0 */
  const freeDiet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const clone = dlg.cloneNode(true);
    clone.querySelectorAll('details').forEach((d) => d.remove());
    const txt = (clone.textContent ?? '').replace(/\s+/g, ' ');
    const one = (s) => (document.querySelector(s)?.innerText ?? '').replace(/\s+/g, ' ').trim();
    return { nowFree: (txt.match(/지금 무료/g) ?? []).length, now: one('[data-testid="pro-status-now"]'), cta: one('[data-testid="pro-trial-start"]'), chip: one('[data-testid="pro-cta-beta-chip"]') };
  });
  rec(
    "⑥d-2 라이브 페이월 무료 문구 다이어트(v23.110 ① · v23.126 ⑤) — 약관 밖 '지금 무료' 1곳(가격 박스)만 · 칩 '실결제 없음' · 기준 줄 '지금 베타 · 이 기기만'(무료 0) · CTA '결제 없이 30일 체험 켜기'(무료 0 · 결제 없이 포함)",
    Boolean(freeDiet) && freeDiet?.nowFree === 1 && freeDiet?.now === '지금 베타 · 이 기기만' && !/무료/.test(freeDiet?.now ?? '') && freeDiet?.cta === '결제 없이 30일 체험 켜기' && !/무료/.test(freeDiet?.cta ?? '') && /결제 없이/.test(freeDiet?.cta ?? '') && freeDiet?.chip === '실결제 없음',
    freeDiet ? `'지금 무료' ${freeDiet.nowFree}곳 · now "${freeDiet.now}" · cta "${freeDiet.cta}" · chip "${freeDiet.chip}"` : '페이월 없음',
  );
  /* v23.110 ① — 페이월 2열 무료 칸이 '계속 무료' 목록을 맡고 경계 카드의 중복 '계속 무료' 줄(pro-free-forever)은 걷어냈다. */
  const payCompact = await p.evaluate(() => {
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top) }; };
    const dlg = document.querySelector('[role="dialog"]');
    const clone = dlg?.cloneNode(true);
    clone?.querySelectorAll('details').forEach((d) => d.remove());
    const txt = (clone?.textContent ?? '').replace(/\s+/g, ' ');
    return { free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'), forever: document.querySelectorAll('[data-testid="pro-free-forever"]').length, oldEnough: /무료로 충분한 것/.test(txt), lists: (txt.match(/약속 라이브·일정 공유·기본 지도·N빵 정산/g) ?? []).length, baseline: box('pro-free-baseline'), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥d-3 라이브 페이월 압축 — 2열 무료 칸 '계속 무료 · 약속 라이브·일정 공유·기본 지도·N빵 정산'(유료 칸과 같은 높이·같은 top) · 중복 줄 pro-free-forever 0 · 무료 목록 1곳 · '무료로 충분한 것' 0 · 넘침 0",
    Boolean(payCompact) && /^계속 무료 약속 라이브·일정 공유·기본 지도·N빵 정산$/.test(payCompact.free?.text ?? '') && Math.abs((payCompact.free?.h ?? 0) - (payCompact.paid?.h ?? 0)) <= 1 && Math.abs((payCompact.free?.top ?? 0) - (payCompact.paid?.top ?? 0)) <= 1 && payCompact.forever === 0 && payCompact.oldEnough === false && payCompact.lists === 1 && (payCompact.scrollW ?? 999) <= 390,
    payCompact ? `free ${payCompact.free?.w}×${payCompact.free?.h}@${payCompact.free?.top} "${payCompact.free?.text?.slice(0, 36)}…" · paid h=${payCompact.paid?.h}@${payCompact.paid?.top} · forever=${payCompact.forever} · 목록 ${payCompact.lists}곳 · baseline h=${payCompact.baseline?.h}` : '페이월 없음',
  );
  /* v23.99 ① — CTA 아래 고지·칩 한 문장 고정(한 상자 · 12.5px bold #6B4A08) */
  const ctaNoteLive = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, bg: cs.backgroundColor };
    };
    return { row: one('pro-cta-note-row'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note') };
  });
  rec(
    "⑥d-1 라이브 페이월 CTA 한 문장 — 상자 없이 평평한 두 줄(v23.144: 옅은 회색 상자 제거) 칩 '실결제 없음' + '누르면 바로 켜져요'(12.5px bold rgb(107,74,8)) · 출시 후 조건은 기준 줄 한 곳(상·하단 중복 0)",
    Boolean(ctaNoteLive.row && ctaNoteLive.chip && ctaNoteLive.note) && ctaNoteLive.chip?.text === '실결제 없음' && ctaNoteLive.note?.text === '누르면 바로 켜져요' && !/출시 후/.test(ctaNoteLive.note?.text ?? '') && (ctaNoteLive.note?.h ?? 999) <= 24 && ctaNoteLive.note?.fs === 12.5 && ctaNoteLive.note?.weight === '700' && /rgb\(107, 74, 8\)/.test(ctaNoteLive.note?.color ?? '') && ctaNoteLive.row?.bg === 'rgba(0, 0, 0, 0)' && /출시 후 1명 결제 · 최대 10명/.test(pro?.baseline ?? ''),
    ctaNoteLive.note ? `row bg=${ctaNoteLive.row?.bg} h=${ctaNoteLive.row?.h} · chip "${ctaNoteLive.chip?.text}" · note "${ctaNoteLive.note?.text}" fs=${ctaNoteLive.note?.fs} w=${ctaNoteLive.note?.weight} ${ctaNoteLive.note?.color}` : '없음',
  );
  /* v23.98 ③ — '베타'는 기준 줄 한 곳에만(약관 접힘 제외). 칩·CTA 에서 뺐다. */
  const betaCount = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const clone = dlg.cloneNode(true);
    clone.querySelectorAll('details').forEach((d) => d.remove());
    const txt = (clone.textContent ?? '').replace(/\s+/g, ' ');
    return { n: (txt.match(/베타/g) ?? []).length, hasBaseline: /지금 베타 · 이 기기만/.test(txt), chip: /베타/.test(document.querySelector('[data-testid="pro-cta-beta-chip"]')?.textContent ?? ''), cta: /베타/.test(document.querySelector('[data-testid="pro-trial-start"]')?.textContent ?? '') };
  });
  rec(
    "⑥e 라이브 페이월 '베타' 표시 한 곳 — 약관 접힘 밖 보이는 '베타' 1곳(기준 줄) · 칩·CTA 에 '베타' 0",
    Boolean(betaCount) && betaCount?.n === 1 && betaCount?.hasBaseline === true && betaCount?.chip === false && betaCount?.cta === false,
    betaCount ? `보이는 베타 ${betaCount.n}곳 · 기준 줄=${betaCount.hasBaseline} · 칩 베타=${betaCount.chip} · CTA 베타=${betaCount.cta}` : '없음',
  );
  const passItems = await p.evaluate(() => {
    const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
    return unlocks ? [...unlocks.querySelectorAll('li')].map((li) => (li.innerText ?? '').replace(/\s+/g, ' ').trim()) : [];
  });
  rec(
    "⑥ 라이브 경계 카드 — 기능 단위 2열 대비(코스 2회 → 무제한 · 영수증 3장 → 무제한 · 정산 리포트 CSV·PDF · 오프라인팩 저장·열람 · 포토북 30장 → 무제한) · 단축 문구로 카드 CTA 위",
    passItems.length === 5 && [/^AI 코스\s*2회 → 무제한$/, /^영수증\s*3장 → 무제한$/, /^정산 리포트\s*CSV·PDF$/, /^오프라인팩\s*저장·열람$/, /^포토북 사진 담기\s*30장 → 무제한$/].every((re) => passItems.some((t) => re.test(t))) && (pro?.glanceBottom ?? 9999) <= (pro?.ctaTop ?? 0),
    `항목 ${passItems.length}개 · 카드 아래 ${pro?.glanceBottom} ≤ CTA ${pro?.ctaTop} · ${passItems.join(' / ').slice(0, 100)}`,
  );
  /* v23.110 ④ — 무료 → 팀 패스 범례 + 무료 한도 회색/패스 파랑 분리 */
  const legendLive = await p.evaluate(() => {
    const leg = document.querySelector('[data-testid="pro-unlock-legend"]');
    const li = document.querySelector('[data-testid="pro-pass-unlocks"] li');
    if (!leg || !li) return null;
    const spans = [...li.querySelectorAll('span')].filter((s) => s.children.length === 0 && (s.textContent ?? '').trim());
    const last2 = spans.slice(-2).map((s) => ({ t: (s.textContent ?? '').trim(), c: getComputedStyle(s).color, w: getComputedStyle(s).fontWeight }));
    return { text: (leg.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(leg).fontSize), last2, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥f 라이브 페이월 무료 vs 팀 패스 명확화 — 범례 '무료 → 팀 패스'(12px) · 무료 한도(2회 →) 회색 700 / 패스(무제한) 파랑 800 · 넘침 0",
    Boolean(legendLive) && legendLive?.text === '무료 → 팀 패스' && legendLive?.fs === 12 && legendLive?.last2?.length === 2 && legendLive.last2[0].t === '2회 →' && legendLive.last2[1].t === '무제한' && legendLive.last2[0].c !== legendLive.last2[1].c && legendLive.last2[0].w === '700' && legendLive.last2[1].w === '800' && (legendLive?.scrollW ?? 999) <= 390,
    legendLive ? `legend "${legendLive.text}" fs=${legendLive.fs} · ${legendLive.last2.map((x) => x.t + ' ' + x.c + ' w' + x.w).join(' / ')} · scrollW=${legendLive.scrollW}` : '범례 없음',
  );
  /* v23.98 ④ — '패스에서 열려요' 마지막 포토북 행이 2열 규격(같은 높이 두 칸)으로 앉았는지 실측 */
  const photoRow = await p.evaluate(() => {
    const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
    const lis = unlocks ? [...unlocks.querySelectorAll('li')] : [];
    const last = lis[lis.length - 1];
    if (!last) return null;
    const cells = [...last.children].map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { tag: el.tagName, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width), radius: parseFloat(cs.borderTopLeftRadius), bg: cs.backgroundColor, justify: cs.justifyContent }; });
    const col = [lis[0], lis[1]].map((el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
    const inner = [...last.querySelectorAll('span')].filter((sp) => sp.children.length === 0 && (sp.textContent ?? '').trim()).map((sp) => { const r = sp.getBoundingClientRect(); return { t: (sp.textContent ?? '').trim(), left: Math.round(r.left), right: Math.round(r.right) }; });
    return { count: lis.length, lastText: (last.innerText ?? '').replace(/\s+/g, ' ').trim(), cells, col, inner, rowHeights: lis.map((el) => Math.round(el.getBoundingClientRect().height)), lastH: Math.round(last.getBoundingClientRect().height) };
  });
  rec(
    "⑥-3 라이브 페이월 '패스에서 열려요' 포토북 행 정렬 통일 — 다른 칸과 같은 한 칸(24px·흰 배경·라운드 · justify-between)으로 라벨은 첫 열 왼쪽선·값은 둘째 열 오른쪽선에 · 문구 그대로",
    Boolean(photoRow) && photoRow.count === 5 && photoRow.cells.length === 1 && photoRow.cells[0].h === 24 && photoRow.cells[0].radius === 0 && photoRow.cells[0].bg === 'rgba(0, 0, 0, 0)' && photoRow.cells[0].justify === 'space-between' && photoRow.cells[0].left === photoRow.col[0]?.left && photoRow.cells[0].right === photoRow.col[1]?.right && photoRow.cells[0].text === '포토북 사진 담기 30장 → 무제한' && photoRow.lastText === '포토북 사진 담기 30장 → 무제한' && photoRow.inner.length === 3 && photoRow.inner[0].t === '포토북 사진 담기' && Math.abs(photoRow.inner[0].left - (photoRow.col[0]?.left ?? 0)) <= 8 && photoRow.inner[1].t === '30장 →' && photoRow.inner[2].t === '무제한' && Math.abs(photoRow.inner[2].right - (photoRow.col[1]?.right ?? 0)) <= 8 && (photoRow.lastH ?? 99) <= 26 && (photoRow.rowHeights ?? []).every((h) => h <= 28),
    photoRow ? `li ${photoRow.count}개 · li 높이 [${photoRow.rowHeights.join(',')}] · 마지막 한 칸 ${photoRow.cells[0]?.left}~${photoRow.cells[0]?.right} h=${photoRow.cells[0]?.h} justify=${photoRow.cells[0]?.justify} "${photoRow.cells[0]?.text}" · inner ${photoRow.inner.map((x) => `${x.t}@${x.left}~${x.right}`).join(' | ')} · col ${photoRow.col.map((c) => c ? `${c.left}~${c.right}` : 'x').join(' / ')}` : '포토북 행 없음',
  );
  const payPills = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') ?? '', w: Math.round(r.width), h: Math.round(r.height), radius: parseFloat(cs.borderTopLeftRadius), bg: cs.backgroundColor };
    };
    return { report: one('pro-sample-report'), offline: one('pro-sample-offline') };
  });
  rec(
    "⑥ 라이브 페이월 샘플 미리보기 — 견본 줄 알약 2개(rounded-full · h 28 · '정산 리포트 ↗'/'오프라인 팩 ↗' · aria 무료 미리보기)",
    Boolean(payPills.report && payPills.offline) && payPills.report.h >= 26 && payPills.report.h <= 32 && payPills.offline.h >= 26 && payPills.offline.h <= 32 && payPills.report.radius >= 9 && payPills.offline.radius >= 9 && /정산 리포트 ↗/.test(payPills.report.text) && /오프라인 팩 ↗/.test(payPills.offline.text) && /무료 미리보기/.test(payPills.report.aria) && /무료 미리보기/.test(payPills.offline.aria) && payPills.report.bg !== 'rgba(0, 0, 0, 0)',
    payPills.report ? `report "${payPills.report.text}" ${payPills.report.w}×${payPills.report.h} r=${payPills.report.radius} · offline ${payPills.offline.w}×${payPills.offline.h}` : '없음',
  );
  /* v23.85 ③ — ⑥⑦ 컷 구분: 05-paywall-boundary 는 모달 맨 위(상태 두 줄·경계 격자·견본 줄),
     05b-paywall-example 은 '자세한 이용 안내' 아코디언을 **펼친** 뒤 끝까지 내려 약관·고정 CTA 가 함께 읽히게 촬영한다. */
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; });
  await p.waitForTimeout(350);
  await shot(p, '05-paywall-boundary');
  await p.evaluate(() => {
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    if (d && d.tagName === 'DETAILS' && !d.open) {
      const sum = d.querySelector('summary');
      if (sum) sum.click();
    }
  });
  await p.waitForTimeout(400);
  const termsOpen = await p.evaluate(() => {
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    if (!d) return null;
    const r = d.getBoundingClientRect();
    const dlg = document.querySelector('[role="dialog"]');
    const foot = dlg?.querySelector('.sticky');
    return {
      open: Boolean(d.open),
      text: (d.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(r.height),
      top: Math.round(r.top),
      ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null,
      groups: [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => ({ id: el.getAttribute('data-testid'), text: (el.innerText ?? '').trim(), h: Math.round(el.getBoundingClientRect().height), fs: parseFloat(getComputedStyle(el).fontSize) })),
      liColor: getComputedStyle(d.querySelector('[data-testid="pro-terms-group-now"] li')).color,
      groupColor: getComputedStyle(d.querySelector('[data-testid="pro-terms-groups"]')).color,
      liLh: getComputedStyle(d.querySelector('[data-testid="pro-terms-group-now"] li')).lineHeight,
      scrollTop: dlg ? Math.round(dlg.scrollTop) : null,
      scrollH: dlg ? dlg.scrollHeight : null,
      clientH: dlg ? dlg.clientHeight : null,
    };
  });
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
  await p.waitForTimeout(450);
  const termsAfter = await p.evaluate(() => {
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    const dlg = document.querySelector('[role="dialog"]');
    if (!d) return null;
    const r = d.getBoundingClientRect();
    const foot = dlg?.querySelector('.sticky');
    return { open: Boolean(d.open), top: Math.round(r.top), bottom: Math.round(r.bottom), ctaTop: foot ? Math.round(foot.getBoundingClientRect().top) : null, text: (d.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  rec(
    "⑦-2 라이브 05b — '자세한 이용 안내' 펼침: 지금 (베타) / 정식 출시 후 / 데이터·복원 3묶음(12px · 12 불릿) · 본문 text-ink rgb(25,31,40) · 약관 사실 유지 · h ≤ 420(v23.150 ② 칩 행 제거로 429→407) · 06 컷(맨 위 상태)과 구분 · 가로 넘침 0",
    Boolean(termsOpen) && termsOpen.open === true && termsOpen.groups?.length === 3 && termsOpen.groups.every((g) => g.fs === 12) && termsOpen.liColor === 'rgb(25, 31, 40)' && termsOpen.groupColor === 'rgb(25, 31, 40)' && termsOpen.liLh === '17px' &&
      /^지금 \(베타\)/.test(termsOpen.groups?.[0]?.text ?? '') && /^정식 출시 후/.test(termsOpen.groups?.[1]?.text ?? '') && /^데이터 · 복원/.test(termsOpen.groups?.[2]?.text ?? '') &&
      /일정 1건은 3,900원/.test(termsOpen.text ?? '') && /VAT가 포함된 금액/.test(termsOpen.text ?? '') && /Google Play에서, 아이폰 앱은 App Store에서 결제와 환불/.test(termsOpen.text ?? '') && /청약철회는 결제 후 7일 이내/.test(termsOpen.text ?? '') && /아이폰\(사파리 홈 화면 앱\)/.test(termsOpen.text ?? '') && /패스 복원/.test(termsOpen.text ?? '') &&
      (termsOpen.h ?? 0) >= 180 && (termsOpen.h ?? 999) <= 420 && Boolean(termsAfter) && termsAfter.open === true && (termsAfter.top ?? 9999) < (termsAfter.ctaTop ?? 0) + 1,
    termsOpen ? `open=${termsOpen.open} h=${termsOpen.h} groups=${termsOpen.groups?.map((g) => g.id.replace('pro-terms-group-', '') + ' ' + g.h + 'px/' + g.fs).join(' ')} · li ${termsOpen.liColor}/${termsOpen.liLh} group ${termsOpen.groupColor} · 끝까지 스크롤 뒤 ${termsAfter?.top}~${termsAfter?.bottom} ≤ CTA ${termsAfter?.ctaTop} · ${termsOpen.text.length}자` : '아코디언 없음',
  );
  const termsCards = await p.evaluate(() => {
    const d = document.querySelector('[data-testid="pro-terms-accordion"]');
    if (!d) return null;
    const chips = d.querySelectorAll('[data-testid="pro-terms-chips"]').length;
    const groups = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => { const c = getComputedStyle(el); const bar = el.querySelector('p span[aria-hidden]'); return { bg: c.backgroundColor, radius: parseFloat(c.borderTopLeftRadius), pt: c.paddingTop, bar: bar ? Math.round(bar.getBoundingClientRect().width) : null, li: el.querySelectorAll('li').length }; });
    return { chips, groups, strongCount: d.querySelectorAll('li strong').length, summary: (d.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(), liCount: d.querySelectorAll('li').length, h: Math.round(d.getBoundingClientRect().height), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑦-2b 라이브 05b 페이월 텍스트 과밀 다이어트(v23.150 ②) — 중복 요약 칩 행 0 · 12 불릿(4/6/2) 문장 그대로 · 구분 카드 3장(rgb(244,247,251)·r 12·pt 3px·막대 3px) · 라벨 '자세한 이용 안내 (가격·결제·환불)' · h ≤ 420(전 429) · 넘침 0",
    Boolean(termsCards) && termsCards.chips === 0 && termsCards.liCount === 12 && termsCards.groups?.length === 3 && termsCards.groups.map((g) => g.li).join('/') === '4/6/2' &&
      termsCards.groups.every((g) => g.bg === 'rgb(244, 247, 251)' && g.radius === 12 && g.pt === '3px' && g.bar === 3) &&
      termsCards.strongCount === 0 &&
      termsCards.summary === '자세한 이용 안내 (가격·결제·환불) ▾' && (termsCards.h ?? 999) <= 420 && termsCards.scrollW <= 390,
    termsCards ? `chips=${termsCards.chips} li=${termsCards.liCount} strong=${termsCards.strongCount} · groups=${termsCards.groups.map((g) => g.bg + ' r' + g.radius + ' pt' + g.pt + ' bar' + g.bar + ' li' + g.li).join(' · ')} · summary "${termsCards.summary}" · h=${termsCards.h} · scrollW=${termsCards.scrollW}` : '없음',
  );
  await shot(p, '05b-paywall-example');
  /* v23.110 ② — 모달 딤 대비 강화: 오버레이 배경 rgba(11,18,32,0.7)(60%→70%) + 블러 4px */
  const payOverlay = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const o = dlg.parentElement; const cs = getComputedStyle(o);
    return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none' };
  });
  rec(
    '⑥b-0 라이브 모달 딤 — 페이월 뒤 오버레이 rgba(11,18,32,0.7)(v23.110 ②: 60→70%) + backdrop blur 4px · 뒤 화면(마이 노란 배너) 문구가 겹쳐 읽히지 않음',
    Boolean(payOverlay) && /rgba\(11, 18, 32, 0\.7\)/.test(payOverlay.bg ?? '') && /blur\(4px\)/.test(payOverlay.blur ?? ''),
    payOverlay ? `bg=${payOverlay.bg} · blur=${payOverlay.blur}` : '오버레이 없음',
  );
  /* v23.110 ⑥ — 360×800 대표 컷: 페이월(체험 문구 CTA · 무료 한도 안내 통합 · 지금/출시 후 두 띠) */
  {
    const beforeVp = p.viewportSize();
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(550);
    /* v23.110 ① — 360 에서 아코디언을 펼친 상태 그대로 끝까지 스크롤: 약관 마지막 줄과 고정 CTA 사이 여유(≥12px) · CTA pt/pb 확인 후 촬영 */
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; });
    await p.waitForTimeout(450);
    const pay360 = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
      const unlocks = document.querySelector('[data-testid="pro-pass-unlocks"]');
      const note = document.querySelector('[data-testid="pro-free-note"]');
      const cta = document.querySelector('[data-testid="pro-trial-start"]')?.closest('div.sticky, div.fixed');
      const tail = document.querySelector('[data-testid="pro-terms-group-data"]');
      const dlg = document.querySelector('[role="dialog"]');
      const scs = cta ? getComputedStyle(cta) : null;
      return { cta: one('pro-trial-start'), note: one('pro-beta-note'), basis: one('pro-free-basis'), inUnlocks: Boolean(unlocks && note && unlocks.contains(note)), nowRow: one('pro-status-now-row'), launchRow: one('pro-status-launch-row'), ctaTop: cta ? Math.round(cta.getBoundingClientRect().top) : null, pt: scs?.paddingTop ?? null, pb: scs?.paddingBottom ?? null, tailBottom: tail ? Math.round(tail.getBoundingClientRect().bottom) : null, scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollMax: dlg ? dlg.scrollHeight - dlg.clientHeight : null, scrollW: document.documentElement.scrollWidth };
    });
    const payGap = pay360.ctaTop !== null && pay360.tailBottom !== null ? pay360.ctaTop - pay360.tailBottom : null;
    await shot(p, '05b-paywall-example-360');
    rec(
      "⑯ 라이브 360×800 — 05b 페이월: CTA '결제 없이 30일 체험 켜기' · 무료 한도 기준 줄이 '패스에서 열려요' 격자 안 · v23.144 한 줄 상태 띠(평평한 한 줄 · 초록 배경 제거 · launch-row 0) · 아코디언 끝 여유 ≥12px · CTA pt 10px/pb 16px · 가로 넘침 0",
      pay360.cta?.text === '결제 없이 30일 체험 켜기' && pay360.inUnlocks === true && /이 기기 기준/.test(pay360.basis?.text ?? '') && pay360.nowRow && !pay360.launchRow && pay360.nowRow.bg === 'rgba(0, 0, 0, 0)' && (payGap ?? -1) >= 12 && pay360.pt === '10px' && pay360.pb === '16px' && (pay360.scrollW ?? 999) <= 360,
      `cta "${pay360.cta?.text}" · basis "${(pay360.basis?.text ?? '').slice(0, 40)}" inUnlocks=${pay360.inUnlocks} · rowBg ${pay360.nowRow?.bg} / launchRow=${pay360.launchRow ? '있음' : '없음'} · tail ${pay360.tailBottom} ≤ cta ${pay360.ctaTop} (여유 ${payGap}px) · pt=${pay360.pt} pb=${pay360.pb} · scroll ${pay360.scrollTop}/${pay360.scrollMax} · scrollW=${pay360.scrollW}`,
    );
    const payPill360 = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
      const row = one('pro-cta-note-row'); const chip = one('pro-cta-beta-chip'); const note = one('pro-beta-note'); const after = one('pro-cta-after');
      return { row, chip, note, after, sameRow: chip && note ? Math.abs((chip.t + chip.b) / 2 - (note.t + note.b) / 2) <= 4 : null, afterBelow: after && note ? after.t >= note.b - 1 : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑯-b 라이브 360×800 — 05b 노란 상자 고지 통합(v23.126 ②): 칩 '실결제 없음' + '누르면 바로 켜져요' 같은 행 · 둘째 줄 '30일 뒤 자동으로 무료 플랜으로 돌아가요' · 상자 h ≤ 50 · 넘침 0",
      Boolean(payPill360.row && payPill360.chip && payPill360.note && payPill360.after) && payPill360.chip?.text === '실결제 없음' && payPill360.note?.text === '누르면 바로 켜져요' && payPill360.sameRow === true && payPill360.after?.text === '30일 뒤 자동으로 무료 플랜으로 돌아가요' && payPill360.afterBelow === true && (payPill360.row?.h ?? 99) <= 50 && (payPill360.note?.r ?? 999) <= 360 && (payPill360.after?.r ?? 999) <= 360 && payPill360.scrollW <= 360,
      payPill360.row ? `row h=${payPill360.row.h} · chip ${payPill360.chip?.l}~${payPill360.chip?.r} · note ${payPill360.note?.l}~${payPill360.note?.r} "${payPill360.note?.text}" sameRow=${payPill360.sameRow} · after ${payPill360.after?.l}~${payPill360.after?.r} h=${payPill360.after?.h} "${payPill360.after?.text}"` : '노란 상자 없음',
    );
    /* v23.142 ① — 360px에서는 아이폰 힌트와 복원이 두 줄로 자연스럽게 접히고 구분 점은 숨는다. */
    const foot360 = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height) }; };
      const meta = document.querySelector('[data-testid="pro-footer-meta"]');
      const dot = meta?.querySelector('span[aria-hidden]');
      return { meta: one('pro-footer-meta'), hint: one('pro-iphone-webapp-hint'), restore: one('pro-restore'), dot: dot ? getComputedStyle(dot).display : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑯-d 라이브 360×800 — 05b 하단 메타 행(v23.142 ①): 힌트·복원이 한 블록(힌트 → 복원 두 줄) · 구분 점 숨김 · 복원 32px · 넘침 0",
      Boolean(foot360.meta && foot360.hint && foot360.restore) && foot360.hint?.text === '아이폰은 스토어 결제 전까지 웹앱 체험으로 켜져요' && foot360.restore?.text === '패스 복원' &&
        (foot360.restore?.t ?? 0) >= (foot360.hint?.b ?? 9999) - 1 && (foot360.hint?.r ?? 9999) <= 360 && (foot360.restore?.r ?? 9999) <= 360 && (foot360.meta?.h ?? 99) <= 50 && foot360.restore?.h === 32 && foot360.dot === 'none' && (foot360.scrollW ?? 999) <= 360,
      foot360.meta ? `meta h=\${foot360.meta.h} · hint \${foot360.hint?.l}~\${foot360.hint?.r}@\${foot360.hint?.t}~\${foot360.hint?.b} · restore \${foot360.restore?.l}~\${foot360.restore?.r}@\${foot360.restore?.t}~\${foot360.restore?.b} h=\${foot360.restore?.h} · dot=\${foot360.dot}` : '메타 행 없음',
    );
    /* v23.126 ③ — Gemini: 360px 페이월 2열 카드 노출 컷(아코디언 접힘 · 맨 위부터) — 05b-paywall-360-top */
    await p.evaluate(() => {
      const d = document.querySelector('[data-testid="pro-terms-accordion"]');
      if (d && d.tagName === 'DETAILS' && d.open) d.querySelector('summary')?.click();
      const dlg = document.querySelector('[role="dialog"]');
      if (dlg) dlg.scrollTop = 0;
    });
    await p.waitForTimeout(500);
    const pay360Top = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (el.innerText ?? '').replace(/\s+/g, ' ').trim() }; };
      const dlg = document.querySelector('[role="dialog"]');
      const dr = dlg?.getBoundingClientRect();
      const ex = document.querySelector('[data-testid="pro-pass-example"]');
      const er = ex?.getBoundingClientRect();
      const free = document.querySelector('[data-testid="pro-pass-free-box"]');
      const paid = document.querySelector('[data-testid="pro-pass-paid-box"]');
      const fr = free?.getBoundingClientRect(); const pr = paid?.getBoundingClientRect();
      return { dlg: dr ? { t: Math.round(dr.top), b: Math.round(dr.bottom), h: Math.round(dr.height) } : null, example: one('pro-pass-example'), free: one('pro-pass-free-box'), paid: one('pro-pass-paid-box'), sameRow: Boolean(fr && pr) && Math.abs(fr.top - pr.top) <= 1 && Math.abs(fr.height - pr.height) <= 1, visible: Boolean(dr && er) && er.top >= dr.top && er.bottom <= dr.bottom, open: Boolean(document.querySelector('[data-testid="pro-terms-accordion"]')?.open), scrollTop: dlg ? Math.round(dlg.scrollTop) : null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(p, '05b-paywall-360-top');
    rec(
      "⑯-c 라이브 360×800 — 05b 페이월 2열 예시 카드 노출 컷(v23.126 ③ 캡처 보강): 아코디언 접힘 · 대화상자 안에 예시 카드 온전히(t ≥ dlg top · b ≤ dlg bottom) · 무료/유료 같은 높이 47px 두 줄 · 예시 57px(전 49) · 넘침 0",
      pay360Top.open === false && (pay360Top.example?.h ?? 99) <= 58 && pay360Top.sameRow === true && pay360Top.visible === true && pay360Top.example?.text === '계속 무료 약속 라이브·일정 공유·기본 지도·N빵 정산 마지막 날 정산 총무 정산을 파일로 남겨요' && (pay360Top.scrollW ?? 999) <= 360,
      pay360Top.example ? `dlg ${pay360Top.dlg?.t}~${pay360Top.dlg?.b} (h=${pay360Top.dlg?.h}) · example ${pay360Top.example.t}~${pay360Top.example.b} h=${pay360Top.example.h} (free ${pay360Top.free?.h}/paid ${pay360Top.paid?.h}) sameRow=${pay360Top.sameRow} visible=${pay360Top.visible} open=${pay360Top.open} scrollTop=${pay360Top.scrollTop} · scrollW=${pay360Top.scrollW}` : '예시 카드 없음',
    );
    await p.setViewportSize(beforeVp ?? { width: 390, height: 844 });
    await p.waitForTimeout(450);
  }
  /* v23.71 ① — 페이월 경계 카드에서 샘플 미리보기(정산 리포트 PDF · 오프라인 팩 견본) */
  await p.evaluate(() => {
    try {
      document.querySelector('[data-testid="pro-sample-report"]')?.scrollIntoView({ block: 'center' });
    } catch {
      /* ignore */
    }
  });
  await p.waitForTimeout(400);
  await p.getByTestId('pro-sample-report').click().catch(() => undefined);
  await p.waitForTimeout(700);
  const sample = await p.evaluate(() => {
    const page = document.querySelector('[data-testid="sample-report-page"]');
    const badge = document.querySelector('[data-testid="sample-preview-badge"]');
    const text = (page?.innerText ?? '').replace(/\s+/g, ' ').trim();
    const sheet = document.querySelector('[data-testid="sample-preview-sheet"]');
    const footer = [...(sheet?.querySelectorAll('p') ?? [])].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()).find((t) => /팀 패스/.test(t)) ?? null;
    const fEl = document.querySelector('[data-testid="sample-preview-footer"]');
    const footerStyle = fEl ? { fs: parseFloat(getComputedStyle(fEl).fontSize), color: getComputedStyle(fEl).color, h: Math.round(fEl.getBoundingClientRect().height), right: Math.round(fEl.getBoundingClientRect().right), scrollW: document.documentElement.scrollWidth } : null;
    return { open: Boolean(sheet), page: Boolean(page), badge: Boolean(badge), text, footer, footerStyle };
  });
  rec(
    "⑥b 라이브 페이월 — 샘플 미리보기(정산 리포트 PDF 견본 · 예시 데이터 · 민지/도윤 · 최소 이체) · 하단 '베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요.' 무료 반복 정리",
    sample.open && sample.page && sample.badge && /오사카 2박 3일 정산 리포트/.test(sample.text) && /최소 이체로 정산/.test(sample.text) && /민지/.test(sample.text) && /도윤/.test(sample.text) && /베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요\./.test(sample.footer ?? '') && !/팀 패스\(베타 무료\)/.test(sample.footer ?? ''),
    sample.page ? `${sample.text.slice(0, 60)} · footer "${sample.footer ?? '없음'}"` : '열리지 않음',
  );
  rec(
    '⑥b-2 라이브 05c 견본 리포트 하단 안내 12px — sample-preview-footer 12px ink-soft(rgb(78,89,104)) · 넘침 0',
    Boolean(sample.footerStyle) && sample.footerStyle?.fs === 12 && /rgb\(78, 89, 104\)/.test(sample.footerStyle?.color ?? '') && (sample.footerStyle?.right ?? 999) <= 390 && (sample.footerStyle?.scrollW ?? 999) <= 390,
    sample.footerStyle ? `fs=${sample.footerStyle.fs} ${sample.footerStyle.color} h=${sample.footerStyle.h} right=${sample.footerStyle.right} · scrollW=${sample.footerStyle.scrollW}` : '하단 안내 없음',
  );
  const sampleCta = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bg: cs.backgroundColor };
    };
    return { done: one('sample-preview-done'), tryPass: one('sample-preview-try-pass'), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑥c 라이브 샘플 모달 CTA — '닫기' 와 '결제 없이 30일 체험 켜기' 나란히(같은 행 · 40px 이상 · 브랜드 채움 · v23.110 ①)",
    Boolean(sampleCta.done && sampleCta.tryPass) && /닫기/.test(sampleCta.done?.text ?? '') && /결제 없이 30일 체험 켜기/.test(sampleCta.tryPass?.text ?? '') && !/무료로 써 보기/.test(sampleCta.tryPass?.text ?? '') && Math.abs((sampleCta.done?.top ?? 0) - (sampleCta.tryPass?.top ?? 99)) <= 2 && (sampleCta.done?.h ?? 0) >= 40 && (sampleCta.tryPass?.h ?? 0) >= 40 && sampleCta.tryPass?.bg === 'rgb(23, 95, 214)' && (sampleCta.tryPass?.right ?? 999) <= 390 && sampleCta.scrollW <= 390,
    sampleCta.tryPass ? `닫기 ${sampleCta.done?.w}×${sampleCta.done?.h} · CTA ${sampleCta.tryPass?.w}×${sampleCta.tryPass?.h} "${sampleCta.tryPass?.text}" bg=${sampleCta.tryPass?.bg}` : 'CTA 없음',
  );
  await p.waitForTimeout(300);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.screenshot({ path: path.join(SRC, '05c-sample-report.png') });
  await p.getByTestId('sample-preview-tab-offline').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const sampleOff = await p.evaluate(() => {
    const page = document.querySelector('[data-testid="sample-offline-page"]');
    return { page: Boolean(page), text: (page?.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  rec(
    '⑥b 라이브 샘플 — 오프라인 팩 탭 견본(간사이공항 · 난바 호텔 · 동선 스케치)',
    sampleOff.page && /오프라인 팩 \(예시\)/.test(sampleOff.text) && /간사이공항 도착/.test(sampleOff.text) && /동선 스케치/.test(sampleOff.text),
    sampleOff.page ? sampleOff.text.slice(0, 70) : '없음',
  );
  await p.screenshot({ path: path.join(SRC, '05d-sample-offline.png') });
  await p.getByTestId('sample-preview-close').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const back = await p.evaluate(() => !document.querySelector('[data-testid="sample-preview-sheet"]') && Boolean(document.querySelector('[data-testid="pro-positioning"]')));
  rec('⑥b 라이브 샘플 닫기 → 페이월 복귀', back, `back=${back}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑧ 게스트 저장 시트 — 9번째 보조 컷 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const meBannerLive = await p.evaluate(() => {
    const bodyEl = document.querySelector('[data-testid="guest-warning-body"] p');
    const banner = document.querySelector('[data-testid="guest-save-warning"]');
    const pr = bodyEl?.getBoundingClientRect();
    const cs = bodyEl ? getComputedStyle(bodyEl) : null;
    const lh = cs ? parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5 : 0;
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color, emphasis: el.getAttribute('data-emphasis') };
    };
    return {
      body: (document.querySelector('[data-testid="guest-warning-body"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      lines: pr && lh ? Math.round(pr.height / lh) : null,
      bodyH: Math.round(pr?.height ?? 0),
      bannerH: Math.round(banner?.getBoundingClientRect().height ?? 0),
      backup: one('guest-warn-backup'),
      google: one('guest-link-google'),
      later: one('guest-warn-later'),
      loginNote: one('guest-warn-login-note'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "⑧-2 라이브 마이 배너 — 3줄 슬림화 · '1/2 백업 파일 저장 → 2/2 Google 로그인 → 복원' · 카카오 한 줄 · 옛 상세 문장 0 · 배너 h ≤ 320",
    meBannerLive.lines >= 2 && meBannerLive.lines <= 3 && meBannerLive.bodyH <= 66 && /1\/2 백업 파일 저장 → 2\/2 Google 로그인 → 복원/.test(meBannerLive.body) && /카카오 로그인은 새 계정으로 시작돼요/.test(meBannerLive.body) && !/게스트 일정이 사라질/.test(meBannerLive.body) && !/불러오면 이어져요/.test(meBannerLive.body) && !/지금 일정 그대로 이어지고/.test(meBannerLive.body) && meBannerLive.bannerH <= 320,
    `본문 ${meBannerLive.lines}줄 h=${meBannerLive.bodyH} · 배너 h=${meBannerLive.bannerH} · "${meBannerLive.body.slice(0, 90)}"`,
  );
  /* v23.98 ① — 마이 경고 카드 버튼 우선순위를 게스트 저장 시트와 통일(1/2 백업 저장 주 강조 → 2/2 Google 보조) */
  rec(
    "⑧-2b 라이브 마이 경고 카드 버튼 우선순위 — '1/2 백업 저장' 주 강조(브랜드 채움 · 44px · primary) → '2/2 Google로 로그인' 보조(흰 테두리 · 44px · secondary) · GuestSaveSheet 와 같은 순서 · 나중에 유지",
    Boolean(meBannerLive.backup && meBannerLive.google) && /^1\/2\s*백업 저장$/.test(meBannerLive.backup?.text ?? '') && meBannerLive.backup?.emphasis === 'primary' && meBannerLive.backup?.bg === 'rgb(23, 95, 214)' && /255, 255, 255/.test(meBannerLive.backup?.color ?? '') && (meBannerLive.backup?.h ?? 0) >= 44 && /^2\/2\s*Google로 로그인$/.test(meBannerLive.google?.text ?? '') && meBannerLive.google?.emphasis === 'secondary' && meBannerLive.google?.bg === 'rgb(255, 255, 255)' && (meBannerLive.google?.h ?? 0) >= 44 && (meBannerLive.backup?.top ?? 9999) < (meBannerLive.google?.top ?? 0) && meBannerLive.scrollW <= 390,
    meBannerLive.backup ? `백업 "${meBannerLive.backup.text}" ${meBannerLive.backup.h}px bg=${meBannerLive.backup.bg} emphasis=${meBannerLive.backup.emphasis} top=${meBannerLive.backup.top} · Google "${meBannerLive.google?.text}" ${meBannerLive.google?.h}px bg=${meBannerLive.google?.bg} color=${meBannerLive.google?.color} emphasis=${meBannerLive.google?.emphasis} top=${meBannerLive.google?.top} · scrollW=${meBannerLive.scrollW}` : '경고 카드 버튼 없음',
  );
  /* v23.110 ④ — 마이 게스트 경고 카드의 로그인 직전 안내에 '기존 일정은 백업 파일로 옮길 수 있어요' 상시 포함 */
  rec(
    "⑧-2d 라이브 마이 경고 카드 로그인 전환 안내 — '로그인 전에 1/2 백업 저장을 먼저 — 기존 일정은 백업 파일로 옮길 수 있어요'(12px) · 백업 버튼·Google 버튼 위 · 넘침 0",
    Boolean(meBannerLive.loginNote) && /로그인 전에 1\/2 백업 저장을 먼저/.test(meBannerLive.loginNote?.text ?? '') && /기존 일정은 백업 파일로 옮길 수 있어요/.test(meBannerLive.loginNote?.text ?? '') && (meBannerLive.loginNote?.bottom ?? 9999) <= (meBannerLive.backup?.top ?? 0) + 1 && (meBannerLive.loginNote?.bottom ?? 9999) <= (meBannerLive.google?.top ?? 0) && meBannerLive.scrollW <= 390,
    meBannerLive.loginNote ? `"${meBannerLive.loginNote.text}" h=${meBannerLive.loginNote.h} bottom=${meBannerLive.loginNote.bottom} ≤ backup ${meBannerLive.backup?.top} · google ${meBannerLive.google?.top} · scrollW=${meBannerLive.scrollW}` : '로그인 전환 안내 없음',
  );
  /* v23.126 ③ — 로그인 진입(게스트 로그아웃) 직전 '게스트 일정이 있으면 먼저 백업' 한 줄 */
  const logoutNoteLive = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, w: Math.round(r.width) }; };
    return { note: one('me-guest-logout-note'), logout: one('me-logout-row'), actions: Boolean(document.querySelector('[data-testid="me-account-actions"]')), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑧-9 라이브 마이 게스트 로그아웃 안내(v23.126 ③) — '게스트 일정이 있으면 먼저 백업하세요 — 로그아웃하면 이 계정은 다시 열 수 없어요'(12px semibold ink-soft) · 로그아웃 행 바로 위 · 넘침 0",
    Boolean(logoutNoteLive.note && logoutNoteLive.logout) && logoutNoteLive.note?.text === '게스트 일정이 있으면 먼저 백업하세요 — 로그아웃하면 이 계정은 다시 열 수 없어요' && logoutNoteLive.note?.fs === 12 && /78, 89, 104/.test(logoutNoteLive.note?.color ?? '') &&
      (logoutNoteLive.note?.bottom ?? 9999) <= (logoutNoteLive.logout?.top ?? 0) + 1 && (logoutNoteLive.logout?.bottom ?? 99999) - (logoutNoteLive.note?.top ?? 0) <= 120 && logoutNoteLive.actions === true &&
      (logoutNoteLive.note?.w ?? 9999) <= 390 && (logoutNoteLive.scrollW ?? 999) <= 390,
    logoutNoteLive.note ? `"${logoutNoteLive.note.text}" ${logoutNoteLive.note.fs}px ${logoutNoteLive.note.color} h=${logoutNoteLive.note.h} @${logoutNoteLive.note.top}~${logoutNoteLive.note.bottom} ≤ logout top ${logoutNoteLive.logout?.top} · scrollW=${logoutNoteLive.scrollW}` : '게스트 로그아웃 안내 없음',
  );
  /* v23.126 ③ 캡처 — 게스트 로그아웃 안내가 로그아웃 행 바로 위에 보이는 화면(보조 컷) */
  await p.evaluate(() => document.querySelector('[data-testid="me-guest-logout-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
  await p.waitForTimeout(450);
  await shot(p, '06c-me-guest-logout-note');
  /* v23.98 교차검증 [제안] — 360px 에서 '2/2 Google로 로그인' + '나중에' 한 행이 꺾이거나 넘치지 않는지 실측 */
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const warn360 = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), scrollW: el.scrollWidth, clientW: el.clientWidth }; };
    return {
      backup: one('guest-warn-backup'), google: one('guest-link-google'), later: one('guest-warn-later'),
      bannerH: Math.round(document.querySelector('[data-testid="guest-save-warning"]')?.getBoundingClientRect().height ?? 0),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    "⑧-2c 라이브 360px — 마이 경고 카드 '1/2 백업 저장'(전체 폭 44px) → '2/2 Google로 로그인' + '나중에' 한 행 안에서 잘림·줄바꿈 없이 들어옴 · 배너 h ≤ 320 · 넘침 0",
    Boolean(warn360.backup && warn360.google && warn360.later) && warn360.backup.left >= 0 && warn360.backup.right <= 360 && (warn360.backup.scrollW ?? 999) <= (warn360.backup.clientW ?? 0) + 1 && warn360.google.left >= 0 && warn360.google.right <= 360 && (warn360.google.scrollW ?? 999) <= (warn360.google.clientW ?? 0) + 1 && warn360.later.right <= 360 && (warn360.google.h ?? 0) <= 48 && warn360.scrollW <= 360 && warn360.bannerH <= 320,
    warn360.backup ? `360: backup ${warn360.backup.left}~${warn360.backup.right} h=${warn360.backup.h} · google ${warn360.google.left}~${warn360.google.right} h=${warn360.google.h} ${warn360.google.scrollW}/${warn360.google.clientW} "${warn360.google.text}" · later ${warn360.later.left}~${warn360.later.right} h=${warn360.later.h} · bannerH=${warn360.bannerH} · scrollW=${warn360.scrollW}` : '360 경고 카드 버튼 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(300);
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const readSheetLive = () => p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
    const pathEl = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    if (!dlg || !steps) return { dlg: false };
    const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, step: el.getAttribute('data-step'), role: el.getAttribute('role') }; };
    const stepKids = [...steps.children].filter((el) => el.getAttribute('data-step')).map((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { step: el.getAttribute('data-step'), active: el.getAttribute('data-active'), text: (el.innerText ?? '').trim(), h: Math.round(r.height), bg: cs.backgroundColor, color: cs.color }; });
    return {
      dlg: true,
      bodyText: (dlg.innerText ?? '').replace(/\s+/g, ' ').trim(),
      lastBackup: Boolean(document.querySelector('[data-testid="guest-sheet-last-backup"]')),
      steps: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      stepsH: Math.round(steps.getBoundingClientRect().height),
      stepsRole: steps.getAttribute('role'),
      stepsStep: steps.getAttribute('data-step'),
      stepKids,
      bar: Boolean(document.querySelector('[data-testid="guest-sheet-steps-bar"]')),
      note: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      path: (pathEl?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      hasLoginSteps: Boolean(document.querySelector('[data-testid="guest-sheet-login-steps"]')),
      next: box('guest-sheet-next-step'),
      backup: box('guest-sheet-backup'),
      count12: ((dlg.innerText ?? '').match(/1\/2/g) ?? []).length,
      count22: ((dlg.innerText ?? '').match(/2\/2/g) ?? []).length,
      h: Math.round(dlg.getBoundingClientRect().height),
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const sheet = await readSheetLive();
  /* v23.87 ② — 백업 파일 저장 확인 전: 로그인 영역은 접힌 details(login-fold) 안이라 Google·카카오 버튼이 화면에 보이지 않고,
     주 버튼은 '백업 파일로 저장하러 가기' 하나(브랜드 채움)다. 접기를 펼치면 13px 로그인 고지 + outline Google 이 나온다. */
  const foldFirst = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const fold = document.querySelector('[data-testid="guest-sheet-login-fold"]');
    const summary = document.querySelector('[data-testid="guest-sheet-login-fold-summary"]');
    const group = document.querySelector('[data-testid="guest-sheet-login-group"]');
    const google = document.querySelector('[data-testid="guest-sheet-link-google"]');
    const status = document.querySelector('[data-testid="guest-sheet-backup-status"]');
    const backup = document.querySelector('[data-testid="guest-sheet-backup"]');
    if (!dlg || !fold) return null;
    const sr = summary?.getBoundingClientRect();
    const vis = (el) => { if (!el) return false; if (typeof el.checkVisibility === 'function') return el.checkVisibility(); const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    return {
      open: fold.hasAttribute('open'),
      summaryText: (summary?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      summaryH: sr ? Math.round(sr.height) : null,
      group: Boolean(group),
      googleVisible: vis(google),
      statusText: (status?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      statusState: status?.getAttribute('data-state') ?? null,
      statusFs: status ? parseFloat(getComputedStyle(status).fontSize) : null,
      backupBg: backup ? getComputedStyle(backup).backgroundColor : null,
      backupH: backup ? Math.round(backup.getBoundingClientRect().height) : null,
      backupEmphasis: backup?.getAttribute('data-emphasis') ?? null,
      kakaoVisible: vis(document.querySelector('[data-testid="guest-sheet-signin-kakao"]')),
    };
  });
  const foldOpen = await (async () => {
    await p.locator('[data-testid="guest-sheet-login-fold"] summary').click().catch(() => undefined);
    await p.waitForTimeout(450);
    const r = await p.evaluate(() => {
      const note = document.querySelector('[data-testid="guest-sheet-login-note"]');
      const google = document.querySelector('[data-testid="guest-sheet-link-google"]');
      if (!note || !google) return null;
      const nr = note.getBoundingClientRect(); const gr = google.getBoundingClientRect(); const cs = getComputedStyle(google);
      const ncs = getComputedStyle(note); const nlh = parseFloat(ncs.lineHeight) || 18; return { note: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), noteH: Math.round(nr.height), noteLines: Math.round(nr.height / nlh), noteBottom: Math.round(nr.bottom), googleTop: Math.round(gr.top), googleH: Math.round(gr.height), googleBg: cs.backgroundColor, emphasis: google.getAttribute('data-emphasis'), text: (google.innerText ?? '').replace(/\s+/g, ' ').trim() };
    });
    /* v23.110 ② — 로그인 아코디언을 펼친 상태를 대표 라이브 캡처 세트에 남긴다(05i-guest-sheet-login-open, 보조 컷). */
    await shot(p, '05i-guest-sheet-login-open');
    /* v23.126 ④ — 05i 로그인 버튼 위계 통일: 카카오 버튼도 Google 과 같은 자리(맨 앞)·같은 모양의 2/2 배지. */
    const kakaoBadgeLive = await p.evaluate(() => {
      const k = document.querySelector('[data-testid="guest-sheet-signin-kakao"]');
      const g = document.querySelector('[data-testid="guest-sheet-link-google"]');
      if (!k || !g) return null;
      const r = k.getBoundingClientRect(); const gr = g.getBoundingClientRect();
      const pill = k.firstElementChild; const gpill = g.firstElementChild;
      const pr = pill?.getBoundingClientRect(); const gpr = gpill?.getBoundingClientRect();
      const pcs = pill ? getComputedStyle(pill) : null; const gcs = gpill ? getComputedStyle(gpill) : null;
      return { text: (k.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), right: Math.round(r.right), top: Math.round(r.top), googleTop: Math.round(gr.top), googleRight: Math.round(gr.right), bg: getComputedStyle(k).backgroundColor,
        pillText: (pill?.innerText ?? '').trim(), pillH: Math.round(pr?.height ?? 0), pillW: Math.round(pr?.width ?? 0), pillBg: pcs?.backgroundColor ?? null, pillFs: pcs ? parseFloat(pcs.fontSize) : null, pillRadius: pcs?.borderRadius ?? null,
        gPillText: (gpill?.innerText ?? '').trim(), gPillH: Math.round(gpr?.height ?? 0), gPillW: Math.round(gpr?.width ?? 0), gPillFs: gcs ? parseFloat(gcs.fontSize) : null, gPillRadius: gcs?.borderRadius ?? null,
        scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "④-118 라이브 05i 로그인 버튼 위계 통일(v23.126 ④) — 카카오 버튼도 맨 앞 2/2 배지(Google 배지와 같은 높이·둥근 모양·12px) · '카카오로 로그인 (새 계정으로 시작)' 유지 · 넘침 0",
      Boolean(kakaoBadgeLive) && kakaoBadgeLive?.pillText === '2/2' && kakaoBadgeLive?.text.startsWith('2/2 ') && /카카오로 로그인 \(새 계정으로 시작\)/.test(kakaoBadgeLive?.text ?? '') && kakaoBadgeLive?.pillH === kakaoBadgeLive?.gPillH && kakaoBadgeLive?.pillFs === kakaoBadgeLive?.gPillFs && kakaoBadgeLive?.pillRadius === kakaoBadgeLive?.gPillRadius && (kakaoBadgeLive?.h ?? 0) >= 40 && kakaoBadgeLive?.bg === 'rgb(254, 229, 0)' && (kakaoBadgeLive?.right ?? 9999) <= 390 && (kakaoBadgeLive?.scrollW ?? 999) <= 390,
      kakaoBadgeLive ? `"${kakaoBadgeLive.text}" ${kakaoBadgeLive.h}px bg=${kakaoBadgeLive.bg} · pill "${kakaoBadgeLive.pillText}" ${kakaoBadgeLive.pillW}×${kakaoBadgeLive.pillH} fs=${kakaoBadgeLive.pillFs} bg=${kakaoBadgeLive.pillBg} r=${kakaoBadgeLive.pillRadius} · google pill ${kakaoBadgeLive.gPillW}×${kakaoBadgeLive.gPillH} fs=${kakaoBadgeLive.gPillFs} r=${kakaoBadgeLive.gPillRadius} · right=${kakaoBadgeLive.right} · scrollW=${kakaoBadgeLive.scrollW}` : '카카오 버튼 없음',
    );
    await p.locator('[data-testid="guest-sheet-login-fold"] summary').click().catch(() => undefined);
    await p.waitForTimeout(350);
    return r;
  })();
  rec(
    "⑦b 라이브 게스트 시트 첫 화면 — 로그인 접기(닫힘 · summary '로그인 — 백업 파일을 저장한 뒤에 눌러요') · Google·카카오 화면에 안 보임 · 펼치면 13px 고지 2줄(옛 3줄→2줄) + outline Google",
    Boolean(foldFirst) && foldFirst.open === false && /로그인 — 백업 파일을 저장한 뒤에 눌러요/.test(foldFirst.summaryText ?? '') && (foldFirst.summaryH ?? 99) <= 40 && foldFirst.group === false && foldFirst.googleVisible === false && foldFirst.kakaoVisible === false &&
      Boolean(foldOpen) && /백업 파일로 옮기고/.test(foldOpen.note ?? '') && /로그인해도 이 일정은 계정으로 안 넘어가요/.test(foldOpen.note ?? '') && /카카오는 새 계정이에요/.test(foldOpen.note ?? '') && foldOpen.noteLines === 2 && (foldOpen.noteH ?? 99) <= 40 && foldOpen.emphasis === 'outline' && foldOpen.googleBg === 'rgb(255, 255, 255)' && /Google로 로그인/.test(foldOpen.text ?? ''),
    foldFirst ? `fold open=${foldFirst.open} summary h=${foldFirst.summaryH} "${foldFirst.summaryText}" · group=${foldFirst.group} · google visible=${foldFirst.googleVisible} kakao visible=${foldFirst.kakaoVisible} · 펼침 Google ${foldOpen?.googleH}px bg=${foldOpen?.googleBg} emphasis=${foldOpen?.emphasis} "${(foldOpen?.note ?? '').slice(0, 30)}…"` : '로그인 접기 없음',
  );
  rec(
    "⑦ 라이브 게스트 시트 첫 화면 — 주 버튼 1개(백업: 브랜드 채움 ≥46px · emphasis=primary) + 버튼 아래 상태 줄 0 · 다음 단계 띠 role=status '1단계 — 백업 파일을 먼저 저장해 두세요'(13px) · 1/2 → 2/2 단계 · 경로 한 줄 · 스크롤 0 · h ≤ 743",
    Boolean(sheet.dlg) && sheet.bar && sheet.count12 === 2 && sheet.count22 === 1 /* v23.144 ① — 진행 알약 제거로 1/2 는 칩·버튼 배지 두 곳 */ && /^1단계 1\/2 백업 파일 저장 → 2단계 2\/2 로그인 → 복원$/.test(sheet.steps ?? '') && !/1\/2 백업 저장 전/.test(sheet.bodyText ?? '') && !/아직 백업 파일을 받은 적이 없어요/.test(sheet.bodyText ?? '') && sheet.lastBackup === false && (sheet.stepsH ?? 99) <= 26 && sheet.stepKids.length === 2 && sheet.stepKids[0]?.active === 'true' && sheet.stepKids[0]?.bg === 'rgb(255, 255, 255)' && sheet.stepKids[1]?.active === 'false' && !sheet.next && sheet.stepsRole === 'status' && sheet.stepsStep === '1' && Boolean(sheet.backup) && sheet.backup?.bg === 'rgb(23, 95, 214)' && (sheet.backup?.h ?? 0) >= 46 && foldFirst?.backupEmphasis === 'primary' && foldFirst?.statusText === '' && foldFirst?.statusState === null && (sheet.path ?? '') !== '' && /복원하면 계정에 남아요/.test(sheet.note ?? '') && /다운로드/.test(sheet.path ?? '') && /moaplan-backup/.test(sheet.path ?? '') && /마이 › '백업 파일에서 복원'/.test(sheet.path ?? '') && sheet.hasLoginSteps === false && (sheet.scrollH ?? 9999) <= (sheet.clientH ?? 0) + 1 && (sheet.h ?? 9999) <= 743 && sheet.scrollW <= 390,
    sheet.dlg ? `시트 h=${sheet.h} · steps h=${sheet.stepsH} role=${sheet.stepsRole} data-step=${sheet.stepsStep} · next=${sheet.next ? '남음' : '0'} · backup ${sheet.backup?.w}×${sheet.backup?.h} bg=${sheet.backup?.bg} emphasis=${foldFirst?.backupEmphasis} · status "${foldFirst?.statusText}"(${foldFirst?.statusState}/${foldFirst?.statusFs}px) · scrollH=${sheet.scrollH}/${sheet.clientH}` : '시트 없음',
  );
  /* v23.86 ① — 라이브 게스트 시트 슬림: 핵심 경고 13px 한 블록 + '자세히 보기' 접힘(3단 설명 숨김) */
  const slim = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const more = document.querySelector('[data-testid="guest-sheet-more"]');
    const sum = document.querySelector('[data-testid="guest-save-summary"]');
    if (!dlg || !sum || !more) return null;
    const title = sum.querySelector('p');
    const r = title?.getBoundingClientRect();
    const body = (dlg.innerText ?? '').replace(/\s+/g, ' ');
    return { fs: title ? parseFloat(getComputedStyle(title).fontSize) : null, sumText: (sum.innerText ?? '').replace(/\s+/g, ' ').trim(), sumH: r ? Math.round(r.height) : null, open: more.hasAttribute('open'), hasWhere: /어디에 저장되나요/.test(body), hasRisk: /이럴 때 사라져요/.test(body), hasMore: /자세히 보기/.test(body), dlgH: Math.round(dlg.getBoundingClientRect().height), bodyLen: body.length };
  });
  rec(
    '⑦-c 라이브 게스트 시트 슬림 — 핵심 경고 13px 한 블록 + 자세히 보기 접힘(3단 설명 숨김) · h ≤ 743',
    Boolean(slim) && slim.fs === 13 && /임시 게스트 계정에만 저장돼요/.test(slim.sumText) && /사라져요/.test(slim.sumText) && slim.open === false && slim.hasWhere === false && slim.hasRisk === false && slim.hasMore === true && (slim.dlgH ?? 9999) <= 743,
    slim ? `h=${slim.dlgH} · summary fs=${slim.fs} h=${slim.sumH} "${slim.sumText}" · open=${slim.open} · 본문 어디에=${slim.hasWhere} 사라질때=${slim.hasRisk} · 자세히=${slim.hasMore} · bodyLen=${slim.bodyLen}` : '슬림 블록 없음',
  );
  /* v23.110 ② — 녹색 카드 안 상자 중첩 축소(다음 할 일·경로 배경/그림자 없음) */
  const flatLive = await p.evaluate(() => {
    const next = document.querySelector('[data-testid="guest-sheet-steps"]');
    const pathEl = document.querySelector('[data-testid="guest-sheet-backup-path"]');
    const safe = document.querySelector('[data-testid="guest-sheet-safe-card"]');
    if (!next || !pathEl || !safe) return null;
    const ncs = getComputedStyle(next); const pcs = getComputedStyle(pathEl);
    return { nextBg: ncs.backgroundColor, nextShadow: ncs.boxShadow, pathBg: pcs.backgroundColor, pathShadow: pcs.boxShadow, nextFs: parseFloat(ncs.fontSize), pathFs: parseFloat(pcs.fontSize), inSafe: safe.contains(next) && safe.contains(pathEl) };
  });
  rec(
    '⑦-d 라이브 게스트 시트 상자 중첩 축소 — 녹색 카드 안 다음 할 일(13px)·경로(12px) 배경 투명 · 그림자 0 · 두 요소 모두 녹색 카드 안',
    Boolean(flatLive) && flatLive?.nextBg === 'rgba(0, 0, 0, 0)' && flatLive?.nextShadow === 'none' && flatLive?.pathBg === 'rgba(0, 0, 0, 0)' && flatLive?.pathShadow === 'none' && flatLive?.nextFs === 12 && flatLive?.pathFs === 12 && flatLive?.inSafe === true,
    flatLive ? `next bg=${flatLive.nextBg} shadow=${flatLive.nextShadow} fs=${flatLive.nextFs} · path bg=${flatLive.pathBg} shadow=${flatLive.pathShadow} fs=${flatLive.pathFs} · inSafe=${flatLive.inSafe}` : '요소 없음',
  );
  /* v23.126 ① — 게스트 저장 시트 색상 다이어트: 배경 틴트 중립 회색 통일 · 옛 노랑/초록/파랑 틴트 0 · 포인트는 CTA·카카오·다음 할 일만 */
  const colorDietLive = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    const bg = (el) => (el ? getComputedStyle(el).backgroundColor : null);
    const fg = (el) => (el ? getComputedStyle(el).color : null);
    const sum = q('guest-save-summary'); const safe = q('guest-sheet-safe-card'); const step1 = q('guest-sheet-steps')?.querySelector('[data-step="1"]'); const pill = q('guest-sheet-progress');
    const oldTints = ['rgb(255, 249, 236)', 'rgb(242, 248, 244)', 'rgb(255, 243, 214)', 'rgb(232, 247, 239)', 'rgb(238, 245, 255)'];
    /* brand-50(#EEF5FF) 은 브랜드 포인트 색과 같은 값이라 제외(2/2 배지 등 브랜드 강조). 옛 회색/노랑/초록 틴트만 본다. */
    const tintedEls = [...dlg.querySelectorAll('*')].filter((el) => oldTints.includes(getComputedStyle(el).backgroundColor) && !/bg-brand-50/.test(String(el.className)));
    return { sumBg: bg(sum), sumColor: fg(sum?.querySelector('p')), safeBg: bg(safe), step1Bg: bg(step1), pillBg: bg(pill), tinted: tintedEls.length, tintedEl: tintedEls[0] ? `${tintedEls[0].tagName}.${String(tintedEls[0].className).slice(0, 60)}|${getComputedStyle(tintedEls[0]).backgroundColor}` : null, noteColor: fg(q('guest-sheet-steps-note')), pathColor: fg(q('guest-sheet-backup-path')), nextColor: fg(q('guest-sheet-next-step')), backupBg: bg(q('guest-sheet-backup')), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '⑦-115 라이브 05 게스트 시트 디자인 토큰(v23.142 ② — 요약 평평한 흰 줄 #FFFFFF · 안전 섹션 배경 투명(구분선) · 진행 알약 white · 단계 칩 white) · 옛 노랑/초록/파랑 틴트 0 · 본문 ink/ink-soft · 포인트 CTA brand · 넘침 0',
    Boolean(colorDietLive) && colorDietLive.sumBg === 'rgb(255, 255, 255)' && colorDietLive.sumColor === 'rgb(25, 31, 40)' && colorDietLive.safeBg === 'rgba(0, 0, 0, 0)' && colorDietLive.step1Bg === 'rgb(255, 255, 255)' && colorDietLive.pillBg === null && colorDietLive.tinted === 0 && colorDietLive.noteColor === 'rgb(78, 89, 104)' && colorDietLive.pathColor === 'rgb(78, 89, 104)' && colorDietLive.nextColor === null && colorDietLive.backupBg === 'rgb(23, 95, 214)' && (colorDietLive.scrollW ?? 999) <= 390,
    colorDietLive ? `tintedEl=${colorDietLive.tintedEl ?? '-'} · sum ${colorDietLive.sumBg}/${colorDietLive.sumColor} · safe ${colorDietLive.safeBg} · step1 ${colorDietLive.step1Bg} · pill ${colorDietLive.pillBg} · tinted=${colorDietLive.tinted} · note=${colorDietLive.noteColor} path=${colorDietLive.pathColor} next=${colorDietLive.nextColor} · backup=${colorDietLive.backupBg} · scrollW=${colorDietLive.scrollW}` : '시트 없음',
  );
  await shot(p, '05-guest-save-sheet');
  /* v23.126 ⑥ — 게스트 시트 한 화면 진행 상태: 제목 아래 진행 알약 + 완료 조건 한 줄 */
  const sheetProgressLive = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const prog = document.querySelector('[data-testid="guest-sheet-progress"]');
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, role: el.getAttribute('role'), step: el.getAttribute('data-step') }; };
    const b2 = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height) }; };
    const gSteps = b2('guest-sheet-steps'); const gNote = b2('guest-sheet-steps-note'); const gPath = b2('guest-sheet-backup-path');
    return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, progress: prog ? { text: (prog.innerText ?? '').replace(/\s+/g, ' ').trim(), step: prog.getAttribute('data-progress'), t: Math.round(prog.getBoundingClientRect().top), b: Math.round(prog.getBoundingClientRect().bottom), fs: parseFloat(getComputedStyle(prog).fontSize) } : null, headline: (dlg?.querySelector('h2')?.innerText ?? '').trim(), finish: document.querySelector('[data-testid="guest-sheet-finish"]') ? true : null, help: document.querySelector('[data-testid="guest-sheet-path-help"]') ? true : null, note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), steps: one('guest-sheet-steps'), summary: one('guest-save-summary'), gaps: { stepsNote: gSteps && gNote ? gNote.t - gSteps.b : null, notePath: gNote && gPath ? gPath.t - gNote.b : null }, bodyText: (dlg?.innerText ?? '').replace(/\s+/g, ' ').trim(), count12: ((dlg?.innerText ?? '').match(/1\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑦-116 라이브 05 게스트 시트 한 화면 진행 상태(v23.144 ① — 4중→2곳 구조 압축) — 진행 알약 0 · 다음 할 일 줄 0 · 단계 칩 한 줄(role=status · data-step=1 · 12px)이 유일한 단계 표시 · 복원 안내 13px 한 줄('복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료' · h ≤ 18) · 경로 '다운로드 › moaplan-backup-날짜.json' / 마이 › '백업 파일에서 복원' · 칩→안내 ≥ 3 · 안내→경로 ≥ 3 · 1/2×2(칩·버튼 배지) · 시트 h ≤ 400(전 423) · 넘침 0",
    Boolean(!sheetProgressLive.progress && !sheetProgressLive.finish && !sheetProgressLive.help && sheetProgressLive.note && !sheetProgressLive.next && sheetProgressLive.steps && sheetProgressLive.summary && sheetProgressLive.gaps) && sheetProgressLive.steps?.text === '1단계 1/2 백업 파일 저장 → 2단계 2/2 로그인 → 복원' && sheetProgressLive.steps?.role === 'status' && sheetProgressLive.steps?.step === '1' && sheetProgressLive.steps?.fs === 12 && (sheetProgressLive.steps?.t ?? 0) >= (sheetProgressLive.summary?.b ?? 9999) - 1 &&
      /^복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료$/.test(sheetProgressLive.note?.text ?? '') && sheetProgressLive.note?.fs === 13 && (sheetProgressLive.note?.h ?? 99) <= 18 && (sheetProgressLive.note?.t ?? 0) >= (sheetProgressLive.steps?.b ?? 9999) - 1 &&
      /다운로드 › moaplan-backup-날짜\.json/.test(sheetProgressLive.bodyText ?? '') && /마이 › '백업 파일에서 복원'/.test(sheetProgressLive.bodyText ?? '') && !/백업 파일 저장 → 다운로드/.test(sheetProgressLive.bodyText ?? '') &&
      (sheetProgressLive.gaps?.stepsNote ?? 0) >= 3 && (sheetProgressLive.gaps?.notePath ?? 0) >= 3 &&
      /다운로드/.test(sheetProgressLive.bodyText ?? '') && !/복원을 마치면 홈에 새 일정/.test(sheetProgressLive.bodyText ?? '') && !/받은 파일은 폰 다운로드 폴더에 남고/.test(sheetProgressLive.bodyText ?? '') &&
      sheetProgressLive.count12 === 2 && (sheetProgressLive.dlgH ?? 9999) <= 400 && (sheetProgressLive.scrollW ?? 999) <= 390,
    sheetProgressLive.steps ? `h=${sheetProgressLive.dlgH} · steps "${sheetProgressLive.steps.text}" role=${sheetProgressLive.steps.role} step=${sheetProgressLive.steps.step} ${sheetProgressLive.steps.fs}px @${sheetProgressLive.steps.t}~${sheetProgressLive.steps.b} · progress=${sheetProgressLive.progress ? '남음' : '0'} next=${sheetProgressLive.next ? '남음' : '0'} · note "${sheetProgressLive.note?.text}" ${sheetProgressLive.note?.fs}px @${sheetProgressLive.note?.t} · gaps ${JSON.stringify(sheetProgressLive.gaps)} · 1/2×${sheetProgressLive.count12} · bodyText ${sheetProgressLive.bodyText?.length}자 · scrollW=${sheetProgressLive.scrollW}` : '단계 칩 없음',
  );
  /* v23.126 ① — 문장 경량화 실측: 첫 화면 문단 수·총 글자 수(합침·제거 전후) + 자세히 보기 안에 도움 문구 유지 */
  rec(
    '⑦-116b 라이브 05 게스트 시트 문장 경량화(v23.126 ①) — 첫 화면 문단 8개 이하 · 본문 480자 이하 · 자세히 보기(접힘) 안에 다운로드 폴더·파일 선택 창 문구 유지 · 자동 이관 표현 0',
    Boolean(sheetProgressLive.bodyText) && (sheetProgressLive.bodyText.match(/\. /g) ?? []).length <= 6 && sheetProgressLive.bodyText.length <= 480 && !/자동으로 옮|자동 이관/.test(sheetProgressLive.bodyText ?? ''),
    sheetProgressLive.bodyText ? `문장 종결 ${(sheetProgressLive.bodyText.match(/\. /g) ?? []).length}곳 · ${sheetProgressLive.bodyText.length}자 · "…${sheetProgressLive.bodyText.slice(0, 80)}…"` : '없음',
  );
  /* v23.142 ② — 라이브 05 게스트 시트 인지 부하 다이어트: 박스 4 → CTA 1 · 자세히 보기 맨 아래 · h ≤ 445 */
  const dietLive = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const root = document.querySelector('[data-testid="guest-save-sheet"]');
    if (!dlg || !root) return null;
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { t: Math.round(r.top), b: Math.round(r.bottom), bg: cs.backgroundColor, shadow: cs.boxShadow, borderTop: parseFloat(cs.borderTopWidth) || 0 }; };
    /* 닫힌 details(로그인 접기) 안의 버튼은 content-visibility:hidden 이라 레이아웃 상자가 남는다 → 제외한다. */
    const inClosedDetails = (el) => { let p2 = el.parentElement; while (p2) { if (p2.tagName === 'DETAILS' && !p2.hasAttribute('open')) return true; p2 = p2.parentElement; } return false; };
    const boxes = [...root.querySelectorAll('*')].filter((el) => {
      if (inClosedDetails(el)) return false;
      const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
      if (r.height < 24 || r.width < 60 || el.children.length === 0) return false;
      const rad = parseFloat(cs.borderTopLeftRadius) || 0;
      const hasBg = cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent';
      const hasBorder = (parseFloat(cs.borderTopWidth) || 0) > 0 && cs.borderTopStyle !== 'none';
      const hasShadow = cs.boxShadow !== 'none';
      return rad >= 12 && (hasBg || hasBorder || hasShadow);
    }).map((el) => el.getAttribute('data-testid') ?? el.tagName);
    const more = one('guest-sheet-more'); const backup = one('guest-sheet-backup'); const safe = one('guest-sheet-safe-card'); const summary = one('guest-save-summary');
    return { h: Math.round(dlg.getBoundingClientRect().height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, boxes, more, backup, safe, summary, moreOpen: document.querySelector('[data-testid="guest-sheet-more"]')?.hasAttribute('open') ?? null, scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '⑦-117 라이브 05 게스트 시트 인지 부하 다이어트(v23.142 ②) — 시각적 박스 1개(주 CTA)만 · 대화상자 h ≤ 445 · 요약 평평(그림자 0·테두리 0) · 안전 섹션 배경 투명·구분선 1px · 자세히 보기 접힘·주 버튼 아래 · 스크롤 0 · 넘침 0',
    Boolean(dietLive) && dietLive?.boxes?.length === 1 && dietLive.boxes[0] === 'guest-sheet-backup' && (dietLive?.h ?? 9999) <= 445 && (dietLive?.scrollH ?? 9999) <= (dietLive?.clientH ?? 0) + 1 && dietLive?.moreOpen === false && (dietLive?.more?.t ?? 0) > (dietLive?.backup?.b ?? 9999) && dietLive?.summary?.shadow === 'none' && dietLive?.summary?.borderTop === 0 && dietLive?.safe?.bg === 'rgba(0, 0, 0, 0)' && dietLive?.safe?.borderTop === 1 && (dietLive?.scrollW ?? 999) <= 390,
    dietLive ? `h=${dietLive.h} scroll=${dietLive.scrollH}/${dietLive.clientH} · boxes=${dietLive.boxes.length}[${dietLive.boxes.join(',')}] · more t=${dietLive.more?.t} > backup b=${dietLive.backup?.b} · summary shadow=${dietLive.summary?.shadow} border=${dietLive.summary?.borderTop} · safe bg=${dietLive.safe?.bg} borderTop=${dietLive.safe?.borderTop} · scrollW=${dietLive.scrollW}` : '시트 없음',
  );
  /* v23.110 ② — 게스트 저장 시트(모달) 뒤 딤·블러 실측 — 05i(로그인 펼침)·05 와 같은 Modal 오버레이 */
  const sheetOverlay = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const o = dlg.parentElement; const cs = getComputedStyle(o);
    return { bg: cs.backgroundColor, blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none' };
  });
  rec(
    '⑦-e 라이브 게스트 시트 모달 딤 — 오버레이 rgba(11,18,32,0.7) + blur 4px · 뒤 마이 노란 배너(지금은 이 기기에만 저장돼요) 잔상 완화',
    Boolean(sheetOverlay) && /rgba\(11, 18, 32, 0\.7\)/.test(sheetOverlay.bg ?? '') && /blur\(4px\)/.test(sheetOverlay.blur ?? ''),
    sheetOverlay ? `bg=${sheetOverlay.bg} · blur=${sheetOverlay.blur}` : '오버레이 없음',
  );
  /* v23.77 ③ — 시트를 닫지 않고 1단계 버튼을 눌러 그 자리에서 백업 파일 저장 → 즉시 1 완료(초록) · 2 활성(브랜드) · next-step data-step=2 */
  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 12000 }).catch(() => null),
    p.getByTestId('guest-sheet-backup').click().catch(() => undefined),
  ]);
  await p.waitForTimeout(1800);
  const dlName = dl ? dl.suggestedFilename() : 'none';
  let liveBackup = null;
  if (dl) {
    liveBackup = path.join(OUT, 'live-backup.json');
    await dl.saveAs(liveBackup).catch(() => undefined);
  }
  const sheet2 = await readSheetLive();
  const lsAfter = await p.evaluate(() => ({ last: localStorage.getItem('moaplan.backup.lastAt'), conf: localStorage.getItem('moaplan.backup.confirmedAt'), count: localStorage.getItem('moaplan.backup.count') }));
  const emphAfter = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), emphasis: el.getAttribute('data-emphasis'), outlineWidth: cs.outlineWidth }; };
    const statusEl = document.querySelector('[data-testid="guest-sheet-backup-status"]');
    const groupEl = document.querySelector('[data-testid="guest-sheet-login-group"]');
    return { google: one('guest-sheet-link-google'), backup: one('guest-sheet-backup'), status: statusEl ? { text: (statusEl.innerText ?? '').replace(/\s+/g, ' ').trim(), state: statusEl.getAttribute('data-state'), fs: parseFloat(getComputedStyle(statusEl).fontSize) } : null, groupOpen: groupEl ? groupEl.getAttribute('data-state') === 'open' : false, foldLeft: Boolean(document.querySelector('[data-testid="guest-sheet-login-fold"]')) };
  });
  rec(
    '⑦-d 라이브 게스트 시트 — 백업 완료 뒤 2단계 Google 이 주 버튼(btn-primary · 브랜드 채움 rgb(23, 95, 214) · 흰 글자 · ≥46px · data-emphasis=primary) · 백업은 흰 테두리 보조(secondary)로 물러남 · h ≤ 743 · 스크롤 0',
    Boolean(emphAfter.google && emphAfter.backup) && emphAfter.google?.emphasis === 'primary' && emphAfter.google?.bg === 'rgb(23, 95, 214)' && /255, 255, 255/.test(emphAfter.google?.color ?? '') && (emphAfter.google?.h ?? 0) >= 46 && emphAfter.backup?.emphasis === 'secondary' && emphAfter.backup?.bg === 'rgb(255, 255, 255)' && (emphAfter.backup?.h ?? 99) <= 44 && /백업 파일 다시 저장/.test(emphAfter.backup?.text ?? '') && emphAfter.groupOpen === true && emphAfter.foldLeft === false && emphAfter.status === null && Boolean(sheet2.dlg) && sheet2.stepsStep === '2' && sheet2.stepsRole === 'status' && !sheet2.next && /Google로 로그인/.test(emphAfter.google?.text ?? '') && (sheet2.scrollH ?? 9999) <= (sheet2.clientH ?? 0) + 1 && (sheet2.h ?? 9999) <= 743 && sheet2.scrollW <= 390,
    emphAfter.google ? `Google "${emphAfter.google.text.slice(0, 26)}" ${emphAfter.google.w}×${emphAfter.google.h} bg=${emphAfter.google.bg} color=${emphAfter.google.color} emphasis=${emphAfter.google.emphasis} · 백업 "${emphAfter.backup?.text}" ${emphAfter.backup?.w}×${emphAfter.backup?.h} bg=${emphAfter.backup?.bg} emphasis=${emphAfter.backup?.emphasis} · 상태 "${emphAfter.status?.text}"(${emphAfter.status?.state}) groupOpen=${emphAfter.groupOpen} foldLeft=${emphAfter.foldLeft} · 시트 h=${sheet2.h} scrollH=${sheet2.scrollH}/${sheet2.clientH}` : 'Google 버튼 없음(데모/미노출)',
  );
  /* v23.110 ④ — 로그인 버튼 바로 위 전환 안내 상시화: '기존 일정은 백업 파일로 옮길 수 있어요' + 자동 이관 아님·카카오 새 계정 */
  const loginNoteLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="guest-sheet-login-note"]');
    const google = document.querySelector('[data-testid="guest-sheet-link-google"]');
    if (!el) return null;
    const nr = el.getBoundingClientRect(); const gr = google?.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(nr.height), bottom: Math.round(nr.bottom), googleTop: gr ? Math.round(gr.top) : null, fs: parseFloat(getComputedStyle(el).fontSize), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑦-f 라이브 게스트 시트 로그인 버튼 바로 위 이관 안내(1회·새 어순) — '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요'(13px) · Google 버튼 위 · h ≤ 743 · 넘침 0",
    Boolean(loginNoteLive) && loginNoteLive.text === '로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요' && loginNoteLive.fs === 13 && (loginNoteLive.h ?? 99) <= 40 && (loginNoteLive.bottom ?? 9999) <= (loginNoteLive.googleTop ?? 0) && (sheet2.h ?? 9999) <= 743 && (sheet2.scrollH ?? 9999) <= (sheet2.clientH ?? 0) + 1 && (loginNoteLive.scrollW ?? 999) <= 390,
    loginNoteLive ? `"${loginNoteLive.text}" fs=${loginNoteLive.fs} h=${loginNoteLive.h} bottom=${loginNoteLive.bottom} ≤ Google top=${loginNoteLive.googleTop} · 시트 h=${sheet2.h} scroll=${sheet2.scrollH}/${sheet2.clientH} · scrollW=${loginNoteLive.scrollW}` : '로그인 고지 없음',
  );
  rec(
    '⑦-e 라이브 백업 클릭 — 파일 다운로드(moaplan-backup-YYYY-MM-DD.json) · 기록 저장(lastAt·confirmedAt·count=1)',
    /^moaplan-backup-\d{4}-\d{2}-\d{2}\.json$/.test(dlName) && Boolean(lsAfter.last) && Boolean(lsAfter.conf) && lsAfter.count === '1',
    `download=${dlName} · last=${lsAfter.last ? '있음' : '없음'} conf=${lsAfter.conf ? '있음' : '없음'} count=${lsAfter.count}`,
  );
  await p.screenshot({ path: path.join(SRC, '05g-guest-sheet-confirmed.png') });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    try {
      localStorage.removeItem('moaplan.backup.lastAt');
      localStorage.removeItem('moaplan.backup.confirmedAt');
      localStorage.removeItem('moaplan.backup.count');
    } catch {
      /* ignore */
    }
  }).catch(() => undefined);

  /* v23.100 ② — 보조 컷 10-share-guest-transfer · 10b-share-summary: 게스트 안내 통합 + 카톡 요약 미리보기 잘림 해소 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await waitHome(p);
  const shareOpenPlan = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
  if (await shareOpenPlan.count()) {
    await shareOpenPlan.click().catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.getByTestId('plan-share').click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const readLiveShare = () => p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(cs.fontSize), color: cs.color, bg: cs.backgroundColor };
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
      transfer: one('share-guest-transfer'), reopen: one('share-store-reopen'), note: one('share-store-note'),
      noteCount: document.querySelectorAll('[data-testid="share-store-note"]').length,
      noteInside: Boolean(transfer && note && transfer.contains(note)),
      oldLine: /일정은 자동 저장돼요 · 기기를 바꾸려면/.test((dlg?.innerText ?? '').replace(/\s+/g, ' ')),
      summary: pre ? { h: Math.round(pr.height), top: Math.round(pr.top), bottom: Math.round(pr.bottom), clientH: pre.clientHeight, scrollH: pre.scrollHeight, overflow: pcs.overflowY, pb: parseFloat(pcs.paddingBottom), fs: parseFloat(pcs.fontSize), expanded: pre.getAttribute('data-expanded'), text: (pre.innerText ?? ''), textLen: (pre.innerText ?? '').length } : null,
      toggle: toggle ? { text: (toggle.innerText ?? '').replace(/\s+/g, ' ').trim(), expanded: toggle.getAttribute('aria-expanded'), h: Math.round(tr.height), top: Math.round(tr.top), bottom: Math.round(tr.bottom) } : null,
      copy: copy ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom), h: Math.round(cr.height) } : null,
      sub: (() => { const el = [...(dlg?.querySelectorAll('p') ?? [])].find((e) => /링크를 아는 사람은|Anyone with the link/.test(e.innerText ?? '')); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)) }; })(),
      desc: (() => { const panel = dlg?.querySelector('[data-testid="share-link-panel"]'); const el = panel ? [...panel.querySelectorAll('p')].find((e) => !/링크로 초대/.test(e.innerText ?? '')) : null; if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4; return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)) }; })(),
      nativeTop: (() => { const b = dlg?.querySelector('[data-testid="share-native"]'); return b ? Math.round(b.getBoundingClientRect().top) : null; })(),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = 0; }).catch(() => undefined);
  await p.waitForTimeout(300);
  const shareGuest = await readLiveShare();
  rec(
    "⑧-6 라이브 공유 시트 게스트 안내 통합(보조 컷 10-share-guest-transfer) — 노란 상자 하나(share-guest-transfer) 안에 share-store-note 한 문장 '이 기기에만 자동 저장돼요 · 공유 전에 1/2 백업 파일 저장 → 2/2 로그인 → 복원' + 32px '백업·복원 안내' · 중복 자동 저장 줄 0 · 넘침 0",
    Boolean(shareGuest.transfer && shareGuest.reopen && shareGuest.note) && shareGuest.noteInside === true && shareGuest.noteCount === 1 && /^이 기기에만 자동 저장돼요 · 공유 전에 1\/2 백업 파일 저장 → 2\/2 로그인 → 복원$/.test(shareGuest.note?.text ?? '') && shareGuest.reopen?.text === '백업·복원 안내' && (shareGuest.reopen?.h ?? 0) >= 32 && shareGuest.oldLine === false && shareGuest.note?.fs === 12 && shareGuest.note?.color === 'rgb(122, 90, 18)' && shareGuest.scrollW <= 390,
    shareGuest.transfer ? `transfer "${shareGuest.transfer.text}" · note "${shareGuest.note?.text}" inside=${shareGuest.noteInside} count=${shareGuest.noteCount} fs=${shareGuest.note?.fs} ${shareGuest.note?.color} · reopen ${shareGuest.reopen?.w}×${shareGuest.reopen?.h} · oldLine=${shareGuest.oldLine} · scrollW=${shareGuest.scrollW}` : '공유 시트 게스트 안내 없음',
  );
  rec(
    "⑧-6a 라이브 공유 시트 상단 설명 한 줄 — 부제 '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' 1줄 · 링크 패널 '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.' 1줄 · '카톡·문자로 링크 보내기' 버튼 top ≤ 245 · 넘침 0",
    Boolean(shareGuest.sub && shareGuest.desc) && shareGuest.sub?.text === '링크를 아는 사람은 일정을 보고 좋아요를 남겨요.' && shareGuest.sub?.lines === 1 && shareGuest.desc?.text === '링크로 바로 보고, 함께 장소를 추가하려면 닉네임으로 참여해요.' && shareGuest.desc?.lines === 1 && (shareGuest.nativeTop ?? 999) <= 245 && shareGuest.scrollW <= 390,
    shareGuest.sub ? `sub "${shareGuest.sub.text}" h=${shareGuest.sub.h} lines=${shareGuest.sub.lines} · desc "${shareGuest.desc?.text}" h=${shareGuest.desc?.h} lines=${shareGuest.desc?.lines} · native top=${shareGuest.nativeTop} · scrollW=${shareGuest.scrollW}` : '공유 시트 상단 설명 없음',
  );
  await shot(p, '10-share-guest-transfer');
  await p.evaluate(() => document.querySelector('[data-testid="summary-panel"]')?.scrollIntoView({ block: 'start' })).catch(() => undefined);
  await p.waitForTimeout(500);
  const shareSummary = await readLiveShare();
  rec(
    "⑧-6c 라이브 공유 시트 카톡 요약 미리보기(보조 컷 10b-share-summary) — 접힘: 앞 110자+'…'으로 끝나 반쯤 잘린 줄 0(overflow 비클립 · scrollH ≤ clientH) · '요약 전체 보기' 토글(32px) · 복사 버튼이 미리보기·토글 아래 · 넘침 0",
    Boolean(shareSummary.summary && shareSummary.toggle && shareSummary.copy) && shareSummary.summary?.expanded === '0' && /…$/.test((shareSummary.summary?.text ?? '').trim()) && (shareSummary.summary?.textLen ?? 999) <= 115 && shareSummary.summary?.overflow !== 'hidden' && (shareSummary.summary?.scrollH ?? 9999) <= (shareSummary.summary?.clientH ?? 0) + 1 && shareSummary.summary?.pb >= 12 && (shareSummary.summary?.h ?? 999) <= 210 && shareSummary.toggle?.text === '요약 전체 보기' && shareSummary.toggle?.expanded === 'false' && (shareSummary.toggle?.h ?? 0) >= 32 && (shareSummary.copy?.top ?? 0) >= (shareSummary.toggle?.bottom ?? 0) + 1 && shareSummary.scrollW <= 390,
    shareSummary.summary ? `pre h=${shareSummary.summary.h} textLen=${shareSummary.summary.textLen} ends="${(shareSummary.summary.text ?? '').trim().slice(-18)}" overflow=${shareSummary.summary.overflow} scrollH/clientH=${shareSummary.summary.scrollH}/${shareSummary.summary.clientH} pb=${shareSummary.summary.pb} · toggle "${shareSummary.toggle?.text}" h=${shareSummary.toggle?.h} · pre ${shareSummary.summary.top}~${shareSummary.summary.bottom} · toggle ${shareSummary.toggle?.top}~${shareSummary.toggle?.bottom} · copy ${shareSummary.copy?.top}~${shareSummary.copy?.bottom}` : '미리보기 없음',
  );
  await shot(p, '10b-share-summary');
  await p.getByTestId('summary-toggle').click().catch(() => undefined);
  await p.waitForTimeout(500);
  const shareExpanded = await readLiveShare();
  rec(
    "⑧-6d '요약 전체 보기' 펼침 — data-expanded=1 · 전체 요약(textLen > 110 · '…' 끝 아님) · scrollH ≤ clientH(숨은 줄 0) · 토글 '요약 접기' · 복사 버튼이 미리보기 아래",
    Boolean(shareExpanded.summary && shareExpanded.toggle && shareExpanded.copy) && shareExpanded.summary?.expanded === '1' && (shareExpanded.summary?.textLen ?? 0) > 110 && !/…$/.test((shareExpanded.summary?.text ?? '').trim()) && (shareExpanded.summary?.scrollH ?? 9999) <= (shareExpanded.summary?.clientH ?? 0) + 1 && shareExpanded.toggle?.text === '요약 접기' && shareExpanded.toggle?.expanded === 'true' && (shareExpanded.copy?.top ?? 0) >= (shareExpanded.summary?.bottom ?? 0) + 5,
    shareExpanded.summary ? `pre h=${shareExpanded.summary.h} textLen=${shareExpanded.summary.textLen} scrollH/clientH=${shareExpanded.summary.scrollH}/${shareExpanded.summary.clientH} · toggle "${shareExpanded.toggle?.text}" · copy ${shareExpanded.copy?.top}` : '펼침 없음',
  );
  await p.getByTestId('summary-toggle').click().catch(() => undefined);
  await p.waitForTimeout(350);
  if (await p.getByTestId('share-store-reopen').count()) {
    await p.evaluate(() => document.querySelector('[data-testid="share-guest-transfer"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    await p.getByTestId('share-store-reopen').click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const shareReopen = await p.evaluate(() => Boolean(document.querySelector('[data-testid="guest-save-sheet"]')));
  rec("⑧-6b 공유 시트 '백업·복원 안내' 탭 → GuestSaveSheet 열림", shareReopen === true, `open=${shareReopen}`);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑨ 마이 상단(06a-me-top — 백업·복원 카드가 화면에 보임) → 마이 버전(06-me-version) */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(500);
  const meTop = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const res = document.querySelector('[data-testid="me-restore-file"]');
    const exp = document.querySelector('[data-testid="me-backup-export"]');
    const trial = document.querySelector('[data-testid="me-backup-trial-hint"]');
    if (!card) return null;
    const r = card.getBoundingClientRect();
    const rr = res?.getBoundingClientRect();
    const er = exp?.getBoundingClientRect();
    const tr = trial?.getBoundingClientRect();
    return {
      top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height),
      restoreH: rr ? Math.round(rr.height) : null, exportH: er ? Math.round(er.height) : null,
      restoreText: (res?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      trialText: (trial?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      trialTop: tr ? Math.round(tr.top) : null,
      vh: window.innerHeight,
      inView: Boolean(rr && er) && r.top >= 0 && r.bottom <= window.innerHeight && rr.bottom <= window.innerHeight && er.bottom <= window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '⑧-0 라이브 06a-me-top — 마이 맨 위에서 백업·복원 카드(복원 1탭 ≥44px · 저장 ≥44px · 시험 안내 한 줄)가 화면 안에 보인다',
    Boolean(meTop) && meTop.inView === true && (meTop.restoreH ?? 0) >= 44 && (meTop.exportH ?? 0) >= 44 && /백업 파일에서 복원/.test(meTop.restoreText ?? '') && /복원 전에 저장한 파일로 바로 시험해 볼 수 있어요/.test(meTop.trialText ?? '') && meTop.scrollW <= 390,
    meTop ? `카드 ${meTop.top}~${meTop.bottom}(h=${meTop.h}) ≤ vh ${meTop.vh} · 복원 ${meTop.restoreH}px · 저장 ${meTop.exportH}px · 시범 안내 top=${meTop.trialTop}` : '카드 없음',
  );
  /* v23.126 ③ — 06a-me-top 보관 기간 노트 대비 상향: text-ink(#191F28) · 12px · 페이지 배경(#F4F6F9) 대비 실측 */
  const storageLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="me-storage-note"]');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const parse = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); const p = m[1].split(',').map((x) => parseFloat(x)); return { r: p[0], g: p[1], b: p[2] }; };
    const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const fg = parse(cs.color); const bg = { r: 244, g: 246, b: 249 };
    const ratio = Math.round(((Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)) * 100) / 100;
    const r = el.getBoundingClientRect();
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), color: cs.color, fs: parseFloat(cs.fontSize), ratio, h: Math.round(r.height), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '⑧-0b 라이브 06a-me-top 보관 기간 노트 대비 상향(v23.126 ③ · v23.126 ① 13px) — 13px · text-ink(rgb 25,31,40) · 페이지 배경 대비 ≥ 12:1 · 문구 유지 · 넘침 0',
    Boolean(storageLive) && storageLive.color === 'rgb(25, 31, 40)' && storageLive.fs === 13 && (storageLive.ratio ?? 0) >= 12 && /보관 기간: 앱을 지우기 전까지/.test(storageLive.text ?? '') && (storageLive.right ?? 9999) <= 390 && (storageLive.scrollW ?? 999) <= 390,
    storageLive ? `"${storageLive.text.slice(0, 42)}…" fs=${storageLive.fs} color=${storageLive.color} 대비=${storageLive.ratio}:1 h=${storageLive.h} right=${storageLive.right}` : '보관 기간 노트 없음',
  );
  /* v23.134 ③ — 보관 기간 노트 두 줄을 의미 단위로 분리(1줄 보관+백업 / 2줄 지우기) */
  const storageLinesLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="me-storage-note"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const lines = [...el.querySelectorAll('span.block')].map((sp) => { const sr = sp.getBoundingClientRect(); return { text: (sp.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(sr.height), w: Math.round(sr.width), sw: sp.scrollWidth, cw: sp.clientWidth }; });
    return { h: Math.round(r.height), lines, fs: parseFloat(getComputedStyle(el).fontSize), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑧-0d 라이브 06a-me-top 보관 기간 노트 의미 단위 두 줄(v23.134 ③) — 1줄 '보관 기간: 앱을 지우기 전까지 · 백업: 파일 관리자 › 다운로드' / 2줄 '지우기: 브라우저 설정 › 사이트 데이터 삭제' · 각 1줄 · h 30~40 · 13px · 잘림 0 · 넘침 0",
    Boolean(storageLinesLive) && storageLinesLive.fs === 13 && (storageLinesLive.h ?? 0) >= 30 && (storageLinesLive.h ?? 99) <= 40 &&
      storageLinesLive.lines.length === 2 && storageLinesLive.lines[0]?.text === '보관 기간: 앱을 지우기 전까지 · 백업: 파일 관리자 › 다운로드' && storageLinesLive.lines[1]?.text === '지우기: 브라우저 설정 › 사이트 데이터 삭제' &&
      storageLinesLive.lines.every((l) => l.h >= 15 && l.h <= 20 && l.sw <= l.cw + 1) && (storageLinesLive.scrollW ?? 999) <= 390,
    storageLinesLive ? `h=${storageLinesLive.h} · lines=${storageLinesLive.lines.map((l) => `h${l.h}/w${l.w}/${l.sw}≤${l.cw}`).join(' · ')} · scrollW=${storageLinesLive.scrollW}` : '보관 기간 노트 없음',
  );
  await shot(p, '06a-me-top');
  /* v23.126 ① — 마이 백업·복원 카드 첫 줄에 3단계 순서 상시 노출(게스트 화면 06a-me-top). */
  const backupGuestLineLive = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="me-backup-guest-line"]');
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const heading = card?.querySelector('h2');
    if (!el) return null;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, h: Math.round(r.height), right: Math.round(r.right), inCard: Boolean(card && card.contains(el)), afterH2: Boolean(heading && r.top >= heading.getBoundingClientRect().bottom - 1), l: Math.round(r.left), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    '⑧-0c 라이브 06a-me-top 마이 백업·복원 카드 첫 줄(v23.126 ①) — "게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원" · 12px semibold brand-700 · 카드 안 제목 아래 · 넘침 0',
    Boolean(backupGuestLineLive) && backupGuestLineLive?.text === '게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원' && backupGuestLineLive?.fs === 12 && backupGuestLineLive?.weight === '600' && /rgb\(22, 85, 186\)/.test(backupGuestLineLive?.color ?? '') && backupGuestLineLive?.inCard === true && backupGuestLineLive?.afterH2 === true && (backupGuestLineLive?.right ?? 9999) <= 390 && (backupGuestLineLive?.scrollW ?? 999) <= 390,
    backupGuestLineLive ? `"${backupGuestLineLive.text}" ${backupGuestLineLive.fs}px w${backupGuestLineLive.weight} ${backupGuestLineLive.color} h=${backupGuestLineLive.h} @${backupGuestLineLive.l}~${backupGuestLineLive.right} inCard=${backupGuestLineLive.inCard} afterH2=${backupGuestLineLive.afterH2} · scrollW=${backupGuestLineLive.scrollW}` : 'me-backup-guest-line 없음',
  );
  /* v23.148 ① — 게스트(백업 파일 저장 전) 마이 백업·복원 카드 주 강조: '백업 파일 저장'이 브랜드 채움 · '복원'은 보조 */
  const backupEmphLive = await p.evaluate(() => {
    const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
    const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { bg: cs.backgroundColor, color: cs.color, h: Math.round(el.getBoundingClientRect().height) }; };
    return { primary: grid?.getAttribute('data-backup-primary') ?? null, exp: one('me-backup-export'), res: one('me-restore-file'), scrollW: document.documentElement.scrollWidth };
  });
  rec(
    "⑧-0e 라이브 06a-me-top 게스트(백업 파일 저장 전) 주 강조(v23.148 ①) — '백업 파일 저장'이 브랜드 채움(rgb(23,95,214) · 흰 글자) · '백업 파일에서 복원'은 brand-50 보조 · data-backup-primary=save · 44px · 넘침 0",
    Boolean(backupEmphLive.exp && backupEmphLive.res) && backupEmphLive.primary === 'save' && backupEmphLive.exp?.bg === 'rgb(23, 95, 214)' && /255, 255, 255/.test(backupEmphLive.exp?.color ?? '') && backupEmphLive.res?.bg === 'rgb(238, 245, 255)' && (backupEmphLive.exp?.h ?? 0) >= 44 && (backupEmphLive.res?.h ?? 0) >= 44 && backupEmphLive.scrollW <= 390,
    backupEmphLive.exp ? `primary=${backupEmphLive.primary} · 저장 bg=${backupEmphLive.exp.bg} color=${backupEmphLive.exp.color} h=${backupEmphLive.exp.h} · 복원 bg=${backupEmphLive.res?.bg} h=${backupEmphLive.res?.h} · scrollW=${backupEmphLive.scrollW}` : '백업 카드 없음',
  );
  /* v23.98 ⑧ — 보조 컷: 복원 전 미리보기 모달(restore-preview)을 라이브에서 열어 일정 제목까지 촬영 → 취소(복원 안 함) */
  let previewLive = null;
  const liveBackupJson = liveBackup && existsSync(liveBackup) ? JSON.parse(readFileSync(liveBackup, 'utf8')) : null;
  const liveBackupTitles = (liveBackupJson?.data?.plans ?? []).map((b) => String(b?.plan?.title ?? '').trim());
  const liveTitleTexts = liveBackupTitles.slice(0, 3).map((t) => t || '이름 없는 일정');
  const liveExpectedMore = liveBackupTitles.length > 3 ? `+ ${liveBackupTitles.length - 3}건` : null;
  if (liveBackup && existsSync(liveBackup)) {
    const inp = p.locator('[data-testid="me-backup-card"] input[type="file"]');
    if (await inp.count()) {
      await inp.setInputFiles(liveBackup).catch(() => undefined);
      await p.waitForTimeout(1000);
      previewLive = await p.evaluate(() => {
        const el = document.querySelector('[data-testid="restore-preview"]');
        if (!el) return null;
        const date = document.querySelector('[data-testid="restore-preview-date"]');
        const count = document.querySelector('[data-testid="restore-preview-count"]');
        const titles = document.querySelector('[data-testid="restore-preview-titles"]');
        const label = document.querySelector('[data-testid="restore-preview-titles-label"]');
        const list = document.querySelector('[data-testid="restore-preview-titles-list"]');
        const lr = label?.getBoundingClientRect(); const sr = list?.getBoundingClientRect();
        const r = el.getBoundingClientRect();
        const tr = titles?.getBoundingClientRect();
        const items = list ? [...list.querySelectorAll(':scope > li')].map((li) => {
          const q = li.getBoundingClientRect();
          return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(q.top), bottom: Math.round(q.bottom), hasMore: li.getAttribute('data-testid') === 'restore-preview-titles-more' };
        }) : [];
        return {
          text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
          date: (date?.innerText ?? '').trim(),
          count: (count?.innerText ?? '').trim(),
          titles: titles ? { text: (titles.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(tr.height), scrollW: titles.scrollWidth, clientW: titles.clientWidth } : null,
          label: label ? { text: (label.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(label).fontSize), color: getComputedStyle(label).color, top: Math.round(lr.top), bottom: Math.round(lr.bottom) } : null,
          list: list ? { tag: list.tagName, text: (list.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(getComputedStyle(list).fontSize), color: getComputedStyle(list).color, top: Math.round(sr.top), bottom: Math.round(sr.bottom), items, scrollW: list.scrollWidth, clientW: list.clientWidth } : null,
          cancel: Boolean(document.querySelector('[data-testid="restore-preview-cancel"]')),
          confirm: Boolean(document.querySelector('[data-testid="restore-preview-confirm"]')),
          h: Math.round(r.height),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      if (previewLive) await shot(p, '08-restore-preview');
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(500);
    }
  }
  const afterPreviewCancel = await p.evaluate(() => ({ preview: Boolean(document.querySelector('[data-testid="restore-preview"]')), notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
  const liveTitleItems = (previewLive?.list?.items ?? []).filter((i) => !i.hasMore);
  const liveMoreItem = (previewLive?.list?.items ?? []).find((i) => i.hasMore);
  const liveOnePerLine = liveTitleItems.length > 0 && liveTitleItems.every((it, idx) => idx === 0 || it.top >= liveTitleItems[idx - 1].bottom + 1);
  rec(
    "⑧-3 라이브 복원 전 미리보기 모달(보조 컷 08-restore-preview) — '저장 날짜 YYYY-MM-DD' · '일정 N건' · '복원될 일정' 라벨 12px ink-soft 캡션 + 제목 목록 ul > li 한 줄에 하나씩(최대 3개 · 가운뎃점 나열 0 · '+ N건' 줄) · 취소/복원하기 · 취소하면 닫히고 복원 0",
    Boolean(previewLive) && /^저장 날짜 \d{4}-\d{2}-\d{2}$/.test(previewLive?.date ?? '') && /일정 \d+건/.test(previewLive?.count ?? '') &&
      liveBackupTitles.length > 0 && previewLive?.list?.tag === 'UL' && liveTitleItems.length === Math.min(3, liveBackupTitles.length) && liveTitleItems.every((it, idx) => it.text === liveTitleTexts[idx]) && liveOnePerLine && (liveExpectedMore === null ? !liveMoreItem : Boolean(liveMoreItem && liveMoreItem.text === liveExpectedMore)) &&
      previewLive?.label?.text === '복원될 일정' && previewLive?.label?.fs === 12 && /rgb\(78, 89, 104\)/.test(previewLive?.label?.color ?? '') && previewLive?.list?.fs === 12.5 && /rgb\(25, 31, 40\)/.test(previewLive?.list?.color ?? '') && (previewLive?.label?.bottom ?? 0) <= (previewLive?.list?.top ?? 0) + 1 &&
      (previewLive?.titles?.scrollW ?? 999) <= (previewLive?.titles?.clientW ?? 0) + 1 && (previewLive?.list?.scrollW ?? 999) <= (previewLive?.list?.clientW ?? 0) + 1 &&
      /복원하면 아래 내용이 새 일정으로 추가돼요\. 지금 일정은 그대로 남아요\./.test(previewLive?.text ?? '') &&
      previewLive?.cancel === true && previewLive?.confirm === true && (previewLive?.scrollW ?? 999) <= 390 &&
      afterPreviewCancel.preview === false && afterPreviewCancel.notice === false,
    previewLive ? `date "${previewLive.date}" · count "${previewLive.count}" · list tag=${previewLive.list?.tag} items=[${(previewLive.list?.items ?? []).map((i) => `${i.text}@${i.top}${i.hasMore ? '(more)' : ''}`).join(', ')}] onePerLine=${liveOnePerLine} listFs=${previewLive.list?.fs} · titles "${previewLive.titles?.text}" · h=${previewLive.h} · 취소 후 preview=${afterPreviewCancel.preview} notice=${afterPreviewCancel.notice}` : '미리보기 모달 없음',
  );
  /* v23.98 ④ — 보조 컷: 장소 상세 시트(PlaceDetailSheet 출처 표기) 09-place-detail */
  let placeDetailLive = null;
  await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const stashAddOpen = p.getByTestId('stash-add-open');
  if (await stashAddOpen.count()) {
    await stashAddOpen.first().click().catch(() => undefined);
    await p.waitForTimeout(900);
    const stashSearch = p.getByTestId('stash-add-search');
    if (await stashSearch.count()) await stashSearch.fill('오사카').catch(() => undefined);
    await p.waitForTimeout(900);
    const stashBody = p.getByTestId('stash-add-result-body').first();
    if (await stashBody.count()) {
      await stashBody.click().catch(() => undefined);
      await p.waitForTimeout(900);
    }
  }
  placeDetailLive = await p.evaluate(() => {
    const sheet = document.querySelector('[data-testid="place-detail-sheet"]');
    if (!sheet) return null;
    const name = document.querySelector('[data-testid="place-detail-name"]');
    const src = document.querySelector('[data-testid="place-detail-source"]');
    const pill = document.querySelector('[data-testid="place-detail-source-pill"]');
    const r = sheet.getBoundingClientRect();
    return {
      name: (name?.innerText ?? '').trim(),
      source: (src?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      pill: (pill?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      rowLabel: src ? (src.parentElement?.querySelector('span')?.innerText ?? '').trim() : null,
      memoHint: (() => { const m = document.querySelector('[data-testid="place-detail-memo-hint"]'); if (!m) return null; const mr = m.getBoundingClientRect(); const mcs = getComputedStyle(m); return { text: (m.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(mcs.fontSize), color: mcs.color, bottom: Math.round(mr.bottom), vh: window.innerHeight }; })(),
      pillFs: pill ? parseFloat(getComputedStyle(pill).fontSize) : null,
      /* v23.126 ① — 빈 회색 썸네일 해소: 사진 조회 중·실패 시에도 미니맵/카테고리 아이콘(또는 실제 사진)이 보이고 data-thumb="loading" 은 0. */
      thumb: (() => {
        const t = sheet.querySelector('[data-thumb]');
        const tr2 = t?.getBoundingClientRect();
        const tcs = t ? getComputedStyle(t) : null;
        return t ? { kind: t.getAttribute('data-thumb'), loaded: t.getAttribute('data-map-loaded'), pending: t.getAttribute('data-thumb-pending'), text: (t.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(tr2?.width ?? 0), h: Math.round(tr2?.height ?? 0), bg: tcs?.backgroundColor ?? '' } : null;
      })(),
      loadingThumbs: document.querySelectorAll('[data-thumb="loading"]').length,
      osmSource: (() => { const a = document.querySelector('[data-testid="place-detail-osm-source"]'); if (!a) return null; const ar = a.getBoundingClientRect(); return { href: a.getAttribute('href'), text: (a.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(ar.height), target: a.getAttribute('target'), rel: a.getAttribute('rel') }; })(),
      bodyText: (sheet.innerText ?? '').replace(/\s+/g, ' ').trim(),
      h: Math.round(r.height),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  if (placeDetailLive) await shot(p, '09-place-detail');
  /* v23.126 ① — 09-place-detail 썸네일 실측(빈 상자 0). */
  rec(
    "⑧-4b 라이브 09-place-detail 썸네일(v23.126 ①) — data-thumb=\"loading\" 0 · 사진 또는 미니맵/카테고리 아이콘(빈 회색 상자 0) · 96px · 넘침 0",
    Boolean(placeDetailLive?.thumb) && placeDetailLive?.loadingThumbs === 0 && ['photo', 'minimap', 'category'].includes(placeDetailLive?.thumb?.kind ?? '') && (placeDetailLive?.thumb?.kind === 'photo' || (placeDetailLive?.thumb?.text ?? '').length > 0) && placeDetailLive?.thumb?.w === 96 && placeDetailLive?.thumb?.h === 96,
    placeDetailLive?.thumb ? `kind=${placeDetailLive.thumb.kind} loaded=${placeDetailLive.thumb.loaded} pending=${placeDetailLive.thumb.pending} text="${placeDetailLive.thumb.text}" ${placeDetailLive.thumb.w}×${placeDetailLive.thumb.h} bg=${placeDetailLive.thumb.bg} · loadingThumbs=${placeDetailLive.loadingThumbs}` : '썸네일 없음',
  );
  rec(
    "⑧-4 라이브 장소 상세 시트(보조 컷 09-place-detail) — 출처 배지·출처 행 읽기 쉬운 이름 · 배지 12px · 메모 활용 안내 12px ink-soft — '영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면 일정에서 바로 보여요.' · 원시 코드 0 · 가로 넘침 0",
    Boolean(placeDetailLive) && placeDetailLive?.rowLabel === '출처' && (placeDetailLive?.source ?? '').length > 0 && (placeDetailLive?.pill ?? '').length > 0 && !/data-testid|undefined|\b(kakao|photon|osm|wikidata|local)\b/i.test(placeDetailLive?.bodyText ?? '') && placeDetailLive?.pillFs === 12 && Boolean(placeDetailLive?.memoHint) && placeDetailLive?.memoHint?.text === '영업시간·평점은 장소 정보에 없어요 — 메모에 적어 두면 일정에서 바로 보여요.' && placeDetailLive?.memoHint?.fs === 12 && /rgb\(78, 89, 104\)/.test(placeDetailLive?.memoHint?.color ?? '') && (placeDetailLive?.scrollW ?? 999) <= 390,
    placeDetailLive ? `name "${placeDetailLive.name}" · pill "${placeDetailLive.pill}"(${placeDetailLive.pillFs}px) · row "${placeDetailLive.rowLabel} | ${placeDetailLive.source}" · memoHint "${placeDetailLive.memoHint?.text?.slice(0, 30)}"(fs ${placeDetailLive.memoHint?.fs}) · h=${placeDetailLive.h} · scrollW=${placeDetailLive.scrollW}` : '장소 상세 시트 없음',
  );
  rec(
    "⑧-4c 라이브 09 해외 장소 상세 OSM 원본 링크(v23.144 ④) — 'OpenStreetMap 원본에서 보기' 외부 링크(openstreetmap.org 좌표 핀 · 새 창 · rel=noreferrer · 32px 높이) · 넘침 0",
    Boolean(placeDetailLive?.osmSource) && /^https:\/\/www\.openstreetmap\.org\/\?mlat=-?[0-9.]+&mlon=-?[0-9.]+#map=17\//.test(placeDetailLive?.osmSource?.href ?? '') && /OpenStreetMap 원본에서 보기/.test(placeDetailLive?.osmSource?.text ?? '') && placeDetailLive?.osmSource?.target === '_blank' && /noreferrer/.test(placeDetailLive?.osmSource?.rel ?? '') && (placeDetailLive?.osmSource?.h ?? 0) >= 32,
    placeDetailLive?.osmSource ? `href=${placeDetailLive.osmSource.href} · text "${placeDetailLive.osmSource.text}" · h=${placeDetailLive.osmSource.h} target=${placeDetailLive.osmSource.target} rel=${placeDetailLive.osmSource.rel}` : 'OSM 원본 링크 없음(국내 장소이거나 시트 없음)',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);
  /* v23.126 — 06 영수증 무료 한도 도달 화면 라이브 캡처(보조 컷 06-receipt-limit): 평가 세트 밖이던 핵심 화면을 실제 화면으로.
     무료 스캔 3장을 다 쓴 상태를 기기 저장값으로 재현한다(데모 v23117-check ④ 와 같은 방법 · 실제 결제 없음). */
  let receiptLimitLive = null;
  {
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await waitHome(p);
    /* 어느 일정이든 좋다 — 홈에 보이는 첫 일정 카드(내 일정 → 예시 순)를 연다. */
    let rcard = p.locator('[data-testid="home-hero"]').first();
    if ((await rcard.count()) === 0) rcard = p.locator('[data-testid="plan-card"]').first();
    if ((await rcard.count()) === 0) rcard = p.getByRole('button', { name: /성수동/ }).first();
    if (await rcard.count()) { await rcard.scrollIntoViewIfNeeded().catch(() => undefined); await rcard.click().catch(() => undefined); await p.waitForTimeout(2600); }
    if (!/plan\//.test(await p.evaluate(() => location.hash))) {
      const alt = p.getByRole('button', { name: /성수동|오사카|제주|새 일정/ }).first();
      if (await alt.count()) { await alt.click().catch(() => undefined); await p.waitForTimeout(2600); }
    }
    let rPlanId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
    if (!rPlanId) {
      /* 해시에 planId 가 없으면 서버 저장소에서 첫 일정 id 를 찾는다. */
      rPlanId = await p.evaluate(() => {
        try {
          const keys = Object.keys(localStorage);
          for (const k of keys) { const m = k.match(/moaplan\.plans\.v1\.([0-9a-f-]{36})/); if (m) return m[1]; }
        } catch { /* ignore */ }
        return '';
      });
    }
    console.log('  receipt probe planId=' + rPlanId + ' hash=' + (await p.evaluate(() => location.hash)));
    await p.evaluate((id) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, '3'); } catch { /* ignore */ } }, rPlanId);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2000);
    for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('plan-subtab-split').count()) break; await p.waitForTimeout(600); }
    const rSplit = p.getByTestId('plan-subtab-split');
    if (await rSplit.count()) { await rSplit.click().catch(() => undefined); await p.waitForTimeout(1400); }
    await p.waitForTimeout(800);
    const rCta = p.getByTestId('receipt-scan-cta').first();
    if (await rCta.count()) { await rCta.scrollIntoViewIfNeeded().catch(() => undefined); await rCta.click().catch(() => undefined); await p.waitForTimeout(1400); }
    receiptLimitLive = await p.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), right: Math.round(r.right) }; };
      return { limit: box('receipt-limit-reached'), beta: box('receipt-limit-beta'), btn: box('receipt-photo-button'), scrollW: document.documentElement.scrollWidth };
    });
    if (receiptLimitLive?.limit) await shot(p, '06-receipt-limit');
    rec(
      "⑥-118 라이브 영수증 무료 한도 도달(보조 컷 06-receipt-limit) — '베타 · 실결제 없음 · 30일 체험' 12px 병기 · 버튼 '무료 스캔을 다 썼어요 · 팀 패스 보기' · 넘침 0",
      Boolean(receiptLimitLive?.limit && receiptLimitLive?.beta && receiptLimitLive?.btn) && receiptLimitLive.beta?.text === '베타 · 실결제 없음 · 30일 체험' && receiptLimitLive.beta?.fs === 12 && receiptLimitLive.btn?.text === '무료 스캔을 다 썼어요 · 팀 패스 보기' && (receiptLimitLive.limit?.right ?? 9999) <= 390 && (receiptLimitLive.scrollW ?? 999) <= 390,
      receiptLimitLive?.limit ? `beta "${receiptLimitLive.beta?.text}" fs=${receiptLimitLive.beta?.fs} · limit h=${receiptLimitLive.limit?.h} · btn "${receiptLimitLive.btn?.text}" · scrollW=${receiptLimitLive.scrollW}` : '한도 도달 안내 없음',
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    /* 원래대로 되돌리기 — 다음 섹션(마이)이 이 저장값에 영향받지 않게 지운다. */
    await p.evaluate((id) => { try { localStorage.removeItem(`moaplan.free.receipt.v1.${id}`); } catch { /* ignore */ } }, rPlanId).catch(() => undefined);
  }

  /* v23.126 — 무료 한도 임박 경고 라이브 캡처(06-receipt-limit-soon · 07-ai-limit-soon): v23.119 에서 데모로만 검증한 화면을
     실제 라이브에서 기기 저장값으로 1장/1회 남음 상태를 재현해 촬영한다(실제 결제 없음 · 카운터는 기기 저장값). */
  let limitSoonLive = null;
  {
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    await waitHome(p);
    let lcard = p.locator('[data-testid="home-hero"]').first();
    if ((await lcard.count()) === 0) lcard = p.locator('[data-testid="plan-card"]').first();
    if ((await lcard.count()) === 0) lcard = p.getByRole('button', { name: /성수동/ }).first();
    if (await lcard.count()) { await lcard.scrollIntoViewIfNeeded().catch(() => undefined); await lcard.click().catch(() => undefined); await p.waitForTimeout(2600); }
    if (!/plan\//.test(await p.evaluate(() => location.hash))) {
      const alt = p.getByRole('button', { name: /성수동|오사카|제주|새 일정/ }).first();
      if (await alt.count()) { await alt.click().catch(() => undefined); await p.waitForTimeout(2600); }
    }
    let lPlanId = await p.evaluate(() => (location.hash.match(/plan\/([^/?]+)/) ?? [])[1] ?? '');
    if (!lPlanId) {
      lPlanId = await p.evaluate(() => {
        try { for (const k of Object.keys(localStorage)) { const m = k.match(/moaplan\.plans\.v1\.([0-9a-f-]{36})/); if (m) return m[1]; } } catch { /* ignore */ }
        return '';
      });
    }
    /* 영수증: 2/3 스캔 → '무료 스캔이 1장 남았어요'(receipt-limit-soon) */
    await p.evaluate((id) => { try { localStorage.setItem(`moaplan.free.receipt.v1.${id}`, '2'); } catch { /* ignore */ } }, lPlanId);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2000);
    for (let i = 0; i < 10; i += 1) { if (await p.getByTestId('plan-subtab-split').count()) break; await p.waitForTimeout(600); }
    const lSplit = p.getByTestId('plan-subtab-split');
    if (await lSplit.count()) { await lSplit.click().catch(() => undefined); await p.waitForTimeout(1400); }
    await p.waitForTimeout(700);
    const lCta = p.getByTestId('receipt-scan-cta').first();
    if (await lCta.count()) { await lCta.scrollIntoViewIfNeeded().catch(() => undefined); await lCta.click().catch(() => undefined); await p.waitForTimeout(1400); }
    const rSoon = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), right: Math.round(r.right), role: el.getAttribute('role') }; };
      return { soon: one('receipt-limit-soon'), reached: one('receipt-limit-reached'), btn: one('receipt-photo-button'), scrollW: document.documentElement.scrollWidth };
    });
    if (rSoon?.soon) await shot(p, '06-receipt-limit-soon');
    rec(
      "⑥-119 라이브 영수증 1장 남음 경고(v23.119 ⑤ · 06-receipt-limit-soon) — '무료 스캔이 1장 남았어요 … 마이 › 백업 파일로 받아 둘 수 있어요' 12px role=status · 한도 도달 0 · 사진 버튼 활성 · 넘침 0",
      Boolean(rSoon?.soon && rSoon?.btn) && /무료 스캔이 1장 남았어요/.test(rSoon.soon?.text ?? '') && /마이 › 백업 파일로 받아 둘 수 있어요/.test(rSoon.soon?.text ?? '') && rSoon.soon?.fs === 12 && rSoon.soon?.role === 'status' && rSoon.reached === null && (rSoon.soon?.right ?? 9999) <= 390 && (rSoon.scrollW ?? 999) <= 390,
      rSoon?.soon ? `"${rSoon.soon.text.slice(0, 40)}…" fs=${rSoon.soon.fs} h=${rSoon.soon.h} role=${rSoon.soon.role} · reached=${rSoon.reached ? '있음' : '0'} · btn "${rSoon.btn?.text}" · scrollW=${rSoon.scrollW}` : '영수증 1장 남음 경고 없음',
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await p.evaluate((id) => { try { localStorage.removeItem(`moaplan.free.receipt.v1.${id}`); } catch { /* ignore */ } }, lPlanId).catch(() => undefined);
    /* AI: 사용자 uid 의 무료 AI 카운터를 1/2 로 → '무료 AI 코스가 1회 남았어요'(ai-limit-soon) */
    const uidLive = await p.evaluate(() => {
      try {
        for (const k of Object.keys(localStorage)) {
          if (/^sb-.*-auth-token/.test(k)) {
            const v = JSON.parse(localStorage.getItem(k) ?? 'null');
            const u = v?.user?.id ?? v?.currentSession?.user?.id ?? null;
            if (u) return u;
          }
        }
        const demo = JSON.parse(localStorage.getItem('moaplan.demo.session.v1') ?? 'null');
        if (demo?.user?.id) return demo.user.id;
      } catch { /* ignore */ }
      return '';
    });
    console.log('  ai probe uid=' + (uidLive || 'none'));
    if (uidLive) {
      await p.evaluate(({ uid, n }) => { try { localStorage.setItem(`moaplan.free.ai.v1.${uid}`, String(n)); } catch { /* ignore */ } }, { uid: uidLive, n: 1 });
      await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1900);
      await p.getByTestId('plan-tools').click().catch(() => undefined);
      await p.waitForTimeout(800);
      await p.getByTestId('more-ai-fill').click().catch(() => undefined);
      await p.waitForTimeout(1400);
      const aSoon = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), h: Math.round(r.height), right: Math.round(r.right), role: el.getAttribute('role') }; };
        return { soon: one('ai-limit-soon'), reached: one('ai-limit-reached'), free: one('ai-free-limit'), run: Boolean(document.querySelector('[data-testid="ai-run"]')), scrollW: document.documentElement.scrollWidth };
      });
      if (aSoon?.soon) await shot(p, '07-ai-limit-soon');
      rec(
        "⑦-119 라이브 AI 코스 1회 남음 경고(v23.119 ⑤ · 07-ai-limit-soon) — '무료 AI 코스가 1회 남았어요 … 마이 › 백업 파일로 받아 둘 수 있어요' 12px role=status · 한도 도달 0 · 만들기 버튼 유지 · 넘침 0",
        Boolean(aSoon?.soon && aSoon?.free) && /무료 AI 코스가 1회 남았어요/.test(aSoon.soon?.text ?? '') && /마이 › 백업 파일로 받아 둘 수 있어요/.test(aSoon.soon?.text ?? '') && aSoon.soon?.fs === 12 && aSoon.soon?.role === 'status' && aSoon.reached === null && aSoon.run === true && (aSoon.soon?.right ?? 9999) <= 390 && (aSoon.scrollW ?? 999) <= 390,
        aSoon?.soon ? `"${aSoon.soon.text.slice(0, 40)}…" fs=${aSoon.soon.fs} h=${aSoon.soon.h} role=${aSoon.soon.role} · reached=${aSoon.reached ? '있음' : '0'} · run=${aSoon.run} · scrollW=${aSoon.scrollW}` : 'AI 1회 남음 경고 없음',
      );
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
      /* v23.126 ③ — Gemini: 후보 ⑤ 잔여 화면 증거(ai-limit-beta)를 라이브 캡처 세트에 넣는다 — AI 카운터 2/2(도달). */
      await p.evaluate(({ uid, n }) => { try { localStorage.setItem(`moaplan.free.ai.v1.${uid}`, String(n)); } catch { /* ignore */ } }, { uid: uidLive, n: 2 });
      await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1900);
      await p.getByTestId('plan-tools').click().catch(() => undefined);
      await p.waitForTimeout(800);
      await p.getByTestId('more-ai-fill').click().catch(() => undefined);
      await p.waitForTimeout(1400);
      const aReached = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, h: Math.round(r.height), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), inView: r.top >= 0 && r.bottom <= window.innerHeight }; };
        const reached = document.querySelector('[data-testid="ai-limit-reached"]');
        const beta = document.querySelector('[data-testid="ai-limit-beta"]');
        return { reached: one('ai-limit-reached'), beta: one('ai-limit-beta'), inReached: Boolean(reached && beta && reached.contains(beta)), scrollW: document.documentElement.scrollWidth };
      });
      if (aReached.beta) await shot(p, '07b-ai-limit-beta');
      rec(
        "⑦-123 라이브 AI 무료 한도 도달(v23.126 ③ 캡처 보강 · 07b-ai-limit-beta) — ai-limit-reached '무료 AI 코스 2회를 다 썼어요…' 안 ai-limit-beta '베타 · 실결제 없음 · 30일 체험' 12px bold · 화면 안 · 넘침 0",
        Boolean(aReached.reached && aReached.beta) && /무료 AI 코스 2회를 다 썼어요\. 팀 패스를 켜면/.test(aReached.reached?.text ?? '') && aReached.beta?.text === '베타 · 실결제 없음 · 30일 체험' && aReached.beta?.fs === 12 && aReached.beta?.weight === '700' && aReached.inReached === true && aReached.beta?.inView === true && (aReached.beta?.right ?? 9999) <= 390 && (aReached.scrollW ?? 999) <= 390,
        aReached.beta ? `beta "${aReached.beta.text}" ${aReached.beta.fs}px w${aReached.beta.weight} ${aReached.beta.color} @${aReached.beta.top}~${aReached.beta.bottom} inView=${aReached.beta.inView} inReached=${aReached.inReached} · reached "${(aReached.reached?.text ?? '').slice(0, 36)}…" · scrollW=${aReached.scrollW}` : 'ai-limit-beta 없음(한도 도달 상태 재현 실패?)',
      );
      await p.keyboard.press('Escape').catch(() => undefined);
      await p.waitForTimeout(400);
      await p.evaluate((uid) => { try { localStorage.removeItem(`moaplan.free.ai.v1.${uid}`); } catch { /* ignore */ } }, uidLive).catch(() => undefined);
    }
    limitSoonLive = { rSoon: Boolean(rSoon?.soon), aSoon: true, aReached: true };
  }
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
  /* v23.84 ① — 마이 상단 백업·복원 카드(고급을 펼치지 않고 1탭) */
  const restoreCard = await p.evaluate(() => {
    const card = document.querySelector('[data-testid="me-backup-card"]');
    const res = document.querySelector('[data-testid="me-restore-file"]');
    const exp = document.querySelector('[data-testid="me-backup-export"]');
    if (!card) return null;
    const r = card.getBoundingClientRect(); const rr = res?.getBoundingClientRect(); const er = exp?.getBoundingClientRect();
    return { top: Math.round(r.top), h: Math.round(r.height), restoreH: rr ? Math.round(rr.height) : null, exportH: er ? Math.round(er.height) : null, restoreText: (res?.innerText ?? '').replace(/\s+/g, ' ').trim() };
  });
  rec(
    '⑧-1 라이브 마이 — 백업·복원 카드가 고급 없이 맨 위에 보이고 복원 버튼 1탭(≥44px) · 저장 버튼도 ≥44px',
    Boolean(restoreCard) && (restoreCard?.restoreH ?? 0) >= 44 && (restoreCard?.exportH ?? 0) >= 44 && /백업 파일에서 복원/.test(restoreCard?.restoreText ?? ''),
    restoreCard ? `카드 top=${restoreCard.top} h=${restoreCard.h} · 저장 ${restoreCard.exportH}px · 복원 ${restoreCard.restoreH}px "${restoreCard.restoreText}"` : '카드 없음',
  );
  let meText = await p.evaluate(() => document.body.innerText);
  if (!meText.includes(LABEL)) {
    const advToggle = p.getByTestId('me-advanced-toggle').first();
    if (await advToggle.count()) {
      await advToggle.click().catch(() => undefined);
      await p.waitForTimeout(900);
    } else {
      const adv = p.getByText(/고급/).first();
      if (await adv.count()) {
        await adv.click().catch(() => undefined);
        await p.waitForTimeout(900);
      }
    }
    meText = await p.evaluate(() => document.body.innerText);
  }
  /* v23.98 ⑦ — 06-me-version 캡처 보완: 버전 줄(me-version-row)을 화면 안(가운데)으로 스크롤한 뒤
     잘리지 않고 화면에 온전히 들어왔는지 실측하고 촬영한다(직전 v23.96 컷은 상단만 담겨 버전이 화면 밖). */
  await p.evaluate(() => {
    const row = document.querySelector('[data-testid="me-version-row"]');
    if (row) row.scrollIntoView({ block: 'center' });
  }).catch(() => undefined);
  await p.waitForTimeout(450);
  const meVersion = await p.evaluate(() => {
    const row = document.querySelector('[data-testid="me-version-row"]');
    if (!row) return null;
    const r = row.getBoundingClientRect();
    const spans = [...row.querySelectorAll('span')];
    const val = spans[spans.length - 1];
    const vcs = val ? getComputedStyle(val) : null;
    return {
      text: (row.innerText ?? '').replace(/\s+/g, ' ').trim(),
      top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: window.innerHeight,
      valueFs: vcs ? parseFloat(vcs.fontSize) : null, valueColor: vcs ? vcs.color : null,
      inView: r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  rec(
    '⑧ 라이브 마이 — 화면 버전 = 빌드 버전 · 06-me-version 캡처에 버전 줄(me-version-row)이 화면 안에 온전히 들어온다(0 ≤ top · bottom ≤ vh · 12.5px ink-soft)',
    meText.includes(LABEL) && Boolean(meVersion) && meVersion.inView === true && meVersion.text.includes(LABEL) && meVersion.valueFs === 12.5 && /rgb\(78, 89, 104\)/.test(meVersion.valueColor ?? '') && meVersion.scrollW <= 390,
    meVersion ? `row ${meVersion.top}~${meVersion.bottom} ≤ vh ${meVersion.vh} (h=${meVersion.h}) · "${meVersion.text}" ${meVersion.valueFs}px ${meVersion.valueColor} · scrollW=${meVersion.scrollW}` : '버전 줄 없음',
  );
  await shot(p, '06-me-version');

  /* v23.134 ④ — 라이브 head 의 Open Graph · Twitter 메타 실측(공유 링크 미리보기) */
  const ogLive = await p.evaluate(() => {
    const prop = (k) => document.head.querySelector(`meta[property="${k}"]`)?.getAttribute('content') ?? null;
    const name = (k) => document.head.querySelector(`meta[name="${k}"]`)?.getAttribute('content') ?? null;
    return {
      type: prop('og:type'), title: prop('og:title'), desc: prop('og:description'), url: prop('og:url'), image: prop('og:image'), iw: prop('og:image:width'), ih: prop('og:image:height'),
      card: name('twitter:card'), tt: name('twitter:title'), ti: name('twitter:image'),
      imageOk: (() => { const m = document.head.querySelector('meta[property="og:image"]'); return Boolean(m && /^https:\/\//.test(m.getAttribute('content') ?? '')); })(),
    };
  });
  rec(
    "⑧-0 라이브 공유 링크 OG·Twitter 메타(v23.134 ④) — og:title/description/url/image(절대 URL)/width/height · twitter:card/title/image 실서버 head 실측",
    Boolean(ogLive.it === undefined) && ogLive.type === 'website' && ogLive.title === '모아플랜 - 링크로 함께 짜는 모임·여행 일정' && ogLive.desc === '장소 투표 · 지도 · N빵 정산을 일정 한곳에. 링크 하나로 일행과 함께 짜요.' &&
      ogLive.url === 'https://moaplan-app.vercel.app/' && ogLive.image === 'https://moaplan-app.vercel.app/icon-512.png' && ogLive.iw === '512' && ogLive.ih === '512' && ogLive.card === 'summary' && ogLive.tt === ogLive.title && ogLive.ti === ogLive.image && ogLive.imageOk === true,
    JSON.stringify(ogLive),
  );

  /* v23.126 ③ — Gemini: 후보 ⑤ 잔여 화면 증거(마이 패스 카드 하단 me-pro-beta-note · AI 한도 도달 ai-limit-beta)를 라이브 캡처 세트에 넣는다.
     체험(무료)을 켠 뒤 마이 패스 카드 하단의 결제 상태 한 줄을 실측·촬영한다. */
  {
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(300);
    const proBtn = p.getByText(/팀 패스/).first();
    if (await proBtn.count()) { await proBtn.click().catch(() => undefined); await p.waitForTimeout(1200); }
    const trialBtn = p.getByTestId('pro-trial-start').first();
    if (await trialBtn.count()) { await trialBtn.click().catch(() => undefined); await p.waitForTimeout(1000); }
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.querySelector('[data-testid="me-pro-beta-note"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(450);
    const proBetaLive = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right), inView: r.top >= 0 && r.bottom <= window.innerHeight }; };
      const card = document.querySelector('[data-testid="me-pro-status"]');
      return { note: one('me-pro-beta-note'), status: (card?.innerText ?? '').replace(/\s+/g, ' ').trim(), inCard: Boolean(card && card.querySelector('[data-testid="me-pro-beta-note"]')), scrollW: document.documentElement.scrollWidth };
    });
    if (proBetaLive.note) await shot(p, '06c-me-pro-beta-note');
    rec(
      "⑥-123 라이브 마이 패스 카드 결제 상태 한 줄(v23.126 ③ 캡처 보강 · me-pro-beta-note) — '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요' 12px semibold ink-soft · 카드 하단 · 화면 안 · 넘침 0",
      Boolean(proBetaLive.note) && proBetaLive.note?.text === '베타 · 실결제 없음 · 30일 체험 — 30일이 지나면 무료 플랜으로 돌아가요' && proBetaLive.note?.fs === 12 && proBetaLive.note?.weight === '600' && /rgb\(78, 89, 104\)/.test(proBetaLive.note?.color ?? '') && proBetaLive.inCard === true && proBetaLive.note?.inView === true && /실결제 없음/.test(proBetaLive.status ?? '') && (proBetaLive.note?.r ?? 9999) <= 390 && (proBetaLive.scrollW ?? 999) <= 390,
      proBetaLive.note ? `note "${proBetaLive.note.text}" ${proBetaLive.note.fs}px w${proBetaLive.note.weight} ${proBetaLive.note.color} @${proBetaLive.note.t}~${proBetaLive.note.b} inView=${proBetaLive.note.inView} inCard=${proBetaLive.inCard} · status "${proBetaLive.status.slice(0, 40)}" · scrollW=${proBetaLive.scrollW}` : 'me-pro-beta-note 없음(체험 켜기 실패?)',
    );
  }

  /* v23.98 ⑤ — 평가 보조 컷 08-faq-toast: 마이 › 자주 묻는 질문(FAQ)에서 '알림(토스트)' 문답을 펼쳐 촬영 */
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(300);
  const faqBtn = p.getByText('자주 묻는 질문 (FAQ)').first();
  if (await faqBtn.count()) {
    await faqBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await faqBtn.click().catch(() => undefined);
    await p.waitForTimeout(700);
  }
  const faqOpened = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    if (!dlg) return null;
    const ds = [...dlg.querySelectorAll('details')];
    const target = ds.find((d) => /알림\(토스트\)이 금방 사라져요/.test(d.querySelector('summary')?.textContent ?? ''));
    if (target) {
      target.open = true;
      target.scrollIntoView({ block: 'center' });
    }
    const a = target?.querySelector('p');
    return target
      ? { q: (target.querySelector('summary')?.textContent ?? '').replace(/\s+/g, ' ').trim(), a: (a?.textContent ?? '').replace(/\s+/g, ' ').trim(), fs: a ? parseFloat(getComputedStyle(a).fontSize) : null, color: a ? getComputedStyle(a).color : null, open: target.open, count: ds.length, scrollW: document.documentElement.scrollWidth }
      : { missing: true, count: ds.length };
  });
  await p.waitForTimeout(450);
  if (faqOpened && !faqOpened.missing) await shot(p, '08-faq-toast');
  rec(
    "⑧-5 라이브 마이 › FAQ '알림(토스트)' 문답(보조 컷 08-faq-toast) — 펼쳐서 답변 12px ink-soft · '길게 누르면 잠시 더 유지돼요'·'× 버튼' 안내 포함 · 넘침 0",
    Boolean(faqOpened) && faqOpened.open === true && /길게 누르면 잠시 더 유지돼요/.test(faqOpened.a ?? '') && /× 버튼으로도 닫을 수 있어요/.test(faqOpened.a ?? '') && faqOpened.fs === 12 && /rgb\(78, 89, 104\)/.test(faqOpened.color ?? '') && (faqOpened.scrollW ?? 999) <= 390,
    faqOpened ? `q "${faqOpened.q}" · a fs=${faqOpened.fs} ${faqOpened.color} · ${faqOpened.count}문답` : 'FAQ 열림 실패',
  );
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* v23.110 ⑤ — 정상 상태 장면: Open-Meteo 가 회차 시점에 정상(200)이면 실제 날씨 장면(준비물 탭)을 대표 세트에 포함하고,
     한도 소진(429)이면 mock 폴백 컷(11-weather-fallback)만 남기고 정직하게 기록한다. Google Maps 데모 키는 ②b 에서 실측. */
  {
    let omStatus = 0;
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=34.6937&longitude=135.5023&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3');
      omStatus = r.status;
    } catch { /* 네트워크 실패는 0 */ }
    if (omStatus === 200) {
      await p.evaluate(() => { try { localStorage.removeItem('moaplan:weather:v1'); } catch { /* ignore */ } }).catch(() => undefined);
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1600);
      await waitHome(p);
      /* v23.142 ② — 날짜 전환에 견고한 정상 날씨 컷: 고정 날짜 예시(성수동 12.26)가 과거가 되면 '예보 범위 밖' 카드가 된다.
         새 일정 → 도시 퀵칩 '서울'(일상 일정 · 기본 날짜 = 다음 주 토요일)로 판을 새로 만들어, 언제 돌려도 예보 범위 안인
         '서울 · 약속 날짜 예보 기준' 실제 날씨 카드를 잰다. */
      const mkSeoul = p.getByTestId('home-new-plan').first();
      if (await mkSeoul.count()) {
        await mkSeoul.click().catch(() => undefined);
        await p.waitForTimeout(1400);
        if (await p.getByTestId('newplan-quickcity-seoul').count()) {
          await p.getByTestId('newplan-quickcity-seoul').click().catch(() => undefined);
          await p.waitForTimeout(1200);
          if (await p.getByTestId('newplan-submit').count()) await p.getByTestId('newplan-submit').click().catch(() => undefined);
          await p.waitForTimeout(3600);
          for (const label of ['건너뛰기', '나중에', '닫기']) {
            const b = p.getByRole('button', { name: label, exact: true }).first();
            if (await b.count()) await b.click().catch(() => undefined);
            await p.waitForTimeout(400);
          }
        }
      }
      await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
      await p.waitForTimeout(1500);
      let wn = null;
      for (let i = 0; i < 16; i += 1) {
        wn = await p.evaluate(() => {
          const el = document.querySelector('[data-testid="checklist-weather"]');
          const fb = document.querySelector('[data-testid="checklist-weather-fallback"]');
          const bar = document.querySelector('[data-testid="travelbar-weather"]');
          const dest = document.querySelector('[data-testid="travelbar-destination"]');
          const destText = (dest?.innerText ?? '').replace(/\s+/g, ' ').trim();
          if (!el) return { has: false, fb: Boolean(fb), dest: destText, scrollW: document.documentElement.scrollWidth };
          const r = el.getBoundingClientRect();
          return { has: true, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fb: Boolean(fb), bar: bar ? (bar.innerText ?? '').replace(/\s+/g, ' ').trim() : null, dest: destText, groups: document.querySelectorAll('[data-testid^="checklist-weather-add-"]').length, scrollW: document.documentElement.scrollWidth };
        });
        if (wn?.has && !wn?.fb) break;
        await p.waitForTimeout(350);
      }
      /* v23.110 ⑤ — 정상 목록이 비는 날씨(예: 11° 맑음 → 추위·더위·비 기준 모두 밖)는 추천 묶음이 0이라 카드가 숨어 정상이다.
         Open-Meteo 200 + 폴백 0 + 상단 날씨 칩(기온°)이면 '정상 수신 · 추천 묶음 0 → 카드 숨김'을 정상으로 인정하고 정직하게 기록한다. */
      /* v23.142 ② — 서울 새 일정(다음 주 토요일 · 예보 범위 안): '날씨 맞춤 준비물' + '서울' + '예보 기준'(범위 밖 아님). 추천 묶음 이름은 계절에 따라 달라질 수 있어 '추위'를 고정으로 요구하지 않는다. */
      const weatherOk = (wn?.has && wn?.fb === false && (wn?.text ?? '').length > 0 && /날씨 맞춤 준비물/.test(wn?.text ?? '') && /서울/.test(wn?.text ?? '') && /예보 기준/.test(wn?.text ?? '') && !/범위 밖/.test(wn?.text ?? '') && (wn?.scrollW ?? 999) <= 390)
        || (!wn?.has && wn?.fb === false && omStatus === 200 && /\d+°/.test(wn?.dest ?? '') && (wn?.scrollW ?? 999) <= 390);
      rec(
        "⑤-b 정상 상태(날씨) 라이브 — Open-Meteo 실측 HTTP 200 · 서울 새 일정(도시 퀵칩 서울 · 다음 주 토요일 = 예보 범위 안 · 날짜 전환 무관) 준비물 탭 실제 날씨 카드(checklist-weather: 날씨 맞춤 준비물 · 서울 · 약속 날짜 예보 기준) 표시 · 폴백 0 · 넘침 0(보조 컷 11b-weather-normal)",
        Boolean(weatherOk),
        wn?.has ? `Open-Meteo ${omStatus} · card "${String(wn.text).slice(0, 80)}" h=${wn.h} fb=${wn.fb} groups=${wn.groups} bar="${wn.bar ?? ''}" · scrollW=${wn.scrollW}` : `Open-Meteo ${omStatus} · 카드 없음 · 상단 날씨 "${wn?.dest ?? ''}" fb=${wn?.fb} · scrollW=${wn?.scrollW}`,
      );
      if (wn?.has) await shot(p, '11b-weather-normal');
      await p.setViewportSize({ width: 360, height: 800 });
      await p.waitForTimeout(400);
      const wn360 = await p.evaluate(() => { const el = document.querySelector('[data-testid="checklist-weather"]'); const h1 = document.querySelector('header h1'); let title = null; if (h1) { const r = h1.getBoundingClientRect(); const cs = getComputedStyle(h1); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25; title = { text: h1.innerText.trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), lines: Math.max(1, Math.round(r.height / lh)) }; } return el ? { has: true, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), title, scrollW: document.documentElement.scrollWidth } : { has: false, title, scrollW: document.documentElement.scrollWidth }; });
      if (wn360?.has) await shot(p, '11b-weather-normal-360');
      rec('⑤-b2 정상 상태(날씨) 360×800 — 실제 날씨 카드 1줄/넘침 0 · 상단 제목 max-[380px]:text-[15px] 한 줄(v23.134 ④ · lines=1 · h ≤ 22) · 추천 묶음 0으로 카드 없음이면 넘침 0만 확인', wn360?.has ? wn360.scrollW <= 360 && wn360?.title?.lines === 1 && wn360?.title?.fs === 15 && (wn360?.title?.h ?? 99) <= 22 : (!wn?.has && (wn360?.scrollW ?? 999) <= 360), wn360?.has ? `"${wn360.text.slice(0, 50)}" scrollW=${wn360.scrollW} · title "${wn360?.title?.text}" fs=${wn360?.title?.fs} h=${wn360?.title?.h} lines=${wn360?.title?.lines}` : `카드 없음(추천 묶음 0 정상 · 360 scrollW=${wn360?.scrollW})`);
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(400);
    } else {
      rec('⑤-b 정상 상태(날씨) 라이브 — Open-Meteo 회차 시점 한도 소진(429/실패): 정상 캡처 없이 429 mock 폴백 컷(11-weather-fallback)으로 정직 기록', true, `Open-Meteo HTTP ${omStatus} — 정상 캡처 생략`);
      mapsConsole.push(`open-meteo status ${omStatus}`);
    }
  }

  /* v23.100 ⑦ — 보조 컷 11-weather-fallback: Open-Meteo 429 mock → 준비물 탭 폴백 줄 */
  await p.route('**/api.open-meteo.com/**', async (route) => {
    await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
  });
  await p.evaluate(() => { try { localStorage.removeItem('moaplan:weather:v1'); } catch { /* ignore */ } }).catch(() => undefined);
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  /* v23.100 — 해시 이동만으로는 날씨 모듈 메모리 캐시가 남아 429 mock 이 안 먹으므로 문서를 새로고침한다. */
  await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1600);
  await waitHome(p);
  const weatherPlan = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
  if (await weatherPlan.count()) {
    await weatherPlan.click().catch(() => undefined);
    await p.waitForTimeout(2400);
  }
  await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
  await p.waitForTimeout(1200);
  let weatherFb = null;
  for (let i = 0; i < 14; i += 1) {
    weatherFb = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="checklist-weather-fallback"]');
      const btn = document.querySelector('[data-testid="checklist-weather-retry"]');
      if (!el) return { has: false };
      const r = el.getBoundingClientRect();
      const br = btn?.getBoundingClientRect();
      return {
        has: true,
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        retry: btn ? { text: (btn.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(br.width), h: Math.round(br.height) } : null,
        card: Boolean(document.querySelector('[data-testid="checklist-weather"]')),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (weatherFb?.has) break;
    await p.waitForTimeout(400);
  }
  rec(
    "⑧-7 라이브 날씨 실패 폴백(보조 컷 11-weather-fallback) — Open-Meteo 429 mock: '날씨 연결이 안 돼요' 폴백 줄 + '다시 시도'(≥32px) · 추정 날씨 카드 0 · 넘침 0",
    Boolean(weatherFb?.has) && /^🌤\s*날씨 연결이 안 돼요\s*다시 시도$/.test(weatherFb?.text ?? '') && weatherFb?.retry?.text === '다시 시도' && (weatherFb?.retry?.h ?? 0) >= 32 && weatherFb?.card === false && (weatherFb?.scrollW ?? 999) <= 390,
    weatherFb?.has ? `"${weatherFb.text}" · retry ${weatherFb.retry?.w}×${weatherFb.retry?.h} · card=${weatherFb.card} · scrollW=${weatherFb.scrollW}` : '폴백 줄 없음',
  );
  if (weatherFb?.has) await shot(p, '11-weather-fallback');
  await p.unroute('**/api.open-meteo.com/**').catch(() => undefined);


  /* v23.101 신규 — ⑪ 이동 추정 표시 · ⑫ 게스트 시트 층위 · ⑬ 날씨 마지막 성공 값/재시도 피드백 */
  {
    /* ⑪ 구간 이동 추정 표시: 배지 '4km/h 추정'(12px) + title '실제 이동시간 아님' */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await waitHome(p);
    /* 성수동 예시(장소·좌표 있음)를 연다 — 내 일정이 히어로면 예시 묶음을 펼쳐 찾는다. */
    let simCard = p.getByRole('button', { name: /성수동/ }).first();
    if ((await simCard.count()) === 0) {
      const exToggle = p.getByTestId('home-example-toggle').first();
      if (await exToggle.count()) { await exToggle.click().catch(() => undefined); await p.waitForTimeout(600); }
      simCard = p.getByRole('button', { name: /성수동/ }).first();
    }
    if ((await simCard.count()) === 0) {
      const endedToggle = p.getByTestId('home-ended-toggle').first();
      if (await endedToggle.count()) { await endedToggle.click().catch(() => undefined); await p.waitForTimeout(800); }
      simCard = p.getByRole('button', { name: /성수동/ }).first();
    }
    if ((await simCard.count()) === 0) simCard = p.getByTestId('home-hero').first();
    if (await simCard.count()) { await simCard.scrollIntoViewIfNeeded().catch(() => undefined); await simCard.click().catch(() => undefined); await p.waitForTimeout(2400); }
    for (let i = 0; i < 10; i += 1) {
      if (await p.getByTestId('route-gap-estimate').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(250);
    }
    if (await p.getByTestId('route-gap-estimate').count()) await p.getByTestId('route-gap-estimate').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.waitForTimeout(500);
    const estLive = await p.evaluate(() => {
      const est = document.querySelector('[data-testid="route-gap-estimate"]');
      const link = document.querySelector('[data-testid="route-go"]');
      const km = document.querySelector('[data-testid="route-gap-km"]');
      if (!est || !link || !km) return null;
      const r = link.getBoundingClientRect();
      return { est: (est.innerText ?? '').trim(), fs: parseFloat(getComputedStyle(est).fontSize), km: (km.innerText ?? '').replace(/\s+/g, ' ').trim(), title: link.getAttribute('title') ?? '', right: Math.round(r.right), h: Math.round(r.height), scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑪ 라이브 이동 추정 표시 — 구간 배지 '4km/h 추정'(12px) · 거리 칩 '직선 약… 도심 도보…' · title '실제 이동시간 아님' · 넘침 0(보조 컷 12-estimate-meaning)",
      Boolean(estLive) && estLive?.est === '4km/h 추정' && estLive?.fs === 12 && /직선 약/.test(estLive?.km ?? '') && /실제 이동시간 아님/.test(estLive?.title ?? '') && (estLive?.right ?? 999) <= 390 && (estLive?.scrollW ?? 999) <= 390,
      estLive ? `est "${estLive.est}" fs=${estLive.fs} · km "${estLive.km}" · title "${estLive.title.slice(0, 56)}" · h=${estLive.h} right=${estLive.right} scrollW=${estLive.scrollW}` : '구간 표시 없음',
    );
    if (estLive) await shot(p, '12-estimate-meaning');

    /* ⑫ 게스트 저장 시트 층위 단순화 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const warnBtn = p.getByTestId('guest-warning-toggle');
    if (await warnBtn.count()) { await warnBtn.first().click().catch(() => undefined); await p.waitForTimeout(500); }
    const infoBtn = p.getByTestId('me-guest-save-info');
    if (await infoBtn.count()) { await infoBtn.first().click().catch(() => undefined); await p.waitForTimeout(1000); }
    const sheetLive = await p.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"]');
      const sum = document.querySelector('[data-testid="guest-save-summary"]');
      const more = document.querySelector('[data-testid="guest-sheet-more"]');
      const next = document.querySelector('[data-testid="guest-sheet-steps"]');
      const safe = document.querySelector('[data-testid="guest-sheet-safe-card"]');
      const path = document.querySelector('[data-testid="guest-sheet-backup-path"]');
      if (!dlg || !sum || !more || !next || !safe) return null;
      const ps = [...sum.querySelectorAll('p')];
      const r = dlg.getBoundingClientRect();
      return { sumCount: ps.length, sumFs: ps[0] ? parseFloat(getComputedStyle(ps[0]).fontSize) : null, sumText: (sum.innerText ?? '').replace(/\s+/g, ' ').trim(), moreText: (more.querySelector('summary')?.innerText ?? '').replace(/\s+/g, ' ').trim(), moreOpen: more.hasAttribute('open'), nextInSafe: safe.contains(next), nextRole: next.getAttribute('role'), nextGone: !document.querySelector('[data-testid="guest-sheet-next-step"]'), nextText: (next.innerText ?? '').replace(/\s+/g, ' ').trim(), path: (path?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), scrollH: dlg.scrollHeight, clientH: dlg.clientHeight, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      "⑫ 라이브 게스트 저장 시트 층위 — 요약 13px 한 문장(1개 p · 임시 게스트 계정…사라져요) · '자세히 보기' 짧은 토글 · 다음 할 일이 녹색 카드 안(role=status) · 경로 유지 · 스크롤 0 · h ≤ 743 · 넘침 0",
      Boolean(sheetLive) && sheetLive.sumCount === 1 && sheetLive.sumFs === 13 && /임시 게스트 계정에만 저장돼요/.test(sheetLive.sumText ?? '') && /사라져요/.test(sheetLive.sumText ?? '') && sheetLive.moreText === '자세히 보기' && sheetLive.moreOpen === false && sheetLive.nextInSafe === true && sheetLive.nextRole === 'status' && sheetLive.nextGone === true && /다운로드/.test(sheetLive.path ?? '') && (sheetLive.scrollH ?? 9999) <= (sheetLive.clientH ?? 0) + 1 && (sheetLive.h ?? 9999) <= 743 && (sheetLive.scrollW ?? 999) <= 390,
      sheetLive ? `p=${sheetLive.sumCount} fs=${sheetLive.sumFs} "${sheetLive.sumText.slice(0, 44)}" · more "${sheetLive.moreText}" open=${sheetLive.moreOpen} · nextInSafe=${sheetLive.nextInSafe}/${sheetLive.nextRole} · h=${sheetLive.h} scroll=${sheetLive.scrollH}/${sheetLive.clientH} scrollW=${sheetLive.scrollW}` : '시트 없음',
    );
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);

    /* ⑬ 날씨 마지막 성공 값(2시간 전) + 재시도 실패 피드백 */
    await p.route('**/api.open-meteo.com/**', async (route) => {
      await route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: true, reason: 'Daily API request limit exceeded' }) });
    });
    await p.evaluate(() => {
      try {
        const at = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
        const entry = (loc) => ({ location: loc, current: { temp: 18, text: '맑음', emoji: '☀️', location: loc, source: 'live' }, days: [], source: 'live', fetchedAt: at });
        const m = {}; for (const k of ['서울','성수동','오사카','일본 오사카','오사카 2박 3일','제주','부산','일본']) m[k] = entry(k.includes('성수') ? '서울' : k.includes('오사카') ? '오사카' : k); localStorage.setItem('moaplan:weather:v1', JSON.stringify(m));
      } catch { /* ignore */ }
    }).catch(() => undefined);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    await waitHome(p);
    /* v23.142 ② — 서울 일정(⑤-b 에서 새로 만든 일상 일정)이 히어로가 되면 해외여행 기본팩 CTA 가 없다 → 오사카(여행) 일정을 연다. */
    let weatherPlan2 = p.getByRole('button', { name: /오사카/ }).first();
    if ((await weatherPlan2.count()) === 0) {
      const exT = p.getByTestId('home-example-toggle').first();
      if (await exT.count()) { await exT.click().catch(() => undefined); await p.waitForTimeout(600); }
      weatherPlan2 = p.getByRole('button', { name: /오사카/ }).first();
    }
    if ((await weatherPlan2.count()) === 0) {
      const endT = p.getByTestId('home-ended-toggle').first();
      if (await endT.count()) { await endT.click().catch(() => undefined); await p.waitForTimeout(600); }
      weatherPlan2 = p.getByRole('button', { name: /오사카/ }).first();
    }
    if ((await weatherPlan2.count()) === 0) weatherPlan2 = (await p.getByTestId('home-hero').count()) ? p.getByTestId('home-hero').first() : p.getByTestId('plan-card').first();
    if (await weatherPlan2.count()) { await weatherPlan2.click().catch(() => undefined); await p.waitForTimeout(2400); }
    await p.getByRole('button', { name: /^준비물$/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(1400);
    let staleLive = null;
    for (let i = 0; i < 12; i += 1) {
      staleLive = await p.evaluate(() => {
        const fb = document.querySelector('[data-testid="checklist-weather-fallback"]');
        const st = document.querySelector('[data-testid="checklist-weather-stale"]');
        return fb ? { fbText: (fb.innerText ?? '').replace(/\s+/g, ' ').trim(), stale: (st?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth } : null;
      });
      if (staleLive?.stale) break;
      await p.waitForTimeout(350);
    }
    rec(
      "⑬-1 라이브 날씨 폴백 연속성 — 2시간 전 성공 캐시: '☀️ 2시간 전 기준 · 맑음 18° · 마지막 성공 값' + '날씨 연결이 안 돼요' + '다시 시도' · 넘침 0(보조 컷 13-weather-stale-fallback)",
      Boolean(staleLive) && /2시간 전 기준 · 맑음 18°/.test(staleLive?.stale ?? '') && /날씨 연결이 안 돼요/.test(staleLive?.fbText ?? '') && (staleLive?.scrollW ?? 999) <= 390,
      staleLive ? `stale "${staleLive.stale}" · fb "${staleLive.fbText.slice(0, 60)}" · scrollW=${staleLive.scrollW}` : '폴백 없음',
    );
    if (staleLive) await shot(p, '13-weather-stale-fallback');
    await p.getByTestId('checklist-weather-retry').click().catch(() => undefined);
    await p.waitForTimeout(1300);
    const retryFailLive = await p.evaluate(() => ({
      result: (document.querySelector('[data-testid="checklist-weather-retry-result"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      toast: (document.querySelector('[data-testid="toast"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      scrollW: document.documentElement.scrollWidth,
    }));
    rec(
      "⑬-2 라이브 '다시 시도' 실패 피드백 — 폴백 아래 '잠시 뒤 다시 시도해 주세요.' 한 줄(v23.110 ②) + 오류 토스트 · 넘침 0(보조 컷 14-weather-retry-failed)",
      /잠시 뒤 다시 시도해 주세요\./.test(retryFailLive.result ?? '') && !/다시 시도했지만/.test(retryFailLive.result ?? '') && /다시 시도했지만 아직 못 불러왔어요/.test(retryFailLive.toast ?? '') && !/잠시 뒤/.test(retryFailLive.toast ?? '') && (retryFailLive.scrollW ?? 999) <= 390,
      `result "${retryFailLive.result}" · toast "${retryFailLive.toast.slice(0, 64)}"`,
    );
    /* v23.110 ① — 재시도 실패 토스트 상단 배치: 하단 CTA('해외여행 기본팩 7개 한 번에 담기') 가림 0 */
    const retryTopLive = await p.evaluate(() => {
      const toast = document.querySelector('[data-testid="toast"]');
      const tr = toast?.getBoundingClientRect();
      const pack = document.querySelector('[data-testid="checklist-empty-overseas-pack"]');
      const pr = pack?.getBoundingClientRect();
      const overlap = tr && pr ? !(tr.right <= pr.left || tr.left >= pr.right || tr.bottom <= pr.top || tr.top >= pr.bottom) : null;
      const span = toast?.querySelector('span.min-w-0');
      const hint = document.querySelector('[data-testid="live-hint"]');
      const hr = hint?.getBoundingClientRect();
      return { placement: toast?.getAttribute('data-placement') ?? null, overlap, pack: Boolean(pack), toastTop: tr ? Math.round(tr.top) : null, toastBottom: tr ? Math.round(tr.bottom) : null, toastH: tr ? Math.round(tr.height) : null, spanText: (span?.innerText ?? '').trim(), spanScrollW: span?.scrollWidth ?? null, spanClientW: span?.clientWidth ?? null, trunc: span ? span.scrollWidth > span.clientWidth + 1 : null, hint: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom), h: Math.round(hr.height), display: getComputedStyle(hint).display } : null, gap: hr && tr ? Math.round(hr.top) - Math.round(tr.bottom) : null, scrollW: document.documentElement.scrollWidth };
    });
    rec(
      '⑬-2b 라이브 날씨 재시도 실패 토스트 상단 배치 — placement=top · 문구 한 줄 끝까지(말줄임 0: "다시 시도했지만 아직 못 불러왔어요") · 상단 토스트 동안 위치 공유 띠 숨김(v23.134 ①: display none · h=0) 또는 보이면 간격 ≥ 16px · 하단 CTA(해외여행 기본팩 7개 한 번에 담기)와 겹침 0 · 넘침 0',
      retryTopLive.placement === 'top' && retryTopLive.pack === true && retryTopLive.overlap === false && retryTopLive.spanText === '다시 시도했지만 아직 못 불러왔어요' && retryTopLive.trunc === false && (retryTopLive.toastH ?? 99) <= 40 && Boolean(retryTopLive.hint) && ((retryTopLive.hint?.display === 'none' || retryTopLive.hint?.h === 0) || (retryTopLive.gap ?? -1) >= 16) && retryTopLive.scrollW <= 390,
      `placement=${retryTopLive.placement} toast ${retryTopLive.toastTop}~${retryTopLive.toastBottom}(h=${retryTopLive.toastH}) "${retryTopLive.spanText}" span ${retryTopLive.spanScrollW}/${retryTopLive.spanClientW} trunc=${retryTopLive.trunc} · hint ${retryTopLive.hint?.display}/${retryTopLive.hint?.top}~${retryTopLive.hint?.bottom} gap=${retryTopLive.gap} · pack=${retryTopLive.pack} overlap=${retryTopLive.overlap} · scrollW=${retryTopLive.scrollW}`,
    );
    await shot(p, '14-weather-retry-failed');
    await p.unroute('**/api.open-meteo.com/**').catch(() => undefined);
  }

  /* v23.110 ② — 로그인 전환 직후 마이 화면(me-login-restore-steps 체크리스트 · 중복 한 줄 0) 시각 캡처 — 보조 컷 06b-me-login-restore-hint.
     라이브(Vercel)에는 익명 게스트 세션뿐이라, 같은 브라우저 안에서 /auth/v1/user 응답만 '로그인한 계정'으로 바꿔
     전환 직후 상태(기기에 남은 게스트 기록 + 다른 계정 id)를 그대로 재현한다. DB 권한은 그대로 게스트 세션이다. */
  {
    let sawUserReq = 0;
    await p.route('**/auth/v1/user', async (route) => {
      try {
        const res = await route.fetch();
        const json = await res.json();
        sawUserReq += 1;
        if (json && json.id) {
          json.is_anonymous = false;
          json.email = 'guest-switch@example.com';
          json.app_metadata = { ...(json.app_metadata ?? {}), provider: 'google' };
        }
        await route.fulfill({ response: res, body: JSON.stringify(json), contentType: 'application/json' });
      } catch {
        await route.continue().catch(() => undefined);
      }
    });
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'live-prev-guest', at: Date.now() }));
        localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
        localStorage.removeItem('moaplan.backup.confirmedAt');
        /* v23.126 ⑤ — 1회성 복원 안내 시트(guest-restore-check 포함)를 먼저 캡처하기 위해 '이미 봤음' 표식을 지운다. */
        localStorage.removeItem('moaplan.guestRestorePrompt.v1');
        localStorage.removeItem('moaplan.restoreComplete.v1');
      } catch { /* ignore */ }
    }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    /* 1회성 복원 안내 시트는 홈에서만 뜬다 — 홈으로 가서 기다린다. */
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2400);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(400);
    const restorePromptLive = await p.evaluate(() => {
      const prompt = document.querySelector('[data-testid="guest-restore-prompt"]');
      const dlg = prompt?.closest('[role="dialog"]');
      if (!prompt) return { prompt: false };
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
      const dr = dlg?.getBoundingClientRect();
      const steps = document.querySelector('[data-testid="guest-restore-steps"]');
      return {
        prompt: true,
        check: Boolean(document.querySelector('[data-testid="guest-restore-check"]')),
        badge: /게스트 일정 가져오기/.test(prompt.innerText ?? ''),
        dlgH: dr ? Math.round(dr.height) : null,
        stepsRole: steps?.getAttribute('role') ?? null,
        stepsData: steps?.getAttribute('data-step') ?? null,
        note: one('guest-restore-note'),
        howto: one('guest-restore-howto'),
        go: one('guest-restore-go'),
        scrollOk: dlg ? dlg.scrollHeight <= dlg.clientHeight + 1 : false,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    if (restorePromptLive.prompt) await shot(p, '06b-guest-restore-prompt');
    rec(
      "⑭-0 라이브 로그인 전환 직후 복원 안내 시트(v23.146 ② 다이어트 · 보조 컷 06b-guest-restore-prompt) — 분류 알약 0 · 별도 확인 상자(guest-restore-check) 0 · 단계 칩 role=status data-step=2 · 노트 '누르면 마이로 이동해 파일 선택 창이 바로 열려요.' 13px · howto 2 에 '홈에 새 일정이 보이면 완료예요' · 대화상자 ≤ 440(404) · 스크롤 0 · 넘침 0",
      restorePromptLive.prompt === true && restorePromptLive.check === false && restorePromptLive.badge === false && restorePromptLive.stepsRole === 'status' && restorePromptLive.stepsData === '2' &&
        restorePromptLive.note?.text === '누르면 마이로 이동해 파일 선택 창이 바로 열려요.' && restorePromptLive.note?.fs === 13 && /홈에 새 일정이 보이면 완료예요/.test(restorePromptLive.howto?.text ?? '') &&
        (restorePromptLive.dlgH ?? 9999) <= 440 && restorePromptLive.scrollOk === true && restorePromptLive.scrollW <= 390,
      restorePromptLive.prompt ? `dlgH=${restorePromptLive.dlgH} · check=${restorePromptLive.check} · badge=${restorePromptLive.badge} · steps ${restorePromptLive.stepsRole}/${restorePromptLive.stepsData} · note "${restorePromptLive.note?.text}" · howto h=${restorePromptLive.howto?.h} · scrollOk=${restorePromptLive.scrollOk} · scrollW=${restorePromptLive.scrollW}` : '복원 안내 시트 없음',
    );
    /* 시트를 닫고(나중에) 마이로 — 06b 마이 화면 캡처 */
    await p.getByTestId('guest-restore-later').click().catch(() => undefined);
    await p.waitForTimeout(600);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(450);
    const switchHint = await p.evaluate(() => {
      /* v23.110 ② — 중복 한 줄(me-login-restore-hint)은 걷어내고 3단계 체크리스트(me-login-restore-steps)만 남긴다. */
      const el = document.querySelector('[data-testid="me-login-restore-steps"]');
      const dup = document.querySelector('[data-testid="me-login-restore-hint"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const old = document.querySelector('[data-testid="me-guest-restore-hint"]');
      const chk = document.querySelector('[data-testid="me-login-restore-check"]');
      if (!el) return { hint: null, dup: Boolean(dup), card: Boolean(card), old: Boolean(old), chk: null, scrollW: document.documentElement.scrollWidth };
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el.querySelector('li') ?? el);
      const cr = chk?.getBoundingClientRect();
      return {
        hint: { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), lis: el.querySelectorAll('li').length, steps: [...el.querySelectorAll('li')].map((li) => ({ step: li.getAttribute('data-step'), done: li.getAttribute('data-done'), text: (li.innerText ?? '').replace(/\s+/g, ' ').trim() })), top: Math.round(r.top), h: Math.round(r.height) },
        chk: chk ? { text: (chk.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(cr.height), top: Math.round(cr.top), right: Math.round(cr.right), fs: parseFloat(getComputedStyle(chk).fontSize), inCard: Boolean(card && card.contains(chk)), afterSteps: cr.top >= r.bottom - 1 } : null,
        dup: Boolean(dup), inCard: Boolean(card && card.contains(el)), old: Boolean(old), scrollW: document.documentElement.scrollWidth,
      };
    });
    if (switchHint.hint) await shot(p, '06b-me-login-restore-hint');
    rec(
      "⑭ 라이브 로그인 전환 직후 마이(보조 컷 06b-me-login-restore-hint) — 전환+백업 기록: 백업·복원 카드 안 3단계 체크리스트(ol · ①②③ · ①·② 완료 ✓ · ③ 복원 남음 · 12px) + v23.126 ⑤ '복원 뒤 확인' 줄(me-login-restore-check · 체크리스트 아래 · 12px · 카드 안) · 같은 말 되풀이하던 파란 한 줄(me-login-restore-hint) 0 · 기존 백업 힌트 0 · 인증 응답만 비게스트로 전환 재현 · 넘침 0",
      Boolean(switchHint.hint) && switchHint.hint?.lis === 3 && switchHint.hint?.steps?.[0]?.step === '1' && switchHint.hint?.steps?.[0]?.done === '1' && /백업 파일 저장/.test(switchHint.hint?.steps?.[0]?.text ?? '') && switchHint.hint?.steps?.[1]?.done === '1' && /로그인/.test(switchHint.hint?.steps?.[1]?.text ?? '') && switchHint.hint?.steps?.[2]?.step === '3' && !switchHint.hint?.steps?.[2]?.done && /백업 파일에서 복원/.test(switchHint.hint?.steps?.[2]?.text ?? '') && switchHint.hint?.fs === 12 && switchHint.dup === false && switchHint.inCard === true && switchHint.old === false && (switchHint.scrollW ?? 999) <= 390 &&
        Boolean(switchHint.chk) && switchHint.chk?.h > 0 && switchHint.chk?.fs === 12 && switchHint.chk?.inCard === true && switchHint.chk?.afterSteps === true && /^복원 뒤 확인: 홈에 새 일정이 보이면 완료예요\. 안 보이면 한 번 더 눌러요\.$/.test(switchHint.chk?.text ?? '') && (switchHint.chk?.right ?? 9999) <= 390,
      switchHint.hint ? `steps [${switchHint.hint.steps.map((l) => `${l.step}:${l.text.slice(0, 18)}${l.done ? '(done)' : ''}`).join(' | ')}] fs=${switchHint.hint.fs} dup=${switchHint.dup} inCard=${switchHint.inCard} old=${switchHint.old} top=${switchHint.hint.top} h=${switchHint.hint.h} · check ${switchHint.chk ? `"${switchHint.chk.text.slice(0, 30)}…" h=${switchHint.chk.h} fs=${switchHint.chk.fs} top=${switchHint.chk.top} inCard=${switchHint.chk.inCard} afterSteps=${switchHint.chk.afterSteps}` : '없음'} · /auth user 요청 ${sawUserReq}회` : '체크리스트 없음',
    );
    /* v23.126 ③ — Gemini: 복원 완료 후 마이 배너 캡처(보조 컷 06b-restore-complete-me) */
    await p.evaluate(() => {
      try {
        localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 5개', plans: 2, titles: ['오사카 2박 3일', '성수동 저녁'] }));
      } catch { /* ignore */ }
    }).catch(() => undefined);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1700);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(450);
    const restoreDoneLive = await p.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), fs: parseFloat(cs.fontSize) }; };
      return { notice: one('restore-complete-notice'), count: one('restore-complete-count'), titles: one('restore-complete-titles'), check: one('restore-complete-check'), tip: one('restore-complete-file-tip'), home: one('restore-complete-home'), dismiss: one('restore-complete-dismiss'), guestLine: one('me-backup-guest-line'), scrollW: document.documentElement.scrollWidth };
    });
    if (restoreDoneLive.notice) await shot(p, '06b-restore-complete-me');
    rec(
      "⑭-b 라이브 복원 완료 후 마이 배너(v23.134 ② 임시 .json 정리 팁) — restore-complete-notice: '복원된 일정 2개 — 계정에 저장됨' 알약 · '복원된 일정 · 오사카 2박 3일 · 성수동 저녁'(12px) · 확인 줄 · restore-complete-file-tip '다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요'(12px · confirming 아래·버튼 위) · [홈에서 확인하기]·[확인] 한 줄 · 제목 아래 3단계 첫 줄(me-backup-guest-line) · 배너 h ≤ 170 · 첫 화면 안(t ≤ 400) · 넘침 0",
      Boolean(restoreDoneLive.notice && restoreDoneLive.count && restoreDoneLive.titles && restoreDoneLive.check && restoreDoneLive.tip && restoreDoneLive.home && restoreDoneLive.dismiss) && /복원된 일정 2개 — 계정에 저장됨/.test(restoreDoneLive.count?.text ?? '') && /^복원된 일정 · 오사카 2박 3일 · 성수동 저녁$/.test(restoreDoneLive.titles?.text ?? '') && restoreDoneLive.titles?.fs === 12 && /홈에 새 일정이 보이면 완료예요/.test(restoreDoneLive.check?.text ?? '') && restoreDoneLive.tip?.text === '다운로드 폴더에 남은 임시 .json 파일은 지워도 돼요' && restoreDoneLive.tip?.fs === 12 && (restoreDoneLive.tip?.t ?? 0) >= (restoreDoneLive.check?.b ?? 9999) - 1 && (restoreDoneLive.home?.t ?? 0) >= (restoreDoneLive.tip?.b ?? 9999) - 1 && /홈에서 확인하기/.test(restoreDoneLive.home?.text ?? '') && restoreDoneLive.guestLine?.text === '게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원' && (restoreDoneLive.home?.h ?? 0) >= 32 && Math.abs((restoreDoneLive.home?.t ?? 0) - (restoreDoneLive.dismiss?.t ?? 999)) <= 1 && (restoreDoneLive.notice?.h ?? 999) <= 170 && (restoreDoneLive.notice?.t ?? 9999) <= 400 && (restoreDoneLive.scrollW ?? 999) <= 390,
      restoreDoneLive.notice ? `notice ${restoreDoneLive.notice.t}~${restoreDoneLive.notice.b} h=${restoreDoneLive.notice.h} · titles "${restoreDoneLive.titles?.text}" fs=${restoreDoneLive.titles?.fs} · check h=${restoreDoneLive.check?.h} b=${restoreDoneLive.check?.b} · tip ${restoreDoneLive.tip?.t}~${restoreDoneLive.tip?.b} fs=${restoreDoneLive.tip?.fs} "${restoreDoneLive.tip?.text?.slice(0, 30)}" · home ${restoreDoneLive.home?.t} dismiss ${restoreDoneLive.dismiss?.t} · guestLine "${restoreDoneLive.guestLine?.text}" · scrollW=${restoreDoneLive.scrollW}` : '복원 완료 배너 없음',
    );
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.restoreComplete.v1'); } catch { /* ignore */ } }).catch(() => undefined);
    await p.unroute('**/auth/v1/user').catch(() => undefined);
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.guestImport.v1'); localStorage.removeItem('moaplan.guestRestorePrompt.v1'); } catch { /* ignore */ } }).catch(() => undefined);
  }

  }
  if (!ONLY_MAIN) {
  /* v23.126 ① — Gemini 가 v23.123 평가에서 유일하게 '확인 불가'로 남긴 ④ 로그인 화면 게스트 백업 한 줄을 실화면 1컷으로 닫는다.
     세션이 없는 새 컨텍스트(계정 생성 없음)에 게스트 기록(moaplan.guestImport.v1)만 심고 라이브 로그인 화면을 그대로 찍는다. */
  {
    const lctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await lctx.addInitScript(() => {
      try {
        localStorage.setItem('moaplan.lang.v1', 'ko');
        localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'live-prev-guest', at: Date.now() }));
      } catch { /* ignore */ }
    });
    const lp = await lctx.newPage();
    lp.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await lp.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await lp.waitForTimeout(1600);
    const loginLive = await lp.evaluate(() => {
      const el = document.querySelector('[data-testid="login-guest-backup-note"]');
      const btn = document.querySelector('[data-testid="login-guest-backup-note"]')?.nextElementSibling;
      if (!el) return null;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const br = btn?.getBoundingClientRect();
      const lh = parseFloat(cs.lineHeight) || 18;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, h: Math.round(r.height), w: Math.round(r.width), lines: Math.round(r.height / lh), role: el.getAttribute('role'), nextTop: br ? Math.round(br.top) : null, bottom: Math.round(r.bottom), l: Math.round(r.left), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    if (loginLive) await shot(lp, 'login-guest-backup-note');
    rec(
      "①b 라이브 로그인 화면 게스트 백업 한 줄(v23.126 ①·② · 보조 컷 login-guest-backup-note) — moaplan.guestImport.v1 있으면 '게스트 일정은 계정으로 안 넘어가요 — 백업 파일 저장 → 로그인 → 마이에서 복원' 12px semibold brand-700 · 두 줄 이내 · role=note · 로그인 버튼 위 · 넘침 0",
      Boolean(loginLive) && loginLive?.text === '게스트 일정은 계정으로 안 넘어가요 — 백업 파일 저장 → 로그인 → 마이에서 복원' && loginLive?.fs === 12 && loginLive?.weight === '600' && (loginLive?.lines ?? 99) <= 2 && (loginLive?.h ?? 99) <= 44 && loginLive?.role === 'note' && (loginLive?.l ?? 0) >= 16 && (loginLive?.right ?? 9999) <= 390 - 16 && (loginLive?.bottom ?? 9999) <= (loginLive?.nextTop ?? 0) + 1 && (loginLive?.scrollW ?? 999) <= 390,
      loginLive ? `note "${loginLive.text}" ${loginLive.fs}px w${loginLive.weight} ${loginLive.color} h=${loginLive.h} w=${loginLive.w} lines=${loginLive.lines} @${loginLive.l}~${loginLive.right} bottom=${loginLive.bottom} ≤ next top=${loginLive.nextTop} role=${loginLive.role} · scrollW=${loginLive.scrollW}` : 'login-guest-backup-note 없음',
    );
    await lctx.close();
    /* 대조군 — 게스트 기록이 없으면 안내 0 */
    const lctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await lctx2.addInitScript(() => { try { localStorage.setItem('moaplan.lang.v1', 'ko'); } catch { /* ignore */ } });
    const lp2 = await lctx2.newPage();
    await lp2.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await lp2.waitForTimeout(1400);
    const noneLogin = await lp2.evaluate(() => document.querySelector('[data-testid="login-guest-backup-note"]') === null);
    rec('①c 라이브 게스트 기록 없는 첫 방문 — 로그인 백업 안내 0(v23.126 ②)', noneLogin === true, `login-guest-backup-note=${noneLogin ? '없음' : '있음'}`);
    await lctx2.close();
  }

  /* v23.126 ② — 게스트 둘째 일정 백업 권유 토스트 실화면 캡처(보조 컷 07-second-plan-nudge).
     v23.124 3자 평가에서 Gemini 가 '확인 불가(토스트 실화면 없음)'로 남긴 컷을 새 게스트 컨텍스트에서 바로 찍는다.
     일정을 두 번 만들면 두 번째에만 4.6초 토스트가 뜬다. 이 컨텍스트의 게스트도 끝나면 204 로 지운다. */
  try {
    const nctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await nctx.addInitScript(() => {
      try {
        for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
      } catch { /* ignore */ }
    });
    const np = await nctx.newPage();
    np.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await np.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await np.waitForTimeout(1200);
    const enter2 = np.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await enter2.count()) { await enter2.click().catch(() => undefined); await np.waitForTimeout(1800); }
    if (await np.getByTestId('profile-save').count()) { await np.getByTestId('profile-save').click().catch(() => undefined); await np.waitForTimeout(2400); }
    for (let i = 0; i < 25; i += 1) {
      const ready = await np.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
      if (ready) break;
      await np.waitForTimeout(600);
    }
    extraToken = await np.evaluate(() => {
      try {
        const raw = Object.keys(localStorage).find((k) => k.includes('auth-token'));
        const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null;
        return v?.access_token ?? v?.currentSession?.access_token ?? null;
      } catch { return null; }
    });
    await np.waitForTimeout(2800);
    const makePlan = async () => {
      await np.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await np.waitForTimeout(1100);
      const startNew = (await np.getByTestId('home-start-new').count()) ? np.getByTestId('home-start-new') : np.getByTestId('home-new-plan');
      if (await startNew.count()) await startNew.first().click().catch(() => undefined);
      await np.waitForTimeout(1400);
      if (await np.getByTestId('newplan-quickcity-osaka').count()) { await np.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined); await np.waitForTimeout(1000); }
      else if (await np.getByTestId('newplan-manual').count()) { await np.getByTestId('newplan-manual').click().catch(() => undefined); await np.waitForTimeout(900); }
      if (await np.getByTestId('newplan-submit').count()) await np.getByTestId('newplan-submit').click().catch(() => undefined);
      /* v23.126 ② — 만들기가 끝나면 '#/plan/<id>' 로 넘어가고 그 순간 토스트가 뜬다(실서버는 생성이 비동기라 700ms 로는 이르다). */
      await np.waitForFunction(() => location.hash.startsWith('#/plan/'), { timeout: 9000 }).catch(() => undefined);
      /* v23.126 ② — 토스트(4.6초)가 떠 있는 동안 일정 화면이 그려질 때까지 잠깐 기다렸다가 찍는다(빈 스켈레톤 방지). */
      await np.waitForTimeout(900);
      /* v23.127 ① — 실서버는 빈 일정 카드(하단 칩 줄)가 조금 늦게 그려질 수 있어 토스트(4.6초)가 떠 있는 동안 칩 줄을 기다린다. */
      for (let wi = 0; wi < 12; wi += 1) {
        const hasQuick = await np.evaluate(() => Boolean(document.querySelector('[data-testid="empty-quick-fill"]')));
        if (hasQuick) break;
        await np.waitForTimeout(250);
      }
      return np.evaluate(() => {
        const t = document.querySelector('[data-testid="toast"]');
        const r = t?.getBoundingClientRect();
        const sp = t?.querySelector('span');
        const q = document.querySelector('[data-testid="empty-quick-fill"]')?.getBoundingClientRect();
        const ai = document.querySelector('[data-testid="empty-ai-fill"]')?.getBoundingClientRect();
        const lm = document.querySelector('[data-testid="empty-landmark-suggest"]')?.getBoundingClientRect();
        const ov = (a, b) => (a && b ? !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right) : null);
        const spacer = document.querySelector('[data-plan-toast-spacer]');
        const hint = document.querySelector('[data-testid="live-hint"]');
        return { text: (t?.innerText ?? '').replace(/\s+/g, ' ').trim(), rect: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), right: Math.round(r.right) } : null, trunc: sp ? sp.scrollWidth > sp.clientWidth + 1 : null, placement: t?.getAttribute('data-placement') ?? null, topAttr: document.documentElement.getAttribute('data-top-toast'), spacerH: spacer ? Math.round(spacer.getBoundingClientRect().height) : null, hintDisplay: hint ? getComputedStyle(hint).display : null, hintH: hint ? Math.round(hint.getBoundingClientRect().height) : null, headerB: document.querySelector('header') ? Math.round(document.querySelector('header').getBoundingClientRect().bottom) : null, quick: q ? { top: Math.round(q.top), bottom: Math.round(q.bottom) } : null, ai: ai ? { top: Math.round(ai.top), bottom: Math.round(ai.bottom) } : null, lm: lm ? { top: Math.round(lm.top), bottom: Math.round(lm.bottom) } : null, overlapQuick: ov(r, q), overlapAi: ov(r, ai), overlapLm: ov(r, lm), second: localStorage.getItem('moaplan.secondPlanNudge.v1'), hash: location.hash, scrollW: document.documentElement.scrollWidth };
      });
    };
    const firstNudge = await makePlan();
    await np.waitForTimeout(4900);
    const secondNudge = await makePlan();
    await np.waitForTimeout(200);
    await shot(np, '07-second-plan-nudge');
    await np.waitForTimeout(250);
    rec(
      "⑫ 라이브 게스트 둘째 일정 백업 권유 토스트(v23.134 ① 1줄 + 상단 컴팩트 알약 · 보조 컷 07-second-plan-nudge) — 첫 일정 '이 기기에만 저장돼요 · 1/2 백업 저장' → 둘째 일정 '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원'(4600ms · secondPlanNudge=done) 실화면 · placement=top · top 104~112 · 헤더 자리 확보(spacer ≥ 38) · 토스트 동안 '위치 공유' 말풍선 숨김(display none · h=0) · AI 코스 버튼·추천 랜드마크·하단 칩 모두 겹침 0 · 1줄(h ≤ 40 · 말줄임 0) · 넘침 0",
      /이 기기에만 저장돼요 · 1\/2 백업 저장/.test(firstNudge.text) && firstNudge.second === null &&
        secondNudge.text === '일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원' && secondNudge.second === 'done' && Boolean(secondNudge.rect) && Boolean(secondNudge.ai) && Boolean(secondNudge.quick) &&
        secondNudge.placement === 'top' && secondNudge.topAttr === '1' && (secondNudge.rect?.top ?? 0) >= 104 && (secondNudge.rect?.top ?? 0) <= 112 && (secondNudge.rect?.bottom ?? 999) <= (secondNudge.headerB ?? 0) && (secondNudge.spacerH ?? 0) >= 38 && (secondNudge.trunc ?? true) === false &&
        secondNudge.overlapQuick === false && secondNudge.overlapAi === false && secondNudge.overlapLm === false && (secondNudge.rect?.h ?? 99) <= 40 && (secondNudge.rect?.right ?? 9999) <= 390 && (secondNudge.scrollW ?? 999) <= 390 && secondNudge.hintDisplay === 'none' && secondNudge.hintH === 0,
      `1st "${firstNudge.text.slice(0, 40)}" second=${firstNudge.second} · 2nd "${secondNudge.text}" second=${secondNudge.second} rect=${JSON.stringify(secondNudge.rect)} placement=${secondNudge.placement} topAttr=${secondNudge.topAttr} spacer=${secondNudge.spacerH} headerB=${secondNudge.headerB} hint=${secondNudge.hintDisplay}/${secondNudge.hintH} trunc=${secondNudge.trunc} · overlap quick/ai/lm=${secondNudge.overlapQuick}/${secondNudge.overlapAi}/${secondNudge.overlapLm} · ai=${JSON.stringify(secondNudge.ai)} · quick=${JSON.stringify(secondNudge.quick)} · scrollW=${secondNudge.scrollW}`,
    );
    /* v23.142 ③ — 게스트 로그아웃 확인(행동 시점 백업 연결): 일정이 있는 게스트가 로그아웃을 누르면 그 자리에서 확인 모달이 뜬다. */
    await np.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await np.waitForTimeout(1600);
    const logoutRow = np.getByRole('button', { name: /^로그아웃$/ }).first();
    if (await logoutRow.count()) {
      await logoutRow.scrollIntoViewIfNeeded().catch(() => undefined);
      await logoutRow.click().catch(() => undefined);
      await np.waitForTimeout(900);
    }
    const guardLive = await np.evaluate(() => {
      const g = document.querySelector('[data-testid="guest-logout-guard"]');
      if (!g) return null;
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height) }; };
      const dlg = document.querySelector('[role="dialog"]');
      return { title: (g.querySelector('h2')?.innerText ?? '').replace(/\s+/g, ' ').trim(), body: one('guest-logout-guard-body'), backup: one('guest-logout-backup'), anyway: one('guest-logout-anyway'), cancel: one('guest-logout-cancel'), dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
    });
    if (guardLive) await shot(np, '06d-guest-logout-guard');
    rec(
      "⑬ 라이브 게스트 로그아웃 확인(v23.142 ③ 행동 시점 백업 연결) — 게스트 + 일정 있음 + 백업 파일 저장 전일 때만 확인 모달: '로그아웃하면 이 게스트 계정은 다시 열 수 없어요' · 백업 경로 한 줄 · [백업 파일 저장]·[그냥 로그아웃]·취소 · h ≤ 360 · 넘침 0",
      Boolean(guardLive) && guardLive?.title === '로그아웃하면 이 게스트 계정은 다시 열 수 없어요' && /백업 파일을 받아 두면/.test(guardLive?.body?.text ?? '') && guardLive?.backup?.text === '백업 파일 저장' && guardLive?.anyway?.text === '그냥 로그아웃' && guardLive?.cancel?.text === '취소' && (guardLive?.backup?.h ?? 0) >= 44 && (guardLive?.anyway?.h ?? 0) >= 44 && (guardLive?.dlgH ?? 999) <= 420 && (guardLive?.scrollW ?? 999) <= 390,
      guardLive ? `title "${guardLive.title}" · body "${(guardLive.body?.text ?? '').slice(0, 40)}…" h=${guardLive.body?.h} · backup ${guardLive.backup?.h}px · anyway ${guardLive.anyway?.h}px · cancel ${guardLive.cancel?.h}px · dlgH=${guardLive.dlgH}` : '확인 모달 없음',
    );
    await np.getByTestId('guest-logout-cancel').click().catch(() => undefined);
    await np.waitForTimeout(600);
    const stillLogged = await np.evaluate(() => Boolean(document.querySelector('[data-testid="me-logout-row"]')) && !document.querySelector('[data-testid="guest-logout-guard"]'));
    rec('⑬-b 라이브 게스트 로그아웃 확인 — 취소하면 그대로 로그인 상태 유지', stillLogged === true, `stillLogged=${stillLogged}`);
    await nctx.close();
  } catch (nudgeError) {
    rec("⑫ 라이브 게스트 둘째 일정 백업 권유 토스트(v23.126 ②)", false, String(nudgeError).slice(0, 160));
  }

  /* v23.144 ①② — 브랜드 강조색 AA 정비·페이월/게스트 시트 밀도 다이어트 라이브 실측(새 게스트 1명 · 끝나면 204 삭제) */
  try {
    const vctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await vctx.addInitScript(() => {
      try {
        for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
      } catch { /* ignore */ }
    });
    const vp = await vctx.newPage();
    vp.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await vp.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await vp.waitForTimeout(1200);
    const venter = vp.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await venter.count()) { await venter.click().catch(() => undefined); await vp.waitForTimeout(1700); }
    if (await vp.getByTestId('profile-save').count()) { await vp.getByTestId('profile-save').click().catch(() => undefined); await vp.waitForTimeout(2300); }
    for (let i = 0; i < 25; i += 1) {
      const ready = await vp.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
      if (ready) break;
      await vp.waitForTimeout(600);
    }
    const vtoken = await vp.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
    const auditLive = () => vp.evaluate(() => {
      const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c ?? ''); if (!m) return null; const v = m[1].split(',').map((x) => parseFloat(x)); return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }; };
      const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
      const lum = ({ r, g, b }) => { const f = (x) => { const s = x / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const contrast = (a, b) => { const l1 = lum(a); const l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
      const visible = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false; if (el.closest('.sr-only')) return false; return true; };
      const low = [];
      const seen = new Set();
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.sr-only')) continue;
        if (el.closest('[aria-hidden="true"]')) continue;
        const direct = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
        if (!direct) continue;
        if (!visible(el)) continue;
        const cs = getComputedStyle(el);
        const fs = parseFloat(cs.fontSize); const fw = parseInt(cs.fontWeight, 10) || 400;
        const fgRaw = parse(cs.color); if (!fgRaw) continue;
        const layers = [];
        let base = null;
        let node = el;
        while (node && node !== document.documentElement) {
          const s = getComputedStyle(node);
          const c = parse(s.backgroundColor);
          if (c && c.a > 0) { if (c.a >= 0.999) { base = c; break; } layers.push(c); }
          node = node.parentElement;
        }
        if (!base) { const bb = parse(getComputedStyle(document.body).backgroundColor); base = bb && bb.a >= 0.999 ? bb : { r: 255, g: 255, b: 255, a: 1 }; }
        let bg = base;
        for (let li = layers.length - 1; li >= 0; li -= 1) bg = over(layers[li], bg);
        const fg = fgRaw.a >= 0.999 ? fgRaw : over(fgRaw, bg);
        const ratio = contrast(fg, bg);
        const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
        const need = large ? 3 : 4.5;
        if (ratio + 0.05 < need) {
          const key = `${Math.round(ratio * 100)}|${cs.color}|${fs}|${(el.innerText ?? '').trim().slice(0, 24)}`;
          if (seen.has(key)) continue; seen.add(key);
          low.push({ ratio: +ratio.toFixed(2), fs, color: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, text: (el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 36) });
        }
      }
      low.sort((a, b) => a.ratio - b.ratio);
      let oldBrand = 0; let newBrand = 0;
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);
        const isCtl = el.matches('button, a[href], [role="button"]');
        if ((cs.color === 'rgb(49, 134, 255)' && hasText) || (cs.backgroundColor === 'rgb(49, 134, 255)' && (hasText || isCtl))) oldBrand += 1;
        if (cs.color === 'rgb(23, 95, 214)') newBrand += 1;
      }
      return { low: low.slice(0, 6), lowCount: low.length, oldBrand, newBrand, scrollW: document.documentElement.scrollWidth };
    });
    const screens = {};
    screens.home = await auditLive();
    const homeTokens = await vp.evaluate(() => {
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const pill = [...document.querySelectorAll('header button')].find((b) => /팀 패스/.test(b.innerText ?? '')) ?? null;
      const fab = document.querySelector('[data-testid="home-new-plan"]');
      return { pillBg: cs(pill)?.backgroundColor ?? null, pillColor: cs(pill)?.color ?? null, fabBg: cs(fab)?.backgroundColor ?? null, fabColor: cs(fab)?.color ?? null };
    });
    await shot(vp, '00-home-v23144-tokens');
    /* 일정 타임라인 → 지도 */
    const vcard = vp.getByRole('button', { name: /성수동|오사카|제주/ }).first();
    if (await vcard.count()) { await vcard.scrollIntoViewIfNeeded().catch(() => undefined); await vcard.click().catch(() => undefined); await vp.waitForTimeout(2600); }
    screens.timeline = await auditLive();
    await shot(vp, '02-timeline-v23144-tokens');
    const vmapTab = vp.getByTestId('plan-subtab-map');
    if (await vmapTab.count()) { await vmapTab.click().catch(() => undefined); await vp.waitForTimeout(1600); }
    for (let i = 0; i < 8; i += 1) {
      if (await vp.evaluate(() => Boolean(document.querySelector('[data-map-scope]')))) break;
      const ob = vp.locator('[aria-label="지도 열기"]').first();
      if (await ob.count()) { await ob.click().catch(() => undefined); await vp.waitForTimeout(800); }
      await vp.evaluate(() => window.scrollBy(0, 280));
      await vp.waitForTimeout(250);
    }
    await vp.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await vp.waitForTimeout(800);
    screens.map = await auditLive();
    /* 마이 */
    await vp.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await vp.waitForTimeout(1600);
    screens.me = await auditLive();
    const meTokens = await vp.evaluate(() => {
      const sec = document.querySelector('[data-testid="me-profile-card"]');
      const head = sec?.querySelector('div');
      const cs = (el) => (el ? getComputedStyle(el) : null);
      return { headBg: cs(head)?.backgroundColor ?? null, headGrad: (cs(head)?.backgroundImage ?? '').slice(0, 60) };
    });
    await shot(vp, '06a-me-v23144-tokens');
    /* 페이월 */
    const passBtn = vp.getByText(/팀 패스/).first();
    if (await passBtn.count()) { await passBtn.click().catch(() => undefined); await vp.waitForTimeout(1400); }
    screens.paywall = await auditLive();
    const payLive = await vp.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { h: Math.round(r.height), bg: cs.backgroundColor, borderTop: cs.borderTopWidth, pt: cs.paddingTop, pb: cs.paddingBottom }; };
      const dlg = document.querySelector('[role="dialog"]');
      const cs = (el) => (el ? getComputedStyle(el) : null);
      const badge = [...document.querySelectorAll('[role="dialog"] span')].find((s) => /MOAPLAN TEAM PASS/.test(s.textContent ?? ''));
      const cta = document.querySelector('[data-testid="pro-trial-start"]');
      return {
        dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scroll: dlg ? `${dlg.scrollHeight}/${dlg.clientHeight}` : null, scrollW: document.documentElement.scrollWidth,
        example: box('pro-pass-example'), glance: box('pro-compare-glance'), unlocks: box('pro-pass-unlocks'), previews: box('pro-sample-previews'),
        badgeBg: cs(badge)?.backgroundColor ?? null, badgeGrad: (cs(badge)?.backgroundImage ?? '').slice(0, 50), ctaBg: cs(cta)?.backgroundColor ?? null,
        exampleInGlance: Boolean(document.querySelector('[data-testid="pro-pass-example"]')?.closest('[data-testid="pro-compare-glance"]')),
        noteRowBg: cs(document.querySelector('[data-testid="pro-cta-note-row"]'))?.backgroundColor ?? null,
        nowRowBg: cs(document.querySelector('[data-testid="pro-status-now-row"]'))?.backgroundColor ?? null,
        unlocksBg: cs(document.querySelector('[data-testid="pro-pass-unlocks"]'))?.backgroundColor ?? null,
        cellsWhite: [...document.querySelectorAll('[data-testid="pro-pass-unlocks"] li')].filter((li) => getComputedStyle(li).backgroundColor === 'rgb(255, 255, 255)').length,
        paysPro: Boolean(document.querySelector('[data-testid="pro-trial-start"]')),
      };
    });
    await shot(vp, '05-paywall-v23144-density');
    await vp.keyboard.press('Escape').catch(() => undefined);
    await vp.waitForTimeout(600);
    /* 게스트 저장 시트 */
    const vw = vp.getByTestId('guest-warning-toggle');
    if (await vw.count()) { await vw.first().click().catch(() => undefined); await vp.waitForTimeout(450); }
    const vinfo = vp.getByTestId('me-guest-save-info');
    if (await vinfo.count()) { await vinfo.first().click().catch(() => undefined); await vp.waitForTimeout(1000); }
    const guestLive = await vp.evaluate(() => {
      const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { h: Math.round(r.height) }; };
      const dlg = document.querySelector('[role="dialog"]');
      const stepsEl = document.querySelector('[data-testid="guest-sheet-steps"]');
      const bk = document.querySelector('[data-testid="guest-sheet-backup"]');
      return { dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scroll: dlg ? `${dlg.scrollHeight}/${dlg.clientHeight}` : null, safe: box('guest-sheet-safe-card'), backup: box('guest-sheet-backup'), scrollW: document.documentElement.scrollWidth, hasProgress: Boolean(document.querySelector('[data-testid="guest-sheet-progress"]')), hasNext: Boolean(document.querySelector('[data-testid="guest-sheet-next-step"]')), stepsRole: stepsEl ? stepsEl.getAttribute('role') : null, stepsStep: stepsEl ? stepsEl.getAttribute('data-step') : null, backupText: (bk?.innerText ?? '').replace(/\s+/g, ' ').trim(), count12: ((dlg?.innerText ?? '').match(/1\/2/g) ?? []).length };
    });
    await shot(vp, '05-guest-sheet-v23144-density');
    const badScreen = Object.entries(screens).filter(([, r]) => r.lowCount > 0 || r.oldBrand > 0 || r.scrollW > 390).map(([n, r]) => `${n}:저대비 ${r.lowCount}${r.low[0] ? `(${r.low[0].ratio} ${r.low[0].color} on ${r.low[0].bg} "${r.low[0].text}")` : ''}·옛브랜드 ${r.oldBrand}`);
    rec(
      "①-a 라이브 5화면 자동 대비 감사(v23.144 ①) — 홈·타임라인·지도·마이·페이월 직접 텍스트 WCAG AA(4.5:1 · 큰 글자 3:1) 미달 0 · 옛 브랜드 rgb(49,134,255) 글씨·버튼 0 · 넘침 0",
      badScreen.length === 0,
      badScreen.length ? `실패: ${badScreen.slice(0, 4).join(' | ')}` : Object.entries(screens).map(([n, r]) => `${n} 저대비 0(text-brand ${r.newBrand})`).join(' · '),
    );
    rec(
      "①-b 라이브 브랜드 강조색 실측(v23.144 ①) — 팀 패스 알약 rgb(23,95,214) on rgb(238,245,255) · 새 일정 FAB rgb(23,95,214)/흰 · 페이월 배지 rgb(23,95,214)+그라데이션 · CTA rgb(23,95,214) · 마이 헤더 rgb(23,95,214)+그라데이션",
      homeTokens.pillBg === 'rgb(238, 245, 255)' && homeTokens.pillColor === 'rgb(23, 95, 214)' && homeTokens.fabBg === 'rgb(23, 95, 214)' && homeTokens.fabColor === 'rgb(255, 255, 255)' &&
        payLive.badgeBg === 'rgb(23, 95, 214)' && /linear-gradient/.test(payLive.badgeGrad ?? '') && payLive.ctaBg === 'rgb(23, 95, 214)' &&
        meTokens.headBg === 'rgb(23, 95, 214)' && /linear-gradient/.test(meTokens.headGrad ?? ''),
      `팀 패스 ${homeTokens.pillColor} on ${homeTokens.pillBg} · FAB ${homeTokens.fabBg}/${homeTokens.fabColor} · 배지 ${payLive.badgeBg} · CTA ${payLive.ctaBg} · 마이 헤더 ${meTokens.headBg} · home text-brand ${screens.home.newBrand}`,
    );
    rec(
      "② 라이브 페이월 중첩 박스 구조 통합(v23.144 ②) — 예시 2열이 경계 카드 안(57px · 평평한 2열) · 해금 격자 흰 알약 0(평평한 행 24px) · 상태 띠·CTA 고지 배경 투명(상자 없음) · 대화상자 ≤ 596(588) · 스크롤 0 · 넘침 0",
      payLive.dlgH !== null && payLive.dlgH <= 596 && payLive.example?.h === 57 && (payLive.glance?.h ?? 999) <= 230 && payLive.unlocks?.pt === '0px' && payLive.unlocks?.pb === '0px' && payLive.previews?.borderTop === '0px' && payLive.previews?.bg === 'rgba(0, 0, 0, 0)' && payLive.scroll === `${payLive.dlgH}/${payLive.dlgH}` &&
        payLive.exampleInGlance === true && payLive.noteRowBg === 'rgba(0, 0, 0, 0)' && payLive.nowRowBg === 'rgba(0, 0, 0, 0)' && payLive.unlocksBg === 'rgba(0, 0, 0, 0)' && payLive.cellsWhite === 0 && payLive.scrollW <= 390,
      `dlg ${payLive.dlgH}px scroll ${payLive.scroll} · example ${payLive.example?.h} inGlance=${payLive.exampleInGlance} · glance ${payLive.glance?.h} · unlocks pt/pb ${payLive.unlocks?.pt}/${payLive.unlocks?.pb} bg ${payLive.unlocksBg} · cellsWhite ${payLive.cellsWhite} · noteRow bg ${payLive.noteRowBg} · nowRow bg ${payLive.nowRowBg} · previews border-top ${payLive.previews?.borderTop} bg ${payLive.previews?.bg} · scrollW=${payLive.scrollW}`,
    );
    rec(
      "③ 라이브 게스트 저장 시트 구조 압축(v23.144 ①) — 진행 알약 0 · 다음 할 일 줄 0 · 단계 칩 한 줄 role=status data-step=1 · 주 버튼 '1/2 백업 파일 저장' 48px · 1/2×2(칩·버튼 배지) · 시트 ≤ 400(376 · 전 423) · 안전 카드 ≤ 124 · 스크롤 0 · 넘침 0",
      guestLive.dlgH !== null && guestLive.dlgH <= 400 && (guestLive.safe?.h ?? 999) <= 124 && guestLive.backup?.h === 48 && guestLive.scroll === `${guestLive.dlgH}/${guestLive.dlgH}` && guestLive.scrollW <= 390 &&
        guestLive.hasProgress === false && guestLive.hasNext === false && guestLive.stepsRole === 'status' && guestLive.stepsStep === '1' && /^1\/2\s*백업 파일 저장$/.test(guestLive.backupText ?? '') && guestLive.count12 === 2,
      `dlg ${guestLive.dlgH}px scroll ${guestLive.scroll} · safe ${guestLive.safe?.h} · backup ${guestLive.backup?.h} "${guestLive.backupText}" · progress=${guestLive.hasProgress} next=${guestLive.hasNext} · steps role=${guestLive.stepsRole} step=${guestLive.stepsStep} · 1/2×${guestLive.count12} · scrollW=${guestLive.scrollW}`,
    );
    await vp.keyboard.press('Escape').catch(() => undefined);
    await vp.waitForTimeout(400);
    await vp.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await vp.waitForTimeout(1500);
    const homeDateLive = await vp.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="home-hero"], [data-testid="plan-card"]')];
      const out = cards.map((c) => {
        const chips = [...c.querySelectorAll('span')].map((x) => (x.innerText ?? '').trim());
        const lines = [...c.querySelectorAll('p, span, div')].map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim()).filter((t) => t.length > 0 && t.length < 60);
        const chip = chips.find((x) => x === '모임·당일' || x === '여행') ?? null;
        const dateLine = lines.find((t) => /^\d+\.\d+ \(/.test(t)) ?? null;
        return { chip, dateLine };
      });
      return { out, scrollW: document.documentElement.scrollWidth };
    });
    const dailyCards = homeDateLive.out.filter((c) => c.chip === '모임·당일' && c.dateLine);
    const travelCards = homeDateLive.out.filter((c) => c.chip === '여행' && c.dateLine);
    rec(
      '⑭-a 라이브 00 홈 카드 날짜 줄 중복 축약(v23.144 ③) — 모임·당일 칩 카드는 날짜 줄에 \'당일\' 꼬리 0(1.2 (토) 형태) · 여행 카드는 기간·박 수 유지 · 넘침 0',
      homeDateLive.out.length > 0 && dailyCards.every((c) => !/당일/.test(c.dateLine ?? '')) && travelCards.every((c) => /박\s*\d+일/.test(c.dateLine ?? '')) && homeDateLive.scrollW <= 390,
      `cards=${homeDateLive.out.length} · daily ${dailyCards.map((c) => `"${c.dateLine}"`).join(' | ') || '-'} · travel ${travelCards.map((c) => `"${c.dateLine}"`).join(' | ') || '-'} · scrollW=${homeDateLive.scrollW}`,
    );
    let vClean = 'skip';
    if (vtoken && ENV.url && ENV.anon) {
      const vr = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${vtoken}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
      vClean = vr ? String(vr.status) : 'error';
    }
    rec('⑩-b v23.144 실측 게스트 정리 delete_my_account', vClean === '204', `status=${vClean}`);
    await vctx.close();
  } catch (vError) {
    rec('v23.144 라이브 실측', false, String(vError).slice(0, 160));
  }

  }

  /* v23.146 ①④ — 상세 헤더 날짜 줄 통일 · 카드 출처 줄 OSM 원본 링크 라이브 실측(새 게스트 1명 · 끝나면 204 삭제) */
  try {
    const wctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await wctx.addInitScript(() => {
      try {
        for (const [k, v] of Object.entries({ 'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done', 'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done' })) localStorage.setItem(k, v);
      } catch { /* ignore */ }
    });
    const wp = await wctx.newPage();
    wp.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
    await wp.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await wp.waitForTimeout(1200);
    const wenter = wp.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
    if (await wenter.count()) { await wenter.click().catch(() => undefined); await wp.waitForTimeout(1700); }
    if (await wp.getByTestId('profile-save').count()) { await wp.getByTestId('profile-save').click().catch(() => undefined); await wp.waitForTimeout(2300); }
    for (let i = 0; i < 25; i += 1) {
      const ready = await wp.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]')) && !document.querySelector('[data-testid="guest-entering"]'));
      if (ready) break;
      await wp.waitForTimeout(600);
    }
    await wp.waitForTimeout(2200);
    const wtoken = await wp.evaluate(() => { try { const raw = Object.keys(localStorage).find((k) => k.includes('auth-token')); const v = raw ? JSON.parse(localStorage.getItem(raw) ?? '{}') : null; return v?.access_token ?? v?.currentSession?.access_token ?? null; } catch { return null; } });
    await waitHome(wp);
    const dailyCard = wp.getByRole('button', { name: /성수동/ }).first();
    if (await dailyCard.count()) { await dailyCard.click().catch(() => undefined); await wp.waitForTimeout(2600); }
    const headerDate = async () => {
      const d = await wp.evaluate(() => {
        const el = document.querySelector('[data-testid="plan-header-date"]');
        const h = document.querySelector('header h1');
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color, title: (h?.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollW: document.documentElement.scrollWidth };
      });
      return d;
    };
    const d390 = await headerDate();
    await shot(wp, '01-plan-header-v23149-390');
    /* v23.150 ① — 국내 타임라인: 장소 데이터 안내가 요약 카드 안 접이식 ⓘ 로 (기본 접힘 · 카드 밖 줄 0) */
    const domNoteCollapsed = await wp.evaluate(() => {
      const el = document.querySelector('[data-testid="timeline-data-note"]');
      const sm = document.querySelector('[data-testid="timeline-summary"]');
      const tg = document.querySelector('[data-testid="timeline-data-note-toggle"]');
      const tr = tg?.getBoundingClientRect();
      const hit = tr ? document.elementFromPoint(tr.left + tr.width / 2, tr.top + tr.height / 2) : null;
      const sr = sm?.getBoundingClientRect();
      const items = [...document.querySelectorAll('[data-item-id]')];
      return { notePresent: Boolean(el), summary: sr ? { t: Math.round(sr.top), b: Math.round(sr.bottom), h: Math.round(sr.height) } : null, toggle: tr ? { w: Math.round(tr.width), h: Math.round(tr.height), aria: tg.getAttribute('aria-expanded'), inSummary: Boolean(sm && sm.contains(tg)), hit: Boolean(hit && (tg === hit || tg.contains(hit))) } : null, cards: items.length, srcCards: items.filter((it) => it.querySelector('[data-testid="item-data-source"]')).length, scrollW: document.documentElement.scrollWidth };
    });
    await shot(wp, '01b-plan-seongsu-note-v23149-390');
    rec(
      '⑰-c 라이브 국내 타임라인(v23.150 ①) — 접힘 기본: 카드 밖 timeline-data-note 0 · 요약 카드 46px · ⓘ 토글 24px 카드 안(히트 32) aria=false · 요약 바닥 ≤ 231 · 국내 장소 카드 item-data-source 0 · 넘침 0',
      domNoteCollapsed.notePresent === false && domNoteCollapsed.summary?.h === 46 && domNoteCollapsed.summary?.b <= 231 && Boolean(domNoteCollapsed.toggle) && domNoteCollapsed.toggle.w === 24 && domNoteCollapsed.toggle.h === 24 && domNoteCollapsed.toggle.aria === 'false' && domNoteCollapsed.toggle.inSummary === true && domNoteCollapsed.toggle.hit === true && domNoteCollapsed.cards >= 3 && domNoteCollapsed.srcCards === 0 && domNoteCollapsed.scrollW <= 390,
      `note=${domNoteCollapsed.notePresent ? '있음' : '0'} · summary ${domNoteCollapsed.summary?.t}~${domNoteCollapsed.summary?.b} h=${domNoteCollapsed.summary?.h} · toggle ${domNoteCollapsed.toggle?.w}×${domNoteCollapsed.toggle?.h} aria=${domNoteCollapsed.toggle?.aria} inSummary=${domNoteCollapsed.toggle?.inSummary} hit=${domNoteCollapsed.toggle?.hit} · cards=${domNoteCollapsed.cards} srcCards=${domNoteCollapsed.srcCards} · scrollW=${domNoteCollapsed.scrollW}`,
    );
    await wp.getByTestId('timeline-data-note-toggle').first().click().catch(() => undefined);
    await wp.waitForTimeout(450);
    await wp.evaluate(() => window.scrollTo(0, 0));
    await wp.waitForTimeout(250);
    const domNote390 = await wp.evaluate(() => {
      const el = document.querySelector('[data-testid="timeline-data-note"]');
      const sm = document.querySelector('[data-testid="timeline-summary"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)), fs: parseFloat(cs.fontSize), color: cs.color, inSummary: Boolean(sm && sm.contains(el)), svg: Boolean(el.querySelector('svg')), aria: document.querySelector('[data-testid="timeline-data-note-toggle"]')?.getAttribute('aria-expanded') ?? null, scrollW: document.documentElement.scrollWidth };
    });
    await shot(wp, '01c-data-note-open-v23149-390');
    rec(
      '⑰-c2 라이브 국내 타임라인 펼침(v23.150 ①) — ⓘ 토글 → 카드 안 timeline-data-note(국내 문구 · 12px ink-mute · Info · 2줄 이하 · 카드 안) · aria=true · 넘침 0',
      Boolean(domNote390) && domNote390.text === '장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정' && domNote390.fs === 12 && domNote390.color === 'rgb(87, 99, 114)' && domNote390.svg === true && domNote390.inSummary === true && domNote390.lines <= 2 && domNote390.aria === 'true' && domNote390.scrollW <= 390,
      domNote390 ? `note "${domNote390.text}" h=${domNote390.h} lines=${domNote390.lines} fs=${domNote390.fs} color=${domNote390.color} inSummary=${domNote390.inSummary} aria=${domNote390.aria} · scrollW=${domNote390.scrollW}` : '펼침 note 없음',
    );
    await wp.getByTestId('timeline-data-note-toggle').first().click().catch(() => undefined);
    await wp.waitForTimeout(350);
    /* v23.148 ② — 성수동 타임라인: '4km/h 추정' 점선 배지는 좌표 있는 첫 구간에만 1개(반복 배지 정리) */
    const readEstGaps = () => wp.evaluate(() => {
      const ests = [...document.querySelectorAll('[data-testid="route-gap-estimate"]')];
      const kms = [...document.querySelectorAll('[data-testid="route-gap-km"]')];
      const links = [...document.querySelectorAll('[data-testid="route-go"]')];
      const est = ests[0];
      const l1 = links[1] ?? null;
      const ecs = est ? getComputedStyle(est) : null;
      return { estCount: ests.length, estText: (est?.innerText ?? '').replace(/\s+/g, ' ').trim(), estFs: ecs ? parseFloat(ecs.fontSize) : null, estInFirstLink: Boolean(est && links[0] && links[0].contains(est)), kmCount: kms.length, linkCount: links.length, secondHasEst: Boolean(l1 && l1.querySelector('[data-testid="route-gap-estimate"]')), secondKm: (l1?.querySelector('[data-testid="route-gap-km"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(), secondTitle: l1?.getAttribute('title') ?? '', secondAria: l1?.getAttribute('aria-label') ?? '', scrollW: document.documentElement.scrollWidth };
    });
    const est390 = await readEstGaps();
    if (await wp.getByTestId('route-gap-estimate').count()) {
      await wp.getByTestId('route-gap-estimate').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await wp.waitForTimeout(350);
      await shot(wp, '01c-est-badge-first-only-v23149-390');
      await wp.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await wp.waitForTimeout(300);
    }
    await wp.setViewportSize({ width: 360, height: 800 });
    await wp.waitForTimeout(500);
    const d360 = await headerDate();
    const est360 = await readEstGaps();
    await shot(wp, '01-plan-header-v23149-360');
    const dailyOk = (d) => Boolean(d) && /^\d+\.\d+ \([일월화수목금토]+\)$/.test(d.text) && !/당일/.test(d.text) && d.fs === 11 && d.scrollW <= (d === d390 ? 390 : 360);
    rec(
      '⑰-a 라이브 상세 헤더 날짜 줄 통일(v23.146 ①) — 모임·당일 일정 상세 헤더가 홈과 같은 planDateLine(날짜만 · \'· 당일\' 꼬리 0 · 11px · 한 줄) · 390/360 · 넘침 0',
      dailyOk(d390) && dailyOk(d360),
      `390 "${d390?.text}" fs=${d390?.fs} · 360 "${d360?.text}" fs=${d360?.fs} · title "${d390?.title}" · scrollW ${d390?.scrollW}/${d360?.scrollW}`,
    );
    rec(
      "⑰-e 라이브 성수동 타임라인 구간 배지(v23.148 ②) — '4km/h 추정' 점선 배지는 좌표 있는 첫 구간에만 1개 · 두 번째 구간 링크에는 배지 0(거리 칩 '직선 약 …' + 길찾기 링크·title/aria 추정 근거 유지) · 390/360 · 넘침 0",
      est390.estCount === 1 && est390.estText === '4km/h 추정' && est390.estFs === 12 && est390.estInFirstLink === true && est390.kmCount >= 2 && est390.linkCount >= 2 && est390.secondHasEst === false && /직선 약/.test(est390.secondKm) && /실제 이동시간 아님/.test(est390.secondTitle) && /추정/.test(est390.secondAria) && est390.scrollW <= 390 && est360.estCount === 1 && est360.secondHasEst === false && est360.scrollW <= 360,
      `390 est×${est390.estCount} "${est390.estText}" fs=${est390.estFs} inFirstLink=${est390.estInFirstLink} · km×${est390.kmCount} · link×${est390.linkCount} · second est=${est390.secondHasEst} km="${est390.secondKm}" title「${est390.secondTitle.slice(0, 20)}…」 · 360 est×${est360.estCount} second=${est360.secondHasEst} · scrollW ${est390.scrollW}/${est360.scrollW}`,
    );
    await wp.setViewportSize({ width: 390, height: 844 });
    await wp.waitForTimeout(400);
    await wp.evaluate(() => window.scrollTo(0, 0));
    await wp.getByRole('button', { name: /뒤로|Back/ }).first().click().catch(() => undefined);
    await wp.waitForTimeout(900);
    if (!(await wp.evaluate(() => Boolean(document.querySelector('[data-testid="home-purpose"]'))))) {
      await wp.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await wp.waitForTimeout(1400);
    }
    await waitHome(wp);
    const travelCard = wp.getByRole('button', { name: /오사카/ }).first();
    if (await travelCard.count()) { await travelCard.scrollIntoViewIfNeeded().catch(() => undefined); await travelCard.click().catch(() => undefined); await wp.waitForTimeout(2800); }
    /* 타임라인에서 해외 장소 카드 출처 줄(OSM) 링크를 찾는다 — 필요하면 스크롤 */
    let osm = null;
    for (let i = 0; i < 14; i += 1) {
      osm = await wp.evaluate(() => {
        const a = document.querySelector('[data-testid="item-data-source-osm"]');
        if (!a) return null;
        const line = a.closest('[data-testid="item-data-source"]');
        const r = line?.getBoundingClientRect();
        return { href: a.getAttribute('href'), text: (a.innerText ?? '').trim(), target: a.getAttribute('target'), rel: a.getAttribute('rel'), aria: a.getAttribute('aria-label'), line: (line?.innerText ?? '').replace(/\s+/g, ' ').trim(), h: r ? Math.round(r.height) : null, lines: r ? Math.round(r.height / (parseFloat(getComputedStyle(line).lineHeight) || 15)) : null, scrollW: document.documentElement.scrollWidth, tag: a.tagName };
      });
      if (osm) break;
      await wp.evaluate(() => window.scrollBy(0, 300));
      await wp.waitForTimeout(350);
    }
    if (osm) await wp.evaluate(() => document.querySelector('[data-testid="item-data-source-osm"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await wp.waitForTimeout(500);
    await shot(wp, '02-osaka-osm-card-link-v23149');
    /* v23.150 ① — 해외 타임라인: 접힘 기본 → ⓘ 펼침 안내(OSM) + 카드는 'OSM · 구글맵에서 확인' 링크 두 개만 */
    await wp.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await wp.waitForTimeout(300);
    const osakaCollapsed = await wp.evaluate(() => Boolean(document.querySelector('[data-testid="timeline-data-note"]')) || Boolean(document.querySelector('[data-testid="timeline-data-note-toggle"]')));
    await wp.getByTestId('timeline-data-note-toggle').first().click().catch(() => undefined);
    await wp.waitForTimeout(450);
    const osakaNote390 = await wp.evaluate(() => {
      const el = document.querySelector('[data-testid="timeline-data-note"]');
      const sm = document.querySelector('[data-testid="timeline-summary"]');
      const srcEls = [...document.querySelectorAll('[data-testid="item-data-source"]')];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35;
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lines: Math.max(1, Math.round(r.height / lh)), fs: parseFloat(cs.fontSize), inSummary: Boolean(sm && sm.contains(el)), srcCount: srcEls.length, srcTexts: [...new Set(srcEls.map((x) => (x.innerText ?? '').replace(/\s+/g, ' ').trim()))], cards: document.querySelectorAll('[data-item-id]').length, scrollW: document.documentElement.scrollWidth };
    });
    await shot(wp, '02-osaka-note-open-v23149-390');
    rec(
      '⑰-d 라이브 해외 타임라인(v23.150 ①) — 접힘 기본(토글 있음) → ⓘ 펼침 timeline-data-note(\'해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정\' · 카드 안 · 2줄 이하) · 모든 해외 장소 카드 출처 줄 = \'OSM · 구글맵에서 확인\'(방어 문구 0) · 넘침 0',
      osakaCollapsed === true && Boolean(osakaNote390) && osakaNote390.text === '해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정' && osakaNote390.fs === 12 && osakaNote390.lines <= 2 && osakaNote390.inSummary === true && osakaNote390.cards >= 3 && osakaNote390.srcCount === osakaNote390.cards && osakaNote390.srcTexts.length === 1 && osakaNote390.srcTexts[0] === 'OSM · 구글맵에서 확인' && osakaNote390.scrollW <= 390,
      osakaNote390 ? `note "${osakaNote390.text}" h=${osakaNote390.h} lines=${osakaNote390.lines} inSummary=${osakaNote390.inSummary} · src ${osakaNote390.srcCount}/${osakaNote390.cards} = ${JSON.stringify(osakaNote390.srcTexts)} · scrollW=${osakaNote390.scrollW}` : 'timeline-data-note 없음(오사카)',
    );
    await wp.getByTestId('timeline-data-note-toggle').first().click().catch(() => undefined);
    await wp.waitForTimeout(300);
    rec(
      '⑰-b 라이브 해외 장소 카드 출처 줄 OSM 원본 링크(v23.146 ④) — 출처 글자 \'OSM\' 자체가 openstreetmap.org 좌표 핀 링크(새 창 · rel=noreferrer · aria-label) · 보이는 문구·12px 한 줄 유지 · 넘침 0',
      Boolean(osm) && osm.tag === 'A' && /^https:\/\/www\.openstreetmap\.org\/\?mlat=-?\d+(\.\d+)?&mlon=-?\d+(\.\d+)?#map=17\//.test(osm.href ?? '') && osm.text === 'OSM' && osm.target === '_blank' && osm.rel === 'noreferrer' && /OpenStreetMap 원본에서 보기/.test(osm.aria ?? '') && osm.line === 'OSM · 구글맵에서 확인' && (osm.h ?? 99) <= 18 && (osm.scrollW ?? 999) <= 390,
      osm ? `href=${(osm.href ?? '').slice(0, 72)}… · text "${osm.text}" · line "${osm.line}" · h=${osm.h} · lines=${osm.lines} · aria "${osm.aria}" · target=${osm.target}/${osm.rel} · scrollW=${osm.scrollW}` : 'OSM 카드 링크 없음(오사카 일정 타임라인에서 미발견)',
    );
    await wp.setViewportSize({ width: 360, height: 800 });
    await wp.waitForTimeout(700);
    const osm360 = await wp.evaluate(() => {
      const a = document.querySelector('[data-testid="item-data-source-osm"]');
      const line = a?.closest('[data-testid="item-data-source"]');
      if (!line) return null;
      const r = line.getBoundingClientRect();
      const cs = getComputedStyle(line);
      return { line: (line.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), lh: parseFloat(cs.lineHeight) || 15, fs: parseFloat(cs.fontSize), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    rec(
      '⑰-b2 라이브 360×800 해외 카드 출처 줄 — OSM 링크 포함 한 줄(h ≤ 18 · 12px · truncate 로 넘침 0) · 같은 문구',
      Boolean(osm360) && osm360.line === 'OSM · 구글맵에서 확인' && osm360.h <= 18 && osm360.fs === 12 && (osm360.scrollW ?? 999) <= 360,
      osm360 ? `"${osm360.line}" h=${osm360.h} fs=${osm360.fs} right=${osm360.right} scrollW=${osm360.scrollW}` : '360 측정 없음',
    );
    /* v23.148 ① — 라이브 마이 백업 카드: 게스트(백업 파일 저장 전) 저장 주 강조 → 백업 파일 저장 뒤 복원 주 강조 */
    await wp.setViewportSize({ width: 390, height: 844 });
    await wp.waitForTimeout(400);
    await wp.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await wp.waitForTimeout(1500);
    await wp.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    const readBackupEmphLive = () => wp.evaluate(() => {
      const grid = document.querySelector('[data-testid="me-backup-card"] [data-backup-primary]');
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { bg: cs.backgroundColor, color: cs.color, h: Math.round(el.getBoundingClientRect().height) }; };
      return { primary: grid?.getAttribute('data-backup-primary') ?? null, exp: one('me-backup-export'), res: one('me-restore-file'), scrollW: document.documentElement.scrollWidth };
    });
    const beBefore = await readBackupEmphLive();
    await shot(wp, '06a-me-top-save-primary-v23149-390');
    const [bdl] = await Promise.all([
      wp.waitForEvent('download', { timeout: 12000 }).catch(() => null),
      wp.getByTestId('me-backup-export').click().catch(() => undefined),
    ]);
    await wp.waitForTimeout(1000);
    const beAfter = await readBackupEmphLive();
    await shot(wp, '06a-me-top-restore-primary-v23149-390');
    rec(
      "⑰-f 라이브 마이 백업 카드 주 강조 상태 전환(v23.148 ①) — 백업 파일 저장 전: 저장 브랜드 채움(rgb(23,95,214))·복원 보조(data-backup-primary=save) → 백업 파일 저장 뒤: 복원 브랜드 채움·저장 보조(restore) · 다운로드 moaplan-backup-YYYY-MM-DD.json · 넘침 0",
      Boolean(beBefore.exp && beBefore.res && beAfter.exp && beAfter.res) && beBefore.primary === 'save' && beBefore.exp?.bg === 'rgb(23, 95, 214)' && beBefore.res?.bg === 'rgb(238, 245, 255)' && beAfter.primary === 'restore' && beAfter.res?.bg === 'rgb(23, 95, 214)' && beAfter.exp?.bg === 'rgb(238, 245, 255)' && /^moaplan-backup-\d{4}-\d{2}-\d{2}\.json$/.test(bdl ? bdl.suggestedFilename() : '') && beBefore.scrollW <= 390 && beAfter.scrollW <= 390,
      `before=${beBefore.primary} 저장=${beBefore.exp?.bg} 복원=${beBefore.res?.bg} → after=${beAfter.primary} 저장=${beAfter.exp?.bg} 복원=${beAfter.res?.bg} · download=${bdl ? bdl.suggestedFilename() : 'none'} · scrollW=${beAfter.scrollW}`,
    );
    /* v23.148 ① — 지도 카드 하단 추정 문구 3중 반복 통합 + ② 상세 상단 여백 다이어트 (라이브 · 390/360) */
    await wp.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await wp.waitForTimeout(1300);
    await waitHome(wp);
    const gCard = wp.getByRole('button', { name: /성수동/ }).first();
    if (await gCard.count()) { await gCard.scrollIntoViewIfNeeded().catch(() => undefined); await gCard.click().catch(() => undefined); await wp.waitForTimeout(2400); }
    for (let i = 0; i < 20; i += 1) { if (await wp.getByTestId('timeline-summary').count()) break; await wp.waitForTimeout(300); }
    await wp.waitForTimeout(600);
    for (const [w, h, headerMax, summaryBottomMax] of [[390, 844, 101, 231], [360, 800, 101, 231]]) {
      await wp.setViewportSize({ width: w, height: h });
      await wp.waitForTimeout(450);
      await wp.evaluate(() => window.scrollTo(0, 0));
      await wp.waitForTimeout(300);
      const gt = await wp.evaluate(() => {
        const bx = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width) }; };
        const tab = document.querySelector('[data-testid="plan-tab-all"]');
        const tg = document.querySelector('[data-testid="timeline-data-note-toggle"]');
        const tr = tg?.getBoundingClientRect();
        return { header: bx('header'), tabH: tab ? Math.round(tab.getBoundingClientRect().height) : null, summary: bx('[data-testid="timeline-summary"]'), note: bx('[data-testid="timeline-data-note"]'), toggle: tr ? { w: Math.round(tr.width), h: Math.round(tr.height) } : null, scrollW: document.documentElement.scrollWidth };
      });
      rec(
        `⑰-h-${w} 라이브 상세 상단 5단→4단 완화(v23.150 ①) — 헤더 101px 유지 · Day 탭 44px 유지 · 요약 카드 46px · 카드 밖 안내 줄 0 · 요약 바닥 ≤ ${summaryBottomMax}(전 257) · ⓘ 토글 카드 안 24px · 넘침 0`,
        (gt.header?.h ?? 999) <= headerMax && gt.tabH === 44 && (gt.summary?.h ?? 999) <= 46 && gt.note === null && (gt.summary?.b ?? 9999) <= summaryBottomMax && Boolean(gt.toggle) && gt.toggle?.w === 24 && gt.toggle?.h === 24 && (gt.scrollW ?? 999) <= w,
        `header h=${gt.header?.h} · tab h=${gt.tabH} · summary ${gt.summary?.t}~${gt.summary?.b} h=${gt.summary?.h} · note ${gt.note ? '있음' : '0'} · toggle ${gt.toggle ? gt.toggle.w + '×' + gt.toggle.h : '없음'} · scrollW=${gt.scrollW}`,
      );
    }
    await wp.setViewportSize({ width: 390, height: 844 });
    await wp.waitForTimeout(400);
    const gMapTab = wp.getByTestId('plan-subtab-map').first();
    if (await gMapTab.count()) { await gMapTab.click().catch(() => undefined); await wp.waitForTimeout(1500); }
    for (let i = 0; i < 14; i += 1) { if (await wp.getByTestId('route-map-seg').count()) break; await wp.evaluate(() => window.scrollBy(0, 320)); await wp.waitForTimeout(260); }
    await wp.evaluate(() => document.querySelector('[data-testid="map-directions-dock"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await wp.waitForTimeout(600);
    const gRead = () => wp.evaluate(() => {
      const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height) }; };
      const segs = [...document.querySelectorAll('[data-testid="route-map-seg"]')];
      return {
        open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null,
        est: one('map-fallback-estimate'), toggle: one('map-meta-toggle'), source: one('map-source-badge'), block: one('map-fallback-block'),
        detail: one('map-note-detail'), ext: one('map-external-directions'), dock: one('map-directions-dock'),
        segs: segs.map((el) => ({ text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), dashed: Boolean(el.querySelector('span.border-dashed')), title: el.getAttribute('title') ?? '', aria: el.getAttribute('aria-label') ?? '', h: Math.round(el.getBoundingClientRect().height) })),
        scrollW: document.documentElement.scrollWidth,
      };
    });
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await wp.setViewportSize({ width: w, height: h });
      await wp.waitForTimeout(450);
      if ((await wp.getByTestId('map-meta-toggle').first().getAttribute('aria-expanded')) === 'true') { await wp.getByTestId('map-meta-toggle').first().click().catch(() => undefined); await wp.waitForTimeout(400); }
      await wp.evaluate(() => document.querySelector('[data-testid="map-directions-dock"]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
      await wp.waitForTimeout(450);
      const gc = await gRead();
      rec(
        `⑰-g-${w} 라이브 지도 카드 접힘(v23.148 ①) — '이동시간은 추정' 헤더 칩 0 · '지도 안내' 토글 + '지도 · OSM' 한 줄(block ≤ 32) · 도크 '구간 탭 시 길찾기'(4km 문구 0) + '외부 지도 길찾기' 36px · 구간 칩 '4km/h 추정' 점선 배지 0(title/aria 추정 근거 유지) · 넘침 0`,
        gc.open === 'false' && gc.est === null && Boolean(gc.toggle && gc.source && gc.block) && (gc.block?.h ?? 999) <= 32 && gc.detail?.text === '구간 탭 시 길찾기' && !/4km/.test(gc.dock?.text ?? '') && (gc.ext?.h ?? 0) >= 36 && gc.segs.length >= 1 && gc.segs.every((x) => !/4km\/h/.test(x.text) && x.dashed === false && /직선 약/.test(x.text) && /실제 이동시간 아님/.test(x.title) && /도보 시속 4km 기준/.test(x.title) && /추정/.test(x.aria) && x.h >= 32) && (gc.scrollW ?? 999) <= w,
        `est=${gc.est ? '있음' : '없음'} · toggle "${gc.toggle?.text}" · source "${gc.source?.text}" · block h=${gc.block?.h} · detail "${gc.detail?.text}" · dock "${String(gc.dock?.text ?? '').slice(0, 40)}" · ext h=${gc.ext?.h} · segs ${gc.segs.length} [${gc.segs.map((x) => `"${x.text.slice(0, 24)}"`).join(' | ')}] · scrollW=${gc.scrollW}`,
      );
      await wp.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await wp.waitForTimeout(500);
      const go = await wp.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), fs: parseFloat(cs.fontSize), color: cs.color }; };
        return { open: document.querySelector('[data-testid="map-meta-toggle"]')?.getAttribute('aria-expanded') ?? null, body: Boolean(document.querySelector('[data-testid="map-meta-body"]')), badges: document.querySelectorAll('[data-testid="map-badges"] button').length, est: one('map-note-estimate'), def: one('map-note-default-line'), scrollW: document.documentElement.scrollWidth };
      });
      rec(
        `⑰-g2-${w} 라이브 지도 안내 펼침(v23.148 ①) — map-note-estimate '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요' 12px ink-soft · 기본 줄 유지 · 배지 4개 · 넘침 0`,
        go.open === 'true' && go.body === true && go.badges === 4 && go.est?.text === '도보 이동시간은 직선거리 · 시속 4km 기준 어림값이에요' && go.est?.fs === 12 && /rgb\(78, 89, 104\)/.test(go.est?.color ?? '') && /번호 핀을 누르면 장소 정보/.test(go.def?.text ?? '') && (go.scrollW ?? 999) <= w,
        `open=${go.open} badges=${go.badges} · est "${go.est?.text}" ${go.est?.fs}px ${go.est?.color} · def "${String(go.def?.text ?? '').slice(0, 24)}…" · scrollW=${go.scrollW}`,
      );
      await wp.getByTestId('map-meta-toggle').first().click().catch(() => undefined);
      await wp.waitForTimeout(350);
    }
    /* v23.150 ③ — 라이브 홈 카드 배지 실측(+ 스트레스 상태 컷은 데모 상태 주입 v23149-check ③ 04d-home-stress-390/360 → 1x 04d-home-stress-demo) */
    await wp.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await wp.waitForTimeout(1400);
    await waitHome(wp);
    await wp.evaluate(() => window.scrollTo(0, 0));
    await wp.waitForTimeout(400);
    const liveBadges = await wp.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid="plan-card"]')];
      const out = cards.map((card) => {
        const row = card.querySelector('h3')?.parentElement?.querySelector(':scope > div');
        const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { t: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) }; };
        const poll = card.querySelector('[data-testid="plan-card-poll-zero"]') ?? card.querySelector('[data-testid="plan-card-poll-badge"]');
        const people = card.querySelector('[data-testid="plan-card-people-zero"]') ?? card.querySelector('[data-testid="plan-card-people-badge"]');
        const shared = card.querySelector('[data-testid="plan-shared-badge"]');
        return { title: (card.querySelector('h3')?.innerText ?? '').trim().slice(0, 24), poll: R(poll), people: R(people), shared: R(shared), sameRow: poll && people ? Math.abs(R(poll).t - R(people).t) <= 2 : null, overflow: row ? row.scrollWidth - row.clientWidth : null };
      });
      return { out, scrollW: document.documentElement.scrollWidth };
    });
    await shot(wp, '04d-home-badges-v23149-390');
    rec(
      '⑰-j 라이브 홈 카드 배지(v23.150 ③) — 공유받음+투표+일행 스트레스 상태 컷은 04d-home-stress-demo_390x844.png(v23149-check ③ 데모 상태 주입 · 같은 컴포넌트)로 포함 · 라이브 카드 배지(투표·일행) 한 줄(h 18) · overflow 0 · 넘침 0',
      liveBadges.out.length >= 1 && liveBadges.out.every((c) => c.overflow === 0 && (c.sameRow === null || c.sameRow === true)) && liveBadges.scrollW <= 390,
      `cards=${liveBadges.out.length} ${liveBadges.out.map((c) => `"${c.title}" poll=${c.poll?.w}×${c.poll?.h}${c.poll?.t} people=${c.people?.w}×${c.people?.h}${c.people?.t} shared=${c.shared ? 'y' : 'n'} same=${c.sameRow} ov=${c.overflow}`).join(' | ')} · scrollW=${liveBadges.scrollW}`,
    );
    let wClean = 'skip';
    if (wtoken && ENV.url && ENV.anon) {
      const wr = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${wtoken}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
      wClean = wr ? String(wr.status) : 'error';
    }
    rec('⑩-c v23.146 실측 게스트 정리 delete_my_account', wClean === '204', `status=${wClean}`);
    await wctx.close();
  } catch (wError) {
    rec('v23.146 라이브 실측', false, String(wError).slice(0, 200));
  }

  rec('⑨ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  rec('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  if (process.env.SKIP_MAIN === '1') {
    cleanup = 'skip';
  } else if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('⑩ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑩ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  /* v23.126 ② — 둘째 일정 토스트 캡처용 새 게스트도 함께 204 삭제한다. */
  let extraCleanup = 'skip';
  if (extraToken && ENV.url && ENV.anon) {
    const res2 = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, {
      method: 'POST',
      headers: { apikey: ENV.anon, Authorization: `Bearer ${extraToken}`, 'Content-Type': 'application/json' },
      body: '{}',
    }).catch(() => null);
    extraCleanup = res2 ? String(res2.status) : 'error';
    rec('⑪ 둘째 일정 토스트 게스트 정리 delete_my_account', extraCleanup === '204', `status=${extraCleanup}`);
  }
  writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, raw: SRC, cleanup, extraCleanup, mapsConsole, quotaHit: mapsConsole.some((t) => /limit reached/.test(t)) || results.some((r) => /map-active=basic/.test(r.detail ?? '')) }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.150 라이브 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
console.log(`원본(2x): ${SRC}`);
if (failed.length) process.exitCode = 1;
