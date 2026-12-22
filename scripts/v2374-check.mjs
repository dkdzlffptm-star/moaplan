/**
 * v23.74 화면 검증 (데모, 390×844·360×800)
 *   ① 샘플 견본 모달 CTA 축약 '무료로 써 보기' — 390/360px에서 버튼 안 여백 확보 · 한 줄 · 같은 행
 *   ② 게스트 저장 시트 — 하단 카카오 고지 상자(guest-sheet-kakao) 제거 · 데모에서는 이관 없음 고지를
 *      단계 아래 안내(steps-note)가 맡는다 · h ≤ 743 · 내부 스크롤 0(높이 여유 확인)
 *   ③ 빈 일정 Day 탭 마이크로 안내(day-tab-empty-guide) — Day 탭 바로 아래 · 가로 넘침 0 · 기존 CTA 위계 유지
 *   ④ 해외 장소 입력 시트 메모 예시 형식 — placeholder '예) 영업시간 10:00–22:00 · 평점 4.5' · 힌트에 예시 병기
 *   ⑤ 페이월 CTA '30일 체험 켜기' — 아래 한 줄 '지금 무료 · 실결제 없음' 칩 + '정식 요금은 출시 때 따로 안내'
 *   ⑥ 버전 0.8.74 (v23.74) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2374
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2374');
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
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(240);
  await p.screenshot({ path: file });
  shots.push(file);
};
const shotKeep = async (p, name) => {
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
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ③ 빈 일정 Day 탭 마이크로 안내 — 먼저 새 빈 일정을 만든다 */
  const startNew = (await p.getByTestId('home-start-new').count()) ? p.getByTestId('home-start-new') : p.getByTestId('home-new-plan');
  if (await startNew.count()) {
    await startNew.first().click().catch(() => undefined);
    await p.waitForTimeout(1500);
    if (await p.getByTestId('newplan-quickcity-osaka').count()) {
      await p.getByTestId('newplan-quickcity-osaka').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    } else if (await p.getByTestId('newplan-manual').count()) {
      await p.getByTestId('newplan-manual').click().catch(() => undefined);
      await p.waitForTimeout(1000);
    }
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
    const guide = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="day-tab-empty-guide"]');
      const strip = document.querySelector('[data-testid="plan-tab-all"]')?.closest('div');
      const tab = document.querySelector('[data-testid="plan-tab-all"]');
      const add = document.querySelector('[data-testid="timeline-add-first"]');
      if (!el) return { present: false, body: (document.querySelector('.empty-art')?.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 180), scrollW: document.documentElement.scrollWidth };
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const st = strip?.getBoundingClientRect();
      const tb = tab?.getBoundingClientRect();
      const ar = add?.getBoundingClientRect();
      return {
        present: true,
        text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
        w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right),
        fs: parseFloat(cs.fontSize), lines: Math.round(r.height / (parseFloat(cs.lineHeight) || 15)),
        tabBottom: tb ? Math.round(tb.bottom) : null, stripBottom: st ? Math.round(st.bottom) : null,
        addTop: ar ? Math.round(ar.top) : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `③ ${w}px — v23.80 빈 일정 Day 탭 안내 줄 제거(3자 공통 밀도 정리) · 빈 카드 설명에 날짜별 타임라인 흡수 · 넘침 0`,
      guide.present === false && /날짜별 시간순 타임라인/.test(guide.body ?? '') && (guide.scrollW ?? 999) <= w,
      guide.present ? `안내 줄 남음 "${guide.text}"` : `안내 줄 0 · 카드 설명 "${guide.body}"`,
    );
    if (w === 390) await shotKeep(p, '01-empty-day-guide');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(400);
  /* 장소가 생기면 마이크로 안내는 사라진다 — 메모 추가로 확인 */
  const memoAdd = p.getByTestId('memo-add-empty');
  if (await memoAdd.count()) {
    await memoAdd.click().catch(() => undefined);
    await p.waitForTimeout(900);
    const input = p.locator('[role="dialog"] textarea, [role="dialog"] input[type="text"]').first();
    if (await input.count()) {
      await input.fill('안내 확인용 메모').catch(() => undefined);
      await p.waitForTimeout(200);
      const saveBtn = p.locator('[role="dialog"] button', { hasText: /저장|추가|담기|완료/ }).last();
      if (await saveBtn.count()) await saveBtn.click().catch(() => undefined);
      await p.waitForTimeout(1200);
    }
  }
  const guideAfter = await p.evaluate(() => ({
    hasItems: Boolean(document.querySelector('[data-testid="timeline-item"], [data-testid^="timeline-item-"], .timeline-item, [data-testid="timeline-summary"]')),
    guide: Boolean(document.querySelector('[data-testid="day-tab-empty-guide"]')),
  }));
  record(
    '③ 항목이 생기면(요약 줄 표시) Day 탭 마이크로 안내는 사라진다',
    guideAfter.hasItems && guideAfter.guide === false,
    `hasItems=${guideAfter.hasItems} guide=${guideAfter.guide}`,
  );

  /* ① 샘플 견본 모달 CTA 축약 — 데모 일정 '성수동' */
  await openPlan(p, /성수동/);
  const splitTab = p.getByTestId('plan-subtab-split');
  if (await splitTab.count()) {
    await splitTab.click().catch(() => undefined);
    await p.waitForTimeout(1300);
  }
  const splitBtn = p.getByTestId('report-sample-preview');
  if (await splitBtn.count()) {
    await splitBtn.evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => undefined);
    await p.waitForTimeout(300);
    await splitBtn.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const cta = await p.evaluate(() => {
      const one = (id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const tn = [...el.childNodes].find((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
        let tw = null;
        let tr = null;
        if (tn) {
          const rg = document.createRange();
          rg.selectNodeContents(tn);
          const rr = rg.getBoundingClientRect();
          tw = Math.round(rr.width);
          tr = { left: Math.round(rr.left), right: Math.round(rr.right), top: Math.round(rr.top), bottom: Math.round(rr.bottom) };
        }
        return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), bg: cs.backgroundColor, tw, tr, padR: tr ? Math.round(r.right - tr.right) : null };
      };
      return { modal: Boolean(document.querySelector('[data-testid="sample-preview-sheet"]')), done: one('sample-preview-done'), tryPass: one('sample-preview-try-pass'), trial: one('pro-trial-start'), scrollW: document.documentElement.scrollWidth };
    });
    record(
      `① ${w}px — 샘플 모달 CTA '30일 체험 켜기' — 닫기와 나란히(같은 행 · 40px 이상) · 한 줄 · 오른쪽 여백 16px 이상` /* v23.108 ① */,
      cta.modal && Boolean(cta.done && cta.tryPass) && /닫기/.test(cta.done?.text ?? '') && /30일 체험 켜기/.test(cta.tryPass?.text ?? '') && !/팀 패스/.test(cta.tryPass?.text ?? '') && !/무료로 써 보기/.test(cta.tryPass?.text ?? '') && Math.abs((cta.done?.top ?? 0) - (cta.tryPass?.top ?? 99)) <= 2 && (cta.done?.h ?? 0) >= 40 && (cta.tryPass?.h ?? 0) >= 40 && (cta.tryPass?.h ?? 0) <= 44 && (cta.tryPass?.tr?.bottom ?? 99) - (cta.tryPass?.tr?.top ?? 0) <= 20 && (cta.tryPass?.padR ?? 0) >= 16 && (cta.tryPass?.right ?? 999) <= w && cta.scrollW <= w,
      cta.tryPass ? `닫기 ${cta.done?.w}×${cta.done?.h} · CTA ${cta.tryPass?.w}×${cta.tryPass?.h} "${cta.tryPass?.text}" 글자폭 ${cta.tryPass?.tw} · 오른쪽 여백 ${cta.tryPass?.padR}px` : 'CTA 없음',
    );
    if (w === 390) await shotKeep(p, '02-sample-cta-short');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ⑤ 페이월 CTA '30일 체험 켜기' */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  const pass = p.getByText(/팀 패스/).first();
  if (await pass.count()) {
    await pass.click().catch(() => undefined);
    await p.waitForTimeout(1200);
  }
  const paywall = await p.evaluate(() => {
    const one = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), right: Math.round(r.right) };
    };
    return { pro: Boolean(document.querySelector('[data-testid="pro-positioning"]')), cta: one('pro-trial-start'), chip: one('pro-cta-beta-chip'), note: one('pro-beta-note'), scrollW: document.documentElement.scrollWidth };
  });
  record(
    "⑤ 페이월 CTA — '30일 체험 켜기' · 아래 칩 '지금 무료 · 실결제 없음' + '정식 요금은 출시 때 따로 안내' 유지",
    paywall.pro && /30일 체험 켜기/.test(paywall.cta?.text ?? '') && /지금 무료/.test(paywall.chip?.text ?? '') && /실결제 없음/.test(paywall.chip?.text ?? '') && /누르면 30일 기능이 바로 켜져요/.test(paywall.note?.text ?? '') && (paywall.cta?.right ?? 999) <= 390 && paywall.scrollW <= 390,
    paywall.cta ? `CTA "${paywall.cta.text}" ${paywall.cta.w}×${paywall.cta.h} · 칩 "${paywall.chip?.text}" · 고지 "${paywall.note?.text}"` : '페이월 없음',
  );
  await shotKeep(p, '03-paywall-trial-cta');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(600);

  /* ② 게스트 저장 시트(데모) — 하단 카카오 상자 제거 · 내부 스크롤 0 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  const warn = p.getByTestId('guest-warning-toggle');
  if (await warn.count()) {
    await warn.first().click().catch(() => undefined);
    await p.waitForTimeout(600);
  }
  const info = p.getByTestId('me-guest-save-info');
  if (await info.count()) {
    await info.first().click().catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const sheet = await p.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"]');
    const steps = document.querySelector('[data-testid="guest-sheet-steps"]');
    const note = document.querySelector('[data-testid="guest-sheet-steps-note"]');
    if (!dlg || !steps) return { dlg: false };
    const r = dlg.getBoundingClientRect();
    return {
      dlg: true,
      steps: (steps.innerText ?? '').replace(/\s+/g, ' ').trim(),
      note: (note?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      kakaoBox: Boolean(document.querySelector('[data-testid="guest-sheet-kakao"]')),
      loginNote: Boolean(document.querySelector('[data-testid="guest-sheet-login-note"]')),
      demoNote: Boolean(document.querySelector('[data-testid="guest-sheet-demo-note"]')),
      h: Math.round(r.height),
      scrollH: dlg.scrollHeight,
      clientH: dlg.clientHeight,
      scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    '② 게스트 저장 시트(데모) — 하단 카카오 고지 상자 제거 · 이관 없음 고지는 단계 아래 안내가 맡는다 · h ≤ 743 · 내부 스크롤 0',
    sheet.dlg === true && sheet.kakaoBox === false && /로그인 → 복원까지 해야 이 계정에 남아요/.test(sheet.note ?? '') && /1\/2 백업 저장/.test(sheet.steps ?? '') && (sheet.scrollH ?? 9999) <= (sheet.clientH ?? 0) + 1 && (sheet.h ?? 9999) <= 743 && sheet.scrollW <= 390,
    sheet.dlg ? `시트 h=${sheet.h} · scrollH=${sheet.scrollH}/${sheet.clientH} · kakaoBox=${sheet.kakaoBox} · loginNote=${sheet.loginNote} · demoNote=${sheet.demoNote} · "${sheet.note}"` : '시트 없음',
  );
  await shotKeep(p, '04-guest-sheet-demo');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(500);

  /* ④ 해외 장소 입력 시트 — 메모 예시 형식 안내(placeholder + 힌트) */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1400);
  await openPlan(p, /오사카/);
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(600);
  const addPlace = (await p.getByTestId('timeline-add-place').count()) ? p.getByTestId('timeline-add-place').first() : p.getByTestId('timeline-add-first').first();
  if (await addPlace.count()) {
    await addPlace.scrollIntoViewIfNeeded().catch(() => undefined);
    await addPlace.click().catch(() => undefined);
    await p.waitForTimeout(1500);
  }
  const customBtn = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await customBtn.count()) {
    await customBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    await customBtn.click().catch(() => undefined);
    await p.waitForTimeout(900);
  }
  const memo = await p.evaluate(() => {
    const m = document.querySelector('#place-memo');
    const el = document.querySelector('[data-testid="place-memo-overseas-hint"]');
    if (!m) return { memo: false };
    const r = m.getBoundingClientRect();
    const hr = el?.getBoundingClientRect();
    return {
      memo: true,
      placeholder: m.getAttribute('placeholder') ?? '',
      text: (el?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      hint: Boolean(el), hintTop: hr ? Math.round(hr.top) : null, memoBottom: Math.round(r.bottom), memoRight: Math.round(r.right),
      h: Math.round(r.height), hintH: hr ? Math.round(hr.height) : null, scrollW: document.documentElement.scrollWidth,
    };
  });
  record(
    "④ 해외 장소 입력 시트 — 메모 칸 placeholder 예시 형식('예) 영업시간 10:00–22:00') + 힌트에 같은 예시 병기",
    memo.memo && /영업시간 10:00–22:00/.test(memo.placeholder ?? '') && /평점/.test(memo.placeholder ?? '') && memo.hint && /예: 영업시간 10:00–22:00/.test(memo.text ?? '') && /현지어 주소/.test(memo.text ?? '') && (memo.memoRight ?? 999) <= 390 && memo.scrollW <= 390,
    memo.memo ? `placeholder="${memo.placeholder}" · 힌트 h=${memo.hintH} · "${memo.text.slice(0, 70)}"` : '메모 칸 없음',
  );
  await shotKeep(p, '05-overseas-memo-example');
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ⑥ 버전 */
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
  record(
    `⑥ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`,
    versionText.includes(`${PKG_VERSION} (${PKG_TAG})`),
    `${PKG_VERSION} (${PKG_TAG})`,
  );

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
console.log(`\n==== v23.74 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
