/**
 * S1 · 국내 1박2일 커플/친구 (A·B 2계정)
 * 닉네임 중복 차단 → @아이디 초대 → 수락(이름 다시 안 적음) → 3택 지도 전환
 * → 지도에서 장소 추가 → 약속 라이브 실시간 반영
 */
import {
  launch,
  newContext,
  persona,
  makeRecorder,
  shot,
  createPlan,
  inviteByHandle,
  acceptInvite,
  shareLinkOf,
  completeProfile,
  signInGuest,
  mapTabsOf,
  mapProviderName,
  waitMapSettled,
  addPlaceByMap,
  waitText,
  tokenOf,
  publicEnv,
  apiGet,
  writeAccountLedger,
  dayButton,
  ROOT,
} from './qa-v99-lib.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const rec = makeRecorder('s1');
const RUN = String(Date.now()).slice(-5);
const A = { name: `민지${RUN}`, handle: `minji${RUN}` };
const B = { name: `준호${RUN}`, handle: `junho${RUN}` };
const TITLE = `국내 1박2일 QA ${RUN}`;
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
  /* ── A 가입 ─────────────────────────────────────────────── */
  const a = await persona(browser, rec, A);
  accounts.push({ role: 'A', ...A, id: idOf(a.token) });
  rec.record('A · 게스트 가입 + 닉네임·@아이디 설정', a.profile.saved === true, `@${A.handle} · ${a.profile.error || 'ok'}`);

  /* ── 닉네임 중복 허용·@아이디만 고유(v10) ───────────────── */
  const cCtx = await newContext(browser, rec);
  const cPage = await cCtx.newPage();
  await signInGuest(cPage);
  const dupProfile = await completeProfile(cPage, A.name, A.handle, { expectDuplicate: true });
  rec.record(
    '중복 검사 · 같은 닉네임은 허용(v10)',
    dupProfile.nameTaken === false,
    `닉네임 경고=${dupProfile.nameTaken}`,
  );
  rec.record('중복 검사 · 이미 쓰는 @아이디는 차단', dupProfile.handleTaken === true, `아이디 경고=${dupProfile.handleTaken}`);
  const saveDisabled = await cPage.getByTestId('profile-save').isDisabled().catch(() => null);
  rec.record('중복 검사 · @아이디가 겹치면 저장 버튼 잠김', saveDisabled === true, `disabled=${saveDisabled}`);
  await cCtx.close();

  /* ── B 가입 ─────────────────────────────────────────────── */
  const b = await persona(browser, rec, B);
  accounts.push({ role: 'B', ...B, id: idOf(b.token) });
  rec.record('B · 게스트 가입 + 닉네임·@아이디 설정', b.profile.saved === true, `@${B.handle}`);

  /* ── A: 국내 1박2일 일정 + 지도에서 첫 장소 ─────────────── */
  const planId = await createPlan(a.page, { title: TITLE, days: 2, destination: '서울·인천' });
  rec.record('A · 국내 1박2일 일정 생성', Boolean(planId), `planId=${planId}`);
  await shot(a.page, 's1_plan_created');

  const added = await addPlaceByMap(a.page, '경복궁', { day: 1 });
  const aBody = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('A · 빈 일정에서 지도로 첫 장소 추가', aBody.includes('경복궁'), added.picked ? '검색 결과 선택' : '지도 핀 + 이름 직접');
  await shot(a.page, 's1_place_added');

  /* ── 3택 지도 전환 ──────────────────────────────────────── */
  await dayButton(a.page, 1).click().catch(() => undefined);
  await a.page.waitForTimeout(1600);
  const tabs = await mapTabsOf(a.page);
  rec.record(
    '국내 Day · [기본 지도 | 구글맵 | 카카오맵] 3택 노출',
    tabs.basic === 1 && tabs.google === 1 && tabs.kakao === 1,
    `기본 ${tabs.basic} · 구글 ${tabs.google} · 카카오 ${tabs.kakao}`,
  );
  rec.record('국내 Day · 해외 자동 전환 배지 없음', (await a.page.getByTestId('map-auto-notice').count()) === 0, '');

  if (tabs.kakao) {
    await a.page.getByTestId('map-provider-kakao').click();
    await a.page.waitForTimeout(2800);
    const kakaoProv = await mapProviderName(a.page);
    const tiles = await a.page.evaluate(() => document.querySelectorAll('[data-map-provider="kakao"] img').length);
    rec.record('지도 탭 · 카카오맵 전환·타일 렌더', kakaoProv === 'kakao' && tiles > 0, `provider=${kakaoProv} · 타일 ${tiles}`);
    await shot(a.page, 's1_map_kakao');
  } else {
    rec.skip('지도 탭 · 카카오맵 전환', '카카오 탭 없음');
  }

  if (tabs.google) {
    await a.page.getByTestId('map-provider-google').click();
    const googleProv = await waitMapSettled(a.page);
    rec.record('지도 탭 · 구글맵 전환(실패 시 기본 지도 폴백)', googleProv === 'google', `provider=${googleProv}`);
    await shot(a.page, 's1_map_google');
  }
  await a.page.getByTestId('map-provider-basic').click().catch(() => undefined);
  await a.page.waitForTimeout(1800);
  rec.record('지도 탭 · 기본 지도 전환', (await mapProviderName(a.page)) === 'basic', `provider=${await mapProviderName(a.page)}`);

  /* ── A가 @아이디로 초대 → B 수락 ────────────────────────── */
  const inv = await inviteByHandle(a.page, B.handle);
  rec.record('A · @아이디로 초대 발송', inv.invited === true, inv.reason);

  const acc = await acceptInvite(b.page);
  rec.record('B · 홈 초대 카드에서 수락', acc.accepted === true, acc.card ?? acc.reason);
  const bSelf = (await b.page.getByTestId('live-self-chip').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec.record('B · 수락 직후 본인 닉네임으로 명단 자동 입장(이름 다시 안 적음)', bSelf.includes(B.name), bSelf);
  await shot(b.page, 's1_b_joined');

  await a.page.reload({ waitUntil: 'domcontentloaded' });
  await a.page.waitForTimeout(6000);
  const aText = (await a.page.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('A · 새로고침 후 참여자 2명 반영', aText.includes(B.name), aText.includes(B.name) ? '준호 표시' : aText.slice(0, 100));

  /* ── 실시간: B가 장소 추가 → A 화면 ─────────────────────── */
  const second = await addPlaceByMap(b.page, '남산타워', { day: 1 });
  const t0 = Date.now();
  let aSeesPlace = false;
  const dl = Date.now() + 42000;
  while (Date.now() < dl) {
    const text = (await a.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    if (text.includes('남산')) {
      aSeesPlace = true;
      break;
    }
    await a.page.waitForTimeout(700);
  }
  const placeSec = Math.round((Date.now() - t0) / 1000);
  rec.record('B · 지도로 장소 추가', second.added === true, second.name);
  rec.record('A · B가 추가한 장소가 새로고침 없이 반영', aSeesPlace, `${placeSec}초 후 표시${placeSec > 20 ? ' (Realtime 아닌 폴링 30초 창)' : ' (실시간)'}`);

  /* ── 실시간: 약속 라이브 상태 ───────────────────────────── */
  const bBefore = (await b.page.getByTestId('live-self-chip').innerText().catch(() => '')).replace(/\s+/g, ' ');
  await b.page.getByTestId('live-self-chip').click();
  await b.page.waitForTimeout(1200);
  const bAfter = (await b.page.getByTestId('live-self-chip').innerText().catch(() => '')).replace(/\s+/g, ' ');
  let aSeesStatus = false;
  const t1 = Date.now();
  const dl2 = Date.now() + 42000;
  while (Date.now() < dl2) {
    const text = (await a.page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ');
    if (text.includes(`${B.name}: 출발함`) || text.includes(`${B.name}: 도착완료`)) {
      aSeesStatus = true;
      break;
    }
    await a.page.waitForTimeout(700);
  }
  const statusSec = Math.round((Date.now() - t1) / 1000);
  rec.record('B · 내 상태 1탭 변경', bAfter !== bBefore, `${bBefore} → ${bAfter}`);
  rec.record('A · B의 상태 변경이 새로고침 없이 반영', aSeesStatus, `${statusSec}초 후 표시`);
  await shot(a.page, 's1_a_live_two');

  /* ── 공유 링크(비로그인 열람) ───────────────────────────── */
  const link = await shareLinkOf(a.page);
  rec.record('A · 공유 링크 생성(#/s/)', /#\/s\//.test(link), link);
  const guestCtx = await newContext(browser, rec);
  const guestPage = await guestCtx.newPage();
  await guestPage.goto(link, { waitUntil: 'domcontentloaded' });
  await waitText(guestPage, TITLE, 35000).catch(() => undefined);
  const guestBody = (await guestPage.locator('body').innerText()).replace(/\s+/g, ' ');
  rec.record('비로그인 · 공유 링크로 일정 열람', guestBody.includes(TITLE), guestBody.slice(0, 90));
  rec.record('비로그인 · 참여(닉네임) CTA 노출', (await guestPage.getByTestId('share-accept-cta').count()) > 0, '');
  await shot(guestPage, 's1_share_guest');
  await guestCtx.close();

  /* ── 서버 대조 ──────────────────────────────────────────── */
  const members = await apiGet(env.url, env.key, a.token, `plan_members?select=name,role&plan_id=eq.${planId}`);
  rec.record(
    '서버 · 참여자 2명(owner+member) 저장',
    Array.isArray(members) && members.length === 2 && members.some((m) => m.role === 'owner') && members.some((m) => m.role === 'member'),
    JSON.stringify(members),
  );
  const bToken = await tokenOf(b.page);
  accounts.push({ role: 'B(token)', id: idOf(bToken) });
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeFileSync(path.join(ROOT, 'qa-results/s1-plans.json'), JSON.stringify({ planId, title: TITLE, link }, null, 1));
} catch (error) {
  console.error('S1 예외:', error instanceof Error ? error.message.split('\n')[0] : error);
  rec.record('S1 실행 예외', false, String(error instanceof Error ? error.message.split('\n')[0] : error).slice(0, 200));
} finally {
  mkdirSync(path.join(ROOT, 'qa-results'), { recursive: true });
  writeAccountLedger('s1', accounts);
  rec.save();
  await browser.close().catch(() => undefined);
}
