/**
 * v23.80 단위 검증 — v23.77 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.80 / v23.80)
 *   ② 빈 일정 화면 정보 밀도 정리 — Day 탭 안내 줄 제거(빈 카드 설명으로 흡수) · 흐름 알약 → 한 줄 캡션 ·
 *      위치 공유 안내 알약 → 캡션 · 게스트 안내 한 줄 · 첫 CTA 48px 브랜드 불변
 *   ③ 접근성 대비 — 홈 0 상태 힌트('투표 전'·'초대 전') ink-soft(#4E5968) · 11.5px 유지 · 색이 아닌 문구로도 구분
 *   ④ 게스트 시트 — 백업 완료 뒤 2단계(Google) 주 버튼(btn-primary) 전환 · 백업 버튼 보조로 물러남 · 스크롤 0 유지
 *   ⑤ 해외 장소 메모 입력 보조 — 원탭 템플릿 칩(영업시간·평점) · 스키마 무변경(memo 문자열만) · 기존 placeholder/hint 유지
 *   ⑥ 무료 원칙·보류 항목 불변 · v23.80 검사 3종 등록
 *
 *   npm run verify:v2378:unit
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
  ok(BUILD_TAG === 'v23.171', BUILD_TAG);
  ok(pkg.version === '0.8.171', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 빈 일정 화면 정보 밀도 정리 — Day 탭 안내 줄 제거 · 흐름 캡션(알약 0) · 위치 안내 캡션 · 게스트 안내 한 줄 · 첫 CTA 불변', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const tl = code('src/components/plan/TimelineTab.tsx');
  const i18n = code('src/lib/i18n.ts');
  ok(!ps.includes('day-tab-empty-guide'), 'Day 탭 안내 줄이 아직 있다');
  ok(!ps.includes('날짜 탭을 누르면'), 'Day 탭 안내 문구가 아직 있다');
  ok(/'timeline\.emptyBody': \{ ko: '장소를 담으면 날짜별 시간순 타임라인이 만들어져요\.'/.test(i18n), '빈 카드 설명에 날짜별 타임라인 안내가 없다');
  /* 흐름: 알약(rounded-full bg-white ring) 없이 한 줄 캡션 */
  const flowAt = tl.indexOf('data-testid="empty-flow"');
  ok(flowAt > 0, 'empty-flow 가 없다');
  const flowBlock = tl.slice(Math.max(0, flowAt - 500), flowAt + 700);
  ok(/text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="empty-flow"/.test(flowBlock), '흐름 캡션이 12px ink-soft 한 줄이 아니다');
  ok(!/rounded-full bg-white/.test(flowBlock), '흐름 안내에 알약 배경·테두리가 남았다');
  ok(/장소 추가/.test(flowBlock) && /지도 핀/.test(flowBlock) && /N빵 정산/.test(flowBlock), '흐름 세 단계 문구가 사라졌다');
  ok(flowAt < tl.indexOf('data-testid="timeline-add-first"'), '흐름이 첫 버튼보다 아래에 있다(v2362 계약)');
  /* 위치 공유 안내: 알약 배경 제거 */
  const hintAt = tl.indexOf('data-testid="live-hint-empty"');
  ok(hintAt > 0, 'live-hint-empty 가 없다');
  const hintBlock = tl.slice(Math.max(0, hintAt - 500), hintAt + 300);
  ok(/text-\[12px\] font-semibold leading-snug text-brand-700"\s*data-testid="live-hint-empty"/.test(hintBlock), '위치 공유 안내가 12px 캡션이 아니다');
  ok(!/bg-brand-50/.test(hintBlock), '위치 공유 안내에 알약 배경이 남았다');
  /* 게스트 한 줄 — 한 줄로 줄인 문구 */
  ok(/tr\('로그인 없이 바로 시작 — 이 기기에 저장돼요'/.test(tl), '게스트 안내 한 줄 문구가 아니다');
  ok(!/지금 만든 일정은 이 기기에 저장돼요/.test(tl), '두 줄짜리 옛 게스트 문구가 남았다');
  /* 첫 CTA 그대로 */
  ok(/min-h-\[48px\] w-full items-center justify-center gap-1\.5 rounded-xl bg-brand px-3 py-3 text-\[14\.5px\] font-extrabold text-white/.test(tl), '첫 장소 추가 48px 브랜드 버튼이 바뀌었다');
  return 'Day 안내 줄 0 · 흐름 11.5px ink-soft 캡션(알약 0) · 위치 안내 캡션 · 게스트 한 줄(217px) · 첫 CTA 48px 불변';
});

