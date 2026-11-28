import { Radio } from 'lucide-react';
import type { Plan } from '../../types';
import { LIVE_STATUSES } from '../../types';

export function LiveBar({
  plan,
  members,
  onCycle,
  onShift,
}: {
  plan: Plan;
  members: string[];
  onCycle: (name: string) => void;
  onShift: (delta: number) => void;
}) {
  return (
    <div className="rounded-2xl border border-rose-100 bg-white p-3 shadow-card" aria-label="약속 라이브">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-[12px] font-extrabold text-rose-600">
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
          약속 라이브 (탭해 상태 변경)
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onShift(-15)} className="rounded-lg bg-[#F2F4F6] px-2 py-1 text-[10px] font-bold text-ink-soft">
            -15분
          </button>
          <button type="button" onClick={() => onShift(15)} className="rounded-lg bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand">
            +15분 밀기
          </button>
          <button type="button" onClick={() => onShift(30)} className="rounded-lg bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand">
            +30분
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {members.map((name) => {
          const status = plan.live_status?.[name] ?? '준비중';
          const tone =
            status === '도착완료'
              ? 'bg-[#E8F7EF] text-[#0F8A4B] border-[#BFE8D2]'
              : status === '출발함'
                ? 'bg-brand-50 text-brand border-brand-200'
                : 'bg-[#F7F8FA] text-ink-mute border-[#E5E8EB]';
          return (
            <button
              key={name}
              type="button"
              onClick={() => onCycle(name)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tone}`}
              aria-label={`${name} 상태 변경 (현재 ${status})`}
            >
              {name}: {status}
            </button>
          );
        })}
        {members.length === 0 && (
          <span className="flex items-center gap-1 text-[11px] text-ink-mute">
            <Radio size={11} /> 정산 참여자를 추가하면 라이브 상태를 공유할 수 있어요.
          </span>
        )}
      </div>
      <p className="mt-1.5 text-[10px] text-ink-faint">상태 순서: {LIVE_STATUSES.join(' → ')}</p>
    </div>
  );
}
