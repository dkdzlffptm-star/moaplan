import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, PenLine, Sparkles, Wand2 } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { Segmented } from './ui/Controls';
import { useToast } from './ui/Toast';
import { db } from '../services/db';
import { addDays, formatDay, formatShort, monthDayLabel, nightLabel, todayISO } from '../lib/date';
import { useTranslate } from '../lib/i18n';
import type { Plan, PlanKind } from '../types';

function defaultDates(kind: PlanKind): { start: string; end: string } {
  const today = todayISO();
  if (kind === 'daily') {
    const d = new Date(`${today}T00:00:00`);
    const add = (6 - d.getDay() + 7) % 7;
    const sat = addDays(today, add === 0 ? 7 : add);
    return { start: sat, end: sat };
  }
  const start = addDays(today, 21);
  return { start, end: addDays(start, 2) };
}

/** 이번 주말(토~일) — 오늘이 일요일이면 오늘 하루. */
function thisWeekend(): { start: string; end: string } {
  const today = todayISO();
  const dow = new Date(`${today}T00:00:00`).getDay();
  if (dow === 0) return { start: today, end: today };
  if (dow === 6) return { start: today, end: addDays(today, 1) };
  const sat = addDays(today, 6 - dow);
  return { start: sat, end: addDays(sat, 1) };
}

type QuickPreset = {
  id: string;
  emoji: string;
  ko: string;
  en: string;
  kind: PlanKind;
  dates: () => { start: string; end: string };
  title: () => string;
};

/** 한 번 누르면 바로 만들어지는 빠른 시작 — 제목은 나중에 고칠 수 있다. */
const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'today',
    emoji: '☀️',
    ko: '오늘',
    en: 'Today',
    kind: 'daily',
    dates: () => ({ start: todayISO(), end: todayISO() }),
    title: () => '오늘의 일정',
  },
  {
    id: 'weekend',
    emoji: '🌤️',
    ko: '이번 주말',
    en: 'This weekend',
    kind: 'daily',
    dates: thisWeekend,
    title: () => '주말 나들이',
  },
  {
    id: 'trip',
    emoji: '✈️',
    ko: '2박 3일 여행',
    en: '3-day trip',
    kind: 'travel',
    dates: () => {
      const start = addDays(todayISO(), 21);
      return { start, end: addDays(start, 2) };
    },
    title: () => '여행 계획',
  },
];

