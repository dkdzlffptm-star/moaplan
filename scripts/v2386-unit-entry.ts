/**
 * v23.86 단위 검증 — v23.85 3자 외부 평가 지적(텍스트 과밀)·소소한 사용성 제안을 무료 범위에서 보완
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.86 / v23.86)
 *   ② 게스트 저장 시트 설명서형 3단 블록 → '핵심 경고 한 줄(guest-save-summary 13px) + 자세히 보기(details)'로
 *      접기 · where/risk/keep 설명 12px · ① 백업 → ② 로그인 → ③ 복원 핵심 사실 유지 ·
 *      진행 막대·단계 칩·경로·마지막 백업·확인 버튼은 슬림 초록 카드(guest-sheet-safe-card)에 그대로
 *   ③ 페이월·지도 군더더기 수식어 감축(의미·금액·기준·필수 문구 유지)
 *   ④ 빈 일정 추천 랜드마크 칩 → 'Day N에 추가했어요 · 장소' 토스트(3초)
 *   ⑤ 홈 일정 카드 메타 줄 간격 정돈(목록 gap-y-1 · leading-4 · 아이콘 gap-1, 히어로 leading-4)
 *   ⑥ 해외여행 준비물 기본팩(어댑터·유심·eSIM·로밍·여권) — 해외 목적지 일정이면 travel_mode 없이도 노출 ·
 *      빈 목록 1탭 CTA · 무료 원칙·보류 항목 불변 · v23.86 검사 3종 등록
 *
 *   npm run verify:v2386:unit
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
  ok(BUILD_TAG === 'v23.170', BUILD_TAG);
  ok(pkg.version === '0.8.170', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 게스트 시트 슬림 — 핵심 경고 한 블록(guest-save-summary 13px) + '자세히 보기'(details) · 3단 설명 12px 유지 · 단계·경로·확인은 초록 카드", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-save-summary"/.test(g), '핵심 경고 블록(guest-save-summary)이 없다');
  const sumAt = g.indexOf('data-testid="guest-save-summary"');
  const sumBlock = g.slice(sumAt - 200, sumAt + 900);
  ok(/text-\[13px\] font-extrabold leading-snug text-ink/.test(sumBlock), '핵심 경고 제목이 13px 강조가 아니다(v23.126 ① 중립 회색)');
  ok(/임시 게스트 계정에만 저장돼요/.test(sumBlock) && /기록을 지우거나 기기를 바꾸면 사라져요/.test(sumBlock), '핵심 경고 사실(저장 위치·유실 조건)이 없다');
  /* 3단 설명은 details 안 — 닫힌 첫 화면에서 차지하지 않는다 */
  ok(/<details className="group mt-1\.5 border-t border-\[#F0F2F5\] pt-0\.5" data-testid="guest-sheet-more">/.test(g), '자세히 보기 details 가 없다');
  const moreAt = g.indexOf('data-testid="guest-sheet-more"');
  const moreEnd = g.indexOf('</details>', moreAt);
  const more = g.slice(moreAt, moreEnd);
  const wAt = more.indexOf('data-testid="guest-save-where"');
  const rAt = more.indexOf('data-testid="guest-save-risk"');
  const kAt = more.indexOf('data-testid="guest-save-keep"');
  ok(wAt > 0 && rAt > wAt && kAt > rAt, '어디에/사라질 때/안전해요 순서가 바뀌었다');
  const where = more.slice(wAt, rAt);
  const risk = more.slice(rAt, kAt);
  const keep = more.slice(kAt);
  ok(/text-\[12px\]/.test(where) && /text-\[12px\]/.test(risk) && /text-\[12px\]/.test(keep), '3단 설명 본문이 12px 가 아니다');
  ok(/임시 게스트 계정에 저장돼요/.test(where) && /로그인 계정과는 별개/.test(where), '저장 위치 사실이 사라졌다');
  ok(/브라우저 기록·사이트 데이터/.test(risk), '유실 조건 사실이 사라졌다');
  ok(/백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로/.test(keep), '1/2 → 2/2 안전 조치 문구가 사라졌다');
  ok(/자세히 보기/.test(more), "'자세히 보기' 요약 라벨이 없다");
  /* 슬림 초록 카드는 details 밖 · 단계·경로·마지막 백업·확인 그대로 */
  /* v23.143 ② — 자세히 보기는 맨 아래로 내려가고, 안전 섹션(구분선)이 그 앞에 따로 남는다. */
  const safeAt = g.indexOf('data-testid="guest-sheet-safe-card"');
  ok(safeAt > 0 && safeAt < moreAt, '초록 카드가 자세히 보기 앞에 따로 없다');
  const safe = g.slice(safeAt, moreAt);
  ok(/data-testid="guest-sheet-steps-wrap"/.test(safe) && /data-testid="guest-sheet-steps"/.test(safe) && /data-testid="guest-sheet-steps-bar"/.test(safe), '진행 막대·단계 칩이 초록 카드에 없다');
  ok(/data-testid="guest-sheet-steps-note"/.test(safe) && /복원하면 계정에 남아요/.test(safe), '복원 안내 한 줄이 없다');
  ok(/data-testid="guest-sheet-backup-path"/.test(safe) && /다운로드 › moaplan-backup-날짜\.json/.test(safe) && /마이 › '백업 파일에서 복원'/.test(safe), '경로 상자가 없다');
  ok(/data-testid="guest-sheet-last-backup"/.test(safe) && /data-testid="guest-sheet-backup-confirm"/.test(safe), '마지막 백업·확인 버튼이 없다');
  /* 첫 화면 반복 문장 제거 — 옛 3단 li 카드가 다시 늘어놓지 않는다 */
  ok(!/data-testid="guest-save-where"[^>]*className="flex gap-2\.5 rounded-2xl/.test(g), '옛 3단 카드가 첫 화면에 남았다');
  ok((g.match(/복원하면 계정에 남아요/g) ?? []).length === 1, '복원 문장이 한 곳이 아니다');
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(g) && /카카오는 새 계정이에요/.test(g), '로그인 고지가 사라졌다');
  ok(!/자동으로 옮|자동 이관 시작/.test(g), '자동 이관을 약속한다');
  return "guest-save-summary 13px + details(자세히 보기) · 3단 설명 12px/details · 초록 카드 steps·path·confirm 유지";
});

