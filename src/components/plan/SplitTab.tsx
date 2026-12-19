import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronRight, Check, Copy, CreditCard, FileSpreadsheet, Plus, Receipt, ScanLine, Trash2, UserMinus, UserPlus, Users, Wallet } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { settleExpenses, validateExactSplit } from '../../lib/settlement';
import { getRate, ratePairLabel } from '../../lib/exchangeRates';
import { usePlanRate } from '../../lib/useLiveRates';
import { GROUP_MIN, transferKey } from '../../lib/group';
import { EXPENSE_CATEGORY_META, CURRENCY_RATES } from '../../types';
import { ReceiptScanSheet, type ReceiptScanPrefill } from './ReceiptScanSheet';
import { CurrencyConvertCard } from './CurrencyConvertCard';
import { SettlementReportSheet } from './SettlementReportSheet';
import { SamplePreviewSheet } from './SamplePreviewSheet';
import { usePro, PRO_PASS_DAYS, PRO_PASS_PRICE_KRW } from '../../lib/pro';
import { RECEIPT_FREE_PER_PLAN, receiptScansUsed } from '../../lib/freeLimits';
import { copyText, isAutoGuestName, memberDisplayNames, won, wonCompact } from '../../lib/format';
import { useTranslate } from '../../lib/i18n';
import type { Expense, Member, Plan } from '../../types';

function avatarColor(index: number): string {
  // 황금각(137.5°)으로 색상을 배치해 참여자가 늘어도 서로 구분되게 한다.
  const hue = (index * 137.5 + 205) % 360;
  return `hsl(${hue} 58% 48%)`;
}

function Avatar({ name, size = 24, index = 0 }: { name: string; size?: number; index?: number }) {
  const initial = name.trim().slice(0, 1) || '?';
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, backgroundColor: avatarColor(index), fontSize: size * 0.44 }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

