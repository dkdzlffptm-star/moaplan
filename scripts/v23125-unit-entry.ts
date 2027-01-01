/**
 * v23.126 단위 검증 — v23.124 3자 외부 평가(평균 8.3 · Gemini 8.6 / GPT 8.3 / Haiku 8.1) 후보 5건을 무료·웹 범위에서 보완.
 *   ① 마이 백업·복원 카드 첫 줄에 3단계 순서 상시 노출 — '게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원'(me-backup-guest-line)
 *   ② 게스트 둘째 일정 백업 권유 토스트 실화면 캡처를 라이브 세트·1x EXTRA 에 포함(07-second-plan-nudge)
 *   ③ 복원 완료 배너 경량화(한 문장 요약 · 버튼 한 줄 · p-3) + 게스트 시트 문장 밀도 완화(12px · px-2.5 py-1.5)
 *   ④ 외부 지도 길찾기 링크 출발지·도착지 미리 채우기 — googleRouteUrl 장소명·주소 텍스트(주소 없으면 좌표) · directionUrlForApp google 이름만 있는 출발지 허용
 *   ⑤ 페이월 유료 칸 문구 다이어트 — 항목 이름(PDF·CSV·오프라인팩)은 아래 격자 한 곳에만 · 유료 칸은 장면 한 줄
 *   ⑥ 라이브·1x 등록(v23125-live 경로 · EXTRA 07-second-plan-nudge) · 검사 3종 등록
 *   ⑦ 버전·서비스워커 일치(0.8.126 / v23.126)
 *   ⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23125:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { directionUrlForApp, directionsUrl, googleRouteUrl } from '../src/lib/mapLinks';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string) {
  try {
    const detail = fn();
    results.push({ name, ok: true, detail });
    console.log(`PASS · ${name} — ${detail}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    results.push({ name, ok: false, detail });
    console.log(`FAIL · ${name} — ${detail}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* v23.193 ② — 카드 첫 줄은 1→2→3 문장을 다시 쓰지 않고 아래 번호 버튼을 가리킨다. */
const GUEST_LINE_KO = '게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요';
const GUEST_LINE_EN = 'Guest plans — move to Kakao or a new account in the steps below';

