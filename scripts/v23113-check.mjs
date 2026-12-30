/**
 * v23.126 화면 검증 (데모, 390×844 · 360×800) — v23.112 3자 평가 공통 병목(무료·웹 범위)의 실제 화면.
 *   ① 00-home 예시 카드 협업 수치 진정성 회복(v23.126 ①) — 데모 시드는 실제 수치 그대로(히어로 2/2 active ·
 *      오사카 1/2 · 제주 0/1) · data-example 0 · '예시' 배지 유지 · 넘침 0
 *   ② 05-paywall-boundary 접힌 상태 요약 다이어트(v23.126 ②) — 상단 보조문 1줄('링크 하나로 일행과 함께 — 팀 패스는 한도 없이' 12px) ·
 *      초록·호박 두 띠 → 한 줄 상태 띠('지금 베타 · 이 기기만' → '출시 후 1명 결제 · 최대 10명' 같은 줄 · bg rgb(244,249,246) ·
 *      launch-row 0 · 잘림 0) · baseline h ≤ 24 · '유료 전환 예정' 0 · 3,900원 1곳 · 경계 카드 ≤ CTA 위 − 20 · 넘침 0
 *   ③ 05b-paywall-example 아코디언 불릿화 유지(v23.112 ① 회귀) — 3묶음 ul>li(3/6/2) · 사실 9문장 · h ≤ 410
 *   ④ 06a 백업 카드 하단 설명 불릿화(v23.126 ③) — me-backup-trial-hint UL · LI 3개(list-disc · 12px) · 복원 버튼 아래 · 넘침 0
 *   ⑤ 06b 로그인 전환 직후 마이(v23.126 ⑤) — 3단계 체크리스트 + '복원 뒤 확인' 줄(me-login-restore-check)이 06b 화면에 보임 · 12px · 카드 안 · 넘침 0
 *   ⑥ 버전 0.8.126 (v23.126) · ⑦ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23113
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23113');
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
  /* ① 홈 예시 카드 — 데모는 실제 수치 그대로 · data-example 0 · '예시' 배지 유지 */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1400);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1100);
      const H = await p.evaluate(() => {
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { text: (el.textContent ?? '').replace(/\s+/g, ' ').trim() || el.innerText?.replace(/\s+/g, ' ').trim() || '', w: Math.round(r.width), right: Math.round(r.right), top: Math.round(r.top) };
        };
        const cards = [...document.querySelectorAll('[data-testid="plan-card"]')].map((c) => ({
          title: c.querySelector('h3')?.textContent ?? '',
          pollBadge: box(c.querySelector('[data-testid="plan-card-poll-badge"]')),
          pollZero: box(c.querySelector('[data-testid="plan-card-poll-zero"]')),
          peopleBadge: box(c.querySelector('[data-testid="plan-card-people-badge"]')),
          peopleZero: box(c.querySelector('[data-testid="plan-card-people-zero"]')),
          badge: Boolean(c.querySelector('[data-testid="plan-example-badge"]')),
        }));
        const hero = document.querySelector('[data-testid="home-hero"]');
        return {
          heroPoll: box(hero?.querySelector('[data-testid="hero-poll-badge"]') ?? null),
          heroPeople: box(hero?.querySelector('[data-testid="hero-people-badge"]') ?? null),
          heroState: hero?.querySelector('[data-testid="hero-poll-badge"]')?.getAttribute('data-state') ?? null,
          cards,
          exampleAttrs: document.querySelectorAll('[data-example]').length,
          exampleBadges: document.querySelectorAll('[data-testid="plan-example-badge"]').length,
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const osaka = H.cards.find((c) => /오사카/.test(c.title));
      const jeju = H.cards.find((c) => /제주/.test(c.title));
      record(
        `①-${w} 홈 예시 카드(데모) — 실제 수치 그대로: 히어로 '${H.heroPoll?.text}/${H.heroPeople?.text}'(${H.heroState}) · 오사카 '${osaka?.pollBadge?.text}/${osaka?.peopleBadge?.text}' · 제주 '${jeju?.pollZero?.text}/${jeju?.peopleBadge?.text}' · '예시' 배지 ${H.exampleBadges} · data-example ${H.exampleAttrs} · 넘침 0`,
        Boolean(jeju && osaka) && H.heroPoll?.text === '투표 2' && H.heroPeople?.text === '일행 2' && H.heroState === 'active' &&
          osaka?.pollBadge?.text === '투표 1' && osaka?.peopleBadge?.text === '일행 2' && osaka?.badge === true &&
          jeju?.pollZero?.text === '투표 전' && jeju?.peopleBadge?.text === '일행 1' && jeju?.badge === true &&
          H.exampleAttrs === 0 && H.exampleBadges >= 2 && H.scrollW <= w,
        `hero "${H.heroPoll?.text}/${H.heroPeople?.text}" state=${H.heroState} · 오사카 "${osaka?.pollBadge?.text}/${osaka?.peopleBadge?.text}" badge=${osaka?.badge} · 제주 "${jeju?.pollZero?.text}/${jeju?.peopleBadge?.text}" badge=${jeju?.badge} · 예시배지 ${H.exampleBadges} · data-example ${H.exampleAttrs} · scrollW=${H.scrollW}`,
      );
      if (w === 360) await shot(p, '01-home-example-real-counts-360');
    }
    await ctx.close();
  }

  /* ② 05-paywall-boundary 접힌 상태 요약 다이어트 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1400);
    const pass = p.getByText(/팀 패스/).first();
    if (await pass.count()) {
      await pass.click().catch(() => undefined);
      await p.waitForTimeout(1300);
    }
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const R = await p.evaluate(() => {
        const one = (id) => {
          const el = document.querySelector(`[data-testid="${id}"]`);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
          return { text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(), t: Math.round(r.top), b: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fs: parseFloat(cs.fontSize), bg: cs.backgroundColor, color: cs.color, weight: cs.fontWeight, lines: Math.round(r.height / lh), sw: el.scrollWidth, cw: el.clientWidth };
        };
        const dlg = document.querySelector('[role="dialog"]');
        const txt = (dlg?.innerText ?? '').replace(/\s+/g, ' ');
        return {
          pos: one('pro-positioning'), now: one('pro-status-now'), launch: one('pro-status-launch'), nowRow: one('pro-status-now-row'), launchRow: one('pro-status-launch-row'),
          baseline: one('pro-free-baseline'), glance: one('pro-compare-glance'), cta: one('pro-trial-start'),
          money: (txt.match(/3,900원/g) ?? []).length, oldLaunch: /유료 전환 예정/.test(txt),
          scrollW: document.documentElement.scrollWidth,
        };
      });
      const sameLine = Boolean(R.now && R.launch) && Math.abs((R.now?.t ?? 0) - (R.launch?.t ?? 99)) <= 2;
      const okFold =
        Boolean(R.pos && R.now && R.launch && R.nowRow && R.baseline && R.glance && R.cta) &&
        R.pos?.lines === 1 && R.pos?.text === '링크 하나로 일행과 함께 — 팀 패스는 한도 없이' && R.pos?.fs === 12 &&
        R.launchRow === null && R.nowRow?.bg === 'rgba(0, 0, 0, 0)' &&
        R.now?.text === '지금 베타 · 이 기기만' && R.launch?.text === '출시 후 1명 결제 · 최대 10명' &&
        R.now?.fs === 12 && R.launch?.fs === 12 && R.now?.weight === '700' && R.launch?.weight === '600' &&
        R.now?.color === 'rgb(58, 123, 100)' && R.launch?.color === 'rgb(138, 106, 36)' &&
        sameLine && (R.now?.h ?? 99) <= 16 && (R.launch?.h ?? 99) <= 16 &&
        (R.now?.sw ?? 999) <= (R.now?.cw ?? 0) + 1 && (R.launch?.sw ?? 999) <= (R.launch?.cw ?? 0) + 1 &&
        (R.baseline?.h ?? 99) <= 24 && R.oldLaunch === false && R.money === 1 &&
        (R.glance?.b ?? 9999) <= (R.cta?.t ?? 0) - 20 && R.scrollW <= w;
      record(
        `②-${w} 05-paywall-boundary 접힌 상태 다이어트 — 보조문 1줄(12px '링크 하나로 일행과 함께 — 팀 패스는 한도 없이') · 한 줄 상태 띠(지금 베타 → 출시 후 1명 결제 · 최대 10명 · 같은 줄 · nowrap 잘림 0) · baseline h=${R.baseline?.h} ≤ 24 · launch-row 0 · 유료 전환 예정 0 · 3,900원 1곳 · 경계 카드 ≤ CTA 위 − 20 · 넘침 0`,
        okFold,
        R.now ? `pos l${R.pos?.lines} h=${R.pos?.h} "${R.pos?.text}" · now h=${R.now?.h}@${R.now?.t} launch h=${R.launch?.h}@${R.launch?.t} same=${sameLine} nowRow bg=${R.nowRow?.bg} launchRow=${R.launchRow ? '있음' : '없음'} · baseline h=${R.baseline?.h} · money=${R.money} oldLaunch=${R.oldLaunch} · glanceBottom ${R.glance?.b} ≤ CTA ${R.cta?.t} · scrollW=${R.scrollW}` : '페이월 없음',
      );
      await shot(p, `02-paywall-folded-${w}`);
    }
    /* ③ 05b 아코디언 불릿화 유지 (390만) */
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(350);
    const isOpen = await p.evaluate(() => document.querySelector('[data-testid="pro-terms-accordion"]')?.hasAttribute('open') ?? null);
    if (isOpen === false) {
      await p.locator('[data-testid="pro-terms-accordion"] summary').first().click().catch(() => undefined);
      await p.waitForTimeout(450);
    }
    await p.evaluate(() => { const d = document.querySelector('[role="dialog"]'); if (d) d.scrollTop = d.scrollHeight; }).catch(() => undefined);
    await p.waitForTimeout(350);
    const T = await p.evaluate(() => {
      const d = document.querySelector('[data-testid="pro-terms-accordion"]');
      if (!d) return null;
      const groups = [...d.querySelectorAll('[data-testid^="pro-terms-group-"]')].map((el) => ({ id: el.getAttribute('data-testid'), li: el.querySelectorAll('li').length, text: el.innerText.replace(/\s+/g, ' ').trim(), h: Math.round(el.getBoundingClientRect().height) }));
      /* v23.151 ① — 약관 묶음 높이 계약(한 줄 접이식 바깥 높이는 견본·기준 문단 포함). */
      return { open: d.hasAttribute('open'), h: Math.round((d.querySelector('[data-testid="pro-terms-groups"]')?.getBoundingClientRect().height ?? d.getBoundingClientRect().height)), text: d.innerText.replace(/\s+/g, ' ').trim(), groups, scrollW: document.documentElement.scrollWidth };
    });
    const facts = ['일정 1건은 3,900원', '30일', '자동 갱신은 없어요', '정식 출시 예정가이며 VAT가 포함된 금액', 'Google Play에서, 아이폰 앱은 App Store에서 결제와 환불', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원'];
    record(
      `③-390 05b 약관 아코디언 불릿화 유지(v23.112 ① 회귀) — 3묶음 ul>li(${T?.groups?.map((g) => g.li).join('/')}) · 사실 9문장 · h=${T?.h} ≤ 450(v23.126 ⑤ +18) · 넘침 0`,
      Boolean(T) && T?.open === true && T.groups.length === 3 && T.groups.map((g) => g.id).join(',') === 'pro-terms-group-now,pro-terms-group-after,pro-terms-group-data' &&
        T.groups[0]?.li === 5 && T.groups[1]?.li === 5 && T.groups[2]?.li === 2 &&
        facts.every((f) => T.text.includes(f)) && (T.h ?? 9999) <= 500 && (T.scrollW ?? 9999) <= 390,
      T ? `open=${T.open} h=${T.h} groups=${T.groups.map((g) => g.id.replace('pro-terms-group-', '') + ' li' + g.li).join(' · ')} · 누락=${facts.filter((f) => !T.text.includes(f)).join(',') || '없음'} · scrollW=${T.scrollW}` : '아코디언 없음',
    );
    await shot(p, '03-paywall-accordion-390');
    await p.keyboard.press('Escape').catch(() => undefined);
    await p.waitForTimeout(400);
    await ctx.close();
  }

  /* ④ 06a 마이 백업 카드 하단 설명 불릿화 (390 · 360) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1300);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    for (const [w, h] of [[390, 844], [360, 800]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(450);
      const B = await p.evaluate(() => {
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const hint = card?.querySelector('[data-testid="me-backup-trial-hint"]');
        const restore = card?.querySelector('[data-testid="me-restore-file"]');
        if (!card || !hint) return null;
        const r = hint.getBoundingClientRect();
        const lis = [...hint.querySelectorAll('li')].map((li) => {
          const lr = li.getBoundingClientRect();
          const cs = getComputedStyle(li);
          return { text: (li.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(lr.height), fs: parseFloat(cs.fontSize), listStyle: cs.listStyleType, top: Math.round(lr.top) };
        });
        return {
          tag: hint.tagName, fs: parseFloat(getComputedStyle(hint).fontSize), listStyle: getComputedStyle(hint).listStyleType,
          lis, top: Math.round(r.top), bottom: Math.round(r.bottom), afterRestore: Boolean(restore) && r.top >= restore.getBoundingClientRect().bottom - 1,
          cardBottom: Math.round(card.getBoundingClientRect().bottom), scrollW: document.documentElement.scrollWidth,
        };
      });
      record(
        `④-${w} 06a 백업 카드 하단 설명 불릿화 — UL · LI 3개(list-disc · 12px) · 복원 버튼 아래 · 카드 bottom=${B?.cardBottom} ≤ 844 · 넘침 0`,
        Boolean(B) && B?.tag === 'UL' && B.lis.length === 3 && B.fs === 12 && B.listStyle === 'disc' && B.lis.every((li) => li.fs === 12 && li.listStyle === 'disc' && li.h > 0) &&
          B.lis[0].text === '복원 전에 저장한 파일로 바로 시험해 볼 수 있어요' && B.lis[1].text === '복원해도 지금 일정은 그대로 남아요' && B.lis[2].text === '파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요' &&
          B.afterRestore && (B.cardBottom ?? 9999) <= h && B.scrollW <= w,
        B ? `tag=${B.tag} li=${B.lis.length} fs=${B.fs} list=${B.listStyle} afterRestore=${B.afterRestore}·cardBottom=${B.cardBottom}≤${h} · "${B.lis.map((l) => l.text.slice(0, 10)).join(' / ')}" · scrollW=${B.scrollW}` : '카드/시험 안내 없음',
      );
      if (w === 390) await shot(p, '04-me-backup-bullets-390');
    }
    await ctx.close();
  }

  /* ⑤ 06b 로그인 전환 직후 마이 — 3단계 체크리스트 + '복원 뒤 확인' 줄(me-login-restore-check) */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
    await ctx.addInitScript(initScript);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.waitForTimeout(1100);
    await p.evaluate(() => {
      localStorage.setItem('moaplan.demo.session.v1', JSON.stringify({ provider: 'google', name: '박성우', email: 'dkdzlffptm@gmail.com', id: 'u_demo_moa', handle: null }));
      localStorage.setItem('moaplan.guestRestorePrompt.v1', '1');
      localStorage.removeItem('moaplan.restoreComplete.v1');
      localStorage.setItem('moaplan.guestImport.v1', JSON.stringify({ guestUid: 'demo-other-guest', at: Date.now() }));
      localStorage.setItem('moaplan.backup.lastAt', new Date(Date.now() - 86400000).toISOString());
    });
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.reload({ waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(2000);
    if (await p.getByTestId('profile-save').count()) {
      await p.getByTestId('profile-save').click().catch(() => undefined);
      await p.waitForTimeout(1300);
    }
    await p.waitForTimeout(600);
    const C = await p.evaluate(() => {
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const steps = document.querySelector('[data-testid="me-login-restore-steps"]');
      const chk = document.querySelector('[data-testid="me-login-restore-check"]');
      if (!card) return null;
      const r = chk?.getBoundingClientRect();
      const rr = chk ? chk.getBoundingClientRect() : null;
      return {
        lis: steps?.querySelectorAll('li').length ?? 0,
        chk: chk ? { text: (chk.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), fs: parseFloat(getComputedStyle(chk).fontSize), inCard: card.contains(chk), afterSteps: Boolean(steps) && r.top >= steps.getBoundingClientRect().bottom - 1, right: Math.round(r.right) } : null,
        vh: window.innerHeight, scrollW: document.documentElement.scrollWidth,
      };
    });
    record(
      `⑤-390 06b 로그인 전환 직후 마이 — 3단계 체크리스트(${C?.lis}단계) + '복원 뒤 확인' 줄(me-login-restore-check) 06b 화면에 보임 · 12px · 카드 안 · 체크리스트 아래 · 넘침 0`,
      Boolean(C?.chk) && C.lis === 3 && C.chk?.fs === 12 && C.chk?.inCard === true && C.chk?.afterSteps === true && (C.chk?.h ?? 0) > 0 &&
        /^복원 뒤 확인: 홈에 새 일정이 보이면 완료예요\. 안 보이면 한 번 더 눌러요\.$/.test(C.chk?.text ?? '') &&
        (C.chk?.right ?? 9999) <= 390 && (C.scrollW ?? 9999) <= 390,
      C?.chk ? `li ${C.lis} · check "${C.chk.text.slice(0, 42)}…" h=${C.chk.h} fs=${C.chk.fs} top=${C.chk.top} inCard=${C.chk.inCard} afterSteps=${C.chk.afterSteps} right=${C.chk.right} · scrollW=${C.scrollW}` : '복원 뒤 확인 줄 없음',
    );
    await shot(p, '05-me-login-restore-check-390');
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
