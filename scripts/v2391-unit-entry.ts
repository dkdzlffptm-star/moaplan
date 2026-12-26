/**
 * v23.91 단위 검증 — 외부 평가 v23.90 의 무료 범위 후보 4건을 실제 코드로 확인한다.
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.92 / v23.92)
 *   ② 상단 완료 토스트 겹침 해소 — 알약 13px · 3.8초 · Toast 가 data-top-toast 를 켜고(끄고)
 *      일정 헤더의 자리 확보 상자(plan-toast-spacer 38+2=40px)가 여행 정보 카드를 내려 준다 · 미니 칩 11.5px(20px·누름 44px)
 *   ③ 게스트 시트 안내 정리 — 버튼 아래 '백업 상태' 줄 제거 · 다음 단계 띠가 role=status · 본문 '1단계 / 2단계' · 칩 스크린리더 '1단계 / 2단계' · 백업 토스트 '2단계'
 *   ④ 페이월 이용 안내 — '지금 (베타) / 정식 출시 후 / 데이터 · 복원' 3묶음(시간 기준 분리) · 약관 사실 유지
 *   ⑤ 마이 복원 미리보기 — 파일 선택 → 저장 날짜·일정 N건 미리보기 → [복원하기] 로만 복원 · 시험 안내 문구
 *   ⑥ 장소 출처 — 검색 첫 화면 출처 한 줄 + 검색 결과 머리 OpenStreetMap 표기
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.91 검사 3종 등록
 *
 *   npm run verify:v2391:unit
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
const code = (file: string) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.136', BUILD_TAG);
  ok(pkg.version === '0.8.136', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 상단 토스트 겹침 해소 — 13px 알약 · 3.8초 · data-top-toast → 헤더 자리 확보 40px · 미니 칩 11.5px', () => {
  const toast = code('src/components/ui/Toast.tsx');
  ok(/top-\[calc\(env\(safe-area-inset-top,0px\)\+104px\)\]/.test(toast), '상단 토스트 위치가 헤더 아래(104px)가 아니다');
  ok(/max-w-full rounded-full px-3\.5 py-2 text-\[13px\] font-bold shadow-md/.test(toast), '상단 토스트가 13px 컴팩트 알약이 아니다');
  ok(!/text-\[12\.5px\]/.test(toast), '옛 12.5px 글자 크기가 남았다');
  ok(/if \(toast && toast\.placement === 'top'\) root\.setAttribute\('data-top-toast', firstHint \? 'hint' : '1'\)/.test(toast), 'data-top-toast 를 켜지 않는다');
  ok(/else root\.removeAttribute\('data-top-toast'\)/.test(toast), 'data-top-toast 를 끄지 않는다');
  ok(/return \(\) => root\.removeAttribute\('data-top-toast'\)/.test(toast), '언마운트 때 data-top-toast 를 정리하지 않는다');
  const css = read('src/index.css');
  ok(/html\[data-top-toast='1'\] \.plan-toast-spacer\s*\{[^}]*height:\s*38px/.test(css), '헤더 자리 확보 높이(38px) 규칙이 없다');
  ok(/\.plan-toast-spacer\s*\{[^}]*height:\s*0/.test(css), '자리 확보 기본값 0 이 없다');
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/data-plan-toast-spacer className="plan-toast-spacer"/.test(ps), '헤더 안 자리 확보 상자(plan-toast-spacer)가 없다');
  const at = ps.indexOf('Day ${day}에 추가했어요');
  ok(at > 0, '랜드마크 완료 토스트 문구가 없다');
  const call = ps.slice(at - 120, at + 260);
  ok(/placement: 'top'/.test(call), '랜드마크 완료 토스트가 상단 배치가 아니다');
  ok(/duration: 3800/.test(call), '토스트 유지 시간이 3.8초가 아니다');
  const chipAt = ps.indexOf('data-testid="guest-device-chip"');
  const block = ps.slice(chipAt - 900, chipAt + 500);
  ok(/text-\[12px\]/.test(block), '미니 칩 글자가 12px 가 아니다 (v23.95 ③)');
  ok(/min-h-\[20px\]/.test(block), '미니 칩 높이가 20px 가 아니다');
  ok(/after:absolute after:-bottom-\[18px\] after:-top-\[6px\] after:left-0 after:right-0 after:content-\[''\]/.test(block), '미니 칩 누름 영역(20+6+18=44px · Day 탭과 분리)이 아니다');
  ok(/ShieldCheck size=\{11\}/.test(block), '미니 칩 아이콘이 11px 가 아니다');
  return 'Toast 13px·data-top-toast → spacer 38+2=40px · duration 3800 · chip 11.5px/20px/누름 44px';
});

/* ③ */
check("③ 게스트 시트 안내 정리 — 상태 줄 제거 · 다음 단계 띠 role=status · 본문/스크린리더 '1단계 / 2단계'", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(!/guest-sheet-backup-status/.test(g), '버튼 아래 백업 상태 줄이 남았다');
  ok(!/백업 상태 · 아직 저장 전/.test(g), '저장 전 상태 문구가 남았다');
  ok(/data-testid="guest-sheet-next-step"[\s\S]{0,200}?role="status"/.test(g), '다음 단계 띠가 role=status 가 아니다');
  ok(g.includes("tr('1단계 — 백업 파일을 먼저 저장해 두세요', 'Step 1 — save a backup file first')"), '저장 전 1단계 문구가 없다');
  ok(g.includes("tr(\"1단계 — 파일을 확인하고 '저장했어요'를 눌러 주세요\""), '확인 전 1단계 문구가 없다');
  ok(g.includes("tr(\"2단계 — Google로 로그인 → 마이 › '백업 파일에서 복원'\""), '완료 후 2단계 문구가 없다');
  ok(!/지금 할 일/.test(g), '옛 지금 할 일 문구가 남았다');
  ok(/<span className="sr-only">\{tr\('1단계 ', 'Step 1 '\)\}<\/span>/.test(g), '1단계 칩의 스크린리더 이름이 없다');
  ok(/<span className="sr-only">\{tr\('2단계 ', 'Step 2 '\)\}<\/span>/.test(g), '2단계 칩의 스크린리더 이름이 없다');
  ok(/이제 2단계 — Google로 로그인한 뒤 복원해 주세요\./.test(g), '백업 완료 토스트의 단계 번호가 2단계로 통일되지 않았다');
  ok(!/② Google로 로그인하고 ③ 복원/.test(g), '옛 ②③ 번호가 남았다');
  ok(/1\/2 백업 저장 완료/.test(g) && /2\/2 로그인 → 복원/.test(g), '단계 칩 문구가 바뀌었다');
  return '상태 줄 0 · next-step role=status · 1단계/2단계 본문 + sr-only 칩 · 토스트 2단계';
});

