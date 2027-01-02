/**
 * v23.205 단위 검증 — 모아플랜 디자인·UI 개편 66탄(v23.205 · 무료·웹 · 목표 9.5).
 *   ① 라이브 보관함 중복 보드 원인·수정 — restoreBackupData 가 같은 이름의 기존 보관함이 있으면 새 보드를 만들지 않고
 *      그 보관함에 합치며(같은 이름 장소는 건너뜀), 보드가 없을 때만 새로 만든다.
 *   ② 표시 목록 안전 가드 — groupBoardsByName 이 같은 이름·같은 공유 여부의 보드를 하나로 묶고 장소를 모두 보여 준다 ·
 *      StashScreen 이 displayBoards 로 알약을 그리고(data-testid=stash-board-pill) ensureBoardId 동시 생성을 막는다.
 *   ③ 정리 — 백업 성공 토스트 '백업했어요 · 숙소…'(마침표 제거) · 시장 3곳(구로몬/광장/자갈치) 카테고리 명소 ·
 *      하단 토스트 문구 break-keep+text-balance(외톨이 단어 줄바꿈 방지).
 *   ④ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록 · 단위 20라운드 5차(1,900 · 0x20a5 · 1~4차 제외) /
 *      A10 32라운드 5차(180 · 0x32a5 · 1~4차 제외).
 *
 *   npm run verify:v23199:unit
 */
import { readFileSync } from 'node:fs';
import { APP_VERSION, APP_VERSION_LABEL, BUILD_TAG, SW_CACHE_VERSION } from '../src/lib/version';
import { db } from '../src/services/db';
import { restoreBackupData } from '../src/lib/backupRestore';
import { findSameNameBoard, groupBoardsByName, normalizeBoardName, stashNameKey } from '../src/lib/stashBoards';
import { guessCategory } from '../src/lib/placeCategory';
import { searchPlaces } from '../src/data/places';
import type { StashBoard, StashItem } from '../src/types';
import type { BackupData } from '../src/lib/backup';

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

const board = (id: string, name: string, isShared = false): StashBoard => ({
  id,
  owner_id: 'u_test',
  name,
  members: ['게스트'],
  is_shared: isShared,
  invite_slug: id,
  created_at: '2027-01-01T00:00:00.000Z',
});
const stash = (id: string, board_id: string, name: string): StashItem => ({
  id,
  board_id,
  region: '오사카',
  name,
  category: 'food',
  source: '여러 곳 붙여넣기',
  memo: '',
  cost: 0,
  lat: 34.665,
  lng: 135.506,
  created_at: '2027-01-01T00:00:00.000Z',
} as StashItem);

