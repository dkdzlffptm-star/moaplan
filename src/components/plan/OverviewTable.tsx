import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { CATEGORY_META, type Plan, type PlanItem } from '../../types';
import { hasTime } from '../../lib/itemOrder';
import { won, wonCompact } from '../../lib/format';
import { formatShort, addDays } from '../../lib/date';
import { useLang, useTranslate } from '../../lib/i18n';

/**
 * '전체' 보기 — 모든 Day의 일정을 한 표로 모아 본다(트랩플랜 '전체' 탭 벤치마킹).
 *
 * 가독성 원칙(제미나이 분석): 사진·설명은 넣지 않고 `시간 | 장소 | 비용` 3열만.
 * 행을 누르면 그 Day의 타임라인으로 이동해 바로 수정·실행할 수 있다.
 * 단순 메모(지도 없는 메모)는 📝 표시로만 남겨 표 밀도를 유지한다.
 */
export function OverviewTable({
  plan,
  items,
  days,
  onPick,
}: {
  plan: Plan;
  items: PlanItem[];
  days: number;
  onPick: (day: number) => void;
}) {
  const tr2 = useTranslate();
  useLang();

  const byDay = useMemo(() => {
    const map = new Map<number, PlanItem[]>();
    for (let d = 1; d <= days; d += 1) map.set(d, []);
    items.forEach((item) => {
      const list = map.get(item.day_index);
      if (list) list.push(item);
      else map.set(item.day_index, [item]);
    });
    map.forEach((list) =>
      list.sort((a, b) => {
        const at = hasTime(a) ? a.time : '99:99';
        const bt = hasTime(b) ? b.time : '99:99';
        if (at !== bt) return at < bt ? -1 : 1;
        return a.sort_order - b.sort_order;
      }),
    );
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [items, days]);

  const placeCount = items.filter((i) => !(i.memo_pin && (i.lat == null || i.lng == null))).length;
  const total = items.reduce((sum, i) => sum + (Number(i.cost) || 0), 0);

  return (
    <div className="space-y-3 pb-4" data-testid="overview-table">
      <div className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2.5 text-[11.5px] text-ink-mute">
        <span>
          <strong className="font-bold text-ink">
            {tr2('{d}일', '{d} days', { d: days })} · {tr2('{n}곳', '{n} places', { n: placeCount })}
          </strong>
          {total > 0 ? ` · ${tr2('합계', 'total')} ${wonCompact(total)}` : ''}
        </span>
        <span className="text-[10.5px] text-ink-faint">{tr2('누르면 그 날로 이동', 'Tap to open that day')}</span>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-card">
        {byDay.map(([day, list]) => {
          const dayCost = list.reduce((sum, i) => sum + (Number(i.cost) || 0), 0);
          return (
            <section key={day} data-testid={`overview-day-${day}`}>
              <button
                type="button"
                onClick={() => onPick(day)}
                className="flex w-full items-center gap-2 border-b border-[#F1F4F8] bg-[#F8FAFC] px-3 py-1.5 text-left active:bg-[#F1F5FA]"
              >
                <span className="text-[11.5px] font-extrabold text-ink">Day {day}</span>
                <span className="text-[10.5px] text-ink-mute">
                  {formatShort(addDays(plan.start_date, day - 1))}
                </span>
                <span className="ml-auto text-[10px] font-semibold text-ink-faint">
                  {list.length > 0 ? `${list.length}${tr2('개', '')}` : tr2('비어 있음', 'Empty')}
                  {dayCost > 0 ? ` · ${wonCompact(dayCost)}` : ''}
                </span>
                <ChevronRight size={12} className="shrink-0 text-ink-faint" />
              </button>
              {list.map((item) => {
                const simpleMemo = Boolean(item.memo_pin && (item.lat == null || item.lng == null));
                const meta = CATEGORY_META[item.category];
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid="overview-row"
                    onClick={() => onPick(day)}
                    className="grid w-full grid-cols-[42px_1fr_auto] items-center gap-2 border-b border-[#F6F8FA] px-3 py-1.5 text-left last:border-b-0 active:bg-[#F7F9FC]"
                    aria-label={`Day ${day} ${item.title}`}
                  >
                    <span
                      className={`tabular-nums ${hasTime(item) ? 'text-[11.5px] font-bold text-ink' : 'text-[10px] font-bold text-ink-faint'}`}
                    >
                      {hasTime(item) ? item.time : tr2('미정', 'TBD')}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block truncate text-[12.5px] font-semibold ${
                          simpleMemo ? 'text-[#7A5A12]' : 'text-ink'
                        }`}
                      >
                        {simpleMemo ? '📝 ' : ''}
                        {item.title}
                        {item.memo_pin && !simpleMemo ? ' 📝' : ''}
                      </span>
                      {item.address ? (
                        <span className="block truncate text-[10px] text-ink-faint">{item.address}</span>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-1 text-[10.5px] font-semibold text-ink-soft">
                      {!simpleMemo && <span aria-hidden="true">{meta.emoji}</span>}
                      {item.cost > 0 ? won(item.cost) : ''}
                    </span>
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>

      <p className="px-1 text-[10.5px] leading-relaxed text-ink-faint">
        {tr2('시간·장소·비용만 모은 요약이에요. 행을 누르면 그 날 타임라인으로 이동해 수정할 수 있어요.', 'A compact time · place · cost overview. Tap a row to open that day.')}
      </p>
    </div>
  );
}
