import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Plus, Receipt, ScanLine, Trash2, UserPlus, Users, Wallet } from 'lucide-react';
import { db } from '../../services/db';
import { useToast } from '../ui/Toast';
import { Sheet } from '../ui/Sheet';
import { Modal } from '../ui/Modal';
import { settleExpenses } from '../../lib/settlement';
import { EXPENSE_CATEGORY_META, CURRENCY_RATES } from '../../types';
import { ReceiptScanSheet } from './ReceiptScanSheet';
import { copyText, won } from '../../lib/format';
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

export function SplitTab({ plan, onPlanChanged }: { plan: Plan; onPlanChanged?: (plan: Plan) => void }) {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [memberOpen, setMemberOpen] = useState(false);
  const [newMember, setNewMember] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(plan.budget_krw || 0));

  const load = useCallback(async () => {
    try {
      const [m, e] = await Promise.all([db.listMembers(plan.id), db.listExpenses(plan.id)]);
      setMembers(m);
      setExpenses(e);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '정산 정보를 불러오지 못했어요.', 'error');
    } finally {
      setLoading(false);
    }
  }, [plan.id, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const settlement = useMemo(() => settleExpenses(expenses, members), [expenses, members]);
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
      toast.show('목표 예산을 저장했어요.', 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '예산을 저장하지 못했어요.', 'error');
    }
  };
  const colorIndex = (id: string) => {
    const idx = members.findIndex((m) => m.id === id);
    return idx >= 0 ? idx : 0;
  };

  const copySummary = async () => {
    if (settlement.transfers.length === 0) {
      toast.show('정산할 금액이 없어요.');
      return;
    }
    const lines = settlement.transfers.map((t) => `· ${t.from_name} → ${t.to_name} ${won(t.amount)}`);
    const text = `[${plan.title}] N빵 정산\n총 ${won(settlement.total)} · 1인당 ${won(settlement.per_person)}\n\n${lines.join('\n')}`;
    const ok = await copyText(text);
    toast.show(ok ? '정산 내역을 복사했어요.' : '복사에 실패했어요.', ok ? 'success' : 'error');
  };

  const addMember = async () => {
    const name = newMember.trim();
    if (!name) return;
    try {
      await db.addMember(plan.id, name);
      setNewMember('');
      setMemberOpen(false);
      await load();
      toast.show(`${name}님을 참여자로 추가했어요.`, 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '참여자를 추가하지 못했어요.', 'error');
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
      toast.show('지출을 삭제했어요.');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '삭제하지 못했어요.', 'error');
    }
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="card p-4">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[12px] font-extrabold text-ink">총 예산 대비 지출 현황</span>
          <button
            type="button"
            onClick={() => {
              setBudgetInput(String(budget || 0));
              setBudgetOpen(true);
            }}
            className="text-[11px] font-bold text-brand"
          >
            예산 수정
          </button>
        </div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <span className={`text-[17px] font-extrabold ${over ? 'text-[#D14343]' : 'text-ink'}`}>{won(settlement.total)}</span>
          <span className="text-[11.5px] text-ink-mute">
            목표 {won(budget)} ({usedPct}%)
          </span>
        </div>
        <div className="mb-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EEF1F5]">
          <div className={`h-full rounded-full transition-all ${over ? 'bg-[#D14343]' : 'bg-brand'}`} style={{ width: `${Math.max(2, usedPct)}%` }} />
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
        {over && <p className="mt-2 text-[11px] font-semibold text-[#D14343]">예산을 {won(settlement.total - budget)} 초과했어요.</p>}
      </div>

      <div className="card overflow-hidden">
        <div className="bg-gradient-to-br from-brand to-[#1B63DE] p-4 text-white">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-white/80">
            <Wallet size={13} /> 함께 쓴 돈
          </div>
          <p className="mt-1 text-[26px] font-extrabold tracking-tight">{won(settlement.total)}</p>
          <div className="mt-1 flex items-center gap-2 text-[11.5px] text-white/80">
            <span>{members.length}명</span>
            <span className="h-1 w-1 rounded-full bg-white/40" />
            <span>1인당 약 {won(settlement.per_person)}</span>
            <span className="h-1 w-1 rounded-full bg-white/40" />
            <span>지출 {expenses.length}건</span>
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-[13.5px] font-bold text-ink">
              <Receipt size={15} className="text-brand" /> 최소 이체로 정산
            </h3>
            <button
              type="button"
              onClick={copySummary}
              className="flex items-center gap-1 rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[11px] font-semibold text-ink-soft"
            >
              <Copy size={12} /> 복사
            </button>
          </div>

          {settlement.transfers.length === 0 ? (
            <p className="mt-3 rounded-xl bg-[#F7F8FA] p-3 text-center text-[12px] leading-relaxed text-ink-mute">
              {expenses.length === 0
                ? '지출을 추가하면 누가 누구에게 얼마 보낼지 자동으로 계산해 드려요.'
                : '서로 낼 돈이 같아서 정산할 금액이 없어요. 🎉'}
            </p>
          ) : (
            <div className="mt-2 divide-y divide-[#F2F4F6]">
              {settlement.transfers.map((t) => (
                <div key={`${t.from_id}-${t.to_id}`} className="flex items-center gap-2 py-2.5">
                  <Avatar name={t.from_name} index={colorIndex(t.from_id)} />
                  <span className="text-[13px] font-semibold text-ink">{t.from_name}</span>
                  <ArrowRight size={13} className="text-ink-faint" />
                  <Avatar name={t.to_name} index={colorIndex(t.to_id)} />
                  <span className="text-[13px] font-semibold text-ink">{t.to_name}</span>
                  <span className="ml-auto text-[13.5px] font-extrabold text-brand">{won(t.amount)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#F2F4F6] pt-3">
            <Users size={13} className="text-ink-mute" />
            {members.map((m, idx) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F8FA] py-1 pl-2 pr-2.5 text-[11.5px] font-medium text-ink-soft"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: avatarColor(idx) }} />
                {m.name}
                {m.is_me && m.name !== '나' && <span className="text-[10px] font-bold text-brand">나</span>}
              </span>
            ))}
            <button
              type="button"
              onClick={() => setMemberOpen(true)}
              className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-[#D5DCE4] px-2 py-1 text-[11.5px] font-semibold text-ink-mute"
            >
              <UserPlus size={11} /> 추가
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            if (members.length === 0) {
              toast.show('먼저 참여자를 추가해 주세요.');
              setMemberOpen(true);
              return;
            }
            setReceiptOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-3 text-[13px] font-bold text-white shadow-card"
        >
          <ScanLine size={16} /> 영수증 1초 스캔
        </button>
        <button
          type="button"
          onClick={() => {
            if (members.length === 0) {
              toast.show('먼저 참여자를 추가해 주세요.');
              setMemberOpen(true);
              return;
            }
            setAddOpen(true);
          }}
          className="btn-primary py-3 text-[14px]"
        >
          <Plus size={16} /> 지출 추가
        </button>
      </div>

      <div className="space-y-1.5">
        {loading && <div className="h-16 animate-pulse rounded-2xl bg-white" />}
        {!loading && expenses.length === 0 && (
          <div className="rounded-2xl bg-white/70 px-5 py-8 text-center">
            <span className="text-[26px]">🧾</span>
            <p className="mt-2 text-[13px] font-semibold text-ink-soft">숙소·식비·티켓을 기록해 보세요</p>
            <p className="mt-0.5 text-[11.5px] text-ink-mute">참여자별로 나눠서 정확하게 계산해 드려요.</p>
          </div>
        )}
        {expenses.map((exp) => {
          const payer = members.find((m) => m.id === exp.payer_id);
          return (
            <div key={exp.id} className="flex items-center gap-2.5 rounded-2xl bg-white px-3.5 py-3 shadow-card">
              <Avatar name={payer?.name ?? '?'} size={30} index={payer ? colorIndex(payer.id) : 0} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13.5px] font-semibold text-ink">{exp.title}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-ink-mute">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: EXPENSE_CATEGORY_META[(exp.category ?? 'etc') as keyof typeof EXPENSE_CATEGORY_META].dot }} />
                  {EXPENSE_CATEGORY_META[(exp.category ?? 'etc') as keyof typeof EXPENSE_CATEGORY_META].label} · {payer?.name ?? '알 수 없음'} 결제 · {exp.participant_ids.length}명이 나눠서
                </p>
              </div>
              <span className="shrink-0 text-[13px] font-extrabold text-ink">{won(exp.amount)}</span>
              <button
                type="button"
                onClick={() => removeExpense(exp.id)}
                className={`shrink-0 rounded-md px-1 py-1 text-[10.5px] font-bold ${
                  confirmDelete === exp.id ? 'bg-[#FFECEE] text-[#D14343]' : 'text-ink-faint'
                }`}
                aria-label={`${exp.title} 삭제`}
              >
                {confirmDelete === exp.id ? '삭제?' : <Trash2 size={13} />}
              </button>
            </div>
          );
        })}
      </div>

      <AddExpenseSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        planId={plan.id}
        planCurrency={plan.currency}
        planRate={plan.exchange_rate}
        members={members}
        onSaved={async () => {
          setAddOpen(false);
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
          });
          await load();
        }}
      />

      <Modal open={budgetOpen} onClose={() => setBudgetOpen(false)} label="목표 예산 설정">
        <h2 className="text-[17px] font-bold text-ink">목표 총 예산 (원)</h2>
        <p className="mt-1 text-[12px] text-ink-mute">현지 통화 지출은 자동으로 원화 환산해 비교해요.</p>
        <input
          className="input mt-3 text-right text-[19px] font-bold"
          type="number"
          step={10000}
          value={budgetInput}
          onChange={(e) => setBudgetInput(e.target.value)}
          aria-label="목표 예산"
        />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setBudgetOpen(false)}>
            취소
          </button>
          <button type="button" className="btn-primary flex-1" onClick={saveBudget}>
            저장
          </button>
        </div>
      </Modal>

      <Modal open={memberOpen} onClose={() => setMemberOpen(false)} label="참여자 추가">
        <h2 className="text-[17px] font-bold text-ink">함께 정산할 사람 추가</h2>
        <p className="mt-1 text-[12px] text-ink-mute">이름만 입력하면 돼요. 로그인 없이도 참여자로 넣을 수 있어요.</p>
        <input
          className="input mt-3"
          placeholder="예) 지민"
          value={newMember}
          maxLength={12}
          onChange={(e) => setNewMember(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void addMember();
            }
          }}
        />
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn-ghost flex-1" onClick={() => setMemberOpen(false)}>
            취소
          </button>
          <button type="button" className="btn-primary flex-1" onClick={addMember} disabled={!newMember.trim()}>
            <Check size={16} /> 추가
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
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  planId: string;
  planCurrency: string;
  planRate: number;
  members: Member[];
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

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setAmount('');
    setCategory('food');
    setCurrency(planCurrency || 'KRW');
    setParticipants(members.map((m) => m.id));
    setPayerId(members.find((m) => m.is_me)?.id ?? members[0]?.id ?? '');
  }, [open, members, planCurrency]);

  const rate = currency === planCurrency ? Number(planRate) || CURRENCY_RATES[currency]?.rate || 1 : CURRENCY_RATES[currency]?.rate ?? 1;
  const rawValue = Number(amount.replace(/[^0-9.]/g, '')) || 0;
  const krwValue = currency === 'KRW' ? rawValue : Math.round(rawValue * rate);

  const toggle = (id: string) => {
    setParticipants((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const submit = async () => {
    const value = krwValue;
    if (!title.trim() || !value) {
      toast.show('항목명과 금액을 입력해 주세요.', 'error');
      return;
    }
    if (!payerId || participants.length === 0) {
      toast.show('결제자와 참여자를 확인해 주세요.', 'error');
      return;
    }
    setSaving(true);
    try {
      await db.addExpense(planId, {
        payer_id: payerId,
        title: currency === 'KRW' ? title.trim() : `${title.trim()} (${rawValue.toLocaleString()} ${currency})`,
        amount: value,
        participant_ids: participants,
        category,
      });
      toast.show('지출을 기록했어요. 정산을 계산했어요!', 'success');
      onSaved();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="지출 추가"
      subtitle="결제자와 참여자를 고르면 1/N로 자동 계산해요."
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={submit}>
          {saving ? '저장 중…' : '저장하고 정산하기'}
        </button>
      }
    >
      <div className="space-y-4 pb-2">
        <div>
          <label className="label" htmlFor="exp-title">
            항목명
          </label>
          <input
            id="exp-title"
            className="input"
            placeholder="예) 난바 호텔 2박"
            value={title}
            maxLength={40}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="exp-amount">
            금액 (현지 통화 자동 환산)
          </label>
          <div className="grid grid-cols-3 gap-2">
            <select className="input px-2 py-3 font-bold" value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="통화">
              {Object.entries(CURRENCY_RATES).map(([code, meta]) => (
                <option key={code} value={code}>
                  {code} {meta.symbol}
                </option>
              ))}
            </select>
            <input
              id="exp-amount"
              className="input col-span-2 text-right text-[19px] font-bold"
              inputMode="decimal"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          {currency !== 'KRW' && rawValue > 0 && (
            <p className="mt-1.5 text-[11px] font-bold text-brand">
              자동 환산: {rawValue.toLocaleString()} {currency} ≈ {won(krwValue)}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {[10000, 30000, 50000, 100000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(String(Number(amount.replace(/[^0-9.]/g, '')) + v))}
                className="rounded-lg bg-[#F2F4F6] px-2 py-1 text-[11px] font-semibold text-ink-soft"
              >
                +{v / 10000}만
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="exp-category">
            분류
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
            결제한 사람
          </label>
          <select id="exp-payer" className="input" value={payerId} onChange={(e) => setPayerId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.is_me ? ' (나)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">함께 낸 사람</span>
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
                  <Avatar name={m.name} size={18} index={idx} />
                  {m.name}
                  {active && <Check size={12} strokeWidth={3} />}
                </button>
              );
            })}
          </div>
          {participants.length > 0 && (
            <p className="mt-2 text-[11px] text-ink-mute">1인당 약 {won(Math.round(krwValue / participants.length) || 0)}</p>
          )}
        </div>
      </div>
    </Sheet>
  );
}
