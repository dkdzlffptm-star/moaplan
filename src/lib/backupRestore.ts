import type { Expense, Member, Plan, PlanItem, StashBoard, StashItem } from '../types';
import { db } from '../services/db';
import type { PlanPatch } from '../services/types';
import type { BackupData, BackupPlanBundle } from './backup';
import { findSameNameBoard, stashNameKey } from './stashBoards';

/**
 * 백업 파일의 서버 데이터를 내 계정에 **새 일정으로** 다시 만든다(v23.20 ①-2).
 *
 * 기존 데이터를 지우거나 덮어쓰지 않는다(되돌릴 수 없는 일은 사용자 확인 없이 하지 않는다).
 * 대신 부모(일정) → 자식(장소·참여자·지출) 순서로 만들어 외래키·RLS 를 그대로 지킨다.
 * 실패한 일정은 그 일정만 되돌리고(deletePlan) 다음 일정을 계속 복원한다.
 */
export interface RestoreSummary {
  plans: number;
  items: number;
  expenses: number;
  /** 새로 만든 보관함 수 */
  boards: number;
  /** v23.205 ① — 이미 있던 같은 이름 보관함에 합친 수(새 보관함을 만들지 않았다) */
  boardsMerged: number;
  /** 새로 담은 보관함 장소 수(새 보관함 + 기존 보관함에 더한 것 모두) */
  stashes: number;
  /** v23.205 ① — 기존 보관함에 새로 더한 장소 수 */
  mergedStashes: number;
  /** v23.205 ① — 이미 같은 보관함에 있어서 건너뛴 장소 수 */
  stashesSkipped: number;
  places: number;
  /** 되살리지 못한 일정·보관함 이름 (사용자에게 그대로 알린다) */
  failed: string[];
}

function planPatchOf(plan: Plan): PlanPatch {
  return {
    checklist: plan.checklist ?? [],
    budget_krw: plan.budget_krw ?? 0,
    flights: plan.flights ?? [],
    pinned_info: plan.pinned_info ?? [],
    polls: plan.polls ?? [],
    photos: plan.photos ?? [],
    cover_photo_id: plan.cover_photo_id ?? null,
    share_guests: plan.share_guests ?? [],
    is_public: plan.is_public !== false,
  };
}

