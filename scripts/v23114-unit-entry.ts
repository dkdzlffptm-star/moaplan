/**
 * v23.126 단위 검증 — v23.113 3자 외부 평가(평균 8.1) 후보 5건을 무료·웹 범위에서 해소.
 *   ① 01-plan-empty 하단 링크 5종 시각 위계 — 보조 3(회색 글자) ↔ 협업 2(브랜드 틴트 알약) 사이 구분점(empty-quick-divider) ·
 *      협업 칩 bg-brand-50 · ring-brand-200 · px-2 · 12px bold brand-700 · 44px 히트 유지
 *   ② 00-home-360 상단 게스트 안내문 1줄 압축 — '예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내' (whitespace-nowrap) ·
 *      전체 문장은 title·aria-label 에 유지 · light 변형의 다른 계약 그대로
 *   ③ 03-map-basic '구글맵 대체' 탭 비활성 시각 강화 — 대체 탭 text-ink-faint · opacity-80 · 회색 ring · '대체' 회색 알약
 *   ④ 05-paywall-boundary '패스에서 열려요' 설명문 1줄 축약 — '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' ·
 *      법적·환불 문장 아코디언 그대로 · 3,900원 1곳 그대로
 *   ⑤ 06b-guest-restore-prompt 안내 텍스트 다이어트 — 본문·확인 줄·노트 축약 · '자동으로 넘어오지 않아요'·'백업 파일에서 복원' 유지 ·
 *      마이 me-login-restore-check 도 같은 문장
 *   ⑥ 버전·서비스워커 일치(0.8.126 / v23.126) · 검사 3종 등록
 *   ⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반
 *
 *   npm run verify:v23114:unit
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
check('① 01-plan-empty 하단 링크 5종 시각 위계 — 보조 3(투명 글자) ↔ 구분점 ↔ 협업 2(브랜드 틴트 알약 · 12px bold · 아이콘) · 44px 히트 유지', () => {
  const tl = code('src/components/plan/TimelineTab.tsx');
  const at = tl.indexOf('data-testid="empty-quick-fill"');
  ok(at > 0, 'empty-quick-fill 이 없다');
  const row = tl.slice(at - 300, at + 5600);
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill', 'empty-invite-chip', 'empty-poll-chip']) {
    ok(row.includes(`data-testid="${id}"`), `${id} 가 보조 칩 줄에 없다`);
  }
  ok(/data-testid="empty-quick-divider"/.test(row), '보조·협업 묶음 사이 구분점(empty-quick-divider)이 없다');
  ok(row.indexOf('empty-quick-divider') < row.indexOf('empty-invite-chip'), '구분점이 협업 칩 뒤에 있다');
  ok(/className="mx-0\.5 inline-block h-3 w-px self-center bg-\[#D5DDE6\]"/.test(row), '구분점 스타일(1×12px 세로선)이 다르다');
  const chip = (id: string) => {
    const i = tl.indexOf(`data-testid="${id}"`);
    return tl.slice(tl.lastIndexOf('<button', i), tl.indexOf('</button>', i));
  };
  for (const id of ['memo-add-empty', 'map-add-place-empty', 'empty-course-fill']) {
    const b = chip(id);
    ok(/text-\[12px\]/.test(b) && /text-ink-soft/.test(b), `${id} 가 12px ink-soft 가 아니다`);
    ok(!/bg-brand-50/.test(b) && !/ring-1/.test(b), `${id} 보조 링크에 브랜드 알약이 생겼다`);
    ok(/after:absolute/.test(b) && /after:-top-\[6px\]/.test(b) && /after:-bottom-\[6px\]/.test(b), `${id} 에 44px 누르는 띠가 없다`);
  }
  for (const id of ['empty-invite-chip', 'empty-poll-chip']) {
    const b = chip(id);
    ok(/text-\[12px\] font-bold text-brand-700/.test(b), `${id} 가 브랜드 글자 칩(12px)이 아니다`);
    ok(/rounded-full bg-brand-50 px-2 /.test(b) && /ring-1 ring-inset ring-brand-200/.test(b), `${id} 가 브랜드 틴트 알약(v23.126 ①)이 아니다`);
    ok(/<UserPlus size=\{11\} \/>|<Vote size=\{11\} \/>/.test(b), `${id} 아이콘이 없다`);
    ok(/after:absolute/.test(b), `${id} 에 44px 누르는 띠가 없다`);
  }
  ok(/w-\[340px\] max-w-\[calc\(100vw-32px\)\]/.test(row.slice(0, 400)), '한 줄 폭(340px · 뷰포트-32px) 계약이 아니다');
  ok(/actions\.onOpenShare/.test(row) && /actions\.onCreatePoll/.test(row) && /onAddMemo/.test(row) && /actions\.onOpenMapPicker/.test(row) && /onFillCourse/.test(row), '칩 동작 배선이 사라졌다');
  return '보조 3(투명 글자) · 구분점(h-3 w-px) · 협업 2(bg-brand-50 · ring-brand-200 · px-2) · 5칩 한 줄 · 44px 히트';
});

/* ② */
check("② 00-home-360 게스트 안내문 1줄 압축 — '예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내' · whitespace-nowrap · 전체 문장 title/aria 유지", () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(hs.includes('data-testid="home-guest-backup-nudge"'), 'home-guest-backup-nudge 가 없다');
  const at = hs.indexOf('data-variant="light"');
  ok(at > 0, 'data-variant="light" 가 없다');
  const bs = hs.lastIndexOf('<button', at);
  const be = hs.indexOf('</button>', at);
  ok(bs > 0 && be > at, 'light 버튼 블록을 찾지 못했다');
  const light = hs.slice(bs, be);
  ok(light.includes("tr('예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내', 'Sample plans · backup guide after your first plan')"), '1줄 압축 문구가 다르다');
  ok(!/>\s*\{tr\('예시 일정으로 둘러보는 중이에요/.test(light), '옛 2줄 문구가 본문에 남았다');
  ok(/whitespace-nowrap/.test(light.slice(0, 1400)), '한 줄 고정(whitespace-nowrap)이 없다');
  ok(/title=\{tr\('예시 일정으로 둘러보는 중이에요 · 내 일정을 만들면 백업을 안내해요'/.test(light.slice(0, 1400)), '전체 문장이 title 에 없다');
  ok(/aria-label=\{tr\('게스트 일정 백업 파일 저장 안내 열기 — 예시 일정으로 둘러보는 중이에요 · 내 일정을 만들면 백업을 안내해요'/.test(light.slice(0, 1600)), '전체 문장이 aria-label 에 없다');
  ok(/data-variant="light"/.test(light) && /px-1 py-0\.5/.test(light), 'light 변형 여백이 바뀌었다');
  ok(!/home-guest-backup-progress|home-guest-backup-state|home-guest-backup-status/.test(light), 'light 안에 본격 띠 요소가 들어갔다');
  const s = '예시 일정 둘러보는 중 · 내 일정 만들면 백업 안내';
  ok(s.length <= 30, `한 줄 문구가 ${s.length}자로 길다(≤30)`);
  return `"${s}" (${s.length}자) · whitespace-nowrap · title/aria 전체 문장 유지`;
});

/* ③ */
check("③ 03-map-basic '구글맵 대체' 탭 비활성 시각 — 대체 탭 #606B78(대비 5.0:1)·회색 ring · '대체' 회색 알약 · 상태 속성 유지", () => {
  const mp = code('src/components/map/MapProviderSwitch.tsx');
  ok(/data-map-tab-state=\{shown \? 'active' : replaced \? 'fallback' : 'idle'\}/.test(mp), '탭 상태 속성이 바뀌었다');
  ok(/replaced\s*\?\s*'bg-white\/50 text-\[#606B78\] ring-1 ring-inset ring-\[#C5CED9\]'/.test(mp.replace(/\?\s*\n\s*/g, '? ')), '대체 탭 비활성 스타일(#606B78 · 회색 ring)이 다르다');
  ok(!/ring-brand\/25/.test(mp), '옛 대체 탭 스타일(ring-brand/25)이 남았다');
  ok(/rounded-full bg-\[#DCE2EA\] px-\[3px\] py-\[1px\] text-\[8\.5px\] font-extrabold leading-none text-ink-soft/.test(mp), "'대체' 회색 알약 스타일이 다르다");
  ok(/px-1\.5 py-1\.5 text-\[10px\] font-bold transition-colors/.test(mp), '탭 좌우 여백 px-1.5(상단 바 넘침 방지)가 아니다');
  ok(/tr\('대체', 'alt'\)/.test(mp), "'대체' 표시 문구가 사라졌다");
  ok(/data-testid=\{`\$\{testIdPrefix\}-fallback-tag`\}/.test(mp), 'fallback-tag testid 가 사라졌다');
  ok(/aria-label=\{[\s\S]*?지금은 기본 지도로 보여 주고 있어요/.test(mp), '대체 탭 접근 이름이 사라졌다');
  return "대체 탭 #606B78(5.0:1)·ring #C5CED9 · '대체' 회색 알약 · data-map-tab-state 유지";
});

/* ④ */
check("④ 05-paywall-boundary '패스에서 열려요' 설명문 1줄 축약 — '무료는 이 기기 기준 · 항목별 한도는 위 표 참고' (≤30자 · 한 줄) · 약관 그대로", () => {
  const pro = code('src/components/ProModal.tsx');
  ok(/tr\(\s*'무료는 이 기기 기준 · 항목별 한도는 위 표 참고',\s*'Free on this device · per-item limits: see the table above\.',?\s*\)/.test(pro), '축약 기준 문단이 없다');
  ok(!/지금 쓰는 기기에서 세요/.test(pro), '옛 기준 문단이 남았다');
  ok(/<p className="text-\[12px\] leading-snug text-ink-soft" data-testid="pro-free-basis">/.test(pro), 'pro-free-basis 클래스가 바뀌었다');
  const unlocksAt = pro.indexOf('data-testid="pro-pass-unlocks"');
  const noteAt = pro.indexOf('data-testid="pro-free-note"');
  ok(unlocksAt > 0 && noteAt > unlocksAt && noteAt < pro.indexOf('data-testid="pro-terms-groups"'), 'pro-free-note 가 접이식 상세 안(약관 앞)에 있지 않다(v23.151)');
  const detailsAt = pro.indexOf('data-testid="pro-terms-accordion"');
  const details = pro.slice(detailsAt);
  for (const fact of ['실결제 없이 이 기기에서만 30일 체험해요', '일정 1건은 3,900원 · 30일이고, 자동 갱신은 없어요.', '청약철회는 결제 후 7일 이내에 요청할 수 있어요.', '패스 복원']) {
    ok(details.includes(fact), `약관 사실이 빠졌다: ${fact}`);
  }
  const outsideTerms = pro.replace(/<details[\s\S]*?<\/details>/g, '');
  ok((outsideTerms.match(/3,900원/g) ?? []).length === 1, `약관 밖 3,900원 표기가 ${(outsideTerms.match(/3,900원/g) ?? []).length}곳이다`);
  const s = '무료는 이 기기 기준 · 항목별 한도는 위 표 참고';
  ok(s.length <= 30, `기준 문단이 ${s.length}자로 길다`);
  return `"${s}" (${s.length}자) · pro-free-note 격자 안 · 약관 4문장 유지 · 3,900원 1곳`;
});

/* ⑤ */
check("⑤ 06b-guest-restore-prompt 텍스트 다이어트 — 본문·확인·노트 축약 · '자동으로 넘어오지 않아요'·'백업 파일에서 복원' 유지 · 마이 확인 줄 동일 문장", () => {
  const g = code('src/components/GuestRestorePrompt.tsx');
  ok(g.includes("'게스트 백업 파일을 이 계정에 불러와요 — 자동으로 넘어오지 않아요.'"), '축약 본문이 없다');
  /* v23.146 ② — 별도 확인 상자를 걷고 확인 문장을 howto 2 에 합쳤다. */
  ok(g.includes("'위 백업 파일을 고르면 이 계정으로 불러와요 — 홈에 새 일정이 보이면 완료예요.'"), '합친 확인 문장이 없다');
  /* v23.145 02 — '복원하러 가기'가 마이로 이동해 파일 선택 창을 바로 연다. */
  ok(g.includes("\"누르면 마이로 이동해 파일 선택 창이 바로 열려요.\""), '축약 노트가 없다');
  ok(!g.includes('게스트 때 받은 백업 파일을 이 계정으로 옮겨요'), '옛 긴 본문이 남았다');
  ok(!g.includes('홈 일정 목록에 새 일정이 보이면 완료예요. 안 보이면 같은 자리에서'), '옛 긴 확인 줄이 남았다');
  ok(/data-testid="guest-restore-body"/.test(g) && !/guest-restore-check/.test(g) && /data-testid="guest-restore-note"/.test(g) && /data-testid="guest-restore-steps"/.test(g) && /data-testid="guest-restore-file"/.test(g) && /data-testid="guest-restore-howto"/.test(g), '시트 요소(testid)가 바뀌었다(v23.146 ②)');
  ok(/text-\[13px\] leading-relaxed text-ink-soft" data-testid="guest-restore-body"/.test(g), '본문 13px 계약이 바뀌었다');
  ok(/text-\[13px\] font-semibold leading-snug text-\[#7A5A12\]" data-testid="guest-restore-note"/.test(g), '노트 13px 계약이 바뀌었다');
  ok(/1 백업 파일 저장됨/.test(g) && /2 로그인 완료/.test(g) && /3 복원 남음/.test(g), '단계 칩 문구가 바뀌었다');
  ok(/복원하러 가기/.test(g) && /나중에 \(홈에서 다시 볼게요\)/.test(g), '버튼 문구가 바뀌었다');
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("'복원 뒤 확인: 홈에 새 일정이 보이면 완료예요. 안 보이면 한 번 더 눌러요.'"), '마이 me-login-restore-check 문장이 시트와 다르다');
  return '본문 33자 · 확인 문장은 howto 2 에 합침 · 노트 23자 · testid 유지(별도 확인 상자 0) · 마이 확인 줄 그대로';
});

/* ⑥ */
check('⑥ 버전·서비스 워커 표기 일치(세 곳 · package.json 대조) · v23.126 검사 3종 등록', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205', `${APP_VERSION} / ${BUILD_TAG}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(pkg.version === '0.8.205', pkg.version);
  for (const name of ['verify:v23114:unit', 'verify:v23114', 'v23114-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return `${pkg.version} (${BUILD_TAG}) · SW ${SW_CACHE_VERSION} · 검사 3종`;
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · animate-spin motion-reduce 동반', () => {
  const all = [
    code('src/components/ProModal.tsx'),
    code('src/components/GuestRestorePrompt.tsx'),
    code('src/components/HomeScreen.tsx'),
    code('src/components/SettingsScreen.tsx'),
    code('src/components/plan/TimelineTab.tsx'),
    code('src/components/map/MapProviderSwitch.tsx'),
  ].join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/결제하기|카드 등록|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관/.test(all.replace(/자동 이관은 여전히 보류|자동 이관은 보류|자동 이관 보류/g, '')), '자동 이관을 약속하는 문구가 생겼다');
  ok(!/googleapis\.com\/maps\/api/.test(code('src/components/map/MapProviderSwitch.tsx')), '유료 지도 키 호출이 생겼다');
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
