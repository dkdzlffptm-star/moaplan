import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, MessageCircle, Send, Trash2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { tr, useTranslate } from '../../lib/i18n';
import type { PlanItemComment } from '../../types';

export interface ItemCommentSheetProps {
  open: boolean;
  onClose: () => void;
  itemTitle: string;
  itemId: string;
  /** 내 코멘트에만 삭제 버튼을 붙이기 위한 사용자 id */
  currentUserId?: string;
  /** 코멘트 수가 바뀌면 카드 뱃지를 갱신한다 */
  onCountChange?: (itemId: string, count: number) => void;
}

function formatHHMM(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/**
 * 장소 카드의 💬 뱃지를 눌렀을 때 열리는 경량 한 줄 코멘트 시트.
 * (트랩플랜의 '일정마다 동행 피드백'을 카드 안 펼침 없이 흡수한다 — 카드 높이 유지)
 */
export function ItemCommentSheet({ open, onClose, itemTitle, itemId, currentUserId = '', onCountChange }: ItemCommentSheetProps) {
  useTranslate();
  const toast = useToast();
  const [comments, setComments] = useState<PlanItemComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // 부모가 인라인 콜백을 넘겨도 목록 조회가 다시 돌지 않도록 ref로 붙잡는다(무한 렌더 방지).
  const countRef = useRef(onCountChange);
  countRef.current = onCountChange;

  useEffect(() => {
    if (!open || !itemId) return;
    let cancelled = false;
    setLoading(true);
    setBody('');
    db.listItemComments(itemId)
      .then((list) => {
        if (cancelled) return;
        setComments(list);
        countRef.current?.(itemId, list.length);
      })
      .catch(() => {
        if (cancelled) return;
        toast.show(tr('코멘트를 불러오지 못했어요.', 'Failed to load comments.'), 'error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, itemId, toast]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const created = await db.addItemComment(itemId, trimmed);
      setComments((prev) => {
        const next = [...prev, created];
        countRef.current?.(itemId, next.length);
        return next;
      });
      setBody('');
    } catch {
      toast.show(tr('코멘트를 등록하지 못했어요.', 'Failed to post comment.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (commentId: string) => {
    if (deletingId) return;
    setDeletingId(commentId);
    try {
      await db.deleteItemComment(commentId);
      setComments((prev) => {
        const next = prev.filter((c) => c.id !== commentId);
        countRef.current?.(itemId, next.length);
        return next;
      });
    } catch {
      toast.show(tr('코멘트를 삭제하지 못했어요.', 'Failed to delete comment.'), 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('한 줄 코멘트', 'Quick comments')}
      subtitle={itemTitle}
      footer={
        <form onSubmit={submit} className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={140}
              disabled={submitting}
              data-testid="comment-input"
              placeholder={tr('한 줄 의견을 남겨보세요 (최대 140자)', 'Leave a quick note (max 140)')}
              className="w-full rounded-xl border border-[#E5E8EB] bg-[#F7F8FA] py-2.5 pl-3 pr-12 text-[13.5px] text-ink placeholder:text-ink-faint focus:border-brand focus:bg-white focus:outline-none disabled:opacity-60"
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[10.5px] tabular-nums text-ink-faint">
              {body.length}/140
            </span>
          </div>
          <button
            type="submit"
            disabled={submitting || body.trim().length === 0}
            aria-label={tr('코멘트 전송', 'Send comment')}
            data-testid="comment-send"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white disabled:bg-[#D5DCE4]"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      }
    >
      <div className="min-h-[180px] max-h-[50vh] overflow-y-auto py-1">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-ink-faint">
            <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" />
          </div>
        ) : comments.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 text-center text-ink-faint">
            <MessageCircle className="h-6 w-6 opacity-60" />
            <p className="text-[12px] leading-relaxed">
              {tr('아직 코멘트가 없어요. 동행에게 첫 한 줄을 남겨보세요.', 'No comments yet. Leave the first note for your group.')}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#F1F4F8]">
            {comments.map((comment) => {
              const mine = Boolean(currentUserId) && comment.user_id === currentUserId;
              const deleting = deletingId === comment.id;
              return (
                <li key={comment.id} className="flex items-start justify-between gap-2 py-2.5 text-[13px]" data-testid="comment-row">
                  <p className="min-w-0 flex-1 break-words leading-snug text-ink-soft">
                    <span className="font-bold text-ink">{comment.author_name}</span>
                    <span className="mx-1.5 text-ink-faint">·</span>
                    <span>{comment.body}</span>
                    <span className="mx-1.5 text-ink-faint">·</span>
                    <span className="text-[10.5px] tabular-nums text-ink-faint">{formatHHMM(comment.created_at)}</span>
                  </p>
                  {mine && (
                    <button
                      type="button"
                      onClick={() => void remove(comment.id)}
                      disabled={deleting}
                      aria-label={tr('코멘트 삭제', 'Delete comment')}
                      className="shrink-0 rounded-md p-1 text-ink-faint active:bg-[#F2F4F6] disabled:opacity-50"
                    >
                      {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
