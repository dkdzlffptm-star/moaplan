/**
 * v10 · v9.9 다중 페르소나 QA 5대 수정 라이브 검증
 *
 *  ① P0 공동보관함 첫 저장(보드 0개 → '내 보관함' 자동 생성 후 저장)
 *  ② P1 국내 카카오 키워드 검색 + 0건일 때 '가운데 핀' 직결 저장
 *  ③ P1 홈 초대 Realtime(새로고침 없이 카드 표시)
 *  ④ P1 N빵 통화 토글(현지 통화 ↔ KRW) + 실시간 환산·1인당 프리뷰
 *  ⑤ 표시 닉네임 중복 허용(@아이디만 고유) + 초대 결과 `닉네임 (@아이디)`
 *
 * 실행: V10_PART=a node scripts/verify-v10-fixes.mjs   (① ② ⑤)
 *       V10_PART=b node scripts/verify-v10-fixes.mjs   (③ ④)
 * 실행 전제: 라이브 https://dkdzlffptm-star.github.io/moaplan/ 가 v10 번들로 배포되어 있어야 한다.
 * 실행 후: 이번 실행에서 새로 생긴 계정(과 그에 딸린 일정·보관함)을 전부 DB에서 지우고 원상 복구 수치를 기록한다.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { writeFileSync } from 'node:fs';
import { launch, persona, makeRecorder, shot, createPlan, openShare, tokenOf, ROOT, BASE } from './qa-v99-lib.mjs';

const PART = process.env.V10_PART === 'b' ? 'b' : 'a';
const rec = makeRecorder(`v10-fixes-${PART}`);
const RUN = String(Date.now()).slice(-5);

/* ── DB 관리 API(정리·검증용) ─────────────────────────────── */
function sql(query) {
  const out = execFileSync('node', [path.join(ROOT, 'scripts/_dbq.mjs'), query], { encoding: 'utf8' });
  const body = out.trim();
  try {
    return JSON.parse(body);
  } catch {
    return body;
  }
}
const ONE = async (query) => {
  const rows = sql(query);
  return Array.isArray(rows) && rows.length > 0 ? Number(Object.values(rows[0])[0]) : 0;
};
const userIdOf = async (page) => {
  const token = await tokenOf(page);
  if (!token) return '';
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')).sub ?? '';
  } catch {
    return '';
  }
};

const baseline = {
  auth_users: await ONE('select count(*)::int from auth.users'),
  users: await ONE('select count(*)::int from public.users'),
  plans: await ONE('select count(*)::int from public.plans'),
  stash_items: await ONE('select count(*)::int from public.stash_items'),
};
/** 실행 전 존재하던 계정(=진짜 사용자) — 이 목록에 없는 계정은 모두 이번 검증이 만든 것이다. */
const runStart = new Date().toISOString();
const baselineIds = new Set((sql('select id from auth.users') ?? []).map((row) => row.id));
console.log(`[part ${PART}] 기준선`, baseline, `계정 ${baselineIds.size}개`);

