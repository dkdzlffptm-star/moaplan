import { useMemo, useState } from 'react';
import { CalendarDays, Check, Footprints, MapPin, Sparkles, Vote, Wallet, X } from 'lucide-react';
import { Modal } from './ui/Modal';
import { useTranslate } from '../lib/i18n';
import { settleExpenses } from '../lib/settlement';
import type { Expense, Member } from '../types';

/**
 * v23.51 ② — 첫 실행 **샘플 일정 둘러보기**.
 *
 * 왜 만들었나
 *   3자 외부 평가(GPT-6 Luna·Claude Haiku·Gemini)가 같은 말을 했다 — "일정이 하나도 없는 첫 화면에서
 *   이 앱이 실제로 무엇을 보여 주는지 알 수 없다. 빈 화면·회색 뼈대만 보인다."
 *   정산 탭의 '예시로 채워보기'(v23.50 ④)와 **같은 방식**으로, DB에 아무것도 쓰지 않고
 *   Day 타임라인·투표·정산이 어떻게 보이는지 그 자리에서 눌러 보게 한다.
 *
 * 지키는 선
 *   · 이 시트는 `db` 를 import 하지 않는다 — 모든 값은 이 파일 안의 상수와 컴포넌트 로컬 state 다.
 *     (데모 가상 일행·지출 시드는 사용자 보류 항목이라 만들지 않는다. 화면 체험만.)
 *   · '저장되지 않아요' 배지를 항상 보이게 두어, 체험한 값이 내 일정에 남는다고 오해하지 않게 한다.
 *   · 정산 금액은 실제 화면과 같은 `settleExpenses()` 로 계산한다(설명과 숫자가 어긋나지 않게).
 */

const SAMPLE_ITEMS = [
  { time: '11:00', title: '한강 산책', place: '여의도 한강공원', emoji: '🌿' },
  { time: '13:00', title: '브런치 카페', place: '연남동', emoji: '☕' },
  { time: '16:00', title: '전시 보기', place: '성수동', emoji: '🖼️' },
] as const;

/** 타임라인 카드 사이의 이동 안내 — 앱이 실제로 보여 주는 것과 같은 '추정' 표기. */
const SAMPLE_GAPS = ['추정 도보 8분', '추정 도보 21분'] as const;

const SAMPLE_POLL = {
  question: '어디서 저녁 먹을까?',
  options: [
    { id: 'pasta', label: '성수 · 파스타', base: 2 },
    { id: 'meat', label: '한남 · 고기', base: 1 },
  ],
} as const;

