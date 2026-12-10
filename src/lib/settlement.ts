import type { Expense, Member } from '../types';

export interface Transfer {
  from_id: string;
  from_name: string;
  to_id: string;
  to_name: string;
  amount: number;
}

export interface SettlementResult {
  total: number;
  per_person: number;
  transfers: Transfer[];
  paid: Record<string, number>;
  share: Record<string, number>;
  balance: Record<string, number>;
}

/**
 * 금액을 참여자 수로 나눠 1원 단위까지 정확히 배분한다.
 * 나머지는 참여자 순서대로 1원씩 더한다 (합계가 원금과 일치).
 */
export function splitAmount(amount: number, participants: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  // 같은 id 가 두 번 들어간 손상된 지출(참여자 목록 중복)도 사람 수만큼만 나눈다.
  const people = [...new Set(participants)];
  if (people.length === 0) return out;
  const base = Math.floor(amount / people.length);
  let remainder = Math.round(amount) - base * people.length;
  people.forEach((id) => {
    out[id] = base;
  });
  for (let i = 0; i < people.length && remainder > 0; i += 1) {
    out[people[i]] += 1;
    remainder -= 1;
  }
  return out;
}

/** 참여자별 직접 금액의 합계가 총액과 맞는지(±10원) 확인한다. */
export function validateExactSplit(total: number, exact: Record<string, number>): { sum: number; diff: number; valid: boolean } {
  const sum = Object.values(exact).reduce((acc, value) => acc + (Number(value) || 0), 0);
  const diff = Math.round(total - sum);
  return { sum, diff, valid: Math.abs(diff) <= 10 };
}

/** 차등 분담에서 단 한 명만 부담하는 경우(단독 부담)인지 */
export function isSoloSplit(exact: Record<string, number>): boolean {
  return Object.values(exact).filter((value) => (Number(value) || 0) > 0).length === 1;
}

/**
 * 최소 이체 횟수에 가깝게 정산한다.
 * 각자의 (낸 돈 - 써야 할 돈) 잔액을 구한 뒤, 가장 많이 받을 사람과 가장 많이 줄 사람을
 * 큰 금액부터 짝지어 상계한다. 참여자 n명일 때 이체 횟수는 최대 n-1회다.
 */
export function settleExpenses(expenses: Expense[], members: Member[]): SettlementResult {
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  const balance: Record<string, number> = {};
  members.forEach((m) => {
    paid[m.id] = 0;
    share[m.id] = 0;
    balance[m.id] = 0;
  });

  let total = 0;
  const memberIds = new Set(members.map((m) => m.id));
  expenses.forEach((e) => {
    // 일부 필드가 빠진 지출(부분 손상 백업·구버전 데이터)은 화면을 죽이지 않고 계산에서 건너뛴다(v23.14).
    if (!e || typeof e !== 'object') return;
    const declared = Array.isArray(e.participant_ids) && e.participant_ids.length > 0 ? e.participant_ids : members.map((m) => m.id);
    const rawAmount = Number(e.amount);
    const amount = Number.isFinite(rawAmount) ? rawAmount : 0;
    // 정산에서 빠진 참여자(삭제된 멤버)의 몫은 남은 사람이 나눈다.
    // 그대로 두면 share 가 없는 id 에 쌓여 잔액 합이 0이 되지 않고, 아무도 받지 못하는 돈이 생긴다(v22.10).
    const known = declared.filter((id) => memberIds.has(id));
    const participants = [...new Set(known.length > 0 ? known : members.map((m) => m.id))];
    total += amount;
    if (memberIds.has(e.payer_id)) {
      paid[e.payer_id] = (paid[e.payer_id] || 0) + amount;
    } else {
      // 결제한 사람이 이미 나갔거나 추방되어 명단에 없다. 그대로 두면 잔액 합이 0이 되지 않아
      // 아무도 받지 못하는 돈이 생기므로, 남은 참여자들이 같은 금액을 함께 낸 것으로 본다(v23.7).
      const paidSplit = splitAmount(amount, participants);
      Object.entries(paidSplit).forEach(([id, value]) => {
        paid[id] = (paid[id] || 0) + value;
      });
    }
    if (e.split_mode === 'exact' && e.exact_amounts && typeof e.exact_amounts === 'object') {
      // 차등·단독 부담: 참여자별로 입력한 금액을 그대로 쓴다.
      const exactEntries = Object.entries(e.exact_amounts).filter(([id]) => memberIds.has(id));
      // 부담 대상이 모두 나갔거나 추방된 지출은 남은 참여자들이 나눠 낸 것으로 본다.
      // 그대로 두면 아무도 부담하지 않은 금액이 결제자 잔액에만 남아, 잔액 합이 0이 되지 않는다(v23.8).
      if (exactEntries.length === 0) {
        const fallback = splitAmount(amount, participants);
        Object.entries(fallback).forEach(([id, value]) => {
          share[id] = (share[id] || 0) + value;
        });
        return;
      }
      exactEntries.forEach(([id, value]) => {
        share[id] = (share[id] || 0) + (Number(value) || 0);
      });
      // 화면이 ±10원 차이를 허용하므로, 합이 총액과 다르면 결제자(없으면 첫 참여자) 몫에서 맞춘다.
      const sum = exactEntries.reduce((acc, [, value]) => acc + (Number(value) || 0), 0);
      const diff = Math.round(amount - sum);
      if (diff !== 0) {
        const target = exactEntries.some(([id]) => id === e.payer_id)
          ? e.payer_id
          : exactEntries[0][0];
        share[target] = (share[target] || 0) + diff;
      }
      return;
    }
    const split = splitAmount(amount, participants);
    Object.entries(split).forEach(([id, value]) => {
      share[id] = (share[id] || 0) + value;
    });
  });

  members.forEach((m) => {
    balance[m.id] = (paid[m.id] || 0) - (share[m.id] || 0);
  });

  const debtors = members
    .filter((m) => balance[m.id] < -0.5)
    .map((m) => ({ id: m.id, name: m.name, amount: -balance[m.id] }))
    .sort((a, b) => b.amount - a.amount);
  const creditors = members
    .filter((m) => balance[m.id] > 0.5)
    .map((m) => ({ id: m.id, name: m.name, amount: balance[m.id] }))
    .sort((a, b) => b.amount - a.amount);

  const transfers: Transfer[] = [];
  let di = 0;
  let ci = 0;
  let guard = 0;
  while (di < debtors.length && ci < creditors.length && guard < 200) {
    guard += 1;
    const d = debtors[di];
    const c = creditors[ci];
    const amount = Math.min(d.amount, c.amount);
    if (amount > 0.5) {
      transfers.push({
        from_id: d.id,
        from_name: d.name,
        to_id: c.id,
        to_name: c.name,
        amount: Math.round(amount),
      });
    }
    d.amount -= amount;
    c.amount -= amount;
    if (d.amount < 0.5) di += 1;
    if (c.amount < 0.5) ci += 1;
  }

  const perPerson = members.length > 0 ? Math.round(total / members.length) : 0;
  return {
    total,
    per_person: perPerson,
    transfers,
    paid,
    share,
    balance,
  };
}
