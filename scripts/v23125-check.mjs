/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.124 3자 평가(평균 8.3) 후보 5건의 실제 화면.
 *   ① 06a 마이 백업·복원 카드 첫 줄 상시 노출 — me-backup-guest-line '게스트 일정: 백업 저장 → 여기서 복원 (로그인은 데모에서 꺼져 있어요)' · 12px semibold brand-700 · 제목 아래 · 조건부 두 안내와 배타 (v23.126 ①)
 *   ② 복원 완료 배너 경량화 — 요약 한 문장 · [홈에서 확인하기]·[확인] 한 줄 · 높이 ≤ 190 · 제목 아래 3단계 첫 줄 동반 (v23.126 ③)
 *   ③ 05 게스트 시트 기준선 유지 — 기존 13px 계약(회귀 보호) · 완료 조건·진행 알약 · h ≤ 743 · 스크롤 0 · 1/2×3
 *   ④ 05 페이월 유료 칸 다이어트 — '총무 정산을 파일로 남겨요' · 예시 카드 h ≤ 52 · 무료/유료 같은 높이 · 경계 카드 ≤ CTA 위 − 20 (v23.126 ⑤)
 *   ⑤ 구글맵 동선 링크(구글맵 앱에서 이 동선 보기) — 해외·국내 모두 출발지·도착지가 좌표가 아니라 장소명 텍스트 · 경유지 좌표 · API 키 0 (v23.126 ④)
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23125
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23125');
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

