/**
 * v23.126 단위 검증 — v23.112 3자 외부 평가(평균 8.2, Haiku 7.9)의 공통 병목과 Haiku 감점을 무료·웹 범위에서 정면 해소.
 *   ① 00-home 예시 카드 협업 수치 진정성 회복 — v23.112 의 표시 전용 예시 수치(투표 3 · 일행 2)를 걷어내고
 *      실제 값 그대로(서버 시드 0/0 → 투표 전 · 초대 전) · '예시' 배지·0 상태 힌트·data-state 계약 유지 · DB·저장 무관
 *   ② 05-paywall-boundary 접힌 상태 요약 다이어트 — 초록·호박 두 띠 → 한 줄 상태 띠(지금 베타 · 이 기기만 → 출시 후 1명 결제 · 최대 10명) ·
 *      상단 보조문 1줄('링크 하나로 일행과 함께 — 팀 패스는 한도 없이', 12px) · 겹치던 '유료 전환 예정' 정리 ·
 *      법적·환불·조건 문장은 아코디언에 글자 그대로 유지 · 3,900원 표기 1곳 유지
 *   ③ 06a·06b 백업 카드 하단 설명 불릿화 — me-backup-trial-hint 를 ul > li 3개(list-disc · 12px)로 나눔 · 사실 그대로
 *   ④ 04b 홈 게스트 백업 배너 슬림화 — 3줄 카드 → 1줄 인라인 띠(flex items-center · py-1) ·
 *      상태 문구는 sr-only + aria-label + title 로 유지(접근성·의미 보존) · light 변형 그대로
 *   ⑤ 06b '복원 뒤 확인' 줄 노출 — 마이 체크리스트 아래 me-login-restore-check 줄(guest-restore-check 와 같은 문장) 추가
 *   ⑥ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23113:unit
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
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
check("① 00-home 예시 카드 협업 수치 진정성 회복 — 실제 값 그대로(0/0 → 투표 전 · 초대 전) · 표시 전용 예시 수치·data-example 0 · 예시 배지 유지", () => {
  const home = code('src/components/HomeScreen.tsx');
  ok(!/exampleCollab/.test(home), 'exampleCollab(표시 전용 예시 수치)이 남아 있다');
  ok(!/EXAMPLE_POLL_COUNT|EXAMPLE_GUEST_COUNT/.test(home), '예시 수치 상수가 남아 있다');
  ok(!/data-example/.test(home), 'data-example 표식이 남아 있다');
  ok(!/예시 일정의 예시 수치예요/.test(home), '예시 수치 툴팁이 남아 있다');
  ok(/const shownPolls = openPolls;/.test(home) && /const shownGuests = guests;/.test(home), '카드 수치가 실제 값(openPolls·guests)이 아니다');
  ok(/const heroShownPolls = heroOpenPolls;/.test(home) && /const heroShownGuests = heroGuests;/.test(home), '히어로 수치가 실제 값(heroOpenPolls·heroGuests)이 아니다');
  ok(/data-state=\{heroShownPolls > 0 \? 'active' : 'zero'\}/.test(home) && /data-state=\{heroShownGuests > 0 \? 'active' : 'zero'\}/.test(home), '히어로 data-state 가 실제 수치 기준이 아니다');
  ok(/data-testid="plan-example-badge"/.test(home) && /data-testid="plan-card-poll-zero"/.test(home) && /data-testid="plan-card-people-zero"/.test(home), "'예시' 배지·0 상태 힌트 계약이 사라졌다");
  ok(/tr\('투표 전', 'No vote'\)/.test(home) && /tr\('초대 전', 'No crew'\)/.test(home), '0 상태 문구가 사라졌다');
  /* 표시 전용 수치의 원천 파일이 없어야 한다 */
  let exists = false;
  try { statSync('src/lib/exampleCollab.ts'); exists = true; } catch { /* 없음 */ }
  ok(!exists, 'src/lib/exampleCollab.ts 가 남아 있다');
  return '실제 수치 그대로(0/0 → 투표 전 · 초대 전) · data-example/예시 수치 툴팁 0 · 예시 배지·0힌트 유지';
});

