/**
 * v23.81 단위 검증 — v23.80 3자 외부 평가의 미해소·감점 요인을 무료 범위에서 처리
 *   ① 버전·서비스워커 일치(package.json · version.ts · sw.js = 0.8.81 / v23.81)
 *   ② 로그인 직후 1회성 복원 안내 — 전환 상황(다른 게스트 uid → 로그인 계정) + 기기 백업 + 미복원일 때만 1회,
 *      '복원하러 가기'는 기존 마이 › 고급 '백업 파일에서 복원' 경로 재사용(자동 이관 0)
 *   ③ GuestSaveSheet 텍스트 슬림화 — 경로 한 줄·본문 12px·중복 문장 축약
 *   ④ 지도 펼침 아코디언 축약 — 기본 줄 + 상세 안내 = 2줄 이내(중복 문장 제거), 겹침/누락 칩 12px
 *   ⑤ 남은 12px 미만 정리 — 홈 0 상태 힌트 12px · 정산 틴트 줄 12px · 지도 칩 12px
 *   ⑥ 팀 패스 가치 명분·베타 신뢰 — 정산 탭 3,900원 가치 근거(1인당·리포트 PDF·CSV·오프라인 팩·베타 무료),
 *      페이월 기준 줄·베타 칩 유지, 실결제 0
 *   ⑦ 무료 원칙·보류 항목 불변 · v23.81 검사 3종 등록
 *
 *   npm run verify:v2381:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import {
  clearGuestImportHint,
  clearRestorePromptSeen,
  markRestorePromptSeen,
  readRestorePromptSeen,
  rememberGuestSession,
  shouldOfferGuestImport,
  readGuestImportHint,
} from '../src/lib/guestImport';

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
/** 단위 실행기(Node)에는 localStorage 가 없다 — 1회성 기록의 동작을 확인할 가짜 저장소. */
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => (mem.has(k) ? (mem.get(k) as string) : null),
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
  key: (i: number) => [...mem.keys()][i] ?? null,
  get length() {
    return mem.size;
  },
} as Storage;

/* ① */
check('① 버전·서비스 워커 표기 일치(세 곳 · package.json 대조)', () => {
  const pkg = JSON.parse(read('package.json'));
  const sw = read('public/sw.js');
  ok(APP_VERSION === pkg.version, `${APP_VERSION} ≠ ${pkg.version}`);
  ok(APP_VERSION_LABEL === `${pkg.version} (${BUILD_TAG})`, APP_VERSION_LABEL);
  ok(SW_CACHE_VERSION === `moaplan-${BUILD_TAG}`, SW_CACHE_VERSION);
  ok(sw.includes(`const VERSION = '${SW_CACHE_VERSION}'`), 'sw.js VERSION 불일치');
  ok(BUILD_TAG === 'v23.183', BUILD_TAG);
  ok(pkg.version === '0.8.183', pkg.version);
  return APP_VERSION_LABEL;
});

