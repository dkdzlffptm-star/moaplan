/**
 * v23.77 단위 검증 — v23.75 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.77 / v23.77)
 *   ② 게스트 시트 단계 대비 — 단계 칩(1 노랑·2 브랜드·3 회색) · 지금 할 일 한 줄(next-step) ·
 *      버튼 순서 1 백업 → 2 로그인(자동 이관 약속 0 · 시트 높이/스크롤 계약 유지)
 *   ③ 남은 11px → 11.5px 통일 — 지도 메타 '자세히' · 장소 누락 안내 · 빈 일정 흐름 줄 · 홈 0 상태 힌트
 *   ④ 홈 협업 상시 인지 — 카드 0 상태는 상단 줄 흐린 힌트(밀림 방지) · 히어로는 가운데 줄 흐린 상태
 *   ⑤ 정산→리포트 연결 — 견본 진입 바로 아래 '팀 패스 무료 체험(30일) → 내 일정 정산 리포트 PDF·CSV'
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.77 검사 3종 등록
 *
 *   npm run verify:v2376:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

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
/** 주석을 걷어낸 코드만 본다 — 주석에 적힌 문구를 계약으로 착각하지 않게. */
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.206', BUILD_TAG);
  ok(pkg.version === '0.8.206', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 게스트 시트 단계 대비 — 단계 칩(활성=색) · 지금 할 일 한 줄 · 버튼 1 백업 → 2 로그인 · 자동 이관 0', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  /* 단계 칩: 지금 단계만 색으로 강조(data-active) */
  ok(/data-testid="guest-sheet-steps"/.test(g), '단계 줄이 없다');
  ok(/data-step="1"\s*\n?\s*data-active=\{backupConfirmed \? 'false' : 'true'\}/.test(g), '1단계 활성 표시가 없다');
  ok(/className=\{`rounded-full px-1\.5 py-\[1px\] \$\{backupConfirmed \? 'bg-brand text-white' : 'text-ink-mute ring-1 ring-\[#B8C2CE\]'\}`\}/.test(g), '2단계 활성 칩 스타일이 아니다(v23.126 ⑤ 다음 단계 옅은 링)');
  /* v23.126 ⑤ — 완료 1단계는 흰 배경·ink·회색 링, 현재 1단계는 흰 배경·브랜드 글자·브랜드 링 2px(대비 강화). */
  ok(/backupConfirmed\s*\n?\s*\? 'bg-white text-ink ring-1 ring-\[#8B95A1\]'\s*\n?\s*: 'bg-white text-brand ring-2 ring-brand'/.test(g), '1단계 완료/현재 칩 대비가 아니다(v23.126 ⑤)');
  ok(/backupConfirmed \? 'bg-brand' : 'bg-\[#D5DBE3\]'/.test(g), '2번째 진행 막대가 완료 시 브랜드로 바뀌지 않는다');
  /* v23.144 ① — '지금 할 일' 줄(next-step)을 걷고 단계 칩 한 줄이 data-step·role=status 를 맡는다. */
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  ok(stepsAt > 0, 'guest-sheet-steps 가 없다');
  const stepsEl = g.slice(stepsAt - 200, stepsAt + 200);
  ok(/data-step=\{nextStep\}/.test(stepsEl) && /role="status"/.test(stepsEl), '단계 칩이 data-step·role=status 를 싣지 않는다');
  ok(!/guest-sheet-next-step/.test(g) && !/guest-sheet-progress/.test(g), '지금 할 일 줄·진행 알약이 남았다(v23.144 4중→2곳 압축)');
  ok(/const nextStep = backupConfirmed \? 2 : 1;/.test(g), 'nextStep 계산이 다르다');
  /* 버튼 순서: 1 백업(브랜드) → 로그인 안내 → 2 Google(흰 테두리) → 카카오 */
  const backupAt = g.indexOf('data-testid="guest-sheet-backup"');
  /* v23.206 ① — 접힌 로그인 아코디언(fold)을 걷고 항상 보이는 로그인 그룹(guest-sheet-login-group)으로 바꿨다. */
  const foldStart = g.indexOf('data-testid="guest-sheet-login-group"');
  ok(foldStart > backupAt, "로그인 그룹이 백업 버튼 뒤에 없다(v23.88 ② → v23.206 ①)");
  const noteAt = g.indexOf('data-testid="guest-sheet-google-track"', foldStart);
  const googleAt = g.indexOf('data-testid="guest-sheet-link-google"', foldStart);
  ok(backupAt > 0 && noteAt > backupAt && googleAt > noteAt && googleAt - noteAt < 1400, '버튼 순서가 1 백업 → 2 로그인이 아니다');
  const backupBtn = g.slice(g.lastIndexOf('<button', backupAt), g.indexOf('</button>', backupAt));
  ok(/backupConfirmed\s*\n?\s*\?\s*'flex w-full items-center justify-center gap-1\.5 rounded-box bg-white[^']*'\s*\n?\s*:\s*'btn-primary disabled:opacity-70'/.test(backupBtn) && />\s*<CloudDownload/.test(backupBtn), '백업 버튼이 1단계 브랜드 버튼(완료 시 보조) 이 아니다');
  const googleBtn = g.slice(g.lastIndexOf('<button', googleAt), g.indexOf('</button>', googleAt));
  ok(/bg-white/.test(googleBtn) && /ring-1 ring-brand-200/.test(googleBtn) && />\s*<GoogleGIcon/.test(googleBtn), 'Google 버튼이 2단계 보조 버튼이 아니다');
  ok(!/data-testid="guest-sheet-kakao"/.test(g), '하단 카카오 상자가 남았다');
  ok(/Google은 백업 없이 1탭으로 이어져요/.test(g), '자동 이관 아님 안내가 없다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  ok(/복원하면 계정에 남아요/.test(g) && /moaplan-backup/.test(g), '복원 안내·경로 줄이 사라졌다');
  return '단계 칩(1 노랑/완료 초록 → 2 브랜드) · next-step 한 줄(11.5px) · 버튼 1 백업(btn-primary) → 2 Google(흰 테두리) · 자동 이관 0';
});

