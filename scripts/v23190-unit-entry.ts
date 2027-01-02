/**
 * v23.204 단위 검증 — 모아플랜 디자인·UI 개편 57탄(무료·웹 · 목표 9.5).
 *   ① 06a 펼침 배너 알약 — 카카오 1→2→3 · Google 백업 없이 1탭 (새 2트랙 구조) · 옛 1트랙 문구 0.
 *   ② 05 게스트 저장 시트 — 로그인 안내 문장부호 통일('Google은 지금 일정 그대로 이어져요. 카카오는 새 계정이에요.')
 *      · Google 1탭 줄 'Google 로그인은 백업 없이 1탭이면 돼요.' · 옛 중복 문장 0.
 *   ③ 06a 복원 불릿 3개 — 카드 바닥 구분선(border-t) + 여백으로 소속 · list-disc·3항목 유지.
 *   ④ 일괄 저장 토스트 — 상단 컴팩트 알약(placement 'top' · hint false · 3200ms).
 *   ⑤ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록.
 *
 *   npm run verify:v23190:unit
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
check("① 06a 펼침 배너 알약 — 새 2트랙 문구('아래 '백업·복원'에서 — 카카오는 1→2→3 Google은 백업 없이 1탭') · 옛 1트랙 문구 0", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("tr(\"아래 '백업·복원'에서 — 카카오는 1→2→3\", \"In 'Backup & restore' below — Kakao 1→2→3\")") && ss.includes("tr('Google은 백업 없이 1탭', 'Google one tap, no backup')"), '새 2트랙 배너 문구가 없다');
  ok(ss.includes("\"아래 '백업·복원'에서 — 1 백업 파일 저장 → 2 복원\""), '데모 배너 문구가 바뀌었다');
  ok(!ss.includes('1 백업 파일 저장 → 2 로그인(Google 유지 · 카카오 새 계정) → 3 복원'), '옛 1트랙 배너 문구가 남았다');
  ok(!ss.includes("카드에서 — 1 백업 파일 저장"), '옛 배너 위치 어구가 남았다');
  return '카카오 1→2→3 · Google 백업 없이 1탭 · 데모 1 백업 파일 저장 → 2 복원';
});

/* ② */
check("② 05 게스트 저장 시트 — 문장부호 통일 + 중복 정리('Google은 지금 일정 그대로 이어져요. 카카오는 새 계정이에요.' · 'Google 로그인은 백업 없이 1탭이면 돼요.')", () => {
  const g = code('src/components/GuestSaveSheet.tsx');
  /* v23.204 ① 계약 갱신 — 버튼 인접 2줄(Google 위 1탭 · 카카오 위 새 계정 — 위 1→2→3 백업으로 옮겨요). */
  ok(g.includes("tr('Google은 백업 없이 1탭으로 이어져요', 'Google carries on in one tap, no backup')"), 'Google 1탭 줄 새 문구가 없다');
  ok(g.includes("tr('카카오는 새 계정 — 위 1→2→3 백업으로 옮겨요', 'Kakao starts a new account — move plans with the 1→2→3 backup above')"), '카카오 줄 새 문구가 없다');
  ok(!g.includes('카카오는 새 계정이에요 — 백업 파일로 옮겨요'), '옛 혼용 문장부호 문구가 남았다');
  ok(!g.includes('이 순서 없이 1탭이면 돼요'), '옛 1탭 문구가 남았다');
  ok(!g.includes('— 백업 파일로 옮겨요'), 'Google 에도 걸리는 백업 이관 문구가 남았다');
  const trackAt = g.indexOf('data-testid="guest-sheet-google-track"');
  const googleAt = g.indexOf('data-testid="guest-sheet-link-google"');
  const kakaoTrackAt = g.indexOf('data-testid="guest-sheet-kakao-track"');
  const kakaoAt = g.indexOf('data-testid="guest-sheet-signin-kakao"');
  ok(trackAt > 0 && googleAt > trackAt && kakaoTrackAt > googleAt && kakaoAt > kakaoTrackAt, '안내 순서(Google 줄 → Google 버튼 → 카카오 줄 → 카카오 버튼)가 아니다');
  return '버튼 인접 2줄 분리 · 옛 공통 두 문장 0 · 중복·모순 문구 0';
});

/* ③ */
check('③ 06a 복원 불릿 3개 — 카드 바닥 구분선(border-t) + 위 여백(mt-2 pt-1.5) · list-disc·space-y-0.5 유지', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  const at = ss.indexOf('data-testid="me-backup-trial-hint"');
  ok(at > 0, 'me-backup-trial-hint 가 없다');
  const block = ss.slice(at - 400, at + 200);
  /* v23.204 ② 계약 갱신 — leading-[16px] · space-y-0 · pt-0.5 로 압축하고 구분선 위 여백(!mt-2)을 8px 로 넓혔다. */
  ok(/className="me-backup-trial-hint mt-1\.5 list-disc space-y-0 break-keep border-t border-\[#EEF1F5\] pt-0\.5 pl-4 text-\[12px\] leading-\[16px\] text-ink-soft marker:text-ink-faint max-\[380px\]:pt-0"/.test(block), '불릿 목록 클래스(구분선·여백)가 다르다');
  ok((ss.match(/data-testid="me-backup-trial-hint"/g) ?? []).length === 1, '불릿 목록이 중복됐다');
  const hintBlock = ss.slice(at, at + 900);
  ok((hintBlock.match(/<li>/g) ?? []).length === 3, '복원 불릿 3개가 아니다');
  return 'mt-1.5 · border-t 1px · pt-1 · list-disc · 3항목';
});

/* ④ */
check("④ 일괄 저장 결과 알림 — v23.204 ①: 상단 토스트 대신 부모 인라인 알림 띠(onBatchSaved) · 토스트는 폴백만(placement 'top' · hint false · 3200ms)", () => {
  const sa = code('src/components/stash/StashAddSheet.tsx');
  ok(sa.includes('if (onBatchSaved) onBatchSaved(savedText);'), '일괄 저장이 인라인 알림 콜백으로 결과를 넘기지 않는다');
  ok(sa.includes("else toast.show(savedText, 'success', { duration: 3200, placement: 'top', hint: false });"), '토스트 폴백 옵션이 없다');
  ok(read('src/components/stash/StashAddSheet.tsx').includes('v23.193 ①'), '수정 사유 주석(v23.193 ①)이 없다');
  return 'onBatchSaved 인라인 알림 · 토스트는 폴백(placement top · hint false · 3200ms)';
});

/* ⑤ */
check('⑤ 버전 0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록', () => {
  ok(APP_VERSION === '0.8.204' && BUILD_TAG === 'v23.204' && APP_VERSION_LABEL === '0.8.204 (v23.204)' && SW_CACHE_VERSION === 'moaplan-v23.204', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.204', 'package.json 버전');
  ok(pkg.scripts['verify:v23190:unit'] && pkg.scripts['verify:v23190'] && pkg.scripts['v23190-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("moaplan-v23.204"), 'SW 캐시 버전');
  return '0.8.204 (v23.204) · SW moaplan-v23.204 · 스크립트 등록';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.204 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
