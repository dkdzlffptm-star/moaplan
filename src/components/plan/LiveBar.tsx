import { Radio, Share2 } from 'lucide-react';
import type { Plan, ShareGuest } from '../../types';
import { GUEST_STATUS_META, LIVE_STATUSES } from '../../types';

export function LiveBar({
  plan,
  members,
  guests,
  onCycle,
  onCycleGuest,
  onShift,
}: {
  plan: Plan;
  members: string[];
  guests: ShareGuest[];
  onCycle: (name: string) => void;
  onCycleGuest: (guestId: string) => void;
  onShift: (delta: number) => void;
}) {
  const sharedNames = new Set(guests.map((guest) => guest.name));
  const memberChips = members.filter((name) => !sharedNames.has(name));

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
        {memberChips.map((name) => {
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
      </div>

      {guests.length > 0 && (
        <div className="mt-2 rounded-xl bg-[#FAFBFC] p-2" data-testid="live-guests">
          <p className="mb-1.5 flex items-center gap-1 text-[10.5px] font-bold text-ink-soft">
            <Share2 size={10} className="text-brand" /> 공유한 지인 {guests.length}명 · 실시간 반영
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            {guests.map((guest) => {
              const meta = GUEST_STATUS_META[guest.status];
              return (
                <button
                  key={guest.id}
                  type="button"
                  onClick={() => onCycleGuest(guest.id)}
                  className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold ${meta.chip}`}
                  aria-label={`${guest.name} 상태 변경 (현재 ${meta.label})`}
                  title={`${guest.role} · 탭하면 상태가 바뀌어요`}
                  data-testid="live-guest-chip"
                >
                  <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: meta.dot }} />
                  {guest.name}: {meta.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {memberChips.length === 0 && guests.length === 0 && (
        <span className="flex items-center gap-1 text-[11px] text-ink-mute">
          <Radio size={11} /> 지인에게 공유하면 약속 라이브에 실시간으로 표시돼요.
        </span>
      )}
      <p className="mt-1.5 text-[10px] text-ink-faint">
        내 상태: {LIVE_STATUSES.join(' → ')} · 공유 지인: 공유됨 → 확인함 → 이동 중 → 도착
      </p>
    </div>
  );
}
