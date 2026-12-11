import { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { dayDistanceKm, moveBlock, optimizeRoute, realCoordsOf, swapPosition } from '../../lib/geo';
import { dayCount } from '../../lib/date';
import { useTranslate } from '../../lib/i18n';
import { compareDayItems, timeText } from '../../lib/itemOrder';

export function BulkReorderSheet({
  open,
  onClose,
  plan,
  items,
  day,
  onReorderDay,
  onMoveItems,
  onDeleteItems,
  onSwapDays,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  items: PlanItem[];
  day: number;
  onReorderDay: (next: PlanItem[]) => Promise<void>;
  onMoveItems: (ids: string[], targetDay: number) => Promise<void>;
  onDeleteItems: (ids: string[]) => Promise<void>;
  onSwapDays: (a: number, b: number) => Promise<void>;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const days = dayCount(plan.start_date, plan.end_date);
  const [daySelected, setDaySelected] = useState<string[]>([]);
  const [crossSelected, setCrossSelected] = useState<string[]>([]);
  const [swapA, setSwapA] = useState(1);
  const [swapB, setSwapB] = useState(2);
  const [targetDay, setTargetDay] = useState(day);
  const [busy, setBusy] = useState(false);

  const dayItems = useMemo(
    () => items.filter((i) => i.day_index === day).sort(compareDayItems),
    [items, day],
  );
  const allSorted = useMemo(() => [...items].sort((a, b) => a.day_index - b.day_index || a.sort_order - b.sort_order), [items]);
  const sel = new Set(daySelected);
  const cross = new Set(crossSelected);

  const apply = async (next: PlanItem[], message: string) => {
    setBusy(true);
    try {
      await onReorderDay(next);
      toast.show(message, 'success');
    } finally {
      setBusy(false);
    }
  };

  const shiftBlock = (direction: 'up' | 'down' | 'top' | 'bottom') => {
    if (daySelected.length === 0) return;
    const next = moveBlock(dayItems, sel, direction);
    const where =
      direction === 'top'
        ? tr('맨 위로', 'to the top')
        : direction === 'bottom'
          ? tr('맨 아래로', 'to the bottom')
          : direction === 'up'
            ? tr('한 칸 위로', 'up one slot')
            : tr('한 칸 아래로', 'down one slot');
    void apply(next, tr(`선택한 ${daySelected.length}개 일정을 ${where} 옮겼어요.`, `Moved ${daySelected.length} stops ${where}.`));
  };

  const swapTwo = () => {
    if (daySelected.length !== 2) return;
    const [a, b] = daySelected;
    void apply(swapPosition(dayItems, a, b), tr('선택한 2개 일정의 위치를 맞바꿨어요.', 'Swapped the two selected stops.'));
  };

  const optimize = () => {
    if (dayItems.length <= 2) {
      toast.show(tr('최단 동선 정렬은 3곳 이상일 때 효과가 있어요.', 'Shortest-route sorting works best with 3 or more places.'));
      return;
    }
    // 좌표가 없는 장소는 동선을 계산할 수 없다 — 거짓 km 를 만들지 않고 먼저 알린다(v23.20).
    const locatedCount = dayItems.filter((item) => realCoordsOf(item)).length;
    if (locatedCount < 3) {
      toast.show(
        tr(
          '지도 위치(좌표)가 있는 장소가 3곳 이상이어야 최단 동선을 계산할 수 있어요. 장소를 눌러 지도 위치를 먼저 지정해 주세요.',
          'Shortest-route sorting needs map coordinates for at least 3 places. Tap a place to set its map pin first.',
        ),
        'error',
      );
      return;
    }
    const before = dayDistanceKm(plan, dayItems);
    const next = optimizeRoute(plan, dayItems);
    const after = dayDistanceKm(plan, next);
    void apply(next, tr(`최단 동선 정렬 완료 (${before.toFixed(1)}km → ${after.toFixed(1)}km)`, `Shortest route applied (${before.toFixed(1)}km → ${after.toFixed(1)}km)`));
  };

  return (
    <Sheet open={open} onClose={onClose} title={tr('대규모 일정 순서 변경', 'Reorder many stops')} subtitle={tr('당일 묶음 이동부터 Day 통째로 맞바꾸기까지 한곳에서 처리해요.', 'Move a block of stops, or swap whole days, all in one place.')}>
      <div className="space-y-3 pb-3">
        <section className="rounded-2xl border border-brand-200 bg-brand-50/70 p-3.5">
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-[12px] font-extrabold text-brand">
              {tr(`1. Day ${day} 당일 2개 이상 한 번에 순서 변경`, `1. Reorder two or more stops on Day ${day}`)}
            </p>
            <span className="text-[11px] font-bold text-ink-soft">{tr(`${daySelected.length}개 선택`, `${daySelected.length} selected`)}</span>
          </div>
          <p className="mb-2 text-[11px] leading-relaxed text-ink-mute">
            {tr('바꿀 일정 2개 이상을 체크한 뒤 묶음 이동하거나, 2개 선택 시 위치를 바로 맞바꿀 수 있어요.', 'Tick two or more stops to move them together, or pick two and swap their places.')}
          </p>
          <div className="mb-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
            {dayItems.length === 0 && <p className="py-2 text-center text-[12px] text-ink-mute">{tr('이 날짜에 등록된 일정이 없어요.', 'No stops on this day yet.')}</p>}
            {dayItems.map((item, idx) => {
              const checked = sel.has(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-[12px] ${
                    checked ? 'border-brand bg-white shadow-sm' : 'border-brand-100 bg-white/70'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-[#3186FF]"
                    checked={checked}
                    onChange={() =>
                      setDaySelected((prev) => (checked ? prev.filter((x) => x !== item.id) : [...prev, item.id]))
                    }
                    aria-label={tr(`${item.title} 선택`, `Select ${item.title}`)}
                  />
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white">
                    {idx + 1}
                  </span>
                  <span className={`shrink-0 font-semibold ${item.time ? 'text-brand' : 'text-ink-faint'}`}>{timeText(item.time)}</span>
                  <span className="truncate font-bold text-ink">{item.title}</span>
                </label>
              );
            })}
          </div>
          <div className="mb-1.5 grid grid-cols-4 gap-1.5 text-[11px] font-bold">
            <button type="button" disabled={daySelected.length === 0 || busy} onClick={() => shiftBlock('top')} className="rounded-xl border border-brand-200 bg-white py-2 text-ink disabled:opacity-40">
              {tr('맨 위로', 'Top')}
            </button>
            <button type="button" disabled={daySelected.length === 0 || busy} onClick={() => shiftBlock('up')} className="rounded-xl bg-brand py-2 text-white disabled:opacity-40">
              {tr('묶음 ↑', 'Block ↑')}
            </button>
            <button type="button" disabled={daySelected.length === 0 || busy} onClick={() => shiftBlock('down')} className="rounded-xl bg-brand py-2 text-white disabled:opacity-40">
              {tr('묶음 ↓', 'Block ↓')}
            </button>
            <button type="button" disabled={daySelected.length === 0 || busy} onClick={() => shiftBlock('bottom')} className="rounded-xl border border-brand-200 bg-white py-2 text-ink disabled:opacity-40">
              {tr('맨 아래', 'Bottom')}
            </button>
          </div>
          <button
            type="button"
            disabled={daySelected.length !== 2 || busy}
            onClick={swapTwo}
            className={`w-full rounded-xl py-2 text-[12px] font-bold transition ${
              daySelected.length === 2 ? 'bg-ink text-white' : 'bg-[#E5E8EB] text-ink-faint'
            }`}
          >
            {daySelected.length === 2 ? tr('선택한 2개 일정 위치 바로 맞바꾸기 ↔', 'Swap the two selected stops ↔') : tr('2개를 선택하면 위치 맞바꾸기 활성화', 'Select two to enable swapping')}
          </button>
        </section>

        <section className="rounded-2xl border border-[#E5E8EB] bg-[#F7F8FA] p-3.5">
          <p className="mb-2 text-[12px] font-bold text-ink">{tr(`2. Day ${day} 원클릭 전체 재정렬`, `2. Reorder all of Day ${day} in one tap`)}</p>
          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
            <button type="button" disabled={busy} onClick={optimize} className="rounded-xl bg-brand px-2 py-2 text-white disabled:opacity-40">
              {tr('최단 동선 정렬', 'Shortest route')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void apply(
                  [...dayItems].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')),
                  tr(`Day ${day} 일정을 시간순으로 정렬했어요.`, `Day ${day} sorted by time.`),
                )
              }
              className="rounded-xl border border-[#E5E8EB] bg-white px-2 py-2 text-ink-soft disabled:opacity-40"
            >
              {tr('시간순 정렬', 'By time')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void apply([...dayItems].reverse(), tr(`Day ${day} 순서를 뒤집었어요.`, `Day ${day} reversed.`))}
              className="rounded-xl border border-[#E5E8EB] bg-white px-2 py-2 text-ink-soft disabled:opacity-40"
            >
              {tr('순서 뒤집기', 'Reverse')}
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-[#E5E8EB] bg-[#F7F8FA] p-3.5">
          <p className="mb-2 text-[12px] font-bold text-ink">{tr('3. 일자(Day) 통째로 맞바꾸기', '3. Swap whole days')}</p>
          {days >= 2 ? (
            <div className="flex items-center gap-2">
              <select className="input flex-1 py-2 text-[12px] font-bold" value={swapA} onChange={(e) => setSwapA(Number(e.target.value))} aria-label={tr('첫 번째 Day', 'First day')}>
                {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
              <span className="font-bold text-ink-faint">↔</span>
              <select className="input flex-1 py-2 text-[12px] font-bold" value={swapB} onChange={(e) => setSwapB(Number(e.target.value))} aria-label={tr('두 번째 Day', 'Second day')}>
                {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    Day {d}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (swapA === swapB) {
                    toast.show(tr('서로 다른 일자를 선택해 주세요.', 'Pick two different days.'), 'error');
                    return;
                  }
                  void onSwapDays(swapA, swapB).then(() => {
                    toast.show(tr(`Day ${swapA}와 Day ${swapB} 일정이 통째로 맞바뀌었어요.`, `Swapped Day ${swapA} and Day ${swapB}.`), 'success');
                    onClose();
                  });
                }}
                className="shrink-0 rounded-xl bg-ink px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
              >
                {tr('맞바꾸기', 'Swap')}
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-ink-mute">{tr('일자가 2일 이상일 때 Day 통째로 맞바꾸기를 쓸 수 있어요.', 'Swapping whole days needs a plan of 2 days or more.')}</p>
          )}
        </section>

        <section className="rounded-2xl border border-[#E5E8EB] p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-bold text-ink">{tr('4. 다른 Day로 일괄 이동 · 삭제', '4. Move or delete in bulk')}</p>
            <button
              type="button"
              onClick={() => setCrossSelected(cross.size === allSorted.length ? [] : allSorted.map((i) => i.id))}
              className="text-[11px] font-bold text-brand"
            >
              {cross.size === allSorted.length && allSorted.length > 0 ? tr('전체 해제', 'Deselect all') : tr('전체 선택', 'Select all')}
            </button>
          </div>
          <div className="mb-2.5 max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
            {allSorted.map((item) => {
              const checked = cross.has(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[12px] ${
                    checked ? 'border-brand bg-brand-50/40' : 'border-[#EEF1F5] bg-[#FAFBFC]'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#3186FF]"
                    checked={checked}
                    onChange={() =>
                      setCrossSelected((prev) => (checked ? prev.filter((x) => x !== item.id) : [...prev, item.id]))
                    }
                    aria-label={tr(`${item.title} 이동 선택`, `Select ${item.title} to move`)}
                  />
                  <span className="shrink-0 rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">D{item.day_index}</span>
                  <span className="truncate font-semibold text-ink">{item.title}</span>
                </label>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <select className="input flex-1 py-2 text-[12px] font-bold" value={targetDay} onChange={(e) => setTargetDay(Number(e.target.value))} aria-label={tr('이동할 Day', 'Day to move to')}>
              {Array.from({ length: days + 1 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d > days ? tr(`새 Day ${d} 만들어 이동`, `Create Day ${d} and move there`) : tr(`Day ${d}로 이동`, `Move to Day ${d}`)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (crossSelected.length === 0) {
                  toast.show(tr('이동할 장소를 먼저 체크해 주세요.', 'Select the places to move first.'), 'error');
                  return;
                }
                void onMoveItems(crossSelected, targetDay).then(() => {
                  toast.show(tr(`${crossSelected.length}개 장소를 Day ${targetDay}로 옮겼어요.`, `Moved ${crossSelected.length} places to Day ${targetDay}.`), 'success');
                  setCrossSelected([]);
                  onClose();
                });
              }}
              className="shrink-0 rounded-xl bg-brand px-3 py-2 text-[11px] font-bold text-white disabled:opacity-40"
            >
              {tr(`이동 (${crossSelected.length})`, `Move (${crossSelected.length})`)}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                if (crossSelected.length === 0) {
                  toast.show(tr('삭제할 장소를 먼저 체크해 주세요.', 'Select the places to delete first.'), 'error');
                  return;
                }
                void onDeleteItems(crossSelected).then(() => {
                  toast.show(tr(`${crossSelected.length}개 장소를 삭제했어요.`, `Deleted ${crossSelected.length} places.`));
                  setCrossSelected([]);
                  onClose();
                });
              }}
              className="shrink-0 rounded-xl bg-[#FFECEE] px-2.5 py-2 text-[11px] font-bold text-[#D14343] disabled:opacity-40"
            >
              {tr('삭제', 'Delete')}
            </button>
          </div>
        </section>

        <p className="flex items-center justify-center gap-1 text-[10.5px] text-ink-faint">
          <ArrowUpDown size={11} /> {tr('순서를 바꾸면 위 이동 동선 지도와 총 이동거리도 바로 갱신돼요.', 'Reordering updates the route map and total distance right away.')}
        </p>
      </div>
    </Sheet>
  );
}