/* ③ */
check('③ 페이월·지도 수식어 감축 — 의미·금액·필수 계약 유지(상태 두 줄·3,900원 1회·약관 문구·배지 근거 사실)', () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/링크 하나로 일행과 함께/.test(pro) && /팀 패스는 한도 없이/.test(pro), '페이월 소개 문장이 v23.126 1줄 축약형이 아니다');
  ok(!/일정이에요 —/.test(pro), '옛 군더더기 문장이 남았다');
  ok(/지금 베타 · 이 기기만/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), '상태 두 줄이 사라졌다');
  ok(/표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요\./.test(pro), '가격 표시 문구가 없다');
  for (const line of ['Google Play에서 결제와 환불', '청약철회', '아이폰(사파리 홈 화면 앱)', '패스 복원']) {
    ok(pro.includes(line), `${line} 문구가 사라졌다`);
  }
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, '3,900원 표기가 한 곳이 아니다');
  const rm = code('src/components/plan/RouteMap.tsx');
  const detailAt = rm.indexOf('const BADGE_DETAIL');
  const detailEnd = rm.indexOf('};', detailAt);
  const badge = rm.slice(detailAt, detailEnd);
  ok(/OpenStreetMap\(오픈스트리트맵\)/.test(badge) && /영업시간·평점은 담기지 않아요/.test(badge), '출처 근거가 축약으로 사실을 잃었다');
  ok(/직선거리와 도보 시속 4km로 어림한 값이에요 — 실제 경로와 다를 수 있어요\./.test(badge), '이동시간 근거가 축약형이 아니다');
  ok(/핀을 누르면 방문 순서·카테고리·직선거리를 보여 주고, 영업시간·평점·사진은 담기지 않아요\./.test(badge), '장소 근거가 축약으로 사실을 잃었다');
  ok(/대중교통 경로는 계산하지 않아요 — 구간을 누르면 카카오맵·네이버지도·구글맵에서 대중교통 길안내가 열려요\./.test(badge), '대중교통 근거가 축약형이 아니다');
  ok(!/같은 실시간 정보는|교통 사정에 따라 달라져요|이 앱은 대중교통 경로를 계산하지 않아요/.test(rm), '옛 수식어가 남았다');
  return 'ProModal 소개·약관 수식어 정리(3,900원 1회 유지) · RouteMap 배지 근거 4종 축약(사실 유지)';
});

/* ④ */
check("④ 빈 일정 추천 랜드마크 칩 → 'Day N에 추가했어요 · 장소' 토스트(3초) · 자동 시드 아님", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(/const quickAddLandmark = async/.test(ps) && /db\.addItem\(plan\.id, \{/.test(ps), 'quickAddLandmark 가 항목을 담지 않는다');
  ok(/toast\.show\(tr\(`Day \$\{day\}에 추가했어요 · \$\{title\}`, `Added to Day \$\{day\} · \$\{title\}`\), 'success', \{ duration: 3800, placement: 'top' \}\)/.test(ps), '랜드마크 추가 토스트가 결과 문구·3.8초로 바뀌지 않았다'); /* v23.90 ① 상단 배치 · v23.91 ② 3.8초 */
  ok(!/을\(를\) Day/.test(ps), '어색한 을(를) 토스트가 남았다');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/data-testid="empty-landmark-suggest"/.test(tl) && /data-testid=\{`empty-landmark-chip-\$\{lm\.id\}`\}/.test(tl), '추천 랜드마크 칩이 없다');
  ok(/onAddLandmark=\{quickAddLandmark\}/.test(ps), 'TimelineTab 에 핸들러가 연결되지 않았다');
  ok(!/useEffect\([^)]*quickAddLandmark/s.test(ps), '추천을 자동으로 시드한다(보류 항목 위반)');
  return "'Day N에 추가했어요 · 장소' 토스트 · duration 3800 · 자동 시드 0";
});

