/**
 * v21 후속 · 시간순 자동 정렬 스트레스·엣지 케이스 실측 (로컬/라이브 공용)
 *   BASE=https://dkdzlffptm-star.github.io/moaplan node scripts/verify-time-stress.mjs
 *
 *  E1  연속 추가로 장소·메모를 번갈아 5건 — 시간순 + 미정은 맨 뒤(추가 순서 유지)
 *  E2  같은 시간(11:00) 두 건 — 먼저 넣은 것이 앞
 *  E3  시간 수정: 있음 → 미정이면 맨 뒤로
 *  E4  시간 수정: 미정 → 08:30이면 맨 위로
 *  E5  23:59 → 00:00이면 맨 위, 00:00 → 23:59면 (시간 있는 항목 중) 맨 뒤
 *  E6  드래그로 바꾼 순서는 같은 시간으로 다시 저장해도 유지(자동 정렬은 시간이 바뀔 때만)
 *  E7  전체 시간 +30분 밀기 후에도 순서 그대로
 *  E8  지도 마커 번호가 타임라인 순서와 같다
 *  E9  저장 버튼 연타해도 한 건만 저장
 *  E10 긴 제목은 40자에서 잘림 · 특수문자 제목도 저장·표시
 *  E11 시트 열고 닫기 반복 — 항목이 늘지 않고 콘솔 에러 없음
 *  E12 메모 '시간 미정 → 시간 있음' 수정도 시간 자리로 이동
 *  E13 새로고침 뒤 순서 유지
 */
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const ROOT = '/workspace/work/moaplan';
const LIVE = process.env.BASE || '';
const PORT = 4195;
const BASE = (LIVE || `http://127.0.0.1:${PORT}`).replace(/\/$/, '');
const PREFIX = process.env.SHOT_PREFIX || (LIVE ? 'stress' : 'stress_local');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label}${detail ? ` — ${detail}` : ''}`);
};

let server = null;
if (!LIVE) {
  server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: PORT, strictPort: true }, logLevel: 'warn' });
}
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
});
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
const shot = async (name) => {
  const file = path.join(ROOT, `${PREFIX}_${name}.png`);
  await page.waitForTimeout(250);
  await page.screenshot({ path: file, timeout: 20000 }).catch(() => undefined);
  return file;
};

const readRows = () =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-item-id]')];
    return rows.map((row) => {
      const title = row.querySelector('h4')?.textContent?.trim() ?? '';
      const timed = row.querySelector('[data-testid="item-time"]');
      const badge = row.querySelector('[data-testid="item-time-missing"]');
      const num = row.querySelector('[data-testid="item-number"]')?.textContent?.trim() ?? '';
      return { title, time: timed ? timed.textContent.trim() : badge ? '미정' : '', num };
    });
  });
const titles = async () => (await readRows()).map((r) => r.title);
const times = async () => (await readRows()).map((r) => r.time);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function closeSheet() {
  if (!(await page.getByRole('dialog').count())) return;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  if (await page.getByTestId('place-discard').count()) {
    await page.getByTestId('place-discard').click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(500);
  }
  if (await page.getByRole('dialog').count()) {
    await page.getByRole('button', { name: /닫기/ }).last().click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(450);
  }
}

async function openSheet(testid) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByTestId(testid).click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(700);
    if (await page.getByRole('dialog').count()) return true;
  }
  return false;
}

/** 라이브는 저장 뒤 목록을 다시 받아오는 데 시간이 걸린다 — 화면에 반영될 때까지 기다린다. */
async function waitRowTime(title, expected) {
  for (let i = 0; i < 16; i += 1) {
    const row = (await readRows()).find((r) => r.title === title);
    if (row && row.time === (expected || '미정')) return true;
    await page.waitForTimeout(350);
  }
  return false;
}

async function waitRowTitle(title) {
  for (let i = 0; i < 16; i += 1) {
    if ((await readRows()).some((r) => r.title === title)) return true;
    await page.waitForTimeout(350);
  }
  return false;
}

async function waitToast() {
  // 저장이 끝나면 토스트가 뜬다 — 서버가 느린 라이브에서도 여기서 기다린다.
  await page.locator('[role="status"]').first().waitFor({ timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(500);
}

async function openPlaceForm(title, opts = {}) {
  await openSheet('timeline-add-place');
  await page.locator('input[placeholder*="장소명"]').first().fill(title);
  await page.waitForTimeout(600);
  await page.getByRole('button', { name: /내 장소로 직접 입력/ }).first().click({ timeout: 8000 });
  await page.locator('#place-title').waitFor({ timeout: 6000 });
  await page.locator('#place-title').fill(title);
  if (opts.time !== undefined) {
    const unset = page.getByTestId('place-time-unset');
    if (opts.time) {
      if (await unset.count()) await unset.click({ timeout: 5000 });
      await page.locator('#place-time').fill(opts.time);
    } else {
      const toggle = page.getByTestId('place-time-toggle');
      if (await toggle.count()) await toggle.click({ timeout: 5000 });
      await page.waitForTimeout(250);
    }
  }
}

async function savePlace({ keepOpen = false } = {}) {
  await page.getByRole('button', { name: /이 장소 추가/ }).last().click({ timeout: 10000 });
  await waitToast();
  if (!keepOpen) await closeSheet();
  await page.waitForTimeout(600);
}

async function addPlace(title, time) {
  await openPlaceForm(title, { time });
  await savePlace();
  await waitRowTitle(title);
}

async function addMemo(text, time) {
  await openSheet('timeline-add-memo');
  await page.getByTestId('memo-text').fill(text);
  if (time) {
    await page.getByTestId('memo-anytime').click({ timeout: 6000 });
    await page.getByTestId('memo-time').fill(time);
  }
  await page.getByTestId('memo-save').click({ timeout: 8000 });
  await waitToast();
  await waitRowTitle(text);
}

/** 카드의 수정 창을 열어 시간을 바꾼다. time='' 이면 미정으로. */
async function editTime(title, time) {
  const card = page.locator('[data-item-id]', { hasText: title }).first();
  await card.locator('button[aria-label$="수정"]').first().click({ timeout: 10000 });
  await page.getByRole('dialog').first().waitFor({ timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  const isMemo = (await page.getByTestId('memo-time').count()) > 0 || /메모 수정/.test(await page.getByRole('dialog').innerText().catch(() => ''));
  if (isMemo) {
    const anytimeOn = (await page.getByTestId('memo-anytime').getAttribute('aria-pressed')) === 'true';
    if (time) {
      if (anytimeOn) await page.getByTestId('memo-anytime').click({ timeout: 5000 });
      await page.getByTestId('memo-time').fill(time);
    } else if (!anytimeOn) {
      await page.getByTestId('memo-anytime').click({ timeout: 5000 });
    }
    await page.getByTestId('memo-save').click({ timeout: 8000 });
  } else {
    if (time) {
      const unset = page.getByTestId('place-time-unset');
      if (await unset.count()) await unset.click({ timeout: 5000 });
      await page.locator('#place-time').fill(time);
    } else {
      const toggle = page.getByTestId('place-time-toggle');
      if (await toggle.count()) await toggle.click({ timeout: 5000 });
      await page.waitForTimeout(250);
    }
    await page.getByRole('button', { name: /수정 완료/ }).click({ timeout: 8000 });
  }
  await waitToast();
  await waitRowTime(title, time);
}

try {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('moaplan:tour:optout', '1');
      localStorage.removeItem('moaplan:place:category');
      localStorage.removeItem('moaplan:place:continue');
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  const stamp = String(Date.now()).slice(-5);
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('profile-name').count()) break;
    await page.getByRole('button', { name: /로그인 없이 둘러보기/ }).first().click({ timeout: 8000 }).catch(() => undefined);
    await page.waitForTimeout(1500);
  }
  if (await page.getByTestId('profile-name').count()) {
    await page.getByTestId('profile-name').fill(`압박${stamp}`).catch(() => undefined);
    await page.getByTestId('profile-handle').fill(`st${stamp}`).catch(() => undefined);
    await page.waitForTimeout(400);
    await page.getByTestId('profile-save').click().catch(() => undefined);
    await page.waitForTimeout(4200);
  }
  await page.getByTestId('home-new-plan').click({ timeout: 12000 });
  await page.waitForTimeout(700);
  await page.getByTestId('newplan-preset-today').click({ timeout: 10000 });
  await page.waitForURL(/#\/plan\//, { timeout: 30000 });
  await page.waitForTimeout(2600);
  if (await page.getByTestId('tour-skip-x').count()) await page.getByTestId('tour-skip-x').click().catch(() => undefined);
  // Day 2 추가(다른 날 이동·맞바꾸기 확인용)
  await page.locator('button[aria-label="일자 추가"]').first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1600);
  // Day 2가 새로 생기며 그 날로 넘어간다 — 작업은 Day 1에서 한다.
  await page.getByRole('button', { name: /^Day 1/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  if (await page.getByTestId('tour-overlay').count()) await page.getByTestId('tour-skip-x').click().catch(() => undefined);

  // ── E1 장소·메모 번갈아 5건 (연속 추가 켜고)
  await openPlaceForm('P10', { time: '10:00' });
  await page.getByTestId('place-continue-row').click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(250);
  await savePlace({ keepOpen: true });
  await closeSheet();
  await addMemo('M미정', '');
  await addPlace('P09', '09:00'); // 연속 추가가 기기에 남아 있어 시트가 열린 채로 저장된다
  await closeSheet();
  await addMemo('M12', '12:00');
  await addPlace('P미정', '');
  await closeSheet();
  let t = await titles();
  rec(
    'E1',
    '장소·메모 5건 번갈아 추가 → 시간순, 미정은 맨 뒤(추가 순)',
    same(t, ['P09', 'P10', 'M12', 'M미정', 'P미정']),
    t.join(' → '),
  );
  await shot('01_mixed_five');

  // ── E2 같은 시간 11:00 두 건
  await addPlace('P11a', '11:00');
  await addPlace('P11b', '11:00');
  t = await titles();
  rec('E2', '같은 시간(11:00) 두 건은 먼저 넣은 것이 앞', same(t.slice(0, 5), ['P09', 'P10', 'P11a', 'P11b', 'M12']), t.join(' → '));

  // ── E3 11:00 → 미정
  await editTime('P11a', '');
  t = await titles();
  rec('E3', '시간을 지우면 그날 맨 뒤로', same(t.slice(-2), ['P미정', 'P11a']) || same(t.slice(-3), ['M미정', 'P미정', 'P11a']), t.join(' → '));

  // ── E4 미정 → 08:30
  await editTime('P11a', '08:30');
  t = await titles();
  rec('E4', '미정 → 08:30이면 맨 위로', t[0] === 'P11a', t.join(' → '));

  // ── E5 23:59 → 00:00 (맨 위), 00:00 → 23:59 (시간 있는 항목 중 맨 뒤)
  await editTime('P11b', '23:59');
  t = await titles();
  const lastTimedAfter2359 = (await readRows()).filter((r) => r.time !== '미정').slice(-1)[0]?.title;
  rec('E5a', '23:59는 시간 있는 항목 중 맨 뒤', lastTimedAfter2359 === 'P11b', t.join(' → '));
  await editTime('P11b', '00:00');
  t = await titles();
  rec('E5b', '00:00은 맨 위', t[0] === 'P11b', t.join(' → '));
  await editTime('P11b', '23:59');
  await shot('02_edge_times');

  // ── E6 드래그로 바꾼 순서 유지(같은 시간으로 다시 저장)
  const beforeDrag = await titles();
  const handle = page.locator('button[aria-label$="순서 변경 핸들"]').first();
  if (await handle.count()) {
    const target = page.locator('button[aria-label$="순서 변경 핸들"]').nth(2);
    const a = await handle.boundingBox();
    const b = await target.boundingBox();
    if (a && b) {
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(250);
      for (let i = 1; i <= 12; i += 1) {
        await page.mouse.move(a.x + a.width / 2, a.y + ((b.y - a.y) * i) / 12, { steps: 3 });
        await page.waitForTimeout(45);
      }
      await page.mouse.up();
      await page.waitForTimeout(1500);
    }
  }
  const afterDrag = await titles();
  const dragChanged = !same(beforeDrag, afterDrag);
  const planUrl = page.url();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-item-id]').first().waitFor({ timeout: 12000 }).catch(() => undefined);
  if (!(await page.locator('[data-item-id]').count())) {
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-item-id]').first().waitFor({ timeout: 12000 }).catch(() => undefined);
  }
  await page.waitForTimeout(1200);
  const afterReload = await titles();
  if (!afterReload.length) {
    console.log(
      '진단:',
      await page.evaluate(() => ({
        url: location.hash,
        len: (localStorage.getItem('moaplan.demo.state.v2') ?? '').length,
        body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 180),
        dialogs: document.querySelectorAll('[role="dialog"]').length,
      })),
    );
  }
  rec(
    'E6a',
    '드래그로 바꾼 순서가 새로고침 뒤에도 유지',
    dragChanged ? same(afterDrag, afterReload) : null,
    dragChanged ? `${afterDrag.join(',')} → ${afterReload.join(',')}` : '드래그 미적용(기존 verify:ui 드래그 회귀에서 확인)',
  );
  if (dragChanged && afterReload.length > 0) {
    // 시간을 다시 같은 값으로 저장해도 드래그 순서가 유지돼야 한다
    const moved = afterReload[0];
    const movedTime = (await readRows())[0].time;
    await editTime(moved, movedTime === '미정' ? '07:00' : movedTime);
    rec('E6b', '같은 시간으로 다시 저장해도 드래그 순서 유지', same(await titles(), afterReload), (await titles()).join(','));
  } else if (!afterReload.length) {
    rec('E6b', '드래그 뒤 새로고침', false, `다시 열었지만 항목이 없음 (${page.url()})`);
  }

  // ── E7 전체 +30분 밀기 후 순서 유지
  // 약속 라이브 바의 '전체 +30분' — 1인 일정에서는 접혀 있으므로 먼저 펼친다.
  const liveToggle = page.getByTestId('plan-live-toggle');
  if ((await liveToggle.getAttribute('aria-pressed')) !== 'true') {
    await liveToggle.click({ timeout: 6000 }).catch(() => undefined);
    await page.waitForTimeout(800);
  }
  const beforeShift = await times();
  const shift = page.getByRole('button', { name: /\+30분/ }).first();
  const hasShift = (await shift.count()) > 0;
  if (hasShift) {
    await shift.click({ timeout: 8000 });
    await page.waitForTimeout(2800);
  }
  const afterShift = await times();
  const plus30 = (v) => {
    const m = /^(\d{2}):(\d{2})$/.exec(v);
    if (!m) return v;
    const total = (Number(m[1]) * 60 + Number(m[2]) + 30) % 1440;
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };
  rec(
    'E7',
    '전체 +30분 밀기 뒤에도 순서 그대로, 시간만 +30분',
    hasShift ? same(afterShift, beforeShift.map(plus30)) : null,
    hasShift ? `${beforeShift.join(',')} → ${afterShift.join(',')}` : "'+30분' 버튼 없음",
  );
  await shot('03_after_shift');

  // ── E8 지도 마커 번호 = 타임라인 순서
  const mapToggle = page.locator('button[aria-label="지도 열기"]').first();
  if (await mapToggle.count()) await mapToggle.click({ timeout: 6000 }).catch(() => undefined);
  await page.waitForTimeout(2200);
  const markers = await page.evaluate(() =>
    [...document.querySelectorAll('.leaflet-marker-icon')].map((el) => el.textContent?.trim() ?? '').filter(Boolean),
  );
  const rowsNow = await readRows();
  const shownNumbers = rowsNow.map((r) => r.num).filter(Boolean);
  rec(
    'E8',
    '지도 마커 번호(1,2,3…)가 타임라인 장소 번호와 같다(메모는 세지 않음)',
    markers.length === 0 ? null : same(markers, shownNumbers),
    `마커 [${markers.join(',')}] · 타임라인 번호 [${shownNumbers.join(',')}] · ${rowsNow.map((r) => `${r.title}(${r.time})`).join(',')}`,
  );
  await shot('04_map_numbers');

  // ── E9 저장 연타 — 한 건만
  const countBefore = (await readRows()).length;
  await openPlaceForm('P연타', { time: '13:00' });
  const saveBtn = page.getByRole('button', { name: /이 장소 추가/ }).last();
  await saveBtn.click({ timeout: 8000 });
  // 저장 중(disabled) 상태에서 한 번 더 누른다 — 두 번 저장되면 안 된다.
  await page.waitForTimeout(70);
  await saveBtn.click({ force: true, timeout: 1200 }).catch(() => undefined);
  await waitToast();
  await waitRowTitle('P연타');
  await closeSheet();
  // 시트가 닫히며 두 번째 클릭이 하단 탭에 닿을 수 있다 — 타임라인으로 돌아온다.
  await page.getByTestId('plan-subtab-timeline').click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(900);
  const countAfter = (await readRows()).length;
  if (countAfter !== countBefore + 1) {
    console.log('E9 진단:', await page.evaluate(() => ({ url: location.hash, body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 200), dialogs: document.querySelectorAll('[role="dialog"]').length })));
  }
  rec('E9', '저장 버튼 연타해도 한 건만 저장', countAfter === countBefore + 1, `${countBefore} → ${countAfter}`);

  // ── E10 긴 제목 40자 제한 · 특수문자
  await openPlaceForm('가'.repeat(50), { time: '14:00' });
  const longValue = await page.locator('#place-title').inputValue();
  await page.locator('#place-title').fill('★야경&바비큐<특수> "따옴표"');
  await savePlace();
  const specialShown = (await titles()).some((x) => x.includes('야경&바비큐'));
  rec('E10', '긴 제목은 40자로 잘리고 특수문자 제목도 저장·표시', longValue.length <= 40 && specialShown, `입력 ${longValue.length}자 · 표시 ${specialShown}`);

  // ── E11 시트 열고 닫기 반복
  const countBeforeRepeat = (await readRows()).length;
  for (let i = 0; i < 5; i += 1) {
    await page.getByTestId('timeline-add-place').click({ timeout: 10000 });
    await page.waitForTimeout(500);
    await closeSheet();
    await page.getByTestId('timeline-add-memo').click({ timeout: 10000 });
    await page.waitForTimeout(500);
    await closeSheet();
  }
  const countAfterRepeat = (await readRows()).length;
  rec('E11', '시트 열고 닫기 5회 반복 — 항목이 늘지 않음', countAfterRepeat === countBeforeRepeat, `${countBeforeRepeat} → ${countAfterRepeat}`);

  // ── E12 메모 미정 → 시간
  await addMemo('M수정', '');
  const lastMemo = (await titles()).slice(-1)[0];
  await editTime('M수정', '06:30');
  const memoRow = (await readRows()).find((r) => r.title === 'M수정');
  rec('E12', "메모 '미정 → 06:30' 수정 시 시간 자리로 이동", lastMemo === 'M수정' && memoRow?.time === '06:30' && (await titles())[0] === 'M수정', `시간 ${memoRow?.time} · 순서 ${(await titles()).join(',')}`);

  // ── E14 다른 Day로 옮겨도 그 날 시간 자리에 놓인다
  await page.getByRole('button', { name: /^Day 2/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await addPlace('D2a', '10:00');
  await addPlace('D2b', '14:00');
  await page.getByRole('button', { name: /^Day 1/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const movingCard = page.locator('[data-item-id]', { hasText: 'P10' }).first();
  await movingCard.locator('button[aria-label$="사진·바우처 열기"]').first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  await page.getByTestId('item-move-days').getByRole('button', { name: 'Day 2' }).click({ timeout: 8000 });
  await page.waitForTimeout(2400);
  await page.getByRole('button', { name: /^Day 2/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1300);
  const day2 = await readRows();
  rec(
    'E14',
    '다른 Day로 옮기면 그 날 시간 자리에 놓인다',
    same(day2.map((r) => r.title), ['D2a', 'P10', 'D2b']),
    day2.map((r) => `${r.title}(${r.time})`).join(' → '),
  );
  await page.getByRole('button', { name: /^Day 1/ }).first().click({ timeout: 8000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  await shot('05_day_move');

  // ── E13 새로고침 유지 + 전체표
  const beforeReload2 = await titles();
  const timelineTimes = await times();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-item-id]').first().waitFor({ timeout: 12000 }).catch(() => undefined);
  await page.waitForTimeout(1200);
  const afterReload2 = await titles();
  rec('E13', '새로고침 뒤 순서 유지', same(beforeReload2, afterReload2), `${beforeReload2.length}건`);
  await page.getByTestId('plan-tab-all').click({ timeout: 8000 });
  await page.waitForTimeout(1200);
  const overview = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="overview-row"]')].map((row) => row.innerText.replace(/\s+/g, ' ').trim()),
  );
  const overviewOrder = overview.map((row) => (row.match(/(\d\d:\d\d|미정)/) ?? [''])[0]);
  // '전체' 표는 Day 1 다음 Day 2가 이어지므로, Day 1 구간만 타임라인과 비교한다.
  rec(
    'E13b',
    '전체 표의 Day 1 순서가 타임라인과 같다',
    same(overviewOrder.slice(0, timelineTimes.length), timelineTimes),
    `${overviewOrder.join(',')} vs ${timelineTimes.join(',')}`,
  );
  await shot('06_final');

  const realErrors = consoleErrors.filter((line) => !/RefererNotAllowed|Google Maps JavaScript API|maps.googleapis|Maps Demo Key limit/.test(line));
  rec('X1', '콘솔 에러 없음(지도 키 경고 제외)', realErrors.length === 0, realErrors.slice(0, 3).join(' / '));
} catch (error) {
  rec('ERR', '실행 오류', false, error instanceof Error ? error.message.split('\n')[0] : String(error));
  await shot('99_error');
} finally {
  if (LIVE) {
    try {
      const env = {};
      for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (m) env[m[1]] = m[2].trim();
      }
      const token = await page.evaluate(() => {
        for (let i = 0; i < localStorage.length; i += 1) {
          const k = localStorage.key(i);
          if (!k || !k.includes('auth-token')) continue;
          try {
            const v = JSON.parse(localStorage.getItem(k) ?? '{}');
            if (v.access_token) return v.access_token;
          } catch {
            /* ignore */
          }
        }
        return '';
      });
      if (token) {
        const res = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/delete_my_account`, {
          method: 'POST',
          headers: { apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: '{}',
        });
        console.log(`게스트 계정 삭제: HTTP ${res.status}`);
      }
    } catch (error) {
      console.log('게스트 삭제 실패', error instanceof Error ? error.message.split('\n')[0] : error);
    }
  }
  await browser.close();
  if (server) await server.httpServer.close();
  const pass = results.filter((r) => r.ok === true).length;
  const fail = results.filter((r) => r.ok === false).length;
  console.log(`\n=== 시간순 스트레스 실측 (${LIVE ? 'live' : 'local'}) === 통과 ${pass} · 실패 ${fail}`);
}
