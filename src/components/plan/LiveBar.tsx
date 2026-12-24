import { useMemo, useState } from 'react';
import { ChevronDown, Radio, Search, Share2, UserRound, Users } from 'lucide-react';
import type { Plan } from '../../types';
import { GUEST_STATUS_META } from '../../types';
import { LIVE_STATES } from '../../lib/liveStatus';
import type { LivePerson } from '../../lib/liveStatus';
import { countStatuses, GROUP_MIN, isGroupSize } from '../../lib/group';
import { t, useLang, useTranslate } from '../../lib/i18n';

/** 3단계 상태별 칩 색 */
function toneOf(status: string) {
  if (status === '도착완료') return 'bg-[#E8F7EF] text-[#0F8A4B] border-[#BFE8D2]';
  if (status === '출발함') return 'bg-brand-50 text-brand border-brand-200';
  return 'bg-[#F7F8FA] text-ink-mute border-[#E5E8EB]';
}

function dotOf(status: string) {
  if (status === '도착완료') return '#12B76A';
  if (status === '출발함') return '#3186FF';
  return '#8B95A1';
}

/** 초대만 받고 아직 참여 전인 지인은 '확인 대기'처럼 초대 상태를 보여 준다. */
function statusLabelOf(person: LivePerson): string {
  if (person.guest && !person.userId) return GUEST_STATUS_META[person.guest.status].short;
  return person.status;
}

/**
 * 약속 라이브 — 위에는 항상 '내 상태'(로그인한 본인), 아래는 나를 뺀 함께하는 멤버.
 * 7명 이상(단체·패키지)이면 칩을 쏟아내지 않고 미도착/도착/전체 요약 + 필터 + 명단으로 바꾼다.
 * 1~6명은 지금까지의 가벼운 칩 화면 그대로다.
 */
