/**
 * v23.150 단위 검증 — 디자인·UI 개편 17탄 (직전 v23.148 3자 평가 후보 반영 · 무료·웹 범위).
 *   ① 상세 화면 상단 5단 스택 구조 완화 1단계 — 요약 카드 밖 별도 줄을 차지하던 '장소 데이터 안내'(timeline-data-note)를
 *      요약 카드 안 접이식 ⓘ(timeline-data-note-toggle · Info · 24px 원/32px 손가락 영역)로 흡수한다(기본 접힘).
 *      펼치면 카드 안 구분선 아래에 같은 문구 3종 · Info 아이콘 · 12px ink-mute · leading-snug 그대로.
 *   ② 05b 페이월 텍스트 과밀 다이어트 — 중복 요약 칩 행(pro-terms-chips: 30일 체험 · 자동 갱신 없음 · 환불 7일)을 걷고
 *      같은 사실은 12개 불릿에 그대로 둔다(약관 아코디언 429→407px). 아코디언 요약 라벨은 '자세한 이용 안내 (가격·결제·환불)'로 축약.
 *   ③ 홈 카드 스트레스 상태(공유받음+투표+일행) 캡처를 평가 세트에 추가 — v23149-check/v23149-live-shots 가
 *      1x 컷을 남기도록 스크립트에 추가(화면 계약은 v23148 ③ 그대로).
 *   ④ 점검(변경 없음 · 근거 기록) — 첫 저장 직후 3단계 안내는 이미 '1/2 백업 파일 저장 → 2/2 로그인·복원' 진행 막대 한 곳으로
 *      통합돼 있다(GuestSaveSheet · v23188 ③·v23191 ②·v23144 ①). '외부 지도 길찾기' 클릭 익명 카운트는 서버 이벤트
 *      카운터/RPC 가 없고(공개 Edge Function 8개는 AI 전용), 새 엔드포인트·테이블·레이트리밋 없이는 신뢰할 수 없어 보류.
 *   ⑤ 버전·서비스 워커 표기 일치(0.8.150 / v23.150) · 검사 3종 등록
 *
 *   npm run verify:v23149:unit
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
check("① 상세 상단 스택 완화 — 요약 카드 안 접이식 ⓘ(timeline-data-note-toggle · Info · aria-expanded/controls · 24px 원 · after 32px 손가락 영역) · 기본 접힘(dataNoteOpen=false) · 펼침 본문은 카드 안 timeline-data-note(같은 문구 3종 · Info · 12px ink-mute leading-snug) · 카드 밖 별도 줄 0", () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/const \[dataNoteOpen, setDataNoteOpen\] = useState\(false\)/.test(tl), 'dataNoteOpen 기본 접힘 상태가 없다');
  const sumAt = tl.indexOf('data-testid="timeline-summary"');
  ok(sumAt > 0, 'timeline-summary 가 없다');
  const sumEnd = tl.indexOf('data-testid="timeline-edit-hint"', sumAt);
  const card = tl.slice(sumAt, sumEnd > sumAt ? sumEnd : sumAt + 6000);
  const togAt = card.indexOf('data-testid="timeline-data-note-toggle"');
  const noteAt = card.indexOf('data-testid="timeline-data-note"');
  ok(togAt > 0, 'timeline-data-note-toggle 이 요약 카드 안에 없다');
  ok(noteAt > togAt, 'timeline-data-note 가 요약 카드 안(토글 뒤)에 없다');
  ok(!/timeline-data-note-toggle/.test(tl.slice(sumEnd)), '요약 카드 밖에 토글이 하나 더 있다');
  ok(!/data-testid="timeline-data-note"/.test(tl.slice(sumEnd)), '요약 카드 밖에 안내 줄이 하나 더 있다');
  const tog = card.slice(Math.max(0, togAt - 1700), togAt + 1200);
  ok(/aria-expanded=\{dataNoteOpen\}/.test(tog), '토글 aria-expanded 가 없다');
  ok(/aria-controls=\{dataNoteOpen \? 'timeline-data-note' : undefined\}/.test(tog), '토글 aria-controls(열림일 때만 — 접힘 미존재 id 참조 방지)가 없다');
  ok(/<Info size=\{13\} aria-hidden="true" \/>/.test(tog), '토글 Info 아이콘이 없다');
  ok(/relative -ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full after:absolute after:-inset-1/.test(tog), '토글 24px 원/32px 손가락 영역 스타일이 다르다');
  ok(/dataNoteOpen \? 'text-brand' : 'text-ink-faint'/.test(tog), '토글 열림/닫힘 색 구분이 없다');
  ok(/\{dataNoteOpen && coordKinds\.total > 0 && !landmarkFollowUp && !miniChipShown && \(/.test(card), '안내 본문이 dataNoteOpen + 토글 표시 조건과 같은 게이트가 아니다');
  const note = card.slice(noteAt - 200, noteAt + 1200);
  ok(/id="timeline-data-note"/.test(note), 'note id 가 없다');
  ok(/border-t border-hairline/.test(note), '카드 안 구분선이 없다');
  ok(/flex items-start gap-1[\s\S]*?text-\[12px\] leading-snug text-ink-mute/.test(note), 'note 타이포(12px ink-mute leading-snug)가 다르다');
  ok(/<Info size=\{12\} className="mt-\[2px\] shrink-0 text-ink-faint" aria-hidden="true" \/>/.test(note), 'note Info 아이콘이 없다');
  ok(note.includes("'국내는 이름·좌표만 저장 · 해외는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '혼합 문구가 빠졌다');
  ok(note.includes("'해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '해외 문구가 빠졌다');
  ok(note.includes("'장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정'"), '국내 문구가 빠졌다');
  ok(/<div className="flex items-center justify-between gap-2 text-\[12px\] text-ink-mute">/.test(card), '요약 첫 줄이 items-center 가 아니다(ⓘ 24px 정렬)');
  ok(/<div className="rounded-box border border-hairline bg-white px-3 py-1\.5" data-testid="timeline-summary">/.test(tl.slice(sumAt - 200, sumAt + 80)), '요약 카드 py-1.5 가 아니다');
  return "요약 카드 안 ⓘ 토글(24px·after 32px) · 기본 접힘 · 펼침은 카드 안 구분선 아래 같은 문구 3종/Info/12px ink-mute · 카드 밖 줄 0";
});

/* ② */
check("② 05b 페이월 텍스트 과밀 다이어트 — pro-terms-chips 0 · 12 불릿(4/6/2) 유지 · 12사실 문장 그대로 · 요약 라벨 '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)' · 그룹 여백 mt-0.5 · 구분 카드 3장(#F4F7FB·r12·py3·막대 3) 유지 · 높이 계약 450→420", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(!/data-testid="pro-terms-chips"/.test(pro), '중복 요약 칩 행(pro-terms-chips)이 남았다');
  ok(!/rounded-full bg-\[#EEF4FF\] px-1\.5 py-\[1px\] text-\[12px\] font-bold leading-4 text-brand-700/.test(pro), '칩 스타일 span 이 남았다');
  const start = pro.indexOf('data-testid="pro-terms-groups"');
  ok(start > 0, 'pro-terms-groups 가 없다');
  /* v23.151 ① — 블록을 그룹 앞 200자까지 넓히면 앞의 효용 예시 상자(같은 카드 스타일)가 섞여 4장으로 세어졌다. 그룹부터 자른다. */
  const block = pro.slice(start, pro.indexOf('</details>', start));
  ok((block.match(/<ul className="mt-0 list-disc space-y-0 pl-3 marker:text-ink-faint">/g) ?? []).length === 3, '불릿 목록 ul 3개가 아니다');
  const liAll = block.match(/<li>[\s\S]*?<\/li>/g) ?? [];
  ok(liAll.length === 12, `불릿 12개가 아니다(${liAll.length})`);
  ok((block.match(/rounded-\[12px\] bg-\[#F4F7FB\] px-2 py-\[3px\]/g) ?? []).length === 3, '구분 카드 3장 스타일이 아니다');
  ok((block.match(/h-3 w-\[3px\] shrink-0 rounded-full bg-brand/g) ?? []).length === 3, '묶음 제목 브랜드 막대 3개가 아니다');
  /* v23.171 ④ 계약 갱신 — 4번 불릿의 플랫폼 3개만 굵은 strong, 나머지 불릿은 글자 그대로 */
  ok((block.match(/<strong className="font-bold text-ink">/g) ?? []).length === 3, '플랫폼 강조 strong 이 3개가 아니다');
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험해요',
    '30일이 지나면 무료 플랜으로 돌아가요 — 결제·자동 갱신은 없어요',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '는 Google Play에서, ',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '패스는 계정에도 저장돼 기기를 바꾸거나 앱을 다시 설치해도',
  ]) ok(block.includes(fact), `약관 사실이 빠졌다: ${fact}`);
  /* v23.151 ① 계약 갱신 — 한 줄 접이식 요약 라벨 '견본 · 무료 비교 · 이용 안내 (가격·결제·환불)'. */
  ok(pro.includes("tr('견본 · 무료 비교 · 이용 안내 (가격·결제·환불)', 'Samples · free compare · details (price, billing, refunds)')"), '아코디언 요약 라벨이 축약되지 않았다');
  /* v23.151 ① — 그룹은 한 줄 접이식 본문(space-y-1) 안이라 자체 위아래 여백을 내려놓았다(space-y-0.5 유지). */
  ok(/className="space-y-0\.5 text-\[12px\] leading-\[17px\] text-ink" data-testid="pro-terms-groups"/.test(pro), '그룹 여백이 다르다(v23.151)');
  return 'chips 0 · li 12(4/6/2) · 12사실 글자 그대로 · 라벨 축약 · mt-0.5 · 카드 3장 유지';
});

/* ③ */
check('③ 홈 카드 스트레스 상태(공유받음+투표+일행) 평가 캡처 추가 — v23149-check ③ 이 04d-home-stress-390/360 컷을 남기고 v23149-live-shots 가 같은 상태를 실측·컷으로 포함한다(공유받음 + 협업 상태 다음 줄 · overflow 0)', () => {
  const ck = read('scripts/v23149-check.mjs');
  ok(/04d-home-stress/.test(ck), 'v23149-check 에 04d-home-stress 컷이 없다');
  ok(/공유받은 오사카/.test(ck) && /share_guests/.test(ck) && /polls/.test(ck), 'v23149-check 스트레스 카드 상태 주입이 없다');
  const live = read('scripts/v23149-live-shots.mjs');
  ok(/04d-home-badges-v23149-390/.test(live), 'v23149-live-shots 에 04d-home-badges 컷이 없다');
  ok(/⑰-j/.test(live) && /04d-home-stress-demo_390x844\.png/.test(live), 'v23149-live-shots 에 ⑰-j 스트레스 컷 연결이 없다');
  const mk = read('scripts/_mk-v23149-1x.mjs');
  ok(/04d-home-stress-demo/.test(mk) && /04d-home-stress-390/.test(mk), '1x 변환에 스트레스 컷이 없다');
  return 'check ③(04d-home-stress-390/360) · live ⑰-j(04d-home-badges-v23149-390 + 데모 상태 주입 04d-home-stress-demo_390x844.png)';
});

/* ④ */
check("④ 점검(변경 없음 · 근거 기록) — 첫 저장 직후 3단계 안내는 이미 '1/2 백업 파일 저장 → 2/2 로그인·복원' 진행 막대 한 곳으로 통합(GuestSaveSheet) · '외부 지도 길찾기' 익명 클릭 카운트는 서버 카운터/RPC 없음(공개 RPC 27종은 일정·투표·초대·정산용) · 새 엔드포인트 없이 보류", () => {
  const gs = code('src/components/GuestSaveSheet.tsx');
  ok(/1 백업 파일 저장/.test(gs) && /2 로그인/.test(gs) && /3 복원/.test(gs), 'GuestSaveSheet 3단계 흐름이 없다');
  ok(!/3단계로|1단계 → 2단계 → 3단계/.test(gs), '옛 3단계 안내가 남아 있다');
  const sb = code('src/services/supabaseBackend.ts');
  ok(!/track_event|trackEvent|record_event|log_event|analytics/i.test(sb), '클릭 카운트용 RPC 가 생겼다 — 이 점검을 갱신하라');
  const rm = code('src/components/plan/RouteMap.tsx');
  const ml = code('src/lib/mapLinks.ts');
  ok(/data-testid="map-external-directions"/.test(rm) && /href=\{googleRoute\}/.test(rm) && /https:\/\/www\.google\.com\/maps\/dir\//.test(ml), '외부 지도 길찾기 링크가 없다');
  ok(/map-directions-app-/.test(rm) && /directionUrlForApp/.test(rm), '지도 앱 딥링크 줄이 없다');
  return "3단계 안내 = 이미 GuestSaveSheet 2단계 진행 막대(1/2 백업 파일 저장 → 2/2 로그인·복원)로 통합 · 익명 클릭 카운트 RPC/테이블 없음 → 새 엔드포인트·레이트리밋 부채를 늘리지 않고 보류(근거 기록)";
});

/* ⑤ */
check('⑤ 버전·서비스 워커 표기 일치 · 0.8.151 (v23.151) · 검사 3종 등록 · v23149 스크립트 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.171', BUILD_TAG);
  ok(pkg.version === '0.8.171', pkg.version);
  const scripts = JSON.stringify(pkg.scripts);
  ok(scripts.includes('verify:v23149:unit') && scripts.includes('verify:v23149') && scripts.includes('v23149-live-shots'), 'v23149 검사 스크립트 등록이 없다');
  ok(pkg.scripts['verify:v23149:unit'].includes('v23149-unit-entry.ts'), 'unit 엔트리가 다르다');
  return `0.8.151 (v23.151) · sw ${SW_CACHE_VERSION} · verify:v23149:unit / verify:v23149 / v23149-live-shots 등록`;
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.150 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
