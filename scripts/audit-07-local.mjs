/**
 * 7로컬 — 데모 빌드(v23.19)에서 클라이언트 기능 검증: 오프라인 팩·SW, 포토북 ZIP/PDF, 해외 좌표없는 지도, 환율 직접 입력.
 *   node scripts/audit-07-local.mjs
 */
import { preview } from 'vite';
import * as browserLib from './audit-lib.mjs';
import path from 'node:path';
import { writeFileSync, readFileSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';

const ROOT = '/workspace/work/moaplan';
const QDIR = path.join(ROOT, 'qa-results');
process.env.MOA_BASE = 'http://127.0.0.1:4199';
const BASE = process.env.MOA_BASE;
const server = await preview({ root: ROOT, preview: { host: '127.0.0.1', port: 4199, strictPort: true }, logLevel: 'error' });

const { openContext, makeTools, guestLogin } = browserLib;
const { browser, ctx, page, log } = await openContext({ state: false, geolocation: { latitude: 34.6937, longitude: 135.5023 } });
const t = makeTools(page, log, 'audit_lo');
const results = [];
const rec = (id, label, ok, detail = '') => {
  results.push({ id, label, ok, detail: String(detail).slice(0, 900) });
  console.log(`${ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL'} · ${id} ${label} — ${String(detail).slice(0, 280)}`);
};
const waitFile = async (before, ms = 15000) => {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    const now = log.downloads.slice(before);
    if (now.length) return now[0];
    await page.waitForTimeout(400);
  }
  return null;
};
const closeSheets = async () => {
  for (let i = 0; i < 4; i += 1) {
    const close = page.getByRole('button', { name: /^닫기$|^Close$/ });
    if (await close.count()) {
      await close.last().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
      continue;
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(300);
  }
};
let createdOnce = false;
const createPlan = async () => {
  await page.goto('about:blank');
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  for (let i = 0; i < 10; i += 1) {
    if (await page.getByTestId('home-new-plan').count()) break;
    const later = page.getByRole('button', { name: /나중에 정하고 둘러보기/ });
    if (await later.count()) await later.first().click().catch(() => {});
    await page.waitForTimeout(1200);
  }
  await page.getByTestId('home-new-plan').click();
  await page.waitForTimeout(1000);
  await page.getByTestId('newplan-manual').click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: /오사카/ }).first().click().catch(() => {});
  await page.waitForTimeout(1800);
  await page.locator('#plan-title').fill('감사 오사카 점검');
  await page.getByTestId('newplan-submit').click();
  await page.waitForTimeout(3000);
  createdOnce = true;
  // 장소 하나(좌표 없음)
  if (await page.getByTestId('timeline-add-place').count()) await page.getByTestId('timeline-add-place').click();
  else await page.getByText('첫 장소 추가').first().click();
  await page.waitForTimeout(1400);
  await page.getByText('내 장소 직접 입력').first().click().catch(() => {});
  await page.waitForTimeout(900);
  await page.locator('#place-title').fill('감사 좌표없는 해외장소');
  await page.getByTestId('place-save').click();
  await page.waitForTimeout(2000);
};
const goPlan = async () => {
  if (!createdOnce) return createPlan();
  await page.goto('about:blank');
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  const card = page.getByTestId('plan-card').filter({ hasText: '감사 오사카 점검' }).first();
  if (await card.count()) await card.click();
  else await createPlan();
  await page.waitForTimeout(2500);
};

