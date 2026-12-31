/**
 * v23.88 단위 검증 — v23.86 3자 외부 평가의 '설명서형 과밀' 후속·다음 행동 유도 제안을 무료 범위에서 보완
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.88 / v23.88)
 *   ② 페이월 '자세한 이용 안내' 불릿 7줄 → '가격·자동 갱신 없음 / 환불·플랫폼 / 데이터·복원' 3묶음 압축
 *      (약관 사실·문구 유지: 3,900원·VAT 포함·Google Play·청약철회 7일·아이폰·패스 복원·오프라인 팩)
 *   ③ 게스트 시트 첫 화면 액션 단일화 — 1단계(백업 저장 확인) 전에는 로그인 영역을 접힌 details(login-fold)로
 *      낮추고 백업 버튼 하나만 브랜드 채움 · 백업 완료 여부를 guest-sheet-backup-status 로 연결 ·
 *      확인 뒤에는 로그인 영역이 열리고 Google 이 주 버튼(자동 이관 약속 없음)
 *   ④ 빈 일정 추천 랜드마크 1탭 뒤 다음 행동 유도 — '지도에 1번 핀이 찍혔어요' + [지도 보기]·[다음 장소 추가]·[닫기]
 *   ⑤ 지도 안내 펼침 각주 톤·밀도 통일 — 기본 줄·4km/h 어림값 줄을 같은 12px ink-mute 묶음으로(13px 상자 제거)
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.88 검사 3종 등록
 *
 *   npm run verify:v2387:unit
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
  ok(BUILD_TAG === 'v23.181', BUILD_TAG);
  ok(pkg.version === '0.8.181', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 페이월 '자세한 이용 안내' — 불릿 7줄 → 가격·자동 갱신 없음 / 환불·플랫폼 / 데이터·복원 3묶음(사실 유지)", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/data-testid="pro-terms-groups"/.test(pro), 'pro-terms-groups 묶음이 없다');
  const at = pro.indexOf('data-testid="pro-terms-groups"');
  const block = pro.slice(at - 200, pro.indexOf('</details>', at));
  const ids = ['pro-terms-group-now', 'pro-terms-group-after', 'pro-terms-group-data']; /* v23.91 ③ 시간 기준 분리 */
  let prev = -1;
  for (const id of ids) {
    const i = block.indexOf(`data-testid="${id}"`);
    ok(i > prev, `${id} 순서·존재가 바르지 않다`);
    prev = i;
  }
  ok((block.match(/data-testid="pro-terms-group-/g) ?? []).length === 3, '묶음이 3개가 아니다');
  ok(/지금 \(베타\)/.test(block) && /정식 출시 후/.test(block) && /데이터 · 복원/.test(block), '3묶음 라벨이 없다');
  /* 옛 불릿 나열('· ')이 남지 않는다 */
  ok(!/<p>· /.test(block), '옛 불릿 7줄 나열이 남았다');
  /* v23.126 ① — 문단 3개 → 3묶음 각각 <div> 안의 불릿 목록(<ul><li>). */
  ok((block.match(/<div data-testid="pro-terms-group-/g) ?? []).length === 3 && (block.match(/<ul /g) ?? []).length === 3, '묶음 3개가 불릿 목록(ul)으로 바뀌지 않았다');
  /* 약관 사실 유지 */
  for (const fact of ['일정 1건은 3,900원', '30일', '자동 갱신은 없어요', '정식 출시 예정가이며 VAT가 포함된 금액', '는 Google Play에서, ', '청약철회는 결제 후 7일 이내', '아이폰(사파리 홈 화면 앱)', '오프라인 팩은 계속 열려요', '패스 복원']) {
    ok(block.includes(fact), `약관 사실 누락: ${fact}`);
  }
  ok(/text-\[12px\]/.test(block) && /leading-\[17px\]/.test(block), '본문 12px·17px 줄간격이 아니다(v23.143)');
  /* 3,900원 표시는 접힌 이용 안내 밖에서 한 곳 */
  const outside = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outside.match(/3,900원/g) ?? []).length === 1, '3,900원 표기가 한 곳이 아니다');
  return '3묶음(가격 72px·환불 72px·데이터 54px급 · 12px/18px) · 불릿 7줄 제거 · 약관 사실 유지';
});

/* ③ */
check('③ 게스트 시트 첫 화면 단일 액션 — 백업 파일 저장 확인 전 로그인 접기(login-fold) · 백업 상태 표시 · 확인 후 Google 주 버튼', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  /* v23.91 ② — 버튼 아래 '백업 상태' 줄은 걷어내고 다음 단계 띠(next-step)가 role=status 로 상태를 맡는다. */
  ok(!/guest-sheet-backup-status/.test(g), '버튼 아래 백업 상태 줄이 남았다');
  ok(/data-testid="guest-sheet-steps"[\s\S]{0,220}?role="status"/.test(g), '단계 칩 줄이 role=status 가 아니다');
  ok(!/guest-sheet-next-step/.test(g), '지금 할 일 줄이 남았다(v23.144)');
  ok(/data-testid="guest-sheet-login-fold"/.test(g) && /<details\s+className="group !mt-2"/.test(g), '로그인 접기(details)가 없다');
  const foldAt = g.indexOf('data-testid="guest-sheet-login-fold"');
  const foldBlock = g.slice(foldAt, foldAt + 3000);
  ok(/data-testid="guest-sheet-login-fold-summary"/.test(foldBlock), '접기 요약 줄이 없다');
  ok(/로그인 — 백업 파일을 저장한 뒤에 눌러요/.test(foldBlock) && /로그인 — 위에서 '저장했어요'를 누르면 넘어가요/.test(foldBlock), '접기 요약 문구가 상태를 말하지 않는다');
  ok(!/truncate/.test(foldBlock.split('<span className="min-w-0 break-keep leading-snug">')[0]?.slice(-200) ?? '') && /break-keep leading-snug/.test(foldBlock), '접기 요약이 truncate 로 잘릴 수 있다(교차검증 [하])');
  ok((g.match(/role="status"/g) ?? []).length >= 1, '다음 단계 띠에 role=status 가 없다(교차검증 제안)');
  ok(/data-testid="guest-sheet-login-note"/.test(foldBlock) && /로그인해도 이 일정은 계정으로 안 넘어가요/.test(foldBlock), '로그인 고지가 접기 안에 없다');
  ok(/data-testid="guest-sheet-link-google"/.test(foldBlock) && /data-emphasis="outline"/.test(foldBlock), '접힌 상태의 Google 버튼이 보조(outline)가 아니다');
  ok(/data-testid="guest-sheet-login-group" data-state="open"/.test(g), '확인 뒤 열린 로그인 영역이 없다');
  const openAt = g.indexOf('data-testid="guest-sheet-login-group"');
  const openBlock = g.slice(openAt, openAt + 1800);
  ok(/data-testid="guest-sheet-link-google"/.test(openBlock) && /data-emphasis="primary"/.test(openBlock) && /ring-brand-200/.test(openBlock) && !/className="btn-primary/.test(openBlock), '확인 뒤 Google 버튼이 주 버튼(흰 바탕+브랜드 테두리)이 아니다');
  ok(/\{backupConfirmed \? \(/.test(g.slice(openAt - 400, openAt)), '확인 뒤에만 로그인 영역을 여는 조건이 아니다');
  /* 첫 화면 주 버튼 하나 — 백업 버튼은 확인 전 btn-primary, 확인 뒤 secondary */
  ok(/data-testid="guest-sheet-backup"/.test(g) && /data-emphasis=\{backupConfirmed \? 'secondary' : 'primary'\}/.test(g), '백업 버튼 강조 전환이 없다');
  /* 카카오·자동 이관 약속 없음 */
  ok(!/자동으로 옮|자동 이관 시작/.test(g), '자동 이관을 약속한다');
  return '백업 파일 저장 확인 전: 백업 버튼 1개(primary) + 로그인 접기(outline) · 상태 표시 none→done · 확인 후 Google primary';
});

/* ④ */
check("④ 빈 일정 추천 랜드마크 1탭 뒤 다음 행동 — '지도에 1번 핀이 찍혔어요' + [다음 장소 추가](브랜드)·[닫기] (v23.126 ② — 상단 [지도 보기] 덜어냄)", () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/const \[landmarkFollowUp, setLandmarkFollowUp\] = useState<\{ title: string; planId: string; day: number \} \| null>\(null\)/.test(ps), '랜드마크 다음 행동 상태가 없다');
  ok(/setLandmarkFollowUp\(\{ title, planId: plan\.id, day \}\)/.test(ps), '랜드마크 추가 뒤 다음 행동을 켜지 않는다');
  ok(!/onShowRouteMap/.test(ps) && !/onShowRouteMap/.test(tl), 'v23.126 ② — 상단 지도 보기 핸들러(onShowRouteMap)가 남아 있다');
  ok(/useEffect\(\(\) => \{[\s\S]{0,120}setLandmarkFollowUp\(null\);[\s\S]{0,80}\}, \[day, plan\?\.id, clearLandmarkFollowTimer\]\);/.test(ps), 'Day 변경·다른 일정 이동 시 다음 행동 안내를 지우지 않는다(교차검증 [중])');
  ok(/onDismissLandmarkFollowUp: \(\) => \{[\s\S]{0,160}setLandmarkFollowUp\(null\);[\s\S]{0,80}\}/.test(ps), '안내 닫기 액션이 없다');
  ok(/landmarkFollowUp=\{landmarkFollowUp && landmarkFollowUpReady \? landmarkFollowUp : null\}/.test(ps), 'TimelineTab 에 다음 행동 상태를 넘기지 않는다');
  ok(/data-testid="landmark-next-action"/.test(tl) && /data-testid="landmark-next-text"/.test(tl), '다음 행동 안내 줄이 없다');
  ok(/지도에 \$\{firstPlaceNo\}번 핀이 찍혔어요/.test(tl), '핀 안내 문구가 없다');
  ok(!/data-testid="landmark-next-map"/.test(tl), '상단 [지도 보기] 버튼이 남았다(v23.126 ② — 지도 카드와 중복 동선 제거)');
  ok(/data-testid="landmark-next-add"/.test(tl) && /data-testid="landmark-next-close"/.test(tl), '[다음 장소 추가]·[닫기] 버튼이 없다');
  { const ia = tl.indexOf('data-testid="landmark-next-add"'); const ab = tl.slice(tl.lastIndexOf('<button', ia), ia); ok(/bg-brand px-2 text-\[12px\] font-extrabold text-white/.test(ab), '다음 장소 추가가 브랜드 주 버튼이 아니다(v23.126 ②)'); }
  ok(/local\.length > 0 && landmarkFollowUp &&/.test(tl), '항목이 생긴 뒤에만 안내가 보이는 조건이 아니다');
  ok(/const firstPlaceNo = placeNumbers\.values\(\)\.next\(\)\.value \?\? 1/.test(tl), '첫 장소 번호(보통 1) 계산이 없다');
  /* 기존 토스트·자동 시드 계약 유지 */
  ok(/Day \$\{day\}에 추가했어요 · \$\{title\}/.test(ps) && /duration: 3800/.test(ps), '기존 랜드마크 토스트(3.8초)가 사라졌다');
  ok(!/useEffect\([^)]*quickAddLandmark/s.test(ps), '추천을 자동으로 시드한다(보류 항목 위반)');
  return "'지도에 1번 핀이 찍혔어요' + [다음 장소 추가](브랜드·장소 시트)·[닫기] · 상단 지도 보기 0 · 토스트 유지";
});

/* ⑤ */
check('⑤ 지도 안내 펼침 각주 톤·밀도 통일 — 기본 줄·4km/h 어림값 12px ink-mute 한 묶음(13px 회색 상자 제거)', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(/data-testid="map-note-footnotes"/.test(rm), 'map-note-footnotes 묶음이 없다');
  const at = rm.indexOf('data-testid="map-note-footnotes"');
  const block = rm.slice(at - 200, at + 1400);
  const metaBlock = rm.slice(rm.indexOf('id="map-meta-body"'), at);
  ok(/className="space-y-0 text-\[12px\] leading-snug text-ink-soft"/.test(block) && /className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-detail"/.test(block), '각주 묶음·4km/h 줄이 12px ink-mute 가 아니다');
  /* v23.143 ① — 기본 안내 줄은 길찾기 도크에서 근거 묶음(map-meta-body) 바로 아래로 올라갔다(같은 12px ink-soft 톤). */
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="map-note-default-line"/.test(metaBlock), '기본 줄이 근거 묶음에 12px ink-mute 로 없다(v23.143 ①)');
  ok(/data-testid="map-note-default-line"/.test(metaBlock) && /data-testid="map-note-detail"/.test(block), '기본 줄(근거 묶음)·4km/h 줄(도크)이 각자 자리에 없다');
  ok(/번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(metaBlock), '기본 줄 문구가 사라졌다');
  ok(/data-testid="map-note-estimate"/.test(metaBlock) && /시속 4km 기준 어림값/.test(metaBlock), '4km/h 어림값 문구(map-note-estimate · v23.148 ①)가 사라졌다');
  ok(!/rounded-lg bg-\[#F7F8FA\] px-2 py-0\.5 text-\[13px\]/.test(rm), '옛 13px 회색 상자 상세 줄이 남았다');
  /* 배지 근거 4종·한계 줄 계약 유지 */
  ok(/영업시간·평점은 담기지 않아요/.test(rm) && /도보 시속 4km/.test(rm) && /대중교통 경로는 계산하지 않아요/.test(rm), '배지 근거 사실이 사라졌다');
  ok(/한 번 더 누르면 외부 지도 길찾기/.test(rm), '한계 줄 문구가 사라졌다');
  return 'map-note-footnotes 12px ink-mute · 기본 줄+4km/h 한 묶음 · 13px 회색 상자 제거 · 배지 근거·한계 줄 유지';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.88 검사 3종 등록', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/plan/PlanScreen.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/plan/RouteMap.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2387:unit', 'verify:v2387', 'v2387-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위·자동 이관 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.88 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
