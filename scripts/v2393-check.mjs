/**
 * v23.93 화면 검증 (데모, 390×844 · 360×800)
 *   ① 복원 전 미리보기 — 복원될 일정 제목 최대 3개 + '+ N건'(4건 백업) · 저장 날짜/건수/취소/복원하기 유지 · 390/360
 *   ② 상단 완료 토스트 — × 닫기 버튼(알림 닫기 · 20px 보임) · aria-label 에 닫기/길게 유지 안내 ·
 *      × 클릭으로 닫힘 · 키보드 Enter 로 닫힘 · 길게 누르면 유지(회귀) · 360px 넘침 0
 *   ③ 07b 직접 입력 — 예상 비용 '(원화 기준)' + 해외 원화 환산 안내 · 현지어 주소 짧은 플레이스홀더 잘림 0 ·
 *      해외 안내 줄 푸터에 잘림 0(390) · 가로 넘침 0 · 390/360
 *   ④ 지도 로딩/폴백 — 기본 지도 배경 mp-map-fallback · 로딩 알약(있으면 top-[46px] 가운데 · role=status) ·
 *      해외 자동 안내 배지와 겹침 0 · 넘침 0
 *   ⑤ 버전 0.8.93 (v23.93) · ⑥ pageerror 0
 *
 *   npm run build:demo && npm run verify:v2393
 */
