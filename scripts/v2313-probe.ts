/* 정산 반올림 불변식 탐침 — 여러 인원·금액 조합에서 합계가 1원도 어긋나지 않는지 */
import { settleExpenses, splitAmount } from '../src/lib/settlement';
import type { Expense, Member } from '../src/types';

const member = (id: string, name: string): Member => ({
  id, plan_id: 'p', user_id: null, name, is_me: false, is_owner: false, role: 'member', live_status: '준비중',
});
const mkExpense = (id: string, payer: string, amount: number, participants: string[], mode: 'equal' | 'exact' = 'equal', exact?: Record<string, number>): Expense => ({
  id, plan_id: 'p', payer_id: payer, title: `e${id}`, amount, participant_ids: participants,
  category: 'food', split_mode: mode, exact_amounts: exact, created_at: '2026-12-01T00:00:00Z',
});

let fails = 0;
const bad: string[] = [];
const check = (label: string, members: Member[], expenses: Expense[]) => {
  const r = settleExpenses(expenses, members);
  const paidSum = Object.values(r.paid).reduce((a, b) => a + b, 0);
  const shareSum = Object.values(r.share).reduce((a, b) => a + b, 0);
  const balSum = Object.values(r.balance).reduce((a, b) => a + b, 0);
  const transferSum = r.transfers.reduce((a, b) => a + b.amount, 0);
  const debtSum = Object.values(r.balance).filter((v) => v < -0.5).reduce((a, b) => a + -b, 0);
  const creditSum = Object.values(r.balance).filter((v) => v > 0.5).reduce((a, b) => a + b, 0);
  const problems: string[] = [];
  if (Math.abs(paidSum - r.total) > 0.001) problems.push(`paid ${paidSum}≠total ${r.total}`);
  if (Math.abs(shareSum - r.total) > 0.001) problems.push(`share ${shareSum}≠total ${r.total}`);
  if (Math.abs(balSum) > 0.001) problems.push(`balance ${balSum}≠0`);
  if (Math.abs(transferSum - debtSum) > 1.5) problems.push(`transfers ${transferSum}≠debt ${debtSum}`);
  if (Math.abs(transferSum - creditSum) > 1.5) problems.push(`transfers ${transferSum}≠credit ${creditSum}`);
  if (r.transfers.some((t) => !Number.isInteger(t.amount) || t.amount <= 0)) problems.push('non-integer/zero transfer');
  if (problems.length) {
    fails += 1;
    if (bad.length < 8) bad.push(`${label} :: ${problems.join(' / ')} :: ${JSON.stringify(r.transfers)}`);
  }
};

const cases: [string, Member[], Expense[]][] = [
  ['3인 10만원 균등', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [mkExpense('e1', 'm1', 100000, ['m1', 'm2', 'm3'])]],
  ['3인 100원 균등', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [mkExpense('e1', 'm1', 100, ['m1', 'm2', 'm3'])]],
  ['7인 12345원 균등', Array.from({ length: 7 }, (_, i) => member(`m${i}`, `P${i}`)), [mkExpense('e1', 'm0', 12345, ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6'])]],
  ['3인 33333원 균등', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [mkExpense('e1', 'm1', 33333, ['m1', 'm2', 'm3'])]],
  ['3인 여러 건(13333·9150·10000)', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [
    mkExpense('e1', 'm1', 10000, ['m1', 'm2', 'm3']),
    mkExpense('e2', 'm2', 13333, ['m1', 'm2', 'm3']),
    mkExpense('e3', 'm3', 9150, ['m1', 'm2', 'm3']),
  ]],
  ['3인 불참자 있는 지출', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [mkExpense('e1', 'm1', 81000, ['m1', 'm2'])]],
  ['4인 제각각 결제', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C'), member('m4', 'D')], [
    mkExpense('e1', 'm1', 7777, ['m1', 'm2', 'm3', 'm4']),
    mkExpense('e2', 'm2', 12345, ['m1', 'm2', 'm3']),
    mkExpense('e3', 'm3', 1000, ['m2', 'm4']),
    mkExpense('e4', 'm4', 999, ['m1', 'm4']),
  ]],
  ['차등분담 합계 보정', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [
    mkExpense('e1', 'm1', 100000, ['m1', 'm2', 'm3'], 'exact', { m1: 50000, m2: 30000, m3: 20000 }),
    mkExpense('e2', 'm2', 1000, ['m1', 'm2', 'm3'], 'exact', { m1: 333, m2: 333, m3: 333 }),
  ]],
  ['삭제된 결제자', [member('m1', 'A'), member('m2', 'B')], [mkExpense('e1', 'gone', 10000, ['m1', 'm2', 'gone'])]],
  ['소수 금액(환산 잔재)', [member('m1', 'A'), member('m2', 'B'), member('m3', 'C')], [
    mkExpense('e1', 'm1', 13333.3, ['m1', 'm2', 'm3']),
    mkExpense('e2', 'm2', 9150.7, ['m1', 'm2', 'm3']),
  ]],
];

for (const [label, members, expenses] of cases) check(label, members, expenses);

// 무작위 300판
let seed = 12345;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
for (let n = 0; n < 300; n += 1) {
  const size = 1 + Math.floor(rnd() * 6);
  const members = Array.from({ length: size }, (_, i) => member(`m${i}`, `P${i}`));
  const count = 1 + Math.floor(rnd() * 5);
  const expenses: Expense[] = [];
  for (let i = 0; i < count; i += 1) {
    const amount = Math.floor(rnd() * 200000) + 1;
    const participants = members.filter(() => rnd() > 0.3).map((m) => m.id);
    if (participants.length === 0) participants.push(members[0].id);
    expenses.push(mkExpense(`e${i}`, members[Math.floor(rnd() * size)].id, amount, participants));
  }
  check(`random#${n}`, members, expenses);
}

// splitAmount 자체 검증
for (let amount = 1; amount <= 300; amount += 1) {
  for (let people = 1; people <= 6; people += 1) {
    const ids = Array.from({ length: people }, (_, i) => `p${i}`);
    const parts = splitAmount(amount, ids);
    const sum = Object.values(parts).reduce((a, b) => a + b, 0);
    if (sum !== amount) {
      fails += 1;
      bad.push(`splitAmount ${amount}/${people} → ${sum}`);
      break;
    }
  }
}

console.log(`fails=${fails}`);
for (const row of bad) console.log(row);
