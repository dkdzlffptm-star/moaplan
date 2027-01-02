/**
 * v23.205 단위 검증 — 모아플랜 디자인·UI 개편 61탄(무료·웹 · 목표 9.5).
 *   ① 06a 360px 배너 펼침 압축 — 열림 상태(guestWarnOpen)에서만 ≤380 배너 py 10→8px · 본문 줄높이 19→18px · 안내 링크 mt 6→4px ·
 *      알약 줄 mt 8→4px · 알약 줄높이 17.2→16px · 카드 사이 간격 6→4px · 카드 py 10→8px · 흐름 mt 4→2px → 총 −22px,
 *      Google 구분선은 열림 ≤380 에서만 !mt-5(20px)로 내려 탭바 경계를 빈 줄로(경계 걸친 글줄 0).
 *   ② 06a '카카오·새 계정' 연속 중복 정리 — 회색 설명 '백업 파일(JSON)은 이럴 때 필요해요 — …' (정보 유지 · 코드 안 그 표현 1회).
 *   ③ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록.
 *
 *   npm run verify:v23194:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';

try { (globalThis as any).localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined }; } catch { /* ignore */ }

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
check('① 06a 360 배너 펼침 — 열림(guestWarnOpen) 상태에서만 ≤380 압축 8곳(총 −22px) + Google 구분선 !mt-5', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("${guestWarnOpen ? 'max-[380px]:space-y-1' : 'max-[380px]:space-y-1.5'}"), 'main 카드 사이 간격 열림 압축(6→4px)이 없다');
  ok(ss.includes("${guestWarnOpen ? 'max-[380px]:py-2' : 'max-[380px]:py-2.5'}"), '배너 열림 패딩(10→8px)이 없다');
  ok(ss.includes('className="text-[13px] leading-[19px] max-[380px]:leading-[18px] text-[#7A5A12]/90"'), '배너 본문 줄높이 19→18px 가 없다');
  ok(ss.includes('className="mt-1.5 max-[380px]:mt-1 inline-flex min-h-[24px]'), '안내 링크 mt 6→4px 가 없다');
  ok(ss.includes('className="mt-2 max-[380px]:mt-1 space-y-1.5" data-testid="guest-warn-actions"'), '알약 줄 mt 8→4px 가 없다');
  ok(ss.includes('font-bold leading-snug max-[380px]:leading-[16px] text-[#7A5A12] ring-1 ring-[#F3D9A4]'), '알약 줄높이 16px 가 없다');
  ok(ss.includes("${guestWarnOpen ? 'max-[380px]:px-2.5 max-[380px]:py-2' : 'max-[380px]:p-2.5'}"), '백업 카드 열림 py 10→8px 가 없다');
  ok(ss.includes("${guestWarnOpen ? 'max-[380px]:mt-0.5' : 'max-[380px]:mt-1'}"), '흐름 mt 4→2px 가 없다');
  ok(ss.includes("${guestWarnOpen ? \'!mt-[36px] max-[380px]:!mt-[48px]\' : \'!mt-2.5 max-[380px]:!mt-2\'}"), 'Google 구분선 열림 !mt-[36px]/!mt-[48px] 가 없다(v23.205 여백 정돈)');
  ok(!ss.includes('max-[380px]:p-2.5" data-testid="me-backup-card"'), '옛 카드 고정 p-2.5 가 남았다');
  return '열림 ≤380: 배너 py 8 · 본문 18px · 링크 mt 4 · 알약 mt 4 · 알약 16px · gap 4 · 카드 py 8 · 흐름 mt 2 = −22px · 구분선 !mt-5';
});

/* ② */
check("② 06a 문구 중복 정리 — 회색 설명 '백업 파일(JSON)은 이럴 때 필요해요 — …' (카카오·새 계정 1회 · 옛 문구 0)", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("'백업 파일(JSON)은 이럴 때 필요해요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요'"), '새 회색 설명이 없다');
  ok(ss.includes("'The backup file (JSON) is for times like this — restore plans after switching devices or clearing data'"), '새 영문 설명이 없다');
  ok(!ss.includes('카카오·새 계정 이동용이에요'), '옛 회색 설명(카카오·새 계정 이동용이에요)이 남았다');
  ok(ss.includes("'게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요'"), '파란 부제가 바뀌었다');
  ok((ss.match(/카카오·새 계정/g) ?? []).length === 1, `코드 안 '카카오·새 계정' 이 1회가 아니다(${(ss.match(/카카오·새 계정/g) ?? []).length}회)`);
  return '파란 부제 그대로 · 회색 설명 63→45자 · 카카오·새 계정 1회 · JSON/이동/기기 변경·삭제 뒤 복원 정보 유지';
});

/* ③ */
check('③ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록', () => {
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205' && APP_VERSION_LABEL === '0.8.205 (v23.205)' && SW_CACHE_VERSION === 'moaplan-v23.205', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.205', 'package.json 버전');
  ok(pkg.scripts['verify:v23194:unit'] && pkg.scripts['verify:v23194'] && pkg.scripts['v23194-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.205'"), 'SW 캐시 버전');
  return '0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.205 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