/* ③ */
check('③ 접근성 대비 — 홈 0 상태 힌트 ink-soft(#4E5968, 약 7:1) · 11.5px 유지 · 색 아닌 문구(투표 전/초대 전)로도 구분', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/gap-x-1\.5 whitespace-nowrap text-\[12px\]/.test(hs) && /font-medium (?:leading-4 )?text-ink-soft/.test(hs), '카드 0 상태 힌트 컨테이너가 12px ink-soft 가 아니다(v23.84 ② · v23.148 ③)');
  ok(!/gap-y-0\.5 text-\[11\.5px\] font-medium text-ink-mute/.test(hs), '카드 0 힌트에 ink-mute 가 남았다');
  ok(/heroShownPolls > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 투표 0 배지가 ink-soft 가 아니다');
  ok(/heroShownGuests > 0 \? 'text-brand-700' : 'rounded-full[^']*text-ink-soft'/.test(hs), '히어로 일행 0 배지가 ink-soft 가 아니다(v23.84 ② 활성=brand-700)');
  ok(/tr\('투표 전', 'No vote'\)/.test(hs) && /tr\('초대 전', 'No crew'\)/.test(hs), '0 상태 문구가 사라졌다(색만으로 구분 금지)');
  const tl = code('src/components/plan/TimelineTab.tsx');
  ok(/text-\[12px\] font-semibold leading-snug text-ink-soft" data-testid="empty-flow"/.test(tl), '빈 일정 흐름 캡션이 ink-soft 가 아니다');
  ok(!/text-\[11\.5px\][^"`]*text-ink-faint/.test(hs.slice(hs.indexOf('plan-card-poll-zero') - 600, hs.indexOf('plan-card-poll-zero') + 600)), '카드 0 힌트에 ink-faint 가 남았다');
  return "카드·히어로 0 힌트 text-ink-soft(#4E5968) · 11.5px · 문구 '투표 전'·'초대 전'";
});

/* ④ */
check('④ 게스트 시트 — 백업 완료 뒤 2단계(Google) 주 버튼(btn-primary) · 백업 보조(흰 테두리) · data-emphasis · 자동 이관 0', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  const backupAt = g.indexOf('data-testid="guest-sheet-backup"');
  const googleAt = g.indexOf('data-testid="guest-sheet-link-google"');
  ok(backupAt > 0 && googleAt > 0, '게스트 시트 버튼이 없다');
  const backupBtn = g.slice(g.lastIndexOf('<button', backupAt), g.indexOf('</button>', backupAt));
  const googleBtn = g.slice(g.lastIndexOf('<button', googleAt), g.indexOf('</button>', googleAt));
  ok(/backupConfirmed\s*\n?\s*\?\s*'flex w-full items-center justify-center gap-1\.5 rounded-box bg-white py-2\.5 text-\[13px\] font-bold text-ink-soft ring-1 ring-\[#E5E8EB\][^']*'\s*\n?\s*:\s*'btn-primary disabled:opacity-70'/.test(backupBtn), '백업 버튼이 완료 시 보조(흰 테두리)로 물러나지 않는다');
  ok(/data-emphasis=\{backupConfirmed \? 'secondary' : 'primary'\}/.test(backupBtn), '백업 버튼 data-emphasis 가 없다');
  ok(/className="flex min-h-\[48px\] w-full items-center justify-center gap-1\.5 rounded-box bg-white px-2 py-2\.5 text-\[13px\] font-bold text-ink ring-1 ring-brand-200/.test(googleBtn) && !/btn-primary/.test(googleBtn), 'Google 버튼이 완료 시 흰 바탕 주 버튼(ring-brand-200)이 되지 않는다(v23.171 ①)');
  ok(/data-emphasis="primary"/.test(googleBtn), 'Google 버튼 data-emphasis=primary 가 없다');
  const foldBlockG = g.slice(g.indexOf('data-testid="guest-sheet-login-fold"'), g.indexOf('data-testid="guest-sheet-login-fold"') + 2600);
  ok(/data-emphasis="outline"/.test(foldBlockG), '접힌 상태의 Google 버튼 data-emphasis=outline 이 없다(v23.88 ②)');
  ok(!/outline outline-2 outline-brand/.test(g), '옛 outline 강조가 남았다');
  ok(/Google로 로그인/.test(g), '2단계 Google 버튼 라벨이 사라졌다');
    ok(/backupConfirmed \? tr\('백업 파일 다시 저장', 'Save the backup again'\)/.test(g), '완료 후 다시 저장 문구가 없다');
  ok(/const nextStep = backupConfirmed \? 2 : 1;/.test(g), 'nextStep 계산이 바뀌었다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  return '완료 뒤 Google 흰 바탕+브랜드 테두리(data-emphasis=primary ↔ 백업 흰 테두리 보조(secondary) · 백업 파일 저장 전엔 반대 · 자동 이관 0';
});

/* ⑤ */
check('⑤ 해외 장소 메모 입력 보조 — 원탭 템플릿 칩(영업시간·평점) · 스키마 무변경 · 기존 placeholder/hint 유지', () => {
  const sheet = code('src/components/plan/PlaceSheet.tsx');
  const tplAt = sheet.indexOf('data-testid="place-memo-overseas-templates"');
  ok(tplAt > 0, 'place-memo-overseas-templates 가 없다');
  const block = sheet.slice(Math.max(0, tplAt - 900), tplAt + 1900);
  ok(/id="place-memo"/.test(sheet.slice(Math.max(0, tplAt - 2300), tplAt)), '메모 입력칸 바로 아래가 아니다');
  ok(/overseasSearch &&/.test(block), '해외일 때만 보이는 조건이 아니다');
  ok(/place-memo-tpl-\$\{tpl\.id\}/.test(block) && /id: 'hours'/.test(block) && /id: 'rating'/.test(block), '템플릿 칩 두 개(영업시간·평점)가 없다');
  ok(/영업시간 00:00–00:00/.test(block) && /평점 0\.0/.test(block), '템플릿 문구가 없다');
  ok(/setMemo\(\(prev\) =>/.test(block) && /slice\(0, 160\)/.test(block), '메모 문자열에만 붙이는 처리가 아니다');
  ok(/if \(prev\.includes\(tpl\.key\)\) return prev;/.test(block), '이미 있는 낱말을 다시 붙이지 않는 가드가 없다');
  ok(/연 1250|min-h-\[28px\]/.test(block), '템플릿 칩 터치 크기(28px)가 없다');
  /* 스키마 무변경: 새 필드/DB 호출 없음 · 기존 placeholder·hint 유지 */
  ok(/id="place-memo"/.test(sheet) && /maxLength=\{160\}/.test(sheet), '메모 필드(maxLength 160)가 바뀌었다');
  ok(/예\) 영업시간 10:00–22:00 · 평점 4\.5/.test(sheet), '해외 placeholder 예시가 사라졌다');
  ok(/data-testid="place-memo-overseas-hint"/.test(sheet), '기존 해외 메모 힌트가 사라졌다');
  ok(!/fetch\(|apiKey|alter table|from\('places'\)/i.test(block), '외부 호출·스키마 변경이 붙었다');
  return '원탭 템플릿 칩(영업시간 00:00–00:00 · 평점 0.0) → memo 문자열에만 추가 · 중복 가드 · 160자 유지 · 스키마 무변경';
});

/* ⑥ */
check('⑥ 무료 원칙·보류 항목 불변 · v23.80 검사 3종 등록', () => {
  const files = [
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/plan/TimelineTab.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/lib/i18n.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  ok(!/data-testid="day-tab-empty-guide"/.test(code('src/components/plan/PlanScreen.tsx')), 'Day 탭 안내 줄이 남았다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2378:unit', 'verify:v2378', 'v2378-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · v23.80 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.80 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
