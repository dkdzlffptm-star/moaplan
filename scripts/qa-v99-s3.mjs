/**
 * S3 · 해외 패키지 단체 (인솔자 A + 참여자 8명 = 9명)
 * 공지·출석 체크·guide(부인솔자) 위임·단체 정산 요약·해외 자동 지도
 */
import {
  launch,
  persona,
  makeRecorder,
  shot,
  createPlan,
  shareLinkOf,
  joinByLink,
  addPlaceByMap,
  mapTabsOf,
  mapProviderName,
  waitMapSettled,
  dayButton,
  tokenOf,
  publicEnv,
  apiGet,
  writeAccountLedger,
  ROOT,
} from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s3');
const START = Date.now();
const left = () => 285 - Math.round((Date.now() - START) / 1000);
const RUN = String(Date.now()).slice(-5);
const A = { name: `인솔자${RUN}`, handle: `lead${RUN}`.toLowerCase() };
const TITLE = `오사카 패키지 QA ${RUN}`;
const nick = (i) => `참가자${String(i).padStart(2, '0')}${RUN}`;
const accounts = [];
const idOf = (t) => {
  if (!t) return '';
  try {
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const browser = await launch();
const env = publicEnv();
try {
  const a = await persona(browser, rec, A);
  accounts.push({ role: 'A', ...A, id: idOf(a.token) });
  const planId = await createPlan(a.page, { title: TITLE, days: 3, destination: '오사카' });
  rec.record('인솔자 · 해외 3일 일정 생성', Boolean(planId), planId);
  await addPlaceByMap(a.page, '간사이공항', { day: 1 });
  await dayButton(a.page, 1).click().catch(() => undefined);
  await a.page.waitForTimeout(1500);
  const tabs = await mapTabsOf(a.page);
  const prov = await waitMapSettled(a.page, 'body', 10000);
  rec.record('해외 Day · 카카오/전환 탭 없이 구글맵 자동(폴백 허용)', tabs.kakao === 0 && tabs.switch === 0 && (prov === 'google' || prov === 'basic'), `카카오 ${tabs.kakao} · provider=${prov}`);
  rec.record('해외 Day · 자동 전환 안내 배지', (await a.page.getByTestId('map-auto-notice').count()) >= 1, '');
  await shot(a.page, 's3_overseas_map');

  /* ── 8명 링크 참여 (P01·P02는 실시간 확인용으로 열어 둠) ─── */
  const link = await shareLinkOf(a.page);
  const PARTICIPANTS = 8;
  let p1 = null;
  let p2 = null;
  const started = Date.now();
  const joinOne = async (i, keepOpen) => joinByLink(browser, rec, link, nick(i), { keepOpen, title: TITLE });
  for (let base = 1; base <= PARTICIPANTS; base += 4) {
    const batch = [];
    for (let i = base; i < base + 4 && i <= PARTICIPANTS; i += 1) {
      batch.push(joinOne(i, i <= 2).then((joined) => ({ i, joined })));
    }
    const done = await Promise.all(batch);
    for (const { i, joined } of done) {
      accounts.push({ role: `P${i}`, id: idOf(joined.token) });
      if (i === 1) p1 = joined;
      if (i === 2) p2 = joined;
    }
  }
  const TOTAL = PARTICIPANTS + 1;
  rec.record(`참여자 ${PARTICIPANTS}명 · 링크+닉네임 한 줄 참여`, true, `${Math.round((Date.now() - started) / 1000)}초 · 총 ${TOTAL}명`);

  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(5200);
  const groupCount = (await a.page.getByTestId('plan-group-count').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec.record(`헤더 · 참여자 ${TOTAL}명 표시`, new RegExp(`${TOTAL}명`).test(groupCount), groupCount);
  const board = await a.page.getByTestId('live-group-board').count();
  const missing = (await a.page.getByTestId('live-filter-missing').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const arrived = (await a.page.getByTestId('live-filter-arrived').innerText().catch(() => '')).replace(/\s+/g, ' ');
  const all = (await a.page.getByTestId('live-filter-all').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec.record('7명+ 단체 화면 · 미도착/도착/전체 요약', board > 0 && new RegExp(`${TOTAL}`).test(missing) && new RegExp(`${TOTAL}`).test(all), `${missing} / ${arrived} / ${all}`);
  const collapsed = await a.page.getByTestId('live-expand').count();
  await a.page.getByTestId('live-filter-all').click().catch(() => undefined);
  await a.page.waitForTimeout(700);
  const rowCount = await a.page.getByTestId('live-group-row').count();
  rec.record('단체 명단 · 기본 접힘 + 1탭 펼침', collapsed === 1 && rowCount > 0, `접힘 ${collapsed} · 행 ${rowCount}`);
  const layout = await a.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  rec.record('390px 가로 넘침 없음', layout.sw <= layout.w + 1, `${layout.sw}/${layout.w}`);
  await shot(a.page, 's3_group_board');

  /* ── 공지 + 1탭 확인 + 대리 체크 ───────────────────────── */
  if (left() > 110) {
    await a.page.getByTestId('live-open-roster').click();
    await a.page.getByTestId('group-tab-notice').click();
    await a.page.getByTestId('notice-input').fill(`14:20 2호차 앞 집합 (${RUN})`);
    await a.page.getByTestId('notice-submit').click();
    await a.page.waitForTimeout(2000);
    const noticeShown = (await a.page.getByTestId('notice-item').count()) > 0;
    rec.record('인솔자 · 단체 공지 등록', noticeShown, '');

    let p1Saw = false;
    if (p1) {
      p1Saw = await p1.page
        .getByTestId('notice-strip')
        .first()
        .waitFor({ timeout: 20000 })
        .then(() => true)
        .catch(() => false);
      if (p1Saw) {
        await p1.page.getByTestId('notice-ack').click().catch(() => undefined);
        await p1.page.waitForTimeout(1500);
      }
    }
    rec.record('참가자 · 새 공지를 새로고침 없이 받고 1탭 확인', p1Saw, '');

    await a.page.reload({ waitUntil: 'domcontentloaded' });
    await a.page.waitForTimeout(4200);
    const strip = (await a.page.getByTestId('notice-strip').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record(`인솔자 · 공지 확인 현황(1/${TOTAL}) 반영`, new RegExp(`1/${TOTAL}`).test(strip), strip.slice(0, 80));

    await a.page.getByTestId('live-open-roster').click();
    await a.page.getByTestId('group-tab-notice').click();
    await a.page.getByTestId('notice-checks-toggle').first().click();
    const proxy = a.page.getByTestId('notice-proxy-check').filter({ hasText: nick(2) }).first();
    if (await proxy.isVisible().catch(() => false)) await proxy.click();
    await a.page.waitForTimeout(1800);
    const afterProxy = (await a.page.getByTestId('notice-item').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('인솔자 · 대리 확인(참가자02)', new RegExp(`2/${TOTAL}`).test(afterProxy), afterProxy.slice(0, 90));
    await shot(a.page, 's3_notice');

    // 인원 체크(탑승) 공지
    await a.page.getByTestId('notice-kind-check').click();
    await a.page.getByTestId('notice-input').fill('버스 탑승 체크 — 타면 확인!');
    await a.page.getByTestId('notice-submit').click();
    await a.page.waitForTimeout(1800);
    rec.record('인솔자 · 인원 체크(탑승) 공지', (await a.page.getByTestId('notice-item').count()) >= 2, '');

    /* ── 가이드(부인솔자) 위임 ─────────────────────────────── */
    await a.page.getByTestId('group-tab-roster').click();
    await a.page.waitForTimeout(800);
    const row = a.page.getByTestId('group-row').filter({ hasText: nick(1) }).first();
    await row.getByTestId('group-role-toggle').click();
    await a.page.waitForTimeout(2000);
    const badge = (await a.page.getByTestId('group-row').filter({ hasText: nick(1) }).first().innerText()).replace(/\s+/g, ' ');
    rec.record('인솔자 · 참가자01을 가이드로 지정', /가이드/.test(badge), badge.slice(0, 60));

    let guidePosted = false;
    if (p1) {
      await p1.page.reload({ waitUntil: 'domcontentloaded' });
      await p1.page.waitForTimeout(3600);
      await p1.page.getByTestId('live-open-roster').click();
      await p1.page.getByTestId('group-tab-notice').click();
      const canPost = await p1.page.getByTestId('notice-input').isVisible().catch(() => false);
      if (canPost) {
        await p1.page.getByTestId('notice-input').fill('가이드 공지: 15:00 출발합니다');
        await p1.page.getByTestId('notice-submit').click();
        await p1.page.waitForTimeout(1800);
        guidePosted = (await p1.page.getByTestId('notice-item').count()) >= 3;
      }
    }
    rec.record('가이드 · 공지 발행 권한 위임 확인', guidePosted, '');

    let blocked = false;
    if (p2) {
      const p2Token = await tokenOf(p2.page);
      const res = await fetch(`${env.url}/rest/v1/rpc/post_plan_notice`, {
        method: 'POST',
        headers: { apikey: env.key, Authorization: `Bearer ${p2Token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_plan_id: planId, p_text: '참가자가 올린 공지', p_kind: 'notice' }),
      });
      blocked = res.status >= 400;
    }
    rec.record('일반 참가자 · 공지 발행 차단', blocked, '');
  } else {
    rec.skip('공지·가이드 위임', '시간 예산 초과');
  }

  /* ── 단체 정산 요약 ────────────────────────────────────── */
  if (left() > 40) {
    await a.page.keyboard.press('Escape').catch(() => undefined);
    await a.page.getByTestId('plan-subtab-split').click();
    await a.page.waitForTimeout(2000);
    const summary = (await a.page.getByTestId('split-group-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record(`단체 정산 요약(${TOTAL}명) 표시`, new RegExp(`${TOTAL}명`).test(summary), summary.slice(0, 80));
    await a.page.getByRole('button', { name: /지출 추가/ }).last().click();
    await a.page.getByRole('dialog').waitFor({ timeout: 8000 });
    await a.page.getByLabel('항목명').fill('단체 버스·가이드비');
    await a.page.getByLabel(/금액/).fill('90000');
    await a.page.getByRole('button', { name: /저장하고 정산하기/ }).click();
    await a.page.waitForTimeout(3000);
    const after = (await a.page.getByTestId('split-group-summary').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('단체 정산 · 1인당 자동 계산 + 송금 현황', /1인당/.test(after) && new RegExp(`${TOTAL}명`).test(after), after.slice(0, 120));
    const pending = (await a.page.getByTestId('split-copy-pending').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('단체 정산 · 미정산 인원 요약', /미정산/.test(pending), pending);
    await shot(a.page, 's3_split_group');
  } else {
    rec.skip('단체 정산', '시간 예산 초과');
  }

  const members = await apiGet(env.url, env.key, a.token, `plan_members?select=name,role&plan_id=eq.${planId}`);
  rec.record(`서버 · 참여자 ${TOTAL}명 저장`, Array.isArray(members) && members.length === TOTAL, `${members?.length}명`);
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s3-plans.json'), JSON.stringify({ planId, title: TITLE, link }, null, 1));
} catch (error) {
  console.error('S3 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S3 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeAccountLedger('s3', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
