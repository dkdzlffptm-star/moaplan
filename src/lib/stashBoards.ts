import type { StashBoard } from '../types';

/**
 * v23.199 — 보관함(보드) 이름 비교용 정규화: 공백 정리 + 소문자.
 * 같은 이름의 보드가 두 번 생기는 문제(백업 같은 파일 복원 등)를 막는 기준으로 쓴다.
 */
export function normalizeBoardName(name: string | null | undefined): string {
  return (name ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** v23.199 — 같은 보관함에 이미 있는 장소인지 비교할 때 쓰는 이름 키. */
export function stashNameKey(name: string | null | undefined): string {
  return normalizeBoardName(name);
}

/**
 * v23.199 ① — 백업 복원이 같은 이름의 보관함을 새로 하나 더 만들지 않도록,
 * 이미 내 목록에 있는 같은 이름 보관함을 찾는다(공유 여부가 같으면 그쪽을 우선).
 */
export function findSameNameBoard(
  boards: StashBoard[],
  wanted: Pick<StashBoard, 'name' | 'is_shared'>,
): StashBoard | undefined {
  const key = normalizeBoardName(wanted.name);
  if (!key) return undefined;
  const same = boards.filter((b) => normalizeBoardName(b.name) === key);
  if (same.length === 0) return undefined;
  return same.find((b) => Boolean(b.is_shared) === Boolean(wanted.is_shared)) ?? same[0];
}

export interface BoardGroup {
  primary: StashBoard;
  ids: string[];
}

/**
 * v23.199 ② — 표시 목록 안전 가드: 같은 이름·같은 공유 여부의 보드가 중복으로 쌓인 경우
 * (예전 버전 복원·동시 생성 흔적 등) 알약은 하나만 그리고, 그 보드에 담긴 장소는 모두 보여 주도록
 * 원본 보드 id 묶음을 함께 돌려준다.
 */
export function groupBoardsByName(boards: StashBoard[]): BoardGroup[] {
  const groups: BoardGroup[] = [];
  const index = new Map<string, number>();
  for (const board of boards) {
    const key = `${board.is_shared ? 'shared' : 'private'}::${normalizeBoardName(board.name)}`;
    const at = index.get(key);
    if (at === undefined) {
      index.set(key, groups.length);
      groups.push({ primary: board, ids: [board.id] });
    } else if (!groups[at].ids.includes(board.id)) {
      groups[at].ids.push(board.id);
    }
  }
  return groups;
}