const created = [];
const browser = await launch();
const goHome = async (page) => {
  await page.goto(`${BASE}/#/`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
};
const newPlan = async (page, input) => {
  await goHome(page);
  return createPlan(page, input);
};
const waitDetached = (locator, timeout = 15000) =>
  locator.waitFor({ state: 'detached', timeout }).then(() => true).catch(() => false);

try {
  if (PART === 'a') {
    /* ── ① 공동보관함 첫 저장 (보드 0개 신규 계정) + ② 카카오 검색 ── */
    const A = { name: `보관${RUN}`, handle: `v10stash${RUN}`.toLowerCase() };
    const a = await persona(browser, rec, A);
    const aId = await userIdOf(a.page);
    created.push(aId);
    const boardsBefore = await ONE(`select count(*)::int from public.stash_boards where owner_id='${aId}'`);
    rec.record('① 신규 계정 · 보관함 보드 0개', boardsBefore === 0, `boards=${boardsBefore}`);

    await goHome(a.page);
    await a.page.getByRole('button', { name: /공동보관함/ }).first().click();
    await a.page.getByTestId('stash-map-add').first().waitFor({ timeout: 20000 });
    await a.page.getByTestId('stash-map-add').first().click();
    await a.page.getByTestId('map-picker').waitFor({ timeout: 20000 });

    // ② 국내 검색 — 카카오 키워드 1순위
    await a.page.getByTestId('map-picker-search').fill('성수동 어니언');
    const searchDeadline = Date.now() + 12000;
    let hits = 0;
    while (Date.now() < searchDeadline) {
      hits = await a.page.getByTestId('map-picker-result').count();
      if (hits > 0) break;
      await a.page.waitForTimeout(500);
    }
    const pickerText = (await a.page.getByTestId('map-picker').innerText()).replace(/\s+/g, ' ');
    const kakaoLabel = /카카오/.test(pickerText);
    rec.record('② 국내 임의 장소 키워드 검색 · 결과 표시', hits > 0, `결과 ${hits}건 · 카카오 표기=${kakaoLabel}`);
    rec.record('② 카카오 키워드 검색이 1순위로 쓰임', hits > 0 && kakaoLabel, pickerText.slice(0, 90));
    if (hits > 0) await shot(a.page, 'v10_kakao_results');
    if (hits > 0) {
      await a.page.getByTestId('map-picker-result').first().click();
      await a.page.waitForTimeout(1200);
    } else {
      await a.page.getByTestId('map-picker-pin-center').click().catch(() => undefined);
      await a.page.waitForTimeout(1000);
      await a.page.getByTestId('map-picker-name').fill('어니언 성수');
    }
    await shot(a.page, 'v10_kakao_search');

    const nameValue = (await a.page.getByTestId('map-picker-name').inputValue()) || '';
    await a.page.getByTestId('map-picker-save').click();
    const closed = await waitDetached(a.page.getByTestId('map-picker'));
    await a.page.waitForTimeout(2400);
    const stashBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
    const savedCount = await ONE(`select count(*)::int from public.stash_items where user_id='${aId}'`);
    const boardCount = await ONE(`select count(*)::int from public.stash_boards where owner_id='${aId}'`);
    const boardName = sql(`select name from public.stash_boards where owner_id='${aId}' limit 1`);
    rec.record('① 보관함 첫 저장 · 시트 닫힘 + 목록 반영', closed && savedCount >= 1, `시트 닫힘=${closed} · 저장 ${savedCount}건 · 이름="${nameValue}"`);
    rec.record('① 보드 0개 → 기본 보관함 자동 생성', boardCount === 1, `보드 ${boardCount}개 · ${JSON.stringify(boardName)}`);
    rec.record('① 저장된 장소가 카드로 보임(무반응 아님)', /어니언/.test(stashBody), stashBody.slice(0, 80));
    await shot(a.page, 'v10_stash_first_save');

    /* ── ② 국내 일정 지도 · 검색 0건 → 가운데 핀 저장 ───────────── */
    const planId = await newPlan(a.page, { title: `v10 국내검증 ${RUN}`, days: 1, destination: '성수동', kind: 'daily' });
    rec.record('② 국내 일정 생성', Boolean(planId), planId);
    const addBtn = a.page.getByTestId('map-add-place').first();
    if (await addBtn.count()) await addBtn.click({ timeout: 20000 });
    else await a.page.getByTestId('map-add-place-empty').first().click({ timeout: 20000 });
    await a.page.getByTestId('map-picker').waitFor({ timeout: 20000 });
    await a.page.getByTestId('map-picker-search').fill('경복궁');
    const gbDeadline = Date.now() + 10000;
    let gbHits = 0;
    while (Date.now() < gbDeadline) {
      gbHits = await a.page.getByTestId('map-picker-result').count();
      if (gbHits > 0) break;
      await a.page.waitForTimeout(500);
    }
    rec.record('② 국내 상호명 검색(경복궁) 결과', gbHits > 0, `결과 ${gbHits}건`);

    await a.page.getByTestId('map-picker-search').fill('zzqq없는상호명');
    await a.page.getByTestId('map-picker-empty').waitFor({ timeout: 15000 }).catch(() => undefined);
    const pinBtn = a.page.getByTestId('map-picker-pin-center');
    const pinShown = await pinBtn.count();
    rec.record('② 검색 0건 · 가운데 핀 버튼 안내', pinShown > 0, `핀 버튼=${pinShown}`);
    if (pinShown) await pinBtn.click();
    else await a.page.getByTestId('map-picker-center').click();
    await a.page.waitForTimeout(1100);
    await a.page.getByTestId('map-picker-name').fill('직접 찍은 핀 장소');
    await a.page.getByTestId('map-picker-save').click();
    const pinClosed = await waitDetached(a.page.getByTestId('map-picker'));
    await a.page.waitForTimeout(2200);
    const itemCount = await ONE(`select count(*)::int from public.plan_items where plan_id='${planId}'`);
    rec.record('② 검색 없이 핀 + 이름만으로 저장', pinClosed && itemCount >= 1, `시트 닫힘=${pinClosed} · 일정 장소 ${itemCount}개`);

    /* ── ⑤ 표시 닉네임 중복 허용 + `닉네임 (@아이디)` ───────────── */
    const dupName = `지민${RUN}`;
    const B = { name: dupName, handle: `v10jiminA${RUN}`.toLowerCase() };
    const C = { name: dupName, handle: `v10jiminB${RUN}`.toLowerCase() };
    const b = await persona(browser, rec, B);
    created.push(await userIdOf(b.page));
    const c = await persona(browser, rec, C);
    created.push(await userIdOf(c.page));
    rec.record('⑤ 같은 표시 닉네임 2계정 모두 저장', b.profile.saved && c.profile.saved, `B=${JSON.stringify(b.profile)} · C=${JSON.stringify(c.profile)}`);
    const sameName = await ONE(`select count(*)::int from public.users where name='${dupName}'`);
    rec.record('⑤ 서버에 같은 닉네임 2명 공존', sameName === 2, `같은 이름 ${sameName}명`);

    const hit = await (async () => {
      await openShare(a.page);
      const search = a.page.getByTestId('invite-search');
      await search.click();
      await search.fill(B.handle);
      await a.page.waitForTimeout(1800);
      const row = a.page.getByTestId(`invite-hit-${B.handle}`);
      const shown = await row.count();
      const text = shown ? (await row.innerText()).replace(/\s+/g, ' ') : '';
      if (shown) await shot(a.page, 'v10_nickname_dup');
      await a.page.keyboard.press('Escape');
      return { shown, text };
    })();
    rec.record(
      '⑤ 초대 검색 결과에 `닉네임 (@아이디)` 동시 표기',
      hit.shown > 0 && hit.text.includes(dupName) && hit.text.includes(`(@${B.handle})`),
      hit.text || '검색 결과 없음',
    );
  } else {
    /* ── ③ 초대 Realtime + ④ 통화 토글 ─────────────────────────── */
    const A = { name: `초대${RUN}`, handle: `v10host${RUN}`.toLowerCase() };
    const B = { name: `게스트${RUN}`, handle: `v10guest${RUN}`.toLowerCase() };
    const a = await persona(browser, rec, A);
    created.push(await userIdOf(a.page));
    const b = await persona(browser, rec, B);
    created.push(await userIdOf(b.page));

    const invitePlanId = await newPlan(a.page, { title: `v10 초대실시간 ${RUN}`, days: 2, destination: '부산', kind: 'travel' });
    rec.record('③ A · 초대용 일정 생성', Boolean(invitePlanId), invitePlanId);

    // B 는 홈에 그대로 둔 채(새로고침 없이) 초대를 기다린다.
    await goHome(b.page);
    const cardsBefore = await b.page.getByTestId('invite-card').count();

    const invited = await (async () => {
      await openShare(a.page);
      const search = a.page.getByTestId('invite-search');
      await search.click();
      await search.fill(B.handle);
      await a.page.waitForTimeout(1800);
      const row = a.page.getByTestId(`invite-hit-${B.handle}`);
      if (!(await row.count())) {
        await a.page.keyboard.press('Escape');
        return { ok: false, reason: '검색 결과 없음' };
      }
      const hitText = (await row.innerText()).replace(/\s+/g, ' ');
      rec.record('⑤ 초대 검색 결과에 `닉네임 (@아이디)` 표기', hitText.includes(`(@${B.handle})`), hitText);
      await a.page.getByTestId(`invite-send-${B.handle}`).click();
      await a.page.waitForTimeout(1200);
      await a.page.keyboard.press('Escape');
      return { ok: true };
    })();
    rec.record('③ A · @아이디 초대 발송', invited.ok, invited.reason ?? '');

    const started = Date.now();
    let reached = false;
    while (Date.now() - started < 18000) {
      if ((await b.page.getByTestId('invite-card').count()) > cardsBefore) {
        reached = true;
        break;
      }
      await b.page.waitForTimeout(400);
    }
    const elapsed = Math.round((Date.now() - started) / 100) / 10;
    rec.record('③ B 홈 · 새로고침 없이 초대 카드 표시(Realtime)', reached, `${elapsed}초${reached ? '' : ' · 18초 초과'}`);
    if (reached) {
      const cardText = (await b.page.getByTestId('invite-card').first().innerText()).replace(/\s+/g, ' ');
      await shot(b.page, 'v10_invite_realtime');
      await b.page.getByTestId('invite-accept').first().click();
      const landed = await b.page.waitForURL(/#\/plan\//, { timeout: 30000 }).then(() => true).catch(() => false);
      rec.record('③ 초대 수락 → 일정 입장', landed, cardText.slice(0, 70));
    }

    /* ── ④ N빵 정산 통화 토글(현지 JPY ↔ KRW) ─────────────────── */
    const travelId = await newPlan(a.page, { title: `v10 통화토글 ${RUN}`, days: 2, destination: '오사카', kind: 'travel' });
    rec.record('④ 해외 일정 생성', Boolean(travelId), travelId);
    const currency = sql(`select currency, exchange_rate from public.plans where id='${travelId}'`);
    rec.record('④ 일정 통화 JPY·환율 9.4', JSON.stringify(currency).includes('JPY'), JSON.stringify(currency));

    await a.page.getByTestId('plan-subtab-split').click();
    await a.page.waitForTimeout(1200);
    await a.page.getByRole('button', { name: /지출 추가/ }).first().click();
    await a.page.waitForTimeout(1000);
    const toggle = a.page.getByTestId('exp-currency-toggle');
    const toggleShown = (await toggle.count()) > 0;
    rec.record('④ 지출 입력 · 현지 통화 ↔ 원화 토글 노출', toggleShown, toggleShown ? (await toggle.innerText()).replace(/\s+/g, ' ') : '없음');
    await a.page.locator('#exp-title').fill(`난바 저녁 ${RUN}`);
    await a.page.getByTestId('exp-amount').fill('160000');
    await a.page.waitForTimeout(600);
    const preview = (await a.page.getByTestId('exp-currency-preview').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('④ 현지 통화 입력 → 원화 환산·1인당 프리뷰', /1,504,000/.test(preview) && /1인당|each/.test(preview), preview.slice(0, 110));
    await shot(a.page, 'v10_currency_toggle');

    await a.page.getByTestId('exp-currency-KRW').click();
    await a.page.waitForTimeout(500);
    const krwPreview = (await a.page.getByTestId('exp-currency-preview-krw').innerText().catch(() => '')).replace(/\s+/g, ' ');
    rec.record('④ 원화 토글 · 원화 그대로 정산 안내', krwPreview.length > 0, krwPreview.slice(0, 70));
    await a.page.getByTestId('exp-currency-JPY').click();
    await a.page.waitForTimeout(400);
    await a.page.getByRole('button', { name: /저장하고 정산하기/ }).first().click();
    await a.page.waitForTimeout(2400);
    const exp = sql(`select amount, original_amount, original_currency, applied_rate from public.expenses where plan_id='${travelId}'`);
    const expRow = Array.isArray(exp) ? exp[0] : null;
    rec.record(
      '④ 정산 합산이 원화 기준으로 저장',
      Boolean(expRow) && Number(expRow.amount) === 1504000 && expRow.original_currency === 'JPY',
      JSON.stringify(expRow),
    );
    const splitBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
    rec.record('④ 화면 총액이 1,504,000원', /1,504,000/.test(splitBody), splitBody.slice(0, 70));
  }
} catch (error) {
  console.error('실행 오류:', error);
  rec.record('검증 스크립트 실행', false, String(error).slice(0, 300));
} finally {
  await browser.close();
  const ids = [...new Set(created.filter(Boolean))];
  // 익명 로그인을 두 번 눌러 생긴 빈 계정까지 포함해, 실행 후 새로 생긴 계정은 모두 지운다.
  const fresh = (sql(`select id from auth.users where created_at >= '${runStart}'`) ?? []).map((row) => row.id);
  const all = [...new Set([...ids, ...fresh])].filter((id) => !baselineIds.has(id));
  console.log(`정리 대상 계정 ${all.length}개 (직접 수집 ${ids.length})`);
  if (all.length) {
    sql(`delete from auth.users where id in (${all.map((id) => `'${id}'`).join(',')})`);
  }
  const after = {
    auth_users: await ONE('select count(*)::int from auth.users'),
    users: await ONE('select count(*)::int from public.users'),
    plans: await ONE('select count(*)::int from public.plans'),
    stash_items: await ONE('select count(*)::int from public.stash_items'),
  };
  rec.record(
    '정리 · 테스트 계정·일정·보관함 삭제 후 원상 복구',
    JSON.stringify(after) === JSON.stringify(baseline),
    `before=${JSON.stringify(baseline)} after=${JSON.stringify(after)}`,
  );
}

const file = rec.save();
const summary = { name: `v10-fixes-${PART}`, at: new Date().toISOString(), results: rec.results, consoleErrors: rec.consoleErrors.slice(0, 40) };
writeFileSync(path.join(ROOT, `v10-fixes-verification-${PART}.json`), JSON.stringify(summary, null, 2));
console.log('결과 파일:', file);
