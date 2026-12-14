import { useMemo, useState } from 'react';
import { Check, Copy, Megaphone, Pencil, Search, Star, Trash2, UserMinus, Users } from 'lucide-react';
import type { NoticeCheck, Plan, PlanNotice } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { countStatuses, noticeProgress, roleLabel, type NoticeProgress } from '../../lib/group';
import { copyText } from '../../lib/format';
import { useTranslate } from '../../lib/i18n';

export interface RosterPerson {
  key: string;
  userId: string | null;
  name: string;
  status: string;
  isMe: boolean;
  role: 'owner' | 'guide' | 'member';
  groupTag: string;
}

/**
 * 단체(7명+) 명단·공지 시트.
 * - 명단: 미도착/도착 필터, 이름 검색, 조·호차 태그, 가이드 지정, 내보내기, 명단 복사
 * - 공지: 인솔자·가이드가 공지/인원 체크를 올리고, 참가자는 1탭으로 확인한다.
 */
export function GroupBoardSheet({
  open,
  onClose,
  plan,
  people,
  myUserId,
  isStaff,
  isOwner,
  notices,
  checks,
  onCycleStatus,
  onSetTag,
  onSetRole,
  onKick,
  onPostNotice,
  onDeleteNotice,
  onToggleCheck,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  people: RosterPerson[];
  myUserId: string | null;
  isStaff: boolean;
  isOwner: boolean;
  notices: PlanNotice[];
  checks: NoticeCheck[];
  onCycleStatus: (person: RosterPerson) => void;
  onSetTag: (userId: string, tag: string) => void | Promise<void>;
  onSetRole: (userId: string, role: 'guide' | 'member') => void | Promise<void>;
  onKick: (userId: string, name: string) => void | Promise<void>;
  onPostNotice: (text: string, kind: 'notice' | 'check') => Promise<boolean>;
  onDeleteNotice: (noticeId: string) => void | Promise<void>;
  onToggleCheck: (noticeId: string, userId: string | null, checked: boolean) => void | Promise<void>;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [tab, setTab] = useState<'roster' | 'notice'>('roster');
  const [filter, setFilter] = useState<'all' | 'missing' | 'arrived'>('all');
  const [query, setQuery] = useState('');
  const [tagEdit, setTagEdit] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');
  const [kickConfirm, setKickConfirm] = useState<string | null>(null);
  const [noticeDraft, setNoticeDraft] = useState('');
  const [noticeKind, setNoticeKind] = useState<'notice' | 'check'>('notice');
  const [savingNotice, setSavingNotice] = useState(false);
  const [openChecks, setOpenChecks] = useState<string | null>(null);

  const counts = useMemo(() => countStatuses(people), [people]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((person) => {
      if (filter === 'missing' && person.status === '도착완료') return false;
      if (filter === 'arrived' && person.status !== '도착완료') return false;
      if (q && !`${person.name} ${person.groupTag}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [people, filter, query]);

  const copyRoster = async () => {
    const text = [
      `[${plan.title}] 참여자 ${counts.total}명 · 도착 ${counts.arrived} · 미도착 ${counts.missing}`,
      ...people.map(
        (person) =>
          `· ${person.groupTag ? `[${person.groupTag}] ` : ''}${person.name} — ${person.status}`,
      ),
    ].join('\n');
    const ok = await copyText(text);
    toast.show(
      ok ? tr('명단을 복사했어요. 카톡방에 붙여넣어 주세요.', 'Roster copied. Paste it in your group chat.') : tr('복사에 실패했어요.', 'Copy failed.'),
      ok ? 'success' : 'error',
    );
  };

  const nudgeMissing = async () => {
    const missing = people.filter((person) => person.status !== '도착완료').map((person) => person.name);
    if (missing.length === 0) {
      toast.show(tr('모두 도착했어요 🎉', 'Everyone has arrived 🎉'));
      return;
    }
    const text = `[${plan.title}] 아직 도착하지 않은 분: ${missing.join(', ')} (${missing.length}명)\n도착하면 모아플랜 약속 라이브에서 '도착완료'를 눌러 주세요!`;
    const ok = await copyText(text);
    toast.show(
      ok ? tr('미도착자에게 보낼 멘트를 복사했어요.', 'A message for those not yet arrived was copied.') : tr('복사에 실패했어요.', 'Copy failed.'),
      ok ? 'success' : 'error',
    );
  };

  const submitNotice = async () => {
    const text = noticeDraft.trim();
    if (!text) {
      toast.show(tr('공지 내용을 입력해 주세요.', 'Enter the notice text.'), 'error');
      return;
    }
    setSavingNotice(true);
    try {
      const ok = await onPostNotice(text, noticeKind);
      if (ok) {
        setNoticeDraft('');
        toast.show(tr('공지를 올렸어요. 참가자 화면에 바로 보여요.', 'Notice posted. Everyone sees it right away.'), 'success');
      }
    } finally {
      setSavingNotice(false);
    }
  };

  const progressOf = (notice: PlanNotice): NoticeProgress => noticeProgress(notice, checks, people);

  return (
    <Sheet open={open} onClose={onClose} title={tr('단체 명단 · 공지', 'Group roster & notices')}>
      <div className="mb-3 flex items-center gap-1.5" data-testid="group-board">
        <button
          type="button"
          onClick={() => setTab('roster')}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-[12.5px] font-extrabold ${
            tab === 'roster' ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'
          }`}
          data-testid="group-tab-roster"
        >
          <Users size={13} /> {tr('명단', 'Roster')} {counts.total}
        </button>
        <button
          type="button"
          onClick={() => setTab('notice')}
          className={`flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-[12.5px] font-extrabold ${
            tab === 'notice' ? 'bg-ink text-white' : 'bg-[#F2F4F6] text-ink-soft'
          }`}
          data-testid="group-tab-notice"
        >
          <Megaphone size={13} /> {tr('공지 · 체크', 'Notices')} {notices.length}
        </button>
      </div>

      {tab === 'roster' ? (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-xl bg-[#F7F8FA] py-1.5">
              <p className="text-[15px] font-extrabold text-ink">{counts.total}</p>
              <p className="text-[9.5px] font-bold text-ink-faint">{tr('전체', 'All')}</p>
            </div>
            <div className="rounded-xl bg-[#E8F7EF] py-1.5">
              <p className="text-[15px] font-extrabold text-[#0F8A4B]">{counts.arrived}</p>
              <p className="text-[9.5px] font-bold text-[#0F8A4B]">{tr('도착', 'Arrived')}</p>
            </div>
            <div className="rounded-xl bg-[#FFF1F2] py-1.5">
              <p className="text-[15px] font-extrabold text-rose-600">{counts.missing}</p>
              <p className="text-[9.5px] font-bold text-rose-500">{tr('미도착', 'Not yet')}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'missing', 'arrived'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                  filter === value ? 'bg-brand text-white' : 'bg-[#F2F4F6] text-ink-soft'
                }`}
                data-testid={`group-filter-${value}`}
              >
                {value === 'all' ? tr('전체', 'All') : value === 'missing' ? tr('미도착', 'Not yet') : tr('도착', 'Arrived')}
              </button>
            ))}
            <div className="ml-auto flex min-w-0 flex-1 items-center gap-1 rounded-lg border border-[#E9EDF2] bg-white px-2 py-1">
              <Search size={11} className="shrink-0 text-ink-faint" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={tr('이름 · 조 검색', 'Name or bus')}
                className="min-w-0 flex-1 bg-transparent text-[11.5px] outline-none placeholder:text-ink-faint"
                aria-label={tr('명단 검색', 'Search roster')}
                data-testid="group-search"
              />
            </div>
          </div>

          <div className="divide-y divide-[#F2F4F6]" data-testid="group-roster">
            {visible.length === 0 ? (
              <p className="py-6 text-center text-[12px] text-ink-faint">{tr('조건에 맞는 참여자가 없어요.', 'No one matches.')}</p>
            ) : (
              visible.map((person) => (
                <div key={person.key} className="py-2" data-testid="group-row">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand">
                      {person.name.trim().slice(0, 1) || '?'}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink">
                      {person.groupTag ? <span className="mr-1 text-[10px] font-extrabold text-brand">[{person.groupTag}]</span> : null}
                      {person.name}
                      {person.isMe ? <span className="ml-1 text-[10px] font-bold text-brand">{tr('나', 'me')}</span> : null}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                        person.role === 'owner'
                          ? 'bg-[#FFF6E5] text-[#9A6A00]'
                          : person.role === 'guide'
                            ? 'bg-[#EEEAFE] text-[#6741D9]'
                            : 'bg-[#F2F4F6] text-ink-soft'
                      }`}
                    >
                      {tr(roleLabel(person.role).ko, roleLabel(person.role).en)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!canChange(person)) return;
                        onCycleStatus(person);
                      }}
                      disabled={!canChange(person)}
                      className={`shrink-0 rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                        person.status === '도착완료'
                          ? 'bg-[#E8F7EF] text-[#0F8A4B]'
                          : person.status === '출발함'
                            ? 'bg-brand-50 text-brand'
                            : 'bg-[#F7F8FA] text-ink-soft'
                      }`}
                      data-testid="group-status-toggle"
                    >
                      {person.status}
                    </button>
                  </div>

                  {isStaff && (
                    <div className="mt-1 flex items-center gap-1 pl-7">
                      {tagEdit === person.key ? (
                        <>
                          <input
                            value={tagDraft}
                            onChange={(event) => setTagDraft(event.target.value)}
                            placeholder={tr('예: 1호차 / A조', 'e.g. Bus 1 / Team A')}
                            className="min-w-0 flex-1 rounded-lg border border-brand-200 px-2 py-1 text-[11px] outline-none"
                            data-testid="group-tag-input"
                            maxLength={12}
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              if (!person.userId) return;
                              await onSetTag(person.userId, tagDraft.trim());
                              setTagEdit(null);
                              toast.show(tr('조·호차를 저장했어요.', 'Saved.'), 'success');
                            }}
                            className="rounded-lg bg-brand px-2 py-1 text-[10.5px] font-bold text-white"
                          >
                            {tr('저장', 'Save')}
                          </button>
                          <button type="button" onClick={() => setTagEdit(null)} className="rounded-lg bg-[#F2F4F6] px-2 py-1 text-[10.5px] font-bold text-ink-soft">
                            {tr('취소', 'Cancel')}
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (!person.userId) return;
                              setTagEdit(person.key);
                              setTagDraft(person.groupTag);
                            }}
                            className="flex items-center gap-0.5 rounded-md bg-[#F7F8FA] px-1.5 py-0.5 text-[10px] font-semibold text-ink-mute"
                            data-testid="group-tag-edit"
                          >
                            <Pencil size={9} /> {person.groupTag || tr('조·호차', 'Bus/team')}
                          </button>
                          {isOwner && person.role !== 'owner' && person.userId && (
                            <button
                              type="button"
                              onClick={() => void onSetRole(person.userId as string, person.role === 'guide' ? 'member' : 'guide')}
                              className={`flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                person.role === 'guide' ? 'bg-[#EEEAFE] text-[#6741D9]' : 'bg-[#F7F8FA] text-ink-mute'
                              }`}
                              data-testid="group-role-toggle"
                            >
                              <Star size={9} /> {person.role === 'guide' ? tr('가이드 해제', 'Remove guide') : tr('가이드 지정', 'Make guide')}
                            </button>
                          )}
                          {isOwner && person.role !== 'owner' && person.userId && (
                            <button
                              type="button"
                              onClick={() => {
                                if (kickConfirm === person.key) {
                                  void onKick(person.userId as string, person.name);
                                  setKickConfirm(null);
                                } else {
                                  setKickConfirm(person.key);
                                  toast.show(tr('한 번 더 누르면 내보내요.', 'Tap again to remove.'));
                                }
                              }}
                              className={`ml-auto flex min-h-[32px] items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                kickConfirm === person.key ? 'bg-[#FFF1F2] text-[#D14343]' : 'text-ink-faint'
                              }`}
                              data-testid="group-kick"
                            >
                              <UserMinus size={9} /> {kickConfirm === person.key ? tr('정말 내보내기', 'Confirm') : tr('내보내기', 'Remove')}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="flex gap-1.5 pt-1">
            <button
              type="button"
              onClick={copyRoster}
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#F2F4F6] py-2.5 text-[12px] font-bold text-ink-soft"
              data-testid="group-copy-roster"
            >
              <Copy size={12} /> {tr('명단 복사', 'Copy roster')}
            </button>
            <button
              type="button"
              onClick={nudgeMissing}
              className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-brand-50 py-2.5 text-[12px] font-bold text-brand"
              data-testid="group-nudge-missing"
            >
              <Megaphone size={12} /> {tr('미도착 알림 멘트', 'Nudge not-arrived')}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {isStaff ? (
            <div className="rounded-2xl border border-[#E9EDF2] bg-white p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNoticeKind('notice')}
                  className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${noticeKind === 'notice' ? 'bg-amber-500 text-white' : 'bg-[#F7F8FA] text-ink-soft'}`}
                >
                  {tr('공지', 'Notice')}
                </button>
                <button
                  type="button"
                  onClick={() => setNoticeKind('check')}
                  className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${noticeKind === 'check' ? 'bg-rose-500 text-white' : 'bg-[#F7F8FA] text-ink-soft'}`}
                  data-testid="notice-kind-check"
                >
                  {tr('인원 체크(출석·탑승)', 'Head-count')}
                </button>
              </div>
              <textarea
                value={noticeDraft}
                onChange={(event) => setNoticeDraft(event.target.value)}
                rows={2}
                maxLength={200}
                placeholder={
                  noticeKind === 'check'
                    ? tr('예: 14:20 2호차 앞 탑승 체크 — 버스 타면 확인!', 'e.g. 14:20 bus 2 boarding check')
                    : tr('예: 14:20 2호차 앞 집합 · 늦으면 인솔자에게 연락', 'e.g. Meet at bus 2 at 14:20')
                }
                className="w-full resize-none rounded-xl border border-[#E5E8EB] bg-[#FBFCFD] px-2.5 py-2 text-[12.5px] text-ink outline-none"
                data-testid="notice-input"
              />
              <button
                type="button"
                onClick={() => void submitNotice()}
                disabled={savingNotice}
                className="mt-1.5 w-full rounded-xl bg-ink py-2 text-[12px] font-extrabold text-white disabled:opacity-50"
                data-testid="notice-submit"
              >
                {savingNotice ? tr('올리는 중…', 'Posting…') : noticeKind === 'check' ? tr('인원 체크 올리기', 'Post head-count') : tr('공지 올리기', 'Post notice')}
              </button>
            </div>
          ) : (
            <p className="rounded-xl bg-[#F7F8FA] px-3 py-2 text-[11px] leading-relaxed text-ink-mute">
              {tr('공지는 인솔자·가이드가 올려요. 도착하면 공지의 [확인]을 눌러 주세요.', 'Leads and guides post notices. Tap “I’m in” when you are there.')}
            </p>
          )}

          {notices.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-ink-faint">{tr('아직 공지가 없어요.', 'No notices yet.')}</p>
          ) : (
            notices.map((notice) => {
              const progress = progressOf(notice);
              const mine = Boolean(myUserId && checks.some((check) => check.notice_id === notice.id && check.user_id === myUserId));
              const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
              return (
                <div key={notice.id} className="rounded-2xl border border-[#EEF1F5] bg-white p-2.5" data-testid="notice-item">
                  <div className="flex items-start gap-1.5">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 text-[9.5px] font-extrabold text-amber-700">
                        {notice.kind === 'check' ? tr('인원 체크', 'Head-count') : tr('공지', 'Notice')}
                        <span className="font-semibold text-ink-faint">
                          {new Date(notice.created_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </span>
                      <p className="mt-0.5 break-keep text-[12.5px] font-bold leading-snug text-ink">{notice.text}</p>
                    </span>
                    {isStaff && (
                      <button
                        type="button"
                        onClick={() => void onDeleteNotice(notice.id)}
                        className="shrink-0 rounded-md p-1 text-ink-faint"
                        aria-label={tr('공지 삭제', 'Delete notice')}
                        data-testid="notice-delete"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#F1E6D0]">
                    <span className="block h-full rounded-full bg-amber-500" style={{ width: `${Math.max(3, pct)}%` }} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleCheck(notice.id, null, !mine)}
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-extrabold ${
                        mine ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-amber-500 text-white'
                      }`}
                      data-testid="notice-item-ack"
                    >
                      <Check size={10} className="mr-0.5 inline" /> {mine ? tr('확인함', "I'm in") : tr('확인', "I'm in")}
                    </button>
                    <span className="text-[10px] font-bold text-ink-mute">
                      {progress.done}/{progress.total} {tr('확인', 'confirmed')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenChecks(openChecks === notice.id ? null : notice.id)}
                      className="ml-auto text-[10px] font-bold text-brand"
                      data-testid="notice-checks-toggle"
                    >
                      {openChecks === notice.id ? tr('접기', 'Hide') : tr('명단 보기', 'Names')}
                    </button>
                  </div>
                  {openChecks === notice.id && (
                    <div className="mt-1.5 space-y-1 rounded-xl bg-[#FBFCFD] p-2">
                      {progress.missingNames.length > 0 && (
                        <p className="text-[10px] font-semibold text-[#9A6A00]">
                          {tr('미확인', 'Waiting')}: {progress.missingNames.join(', ')}
                        </p>
                      )}
                      {progress.doneNames.length > 0 && (
                        <p className="text-[10px] font-semibold text-[#0F8A4B]">
                          {tr('확인', 'In')}: {progress.doneNames.join(', ')}
                        </p>
                      )}
                      {isStaff && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {people
                            .filter((person) => person.userId)
                            .map((person) => {
                              const checked = checks.some(
                                (check) => check.notice_id === notice.id && check.user_id === person.userId,
                              );
                              return (
                                <button
                                  key={person.userId as string}
                                  type="button"
                                  onClick={() => onToggleCheck(notice.id, person.userId, !checked)}
                                  className={`rounded-lg px-1.5 py-1 text-[10px] font-bold ${
                                    checked ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-[#F2F4F6] text-ink-soft'
                                  }`}
                                  data-testid="notice-proxy-check"
                                >
                                  {checked ? '✓ ' : ''}
                                  {person.name}
                                </button>
                              );
                            })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </Sheet>
  );

  function canChange(person: RosterPerson) {
    return person.isMe || isStaff;
  }
}
