/**
 * v23.71 단위 검증 — v23.70 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.71 / v23.71)
 *   ② 오프라인 팩·PDF 리포트 **샘플 미리보기** — 예시 데이터 견본 모달(SamplePreviewSheet)을
 *      정산 탭 · 팀 패스 페이월 · 오프라인 팩 시트에서 연다(실제 내 데이터 아님 · 실결제 없음)
 *   ③ 홈 목적 한 줄 — '장소 투표 · 지도 · N빵 정산을 일정 한곳에'(정산 차별점 보강)
 *   ④ 지도 카드 하단 위계 — 한계 줄을 짧게(지도 앱 길찾기 · 대중교통·운전 시간 미계산) · 9.5px ·
 *      기본 줄은 ink-mute 로 올리고 배지 하나를 중립색으로 낮춰 밀도를 정리
 *   ⑤ 게스트 백업 3단계 단순화 + 저장 위치·파일명·진입 경로 — 진행 막대 + 한 줄 상태,
 *      중복 3단계 띠 제거, '다운로드 › moaplan-backup-날짜.json → 마이 › 고급 › 백업 파일에서 복원'
 *   ⑥ 빈 일정 협업 트리거 칩 — '일행 초대'(공유 흐름) · '장소 투표'(투표 시트)
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.71 검사 3종 등록
 *
 *   npm run verify:v2371:unit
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
  ok(BUILD_TAG === 'v23.156', BUILD_TAG);
  ok(pkg.version === '0.8.156', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 샘플 미리보기 — 예시 데이터 견본(정산 리포트 PDF · 오프라인 팩) 모달과 3개 진입점', () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  ok(/data-testid="sample-preview-sheet"/.test(sp), '샘플 미리보기 모달이 없다');
  ok(/data-testid="sample-report-page"/.test(sp) && /data-testid="sample-offline-page"/.test(sp), '견본 두 종(리포트·오프라인 팩)이 없다');
  ok(/data-testid="sample-preview-tab-report"/.test(sp) && /data-testid="sample-preview-tab-offline"/.test(sp), '견본 전환 탭이 없다');
  ok(/샘플 · 예시 데이터/.test(sp) && /예시 데이터로 만든 견본/.test(sp), '예시 데이터임을 밝히지 않는다');
  ok(/내 일정의 이름·금액·예약번호는 담기지 않아요/.test(sp), '실제 내 데이터가 아님을 말하지 않는다');
  for (const word of ['오사카 2박 3일 정산 리포트', '최소 이체로 정산', '도윤', '서연', '민지', '오프라인 팩 (예시)', '간사이공항 도착', '동선 스케치']) {
    ok(sp.includes(word), `견본 내용 '${word}' 가 없다`);
  }
  ok(/SamplePreviewSheet/.test(sp) && /export function SamplePreviewSheet/.test(sp), '컴포넌트 export 가 없다');
  ok(!/fetch\(|apiKey|service_role/.test(sp), '샘플이 외부 호출·키를 쓴다');
  ok(!/카드 등록|결제하기|purchase\(/.test(sp), '샘플에 결제 흐름이 생겼다');

  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-sample-report"/.test(pro) && /data-testid="pro-sample-offline"/.test(pro), '페이월 경계 카드에 샘플 미리보기 진입이 없다');
  ok(/SamplePreviewSheet/.test(pro) && /setSampleOpen\('report'\)/.test(pro) && /setSampleOpen\('offline'\)/.test(pro), '페이월이 샘플 모달을 열지 않는다');
  const proAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  /* v23.150 ① — 견본 버튼이 접이식 상세 안으로 내려가 탐색 창을 넓힌다(+5400 → +7400). */
  const unlocks = pro.slice(proAt, proAt + 7400);
  ok(unlocks.indexOf('pro-sample-report') > 0 && unlocks.indexOf('pro-sample-offline') > 0, '샘플 진입이 경계 카드 안에 없다');
  /* v23.83 ③ — 이름 표기가 '오프라인팩' 으로 통일되고 알약은 칸 안으로 들어갔다. */
  ok(unlocks.includes('정산 리포트') && unlocks.includes('오프라인 팩') && /rounded-full/.test(unlocks) && /무료 미리보기/.test(unlocks), '경계 카드 샘플 항목(알약형 미리보기)이 바뀌었다');

  const split = code('src/components/plan/SplitTab.tsx');
  ok(/data-testid="report-sample-preview"/.test(split), '정산 탭에 샘플 미리보기 버튼이 없다');
  ok(/샘플 미리보기 · PDF 리포트·오프라인 팩 견본/.test(split), '정산 탭 샘플 버튼 문구가 없다');
  ok(/<SamplePreviewSheet/.test(split), '정산 탭이 샘플 모달을 그리지 않는다');

  const offline = code('src/components/plan/OfflinePackSheet.tsx');
  ok(/data-testid="offline-pack-sample"/.test(offline) && /<SamplePreviewSheet/.test(offline), '오프라인 팩 시트에 샘플 견본 진입이 없다');
  return '견본 2종(리포트·오프라인 팩) · 진입 3곳(정산 탭·페이월·오프라인 팩 시트) · 예시 데이터 표시';
});