/* ② */
check('② 로그인 직후 1회성 복원 안내 — 전환 + 기기 백업 + 미복원일 때만 1회 · 기존 복원 경로 재사용(자동 이관 0)', () => {
  /* 동작: 1회성 기록과 전환 판정 */
  clearGuestImportHint();
  clearRestorePromptSeen();
  rememberGuestSession('guest-uid-1');
  ok(shouldOfferGuestImport({ id: 'acct-1', is_guest: false }, readGuestImportHint()), '게스트 → 다른 계정 전환을 안내하지 않는다');
  ok(!shouldOfferGuestImport({ id: 'acct-1', is_guest: true }, readGuestImportHint()), '게스트 상태에서 안내한다');
  ok(!shouldOfferGuestImport({ id: 'guest-uid-1', is_guest: false }, readGuestImportHint()), '같은 uid(Google 연결)에서 안내한다');
  ok(readRestorePromptSeen() === false, '처음부터 봤음으로 남는다');
  markRestorePromptSeen();
  ok(readRestorePromptSeen() === true, '한 번 본 것이 기록되지 않는다');
  clearRestorePromptSeen();
  clearGuestImportHint();

  const gi = code('src/lib/guestImport.ts');
  ok(/export function readRestorePromptSeen/.test(gi) && /export function markRestorePromptSeen/.test(gi), '1회성 기록 도우미가 없다');
  ok(/guestRestorePrompt\.v1/.test(gi), '1회성 저장 키가 없다');

  const comp = code('src/components/GuestRestorePrompt.tsx');
  ok(/data-testid="guest-restore-prompt"/.test(comp), '복원 안내 시트가 없다');
  ok(/data-testid="guest-restore-go"/.test(comp), "'복원하러 가기' 버튼이 없다");
  ok(/data-testid="guest-restore-later"/.test(comp), "'나중에' 버튼이 없다");
  ok(/data-testid="guest-restore-steps"/.test(comp), '3단계 표시가 없다');
  ok(/1 백업 파일 저장됨/.test(comp) && /2 로그인 완료/.test(comp) && /3 복원 남음/.test(comp), '단계 문구(1 → 2 → 3)가 아니다');
  ok(/data-testid="guest-restore-file"/.test(comp) && /moaplan-backup-날짜\.json/.test(comp), '백업 파일 위치 안내가 없다');
  ok(/백업 파일에서 복원/.test(comp), "기존 '백업 파일에서 복원' 경로 안내가 없다");
  ok(!/자동으로 옮|자동 이관 시작|저절로 넘어온다/.test(comp), '자동 이관을 약속한다(보류 항목 위반)');
  ok(/text-\[12px\]/.test(comp) && !/text-\[1[01](\.\d+)?px\]/.test(comp), '복원 안내 시트에 12px 미만 글자가 있다');
  ok(!/fetch\(|service_role|VITE_GOOGLE_MAPS_API_KEY/.test(comp), '외부 호출·유료 키·서버 비밀키가 있다');

  const hs = code('src/components/HomeScreen.tsx');
  ok(/readRestorePromptSeen\(\)/.test(hs) && /markRestorePromptSeen\(\)/.test(hs), '홈이 1회성 기록을 쓰지 않는다');
  ok(/if \(!offerGuestImport \|\| !deviceBackupAt \|\| restoreComplete\) return;/.test(hs), '전환·백업·미복원 조건이 아니다');
  ok(/<GuestRestorePrompt/.test(hs) && /onGoRestore=/.test(hs), '홈에 복원 안내 시트가 연결되지 않았다');
  /* 기존 복원 경로 재사용: goGuestImport 가 마이 › 고급 + 복원 줄 포커스 신호를 쓴다 */
  ok(/moaplan\.me\.openAdvanced/.test(hs) && /moaplan\.me\.focusRestore/.test(hs), '기존 복원 경로를 재사용하지 않는다');
  /* 자동 이관 금지: 로그인 순간에 db 복원/추가를 부르지 않는다 */
  ok(!/GuestRestorePrompt[\s\S]{0,800}restoreBackup\(/.test(hs), '복원을 자동으로 실행한다(보류 항목 위반)');
  return '1회성 기록 · 전환(다른 uid)+기기 백업+미복원일 때만 · 복원하러 가기 → 마이 › 고급 복원 줄 · 자동 이관 0';
});

/* ③ */
check('③ GuestSaveSheet 슬림화 — 경로 한 줄(다운로드 → 마이 › 고급 › 복원) · 본문 12px · 중복 경로 문구 제거', () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  ok(/data-testid="guest-sheet-backup-path"/.test(g), '경로 줄이 없다');
  const pathAt = g.indexOf('data-testid="guest-sheet-backup-path"');
  const path = g.slice(pathAt - 900, pathAt + 1500);
  ok(/다운로드 › moaplan-backup-날짜\.json/.test(path) && /마이 › '백업 파일에서 복원'/.test(path), '경로가 1/2 → 2/2 순서가 아니다');
  ok(!/저장: 휴대폰 '다운로드' 폴더 ›/.test(g), '옛 두 줄 경로 문구가 남았다');
  ok(/text-\[12px\]/.test(path), '경로 줄이 12px 가 아니다(v23.82 ③)');
  /* 카드 본문 12px · 중복 축약 */
  const where = g.slice(g.indexOf('data-testid="guest-save-where"'), g.indexOf('data-testid="guest-save-risk"'));
  const risk = g.slice(g.indexOf('data-testid="guest-save-risk"'), g.indexOf('data-testid="guest-save-keep"'));
  /* v23.143 ② — '자세히 보기'가 맨 아래로 내려가 keep 뒤에 steps-wrap 이 없다 → details 끝까지로 자른다. */
  const keep = g.slice(g.indexOf('data-testid="guest-save-keep"'), g.indexOf('</details>', g.indexOf('data-testid="guest-save-keep"')));
  ok(/text-\[12px\]/.test(where) && /text-\[12px\]/.test(risk) && /text-\[12px\]/.test(keep), '카드 본문이 12px 가 아니다');
  ok(!/text-\[11\.5px\] leading-relaxed/.test(g), '옛 11.5px 본문이 남았다');
  ok(/임시 게스트 계정에 저장돼요/.test(where) && /로그인 계정과는 별개/.test(where), '저장 위치 사실이 사라졌다');
  ok(/브라우저 기록·사이트 데이터/.test(risk), '유실 조건 사실이 사라졌다');
  ok(/백업 파일을 한 번 받아 두고, 로그인 뒤 마이 › '백업 파일에서 복원'으로/.test(keep), '안전 조치 문구가 1/2 → 2/2 로 바뀌지 않았다');
  ok(/data-testid="guest-sheet-steps"[\s\S]{0,200}role="status"/.test(g) && !/guest-sheet-next-step/.test(g), '단계 칩 한 줄 role=status(v23.144)가 아니다');
  /* v23.83 ② — 복원 문장은 초록 카드 한 곳, 로그인 고지는 이관 없음·카카오 새 계정만. */
  ok(/로그인해도 이 일정은 계정으로 안 넘어가요/.test(g) && /카카오는 새 계정이에요/.test(g) && (g.match(/복원하면 계정에 남아요/g) ?? []).length === 1, '로그인 고지 요소가 사라졌다');
  ok(!/자동으로 옮|자동 이관 시작/.test(g), '자동 이관을 약속한다');
  return "경로 '다운로드 › moaplan-backup-날짜.json → 마이 › 고급 › 복원' 한 줄 · 본문 12px · next-step 12px · 중복 경로 제거";
});

/* ④ */
check('④ 지도 펼침 아코디언 축약 — 기본 줄 + 상세 안내 2줄 이내 · 중복 문장 제거 · 겹침/누락 칩 12px', () => {
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/data-testid="map-note-more"/.test(rm), "'자세히' 별도 토글이 남았다");
  const bodyStart = rm.indexOf('id="map-meta-body"');
  const bodyEnd = rm.indexOf('data-testid="map-transit-limit"');
  const body = rm.slice(bodyStart, bodyEnd);
  ok(bodyStart > 0 && bodyEnd > bodyStart, '메타 본문 경계를 찾지 못했다');
  const lineAt = body.indexOf('data-testid="map-note-default-line"');
  const detailAt = body.indexOf('data-testid="map-note-detail"');
  ok(lineAt > 0 && detailAt > lineAt, '기본 줄 → 상세 안내 순서가 아니다');
  const lineBlock = body.slice(body.lastIndexOf('<p', lineAt), body.indexOf('</p>', lineAt));
  const detailBlock = body.slice(body.lastIndexOf('<p', detailAt), body.indexOf('</p>', detailAt));
  ok(/번호 핀을 누르면 장소 정보 · 배지를 누르면 근거 · 📝는 메모 핀/.test(lineBlock), '기본 줄 문구가 아니다');
  const estAt = body.indexOf('data-testid="map-note-estimate"');
  const estBlock = estAt > 0 ? body.slice(body.lastIndexOf('<p', estAt), body.indexOf('</p>', estAt)) : '';
  ok(/시속 4km 기준 어림값/.test(estBlock), '상세 안내가 한 줄 어림값 문구(map-note-estimate)가 아니다(v23.148 ①)');
  /* 중복 문장 제거: 번호 핀 안내·거리 어림값은 본문에서 한 번씩만 */
  ok((body.match(/번호 핀을 누르면 장소 정보/g) ?? []).length === 1, '번호 핀 안내가 본문에서 반복된다');
  ok((body.match(/시속 4km 기준/g) ?? []).length === 1, '4km 추정 안내가 본문에서 반복된다');
  ok((body.match(/지도 출처|OpenStreetMap/g) ?? []).length === 0, '상세 안내에 출처 문장이 중복된다(배지·Leaflet 표기로 충분)');
  ok(!/MAP_TEXT\.fallbackWhy/.test(body), '폴백 이유가 상세 안내에 중복된다(폴백 배지 title·aria 가 말한다)');
  ok(/OpenStreetMap\(오픈스트리트맵\)/.test(rm), '출처 전체 이름이 배지 근거에서 사라졌다');
  ok(/title=\{trText\(MAP_TEXT\.fallbackWhy\.ko, MAP_TEXT\.fallbackWhy\.en\)\}/.test(rm), '폴백 이유 title 이 사라졌다');
  ok((rm.match(/px-2 py-0\.5 text-\[12px\] font-bold/g) ?? []).length >= 3, '겹침·누락·범위밖 칩이 12px 가 아니다');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft"/.test(detailBlock), '상세 안내 12px 스타일이 바뀌었다(v23.88 ④)');
  ok(/className="mt-0 text-balance text-\[12px\] leading-snug text-ink-soft"/.test(lineBlock), '기본 줄 12px 스타일이 바뀌었다(v23.88 ④)');
  return '기본 줄 1줄 + 상세 1줄(390px) · 번호 핀/어림값 각 1회 · 출처는 배지 근거 · 겹침/누락 칩 12px';
});