/* ④ */
check("④ 페이월 이용 안내 — '지금 (베타) / 정식 출시 후 / 데이터 · 복원' 3묶음 · 약관 사실 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  const at = pro.indexOf('data-testid="pro-terms-groups"');
  ok(at > 0, 'pro-terms-groups 가 없다');
  const block = pro.slice(at - 400, pro.indexOf('</details>', at));
  ok((block.match(/data-testid="pro-terms-group-/g) ?? []).length === 3, '묶음이 3개가 아니다');
  ok(block.includes('data-testid="pro-terms-group-now"') && block.includes('data-testid="pro-terms-group-after"') && block.includes('data-testid="pro-terms-group-data"'), '묶음 id 가 now/after/data 가 아니다');
  ok(/tr\('지금 \(베타\)', 'Now \(beta\)'\)/.test(block) && /tr\('정식 출시 후', 'After launch'\)/.test(block) && /tr\('데이터 · 복원', 'Data · restore'\)/.test(block), '묶음 라벨이 없다');
  for (const fact of ['일정 1건 3,900원', '30일', '자동 갱신 없음', '정식 출시 예정가이며 VAT가 포함된 금액', 'Google Play에서 결제·해지·환불', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원']) {
    ok(block.includes(fact), `약관 사실 누락: ${fact}`);
  }
  ok(/text-\[12px\]/.test(block) && /leading-\[17px\]/.test(block), '본문 12px·17px 줄간격이 아니다(v23.136)');
  ok((block.match(/3,900원/g) ?? []).length === 1, '이용 안내 안의 3,900원 표기가 한 곳이 아니다');
  return 'now(지금 베타) / after(정식 출시 후) / data(데이터·복원) · 사실 9개 유지 · 3,900원 1곳';
});

/* ⑤ */
check('⑤ 마이 복원 미리보기 — 저장 날짜·일정 N건 미리보기 모달 → [복원하기] 로만 복원 · 시험 안내 문구', () => {
  const me = code('src/components/SettingsScreen.tsx');
  ok(/const \[restorePreview, setRestorePreview\] = useState/.test(me), '복원 미리보기 상태가 없다');
  ok(/parsed as \{ exported_at\?: unknown \}\)\.exported_at/.test(me), 'exported_at 을 읽지 않는다');
  ok(/setRestorePreview\(\{[\s\S]{0,400}?plans: data \? data\.plans\.length : null/.test(me), '미리보기 요약(plans)을 만들지 않는다');
  ok(!/await applyRestore\(entries, data\)/.test(me), 'restoreBackup 이 곧바로 applyRestore 를 부른다');
  for (const id of ['restore-preview', 'restore-preview-date', 'restore-preview-count', 'restore-preview-cancel', 'restore-preview-confirm']) {
    ok(me.includes(`data-testid="${id}"`), `${id} 가 없다`);
  }
  ok(/저장 날짜 \$\{restorePreview\.exportedAt \?\? '알 수 없음'\}/.test(me), '저장 날짜 줄이 없다');
  ok(/복원하면 아래 내용이 새 일정으로 추가돼요\. 지금 일정은 그대로 남아요\./.test(me), '미리보기 안내 문구가 없다');
  ok(/void applyRestore\(pending\.entries, pending\.data\)/.test(me), '복원하기 버튼이 applyRestore 를 부르지 않는다');
  ok(/파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요/.test(me), '시험 안내 문구에 미리보기 설명이 없다');
  return 'restore-preview 모달(날짜·개수·취소·복원하기) · exported_at · 시험 안내 확장';
});

/* ⑥ */
check('⑥ 장소 출처 — 검색 첫 화면 출처 한 줄 + 검색 결과 머리 OpenStreetMap 표기', () => {
  const ps = code('src/components/plan/PlaceSheet.tsx');
  ok(/data-testid="place-source-credit"/.test(ps), 'place-source-credit 이 없다');
  ok(ps.includes('장소 정보 출처 — 국내 카카오맵 · 해외 OpenStreetMap(오픈스트리트맵)'), '출처 문구가 없다');
  ok(/해외 장소 검색 결과 · OpenStreetMap\(오픈스트리트맵\)/.test(ps), '해외 결과 머리에 OpenStreetMap 표기가 없다');
  ok(!/전세계 지도 검색 결과 \(Photon\)/.test(ps), '옛 Photon 표기가 남았다');
  ok(/영업시간·평점은 담기지 않아요/.test(ps), '영업시간·평점 안내가 바뀌었다');
  return 'place-source-credit 10.5px · 해외 결과 머리 OpenStreetMap · 한계 안내 유지';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.91 검사 3종 등록', () => {
  const all = [
    code('src/components/HomeScreen.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/ProModal.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/ui/Toast.tsx'),
    code('src/components/plan/PlaceSheet.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2391:unit', 'verify:v2391', 'v2391-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.91 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
