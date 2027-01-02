/**
 * v23.206 단위 검증 — 모아플랜 디자인·UI 개편 72탄(v23.206 · 무료·웹 · 목표 9.5).
 *   ① 06a 인라인 알림 띠 유지 + **재백업 표식** — count 알약(18×18 · '2회' · data-backup-count/data-rebackup) ·
 *      시각 HH:MM:SS 스팬(me-backup-notice-time · 390 이상에서만 inline · 360 은 hidden) · 2줄 48px 유지.
 *   ② 06a 게스트 세로 여백 정돈 — main space-y-1.5 · 배너 py-2.5 · 보관 요약 leading-[17px] ·
 *      프로필 pt-2.5 pb-3 · 아바타 h-12 w-12 · 통계 gap-1.5 py-1.5/박스 py-2/노트 leading-[16px] ·
 *      카드 p-3 · 흐름 mt-1.5 space-y-[3px] · '또는 · Google' 여백(펼침 !mt-[52px] / ≤380 펼침 !mt-[48px] / 접힘 !mt-2.5 · ≤380 !mt-2).
 *   ③ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 스크립트 등록 ·
 *      단위 20라운드 11차 완주(3,437 · 0x20ab · 1~10차 19,000 제외 → 누적 22,437/22,437) /
 *      A10 33라운드 5차 완주(284 · 0x33a5 · 1~4차 720 제외 → 누적 1,004/1,004).
 *   ④ 마스터 풀 100% 완주 리포트 — round20b11-c1~c4 3,437 통과 · a10-r33b5-c1~c4 284 통과.
 *
 *   npm run verify:v23205:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { glueToastDots, glueToastWords, canStartLineWithDot, NBSP } from '../src/lib/toastText';

const results: { name: string; ok: boolean; detail: string }[] = [];
async function check(name: string, fn: () => string | Promise<string>) {
  try {
    const detail = await fn();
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

await check('① SettingsScreen — 인라인 알림 띠 2줄 유지 + 재백업 count 알약(18×18 · data-backup-count/data-rebackup) + 시각 HH:MM:SS 스팬(390 이상 · 360 hidden)', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('data-testid="me-backup-notice"') && ss.includes('role="status"') && ss.includes('data-placement="inline"'), '인라인 띠 속성 없음');
  ok(ss.includes('text-[12px] font-bold leading-[17px]') && ss.includes('px-2.5 py-1.5') && ss.includes('rounded-2xl'), '2줄 압축 클래스(12px/17px/py-1.5) 없음');
  ok(ss.includes('data-backup-count={backupNotice.count}') && ss.includes("data-rebackup={backupNotice.count >= 2 ? '1' : undefined}"), '재백업 데이터 속성 없음');
  ok(ss.includes('data-testid="me-backup-notice-count"') && ss.includes('h-[18px] w-[18px]') && ss.includes('bg-brand') && ss.includes('text-[10px]'), '재백업 count 알약(18×18) 없음');
  ok(ss.includes('{tr(`${backupNotice.count}회`, `#${backupNotice.count}`)}'), '카운트 문구(2회) 없음');
  ok(ss.includes('data-testid="me-backup-notice-time"') && ss.includes('hidden whitespace-nowrap') && ss.includes('min-[390px]:inline') && ss.includes('tabular-nums'), '시각 HH:MM:SS 스팬(390 이상) 없음');
  /* v23.206 ① — 'N회' 알약은 이 기기 백업 총 횟수(readBackupCount) 기준(세션 번호는 저장소 불가 시 대체) */
  ok(ss.includes('const stored = readBackupCount();') && ss.includes('const count = stored > 0 ? stored : (backupSeqRef.current += 1);') && ss.includes("const at = new Date().toTimeString().slice(0, 8);") && ss.includes('setBackupNotice({ id: Date.now(), text: glued, count, at });'), '재백업 카운트/시각 상태 갱신 없음');
  ok(ss.includes('const [backupNotice, setBackupNotice] = useState<{ id: number; text: string; count: number; at: string } | null>(null);') && ss.includes('const backupSeqRef = useRef(0);'), 'backupNotice 상태 타입/ref 없음');
  ok(ss.includes('data-testid="me-backup-notice-close"') && ss.includes('onClick={dismissBackupNotice}'), '× 닫기 버튼 없음');
  ok(ss.includes('window.setTimeout(() => setBackupNotice(null), 5200)'), '5200ms 자동 숨김 없음');
  ok(ss.includes("glueToastWords(glueToastDots(backupNotice.text)).split('\\n')") && ss.includes('<span key={i} className="block">'), '두 줄 block span 렌더가 아니다');
  ok(!ss.includes("placement: 'top', wrap: true"), '옛 상단 wrap 토스트가 남아 있다');
  ok(ss.indexOf('data-testid="me-backup-notice"') < ss.indexOf('id="me-backup-section"'), '백업 카드 직상단이 아니다');
  return '2줄 48px 유지 · 재백업 18×18 알약(2회) · 시각 HH:MM:SS(390+) · count/at 상태';
});

