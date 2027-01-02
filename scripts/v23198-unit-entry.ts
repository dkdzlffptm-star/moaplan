/**
 * v23.200 단위 검증 — 모아플랜 디자인·UI 개편 65탄(v23.200 · 무료·웹 · 목표 9.5).
 *   ① Q5 중복 파일 복원 CTA 통일 — restore-preview 확인 버튼이 other·duplicateAt 모두 [그래도 복원](Restore anyway),
 *      중복 없음·다른 계정 아님은 [복원하기](Restore) 유지.
 *   ② 모달 오픈 시 배경 토스트 자동 닫힘 — ToastContext 에 dismissToast · ToastProvider 가 타이머 정리 후 상태 비움 ·
 *      Modal 이 open 이 되는 순간 dismissToast() 호출(토스트 z-1000 > 모달 z-940 중첩 해소).
 *   ③ 하단 실행 취소 토스트 여백 — StashScreen main pb 92→164px · ChecklistTab pendingIds 동안 pb 120px(data-checklist-undo-slack) ·
 *      커밋·실행 취소 뒤 pendingIds 원복.
 *   ④ 버전 0.8.200 (v23.200) · SW moaplan-v23.200 · 스크립트 등록 · 단위 20라운드 4차(1,900 · 0x20a4 · 1~3차 제외) / A10 32라운드 4차(180 · 0x32a4 · 1~3차 제외).
 *
 *   npm run verify:v23198:unit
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

check('① Q5 중복 파일 복원 CTA 통일 — other · duplicateAt 모두 [그래도 복원]', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes("restorePreview.other || restorePreview.duplicateAt ? tr('그래도 복원', 'Restore anyway') : tr('복원하기', 'Restore')"), '중복 CTA 조건이 통일되지 않았다');
  ok(!ss.includes("restorePreview.other ? tr('그래도 복원', 'Restore anyway') : tr('복원하기', 'Restore')"), '옛 other 단독 CTA 가 남았다');
  ok(/data-testid="restore-preview-duplicate"/.test(ss) && /다시 복원하면 일정이 한 벌 더 생겨요/.test(ss), '중복 경고 노란 줄이 없다');
  return "other·duplicate → '그래도 복원' / 그 외 → '복원하기' · 중복 경고 노란 줄 유지";
});

check('② 모달 오픈 시 배경 토스트 자동 닫힘 — dismissToast · Modal open effect', () => {
  const toast = code('src/components/ui/Toast.tsx');
  ok(/dismissToast: \(\) => void;/.test(toast), 'ToastContext 에 dismissToast 타입이 없다');
  ok(/const dismissToast = useCallback\(\(\) => \{/.test(toast) && /setToast\(null\);\n?\s*\}, \[clearSuppress\]\);/.test(toast), 'dismissToast 구현이 없다');
  ok(/useMemo\(\(\) => \(\{ show, dismissToast, topActive \}\), \[show, dismissToast, topActive\]\)/.test(toast), 'context value 에 dismissToast 가 없다');
  ok(/const ToastContext = createContext<ToastContextValue>\(\{ show: \(\) => undefined, dismissToast: \(\) => undefined, topActive: false \}\)/.test(toast), '기본 context 에 dismissToast 가 없다');
  const modal = code('src/components/ui/Modal.tsx');
  ok(/import \{ useToast \} from '\.\/Toast';/.test(modal), 'Modal 이 useToast 를 쓰지 않는다');
  ok(/const \{ dismissToast \} = useToast\(\);/.test(modal) && /if \(open\) dismissToast\(\);/.test(modal) && /\}, \[open, dismissToast\]\);/.test(modal), 'Modal open 시 dismissToast 호출이 없다');
  /* 모달(z-940)보다 토스트(z-1000)가 위 — 중첩의 원인은 그대로 두고 open 시 닫아 해결. */
  ok(/z-\[940\]/.test(read('src/components/ui/Modal.tsx')) && /z-\[1000\]/.test(read('src/components/ui/Toast.tsx')), 'z-index 기준이 바뀌었다');
  return 'ToastContext dismissToast · Modal open effect 호출 · 토스트 z-1000 > 모달 z-940 중첩을 열림 순간 정리';
});

check('③ 하단 실행 취소 토스트 여백 — 보관함 pb 164 · 준비물 pending 동안 pb 120', () => {
  const stash = code('src/components/stash/StashScreen.tsx');
  ok(/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+164px\)\]/.test(stash), '보관함 pb 164 가 없다');
  ok(!/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+92px\)\]/.test(stash), '옛 보관함 pb 92 가 남았다');
  ok(/selected\.length > 0 \? 'pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+240px\)\]'/.test(stash), '선택 삭제 pb 240 유지가 깨졌다');
  const ck = code('src/components/plan/ChecklistTab.tsx');
  ok(/pendingIds\.length > 0 \? 'pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+120px\)\]' : 'pb-4'/.test(ck), '준비물 조건부 pb 120 이 없다');
  ok(/data-checklist-undo-slack=\{pendingIds\.length > 0 \? '1' : '0'\}/.test(ck), 'data-checklist-undo-slack 표식이 없다');
  ok(/setPendingIds\(\(prev\) => prev\.filter\(\(id\) => id !== entry\.id\)\);/.test(ck) && /setPendingIds\(\(prev\) => prev\.filter\(\(id\) => !ids\.has\(id\)\)\);/.test(ck), '커밋·실행 취소 뒤 pendingIds 원복이 없다');
  ok(/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+120px\)\].*data-checklist-undo-slack/s.test(ck), '준비물 컨테이너에 여유 클래스·표식이 함께 없다');
  return '보관함 pb 92→164(선택 240 유지) · 준비물 pendingIds>0 일 때 pb 120 + slack=1 · 커밋/undo 뒤 원복';
});

check('④ 버전 0.8.200 (v23.200) · SW moaplan-v23.200 · 스크립트 등록 · 20r4 / 32r4 표본', () => {
  ok(APP_VERSION === '0.8.200' && BUILD_TAG === 'v23.200' && APP_VERSION_LABEL === '0.8.200 (v23.200)' && SW_CACHE_VERSION === 'moaplan-v23.200', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.200', 'package.json 버전');
  ok(pkg.scripts['verify:v23198:unit'] && pkg.scripts['verify:v23198'] && pkg.scripts['v23198-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.200'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b4-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 4 && r20.seed === 0x20a4 && new Set(r20.ids).size === 1900, `round20b4 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b4 가 1~3차 표본과 겹친다');
  const r32 = JSON.parse(read('qa-results/a10-r32b4-ids.json'));
  ok(r32.size === 180 && r32.round === 32 && r32.batch_no === 4 && r32.seed === 0x32a4 && new Set(r32.ids).size === 180, `a10-r32b4 표본 이상 ${r32.size}/${r32.round}/${r32.seed}`);
  const p32 = new Set([
    ...JSON.parse(read('qa-results/a10-r32b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b3-ids.json')).ids,
  ]);
  ok(r32.ids.every((id: string) => !p32.has(id)), 'a10-r32b4 가 1~3차 표본과 겹친다');
  return '0.8.200 (v23.200) · SW moaplan-v23.200 · round20b4 1,900(0x20a4) · a10-r32b4 180(0x32a4)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.200 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
