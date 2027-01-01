/**
 * v23.74 단위 검증 — v23.73 3자 외부 평가의 지적을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.74 / v23.74)
 *   ② 샘플 견본 모달 CTA 축약 — '무료로 써 보기'(Sparkles 아이콘 유지 · flex 1/1.5 나란히 · 실결제 0)
 *   ③ 게스트 저장 시트 안내 일원화 — Google 버튼 위 한 줄(guest-sheet-login-note)이 카카오 고지까지 겸하고
 *      하단 별도 상자(guest-sheet-kakao)는 제거 · 자동 이관 약속 0
 *   ④ 빈 일정 Day 탭 마이크로 안내(day-tab-empty-guide) — 항목 0일 때만 · 날짜별 타임라인 안내
 *   ⑤ 해외 장소 메모 예시 형식 — placeholder '예) 영업시간 10:00–22:00 · 평점 4.5' · 힌트에 예시 병기
 *   ⑥ 페이월 CTA '결제 없이 30일 체험 켜기' · '실결제·자동 전환 없음' 칩·'정식 요금은 출시 때 따로 안내' 유지
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.74 검사 3종 등록
 *
 *   npm run verify:v2374:unit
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
  ok(BUILD_TAG === 'v23.194', BUILD_TAG);
  ok(pkg.version === '0.8.194', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check("② 샘플 견본 모달 CTA — '결제 없이 30일 체험 켜기'(v23.110 ①) · Sparkles 아이콘 · 닫기와 나란히 · 실결제 0", () => {
  const sp = code('src/components/plan/SamplePreviewSheet.tsx');
  const tryAt = sp.indexOf('data-testid="sample-preview-try-pass"');
  ok(tryAt > 0, 'sample-preview-try-pass 버튼이 없다');
  const btn = sp.slice(tryAt - 700, tryAt + 400);
  ok(/tr\('결제 없이 30일 체험 켜기'/.test(btn) && !/무료로 써 보기/.test(btn), "CTA 문구가 '결제 없이 30일 체험 켜기'(v23.110 ①)가 아니다");
  ok(!/팀 패스 무료로 써 보기/.test(sp), "예전 '팀 패스 무료로 써 보기' 문구가 남았다");
  ok(/<Sparkles size=\{14\} \/>/.test(btn), 'Sparkles 아이콘이 사라졌다');
  ok(/flex min-h-\[40px\] flex-\[1\.7\]/.test(btn), 'CTA 가 닫기 옆 flex-[1.7] 40px 버튼이 아니다(v23.115 견본 flex 1.5→1.7 · v23.126 구계약 갱신)');
  ok(!/purchase\(|결제하기|카드 등록/.test(sp), '실결제·카드 흐름이 생겼다');
  return "'✨ 결제 없이 30일 체험 켜기' · 닫기(flex-1) 옆 flex-[1.5] 40px · 실결제 0";
});

/* ③ */
check('③ 게스트 저장 시트 안내 일원화 — Google 위 한 줄이 카카오 고지까지 겸하고 하단 상자는 제거', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(!/data-testid="guest-sheet-kakao"/.test(g), '하단 카카오 고지 상자(guest-sheet-kakao)가 남았다');
  const noteAt = g.indexOf('data-testid="guest-sheet-google-track"');
  const googleAt = g.indexOf('data-testid="guest-sheet-link-google"');
  ok(noteAt > 0, 'guest-sheet-google-track 가 없다');
  ok(googleAt > noteAt && googleAt - noteAt < 1600, '통합 안내가 Google 로그인 버튼 바로 위가 아니다');
  const note = g.slice(noteAt - 300, noteAt + 2600);
  ok(/Google은 백업 없이 1탭으로 이어져요/.test(note), '이관되지 않는다는 안내가 없다');
  ok(/카카오는 새 계정/.test(note), '카카오 새 계정 고지가 없다');
  /* v23.83 ② — 복원 필요 문장은 초록 카드(steps-note) 한 곳이 맡는다. 로그인 고지는 이관 없음만. */
  ok(!/복원해야 이 계정에 남아요/.test(note), '로그인 고지가 복원 문장을 되풀이한다');
  ok(!/자동으로 옮|자동 이관/.test(g), '자동 이관을 약속하고 있다(보류 항목)');
  ok((g.match(/카카오/g) ?? []).length >= 2, '카카오 안내가 통합 한 줄·버튼 밖에 없다');
  return 'Google 위 한 줄 = 이관 없음 + 카카오 새 계정 + 백업 복원 · 하단 상자 0';
});