/** 백업 속 참여자 ID → 새 일정의 참여자 ID. 이름이 같은 기존 참여자는 그대로 잇는다. */
async function restoreMembers(planId: string, oldMembers: Member[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  let current: Member[] = [];
  try {
    current = await db.listMembers(planId);
  } catch {
    current = [];
  }
  const owner = current.find((member) => member.is_me || member.is_owner) ?? current[0];
  for (const old of oldMembers) {
    const isOwner = old.is_owner || old.role === 'owner' || old.is_me;
    if (isOwner && owner) {
      map.set(old.id, owner.id);
      continue;
    }
    const name = (old.name ?? '').trim();
    if (!name) continue;
    const existing =
      current.find((member) => member.name.trim() === name) ??
      (await db.listMembers(planId).catch(() => [] as Member[])).find((member) => member.name.trim() === name);
    if (existing) {
      map.set(old.id, existing.id);
      continue;
    }
    try {
      const added = await db.addMember(planId, name);
      current = [...current, added];
      map.set(old.id, added.id);
    } catch {
      /* 이름만 있던 참여자는 실패해도 일정·장소 복원을 막지 않는다 */
    }
  }
  return map;
}

async function restoreExpenses(
  planId: string,
  oldExpenses: Expense[],
  memberMap: Map<string, string>,
): Promise<number> {
  let restored = 0;
  for (const expense of oldExpenses) {
    const payerId = memberMap.get(expense.payer_id);
    const participantIds = (expense.participant_ids ?? [])
      .map((id) => memberMap.get(id))
      .filter((id): id is string => Boolean(id));
    if (!payerId || participantIds.length === 0) continue;
    const exactAmounts = expense.exact_amounts
      ? Object.fromEntries(
          Object.entries(expense.exact_amounts)
            .map(([id, amount]) => [memberMap.get(id), amount] as const)
            .filter((row): row is readonly [string, number] => Boolean(row[0])),
        )
      : undefined;
    try {
      await db.addExpense(planId, {
        payer_id: payerId,
        title: expense.title,
        amount: expense.amount,
        participant_ids: participantIds,
        category: expense.category,
        split_mode: expense.split_mode,
        exact_amounts: exactAmounts,
        original_amount: expense.original_amount,
        original_currency: expense.original_currency,
        applied_rate: expense.applied_rate,
      });
      restored += 1;
    } catch {
      /* 한 건 실패로 일정 전체를 버리지 않는다 */
    }
  }
  return restored;
}

async function restoreOnePlan(bundle: BackupPlanBundle): Promise<{ items: number; expenses: number }> {
  const plan = bundle.plan;
  const created = await db.createPlan({
    title: plan.title,
    kind: plan.kind === 'daily' ? 'daily' : 'travel',
    start_date: plan.start_date,
    end_date: plan.end_date || plan.start_date,
    destination: plan.destination ?? '',
    destination_meta: plan.destination_meta ?? null,
    memo: plan.memo ?? '',
    emoji: plan.emoji ?? '',
    travel_mode: plan.travel_mode,
    currency: plan.currency,
    exchange_rate: plan.exchange_rate,
  });
  try {
    await db.updatePlan(created.id, planPatchOf(plan));

    const dayNumbers = [...new Set(bundle.items.map((item) => item.day_index))].sort((a, b) => a - b);
    for (const day of dayNumbers) {
      const rows = bundle.items
        .filter((item) => item.day_index === day)
        .sort((a, b) => a.sort_order - b.sort_order || (a.time ?? '').localeCompare(b.time ?? ''));
      const createdIds: string[] = [];
      for (const item of rows) {
        const added = await db.addItem(created.id, {
          day_index: day,
          time: item.time ?? '',
          title: item.title,
          category: item.category,
          memo: item.memo ?? '',
          address: item.address ?? '',
          local_address: item.local_address ?? '',
          cost: item.cost ?? 0,
          is_custom_place: item.is_custom_place ?? false,
          lat: item.lat ?? null,
          lng: item.lng ?? null,
          open_hours: item.open_hours ?? '',
          closed_day: item.closed_day ?? '연중무휴',
          memo_pin: item.memo_pin ?? false,
          flight_id: item.flight_id ?? null,
          flight_leg: item.flight_leg ?? null,
        });
        createdIds.push(added.id);
        // 바우처(예약번호·QR)는 addItem 입력에 없어 저장 뒤에 채운다.
        if (item.voucher) await db.updateItem(added.id, { voucher: item.voucher }).catch(() => undefined);
      }
      if (createdIds.length > 1) {
        await db.reorderItems(created.id, day, createdIds).catch(() => undefined);
      }
    }

    const memberMap = await restoreMembers(created.id, bundle.members ?? []);
    const expenses = await restoreExpenses(created.id, bundle.expenses ?? [], memberMap);
    return { items: bundle.items.length, expenses };
  } catch (error) {
    // 이 복원으로 방금 만든 일정만 되돌린다 — 사용자의 기존 일정은 건드리지 않는다.
    await db.deletePlan(created.id).catch(() => undefined);
    throw error;
  }
}

export async function restoreBackupData(data: BackupData): Promise<RestoreSummary> {
  const summary: RestoreSummary = { plans: 0, items: 0, expenses: 0, boards: 0, boardsMerged: 0, stashes: 0, mergedStashes: 0, stashesSkipped: 0, places: 0, failed: [] };

  for (const bundle of data.plans ?? []) {
    try {
      const result = await restoreOnePlan(bundle);
      summary.plans += 1;
      summary.items += result.items;
      summary.expenses += result.expenses;
    } catch {
      summary.failed.push(bundle.plan.title || '이름 없는 일정');
    }
  }

  /**
   * v23.205 ① — 보관함 복원은 **같은 이름의 보관함이 이미 있으면 새로 만들지 않고 그 보관함에 합친다**.
   * v23.205 라이브에서 같은 백업 파일을 다시 복원하자 `[🔒 내 보관함]` 보드가 옆에 하나 더 생겨
   * 보관함 화면에 같은 알약이 두 개 보였다(ev3). 일정은 '새 일정으로 추가'가 안내된 동작이지만
   * 보관함은 이름이 같은 기본 보관함이 둘로 늘면 어느 쪽이 내 것인지 알 수 없고, 이미 있는 장소도 두 벌이 된다.
   * 합칠 때는 같은 이름의 장소가 이미 보관함에 있으면 건너뛴다(되돌릴 수 없는 중복을 만들지 않는다).
   */
  let existingBoards: StashBoard[] = [];
  try {
    existingBoards = await db.listBoards();
  } catch {
    existingBoards = [];
  }
  for (const bundle of data.boards ?? []) {
    try {
      const existing = findSameNameBoard(existingBoards, bundle.board);
      let boardId: string;
      let seen: Set<string>;
      if (existing) {
        boardId = existing.id;
        summary.boardsMerged += 1;
        const current = await db.listStashes(existing.id).catch(() => [] as StashItem[]);
        seen = new Set(current.map((row) => stashNameKey(row.name)).filter(Boolean));
      } else {
        const board = await db.createBoard({
          name: bundle.board.name,
          members: (bundle.board.members ?? []).filter(Boolean),
        });
        existingBoards.push(board);
        boardId = board.id;
        seen = new Set<string>();
        summary.boards += 1;
      }
      for (const stash of bundle.items as StashItem[]) {
        const key = stashNameKey(stash.name);
        if (key && seen.has(key)) {
          summary.stashesSkipped += 1;
          continue;
        }
        try {
          await db.addStash({
            board_id: boardId,
            region: stash.region ?? '기타',
            name: stash.name,
            category: stash.category ?? 'etc',
            source: stash.source ?? '백업에서 복원',
            memo: stash.memo ?? '',
            cost: stash.cost ?? 0,
            lat: stash.lat ?? null,
            lng: stash.lng ?? null,
          });
          if (key) seen.add(key);
          summary.stashes += 1;
          if (existing) summary.mergedStashes += 1;
        } catch {
          /* 한 곳 실패는 나머지 장소 복원을 막지 않는다 */
        }
      }
    } catch {
      summary.failed.push(bundle.board.name || '이름 없는 보관함');
    }
  }

  for (const place of data.saved_places ?? []) {
    try {
      await db.addSavedPlace({
        name: place.name,
        category: place.category ?? 'etc',
        memo: place.memo ?? '',
        address: place.address ?? '',
        local_address: place.local_address ?? '',
        region: place.region ?? '',
        lat: place.lat ?? null,
        lng: place.lng ?? null,
      });
      summary.places += 1;
    } catch {
      /* 내 장소 하나 실패도 전체 복원을 막지 않는다 */
    }
  }

  return summary;
}

/** 일정 하나의 장소 목록을 복원용으로 정리한다(정렬·빈 값 제거). */
export function sortItemsForBackup(items: PlanItem[]): PlanItem[] {
  return [...items].sort(
    (a, b) => a.day_index - b.day_index || a.sort_order - b.sort_order || (a.time ?? '').localeCompare(b.time ?? ''),
  );
}