/* ⑤ */
check('⑤ 홈 카드 메타 줄 간격 정돈 — 목록 카드 gap-y-1 · leading-4 · 아이콘 gap-1 · 히어로 leading-4', () => {
  const hs = code('src/components/HomeScreen.tsx');
  const metaAt = hs.indexOf('gap-x-2 gap-y-1 pr-[48px] text-[12px] font-medium leading-4 text-ink-mute');
  ok(metaAt > 0, '목록 카드 메타 줄 간격(gap-y-1 · leading-4)이 아니다');
  const meta = hs.slice(metaAt - 100, metaAt + 900);
  /* v23.170 ③ — 목적지 글자는 핀 없이, 장소 수(파란 핀)만 gap-1 로 아이콘·글자를 붙인다. */
  ok(/inline-flex min-w-0 items-center"/.test(meta) && /inline-flex items-center gap-1"/.test(meta), '메타 줄 아이콘·글자 사이 간격(gap-1)이 아니다');
  /* v23.170 ④ — 히어로 하단도 목록 카드와 같은 평문 메타 줄(leading-4)로 통일. */
  const heroAt = hs.indexOf('mt-2.5 mr-[100px] flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-medium leading-4 text-ink-mute');
  ok(heroAt > 0, '히어로 메타 줄 line-height 가 16px 가 아니다');
  return '목록 카드 gap-y-1 · leading-4 · gap-1 / 히어로 leading-4';
});

/* ⑥ */
check('⑥ 해외여행 준비물 기본팩 — 해외 목적지면 travel_mode 없이도 노출 · 유심·eSIM·로밍·돼지코 어댑터·여권 · 빈 목록 1탭 CTA · 보류 항목 불변', () => {
  const ck = code('src/components/plan/ChecklistTab.tsx');
  ok(/import \{ isOverseasPlan \} from '\.\.\/\.\.\/lib\/timezone'/.test(ck), 'isOverseasPlan 을 쓰지 않는다');
  ok(/const overseasTrip = isOverseasPlan\(plan\) \|\| \(travel && \(!plan\.destination\?\.trim\(\) \|\| currencyForDestination\(plan\.destination\) !== 'KRW'\)\);/.test(ck), '해외 목적지 판별이 국내 여행 모드를 거르지 않는다');
  ok(/import \{ currencyForDestination \} from '\.\.\/\.\.\/lib\/planCurrency'/.test(ck), '통화 판별을 쓰지 않는다');
  ok(/if \(pack\.id === 'overseas'\) return overseasTrip;/.test(ck), '해외여행 기본팩 노출 조건이 해외 목적지를 포함하지 않는다');
  ok(/\['여권', 'Passport'\]/.test(ck) && /\['유심·eSIM·로밍', 'SIM \/ eSIM \/ roaming'\]/.test(ck) && /\['돼지코 어댑터', 'Plug adapter'\]/.test(ck), '해외여행 기본팩 항목(여권·유심/로밍·어댑터)이 없다');
  ok(/data-testid="checklist-empty-overseas-pack"/.test(ck), '빈 목록에서 기본팩 1탭 CTA 가 없다');
  ok(/const overseasPack = packs\.find\(\(pack\) => pack\.id === 'overseas'\) \?\? null;/.test(ck), 'overseasPack 선택이 없다');
  ok(/placeholder=\{overseasTrip \? tr\('예\) 여권, 상비약'/.test(ck), '여행 예시 placeholder 가 해외 목적지와 연결되지 않았다');
  /* 무료 원칙 · 보류 항목 */
  const all = [ck, code('src/components/GuestSaveSheet.tsx'), code('src/components/ProModal.tsx'), code('src/components/plan/PlanScreen.tsx'), code('src/components/HomeScreen.tsx'), code('src/components/plan/RouteMap.tsx')].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2386:unit', 'verify:v2386', 'v2386-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '해외 기본팩(여권·항공권·유심·eSIM·로밍·충전기·돼지코 어댑터·상비약·현금/카드) · 빈 목록 1탭 CTA · 무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.86 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