/* ① — 실제 restoreBackupData 를 stubbed db 로 실행 */
await check('① 보관함 복원 중복 방지 — 같은 이름 보관함은 새로 만들지 않고 합치고 · 같은 장소는 건너뜀', async () => {
  const orig = {
    listBoards: db.listBoards,
    listStashes: db.listStashes,
    createBoard: db.createBoard,
    addStash: db.addStash,
  };
  try {
    /* 케이스 A — 이미 '내 보관함'(1곳)이 있고, 백업에 같은 이름 보관함(3곳, 이름 끝 공백) */
    let created = 0;
    const added: { board_id: string; name: string }[] = [];
    const existing = board('b_existing', '내 보관함');
    db.listBoards = async () => [existing];
    db.listStashes = async () => [stash('s0', 'b_existing', '도톤보리 & 글리코상')];
    db.createBoard = async (input) => {
      created += 1;
      return board('b_new', input.name);
    };
    db.addStash = async (input) => {
      added.push({ board_id: input.board_id, name: input.name });
      return stash(`s${added.length}`, input.board_id, input.name);
    };
    const dataA: BackupData = {
      plans: [],
      saved_places: [],
      boards: [
        {
          board: board('b_old', '내 보관함 '),
          items: [
            stash('s1', 'b_old', '도톤보리 & 글리코상'),
            stash('s2', 'b_old', '구로몬 시장'),
            stash('s3', 'b_old', '오코노미야키 미즈노'),
          ],
        },
      ],
    };
    const sumA = await restoreBackupData(dataA);
    ok(created === 0, `같은 이름 보관함이 있는데 새 보드를 ${created}개 만들었다`);
    ok(sumA.boards === 0 && sumA.boardsMerged === 1, `합침 집계 이상 ${JSON.stringify(sumA)}`);
    ok(sumA.stashes === 2 && sumA.mergedStashes === 2 && sumA.stashesSkipped === 1, `장소 집계 이상 ${JSON.stringify(sumA)}`);
    ok(added.length === 2 && added.every((row) => row.board_id === 'b_existing'), `기존 보드로 담기지 않았다 ${JSON.stringify(added)}`);
    ok(!added.some((row) => row.name === '도톤보리 & 글리코상'), '이미 있던 장소를 또 담았다');

    /* 케이스 B — 보드가 하나도 없으면 새 보드를 하나 만들고 3곳을 담는다 */
    created = 0;
    added.length = 0;
    db.listBoards = async () => [];
    db.listStashes = async () => [];
    db.createBoard = async (input) => {
      created += 1;
      return board('b_new', input.name);
    };
    const sumB = await restoreBackupData({ ...dataA, boards: [{ board: board('b_old', '내 보관함'), items: dataA.boards[0].items }] });
    ok(created === 1 && sumB.boards === 1 && sumB.boardsMerged === 0, `새 보드 생성 이상 ${JSON.stringify(sumB)} created=${created}`);
    ok(sumB.stashes === 3 && sumB.stashesSkipped === 0 && added.every((row) => row.board_id === 'b_new'), `새 보드 장소 집계 이상 ${JSON.stringify(sumB)}`);

    /* 케이스 C — 백업 안에 같은 이름 보관함이 두 번 있어도 두 번째는 첫 번째(방금 만든 보드)에 합친다 */
    created = 0;
    added.length = 0;
    const stored = new Map<string, StashItem[]>();
    db.listStashes = async (boardId?: string) => stored.get(boardId ?? '') ?? [];
    db.createBoard = async (input) => {
      created += 1;
      const b = board(`b_new${created}`, input.name);
      stored.set(b.id, []);
      return b;
    };
    db.addStash = async (input) => {
      const row = stash(`c${added.length + 10}`, input.board_id, input.name);
      added.push({ board_id: input.board_id, name: input.name });
      stored.set(input.board_id, [...(stored.get(input.board_id) ?? []), row]);
      return row;
    };
    const sumC = await restoreBackupData({
      ...dataA,
      boards: [
        { board: board('b_old1', '공동 보드'), items: [stash('c1', 'b_old1', '도톤보리')] },
        { board: board('b_old2', '공동 보드'), items: [stash('c2', 'b_old2', '도톤보리'), stash('c3', 'b_old2', '오사카성')] },
      ],
    });
    ok(created === 1 && sumC.boards === 1 && sumC.boardsMerged === 1 && sumC.stashes === 2 && sumC.stashesSkipped === 1, `같은 이름 보관함 2개 처리 이상 ${JSON.stringify(sumC)}`);
  } finally {
    Object.assign(db, orig);
  }
  const br = code('src/lib/backupRestore.ts');
  ok(br.includes('findSameNameBoard'), '복원이 같은 이름 보관함 찾기를 쓰지 않는다');
  ok(/db\.listBoards\(\)/.test(br), '복원이 기존 보관함 목록을 읽지 않는다');
  ok(/summary\.boardsMerged \+= 1/.test(br) && /summary\.stashesSkipped \+= 1/.test(br), '합침·건너뜀 집계가 없다');
  ok(/summary\.mergedStashes \+= 1/.test(br), '기존 보관함에 더한 장소 집계가 없다');
  return '같은 이름 보관함 → 새 보드 0 · 기존 보드에 새 장소만 추가(이미 있던 곳 건너뜀) · 보드 없을 때만 생성 · 백업 내 중복 이름도 합침';
});

