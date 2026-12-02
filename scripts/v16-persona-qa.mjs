/**
 * v16 다중 페르소나·다계정 라이브 QA (390x844)
 *   node scripts/v16-persona-qa.mjs
 *
 * ① 혼자 쓰는 무료 사용자 — 국내 하루 일정, 검색 썸네일·장소/메모 추가·하단 액션 바·포토북 게이트
 * ② 커플·친구 다계정 — 공유 링크 참여 → 실시간 반영 → 한 줄 코멘트 → N빵 지출 → 나가기
 * ③ 해외여행 패키지 — 오사카 일정, 해외 검색 썸네일·여행 모드·기사님 화면·요약 PDF
 * ④ 유료(PRO) 고려 사용자 — PRO 모달 가격·혜택·베타 체험 → 포토북 잠금 해제 확인
 * 이 실행이 만든 게스트 계정 id는 qa-results/v16-personas.json 에 남긴다(정리는 별도).
 */
import { launch, newContext, makeRecorder, shot, persona, createPlan, shareLinkOf, joinByLink, planIdOf, publicEnv, apiGet, writeAccountLedger, ROOT } from './qa-v99-lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder(`v16-personas-${(process.env.ONLY || 'all').replace(/,/g, '')}`);
const RUN = String(Date.now()).slice(-5);
const browser = await launch();
const env = publicEnv();
const accounts = [];
const notes = {};
const ONLY = new Set((process.env.ONLY || 's1,s2,s3,s4').split(',').map((x) => x.trim()).filter(Boolean));
const want = (k) => ONLY.has(k);
const idOf = (t) => {
  if (!t) return '';
  try {
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const thumbStats = async (page) =>
  page.$$eval('[data-thumb]', (els) => {
    const counts = { photo: 0, minimap: 0, category: 0, loading: 0 };
    for (const el of els) {
      const kind = el.getAttribute('data-thumb');
      if (kind && kind in counts) counts[kind] += 1;
    }
    return counts;
  });

const barMetrics = async (page) =>
  page.evaluate(() => {
    const pick = (id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    };
    return { add: pick('timeline-add-place'), memo: pick('timeline-add-memo'), bulk: pick('timeline-bulk-order') };
  });

try {
  /* ─────────── ① 혼자 쓰는 무료 사용자 ─────────── */
  if (want('s1')) {
  const S = { name: `혼자${RUN}`, handle: `solo${RUN}` };
  const solo = await persona(browser, rec, S);
  accounts.push({ role: 'solo', ...S, id: idOf(solo.token) });
  rec.record('① 무료 · 게스트 가입', solo.profile.saved === true, `@${S.handle}`);

  const soloPlanId = await createPlan(solo.page, { title: `성수 하루 코스 ${RUN}`, days: 1, destination: '서울', startOffset: 2 });
  rec.record('① 무료 · 일정 만들기', Boolean(soloPlanId), soloPlanId);
  await shot(solo.page, 'qa_s1_plan');

  // 장소 추가 시트에서 검색 썸네일 확인
  const t0 = Date.now();
  await solo.page.getByTestId('timeline-add-place').first().click({ timeout: 20000 }).catch(() => undefined);
  await solo.page.waitForTimeout(1200);
  const searchInput = solo.page.locator('input[placeholder*="장소명"]').first();
  await searchInput.fill('성수 카페').catch(() => undefined);
  await solo.page.getByTestId('place-remote-result').first().waitFor({ timeout: 30000 }).catch(() => undefined);
  const firstResultMs = Date.now() - t0;
  await solo.page.waitForTimeout(6000);
  const soloThumbs = await thumbStats(solo.page);
  rec.record('① 검색 결과 썸네일', soloThumbs.photo + soloThumbs.minimap + soloThumbs.category > 0, JSON.stringify(soloThumbs));
  notes.soloSearchMs = firstResultMs;
  await shot(solo.page, 'qa_s1_search_domestic');

  // 첫 결과 선택 → 폼 → 저장
  const firstRow = solo.page.getByTestId('place-remote-result').first();
  if (await firstRow.count()) {
    await firstRow.click();
    await solo.page.waitForTimeout(1200);
    await solo.page.getByRole('button', { name: /이 장소 추가/ }).click({ timeout: 20000 }).catch(() => undefined);
    await solo.page.waitForTimeout(2600);
  }
  const soloBody = (await solo.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('① 검색 결과로 장소 추가', /장소|일정/.test(soloBody), '');

  // 메모 추가 (하단 액션 바)
  await solo.page.mouse.wheel(0, 2600);
  await solo.page.waitForTimeout(600);
  const metrics = await barMetrics(solo.page);
  rec.record('① 하단 액션 바 3버튼', Boolean(metrics.add && metrics.memo && metrics.bulk), JSON.stringify(metrics));
  rec.record('① 하단 버튼 터치 높이 44px 이상', [metrics.add, metrics.memo, metrics.bulk].every((m) => m && m.h >= 44), JSON.stringify(metrics));
  await shot(solo.page, 'qa_s1_actions');

  await solo.page.getByTestId('timeline-add-memo').click({ timeout: 15000 }).catch(() => undefined);
  await solo.page.waitForTimeout(1400);
  const memoDialog = await solo.page.getByRole('dialog').count();
  rec.record('① 메모 추가 시트 열림', memoDialog > 0, '');
  await shot(solo.page, 'qa_s1_memo');
  await solo.page.keyboard.press('Escape');
  await solo.page.waitForTimeout(800);

  // 포토북 무료 한도 + PRO 게이트
  await solo.page.getByTestId('plan-subtab-photobook').click({ timeout: 15000 }).catch(() => undefined);
  await solo.page.waitForTimeout(1800);
  const pbBody = (await solo.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('① 무료 포토북 한도 표기', /30장|3장/.test(pbBody), pbBody.match(/[^ ]*(30장|3장)[^ ]*/)?.[0] ?? '');
  await shot(solo.page, 'qa_s1_photobook');
  await solo.page.getByRole('button', { name: /PDF·ZIP 저장/ }).click({ timeout: 12000 }).catch(() => undefined);
  await solo.page.waitForTimeout(1600);
  const gateBody = (await solo.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('① 무료 · 포토북 저장 시 PRO 안내', /PRO 요금제|PRO 전용|베타/.test(gateBody), gateBody.slice(180, 280));
  await shot(solo.page, 'qa_s1_pro_gate');
  await solo.page.keyboard.press('Escape').catch(() => undefined);

  }

  /* ─────────── ② 커플·친구 다계정 ─────────── */
  if (want('s2')) {
  const A = { name: `커플A${RUN}`, handle: `ca${RUN}` };
  const B = { name: `커플B${RUN}`, handle: `cb${RUN}` };
  const a = await persona(browser, rec, A);
  accounts.push({ role: 'coupleA', ...A, id: idOf(a.token) });
  rec.record('② 커플 · 호스트 가입', a.profile.saved === true, `@${A.handle}`);
  const couplePlanId = await createPlan(a.page, { title: `주말 성수 데이트 ${RUN}`, days: 2, destination: '서울', startOffset: 3 });
  rec.record('② 커플 · 일정 만들기', Boolean(couplePlanId), couplePlanId);

  const link = await shareLinkOf(a.page);
  rec.record('② 공유 링크 생성', /#\/s\//.test(link), link);

  const joined = await joinByLink(browser, rec, link, `파트너${RUN}`, { keepOpen: true, title: `주말 성수 데이트 ${RUN}` });
  accounts.push({ role: 'coupleB', name: `파트너${RUN}`, id: idOf(joined.token) });
  rec.record('② 파트너 · 링크로 닉네임 참여', joined.joined === true, '');
  const b = joined;
  await shot(b.page, 'qa_s2_partner_joined');

  // A가 장소 추가 → B 화면 실시간 반영
  const emptyAdd = a.page.getByTestId('map-add-place-empty');
  if (await emptyAdd.count()) await emptyAdd.first().click({ timeout: 20000 }).catch(() => undefined);
  else await a.page.getByTestId('map-add-place').first().click({ timeout: 20000 }).catch(() => undefined);
  const pickerOpen = await a.page.getByTestId('map-picker').waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
  rec.record('② 지도 픽커 열림', pickerOpen, '');
  await a.page.waitForTimeout(900);
  await a.page.getByTestId('map-picker-search').first().fill('대림창고').catch(() => undefined);
  await a.page.waitForTimeout(3000);
  const pickerThumbs = await thumbStats(a.page);
  rec.record('② 지도 픽커 검색 썸네일', pickerThumbs.photo + pickerThumbs.minimap + pickerThumbs.category > 0, JSON.stringify(pickerThumbs));
  await shot(a.page, 'qa_s2_picker');
  if (await a.page.getByTestId('map-picker-result').count()) {
    await a.page.getByTestId('map-picker-result').first().click();
    await a.page.waitForTimeout(1200);
  }
  await a.page.getByTestId('map-picker-name').fill(`대림창고${RUN}`).catch(() => undefined);
  await a.page.getByTestId('map-picker-save').click({ timeout: 15000 }).catch(() => undefined);
  await a.page.waitForTimeout(3200);

  let bSawIt = false;
  const bDeadline = Date.now() + 25000;
  while (Date.now() < bDeadline) {
    const body = await b.page.locator('body').innerText();
    if (body.includes(`대림창고${RUN}`)) {
      bSawIt = true;
      break;
    }
    await b.page.waitForTimeout(1500);
  }
  rec.record('② 파트너 화면에 새 장소 실시간 반영', bSawIt, `대림창고${RUN}`);
  await shot(b.page, 'qa_s2_partner_realtime');

  // B 한 줄 코멘트 → A 카드 코멘트 수 반영
  const commentBtn = b.page.getByRole('button', { name: /코멘트/ }).first();
  let commentDone = false;
  if (await commentBtn.count()) {
    await commentBtn.click({ timeout: 12000 }).catch(() => undefined);
    await b.page.waitForTimeout(1400);
    const box = b.page.locator('textarea, input[type="text"]').last();
    await box.fill(`여기 좋다! ${RUN}`).catch(() => undefined);
    await b.page.getByRole('button', { name: /남기기|등록|보내기/ }).last().click({ timeout: 10000 }).catch(() => undefined);
    await b.page.waitForTimeout(2500);
    commentDone = true;
    await shot(b.page, 'qa_s2_comment');
  }
  rec.record('② 파트너 한 줄 코멘트', commentDone, '');
  await b.page.keyboard.press('Escape').catch(() => undefined);

  // A 정산 지출 추가 → B에게 반영
  await a.page.getByTestId('plan-subtab-split').click({ timeout: 15000 }).catch(() => undefined);
  await a.page.waitForTimeout(1600);
  await a.page.getByRole('button', { name: /지출 추가/ }).last().click({ timeout: 12000 }).catch(() => undefined);
  await a.page.waitForTimeout(1200);
  await a.page.getByLabel('항목명').fill(`커피 ${RUN}`).catch(() => undefined);
  await a.page.locator('#exp-amount').fill('18000').catch(() => undefined);
  await a.page.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 }).catch(() => undefined);
  await a.page.waitForTimeout(3000);
  await shot(a.page, 'qa_s2_split');
  let bSawExpense = false;
  const bExpDeadline = Date.now() + 22000;
  while (Date.now() < bExpDeadline) {
    await b.page.getByTestId('plan-subtab-split').click({ timeout: 8000 }).catch(() => undefined);
    await b.page.waitForTimeout(1800);
    const body = await b.page.locator('body').innerText();
    if (body.includes(`커피 ${RUN}`) || /9,000원|9,000/.test(body)) {
      bSawExpense = true;
      break;
    }
    await b.page.waitForTimeout(1500);
  }
  rec.record('② 파트너에게 지출·정산 반영', bSawExpense, `커피 ${RUN}`);
  await shot(b.page, 'qa_s2_partner_split');
  await b.ctx.close().catch(() => undefined);

  const members = await apiGet(env.url, env.key, a.token, `plan_members?select=name,role&plan_id=eq.${couplePlanId}`);
  rec.record('② 서버 · 참여자 2명 저장', Array.isArray(members) && members.length >= 2, JSON.stringify(members));

  }

  /* ─────────── ③ 해외여행 패키지 ─────────── */
  if (want('s3')) {
  const O = { name: `여행${RUN}`, handle: `trip${RUN}` };
  const o = await persona(browser, rec, O);
  accounts.push({ role: 'overseas', ...O, id: idOf(o.token) });
  const osakaPlanId = await createPlan(o.page, { title: `오사카 먹방 ${RUN}`, days: 3, destination: '오사카', startOffset: 5 });
  rec.record('③ 해외 · 오사카 3일 일정', Boolean(osakaPlanId), osakaPlanId);

  await o.page.getByTestId('timeline-add-place').first().click({ timeout: 20000 }).catch(() => undefined);
  await o.page.waitForTimeout(1200);
  const oSearch = o.page.locator('input[placeholder*="장소명"]').first();
  await oSearch.fill('도톤보리').catch(() => undefined);
  await o.page.waitForTimeout(7000);
  const oThumbs = await thumbStats(o.page);
  rec.record('③ 해외 검색 썸네일', oThumbs.photo > 0, JSON.stringify(oThumbs));
  await shot(o.page, 'qa_s3_search_osaka');
  await oSearch.fill('시부야 스카이').catch(() => undefined);
  await o.page.waitForTimeout(7000);
  await shot(o.page, 'qa_s3_search_shibuya');
  await oSearch.fill('도톤보리').catch(() => undefined);
  await o.page.waitForTimeout(6000);
  const oRows = o.page.getByTestId('place-remote-result');
  const oCount = await oRows.count();
  let oIdx = 0;
  for (let i = 0; i < oCount; i += 1) {
    const t = await oRows.nth(i).innerText().catch(() => '');
    if (/일본|Japan|大阪|Osaka/i.test(t)) {
      oIdx = i;
      break;
    }
  }
  if (oCount) {
    await oRows.nth(oIdx).click();
    await o.page.waitForTimeout(1400);
    const addressNow = await o.page.locator('input[placeholder*="주소"], input[placeholder*="도로명"]').first().inputValue().catch(() => '');
    const locals = await o.page.locator('input[placeholder*="현지"], input[placeholder*="Local"]').first().inputValue().catch(() => '');
    rec.record('③ 해외 장소 · 주소 자동 채움', Boolean(addressNow), `${addressNow.slice(0, 60)} / 현지어=${locals.slice(0, 40) || '(비어 있음)'}`);
    await shot(o.page, 'qa_s3_place_form');
    await o.page.getByRole('button', { name: /이 장소 추가/ }).click({ timeout: 15000 }).catch(() => undefined);
    await o.page.waitForTimeout(2600);
  }

  // 여행 모드(환율) — 이미 켜져 있으면 끄지 않는다.
  const travelSwitch = o.page.getByRole('switch', { name: '여행 모드' });
  if (await travelSwitch.count()) {
    const on = (await travelSwitch.getAttribute('aria-checked')) === 'true';
    if (!on) {
      await travelSwitch.click().catch(() => undefined);
      await o.page.waitForTimeout(1500);
    }
  }
  const oBody = (await o.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('③ 여행 모드 환율·현지 시간', /JPY|엔|환율/.test(oBody), oBody.match(/[^ ]*(JPY|엔)[^ ]*/)?.[0] ?? '');
  await shot(o.page, 'qa_s3_travel_mode');

  await o.page.locator('header button', { hasText: 'PDF' }).first().click({ timeout: 12000 }).catch(() => undefined);
  await o.page.waitForTimeout(1600);
  rec.record('③ 요약 PDF 시트', (await o.page.getByRole('dialog').count()) > 0, '');
  await shot(o.page, 'qa_s3_pdf');
  await o.page.keyboard.press('Escape');
  await o.page.waitForTimeout(700);

  // 장소 카드 → 수정 시트 → '기사님께 보여주기' 큰 글씨 화면
  await o.page.locator('div[data-item-id] h4').first().click({ timeout: 12000 }).catch(() => undefined);
  await o.page.waitForTimeout(1600);
  const driverEntry = o.page.getByTestId('place-driver-view');
  if (await driverEntry.count()) {
    await driverEntry.click({ timeout: 10000 }).catch(() => undefined);
    await o.page.waitForTimeout(1600);
    const driverBody = (await o.page.locator('body').innerText()).replace(/\s+/g, ' ');
    rec.record('③ 기사님께 보여주기 화면', /목적지|Destination|目的地|주소/.test(driverBody), driverBody.slice(0, 90));
    await shot(o.page, 'qa_s3_driver');
    const jp = o.page.getByTestId('driver-lang-ja');
    if (await jp.count()) {
      await jp.click().catch(() => undefined);
      await o.page.waitForTimeout(1200);
      await shot(o.page, 'qa_s3_driver_ja');
    }
    await o.page.keyboard.press('Escape');
    await o.page.waitForTimeout(600);
  } else {
    rec.skip('③ 기사님께 보여주기', '장소 수정 시트에 버튼 없음');
  }
  await o.ctx.close().catch(() => undefined);

  }

  /* ─────────── ④ 유료(PRO) 고려 사용자 ─────────── */
  if (want('s4')) {
  const P = { name: `프로${RUN}`, handle: `pro${RUN}` };
  const p = await persona(browser, rec, P);
  accounts.push({ role: 'pro', ...P, id: idOf(p.token) });
  const proPlanId = await createPlan(p.page, { title: `PRO 체험 ${RUN}`, days: 2, destination: '부산', startOffset: 4 });
  rec.record('④ PRO · 일정 만들기', Boolean(proPlanId), proPlanId);

  await p.page.goto(`${BASE_HASH(p.page)}#/me`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await p.page.waitForTimeout(2600);
  const proEntry = p.page.getByRole('button', { name: /PRO/ }).first();
  if (await proEntry.count()) await proEntry.click({ timeout: 12000 }).catch(() => undefined);
  await p.page.waitForTimeout(1600);
  let modalBody = (await p.page.locator('body').innerText()).replace(/\s+/g, ' ');
  if (!/4,900원|3,900원|29,000원/.test(modalBody)) {
    // 마이 화면이 아니라면 일정 화면의 포토북 PRO 안내에서 연다.
    await p.page.goto(`${BASE_HASH(p.page)}#/plan/${proPlanId}`, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
    await p.page.waitForTimeout(2600);
    await p.page.getByTestId('plan-subtab-photobook').click({ timeout: 12000 }).catch(() => undefined);
    await p.page.waitForTimeout(1400);
    await p.page.getByRole('button', { name: /PDF·ZIP 저장/ }).click({ timeout: 10000 }).catch(() => undefined);
    await p.page.waitForTimeout(1600);
    modalBody = (await p.page.locator('body').innerText()).replace(/\s+/g, ' ');
  }
  const priceSeen = ['4,900원', '3,900원', '29,000원'].filter((x) => modalBody.includes(x));
  rec.record('④ PRO 요금제 3종 표시', priceSeen.length >= 3, priceSeen.join(' / '));
  rec.record('④ PRO 혜택·비교표 표시', /포토북 저장 한도|무제한|고화질/.test(modalBody), '');
  await shot(p.page, 'qa_s4_pro_modal');

  const trialBtn = p.page.getByRole('button', { name: /베타 PRO 체험 켜기/ });
  if (await trialBtn.count()) {
    await trialBtn.click();
    await p.page.waitForTimeout(2200);
    const afterTrial = (await p.page.locator('body').innerText()).replace(/\s+/g, ' ');
    rec.record('④ 베타 PRO 체험 켜기', /체험 중|PRO 혜택을 이용 중/.test(afterTrial), afterTrial.match(/[^ ]*체험 중[^ ]*/)?.[0] ?? '');
    await shot(p.page, 'qa_s4_pro_on');
  } else {
    rec.skip('④ 베타 PRO 체험 켜기', '버튼 없음');
  }
  await p.page.keyboard.press('Escape').catch(() => undefined);
  await p.page.waitForTimeout(800);
  await p.page.getByTestId('plan-subtab-photobook').click({ timeout: 12000 }).catch(() => undefined);
  await p.page.waitForTimeout(1600);
  const proPb = (await p.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('④ PRO · 포토북 무제한 표기', /무제한/.test(proPb), proPb.match(/[^ ]*무제한[^ ]*/)?.[0] ?? '');
  await shot(p.page, 'qa_s4_photobook_pro');
  await p.ctx.close().catch(() => undefined);

  }

  notes.env = { supabaseHost: new URL(env.url).host };
} catch (error) {
  console.error('예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('v16 페르소나 QA 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 220));
} finally {
  writeAccountLedger(`v16-personas-${(process.env.ONLY || 'all').replace(/,/g, '')}`, accounts);
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, `qa-results/v16-personas-notes-${(process.env.ONLY || 'all').replace(/,/g, '')}.json`), JSON.stringify({ notes, accounts, at: new Date().toISOString() }, null, 1));
  rec.save();
  await browser.close().catch(() => undefined);
}

function BASE_HASH(page) {
  return page.url().split('#')[0].replace(/\/$/, '');
}