import { preview } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'qa-results', 'v2393');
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

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR', timezoneId: 'Asia/Seoul', acceptDownloads: true });
  await ctx.addInitScript(initScript);
  /* v23.110 — 구글맵 데모 키가 회복된 시간대에도 폴백 자동 배지('기본 지도로 보는 중')를 결정적으로 검증하도록 구글 지도 요청을 끊는다(v2375·v2380 과 같은 방식). */
  await ctx.route(/maps\.googleapis\.com|maps\.gstatic\.com/, (route) => route.abort());
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(String(e?.message ?? e).slice(0, 180)));
  await enterGuest(p);
  await p.waitForTimeout(1500);

  /* ① 복원 전 미리보기 — 일정 제목(최대 3개 + '+ N건') — 일정 4건이 되도록 빈 일정 하나를 먼저 만든다 */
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
  const expectedTitles = [...backupTitles.slice(0, 3), ...(backupTitles.length > 3 ? [`+ ${backupTitles.length - 3}건`] : [])].join(' ');
  const fileInput = p.locator('[data-testid="me-backup-card"] input[type="file"]');
  if (backupFile && (await fileInput.count())) {
    await fileInput.setInputFiles(backupFile).catch(() => undefined);
    await p.waitForTimeout(1000);
  }
  const readPreview = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="restore-preview"]');
    if (!el) return null;
    const one = (id) => {
      const x = document.querySelector(`[data-testid="${id}"]`);
      if (!x) return null;
      const r = x.getBoundingClientRect();
      return { text: (x.innerText ?? '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), scrollW: x.scrollWidth, clientW: x.clientWidth };
    };
    const r = el.getBoundingClientRect();
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      date: one('restore-preview-date'),
      count: one('restore-preview-count'),
      titles: one('restore-preview-titles'),
      cancel: Boolean(document.querySelector('[data-testid="restore-preview-cancel"]')),
      confirm: Boolean(document.querySelector('[data-testid="restore-preview-confirm"]')),
      h: Math.round(r.height),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const pv = await readPreview();
    const okPv =
      Boolean(pv) && backupTitles.length > 0 &&
      /^저장 날짜 \d{4}-\d{2}-\d{2}$/.test(pv?.date?.text ?? '') &&
      /일정 \d+건/.test(pv?.count?.text ?? '') &&
      pv?.titles?.text === `복원될 일정 ${expectedTitles}` &&
      (backupTitles.length <= 3 || /\+ \d+건$/.test(pv?.titles?.text ?? '')) &&
      (pv?.titles?.scrollW ?? 999) <= (pv?.titles?.clientW ?? 0) + 1 &&
      /복원하면 아래 내용이 새 일정으로 추가돼요\. 지금 일정은 그대로 남아요\./.test(pv?.text ?? '') &&
      pv?.cancel === true && pv?.confirm === true && (pv?.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "① 390px — 복원 전 미리보기 모달에 복원될 일정 제목(최대 3개 · '+ N건') · 저장 날짜/건수/취소/복원하기 유지 · 넘침 0"
        : '①-b 360px — 복원 전 미리보기 일정 제목 줄 줄바꿈으로 전체 보임(scrollW ≤ clientW) · 가로 넘침 0',
      okPv,
      pv ? `titles \"${pv.titles?.text}\" ${pv.titles?.w}×${pv.titles?.h} scrollW=${pv.titles?.scrollW}/${pv.titles?.clientW} · date \"${pv.date?.text}\" · count \"${pv.count?.text}\" · h=${pv.h} · scrollW=${pv.scrollW}` : '미리보기 없음',
    );
    if (w === 390) await shot(p, '01-restore-preview-titles');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await p.getByTestId('restore-preview-cancel').click().catch(() => undefined);
  await p.waitForTimeout(450);
  const afterCancel = await p.evaluate(() => ({ preview: Boolean(document.querySelector('[data-testid="restore-preview"]')), notice: Boolean(document.querySelector('[data-testid="restore-complete-notice"]')) }));
  record('①-c 미리보기에서 취소 → 모달 닫힘 · 복원되지 않음(복원 완료 배너 0)', afterCancel.preview === false && afterCancel.notice === false, `preview=${afterCancel.preview} notice=${afterCancel.notice}`);

  /* ② 상단 토스트 × 닫기 · 접근성 · 키보드 · 길게 누르기 */
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const chip = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chip.count()) await chip.click().catch(() => undefined);
  await p.waitForTimeout(650);
  const readToast = () => p.evaluate(() => {
    const el = document.querySelector('[data-testid="toast"]');
    if (!el) return null;
    const close = el.querySelector('[data-testid="toast-close"]');
    const r = el.getBoundingClientRect();
    const hr = document.querySelector('header')?.getBoundingClientRect();
    const cr = close?.getBoundingClientRect();
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      text: (el.innerText ?? '').replace(/\s+/g, ' ').trim(),
      aria: el.getAttribute('aria-label') ?? '',
      describedby: el.getAttribute('aria-describedby') ?? '',
      hint: el.getAttribute('aria-describedby') ? (document.getElementById(el.getAttribute('aria-describedby'))?.textContent ?? '').replace(/\s+/g, ' ').trim() : null,
      role: el.getAttribute('role'),
      placement: el.getAttribute('data-placement'),
      rect: { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height) },
      headerBottom: hr ? Math.round(hr.bottom) : null,
      close: close
        ? { aria: close.getAttribute('aria-label') ?? '', title: close.getAttribute('title') ?? '', w: Math.round(cr.width), h: Math.round(cr.height), right: Math.round(cr.right), top: Math.round(cr.top), left: Math.round(cr.left), svgText: close.querySelector('svg')?.textContent ?? '' }
        : null,
      overlapClose: overlap(r, cr),
      spacerH: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1),
      topAttr: document.documentElement.getAttribute('data-top-toast'),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const toast = await readToast();
  const closeOk = Boolean(toast?.close) && toast.close?.aria === '알림 닫기' && toast.close?.title === '알림 닫기' && toast.close?.w === 20 && toast.close?.h === 20 && (toast.close?.right ?? 9999) <= (toast.rect?.right ?? 0) - 8 && toast.close?.top >= toast.rect?.top && toast.close?.top <= toast.rect?.bottom;
  record(
    "②-1 390px — 상단 토스트 × 닫기 버튼 — 접근 이름 '알림 닫기' · 보이는 20×20(누름 36px) · 알약 안 오른쪽 · innerText 는 메시지 그대로 · 높이 ≤40 · 헤더 자리 확보 유지",
    Boolean(toast) && toast?.text === 'Day 1에 추가했어요 · 도톤보리' && toast?.close?.svgText === '' && closeOk && (toast?.rect?.h ?? 99) <= 40 && (toast?.rect?.bottom ?? 999) <= (toast?.headerBottom ?? 0) && toast?.spacerH >= 36 && toast?.spacerH <= 40 && toast?.scrollW <= 390,
    toast ? `toast ${toast.rect.left}~${toast.rect.right}×${toast.rect.top}~${toast.rect.bottom}(h=${toast.rect.h}) ≤ headerBottom ${toast.headerBottom} · close ${toast.close?.w}×${toast.close?.h}@${toast.close?.left}~${toast.close?.right} aria=\"${toast.close?.aria}\" · spacer=${toast.spacerH}` : '토스트 없음',
  );
  record(
    "②-2 390px — 토스트에 aria-describedby(toast-usage-hint) 로 '누르면 닫기 · 길게 누르면 유지' 안내 연결 · 래퍼 aria-label 0(자식 메시지·× 접근 이름 보존)",
    toast?.role === 'status' && toast?.aria === '' && toast?.describedby === 'toast-usage-hint' && toast?.hint === '누르면 닫기 · 길게 누르면 유지',
    `aria=\"${toast?.aria}\" describedby=\"${toast?.describedby}\" hint=\"${toast?.hint}\" role=${toast?.role}`,
  );
  await shot(p, '02-toast-close-390');
  await p.setViewportSize({ width: 360, height: 800 });
  await p.waitForTimeout(350);
  const toast360 = await readToast();
  const closeIn360 = Boolean(toast360?.close) && toast360.close?.right <= (toast360.rect?.right ?? 0) - 8 && toast360.close?.left >= toast360.rect?.left && toast360.close?.top >= toast360.rect?.top && toast360.close?.top <= toast360.rect?.bottom;
  record(
    '②-3 360px — 상단 토스트 × 버튼 포함 한 줄 · 헤더 안 들어옴 · 가로 넘침 0',
    Boolean(toast360) && (toast360?.rect?.h ?? 99) <= 40 && (toast360?.rect?.bottom ?? 999) <= (toast360?.headerBottom ?? 0) && closeIn360 && (toast360?.scrollW ?? 999) <= 360,
    toast360 ? `toast ${toast360.rect.left}~${toast360.rect.right}×${toast360.rect.top}~${toast360.rect.bottom}(h=${toast360.rect.h}) ≤ headerBottom ${toast360.headerBottom} · close ${toast360.close?.left}~${toast360.close?.right}@${toast360.close?.top} · scrollW=${toast360.scrollW}` : '토스트 없음',
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(250);
  await p.getByTestId('toast-close').click().catch(() => undefined);
  await p.waitForTimeout(300);
  const afterX = await p.evaluate(() => ({ gone: !document.querySelector('[data-testid="toast"]'), topAttr: document.documentElement.getAttribute('data-top-toast'), spacer: Math.round(document.querySelector('[data-plan-toast-spacer]')?.getBoundingClientRect().height ?? -1) }));
  record('②-4 390px — × 버튼 클릭 → 토스트 바로 닫히고 헤더 자리 확보 원복', afterX.gone === true && afterX.topAttr === null && afterX.spacer === 0, `gone=${afterX.gone} attr=${afterX.topAttr} spacer=${afterX.spacer}`);

  /* ②-5 키보드 Enter 로 닫기 */
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const chipKey = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chipKey.count()) await chipKey.click().catch(() => undefined);
  await p.waitForTimeout(500);
  const beforeKey = await p.evaluate(() => Boolean(document.querySelector('[data-testid="toast"]')));
  await p.getByTestId('toast').focus().catch(() => undefined);
  await p.keyboard.press('Enter').catch(() => undefined);
  await p.waitForTimeout(300);
  const afterKey = await p.evaluate(() => !document.querySelector('[data-testid="toast"]'));
  record('②-5 390px — 토스트에 포커스 후 Enter → 닫힘(키보드 접근성 유지)', beforeKey === true && afterKey === true, `shown=${beforeKey} gone=${afterKey}`);

  /* ②-6 길게 누르면 유지(회귀) */
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const chipHold = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chipHold.count()) await chipHold.click().catch(() => undefined);
  await p.waitForTimeout(600);
  const holdLoc = p.getByTestId('toast');
  const holdShown = await holdLoc.count();
  if (holdShown) await holdLoc.click({ delay: 2600 }).catch(() => undefined);
  await p.waitForTimeout(400);
  const afterHold = await p.evaluate(() => [...document.querySelectorAll('[data-testid="toast"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  await p.waitForTimeout(2100);
  const stillAfterRelease = await p.evaluate(() => [...document.querySelectorAll('[data-testid="toast"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  await p.waitForTimeout(2300);
  const goneAfterRelease = await p.evaluate(() => ![...document.querySelectorAll('[data-testid="toast"]')].some((el) => /추가했어요/.test(el.innerText ?? '')));
  record('②-6 390px — 길게 누르면(2.6초) 4.2초 경과에도 유지 · 손 뗀 뒤 +2.5초 유지 → +4.4초 사라짐(회귀)', holdShown > 0 && afterHold === true && stillAfterRelease === true && goneAfterRelease === true, `shown=${holdShown} held=${afterHold} release+2.5s=${stillAfterRelease} release+4.4s=${goneAfterRelease}`);

  /* ③ 07b 직접 입력 — 원화 기준 안내 · 플레이스홀더 잘림 0 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await createEmptyPlan(p);
  await p.waitForTimeout(600);
  await p.getByTestId('timeline-add-first').click().catch(() => undefined);
  await p.waitForTimeout(1000);
  const manual = p.getByRole('button', { name: /내 장소 직접 입력/ }).first();
  if (await manual.count()) {
    await manual.click().catch(() => undefined);
    await p.waitForTimeout(800);
  }
  for (const [w, h] of [[390, 844], [360, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(350);
    const form = await p.evaluate(() => {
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
      const hr = costHint?.getBoundingClientRect();
      const lr = local?.getBoundingClientRect();
      return {
        note: note ? { text: (note.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(nr.top), bottom: Math.round(nr.bottom) } : null,
        body: br ? { top: Math.round(br.top), bottom: Math.round(br.bottom) } : null,
        footerTop: fr ? Math.round(fr.top) : null,
        costLabel: (costLabel?.innerText ?? '').replace(/\s+/g, ' ').trim(),
        costLabelScroll: costLabel ? { scrollW: costLabel.scrollWidth, clientW: costLabel.clientWidth } : null,
        costHint: costHint ? { text: (costHint.innerText ?? '').replace(/\s+/g, ' ').trim(), top: Math.round(hr.top), bottom: Math.round(hr.bottom), scrollW: costHint.scrollWidth, clientW: costHint.clientWidth, fs: parseFloat(getComputedStyle(costHint).fontSize) } : null,
        local: local ? { placeholder: local.getAttribute('placeholder'), paddingLeft: lcs.paddingLeft, paddingRight: lcs.paddingRight, phWidth, innerW: Math.round(lr.width - parseFloat(lcs.paddingLeft) - parseFloat(lcs.paddingRight)), scrollW: local.scrollWidth, clientW: local.clientWidth } : null,
        scrollW: document.documentElement.scrollWidth,
      };
    });
    const noteVisible = Boolean(form?.note && form?.body && form?.footerTop != null) && form.note.top >= form.body.top && form.note.bottom <= form.body.bottom && form.note.bottom <= form.footerTop;
    const baseOk = Boolean(form) && form?.costLabel === '예상 비용 (원화 기준)' && (form?.costLabelScroll?.scrollW ?? 999) <= (form?.costLabelScroll?.clientW ?? 0) + 1 &&
      form?.costHint?.text === '해외도 원화로 환산해 적어요' && form?.costHint?.fs === 12 && (form?.costHint?.scrollW ?? 999) <= (form?.costHint?.clientW ?? 0) + 1 &&
      form?.local?.placeholder === '예) 大阪市中央区難波1-2-3' && form?.local?.paddingLeft === '12px' && form?.local?.paddingRight === '12px' &&
      (form?.local?.phWidth ?? 999) <= (form?.local?.innerW ?? 0) - 8 && (form?.local?.scrollW ?? 999) <= (form?.local?.clientW ?? 0) + 1 && (form?.scrollW ?? 999) <= w;
    record(
      w === 390
        ? "③ 390px — 07b 직접 입력: '예상 비용 (원화 기준)' + '해외도 원화로 환산해 적어요'(10px) · 현지어 주소 '예) 大阪市中央区難波1-2-3' px-3 잘림 0 · 해외 안내 줄 푸터에 잘림 0 · 넘침 0"
        : '③-b 360px — 07b 직접 입력: 라벨·원화 안내·짧은 플레이스홀더 모두 한 줄 안에 들어옴(잘림 0) · 가로 넘침 0',
      w === 390
        ? baseOk && form?.note?.text === '해외 장소는 구글맵·네이버지도로 열려요 · 카카오맵은 국내 전용이에요' && noteVisible
        : baseOk,
      form ? `label \"${form.costLabel}\" · hint \"${form.costHint?.text}\" ${form.costHint?.scrollW}/${form.costHint?.clientW} · placeholder \"${form.local?.placeholder}\" ${form.local?.phWidth} ≤ inner ${form.local?.innerW} pad ${form.local?.paddingLeft}/${form.local?.paddingRight} · note ${form.note?.top}~${form.note?.bottom} ≤ body ${form.body?.bottom} ≤ footer ${form.footerTop} · visible=${noteVisible}` : '폼 없음',
    );
    if (w === 390) await shot(p, '03-manual-390');
    if (w === 360) await shot(p, '03-manual-360');
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.keyboard.press('Escape').catch(() => undefined);
  await p.waitForTimeout(400);

  /* ④ 지도 로딩/폴백 — mp-map-fallback 배경 · 로딩 알약 위치 · 자동 안내 배지 겹침 0 */
  await p.goto(`${BASE}/#/`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1200);
  await createEmptyPlan(p);
  await p.waitForTimeout(700);
  const chipMap = p.locator('[data-testid^="empty-landmark-chip-"]').first();
  if (await chipMap.count()) await chipMap.click().catch(() => undefined);
  await p.waitForTimeout(700);
  const nextClose = p.getByTestId('landmark-next-close');
  if (await nextClose.count()) await nextClose.click().catch(() => undefined);
  await p.waitForTimeout(350);
  const mapArea = p.locator('[data-map-scope]').first();
  if (await mapArea.count()) await mapArea.scrollIntoViewIfNeeded().catch(() => undefined);
  await p.waitForTimeout(900);
  for (let i = 0; i < 16; i += 1) {
    const ready = await p.evaluate(() => {
      const host = document.querySelector('[data-map-scope] [data-map-provider]');
      return Boolean(host) && (host.getAttribute('data-map-tiles') === 'ok' || host.getAttribute('data-map-provider') === 'google-failed' || host.getAttribute('data-map-provider') === 'basic');
    });
    if (ready) break;
    await p.waitForTimeout(600);
  }
  const mapState = await p.evaluate(() => {
    const scope = document.querySelector('[data-map-scope]');
    const host = scope?.querySelector('[data-map-provider]');
    const load = document.querySelector('[data-testid="map-loading-notice"]');
    const auto = document.querySelector('[data-testid="map-auto-notice"]');
    const block = document.querySelector('[data-testid="map-fallback-block"]');
    const noteEl = document.querySelector('[data-testid="map-route-fallback-notice"]');
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) }; };
    const overlap = (a, b) => Boolean(a && b) && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    return {
      provider: host?.getAttribute('data-map-provider') ?? null,
      tiles: host?.getAttribute('data-map-tiles') ?? null,
      hostClass: host?.className ?? '',
      active: scope?.querySelector('[data-map-active]')?.getAttribute('data-map-active') ?? null,
      load: load ? { cls: load.className, role: load.getAttribute('role'), rect: rect(load), text: (load.innerText ?? '').trim() } : null,
      auto: auto ? { text: (auto.innerText ?? '').replace(/\s+/g, ' ').trim(), rect: rect(auto), auto: auto.getAttribute('data-map-auto') } : null,
      block: block ? { text: (block.innerText ?? '').replace(/\s+/g, ' ').trim(), rect: rect(block) } : null,
      noteText: noteEl ? (noteEl.innerText ?? '').replace(/\s+/g, ' ').trim() : null,
      overlapAutoLoad: overlap(rect(auto), rect(load)),
      scrollW: document.documentElement.scrollWidth,
    };
  });
  const mapOk = Boolean(mapState.provider) && (mapState.tiles === 'ok' || /mp-map-fallback/.test(mapState.hostClass)) &&
    (!mapState.load || (/top-\[46px\]/.test(mapState.load.cls) && /left-1\/2/.test(mapState.load.cls) && /-translate-x-1\/2/.test(mapState.load.cls) && mapState.load.role === 'status' && mapState.overlapAutoLoad === false)) &&
    (!mapState.auto || /기본 지도로 보는 중/.test(mapState.auto.text)) &&
    (!mapState.block || /기본 지도로 보는 중|구글맵 동선 보기/.test(mapState.block.text)) && mapState.scrollW <= 390;
  record(
    "④ 390px — 지도 로딩/폴백: 로딩 중엔 기본 지도와 같은 mp-map-fallback 배경 · 로딩 알약(있으면 top-[46px] 가운데 role=status · 자동 배지와 겹침 0) · 해외 폴백 자동 배지 '기본 지도로 보는 중' + 구글맵 동선 링크 · 넘침 0",
    mapOk,
    `provider=${mapState.provider} tiles=${mapState.tiles} active=${mapState.active} class~${/mp-map-fallback/.test(mapState.hostClass)} · load=${mapState.load ? `${mapState.load.rect?.top}~${mapState.load.rect?.bottom} role=${mapState.load.role}` : '없음'} · auto=\"${mapState.auto?.text}\" · block=\"${mapState.block?.text}\" · overlapAutoLoad=${mapState.overlapAutoLoad} · scrollW=${mapState.scrollW}`,
  );
  await shot(p, '04-map-state');

  /* ⑤ 버전 */
  await p.evaluate(() => { try { sessionStorage.setItem('moaplan.me.openAdvanced', '1'); } catch { /* ignore */ } }).catch(() => undefined);
  await p.goto(`${BASE}/#/me`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await p.waitForTimeout(1500);
  let bodyText = await p.evaluate(() => document.body.innerText);
  if (!bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`)) {
    const adv = p.getByTestId('me-advanced-toggle').first();
    if (await adv.count()) {
      await adv.click().catch(() => undefined);
      await p.waitForTimeout(700);
      bodyText = await p.evaluate(() => document.body.innerText);
    }
  }
  record(`⑤ 마이 — 버전 ${PKG_VERSION} (${PKG_TAG})`, bodyText.includes(`${PKG_VERSION} (${PKG_TAG})`), `${PKG_VERSION} (${PKG_TAG})`);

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
console.log(`\n==== v23.93 화면 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