await check('② 표시 목록 안전 가드 — groupBoardsByName 중복 묶음 · StashScreen displayBoards/ensureBoardId 가드', () => {
  const p1 = board('b1', '내 보관함');
  const p2 = board('b2', '내 보관함 ');
  const shared = board('b3', '내 보관함', true);
  const other = board('b4', '오사카 맛집');
  const g = groupBoardsByName([p1, p2, shared, other]);
  ok(g.length === 3, `그룹 수 이상 ${g.length}`);
  ok(g[0].primary.id === 'b1' && g[0].ids.join(',') === 'b1,b2', `비공개 같은 이름이 묶이지 않았다 ${JSON.stringify(g[0])}`);
  ok(g[1].primary.id === 'b3' && g[1].ids.length === 1, '공유 여부가 다르면 별도 그룹이어야 한다');
  ok(findSameNameBoard([p1, shared], { name: ' 내 보관함 ', is_shared: true })?.id === 'b3', '같은 공유 여부 보드를 우선하지 않는다');
  ok(findSameNameBoard([p1], { name: '내 보관함', is_shared: true })?.id === 'b1', '같은 이름 보드를 찾지 못한다');
  ok(normalizeBoardName('  내   보관함 ') === '내 보관함' && stashNameKey(' 구로몬  시장 ') === '구로몬 시장', '이름 정규화 이상');

  const ss = code('src/components/stash/StashScreen.tsx');
  ok(/groupBoardsByName\(boards\)/.test(ss), 'StashScreen 이 보드 묶음을 쓰지 않는다');
  ok(/displayBoards\.map\(\(b\) => \(/.test(ss), '알약을 displayBoards 로 그리지 않는다');
  ok(/data-testid="stash-board-pill"/.test(ss), '보드 알약 data-testid 가 없다');
  ok(!/\{boards\.map\(\(b\) => \(/.test(ss), '옛 boards.map 알약 렌더가 남았다');
  ok(/activeBoardIds\.has\(/.test(ss), '중복 묶음의 장소를 합쳐 보여 주지 않는다');
  ok(/ensureBoardRef/.test(ss) && /if \(ensureBoardRef\.current\) return ensureBoardRef\.current;/.test(ss), 'ensureBoardId 동시 생성 가드가 없다');
  return '같은 이름·공유 여부 보드 묶음(b1+b2) · 알약 1개 · 묶음 장소 모두 표시 · ensureBoardId 진행 중 생성 재사용';
});

check('③ 문장부호·분류·줄바꿈 정리 — 백업 토스트 마침표 제거 · 시장 3곳 명소 · 토스트 break-keep/text-balance', () => {
  const ss = code('src/components/SettingsScreen.tsx');
  /* v23.205 ① 계약 갱신 — 2줄 압축 띠: 1줄 '… 보관함 N개 백업됨'(마침표 없음) · 2줄 '숙소 비번·예약번호 포함 — 남에게 보내지 마세요'. */
  ok(ss.includes('개 백업됨`'), '백업 성공 문구가 바뀌었다');
  ok(!/백업했어요\./.test(ss), '백업 안내에 마침표가 남아 ". ·" 가 된다');
  ok(ss.includes("'숙소 비번·예약번호 포함 — 남에게 보내지 마세요'"), '민감정보 경고 줄이 없다');
  ok(/summary\.boardsMerged/.test(ss) && /summary\.mergedStashes/.test(ss) && /summary\.stashesSkipped/.test(ss), '복원 결과에 합침·건너뜀 안내가 없다');
  ok(ss.includes('이미 있던 보관함 장소 ${summary.stashesSkipped}곳은 건너뜀'), '건너뜀 안내 문구가 없다');

  ok(guessCategory('구로몬 시장') === 'sight', '규칙상 시장은 명소여야 한다');
  const hit = searchPlaces('구로몬 시장', 3)[0];
  ok(hit?.name === '구로몬 시장' && hit?.category === 'sight', `추천 데이터 분류 이상 ${hit?.category}`);
  const placesTs = code('src/data/places.ts');
  ok(/\{ id: 'p21', name: '구로몬 시장', category: 'sight'/.test(placesTs), '구로몬 시장 데이터가 식당으로 남았다');
  ok(/\{ id: 'p7', name: '광장시장', category: 'sight'/.test(placesTs) && /\{ id: 'p43', name: '자갈치시장', category: 'sight'/.test(placesTs), '다른 시장 데이터와 규칙이 어긋난다');

  const toast = code('src/components/ui/Toast.tsx');
  /* v23.205 ② 계약 갱신 — 한 줄 상단 알약만 truncate, 하단 토스트와 wrap 상단 알약은 break-keep+text-balance. */
  ok(/toast\.placement === 'top' && !toast\.wrap \? 'min-w-0 truncate' : 'min-w-0 break-keep text-balance'/.test(toast), '하단 토스트 문구에 break-keep/text-balance 가 없다');
  return '백업했어요 · 숙소… · 구로몬/광장/자갈치 시장 → 명소(sight) · 하단 토스트 min-w-0 break-keep text-balance';
});

check('④ 버전 0.8.205 (v23.205) · SW moaplan-v23.205 · 스크립트 등록 · 20r5 / 32r5 표본', () => {
  ok(APP_VERSION === '0.8.205' && BUILD_TAG === 'v23.205' && APP_VERSION_LABEL === '0.8.205 (v23.205)' && SW_CACHE_VERSION === 'moaplan-v23.205', `버전 리터럴 ${APP_VERSION} ${APP_VERSION_LABEL} ${SW_CACHE_VERSION}`);
  const pkg = JSON.parse(read('package.json'));
  ok(pkg.version === '0.8.205', 'package.json 버전');
  ok(pkg.scripts['verify:v23199:unit'] && pkg.scripts['verify:v23199'] && pkg.scripts['v23199-live-shots'], '검사 스크립트 등록이 없다');
  const sw = read('public/sw.js');
  ok(sw.includes("const VERSION = 'moaplan-v23.205'"), 'SW 캐시 버전');
  const r20 = JSON.parse(read('qa-results/round20b5-ids.json'));
  ok(r20.size === 1900 && r20.round === 20 && r20.batch_no === 5 && r20.seed === 0x20a5 && new Set(r20.ids).size === 1900, `round20b5 표본 이상 ${r20.size}/${r20.round}/${r20.seed}`);
  const prev = new Set([
    ...JSON.parse(read('qa-results/round20b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/round20b4-ids.json')).ids,
  ]);
  ok(r20.ids.every((id: string) => !prev.has(id)), 'round20b5 가 1~4차 표본과 겹친다');
  const r32 = JSON.parse(read('qa-results/a10-r32b5-ids.json'));
  ok(r32.size === 180 && r32.round === 32 && r32.batch_no === 5 && r32.seed === 0x32a5 && new Set(r32.ids).size === 180, `a10-r32b5 표본 이상 ${r32.size}/${r32.round}/${r32.seed}`);
  const p32 = new Set([
    ...JSON.parse(read('qa-results/a10-r32b1-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b2-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b3-ids.json')).ids,
    ...JSON.parse(read('qa-results/a10-r32b4-ids.json')).ids,
  ]);
  ok(r32.ids.every((id: string) => !p32.has(id)), 'a10-r32b5 가 1~4차 표본과 겹친다');
  return '0.8.205 (v23.205) · SW moaplan-v23.205 · round20b5 1,900(0x20a5) · a10-r32b5 180(0x32a5)';
});

const fail = results.filter((r) => !r.ok).length;
console.log(`\n==== v23.205 단위 ${results.length}건 · 통과 ${results.length - fail} · 실패 ${fail} ====`);
if (fail > 0) process.exit(1);
