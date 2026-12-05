import { X } from 'lucide-react';
import { useTranslate } from '../../lib/i18n';
import type { TripDestination } from '../../data/destinations';
import { withRo } from '../../lib/destinationGuess';

/**
 * '미정' 일정에 해외 장소를 담았을 때 뜨는 한 줄 제안.
 *
 * 화면을 가리지 않도록 한 줄로 두고, [도시로 맞추기] 1탭이면 목적지·현지 시간·통화가 함께 바뀐다.
 * [닫기]는 그 일정에서 그 도시 제안을 다시 띄우지 않는다(lib/destinationGuess 의 localStorage 기억).
 */
export function DestinationSuggestBar({
  dest,
  applying,
  onApply,
  onDismiss,
}: {
  dest: TripDestination;
  applying?: boolean;
  onApply: () => void;
  onDismiss: () => void;
}) {
  const tr = useTranslate();
  return (
    <div
      className="mx-4 mb-1.5 flex items-center gap-1.5 rounded-2xl border border-brand/25 bg-[#F4F9FF] py-1.5 pl-2.5 pr-1.5 shadow-card"
      data-testid="dest-suggest-bar"
      data-suggest-destination={dest.label}
      role="status"
    >
      <span className="shrink-0 text-[13px]" aria-hidden>
        📍
      </span>
      <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-ink-soft">
        <span className="font-extrabold text-ink">{dest.city}</span>{' '}
        {tr('일정으로 보여요. 현지 시간·통화로 맞출까요?', 'plan — match local time and currency?')}
      </p>
      <button
        type="button"
        onClick={onApply}
        disabled={applying}
        data-testid="dest-suggest-apply"
        className="shrink-0 rounded-full bg-brand px-2.5 py-1 text-[11px] font-extrabold text-white disabled:opacity-60"
      >
        {tr(`${withRo(dest.city)} 맞추기`, `Use ${dest.cityEn}`)}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={tr('제안 닫기', 'Dismiss suggestion')}
        data-testid="dest-suggest-dismiss"
        className="shrink-0 rounded-full p-1 text-ink-faint active:bg-white"
      >
        <X size={13} />
      </button>
    </div>
  );
}
