import { useEffect, useState } from 'react';
import { Plus, Vote } from 'lucide-react';
import type { Plan, PollOption } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { uid } from '../../lib/format';

export function PollCard({
  plan,
  day,
  onVote,
  onAddOption,
  onConfirm,
}: {
  plan: Plan;
  day: number;
  onVote: (optionId: string) => void;
  onAddOption: () => void;
  onConfirm: () => void;
}) {
  const poll = plan.poll;
  if (!poll || poll.options.length === 0) return null;
  const total = poll.options.reduce((sum, o) => sum + (o.votes || 0), 0) || 1;
  const sorted = [...poll.options].sort((a, b) => (b.votes || 0) - (a.votes || 0));
  const winner = sorted[0];

  return (
    <section className="card border border-brand-100 p-3.5" aria-label="후보 장소 투표">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 text-[12px] font-extrabold text-ink">
          <Vote size={14} className="shrink-0 text-brand" />
          <span className="truncate">{poll.question}</span>
        </span>
        <button type="button" onClick={onAddOption} className="flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-brand">
          <Plus size={11} /> 후보
        </button>
      </div>
      <div className="mb-2.5 space-y-1.5">
        {poll.options.map((opt) => {
          const pct = Math.round(((opt.votes || 0) / total) * 100);
          const top = opt.id === winner.id && opt.votes > 0;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onVote(opt.id)}
              className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left transition active:scale-[0.99] ${
                top ? 'border-brand bg-brand-50/40' : 'border-[#E5E8EB] bg-[#FAFBFC]'
              }`}
              aria-label={`${opt.name}에 투표`}
            >
              <span
                className={`absolute inset-y-0 left-0 ${top ? 'bg-brand-100/80' : 'bg-[#E9EDF2]'} transition-all`}
                style={{ width: `${pct}%` }}
                aria-hidden="true"
              />
              <span className="relative flex items-center justify-between gap-2 text-[12px]">
                <span className="truncate font-bold text-ink">
                  {top ? '🏆 ' : ''}
                  {opt.name}
                </span>
                <span className={`shrink-0 font-bold ${top ? 'text-brand' : 'text-ink-mute'}`}>
                  {opt.votes || 0}표 ({pct}%)
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <button type="button" onClick={onConfirm} className="w-full rounded-xl bg-ink py-2 text-[12px] font-bold text-white active:bg-[#2A323C]">
        1위 &lsquo;{winner.name}&rsquo; Day {day} 일정에 확정하기
      </button>
    </section>
  );
}

export function PollOptionSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (option: PollOption) => Promise<void> | void;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [cost, setCost] = useState('25000');

  useEffect(() => {
    if (!open) return;
    setName('');
    setCost('25000');
  }, [open]);

  const submit = async () => {
    if (!name.trim()) {
      toast.show('후보 장소명을 입력해 주세요.', 'error');
      return;
    }
    await onSaved({
      id: uid('po'),
      name: name.trim(),
      category: 'food',
      votes: 1,
      cost: Number(cost) || 0,
    });
    toast.show('후보 장소를 투표에 올렸어요.', 'success');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="투표 후보 장소 추가"
      subtitle="일행이 링크로 들어와 1초 만에 투표할 수 있어요."
      footer={
        <button type="button" className="btn-primary" onClick={submit}>
          후보에 올리기
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        <input className="input" placeholder="후보 장소명 (예: 성수동 수제버거)" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} aria-label="후보 장소명" />
        <input className="input" type="number" placeholder="예상 비용(원)" value={cost} onChange={(e) => setCost(e.target.value)} aria-label="예상 비용" />
      </div>
    </Sheet>
  );
}
