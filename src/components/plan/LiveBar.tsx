import { Radio, Share2, UserRound } from 'lucide-react';
import type { Plan } from '../../types';
import { LIVE_STATES } from '../../lib/liveStatus';
import type { LivePerson } from '../../lib/liveStatus';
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

/**
 * 약속 라이브 — 위에는 항상 '내 상태'(로그인한 본인), 아래는 나를 뺀 함께하는 멤버.
 * 순서가 뒤집히지 않도록 참여자 계산은 PlanScreen 에서 사람 단위로 끝내고 여기서는 그리기만 한다.
 */
export function LiveBar({
  plan,
  self,
  others,
  canEditOthers,
  onCycleSelf,
  onCycleOther,
  onShift,
}: {
  plan: Plan;
  self: LivePerson | null;
  others: LivePerson[];
  /** 주최자만 다른 사람 상태를 대신 바꿀 수 있다 */
  canEditOthers: boolean;
  onCycleSelf: () => void;
  onCycleOther: (person: LivePerson) => void;
  onShift: (delta: number) => void;
}) {
  useLang();
  const tr = useTranslate();
  const othersCount = others.length;
  void plan;

  return (
    <div className="rounded-2xl border border-rose-100 bg-white p-3 shadow-card" aria-label={t('live.title')}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 text-[12px] font-extrabold text-rose-600">
          <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-500" />
          <span className="truncate">{t('live.title')}</span>
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onShift(-15)} className="rounded-lg bg-[#F2F4F6] px-2 py-1 text-[10px] font-bold text-ink-soft">
            {t('live.minus')}
          </button>
          <button type="button" onClick={() => onShift(15)} className="rounded-lg bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand">
            {t('live.plus15')}
          </button>
          <button type="button" onClick={() => onShift(30)} className="rounded-lg bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand">
            {t('live.plus30')}
          </button>
        </div>
      </div>

      {/* 내 상태 — 항상 로그인한 본인 */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-ink-soft">
          <UserRound size={11} className="text-rose-500" /> {tr('내 상태', 'My status')}
        </span>
        {self ? (
          <button
            type="button"
            onClick={onCycleSelf}
            className={`rounded-full border px-2.5 py-1 text-[11.5px] font-bold ${toneOf(self.status)}`}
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

      {/* 함께하는 멤버 — 나를 뺀 나머지 */}
      <div className="mt-2 rounded-xl bg-[#FAFBFC] p-2" data-testid="live-guests">
        <p className="mb-1.5 flex items-center justify-between gap-1 text-[10.5px] font-bold text-ink-soft">
          <span className="flex items-center gap-1">
            <Share2 size={10} className="text-brand" />
            {othersCount > 0
              ? tr(`함께하는 멤버 ${othersCount}명 · 실시간 반영`, `${othersCount} with you · live`)
              : tr('함께하는 멤버', 'People with you')}
          </span>
          {othersCount > 0 && (
            <span className="shrink-0 text-[9.5px] font-semibold text-ink-faint">
              {tr('탭해 상태 변경', 'Tap to change')}
            </span>
          )}
        </p>
        {othersCount === 0 ? (
          <span className="flex items-center gap-1 text-[10.5px] text-ink-mute">
            <Radio size={11} /> {t('live.inviteHint')}
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {others.map((person) => {
              const chipClass = `rounded-full border px-2.5 py-1 text-[10.5px] font-semibold ${toneOf(person.status)}`;
              const content = (
                <>
                  <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle" style={{ background: dotOf(person.status) }} />
                  {person.name}: {person.status}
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
          </div>
        )}
      </div>

      <p className="mt-1.5 text-[10px] text-ink-faint">
        {tr(
          `약속 상태: ${LIVE_STATES.join(' → ')} · 탭해서 바꿔요`,
          `Status: ${LIVE_STATES.map((v) => (v === '준비중' ? 'Ready' : v === '출발함' ? 'On the way' : 'Arrived')).join(' → ')}`,
        )}
      </p>
    </div>
  );
}
