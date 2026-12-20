import { useEffect, useState } from 'react';
import { Compass, Loader2, MapPin } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { dayCount } from '../../lib/date';
import { useTranslate } from '../../lib/i18n';
import type { Plan, PublicTemplate } from '../../types';

/**
 * 빈 일정에 인기 공개 코스를 그대로 담는다.
 * - 퍼가기(새 일정 만들기)와 다르게 **지금 일정에 장소만** 넣는다. 빈 일정이 남지 않는다.
 * - 일정 일수보다 긴 코스는 마지막 Day로 모아 담고, 그 사실을 알려 준다.
 * - 담은 뒤 8초 동안 '되돌리기'로 통째로 지울 수 있다.
 */
export function CourseFillSheet({
  open,
  onClose,
  plan,
  days,
  onFilled,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  days: number;
  onFilled: () => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [templates, setTemplates] = useState<PublicTemplate[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [filling, setFilling] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    db.listTemplates()
      .then((rows) => {
        if (!alive) return;
        const sorted = [...rows].sort((a, b) => (b.clones || 0) - (a.clones || 0));
        setTemplates(sorted.slice(0, 6));
      })
      .catch(() => {
        if (alive) setTemplates([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  const fill = async (tpl: PublicTemplate) => {
    setFilling(tpl.id);
    const createdIds: string[] = [];
    try {
      const clamped = tpl.items.some((item) => item.day_index > days);
      for (const item of tpl.items) {
        const created = await db.addItem(plan.id, {
          day_index: Math.min(Math.max(1, item.day_index), days),
          time: item.time,
          title: item.title,
          category: item.category,
          address: item.address,
          memo: item.memo,
          cost: item.cost,
          is_custom_place: item.is_custom_place,
          ...(typeof item.lat === 'number' && typeof item.lng === 'number' ? { lat: item.lat, lng: item.lng } : {}),
        });
        createdIds.push(created.id);
      }
      onFilled();
      onClose();
      toast.show(
        clamped
          ? tr(
              `${createdIds.length}곳을 담았어요 · 일정이 ${days}일이라 마지막 날로 모았어요.`,
              `Added ${createdIds.length} places · extra days were merged into day ${days}.`,
            )
          : tr(`${createdIds.length}곳을 이 일정에 담았어요.`, `Added ${createdIds.length} places to this plan.`),
        'success',
        {
          duration: 8000,
          action: {
            label: tr('되돌리기', 'Undo'),
            onClick: () => {
              void Promise.all(createdIds.map((id) => db.deleteItem(id).catch(() => undefined))).then(() => onFilled());
            },
          },
        },
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('코스를 담지 못했어요.', "Couldn't add the course."), 'error');
    } finally {
      setFilling(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('공개 코스에서 골라 담기', 'Add a public course')}
      subtitle={tr(
        `“${plan.title}”에 장소만 담아요 · 새 일정이 생기지 않아요.`,
        `Places go into “${plan.title}” · no new plan is created.`,
      )}
    >
      <div className="space-y-2 pb-2" data-testid="course-fill-list">
        {loading && (
          <div className="flex items-center justify-center gap-2 py-10 text-[12.5px] font-semibold text-ink-mute">
            <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> {tr('코스를 불러오는 중…', 'Loading courses…')}
          </div>
        )}
        {days === 1 && (
          <p className="rounded-xl bg-[#F4F9FF] px-3 py-2 text-[11px] font-semibold leading-relaxed text-[#1B6BE8]">
            {tr(
              '이 일정은 1일이에요. 여러 날 코스는 마지막 날로 모아 담아요.',
              'This plan is a single day, so multi-day courses are merged into that day.',
            )}
          </p>
        )}
        {!loading && templates !== null && templates.length === 0 && (
          <p className="rounded-xl bg-[#F7F8FA] px-4 py-8 text-center text-[12.5px] text-ink-mute">
            {tr('지금은 담을 수 있는 공개 코스가 없어요.', 'No public courses are available right now.')}
          </p>
        )}
        {(templates ?? []).map((tpl) => {
          const tplDays = dayCount(tpl.plan.start_date, tpl.plan.end_date);
          return (
            <div key={tpl.id} className="rounded-2xl border border-[#EEF1F5] bg-white p-3.5 shadow-card" data-testid="course-fill-item">
              <div className="flex items-start gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F4F0FF] text-[18px]">
                  {tpl.plan.kind === 'travel' ? '✈️' : '📅'}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-extrabold text-ink">{tpl.plan.title}</p>
                  <p className="mt-0.5 flex min-w-0 items-center gap-1 truncate text-[11px] text-ink-mute">
                    <MapPin size={10} className="shrink-0" />
                    <span className="truncate">
                      {tpl.plan.destination || tr('여러 곳', 'Several places')} · {tr(`${tplDays}일`, `${tplDays} days`)} ·{' '}
                      {tr(`장소 ${tpl.items.length}곳`, `${tpl.items.length} places`)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={filling !== null}
                onClick={() => void fill(tpl)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand py-2.5 text-[12.5px] font-bold text-white disabled:opacity-60"
                data-testid={`course-fill-apply-${tpl.id}`}
              >
                {filling === tpl.id ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none" /> : <Compass size={14} />}
                {filling === tpl.id
                  ? tr('담는 중…', 'Adding…')
                  : tr(`${tpl.items.length}곳 이 일정에 담기`, `Add ${tpl.items.length} places`)}
              </button>
            </div>
          );
        })}
        <p className="px-1 text-center text-[10.5px] leading-relaxed text-ink-faint">
          {tr(
            '담은 뒤에도 장소·시간은 언제든 고칠 수 있어요.',
            'You can edit any place or time afterwards.',
          )}
        </p>
      </div>
    </Sheet>
  );
}