await check("② 문구 계약 유지 — 1줄 '일정 N개(예시 포함) …' + 2줄 '숙소 비번·예약번호 포함 — 남에게 보내지 마세요' · '숙소 비번·예약번호' nowrap · '·' 행두 0", () => {
  const ss = code('src/components/SettingsScreen.tsx');
  ok(ss.includes('`일정 ${result.plans}개${result.samples > 0 ? \'(예시 포함)\' : \'\'} · 장소 ${result.items}곳 · 보관함 ${result.boards}개 백업됨`'), '1줄 요약 문구 형태가 다르다');
  ok(ss.includes("`Backed up ${result.plans} plans${result.samples > 0 ? ' (incl. samples)' : ''} · ${result.items} places · ${result.boards} boards`"), 'EN 요약 문구가 다르다');
  ok(ss.includes("tr('숙소 비번·예약번호 포함 — 남에게 보내지 마세요', \"Contains door codes and booking numbers — don't share\")"), '2줄 경고 문구가 다르다');
  ok(ss.includes("text.replace(/(일정|장소|보관함) (\\d+)/g, '$1\\u00A0$2')"), '수+단위 nbsp 묶음 없음');
  ok(ss.includes('line.split(/(숙소\\u00A0비번·예약번호)/g)') && ss.includes('<span key={j} className="whitespace-nowrap">{part}</span>'), "인라인 띠 '숙소 비번·예약번호' nowrap 스팬이 없다");
  const src = '일정 3개(예시 포함) · 장소 10곳 · 보관함 1개 백업됨 · 숙소 비번·예약번호 포함 — 남에게 보내지 마세요';
  const glued = glueToastWords(glueToastDots(src));
  ok(glued.includes(`숙소${NBSP}비번·예약번호`), '숙소 비번 nbsp 묶음이 없다');
  ok(glued.replace(/\u00A0/g, ' ') === src, '글자·문장이 원문과 달라졌다');
  ok(!canStartLineWithDot(glued), "'·' 앞에 줄바꿈 자리가 남았다");
  return '요약/경고 문구 · EN 동일 · nbsp + nowrap · · 행두 0';
});