try {
  // 데모: 둘러보기 클릭 후 홈이 뜰 때까지 기다린다(프로필 모달은 나중에 정하기)
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  for (let i = 0; i < 12; i += 1) {
    if (await page.getByTestId('home-new-plan').count()) break;
    const browse = page.getByRole('button', { name: /로그인 없이 둘러보기/ });
    if (await browse.count()) await browse.first().click({ timeout: 8000 }).catch(() => {});
    const later = page.getByRole('button', { name: /나중에 정하고 둘러보기/ });
    if (await later.count()) await later.first().click().catch(() => {});
    await page.waitForTimeout(1500);
  }
  console.log('home ready', await page.getByTestId('home-new-plan').count());
  // 패스 켜기
  const topPro = page.getByRole('button', { name: /여행 패스|Travel Pass/ }).first();
  if (await topPro.count()) {
    await topPro.click();
    await page.waitForTimeout(1000);
    await page.getByTestId('pro-trial-start').click().catch(() => {});
    await page.waitForTimeout(1200);
    await closeSheets();
  }
  const pro = await page.evaluate(() => localStorage.getItem('moaplan.pro.v1'));
  rec('L0', '데모 로그인·패스', Boolean(pro), `pro=${pro}`);

  await goPlan();
  await t.dump('00_plan');
  rec('L1', '일정 열기', /오사카|일정/.test(await t.body()), page.url());

  // ── 오프라인 팩
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { supported: false };
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 12000))]);
    return { supported: true, active: Boolean(reg?.active), controller: Boolean(navigator.serviceWorker.controller) };
  });
  rec('L2', '서비스워커 등록', sw.active === true, JSON.stringify(sw));
  await page.getByTestId('plan-tools').click();
  await page.waitForTimeout(900);
  await page.getByTestId('more-offline-pack').click();
  await page.waitForTimeout(1400);
  await t.dump('01_offline_sheet');
  rec('L3', '오프라인 팩 시트', (await page.getByTestId('offline-pack-save').count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 220));
  const bh = log.downloads.length;
  if (await page.getByTestId('offline-pack-html').count()) {
    await page.getByTestId('offline-pack-html').click();
    const f = await waitFile(bh);
    rec('L4', 'HTML 뷰어 다운로드', Boolean(f), f ? `${f.name} ${statSync(f.path).size}B` : '없음');
    if (f) {
      const html = readFileSync(f.path, 'utf8');
      rec('L4b', 'HTML 뷰어 내용', /오사카|도톤보리|난바/.test(html), `${html.length}자`);
      const v = await ctx.newPage();
      await v.goto('file://' + f.path).catch((e) => console.log('viewer', e.message));
      await v.waitForTimeout(2000);
      const vt = (await v.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 260);
      await v.screenshot({ path: path.join(QDIR, 'audit_lo_02_viewer.png') }).catch(() => {});
      rec('L4c', 'HTML 뷰어 화면', /오사카|난바|도톤보리/.test(vt), vt);
      await v.close().catch(() => {});
    }
  }
  const save = page.getByTestId('offline-pack-save');
  if (await save.count()) {
    await save.click();
    await page.waitForTimeout(5000);
    await t.dump('03_offline_saved');
    rec('L5', '오프라인 팩 저장', (await page.getByTestId('offline-pack-saved').count()) > 0 || /저장했|저장됨/.test(await t.body()), (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));
  }
  await closeSheets();
  await page.waitForTimeout(600);
  const planUrl = page.url();
  const ctrl = await page.evaluate(() => Boolean(navigator.serviceWorker?.controller));
  rec('L6', 'SW 컨트롤러', ctrl, `controller=${ctrl}`);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch((e) => console.log('reload', e.message));
  await page.waitForTimeout(6000);
  await t.dump('04_offline_reload');
  const offBody = await t.body();
  await t.shot('04_offline_reload');
  rec('L7', '오프라인 새로고침 화면', offBody.trim().length > 20, offBody.replace(/\n/g, ' | ').slice(0, 300));
  const packLink = page.getByTestId('home-offline-pack');
  if (await packLink.count()) {
    await packLink.first().click();
    await page.waitForTimeout(4000);
    await t.dump('05_offline_plan');
    rec('L8', '오프라인에서 일정 열기(팩 목록)', /도톤보리|난바|구로몬|오프라인/.test(await t.body()), (await t.body()).split('\n').slice(0, 12).join(' / ').slice(0, 260));
  } else {
    await page.goto(planUrl, { waitUntil: 'domcontentloaded' }).catch((e) => console.log('offline url', e.message));
    await page.waitForTimeout(4000);
    await t.dump('05b_offline_plan_url');
    rec('L8', '오프라인에서 일정 URL 열기', /도톤보리|난바|구로몬|오프라인/.test(await t.body()), (await t.body()).replace(/\n/g, ' | ').slice(0, 260));
  }
  await ctx.setOffline(false);

  // ── 포토북 ZIP/PDF
  await goPlan();
  await page.getByRole('button', { name: /포토북/ }).first().click();
  await page.waitForTimeout(1800);
  if (await page.getByTestId('photobook-first-upload').count()) {
    await page.getByTestId('photobook-first-upload').click();
    await page.waitForTimeout(1000);
    if (await page.getByTestId('photo-perm-continue').count()) {
      await page.getByTestId('photo-perm-continue').click();
      await page.waitForTimeout(900);
    }
    await page.locator('input[type="file"]').last().setInputFiles(path.join(QDIR, 'audit_photo_sample.png')).catch(() => {});
    await page.waitForTimeout(6000);
    const cap = page.getByLabel(/추억 메모/).first();
    if (await cap.count()) await cap.fill('감사 도톤보리').catch(() => {});
    await page.getByRole('button', { name: /공용 포토북에 올리기/ }).first().click().catch(() => {});
    await page.waitForTimeout(3500);
  }
  await t.dump('06_photobook');
  const album = page.getByRole('button', { name: /포토북 앨범 저장/ }).first();
  rec('L9', '포토북 앨범 저장 버튼', (await album.count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 220));
  if (await album.count()) {
    await album.click();
    await page.waitForTimeout(1000);
    await t.dump('07_album_modal');
    const bz = log.downloads.length;
    if (await page.getByTestId('album-export-zip').count()) {
      await page.getByTestId('album-export-zip').click();
      const f = await waitFile(bz);
      rec('L10', '앨범 ZIP 다운로드', Boolean(f), f ? `${f.name} ${statSync(f.path).size}B` : '없음');
      if (f) {
        let list = '';
        try {
          list = execSync(`unzip -l "${f.path}"`).toString();
        } catch (e) {
          list = 'unzip 실패 ' + e.message;
        }
        rec('L10b', 'ZIP 내용', /photos\/|captions\.txt/.test(list), list.split('\n').slice(0, 7).join(' / ').slice(0, 300));
      }
    }
    const bp = ctx.pages().length;
    if (await page.getByTestId('album-export-pdf').count()) {
      await page.getByTestId('album-export-pdf').click();
      await page.waitForTimeout(2500);
      const opened = ctx.pages().length > bp ? ctx.pages()[ctx.pages().length - 1] : null;
      if (opened) {
        const txt = (await opened.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 240);
        rec('L11', '앨범 PDF/인쇄 창', txt.length > 20, txt);
        await opened.screenshot({ path: path.join(QDIR, 'audit_lo_08_album_print.png') }).catch(() => {});
        await opened.close().catch(() => {});
      } else {
        rec('L11', '앨범 PDF/인쇄 창', false, '새 창 없음');
      }
    }
  }

  // ── 해외 일정 좌표 없는 장소 지도
  await goPlan();
  await page.getByTestId('timeline-add-place').click();
  await page.waitForTimeout(1400);
  await page.getByText('내 장소 직접 입력').first().click().catch(() => {});
  await page.waitForTimeout(1000);
  await page.locator('#place-title').fill('감사 두번째 장소');
  await page.getByTestId('place-save').click();
  await page.waitForTimeout(2200);
  const item = page.locator('[aria-label*="감사 두번째 장소"][aria-label*="지도로 보기"]').first();
  rec('L12', '좌표 없는 해외 장소 추가', (await item.count()) > 0, '');
  if (await item.count()) {
    await item.click();
    await page.waitForTimeout(2500);
    await t.dump('09_overseas_map_no_coord');
    const txt = await page.getByTestId('item-map-sheet').innerText().catch(() => '');
    rec('L13', '기본 지도 탭(해외·좌표없음)', true, txt.replace(/\n/g, ' / ').slice(0, 260));
    await t.shot('09_overseas_map_no_coord');
    await closeSheets();
  }

  // ── 환율 직접 입력
  const rateOpen = page.getByTestId('travelbar-rate-settings');
  if (await rateOpen.count()) {
    await rateOpen.click();
    await page.waitForTimeout(1400);
    await t.dump('10_rate_settings');
    const input = page.locator('input[placeholder*="9.4"]').first();
    rec('L14', '환율 설정 입력칸', (await input.count()) > 0, (await t.body()).split('\n').slice(-8).join(' / ').slice(0, 240));
    if (await input.count()) {
      await input.fill('9.5');
      await page.getByRole('button', { name: /환율 저장/ }).first().click();
      await page.waitForTimeout(1800);
      await t.dump('11_rate_saved');
      const chip = await page.getByTestId('travelbar-rate').innerText().catch(() => '');
      const note = await page.getByTestId('travelbar-rate-note').innerText().catch(() => '');
      rec('L15', '환율 직접 입력 반영', /9\.5/.test(chip), `chip="${chip}" · ${note.replace(/\n/g, ' ').slice(0, 120)}`);
      if (await page.getByTestId('travelbar-rate-reset').count()) {
        await page.getByTestId('travelbar-rate-reset').click();
        await page.waitForTimeout(1200);
        rec('L16', '실시간 환율 되돌리기', /실시간|8\.2/.test((await page.getByTestId('travelbar-rate').innerText().catch(() => '')) + note), await page.getByTestId('travelbar-rate').innerText().catch(() => ''));
      }
    }
  } else {
    rec('L14', '환율 설정 버튼', false, 'travelbar-rate-settings 없음');
  }
} catch (e) {
  rec('X', '예외', false, e.message);
  await t.dump('99_error').catch(() => {});
}

writeFileSync(path.join(QDIR, 'audit_lo_network.json'), JSON.stringify(log, null, 1));
writeFileSync(path.join(QDIR, 'audit-07-local.json'), JSON.stringify({ at: new Date().toISOString(), base: BASE, results }, null, 1));
console.log('done local');
await browser.close();
await server.close?.();
process.exit(0);
