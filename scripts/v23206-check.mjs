/**
 * v23.206 화면 검증 (데모 빌드 · 390×844 · 360×800) — 모아플랜 디자인·UI 개편 73탄(v23.206).
 *   v23.206 신규 — ① 세 번째 백업 권유 한 줄 요약(띠 2줄 48px 유지 · '3회' 알약 · 시각 HH:MM:SS) ② 탭바 위 스크롤 페이드(nav-scroll-fade)
 *   ③ 복원 실패 원인별 인라인 경고(me-restore-error · parse/foreign/newer-version/bad-data/empty/invalid · role=alert · 안전 복귀 · × 닫기 · 데이터 무변)
 *   ① 마이 버전 0.8.206 (v23.206)
 *   ② 준비물 탭 회귀 — 진입 직후 live-hint 0 · scroll-mt 104px · 완료 줄 안 잘림 · 삭제 → 실행 취소 복귀
 *   ③ 타임라인 스크롤 뒤 준비물 탭 전환 → scrollY 0 · 진행 카드 온전 · 타임라인 live-hint 그대로(회귀)
 *   ④ 06a 백업 성공 — 헤더·배너·'지우기:' 줄을 덮던 상단 토스트 0 · 백업·복원 카드 직상단 인라인 알림 띠
 *      data-testid=me-backup-notice (role=status · data-placement=inline · rounded-2xl · × 닫기) ·
 *      헤더/배너/제목 줄/요약/프로필/카드/버튼 겹침 0 · '(예시 포함)' 문구 · '숙소 비번' nbsp · '·' 행두 0 · 배지 유지
 *      × 닫기 → 사라짐 · 다시 백업 → 갱신 · 5.4초 뒤 자동 숨김
 *   ⑤ 360px — 인라인 알림 띠 3줄(행두 '·' 0 · '보관함 / 3개' 분리 0) · 헤더/배너/요약/카드/버튼 겹침 0 ·
 *      17 알약 두 줄·행말 '·' 0 · 준비물 진행 카드 온전(실제 스크롤 scrollY > 0) · 넘침 0
 *   ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23203
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23206');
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
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(150);
  await p.screenshot({ path: path.join(OUT, `${name}.png`) });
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
async function enterGuest(p) {
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(700);
  const enter = p.getByRole('button', { name: /둘러보기|게스트로 시작|체험/ }).first();
  if (await enter.count()) { await enter.click().catch(() => undefined); await p.waitForTimeout(1400); }
  if (await p.getByTestId('profile-save').count()) { await p.getByTestId('profile-save').click().catch(() => undefined); await p.waitForTimeout(2000); }
  for (let i = 0; i < 25; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await p.waitForTimeout(500);
}
async function openPlan(p) {
  await p.getByTestId('plan-card').first().click().catch(() => undefined);
  await p.waitForTimeout(1600);
  for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('plan-subtab-checklist').count()) break; await p.waitForTimeout(300); }
}
/** 준비물 탭 상태 — 헤더 bottom · 진행 카드/완료 줄 위치 · live-hint 유무 · scroll-mt · slack */
const checklistState = (p) => p.evaluate(() => {
  const hdr = document.querySelector('[data-testid="plan-header"]');
  const hint = document.querySelector('[data-testid="live-hint"]');
  const prog = document.querySelector('[data-testid="checklist-progress"]');
  const root = document.querySelector('[data-checklist-undo-slack]');
  const hb = hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null;
  const pr = prog ? prog.getBoundingClientRect() : null;
  let titleRect = null;
  if (prog) {
    const el = [...prog.querySelectorAll('p')].find((x) => /완료/.test(x.innerText ?? ''));
    if (el) { const r = el.getBoundingClientRect(); titleRect = { top: Math.round(r.top), bottom: Math.round(r.bottom) }; }
  }
  return {
    scrollY: Math.round(window.scrollY),
    headerBottom: hb, headerH: hdr ? Math.round(hdr.getBoundingClientRect().height) : null,
    hint: Boolean(hint),
    progressTop: pr ? Math.round(pr.top) : null, progressBottom: pr ? Math.round(pr.bottom) : null,
    titleRect,
    titleClearPx: titleRect && hb !== null ? titleRect.top - hb : null,
    cardClearPx: pr && hb !== null ? Math.round(pr.top) - hb : null,
    slack: root?.getAttribute('data-checklist-undo-slack') ?? null,
    scrollMarginTop: root ? getComputedStyle(root).scrollMarginTop : null,
    progressText: prog ? (prog.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
    sw: document.documentElement.scrollWidth, vw: window.innerWidth,
  };
});
/** 06a 백업 카드 + 인라인 알림 띠(me-backup-notice) 상태 */
const backupState = (p) => p.evaluate(() => {
  const n = document.querySelector('[data-testid="me-backup-notice"]');
  const t = document.querySelector('[data-testid="toast"]');
  const card = document.querySelector('[data-testid="me-backup-card"]');
  const badge = document.querySelector('[data-testid="me-last-backup"]');
  const hdr = document.querySelector('header');
  const profile = document.querySelector('[data-testid="me-profile-card"]');
  const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
  const banner = document.querySelector('[data-testid="guest-save-warning"]');
  const bannerToggle = document.querySelector('[data-testid="guest-warning-toggle"]');
  const note = document.querySelector('[data-testid="me-storage-note"]');
  const btns = [...(card?.querySelectorAll('button') ?? [])].map((b) => { const r = b.getBoundingClientRect(); return { t: (b.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 24), top: Math.round(r.top), bottom: Math.round(r.bottom) }; });
  let lines = [];
  let spanInfo = null;
  if (n) {
    const span = n.querySelector('span.flex-1');
    if (span) {
      const lineList = [];
      const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const txt = node.textContent ?? '';
        for (let i = 0; i < txt.length; i += 1) {
          const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
          const rc = rg.getBoundingClientRect();
          if (!rc.height) { rg.detach?.(); continue; }
          const top = Math.round(rc.top);
          let line = lineList.find((x) => Math.abs(x.top - top) <= 2);
          if (!line) { line = { top, text: '' }; lineList.push(line); }
          line.text += txt[i];
          rg.detach?.();
        }
      }
      lineList.sort((a, b) => a.top - b.top);
      lines = lineList.map((x) => ({ top: x.top, text: x.text.replace(/\u00A0/g, ' ').trim() }));
      const cs = getComputedStyle(span);
      spanInfo = {
        wordBreak: cs.wordBreak, textWrap: cs.textWrap,
        raw: span.textContent ?? '',
        nbspBeforeDot: /\u00A0· /u.test(span.textContent ?? ''),
        rawSpaceBeforeDot: / · /.test(span.textContent ?? ''),
        nbspWordFull: Boolean(span.textContent?.includes('숙소\u00A0비번·예약번호')),
        radius: getComputedStyle(n).borderRadius,
        position: getComputedStyle(n).position,
      };
    }
  }
  const nr = n ? n.getBoundingClientRect() : null;
  const tr = t ? t.getBoundingClientRect() : null;
  const cr = card ? card.getBoundingClientRect() : null;
  const hr = hdr ? hdr.getBoundingClientRect() : null;
  const pr = profile ? profile.getBoundingClientRect() : null;
  const navr = nav ? nav.getBoundingClientRect() : null;
  const br = badge ? badge.getBoundingClientRect() : null;
  const bnr = banner ? banner.getBoundingClientRect() : null;
  const tgr = bannerToggle ? bannerToggle.getBoundingClientRect() : null;
  const ntr = note ? note.getBoundingClientRect() : null;
  const noteSpans = note ? [...note.querySelectorAll('span')].map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }) : [];
  const overlap = (a, b) => (a && b ? Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))) : null);
  return {
    notice: n ? {
      placement: n.getAttribute('data-placement'), role: n.getAttribute('role'),
      top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height),
      pad: getComputedStyle(n).padding, lineHeight: spanInfo ? getComputedStyle(n.querySelector('span')).lineHeight : null,
      text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(),
      close: Boolean(n.querySelector('[data-testid="me-backup-notice-close"]')),
      fixedOrAbs: spanInfo?.position === 'fixed' || spanInfo?.position === 'absolute',
    } : null,
    toast: t ? { placement: t.getAttribute('data-placement'), text: (t.innerText ?? '').replace(/\s+/g, ' ').trim() } : null,
    lines, spanInfo,
    noticeVsHeader: overlap(nr, hr), noticeVsBanner: overlap(nr, bnr), noticeVsBannerToggle: overlap(nr, tgr), noticeVsNote: overlap(nr, ntr),
    noticeVsProfile: overlap(nr, pr), noticeVsCard: overlap(nr, cr),
    noticeVsBtn: nr && btns.length ? overlap(nr, { top: btns[0].top, bottom: btns[btns.length - 1].bottom }) : null,
    noticeAboveCard: nr && cr ? nr.bottom <= cr.top : null,
    header: hr ? { top: Math.round(hr.top), bottom: Math.round(hr.bottom) } : null,
    banner: bnr ? { top: Math.round(bnr.top), bottom: Math.round(bnr.bottom) } : null,
    bannerToggle: tgr ? { top: Math.round(tgr.top), bottom: Math.round(tgr.bottom) } : null,
    note: ntr ? { top: Math.round(ntr.top), bottom: Math.round(ntr.bottom) } : null,
    noteSpans,
    profile: pr ? { top: Math.round(pr.top), bottom: Math.round(pr.bottom) } : null,
    nbspWord: Boolean(spanInfo?.raw?.includes('숙소\u00A0비번')),
    card: cr ? { top: Math.round(cr.top), bottom: Math.round(cr.bottom) } : null,
    navTop: navr ? Math.round(navr.top) : null,
    badge: badge ? (badge.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
    badgeLines: badge ? badge.getClientRects().length : null,
    count: n ? n.getAttribute('data-backup-count') : null,
    rebackup: n ? n.getAttribute('data-rebackup') : null,
    pill: (() => { const pl = document.querySelector('[data-testid="me-backup-notice-count"]'); if (!pl) return null; const r = pl.getBoundingClientRect(); return { text: (pl.innerText ?? '').trim(), w: Math.round(r.width), h: Math.round(r.height), bg: getComputedStyle(pl).backgroundColor }; })(),
    time: (() => { const tm = document.querySelector('[data-testid="me-backup-notice-time"]'); if (!tm) return null; const r = tm.getBoundingClientRect(); return { text: (tm.innerText ?? '').replace(/\s+/g, ' ').trim(), display: getComputedStyle(tm).display, visible: r.width > 0 && r.height > 0 }; })(),
    buttons: btns,
    fade: (() => { const f = document.querySelector('[data-testid="nav-scroll-fade"]'); if (!f) return null; const fr = f.getBoundingClientRect(); const cs = getComputedStyle(f); return { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height), w: Math.round(fr.width), pe: cs.pointerEvents, bg: cs.backgroundImage, hidden: f.getAttribute('aria-hidden') }; })(),
    scrollY: Math.round(window.scrollY),
    sw: document.documentElement.scrollWidth, vw: window.innerWidth,
  };
});
/** 17 배너 펼침 알약 줄별 글자 */
const pillState = (p) => p.evaluate(() => {
  const el = document.querySelector('[data-testid="guest-warn-next"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const lines = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const txt = node.textContent ?? '';
    for (let i = 0; i < txt.length; i += 1) {
      const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
      const rc = rg.getBoundingClientRect();
      if (!rc.height) { rg.detach?.(); continue; }
      const top = Math.round(rc.top);
      let line = lines.find((x) => Math.abs(x.top - top) <= 2);
      if (!line) { line = { top, text: '', l: rc.left, r: rc.right }; lines.push(line); }
      line.text += txt[i];
      line.l = Math.min(line.l, rc.left); line.r = Math.max(line.r, rc.right);
      rg.detach?.();
    }
  }
  lines.sort((a, b) => a.top - b.top);
  return {
    text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
    lines: lines.map((x) => x.text.trim()),
    lineWidths: lines.map((x) => Math.round(x.r - x.l)),
    h: Math.round(r.height), top: Math.round(r.top), bottom: Math.round(r.bottom),
    sw: document.documentElement.scrollWidth, vw: window.innerWidth,
    blocks: el.querySelectorAll('span.block, span > span.block').length,
  };
});