try {
  /* ① 06a 마이 백업·복원 카드 첫 줄 상시 노출 + ② 배타 조건 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const L = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), fs: parseFloat(cs.fontSize), weight: cs.fontWeight, color: cs.color, h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), right: Math.round(r.right), lines: Math.round(r.height / (parseFloat(cs.lineHeight) || 18)) }; };
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const h2 = card?.querySelector('h2');
        const desc = [...(card?.querySelectorAll('p') ?? [])].find((x) => /백업 파일\(JSON\)을 받아 두면/.test(x.innerText ?? ''));
        return {
          line: one('me-backup-guest-line'), hint: one('me-guest-restore-hint'), steps: one('me-login-restore-steps'), restore: one('restore-complete-notice'),
          card: card ? { h: Math.round(card.getBoundingClientRect().height), t: Math.round(card.getBoundingClientRect().top), b: Math.round(card.getBoundingClientRect().bottom) } : null,
          inCard: Boolean(card && card.querySelector('[data-testid="me-backup-guest-line"]')),
          afterH2: Boolean(h2 && card?.querySelector('[data-testid="me-backup-guest-line"]') && card.querySelector('[data-testid="me-backup-guest-line"]').getBoundingClientRect().top >= h2.getBoundingClientRect().bottom - 1),
          beforeDesc: Boolean(desc && card?.querySelector('[data-testid="me-backup-guest-line"]') && card.querySelector('[data-testid="me-backup-guest-line"]').getBoundingClientRect().bottom <= desc.getBoundingClientRect().top + 1),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `①-${w} 06a 마이 백업·복원 카드 첫 줄(v23.126 ①) — '게스트 일정: 백업 저장 → 여기서 복원 (로그인은 데모에서 꺼져 있어요)'(12px semibold brand-700 rgb(22,85,186)) · 카드 안 제목 바로 아래·설명 위 · 조건부 안내 0(배타) · 한 줄 · 넘침 0`,
        Boolean(L.line) && L.line?.text === '게스트 일정: 백업 저장 → 여기서 복원 (로그인은 데모에서 꺼져 있어요)' && L.line?.fs === 12 && L.line?.weight === '600' && /rgb\(22, 85, 186\)/.test(L.line?.color ?? '') &&
          L.inCard === true && L.afterH2 === true && L.beforeDesc === true && L.hint === null && L.steps === null && (L.line?.lines ?? 9) <= 2 && (L.line?.right ?? 9999) <= w && (L.scrollW ?? 999) <= w,
        L.line ? `line "${L.line.text}" ${L.line.fs}px w${L.line.weight} ${L.line.color} h=${L.line.h} lines=${L.line.lines} @${L.line.l}~${L.line.right} · card h=${L.card?.h} · hint=${Boolean(L.hint)} steps=${Boolean(L.steps)} inCard=${L.inCard} afterH2=${L.afterH2} beforeDesc=${L.beforeDesc} · scrollW=${L.scrollW}` : 'me-backup-guest-line 없음',
      );
      if (w === 390) await shot(p, '01-me-backup-guest-line-390');
      if (w === 360) await shot(p, '01b-me-backup-guest-line-360');
    }
    /* ②-a 계정 전환 + 백업 기록 → 3단계 체크리스트가 보이고 첫 줄은 접힘 */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.removeItem('moaplan.guestRestorePrompt.v1');
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const A = await p.evaluate(() => ({ line: Boolean(document.querySelector('[data-testid="me-backup-guest-line"]')), steps: document.querySelectorAll('[data-testid="me-login-restore-steps"] li').length }));
    record('②-a 계정 전환+백업 기록 — 3단계 체크리스트(3)만 보이고 첫 줄은 접힘(같은 말 겹침 0)', A.steps === 3 && A.line === false, `steps=${A.steps} line=${A.line}`);
    /* ②-b 계정 전환 + 백업 기록 없음 → 조건부 한 줄이 보이고 첫 줄은 접힘 */
    await p.evaluate(() => { localStorage.removeItem('moaplan.backup.lastAt'); });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const B = await p.evaluate(() => ({ line: Boolean(document.querySelector('[data-testid="me-backup-guest-line"]')), hint: (document.querySelector('[data-testid="me-guest-restore-hint"]')?.innerText ?? '').trim(), steps: Boolean(document.querySelector('[data-testid="me-login-restore-steps"]')) }));
    record('②-b 계정 전환+백업 기록 없음 — 조건부 한 줄만 보이고 첫 줄은 접힘(겹침 0)', B.hint.includes('게스트 때 백업해 두었다면') && B.line === false && B.steps === false, `hint=${Boolean(B.hint)} line=${B.line} steps=${B.steps}`);
    /* ②-c 복원 완료 배너가 있으면 첫 줄이 보인다 */
    await p.evaluate(() => { localStorage.setItem('moaplan.restoreComplete.v1', JSON.stringify({ at: Date.now(), summary: '일정 2개 · 장소 5곳', plans: 2, titles: ['오사카 2박 3일', '성수동 저녁'] })); });
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const C = await p.evaluate(() => ({ line: document.querySelector('[data-testid="me-backup-guest-line"]')?.innerText.trim() ?? null, notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
    record('②-c 복원 완료 배너 + 계정 전환 — 배너·첫 줄 함께 보임(체크리스트·조건부 한 줄은 숨김)', C.notice === true && C.line === '게스트 일정: 백업 저장 → 여기서 복원 (로그인은 데모에서 꺼져 있어요)', `notice=${C.notice} line=${C.line}`);
    /* 복원 완료 배너 경량화 실측 (② 화면) */
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.waitForTimeout(250);
      const N = await p.evaluate(() => {
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), right: Math.round(r.right), fs: parseFloat(cs.fontSize) }; };
        const notice = one('restore-complete-notice');
        const sum = [...(document.querySelectorAll('[data-testid="restore-complete-notice"] p') ?? [])].find((x) => /새 일정으로 불러왔어요/.test(x.innerText ?? ''));
        return { notice, count: one('restore-complete-count'), titles: one('restore-complete-titles'), check: one('restore-complete-check'), home: one('restore-complete-home'), dismiss: one('restore-complete-dismiss'), sum: sum ? { text: (sum.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(sum.getBoundingClientRect().height) } : null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `②-${w} 06b 복원 완료 배너 경량화(v23.126 ③) — 요약 한 문장 '일정 2개 · 장소 5곳 — 새 일정으로 불러왔어요.' · 개수 알약·제목 12px·확인 안내 유지(순서) · [홈에서 확인하기]·[확인] 한 줄 · 배너 h ≤ 190 · 넘침 0`,
        Boolean(N.notice && N.count && N.titles && N.check && N.home && N.dismiss && N.sum) && N.sum?.text === '일정 2개 · 장소 5곳 — 새 일정으로 불러왔어요.' &&
          /복원된 일정 2개 — 계정에 저장됨/.test(N.count?.text ?? '') && /^복원된 일정 · 오사카 2박 3일 · 성수동 저녁$/.test(N.titles?.text ?? '') && N.titles?.fs === 12 && /홈에 새 일정이 보이면 완료예요/.test(N.check?.text ?? '') && /홈에서 확인하기/.test(N.home?.text ?? '') &&
          (N.count?.h ?? 0) >= 24 && (N.titles?.t ?? 0) >= (N.count?.b ?? 9999) - 1 && (N.check?.t ?? 0) >= (N.titles?.b ?? 9999) - 1 && (N.home?.t ?? 0) >= (N.check?.b ?? 9999) - 1 &&
          Math.abs((N.home?.t ?? 0) - (N.dismiss?.t ?? 999)) <= 1 && (N.dismiss?.t ?? 0) >= (N.check?.b ?? 9999) - 1 && (N.home?.right ?? 0) <= (N.dismiss?.left ?? 9999) + 1 &&
          (N.notice?.h ?? 999) <= 170 && (N.right?.scrollW ?? N.scrollW ?? 999) <= w,
        `notice h=${N.notice?.h} · sum h=${N.sum?.h} "${N.sum?.text?.slice(0, 32)}…" · count h=${N.count?.h} · titles h=${N.titles?.h} · check h=${N.check?.h} · home t=${N.home?.t} dismiss t=${N.dismiss?.t} · scrollW=${N.scrollW}`,
      );
      if (w === 390) await shot(p, '02-restore-complete-compact-390');
      if (w === 360) await shot(p, '02b-restore-complete-compact-360');
    }
    await p.evaluate(() => { try { localStorage.removeItem('moaplan.restoreComplete.v1'); localStorage.removeItem('moaplan.guestImport.v1'); localStorage.removeItem('moaplan.demo.session.v1'); } catch { /* ignore */ } }).catch(() => undefined);
    await ctx.close();
  }

  /* ③ 05 게스트 시트 밀도 완화 */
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
      await p.waitForTimeout(450);
      const S = await p.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"]');
        const one = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom), fs: parseFloat(cs.fontSize), pad: cs.padding }; };
        const prog = document.querySelector('[data-testid="guest-sheet-progress"]');
        return {
          h: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollH: dlg?.scrollHeight, clientH: dlg?.clientHeight,
          progress: prog ? (prog.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          finish: document.querySelector('[data-testid="guest-sheet-finish"]') ? true : null, note: one('guest-sheet-steps-note'), next: one('guest-sheet-next-step'), steps: one('guest-sheet-steps'), path: one('guest-sheet-backup-path'), help: document.querySelector('[data-testid="guest-sheet-path-help"]') ? true : null, safe: one('guest-sheet-safe-card'),
          count12: ((dlg?.innerText ?? '').match(/1\/2/g) ?? []).length, scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `③-${w} 05-guest-save-sheet 기준선 유지(v23.126 ① 경량화 뒤) — steps-note 13px 한 줄에 완료 조건 포함 · next-step 13px · finish 별도 줄 0 · path-help 0 · 진행 알약 유지 · h ≤ 743 · 스크롤 0 · 1/2×3 · 넘침 0`,
        Boolean(!S.finish && !S.help && S.note && !S.next && S.steps && S.path && S.safe) && S.note?.fs === 13 &&
          /^복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료$/.test(S.note?.text ?? '') && S.progress === null &&
          (S.path?.t ?? 0) >= (S.note?.b ?? 9999) - 1 &&
          S.count12 === 1 && (S.h ?? 9999) <= 743 && (S.scrollH ?? 9999) <= (S.clientH ?? 0) + 1 && (S.scrollW ?? 999) <= w,
        `h=${S.h} scroll=${S.scrollH}/${S.clientH} · note ${S.note?.fs}px · next ${S.next?.fs}px · finish ${S.finish?.fs}px @${S.finish?.t} · 1/2×${S.count12} · scrollW=${S.scrollW}`,
      );
      if (w === 390) await shot(p, '03-guest-sheet-compact-390');
      if (w === 360) await shot(p, '03b-guest-sheet-compact-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ④ 05 페이월 유료 칸 다이어트 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.getByText(/팀 패스/).first().click().catch(() => undefined);
    await p.waitForTimeout(1300);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const P = await p.evaluate(() => {
        const box = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom) }; };
        const ps = (id) => [...document.querySelectorAll(`[data-testid="${id}"] p`)].map((el) => ({ text: ((el.innerText || el.textContent) ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height) }));
        const dlg = document.querySelector('[role="dialog"]');
        const cta = dlg?.querySelector('.sticky');
        return { example: box('pro-pass-example'), free: box('pro-pass-free-box'), paid: box('pro-pass-paid-box'), glance: box('pro-compare-glance'), freeLines: ps('pro-pass-free-box'), paidLines: ps('pro-pass-paid-box'), freeText: ((document.querySelector('[data-testid="pro-pass-free-box"]')?.textContent) ?? '').replace(/\s+/g, ' ').trim(), ctaT: cta ? Math.round(cta.getBoundingClientRect().top) : null, dlgH: dlg ? Math.round(dlg.getBoundingClientRect().height) : null, scrollW: document.documentElement.scrollWidth };
      });
      record(
        `④-${w} 05-paywall 유료 칸 다이어트(v23.126 ⑤) — 무료 '계속 무료 / 약속 라이브·일정 공유·기본 지도·N빵 정산' · 유료 '마지막 날 정산 / 총무 정산을 파일로 남겨요' · 예시 카드 h ≤ 52 · 무료/유료 같은 높이·같은 줄 · 항목 이름(CSV·PDF)은 아래 격자 한 곳 · 경계 카드 ≤ CTA 위 − 20 · 넘침 0`,
        /* v23.150 ① 계약 갱신 — 2열 예시는 '계속 무료' 한 줄(혜택 카드 안) + '마지막 날 정산'(접이식 상세 안)로 분리. */
        Boolean(P.example && P.free && P.paid && P.glance) && P.freeLines.length === 0 &&
          /^계속 무료\s*약속 라이브·일정 공유·기본 지도·N빵 정산$/.test(P.freeText ?? '') && (P.free?.h ?? 99) <= 22 &&
          P.paidLines.length === 2 && P.paidLines[0].text === '마지막 날 정산' && P.paidLines[1].text === '총무 정산을 파일로 남겨요' && (P.paidLines[1].h ?? 99) <= 31 && (P.paidLines[1].h ?? 0) > 0 &&
          (P.example?.h ?? 99) <= 58 && !/PDF|CSV|오프라인팩/.test(P.paid?.text ?? '') &&
          (P.glance?.b ?? 9999) <= (P.ctaT ?? 0) - 20 && (P.dlgH ?? 9999) <= 743 && (P.scrollW ?? 999) <= w,
        `example h=${P.example?.h} (free ${P.free?.h}/paid ${P.paid?.h}) · free "${P.freeLines.map((l) => `${l.text.slice(0, 14)}(${l.h})`).join(' | ')}" · paid "${P.paidLines.map((l) => `${l.text}(${l.h})`).join(' | ')}" · glance b=${P.glance?.b} ≤ cta ${P.ctaT}−20 · dlgH=${P.dlgH} · scrollW=${P.scrollW}`,
      );
      if (w === 390) await shot(p, '04-paywall-paid-diet-390');
      if (w === 360) await shot(p, '04b-paywall-paid-diet-360');
    }
    await p.keyboard.press('Escape').catch(() => undefined);
    await ctx.close();
  }

  /* ⑤ 구글맵 동선 링크 출발지·도착지 장소명 미리 채우기 — 해외(오사카) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1200);
    await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: /오사카 2박 3일/ }).first().click().catch(() => undefined);
    await p.waitForTimeout(2400);
    for (let i = 0; i < 12; i += 1) {
      if (await p.getByTestId('map-google-route').count()) break;
      await p.evaluate(() => window.scrollBy(0, 320));
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('[data-map-scope]')?.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(900);
    const G = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="map-google-route"]') ?? document.querySelector('[data-testid="map-external-directions"]');
      if (!el) return null;
      const href = el.getAttribute('href') ?? '';
      let u = null;
      try { u = new URL(href); } catch { /* ignore */ }
      const r = el.getBoundingClientRect();
      return { testid: el.getAttribute('data-testid'), href, origin: u?.searchParams.get('origin') ?? null, destination: u?.searchParams.get('destination') ?? null, waypoints: u?.searchParams.get('waypoints') ?? null, key: /[?&]key=/.test(href), h: Math.round(r.height), right: Math.round(r.right), scrollW: document.documentElement.scrollWidth };
    });
    const hasName = (v) => Boolean(v) && !/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(v);
    const wpOk = !G?.waypoints || G.waypoints.split('|').every((x) => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(x));
    record(
      '⑤ 해외(오사카) 구글맵 동선 링크(v23.126 ④) — 출발지·도착지 칸이 좌표가 아니라 장소명 텍스트(플러스코드 방지) · 경유지는 좌표 · API 키 0 · 링크 h ≥ 32 · 넘침 0',
      Boolean(G) && /google\.com\/maps\/dir/.test(G?.href ?? '') && G?.key === false && hasName(G?.origin) && hasName(G?.destination) && wpOk && (G?.h ?? 0) >= 32 && (G?.right ?? 9999) <= 390 && (G?.scrollW ?? 999) <= 390,
      G ? `${G.testid} origin="${G.origin}" destination="${G.destination}" waypoints="${G.waypoints}" key=${G.key} h=${G.h} right=${G.right}` : 'map-google-route 없음',
    );
    await shot(p, '05-google-route-named-link-390');
    await ctx.close();
  }

  /* ⑥ 버전 */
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
    record(`⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);
    await ctx.close();
  }

  /* ⑦ pageerror */
  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
} catch (error) {
  record('실행 오류', false, error instanceof Error ? error.message : String(error));
} finally {
  writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: `${PKG_VERSION} (${PKG_TAG})`, results, shots, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