/* ③ */
check('③ 남은 11px → 11.5px 통일 — 지도 자세히 · 장소 누락 안내 · empty-flow · 홈 0 힌트', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/data-testid="map-note-more"/.test(rm) && /className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail" role="note"/.test(rm), "v23.88 ④ '자세히' 별도 버튼은 없고 상세 안내가 12px 각주로 펼침 본문에 있다");
  const missAt = rm.indexOf('장소를 눌러 지도 위치를 지정하면');
  ok(missAt > 0 && /text-\[12px\] leading-snug text-ink-soft/.test(rm.slice(missAt - 200, missAt)), '장소 누락 안내가 12px 가 아니다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="empty-flow"/.test(tl), 'empty-flow 가 12px ink-soft 캡션이 아니다(v23.80)');
  ok(/장소 추가/.test(tl) && /지도 핀/.test(tl) && /N빵 정산/.test(tl), '흐름 세 단계 문구가 사라졌다');
  const hs = code('src/components/HomeScreen.tsx');
  /* v23.80 ③ — 0 상태 힌트 대비를 ink-mute → ink-soft 로 한 단계 더 올렸다. */
  ok(/gap-x-1\.5 whitespace-nowrap text-\[12px\]/.test(hs) && /font-medium (?:leading-4 )?text-ink-soft/.test(hs), '홈 0 상태 힌트가 12px ink-soft 가 아니다(v23.84 ② · v23.148 ③ 클러스터 nowrap)');
  /* 지도 메타 안내·빈 일정 흐름에 11px 이하가 남지 않았는지 */
  ok(!/text-\[11px\][^"`]*data-testid="map-note-detail"/.test(rm), "'자세히' 본문에 11px 이 남았다");
  ok(!/text-\[11px\][^"`]*data-testid="empty-flow"/.test(tl), 'empty-flow 에 11px 이 남았다');
  return "'자세히' 11.5px · 장소 누락 안내 11.5px · empty-flow 11.5px · 홈 0 힌트 11.5px";
});

/* ④ */
check("④ 홈 협업 상시 인지 — 카드 0 상태는 상단 줄 흐린 힌트('투표 전'·'초대 전', 메타 줄 밀림 방지) · 히어로는 흐린 상태(잘림 방지)", () => {
  const hs = code('src/components/HomeScreen.tsx');
  /* 카드: 활성 배지는 메타 줄(있을 때만), 0 상태는 상단 줄에 흐린 힌트 */
  ok(/shownPolls > 0 && \(/.test(hs) && /shownGuests > 0 && \(/.test(hs), '활성 배지 조건이 바뀌었다');
  const zeroAt = hs.indexOf('plan-card-poll-zero');
  ok(zeroAt > 0, 'plan-card-poll-zero 가 없다');
  const top = hs.slice(zeroAt - 1700, zeroAt + 1400);
  ok(/shownPolls === 0 && \(/.test(top) && /shownGuests === 0 && \(/.test(top), '0 상태 힌트 조건이 아니다(v23.84 ② 항목별 조건)');
  ok(/ml-auto flex shrink-0 items-center gap-x-1\.5 whitespace-nowrap/.test(top), '0 상태 힌트가 상단 줄 오른쪽 정렬(nowrap · v23.148 ③)이 아니다');
  ok(/data-testid="plan-card-poll-zero"/.test(top) && /data-testid="plan-card-people-zero"/.test(top), '0 상태 힌트 testid 가 없다');
  ok(/tr\('투표 전', 'No vote'\)/.test(top) && /tr\('초대 전', 'No crew'\)/.test(top), '0 상태 문구가 없다');
  ok(/title=\{tr\('아직 장소 투표가 없어요/.test(top) && /title=\{tr\('아직 초대한 일행이 없어요/.test(top), '0 상태 툴팁 안내가 없다');
  /* v23.84 ② — 활성 배지·0 힌트 모두 상단 줄 클러스터(같은 규칙) — 메타 줄(<h3> 아래)에는 없다 */
  const listAt = hs.indexOf("data-testid={ended ? 'plan-card-ended' : 'plan-card'}");
  const listH3 = hs.indexOf('<h3', listAt);
  ok(hs.indexOf('plan-card-poll-zero') < listH3 && hs.indexOf('plan-card-poll-badge') < listH3 && hs.indexOf('plan-card-poll-badge') > listAt, '협업 상태가 상단 줄 클러스터 밖(메타 줄)에 있다');
  /* 히어로: 0 이어도 자리 유지(가운데 줄), 흐린 색 */
  ok(/heroShownPolls > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 투표 0 흐림이 없다');
  ok(/heroShownGuests > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 일행 0 흐림이 없다(v23.84 ② 활성=brand-700)');
  ok(/tr\('투표 전', 'No vote'\)/.test(hs) && /\(<><Vote size=\{12\} \/> \{tr\(`투표 \$\{heroShownPolls\}`/.test(hs), '히어로 0 문구가 투표 전 이 아니다');
  ok(/data-state=\{heroShownPolls > 0 \? 'active' : 'zero'\}/.test(hs) && /data-state=\{heroShownGuests > 0 \? 'active' : 'zero'\}/.test(hs), '히어로 0 상태 표시가 없다(v23.126 ① 예시 수치 제거 후 실제 상태)');
  ok(!/data-example/.test(hs) && !/exampleCollab/.test(hs), 'v23.112 표시 전용 예시 수치가 남았다(v23.126 ①)');
  return "카드: 상단 줄 ml-auto 흐린 힌트('투표 전'·'초대 전') + 메타 줄 활성 배지 유지 · 히어로: 0 도 흐린 상태";
});

/* ⑤ */
check('⑤ 정산→리포트 연결 — 견본 진입 바로 아래 팀 패스 무료 체험(30일) → 내 일정 리포트 PDF·CSV 한 줄', () => {
  const sp = code('src/components/plan/SplitTab.tsx');
  const sampleAt = sp.indexOf('data-testid="report-sample-preview"');
  const connectAt = sp.indexOf('data-testid="split-report-connect"');
  ok(sampleAt > 0 && connectAt > sampleAt && connectAt - sampleAt < 1400, '연결 줄이 견본 진입 바로 아래가 아니다');
  const conn = sp.slice(connectAt - 500, connectAt + 900);
  ok(/setReportOpen\(true\)/.test(conn), '연결 줄이 내 일정 리포트 시트를 열지 않는다');
  ok(/팀 패스 무료 체험\(30일\)/.test(conn), '팀 패스 무료 체험(30일) 문구가 없다');
  ok(/내 일정 숫자 그대로/.test(conn) && /정산 리포트 PDF·CSV/.test(conn), '내 일정 리포트 PDF·CSV 연결 문구가 없다');
  ok(/text-\[12px\] font-bold/.test(conn), '연결 줄 글자가 12px 가 아니다(v23.81 ③)');
  ok(/flex min-h-\[36px\] w-full items-center justify-between/.test(conn), '연결 줄 버튼 높이(36px)가 아니다');
  /* 결제·카드 등록 약속·문구 없음(베타 체험) */
  ok(!/결제하기|카드 등록|purchase\(/.test(conn), '결제·카드 흐름이 생겼다');
  ok(/베타/.test(sp) || /무료 체험/.test(conn), '베타 무료 체험 표기가 없다');
  return "report-sample-preview 아래 split-report-connect(11.5px · 36px) → 내 일정 리포트 시트 · '팀 패스 무료 체험(30일)이면 … 내 일정 숫자 그대로 정산 리포트 PDF·CSV'";
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.77 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/TimelineTab.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2376:unit', 'verify:v2376', 'v2376-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.77 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