/* ⑤ */
check('⑤ 남은 12px 미만 정리 — 홈 0 상태 힌트 12px · 정산 틴트 줄 12px · 지도 칩 12px', () => {
  const hs = code('src/components/HomeScreen.tsx');
  ok(/gap-x-1\.5 whitespace-nowrap text-\[12px\]/.test(hs) && /font-medium (?:leading-4 )?text-ink-soft/.test(hs), '홈 0 상태 힌트가 12px ink-soft 가 아니다(v23.84 ② · v23.148 ③)');
  ok(!/gap-y-0\.5 text-\[11\.5px\] font-medium text-ink-soft/.test(hs), '홈 0 상태 힌트에 11.5px 가 남았다');
  ok(/tr\('투표 전', 'No vote'\)/.test(hs) && /tr\('초대 전', 'No crew'\)/.test(hs), '0 상태 문구(투표 전·초대 전)가 없다');
  const sp = code('src/components/plan/SplitTab.tsx');
  const connAt = sp.indexOf('data-testid="split-report-connect"');
  const conn = sp.slice(connAt - 500, connAt + 700);
  ok(/text-\[12px\] font-bold leading-snug text-brand-700/.test(conn), '정산 틴트 줄이 12px 가 아니다');
  ok(!/text-\[11\.5px\] font-bold leading-snug text-brand-700/.test(sp), '정산 틴트 줄에 11.5px 가 남았다');
  const rm = code('src/components/plan/RouteMap.tsx');
  ok(!/px-2 py-0\.5 text-\[11px\] font-bold/.test(rm), '지도 겹침/누락 칩에 11px 가 남았다');
  return '홈 0 힌트 12px · 정산 틴트 12px · 지도 칩 12px (넘침은 화면 검사 v2381)';
});

