/**
 * v23.36 단위 검증 — 비회원 공유 동선 지도 + 공동보관함/마이 터치 타깃 + 되돌리기 바 위치
 *
 *   ① 버전·서비스워커 일치 (0.8.36 / v23.36)
 *   ② 공유 링크가 길어 줄여 담아도 **좌표는 남는다** — 장소 15곳·메모가 길어 level 1 로 내려가도
 *      받은 사람 화면의 Day별 동선 지도에 핀이 그려진다(예전에는 level 1 부터 좌표를 버려 '지도에 0곳').
 *   ③ 아주 긴 일정(50곳·긴 주소)은 주소를 먼저 던지고 좌표는 끝까지 남긴다.
 *   ④ 짧은 일정은 지금처럼 메모·주소를 그대로 담는다(회귀 없음).
 *   ⑤ AI 코스 '되돌리기' 바는 하단 탭 위·시트 아래(z 890)에 뜬다 — 탭·저장 버튼을 가리지 않는다.
 *   ⑥ 공동보관함의 보드 초대·지도에서 추가·접기·지역 칩, 마이의 언어·테마 칩이 32px 이상.
 *   ⑦ 선택한 장소가 있으면 '이 일정에 담기' 바가 하단 탭 위에 고정된다.
 *   ⑧ 타임라인 시간 칩이 32px — 누르면 수정 창이 열린다.
 *
 *   npm run verify:v2336:unit
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { SHARE_URL_LIMIT, encodeShareSnapshot, decodeShareSnapshot } from '../src/lib/sharePayload';
import type { Plan, PlanItem } from '../src/lib/types';

const results: { name: string; ok: boolean; detail: string }[] = [];
function check(name: string, fn: () => string | Promise<string>) {
  return Promise.resolve()
    .then(fn)
    .then((detail) => {
      results.push({ name, ok: true, detail });
      console.log(`PASS · ${name} — ${detail}`);
    })
    .catch((error) => {
      const detail = error instanceof Error ? error.message : String(error);
      results.push({ name, ok: false, detail });
      console.log(`FAIL · ${name} — ${detail}`);
    });
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');

const planBase: Plan = {
  id: 'p1',
  owner_id: 'u1',
  title: '부산 2박 3일',
  kind: 'travel',
  start_date: '2026-12-28',
  end_date: '2026-12-30',
  destination: '부산',
  memo: '숙소 체크인 15시 · 예약번호 ABC123',
  emoji: '🌊',
  currency: 'KRW',
  budget_krw: 500000,
  flights: [],
  checklist: [],
  pinned_info: [],
  polls: [],
  members: [],
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
} as unknown as Plan;

function mkItems(count: number, memoLen = 40, addrLen = 10, varied = false): PlanItem[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `i${i}`,
    plan_id: 'p1',
    day_index: 1 + (i % 3),
    sort_order: i + 1,
    time: `0${(i % 9) + 1}:00`,
    title: `장소 ${i} 해운대 광안리`,
    category: 'sight',
    address: '부산 해운대구 '.repeat(Math.max(1, Math.round(addrLen / 8))).slice(0, addrLen),
    // varied=true 면 압축이 잘 안 되는 서로 다른 글자열 — 링크 한도(1,800자)를 실제로 넘기는 경우를 만든다.
    memo: varied ? Array.from({ length: memoLen }, (_, k) => (((i + 1) * (k + 13) * 2654435761) % 36).toString(36)).join('') : '메'.repeat(memoLen),
    cost: 0,
    lat: 35.1 + i * 0.001,
    lng: 129.1 + i * 0.001,
    open_hours: '09:00~18:00',
    closed_day: '월',
    likes: 0,
    created_at: '2026-12-01T00:00:00Z',
  })) as unknown as PlanItem[];
}

async function main() {
  /* v23.37: 옛 회차 검사는 버전 리터럴을 보지 않는다 — 표기 세 곳(package·version.ts·sw.js)의
     일치만 본다. 버전을 올릴 때마다 지난 회차 검사가 깨지던 문제를 없앤다(v23.36 회차 기록). */
  await check('VER-1 버전 표기 세 곳 일치(package.json = version.ts = sw.js)', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    ok(pkg.version === APP_VERSION, `package.json ${pkg.version} ≠ ${APP_VERSION}`);
    ok(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), APP_VERSION_LABEL);
    ok(read('public/sw.js').includes(`'${SW_CACHE_VERSION}'`), `sw.js 캐시 이름 != ${SW_CACHE_VERSION}`);
    return `${APP_VERSION_LABEL} · ${SW_CACHE_VERSION}`;
  });

  await check('SHARE-1 길어서 줄인 링크도 좌표는 남는다(핀·동선 보존)', async () => {
    const items = mkItems(32, 320, 40, true);
    const code = await encodeShareSnapshot(planBase, items);
    ok(code.length <= SHARE_URL_LIMIT, `링크 ${code.length}자 > ${SHARE_URL_LIMIT}`);
    const decoded = await decodeShareSnapshot(code);
    ok(Boolean(decoded), '복원 실패');
    const withCoords = decoded!.items.filter((it) => typeof it.lat === 'number' && typeof it.lng === 'number');
    ok(withCoords.length === decoded!.items.length, `좌표 있는 장소 ${withCoords.length}/${decoded!.items.length}`);
    ok(decoded!.trimmed === true, `줄여 담은 표시(trimmed)가 없다 — 링크 ${code.length}자 · 항목 ${items.length} · 메모 ${items[0].memo?.length}자`);
    return `${code.length}자 · trimmed=${decoded!.trimmed} · 좌표 ${withCoords.length}/${decoded!.items.length}`;
  });

  await check('SHARE-2 아주 긴 일정은 주소를 먼저 던지고 좌표는 남긴다', async () => {
    const items = mkItems(50, 80, 160);
    const code = await encodeShareSnapshot(planBase, items);
    ok(code.length <= SHARE_URL_LIMIT, `링크 ${code.length}자`);
    const decoded = await decodeShareSnapshot(code);
    ok(Boolean(decoded), '복원 실패');
    ok(decoded!.items.length > 0, '장소가 모두 빠졌다');
    const coords = decoded!.items.filter((it) => typeof it.lat === 'number' && typeof it.lng === 'number').length;
    ok(coords === decoded!.items.length, `좌표 ${coords}/${decoded!.items.length}`);
    const anyAddr = decoded!.items.some((it) => (it.address ?? '').length > 0);
    return `${code.length}자 · 장소 ${decoded!.items.length}+잘림 ${decoded!.dropped} · 좌표 ${coords} · 주소 남음=${anyAddr}`;
  });

  await check('SHARE-3 짧은 일정은 메모·주소를 그대로 담는다', async () => {
    const items = mkItems(4, 12, 12);
    const code = await encodeShareSnapshot(planBase, items);
    const decoded = await decodeShareSnapshot(code);
    ok(Boolean(decoded), '복원 실패');
    ok(decoded!.trimmed === false, '짧은 일정인데 줄여 담았다');
    ok(decoded!.items.every((it) => (it.memo ?? '').length > 0), '메모가 빠졌다');
    ok(decoded!.items.every((it) => (it.address ?? '').length > 0), '주소가 빠졌다');
    ok(decoded!.plan.memo.includes('ABC') === false, '예약번호가 가려지지 않았다');
    return `${code.length}자 · 메모·주소 보존`;
  });

  await check('UNDO-1 되돌리기 바는 탭 위·시트 아래', () => {
    const src = read('src/components/AiPlanModal.tsx');
    ok(/data-testid="ai-undo-bar"/.test(src), 'ai-undo-bar 없음');
    ok(/z-\[890\]/.test(src), 'z-index 가 890 이 아니다(시트 900 아래여야 한다)');
    ok(/bottom-\[calc\(env\(safe-area-inset-bottom,0px\)\+88px\)\]/.test(src), '하단 탭 위(88px)가 아니다');
    ok(/pointer-events-none fixed bottom/.test(src), '바가 아래 화면의 탭을 가로챈다(pointer-events-none 아님)');
    ok(!/z-\[950\]/.test(src), '옛 z-950 이 남아 있다');
    return 'z-890 · bottom env+88 · pointer-events-none';
  });

  await check('STASH-1 보관함 버튼·칩이 32px 이상', () => {
    const src = read('src/components/stash/StashScreen.tsx');
    ok(/min-h-\[32px\] items-center gap-1 px-1\.5 py-2 font-bold text-brand/.test(src), '보드 초대 32px 아님');
    ok(/지도에서 추가[\s\S]{0,60}/.test(src) && /min-h-\[32px\][^>]*rounded-lg bg-brand[\s\S]{0,120}지도에서 추가/.test(src), '지도에서 추가 32px 아님');
    ok(/min-h-\[32px\][^>]*items-center[^>]*>\s*\{showBoardMap/.test(src) || /showBoardMap[\s\S]{0,120}min-h-\[32px\]/.test(src), '접기 32px 아님');
    ok(/min-h-\[32px\][^>]*rounded-full[\s\S]{0,120}region === r/.test(src), '지역 칩 32px 아님');
    ok(/min-h-\[36px\][^>]*stash-course-import|stash-course-import[\s\S]{0,200}min-h-\[36px\]/.test(src), '내 일정 장소 가져오기 36px 아님');
    return '초대·지도 추가·접기·지역 칩·가져오기';
  });

  await check('STASH-2 선택 바는 하단 탭 위에 고정된다', () => {
    const src = read('src/components/stash/StashScreen.tsx');
    ok(/fixed inset-x-4 bottom-\[calc\(env\(safe-area-inset-bottom,0px\)\+80px\)\]/.test(src), '선택 바가 fixed 가 아니다');
    ok(/pb-\[calc\(env\(safe-area-inset-bottom,0px\)\+240px\)\]/.test(src), '선택 시 목록 아래 여백이 없다');
    ok(/data-testid="stash-add-to-plan"/.test(src), '이 일정에 담기 버튼 없음');
    return 'fixed bottom env+80 · 목록 여백 240';
  });

  await check('MYPAGE-1 언어·테마 칩 32px · 섹션 라벨 대비 상향', () => {
    const src = read('src/components/SettingsScreen.tsx');
    ok(/settings-lang-\$\{code\}[\s\S]{0,260}min-h-\[32px\]/.test(src), '언어 칩 32px 아님');
    ok(/settings-theme-\$\{item.code\}[\s\S]{0,300}min-h-\[32px\]/.test(src), '테마 칩 32px 아님');
    const labels = src.match(/px-4 pb-1 pt-3 text-\[10\.5px\] font-extrabold tracking-wide text-ink-soft/g) ?? [];
    ok(labels.length >= 5, `섹션 라벨(ink-soft) ${labels.length}개`);
    ok(!/px-4 pb-1 pt-3[^"]*text-ink-(faint|mute)/.test(src), '섹션 라벨에 흐린 색(ink-faint/mute)이 남아 있다');
    return `언어·테마 칩 · 섹션 라벨 ${labels.length}개`;
  });

  await check('CARD-1 타임라인 시간 칩 32px', () => {
    const src = read('src/components/plan/TimelineTab.tsx');
    ok(/flex min-h-\[32px\] w-full items-center justify-end whitespace-nowrap rounded-md text-right/.test(src), '시간 칩 32px 아님');
    return 'min-h 32';
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(
    'qa-results/v2336-unit.json',
    JSON.stringify({ version: APP_VERSION_LABEL, passed: results.length - failed, failed, results }, null, 1),
  );
  console.log(`\n==== v23.36 단위 ${results.length - failed}/${results.length} ====`);
  if (failed) process.exit(1);
}

void main();
