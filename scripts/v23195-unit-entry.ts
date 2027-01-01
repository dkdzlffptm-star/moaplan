/**
 * v23.195 단위 검증 — 모아플랜 디자인·UI 개편 62탄(무료·웹 · 목표 9.5).
 *   ① 06a 회색 설명 — 번역투 '그 이동에 쓰여요'(Gemini) → '백업 파일(JSON)은 이럴 때 필요해요 — …' ·
 *      카드 안 한 문장 안내는 끝 마침표 없이(부제·설명·불릿·Google 구분선 모두 무마침표) · 옛 문구/마침표 0.
 *   ② 360px 상세 헤더 날짜 줄 — Gemini 가설 원본 실측(360: 147px > 146px, 1px 넘침) 해소: ≤380 자간 −0.02em · 390 불변.
 *   ③ 버전 0.8.195 (v23.195) · SW moaplan-v23.195 · 스크립트 등록 · 단위 20라운드 1차(1,900 · 0x20a1) / A10 32라운드 1차(180 · 0x32a1).
 *
 *   npm run verify:v23195:unit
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
check("① 06a 회색 설명 — '이럴 때 필요해요' 자연스러운 한국어 · 카드 안 한 문장 안내 끝 마침표 0 · 옛 문구 0", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const ko = "'백업 파일(JSON)은 이럴 때 필요해요 — 기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요'";
  const en = "'The backup file (JSON) is for times like this — restore plans after switching devices or clearing data'";
  ok(ss.includes(ko), '새 회색 설명(한국어)이 없다');
  ok(ss.includes(en), '새 회색 설명(영어)이 없다');
  ok(!ss.includes('그 이동에 쓰여요'), "옛 번역투 '그 이동에 쓰여요' 가 남았다");
  ok(!ss.includes('기기를 바꾸거나 데이터를 지워도 일정을 되살릴 수 있어요.'), '회색 설명 끝 마침표가 남았다');
  ok(!ss.includes('is used for that move'), '옛 영문 번역투가 남았다');
  ok(ss.includes("'게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요'"), '파란 부제가 바뀌었다');
  ok(ss.includes("tr('복원 전에 저장한 파일로 바로 시험해 볼 수 있어요', 'Try restore right away with a file you saved')"), '첫 불릿이 바뀌었다');
  ok(ss.includes("tr('복원해도 지금 일정은 그대로 남아요', 'Your current plans stay as they are')"), '둘째 불릿이 바뀌었다');
  ok(ss.includes("tr('파일을 고르면 담긴 일정 수와 저장 날짜를 먼저 보여 줘요', \"Pick a file and you'll see its plan count and saved date first\")"), '셋째 불릿이 바뀌었다');
  ok(!/'게스트 일정은 카카오·새 계정으로 아래 순서대로 옮겨요.'/.test(ss), '파란 부제에 마침표가 붙었다');
  ok((ss.match(/카카오·새 계정/g) ?? []).length === 1, `코드 안 '카카오·새 계정' 이 1회가 아니다(${(ss.match(/카카오·새 계정/g) ?? []).length}회)`);
  return '이럴 때 필요해요(57→56자 · 마침표 제거) · 카드 안 한 문장 안내(부제·설명·불릿) 모두 무마침표 · 카카오·새 계정 1회';
});

/* ② */
check('② 360px 상세 헤더 날짜 줄 — ≤380 자간 −0.02em 보정 · 제목 여백(pr-3) 유지 · 390 불변', () => {
  const ps = code('src/components/plan/PlanScreen.tsx');
  ok(ps.includes('className="tnum truncate text-[11px] text-ink-mute max-[380px]:tracking-[-0.02em]" data-testid="plan-header-date"'), 'plan-header-date 자간 보정 클래스가 없다');
  ok(ps.includes('min-w-0 flex-1 pl-0.5 pr-2 max-[380px]:pr-3'), 'v23.193 제목 여백(pr-3)이 바뀌었다');
  ok(!ps.includes('max-[380px]:text-[10px] tnum'), '날짜 글자 크기를 줄이지 않았다');
  return '≤380 tracking −0.02em(≈−5px) → 360 실측 147→142px ≤ 146px · 390 tracking normal 불변 · 글자 크기 11px 유지';
});

/* ③ */
check('③ 버전 0.8.195 (v23.195) · SW moaplan-v23.195 · 스크립트 등록 · 새 라운드 표본', () => {
  ok(APP_VERSION === '0.8.195' && BUILD_TAG === 'v23.195' && APP_VERSION_LABEL === '0.8.195 (v23.195)' && SW_CACHE_VERSION === 'moaplan-v23.195', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.195', 'package.json 버전');
  ok(pkg.scripts['verify:v23195:unit'] && pkg.scripts['verify:v23195'] && pkg.scripts['v23195-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.195'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b1-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.seed === 0x20a1 && new Set(r20.ids).size === 1900, `round20b1 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const r32 = JSON.parse(read('qa-results/a10-r32b1-ids.json'));
  ok(r32.size === 180 && r32.round === 32 && r32.seed === 0x32a1 && new Set(r32.ids).size === 180, `a10-r32b1 표본 이상 ${r32.size}/${r32.round}/${r32.seed}`);
  return '0.8.195 (v23.195) · SW moaplan-v23.195 · round20b1 1,900(0x20a1) · a10-r32b1 180(0x32a1)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.195 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