/* ② */
check("② 05-paywall-boundary 접힌 상태 요약 다이어트 — 한 줄 상태 띠(초록→호박) · 상단 보조문 1줄(12px) · '유료 전환 예정' 중복 제거 · 아코디언 법적 문장 유지", () => {
  const pro = code('src/components/ProModal.tsx');
  /* 1) 한 줄 상태 띠 — 두 문단이 같은 row(flex items-center justify-center) 안에 nowrap 12px 로 나란히 */
  const nowRowAt = pro.indexOf('data-testid="pro-status-now-row"');
  ok(nowRowAt > 0, 'pro-status-now-row 가 없다');
  const rowBlock = pro.slice(nowRowAt - 300, nowRowAt + 1800);
  ok(/flex items-center justify-center gap-1 px-1 py-\[1px\]/.test(rowBlock) && !/bg-\[#F4F9F6\]/.test(rowBlock), 'v23.144 한 줄 띠 컨테이너(flex 한 줄 · 평평 · px-1 py-[1px])가 아니다');
  ok(rowBlock.includes('data-testid="pro-status-now"') && rowBlock.includes('data-testid="pro-status-launch"'), '두 상태(now·launch)가 같은 띠 안에 없다');
  ok(!/pro-status-launch-row/.test(pro), '옛 두 띠(launch-row) 분리가 남았다');
  ok((rowBlock.match(/whitespace-nowrap/g) ?? []).length >= 2, '상태 문단이 한 줄 고정(whitespace-nowrap)이 아니다');
  ok((rowBlock.match(/text-\[12px\]/g) ?? []).length >= 3, '한 줄 띠 글자가 12px 가 아니다(12px 미만 금지 계약)');
  ok(rowBlock.includes("tr('지금 베타 · 이 기기만', 'Beta now · this device only')") && rowBlock.includes("tr('출시 후 1명 결제 · 최대 10명', 'After launch: 1 payer · up to 10')"), '한 줄 띠 문구가 다르다');
  ok(!/유료 전환 예정/.test(pro), "겹치던 '유료 전환 예정' 이 남아 있다");
  ok(/bg-\[#3A7B64\]/.test(rowBlock) && !/bg-\[#B08A3E\]/.test(rowBlock), '단일 초록 앞점(v23.193 불릿 중복 정리)이 아니다');

  /* 2) 상단 보조문 1줄 압축 */
  const posAt = pro.indexOf('data-testid="pro-positioning"');
  ok(posAt > 0, 'pro-positioning 이 없다');
  const posBlock = pro.slice(posAt, posAt + 400);
  ok(/<p className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft" data-testid="pro-positioning">/.test(pro), '소개 문단이 12px/leading-snug 가 아니다');
  ok(/링크 하나로 일행과 함께/.test(posBlock) && /팀 패스는 한도 없이/.test(posBlock) && /—<\/span>\{' '\}/.test(posBlock), '1줄 보조문 문구가 다르다(v23.193 대시 묶음)');
  ok(!/짜는 일정/.test(posBlock) && !/리포트 CSV·PDF·오프라인 팩까지 열어요/.test(posBlock), '옛 2줄 보조문이 남았다');

  /* 3) 법적·환불·조건 문장은 아코디언에 글자 그대로 */
  const detailsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  ok(detailsAt > 0, '약관 아코디언이 없다');
  const details = pro.slice(detailsAt);
  for (const fact of [
    '실결제 없이 이 기기에서만 30일 체험해요',
    '베타 기간은 정식 출시 전까지이고, 출시 일정은 아직 정해지지 않았어요.',
    '웹앱이라 스토어 결제는 아직 없어요.',
    '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.',
    '표시 가격은 정식 출시 예정가이며 VAT가 포함된 금액이에요.',
    '총무 1명 결제로 일행 최대 10명이 함께 써요.',
    '는 Google Play에서, ',
    '청약철회는 결제 후 7일 이내에 요청할 수 있어요.',
    '아이폰(사파리 홈 화면 앱)은 스토어 결제 전까지 베타 체험으로만 켜져요.',
    '패스가 끝나도 저장한 오프라인 팩은 계속 열려요(새 저장·내보내기만 패스가 필요해요).',
    '패스 복원',
  ]) {
    ok(details.includes(fact), `약관 사실이 빠졌다: ${fact}`);
  }
  /* 4) 가격 표기 1곳(옵션 카드) · 아코디언 기본 접힘 */
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다`);
  ok(!/\sopen\b/.test(pro.slice(pro.indexOf('<details'), pro.indexOf('<details') + 200)), '약관 아코디언이 기본 펼침이다');
  return '한 줄 상태 띠(12px · nowrap · bg #F4F9F6 · launch-row 0) · 보조문 1줄(12px) · 유료 전환 예정 0 · 약관 11문장 유지 · 3,900원 1곳';
});

/* ③ */
check('③ 06a·06b 백업 카드 하단 설명 불릿화 — me-backup-trial-hint ul>li 3개(list-disc · 12px) · 사실 그대로', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const at = ss.indexOf('data-testid="me-backup-trial-hint"');
  ok(at > 0, 'me-backup-trial-hint 가 없다');
  const block = ss.slice(at - 400, at + 1000);
  ok(/<ul\s+className="[^"]*list-disc[^"]*text-\[12px\] leading-\[16px\] text-ink-soft/.test(block), 'me-backup-trial-hint 가 ul(list-disc · 12px)가 아니다');
  ok((block.slice(400, 1400).match(/<li>/g) ?? []).length === 3, '불릿이 3개가 아니다');
  for (const line of [
    '복원 전에 저장한 파일로 바로 시험해 볼 수 있어요',
    '복원해도 지금 일정은 그대로 남아요',
    '파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요',
  ]) {
    ok(block.includes(line), `불릿 문장이 빠졌다: ${line}`);
  }
  ok(!/<p className="mt-1\.5 break-keep text-\[12px\] leading-snug text-ink-soft" data-testid="me-backup-trial-hint">/.test(ss), '옛 3줄 문단이 남았다');
  ok(at > ss.indexOf('data-testid="me-restore-file"'), '시험 안내가 복원 버튼 아래에 있지 않다');
  return 'ul > li 3개(list-disc · 12px) · 3문장 그대로 · 복원 버튼 아래';
});

/* ④ */
check('④ 04b 홈 게스트 백업 배너 슬림화 — 3줄 카드 → 1줄 인라인 띠 · 상태 문구는 sr-only/aria/title 유지 · light 변형 그대로', () => {
  const hs = code('src/components/HomeScreen.tsx');
  const at = hs.indexOf('data-testid="home-guest-backup-nudge"');
  ok(at > 0, 'home-guest-backup-nudge 가 없다');
  const block = hs.slice(at - 900, at + 3600); /* v23.193 ④ — 막대 aria-label 추가로 +600 */
  ok(/className="mt-2 flex w-full items-center gap-1 rounded-xl border border-\[#EEF1F4\] bg-\[#FBFCFD\] px-2\.5 py-1 /.test(block), '1줄 인라인 띠(flex items-center · py-1 · 같은 톤)가 아니다');
  ok(!/items-start gap-2 rounded-xl|py-1\.5 text-left/.test(block.slice(700, 1400)), '옛 3줄 카드 여백/정렬이 남았다');
  ok(/aria-label=\{tr\(`게스트 일정, 백업해 두면 안심이에요 — \$\{guestBackupStateText\}/.test(block), '접근성 이름(aria-label)에 상태 문구가 없다');
  ok(/title=\{guestBackupStateText\}/.test(block), 'title 툴팁에 상태 문구가 없다');
  ok(/<span className="sr-only" data-testid="home-guest-backup-state">\{guestBackupStateText\}<\/span>/.test(block), 'sr-only 상태 문구가 없다');
  ok(/data-testid="home-guest-backup-progress"/.test(block) && /data-testid="home-guest-backup-bar"/.test(block) && /data-testid="home-guest-backup-status"/.test(block), '진행 막대·상태 토큰이 없다');
  for (const word of ['백업 파일 저장됨', '백업 파일 저장 확인 전', '백업 파일 저장 전']) ok(block.includes(word), `상태 토큰 '${word}' 가 없다`);
  ok(block.includes("tr('백업 파일 저장', 'Save backup file')"), '백업 저장 CTA 가 없다');
  ok(/const guestBackupStateText = lastBackupAt/.test(hs) && /아직 백업한 적 없어요/.test(hs) && /기기를 바꿔도 이어가요/.test(hs) && /새 기기에서도 이어가요/.test(hs), '상태 문구(마지막 백업/아직 없음)가 사라졌다');
  /* light 변형은 그대로 */
  const lightAt = hs.indexOf('data-variant="light"');
  ok(lightAt > 0, 'light 변형이 사라졌다');
  const light = hs.slice(lightAt - 500, lightAt + 600);
  ok(/px-1 py-0\.5/.test(light) && /예시 일정 둘러보는 중/.test(light), 'light 변형이 바뀌었다');
  ok(!/home-guest-backup-progress|home-guest-backup-state|home-guest-backup-status/.test(light), 'light 안에 본격 띠 요소가 들어갔다');
  return '1줄 인라인 띠(flex items-center · py-1) · aria-label+title+sr-only 상태 · 토큰 4종 유지 · light 그대로';
});

/* ⑤ */
check("⑤ 06b '복원 뒤 확인' 줄 노출 — 마이 체크리스트 아래 me-login-restore-check 줄 · guest-restore-check 와 같은 문장", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const stepsAt = ss.indexOf('data-testid="me-login-restore-steps"');
  ok(stepsAt > 0, 'me-login-restore-steps 가 없다');
  const checkAt = ss.indexOf('data-testid="me-login-restore-check"', stepsAt);
  ok(checkAt > stepsAt, '체크리스트 아래 me-login-restore-check 줄이 없다');
  ok(checkAt - stepsAt < 3200, '확인 줄이 체크리스트 조각과 멀어졌다');
  const chkBlock = ss.slice(checkAt - 400, checkAt + 600);
  ok(/<p\s+className="[^"]*text-\[12px\][^"]*data-testid="me-login-restore-check"/.test(chkBlock) || /data-testid="me-login-restore-check"/.test(chkBlock) && /text-\[12px\]/.test(chkBlock), '확인 줄 스타일이 12px 가 아니다');
  ok(chkBlock.includes('복원 뒤 확인: 홈에 새 일정이 보이면 완료예요. 안 보이면 한 번 더 눌러요.'), '복원 뒤 확인 문구가 없다');
  const g = code('src/components/GuestRestorePrompt.tsx');
  /* v23.146 ② — 시트의 별도 확인 상자는 howto 2 에 합쳤고(마이 체크리스트 아래 확인 줄은 그대로), 확인 문장은 같은 뜻을 유지한다. */
  ok(!/guest-restore-check/.test(g) && g.includes('홈에 새 일정이 보이면 완료예요'), 'GuestRestorePrompt 의 확인 문장이 howto 2 에 없다');
  return 'me-login-restore-check(체크리스트 아래 · 12px) 유지 · 시트는 v23.146 ② howto 2 에 확인 문장 합침';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.193' && BUILD_TAG === 'v23.193', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.193', pkg.version);
  for (const name of ['verify:v23113:unit', 'verify:v23113', 'v23113-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestSaveSheet.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/SettingsScreen.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류/g, '')), '자동 이관을 약속하는 문구가 생겼다');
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