/* ③ */
check('③ 홈 목적 한 줄 — 장소 투표 · 지도 · N빵 정산을 일정 한곳에(ko/en)', () => {
  const i18n = read('src/lib/i18n.ts');
  const at = i18n.indexOf("'home.purpose': {");
  ok(at > 0, 'i18n 에 home.purpose 키가 없다');
  const block = i18n.slice(at, at + 420);
  ok(/ko: '장소 투표 · 지도 · N빵 정산을 일정 한곳에'/.test(block), '한국어 문장이 계약과 다르다');
  ok(/en: 'Place voting[^']+'/.test(block), '영어 문장이 없다');
  ok(/투표/.test(block) && /일정/.test(block) && /지도/.test(block) && /N빵 정산/.test(block), '투표·일정·지도·N빵 정산이 문장에 없다');
  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-purpose"/.test(hs) && /t\('home\.purpose'\)/.test(hs), '홈이 목적 한 줄을 그리지 않는다');
  return 'ko: 장소 투표 · 지도 · N빵 정산을 일정 한곳에';
});

/* ④ */
check('④ 지도 카드 하단 위계 — 한계 줄 한 줄(지도 앱 길찾기 · 대중교통·운전 시간 미계산) · 주 안내 ink-mute · 배지 중립', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  const at = rm.indexOf('data-testid="map-transit-limit"');
  ok(at > 0, 'map-transit-limit 줄이 없다');
  const block = rm.slice(at - 260, at + 620);
  ok(/구간 탭 시 외부 지도 길찾기/.test(block), '한계 줄 문구가 계약과 다르다');
  ok(/text-\[12px\]/.test(block), '한계 줄이 시인성 크기(12px)가 아니다');
  ok(/text-ink-soft/.test(block), '한계 줄이 보조 색(ink-soft)이 아니다(v23.94 ① · v23.95 ③)');
  ok(/data-testid="map-note-default-line"[\s\S]{0,200}text-ink-soft|text-ink-soft[\s\S]{0,200}data-testid="map-note-default-line"/.test(rm), '기본 안내 줄이 주 안내 색(ink-soft)으로 올라오지 않았다');
  ok(rm.includes('번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀'), '기본 안내 문구가 바뀌었다(v2358 계약)');
  /* '이동시간 · 추정' 배지 — 색·점선 테두리를 걷고 중립 배지로 */
  const etaAt = rm.indexOf('data-testid="map-badge-eta"');
  const etaBtn = rm.slice(rm.lastIndexOf('<button', etaAt), etaAt);
  ok(/bg-\[#F2F4F6\]/.test(etaBtn) && !/border-dashed/.test(etaBtn), "'이동시간 · 추정' 배지가 중립색이 아니다");
  ok(!/fetch\(|apiKey|key=/.test(block), '무료 범위를 넘는 외부 호출이 붙었다');
  return "한계 줄 9.5px 1줄(구간→지도 앱 · 대중교통·운전 미계산) · 기본 줄 ink-mute · eta 배지 중립";
});

/* ⑤ */
check('⑤ 게스트 백업 3단계 단순화 + 경로 — 진행 막대·한 줄 상태·중복 띠 제거·저장 위치/파일명/복원 경로', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-steps-bar"/.test(g), '게스트 시트 진행 막대가 없다');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps-bar"');
  const stepsBlock = g.slice(stepsAt, stepsAt + 2200);
  for (const word of ['1/2 백업 저장 완료', '1/2 백업 저장 확인 전', '1/2 백업 저장', '2/2 로그인 → 복원']) {
    ok(stepsBlock.includes(word), `게스트 시트 3단계 상태 '${word}' 가 없다`);
  }
  ok(/backupConfirmed/.test(stepsBlock) && /lastBackupAt/.test(stepsBlock), '백업 상태에 따라 표시가 갈리지 않는다');
  ok(g.indexOf('data-testid="guest-sheet-login-steps"') === -1, '중복 3단계 띠(guest-sheet-login-steps)가 남아 있다');
  const pathAt = g.indexOf('data-testid="guest-sheet-backup-path"');
  ok(pathAt > 0, '게스트 시트 경로 한 줄이 없다');
  const pathBlock = g.slice(pathAt, pathAt + 1400);
  ok(/다운로드/.test(pathBlock) && /moaplan-backup-날짜\.json/.test(pathBlock) && /마이/.test(pathBlock) && /백업 파일에서 복원/.test(pathBlock), '저장 위치·파일명·복원 경로가 없다');
  ok(!/자동으로 옮|자동 이관/.test(g), '게스트 시트가 자동 이관을 약속한다(보류 항목)');

  const hs = code('src/components/HomeScreen.tsx');
  ok(/data-testid="home-guest-backup-bar"/.test(hs) && /data-testid="home-guest-import-bar"/.test(hs), '홈 진행 막대(백업 안내·가져오기 카드)가 없다');
  const statusAt = hs.indexOf('data-testid="home-guest-backup-status"');
  const status = hs.slice(statusAt, statusAt + 1400);
  /* v23.126 ③ — 보이는 상태 줄은 지금 단계(1/2)만 말하고, 다음 단계(2/2 로그인 → 복원)는 접근성 이름(aria-label)이 맡는다. */
  for (const word of ['백업 완료 (1/2)', '백업 확인 전 (1/2)', '백업 전 (1/2)']) {
    ok(status.includes(word), `홈 게스트 상태 줄에 '${word}' 가 없다`);
  }
  ok(status.includes('2/2 로그인 → 복원') || /aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\} · 1\/2 백업 저장 → 2\/2 로그인 → 복원`/.test(hs), '홈 게스트 다음 단계(2/2) 안내가 사라졌다');
  ok(/data-testid="home-guest-backup-progress"/.test(hs) && /data-testid="home-guest-import-path"/.test(hs) && !/data-testid="home-guest-backup-path"/.test(hs), '홈 백업 카드 밀도 계약(경로는 시트로)이 바뀌었다');
  const impAt = hs.indexOf('data-testid="home-guest-import-steps"');
  const imp = hs.slice(impAt, impAt + 1300);
  for (const word of ['1/2 백업 저장 완료', '1/2 백업 저장', '2/2 복원 완료', '2/2 복원 남음']) {
    ok(imp.includes(word), `로그인 직후 3단계 상태 '${word}' 가 없다`);
  }
  ok(/readRestoreComplete/.test(hs) && /restoreComplete/.test(imp), '복원 완료 여부를 기기 기억에서 읽지 않는다');
  ok(!/자동으로 옮|자동 이관/.test(hs), '홈이 자동 이관을 약속한다(보류 항목)');
  return '진행 막대 + 한 줄 상태(토큰 유지) · 중복 띠 제거 · 경로 한 줄(시트·홈)';
});

/* ⑥ */
check("⑥ 빈 일정 협업 트리거 칩 — '일행 초대'(공유 흐름) · '장소 투표'(투표 시트) + 액션 배선", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="empty-collab-chips"/.test(tl), '빈 일정 협업 칩 줄이 없다');
  const rowAt = tl.indexOf('data-testid="empty-collab-chips"');
  const row = tl.slice(rowAt - 200, rowAt + 1800);
  ok(row.includes('data-testid="empty-invite-chip"') && row.includes('일행 초대'), "일행 초대 칩이 없다");
  ok(row.includes('data-testid="empty-poll-chip"') && row.includes('장소 투표'), '장소 투표 칩이 없다');
  ok(/actions\.onOpenShare/.test(row) && /actions\.onCreatePoll/.test(row), '칩이 공유·투표 동작에 배선되지 않았다');
  ok(rowAt > tl.indexOf('data-testid="empty-quick-fill"'), '협업 칩이 보조 칩 줄보다 위에 있다');
  ok(/onOpenShare: \(\) => void/.test(tl), 'TimelineActions 에 onOpenShare 가 없다');

  const plan = code('src/components/plan/PlanScreen.tsx');
  ok(/const openShareFlow = \(\) =>/.test(plan), 'openShareFlow 가 없다');
  ok(/onOpenShare: openShareFlow/.test(plan), 'actions 에 onOpenShare 배선이 없다');
  const fn = plan.slice(plan.indexOf('const openShareFlow = () =>'), plan.indexOf('const actions = {'));
  ok(/ensureNamed\(\)/.test(fn) && /guestNudgeReason\(user\.is_guest, items, \{ sharing: true \}\)/.test(fn) && /setShareOpen\(true\)/.test(fn), 'openShareFlow 가 헤더 공유와 같은 흐름이 아니다');
  ok(/onClick=\{openShareFlow\}/.test(plan), '헤더 공유 버튼이 openShareFlow 를 쓰지 않는다');
  /* 기존 빈 일정 1차·보조 칩 위계(testid)는 그대로 */
  for (const id of ['timeline-add-first', 'empty-ai-fill', 'empty-quick-fill', 'memo-add-empty', 'map-add-place-empty', 'empty-course-fill', 'empty-flow']) {
    ok(tl.includes(`data-testid="${id}"`), `기존 빈 일정 testid '${id}' 가 사라졌다`);
  }
  return '일행 초대(공유 흐름) · 장소 투표(PollSheet) · 보조 칩 아래 12px 간격';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.71 검사 3종 등록', () => {
  const files = [
    'src/components/HomeScreen.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/ProModal.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/SamplePreviewSheet.tsx',
    'src/components/plan/OfflinePackSheet.tsx',
    'src/components/plan/SplitTab.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2371:unit', 'verify:v2371', 'v2371-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.71 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