export function NewPlanSheet({
  open,
  onClose,
  onCreated,
  onAi,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (plan: Plan) => void;
  onAi: () => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const [step, setStep] = useState<'pick' | 'form'>('pick');
  const [kind, setKind] = useState<PlanKind>('daily');
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(defaultDates('daily').start);
  const [end, setEnd] = useState(defaultDates('daily').end);
  const [destination, setDestination] = useState('');
  const [memo, setMemo] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStep('pick');
      setKind('daily');
      setTitle('');
      setDestination('');
      setMemo('');
      const d = defaultDates('daily');
      setStart(d.start);
      setEnd(d.end);
    }
  }, [open]);

  const changeKind = (next: PlanKind) => {
    setKind(next);
    const d = defaultDates(next);
    setStart(d.start);
    setEnd(d.end);
  };

  const submit = async () => {
    if (!title.trim()) {
      toast.show(tr('일정 제목을 입력해 주세요.', 'Enter a plan title.'), 'error');
      return;
    }
    if (end < start) {
      toast.show(tr('종료일이 시작일보다 빨라요.', 'The end date is before the start date.'), 'error');
      return;
    }
    setSaving(true);
    try {
      const plan = await db.createPlan({
        title,
        kind,
        start_date: start,
        end_date: end,
        destination,
        memo,
        emoji: kind === 'travel' ? '✈️' : '📅',
      });
      toast.show(tr('일정을 만들었어요. 장소를 추가해 보세요!', 'Plan created. Add your first place!'), 'success');
      onCreated(plan);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '일정을 만들지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  /** 빠른 시작 — 한 번 누르면 기본 날짜·제목으로 바로 만들고 일정 화면을 연다. */
  const quickCreate = async (preset: QuickPreset) => {
    if (saving) return;
    setSaving(true);
    try {
      const { start, end } = preset.dates();
      const plan = await db.createPlan({
        title: preset.title(),
        kind: preset.kind,
        start_date: start,
        end_date: end,
        destination: '',
        memo: '',
        emoji: preset.kind === 'travel' ? '✈️' : '📅',
      });
      toast.show(
        tr('일정을 만들었어요 · 제목은 도구에서 바꿀 수 있어요.', 'Plan created · rename it from Tools.'),
        'success',
      );
      onCreated(plan);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '일정을 만들지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={step === 'pick' ? '새 일정 만들기' : '일정 정보 입력'}
      subtitle={step === 'pick' ? '어떤 방식으로 시작할까요?' : '나중에 언제든 수정할 수 있어요.'}
      footer={
        step === 'form' ? (
          <button type="button" className="btn-primary" disabled={saving} onClick={submit}>
            {saving ? '만드는 중…' : '일정 만들기'}
          </button>
        ) : undefined
      }
    >
      {step === 'pick' ? (
        <div className="space-y-2.5 pb-2">
          <div data-testid="newplan-quick">
            <p className="mb-1.5 flex items-baseline gap-1 text-[11.5px] font-bold text-ink-soft">
              {tr('빠른 시작', 'Quick start')}
              <span className="text-[10.5px] font-medium text-ink-faint">
                {tr('누르면 바로 만들어져요 · 제목은 나중에', 'One tap to create · rename later')}
              </span>
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {QUICK_PRESETS.map((preset) => {
                const { start, end } = preset.dates();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void quickCreate(preset)}
                    className="flex min-h-[78px] flex-col items-start justify-between rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] px-2.5 py-2 text-left transition-colors active:bg-[#E9F2FF] disabled:opacity-50"
                    data-testid={`newplan-preset-${preset.id}`}
                    aria-label={tr(`${preset.ko} 일정 바로 만들기`, `Create a ${preset.en} plan`)}
                  >
                    <span className="text-[16px]">{preset.emoji}</span>
                    <span className="mt-1 block w-full">
                      <span className="block text-[11.5px] font-extrabold leading-tight text-[#1B6BE8]">
                        {tr(preset.ko, preset.en)}
                      </span>
                      <span className="mt-0.5 block text-[9.5px] font-semibold leading-tight text-[#1B6BE8]/70">
                        {start === end ? formatShort(start) : `${monthDayLabel(start)}~${monthDayLabel(end)}`}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="flex items-center gap-1.5 pt-1 text-[10.5px] font-bold text-ink-faint">
            <span className="h-px flex-1 bg-[#E7EBF0]" />
            {tr('직접 고르기', 'or set it up yourself')}
            <span className="h-px flex-1 bg-[#E7EBF0]" />
          </p>

          <button
            type="button"
            onClick={() => setStep('form')}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-[#E9EDF2] bg-white p-4 text-left transition-colors active:bg-[#F7F8FA]"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F2F4F6] text-ink-soft">
              <PenLine size={22} />
            </span>
            <span className="flex-1">
              <span className="block text-[15.5px] font-bold text-ink">직접 만들기</span>
              <span className="mt-0.5 block text-[12.5px] text-ink-mute">빈 일정에서 장소를 하나씩 추가해요</span>
            </span>
            <ChevronLeft size={18} className="rotate-180 text-ink-faint" />
          </button>

          <button
            type="button"
            onClick={onAi}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-brand/20 bg-gradient-to-br from-[#EEF5FF] to-[#F7F2FF] p-4 text-left transition-colors active:from-[#E3EEFF]"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white shadow-float">
              <Sparkles size={22} />
            </span>
            <span className="flex-1">
              <span className="flex items-center gap-1.5 text-[15.5px] font-bold text-ink">
                AI 10초 코스 생성
                <span className="rounded-md bg-brand px-1.5 py-0.5 text-[10px] font-extrabold text-white">NEW</span>
              </span>
              <span className="mt-0.5 block text-[12.5px] text-ink-soft">“오사카 2박 3일 먹방 여행” 한 줄이면 끝</span>
            </span>
            <Wand2 size={18} className="text-brand" />
          </button>

          <div className="mt-1 flex items-start gap-2 rounded-xl bg-[#F7F8FA] p-3 text-[11.5px] leading-relaxed text-ink-mute">
            <CalendarDays size={14} className="mt-0.5 shrink-0" />
            여행 일정은 날짜와 목적지를 넣으면 여행 모드(날씨·환율)가 자동으로 켜져요.
          </div>
        </div>
      ) : (
        <div className="space-y-4 pb-2">
          <button
            type="button"
            onClick={() => setStep('pick')}
            className="-ml-1 flex items-center gap-0.5 text-[12.5px] font-semibold text-ink-mute"
          >
            <ChevronLeft size={15} /> 방식 다시 고르기
          </button>

          <div>
            <span className="label">일정 종류</span>
            <Segmented
              value={kind}
              onChange={changeKind}
              options={[
                { value: 'daily' as PlanKind, label: '일상' },
                { value: 'travel' as PlanKind, label: '여행' },
              ]}
            />
          </div>

          <div>
            <label className="label" htmlFor="plan-title">
              제목
            </label>
            <input
              id="plan-title"
              className="input"
              placeholder="예) 성수동 토요일 데이트 코스"
              value={title}
              maxLength={40}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="no-scrollbar mt-1.5 flex gap-1.5 overflow-x-auto">
              {[
                { ko: '데이트', en: 'Date' },
                { ko: '친구 모임', en: 'Meetup' },
                { ko: '가족 외식', en: 'Family meal' },
                { ko: '당일치기', en: 'Day trip' },
              ].map((hint) => (
                <button
                  key={hint.ko}
                  type="button"
                  onClick={() => setTitle(tr(hint.ko, hint.en))}
                  className="shrink-0 rounded-full border border-[#E5E8EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft active:bg-[#F7F8FA]"
                >
                  {tr(hint.ko, hint.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="plan-start">
                시작일
              </label>
              <input
                id="plan-start"
                type="date"
                className="input px-3"
                value={start}
                onChange={(e) => {
                  setStart(e.target.value);
                  if (end < e.target.value) setEnd(e.target.value);
                }}
              />
            </div>
            <div>
              <label className="label" htmlFor="plan-end">
                종료일
              </label>
              <input
                id="plan-end"
                type="date"
                className="input px-3"
                value={end}
                min={start}
                onChange={(e) => setEnd(e.target.value)}
              />
            </div>
          </div>

          <p className="-mt-2 flex items-center gap-1 text-[11px] font-semibold text-brand" data-testid="plan-date-summary">
            📅 {formatDay(start)}
            {end > start ? ` ~ ${formatDay(end)} · ${nightLabel(start, end)}` : ''}
          </p>

          <div>
            <label className="label" htmlFor="plan-destination">
              목적지 <span className="font-normal text-ink-faint">(선택)</span>
            </label>            <input
              id="plan-destination"
              className="input"
              placeholder="예) 오사카, 성수동"
              value={destination}
              maxLength={20}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>

          <div>
            <label className="label" htmlFor="plan-memo">
              메모 <span className="font-normal text-ink-faint">(선택)</span>
            </label>
            <textarea
              id="plan-memo"
              className="input min-h-[72px] resize-none"
              placeholder="예약 정보, 준비물 등을 적어 두세요"
              value={memo}
              maxLength={200}
              onChange={(e) => setMemo(e.target.value)}
            />
          </div>
        </div>
      )}
    </Sheet>
  );
}
