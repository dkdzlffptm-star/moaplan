/**
 * S2 · 국내+해외 혼합 4인 자유여행 (A·B·C·D)
 * Day 1(서울/인천공항, 3택+카카오) → Day 2(오사카, 자동 해외 전환·구글맵/폴백)
 * → @아이디 초대 + 링크 참여로 4인 → N빵 정산 → 투표 → 공동보관함
 */
import {
  launch,
  persona,
  newContext,
  makeRecorder,
  shot,
  createPlan,
  inviteByHandle,
  acceptInvite,
  shareLinkOf,
  joinByLink,
  addPlaceByMap,
  mapTabsOf,
  mapProviderName,
  waitMapSettled,
  dayButton,
  waitText,
  tokenOf,
  publicEnv,
  apiGet,
  writeAccountLedger,
  ROOT,
  BASE,
} from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s2');
const START = Date.now();
const left = () => 285 - Math.round((Date.now() - START) / 1000);
const RUN = String(Date.now()).slice(-5);
const P = {
  A: { name: `여행A${RUN}`, handle: `tripA${RUN}`.toLowerCase() },
  B: { name: `여행B${RUN}`, handle: `tripB${RUN}`.toLowerCase() },
  C: { name: `여행C${RUN}`, handle: `tripC${RUN}`.toLowerCase() },
  D: { name: `여행D${RUN}`, handle: `tripD${RUN}`.toLowerCase() },
};
const TITLE = `혼합 4인 QA ${RUN}`;
const accounts = [];
const idOf = (token) => {
  if (!token) return '';
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const browser = await launch();
const env = publicEnv();
try {
  /* ── A: 계획자 ─────────────────────────────────────────── */
  const a = await persona(browser, rec, P.A);
  accounts.push({ role: 'A', ...P.A, id: idOf(a.token) });
  rec.record('A · 게스트 가입', a.profile.saved === true, `@${P.A.handle}`);

  const planId = await createPlan(a.page, { title: TITLE, days: 2, destination: '서울·오사카' });
  rec.record('A · 국내+해외 2일 일정 생성', Boolean(planId), `planId=${planId}`);

  /* ── Day 1 국내: 3택 + 카카오 ──────────────────────────── */
  await addPlaceByMap(a.page, '인천공항', { day: 1 });
  await dayButton(a.page, 1).click().catch(() => undefined);
  await a.page.waitForTimeout(1600);
  const d1tabs = await mapTabsOf(a.page);
  rec.record(
    'Day 1 국내 · 3택(기본/구글/카카오) 노출',
    d1tabs.basic === 1 && d1tabs.google === 1 && d1tabs.kakao === 1,
    `기본 ${d1tabs.basic} · 구글 ${d1tabs.google} · 카카오 ${d1tabs.kakao}`,
  );
  if (d1tabs.kakao) {
    await a.page.getByTestId('map-provider-kakao').click();
    await a.page.waitForTimeout(2800);
    const tiles = await a.page.evaluate(() => document.querySelectorAll('[data-map-provider="kakao"] img').length);
    rec.record('Day 1 국내 · 카카오맵으로 전환', (await mapProviderName(a.page)) === 'kakao' && tiles > 0, `타일 ${tiles}`);
  }
  await shot(a.page, 's2_day1_kakao');

  /* ── Day 2 해외: 자동 전환 ─────────────────────────────── */
  await dayButton(a.page, 2).click().catch(() => undefined);
  await a.page.waitForTimeout(1200);
  const d2Before = await mapTabsOf(a.page);
  const d2BeforeProv = await mapProviderName(a.page);
  const add2 = await addPlaceByMap(a.page, '도톤보리', { day: 2 });
  await a.page.waitForTimeout(1500);
  const d2tabs = await mapTabsOf(a.page);
  const d2Prov = await waitMapSettled(a.page, 'body', 10000);
  const autoNotice = await a.page.getByTestId('map-auto-notice').count();
  rec.record('Day 2 · 해외 장소 추가', add2.added === true, add2.name);
  rec.record(
    'Day 2 해외 · 카카오·전환 탭 숨김',
    d2tabs.basic === 0 && d2tabs.google === 0 && d2tabs.kakao === 0,
    `기본 ${d2tabs.basic} · 구글 ${d2tabs.google} · 카카오 ${d2tabs.kakao} (추가 전 provider=${d2BeforeProv})`,
  );
  rec.record('Day 2 해외 · 구글맵 자동(실패 시 기본 지도 폴백)', d2Prov === 'google' || d2Prov === 'basic', `provider=${d2Prov}`);
  rec.record('Day 2 해외 · 자동 전환 안내 배지', autoNotice >= 1, `배지 ${autoNotice}개`);
  await shot(a.page, 's2_day2_overseas');

  await dayButton(a.page, 1).click().catch(() => undefined);
  await a.page.waitForTimeout(2200);
  const backTabs = await mapTabsOf(a.page);
  const backProv = await mapProviderName(a.page);
  rec.record(
    'Day 1 복귀 · 3택 복원 + 사용자가 고른 카카오맵 유지',
    backTabs.kakao === 1 && backProv === 'kakao',
    `카카오탭 ${backTabs.kakao} · provider=${backProv}`,
  );

  /* ── 4인 구성: B는 @아이디 초대, C·D는 링크 참여 ─────────── */
  const b = await persona(browser, rec, P.B);
  accounts.push({ role: 'B', ...P.B, id: idOf(b.token) });
  rec.record('B · 게스트 가입', b.profile.saved === true, `@${P.B.handle}`);

  const inv = await inviteByHandle(a.page, P.B.handle);
  rec.record('A · @아이디로 B 초대', inv.invited === true, inv.reason);
  const accB = await acceptInvite(b.page);
  rec.record('B · 초대 수락', accB.accepted === true, accB.card ?? accB.reason);

  const link = await shareLinkOf(a.page);
  const c = await joinByLink(browser, rec, link, P.C.name, { keepOpen: false, title: TITLE });
  accounts.push({ role: 'C', tokenId: idOf(c.token) });
  rec.record('C · 공유 링크 + 닉네임 한 줄 참여', c.joined === true, P.C.name);
  const d = await joinByLink(browser, rec, link, P.D.name, { keepOpen: true, title: TITLE });
  accounts.push({ role: 'D', tokenId: idOf(d.token) });
  rec.record('D · 공유 링크 + 닉네임 한 줄 참여', d.joined === true, P.D.name);
  const dPage = d.page;

  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(5200);
  const roster = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record(
    'A · 4인 명단 반영(나 + 3명)',
    roster.includes(P.B.name) && roster.includes(P.C.name) && roster.includes(P.D.name),
    [P.B.name, P.C.name, P.D.name].map((n) => `${n}:${roster.includes(n)}`).join(' '),
  );
  const members = await apiGet(env.url, env.key, a.token, `plan_members?select=name,role&plan_id=eq.${planId}`);
  rec.record('서버 · 참여자 4명 저장', Array.isArray(members) && members.length === 4, JSON.stringify(members?.map?.((m) => m.name)));

  /* ── N빵 정산(4인) ─────────────────────────────────────── */
  if (left() > 120) {
    const planRow = await apiGet(env.url, env.key, a.token, `plans?select=currency,exchange_rate&id=eq.${planId}`);
    const rate = Number(planRow?.[0]?.exchange_rate ?? 1) || 1;
    const currency = planRow?.[0]?.currency ?? 'KRW';
    const expected = Math.round((160000 * rate) / 4);
    await a.page.getByTestId('plan-subtab-split').click();
    await a.page.waitForTimeout(1600);
    await a.page.getByRole('button', { name: /지출 추가/ }).last().click();
    await a.page.getByRole('dialog').waitFor({ timeout: 8000 });
    await a.page.getByLabel('항목명').fill('이치란 라멘 4인');
    await a.page.getByLabel(/금액/).fill('160000');
    await a.page.getByRole('button', { name: /저장하고 정산하기/ }).click();
    await a.page.waitForTimeout(2800);
    const splitBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
    const perPerson = splitBody.match(/1인당 약 ([0-9,]+)원/)?.[1] ?? '';
    rec.record(
      `N빵 · 4인 ${currency} 160,000 → 1인당 ${expected.toLocaleString()}원(환율 ${rate})`,
      perPerson.replace(/,/g, '') === String(expected),
      `화면 1인당 ${perPerson}원 · 지출 ${/지출 (\d+)건/.exec(splitBody)?.[1] ?? '?'}건`,
    );
    const transfers = await a.page.getByTestId('split-transfer-done').count();
    rec.record('N빵 · 참여자별 송금 상태 버튼', transfers > 0, `버튼 ${transfers}개`);
    await shot(a.page, 's2_split_4');

    if (left() > 70) {
      await dPage.getByTestId('plan-subtab-split').click().catch(() => undefined);
      await dPage.waitForTimeout(1800);
      const btn = dPage.getByTestId('split-transfer-done').first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
        await dPage.waitForTimeout(1600);
      }
      await a.page.reload({ waitUntil: 'domcontentloaded' });
      await a.page.waitForTimeout(4200);
      await a.page.getByTestId('plan-subtab-split').click();
      await a.page.waitForTimeout(2000);
      const settledBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
      rec.record(
        'N빵 · 참여자 송금 완료가 주최자 화면에 반영',
        /송금 완료/.test(settledBody) && /이치란/.test(settledBody),
        settledBody.match(/[^·]{0,24}송금 완료[^·]{0,16}/)?.[0] ?? settledBody.slice(0, 90),
      );
    }
  } else {
    rec.skip('N빵 정산 4인', '시간 예산 초과');
  }

  /* ── 투표(4인) ─────────────────────────────────────────── */
  if (left() > 45) {
    await a.page.getByTestId('plan-subtab-timeline').click();
    await a.page.waitForTimeout(900);
    await a.page.getByTestId('quick-chip-poll').click();
    await a.page.getByTestId('poll-question').fill(`Day 2 저녁 ${RUN}?`);
    await a.page.getByRole('textbox', { name: '선택지 1' }).fill('도톤보리 골목');
    await a.page.getByRole('textbox', { name: '선택지 2' }).fill('우메다 하늘정원');
    await a.page.getByTestId('poll-save').click();
    await a.page.waitForTimeout(2200);
    const pollCount = await a.page.getByTestId('poll-card').count();
    rec.record('투표 · 주최자 생성', pollCount > 0, `카드 ${pollCount}개`);

    await dPage.reload({ waitUntil: 'domcontentloaded' });
    await dPage.waitForTimeout(3200);
    await dPage.getByLabel('도톤보리 골목 선택').click().catch(() => undefined);
    await dPage.getByTestId('poll-vote-submit').click().catch(() => undefined);
    await dPage.waitForTimeout(1200);
    await a.page.reload({ waitUntil: 'domcontentloaded' });
    await a.page.waitForTimeout(4200);
    const summary = (await a.page.getByTestId('poll-voter-summary').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('투표 · 1/4 집계 + 미투표자 표시', /1\/4/.test(summary), summary.slice(0, 90));
    await shot(a.page, 's2_poll');
  } else {
    rec.skip('투표(4인)', '시간 예산 초과');
  }

  /* ── 공동보관함(던져두기) ────────────────────────────────── */
  if (left() > 25) {
    await dPage.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
    await dPage.waitForTimeout(2500);
    await dPage.getByRole('button', { name: /공동보관함/ }).first().click().catch(() => undefined);
    await dPage.waitForTimeout(2200);
    const stashAdd = dPage.getByTestId('stash-map-add').first();
    if (await stashAdd.count()) {
      await stashAdd.click();
      await dPage.getByTestId('map-picker').waitFor({ timeout: 12000 });
      await dPage.getByTestId('map-picker-search').fill('구로몬 시장');
      await dPage.waitForTimeout(2500);
      if (await dPage.getByTestId('map-picker-result').count()) await dPage.getByTestId('map-picker-result').first().click();
      await dPage.waitForTimeout(1200);
      await dPage.getByTestId('map-picker-save').click().catch(() => undefined);
      await dPage.waitForTimeout(2600);
      const stashBody = (await dPage.locator('body').innerText()).replace(/\s+/g, ' ');
      rec.record('공동보관함 · 참여자가 지도에서 장소 저장', /구로몬/.test(stashBody), stashBody.slice(0, 80));
      await shot(dPage, 's2_stash');
    } else {
      rec.skip('공동보관함 · 지도에서 저장', '보관함 진입 실패');
    }
  } else {
    rec.skip('공동보관함', '시간 예산 초과');
  }

  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s2-plans.json'), JSON.stringify({ planId, title: TITLE, link }, null, 1));
  const bToken = await tokenOf(b.page);
  accounts.push({ role: 'B(token)', id: idOf(bToken) });
} catch (error) {
  console.error('S2 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S2 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeAccountLedger('s2', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
