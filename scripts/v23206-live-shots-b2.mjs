/**
 * v23.206 라이브 검사 (모아플랜 디자인·UI 개편 70탄 — 무료·웹 · 목표 9.5).
 *   v23.206 71탄 신규 — ① 06a 인라인 백업 알림 띠 3줄(72px) → 2줄(≤52px) 압축(12px/17px · py-1.5 · 요약/경고 두 줄)
 *      인라인 알림 띠(me-backup-notice · role=status · data-placement=inline · × 닫기 · 5.2초 자동 숨김) —
 *      헤더/경고 배너/제목 줄/'보관/지우기' 요약/프로필/카드/버튼 겹침 0 · 390 [Google로 로그인 1탭] 노출 여유.
 *      ② '숙소 비번·예약번호' 복합어 한 덩어리(nbsp + U+2060) · 수+단위 nbsp · '·' 행두 0.
 *      ③ 360px 라이브 준비물 실제 스크롤(scrollY 40) — 완료 줄 헤더 경계 여유 ≥4px(mt-1.5).
 *   기존 v23.201~v23.200 — 준비물 탭 상단 잘림 해소 · 17 알약 행말 '·' 0 · 360px 06a 접힘/펼침 · 하단 토스트 '·' 행두 0 · 06a 배지 · 구글 구분선 · 구로몬 '명소' · 보관함 보드 알약 1개 · 끝 스크롤 여유 · 복귀 컷.
 *   ① 번들·SW 버전(Vercel · Pages) — 0.8.206 / v23.206 / moaplan-v23.206
 *   ②~⑦ · ⑩ · ⑪ · ⑬ 기존 화면 회귀 전부 유지
 *   ⑧ pageerror 0 · ⑨ 게스트 정리 delete_my_account 204
 *
 *   npm run v23203-live-shots
 */
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23206-live');
const SRC = path.join(OUT, 'raw');
mkdirSync(OUT, { recursive: true }); mkdirSync(SRC, { recursive: true });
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
const BASE = process.env.LIVE_BASE ?? 'https://moaplan-app.vercel.app';
const PAGES = 'https://dkdzlffptm-star.github.io/moaplan/';
const ENV = (() => {
  const txt = readFileSync(path.join(ROOT, '.env'), 'utf8');
  const get = (k) => (txt.match(new RegExp(`^${k}=(.+)$`, 'm')) ?? [])[1]?.trim();
  return { url: get('VITE_SUPABASE_URL'), anon: get('VITE_SUPABASE_ANON_KEY') };
})();

