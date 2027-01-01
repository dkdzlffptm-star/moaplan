/**
 * v23.144 단위 검증 — 디자인·UI 개편 12탄 (직전 v23.143 평가 후보 반영 · 무료·웹 범위).
 *   ① 게스트 저장 시트(09) '1 백업 파일 저장' 4중 문구 → 2곳 구조 압축 — 진행 알약(guest-sheet-progress)·지금 할 일 줄(guest-sheet-next-step) 제거,
 *      단계 칩 한 줄(guest-sheet-steps)이 role=status·data-step 을 맡고, 주 버튼 라벨이 동작을 말한다('백업 파일 저장') · nextStep = backupConfirmed ? 2 : 1
 *   ② 페이월(05·05b) 중첩 박스 구조 통합 — 예시 2열을 경계 카드(pro-compare-glance) 안 맨 위 평평한 2열로, 해금 격자의 흰 알약·회색 띠·초록 띠 배경 제거,
 *      CTA 고지 상자(pro-cta-note-row) 평평한 두 줄로 · 법적 고지 12문장 의미 보존
 *   ③ 홈 첫 화면 정보 층위 부분 채택 — 같은 날짜(당일) 카드 날짜 줄의 '· 당일' 중복 축약(planDateLine) · 상단 여백 pt-1.5 · 필터 mt-1.5
 *   ④ OSM 해외 장소 대체 정보 — 장소 상세에 OpenStreetMap 원본 링크(place-detail-osm-source · openstreetmap.org 좌표 핀 · 새 창)
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.144 / v23.144) · 검사 3종 등록
 *
 *   npm run verify:v23144:unit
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
check("① 게스트 저장 시트(09) 4중→2곳 구조 압축 — 진행 알약 0 · 다음 할 일 줄 0 · 단계 칩 한 줄이 role=status·data-step · 주 버튼 '백업 파일 저장' · nextStep=backupConfirmed", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(!/guest-sheet-progress/.test(g) && !/moveProgressKo/.test(g), '진행 알약(guest-sheet-progress)이 남았다');
  ok(!/guest-sheet-next-step/.test(g) && !/nextStepText/.test(g), '지금 할 일 줄(guest-sheet-next-step)이 남았다');
  const stepsAt = g.indexOf('data-testid="guest-sheet-steps"');
  ok(stepsAt > 0, '단계 칩 줄(guest-sheet-steps)이 없다');
  const stepsTag = g.slice(g.indexOf('<p', stepsAt - 300), stepsAt + 120);
  ok(/data-step=\{nextStep\}/.test(stepsTag) && /role="status"/.test(stepsTag), '단계 칩 줄이 data-step·role=status 를 싣지 않는다');
  ok(/const nextStep = backupConfirmed \? 2 : 1;/.test(g), 'nextStep 이 단계 칩 활성 상태(backupConfirmed)와 같은 기준이 아니다');
  ok(/tr\('백업 파일 저장', 'Save backup file'\)/.test(g) && /tr\('백업 파일 다시 저장', 'Save the backup again'\)/.test(g), "주 버튼 라벨이 '백업 파일 저장'/'백업 파일 다시 저장' 이 아니다");
  ok(!/저장하러 가기/.test(g), "옛 '저장하러 가기' 라벨이 남았다(누르면 그 자리에서 내려받는다)");
  /* 1/2 문구는 단계 칩 + 버튼 배지 두 곳 — 진행 알약·다음 할 일 문구 없음 */
  for (const word of ['1 백업 파일 저장됨', '1 백업 파일 저장 확인 전', '1 백업 파일 저장', '2 로그인', '3 복원']) ok(g.includes(word), `단계 칩 문구 '${word}' 가 없다`);
  for (const banned of ['1단계 — 백업 파일을 먼저 저장해 두세요', '2단계 — Google로 로그인 → 마이', '계정으로 옮기기 1/2 — 백업 저장']) ok(!g.includes(banned), `압축 전 문구가 남았다: ${banned}`);
  ok(/복원하면 계정에 남아요 — 홈에 새 일정이 보이면 완료/.test(g), '복원 안내 한 줄이 사라졌다');
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(g) && /마이 › '백업 파일에서 복원'/.test(g), '경로 두 줄이 사라졌다');
  return "진행 알약·다음 할 일 줄 제거 · 단계 칩(role=status · data-step={nextStep}) + 버튼 배지(1/2) 두 곳만 · 버튼 '백업 파일 저장' · nextStep=backupConfirmed ? 2 : 1";
});

