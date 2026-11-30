import { Check, ChevronRight, Megaphone, Plus } from 'lucide-react';
import type { NoticeCheck, PlanNotice } from '../../types';
import { noticeProgress } from '../../lib/group';
import { useTranslate } from '../../lib/i18n';

/**
 * 타임라인 맨 위의 단체 공지 한 줄.
 * 최신 공지와 인원 체크 현황(확인 12/16)만 보여 주고, 자세한 명단은 '명단 · 공지' 시트에서 다룬다.
 * 공지가 없으면 인솔자·가이드에게만 '공지 올리기' 칩을 보여 준다(1~6명 화면은 그대로).
 */
export function NoticeStrip({
  notices,
  checks,
  people,
  myUserId,
  isStaff,
  isGroup,
  onOpenBoard,
  onToggleCheck,
}: {
  notices: PlanNotice[];
  checks: NoticeCheck[];
  people: { userId?: string | null; name: string }[];
  myUserId: string | null;
  isStaff: boolean;
  isGroup: boolean;
  onOpenBoard: () => void;
  onToggleCheck: (noticeId: string, userId: string | null, checked: boolean) => void;
}) {
  const tr = useTranslate();
  const latest = notices[0];

  if (!latest) {
    if (!isStaff || !isGroup) return null;
    return (
      <button
        type="button"
        onClick={onOpenBoard}
        className="flex w-full items-center gap-1.5 rounded-xl border border-dashed border-[#D5DCE4] bg-white/70 px-3 py-2 text-[11px] font-bold text-ink-soft"
        data-testid="notice-add-chip"
      >
        <Megaphone size={12} className="text-rose-500" />
        {tr('단체 공지 · 인원 체크 올리기', 'Post a group notice or head-count')}
        <Plus size={11} className="ml-auto text-ink-faint" />
      </button>
    );
  }

  const progress = noticeProgress(latest, checks, people);
  const mineChecked = Boolean(
    myUserId && checks.some((check) => check.notice_id === latest.id && check.user_id === myUserId),
  );
  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div
      className="rounded-2xl border border-amber-200 bg-[#FFFBF2] p-2.5 shadow-card"
      data-testid="notice-strip"
      aria-label={tr('단체 공지', 'Group notice')}
    >
      <div className="flex items-start gap-1.5">
        <span className="mt-0.5 shrink-0 rounded-md bg-amber-100 p-1 text-amber-700">
          <Megaphone size={12} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[10px] font-extrabold text-amber-700">
            {latest.kind === 'check' ? tr('인원 체크', 'Head-count') : tr('단체 공지', 'Group notice')}
            <span className="font-semibold text-ink-faint">
              {new Date(latest.created_at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="ml-auto shrink-0 font-extrabold text-ink-soft">
              {progress.done}/{progress.total}
            </span>
          </p>
          <p className="mt-0.5 break-keep text-[12.5px] font-bold leading-snug text-ink">{latest.text}</p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1E6D0]">
            <span
              className="block h-full rounded-full bg-amber-500 transition-[width]"
              style={{ width: `${Math.max(3, pct)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleCheck(latest.id, null, !mineChecked)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold ${
                mineChecked ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-amber-500 text-white'
              }`}
              data-testid="notice-ack"
              aria-pressed={mineChecked}
            >
              <Check size={11} /> {mineChecked ? tr('확인함', "I'm in") : tr('확인', "I'm in")}
            </button>
            {progress.missingNames.length > 0 && (
              <span className="min-w-0 truncate text-[10px] font-semibold text-[#9A6A00]" data-testid="notice-missing">
                {tr('미확인', 'Waiting')} {progress.missingNames.length}: {progress.missingNames.slice(0, 4).join(', ')}
                {progress.missingNames.length > 4 ? '…' : ''}
              </span>
            )}
            {progress.missingNames.length === 0 && progress.total > 0 && (
              <span className="text-[10px] font-bold text-[#0F8A4B]">{tr('전원 확인 🎉', 'All confirmed 🎉')}</span>
            )}
            <button
              type="button"
              onClick={onOpenBoard}
              className="ml-auto flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-amber-700"
              data-testid="notice-open-board"
            >
              {notices.length > 1 ? tr(`공지 ${notices.length}`, `${notices.length} notices`) : tr('자세히', 'Details')}
              <ChevronRight size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