export function SplitTab({ plan, onPlanChanged, onOpenPaywall }: { plan: Plan; onPlanChanged?: (plan: Plan) => void; onOpenPaywall?: (headline: string) => void }) {
  const tr = useTranslate();
  const toast = useToast();
  const pro = usePro();
  /** 실시간 환율(직접 입력이 있으면 그 값) — 지출·영수증 환산이 같은 값을 쓰게 한다. */
  const fx = usePlanRate(plan);
  const [members, setMembers] = useState<Member[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [newMember, setNewMember] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  /** 영수증 스캔 결과를 지출 추가 시트로 넘길 때의 초기값 */
  const [addInitial, setAddInitial] = useState<ReceiptScanPrefill | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(plan.budget_krw || 0));
  const [memberEdit, setMemberEdit] = useState<Member | null>(null);
  const [memberName, setMemberName] = useState('');
  const [memberConfirmRemove, setMemberConfirmRemove] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  /* v23.71 ① — 정산 탭에서 여는 예시 데이터 샘플 미리보기(PDF 리포트·오프라인 팩 견본) */
  const [sampleOpen, setSampleOpen] = useState(false);
  const [account, setAccount] = useState('');
  const [accountInput, setAccountInput] = useState('');
  /** 단체(7명+): 미정산만 보기 · 참여자별 잔액 펼치기 */
  const [pendingOnly, setPendingOnly] = useState(false);
  const [showBalances, setShowBalances] = useState(false);
  const [balanceOnly, setBalanceOnly] = useState(true);
  /**
   * v23.49 ④ — 영수증 스캔 무료 한도를 스캔 버튼에서 숫자로 보여 준다(일정당 3장).
   * 스캔 시트를 열고 닫을 때마다 다시 읽어, 스캔 직후에도 남은 장수가 즉시 맞는다.
   */
  const scansLeft = useMemo(() => {
    /* 팀 패스면 한도 없음(무제한) — 유료 게이트가 아니라 기존 무료 한도의 표시다. */
    if (pro) return Infinity;
    return Math.max(0, RECEIPT_FREE_PER_PLAN - receiptScansUsed(plan.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pro, plan.id, receiptOpen, addOpen]);

  /**
   * v23.50 ④ — 빈 정산 화면의 **예시로 채워보기**.
   * v23.49 는 정적 예시 카드(3명·45,000원)만 보여 줘서 "결과가 어떻게 나오는지"를 눌러 볼 수 없었다(GPT·Gemini).
   * 여기서는 **로컬 상태의 예시 3명·3건**으로 앱과 같은 settleExpenses() 를 그대로 돌려,
   * 결제 방식(한 명이 먼저 / 각자)만 바꾸면 송금액이 어떻게 달라지는지 즉시 보여 준다.
   * DB 에는 아무것도 쓰지 않는다(지출·참여자 state 를 건드리지 않음) — '예시 지우기'로 언제든 되돌린다.
   */
  const [demoMode, setDemoMode] = useState<'none' | 'treasurer' | 'each'>('none');
  const demo = useMemo(() => {
    if (demoMode === 'none') return null;
    const people: Member[] = [
      { id: 'demo-jimin', plan_id: plan.id, name: tr('지민', 'Jimin'), is_me: true },
      { id: 'demo-seojun', plan_id: plan.id, name: tr('서준', 'Seojun'), is_me: false },
      { id: 'demo-haneul', plan_id: plan.id, name: tr('하늘', 'Haneul'), is_me: false },
    ];
    const [a, b, c] = people.map((m) => m.id);
    const all = [a, b, c];
    const rows: Expense[] = [
      { id: 'demo-1', plan_id: plan.id, payer_id: a, title: tr('저녁', 'Dinner'), amount: 45000, participant_ids: all, category: 'food', created_at: '' },
      { id: 'demo-2', plan_id: plan.id, payer_id: demoMode === 'treasurer' ? a : b, title: tr('택시', 'Taxi'), amount: 12000, participant_ids: all, category: 'move', created_at: '' },
      { id: 'demo-3', plan_id: plan.id, payer_id: demoMode === 'treasurer' ? a : c, title: tr('카페', 'Cafe'), amount: 9000, participant_ids: all, category: 'cafe', created_at: '' },
    ];
    return { people, rows, result: settleExpenses(rows, people) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demoMode, plan.id]);
  /* 예시를 켠 자리(버튼)보다 패널이 아래에 생겨 화면 밖으로 나가던 문제 — **처음 켜질 때만** 가운데로 당긴다.
     결제 방식(한 명/각자)을 바꿀 때마다 화면이 튀지 않게 이전 상태를 기억한다. */
  const demoWasOpen = useRef(false);
  useEffect(() => {
    if (demoMode !== 'none' && !demoWasOpen.current) {
      document.querySelector('[data-testid="split-demo"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    demoWasOpen.current = demoMode !== 'none';
  }, [demoMode]);

  const saveAccount = () => {
    const value = accountInput.trim();
    setAccount(value);
    try {
      if (value) localStorage.setItem('moaplan.split.account', value);
      else localStorage.removeItem('moaplan.split.account');
    } catch {
      /* ignore */
    }
    setAccountOpen(false);
    toast.show(
      value
        ? tr('내 계좌번호를 저장했어요. 정산 복사에 함께 담겨요.', 'Account saved. It is included when you copy the split.')
        : tr('계좌번호를 지웠어요.', 'Account cleared.'),
      'success',
    );
  };

  const load = useCallback(async () => {
    try {
      const [m, e] = await Promise.all([db.listMembers(plan.id), db.listExpenses(plan.id)]);
      setMembers(m);
      setExpenses(e);
      setAccount(localStorage.getItem('moaplan.split.account') ?? '');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('정산 정보를 불러오지 못했어요.', "Couldn't load the split."), 'error');
    } finally {
      setLoading(false);
    }
  }, [plan.id, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const settlement = useMemo(() => settleExpenses(expenses, members), [expenses, members]);
  /**
   * 화면에 쓸 참여자 이름 — 이름을 정하지 않은 게스트의 `게스트8983` 대신 `이름 미정`(v23.29).
   * 데이터(지출·송금 기록)의 이름은 그대로 두고 보여 줄 때만 다듬는다.
   */
  const names = useMemo(() => memberDisplayNames(members), [members]);
  // 나(내 계정)는 이름을 정하지 않았어도 '이름 미정'이 아니라 '나' — 자기 줄이 미정으로 보이지 않게(v23.29).
  const nm = (m?: { id: string; name: string; is_me?: boolean } | null) =>
    m ? (m.is_me && isAutoGuestName(m.name) ? tr('나', 'Me') : names[m.id] ?? m.name) : '';
  /** id → 참여자 행 — 송금 목록·복사 문구도 칩과 같은 이름 규칙(`나`)을 쓰게 한다(v23.31). */
  const memberById = useMemo(() => {
    const map: Record<string, { id: string; name: string; is_me?: boolean }> = {};
    members.forEach((m) => {
      map[m.id] = m;
    });
    return map;
  }, [members]);
  /** 리포트에 담기는 통화 종류 — 원화 포함 */
  const reportCurrencyCount = useMemo(() => {
    const set = new Set<string>();
    expenses.forEach((e) => set.add(e.original_currency || 'KRW'));
    return set.size;
  }, [expenses]);
  /** 단체(7명+) — 송금 완료는 기기 로컬이 아니라 일정 공유 상태(plan.split_settled)로 관리한다. */
  const isGroup = members.length >= GROUP_MIN;
  const settled = plan.split_settled ?? {};
  /**
   * 송금 완료 표시가 지금 금액에도 유효한가.
   * 완료로 찍은 뒤 지출이 늘거나 줄어 같은 짝의 금액이 달라졌다면, 그대로 '송금 완료'로 두면
   * 실제로 보낼 돈과 화면이 어긋난다 — 다시 확인이 필요하다고 본다(v23.12).
   * (금액을 남기기 전의 옛 기록은 완료로 본다.)
   */
  const settledState = (t: { from_id: string; to_id: string; amount: number }) => {
    const row = settled[transferKey(t.from_id, t.to_id)];
    if (!row) return { done: false, stale: false };
    if (!Number.isFinite(Number(row.amount))) return { done: true, stale: false };
    const stale = Math.abs(Number(row.amount) - t.amount) > 0.5;
    return { done: !stale, stale };
  };
  const isSettled = (fromId: string, toId: string, amount?: number) => {
    const transfer = settlement.transfers.find((row) => row.from_id === fromId && row.to_id === toId);
    return settledState({ from_id: fromId, to_id: toId, amount: amount ?? transfer?.amount ?? 0 }).done;
  };
  const pendingTransfers = settlement.transfers.filter((t) => !settledState(t).done);
  const doneCount = settlement.transfers.length - pendingTransfers.length;
  const pendingAmount = pendingTransfers.reduce((sum, t) => sum + t.amount, 0);
  // v23.29 에서 칩만 `나` 로 바꾸고 이체 목록은 `이름 미정` 으로 남아 같은 사람이 두 이름으로 보였다(v23.31).
  const transferName = (id: string, fallback: string) => {
    const member = memberById[id];
    if (member) return nm(member);
    return names[id] ?? fallback;
  };
  /**
   * 복사·내보내기는 **1인칭을 쓰지 않는다** — 받는 사람(단톡방)에게 `나 → 현우` 는 누가 보내는지 알 수 없다.
   * 화면은 `나`, 복사 문구는 참여자 이름(`이름 미정` 등)으로 둔다(v23.31, 제미나이 교차검증).
   */
  const transferNameForShare = (id: string, fallback: string) => names[id] ?? fallback;
  const pendingPayers = [...new Set(pendingTransfers.map((t) => transferName(t.from_id, t.from_name)))];
  const unsettledMembers = members.filter((m) => Math.abs(settlement.balance[m.id] ?? 0) > 0.5);
  const shownTransfers = pendingOnly ? pendingTransfers : settlement.transfers;

  const toggleDone = async (fromId: string, toId: string, amount: number) => {
    const key = transferKey(fromId, toId);
    try {
      const next = await db.setTransferSettled(plan.id, key, !isSettled(fromId, toId, amount), amount);
      onPlanChanged?.({ ...plan, split_settled: next });
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('송금 상태를 저장하지 못했어요.', "Couldn't save the transfer status."), 'error');
    }
  };

  const copyPending = async () => {
    if (pendingTransfers.length === 0) {
      toast.show(tr('미정산이 없어요 🎉', 'Nothing pending 🎉'));
      return;
    }
    const lines = pendingTransfers.map(
      (t) => `· ${transferNameForShare(t.from_id, t.from_name)} → ${transferNameForShare(t.to_id, t.to_name)} ${won(t.amount)}`,
    );
    const text = tr(
      `[${plan.title}] 미정산 ${pendingTransfers.length}건 · ${won(pendingAmount)}\n${lines.join('\n')}`,
      `[${plan.title}] ${pendingTransfers.length} pending · ${won(pendingAmount)}\n${lines.join('\n')}`,
    );
    const ok = await copyText(text);
    toast.show(
      ok ? tr('미정산 명단을 복사했어요. 총무가 카톡에 붙여넣을 수 있어요.', 'Pending transfers copied for the treasurer.') : tr('복사에 실패했어요.', 'Copy failed.'),
      ok ? 'success' : 'error',
    );
  };
  const budget = Number(plan.budget_krw) || 0;
  const usedPct = budget > 0 ? Math.min(100, Math.round((settlement.total / budget) * 100)) : 0;
  const over = budget > 0 && settlement.total > budget;
  const catTotals = useMemo(() => {
    const totals: Record<string, number> = { stay: 0, food: 0, cafe: 0, move: 0, etc: 0 };
    expenses.forEach((ex) => {
      const key = ex.category && totals[ex.category] !== undefined ? ex.category : 'etc';
      totals[key] += Number(ex.amount) || 0;
    });
    return totals;
  }, [expenses]);
  const catEntries = (Object.keys(EXPENSE_CATEGORY_META) as (keyof typeof EXPENSE_CATEGORY_META)[])
    .filter((key) => catTotals[key] > 0);
  const saveBudget = async () => {
    try {
      const updated = await db.updatePlan(plan.id, { budget_krw: Number(budgetInput) || 0 });
      onPlanChanged?.(updated);
      setBudgetOpen(false);
      toast.show(tr('목표 예산을 저장했어요.', 'Budget saved.'), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('예산을 저장하지 못했어요.', "Couldn't save the budget."), 'error');
    }
  };
  const colorIndex = (id: string) => {
    const idx = members.findIndex((m) => m.id === id);
    return idx >= 0 ? idx : 0;
  };

  const copySummary = async () => {
    if (settlement.transfers.length === 0) {
      toast.show(tr('정산할 금액이 없어요.', 'Nothing to settle.'));
      return;
    }
    const lines = settlement.transfers.map(
      (t) => `· ${transferNameForShare(t.from_id, t.from_name)} → ${transferNameForShare(t.to_id, t.to_name)} ${won(t.amount)}`,
    );
    // 복사문은 지금 보고 있는 언어로 만든다(한국어/English 템플릿 분리).
    const accountLine = account
      ? tr(`\n\n보낼 곳: ${account}`, `\n\nSend to: ${account}`)
      : '';
    const text = tr(
      `[${plan.title}] N빵 정산\n총 ${won(settlement.total)} · 1인당 약 ${won(settlement.per_person)}\n\n${lines.join('\n')}${accountLine}`,
      `[${plan.title}] Bill split\nTotal ${won(settlement.total)} · ${won(settlement.per_person)} each\n\n${lines.join('\n')}${accountLine}`,
    );
    const ok = await copyText(text);
    toast.show(ok ? tr('정산 내역을 복사했어요.', 'Split details copied.') : tr('복사에 실패했어요.', "Couldn't copy."), ok ? 'success' : 'error');
  };

  const addMember = async () => {
    const name = newMember.trim();
    if (!name) return;
    try {
      await db.addMember(plan.id, name);
      setNewMember('');
      setMemberOpen(false);
      await load();
      toast.show(tr(`${name}님을 참여자로 추가했어요.`, `Added ${name} to the split.`), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('참여자를 추가하지 못했어요.', "Couldn't add the member."), 'error');
    }
  };

  const removeExpense = async (id: string) => {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    try {
      await db.deleteExpense(id);
      setConfirmDelete(null);
      await load();
      toast.show(tr('지출을 삭제했어요.', 'Expense deleted.'));
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('삭제하지 못했어요.', "Couldn't delete it."), 'error');
    }
  };

  return (
    <div className="space-y-3 pb-2">
      <div className="card p-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[12px] font-extrabold text-ink">
            {budget > 0 ? tr('총 예산 대비 지출 현황', 'Spent vs budget') : tr('지출 현황', 'Spending')}
          </span>
          <button
            type="button"
            onClick={() => {
              setBudgetInput(String(budget || 0));
              setBudgetOpen(true);
            }}
            className="-my-1 -mr-1 inline-flex min-h-[32px] items-center px-1.5 py-1.5 text-[11px] font-bold text-brand"
            data-testid="split-budget-edit"
          >
            {budget > 0 ? tr('예산 수정', 'Edit budget') : tr('예산 설정', 'Set budget')}
          </button>
        </div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className={`text-[17px] font-extrabold ${over ? 'text-[#D14343]' : 'text-ink'}`}>{won(settlement.total)}</span>
          <span className="text-[11.5px] text-ink-mute">
            {budget > 0
              ? tr('목표 {v} ({p}%)', 'Budget {v} ({p}%)', { v: won(budget), p: usedPct })
              : tr('목표 예산 없음', 'No budget set')}
          </span>
        </div>
        <div className="mb-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
          <div
            className={`h-full rounded-full transition-all ${over ? 'bg-[#D14343]' : 'bg-brand'}`}
            style={{ width: budget > 0 ? `${Math.max(2, usedPct)}%` : '0%' }}
          />
        </div>
        {settlement.total > 0 && catEntries.length > 0 && (
          <>
            <div className="mb-2 flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
              {catEntries.map((key) => (
                <div
                  key={key}
                  className={EXPENSE_CATEGORY_META[key].bar}
                  style={{ width: `${Math.max(4, Math.round((catTotals[key] / settlement.total) * 100))}%` }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-[10.5px] text-ink-soft">
              {catEntries.map((key) => (
                <span key={key} className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: EXPENSE_CATEGORY_META[key].dot }} />
                  {EXPENSE_CATEGORY_META[key].label} {Math.round((catTotals[key] / settlement.total) * 100)}%
                </span>
              ))}
            </div>
          </>
        )}
        {over && <p className="mt-2 text-[11px] font-semibold text-[#D14343]">{tr('예산을 {v} 초과했어요.', 'Over budget by {v}.', { v: won(settlement.total - budget) })}</p>}
      </div>

      {/* 지출 0건: 아래로 한참 내려야 '지출 추가'를 만날 수 있던 문제 — 예산 카드 바로 밑에 첫 지출 버튼을 둔다. */}
      {!loading && expenses.length === 0 && (
        <div
          className="flex items-center gap-2.5 rounded-2xl border border-dashed border-[#DCE9FF] bg-[#F4F9FF] px-3.5 py-3"
          data-testid="split-empty-banner"
        >
          <span className="text-[18px]">🧾</span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-bold text-ink">{tr('아직 지출이 없어요', 'No expenses yet')}</p>
            <p className="mt-0.5 text-[10.5px] leading-snug text-ink-mute">
              {tr('첫 지출만 넣으면 1인당·송금액을 바로 계산해요.', 'Add one expense and we split it instantly.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (members.length === 0) {
                toast.show(tr('먼저 참여자를 추가해 주세요.', 'Add a member first.'));
                setMemberOpen(true);
                return;
              }
              setAddOpen(true);
            }}
            className="shrink-0 rounded-xl bg-brand px-3 py-2.5 text-[11.5px] font-bold text-white"
            data-testid="split-empty-add"
          >
            <Plus size={12} className="mr-0.5 inline" /> {tr('첫 지출', 'First one')}
          </button>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="p-4">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-mute">
            <Wallet size={13} className="text-brand" /> {tr('함께 쓴 돈', 'Spent together')}
          </div>
          <p className="tnum mt-0.5 text-t1 text-ink">{won(settlement.total)}</p>
          <div className="mt-1 flex items-center gap-2 text-[11.5px] text-ink-mute">
            <span>{tr('{n}명', '{n} people', { n: members.length })}</span>
            <span className="h-1 w-1 rounded-full bg-strongline" />
            <span>{tr('1인당 약 {v}', 'About {v} each', { v: won(settlement.per_person) })}</span>
            <span className="h-1 w-1 rounded-full bg-strongline" />
            <span>{tr('지출 {n}건', '{n} expenses', { n: expenses.length })}</span>
          </div>
          {settlement.total > 0 && members.length > 1 && (
            <p className="mt-1.5 text-[10px] leading-snug text-ink-soft" data-testid="split-rounding-note">
              {tr(
                '1인당은 원 단위로 반올림한 평균이에요 · 송금액과 1~2원, 차등·외화는 조금 더 다를 수 있어요.',
                'Per-person is the average rounded to the won — transfers can differ by ₩1–2, a little more with custom shares or foreign currency.',
              )}
            </p>
          )}
        </div>

        <div className="p-4">
          {isGroup && (
            <div className="mb-3 rounded-2xl border border-[#E9EDF2] bg-[#FBFCFD] p-3" data-testid="split-group-summary">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink">
                  <Users size={14} className="text-brand" /> {tr('총무 정산 요약', 'Treasurer summary')}
                </h3>
                <span className="rounded-full bg-[#F2F4F6] px-2 py-0.5 text-[10px] font-bold text-ink-soft">
                  {tr('{n}명', '{n} people', { n: members.length })}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-xl bg-white py-1.5">
                  <p className="text-[13px] font-extrabold text-ink">{won(settlement.per_person)}</p>
                  <p className="text-[9.5px] font-bold text-ink-faint">{tr('1인당', 'Per person')}</p>
                </div>
                <div className="rounded-xl bg-white py-1.5">
                  <p className="text-[13px] font-extrabold text-[#0F8A4B]">{doneCount}/{settlement.transfers.length}</p>
                  <p className="text-[9.5px] font-bold text-[#0F8A4B]">{tr('송금 완료', 'Settled')}</p>
                </div>
                <div className="rounded-xl bg-white py-1.5">
                  <p className="text-[13px] font-extrabold text-[#D14343]">{won(pendingAmount)}</p>
                  <p className="text-[9.5px] font-bold text-[#D14343]">{tr('미정산', 'Pending')}</p>
                </div>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E9EDF2]">
                <span
                  className="block h-full rounded-full bg-[#0F8A4B]"
                  style={{ width: `${settlement.transfers.length > 0 ? Math.round((doneCount / settlement.transfers.length) * 100) : 0}%` }}
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={copyPending}
                  className="flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10.5px] font-bold text-ink-soft shadow-sm"
                  data-testid="split-copy-pending"
                >
                  <Copy size={10} /> {tr('미정산 {n}명 복사', 'Copy {n} pending', { n: pendingPayers.length })}
                </button>
                <button
                  type="button"
                  onClick={() => setShowBalances((v) => !v)}
                  className="ml-auto text-[10.5px] font-bold text-brand"
                  data-testid="split-balances-toggle"
                >
                  {showBalances ? tr('참여자별 접기', 'Hide members') : tr('참여자별 낸 돈·잔액', 'Member balances')}
                </button>
              </div>
              {showBalances && (
                <div className="mt-2 rounded-xl bg-white p-2" data-testid="split-balance-table">
                  <div className="mb-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setBalanceOnly(true)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${balanceOnly ? 'bg-[#FFF1F2] text-[#D14343]' : 'bg-[#F2F4F6] text-ink-soft'}`}
                    >
                      {tr('미정산 {n}', 'Pending {n}', { n: unsettledMembers.length })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setBalanceOnly(false)}
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${!balanceOnly ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'}`}
                    >
                      {tr('전체 {n}', 'All {n}', { n: members.length })}
                    </button>
                  </div>
                  <div className="max-h-52 divide-y divide-[#F2F4F6] overflow-y-auto">
                    {(balanceOnly ? unsettledMembers : members).map((m, idx) => {
                      const balance = settlement.balance[m.id] ?? 0;
                      return (
                        <div key={m.id} className="flex items-center gap-1.5 py-1.5 text-[11px]" data-testid="split-balance-row">
                          <Avatar name={nm(m)} size={20} index={colorIndex(m.id)} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11.5px] font-semibold text-ink">{nm(m)}</p>
                            <p className="truncate whitespace-nowrap text-[9.5px] text-ink-faint">
                              {tr('냄', 'paid')} {wonCompact(settlement.paid[m.id] ?? 0)} · {tr('부담', 'share')} {wonCompact(settlement.share[m.id] ?? 0)}
                            </p>
                          </div>
                          <span className={`shrink-0 whitespace-nowrap text-[11.5px] font-extrabold ${balance < -0.5 ? 'text-[#D14343]' : balance > 0.5 ? 'text-[#0F8A4B]' : 'text-ink-faint'}`}>
                            {balance > 0.5 ? '+' : ''}{wonCompact(Math.round(balance))}
                          </span>
                          {idx < 0 ? null : null}
                        </div>
                      );
                    })}
                    {(balanceOnly ? unsettledMembers : members).length === 0 && (
                      <p className="py-3 text-center text-[11px] text-ink-faint">{tr('모두 정산됐어요 🎉', 'Everyone is settled 🎉')}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[13.5px] font-bold text-ink">
              <Receipt size={15} className="text-brand" /> {tr('최소 이체로 정산', 'Settle with fewest transfers')}
            </h3>
            <div className="flex items-center gap-1">
              {isGroup && settlement.transfers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPendingOnly((v) => !v)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10.5px] font-bold ${
                    pendingOnly ? 'bg-[#FFF1F2] text-[#D14343]' : 'bg-[#F2F4F6] text-ink-soft'
                  }`}
                  aria-pressed={pendingOnly}
                  data-testid="split-pending-filter"
                >
                  {pendingOnly ? tr('미정산 {n}건', '{n} pending', { n: pendingTransfers.length }) : tr('미정산만', 'Pending only')}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAccountInput(account);
                  setAccountOpen(true);
                }}
                className={`flex min-h-[32px] items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold ${
                  account ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-[#F2F4F6] text-ink-soft'
                }`}
              >
                <CreditCard size={12} /> {account ? tr('계좌 저장됨', 'Account saved') : tr('내 계좌', 'My account')}
              </button>
              <button
                type="button"
                onClick={copySummary}
                className="flex min-h-[32px] items-center gap-1 rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[11px] font-semibold text-ink-soft"
              >
                <Copy size={12} /> {tr('복사', 'Copy')}
              </button>
            </div>
          </div>

          {shownTransfers.length === 0 ? (
            <p className="mt-3 rounded-xl bg-[#F7F8FA] p-3 text-center text-[12px] leading-relaxed text-ink-mute">
              {pendingOnly && settlement.transfers.length > 0
                ? tr('미정산이 없어요. 모두 송금 완료! 🎉', 'Nothing pending — everyone has paid 🎉')
                : expenses.length === 0
                  ? tr('지출을 추가하면 누가 누구에게 얼마 보낼지 자동으로 계산해 드려요.', 'Add an expense and we work out who pays whom.')
                  : tr('서로 낼 돈이 같아서 정산할 금액이 없어요. 🎉', 'Everyone is even — nothing to settle. 🎉')}
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#F2F4F6]">
              {shownTransfers.map((t) => {
                const key = transferKey(t.from_id, t.to_id);
                const state = settledState(t);
                const done = state.done;
                return (
                  <div key={key} className={`py-2.5 ${done ? 'opacity-60' : ''}`}>
                  <div className="flex items-center gap-1.5">
                    <Avatar name={transferName(t.from_id, t.from_name)} index={colorIndex(t.from_id)} size={20} />
                    <span className="max-w-[90px] truncate whitespace-nowrap text-[12.5px] font-semibold text-ink">{transferName(t.from_id, t.from_name)}</span>
                    <ArrowRight size={12} className="shrink-0 text-ink-faint" />
                    <Avatar name={transferName(t.to_id, t.to_name)} index={colorIndex(t.to_id)} size={20} />
                    <span className="max-w-[90px] truncate whitespace-nowrap text-[12.5px] font-semibold text-ink">{transferName(t.to_id, t.to_name)}</span>
                    <span className="ml-auto shrink-0 whitespace-nowrap text-[12.5px] font-extrabold text-brand">{won(t.amount)}</span>
                    <button
                      type="button"
                      onClick={() => void toggleDone(t.from_id, t.to_id, t.amount)}
                      aria-pressed={done}
                      className={`shrink-0 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[10px] font-bold inline-flex min-h-[32px] items-center ${
                        done ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-[#F2F4F6] text-ink-soft'
                      }`}
                      data-testid="split-transfer-done"
                    >
                      {done ? tr('송금 완료', 'Sent') : state.stale ? tr('다시 확인', 'Recheck') : tr('송금 전', 'Not sent')}
                    </button>
                  </div>
                  {state.stale && (
                    <p className="mt-0.5 pl-6 text-[9.5px] font-bold text-[#C2410C]" data-testid="split-transfer-stale">
                      {tr('금액이 바뀌었어요 · 다시 확인해 주세요', 'Amount changed · check again')}
                    </p>
                  )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 칩 줄 — 4명까지는 `+ 추가` 까지 한 줄에 들어가고, 5명부터는 다음 줄에 칩과 함께 흐른다.
              (v23.39: 연필 아이콘을 빼 폭을 줄였다. 4명일 때 `추가` 만 홀로 다음 줄로 밀리던 배치) */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#F2F4F6] pt-3" data-testid="split-member-row">
            <Users size={13} className="shrink-0 text-ink-mute" />
            {(isGroup ? members.slice(0, 6) : members).map((m, idx) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMemberEdit(m);
                  setMemberName(m.name);
                  setMemberConfirmRemove(false);
                }}
                className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-full bg-[#F7F8FA] py-1 pl-2 pr-2.5 text-[11.5px] font-medium text-ink-soft active:bg-[#E9EDF2]"
                aria-label={tr(`${nm(m)} 참여자 수정`, `Edit ${nm(m)}`)}
                data-testid="split-member-chip"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: avatarColor(idx) }} />
                {nm(m)}
                {m.is_me && m.name !== '나' && !isAutoGuestName(m.name) && (
                  <span className="text-[10px] font-bold text-brand">{tr('나', 'me')}</span>
                )}
              </button>
            ))}
            {isGroup && members.length > 6 && (
              <span className="rounded-full bg-[#F2F4F6] px-2 py-1 text-[10.5px] font-bold text-ink-soft">
                {tr('외 {n}명', '+{n}', { n: members.length - 6 })}
              </span>
            )}
            <button
              type="button"
              onClick={() => setMemberOpen(true)}
              className="inline-flex min-h-[32px] shrink-0 items-center gap-0.5 rounded-full border border-dashed border-[#D5DCE4] px-2 py-1 text-[11.5px] font-semibold text-ink-mute"
              data-testid="split-member-add"
            >
              <UserPlus size={11} /> {tr('추가', 'Add')}
            </button>
          </div>
          {members.some((m) => isAutoGuestName(m.name) && !m.is_me) && (
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-ink-faint" data-testid="split-unnamed-hint">
              {tr(
                '이름을 정하지 않은 동행은 \'이름 미정\'으로 보여요. 이름을 눌러 바꾸면 정산·지출 기록에 함께 반영돼요.',
                'People who haven\'t set a name show as “Unnamed” — tap a name to change it everywhere.',
              )}
            </p>
          )}
        </div>
      </div>

      {/* 팀 패스 훅 — 총무가 단톡방에 올릴 다통화 정산 리포트(무료는 전체 미리보기) */}
      <button
        type="button"
        onClick={() => setReportOpen(true)}
        className="card w-full p-3.5 text-left active:bg-[#FBFCFD]"
        data-testid="settlement-report-card"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5FF] text-brand">
            <FileSpreadsheet size={17} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="text-[13px] font-extrabold text-ink">{tr('다통화 정산 리포트', 'Multi-currency report')}</span>
              {pro ? (
                <span className="rounded-full bg-[#E8F7EF] px-1.5 py-0.5 text-[9px] font-bold text-[#0F8A4B]">{tr('패스 사용 중', 'Pass active')}</span>
              ) : (
                <span className="rounded-full bg-[#FFF3D6] px-1.5 py-0.5 text-[9px] font-bold text-[#B3760A]">{tr('미리보기 무료', 'Free preview')}</span>
              )}
            </span>
            <span className="mt-0.5 block text-[10.5px] leading-relaxed text-ink-mute">
              {/*
               * v23.65 ② — 같은 카드 안의 형식 칩(엑셀 CSV · PDF · 인쇄)과 같은 말을 두 번 하지 않는다.
               * 문장은 '무엇이 담기나'만 말하고, '어떤 파일로 나오나'는 아래 칩이 맡는다.
               */}
              {tr(
                '통화별 합계·적용 환율·참여자 부담·최소 이체까지 한 번에',
                'Currency totals, rates, shares and fewest transfers at once',
              )}
            </span>
          </span>
          <span className="shrink-0 rounded-lg bg-[#F2F4F6] px-2 py-1 text-[10px] font-bold text-ink-soft">
            {tr(`${reportCurrencyCount}종 · ${expenses.length}건`, `${reportCurrencyCount} cur · ${expenses.length}`)}
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-[#F7F8FA] px-1.5 py-0.5 text-[9.5px] font-bold text-ink-soft">엑셀 CSV</span>
          <span className="rounded-md bg-[#F7F8FA] px-1.5 py-0.5 text-[9.5px] font-bold text-ink-soft">PDF · 인쇄</span>
          <span className="rounded-md bg-[#F7F8FA] px-1.5 py-0.5 text-[9.5px] font-bold text-ink-soft">{tr('총무 공유용', 'for the treasurer')}</span>
          <span className="ml-auto text-[10.5px] font-bold text-brand">{tr('리포트 보기', 'Open report')} ›</span>
        </div>
      </button>
      {/*
       * v23.71 ① — 3자 공통 1순위: 팀 패스 결과물(정산 PDF 리포트·오프라인 팩)의 **모양**을
       * 무료 사용자도 예시 데이터로 먼저 볼 수 있게 한다. 리포트 카드 바로 아래 가벼운 버튼 하나.
       */}
      <button
        type="button"
        onClick={() => setSampleOpen(true)}
        className="mt-1 flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-[#F7F8FA] px-2 py-2 text-[11.5px] font-bold text-ink-soft ring-1 ring-[#E7EBF0] active:bg-[#EEF1F5]"
        data-testid="report-sample-preview"
      >
        {tr('샘플 미리보기 · PDF 리포트·오프라인 팩 견본', 'Sample preview · PDF report & offline pack')}
      </button>
      {/*
       * v23.76 ③ — '정산 → 리포트' 연결(Claude: 유료 가치가 기능 목록으로만 보인다).
       * 견본을 예시 데이터로 본 직후, 팀 패스 무료 체험(30일)이면 **내 일정 숫자 그대로** 리포트 PDF·CSV를
       * 바로 만들 수 있음을 한 줄로 이어 준다 — 누르면 내 일정 리포트 시트(무료 미리보기 + 내보내기 안내)를 연다.
       * 실결제·카드 등록 없음(베타 체험).
       */}
      <button
        type="button"
        onClick={() => setReportOpen(true)}
        className="mt-1 flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xl bg-[#EEF5FF] px-3 py-2 text-left active:bg-[#E0EDFF]"
        data-testid="split-report-connect"
      >
        <span className="min-w-0 text-[12px] font-bold leading-snug text-brand-700">
          {tr(
            '지금은 전부 무료 베타 · 팀 패스 무료 체험(30일)이면 내 일정 숫자 그대로 정산 리포트 PDF·CSV·오프라인 팩까지',
            'All free in beta · with the free 30-day Team Pass trial, make the report PDF/CSV and offline pack from your own numbers',
          )}
        </span>
        <ChevronRight size={14} className="shrink-0 text-brand-700" aria-hidden="true" />
      </button>

      {/*
       * v23.63 ① — "3,900원이 여행 1회 기준으로 왜 그 값인가"(3자 공통 수익 지적)에 **숫자로** 답한다.
       * 이 화면의 실제 인원수로 나눠 1인당 부담을 보여 주고, 구독이 아니라 **일정 1건에 한 번**임을
       * 같은 줄에 적는다. 금액 자체는 페이월 기준 줄 1곳 계약(v23.43 ④)을 지키고 여기서는 1인당만.
       * 지금은 베타라 실제 결제가 없다는 사실도 함께 둔다(과장 없음).
       */}
      {!pro && members.length >= 2 && (
        <p className="mt-1.5 px-1 text-[10.5px] font-semibold leading-relaxed text-ink-soft" data-testid="split-pass-basis">
          {tr(`이번 일정 ${members.length}명 · 정식 출시 후 팀 패스 ${won(Math.round(PRO_PASS_PRICE_KRW))}이면 1인당 약 ${won(Math.round(PRO_PASS_PRICE_KRW / members.length))}꼴`, `${members.length} people on this plan · the ${won(Math.round(PRO_PASS_PRICE_KRW))} Team Pass after launch is about ${won(Math.round(PRO_PASS_PRICE_KRW / members.length))} each`)}
          <span className="mt-0.5 block text-[10px] text-ink-faint">
            {/*
             * v23.81 ④ — 3,900원의 가치 명분(리포트 PDF·CSV·오프라인 팩)과 베타 신뢰를 같은 줄에 또렷하게.
             * v23.65 ② — '자동 결제 없음'은 앞의 '일정 1건에 한 번(30일)'과 같은 사실이라 지웠다.
             */}
            {tr(
              `리포트 PDF·CSV·오프라인 팩까지 · 일정 1건에 한 번(${PRO_PASS_DAYS}일) · 베타에는 결제 없음`,
              `Report PDF·CSV and offline pack · once per plan (${PRO_PASS_DAYS} days) · no charge in the beta`,
            )}
          </span>
        </p>
      )}

      {/*
       * v23.64 ② — "왜 3,900원인가"의 **비교 기준**(3자 공통 최우선, 수익 6.2).
       * v23.65 ② — 3자 지적("같은 취지 문장이 정산·페이월·마이에 흘어져 있으면 피곤하다")대로,
       * 뜻이 겹치는 꼬리를 질랐다 — '엑셀로 옮겨 적지 않고'는 바로 위 리포트 카드가 이미 말한다.
       * 비교(무료는 화면 / 패스는 파일)는 이 한 줄에만 남기고, 항목별 상세 비교는 페이월이 가진다.
       */}
      {!pro && (
        <p className="mt-1 px-1 text-[10px] leading-relaxed text-ink-faint" data-testid="split-pass-compare">
          {tr(
            '무료 정산은 화면에서 바로 · 패스 리포트는 같은 숫자를 CSV·PDF 파일 하나로(예: 통화 3종·지출 10건)',
            'Free split stays on screen · the pass report puts the same numbers in one CSV/PDF (e.g. 3 currencies, 10 expenses)',
          )}
        </p>
      )}

      <div className="space-y-1.5">
        {loading && <div className="h-16 animate-pulse rounded-2xl bg-white" />}
        {!loading && expenses.length === 0 && (
          <div className="empty-art py-6" data-testid="split-empty">
            <span className="empty-art-icon">
              <Receipt size={24} />
            </span>
            <p className="text-[13px] font-semibold text-ink-soft">{tr('숙소·식비·티켓을 기록해 보세요', 'Log stays, meals and tickets')}</p>
            <p className="mt-0.5 text-[11.5px] text-ink-mute">{tr('참여자별로 나눠서 정확하게 계산해 드려요.', 'We split it per person.')}</p>
            {/*
             * v23.49 ④ — 비어 있는 정산 탭이 "무엇을 넣으면 무엇이 나오는지"를 보여 주지 않아(Claude·Gemini)
             * 첫 지출을 넣기 전에 결과 모양을 알 수 없었다. DB 시드 없이 **화면 안 예시**로만 보여 준다.
             */}
            <div
              className="mt-2.5 w-full rounded-xl border border-dashed border-[#DDE3EA] bg-white/70 px-3 py-2 text-left"
              data-testid="split-empty-example"
            >
              <p className="text-[10px] font-extrabold tracking-wide text-ink-soft">{tr('예시 · 3명이 저녁 45,000원', 'Example · dinner ₩45,000 for 3')}</p>
              <p className="mt-1 text-[10.5px] leading-snug text-ink-mute">{tr('총무가 먼저 냈다면 → 두 명이 15,000원씩 보내면 끝', 'Treasurer paid → the other two send ₩15,000 each')}</p>
              <p className="mt-0.5 text-[10.5px] leading-snug text-ink-mute">{tr('한 명이 더 냈다면 → 적게 낸 사람 몫만 채워서 계산', 'Someone paid more → only the gap is settled')}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (members.length === 0) {
                  toast.show(tr('먼저 참여자를 추가해 주세요.', 'Add a member first.'));
                  setMemberOpen(true);
                  return;
                }
                setAddOpen(true);
              }}
              className="btn-ghost mt-2.5 px-4"
              data-testid="split-empty-example-cta"
            >
              <Plus size={13} /> {tr('예시처럼 첫 지출 넣기', 'Add your first expense')}
            </button>
            {/* v23.50 ④ — 정적 예시 옆에 **눌러 보는 예시**. 로컬 상태로만 계산하고 저장하지 않는다. */}
            {demoMode === 'none' ? (
              <button
                type="button"
                onClick={() => setDemoMode('treasurer')}
                className="mt-1.5 inline-flex min-h-[32px] items-center gap-1 rounded-full border border-[#DCE9FF] bg-[#F4F9FF] px-3 text-[11px] font-bold text-brand-700"
                data-testid="split-demo-start"
              >
                <Users size={12} /> {tr('예시로 채워보기', 'Try a sample split')}
              </button>
            ) : (
              demo && (
                <div
                  className="mt-2.5 w-full rounded-xl border border-[#DCE9FF] bg-[#F7FBFF] p-2.5 text-left"
                  data-testid="split-demo"
                  data-demo-mode={demoMode}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10.5px] font-extrabold text-brand-700">{tr('예시로 계산해 보기', 'Sample calculation')}</p>
                    <span
                      className="shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[9px] font-bold text-ink-mute ring-1 ring-[#E5E8EB]"
                      data-testid="split-demo-badge"
                    >
                      {tr('저장 안 됨', 'Not saved')}
                    </span>
                  </div>
                  <div className="mt-1.5 flex gap-0.5 rounded-lg bg-white p-0.5 ring-1 ring-[#E5E8EB]" role="tablist" aria-label={tr('결제 방식', 'Who paid')}>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={demoMode === 'treasurer'}
                      onClick={() => setDemoMode('treasurer')}
                      className={`min-h-[28px] flex-1 rounded-md text-[10.5px] font-bold ${demoMode === 'treasurer' ? 'bg-brand text-white' : 'text-ink-mute'}`}
                      data-testid="split-demo-mode-treasurer"
                    >
                      {tr('한 명이 먼저 결제', 'One paid first')}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={demoMode === 'each'}
                      onClick={() => setDemoMode('each')}
                      className={`min-h-[28px] flex-1 rounded-md text-[10.5px] font-bold ${demoMode === 'each' ? 'bg-brand text-white' : 'text-ink-mute'}`}
                      data-testid="split-demo-mode-each"
                    >
                      {tr('각자 결제', 'Each paid')}
                    </button>
                  </div>
                  <ul className="mt-1.5 space-y-0.5">
                    {demo.rows.map((row) => (
                      <li key={row.id} className="flex items-baseline justify-between gap-2 text-[10.5px] text-ink-soft">
                        <span className="min-w-0 truncate">
                          {row.title} · {demo.people.find((m) => m.id === row.payer_id)?.name}
                        </span>
                        <span className="tnum shrink-0 font-semibold text-ink">{won(row.amount)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-1.5 rounded-lg bg-white px-2 py-1.5" data-testid="split-demo-result">
                    <p className="text-[10.5px] font-bold text-ink">
                      {tr('총 {v}', 'Total {v}', { v: won(demo.result.total) })}
                      <span className="mx-1 text-[9px] text-ink-faint">·</span>
                      {tr('1인당 {v}', '{v} each', { v: won(demo.result.per_person) })}
                    </p>
                    {demo.result.transfers.length === 0 ? (
                      <p className="mt-0.5 text-[10px] text-ink-mute">{tr('서로 보낼 돈이 없어요', 'Nothing to transfer')}</p>
                    ) : (
                      demo.result.transfers.map((t) => (
                        <p key={`${t.from_id}-${t.to_id}`} className="mt-0.5 text-[10px] text-ink-soft" data-testid="split-demo-transfer">
                          {t.from_name} → {t.to_name}{' '}
                          <span className="tnum font-bold text-brand-700">{won(t.amount)}</span>
                        </p>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoMode('none')}
                    className="mt-1.5 inline-flex min-h-[28px] items-center gap-0.5 text-[10px] font-bold text-ink-mute"
                    data-testid="split-demo-reset"
                  >
                    {tr('예시 지우기', 'Clear sample')}
                  </button>
                </div>
              )
            )}
          </div>
        )}
        {expenses.map((exp) => {
          const payer = members.find((m) => m.id === exp.payer_id);
          /* 환율 스냅샷 안내(v23.30) — 시드 지출(¥8,000 → 75,200원)이 지금 환율(¥100 = 822원)로
             나눠 계산한 값과 달라 보이던 문제. '작성 시점' 환율을 칩과 같은 100단위로 적고,
             2% 넘게 달라졌을 때만 지금 환율을 한 줄 더 붙인다. */
          const snapshotCurrency = exp.original_currency;
          const snapshotRate = Number(exp.applied_rate) || 0;
          const nowRate = snapshotCurrency ? (snapshotCurrency === plan.currency ? fx.rate : getRate(snapshotCurrency)) : 0;
          const hasSnapshot = Boolean(snapshotCurrency && snapshotCurrency !== 'KRW' && snapshotRate > 0);
          const rateDiffers = Boolean(hasSnapshot && nowRate > 0 && Math.abs(nowRate - snapshotRate) / snapshotRate >= 0.02);
          return (
            <div key={exp.id} className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-3 shadow-card" data-testid="expense-row">
              <Avatar name={payer ? nm(payer) : '?'} size={30} index={payer ? colorIndex(payer.id) : 0} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-ink">{exp.title}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-mute">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: EXPENSE_CATEGORY_META[(exp.category ?? 'etc') as keyof typeof EXPENSE_CATEGORY_META].dot }} />
                  {EXPENSE_CATEGORY_META[(exp.category ?? 'etc') as keyof typeof EXPENSE_CATEGORY_META].label} · {tr('{n} 결제', 'paid by {n}', { n: payer ? nm(payer) : tr('알 수 없음', 'Unknown') })} ·{' '}
                  {exp.split_mode === 'exact'
                    ? tr('직접 분담', 'Custom shares')
                    : tr('{n}명이 나눠서', 'split by {n}', { n: exp.participant_ids.length })}
                </p>
                {hasSnapshot && snapshotCurrency ? (
                  <>
                    {/* 금액은 제목(`구로몬 시장 간식 (¥8,000)`)이 이미 말한다 — 여기서는 '그때 환율'만. */}
                    <p className="mt-0.5 text-[10.5px] text-ink-mute" data-testid="expense-fx">
                      {tr('작성 시점 환율', 'rate at entry')}{' '}
                      {tr(ratePairLabel(snapshotCurrency, snapshotRate), ratePairLabel(snapshotCurrency, snapshotRate, true))}
                    </p>
                    {rateDiffers && (
                      <p className="mt-0.5 text-[10.5px] leading-snug text-ink-soft" data-testid="expense-fx-now">
                        {tr(
                          `현재 참고 ${ratePairLabel(snapshotCurrency, nowRate)} · 기록한 날 환율로 계산`,
                          `now ${ratePairLabel(snapshotCurrency, nowRate, true)} · rate set at log time`,
                        )}
                      </p>
                    )}
                  </>
                ) : null}
              </div>
              <span className="shrink-0 text-[13px] font-extrabold text-ink">{won(exp.amount)}</span>
              <button
                type="button"
                onClick={() => removeExpense(exp.id)}
                className={`-my-1 flex min-h-[30px] min-w-[30px] shrink-0 items-center justify-center rounded-md px-2 text-[10.5px] font-bold ${
                  confirmDelete === exp.id ? 'bg-[#FFECEE] text-[#D14343]' : 'text-ink-faint'
                }`}
                aria-label={tr(`${exp.title} 삭제`, `Delete ${exp.title}`)}
              >
                {confirmDelete === exp.id ? tr('삭제?', 'Delete?') : <Trash2 size={13} />}
              </button>
            </div>
          );
        })}
      </div>

      {/* 목록 **뒤**에 둔다. 앞에 두면 sticky 는 자연 위치보다 위로만 붙으므로, 스크롤 끝에서
          버튼이 목록 한가운데로 떠올라 목록을 갈라 놓았다(실측: 스크롤 끝에서 화면 y=264). */}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom,0px)+62px)] z-20 -mx-4 border-t border-[#EEF1F5] bg-surface/95 px-4 py-2 backdrop-blur-md" data-testid="split-action-bar">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              if (members.length === 0) {
                toast.show(tr('먼저 참여자를 추가해 주세요.', 'Add a member first.'));
                setMemberOpen(true);
                return;
              }
              setReceiptOpen(true);
            }}
            className="btn-secondary min-h-[46px]"
            data-testid="receipt-scan-cta"
          >
            {/* v23.49 ④ — 무료 한도를 누르기 전에 숫자로 밝힌다(일정당 3장). 남은 장수가 바뀌면 여기서 바로 보인다. */}
            <span className="flex flex-col items-center leading-tight">
              <span className="inline-flex items-center gap-1">
                <ScanLine size={16} /> {tr('영수증 1초 스캔', 'Scan a receipt')}
              </span>
              <span className="mt-0.5 text-[9.5px] font-semibold text-ink-faint" data-testid="receipt-free-left">
                {pro
                  ? tr('팀 패스 · 무제한', 'Team Pass · unlimited')
                  : tr(`무료 ${scansLeft}/${RECEIPT_FREE_PER_PLAN}장 남음`, `${scansLeft} of ${RECEIPT_FREE_PER_PLAN} free left`)}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (members.length === 0) {
                toast.show(tr('먼저 참여자를 추가해 주세요.', 'Add a member first.'));
                setMemberOpen(true);
                return;
              }
              setAddOpen(true);
            }}
            className="btn-primary py-3 text-[14px]"
          >
            <Plus size={16} /> {tr('지출 추가', 'Add expense')}
          </button>
        </div>
      </div>

      <AddExpenseSheet
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          setAddInitial(null);
        }}
        planId={plan.id}
        planCurrency={plan.currency}
        planRate={fx.rate}
        members={members}
        initial={addInitial}
        escapeDisabled={receiptOpen}
        onScanReceipt={() => {
          // 지출을 직접 적기 시작하는 순간이 영수증을 들여다보는 순간이다 — 시트 안에서 바로 스캔으로 넘긴다(v23.23).
          // 적던 내용을 잃지 않도록 지출 시트는 닫지 않고 스캔 시트를 그 위에 얹는다(취소하면 그대로 돌아온다).
          setReceiptOpen(true);
        }}
        onSaved={async () => {
          setAddOpen(false);
          setAddInitial(null);
          await load();
        }}
      />

      <ReceiptScanSheet
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
        plan={plan}
        members={members}
        onApply={async (input) => {
          await db.addExpense(plan.id, {
            payer_id: input.payer_id,
            title: input.title,
            amount: input.amount,
            participant_ids: members.map((m) => m.id),
            category: input.category,
            original_amount: input.original_amount,
            original_currency: input.original_currency,
            applied_rate: input.applied_rate,
          });
          await load();
        }}
        onDetail={(prefill) => {
          // 스캔 값(항목명·현지 금액·통화·분류)을 그대로 지출 추가 시트에 채운다.
          // 시트는 이미 아래에 열려 있으므로 닫지 않고 값만 넘긴다(initial 이 바뀌면 그 값으로 다시 채운다).
          setReceiptOpen(false);
          setAddInitial(prefill);
          setAddOpen(true);
        }}
      />

      <SettlementReportSheet
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        plan={plan}
        members={members}
        expenses={expenses}
        account={account}
        pro={pro}
        settled={plan.split_settled ?? {}}
        onUpgrade={() => {
          onOpenPaywall?.(tr('팀 패스로 정산 리포트를 내보내세요', 'Export the settlement report with Team Pass'));
        }}
      />

      <SamplePreviewSheet
        open={sampleOpen}
        onClose={() => setSampleOpen(false)}
        onTryPass={() => onOpenPaywall?.(tr('팀 패스로 정산 리포트를 내보내세요', 'Export the settlement report with Team Pass'))}
      />

      <Modal open={budgetOpen} onClose={() => setBudgetOpen(false)} label={tr('목표 예산 설정', 'Set a budget')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('목표 총 예산 (원)', 'Total budget (KRW)')}</h2>
        <p className="mt-1 text-[12px] text-ink-mute">
          {tr('현지 통화 지출은 자동으로 원화 환산해 비교해요.', 'Foreign spending is converted to KRW for comparison.')}
        </p>
        <input
          className="input mt-3 text-right text-[19px] font-bold"
          type="number"
          step={10000}
          value={budgetInput}
          onChange={(e) => setBudgetInput(e.target.value)}
          aria-label={tr('목표 예산', 'Budget')}
        />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setBudgetOpen(false)}>
            {tr('취소', 'Cancel')}
          </button>
          <button type="button" className="btn-primary flex-1" onClick={saveBudget}>
            {tr('저장', 'Save')}
          </button>
        </div>
      </Modal>

      <Modal
        open={Boolean(memberEdit)}
        onClose={() => setMemberEdit(null)}
        label={tr('참여자 관리', 'Manage members')}
      >
        <h2 className="text-[17px] font-bold text-ink">{tr('참여자 관리', 'Manage members')}</h2>
        <p className="mt-1 text-[12px] text-ink-mute">
          {tr('이름을 바꾸면 정산 명단·지출 기록에 함께 반영돼요.', 'Renaming updates the split and every expense.')}
        </p>
        <input
          className="input mt-3"
          value={memberName}
          maxLength={12}
          onChange={(e) => setMemberName(e.target.value)}
          aria-label={tr('참여자 이름', 'Member name')}
        />
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setMemberEdit(null)}>
            {tr('닫기', 'Close')}
          </button>
          <button
            type="button"
            className="btn-primary flex-[1.4]"
            disabled={!memberName.trim() || !memberEdit}
            onClick={async () => {
              if (!memberEdit) return;
              try {
                await db.renameMember(plan.id, memberEdit.id, memberName.trim());
                setMemberEdit(null);
                await load();
                toast.show(tr('참여자 이름을 바꿨어요.', 'Member renamed.'), 'success');
              } catch (error) {
                toast.show(error instanceof Error ? error.message : tr('이름을 바꾸지 못했어요.', "Couldn't rename."), 'error');
              }
            }}
          >
            <Check size={15} /> {tr('이름 저장', 'Save name')}
          </button>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (!memberEdit) return;
            if (!memberConfirmRemove) {
              setMemberConfirmRemove(true);
              return;
            }
            try {
              const paidCount = expenses.filter((e) => e.payer_id === memberEdit.id).length;
              await db.deleteMember(plan.id, memberEdit.id);
              setMemberEdit(null);
              await load();
              toast.show(
                paidCount > 0
                  ? tr(
                      `참여자를 제외했어요. 이 사람이 결제한 지출 ${paidCount}건도 함께 정리했어요.`,
                      `Member removed. ${paidCount} expenses paid by them were cleaned up too.`,
                    )
                  : tr('참여자를 정산에서 제외했어요.', 'Member removed from the split.'),
                'success',
              );
            } catch (error) {
              toast.show(error instanceof Error ? error.message : tr('참여자를 제외하지 못했어요.', "Couldn't remove the member."), 'error');
            }
          }}
          className={`mt-3 flex w-full items-center justify-center gap-1 rounded-xl py-2.5 text-[12.5px] font-bold ${
            memberConfirmRemove ? 'bg-[#FFECEE] text-[#D14343]' : 'bg-[#F7F8FA] text-ink-soft'
          }`}
          data-testid="split-member-remove"
        >
          <UserMinus size={14} /> {memberConfirmRemove ? tr('정말 제외하기 (지출도 함께 정리)', 'Really remove (with their expenses)') : tr('정산에서 제외', 'Remove from split')}
        </button>
      </Modal>

      <Modal open={accountOpen} onClose={() => setAccountOpen(false)} label={tr('내 계좌번호', 'My account')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('송금 받을 계좌', 'Account to receive')}</h2>
        <p className="mt-1 text-[12px] text-ink-mute">
          {tr(
            '은행명과 계좌번호를 적어 두면 정산 복사할 때 함께 담겨요. 이 기기에만 저장됩니다.',
            'Add your bank and account number to include it when you copy the split. It stays on this device.',
          )}
        </p>
        <input
          className="input mt-3"
          placeholder={tr('예) 카카오뱅크 3333-01-1234567 홍길동', 'e.g. Kakao Bank 3333-01-1234567')}
          value={accountInput}
          maxLength={60}
          onChange={(e) => setAccountInput(e.target.value)}
          aria-label={tr('내 계좌번호', 'My account')}
        />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setAccountOpen(false)}>
            취소
          </button>
          <button type="button" className="btn-primary flex-1" onClick={saveAccount}>
            저장
          </button>
        </div>
      </Modal>

      <Modal open={memberOpen} onClose={() => setMemberOpen(false)} label={tr('참여자 추가', 'Add a member')}>
        <h2 className="text-[17px] font-bold text-ink">{tr('함께 정산할 사람 추가', 'Add someone to split with')}</h2>
        <p className="mt-1 text-[12px] text-ink-mute">
          {tr('이름만 입력하면 돼요. 로그인 없이도 참여자로 넣을 수 있어요.', 'A name is enough — no sign-in needed.')}
        </p>
        <input
          className="input mt-3"
          placeholder={tr('예) 지민', 'e.g. Jimin')}
          value={newMember}
          maxLength={12}
          onChange={(e) => setNewMember(e.target.value)}
          data-testid="split-member-name"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void addMember();
            }
          }}
        />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setMemberOpen(false)}>
            {tr('취소', 'Cancel')}
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={addMember}
            disabled={!newMember.trim()}
            data-testid="split-member-add-save"
          >
            <Check size={16} /> {tr('추가', 'Add')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function AddExpenseSheet({
  open,
  onClose,
  planId,
  planCurrency,
  planRate,
  members,
  initial,
  onScanReceipt,
  escapeDisabled,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  planId: string;
  planCurrency: string;
  planRate: number;
  members: Member[];
  /** 영수증 스캔에서 넘어온 초기값 — 열 때만 채운다 */
  initial?: ReceiptScanPrefill | null;
  /** 영수증 사진·스캔으로 채우기 — 스캔 시트를 이 시트 위에 연다(v23.23) */
  onScanReceipt?: () => void;
  /** 위에 스캔 시트가 떠 있는 동안 Escape 로 함께 닫히지 않게 */
  escapeDisabled?: boolean;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [payerId, setPayerId] = useState('');
  const [participants, setParticipants] = useState<string[]>([]);
  const [currency, setCurrency] = useState(planCurrency || 'KRW');
  const [category, setCategory] = useState<Expense['category']>('food');
  const [saving, setSaving] = useState(false);
  /** 균등 N빵 / 참여자별 직접 입력(차등·단독 부담) */
  const [mode, setMode] = useState<'equal' | 'exact'>('equal');
  const [exact, setExact] = useState<Record<string, string>>({});
  const tr = useTranslate();
  /** 결제자·참여자 선택에도 화면과 같은 이름을 쓴다(자동 이름 → '이름 미정', v23.29). */
  const names = useMemo(() => memberDisplayNames(members), [members]);
  const nm = (m?: Member | null) =>
    m ? (m.is_me && isAutoGuestName(m.name) ? tr('나', 'Me') : names[m.id] ?? m.name) : '';

  useEffect(() => {
    if (!open) return;
    setTitle(initial?.title ?? '');
    setAmount(initial?.amount ?? '');
    setCategory(initial?.category ?? 'food');
    setCurrency(initial?.currency ?? planCurrency ?? 'KRW');
    setParticipants(members.map((m) => m.id));
    setPayerId(members.find((m) => m.is_me)?.id ?? members[0]?.id ?? '');
    setMode('equal');
    setExact({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, members, planCurrency, initial]);

  const rate = currency === planCurrency ? Number(planRate) || getRate(currency) : getRate(currency);
  /** 여행 일정의 현지 통화(예: JPY) — 입력 통화 토글의 왼쪽 버튼. 원화 일정이면 없다. */
  const localCurrency = planCurrency && planCurrency !== 'KRW' ? planCurrency : '';
  // 통화별 최소 단위: 엔·원·동은 소수점이 없다. 입력값은 저장 전에 이 단위로 맞춘다.
  const zeroDecimal = currency === 'KRW' || currency === 'JPY' || currency === 'VND';
  const rawValue = Number(amount.replace(/[^0-9.]/g, '')) || 0;
  const normalizedValue = zeroDecimal ? Math.round(rawValue) : Math.round(rawValue * 100) / 100;
  const krwValue = currency === 'KRW' ? normalizedValue : Math.round(normalizedValue * rate);

  const toggle = (id: string) => {
    setParticipants((prev) => {
      if (prev.includes(id)) {
        // 체크를 해제한 사람의 직접 입력 금액은 함께 지운다(합계 검증이 영원히 어긋나지 않게).
        setExact((amounts) => {
          if (!(id in amounts)) return amounts;
          const next = { ...amounts };
          delete next[id];
          return next;
        });
        return prev.filter((p) => p !== id);
      }
      return [...prev, id];
    });
  };

  const submit = async () => {
    const value = krwValue;
    if (/-/.test(amount)) {
      toast.show(tr('금액은 0보다 커야 해요. 음수는 기록할 수 없어요.', 'The amount must be greater than 0.'), 'error');
      return;
    }
    if (!title.trim() || !value) {
      toast.show(tr('항목명과 금액을 입력해 주세요.', 'Enter a title and an amount.'), 'error');
      return;
    }
    if (!payerId || participants.length === 0) {
      toast.show(tr('결제자와 참여자를 확인해 주세요.', 'Check the payer and the split members.'), 'error');
      return;
    }
    let exactAmounts: Record<string, number> | undefined;
    if (mode === 'exact') {
      exactAmounts = {};
      participants.forEach((id) => {
        const v = Math.max(0, Math.round(Number((exact[id] ?? '').replace(/[^0-9]/g, '')) || 0));
        if (v > 0) exactAmounts![id] = v;
      });
      const check = validateExactSplit(value, exactAmounts);
      if (!check.valid) {
        toast.show(
          check.diff > 0
            ? tr(`부담액 합계가 ${won(check.diff)} 모자라요. 나머지를 더 채워 주세요.`, `Shares are ${won(check.diff)} short. Fill in the rest.`)
            : tr(`부담액 합계가 ${won(-check.diff)} 넘어요. 금액을 다시 확인해 주세요.`, `Shares are ${won(-check.diff)} over the total. Check the amounts.`),
          'error',
        );
        return;
      }
    }
    setSaving(true);
    try {
      await db.addExpense(planId, {
        payer_id: payerId,
        title: currency === 'KRW' ? title.trim() : `${title.trim()} (${normalizedValue.toLocaleString()} ${currency})`,
        amount: value,
        participant_ids: participants,
        category,
        split_mode: mode,
        exact_amounts: exactAmounts,
        original_amount: normalizedValue || undefined,
        original_currency: currency,
        applied_rate: currency === 'KRW' ? 1 : rate,
      });
      toast.show(tr('지출을 기록했어요. 정산을 계산했어요!', 'Expense saved and the split is updated!'), 'success');
      onSaved();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      escapeDisabled={escapeDisabled}
      title={tr('지출 추가', 'Add expense')}
      subtitle={tr('결제자와 참여자를 고르면 1/N로 자동 계산해요.', 'Pick who paid and who shares it — we do the math.')}
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={submit}>
          {saving ? tr('저장 중…', 'Saving…') : tr('저장하고 정산하기', 'Save and split')}
        </button>
      }
    >
      <div className="space-y-4 pb-2">
        {onScanReceipt && (
          <button
            type="button"
            onClick={onScanReceipt}
            data-testid="exp-receipt-scan"
            className="flex w-full items-center gap-2.5 rounded-2xl border border-brand/25 bg-brand-50/60 px-3 py-2.5 text-left active:bg-brand-100"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
              <ScanLine size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-extrabold text-ink">
                {tr('영수증 사진으로 한 번에', 'Fill it from a receipt')}
              </span>
              <span className="mt-0.5 block truncate text-[10.5px] text-ink-mute">
                {tr('금액·항목·통화를 읽어 아래 칸을 채워 줄게요', 'We read the amount, item and currency for you')}
              </span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-brand" />
          </button>
        )}
        <div>
          <label className="label" htmlFor="exp-title">
            {tr('항목명', 'Title')}
          </label>
          <input
            id="exp-title"
            className="input"
            placeholder={tr('예) 숙소, 현지 식당, 투어비', 'e.g. Hotel, dinner, tour')}
            value={title}
            maxLength={40}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label flex items-center justify-between gap-2" htmlFor="exp-amount">
            <span>{tr('금액', 'Amount')}</span>
            {/* 지금 어느 통화로 적고 있는지 — 입력란 위에서 색으로 먼저 구분한다. */}
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                currency === 'KRW' ? 'bg-[#F2F4F6] text-ink-soft' : 'bg-brand text-white'
              }`}
              data-testid="exp-currency-badge"
            >
              {currency === 'KRW'
                ? `₩ KRW ${tr('원화', 'KRW')}`
                : `${CURRENCY_RATES[currency]?.symbol ?? ''} ${currency} ${tr('현지 통화', 'local')}`}
            </span>
          </label>
          {localCurrency && (
            <div
              className="mb-2 grid grid-cols-2 gap-1.5"
              role="group"
              aria-label={tr('입력 통화', 'Input currency')}
              data-testid="exp-currency-toggle"
            >
              <button
                type="button"
                onClick={() => setCurrency(localCurrency)}
                aria-pressed={currency === localCurrency}
                className={`flex flex-col items-center justify-center rounded-xl px-2 py-2 transition-colors ${
                  currency === localCurrency
                    ? 'bg-brand text-white shadow-sm ring-2 ring-brand-200'
                    : 'border border-hairline bg-white text-ink-soft'
                }`}
                data-testid={`exp-currency-${localCurrency}`}
              >
                <span className="flex items-center gap-1 text-[14px] font-extrabold leading-tight">
                  {currency === localCurrency && <Check size={13} strokeWidth={3} />}
                  {CURRENCY_RATES[localCurrency]?.symbol ?? ''} {localCurrency}
                </span>
                <span className="text-[10.5px] font-bold opacity-80">{tr('현지 통화 입력', 'In local currency')}</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrency('KRW')}
                aria-pressed={currency === 'KRW'}
                className={`flex flex-col items-center justify-center rounded-xl px-2 py-2 transition-colors ${
                  currency === 'KRW'
                    ? 'bg-brand text-white shadow-sm ring-2 ring-brand-200'
                    : 'border border-hairline bg-white text-ink-soft'
                }`}
                data-testid="exp-currency-KRW"
              >
                <span className="flex items-center gap-1 text-[14px] font-extrabold leading-tight">
                  {currency === 'KRW' && <Check size={13} strokeWidth={3} />}₩ KRW
                </span>
                <span className="text-[10.5px] font-bold opacity-80">{tr('원화로 입력', 'In KRW')}</span>
              </button>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            <select
              className="input px-2 py-3 font-bold"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              aria-label={tr('통화', 'Currency')}
              data-testid="exp-currency-select"
            >
              {Object.entries(CURRENCY_RATES).map(([code, meta]) => (
                <option key={code} value={code}>
                  {code} {meta.symbol}
                </option>
              ))}
            </select>
            <input
              id="exp-amount"
              className="input col-span-2 text-right text-[22px] font-extrabold"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-label={currency === 'KRW' ? tr('원화 금액', 'Amount in KRW') : tr(`${currency} 현지 통화 금액`, `Amount in ${currency}`)}
              data-testid="exp-amount"
              autoFocus
            />
          </div>
          {currency !== 'KRW' && rawValue > 0 && (
            <CurrencyConvertCard
              className="mt-2"
              currency={currency}
              amount={normalizedValue}
              rate={rate}
              krwValue={krwValue}
              eachCount={participants.length}
            />
          )}
          {currency === 'KRW' && rawValue > 0 && (
            <div
              className="mt-2 rounded-2xl border border-hairline bg-[#F7F8FA] px-3.5 py-2.5"
              data-testid="exp-currency-preview-krw"
            >
              <p className="text-[12px] font-extrabold text-ink-soft">
                ₩ {tr('원화 그대로 정산해요', 'Settled in KRW as entered')}
                {participants.length > 0 && (
                  <span>
                    {' '}
                    · {tr('1인당', 'each')} {won(Math.round(krwValue / participants.length) || 0)}
                  </span>
                )}
              </p>
            </div>
          )}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[10000, 30000, 50000, 100000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(String(Number(amount.replace(/[^0-9.]/g, '')) + v))}
                className="rounded-lg bg-[#F2F4F6] px-2 py-1 text-[11px] font-semibold text-ink-soft"
              >
                {currency === 'KRW'
                  ? tr(`+${v / 10000}만`, `+₩${v.toLocaleString('en-US')}`)
                  : `+${v.toLocaleString()} ${currency}`}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="exp-category">
            {tr('분류', 'Category')}
          </label>
          <select
            id="exp-category"
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value as Expense['category'])}
          >
            {(Object.keys(EXPENSE_CATEGORY_META) as (keyof typeof EXPENSE_CATEGORY_META)[]).map((key) => (
              <option key={key} value={key}>
                {EXPENSE_CATEGORY_META[key].label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="exp-payer">
            {tr('결제한 사람', 'Paid by')}
          </label>
          <select id="exp-payer" className="input" value={payerId} onChange={(e) => setPayerId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {nm(m)}
                {m.is_me && !isAutoGuestName(m.name) ? tr(' (나)', ' (me)') : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">{tr('함께 낸 사람', 'Shared by')}</span>
          <div className="flex flex-wrap gap-1.5">
            {members.map((m, idx) => {
              const active = participants.includes(m.id);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggle(m.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[12.5px] font-semibold transition-colors ${
                    active ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-mute'
                  }`}
                >
                  <Avatar name={nm(m)} size={18} index={idx} />
                  {nm(m)}
                  {active && <Check size={12} strokeWidth={3} />}
                </button>
              );
            })}
          </div>
          {participants.length > 0 && mode === 'equal' && (
            <p className="mt-2 text-[11px] text-ink-mute">{tr('1인당 약 {v}', 'About {v} each', { v: won(Math.round(krwValue / participants.length) || 0) })}</p>
          )}
        </div>

        <div>
          <span className="label">{tr('나누는 방식', 'How to split')}</span>
          <div className="flex rounded-xl bg-[#F2F4F6] p-1" role="group" aria-label={tr('나누는 방식', 'How to split')}>
            {([
              { value: 'equal' as const, label: tr('균등 N빵', 'Equally') },
              { value: 'exact' as const, label: tr('직접 입력 (차등·단독)', 'Custom shares') },
            ]).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                aria-pressed={mode === item.value}
                data-testid={`exp-split-${item.value}`}
                className={`flex-1 rounded-lg py-2 text-[12px] font-bold transition-colors ${
                  mode === item.value ? 'bg-white text-ink shadow-sm' : 'text-ink-mute'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {mode === 'exact' && (
            <div className="mt-2 space-y-1.5">
              {participants.length === 0 && <p className="text-[11.5px] text-ink-mute">{tr('먼저 함께 낸 사람을 골라 주세요.', 'Pick who shared it first.')}</p>}
              {participants.map((id) => {
                const m = members.find((mm) => mm.id === id);
                return (
                  <div key={id} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink-soft">{m ? nm(m) : id}</span>
                    <input
                      className="input w-[110px] px-2 py-2 text-right text-[13px]"
                      inputMode="numeric"
                      placeholder="0"
                      value={exact[id] ?? ''}
                      onChange={(e) =>
                        setExact((prev) => ({ ...prev, [id]: e.target.value.replace(/[^0-9]/g, '') }))
                      }
                      aria-label={tr(`${m ? nm(m) : id} 부담액`, `Share for ${m ? nm(m) : id}`)}
                    />
                    <span className="text-[11px] text-ink-faint">{tr('원', 'KRW')}</span>
                  </div>
                );
              })}
              {(() => {
                const sum = participants.reduce((acc, id) => acc + (Math.round(Number((exact[id] ?? '').replace(/[^0-9]/g, '')) || 0)), 0);
                const diff = Math.round(krwValue - sum);
                return (
                  <p className={`text-[11px] font-bold ${diff === 0 ? 'text-[#0F8A4B]' : 'text-[#D14343]'}`} data-testid="exp-exact-diff">
                    {diff === 0
                      ? tr('합계가 총액과 같아요.', 'Shares match the total.')
                      : diff > 0
                        ? tr(`남은 금액 ${won(diff)}`, `${won(diff)} left to assign`)
                        : tr(`초과 ${won(-diff)}`, `${won(-diff)} over`)}
                  </p>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