/* ⑥ */
check('⑥ 팀 패스 가치 명분·베타 신뢰 — 정산 탭 3,900원(1인당 약) · 리포트 PDF·CSV·오프라인 팩 · 지금은 전부 무료 베타 · 실결제 0', () => {
  const sp = code('src/components/plan/SplitTab.tsx');
  const connAt = sp.indexOf('data-testid="split-report-connect"');
  const conn = sp.slice(connAt - 500, connAt + 700);
  ok(/지금은 전부 무료 베타/.test(conn), "정산 틴트 줄에 '지금은 전부 무료 베타'가 없다");
  ok(/오프라인 팩/.test(conn), '정산 틴트 줄에 오프라인 팩 가치가 없다');
  ok(/팀 패스 무료 체험\(30일\)/.test(conn) && /내 일정 숫자 그대로/.test(conn) && /정산 리포트 PDF·CSV/.test(conn), '기존 연결 문구가 사라졌다');
  const basisAt = sp.indexOf('data-testid="split-pass-basis"');
  const basis = sp.slice(basisAt - 700, basisAt + 1600);
  ok(/정식 출시 후 팀 패스 (3,900원|\$\{won\(Math\.round\(PRO_PASS_PRICE_KRW\)\)\})이면 1인당 약/.test(basis), "정산 근거 줄에 '정식 출시 후 팀 패스 3,900원(1인당 약 …)'이 없다");
  ok(/PRO_PASS_PRICE_KRW \/ members\.length/.test(basis), '인원수로 1인당을 계산하지 않는다');
  ok(/리포트 PDF·CSV·오프라인 팩까지/.test(basis), '정산 근거 줄에 리포트·오프라인 팩 가치가 없다');
  ok(/일정 1건에 한 번|30일/.test(basis) && /지금은 전부 무료 베타/.test(sp.slice(connAt - 500, connAt + 700)), '1회 결제·베타 무료 문구가 없다');
  ok(/members\.length >= 2/.test(sp), '1명일 때 감추는 조건이 바뀌었다');

  const pro = code('src/components/ProModal.tsx');
  ok(/지금 베타 · 이 기기만/.test(pro) && /출시 후 1명 결제 · 최대 10명/.test(pro), '페이월 기준 줄이 바뀌었다(v23.99 상태 두 줄 정리)');
  ok(/실결제·자동 전환 없음/.test(pro) && /누르면 바로 켜져요/.test(pro), '지금 무료 칩·고지가 사라졌다');
  ok(/총무 정산을 파일로 남겨요/.test(pro), '페이월 예시 칸의 가치 명분이 없다');
  ok(/팀 패스는 한도 없이/.test(pro), '페이월 소개 문단의 가치 명분(한도 없이)이 바뀌었다');
  ok(/결제 없이 30일 체험 켜기/.test(pro), '무료 체험 CTA 가 사라졌다');
  /* v23.183 ③ — 정식 출시 후 결제 경로 안내(웹 결제 · web checkout) 문장이 새로 들어왔다. 실제 결제 흐름이 아님을 확인한다. */
  const all = `${sp}\n${pro}`.replace('웹은 웹 결제로 결제하고 환불은 고객센터로 요청해요.', '').replace('On the web you pay by web checkout and request refunds through the help center.', '');
  ok(!/결제하기|카드 등록|purchase\(|checkout/i.test(all), '결제·카드 등록 흐름이 생겼다(무료 베타 원칙 위반)');
  ok(!/service_role|VITE_GOOGLE_MAPS_API_KEY/.test(all), '비밀키·유료 지도 키가 들어갔다');
  return '정산: 지금은 전부 무료 베타 · 3,900원이면 1인당 약 N원꼴 · 리포트 PDF·CSV·오프라인 팩까지 · 일정 1건 30일 · 베타 결제 없음 / 페이월: 기준 줄·베타 칩·가치 예시';
});

/* ⑦ */
check('⑦ 무료 원칙·보류 항목 불변 · v23.81 검사 3종 등록', () => {
  const files = [
    'src/components/GuestRestorePrompt.tsx',
    'src/components/GuestSaveSheet.tsx',
    'src/components/HomeScreen.tsx',
    'src/components/ProModal.tsx',
    'src/components/plan/SplitTab.tsx',
    'src/components/plan/RouteMap.tsx',
    'src/lib/guestImport.ts',
  ];
  const all = files.map(code).join('\n');
  ok(!/service_role/.test(all), 'service_role 키가 들어갔다');
  ok(!/VITE_GOOGLE_MAPS_API_KEY/.test(all), '유료 지도 키를 화면 코드에서 참조한다');
  ok(!/카드 등록|결제하기|purchase\(/.test(all), '결제·카드 흐름이 생겼다');
  ok(!/자동으로 옮|자동 이관 시작/.test(all), '게스트 자동 이관을 약속하고 있다');
  const pkg = JSON.parse(read('package.json'));
  for (const name of ['verify:v2381:unit', 'verify:v2381', 'v2381-live-shots']) {
    ok(Boolean(pkg.scripts?.[name]), `${name} 스크립트가 없다`);
  }
  return '무료 범위 · 결제/카드 0 · 자동 이관 0 · v23.81 검사 3종 등록';
});

const failed = results.filter((r) => !r.ok);
console.log(`\n==== v23.81 단위 ${results.length}건 · 통과 ${results.length - failed.length} · 실패 ${failed.length} ====`);
if (failed.length) process.exitCode = 1;