check('①-b 게스트 시트 안전·사실 계약 유지 — 경고 한 문장 · 안전 카드 구분선 · 로그인 접기 · 자세히 보기 맨 아래 · 12px 미만 0', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요/.test(g), '임시 게스트 경고 문구가 바뀌었다');
  ok(/className="mt-2 flex gap-2 bg-white" data-testid="guest-save-summary"/.test(g), '평평한 경고 요약 줄이 아니다');
  ok(/className="mt-1\.5 border-t border-\[#EEF1F5\] pt-1\.5" data-testid="guest-sheet-safe-card"/.test(g), '안전 섹션 구분선이 아니다');
  ok(/data-testid="guest-sheet-login-group"/.test(g) && /data-testid="guest-sheet-save-more"|data-testid="guest-sheet-more"/.test(g), '로그인 접기·자세히 보기가 없다');
  ok(!/text-\[(9|9\.5|10|10\.5|11|11\.5)px\]/.test(g), '12px 미만 글자가 남았다');
  ok(!/자동으로 옮|자동 이관 시작/.test(g), '자동 이관을 약속한다');
  return '경고 문장 · 구분선 안전 카드 · 로그인 접기 · 자세히 보기 · 12px 미만 0 · 자동 이관 0';
});

/* ② */
check('② 페이월(05·05b) 중첩 박스 구조 통합 — 예시 2열이 경계 카드 안 평평한 2열 · 해금 격자 흰 알약 0 · 회색/초록 띠 배경 0 · CTA 고지 상자 0(평평한 두 줄) · 법적 고지 12문장 유지', () => {
  const pro = code('src/components/ProModal.tsx');
  const glanceAt = pro.indexOf('data-testid="pro-compare-glance"');
  ok(glanceAt > 0, '경계 카드가 없다');
  /* v23.151 ① 계약 갱신 — 접이식 두 줄을 한 줄(pro-terms-accordion)로 합쳤다. */
  const moreAt = pro.indexOf('data-testid="pro-terms-accordion"');
  const exAt = pro.indexOf('data-testid="pro-pass-example"');
  const baseAt = pro.indexOf('data-testid="pro-free-baseline"');
  /* v23.150 ① — 기준 줄은 혜택 카드 맨 위(보임), 효용 예시는 접이식 pro-more-details 안으로 이동. */
  ok(baseAt > glanceAt && baseAt < pro.indexOf('data-testid="pro-pass-unlocks"', glanceAt), '기준 줄이 혜택 카드 맨 위에 있지 않다');
  ok(moreAt > 0 && exAt > moreAt, '효용 예시가 접이식 상세 안에 있지 않다(v23.151)');
  ok(/<div data-testid="pro-pass-example">/.test(pro), '효용 예시 블록(pro-pass-example)이 없다(v23.150)');
  ok(/<p className="mt-1 flex items-center gap-1 border-t border-\[#EEF1F5\] pt-1 text-\[12px\] leading-4" data-testid="pro-pass-free-box">/.test(pro) && /<div className="rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]" data-testid="pro-pass-paid-box">/.test(pro), '계속 무료 한 줄·마지막 날 정산 칸이 없다(v23.150)');
  ok(!/bg-\[#F1F8F3\]/.test(pro) && !/rounded-lg bg-\[#F1F8F3\]/.test(pro), '예시 무료 칸 초록 틴트 박스가 남았다');
  ok(!/ring-\[#EAF0F7\]/.test(pro) && !/rounded-md bg-white/.test(pro), '해금 격자 흰 알약(ring)이 남았다');
  ok((pro.match(/<li\s+className="(?:col-span-2 (?:flex items-baseline justify-(?:between|center) gap-1(?:\.5)? )?)?px-1(?: max-\[340px\]:[^"]*)?"/g) ?? []).length === 5 && (pro.match(/flex items-baseline gap-1 whitespace-nowrap leading-4/g) ?? []).length === 5 && !/ring-\[#EAF0F7\]/.test(pro), '해금 격자 칸이 평평한 두 줄 칸(px-1 · v23.185)이 아니다');
  ok(!/bg-\[#FBFCFD\]/.test(pro), '해금 격자 회색 배경(#FBFCFD)이 남았다');
  ok(/<div className="border-t border-\[#EEF1F5\] px-2 py-0" data-testid="pro-pass-unlocks">/.test(pro), '해금 격자 구분선(상단 1px · 같은 면)이 아니다');
  ok(!/bg-\[#F4F9F6\]/.test(pro), '지금(베타) 상태 띠 초록 배경이 남았다');
  ok(/<div className="border-b border-\[#EEF1F5\] bg-\[#F4F7FB\] text-center text-\[12px\]" data-testid="pro-free-baseline">/.test(pro), '기준 줄(상태 띠) 컨테이너가 아니다(v23.150)');
  ok(/className="mt-1\.5 px-2 text-center(?: max-\[340px\]:mt-1 max-\[340px\]:px-0)?"\s*\n?\s*data-testid="pro-cta-note-row"/.test(pro) && !/bg-\[#F6F8FB\]/.test(pro), 'CTA 고지가 상자 없는 평평한 두 줄이 아니다');
  /* 법적 고지 12문장 의미 보존 */
  for (const fact of ['실결제 없이 이 기기에서만 30일 체험해요', '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도']) {
    ok(pro.includes(fact), `법적 고지 문장이 사라졌다: ${fact}`);
  }
  return '예시 2열 카드 안 평평한 2열 · 해금 격자 평평한 h-6 행(흰 알약 0 · 회색 배경 0) · 초록 띠 배경 0 · CTA 고지 상자 0(평평한 두 줄) · 법적 문장 유지';
});

/* ③ */
check("③ 홈 첫 화면 정보 층위 부분 채택 — 같은 날짜 '· 당일' 중복 축약(planDateLine) · 상단 여백 pt-1.5 · 필터 mt-1.5 · 흐름 안내·히어로 계약 유지", () => {
  const hs = code('src/components/HomeScreen.tsx');
  /* v23.145 ① — 규칙은 lib/date 공용 헬퍼로 옮겨졌다(홈 카드·히어로는 같은 함수를 import 해 쓴다). */
  const dt = code('src/lib/date.ts');
  ok(/export function planDateLine\(plan: \{ kind\?: string \| null; start_date: string; end_date: string \}\): string \{/.test(dt), 'lib/date planDateLine 헬퍼가 없다');
  ok(/if \(plan\.kind !== 'travel' && plan\.start_date === plan\.end_date\) return formatShort\(plan\.start_date\);/.test(dt), '같은 날짜(당일) 일정 날짜 축약 조건이 아니다');
  ok(/\{planDateLine\(plan\)\}/.test(hs) && /\{planDateLine\(hero\)\}/.test(hs), '목록 카드·히어로가 planDateLine 을 쓰지 않는다');
  ok(/import \{ formatDay, dday, todayISO, planDateLine \} from '\.\.\/lib\/date';/.test(hs), 'planDateLine import 가 없다');
  ok(/<section className="pt-1\.5" data-testid="home-head">/.test(hs), '홈 헤더 섹션 위 여백이 pt-1.5 가 아니다');
  ok(/mt-1\.5 transform-gpu border-b border-\[#EEF1F5\] bg-surface px-4 py-1\.5/.test(hs), '필터 바 위 여백이 mt-1.5 가 아니다');
  ok(/home-flow-guide/.test(hs) && /home-date-row/.test(hs) && /home-purpose/.test(hs) && /data-testid="home-hero"/.test(hs), '첫 화면 핵심 층(날짜·제목·흐름·히어로)이 사라졌다');
  return "planDateLine(같은 날짜 '· 당일' 중복 축약 · 여행은 기간 유지) · home-head pt-1.5 · 필터 mt-1.5 · 흐름 안내·히어로 그대로";
});

/* ④ */
check('④ OSM 해외 장소 대체 정보 — 장소 상세에 OpenStreetMap 원본 링크(place-detail-osm-source · openstreetmap.org 좌표 핀 · 새 창 · 32px)', () => {
  const pd = code('src/components/place/PlaceDetailSheet.tsx');
  ok(/data-testid=\{`\$\{testIdPrefix\}-osm-source`\}/.test(pd), 'OSM 원본 링크가 없다');
  /* v23.145 ④ — 주소는 lib/mapLinks osmSourceUrl 헬퍼로 모았다(카드 출처 줄과 같은 주소). */
  ok(/href=\{osmSourceUrl\(Number\(place\.lat\), Number\(place\.lng\)\)\}/.test(pd), 'OSM 원본 링크가 osmSourceUrl 헬퍼를 쓰지 않는다');
  const ml = code('src/lib/mapLinks.ts');
  ok(/export function osmSourceUrl\(lat: number, lng: number\): string \{/.test(ml) && ml.includes('https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}'), 'osmSourceUrl 좌표 핀 URL 이 아니다');
  ok(/target="_blank"/.test(pd) && /rel="noreferrer"/.test(pd), '새 창·noreferrer 가 없다');
  ok(/\{overseas && hasCoords && \(/.test(pd), '해외 좌표가 있을 때만 보이는 조건이 아니다');
  ok(/OpenStreetMap 원본에서 보기/.test(pd) && /min-h-\[32px\]/.test(pd), '링크 문구·터치 높이(32px)가 아니다');
  ok(/ExternalLink/.test(pd), '외부 링크 아이콘이 없다');
  return 'openstreetmap.org/?mlat=..&mlon=..#map=17/.. · overseas && hasCoords · target=_blank rel=noreferrer · 32px · ExternalLink';
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.145 (v23.145) · 검사 3종 등록 · v23144 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(/^v23\.185$/.test(BUILD_TAG), BUILD_TAG);
  ok(pkg.version === '0.8.185', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23144:unit') && scripts.includes('verify:v23144') && scripts.includes('v23144-live-shots'), 'v23144 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23144:unit'].includes('v23144-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.145 (v23.145) · sw ${SW_CACHE_VERSION} · verify:v23144:unit / verify:v23144 / v23144-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.144 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