const SAMPLE_MEMBERS: Member[] = [
  { id: 'sample-a', plan_id: 'sample', user_id: 'sample-a', name: '지민', is_me: true, is_owner: true, role: 'owner', live_status: '준비중', live_updated_at: null, group_tag: '' },
  { id: 'sample-b', plan_id: 'sample', user_id: 'sample-b', name: '서준', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
  { id: 'sample-c', plan_id: 'sample', user_id: 'sample-c', name: '하늘', is_me: false, is_owner: false, role: 'member', live_status: '준비중', live_updated_at: null, group_tag: '' },
];
const SAMPLE_EXPENSES: Expense[] = [
  { id: 'sample-e1', plan_id: 'sample', payer_id: 'sample-a', title: '저녁', amount: 45000, participant_ids: ['sample-a', 'sample-b', 'sample-c'], category: 'food', created_at: '' },
  { id: 'sample-e2', plan_id: 'sample', payer_id: 'sample-a', title: '택시', amount: 12000, participant_ids: ['sample-a', 'sample-b', 'sample-c'], category: 'move', created_at: '' },
  { id: 'sample-e3', plan_id: 'sample', payer_id: 'sample-a', title: '카페', amount: 9000, participant_ids: ['sample-a', 'sample-b', 'sample-c'], category: 'cafe', created_at: '' },
];

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;

export function SamplePlanSheet({ open, onClose, onStart }: { open: boolean; onClose: () => void; onStart: () => void }) {
  const tr = useTranslate();
  /** 내가 누른 표 — 이 컴포넌트의 state 에만 있다(새로고침하면 사라진다 = 저장되지 않는다). */
  const [myVote, setMyVote] = useState<string | null>(null);

  /** 예시 득표 + 내가 누른 표. 실제 앱의 계산(표 합)과 같은 방식으로만 더한다. */
  const poll = useMemo(() => {
    const votes = SAMPLE_POLL.options.map((o) => ({ ...o, count: o.base + (myVote === o.id ? 1 : 0) }));
    const total = votes.reduce((s, o) => s + o.count, 0);
    return { votes, total };
  }, [myVote]);

  const split = useMemo(() => settleExpenses(SAMPLE_EXPENSES, SAMPLE_MEMBERS), []);

  const vote = (id: string) => {
    setMyVote((prev) => (prev === id ? null : id));
  };

  return (
    <Modal open={open} onClose={onClose} label={tr('샘플 일정 둘러보기', 'Sample plan walkthrough')}>
      <div data-testid="sample-sheet">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-brand-300 bg-brand-50 px-2 py-[3px] text-[9.5px] font-extrabold text-brand-700"
              data-testid="sample-badge"
            >
              <Sparkles size={9} /> {tr('예시 · 저장되지 않아요', 'Sample · not saved')}
            </span>
            <h2 className="mt-1.5 text-[17px] font-extrabold tracking-tight text-ink">{tr('샘플 일정 둘러보기', 'Sample plan walkthrough')}</h2>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
              {tr('일정 하나에 Day 타임라인·투표·N빵 정산이 이렇게 모여요. 눌러서 체험해 보세요.', 'One plan holds the day timeline, polls and cost splitting like this. Tap to try it.')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-faint active:bg-[#F2F4F6]"
            aria-label={tr('닫기', 'Close')}
            data-testid="sample-close"
          >
            <X size={18} />
          </button>
        </div>

        {/* ① Day 타임라인 — 시간순 카드 + 카드 사이 '추정' 이동 안내 */}
        <div className="mt-3 rounded-2xl border border-[#E9EDF2] bg-white p-3" data-testid="sample-timeline">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-ink">
            <CalendarDays size={13} className="text-brand" /> {tr('Day 1 · 12.19 (토)', 'Day 1 · Sat, Dec 19')}
            <span className="ml-auto text-[10px] font-semibold text-ink-faint">{tr('장소 3곳', '3 places')}</span>
          </p>
          <ul className="mt-2 space-y-1">
            {SAMPLE_ITEMS.map((item, idx) => (
              <li key={item.time} data-testid="sample-item">
                <div className="flex items-center gap-2 rounded-xl bg-[#F7F9FB] px-2.5 py-2">
                  <span className="tnum w-[38px] shrink-0 text-[10.5px] font-extrabold text-brand">{item.time}</span>
                  <span className="text-[15px] leading-none" aria-hidden>{item.emoji}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-ink">{tr(item.title, item.title)}</span>
                    <span className="mt-0.5 flex items-center gap-0.5 truncate text-[10px] text-ink-mute">
                      <MapPin size={9} className="shrink-0" /> {tr(item.place, item.place)}
                    </span>
                  </span>
                </div>
                {idx < SAMPLE_GAPS.length && (
                  <p className="flex items-center gap-1 py-1 pl-[52px] text-[9.5px] font-semibold text-ink-faint" data-testid="sample-gap">
                    <Footprints size={9} className="shrink-0 text-brand" />
                    {tr(SAMPLE_GAPS[idx], SAMPLE_GAPS[idx].replace('추정 도보', 'approx. walk'))}
                    <span className="rounded-full border border-dashed border-brand-300 px-1 text-[8px] font-bold text-brand-700">{tr('추정', 'est.')}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 flex items-center gap-1 text-[9.5px] leading-snug text-ink-faint" data-testid="sample-timeline-note">
            <span className="shrink-0 whitespace-nowrap rounded-full bg-[#F2F4F6] px-1.5 py-[1px] text-[8.5px] font-bold text-ink-soft">{tr('이동시간 추정', 'Walk time est.')}</span>
            {tr('직선거리·도보 시속 4km로 어림한 값이라 실제와 다를 수 있어요.', 'Straight-line at 4 km/h walking — may differ from the real route.')}
          </p>
        </div>

        {/* ② 투표 — 누르면 이 화면에서만 득표가 늘어난다 */}
        <div className="mt-2.5 rounded-2xl border border-[#E9EDF2] bg-white p-3" data-testid="sample-poll">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-ink">
            <Vote size={13} className="text-brand" /> {tr(SAMPLE_POLL.question, 'Where should we have dinner?')}
            <span className="ml-auto rounded-full bg-[#F7F8FA] px-1.5 py-[1px] text-[8.5px] font-bold text-ink-soft">{tr('눌러 보세요', 'Tap to vote')}</span>
          </p>
          <div className="mt-1.5 space-y-1">
            {poll.votes.map((option) => {
              const pct = poll.total > 0 ? Math.round((option.count / poll.total) * 100) : 0;
              const mine = myVote === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => vote(option.id)}
                  aria-pressed={mine}
                  data-testid="sample-poll-option"
                  data-mine={mine ? '1' : '0'}
                  className={`relative block w-full overflow-hidden rounded-xl border px-2.5 py-2 text-left ${mine ? 'border-brand bg-brand-50/60' : 'border-[#E7EAF0] bg-white'}`}
                >
                  <span className="absolute inset-y-0 left-0 bg-brand-50" style={{ width: `${pct}%` }} aria-hidden />
                  <span className="relative flex items-center gap-1">
                    <span className="min-w-0 flex-1 truncate text-[11.5px] font-bold text-ink">{tr(option.label, option.label)}</span>
                    {mine && <Check size={11} className="shrink-0 text-brand" aria-hidden />}
                    <span className="tnum shrink-0 text-[10.5px] font-extrabold text-brand">{tr(`${option.count}표`, `${option.count}`)}</span>
                    <span className="tnum w-[30px] shrink-0 text-right text-[9.5px] text-ink-faint">{pct}%</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-[9.5px] text-ink-faint">{tr('일행이 투표하면 이렇게 득표·비율로 보여요.', 'When your crew votes, results look like this.')}</p>
        </div>

        {/* ③ N빵 정산 — 앱과 같은 정산 함수로 계산한 실제 금액 */}
        <div className="mt-2.5 rounded-2xl border border-[#E9EDF2] bg-white p-3" data-testid="sample-split">
          <p className="flex items-center gap-1.5 text-[12px] font-extrabold text-ink">
            <Wallet size={13} className="text-brand" /> {tr('N빵 정산', 'Split the bill')}
            <span className="tnum ml-auto text-[10px] font-semibold text-ink-mute">
              {tr(`총 ${won(split.total)}`, won(split.total))}
            </span>
          </p>
          <p className="mt-0.5 text-[10px] text-ink-mute">
            {tr(`3명 · 1인당 ${won(split.per_person)} · 지출 3건`, `3 people · ${won(split.per_person)} each · 3 expenses`)}
          </p>
          <ul className="mt-1.5 space-y-1">
            {split.transfers.map((t) => (
              <li
                key={`${t.from_id}-${t.to_id}`}
                className="flex items-center gap-1.5 rounded-xl bg-[#F7F9FB] px-2.5 py-1.5 text-[11px] font-bold text-ink"
                data-testid="sample-split-transfer"
              >
                <span className="truncate">{t.from_name}</span>
                <span className="text-ink-faint" aria-hidden>→</span>
                <span className="truncate">{t.to_name}</span>
                <span className="tnum ml-auto shrink-0 text-brand">{won(t.amount)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[9.5px] leading-snug text-ink-faint">
            {tr('누가 얼마를 냈든, 덜 낸 사람이 더 낸 사람에게 한 번만 보내면 끝나요.', 'Whoever paid, each person sends one transfer to settle up.')}
          </p>
        </div>

        <div className="mt-3 space-y-1.5">
          <button
            type="button"
            onClick={onStart}
            className="btn-primary min-h-[46px]"
            data-testid="sample-start"
          >
            {tr('이대로 내 일정 시작하기', 'Start my own plan')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl py-2 text-[12px] font-bold text-ink-mute active:bg-[#F7F8FA]"
            data-testid="sample-dismiss"
          >
            {tr('둘러보기만 할게요', 'Just looking')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