await check('③ 06a 게스트 세로 여백 정돈 — main space-y-1.5 · 배너 py-2.5 · 요약 leading-[17px] · 프로필 pt-2.5 pb-3 · 아바타 h-12 w-12 · 통계 gap-1.5 py-1.5/박스 py-2 · 카드 p-3 · 흐름 mt-1.5 space-y-[3px]', () => {
  const ss = read('src/components/SettingsScreen.tsx');
  ok(ss.includes('flex-1 space-y-1.5 px-4 pb-[calc(env(safe-area-inset-bottom,0px)+104px)] pt-2 max-[380px]:pt-1.5'), 'main space-y-1.5 아님');
  ok(ss.includes('rounded-2xl border border-[#F3D9A4] bg-[#FFF9EC] px-3.5 py-2.5 ${guestWarnOpen ? \'max-[380px]:py-2\' : \'max-[380px]:py-2.5\'}'), '배너 py-2.5 아님');
  ok(ss.includes('-mt-2 px-1 text-[13px] leading-[17px] text-ink'), "보관 요약 leading-[17px] 아님");
  ok(ss.includes('px-4 pb-3 pt-2.5') && ss.includes('flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20'), '프로필 패딩/아바타 48 아님');
  ok(ss.includes('grid grid-cols-2 gap-1.5 bg-white px-3 py-1.5'), '통계 그리드 gap-1.5/py-1.5 아님');
  ok((ss.match(/rounded-\[16px\] bg-\[#F4F7FB\] px-3 py-2\b/g) ?? []).length === 2, '통계 박스 py-2 (2개) 아님');
  ok(ss.includes('col-span-2 px-1 text-[12px] font-semibold leading-[16px] text-ink-mute'), '통계 노트 leading-[16px] 아님');
  ok(ss.includes('card p-3 ${guestWarnOpen ? \'max-[380px]:px-2.5 max-[380px]:py-2\' : \'max-[380px]:p-2.5\'}'), '카드 p-3 아님');
  ok(ss.includes('mt-1.5 space-y-[3px] max-[380px]:space-y-0.5'), '흐름 mt-1.5/space-y-[3px] 아님');
  ok(ss.includes("${guestWarnOpen ? '!mt-[52px] max-[380px]:!mt-[48px]' : '!mt-2.5 max-[380px]:!mt-2'} flex items-center justify-center gap-1.5"), "'또는 · Google' 여백(펼침 36/≤380 48 · 접힘 10/8) 아님");
  const ck = read('src/components/plan/ChecklistTab.tsx');
  ok(ck.includes('<p className="mt-1.5 text-[19px] font-extrabold text-ink">') && ck.includes('scroll-mt-[calc(env(safe-area-inset-top,0px)+104px)]'), '준비물 scroll-mt 104 유지 깨짐');
  return '390 여백 정돈 10종 · 준비물 scroll-mt 104 유지';
});

await check('④ 버전 0.8.206 (v23.206) · SW moaplan-v23.206 · 스크립트 등록 · 20r11 완주 3,437(0x20ab · 누적 22,437) / 33r5 완주 284(0x33a5 · 누적 1,004)', () => {
  ok(APP_VERSION === '0.8.206' && BUILD_TAG === 'v23.206' && APP_VERSION_LABEL === '0.8.206 (v23.206)' && SW_CACHE_VERSION === 'moaplan-v23.206', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.206', 'package.json 버전');
  ok(pkg.scripts['verify:v23205:unit'] && pkg.scripts['verify:v23205'] && pkg.scripts['v23205-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.206'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b11-ids.json'));
  ok(r20.size === 3437 && r20.round === 20 && r20.batch_no === 11 && r20.seed === 0x20ab && new Set(r20.ids).size === 3437, `round20b11 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set<string>();
  for (let b = 1; b <= 10; b += 1) for (const id of JSON.parse(read(`qa-results/round20b${b}-ids.json`)).ids) prev.add(id);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b11 이 1~10차 표본과 겹친다');
  ok(new Set([...prev, ...r20.ids]).size === 22437, `단위 누적 합집합 ${new Set([...prev, ...r20.ids]).size} ≠ 22437`);
  const r33 = JSON.parse(read('qa-results/a10-r33b5-ids.json'));
  ok(r33.size === 284 && r33.round === 33 && r33.batch_no === 5 && r33.seed === 0x33a5 && new Set(r33.ids).size === 284, `a10-r33b5 표본 이상 ${r33.size}/${r33.round}/${r33.seed}`);
  const prev33 = new Set<string>();
  for (let b = 1; b <= 4; b += 1) for (const id of JSON.parse(read(`qa-results/a10-r33b${b}-ids.json`)).ids) prev33.add(id);
  ok(r33.ids.every((id: string) => !prev33.has(id)), 'a10-r33b5 가 33r1~r4 와 겹친다');
  ok(new Set([...prev33, ...r33.ids]).size === 1004, `A10 33라운드 누적 합집합 ${new Set([...prev33, ...r33.ids]).size} ≠ 1004`);
  const all10 = readFileSync('qa-matrix/axes/A10-live-server.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  ok(r33.ids.every((id: string) => all10.some((c: { id: string }) => c.id === id)), 'a10-r33b5 에 풀 밖 id 가 있다');
  ok(r33.halves?.chunk1 === 73 && r33.halves?.chunk2 === 71 && r33.halves?.chunk3 === 70 && r33.halves?.chunk4 === 70, '33r5 청크 73+71+70+70 아님');
  return '0.8.206 (v23.206) · round20b11 3,437(0x20ab · 누적 22,437/22,437) · a10-r33b5 284(0x33a5 · 73+71+70+70 · 누적 1,004/1,004)';
});

await check('⑤ 마스터 풀 100% 완주 리포트 — round20b11 c1~c4 = 3,437 통과 · a10-r33b5 c1~c4 = 284 통과 · 실패 0', () => {
  let uT = 0; let uP = 0; let uF = 0;
  for (let c = 1; c <= 4; c += 1) {
    const r = JSON.parse(read(`qa-results/round20b11-c${c}.json`));
    uT += r.size; uP += r.passed; uF += r.failed;
  }
  ok(uT === 3437 && uP === 3437 && uF === 0, `단위 완주 리포트 ${uP}/${uT} 실패 ${uF}`);
  let aT = 0; let aP = 0; let aF = 0;
  for (let c = 1; c <= 4; c += 1) {
    const r = JSON.parse(read(`qa-results/a10-r33b5-c${c}.json`));
    aT += r.total; aP += r.passed; aF += r.failed;
  }
  ok(aT === 284 && aP === 284 && aF === 0, `A10 완주 리포트 ${aP}/${aT} 실패 ${aF}`);
  return `단위 20r11 ${uP}/${uT} · A10 33r5 ${aP}/${aT} · 실패 0 → 누적 22,437/22,437 · 1,004/1,004`;
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.206 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