/* ④ — v23.80 ① 계약 갱신: 빈 일정에서 Day 탭 안내 줄을 걷어내고(3자 공통 밀도 정리), 안내는 빈 카드 설명으로 흡수 */
check('④ 빈 일정 Day 탭 안내 정리(v23.80) — 별도 안내 줄 제거 · 빈 카드 설명에 날짜별 타임라인 흡수', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  const i18n = code('src/lib/i18n.ts');
  ok(!ps.includes('data-testid="day-tab-empty-guide"'), 'day-tab-empty-guide 가 아직 있다');
  ok(!ps.includes('날짜 탭을 누르면'), 'Day 탭 안내 문구가 아직 있다');
  ok(/'timeline\.emptyBody': \{ ko: '장소를 담으면 날짜별 시간순 타임라인이 만들어져요\.'/.test(i18n), '빈 카드 설명에 날짜별 타임라인 안내가 없다');
  return '별도 Day 탭 안내 줄 0 · 빈 카드 설명 = 날짜별 시간순 타임라인';
});

/* ⑤ */
check("⑤ 해외 장소 메모 예시 형식 — placeholder '예) 영업시간 10:00–22:00 · 평점 4.5' · 힌트에 예시 병기", () => {
  const sheet = code('src/components/plan/PlaceSheet.tsx');
  const memoAt = sheet.indexOf('id="place-memo"');
  ok(memoAt > 0, '메모 입력칸(#place-memo)이 없다');
  const memoBlock = sheet.slice(memoAt, memoAt + 900);
  ok(/overseasSearch\s*\?\s*tr\('예\) 영업시간 10:00–22:00 · 평점 4\.5'/.test(memoBlock), '해외일 때 메모 placeholder 예시가 없다');
  ok(/예\) 웨이팅 30분, 2층 창가 자리/.test(memoBlock), '국내 메모 placeholder 가 사라졌다');
  const hintAt = sheet.indexOf('data-testid="place-memo-overseas-hint"');
  ok(hintAt > 0, 'place-memo-overseas-hint 가 없다');
  const hint = sheet.slice(hintAt - 200, hintAt + 900);
  ok(/예: 영업시간 10:00–22:00, 평점 4\.5/.test(hint), '힌트에 예시 형식이 없다');
  ok(/현지어 주소/.test(hint) && /기사님께 보여주기/.test(hint), '현지어 주소 활용 안내가 사라졌다');
  ok(!/fetch\(|apiKey|key=/.test(hint), '유료 API·외부 호출이 붙었다');
  return "placeholder 예시 · 힌트 '예: 영업시간 10:00–22:00, 평점 4.5' · 국내 placeholder 유지";
});

/* ⑥ */
check("⑥ 페이월 CTA '결제 없이 30일 체험 켜기' · '실결제·자동 전환 없음' 칩·'정식 요금은 출시 때 따로 안내' 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\('(결제 없이 30일 체험 켜기|결제 없이 30일 체험 켜기)'/.test(pro), "CTA 라벨이 '결제 없이 30일 체험 켜기'가 아니다");
  ok(!/베타 기간 무료로 써 보기/.test(pro), '옛 CTA 라벨이 남았다');
  ok(/data-testid="pro-trial-start"/.test(pro) && /onClick=\{startTrial\}/.test(pro), 'CTA 가 체험 시작에 연결되지 않았다');
  ok(/실결제·자동 전환 없음/.test(pro), "'실결제·자동 전환 없음' 칩이 사라졌다");
  ok(/누르면 바로 켜져요/.test(pro), '고지가 누른 뒤 동작을 말하지 않는다(v23.99)');
  ok(/const startTrial = \(\) => \{/.test(pro), '무료 체험 시작 동작이 없다');
  ok(!/purchase\(|결제하기|카드 등록/.test(pro), '실결제·카드 흐름이 생겼다');
  return "CTA = 결제 없이 30일 체험 켜기 · 칩 유지 · 고지 유지 · 실결제 0";
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.74 검사 3종 등록', () => {
  const files = [
    'src/components/plan/SamplePreviewSheet.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/plan/PlanScreen.tsx',
    'src/components/plan/PlaceSheet.tsx',
    'src/components/ProModal.tsx',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2374:unit', 'verify:v2374', 'v2374-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.74 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