try {
  /* ════════ 390×844 ════════ */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);

  /* ① 마이 버전 */
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
  await p.waitForTimeout(300);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(LABEL)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
  }
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(250);
  record(`① 마이 버전 — ${LABEL}`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);

  /* ⑤ 06a 백업 성공 — 인라인 알림 띠(me-backup-notice) · 배지 */
  const dlPromise = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.getByTestId('me-backup-export').first().scrollIntoViewIfNeeded().catch(() => undefined);
  await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p.waitForTimeout(250);
  await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dlPromise;
  await p.waitForTimeout(320);
  const B = await backupState(p);
  await shot(p, 'e1-me-backup-inline-notice-390');
  record('⑤-0 390 백업 성공 — 상단 토스트 0 · 백업 카드 직상단 인라인 알림 띠(role=status · inline · rounded 16px · × 닫기) · 2줄(≤52px · 행두 \'·\' 0 · \'숙소 비번·예약번호\' 한 덩어리) · \'(예시 포함)\' 문구 · 수+단위 nbsp',
    Boolean(B.notice) && B.toast === null && B.notice.placement === 'inline' && B.notice.role === 'status' && B.notice.close === true && B.notice.fixedOrAbs === false &&
      B.spanInfo?.radius === '16px' && B.lines.length === 2 && B.notice.h <= 52 && B.lines.every((l) => !l.text.startsWith('·')) &&
      !B.lines.some((l, i) => l.text.endsWith('숙소') || l.text.endsWith('·') || (i > 0 && l.text.startsWith('비번'))) && B.lines[1].text.startsWith('숙소 비번·예약번호') &&
      B.spanInfo?.nbspBeforeDot === true && B.spanInfo?.rawSpaceBeforeDot === false && B.nbspWord === true && B.spanInfo?.nbspWordFull === true &&
      /일정\u00A0\d+개\(예시 포함\)/.test(B.spanInfo?.raw ?? '') && B.spanInfo?.raw.includes('보관함\u00A03개') &&
      B.count === '1' && B.rebackup === null && B.pill === null && B.time?.visible === true && /^· \d\d:\d\d:\d\d$/.test(B.time?.text ?? '') &&
      /^일정 3개\(예시 포함\) · 장소 29곳 · 보관함 3개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요 · \d\d:\d\d:\d\d$/.test(B.notice.text),
    JSON.stringify({ notice: B.notice, lines: B.lines.map((l) => l.text), radius: B.spanInfo?.radius, count: B.count, rebackup: B.rebackup, pill: B.pill, time: B.time, raw: B.spanInfo?.raw }).slice(0, 720));
  record('⑤-1 390 인라인 알림 띠 — 헤더(0~59) 안 겹침 · 배너/제목 줄/\'보관/지우기\' 요약/프로필/06a 카드/버튼 겹침 0 · 카드 직상단(띠 bottom ≤ 카드 top) · 배지 최근 백업 방금 전 한 줄 · 넘침 0',
    Boolean(B.notice && B.card && B.banner && B.bannerToggle && B.note && B.profile && B.header) &&
      B.noticeVsHeader === 0 && B.notice.top >= B.header.bottom && B.noticeVsBanner === 0 && B.noticeVsBannerToggle === 0 && B.noticeVsNote === 0 && B.noticeVsProfile === 0 &&
      B.noticeAboveCard === true && B.noticeVsCard === 0 && B.noticeVsBtn === 0 && B.notice.bottom <= B.card.top &&
      B.noteSpans.length === 2 && B.noteSpans[1].t.startsWith('지우기: 브라우저 설정') && B.notice.top >= B.noteSpans[1].bottom &&
      B.badge === '최근 백업 방금 전' && B.badgeLines === 1 && B.scrollY === 0 && B.sw <= 390 &&
      B.notice.h <= 52 && B.card.bottom <= 700 && B.card.bottom <= (B.navTop ?? 0) - 60 && B.profile.bottom <= 340 && B.notice.top <= 350,
    JSON.stringify({ notice: { top: B.notice?.top, bottom: B.notice?.bottom, h: B.notice?.h }, header: B.header, banner: B.banner, toggle: B.bannerToggle, note: B.note, profile: B.profile, card: B.card, navTop: B.navTop, overlaps: { header: B.noticeVsHeader, banner: B.noticeVsBanner, toggle: B.noticeVsBannerToggle, note: B.noticeVsNote, profile: B.noticeVsProfile, card: B.noticeVsCard, btn: B.noticeVsBtn }, badge: B.badge }).slice(0, 640));
  await shot(p, 'e2-me-backup-notice-badge-390');
  /* × 닫기 → 사라짐 */
  await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
  await p.waitForTimeout(220);
  const Bclosed = await backupState(p);
  record('⑤-2 390 인라인 띠 × 닫기 — 즉시 사라짐(토스트 0 · 배지 유지) · 카드가 원래 자리로 복귀',
    Bclosed.notice === null && Bclosed.toast === null && Bclosed.badge === '최근 백업 방금 전',
    JSON.stringify({ notice: Bclosed.notice, card: Bclosed.card, badge: Bclosed.badge }));
  /* 다시 백업 → 갱신 · 5.4초 뒤 자동 숨김 */
  const dlPromise2 = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dlPromise2;
  await p.waitForTimeout(320);
  const Bagain = await backupState(p);
  await shot(p, 'e2b-me-backup-notice-again-390');
  record('⑤-3 390 다시 백업 → 인라인 띠 갱신 · 재백업 표식(count=2 · \'2회\' 알약 18×18 · data-rebackup=1) · 2줄 ≤52px 유지 · 시각 HH:MM:SS · 겹침 0',
    Boolean(Bagain.notice) && Bagain.toast === null && Bagain.notice?.text.includes('일정 3개(예시 포함)') && Bagain.noticeAboveCard === true && Bagain.noticeVsCard === 0 && Bagain.noticeVsHeader === 0 && Bagain.noticeVsBannerToggle === 0 && Bagain.noticeVsNote === 0 &&
      Bagain.count === '2' && Bagain.rebackup === '1' && Bagain.pill?.text === '2회' && Bagain.pill?.w === 18 && Bagain.pill?.h === 18 && Bagain.pill?.bg === 'rgb(23, 95, 214)' &&
      Bagain.lines.length === 2 && Bagain.notice.h <= 52 && Bagain.notice.h === B.notice.h && Bagain.time?.visible === true && /^· \d\d:\d\d:\d\d$/.test(Bagain.time?.text ?? '') &&
      Bagain.lines[1].text.startsWith('숙소 비번·예약번호') && / · \d\d:\d\d:\d\d$/.test(Bagain.lines[1].text),
    JSON.stringify({ notice: Bagain.notice, card: Bagain.card, count: Bagain.count, rebackup: Bagain.rebackup, pill: Bagain.pill, time: Bagain.time, lines: Bagain.lines.map((l) => l.text) }).slice(0, 480));
  await p.waitForTimeout(5400);
  const Bafter = await backupState(p);
  await shot(p, 'e2c-me-backup-autohide-390');
  record('⑤-4 390 5.4초 뒤 자동 숨김 — 인라인 띠 사라짐 · 토스트 0 · 배지 최근 백업 방금 전 유지',
    Bafter.notice === null && Bafter.toast === null && Bafter.badge === '최근 백업 방금 전',
    JSON.stringify({ notice: Bafter.notice, badge: Bafter.badge }));

  /* v23.206 ① — 세 번째(이상) 백업 권유는 한 줄 요약(thirdLine) → 띠 2줄(48px) 유지(직전 4줄 확장 해소) · '3회' 알약 · 시각 HH:MM:SS */
  const dlPromise3 = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dlPromise3;
  await p.waitForTimeout(320);
  const Bthird = await backupState(p);
  await shot(p, 'e2d-me-backup-third-390');
  record("⑤-5 390 세 번째 백업 — 권유 한 줄('3회째 백업 — 계정 연결하면 어디서든 이어져요') · 띠 2줄 48px 유지(≤52 · 4줄 확장 0 · 행두 '·' 0) · '3회' 알약 18×18 · 시각 HH:MM:SS · 겹침 0",
    Boolean(Bthird.notice) && Bthird.count === '3' && Bthird.pill?.text === '3회' && Bthird.pill?.w === 18 && Bthird.pill?.h === 18 && Bthird.pill?.bg === 'rgb(23, 95, 214)' &&
      Bthird.lines.length === 2 && Bthird.notice.h <= 52 && Bthird.notice.h === 48 &&
      Bthird.lines[0].text.startsWith('일정 3개(예시 포함) · 장소 29곳 · 보관함 3개 백업됨') &&
      /^3회째 백업 — 계정 연결하면 어디서든 이어져요 · \d\d:\d\d:\d\d$/.test(Bthird.lines[1].text) &&
      Bthird.lines.every((l) => !l.text.startsWith('·')) && !Bthird.notice.text.includes('숙소 비번·예약번호 포함') &&
      Bthird.noticeAboveCard === true && Bthird.noticeVsCard === 0 && Bthird.noticeVsHeader === 0 && Bthird.noticeVsBannerToggle === 0 && Bthird.noticeVsNote === 0 &&
      Bthird.time?.visible === true && Bthird.scrollY === 0 && Bthird.sw <= 390,
    JSON.stringify({ notice: Bthird.notice, lines: Bthird.lines.map((l) => l.text), pill: Bthird.pill, time: Bthird.time, count: Bthird.count }).slice(0, 480));
  await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
  await p.waitForTimeout(220);

  /* v23.206 ② — 탭바 위 스크롤 페이드(nav-scroll-fade) */
  const FADE = Bthird.fade;
  record('②-0 390 탭바 위 스크롤 페이드 — bottom = 탭바 top(777) · 높이 16px · pointer-events none · gradient white/95→transparent · aria-hidden · 폭 390',
    Boolean(FADE) && FADE.bottom === Bthird.navTop && FADE.h === 16 && FADE.top === Bthird.navTop - 16 && FADE.pe === 'none' &&
      /rgba\(255, 255, 255, 0\.95\)/.test(FADE.bg ?? '') && /rgba\(0, 0, 0, 0\)/.test(FADE.bg ?? '') && FADE.hidden === 'true' && FADE.w === 390,
    JSON.stringify(FADE));

  /* v23.206 ③ — 복원 실패 6종: 원인별 인라인 경고(me-restore-error) · 안전 복귀 · 데이터 무변 · × 닫기 */
  const statsBefore = await p.evaluate(() => (document.querySelector('[data-testid="me-profile-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  const histBefore = await p.evaluate(() => localStorage.getItem('moaplan.restore.history.v1'));
  const countBefore = await p.evaluate(() => localStorage.getItem('moaplan.backup.count'));
  const fixtures = [
    ['broken.json', '{"app":"moaplan","data": {"plans": [ ', 'parse', '파일이 깨져 열 수 없어요', 'JSON 형식이 맞지 않아요'],
    ['foreign.json', JSON.stringify({ app: 'other-app', data: { plans: [] } }), 'foreign', '모아플랜 백업 파일이 아니에요', '다른 앱에서 만든 파일이에요'],
    ['newer.json', JSON.stringify({ app: 'moaplan', version: '9.9.9', exported_at: '2027-01-03T00:00:00.000Z', data: { plans: [], boards: [], saved_places: [] } }), 'newer-version', '더 새 버전에서 만든 백업이에요', '지금 앱보다 새 버전의 백업 형식이에요'],
    ['baddata.json', JSON.stringify({ app: 'moaplan', version: PKG_VERSION, data: { plans: [{ plan: { id: 3 }, items: 'x' }] } }), 'bad-data', '백업 내용이 손상됐어요', '일정·장소의 형식이 맞지 않아'],
    ['empty.json', JSON.stringify({ app: 'moaplan', version: PKG_VERSION, items: {}, data: { plans: [], boards: [], saved_places: [] } }), 'empty', '복원할 내용이 없어요', '이 백업 파일은 비어 있어요'],
    ['invalid.json', JSON.stringify({ hello: 'world' }), 'invalid', '백업 파일 모양이 맞지 않아요', '모아플랜 백업에 필요한 항목'],
  ];
  for (const [name, body, code, title, bodyPart] of fixtures) {
    const fp = path.join(OUT, `fixture-${name}`);
    writeFileSync(fp, body);
    await p.locator('input[type="file"]').setInputFiles(fp).catch(() => undefined);
    await p.waitForTimeout(500);
    const E = await p.evaluate(() => {
      const a = document.querySelector('[data-testid="me-restore-error"]');
      if (!a) return { found: false };
      const r = a.getBoundingClientRect();
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const hdr = document.querySelector('header');
      const cr = card?.getBoundingClientRect(); const hr = hdr?.getBoundingClientRect();
      const overlap = (x, y) => (x && y ? Math.max(0, Math.round(Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top))) : null);
      return {
        found: true, code: a.getAttribute('data-error-code'), role: a.getAttribute('role'),
        title: a.querySelector('[data-testid="me-restore-error-title"]')?.innerText ?? '',
        body: a.querySelector('[data-testid="me-restore-error-body"]')?.innerText ?? '',
        safe: a.querySelector('[data-testid="me-restore-error-safe"]')?.innerText ?? '',
        file: a.querySelector('[data-testid="me-restore-error-file"]')?.innerText ?? '',
        close: Boolean(a.querySelector('[data-testid="me-restore-error-close"]')),
        top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height),
        aboveCard: cr ? r.bottom <= cr.top : null, vsCard: overlap(r, cr), vsHeader: overlap(r, hr),
        toast: document.querySelectorAll('[data-testid="toast"]').length, modal: Boolean(document.querySelector('[data-testid="restore-preview"]')),
        sw: document.documentElement.scrollWidth,
      };
    });
    if (name === 'broken.json') await shot(p, 'e3a-me-restore-error-parse-390');
    record(`③-${code} 복원 실패 원인 안내 — ${name} → code=${code} · role=alert · 제목 '${title}' · 안전 복귀 문장 · 파일명 · × 닫기 · 카드 위(겹침 0) · 모달/토스트 0 · 넘침 0`,
      E.found === true && E.code === code && E.role === 'alert' && E.title === title && E.body.includes(bodyPart) &&
        E.safe === '아무것도 바뀌지 않았어요 — 지금 일정은 그대로예요' && E.file === `fixture-${name}` && E.close === true &&
        E.aboveCard === true && E.vsCard === 0 && E.vsHeader === 0 && E.toast === 0 && E.modal === false && E.sw <= 390,
      JSON.stringify(E).slice(0, 420));
  }
  await shot(p, 'e3b-me-restore-error-invalid-390');
  const statsAfter = await p.evaluate(() => (document.querySelector('[data-testid="me-profile-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
  const histAfter = await p.evaluate(() => localStorage.getItem('moaplan.restore.history.v1'));
  const countAfter = await p.evaluate(() => localStorage.getItem('moaplan.backup.count'));
  record('③-safe 복원 실패 6종 뒤에도 데이터 그대로 — 프로필 카드(내 일정·장소) · 복원 이력 · 백업 횟수 무변',
    statsBefore.length > 0 && statsBefore === statsAfter && histBefore === histAfter && countBefore === countAfter,
    JSON.stringify({ statsSame: statsBefore === statsAfter, histSame: histBefore === histAfter, count: countAfter }));
  await p.getByTestId('me-restore-error-close').click().catch(() => undefined);
  await p.waitForTimeout(200);
  const errClosed = await p.evaluate(() => Boolean(document.querySelector('[data-testid="me-restore-error"]')));
  record('③-close 인라인 경고 × 닫기 — 즉시 사라짐 · 넘침 0', errClosed === false && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 390, `after=${errClosed}`);

  /* ④ 타임라인에서 스크롤 뒤 준비물 탭 전환 + 타임라인 live-hint 회귀 */
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  for (let i = 0; i < 20; i += 1) { if (await p.getByTestId('plan-card').count()) break; await p.waitForTimeout(400); }
  await openPlan(p);
  /* 게스트 백업 띠가 먼저 뜨면(이전 계약 유지) 띠를 접어 말풍선을 다시 보이게 한 뒤 측정한다. */
  const stripClose = p.getByTestId('guest-first-save-strip-close');
  if (await stripClose.count()) { await stripClose.first().click().catch(() => undefined); await p.waitForTimeout(500); }
  const TL0 = await p.evaluate(() => {
    const hint = document.querySelector('[data-testid="live-hint"]');
    const hdr = document.querySelector('[data-testid="plan-header"]');
    return { hint: Boolean(hint), hintText: hint ? (hint.innerText ?? '').replace(/\s+/g, ' ').trim() : null, headerBottom: hdr ? Math.round(hdr.getBoundingClientRect().bottom) : null };
  });
  record('④-0 타임라인 회귀 — 일정 탭에서는 live-hint 그대로(1회 안내 · 게스트 띠를 접으면 복귀) · 헤더 bottom 130(390)',
    TL0.hint === true && /'위치 공유'를 켜면 일행 상태/.test(TL0.hintText ?? '') && TL0.headerBottom === 130, JSON.stringify(TL0));
  await p.evaluate(() => window.scrollTo(0, 320));
  await p.waitForTimeout(500);
  await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const SW = await checklistState(p);
  await shot(p, 'e3-checklist-tab-switch-390');
  record('④-1 타임라인 스크롤(320) → 준비물 탭 전환 — scrollY 0 · live-hint 0 · 헤더 bottom 101 ≤ 진행 카드 top · 완료 줄 여유 45px · scroll-mt 104px',
    SW.scrollY === 0 && SW.hint === false && SW.headerBottom === 101 && SW.progressTop !== null && SW.progressTop >= SW.headerBottom && (SW.titleClearPx ?? -1) >= 0 && SW.scrollMarginTop === '104px' && SW.sw <= 390,
    JSON.stringify(SW).slice(0, 460));
  record('④-2 준비물 탭 첫 화면 — 진행 카드 완료 줄 온전(윗부분 잘림 0) · progress text 에 \'완료\' · slack 0',
    / \/ \d+ 완료/.test(SW.progressText ?? '') && SW.slack === '0' && (SW.cardClearPx ?? -1) >= 0,
    JSON.stringify({ progressText: SW.progressText, cardClearPx: SW.cardClearPx, titleClearPx: SW.titleClearPx }));

  /* ②③ 준비물 — 팩 담기 → 살짝 스크롤(30px) → 삭제 → 실행 취소 */
  const packBtn = p.getByTestId('checklist-pack-overseas').first();
  const packStay = (await packBtn.count()) ? packBtn : p.getByTestId('checklist-pack-stay').first();
  await packStay.scrollIntoViewIfNeeded().catch(() => undefined);
  await packStay.click().catch(() => undefined);
  await p.waitForTimeout(1200);
  const beforeDel = await checklistState(p);
  await p.evaluate(() => window.scrollTo(0, 12));
  await p.waitForTimeout(350);
  const S30 = await checklistState(p);
  await shot(p, 'e4-checklist-scrolled-before-delete-390');
  record('②-0 준비물 살짝 스크롤(12px) — 작은 라벨까지 sticky 헤더(101) 아래로 안 걸린다(다음 줄 아님 · 여유 ≥ 0) · live-hint 0',
    S30.scrollY === 12 && S30.hint === false && (S30.titleClearPx ?? -1) >= 0 && (S30.titleRect?.top ?? 0) > S30.headerBottom,
    JSON.stringify({ scrollY: S30.scrollY, headerBottom: S30.headerBottom, titleRect: S30.titleRect, titleClearPx: S30.titleClearPx, progressText: S30.progressText }));
  const delLabel = await p.evaluate(() => {
    const btns = [...document.querySelectorAll('button[aria-label$=" 삭제"]')];
    const b = btns.find((x) => !x.getAttribute('data-testid'));
    return b?.getAttribute('aria-label') ?? null;
  });
  const itemText = (delLabel ?? '').replace(/ 삭제$/, '');
  const delBtn = p.locator(`button[aria-label="${delLabel}"]`).first();
  await delBtn.click().catch(() => undefined);
  await p.waitForTimeout(450);
  const afterDel = await checklistState(p);
  const toast1 = await p.evaluate(() => { const t = document.querySelector('[data-testid="toast"]'); return t ? { msg: (t.querySelector('span')?.innerText ?? '').replace(/\s+/g, ' ').trim(), action: (t.querySelector('[data-testid="toast-action"]')?.innerText ?? '').trim() } : null; });
  await shot(p, 'e5-checklist-after-delete-390');
  record('③-0 준비물 항목 삭제 직후 — 완료 줄 잘림 0(여유 ≥ 0) · 토스트 [실행 취소] · slack=1 · 완료 수 -1',
    (afterDel.titleClearPx ?? -1) >= 0 && afterDel.hint === false && afterDel.slack === '1' && toast1?.action === '실행 취소' && toast1?.msg === `준비물에서 삭제했어요 · ${itemText}` &&
      Number((/(\d+) \//.exec(beforeDel.progressText ?? '') ?? [])[1]) === Number((/(\d+) \//.exec(afterDel.progressText ?? '') ?? [])[1]) + 1,
    JSON.stringify({ before: beforeDel.progressText, after: afterDel.progressText, titleClearPx: afterDel.titleClearPx, toast1 }));
  await p.getByTestId('toast-action').click().catch(() => undefined);
  await p.waitForTimeout(600);
  const afterUndo = await checklistState(p);
  const itemBack = await p.locator(`button[aria-label="${delLabel}"]`).count();
  await shot(p, 'e6-checklist-after-undo-restored-390');
  record('③-1 [실행 취소] 복귀 직후 — 항목 복귀 1 · 완료 수 원복 · 완료 줄 잘림 0(여유 ≥ 0) · slack 0 · live-hint 0',
    itemBack === 1 && afterUndo.slack === '0' && (afterUndo.titleClearPx ?? -1) >= 0 && afterUndo.hint === false &&
      afterUndo.progressText === beforeDel.progressText && afterUndo.sw <= 390,
    JSON.stringify({ itemBack, before: beforeDel.progressText, afterUndo: afterUndo.progressText, titleClearPx: afterUndo.titleClearPx, slack: afterUndo.slack }));
  await ctx.close();

  /* ════════ 360×800 ════════ */
  const ctx360 = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx360.addInitScript(initScript);
  await ctx360.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx360.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p360 = await ctx360.newPage();
  p360.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p360);
  await p360.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p360.waitForTimeout(1200);
  await shot(p360, 'e7-me-360-collapsed');
  const tog = p360.getByTestId('guest-warning-toggle').first();
  if (await tog.count()) { await tog.click().catch(() => undefined); await p360.waitForTimeout(500); }
  const P360 = await pillState(p360);
  await shot(p360, 'e8-me-360-expanded-pill');
  record("⑥-0 360px 06a 펼침 알약 — 1~2줄 · 어느 줄도 '·' 로 끝나지 않는다 · 높이 ≥44 · 넘침 0(데모 1줄 / 라이브 2줄 문구)",
    Boolean(P360) && P360.lines.length >= 1 && P360.lines.length <= 2 && P360.h >= 44 && P360.lines.every((l) => !l.endsWith('·')) && P360.sw <= 360,
    JSON.stringify(P360).slice(0, 420));
  /* v23.206 ① — 백업 알림 띠 측정 전 배너를 다시 접어 접힘 상태(배너·보관/지우기 요약 두 줄)로 되돌린다. */
  if (await tog.count()) { await tog.click().catch(() => undefined); await p360.waitForTimeout(500); }
  const dl360 = p360.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p360.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await p360.waitForTimeout(200);
  await p360.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dl360;
  await p360.waitForTimeout(320);
  const B360 = await backupState(p360);
  await shot(p360, 'e9-me-backup-inline-notice-360');
  record('⑤-5 360px 백업 성공 — 상단 토스트 0 · 인라인 알림 띠 2줄(≤52px · 행두 \'·\' 0 · \'숙소 비번·예약번호\' 한 덩어리 · \'보관함 / 3개\' 분리 0) · \'(예시 포함)\' · 헤더/배너/제목 줄/요약/프로필/카드/버튼 겹침 0 · 카드 직상단 · 배지 한 줄 · 넘침 0',
    Boolean(B360.notice && B360.card && B360.banner && B360.bannerToggle && B360.note && B360.profile && B360.header) && B360.toast === null &&
      B360.notice.placement === 'inline' && B360.notice.close === true && B360.notice.top >= B360.header.bottom && B360.noticeVsHeader === 0 &&
      B360.lines.length === 2 && B360.notice.h <= 52 && B360.lines.every((l) => !l.text.startsWith('·')) &&
      !B360.lines.some((l, i) => l.text.endsWith('숙소') || l.text.endsWith('·') || (i > 0 && l.text.startsWith('비번')) || l.text.endsWith('보관함') || (i > 0 && l.text.startsWith('3개'))) && B360.lines[1].text.startsWith('숙소 비번·예약번호') &&
      /일정\u00A0\d+개\(예시 포함\)/.test(B360.spanInfo?.raw ?? '') && B360.spanInfo?.raw.includes('보관함\u00A03개') && B360.nbspWord === true && B360.spanInfo?.nbspWordFull === true &&
      B360.noticeVsBanner === 0 && B360.noticeVsBannerToggle === 0 && B360.noticeVsNote === 0 && B360.noticeVsProfile === 0 && B360.noticeVsCard === 0 && B360.noticeVsBtn === 0 &&
      B360.noticeAboveCard === true && B360.notice.top >= B360.noteSpans[1].bottom &&
      B360.badge === '최근 백업 방금 전' && B360.badgeLines === 1 && B360.sw <= 360 &&
      B360.count === '1' && B360.rebackup === null && B360.pill === null && B360.time?.visible === false && !/\d\d:\d\d:\d\d/.test(B360.notice.text),
    JSON.stringify({ notice: B360.notice && { top: B360.notice.top, bottom: B360.notice.bottom, h: B360.notice.h }, lines: B360.lines.map((l) => l.text), header: B360.header, banner: B360.banner, bannerToggle: B360.bannerToggle, note: B360.note, profile: B360.profile, card: B360.card, overlaps: { header: B360.noticeVsHeader, banner: B360.noticeVsBanner, toggle: B360.noticeVsBannerToggle, note: B360.noticeVsNote, profile: B360.noticeVsProfile, card: B360.noticeVsCard, btn: B360.noticeVsBtn }, badge: B360.badge, time: B360.time, count: B360.count }).slice(0, 640));
  await p360.getByTestId('me-backup-notice-close').click().catch(() => undefined);
  await p360.waitForTimeout(250);
  const B360c = await backupState(p360);
  record('⑤-6 360px 인라인 띠 × 닫기 — 사라지고 카드 원위치(토스트 0 · 겹침 0 유지)',
    B360c.notice === null && B360c.toast === null, JSON.stringify({ notice: B360c.notice, card: B360c.card }));
  /* v23.206 ① — 360 재백업: '2회' 알약(18×18)이 아이콘 자리에 오고도 2줄 48px 유지 · 시각은 ≤380 에서 숨김 */
  const dl360b = p360.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p360.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dl360b;
  await p360.waitForTimeout(320);
  const B360again = await backupState(p360);
  await shot(p360, 'e9b-me-backup-again-360');
  record("⑤-7 360px 다시 백업 — 재백업 '2회' 알약 18×18 · 2줄 48px 유지 · 시각 span 은 hidden(≤380) · 겹침 0 · 넘침 0 · 카드 직상단",
    Boolean(B360again.notice) && B360again.count === '2' && B360again.rebackup === '1' && B360again.pill?.text === '2회' && B360again.pill?.w === 18 && B360again.pill?.h === 18 &&
      B360again.lines.length === 2 && B360again.notice.h === 48 && B360again.time?.visible === false && !/\d\d:\d\d:\d\d/.test(B360again.notice.text) &&
      B360again.lines[1].text.startsWith('숙소 비번·예약번호') && B360again.noticeAboveCard === true && B360again.noticeVsCard === 0 && B360again.noticeVsProfile === 0 && B360again.noticeVsBannerToggle === 0 && B360again.sw <= 360,
    JSON.stringify({ notice: B360again.notice, lines: B360again.lines.map((l) => l.text), pill: B360again.pill, time: B360again.time, count: B360again.count }).slice(0, 420));
  await p360.getByTestId('me-backup-notice-close').click().catch(() => undefined);
  await p360.waitForTimeout(200);
  /* v23.206 ① — 360px 세 번째 백업: 한 줄 권유로 2줄 48px 유지 · 시각 hidden · '3회' 알약 */
  const dl360c = p360.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p360.getByTestId('me-backup-export').first().click().catch(() => undefined);
  await dl360c;
  await p360.waitForTimeout(320);
  const B360third = await backupState(p360);
  await shot(p360, 'e9c-me-backup-third-360');
  record("⑤-8 360px 세 번째 백업 — 한 줄 권유 '3회째 백업 — 계정 연결하면 어디서든 이어져요' · 2줄 48px 유지 · '3회' 알약 18×18 · 시각 hidden · 겹침 0 · 넘침 0",
    Boolean(B360third.notice) && B360third.count === '3' && B360third.pill?.text === '3회' && B360third.pill?.w === 18 && B360third.pill?.h === 18 &&
      B360third.lines.length === 2 && B360third.notice.h === 48 && B360third.time?.visible === false && !/\d\d:\d\d:\d\d/.test(B360third.notice.text) &&
      B360third.lines[1].text === '3회째 백업 — 계정 연결하면 어디서든 이어져요' &&
      B360third.noticeAboveCard === true && B360third.noticeVsCard === 0 && B360third.noticeVsProfile === 0 && B360third.noticeVsBannerToggle === 0 && B360third.sw <= 360,
    JSON.stringify({ notice: B360third.notice, lines: B360third.lines.map((l) => l.text), pill: B360third.pill, time: B360third.time }).slice(0, 420));
  const FADE360 = B360third.fade;
  record('②-1 360px 탭바 위 스크롤 페이드 — bottom = 탭바 top(733) · 높이 16px · pointer-events none · 폭 360',
    Boolean(FADE360) && FADE360.bottom === B360third.navTop && FADE360.h === 16 && FADE360.top === B360third.navTop - 16 && FADE360.pe === 'none' && FADE360.hidden === 'true' && FADE360.w === 360,
    JSON.stringify(FADE360));
  await p360.getByTestId('me-backup-notice-close').click().catch(() => undefined);
  await p360.waitForTimeout(200);
  /* 360 준비물 */
  await p360.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p360.waitForTimeout(1200);
  for (let i = 0; i < 20; i += 1) { if (await p360.getByTestId('plan-card').count()) break; await p360.waitForTimeout(400); }
  await openPlan(p360);
  await p360.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
  await p360.waitForTimeout(1000);
  const C360 = await checklistState(p360);
  await shot(p360, 'e10-checklist-fresh-360');
  /* v23.206 ③ — 360px 실제 스크롤 증빙(scrollY > 0): 추천팩을 담아 목록을 늘린 뒤 120px 스크롤해 완료 줄 잘림 0 확인 */
  const pack360 = p360.getByTestId('checklist-pack-overseas').first();
  const pack360stay = (await pack360.count()) ? pack360 : p360.getByTestId('checklist-pack-stay').first();
  if (await pack360stay.count()) { await pack360stay.scrollIntoViewIfNeeded().catch(() => undefined); await pack360stay.click().catch(() => undefined); await p360.waitForTimeout(1300); }
  await p360.evaluate(() => window.scrollTo(0, 0));
  await p360.waitForTimeout(200);
  const scrolledTarget = await p360.evaluate(() => Math.min(40, Math.max(0, document.documentElement.scrollHeight - window.innerHeight)));
  await p360.evaluate((y) => window.scrollTo(0, y), scrolledTarget);
  await p360.waitForTimeout(350);
  const C360s = await checklistState(p360);
  await shot(p360, 'e11-checklist-scrolled-360');
  record('⑥-2 360px 준비물 — 탭 진입: scrollY 0 · hint 0 · 헤더 111 ≤ 진행 카드 top · 완료 줄 잘림 0 / 추천팩 담은 뒤 실제 스크롤(scrollY 40)에 완료 줄 여유 ≥4px(mt-1.5) · 넘침 0',
    C360.scrollY === 0 && C360.hint === false && C360.headerBottom === 111 && (C360.cardClearPx ?? -1) >= 0 && (C360.titleClearPx ?? -1) >= 0 && C360.scrollMarginTop === '104px' &&
      scrolledTarget === 40 && C360s.scrollY === 40 && (C360s.titleClearPx ?? -1) >= 4 && C360s.sw <= 360,
    JSON.stringify({ fresh: { hb: C360.headerBottom, cardTop: C360.progressTop, titleClear: C360.titleClearPx }, scrolledTarget, scrolled: { scrollY: C360s.scrollY, titleClear: C360s.titleClearPx, titleRect: C360s.titleRect, progress: C360s.progressText }, sw: C360s.sw }));
  await ctx360.close();

  record('⑦ pageerror 0', errors.length === 0, errors.slice(0, 3).join(' | ') || '없음');
} catch (error) {
  record('실행 오류', false, String(error).slice(0, 300));
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close().catch(() => undefined);
}
const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.206 화면 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, results }, null, 1));
if (fail > 0) process.exitCode = 1;
