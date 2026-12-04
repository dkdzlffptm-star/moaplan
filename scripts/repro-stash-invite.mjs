/**
 * 공동보관함 초대 결함 재현 (수정 전 라이브 상태 기록용).
 * A(게스트)가 보드를 만들고 '보드 초대' 링크를 복사 → B(다른 브라우저, 로그인 없음/게스트)가 링크를 연다.
 */
import { launch, newContext, makeRecorder, persona, shot } from './qa-v99-lib.mjs';

const BASE = 'https://dkdzlffptm-star.github.io/moaplan';

const readClipboard = async (page) =>
  page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return '';
    }
  });

const body = async (page) => (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400);

const main = async () => {
  const browser = await launch();
  const rec = makeRecorder('repro-stash-invite');
  const stamp = Date.now().toString().slice(-6);

  const A = await persona(browser, rec, { name: `재현A${stamp}`, handle: `ra${stamp}` });
  rec.record('A 게스트 로그인', Boolean(A.token), A.profile.error || '');

  await A.page.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await A.page.waitForTimeout(3500);
  await shot(A.page, 'repro_invite_01_a_stash');
  rec.record('A 공동보관함 화면', /공동 장소 보관함|Shared place stash/.test(await body(A.page)), await body(A.page));

  // 새 보드 만들기
  await A.page.getByRole('button', { name: /새 보드/ }).first().click({ timeout: 15000 });
  await A.page.getByLabel('보드 이름').fill(`재현보드${stamp}`);
  await A.page.getByLabel('멤버').fill(`재현B${stamp}`);
  await A.page.getByRole('button', { name: '만들기' }).click({ timeout: 15000 });
  await A.page.waitForTimeout(2800);
  await shot(A.page, 'repro_invite_02_a_board');
  rec.record('A 보드 생성', /재현보드/.test(await body(A.page)), await body(A.page));

  // 초대 링크 복사
  await A.ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await A.page.getByRole('button', { name: /보드 초대/ }).first().click({ timeout: 15000 });
  await A.page.waitForTimeout(1200);
  const link = (await readClipboard(A.page)).trim();
  await shot(A.page, 'repro_invite_03_a_copied');
  rec.record('A 초대 링크 복사', /board=|stash/.test(link), link);

  // B: 로그인 없는 브라우저에서 링크 열기
  const Bctx = await newContext(browser, rec);
  const B = await Bctx.newPage();
  const resp = await B.goto(link, { waitUntil: 'domcontentloaded' });
  await B.waitForTimeout(4000);
  await shot(B, 'repro_invite_04_b_open_link');
  const bBody = await body(B);
  rec.record('B 링크 응답 상태', resp ? resp.status() === 200 : false, `HTTP ${resp ? resp.status() : '?'} · ${bBody}`);

  // B가 둘러보기로 들어간 뒤 보이는지 확인
  await B.getByRole('button', { name: /로그인 없이 둘러보기|Try it without signing in/ }).first().click({ timeout: 15000 }).catch(() => undefined);
  await B.waitForTimeout(3500);
  const profileShown = await B.getByTestId('profile-name').count();
  if (profileShown) {
    await B.getByTestId('profile-name').fill(`재현B${stamp}`);
    await B.getByTestId('profile-handle').fill(`rb${stamp}`);
    await B.waitForTimeout(1500);
    await B.getByTestId('profile-save').click();
    await B.waitForTimeout(2500);
  }
  await shot(B, 'repro_invite_05_b_after_browse');
  rec.record('B 로그인 후 도착 화면', false, `url=${B.url()} · ${await body(B)}`);
  rec.record('B 화면에 초대 보드 노출', /재현보드/.test(await body(B)), await body(B));

  // B가 보관함에서 보이는 보드 확인
  await B.goto(`${BASE}/#/stash`, { waitUntil: 'domcontentloaded' });
  await B.waitForTimeout(3000);
  await shot(B, 'repro_invite_06_b_stash');
  rec.record('B 보관함에 A 보드 보임', /재현보드/.test(await body(B)), await body(B));

  const file = rec.save();
  console.log('saved', file);
  await browser.close();
};

main().catch((error) => {
  console.error('FATAL', error);
  process.exit(1);
});