const results = [];
const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} · ${name} — ${detail}`); };
const shots = [];
const shot = async (p, name) => {
  await p.evaluate(() => document.fonts.ready).catch(() => undefined);
  await p.waitForTimeout(220);
  await p.screenshot({ path: path.join(SRC, `${name}.png`) });
  shots.push(name);
};
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
let token = null;
let cleanup = 'skip';
const initScript = () => {
  try {
    for (const [k, v] of Object.entries({
      'moaplan.profile.skip': '1', 'moaplan.guide.v1': 'done', 'moaplan:tour:optout': '1', 'moaplan.storeNotice.v1': 'done',
      'moaplan.lang.v1': 'ko', 'moaplan.guestSaveNudge.v1': 'done', 'moaplan.toastHint.v1': '2',
    })) localStorage.setItem(k, v);
  } catch { /* ignore */ }
};
const readTitle = () => {
  const h1 = document.querySelector('header h1');
  if (!h1) return null;
  return { text: h1.innerText, cw: h1.clientWidth, sw: h1.scrollWidth, h: Math.round(h1.getBoundingClientRect().height), ws: getComputedStyle(h1).textWrap };
};

/* v23.206 라이브 2부 — 1부가 저장한 게스트 세션(storageState·token·PLAN_URL)으로 ⑫·⑬ 만 이어 달린다. */
const STATE = JSON.parse(readFileSync(path.join(OUT, 'state2.json'), 'utf8'));
const PLAN_URL = STATE.planUrl;

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true, storageState: STATE.storage });
  await ctx.addInitScript(initScript);
  await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
  await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 160)));
  token = STATE.token;
  await p.goto(`${BASE}/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1800);
  /* ⑬ v23.206 토요 컨설팅 Q5·Q4 라이브 검증 (게스트 세션 유지 중) */
  try {
    const readT = async (ms = 4000) => {
      const ok = await p.waitForSelector('[data-testid="toast"]', { timeout: ms }).then(() => true).catch(() => false);
      if (!ok) return null;
      await p.waitForTimeout(150);
      return p.evaluate(() => {
        const el = document.querySelector('[data-testid="toast"]');
        if (!el) return null;
        const act = el.querySelector('[data-testid="toast-action"]');
        const ar = act ? act.getBoundingClientRect() : null;
        const span = el.querySelector('span');
        const cs = span ? getComputedStyle(span) : null;
        const lines = [];
        const lineList = [];
        if (span) {
          const range = document.createRange();
          range.selectNodeContents(span);
          for (const rc of Array.from(range.getClientRects())) if (rc.height > 0) lines.push({ l: Math.round(rc.left), r: Math.round(rc.right) });
          /* v23.206 ① — 글자별 사각형으로 시각적 줄별 글자를 복원한다('·' 행두 0 판정). */
          const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const t = node.textContent ?? '';
            for (let i = 0; i < t.length; i += 1) {
              const rg = document.createRange();
              rg.setStart(node, i); rg.setEnd(node, i + 1);
              const rc = rg.getBoundingClientRect();
              if (rc.height === 0) { rg.detach?.(); continue; }
              const top = Math.round(rc.top);
              let line = lineList.find((x) => Math.abs(x.top - top) <= 2);
              if (!line) { line = { top, text: '', l: rc.left, r: rc.right }; lineList.push(line); }
              line.text += t[i];
              line.l = Math.min(line.l, rc.left); line.r = Math.max(line.r, rc.right);
              rg.detach?.();
            }
          }
        }
        lineList.sort((a, b) => a.top - b.top);
        const lineTexts = lineList.map((x) => x.text.replace(/\u00A0/g, ' ').trim()).filter(Boolean);
        const rawSpan = span?.textContent ?? '';
        return {
          msg: (span?.innerText ?? '').replace(/\s+/g, ' ').trim(),
          lineTexts,
          nbspBeforeDot: /\u00A0· /.test(rawSpan),
          rawSpaceBeforeDot: / · /.test(rawSpan),
          action: act ? (act.innerText ?? '').trim() : null,
          actionVisible: ar ? ar.width > 0 && ar.right <= window.innerWidth + 1 : false,
          wordBreak: cs?.wordBreak ?? null, textWrap: cs?.textWrap ?? null, lines,
          sw: document.documentElement.scrollWidth,
        };
      });
    };
    const previewNow = () => p.evaluate(() => {
      const box = document.querySelector('[data-testid="restore-preview"]');
      if (!box) return { open: false };
      const t = (id) => { const el = document.querySelector(`[data-testid="${id}"]`); return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null; };
      const c = document.querySelector('[data-testid="restore-preview-confirm"]');
      const r = box.getBoundingClientRect();
      const cr = c ? c.getBoundingClientRect() : null;
      return {
        open: true,
        other: t('restore-preview-other'), duplicate: t('restore-preview-duplicate'),
        confirm: c ? (c.innerText ?? '').trim() : null,
        oldOther: Boolean(document.querySelector('[data-testid="restore-other-backup"]')),
        confirmInView: cr ? cr.bottom <= window.innerHeight + 1 && cr.right <= window.innerWidth + 1 : false,
        sw: document.documentElement.scrollWidth, right: Math.round(r.right), vw: window.innerWidth,
      };
    });

    /* Q5-① 다른 계정 파일 → 통합 미리보기(restore-preview-other · 그래도 복원) */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('me-backup-export').count()) break; await p.waitForTimeout(500); }
    const exp2 = p.getByTestId('me-backup-export').first();
    await exp2.scrollIntoViewIfNeeded().catch(() => undefined);
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(300);
    const dlP = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await exp2.click().catch(() => undefined);
    const dl = await dlP;
    let ownPath = null;
    if (dl) { ownPath = path.join(SRC, 'live-backup-own.json'); await dl.saveAs(ownPath).catch(() => undefined); }
    const ownText = ownPath && existsSync(ownPath) ? readFileSync(ownPath, 'utf8') : null;
    rec(`⑬-1 Q5 라이브 백업 내려받기 — ${dl?.suggestedFilename() ?? 'none'} · ${ownText?.length ?? 0} bytes · data 포함`,
      Boolean(ownText) && ownText.includes('"app": "moaplan"') && ownText.includes('"data"'), `file=${dl?.suggestedFilename() ?? 'none'}`);
    /* v23.206 ① — 백업 성공 인라인 알림 띠(me-backup-notice) 라이브 실측 — 헤더·배너·요약·카드·버튼 겹침 0. */
    const liveBackupInfo = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      const t = document.querySelector('[data-testid="toast"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const hdr = document.querySelector('header');
      const profile = document.querySelector('[data-testid="me-profile-card"]');
      if (!n) return { none: true, toast: Boolean(t) };
      const nr = n.getBoundingClientRect();
      const cr = card?.getBoundingClientRect();
      const hr = hdr?.getBoundingClientRect();
      const pr = profile?.getBoundingClientRect();
      const span = (n.querySelector('span.flex-1') ?? n.querySelector('span'));
      const lineList = [];
      if (span) {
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
      }
      lineList.sort((a, b) => a.top - b.top);
      const btns = [...(card?.querySelectorAll('button') ?? [])].map((b) => b.getBoundingClientRect());
      const overlap = (a, b) => Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
      const banner = document.querySelector('[data-testid="guest-save-warning"]');
      const bannerToggle = document.querySelector('[data-testid="guest-warning-toggle"]');
      const note = document.querySelector('[data-testid="me-storage-note"]');
      const bnr = banner ? banner.getBoundingClientRect() : null;
      const tgr = bannerToggle ? bannerToggle.getBoundingClientRect() : null;
      const ntr = note ? note.getBoundingClientRect() : null;
      const noteSpans = note ? [...note.querySelectorAll('span')].map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }) : [];
      const cs = getComputedStyle(n);
      return {
        placement: n.getAttribute('data-placement'), role: n.getAttribute('role'),
        count: n.getAttribute('data-backup-count'), rebackup: n.getAttribute('data-rebackup'),
        pill: (() => { const pl = document.querySelector('[data-testid="me-backup-notice-count"]'); if (!pl) return null; const pr = pl.getBoundingClientRect(); return { text: (pl.innerText ?? '').trim(), w: Math.round(pr.width), h: Math.round(pr.height), bg: getComputedStyle(pl).backgroundColor }; })(),
        top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height),
        pad: cs.padding, position: cs.position, radius: cs.borderRadius,
        lines: lineList.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
        nbspWord: Boolean(span?.textContent?.includes('숙소\u00A0비번')),
        raw: span?.textContent ?? '',
        close: Boolean(n.querySelector('[data-testid="me-backup-notice-close"]')),
        toast: Boolean(t),
        headerBottom: hr ? Math.round(hr.bottom) : null,
        profileBottom: pr ? Math.round(pr.bottom) : null,
        noticeVsHeader: hr ? overlap(nr, hr) : null,
        noticeVsProfile: pr ? overlap(nr, pr) : null,
        noticeVsCard: cr ? overlap(nr, cr) : null,
        noticeVsBtn: btns.length ? overlap(nr, { top: Math.min(...btns.map((r) => r.top)), bottom: Math.max(...btns.map((r) => r.bottom)) }) : null,
        noticeVsBanner: bnr ? overlap(nr, bnr) : null,
        noticeVsBannerToggle: tgr ? overlap(nr, tgr) : null,
        noticeVsNote: ntr ? overlap(nr, ntr) : null,
        banner: bnr ? { top: Math.round(bnr.top), bottom: Math.round(bnr.bottom) } : null,
        bannerToggle: tgr ? { top: Math.round(tgr.top), bottom: Math.round(tgr.bottom) } : null,
        note: ntr ? { top: Math.round(ntr.top), bottom: Math.round(ntr.bottom) } : null,
        noteSpans,
        cardTop: cr ? Math.round(cr.top) : null,
        cardBottom: cr ? Math.round(cr.bottom) : null,
        text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(),
        googleBtn: (() => { const b = [...document.querySelectorAll('button')].find((x) => /Google로 로그인/.test(x.innerText ?? '')); if (!b) return null; const r = b.getBoundingClientRect(); const nv = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed'); const nt = nv ? nv.getBoundingClientRect().top : window.innerHeight; return { text: (b.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom), navTop: Math.round(nt), visiblePx: Math.round(Math.min(r.bottom, nt) - r.top) }; })(),
        scrollY: Math.round(window.scrollY),
        sw: document.documentElement.scrollWidth,
      };
    });
    await shot(p, '39-me-backup-inline-notice-live');
    rec(`⑬-14 v23.206 ① 라이브 2회째 백업 인라인 띠('2회' 알약 + HH:MM:SS) — 토스트 ${liveBackupInfo.toast ? 1 : 0} · placement ${liveBackupInfo.placement} · role ${liveBackupInfo.role} · top ${liveBackupInfo.top}~${liveBackupInfo.bottom}(h ${liveBackupInfo.h}) · ${liveBackupInfo.lines?.length ?? 0}줄 ${JSON.stringify(liveBackupInfo.lines ?? [])} · 겹침(헤더/배너/제목/요약/프로필/카드/버튼) ${liveBackupInfo.noticeVsHeader}/${liveBackupInfo.noticeVsBanner}/${liveBackupInfo.noticeVsBannerToggle}/${liveBackupInfo.noticeVsNote}/${liveBackupInfo.noticeVsProfile}/${liveBackupInfo.noticeVsCard}/${liveBackupInfo.noticeVsBtn} · '(예시 포함)' ${/일정 \d+개\(예시 포함\)/.test(liveBackupInfo.text ?? '')} · 숙소 비번 nbsp ${liveBackupInfo.nbspWord} · × ${liveBackupInfo.close}`,
      liveBackupInfo.placement === 'inline' && liveBackupInfo.role === 'status' && liveBackupInfo.toast === false && liveBackupInfo.close === true && liveBackupInfo.position !== 'fixed' && liveBackupInfo.position !== 'absolute' &&
      liveBackupInfo.top >= liveBackupInfo.headerBottom && liveBackupInfo.noticeVsHeader === 0 && liveBackupInfo.noticeVsBanner === 0 && liveBackupInfo.noticeVsBannerToggle === 0 && liveBackupInfo.noticeVsNote === 0 && liveBackupInfo.noticeVsProfile === 0 && liveBackupInfo.noticeVsCard === 0 && liveBackupInfo.noticeVsBtn === 0 &&
      liveBackupInfo.top >= (liveBackupInfo.profileBottom ?? 0) && liveBackupInfo.bottom <= liveBackupInfo.cardTop && liveBackupInfo.h <= 52 && liveBackupInfo.lines?.length === 2 && liveBackupInfo.lines.every((l) => !l.startsWith('·')) &&
      !liveBackupInfo.lines.some((l, i) => l.endsWith('숙소') || (i > 0 && l.startsWith('비번')) || l.endsWith('보관함') || l.includes('비번·') && l.endsWith('·')) && liveBackupInfo.lines[1]?.includes('숙소 비번·예약번호') && liveBackupInfo.nbspWord === true &&
      /일정\u00A0\d+개\(예시 포함\)/.test(liveBackupInfo.raw ?? '') && liveBackupInfo.scrollY === 0 && liveBackupInfo.sw <= 390 && liveBackupInfo.count === '2' && liveBackupInfo.rebackup === '1' && liveBackupInfo.pill?.text === '2회' && liveBackupInfo.pill?.w === 18 && liveBackupInfo.pill?.h === 18 && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 \d+개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요 · \d\d:\d\d:\d\d$/.test(liveBackupInfo.text ?? ''),
      JSON.stringify(liveBackupInfo).slice(0, 620));
    /* × 닫기 → 사라짐 · 카드 원위치 → 배지/카드 bottom ≤ 탭바 */
    await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
    await p.waitForTimeout(250);
    const liveNoticeClosed = await p.evaluate(() => ({ notice: Boolean(document.querySelector('[data-testid="me-backup-notice"]')), toast: Boolean(document.querySelector('[data-testid="toast"]')) }));
    rec(`⑬-14b v23.206 ① 라이브 인라인 띠 × 닫기 — 띠 ${liveNoticeClosed.notice ? 1 : 0} · 토스트 ${liveNoticeClosed.toast ? 1 : 0}`,
      liveNoticeClosed.notice === false && liveNoticeClosed.toast === false, JSON.stringify(liveNoticeClosed));
    rec(`⑬-14c v23.206 ① 390px 라이브 띠 노출 중 [Google로 로그인 1탭] **온전 노출** — 버튼 top ${liveBackupInfo.googleBtn?.top}~${liveBackupInfo.googleBtn?.bottom} ≤ 탭바 top ${liveBackupInfo.googleBtn?.navTop} · 탭바 위 노출 ${liveBackupInfo.googleBtn?.visiblePx}px(44 이상) · 겹침 0 · 띠 높이 ${liveBackupInfo.h}px(≤52)`,
      Boolean(liveBackupInfo.googleBtn) && liveBackupInfo.googleBtn.bottom <= liveBackupInfo.googleBtn.navTop && (liveBackupInfo.googleBtn.visiblePx ?? -1) >= 44 && liveBackupInfo.h <= 52, JSON.stringify(liveBackupInfo.googleBtn));
    /* v23.206 ① — 라이브 재백업(2회째): '2회' 알약 + 시각 HH:MM:SS · 2줄 48px 유지 · 탭바 위 페이드 실측 */
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(250);
    const dlP2 = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    if (dlP2) await dlP2;
    await p.waitForTimeout(380);
    const liveAgain = await p.evaluate(() => {
      const n = document.querySelector('[data-testid="me-backup-notice"]');
      if (!n) return null;
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const nr = n.getBoundingClientRect(); const cr = card?.getBoundingClientRect(); const nv = nav?.getBoundingClientRect();
      const pl = document.querySelector('[data-testid="me-backup-notice-count"]');
      const tm = document.querySelector('[data-testid="me-backup-notice-time"]');
      const pr = pl?.getBoundingClientRect(); const tr2 = tm?.getBoundingClientRect();
      const span = n.querySelector('span.flex-1');
      const lines = [];
      if (span) {
        const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const txt = node.textContent ?? '';
          for (let i = 0; i < txt.length; i += 1) {
            const rg = document.createRange(); rg.setStart(node, i); rg.setEnd(node, i + 1);
            const rc = rg.getBoundingClientRect();
            if (!rc.height) { rg.detach?.(); continue; }
            const top = Math.round(rc.top);
            let line = lines.find((x) => Math.abs(x.top - top) <= 2);
            if (!line) { line = { top, text: '' }; lines.push(line); }
            line.text += txt[i];
            rg.detach?.();
          }
        }
      }
      lines.sort((a, b) => a.top - b.top);
      const fade = document.querySelector('[data-testid="nav-scroll-fade"]');
      const fr = fade?.getBoundingClientRect();
      return {
        count: n.getAttribute('data-backup-count'), rebackup: n.getAttribute('data-rebackup'),
        h: Math.round(nr.height), top: Math.round(nr.top), bottom: Math.round(nr.bottom),
        pill: pl ? { text: (pl.innerText ?? '').trim(), w: Math.round(pr.width), h: Math.round(pr.height), bg: getComputedStyle(pl).backgroundColor } : null,
        time: tm ? { text: (tm.innerText ?? '').replace(/\s+/g, ' ').trim(), visible: tr2.width > 0 && tr2.height > 0 } : null,
        lines: lines.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
        cardTop: cr ? Math.round(cr.top) : null, navTop: nv ? Math.round(nv.top) : null,
        fade: fade && fr ? { top: Math.round(fr.top), bottom: Math.round(fr.bottom), h: Math.round(fr.height), pe: getComputedStyle(fade).pointerEvents } : null,
        text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    await shot(p, '39b-me-backup-rebackup-live');
    rec(`⑬-14d v23.206 ① 라이브 3회째 백업(한 줄 권유 · 3회 알약 + HH:MM:SS) — count ${liveAgain?.count} · rebackup ${liveAgain?.rebackup} · '${liveAgain?.pill?.text ?? ''}' 알약 ${liveAgain?.pill?.w}×${liveAgain?.pill?.h}(${liveAgain?.pill?.bg ?? ''}) · 시각 '${liveAgain?.time?.text ?? ''}' 보임 ${liveAgain?.time?.visible} · ${liveAgain?.h}px ${liveAgain?.lines?.length ?? 0}줄 ${JSON.stringify(liveAgain?.lines ?? [])} · 띠 bottom ${liveAgain?.bottom} ≤ 카드 top ${liveAgain?.cardTop} · 탭바 위 페이드 ${liveAgain?.fade?.top}~${liveAgain?.fade?.bottom}(h ${liveAgain?.fade?.h})`,
      Boolean(liveAgain) && liveAgain.count === '3' && liveAgain.rebackup === '1' && liveAgain.pill?.text === '3회' && liveAgain.pill?.w === 18 && liveAgain.pill?.h === 18 && liveAgain.pill?.bg === 'rgb(23, 95, 214)' &&
        liveAgain.time?.visible === true && /^· \d\d:\d\d:\d\d$/.test(liveAgain.time?.text ?? '') && liveAgain.h <= 52 && liveAgain.h === 48 && liveAgain.lines.length === 2 &&
        liveAgain.lines[1].startsWith('3회째 백업 — 계정 연결하면 어디서든 이어져요') && / · \d\d:\d\d:\d\d$/.test(liveAgain.lines[1]) && liveAgain.bottom <= liveAgain.cardTop &&
        Boolean(liveAgain.fade) && liveAgain.fade.bottom === liveAgain.navTop && liveAgain.fade.h === 16 && liveAgain.fade.pe === 'none',
      JSON.stringify(liveAgain).slice(0, 620));
    await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
    await p.waitForTimeout(220);

    /* v23.206 ③ — 라이브 복원 실패 원인 안내: 깨진 JSON 파일 → me-restore-error(role=alert · parse) · 데이터 무변 · × 닫기 */
    const brokenPath = path.join(SRC, 'live-backup-broken.json');
    writeFileSync(brokenPath, '{"app":"moaplan","data": {"plans": [ ');
    const statsBeforeLive = await p.evaluate(() => (document.querySelector('[data-testid="me-profile-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim());
    await p.locator('input[type="file"]').setInputFiles(brokenPath).catch(() => undefined);
    await p.waitForTimeout(700);
    const liveErr = await p.evaluate(() => {
      const a = document.querySelector('[data-testid="me-restore-error"]');
      if (!a) return null;
      const r = a.getBoundingClientRect();
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const cr = card?.getBoundingClientRect();
      return {
        code: a.getAttribute('data-error-code'), role: a.getAttribute('role'),
        title: a.querySelector('[data-testid="me-restore-error-title"]')?.innerText ?? '',
        body: a.querySelector('[data-testid="me-restore-error-body"]')?.innerText ?? '',
        safe: a.querySelector('[data-testid="me-restore-error-safe"]')?.innerText ?? '',
        file: a.querySelector('[data-testid="me-restore-error-file"]')?.innerText ?? '',
        close: Boolean(a.querySelector('[data-testid="me-restore-error-close"]')),
        top: Math.round(r.top), bottom: Math.round(r.bottom), aboveCard: cr ? r.bottom <= cr.top : null,
        toast: document.querySelectorAll('[data-testid="toast"]').length, modal: Boolean(document.querySelector('[data-testid="restore-preview"]')),
        sw: document.documentElement.scrollWidth,
        stats: (document.querySelector('[data-testid="me-profile-card"]')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      };
    });
    await shot(p, '39c-me-restore-error-live');
    rec(`⑬-14e v23.206 ③ 라이브 복원 실패 원인 안내 — 깨진 JSON(live-backup-broken.json) → code ${liveErr?.code} · role ${liveErr?.role} · '${liveErr?.title ?? ''}' · '${(liveErr?.body ?? '').slice(0, 30)}…' · 안전 '${liveErr?.safe ?? ''}' · 파일 ${liveErr?.file ?? ''} · × ${liveErr?.close} · 카드 위(겹침 0) · 모달 ${liveErr?.modal} · 토스트 ${liveErr?.toast} · 데이터 무변 ${liveErr?.stats === statsBeforeLive}`,
      Boolean(liveErr) && liveErr.code === 'parse' && liveErr.role === 'alert' && liveErr.title === '파일이 깨져 열 수 없어요' && liveErr.body.includes('JSON 형식이 맞지 않아요') &&
        liveErr.safe === '아무것도 바뀌지 않았어요 — 지금 일정은 그대로예요' && liveErr.file === 'live-backup-broken.json' && liveErr.close === true &&
        liveErr.aboveCard === true && liveErr.toast === 0 && liveErr.modal === false && liveErr.sw <= 390 && liveErr.stats === statsBeforeLive,
      JSON.stringify(liveErr).slice(0, 620));
    await p.getByTestId('me-restore-error-close').click().catch(() => undefined);
    await p.waitForTimeout(220);
    const liveErrClosed = await p.evaluate(() => ({ err: Boolean(document.querySelector('[data-testid="me-restore-error"]')), modal: Boolean(document.querySelector('[data-testid="restore-preview"]')) }));
    rec(`⑬-14f v23.206 ③ 라이브 원인 안내 × 닫기 — 경고 ${liveErrClosed.err ? 1 : 0} · 모달 ${liveErrClosed.modal ? 1 : 0} · 데이터 무변`,
      liveErrClosed.err === false && liveErrClosed.modal === false, JSON.stringify(liveErrClosed));
    const liveBackupToast = false;
    /* v23.206 ② — 백업 성공 사실이 06a 카드 제목 줄 배지(me-last-backup)에 남는다. */
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(300);
    const liveBadge0 = await p.evaluate(() => {
      const b = document.querySelector('[data-testid="me-last-backup"]');
      const card = document.querySelector('[data-testid="me-backup-card"]');
      const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
      const cr = card?.getBoundingClientRect(); const nr = nav?.getBoundingClientRect();
      return { badge: b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null, cardB: cr ? Math.round(cr.bottom) : null, navTop: nr ? Math.round(nr.top) : null };
    });
    await shot(p, '34-me-last-backup-badge-live');
    rec(`⑬-1c v23.206 ② 라이브 백업 성공 → 06a 카드 제목 줄 배지 — '${liveBadge0.badge ?? ''}' · 카드 bottom ${liveBadge0.cardB} ≤ 탭바 ${liveBadge0.navTop}`,
      liveBadge0.badge === '최근 백업 방금 전' && liveBadge0.cardB !== null && liveBadge0.cardB <= liveBadge0.navTop, JSON.stringify(liveBadge0));
    if (ownText) {
      const otherPayload = JSON.parse(ownText);
      otherPayload.user = { id: 'live-other-v23197', name: '박지민', handle: 'jimin' };
      const otherPath = path.join(SRC, 'live-backup-other.json');
      writeFileSync(otherPath, JSON.stringify(otherPayload, null, 2));
      await p.locator('input[type="file"]').setInputFiles(otherPath).catch(() => undefined);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(350);
      const L1 = await previewNow();
      const toastOnModal = await p.evaluate(() => document.querySelectorAll('[data-testid="toast"]').length);
      const badgeOnModal = await p.evaluate(() => { const b = document.querySelector('[data-testid="me-last-backup"]'); return b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
      rec(`⑬-1d v23.206 ② 모달이 배경 토스트를 닫아도 배지 유지(모달 밖) — '${badgeOnModal ?? ''}' · 토스트 0`, badgeOnModal === '최근 백업 방금 전', String(badgeOnModal));
      await shot(p, '26-q5-other-preview-live');
      rec(`⑬-1b v23.206 ② 모달 오픈 시 배경 백업 토스트 닫힘(라이브) — 백업 토스트 ${liveBackupToast ? 1 : 0} → 모달 연 뒤 ${toastOnModal}`,
        toastOnModal === 0, `before=${liveBackupToast} → after=${toastOnModal}`);
      rec(`⑬-2 Q5 다른 계정 파일 통합 미리보기(라이브) — 노란 줄 '${L1.other ?? ''}' · [${L1.confirm ?? ''}] · 옛 restore-other-backup ${L1.oldOther} · 넘침 ${L1.sw}`,
        L1.open && L1.other === '박지민님이 만든 백업이에요 — 내 계정에 새 일정으로 추가돼요(기존 일정은 그대로) (@jimin)' && L1.confirm === '그래도 복원' && !L1.oldOther && L1.sw <= 390 && L1.right <= 390,
        JSON.stringify(L1));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(500);

      /* Q5-② 같은 파일 1차 복원 → 재선택 중복 경고 */
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.locator('input[type="file"]').setInputFiles(ownPath).catch(() => undefined);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(350);
      const L2 = await previewNow();
      await shot(p, '30-first-restore-preview-live');
      await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
      let hist = null;
      for (let i = 0; i < 30; i += 1) {
        await p.waitForTimeout(700);
        hist = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('moaplan.restore.history.v1') ?? 'null'); } catch { return null; } }).catch(() => null);
        if (Array.isArray(hist) && hist.length > 0) break;
      }
      await p.waitForLoadState('networkidle').catch(() => undefined);
      await p.waitForTimeout(1200);
      rec(`⑬-3 Q5 같은 파일 첫 복원(라이브) — 미리보기(중복 경고 ${L2.duplicate ? 1 : 0} · [${L2.confirm}] · 경고 없음) → 복원 → 지문 이력 ${Array.isArray(hist) ? hist.length : 'null'}건`,
        L2.open && !L2.duplicate && L2.confirm === '복원하기' && Array.isArray(hist) && hist.length >= 1 && typeof hist[0]?.fingerprint === 'string',
        JSON.stringify({ L2, hist: Array.isArray(hist) ? hist.map((h) => ({ fp: String(h.fingerprint).slice(0, 18), plans: h.plans, at: h.at })) : hist }).slice(0, 420));

      /* v23.206 ① — 같은 파일 복원 뒤 보관함 보드가 하나만 남는지(중복 보드 0) 확인 */
      await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2400);
      const SREST = await p.evaluate(() => {
        const pills = [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim());
        const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].length;
        return { pills, n: pills.length, uniq: new Set(pills).size, cards, board: (document.querySelector('[data-testid="stash-active-board"]')?.innerText ?? '').trim(), sw: document.documentElement.scrollWidth };
      });
      await shot(p, '31-stash-after-restore-live');
      rec(`⑬-3b v23.206 ① 같은 파일 복원 뒤 보관함 — 보드 알약 ${SREST.n}개(중복 0) · 장소 카드 ${SREST.cards}곳(그대로) · 넘침 ${SREST.sw}`,
        SREST.n === 1 && SREST.uniq === 1 && SREST.cards === 3 && SREST.sw <= 390, JSON.stringify(SREST));

      await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2400);
      for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('me-restore-file').count()) break; await p.waitForTimeout(500); }
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.locator('input[type="file"]').setInputFiles(ownPath).catch(() => undefined);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 6000 }).catch(() => undefined);
      await p.waitForTimeout(350);
      const L3 = await previewNow();
      await shot(p, '27-q5-duplicate-preview-live');
      rec(`⑬-4 Q5 같은 파일 재선택 중복 경고(라이브) — '${L3.duplicate ?? ''}' · [${L3.confirm ?? ''}] · 넘침 ${L3.sw}`,
        L3.open && /^이 파일로 이미 \d{1,2}월 \d{1,2}일에 복원했어요 — 다시 복원하면 일정이 한 벌 더 생겨요$/.test(L3.duplicate ?? '') && L3.confirm === '그래도 복원' && L3.sw <= 390,
        JSON.stringify(L3));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(300);
      const badgeAfterRestore = await p.evaluate(() => { const b = document.querySelector('[data-testid="me-last-backup"]'); return b ? (b.innerText ?? '').replace(/\s+/g, ' ').trim() : null; });
      await shot(p, '35-me-last-backup-after-restore-live');
      rec(`⑬-4b v23.206 ② 복원 뒤에도 마이 카드 배지 유지 — '${badgeAfterRestore ?? ''}'`, /^(최근 백업 방금 전|오늘 \d{2}:\d{2} 백업됨)$/.test(badgeAfterRestore ?? ''), String(badgeAfterRestore));
    }

    /* Q4-① 준비물 항목 실행 취소(라이브) + v23.206 ① 준비물 상단 진행 카드 잘림 해소 실측 */
    if (PLAN_URL) {
      const ckLive = () => p.evaluate(() => {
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
          scrollY: Math.round(window.scrollY), headerBottom: hb, headerH: hdr ? Math.round(hdr.getBoundingClientRect().height) : null,
          hint: Boolean(hint), progressTop: pr ? Math.round(pr.top) : null,
          titleRect, titleClearPx: titleRect && hb !== null ? titleRect.top - hb : null,
          cardClearPx: pr && hb !== null ? Math.round(pr.top) - hb : null,
          slack: root?.getAttribute('data-checklist-undo-slack') ?? null,
          scrollMarginTop: root ? getComputedStyle(root).scrollMarginTop : null,
          progressText: prog ? (prog.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          sw: document.documentElement.scrollWidth,
        };
      });
      await p.goto(PLAN_URL, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2600);
      await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
      await p.waitForTimeout(1500);
      const CKF = await ckLive();
      await shot(p, '27b-checklist-fresh-live');
      /* 라이브 헤더 높이는 제목 줄 수에 따라 101(1줄)~114(2줄) — 말풍선이 없으면 헤더 추가분(25px)이 없다. */
      rec(`⑬-13 v23.206 ① 준비물 탭 진입(라이브) — live-hint ${CKF.hint ? 1 : 0} · 헤더 ${CKF.headerH}px(bottom ${CKF.headerBottom}) ≤ 진행 카드 top ${CKF.progressTop} · 완료 줄 여유 ${CKF.titleClearPx}px≥0 · scroll-mt ${CKF.scrollMarginTop} · '${CKF.progressText ?? ''}'`,
        CKF.hint === false && (CKF.headerH ?? 999) <= 120 && CKF.progressTop !== null && CKF.progressTop >= CKF.headerBottom && (CKF.titleClearPx ?? -1) >= 0 && CKF.scrollMarginTop === '104px' && / \/ \d+ 완료/.test(CKF.progressText ?? '') && CKF.sw <= 390, JSON.stringify(CKF).slice(0, 460));
      const packBtn = p.getByTestId('checklist-pack-overseas').first();
      const packStay = (await packBtn.count()) ? packBtn : p.getByTestId('checklist-pack-stay').first();
      await packStay.scrollIntoViewIfNeeded().catch(() => undefined);
      await packStay.click().catch(() => undefined);
      await p.waitForTimeout(1600);
      const ck0 = await p.evaluate(() => {
        const btns = [...document.querySelectorAll('button[aria-label$=" 삭제"]')];
        const b = btns.find((x) => !x.getAttribute('data-testid'));
        return { del: btns.length, label: btns[0]?.getAttribute('aria-label') ?? null, sw: document.documentElement.scrollWidth };
      });
      const itemText = (ck0.label ?? '').replace(/ 삭제$/, '');
      const delCk = p.locator(`button[aria-label="${itemText} 삭제"]`).first();
      await delCk.scrollIntoViewIfNeeded().catch(() => undefined);
      await p.waitForTimeout(250);
      const CKB = await ckLive();
      await shot(p, '28a-q4-checklist-before-delete-live');
      rec(`⑬-13b v23.206 ① 삭제 전(살짝 스크롤 ${CKB.scrollY}px) — 완료 줄 여유 ${CKB.titleClearPx}px≥0(잘림 0) · 헤더 bottom ${CKB.headerBottom} · 진행 카드 top ${CKB.progressTop} · live-hint ${CKB.hint ? 1 : 0} · '${CKB.progressText ?? ''}'`,
        (CKB.titleClearPx ?? -1) >= 0 && CKB.hint === false && CKB.sw <= 390, JSON.stringify({ scrollY: CKB.scrollY, headerBottom: CKB.headerBottom, titleRect: CKB.titleRect, titleClearPx: CKB.titleClearPx, progressText: CKB.progressText }));
      await delCk.click().catch(() => undefined);
      const TC = await readT(3500);
      await p.waitForTimeout(250);
      const ckGone = await p.locator(`button[aria-label="${itemText} 삭제"]`).count();
      const CKA = await ckLive();
      await shot(p, '28-q4-checklist-undo-live');
      const Gck = await p.evaluate(() => {
        const t = document.querySelector('[data-testid="toast"]');
        const nav = document.querySelector('nav[class*="fixed"][class*="bottom-0"]');
        const root = document.querySelector('[data-checklist-undo-slack]');
        if (!t) return null;
        const r = t.getBoundingClientRect(); const nr = nav ? nav.getBoundingClientRect() : null;
        return { gap: nr ? Math.round(nr.top - r.bottom) : null, navTop: nr ? Math.round(nr.top) : null, bottom: Math.round(r.bottom), slack: root?.getAttribute('data-checklist-undo-slack') ?? null };
      });
      rec(`⑬-13c v23.206 ① 삭제 직후(라이브) — 완료 줄 여유 ${CKA.titleClearPx}px≥0(잘림 0) · 헤더 bottom ${CKA.headerBottom} · slack ${CKA.slack} · '${CKA.progressText ?? ''}'`,
        (CKA.titleClearPx ?? -1) >= 0 && CKA.hint === false && CKA.slack === '1' && CKA.sw <= 390, JSON.stringify({ scrollY: CKA.scrollY, headerBottom: CKA.headerBottom, titleRect: CKA.titleRect, titleClearPx: CKA.titleClearPx, progressText: CKA.progressText }));
      rec(`⑬-5b v23.206 ② 준비물 실행 취소 토스트(라이브) — 탭바 위 간격 ${Gck?.gap ?? 'null'}px≥8 · 스크롤 여유 slack=${Gck?.slack}`,
        Boolean(Gck) && Gck.gap !== null && Gck.gap >= 8 && Gck.bottom <= Gck.navTop && Gck.slack === '1', JSON.stringify(Gck));
      rec(`⑬-5 Q4 준비물 항목 실행 취소(라이브) — 항목 '${itemText}' 삭제 → '${TC?.msg ?? ''}' + [${TC?.action ?? ''}] → 숨김(${ckGone})`,
        ck0.del > 0 && Boolean(itemText) && ckGone === 0 && Boolean(TC) && TC.msg === `준비물에서 삭제했어요 · ${itemText}` && TC.action === '실행 취소' && TC.actionVisible && TC.sw <= 390,
        JSON.stringify({ ck0, TC, ckGone }));
      await p.getByTestId('toast-action').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const ckBack = await p.locator(`button[aria-label="${itemText} 삭제"]`).count();
      const CKR = await ckLive();
      await shot(p, '28b-q4-checklist-undo-restored-live');
      rec(`⑬-13d v23.206 ① [실행 취소] 복귀 직후(라이브) — 완료 줄 여유 ${CKR.titleClearPx}px≥0(잘림 0) · 헤더 bottom ${CKR.headerBottom} · slack ${CKR.slack} · '${CKR.progressText ?? ''}'`,
        (CKR.titleClearPx ?? -1) >= 0 && CKR.hint === false && CKR.slack === '0' && CKR.sw <= 390 && CKR.progressText === CKB.progressText, JSON.stringify({ scrollY: CKR.scrollY, headerBottom: CKR.headerBottom, titleRect: CKR.titleRect, titleClearPx: CKR.titleClearPx, progressText: CKR.progressText }));
      rec(`⑬-6 Q4 준비물 [실행 취소] 복귀(라이브) — '${itemText}' 다시 ${ckBack}개`, ckBack === 1, `back=${ckBack}`);
    }

    /* Q4-② 보관함 단건 실행 취소(라이브 · ⑪-e 에서 담은 3곳) */
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.waitForTimeout(2200);
    const st0 = await p.evaluate(() => ({
      del: document.querySelectorAll('[data-testid="stash-delete"]').length,
      pills: [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()),
      first: (() => { const el = document.querySelector('[data-testid="stash-delete"]'); const card = el?.closest('.rounded-2xl'); return card ? (card.querySelector('h3')?.innerText ?? '').trim() : null; })(),
      sw: document.documentElement.scrollWidth,
    }));
    if (st0.del > 0) {
      await p.getByTestId('stash-delete').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.getByTestId('stash-delete').first().click().catch(() => undefined);
      const TS = await readT(3500);
      await p.waitForTimeout(250);
      const st1 = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '29-q4-stash-undo-live');
      const Gst = await p.evaluate(() => {
        const t = document.querySelector('[data-testid="toast"]');
        const nav = document.querySelector('nav[class*="fixed"][class*="bottom-0"]');
        if (!t) return null;
        const r = t.getBoundingClientRect(); const nr = nav ? nav.getBoundingClientRect() : null;
        return { gap: nr ? Math.round(nr.top - r.bottom) : null, navTop: nr ? Math.round(nr.top) : null, bottom: Math.round(r.bottom) };
      });
      rec(`⑬-7b v23.206 ② 보관함 실행 취소 토스트(라이브) — 탭바 위 간격 ${Gst?.gap ?? 'null'}px≥8`,
        Boolean(Gst) && Gst.gap !== null && Gst.gap >= 8 && Gst.bottom <= Gst.navTop, JSON.stringify(Gst));
      const lineMin = TS?.lines?.length ? Math.min(...TS.lines.map((l) => l.r - l.l)) : null;
      const lineMax = TS?.lines?.length ? Math.max(...TS.lines.map((l) => l.r - l.l)) : null;
      rec(`⑬-7c v23.206 하단 토스트 문구(라이브) — 2줄 ${JSON.stringify(TS?.lineTexts ?? [])} · 1행 '·' 끝 · 2행 '·' 시작 0 · nbsp ${TS?.nbspBeforeDot} · break-keep(${TS?.wordBreak}) + text-balance(${TS?.textWrap}) · 줄 ${TS?.lines?.length ?? 0}개 균형 · 알약 ${st0.pills?.length ?? 0}개`,
        Boolean(TS) && TS.wordBreak === 'keep-all' && TS.textWrap === 'balance' && (TS.lines?.length ?? 0) >= 1 && (TS.lines.length < 2 || lineMin >= lineMax * 0.45) && (st0.pills?.length ?? 0) === 1 &&
          Array.isArray(TS.lineTexts) && TS.lineTexts.length === 2 && TS.lineTexts[0].endsWith('·') && !TS.lineTexts[1].startsWith('·') && TS.nbspBeforeDot === true && TS.rawSpaceBeforeDot === false,
        JSON.stringify({ msg: TS?.msg, lineTexts: TS?.lineTexts, nbsp: TS?.nbspBeforeDot, rawSpace: TS?.rawSpaceBeforeDot, wb: TS?.wordBreak, tw: TS?.textWrap, lines: TS?.lines, pills: st0.pills }));
      rec(`⑬-7 Q4 보관함 단건 실행 취소(라이브) — '${TS?.msg ?? ''}' + [${TS?.action ?? ''}] · ${st0.del}→${st1} · 넘침 ${TS?.sw}`,
        Boolean(st0.first) && st1 === st0.del - 1 && Boolean(TS) && TS.msg === `보관함에서 삭제했어요 · ${st0.first}` && TS.action === '실행 취소' && TS.actionVisible && TS.sw <= 390,
        JSON.stringify({ st0, st1, TS }));
      /* v23.206 ③ — 보관함 끝 스크롤 하단 여유(토스트가 떠 있는 동안) 실측 + 캡처 */
      const SLACK = await p.evaluate(() => new Promise((res) => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        requestAnimationFrame(() => {
          const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].map((b) => b.closest('.rounded-2xl')).filter(Boolean);
          const last = cards[cards.length - 1];
          const t = document.querySelector('[data-testid="toast"]');
          res({ lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null, toastTop: t ? Math.round(t.getBoundingClientRect().top) : null, scrollY: Math.round(window.scrollY) });
        });
      }));
      await shot(p, '32-stash-slack-bottom-live');
      rec(`⑬-9 v23.206 ③ 보관함 끝 스크롤 하단 여유(라이브) — 마지막 카드 ${SLACK.lastBottom} ≤ 토스트 윗변 ${SLACK.toastTop}`,
        SLACK.lastBottom !== null && SLACK.toastTop !== null && SLACK.lastBottom <= SLACK.toastTop, JSON.stringify(SLACK));
      await p.getByTestId('toast-action').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const st2 = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '33-stash-undo-restored-live');
      rec(`⑬-8 Q4 보관함 [실행 취소] 복귀(라이브) — ${st1}→${st2} (기대 ${st0.del}) · 복귀 캡처`, st2 === st0.del, `count=${st2}`);

      /* v23.206 ①③④ — 360px 라이브: 보관함 토스트 2줄('·' 행두 0) · 끝 스크롤 하단 여유 · [실행 취소] 복귀 */
      await p.setViewportSize({ width: 360, height: 800 });
      await p.waitForTimeout(600);
      await p.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2400);
      const w360 = await p.evaluate(() => ({ del: document.querySelectorAll('[data-testid="stash-delete"]').length, pills: [...document.querySelectorAll('[data-testid="stash-board-pill"]')].map((el) => (el.innerText ?? '').replace(/\s+/g, ' ').trim()), first: (() => { const el = document.querySelector('[data-testid="stash-delete"]'); const card = el?.closest('.rounded-2xl'); return card ? (card.querySelector('h3')?.innerText ?? '').trim() : null; })(), sw: document.documentElement.scrollWidth }));
      await p.getByTestId('stash-delete').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await p.getByTestId('stash-delete').first().click().catch(() => undefined);
      const TW = await readT(3500);
      await p.waitForTimeout(250);
      const w360After = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '36-stash-undo-toast-360-live');
      const CS360 = await p.evaluate(() => new Promise((res) => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        requestAnimationFrame(() => {
          const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].map((b) => b.closest('.rounded-2xl')).filter(Boolean);
          const last = cards[cards.length - 1];
          const t = document.querySelector('[data-testid="toast"]');
          const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0') ?? document.querySelector('nav.fixed');
          res({ lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null, toastTop: t ? Math.round(t.getBoundingClientRect().top) : null, navTop: nav ? Math.round(nav.getBoundingClientRect().top) : null, scrollY: Math.round(window.scrollY), sw: document.documentElement.scrollWidth });
        });
      }));
      await shot(p, '37-stash-slack-bottom-360-live');
      rec(`⑬-10 v23.206 ① 360px 라이브 보관함 토스트 — 2줄 ${JSON.stringify(TW?.lineTexts ?? [])} · 1행 '·' 끝 · 2행 '·' 시작 0 · nbsp ${TW?.nbspBeforeDot} · [${TW?.action ?? ''}] · 넘침 ${TW?.sw}`,
        Boolean(TW) && TW.lineTexts.length === 2 && TW.lineTexts[0].endsWith('·') && !TW.lineTexts[1].startsWith('·') && TW.nbspBeforeDot === true && TW.rawSpaceBeforeDot === false && TW.msg === `보관함에서 삭제했어요 · ${w360.first}` && TW.action === '실행 취소' && TW.actionVisible && TW.sw <= 360,
        JSON.stringify({ msg: TW?.msg, lineTexts: TW?.lineTexts, first: w360.first, sw: TW?.sw }));
      rec(`⑬-11 v23.206 ③ 360px 라이브 보관함 끝 스크롤 하단 여유 — 마지막 카드 ${CS360.lastBottom} ≤ 토스트 윗변 ${CS360.toastTop} · scrollY ${CS360.scrollY} · 넘침 ${CS360.sw}`,
        w360.pills.length === 1 && w360.sw <= 360 && CS360.lastBottom !== null && CS360.toastTop !== null && CS360.lastBottom <= CS360.toastTop && CS360.sw <= 360, JSON.stringify({ w360, CS360 }));
      await p.getByTestId('toast-action').click().catch(() => undefined);
      await p.waitForTimeout(600);
      const w360Back = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
      await shot(p, '38-stash-undo-restored-360-live');
      rec(`⑬-12 v23.206 ④ 360px 라이브 [실행 취소] 복귀 — ${w360After}→${w360Back} (기대 ${w360.del})`, w360Back === w360.del && w360After === w360.del - 1, `count=${w360Back}`);

      /* v23.206 ① — 360px 라이브: 06a 백업 성공 상단 wrap 알약(화면 맨 위 topOffset 8 · 배너 제목 줄 위에서 끝) */
      await p.goto(`${BASE}/#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2200);
      for (let i = 0; i < 14; i += 1) { if (await p.getByTestId('me-backup-export').count()) break; await p.waitForTimeout(500); }
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(300);
      /* 백업 횟수 픽스처를 0으로 되돌려 표준 문구(3번째 백업 권유 꼬리 없음)로 360px 컷을 찍는다. */
      await p.evaluate(() => { try { localStorage.setItem('moaplan.backup.count', '0'); } catch { /* ignore */ } });
      const dl360L = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
      await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
      await dl360L;
      await p.waitForTimeout(150);
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(250);
      const live360 = await p.evaluate(() => {
        const n = document.querySelector('[data-testid="me-backup-notice"]');
        const t = document.querySelector('[data-testid="toast"]');
        const card = document.querySelector('[data-testid="me-backup-card"]');
        const hdr = document.querySelector('header');
        const profile = document.querySelector('[data-testid="me-profile-card"]');
        if (!n) return { none: true, toast: Boolean(t) };
        const nr = n.getBoundingClientRect();
        const span = (n.querySelector('span.flex-1') ?? n.querySelector('span'));
        const lineList = [];
        if (span) {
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
        }
        lineList.sort((a, b) => a.top - b.top);
        const badge = document.querySelector('[data-testid="me-last-backup"]');
        const banner = document.querySelector('[data-testid="guest-save-warning"]');
        const bannerToggle = document.querySelector('[data-testid="guest-warning-toggle"]');
        const note = document.querySelector('[data-testid="me-storage-note"]');
        const cr = card ? card.getBoundingClientRect() : null;
        const hr = hdr ? hdr.getBoundingClientRect() : null;
        const pr = profile ? profile.getBoundingClientRect() : null;
        const bnr = banner ? banner.getBoundingClientRect() : null;
        const tgr = bannerToggle ? bannerToggle.getBoundingClientRect() : null;
        const ntr = note ? note.getBoundingClientRect() : null;
        const noteSpans = note ? [...note.querySelectorAll('span')].map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText ?? '').trim(), top: Math.round(r.top), bottom: Math.round(r.bottom) }; }) : [];
        const btns = [...(card?.querySelectorAll('button') ?? [])].map((b) => b.getBoundingClientRect());
        const overlap = (a, b) => Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)));
        return {
          placement: n.getAttribute('data-placement'), role: n.getAttribute('role'),
          top: Math.round(nr.top), bottom: Math.round(nr.bottom), h: Math.round(nr.height),
          lines: lineList.map((l) => l.text.replace(/\u00A0/g, ' ').trim()),
          raw: span?.textContent ?? '',
          nbspWord: Boolean(span?.textContent?.includes('숙소\u00A0비번')),
          close: Boolean(n.querySelector('[data-testid="me-backup-notice-close"]')),
          toast: Boolean(t),
          headerBottom: hr ? Math.round(hr.bottom) : null, profileBottom: pr ? Math.round(pr.bottom) : null,
          banner: bnr ? { top: Math.round(bnr.top), bottom: Math.round(bnr.bottom) } : null,
          bannerToggle: tgr ? { top: Math.round(tgr.top), bottom: Math.round(tgr.bottom) } : null,
          note: ntr ? { top: Math.round(ntr.top), bottom: Math.round(ntr.bottom) } : null,
          noteSpans,
          noticeVsHeader: hr ? overlap(nr, hr) : null, noticeVsProfile: pr ? overlap(nr, pr) : null,
          noticeVsBanner: bnr ? overlap(nr, bnr) : null, noticeVsBannerToggle: tgr ? overlap(nr, tgr) : null, noticeVsNote: ntr ? overlap(nr, ntr) : null,
          noticeVsCard: cr ? overlap(nr, cr) : null,
          noticeVsBtn: btns.length ? overlap(nr, { top: Math.min(...btns.map((r) => r.top)), bottom: Math.max(...btns.map((r) => r.bottom)) }) : null,
          cardTop: cr ? Math.round(cr.top) : null, cardBottom: cr ? Math.round(cr.bottom) : null,
          badge: badge ? (badge.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          badgeLines: badge ? badge.getClientRects().length : null,
          text: (n.innerText ?? '').replace(/\s+/g, ' ').trim(), scrollY: Math.round(window.scrollY), sw: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '40-me-backup-inline-notice-360-live');
      rec(`⑬-15 v23.206 ① 360px 라이브 백업 성공 인라인 띠 — 토스트 ${live360.toast ? 1 : 0} · top ${live360.top}~${live360.bottom}(h ${live360.h}) · ${live360.lines?.length ?? 0}줄 ${JSON.stringify(live360.lines ?? [])} · 헤더 bottom ${live360.headerBottom} · 배너 top ${live360.banner?.top} · 제목 줄 top ${live360.bannerToggle?.top} · 요약 top ${live360.note?.top} · 겹침(헤더/배너/제목/요약/프로필/카드/버튼) ${live360.noticeVsHeader}/${live360.noticeVsBanner}/${live360.noticeVsBannerToggle}/${live360.noticeVsNote}/${live360.noticeVsProfile}/${live360.noticeVsCard}/${live360.noticeVsBtn} · 배지 '${live360.badge ?? ''}'`,
        live360.placement === 'inline' && live360.role === 'status' && live360.toast === false && live360.close === true && live360.top >= live360.headerBottom && live360.top >= (live360.profileBottom ?? 0) &&
        live360.h <= 52 && live360.lines?.length === 2 && live360.lines.every((l) => !l.startsWith('·')) && !live360.lines.some((l, i) => l.endsWith('숙소') || (i > 0 && l.startsWith('비번')) || l.endsWith('보관함') || l.endsWith('·')) && live360.lines[1]?.includes('숙소 비번·예약번호') && live360.nbspWord === true &&
        /일정\u00A0\d+개\(예시 포함\)/.test(live360.raw ?? '') && live360.noticeVsHeader === 0 && live360.noticeVsBanner === 0 && live360.noticeVsBannerToggle === 0 && live360.noticeVsNote === 0 && live360.noticeVsProfile === 0 && live360.noticeVsCard === 0 && live360.noticeVsBtn === 0 &&
        live360.bottom <= live360.cardTop && /일정 \d+개\(예시 포함\) · 장소 \d+곳 · 보관함 \d+개 백업됨 숙소 비번·예약번호 포함 — 남에게 보내지 마세요$/.test(live360.text ?? ''),
        JSON.stringify(live360).slice(0, 620));
      rec(`⑬-15b v23.206 ① 360px 라이브 백업 띠 겹침 0 — 띠 top ${live360.top} ≥ 배너 bottom ${live360.banner?.bottom} · ≥ 요약 bottom ${live360.note?.bottom} · ≥ 지우기 줄 bottom ${live360.noteSpans?.[1]?.bottom} · 띠 bottom ${live360.bottom} ≤ 카드 top ${live360.cardTop} · 배지 '${live360.badge ?? ''}' 한 줄 · 넘침 ${live360.sw}`,
        Boolean(live360.bannerToggle && live360.note && live360.noteSpans?.[1]) && live360.bottom <= live360.cardTop && live360.top >= live360.banner.bottom && live360.top >= live360.note.bottom && live360.top >= live360.noteSpans[1].bottom &&
        live360.noticeVsBannerToggle === 0 && live360.noticeVsNote === 0 && live360.noticeVsCard === 0 && live360.noticeVsBtn === 0 && live360.badge === '최근 백업 방금 전' && live360.badgeLines === 1 && live360.scrollY === 0 && live360.sw <= 360,
        JSON.stringify({ bottom: live360.bottom, cardTop: live360.cardTop, bannerToggle: live360.bannerToggle, note: live360.note, noteSpans: live360.noteSpans, badge: live360.badge, sw: live360.sw }).slice(0, 460));
      await p.getByTestId('me-backup-notice-close').click().catch(() => undefined);
      await p.waitForTimeout(250);

      /* v23.206 ③ — 360px 라이브 준비물 **실제 스크롤**(scrollY > 0) 증빙: 항목을 추가해 목록을 늘린 뒤 40px 스크롤 · 완료 줄 잘림 0 */
      await p.goto(PLAN_URL, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
      await p.waitForTimeout(2600);
      await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
      await p.waitForTimeout(1500);
      const ckAddInput = p.locator('input[placeholder^="예)"]').first();
      for (let k = 1; k <= 5; k += 1) {
        if (!(await ckAddInput.count())) break;
        await ckAddInput.scrollIntoViewIfNeeded().catch(() => undefined);
        await ckAddInput.fill(`스크롤 확인 준비물 ${k}`).catch(() => undefined);
        await p.waitForTimeout(120);
        await p.getByLabel('체크리스트 추가').first().click().catch(() => undefined);
        await p.waitForTimeout(550);
      }
      await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
      await p.waitForTimeout(250);
      const ckMax360 = await p.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
      const ckTarget360 = Math.min(40, ckMax360);
      await p.evaluate((y) => window.scrollTo(0, y), ckTarget360).catch(() => undefined);
      await p.waitForTimeout(400);
      const CK360 = await p.evaluate(() => {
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
          scrollY: Math.round(window.scrollY), maxScroll: Math.round(Math.max(0, document.documentElement.scrollHeight - window.innerHeight)),
          headerBottom: hb, headerH: hdr ? Math.round(hdr.getBoundingClientRect().height) : null,
          hint: Boolean(hint), progressTop: pr ? Math.round(pr.top) : null,
          titleRect, titleClearPx: titleRect && hb !== null ? titleRect.top - hb : null,
          cardClearPx: pr && hb !== null ? Math.round(pr.top) - hb : null,
          scrollMarginTop: root ? getComputedStyle(root).scrollMarginTop : null,
          progressText: prog ? (prog.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
          sw: document.documentElement.scrollWidth,
        };
      });
      await shot(p, '41-checklist-scrolled-360-live');
      rec(`⑬-16 v23.206 ③ 360px 라이브 준비물 실제 스크롤(scrollY > 0) — scrollY ${CK360.scrollY} (목표 ${ckTarget360} · max ${CK360.maxScroll}) · 헤더 bottom ${CK360.headerBottom} · 진행 카드 top ${CK360.progressTop} · 완료 줄 여유 ${CK360.titleClearPx}px≥4(mt-1.5) · live-hint ${CK360.hint ? 1 : 0} · '${CK360.progressText ?? ''}' · 넘침 ${CK360.sw}`,
        ckTarget360 > 0 && CK360.scrollY > 0 && CK360.scrollY === ckTarget360 && CK360.hint === false && (CK360.titleClearPx ?? -1) >= 4 && CK360.sw <= 360 && / \/ \d+ 완료/.test(CK360.progressText ?? ''),
        JSON.stringify({ ckTarget360, ...CK360 }).slice(0, 480));

      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForTimeout(500);
    } else {
      rec('⑬-7 Q4 보관함 실행 취소(라이브)', false, `보관함 카드 0 · sw=${st0.sw}`);
    }
  } catch (e) {
    rec('⑬ v23.206 라이브 검사', false, String(e).slice(0, 200));
  }


  rec('⑧ pageerror 0 (2부-2)', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');
  await ctx.close();
} catch (error) {
  rec('실행 오류 (2부-2)', false, error instanceof Error ? error.message : String(error));
} finally {
  if (token && ENV.url && ENV.anon) {
    const res = await fetch(`${ENV.url}/rest/v1/rpc/delete_my_account`, { method: 'POST', headers: { apikey: ENV.anon, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null);
    cleanup = res ? String(res.status) : 'error';
    rec('⑨ 게스트 정리 delete_my_account', cleanup === '204', `status=${cleanup}`);
  } else {
    rec('⑨ 게스트 정리', false, `token=${Boolean(token)}`);
  }
  writeFileSync(path.join(OUT, 'shots-b2.json'), JSON.stringify({ at: new Date().toISOString(), version: LABEL, base: BASE, results, shots, raw: SRC, cleanup, errors: errors.slice(0, 5) }, null, 1));
  await browser.close().catch(() => undefined);
}
const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.206 라이브 2부-2(⑬) ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} · 게스트 정리 ${cleanup} ====`);
if (failed.length) process.exitCode = 1;
