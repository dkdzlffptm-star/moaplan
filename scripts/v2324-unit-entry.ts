/**
 * v23.24 단위 검증 — 이번 회차에 바꾼 것(조사 표기·화면 문구 계약·버전).
 *
 *   node_modules/.bin/esbuild scripts/v2324-unit-entry.ts --bundle --format=esm --platform=node --outfile=qa-results/v2324-unit.mjs --define:import.meta.env='{"BASE_URL":"/","PROD":false,"VITE_SUPABASE_URL":"","VITE_SUPABASE_ANON_KEY":"","VITE_GOOGLE_MAPS_API_KEY":"","VITE_KAKAO_MAPS_API_KEY":"","VITE_SOCIAL_LOGIN_ENABLED":""}'
 *   node qa-results/v2324-unit.mjs qa-results/v2324-unit.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { withEulReul, withEunNeun } from '../src/lib/format';
import { APP_VERSION_LABEL, SW_CACHE_VERSION } from '../src/lib/version';
import { normalizePoll } from '../src/lib/polls';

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
function eq(actual: unknown, expected: unknown, label: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
  }
}
function ok(cond: boolean, message: string) {
  if (!cond) throw new Error(message);
}
const read = (file: string) => readFileSync(file, 'utf8');

function main() {
  // JOSA-1 — 받침에 맞는 을/를
  check('JOSA-1 받침에 맞는 을/를', () => {
    eq(withEulReul('돼지국밥'), '을', '돼지국밥');
    eq(withEulReul('밀면'), '을', '밀면');
    eq(withEulReul('회'), '를', '회');
    eq(withEulReul('광안리 해변'), '을', '해변');
    eq(withEulReul('스타벅스'), '를', '스타벅스');
    return '돼지국밥을 · 밀면을 · 회를';
  });

  // JOSA-2 — 은/는
  check('JOSA-2 받침에 맞는 은/는', () => {
    eq(withEunNeun('부산'), '은', '부산');
    eq(withEunNeun('오사카'), '는', '오사카');
    return '부산은 · 오사카는';
  });

  // JOSA-3 — 한글이 아닌 끝(영문·이모지)은 예전처럼 안전한 표기로
  check('JOSA-3 영문·이모지 끝은 (을)를 유지', () => {
    eq(withEulReul('Busan'), '(을)를', 'Busan');
    eq(withEulReul(''), '(을)를', '빈 값');
    eq(withEunNeun('Tokyo'), '(은)는', 'Tokyo');
    return 'Busan(을)를 · Tokyo(은)는';
  });

  // JOSA-4 — 숫자로 끝나는 이름은 읽는 소리 규칙으로 확정(영·일·삼·육·칠·팔=을 / 이·사·오·구=를)
  check('JOSA-4 숫자 끝은 확정된 조사', () => {
    eq(withEulReul('Day 1'), '을', 'Day 1');
    eq(withEulReul('코스 2'), '를', '코스 2');
    eq(withEulReul('투표 3'), '을', '투표 3');
    eq(withEulReul('4'), '를', '4');
    eq(withEulReul('6'), '을', '6');
    eq(withEulReul('0'), '을', '0');
    eq(withEulReul('9'), '를', '9');
    return 'Day 1을 · 코스 2를 · 투표 3을 · 4를 · 6을';
  });

  // POLL-1 — 손상·구버전 옵션(name 없음)은 '선택지' 로 살아남고, 정상 옵션은 이름 그대로
  check('POLL-1 투표 옵션 정규화', () => {
    const poll = normalizePoll({
      id: 'p1',
      question: '점심?',
      options: [{ id: 'o1', name: '돼지국밥', category: 'food', votes: 2, cost: 0 }, { id: 'o2', votes: -3 }],
      ballots: [{ voter: '나', option_ids: ['o1'], voted_at: '2026-12-12T00:00:00Z' }],
    } as never);
    eq(poll.options[0].name, '돼지국밥', '첫 옵션');
    eq(poll.options[1].name, '선택지', '이름 없는 옵션');
    eq(poll.options[1].votes, 0, '음수 득표 방어');
    return '이름·득표 정규화';
  });

  // SRC-1 — 투표 확정 문구가 조사 헬퍼를 쓴다(‘(을)를’ 하드코딩 제거)
  check('SRC-1 확정 버튼 문구가 withEulReul 사용', () => {
    const src = read('src/components/plan/PollCard.tsx');
    ok(!/1위 ‘\$\{winner\.name\}’\(을\)를/.test(src), 'PollCard 에 (을)를 하드코딩이 남아 있다');
    ok(src.includes('withEulReul(winner.name)'), 'PollCard 가 withEulReul 을 쓰지 않는다');
    const mapSrc = read('src/components/map/MapPickerSheet.tsx');
    ok(!/을\(를\)/.test(mapSrc) && !/\(을\)를 Day/.test(mapSrc), 'MapPickerSheet 에 (을)를 표기가 남아 있다');
    ok(mapSrc.includes('withEulReul(finalName)'), 'MapPickerSheet 가 withEulReul 을 쓰지 않는다');
    return 'PollCard · MapPickerSheet';
  });

  // SRC-2 — 준비물 탭: 목록이 추천 묶음보다 위, 날씨 카드는 접힘 상태를 갖는다
  check('SRC-2 준비물 탭 순서·접기', () => {
    const src = read('src/components/plan/ChecklistTab.tsx');
    const listAt = src.indexOf('<div className="space-y-1.5">');
    const packsAt = src.indexOf('data-testid="checklist-packs"');
    ok(listAt > 0 && packsAt > listAt, '추천 묶음이 목록보다 앞에 있다');
    ok(src.includes('weatherOpen') && src.includes("data-open={weatherOpen ? '1' : '0'}"), '날씨 카드 접기 상태가 없다');
    ok(src.includes('useState(() => (plan.checklist ?? []).length === 0)'), '날씨 카드가 담는 순간 자동으로 접힌다(레이아웃 시프트)');
    ok(src.includes('min-h-[32px]'), '담당자 배지 최소 터치 영역이 없다');
    return `목록 ${listAt} < 묶음 ${packsAt}`;
  });

  // SRC-3 — 포토북 30장 안내 중복 제거
  check('SRC-3 포토북 30장 안내 한 번', () => {
    const src = read('src/components/plan/PhotobookTab.tsx');
    ok(!src.includes("tr('무료로 일정당 30장까지', 'Up to 30 photos per plan for free')"), '초록 카드의 30장 칩이 남아 있다');
    ok(!src.includes("tr('사진을 올리면 장소·시간순으로 자동 정리돼요.'"), '빈 화면의 자동 정리 문장이 중복된다');
    return '칩·중복 문장 제거';
  });

  // SRC-4 — 공동보관함 지역 칩은 두 개 이상일 때만, 좋아요 안내는 장소가 있을 때만
  check('SRC-4 공동보관함 빈 상태 정리', () => {
    const src = read('src/components/stash/StashScreen.tsx');
    ok(src.includes('{regions.length > 1 && ('), '지역 칩 줄에 조건이 없다');
    ok(src.includes('filtered.length > 0 ? ('), '좋아요 안내에 조건이 없다');
    ok(src.includes('위의 ‘장소 담기’에서 이름을 검색하거나'), '빈 상태 안내 문구가 갱신되지 않았다');
    return '칩·안내 조건';
  });

  // SRC-5 — 맞춤법: '돌아옮니다' 같은 오타가 남지 않는다
  check('SRC-5 사용자 문구 오타 없음', () => {
    const files = ['src/components/stash/StashScreen.tsx', 'src/components/plan/ChecklistTab.tsx', 'src/components/plan/PhotobookTab.tsx'];
    const bad = files.filter((file) => /돌아옮니다|됬|됩니요/.test(read(file)));
    eq(bad, [], '오타가 남은 파일');
    return '3개 파일 정상';
  });

  // VER-1 — 버전 문자열
  // v23.37: 배포마다 올라가는 버전을 고정하지 않는다 — 표기 모양만 본다.
  check('VER-1 버전 문자열 모양(x.y.z (vN.NN))', () => {
    eq(/^\d+\.\d+\.\d+ \(v\d+\.\d+\)$/.test(APP_VERSION_LABEL), true, 'APP_VERSION_LABEL');
    eq(/^moaplan-v\d+\.\d+$/.test(SW_CACHE_VERSION), true, 'SW_CACHE_VERSION');
    return APP_VERSION_LABEL;
  });

  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(
    process.argv[2] ?? 'qa-results/v2324-unit.json',
    JSON.stringify({ at: new Date().toISOString(), total: results.length, passed: results.length - failed, failed, results }, null, 1),
  );
  console.log(`\n==== v23.24 단위 ${results.length - failed}/${results.length} ====`);
  if (failed > 0) process.exitCode = 1;
}

main();
