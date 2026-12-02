/**
 * v16 보완 검증 — 통화/여행모드 기본값, 해외 일정 검색 우선순위, 현지어 주소, 포토북 PRO 미리보기
 *   node scripts/v16-fixes-check.mjs
 */
import { launch, persona, makeRecorder, shot, createPlan, planIdOf, publicEnv, apiGet, writeAccountLedger } from './qa-v99-lib.mjs';

const rec = makeRecorder('v16-fixes');
const RUN = String(Date.now()).slice(-5);
const browser = await launch();
const env = publicEnv();
const accounts = [];
const idOf = (t) => {
  if (!t) return '';
  try {
    return JSON.parse(Buffer.from(t.split('.')[1], 'base64').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

try {
  const P = { name: `통화${RUN}`, handle: `cur${RUN}` };
  const u = await persona(browser, rec, P);
  accounts.push({ role: 'fix', ...P, id: idOf(u.token) });

  const planRows = async (id) =>
    (await apiGet(env.url, env.key, u.token, `plans?select=id,title,kind,currency,travel_mode,destination&id=eq.${id}`))?.[0] ?? {};

  const origin = u.page.url().split('#')[0];
  const goHome = async () => {
    await u.page.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
    await u.page.waitForTimeout(2600);
  };

  const seoulId = await createPlan(u.page, { title: `서울 하루 ${RUN}`, days: 1, destination: '서울', startOffset: 3 });
  const seoul = await planRows(seoulId);
  rec.record('서울(국내) 일정 · 통화 KRW·여행모드 OFF', seoul.currency === 'KRW' && seoul.travel_mode === false, JSON.stringify(seoul));

  await goHome();
  const osakaId = await createPlan(u.page, { title: `오사카 2일 ${RUN}`, days: 2, destination: '오사카', startOffset: 6 });
  const osaka = await planRows(osakaId);
  rec.record('오사카 일정 · 통화 JPY·여행모드 ON', osaka.currency === 'JPY' && osaka.travel_mode === true, JSON.stringify(osaka));

  await goHome();
  const danangId = await createPlan(u.page, { title: `다낭 3일 ${RUN}`, days: 3, destination: '다낭', startOffset: 9 });
  const danang = await planRows(danangId);
  rec.record('다낭 일정 · 통화 VND', danang.currency === 'VND', JSON.stringify(danang));

  // ── 서울 일정에서 N빵 18,000원이 그대로 18,000원인지 ──
  await u.page.goto(`${u.page.url().split('#')[0]}#/plan/${seoulId}`, { waitUntil: 'domcontentloaded' });
  await u.page.waitForTimeout(3200);
  await u.page.getByTestId('plan-subtab-split').click({ timeout: 15000 }).catch(() => undefined);
  await u.page.waitForTimeout(1600);
  await u.page.getByRole('button', { name: /지출 추가/ }).last().click({ timeout: 12000 }).catch(() => undefined);
  await u.page.waitForTimeout(1200);
  await u.page.getByLabel('항목명').fill(`커피 ${RUN}`).catch(() => undefined);
  await u.page.locator('#exp-amount').fill('18000').catch(() => undefined);
  await u.page.getByRole('button', { name: /저장하고 정산하기/ }).click({ timeout: 12000 }).catch(() => undefined);
  await u.page.waitForTimeout(3000);
  const splitBody = (await u.page.locator('body').innerText()).replace(/\s+/g, ' ');
  const okAmount = /18,000원/.test(splitBody) && !/169,200/.test(splitBody);
  rec.record('서울 일정 · 18,000 입력이 18,000원으로 유지', okAmount, splitBody.match(/커피[^)]{0,40}/)?.[0] ?? '');
  await shot(u.page, 'fixes_split_krw');

  // ── 오사카 일정: '도톤보리' 검색이 해외 우선인지 + 현지어 주소 자동 ──
  await u.page.goto(`${u.page.url().split('#')[0]}#/plan/${osakaId}`, { waitUntil: 'domcontentloaded' });
  await u.page.waitForTimeout(3200);
  await u.page.getByTestId('plan-subtab-timeline').click({ timeout: 12000 }).catch(() => undefined);
  await u.page.waitForTimeout(1200);
  await u.page.mouse.wheel(0, 2400);
  await u.page.getByTestId('timeline-add-place').first().click({ timeout: 15000 }).catch(() => undefined);
  await u.page.waitForTimeout(1200);
  await u.page.locator('input[placeholder*="장소명"]').first().fill('도톤보리').catch(() => undefined);
  await u.page.waitForTimeout(8000);
  const firstRemote = (await u.page.getByTestId('place-remote-result').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec.record('해외 일정 · 첫 결과가 해외(일본) 장소', /일본|Japan|大阪|Osaka|도톤보리/i.test(firstRemote) && !/서울|송파|대구|이천/.test(firstRemote), firstRemote.slice(0, 60));
  const localChips = (await u.page.locator('body').innerText()).includes('카카오맵 검색 결과');
  rec.record('해외 일정 · 국내 카카오 섹션 숨김', !localChips, localChips ? '카카오 섹션 표시됨' : '');
  await shot(u.page, 'fixes_search_osaka');

  const row = u.page.getByTestId('place-remote-result').first();
  if (await row.count()) {
    await row.click();
    await u.page.waitForTimeout(1400);
    const localInput = u.page.locator('#place-local-address').first();
    let localAddr = '';
    const localDeadline = Date.now() + 9000;
    while (Date.now() < localDeadline) {
      localAddr = await localInput.inputValue().catch(() => '');
      if (localAddr) break;
      await u.page.waitForTimeout(700);
    }
    const addr = await u.page.locator('input[placeholder*="지도 검색용 주소"]').first().inputValue().catch(() => '');
    rec.record('해외 장소 · 현지어 주소 자동 채움', Boolean(localAddr) && !/[가-힣]/.test(localAddr), `현지어=${localAddr.slice(0, 40)} / 주소=${addr.slice(0, 40)}`);
    await shot(u.page, 'fixes_place_form');
    await u.page.getByRole('button', { name: /이 장소 추가/ }).click({ timeout: 15000 }).catch(() => undefined);
    await u.page.waitForTimeout(2600);
  }

  // ── 포토북 빈 상태 PRO 미리보기 ──
  await u.page.getByTestId('plan-subtab-photobook').click({ timeout: 15000 }).catch(() => undefined);
  await u.page.waitForTimeout(1600);
  const preview = u.page.getByTestId('photobook-pro-preview');
  rec.record('포토북 빈 상태 · PRO 미리보기 카드', (await preview.count()) > 0, '');
  await shot(u.page, 'fixes_photobook_preview');
  const cta = u.page.getByTestId('photobook-pro-preview-cta');
  if (await cta.count()) {
    await cta.click({ timeout: 10000 }).catch(() => undefined);
    await u.page.waitForTimeout(1500);
    const modal = (await u.page.locator('body').innerText()).replace(/\s+/g, ' ');
    rec.record('PRO 미리보기 → 요금제 모달', /3,900원|MOAPLAN PRO/.test(modal) && (await u.page.getByRole('dialog').count()) > 0, '');
    await shot(u.page, 'fixes_pro_modal');
  }
} catch (error) {
  console.error('예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('v16 보완 검증 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  writeAccountLedger('v16-fixes', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
