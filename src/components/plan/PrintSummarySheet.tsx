import { Copy, Printer } from 'lucide-react';
import type { Plan, PlanItem } from '../../types';
import { Sheet } from '../ui/Sheet';
import { copyText, won } from '../../lib/format';
import { dayCount, formatShort } from '../../lib/date';
import { weekdayKo } from '../../lib/geo';
import { timeText } from '../../lib/itemOrder';
import { useToast } from '../ui/Toast';
import { getLang, useTranslate } from '../../lib/i18n';

/** 한글 요일 → 영문 약어(인쇄물 Day 머리글) */
const EN_DAY: Record<string, string> = { 일: 'Sun', 월: 'Mon', 화: 'Tue', 수: 'Wed', 목: 'Thu', 금: 'Fri', 토: 'Sat' };

export function PrintSummarySheet({
  open,
  onClose,
  plan,
  items,
  totalSpent,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  items: PlanItem[];
  totalSpent: number;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const days = dayCount(plan.start_date, plan.end_date);

  const summaryText = () => {
    const lines = [tr(`[모아플랜] ${plan.title} (${plan.start_date})`, `[MoaPlan] ${plan.title} (${plan.start_date})`)];
    (plan.flights ?? []).forEach((fl) => lines.push(`[${fl.leg}] ${fl.code} ${fl.dep_airport} ${fl.dep_time} → ${fl.arr_airport} ${fl.arr_time}`));
    for (let d = 1; d <= days; d += 1) {
      lines.push(`\nDay ${d}:`);
      items
        .filter((it) => it.day_index === d)
        .sort((a, b) => a.sort_order - b.sort_order)
        .forEach((it, idx) => lines.push(` ${idx + 1}. ${it.time ? it.time : tr('시간 미정', 'Time TBD')} ${it.title}`));
    }
    if ((plan.pinned_info ?? []).length > 0) {
      lines.push(tr(`\n고정 정보: `, `\nPinned info: `) + plan.pinned_info.map((p) => `${p.label}(${p.value})`).join(' · '));
    }
    lines.push(tr(`\n예산 ${won(plan.budget_krw || 0)} · 누적 지출 ${won(totalSpent)}`, `\nBudget ${won(plan.budget_krw || 0)} · spent ${won(totalSpent)}`));
    return lines.join('\n');
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('한 장 요약 일정표', 'One-page summary')}
      subtitle={tr(
        '인쇄하거나 PDF로 저장해 가족·부모님께 공유하세요.',
        'Print it or save as a PDF to share with family.',
      )}
    >
      <div className="space-y-3 pb-2">
        <div className="print-area rounded-2xl border border-[#E5E8EB] bg-white p-4">
          <div className="mb-3 border-b border-[#F2F4F6] pb-3">
            <p className="text-[10.5px] font-bold text-brand">{tr('모아플랜 (MoaPlan) 요약 일정표', 'MoaPlan summary')}</p>
            <h3 className="text-[17px] font-extrabold text-ink">{plan.title}</h3>
            <p className="text-[11px] text-ink-mute">
              {plan.start_date} · {plan.destination || tr('장소 미정', 'Destination TBD')}
            </p>
          </div>

          {(plan.flights ?? []).length > 0 && (
            <div className="mb-3 space-y-1 rounded-xl bg-[#F7F8FA] p-2.5 text-[11px]">
              {plan.flights.map((fl) => (
                <p key={fl.id}>
                  <strong>
                    [{fl.leg}] {fl.code}
                  </strong>{' '}
                  {fl.dep_airport} {fl.dep_time} → {fl.arr_airport} {fl.arr_time}
                </p>
              ))}
            </div>
          )}

          {(plan.pinned_info ?? []).length > 0 && (
            <div className="mb-3 rounded-xl bg-amber-50/70 p-2.5 text-[11px]">
              <strong>{tr('고정 공용 정보', 'Shared info')}: </strong>
              {plan.pinned_info.map((p) => `${p.label}(${p.value})`).join(' · ')}
            </div>
          )}

          <div className="space-y-3">
            {Array.from({ length: days }, (_, i) => i + 1).map((d) => {
              const list = items.filter((it) => it.day_index === d).sort((a, b) => a.sort_order - b.sort_order);
              const wd = weekdayKo(plan.start_date, d);
              return (
                <div key={d}>
                  <p className="mb-1.5 rounded-lg bg-[#F2F4F6] px-2.5 py-1 text-[11px] font-bold text-ink">
                    Day {d} {wd ? `(${getLang() === 'en' ? EN_DAY[wd] ?? wd : wd})` : ''} · {formatShort(plan.start_date ? addDayLabel(plan.start_date, d - 1) : '')}
                  </p>
                  <div className="space-y-1 pl-1">
                    {list.length === 0 && <p className="text-[11px] text-ink-faint">{tr('일정 없음', 'No stops')}</p>}
                    {list.map((it, idx) => (
                      <p key={it.id} className="text-[11.5px] text-ink-soft">
                        <strong>
                          {idx + 1}. <span className={it.time ? '' : 'text-ink-faint'}>{timeText(it.time)}</span>
                        </strong>{' '}
                        {it.title}
                        {it.open_hours ? <span className="text-ink-faint"> ({it.open_hours})</span> : ''}
                      </p>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex justify-between border-t border-[#F2F4F6] pt-2.5 text-[11px] text-ink-soft">
            <span>예산 {won(plan.budget_krw || 0)}</span>
            <strong>누적 지출 {won(totalSpent)}</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(summaryText());
              toast.show(ok ? tr('전체 요약 텍스트를 복사했어요.', 'Summary text copied.') : tr('복사에 실패했어요.', 'Copy failed.'), ok ? 'success' : 'error');
            }}
            className="btn-ghost py-2.5 text-[12px]"
          >
            <Copy size={14} /> {tr('텍스트 요약 복사', 'Copy text summary')}
          </button>
          <button type="button" onClick={() => window.print()} className="flex items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[12px] font-bold text-white">
            <Printer size={14} /> {tr('인쇄 / PDF 저장', 'Print / save PDF')}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

function addDayLabel(start: string, offset: number): string {
  const d = new Date(`${start}T00:00:00`);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
}