/* ① */
check("① 마이 백업·복원 카드 첫 줄 상시 노출 — me-backup-guest-line '게스트 일정: 백업 파일 저장 → 로그인 → 여기서 복원' · 12px semibold brand-700 · 제목 바로 아래 · 조건부 두 안내가 보일 때만 접힘", () => {
  const me = code('src/components/SettingsScreen.tsx');
  const at = me.indexOf('data-testid="me-backup-guest-line"');
  ok(at > 0, 'me-backup-guest-line 이 없다');
  const block = me.slice(at - 700, at + 500);
  ok(block.includes('{backupGuestLine && ('), 'backupGuestLine 조건이 없다');
  ok(me.includes(`'${GUEST_LINE_KO}'`), '한국어 문구(3단계)가 없다');
  ok(me.includes(`'${GUEST_LINE_EN}'`), '영문 문구가 없다');
  ok(/text-\[12px\] font-semibold leading-snug text-brand-700/.test(block), '스타일(12px semibold brand-700)이 다르다');
  const cardAt = me.indexOf('data-testid="me-backup-card"');
  const h2At = me.indexOf("{tr('백업·복원', 'Backup & restore')}", cardAt);
  const descAt = me.indexOf('백업 파일(JSON)은 카카오·새 계정 이동용이에요', cardAt);
  ok(cardAt > 0 && h2At > 0 && h2At < at && at < descAt, '카드 제목과 설명 사이(첫 줄)에 있지 않다');
  ok(
    /const restoreGuideVisible = !user\.is_guest && !restoreNotice && \(\(loginRestoreHint && !lastBackupAt\) \|\| \(guestTransition && Boolean\(lastBackupAt\)\)\);\s*\n\s*const backupGuestLine = !restoreGuideVisible;/.test(me),
    '조건부 두 안내와 배타인 backupGuestLine 식이 다르다',
  );
  ok(/\{!user\.is_guest && loginRestoreHint && !lastBackupAt && !restoreNotice && \(/.test(me), '기존 조건부 한 줄(me-guest-restore-hint) 계약이 깨졌다');
  ok(/\{!user\.is_guest && guestTransition && Boolean\(lastBackupAt\) && !restoreNotice && \(/.test(me), '기존 3단계 체크리스트 조건이 깨졌다');
  ok(!/자동으로 옮|자동 이관/.test(block), '자동 이관을 약속하는 문구가 생겼다');
  const live = read('scripts/v23125-live-shots.mjs');
  ok(live.includes('data-testid="me-backup-guest-line"'), 'v23125 라이브 검사가 me-backup-guest-line 실측을 하지 않는다');
  ok(live.includes('⑧-0c 라이브 06a-me-top 마이 백업·복원 카드 첫 줄'), '⑧-0c 라이브 검사 제목이 없다');
  return `'${GUEST_LINE_KO}' 12px semibold brand-700 · 제목↔설명 사이 · 조건부 두 안내와 배타 · 라이브 실측`;
});

/* ② */
check('② 둘째 일정 백업 권유 토스트 실화면 캡처 — v23125-live-shots 07-second-plan-nudge(둘째 일정에서만 · 문구 · 4600ms) · _mk-v23125-1x EXTRA · 새 게스트 204 정리', () => {
  const live = read('scripts/v23125-live-shots.mjs');
  ok(live.includes("shot(np, '07-second-plan-nudge')"), '라이브 캡처 07-second-plan-nudge 가 없다');
  ok(live.includes('일정이 쌓였어요 — 백업 파일 저장 → 로그인 → 복원으로 계정에 옮겨 두세요'), '라이브 검사가 토스트 문구를 확인하지 않는다');
  ok(live.includes('moaplan.secondPlanNudge.v1') && live.includes("secondNudge.second === 'done'"), 'secondPlanNudge 기록을 확인하지 않는다');
  ok(live.includes('⑪ 둘째 일정 토스트 게스트 정리 delete_my_account'), '둘째 일정용 새 게스트 정리(204)가 없다');
  ok(live.includes('let extraToken = null;') && live.includes('extraToken && ENV.url && ENV.anon'), 'extraToken 정리가 없다');
  const mk = read('scripts/_mk-v23125-1x.mjs');
  ok(mk.includes("'07-second-plan-nudge'"), '1x EXTRA 에 07-second-plan-nudge 가 없다');
  ok(mk.includes('v23125-live/raw') && mk.includes('v23125-live-1x'), '1x 경로가 v23125-live 가 아니다');
  return '07-second-plan-nudge 캡처 · 문구·기록 검사 · 새 게스트 204 · 1x EXTRA 포함';
});

/* ③ */
check('③ 복원 완료 배너 경량화 — 요약 한 문장 · 버튼 한 줄(flex gap-1.5) · p-2.5 · mt 축소 · 제목 12px (요소·문구·게스트 시트 13px 계약 유지)', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(me.includes('`${restoreNotice.summary} — 새 일정으로 불러왔어요.`'), '요약 한 문장이 아니다');
  ok(!me.includes('기기를 바꾸거나 브라우저 데이터를 지워도 계정에서 다시 열 수 있어요'), '옛 두 문장 요약이 남았다');
  ok(/className="rounded-2xl border border-\[#BFE3D2\] bg-\[#F2F8F4\] px-2\.5 py-2"/.test(me), '배너 여백(px-2.5 py-2 · v23.132 ②)이 아니다');
  const homeAt = me.indexOf('data-testid="restore-complete-home"');
  const dismissAt = me.indexOf('data-testid="restore-complete-dismiss"');
  const rowAt = me.lastIndexOf('mt-0.5 flex flex-wrap items-center gap-1.5', homeAt);
  ok(rowAt > 0 && rowAt < homeAt && homeAt < dismissAt, '버튼 두 개가 한 줄(flex)로 묶이지 않았다');
  for (const id of ['restore-complete-count', 'restore-complete-titles', 'restore-complete-check', 'restore-complete-home', 'restore-complete-dismiss']) {
    ok(me.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  }
  ok(me.includes("tr('홈에 새 일정이 보이면 완료예요 — 안 보이면 홈 새로 고침', 'A new plan on Home means it worked — if not, refresh Home')"), '확인 안내 문구가 바뀌었다');
  ok(me.includes("tr('백업 복원 완료 — 이제 계정에 저장돼요', 'Backup restored — now saved in your account')"), '배너 제목 문구가 바뀌었다');
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(g.includes("'복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료'"), '완료 조건 문구가 바뀌었다(v23.126 ①)');
  ok(/text-\[13px\] leading-snug text-ink-soft" data-testid="guest-sheet-steps-note"/.test(g) && /data-testid="guest-sheet-steps"[\s\S]{0,200}role="status"/.test(g), '게스트 시트 13px·단계 칩 계약이 깨졌다(기존 회귀 보호)');
  const live = read('scripts/v23125-live-shots.mjs');
  ok(live.includes('(restoreDoneLive.notice?.h ?? 999) <= 170') && live.includes('Math.abs((restoreDoneLive.home?.t ?? 0) - (restoreDoneLive.dismiss?.t ?? 999)) <= 1'), '라이브가 배너 높이·버튼 한 줄을 확인하지 않는다');
  return '요약 한 문장 · 버튼 한 줄 · px-2.5 py-2 · 제목 12px · 게스트 시트 13px 계약 유지';
});

/* ④ */
check('④ 외부 지도 길찾기 링크 출발지·도착지 미리 채우기 — googleRouteUrl 은 주소가 있으면 장소명 텍스트로(없으면 좌표), 경유지는 좌표 · 방향 링크 계약(카카오 link/by · 구글 이름 destination) 불변', () => {
  const named = googleRouteUrl([
    { title: '오사카성', address: '오사카부 오사카시 주오구', lat: 34.6873, lng: 135.5259 },
    { title: '도톤보리', address: '오사카부 오사카시 주오구 도톤보리', lat: 34.6687, lng: 135.5013 },
    { title: '구로몬 시장', address: '오사카부 오사카시 주오구', lat: 34.6654, lng: 135.5063 },
  ]);
  ok(Boolean(named), '주소가 있는데 링크가 없다');
  const u = new URL(named as string);
  ok(u.hostname === 'www.google.com' && u.pathname === '/maps/dir/', '구글맵 길찾기 주소가 아니다');
  ok(u.searchParams.get('api') === '1', 'api=1 이 없다');
  ok(u.searchParams.get('origin') === '오사카성 오사카부 오사카시 주오구', `출발지가 장소명 텍스트가 아니다: ${u.searchParams.get('origin')}`);
  ok(u.searchParams.get('destination') === '구로몬 시장 오사카부 오사카시 주오구', `도착지가 장소명 텍스트가 아니다: ${u.searchParams.get('destination')}`);
  ok(u.searchParams.get('waypoints') === '34.6687,135.5013', '경유지가 좌표가 아니다');
  ok(!/key=/.test(named as string), 'API 키가 들어갔다(유료 범위)');

  const plain = googleRouteUrl([
    { title: '1', lat: 34.4, lng: 135.2 },
    { title: '3', lat: 34.7, lng: 135.6 },
  ]);
  const p = new URL(plain as string);
  ok(p.searchParams.get('origin') === '34.4,135.2' && p.searchParams.get('destination') === '34.7,135.6', '이름이 없을 때 좌표 규칙이 깨졌다');

  const one = googleRouteUrl([{ title: 'A', lat: 37.5, lng: 127 }]);
  const o = new URL(one as string);
  ok(o.searchParams.get('destination') === '37.5,127' && o.searchParams.get('origin') === null, '한 곳일 때 규칙이 깨졌다');
  ok(googleRouteUrl([]) === null, '좌표가 없는데 링크를 만든다');

  const twelve = googleRouteUrl(Array.from({ length: 12 }, (_, i) => ({ title: `장소${i}`, lat: 30 + i, lng: 130 + i })));
  const wp = new URL(twelve as string).searchParams.get('waypoints')?.split('|') ?? [];
  ok(wp.length <= 9, `경유지가 ${wp.length}개(구글맵 상한 9)`);

  /* 구글 방향 링크: 이름만 있는 출발지도 origin 텍스트로 채운다 · 좌표 출발지는 그대로 */
  const titleOnly = directionUrlForApp('google', { title: '도톤보리', lat: 34.6687, lng: 135.5013 }, { from: { title: '호텔' } });
  ok(decodeURIComponent(titleOnly).includes('origin=호텔'), `이름만 있는 출발지가 안 실린다: ${titleOnly}`);
  ok(decodeURIComponent(titleOnly).includes('destination=도톤보리'), '도착지 이름이 없다');
  const withCoords = directionUrlForApp('google', { title: '도톤보리', lat: 34.6687, lng: 135.5013 }, { from: { title: '호텔', lat: 34.67, lng: 135.5 } });
  ok(withCoords.includes('origin=34.67%2C135.5'), '좌표 출발지 규칙이 깨졌다');
  const oneChar = directionUrlForApp('google', { title: '도톤보리', lat: 34.6687, lng: 135.5013 }, { from: { title: '집' } });
  ok(oneChar.includes('origin=집') === false, '1글자 출발지 이름을 지명으로 넘긴다(googleRouteUrl 규칙과 불일치)');
  /* 방향 링크 계약 불변 — 국내는 카카오 link/by(이름·좌표), 구글은 도착지 이름 */
  const kakao = directionsUrl({ title: '서울숲', lat: 37.5444, lng: 127.0374 }, { title: '성수 카페', lat: 37.5445, lng: 127.056 }, { km: 1.6 });
  ok(kakao.startsWith('https://map.kakao.com/link/by/'), '국내 구간 링크(카카오 link/by) 계약이 바뀌었다');
  const gdir = directionsUrl({ title: '서울숲', lat: 37.5444, lng: 127.0374 }, { title: '성수 카페', lat: 37.5445, lng: 127.056 }, { km: 1.6, app: 'google' });
  ok(gdir.includes('origin=37.5444') && new URL(gdir).searchParams.get('destination') === '성수 카페', '구글 방향 링크(좌표 출발지 · 이름 도착지) 계약이 바뀌었다');
  return '주소→장소명 텍스트(출발·도착) · 경유지 좌표 · 주소 없으면 좌표 · 이름만 있는 출발지 origin · 기존 링크 계약 불변';
});

/* ⑤ */
check("⑤ 페이월 유료 칸 문구 다이어트 — 항목 이름(PDF·CSV·오프라인팩)은 아래 격자 한 곳에만 · 유료 칸은 장면 한 줄 '파일로 저장해 일행과 나눠요' · 무료 칸·testid·행간 15px 불변", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(pro.includes("tr('총무 정산을 파일로 남겨요'"), '유료 칸 새 문구가 없다');
  ok(!pro.includes('총무 리포트 PDF·CSV·오프라인팩'), '옛 유료 칸 문구가 남았다');
  ok(pro.includes("tr('계속 무료', 'Always free')") && pro.includes("tr('라이브·공유·투표·준비물·지도·N빵 정산', 'Live status·sharing·voting·checklist·map·splitting')"), '무료 칸 문구가 바뀌었다');
  ok(pro.includes("tr('마지막 날 정산', 'Last-day settlement')"), '유료 칸 제목이 바뀌었다');
  for (const id of ['pro-pass-example', 'pro-pass-free-box', 'pro-pass-paid-box', 'pro-compare-glance']) ok(pro.includes(`data-testid="${id}"`), `${id} 가 사라졌다`);
  ok(/leading-\[15px\] text-ink-soft/.test(pro), '예시 본문 행간 15px 규칙이 바뀌었다');
  const unlocked = pro.slice(pro.indexOf('data-testid="pro-pass-unlocks"'));
  ok(unlocked.includes("tr('CSV·PDF', 'CSV·PDF')") && unlocked.includes("tr('저장·열람', 'Save·view')"), '항목 이름이 아래 격자 한 곳에 남아 있지 않다');
  return "'총무 정산을 파일로 남겨요' · 항목 이름은 아래 격자 한 곳 · 무료 칸·testid·행간 유지";
});

/* ⑥ */
check('⑥ v23.126 라이브·1x 등록 — v23125-live 경로 · _mk-v23125-1x EXTRA 07-second-plan-nudge · 검사 3종 등록', () => {
  const live = read('scripts/v23125-live-shots.mjs');
  ok(live.includes("'qa-results', 'v23125-live'") && live.includes("'qa-results', 'v23125-live-1x'"), '라이브 출력 경로가 v23125-live 가 아니다');
  ok(!live.includes("'qa-results', 'v23124-live'"), '옛 v23124-live 출력 경로가 남았다');
  ok(!live.includes('총무 리포트 PDF·CSV·오프라인팩'), '라이브 검사에 옛 페이월 문구가 남았다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v23125:unit', 'verify:v23125', 'v23125-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return 'live v23125-live 경로 · 1x EXTRA 07-second-plan-nudge · 검사 3종 등록';
});

/* ⑦ */
check('⑦ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.193' && BUILD_TAG === 'v23.193', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.193', pkg.version);
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑧ */
check('⑧ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/LoginScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/NewPlanSheet.tsx'),
    code('src/components/plan/RouteMap.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/map/PlaceFullMap.tsx'),
    code('src/components/plan/ReceiptScanSheet.tsx'),
    code('src/components/AiPlanModal.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/PhotobookTab.tsx'),
    code('src/components/plan/OfflinePackSheet.tsx'),
    code('src/components/plan/SettlementReportSheet.tsx'),
    code('src/lib/backupMemory.ts'),
    code('src/lib/liveHint.ts'),
    code('src/lib/guestNudge.ts'),
    code('src/lib/mapLinks.ts'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류|자동 이관 아님|자동으로 넘어오지 않습니다|자동으로 넘어오지 않아요/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/plan/RouteMap.tsx') + code('src/components/map/PlaceFullMap.tsx') + code('src/lib/mapLinks.ts')), '유료 지도 키 호출이 생겼다');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (full.endsWith('.tsx')) files.push(full);
    }
  };
  walk('src');
  let spins = 0;
  for (const file of files) {
    const src = read(file);
    const matches = src.match(/animate-spin/g) ?? [];
    spins += matches.length;
    const okCount = (src.match(/animate-spin motion-reduce:animate-none/g) ?? []).length;
    ok(matches.length === okCount, `${file} 에 motion-reduce:animate-none 이 빠졌다`);
  }
  ok(spins >= 25, `animate-spin 이 ${spins}개뿐이다`);
  return `무료 범위 불변 · animate-spin ${spins}곳 motion-reduce 동반`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.126 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
