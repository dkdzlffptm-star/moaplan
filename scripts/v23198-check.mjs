/**
 * v23.206 화면 검증 (데모 빌드 · 390×844 · 360×800) — 모아플랜 디자인·UI 개편 65탄(v23.206).
 *   ① 마이 버전 0.8.206 (v23.206)
 *   ② v23.206 ① Q5 중복 파일 복원 CTA 통일 — 같은 파일 재선택 미리보기 [그래도 복원] (390·360) · 첫 복원은 [복원하기] 유지
 *   ③ v23.206 ② 모달 오픈 시 배경 토스트 자동 닫힘 — 백업 완료 토스트가 떠 있는 채로 restore-preview 를 열면 토스트 0 (이전 1)
 *   ④ v23.206 ② 보관함 실행 취소 토스트 — 탭바 위 안전 간격(≥8px) · 스크롤 여백(pb 164)으로 마지막 카드가 토스트 위에 온전히 · 카드 복귀
 *   ⑤ 준비물 삭제 실행 취소 — pending 동안 스크롤 여유(pb 120) · 토스트 위로 마지막 항목 · 복귀
 *   ⑥ 내 저장 장소 실행 취소 · 복귀
 *   ⑦ 360px — 중복 미리보기 [그래도 복원] · 넘침 0 · 보관함 토스트 안전 간격
 *   ⑧ pageerror 0
 *
 *   npm run build:demo && npm run verify:v23198
 *   ① 마이 버전 0.8.206 (v23.206)
 *   ② Q5 다른 계정 백업 → restore-preview 경유(restore-preview-other 노란 줄 · '그래도 복원' · 옛 restore-other-backup 0) · 넘침 0 · 캡처
 *   ③ Q5 같은 파일 2회 → restore-preview-duplicate 노란 줄('이 파일로 이미 N월 N일에 복원했어요 — 다시 복원하면 일정이 한 벌 더 생겨요') · 이력 기록 · 캡처
 *   ④ Q4 보관함 단건 X → '보관함에서 삭제했어요 · {이름}' + [실행 취소] → 복귀(같은 자리) · 캡처
 *   ⑤ Q4 보관함 선택 삭제(2개) → '2개 장소를 보관함에서 삭제했어요' + [실행 취소] → 둘 다 복귀 · 캡처
 *   ⑥ Q4 준비물 항목 삭제 → '준비물에서 삭제했어요 · {항목}' + [실행 취소] → 복귀 · 캡처
 *   ⑦ Q4 내 저장 장소 삭제 → 내 장소에서 지웠어요 + [실행 취소] → 복귀 · 캡처
 *   ⑧ 360px — 같은 파일 미리보기 넘침 0 · 보관함 삭제 토스트 넘침 0
 *   ⑨ pageerror 0
 *
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v23198');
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
async function readToast(p, timeout = 4000) {
  const sel = '[data-testid="toast"]';
  const found = await p.waitForSelector(sel, { timeout }).then(() => true).catch(() => false);
  if (!found) return null;
  await p.waitForTimeout(120);
  return p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const act = el.querySelector('[data-testid="toast-action"]');
    const ar = act ? act.getBoundingClientRect() : null;
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      msg: (el.querySelector('span')?.innerText ?? '').replace(/\s+/g, ' ').trim(),
      action: act ? (act.innerText ?? '').trim() : null,
      actionVisible: ar ? ar.width > 0 && ar.right <= window.innerWidth + 1 : false,
      w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right),
      vw: window.innerWidth,
      sw: document.documentElement.scrollWidth,
    };
  });
}
const toastGeo = (p) => p.evaluate(() => {
  const t = document.querySelector('[data-testid="toast"]');
  const nav = document.querySelector('nav[class*="fixed"][class*="bottom-0"]') || document.querySelector('nav.fixed');
  if (!t) return null;
  const r = t.getBoundingClientRect();
  const nr = nav ? nav.getBoundingClientRect() : null;
  return {
    top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height),
    navTop: nr ? Math.round(nr.top) : null,
    gap: nr ? Math.round(nr.top - r.bottom) : null,
    placement: t.getAttribute('data-placement'),
    vh: window.innerHeight,
  };
});
const uploadFile = async (p, filePath) => {
  await p.locator('input[type="file"]').setInputFiles(filePath);
};
const previewInfo = (p) => p.evaluate(() => {
  const box = document.querySelector('[data-testid="restore-preview"]');
  if (!box) return { open: false, other: false };
  const txt = (id) => {
    const el = document.querySelector(`[data-testid="${id}"]`);
    return el ? (el.innerText ?? '').replace(/\s+/g, ' ').trim() : null;
  };
  const confirm = document.querySelector('[data-testid="restore-preview-confirm"]');
  const cancel = document.querySelector('[data-testid="restore-preview-cancel"]');
  const r = box.getBoundingClientRect();
  const cr = confirm ? confirm.getBoundingClientRect() : null;
  const xr = cancel ? cancel.getBoundingClientRect() : null;
  return {
    open: true,
    text: (box.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 400),
    other: txt('restore-preview-other'),
    duplicate: txt('restore-preview-duplicate'),
    confirm: confirm ? (confirm.innerText ?? '').trim() : null,
    cancel: cancel ? (cancel.innerText ?? '').trim() : null,
    confirmInView: cr ? cr.bottom <= window.innerHeight + 1 && cr.right <= window.innerWidth + 1 : false,
    cancelInView: xr ? xr.bottom <= window.innerHeight + 1 && xr.left >= -1 : false,
    oldOther: Boolean(document.querySelector('[data-testid="restore-other-backup"]')),
    w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right),
    vw: window.innerWidth,
    sw: document.documentElement.scrollWidth,
  };
});

try {
  /* ───────────── 390 · 기능 전수 ───────────── */
  {
    const vp = { width: 390, height: 844 };
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);

    /* ① 마이 버전 */
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => undefined);
    await p.waitForTimeout(300);
    let bodyText = await p.evaluate(() => document.body.innerText);
    if (!bodyText.includes(LABEL)) {
      const adv = p.getByTestId('me-advanced-toggle').first();
      if (await adv.count()) { await adv.click().catch(() => undefined); await p.waitForTimeout(700); bodyText = await p.evaluate(() => document.body.innerText); }
    }
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(200);
    record(`① 마이 버전 — ${LABEL}`, bodyText.includes(LABEL), `has=${bodyText.includes(LABEL)}`);

    /* ② Q5 마이 백업 파일 내려받기 → 다른 계정 파일 미리보기 */
    await p.getByTestId('me-backup-export').first().scrollIntoViewIfNeeded().catch(() => undefined);
    const dlPromise = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    const dl = await dlPromise;
    let ownPath = null;
    if (dl) {
      ownPath = path.join(OUT, 'backup-own-390.json');
      await dl.saveAs(ownPath).catch(() => undefined);
    }
    const ownRaw = ownPath && existsSync(ownPath) ? readFileSync(ownPath, 'utf8') : null;
    record('②-0 백업 파일 내려받기 — moaplan-backup-YYYY-MM-DD.json', Boolean(ownRaw) && ownRaw.includes('"app": "moaplan"') && ownRaw.includes('"data"'), `file=${dl?.suggestedFilename() ?? 'none'} · bytes=${ownRaw?.length ?? 0}`);
    /* v23.206 ② — 백업 완료 토스트가 떠 있는 동안 복원 미리보기 모달을 연다 — 모달이 열리면 배경 토스트가 닫혀야 한다. */
    /* v23.206 — 백업 성공 알림은 카드 직상단 인라인 띠(me-backup-notice)다(구 상단 토스트 폐지). */
    const TBackup = await p.evaluate(() => { const n = document.querySelector('[data-testid="me-backup-notice"]'); return n ? { text: (n.innerText ?? '').replace(/\s+/g, ' ').trim() } : null; });
    await shot(p, 'e0-backup-toast-390');

    if (ownRaw) {
      const otherPayload = JSON.parse(ownRaw);
      otherPayload.user = { id: 'other-user-v23197', name: '김민수', handle: 'minsu' };
      const otherPath = path.join(OUT, 'backup-other-390.json');
      writeFileSync(otherPath, JSON.stringify(otherPayload, null, 2));
      await uploadFile(p, otherPath);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(300);
      const P1 = await previewInfo(p);
      const toastWhileModal = await p.evaluate(() => document.querySelectorAll('[data-testid="toast"]').length);
      await shot(p, '02-restore-other-preview-390');
      await shot(p, 'e2-modal-open-clean-390');
      record('②-b v23.206 ② 모달 오픈 시 배경 토스트 0 — 백업 알림 띠(인라인) 떠 있음 → 모달 연 뒤 토스트 0',
        Boolean(TBackup) && toastWhileModal === 0,
        `backupNotice=${Boolean(TBackup)}(${(TBackup?.text ?? '').slice(0, 24)}) → modalOpenToast=${toastWhileModal}`);
      record("② Q5 다른 계정 파일 → restore-preview 경유 — 노란 줄 '{name}님이 만든 백업이에요 — 내 계정에 새 일정으로 추가돼요(기존 일정은 그대로)' + (@handle) · [그래도 복원] · 옛 restore-other-backup 0 · 넘침 0",
        P1.open && P1.other === '김민수님이 만든 백업이에요 — 내 계정에 새 일정으로 추가돼요(기존 일정은 그대로) (@minsu)' && P1.confirm === '그래도 복원' && P1.cancel === '취소' && !P1.oldOther && P1.sw <= P1.vw && P1.right <= P1.vw,
        JSON.stringify(P1).slice(0, 500));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);

      /* ③ Q5 같은 파일 1차 복원 → 다시 고르면 중복 경고 */
      const histBefore = await p.evaluate(() => localStorage.getItem('moaplan.restore.history.v1'));
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await uploadFile(p, ownPath);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(300);
      const P2 = await previewInfo(p);
      record('③-1 Q5 첫 복원 미리보기 — 다른 계정 줄 0 · 중복 경고 0 · [복원하기] · 이력 비어 있음',
        P2.open && !P2.other && !P2.duplicate && P2.confirm === '복원하기' && (!histBefore || histBefore === '[]'),
        JSON.stringify(P2).slice(0, 400));
      await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
      /* 복원 완료 → 1.4초 뒤 새로고침 */
      await p.waitForTimeout(2600);
      await p.waitForLoadState('networkidle').catch(() => undefined);
      await p.waitForTimeout(1200);
      const histAfter = await p.evaluate(() => {
        try { return JSON.parse(localStorage.getItem('moaplan.restore.history.v1') ?? '[]'); } catch { return null; }
      });
      record('③-2 Q5 복원 성공 → 파일 지문 이력 기록(moaplan.restore.history.v1)',
        Array.isArray(histAfter) && histAfter.length >= 1 && typeof histAfter[0]?.fingerprint === 'string' && histAfter[0].fingerprint.length > 0,
        JSON.stringify(histAfter).slice(0, 240));

      await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1300);
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await uploadFile(p, ownPath);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(300);
      const P3 = await previewInfo(p);
      const toastOnDup = await p.evaluate(() => document.querySelectorAll('[data-testid="toast"]').length);
      await shot(p, '03-restore-duplicate-preview-390');
      await shot(p, 'e1-duplicate-preview-390');
      record('③-3b v23.206 ① 중복 미리보기 — [그래도 복원] · 배경 토스트 0',
        P3.confirm === '그래도 복원' && toastOnDup === 0, `confirm=${P3.confirm} · toast=${toastOnDup}`);
      record('③-3 Q5 같은 파일 재선택 → restore-preview-duplicate 노란 줄(이미 N월 N일에 복원) · [그래도 복원] 통일(v23.206 ①) · 넘침 0',
        P3.open && !P3.other && /^이 파일로 이미 \d{1,2}월 \d{1,2}일에 복원했어요 — 다시 복원하면 일정이 한 벌 더 생겨요$/.test(P3.duplicate ?? '') && P3.confirm === '그래도 복원' && P3.sw <= P3.vw,
        JSON.stringify(P3).slice(0, 500));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);
    }

    /* 데모 상태에 검사용 일정(빈 Day · 준비물 2개) + 내 저장 장소 2곳 주입 */
    await p.evaluate(() => {
      const key = 'moaplan.demo.state.v2';
      const st = JSON.parse(localStorage.getItem(key) ?? '{}');
      const base = st.plans?.[0];
      if (!base) return;
      const plan = { ...base, id: 'plan_v23197', title: '검사용 빈 일정', start_date: '2027-01-21', end_date: '2027-01-21', share_slug: 'check-v23197', is_public: false, destination: '서울', currency: 'KRW', travel_mode: false, photos: [], polls: [], items: undefined, checklist: [
        { id: 'ck_v23197_1', text: '여권', done: false, assignee: '공통' },
        { id: 'ck_v23197_2', text: '충전기', done: false, assignee: '공통' },
      ], budget_krw: 0, memo: '' };
      delete plan.items;
      st.plans = (st.plans ?? []).filter((x) => x.id !== 'plan_v23197');
      st.plans.push(plan);
      st.members = (st.members ?? []).filter((m) => m.plan_id !== 'plan_v23197');
      st.members.push({ id: 'mem_v23197_me', plan_id: 'plan_v23197', name: '나', is_me: true, is_owner: true });
      st.savedPlaces = [
        { id: 'sp_v23197_1', user_id: base.owner_id, name: '서울 카페 하나', category: 'cafe', memo: '검사용', address: '서울 종로구', region: '종로', lat: 37.57, lng: 126.99, created_at: '2027-01-01T00:00:00.000Z' },
        { id: 'sp_v23197_2', user_id: base.owner_id, name: '서울 식당 둘', category: 'food', memo: '검사용', address: '서울 중구', region: '중구', lat: 37.56, lng: 126.98, created_at: '2027-01-01T00:00:01.000Z' },
      ];
      localStorage.setItem(key, JSON.stringify(st));
    });

    /* ④ Q4 보관함 단건 X → 즉시 숨김 + 토스트 + 실행 취소 → 같은 자리 복귀 */
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    const before = await p.evaluate(() => {
      const names = [...document.querySelectorAll('[data-testid="stash-select"]')].map((el) => {
        const card = el.closest('.rounded-2xl');
        return card ? (card.querySelector('h3')?.innerText ?? '').trim() : '';
      }).filter(Boolean);
      return { count: document.querySelectorAll('[data-testid="stash-delete"]').length, names };
    });
    await p.getByTestId('stash-delete').first().click().catch(() => undefined);
    const T1 = await readToast(p, 3000);
    await p.waitForTimeout(200);
    const afterDel = await p.evaluate(() => {
      const names = [...document.querySelectorAll('[data-testid="stash-select"]')].map((el) => {
        const card = el.closest('.rounded-2xl');
        return card ? (card.querySelector('h3')?.innerText ?? '').trim() : '';
      }).filter(Boolean);
      return { count: document.querySelectorAll('[data-testid="stash-delete"]').length, names };
    });
    await shot(p, '04-stash-single-undo-toast-390');
    const G1 = await toastGeo(p);
    const slack1 = await p.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      return new Promise((res) => requestAnimationFrame(() => {
        const cards = [...document.querySelectorAll('[data-testid="stash-delete"]')].map((b) => b.closest('.rounded-2xl')).filter(Boolean);
        const last = cards[cards.length - 1];
        const t = document.querySelector('[data-testid="toast"]');
        res({
          lastBottom: last ? Math.round(last.getBoundingClientRect().bottom) : null,
          toastTop: t ? Math.round(t.getBoundingClientRect().top) : null,
          scrollY: Math.round(window.scrollY),
          max: Math.round(document.documentElement.scrollHeight - window.innerHeight),
        });
      }));
    });
    await shot(p, 'e8-stash-slack-bottom-390');
    record('④-0 v23.206 ② 보관함 실행 취소 토스트 위치 — 탭바 위 안전 간격 ≥8px (탭바와 교차 0)',
      Boolean(G1) && G1.navTop !== null && G1.gap !== null && G1.gap >= 8 && G1.bottom <= G1.navTop,
      JSON.stringify(G1));
    record('④-0b v23.206 ② 보관함 스크롤 여유(pb 164) — 맨 아래에서 마지막 카드가 토스트 위에 온전히(lastBottom ≤ toastTop)',
      Boolean(G1) && slack1.lastBottom !== null && slack1.toastTop !== null && slack1.lastBottom <= slack1.toastTop,
      JSON.stringify(slack1));
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(120);
    record(
      "④ Q4 보관함 단건 X — 즉시 사라짐 · 토스트 '보관함에서 삭제했어요 · {이름}' + [실행 취소] · 넘침 0",
      Boolean(before.names[0]) && afterDel.count === before.count - 1 && !afterDel.names.includes(before.names[0]) &&
        Boolean(T1) && T1.msg === `보관함에서 삭제했어요 · ${before.names[0]}` && T1.action === '실행 취소' && T1.actionVisible && T1.sw <= 390,
      `before=${before.count}(${before.names[0]}) → after=${afterDel.count} · toast=${JSON.stringify(T1).slice(0, 220)}`,
    );
    await p.getByTestId('toast-action').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const afterUndo = await p.evaluate(() => {
      const names = [...document.querySelectorAll('[data-testid="stash-select"]')].map((el) => {
        const card = el.closest('.rounded-2xl');
        return card ? (card.querySelector('h3')?.innerText ?? '').trim() : '';
      }).filter(Boolean);
      return { count: document.querySelectorAll('[data-testid="stash-delete"]').length, names };
    });
    record(
      '④-b Q4 [실행 취소] → 카드가 원래 자리(첫 번째)로 복귀',
      afterUndo.count === before.count && afterUndo.names[0] === before.names[0],
      `count=${afterUndo.count} · first=${afterUndo.names[0]} · expected=${before.names[0]}`,
    );
    await shot(p, 'e4-stash-restored-390');

    /* ⑤ Q4 보관함 선택 삭제(2개) → 일괄 8초 지연 + 실행 취소 한 번에 복귀 */
    const sels = p.getByTestId('stash-select');
    await sels.nth(0).click().catch(() => undefined);
    await p.waitForTimeout(200);
    await sels.nth(1).click().catch(() => undefined);
    await p.waitForTimeout(300);
    await p.getByTestId('stash-bulk-delete').click().catch(() => undefined);
    const T2 = await readToast(p, 3000);
    await p.waitForTimeout(200);
    const afterBulk = await p.evaluate(() => document.querySelectorAll('[data-testid="stash-delete"]').length);
    await shot(p, '05-stash-bulk-undo-toast-390');
    record(
      "⑤ Q4 보관함 선택 삭제 — 2개 즉시 사라짐 · 토스트 '2개 장소를 보관함에서 삭제했어요' + [실행 취소] · 넘침 0",
      afterBulk === before.count - 2 && Boolean(T2) && T2.msg === '2개 장소를 보관함에서 삭제했어요' && T2.action === '실행 취소' && T2.actionVisible && T2.sw <= 390,
      `after=${afterBulk} · toast=${JSON.stringify(T2).slice(0, 220)}`,
    );
    await p.getByTestId('toast-action').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const afterBulkUndo = await p.evaluate(() => {
      const names = [...document.querySelectorAll('[data-testid="stash-select"]')].map((el) => {
        const card = el.closest('.rounded-2xl');
        return card ? (card.querySelector('h3')?.innerText ?? '').trim() : '';
      }).filter(Boolean);
      return { count: document.querySelectorAll('[data-testid="stash-delete"]').length, names };
    });
    record(
      '⑤-b Q4 선택 삭제 [실행 취소] → 둘 다 원래 자리로 복귀',
      afterBulkUndo.count === before.count && afterBulkUndo.names[0] === before.names[0] && afterBulkUndo.names[1] === before.names[1],
      `count=${afterBulkUndo.count} · first2=${afterBulkUndo.names.slice(0, 2).join(' / ')}`,
    );

    /* ⑥ Q4 준비물 항목 삭제 → 실행 취소 복귀 */
    await p.goto(`${BASE}/#/plan/plan_v23197`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1600);
    await p.getByTestId('plan-subtab-checklist').click().catch(() => undefined);
    await p.waitForTimeout(1200);
    const ckBefore = await p.evaluate(() => document.body.innerText.includes('여권') && document.body.innerText.includes('충전기'));
    await p.getByRole('button', { name: '여권 삭제' }).first().click().catch(() => undefined);
    const T3 = await readToast(p, 3000);
    await p.waitForTimeout(250);
    const ckGone = await p.evaluate(() => {
      const txt = [...document.querySelectorAll('span')].map((s) => (s.innerText ?? '').trim());
      return { hasPassport: txt.includes('여권'), hasCharger: txt.includes('충전기'), delBtn: document.querySelectorAll('[aria-label="여권 삭제"]').length };
    });
    await shot(p, '06-checklist-undo-toast-390');
    const G3 = await toastGeo(p);
    const ckSlack = await p.evaluate(() => {
      const root = document.querySelector('[data-checklist-undo-slack]');
      window.scrollTo(0, document.documentElement.scrollHeight);
      return new Promise((res) => requestAnimationFrame(() => {
        const del = [...document.querySelectorAll('button[aria-label$=" 삭제"]')];
        const last = del[del.length - 1];
        const t = document.querySelector('[data-testid="toast"]');
        res({
          attr: root ? root.getAttribute('data-checklist-undo-slack') : null,
          lastBottom: last ? Math.round(last.closest('div.rounded-xl')?.getBoundingClientRect().bottom ?? last.getBoundingClientRect().bottom) : null,
          toastTop: t ? Math.round(t.getBoundingClientRect().top) : null,
        });
      }));
    });
    await shot(p, 'e5-checklist-undo-390');
    record('⑥-0 v23.206 ② 준비물 실행 취소 — 탭바 위 안전 간격 ≥8px',
      Boolean(G3) && G3.navTop !== null && G3.gap !== null && G3.gap >= 8 && G3.bottom <= G3.navTop, JSON.stringify(G3));
    record('⑥-0b v23.206 ② 준비물 스크롤 여유(pb 120, data-checklist-undo-slack=1) — 맨 아래에서 마지막 항목이 토스트 위에 온전히',
      ckSlack.attr === '1' && ckSlack.lastBottom !== null && ckSlack.toastTop !== null && ckSlack.lastBottom <= ckSlack.toastTop,
      JSON.stringify(ckSlack));
    await p.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
    await p.waitForTimeout(120);
    record(
      "⑥ Q4 준비물 항목 삭제 — 즉시 숨김 · 토스트 '준비물에서 삭제했어요 · 여권' + [실행 취소] · 넘침 0",
      ckBefore && !ckGone.hasPassport && ckGone.hasCharger && ckGone.delBtn === 0 && Boolean(T3) && T3.msg === '준비물에서 삭제했어요 · 여권' && T3.action === '실행 취소' && T3.actionVisible && T3.sw <= 390,
      `gone=${JSON.stringify(ckGone)} · toast=${JSON.stringify(T3).slice(0, 220)}`,
    );
    await p.getByTestId('toast-action').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const ckBack = await p.evaluate(() => ({ delBtn: document.querySelectorAll('[aria-label="여권 삭제"]').length, hasPassport: [...document.querySelectorAll('span')].some((s) => (s.innerText ?? '').trim() === '여권') }));
    record('⑥-b Q4 준비물 [실행 취소] → 여권 항목 복귀(삭제 버튼 재등장)', ckBack.delBtn === 1 && ckBack.hasPassport, JSON.stringify(ckBack));
    const slackAfterUndo = await p.evaluate(() => document.querySelector('[data-checklist-undo-slack]')?.getAttribute('data-checklist-undo-slack') ?? null);
    record('⑥-c v23.206 ② 준비물 [실행 취소] 뒤 스크롤 여유 원복(slack=0)', slackAfterUndo === '0', `slack=${slackAfterUndo}`);

    /* ⑦ Q4 내 저장 장소 삭제 → 실행 취소 복귀 (지도 선택 시트) */
    await p.getByTestId('plan-subtab-timeline').click().catch(() => undefined);
    await p.waitForTimeout(800);
    await p.getByTestId('map-add-place-empty').first().click().catch(() => undefined);
    await p.waitForSelector('[data-testid="map-picker-saved-places"]', { timeout: 6000 }).catch(() => undefined);
    await p.waitForTimeout(600);
    const savedBefore = await p.evaluate(() => document.querySelectorAll('[data-testid="saved-place-delete"]').length);
    const delBtn = p.getByTestId('saved-place-delete').first();
    await delBtn.scrollIntoViewIfNeeded().catch(() => undefined);
    const savedName = await p.evaluate(() => {
      const row = document.querySelector('[data-saved-place-id]');
      return row ? (row.querySelector('.truncate')?.innerText ?? '').trim() : null;
    });
    await delBtn.click().catch(() => undefined);
    const T4 = await readToast(p, 3000);
    await p.waitForTimeout(250);
    const savedAfter = await p.evaluate(() => document.querySelectorAll('[data-testid="saved-place-delete"]').length);
    await shot(p, '07-saved-place-undo-toast-390');
    await shot(p, 'e6-saved-place-undo-390');
    const G4 = await toastGeo(p);
    record('⑦-0 v23.206 ② 내 저장 장소 실행 취소 토스트 — 넘침 0 · 화면 안',
      Boolean(G4) && G4.bottom <= G4.vh && G4.top >= 0, JSON.stringify(G4));
    record(
      "⑦ Q4 내 저장 장소 삭제 — 목록에서 즉시 빠짐 · '내 장소에서 지웠어요' + [실행 취소] · 넘침 0",
      savedBefore >= 2 && savedAfter === savedBefore - 1 && Boolean(T4) && Boolean(savedName) && T4.msg.includes(`'${savedName}'`) && T4.msg.includes('내 장소에서 지웠어요') && T4.action === '실행 취소' && T4.actionVisible && T4.sw <= 390,
      `before=${savedBefore} → after=${savedAfter} · name=${savedName} · toast=${JSON.stringify(T4).slice(0, 220)}`,
    );
    await p.getByTestId('toast-action').click().catch(() => undefined);
    await p.waitForTimeout(500);
    const savedBack = await p.evaluate(() => document.querySelectorAll('[data-testid="saved-place-delete"]').length);
    record('⑦-b Q4 내 저장 장소 [실행 취소] → 목록 복귀', savedBack === savedBefore, `count=${savedBack} / expected=${savedBefore}`);
    await ctx.close();
  }

  /* ───────────── 360 · 넘침 확인 ───────────── */
  {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
    await ctx.addInitScript(initScript);
    await ctx.route('**://maps.googleapis.com/**', (r) => r.abort()).catch(() => undefined);
    await ctx.route('**://maps.gstatic.com/**', (r) => r.abort()).catch(() => undefined);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
    await enterGuest(p);
    await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1300);
    const dlPromise = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.getByTestId('me-backup-export').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await p.getByTestId('me-backup-export').first().click().catch(() => undefined);
    const dl = await dlPromise;
    let ownPath = null;
    if (dl) {
      ownPath = path.join(OUT, 'backup-own-360.json');
      await dl.saveAs(ownPath).catch(() => undefined);
    }
    if (ownPath && existsSync(ownPath)) {
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await uploadFile(p, ownPath);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(300);
      const P360 = await previewInfo(p);
      await shot(p, '08-restore-preview-360');
      record('⑧ 360 Q5 복원 미리보기 — [취소]·[복원하기] 화면 안 · 가로 넘침 0',
        P360.open && P360.cancelInView && P360.confirmInView && P360.sw <= 360 && P360.right <= 360,
        JSON.stringify(P360).slice(0, 400));
      /* v23.206 ① — 360 중복 파일 미리보기 CTA [그래도 복원] */
      await p.getByTestId('restore-preview-confirm').click().catch(() => undefined);
      await p.waitForTimeout(2600);
      await p.waitForLoadState('networkidle').catch(() => undefined);
      await p.waitForTimeout(1000);
      await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
      await p.waitForTimeout(1300);
      await p.getByTestId('me-restore-file').first().scrollIntoViewIfNeeded().catch(() => undefined);
      await uploadFile(p, ownPath);
      await p.waitForSelector('[data-testid="restore-preview"]', { timeout: 5000 }).catch(() => undefined);
      await p.waitForTimeout(300);
      const P360D = await previewInfo(p);
      await shot(p, 'e7-duplicate-preview-360');
      record('⑧-0 v23.206 360 중복 미리보기 — [그래도 복원] 통일 · [취소]·[그래도 복원] 화면 안 · 넘침 0',
        P360D.open && Boolean(P360D.duplicate) && P360D.confirm === '그래도 복원' && P360D.cancelInView && P360D.confirmInView && P360D.sw <= 360 && P360D.right <= 360,
        JSON.stringify(P360D).slice(0, 420));
      await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
      await p.waitForTimeout(400);
    } else {
      record('⑧ 360 Q5 복원 미리보기 — 백업 파일 없음', false, 'download 없음');
    }
    await p.goto(`${BASE}/#/stash`, { waitUntil: 'networkidle' }).catch(() => undefined);
    await p.waitForTimeout(1500);
    await p.getByTestId('stash-delete').first().click().catch(() => undefined);
    const T360 = await readToast(p, 3000);
    await shot(p, '09-stash-undo-toast-360');
    const G360 = await toastGeo(p);
    record('⑧-b 360 Q4 보관함 삭제 토스트 + [실행 취소] — 화면 안 · 가로 넘침 0',
      Boolean(T360) && T360.msg.startsWith('보관함에서 삭제했어요 · ') && T360.action === '실행 취소' && T360.actionVisible && T360.sw <= 360 && T360.right <= 360,
      JSON.stringify(T360).slice(0, 300));
    record('⑧-b2 360 Q4 보관함 토스트 — 탭바 위 안전 간격 ≥8px', Boolean(G360) && G360.navTop !== null && G360.gap !== null && G360.gap >= 8 && G360.bottom <= G360.navTop, JSON.stringify(G360));
    await p.getByTestId('toast-action').click().catch(() => undefined);
    await p.waitForTimeout(400);
    await ctx.close();
  }

  record('⑨ pageerror 0', errors.length === 0, errors.slice(0, 3).join(' | ') || '없음');
} finally {
  await browser.close().catch(() => undefined);
  if (server) await server.close?.().catch?.().catch(() => undefined);
}
const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.206 화면 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