export function LiveBar({
  plan,
  self,
  others,
  canEditOthers,
  onCycleSelf,
  onCycleOther,
  onShift,
  groupTotal,
  onOpenRoster,
}: {
  plan: Plan;
  self: LivePerson | null;
  others: LivePerson[];
  /** 주최자·가이드만 다른 사람 상태를 대신 바꿀 수 있다 */
  canEditOthers: boolean;
  onCycleSelf: () => void;
  onCycleOther: (person: LivePerson) => void;
  onShift: (delta: number) => void;
  /** 이 일정의 전체 참여자 수(나 포함) — 7명 이상이면 단체 화면 */
  groupTotal?: number;
  onOpenRoster?: () => void;
}) {
  useLang();
  const tr = useTranslate();
  void plan;
  const total = groupTotal ?? others.length + (self ? 1 : 0);
  const isGroup = isGroupSize(total);
  const [filter, setFilter] = useState<'missing' | 'arrived' | 'all'>('missing');
  const [query, setQuery] = useState('');
  /** 15명+ 명단은 기본으로 접어 두고, 요약을 누를 때 펼친다(첫 화면에 타임라인이 보이도록). */
  const [expanded, setExpanded] = useState(false);

  const counts = useMemo(
    () => countStatuses([...(self ? [self] : []), ...others]),
    [self, others],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return others.filter((person) => {
      if (filter === 'missing' && person.status === '도착완료') return false;
      if (filter === 'arrived' && person.status !== '도착완료') return false;
      if (q && !person.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [others, filter, query]);

  const headerButtons = (
    <div className="flex shrink-0 items-center gap-1">
      <button type="button" onClick={() => onShift(-15)} className="flex min-h-[32px] items-center rounded-lg bg-[#F2F4F6] px-2.5 text-[10px] font-bold text-ink-soft">
        {t('live.minus')}
      </button>
      <button type="button" onClick={() => onShift(15)} className="flex min-h-[32px] items-center rounded-lg bg-brand-50 px-2.5 text-[10px] font-bold text-brand">
        {t('live.plus15')}
      </button>
      <button type="button" onClick={() => onShift(30)} className="flex min-h-[32px] items-center rounded-lg bg-brand-50 px-2.5 text-[10px] font-bold text-brand">
        {t('live.plus30')}
      </button>
    </div>
  );

  return (
    <div className="rounded-2xl border border-rose-100 bg-white p-3 shadow-card" aria-label={t('live.title')}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 text-[12px] font-extrabold text-rose-600">
          <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-500" />
          <span className="truncate">{t('live.title')}</span>
        </span>
        {headerButtons}
      </div>

      {/*
       * 내 상태 — 단체(7명+) 화면에서만 따로 한 줄을 쓴다. 1~6명 화면은 아래 멤버 칩 줄에
       * 같은 모양의 칩으로 함께 놓여 세로 한 줄을 덜 쓴다(v23.41).
       */}
      {isGroup && (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-ink-soft">
          <UserRound size={11} className="text-rose-500" /> {tr('내 상태', 'My status')}
        </span>
        {self ? (
          <button
            type="button"
            onClick={onCycleSelf}
            className={`inline-flex min-h-[32px] items-center rounded-full border px-2.5 py-1 text-[11.5px] font-bold ${toneOf(self.status)}`}
            aria-label={`${tr('내 상태', 'My status')}: ${self.name} ${self.status}`}
            data-testid="live-self-chip"
          >
            <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: dotOf(self.status) }} />
            {self.name} · {self.status}
          </button>
        ) : (
          <span className="text-[11px] text-ink-faint">{tr('일정을 저장하면 내 상태가 표시돼요.', 'Your status appears once the plan is saved.')}</span>
        )}
      </div>
      )}

      {/* 단체(7명+) — 요약 카운터 · 필터 · 명단 */}
      {isGroup ? (
        <div className="mt-2 rounded-xl bg-[#FAFBFC] p-2" data-testid="live-group-board">
          <div className="mb-1.5 flex items-center justify-between gap-1 text-[10.5px] font-bold text-ink-soft">
            <span className="flex items-center gap-1">
              <Users size={11} className="text-brand" />
              {tr(`나 포함 ${counts.total}명 · 실시간`, `${counts.total} total · live`)}
            </span>
            <button
              type="button"
              onClick={onOpenRoster}
              className="flex shrink-0 items-center gap-0.5 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-brand shadow-sm"
              data-testid="live-open-roster"
            >
              {tr('명단 · 공지', 'Roster & notices')}
              <ChevronDown size={10} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-center">
            <button
              type="button"
              onClick={() => {
                setFilter('missing');
                setExpanded(true);
              }}
              className={`rounded-xl border py-1.5 text-[11px] font-extrabold ${
                filter === 'missing' && expanded ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-[#E5E8EB] bg-white text-ink-soft'
              }`}
              aria-pressed={filter === 'missing'}
              data-testid="live-filter-missing"
            >
              {tr('미도착', 'Not yet')} {counts.missing}
            </button>
            <button
              type="button"
              onClick={() => {
                setFilter('arrived');
                setExpanded(true);
              }}
              className={`rounded-xl border py-1.5 text-[11px] font-extrabold ${
                filter === 'arrived' && expanded ? 'border-[#BFE8D2] bg-[#E8F7EF] text-[#0F8A4B]' : 'border-[#E5E8EB] bg-white text-ink-soft'
              }`}
              aria-pressed={filter === 'arrived'}
              data-testid="live-filter-arrived"
            >
              {tr('도착', 'Arrived')} {counts.arrived}
            </button>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setExpanded((v) => !v);
              }}
              className={`rounded-xl border py-1.5 text-[11px] font-extrabold ${
                filter === 'all' && expanded ? 'border-[#D5DCE4] bg-ink text-white' : 'border-[#E5E8EB] bg-white text-ink-soft'
              }`}
              aria-pressed={filter === 'all'}
              data-testid="live-filter-all"
            >
              {tr('전체', 'All')} {counts.total}
            </button>
          </div>

          {!expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="mt-1.5 flex w-full items-center justify-between rounded-lg border border-[#E9EDF2] bg-white px-2.5 py-2 text-[11px] font-bold text-ink-soft"
              data-testid="live-expand"
            >
              <span>
                {tr('명단 보기', 'Show roster')} · {tr('미도착', 'Not yet')} {counts.missing}
              </span>
              <ChevronDown size={12} className="text-ink-faint" />
            </button>
          ) : (
            <>
          <div className="mt-1.5 flex items-center gap-1 rounded-lg border border-[#E9EDF2] bg-white px-2 py-1">
            <Search size={11} className="shrink-0 text-ink-faint" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tr('이름 검색', 'Search name')}
              className="min-w-0 flex-1 bg-transparent text-[11.5px] text-ink outline-none placeholder:text-ink-faint"
              aria-label={tr('참여자 이름 검색', 'Search participants')}
            />
            {others.length > 0 && (
              <span className="shrink-0 text-[9.5px] font-semibold text-ink-faint">{tr('상태 탭 변경', 'tap to change')}</span>
            )}
          </div>

          <div className="mt-1 max-h-[168px] space-y-1 overflow-y-auto overscroll-contain pr-0.5" data-testid="live-group-list">
            {visible.length === 0 ? (
              <p className="py-2 text-center text-[10.5px] text-ink-faint">
                {filter === 'arrived'
                  ? tr('아직 도착한 사람이 없어요.', 'Nobody has arrived yet.')
                  : filter === 'missing'
                    ? tr('모두 도착했어요 🎉', 'Everyone has arrived 🎉')
                    : tr('조건에 맞는 참여자가 없어요.', 'No one matches.')}
              </p>
            ) : (
              visible.map((person) => {
                const chipClass = `flex w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold ${toneOf(person.status)}`;
                const content = (
                  <>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dotOf(person.status) }} />
                    <span className="min-w-0 flex-1 truncate">
                      {person.name}
                      {person.groupTag ? <span className="ml-1 text-[9.5px] text-ink-faint">[{person.groupTag}]</span> : null}
                    </span>
                    <span className="shrink-0 text-[10px]">{statusLabelOf(person)}</span>
                  </>
                );
                return canEditOthers ? (
                  <button key={person.key} type="button" onClick={() => onCycleOther(person)} className={chipClass} data-testid="live-group-row">
                    {content}
                  </button>
                ) : (
                  <div key={person.key} className={chipClass} data-testid="live-group-row">
                    {content}
                  </div>
                );
              })
            )}
          </div>
          {others.length > 8 && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="mt-1 w-full rounded-lg bg-white py-1 text-[10px] font-bold text-ink-mute"
              data-testid="live-collapse"
            >
              {tr('명단 접기', 'Collapse')}
            </button>
          )}
            </>
          )}
          <p className="mt-1.5 text-[10px] text-ink-faint">
            {tr(
              `약속 상태: ${LIVE_STATES.join(' → ')} · 인솔자·가이드는 탭해서 바꿀 수 있어요`,
              `${LIVE_STATES.map((v) => (v === '준비중' ? 'Ready' : v === '출발함' ? 'On the way' : 'Arrived')).join(' → ')} · leads and guides can tap to change`,
            )}
          </p>
        </div>
      ) : (
        <div className="mt-1.5 rounded-xl bg-[#FAFBFC] p-2" data-testid="live-guests">
          {/*
           * v23.41 — 390×844 에서는 '내 상태' 줄 + 멤버 상자 머리말 + 상태 전이 안내가 세 줄을
           * 차지해 일정 카드가 화면 아래로 밀렸다(약속 라이브 카드 197px). 내 상태와 멤버 칩을
           * 한 줄에 모아 두고(같은 모양의 칩), 중복된 안내 문장은 상자 aria-label 로 옮겼다.
           */}
          <div
            className="flex flex-wrap items-center gap-1.5"
            aria-label={tr(
              `함께하는 멤버 ${others.length + (self ? 1 : 0)}명 · 칩을 탭하면 상태가 바뀝니다`,
              `${others.length + (self ? 1 : 0)} with you · tap a chip to change status`,
            )}
          >
            <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-extrabold text-ink-soft">
              <Share2 size={10} className="text-brand" />
              {others.length > 0 ? tr(`함께 ${others.length}명`, `${others.length} with you`) : tr('함께하는 멤버', 'People with you')}
            </span>
            {self ? (
              <button
                type="button"
                onClick={onCycleSelf}
                className={`inline-flex min-h-[32px] items-center rounded-full border px-2.5 py-1 text-[11.5px] font-bold ${toneOf(self.status)}`}
                aria-label={`${tr('내 상태', 'My status')}: ${self.name} ${self.status}`}
                data-testid="live-self-chip"
              >
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: dotOf(self.status) }} />
                {self.name} · {self.status}
                {/* 탭해서 바뀐다는 것을 설명 문장 없이 알린다 — 칩 오른쪽 꺾쇠(v23.41) */}
                <ChevronDown size={10} className="ml-1 opacity-70" aria-hidden />
              </button>
            ) : null}
            {others.map((person) => {
              const chipClass = `inline-flex min-h-[32px] items-center rounded-full border px-2.5 py-1 text-[10.5px] font-semibold ${toneOf(person.status)}`;
              const content = (
                <>
                  <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: dotOf(person.status) }} />
                  {person.name}: {statusLabelOf(person)}
                </>
              );
              return canEditOthers ? (
                <button
                  key={person.key}
                  type="button"
                  onClick={() => onCycleOther(person)}
                  className={chipClass}
                  aria-label={`${person.name}: ${person.status}`}
                  data-testid="live-other-chip"
                >
                  {content}
                </button>
              ) : (
                <span
                  key={person.key}
                  className={chipClass}
                  aria-label={`${person.name}: ${person.status}`}
                  data-testid="live-other-chip"
                >
                  {content}
                </span>
              );
            })}
            {others.length === 0 && (
              <span className="flex items-center gap-1 text-[10.5px] text-ink-mute">
                <Radio size={11} /> {t('live.inviteHint')}
              </span>
            )}
          </div>
        </div>
      )}

      {/*
       * v23.118 ⑥ — 핵심 제약을 기능 옆에: '위치 공유'는 실제 좌표를 자동 전송하는 기능이 아니라
       * 각자 고른 3단계 상태(준비중·출발함·도착완료)만 나누는 약속 라이브다 — 그 사실을 카드 안에 담백하게 밝힌다.
       */}
      <p className="mt-1.5 text-[12px] leading-snug text-ink-mute" data-testid="live-status-note">
        {tr('위치는 자동으로 보내지 않아요 — 각자 고른 상태만 보여요', 'Location is not sent automatically — only the status each person picks')}
      </p>

      {isGroup && counts.total >= GROUP_MIN && (
        <p className="mt-1.5 text-[10px] text-ink-faint">
          {tr(
            '15명 이상 단체는 명단에서 조·호차를 붙이고, 공지로 인원을 한 번에 확인할 수 있어요.',
            'For large groups, tag bus/team on the roster and confirm everyone with one notice.',
          )}
        </p>
      )}
    </div>
  );
}
