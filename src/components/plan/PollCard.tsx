import { useEffect, useMemo, useState } from 'react';
import { Check, ListChecks, Lock, Plus, RotateCcw, Trash2, Unlock, Vote } from 'lucide-react';
import type { Plan, PlanPoll } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { uid, copyText } from '../../lib/format';
import { useTranslate } from '../../lib/i18n';
import { hasVoted, myBallot, pollTotal, pollWinner, pollWinners, unattributedVotes, voterSummary, type Voter } from '../../lib/polls';

/**
 * 일정 안의 투표 목록.
 * - 단일/복수 선택, 마감·재오픈, 참여자별 투표 완료/미투표 확인
 * - 1인 1표: 다시 투표하면 이전 표가 빠지고 새 표로 교체된다(표 수 부풀리기 불가).
 */
export function PollCards({
  plan,
  day,
  participants,
  me,
  voterOptions,
  onSwitchVoter,
  days,
  onVote,
  onToggleClosed,
  onConfirmWinner,
  onCreate,
}: {
  plan: Plan;
  day: number;
  participants: string[];
  me: Voter;
  voterOptions?: string[];
  onSwitchVoter?: (name: string) => void;
  days?: number;
  onVote: (pollId: string, optionIds: string[]) => void;
  onToggleClosed: (pollId: string, closed: boolean) => void;
  onConfirmWinner: (pollId: string, pick: { optionId: string; day: number; time: string }) => void;
  onCreate: () => void;
}) {
  const polls = plan.polls ?? [];
  const toast = useToast();
  const tr = useTranslate();
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const [showVoters, setShowVoters] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState<{ pollId: string; optionId: string } | null>(null);
  const [confirmDay, setConfirmDay] = useState(day);
  const [confirmTime, setConfirmTime] = useState('18:30');
  const confirmPoll = polls.find((poll) => poll.id === confirming?.pollId) ?? null;

  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, string[]> = {};
      polls.forEach((poll) => {
        next[poll.id] = prev[poll.id] ?? [];
      });
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polls.map((p) => p.id).join(',')]);

  return (
    <div className="space-y-2">
      {polls.map((poll) => {
        const total = pollTotal(poll);
        const winner = pollWinner(poll);
        const tied = pollWinners(poll);
        const mine = myBallot(poll, me);
        const voted = hasVoted(poll, me);
        const summary = voterSummary(poll, participants);
        const legacyVotes = unattributedVotes(poll);
        const draft = drafts[poll.id] ?? [];
        const isEditing = editing[poll.id] ?? false;
        const canVote = !poll.closed && (poll.multi || draft.length <= 1);
        const pickedNames = poll.options
          .filter((option) => (mine?.option_ids ?? []).includes(option.id))
          .map((option) => option.name);

        const togglePick = (optionId: string) => {
          if (poll.closed || (voted && !isEditing)) return;
          setDrafts((prev) => {
            const current = prev[poll.id] ?? [];
            if (poll.multi) {
              return {
                ...prev,
                [poll.id]: current.includes(optionId)
                  ? current.filter((id) => id !== optionId)
                  : [...current, optionId],
              };
            }
            return { ...prev, [poll.id]: [optionId] };
          });
        };

        const submit = () => {
          if (draft.length === 0) return;
          onVote(poll.id, draft);
          setEditing((prev) => ({ ...prev, [poll.id]: false }));
          setDrafts((prev) => ({ ...prev, [poll.id]: [] }));
        };

        return (
          <section
            key={poll.id}
            className={`card border p-3.5 ${poll.closed ? 'border-[#E5E8EB] bg-[#FAFBFC]' : 'border-brand-100'}`}
            aria-label={`투표: ${poll.question}`}
            data-testid="poll-card"
            data-poll-id={poll.id}
            data-poll-multi={poll.multi ? 'true' : 'false'}
            data-poll-closed={poll.closed ? 'true' : 'false'}
          >
            <div className="flex items-start gap-1.5">
              <Vote size={14} className="mt-0.5 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <h3 className="text-[13px] font-extrabold leading-snug text-ink">{poll.question}</h3>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <span
                    className={`chip border text-[10px] ${
                      poll.multi
                        ? 'border-[#D8DBFF] bg-[#EEF0FF] text-[#4B45C6]'
                        : 'border-brand-200 bg-brand-50 text-brand'
                    }`}
                    data-testid="poll-mode-badge"
                  >
                    {poll.multi ? '복수 선택' : '단일 선택'}
                  </span>
                  {poll.closed && (
                    <span className="chip border border-[#E5E8EB] bg-[#F2F4F6] text-[10px] text-ink-mute">
                      <Lock size={9} /> 마감
                    </span>
                  )}
                  <span className="text-[10px] text-ink-faint">총 {total}표 · 1인 1표</span>
                  {tied.length > 1 && (
                    <span className="chip border border-amber-200 bg-amber-50 text-[10px] font-bold text-amber-700">
                      공동 1위 {tied.length}곳
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-2.5 space-y-1.5">
              {poll.options.map((option) => {
                const pct = total > 0 ? Math.round(((option.votes || 0) / total) * 100) : 0;
                const top = winner?.id === option.id && option.votes > 0;
                const chosen = draft.includes(option.id);
                const myPick = (mine?.option_ids ?? []).includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => togglePick(option.id)}
                    disabled={poll.closed || (voted && !isEditing)}
                    aria-label={`${option.name} 선택`}
                    aria-pressed={chosen || myPick}
                    className={`relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left transition ${
                      chosen || myPick
                        ? 'border-brand bg-brand-50/60'
                        : top
                          ? 'border-brand/40 bg-brand-50/30'
                          : 'border-[#E5E8EB] bg-[#FAFBFC]'
                    } ${poll.closed || (voted && !isEditing) ? '' : 'active:scale-[0.99]'}`}
                  >
                    <span
                      className={`absolute inset-y-0 left-0 ${chosen || myPick ? 'bg-brand-100/80' : 'bg-[#E9EDF2]'}`}
                      style={{ width: `${pct}%` }}
                      aria-hidden="true"
                    />
                    <span className="relative flex items-center justify-between gap-2 text-[12px]">
                      <span className="flex min-w-0 items-center gap-1">
                        {(chosen || myPick) && <Check size={12} className="shrink-0 text-brand" />}
                        <span className="truncate font-bold text-ink">
                          {top ? '🏆 ' : ''}
                          {option.name}
                        </span>
                        {myPick && <span className="shrink-0 rounded bg-brand px-1 text-[8.5px] font-bold text-white">내 선택</span>}
                      </span>
                      <span className={`shrink-0 font-bold ${top ? 'text-brand' : 'text-ink-mute'}`}>
                        {option.votes || 0}표 ({pct}%)
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {poll.closed ? (
                <span className="flex items-center gap-1 rounded-lg bg-[#F2F4F6] px-2 py-1 text-[10.5px] font-semibold text-ink-mute">
                  <Lock size={10} /> 마감됨 · 결과만 볼 수 있어요
                </span>
              ) : voted && !isEditing ? (
                <>
                  <span
                    className="flex items-center gap-1 rounded-lg bg-[#E8F7EF] px-2 py-1 text-[10.5px] font-bold text-[#0F8A4B]"
                    data-testid="poll-voted-state"
                  >
                    <Check size={11} /> 투표 완료 · {pickedNames.join(', ') || '선택'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing((prev) => ({ ...prev, [poll.id]: true }));
                      setDrafts((prev) => ({ ...prev, [poll.id]: mine?.option_ids ?? [] }));
                    }}
                    className="flex items-center gap-1 rounded-lg bg-[#F2F4F6] px-2 py-1 text-[10.5px] font-semibold text-ink-soft"
                    data-testid="poll-revote"
                  >
                    <RotateCcw size={10} /> 다시 투표하기
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={submit}
                    disabled={!canVote || draft.length === 0}
                    className="flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                    data-testid="poll-vote-submit"
                  >
                    <Vote size={11} /> {draft.length > 0 ? `${draft.length}개 선택 · 투표하기` : '선택지를 골라 주세요'}
                  </button>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing((prev) => ({ ...prev, [poll.id]: false }));
                        setDrafts((prev) => ({ ...prev, [poll.id]: [] }));
                      }}
                      className="rounded-lg bg-[#F2F4F6] px-2 py-1.5 text-[10.5px] font-semibold text-ink-soft"
                    >
                      취소
                    </button>
                  )}
                  <span className="text-[9.5px] text-ink-faint">
                    {poll.multi ? '여러 개 선택 가능 · 다시 투표하면 이전 표는 빠져요' : '하나만 선택 · 다시 투표하면 이전 표는 빠져요'}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={() => onToggleClosed(poll.id, !poll.closed)}
                className="ml-auto flex shrink-0 items-center gap-1 rounded-lg border border-[#E5E8EB] bg-white px-2 py-1 text-[10px] font-semibold text-ink-soft"
                data-testid="poll-toggle-closed"
              >
                {poll.closed ? (
                  <>
                    <Unlock size={10} /> 재오픈
                  </>
                ) : (
                  <>
                    <Lock size={10} /> 마감
                  </>
                )}
              </button>
            </div>

            <div className="mt-2 space-y-1 rounded-xl bg-[#F7F8FA] p-2" data-testid="poll-voter-summary">
              <div className="flex items-center justify-between gap-1">
                <p className="text-[10px] font-bold text-[#0F8A4B]">
                  {tr('투표', 'Voted')} {summary.voters.length}/{participants.length}
                </p>
                {summary.nonVoters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const text = `[${plan.title}] '${poll.question}' 투표 부탁드려요!\n아직 ${summary.nonVoters.length}명: ${summary.nonVoters.join(', ')}\n모아플랜 일정에서 바로 투표할 수 있어요.`;
                      void copyText(text).then((ok) =>
                        toast.show(
                          ok ? tr('미투표자에게 보낼 멘트를 복사했어요.', 'A nudge message was copied.') : tr('복사에 실패했어요.', 'Copy failed.'),
                          ok ? 'success' : 'error',
                        ),
                      );
                    }}
                    className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-ink-soft shadow-sm"
                    data-testid="poll-copy-nudge"
                  >
                    {tr('미투표 알림 복사', 'Copy nudge')}
                  </button>
                )}
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#E9EDF2]">
                <span
                  className="block h-full rounded-full bg-[#0F8A4B]"
                  style={{ width: `${participants.length > 0 ? Math.round((summary.voters.length / participants.length) * 100) : 0}%` }}
                />
              </div>
              <p className="text-[10px] font-bold text-[#0F8A4B]">
                ✅ {tr('투표 완료', 'Voted')} {summary.voters.length}{tr('명', '')}
                {summary.voters.length > 0 && (
                  <span className="ml-1 font-semibold text-ink-soft">
                    {(showVoters[poll.id] ? summary.voters : summary.voters.slice(0, 6)).join(', ')}
                    {!showVoters[poll.id] && summary.voters.length > 6 ? ` 외 ${summary.voters.length - 6}명` : ''}
                  </span>
                )}
              </p>
              <p className="text-[10px] font-bold text-[#9A6A00]">
                ⏳ {tr('미투표', 'Waiting')} {summary.nonVoters.length}{tr('명', '')}
                {summary.nonVoters.length > 0 ? (
                  <span className="ml-1 font-semibold text-ink-mute">
                    {(showVoters[poll.id] ? summary.nonVoters : summary.nonVoters.slice(0, 6)).join(', ')}
                    {!showVoters[poll.id] && summary.nonVoters.length > 6 ? ` 외 ${summary.nonVoters.length - 6}명` : ''}
                  </span>
                ) : (
                  <span className="ml-1 font-semibold text-[#0F8A4B]">{tr('모두 투표했어요 🎉', 'Everyone voted 🎉')}</span>
                )}
              </p>
              {(summary.voters.length > 6 || summary.nonVoters.length > 6) && (
                <button
                  type="button"
                  onClick={() => setShowVoters((prev) => ({ ...prev, [poll.id]: !prev[poll.id] }))}
                  className="text-[9.5px] font-bold text-brand"
                  data-testid="poll-voters-toggle"
                >
                  {showVoters[poll.id] ? tr('명단 접기', 'Hide names') : tr('명단 전체 보기', 'Show all names')}
                </button>
              )}
              {legacyVotes > 0 && (
                <p className="text-[9.5px] leading-relaxed text-ink-faint">
                  이전 버전에서 집계된 표 {legacyVotes}표 · 투표자 명단은 기록되지 않았어요
                </p>
              )}
            </div>

            {voterOptions && onSwitchVoter && voterOptions.length > 1 && (
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-dashed border-[#DDE3EA] px-2 py-1.5">
                <span className="text-[9.5px] font-semibold leading-tight text-ink-faint">
                  데모: 다른 참여자로 바꿔 1인 1표를 확인
                </span>
                <select
                  className="shrink-0 rounded-md border border-[#E5E8EB] bg-white px-1.5 py-1 text-[10px] font-semibold text-ink-soft"
                  value={me.name}
                  onChange={(e) => onSwitchVoter(e.target.value)}
                  aria-label="투표자 선택"
                  data-testid="poll-voter-select"
                >
                  {voterOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!poll.closed && winner && winner.votes > 0 && (
              <button
                type="button"
                onClick={() => {
                  setConfirming({ pollId: poll.id, optionId: tied[0]?.id ?? winner.id });
                  setConfirmDay(day);
                  setConfirmTime('18:30');
                }}
                className="mt-2 w-full rounded-xl bg-ink py-2 text-[11.5px] font-bold text-white active:bg-[#2A323C]"
                data-testid="poll-confirm-open"
              >
                {tied.length > 1
                  ? `공동 1위 ${tied.length}곳 중 하나를 골라 일정에 확정하기`
                  : `1위 ‘${winner.name}’(을)를 일정에 확정하기`}
              </button>
            )}
          </section>
        );
      })}

      <Sheet
        open={confirmPoll !== null}
        onClose={() => setConfirming(null)}
        title="투표 1위 일정 확정"
        subtitle="확정할 장소와 Day·시간을 고르면 타임라인에 바로 들어가요."
        footer={
          <button
            type="button"
            className="btn-primary"
            disabled={!confirming}
            onClick={() => {
              if (!confirming || !confirmPoll) return;
              onConfirmWinner(confirmPoll.id, { optionId: confirming.optionId, day: confirmDay, time: confirmTime });
              setConfirming(null);
            }}
            data-testid="poll-confirm-save"
          >
            <Check size={16} /> 이 장소로 확정하기
          </button>
        }
      >
        {confirmPoll && (
          <div className="space-y-3 pb-2">
            <div className="rounded-xl bg-[#F7F8FA] p-3">
              <p className="text-[10.5px] font-semibold text-ink-mute">확정할 장소</p>
              <p className="mt-0.5 text-[13.5px] font-extrabold text-ink">
                {confirmPoll.options.find((option) => option.id === confirming?.optionId)?.name ?? '-'}
                <span className="ml-1.5 text-[11px] font-bold text-brand">
                  {confirmPoll.options.find((option) => option.id === confirming?.optionId)?.votes ?? 0}표
                </span>
              </p>
            </div>
            {pollWinners(confirmPoll).length > 1 && (
              <div>
                <span className="label">동점 후보 중 확정할 곳</span>
                <div className="space-y-1.5">
                  {pollWinners(confirmPoll).map((option) => {
                    const active = confirming?.optionId === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => setConfirming((prev) => (prev ? { ...prev, optionId: option.id } : prev))}
                        aria-pressed={active}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left ${
                          active ? 'border-brand bg-brand-50/70' : 'border-[#E5E8EB] bg-white'
                        }`}
                      >
                        <span className="text-[12.5px] font-bold text-ink">{option.name}</span>
                        <span className="text-[11px] font-semibold text-ink-mute">{option.votes}표</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <span className="label">어느 날에 넣을까요?</span>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
                {Array.from({ length: Math.max(1, days ?? 1) }, (_, idx) => idx + 1).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setConfirmDay(d)}
                    className={`shrink-0 rounded-lg px-3 py-2 text-[11.5px] font-bold ${
                      confirmDay === d ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                    }`}
                  >
                    Day {d}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="label" htmlFor="poll-confirm-time">
                시간
              </label>
              <input
                id="poll-confirm-time"
                type="time"
                className="input px-3"
                value={confirmTime}
                onChange={(e) => setConfirmTime(e.target.value)}
              />
            </div>
          </div>
        )}
      </Sheet>

      <button
        type="button"
        onClick={onCreate}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-brand/40 bg-brand-50/40 py-3 text-[12px] font-bold text-brand"
        data-testid="poll-create"
      >
        <Plus size={14} /> 새 투표 만들기
      </button>
    </div>
  );
}

/** 새 투표 만들기: 질문 + 선택지 자유 입력, 단일/복수 선택 */
export function PollSheet({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: (poll: PlanPoll) => Promise<void> | void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [question, setQuestion] = useState('');
  const [multi, setMulti] = useState(false);
  const [options, setOptions] = useState<string[]>(['', '']);

  const reset = () => {
    setQuestion('');
    setMulti(false);
    setOptions(['', '']);
  };

  useEffect(() => {
    if (open) reset();
  }, [open]);

  const filled = useMemo(() => options.map((o) => o.trim()).filter(Boolean), [options]);

  const submit = async () => {
    if (!question.trim()) {
      toast.show(tr('투표 질문을 입력해 주세요.', 'Enter a poll question.'), 'error');
      return;
    }
    if (filled.length < 2) {
      toast.show(tr('선택지를 2개 이상 입력해 주세요.', 'Enter at least two options.'), 'error');
      return;
    }
    const id = uid('poll');
    await onSaved({
      id,
      question: question.trim(),
      multi,
      closed: false,
      ballots: [],
      created_at: new Date().toISOString(),
      options: filled.map((name, idx) => ({
        id: `${id}_o${idx + 1}`,
        name,
        category: 'etc',
        votes: 0,
        cost: 0,
      })),
    });
    toast.show(`'${question.trim()}' 투표를 만들었어요.`, 'success');
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="새 투표 만들기"
      subtitle="질문과 선택지를 자유롭게 정하고, 단일/복수 선택을 고르세요."
      footer={
        <button type="button" className="btn-primary" onClick={submit} data-testid="poll-save">
          <ListChecks size={16} /> 투표 만들기
        </button>
      }
    >
      <div className="space-y-3.5 pb-2">
        <div>
          <label className="label" htmlFor="poll-question">
            질문
          </label>
          <input
            id="poll-question"
            className="input"
            placeholder="예) Day 2 점심 어디서 먹을까요?"
            value={question}
            maxLength={60}
            onChange={(e) => setQuestion(e.target.value)}
            data-testid="poll-question"
          />
        </div>

        <div>
          <span className="label">선택 방식</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMulti(false)}
              aria-pressed={!multi}
              className={`rounded-xl px-3 py-2.5 text-[12.5px] font-bold ${!multi ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'}`}
              data-testid="poll-mode-single"
            >
              하나만 선택 (단일)
            </button>
            <button
              type="button"
              onClick={() => setMulti(true)}
              aria-pressed={multi}
              className={`rounded-xl px-3 py-2.5 text-[12.5px] font-bold ${multi ? 'bg-[#4B45C6] text-white' : 'bg-[#F2F4F6] text-ink-soft'}`}
              data-testid="poll-mode-multi"
            >
              여러 개 선택 (복수)
            </button>
          </div>
        </div>

        <div>
          <span className="label">선택지</span>
          <div className="space-y-2">
            {options.map((option, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  className="input"
                  placeholder={`선택지 ${idx + 1}`}
                  value={option}
                  maxLength={40}
                  onChange={(e) =>
                    setOptions((prev) => prev.map((row, i) => (i === idx ? e.target.value : row)))
                  }
                  aria-label={`선택지 ${idx + 1}`}
                />
                <button
                  type="button"
                  onClick={() => setOptions((prev) => (prev.length > 2 ? prev.filter((_, i) => i !== idx) : prev))}
                  disabled={options.length <= 2}
                  className="shrink-0 rounded-lg bg-[#F2F4F6] p-2.5 text-ink-mute disabled:opacity-30"
                  aria-label={`선택지 ${idx + 1} 삭제`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setOptions((prev) => [...prev, ''])}
            className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-[#D5DCE4] py-2 text-[11.5px] font-bold text-ink-soft"
          >
            <Plus size={13} /> 선택지 추가
          </button>
        </div>

        <p className="rounded-xl bg-[#EEF5FF] p-2.5 text-[11px] leading-relaxed text-brand-700">
          참여자(멤버·공유 지인)는 1인 1표씩만 집계돼요. 다시 투표하면 이전 표가 빠지고 새 선택으로 바뀌어요.
        </p>
      </div>
    </Sheet>
  );
}
