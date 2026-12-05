import { useEffect, useState } from 'react';
import { Clock, MapPin, NotebookPen } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { getLang, useTranslate } from '../../lib/i18n';
import { flightTimingMessage, flightTimingWarning } from '../../lib/flightTiming';
import { toTimeInputValue } from '../../lib/timeOrder';
import type { Plan, PlanItem } from '../../types';

const PRESETS: { ko: string; en: string }[] = [
  { ko: '호텔 체크인', en: 'Hotel check-in' },
  { ko: '잠깐 휴식', en: 'Short break' },
  { ko: '집합', en: 'Meet up' },
  { ko: '이동', en: 'Transit' },
  { ko: '짐 보관', en: 'Luggage drop' },
  { ko: '자유시간', en: 'Free time' },
];

/**
 * 지도·주소 없이 시간(선택/미정)과 메모 내용만으로 타임라인에 넣는 초경량 시트.
 * 데이터는 기존 plan_items 를 그대로 쓴다 — memo_pin: true, lat/lng: null, cost: 0.
 */
export function MemoSheet({
  open,
  onClose,
  planId,
  plan = null,
  dayIndex,
  days,
  item,
  onSaved,
  onOpenMapPin,
}: {
  open: boolean;
  onClose: () => void;
  planId: string;
  /** 항공편 도착·출발 시각과 견줘 소프트 경고를 띄운다. */
  plan?: Plan | null;
  dayIndex: number;
  days: number;
  /** 수정 모드 — 기존 단순 메모를 넘기면 값이 채워진다. */
  item?: PlanItem | null;
  onSaved: () => void | Promise<void>;
  /** '지도에 위치도 찍기' — 기존 메모 핀(지도) 흐름으로 넘긴다. */
  onOpenMapPin?: () => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [text, setText] = useState('');
  const [day, setDay] = useState(dayIndex);
  const [anytime, setAnytime] = useState(true);
  const [time, setTime] = useState('12:00');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setText(item?.title ?? '');
    setDay(item?.day_index ?? dayIndex);
    setAnytime(!(item?.time ?? ''));
    setTime(toTimeInputValue(item?.time) || '12:00');
  }, [open, item, dayIndex]);

  const flightWarn = flightTimingWarning(plan, day, anytime ? '' : time);

  const save = async () => {
    const value = text.trim();
    if (!value) {
      toast.show(tr('메모 내용을 적어 주세요.', 'Write the note first.'), 'error');
      return;
    }
    setBusy(true);
    try {
      if (item) {
        await db.updateItem(item.id, {
          title: value.slice(0, 80),
          time: anytime ? '' : time,
          day_index: day,
          memo_pin: true,
        });
        toast.show(
          anytime
            ? tr('메모를 수정했어요 · 시간은 미정이에요.', 'Note updated · time left open.')
            : (item.time ?? '') === time
              ? tr('메모를 수정했어요.', 'Note updated.')
              : tr(`메모를 수정했어요 · ${time} 순서로 옮겼어요.`, `Note updated · moved to ${time}.`),
          'success',
        );
      } else {
        await db.addItem(planId, {
          day_index: day,
          time: anytime ? '' : time,
          title: value.slice(0, 80),
          category: 'etc',
          memo: '',
          address: '',
          cost: 0,
          is_custom_place: true,
          lat: null,
          lng: null,
          memo_pin: true,
        });
        toast.show(
          anytime
            ? tr('메모를 추가했어요. 시간은 나중에 정할 수 있어요.', 'Note added. You can set a time later.')
            : tr(`메모를 추가했어요 · ${time} 순서에 넣었어요.`, `Note added · slotted in at ${time}.`),
          'success',
        );
      }
      onClose();
      await onSaved();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('메모를 저장하지 못했어요.', "Couldn't save the note."), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={item ? tr('메모 수정', 'Edit note') : tr('간단한 메모 추가', 'Quick timeline note')}
      subtitle={tr('지도·주소 없이 시간과 내용만 적어요. 장소를 넣으려면 장소 추가를 써 주세요.', 'Just a time and a note — no map or address. Use Add place when you need a location.')}
      footer={
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void save()} data-testid="memo-save">
          {busy ? tr('저장 중…', 'Saving…') : item ? tr('메모 저장', 'Save note') : tr('메모 추가', 'Add note')}
        </button>
      }
    >
      <div className="space-y-3 pb-1">
        <div className="flex items-start gap-2 rounded-xl bg-[#FFF9EC] px-3 py-2 text-[11px] leading-relaxed text-[#7A5A12]">
          <NotebookPen size={14} className="mt-0.5 shrink-0" />
          {tr('예) 14:00 호텔 체크인 · 짐 먼저 맡기기 / 10분 휴식', 'e.g. 14:00 hotel check-in · drop bags first / 10 min break')}
        </div>

        <div>
          <label className="label" htmlFor="memo-text">
            {tr('메모 내용', 'Note')} <span className="text-brand">*</span>
          </label>
          <textarea
            id="memo-text"
            className="input min-h-[82px] resize-none leading-relaxed"
            placeholder={tr('무엇을 할지 적어 주세요', 'What happens here?')}
            value={text}
            maxLength={80}
            onChange={(e) => setText(e.target.value)}
            data-testid="memo-text"
            autoFocus
          />
          <div className="mt-1 flex items-center justify-between text-[10.5px] text-ink-faint">
            <span>{tr('간단히 한 줄이면 충분해요', 'One short line is enough')}</span>
            <span>{text.length} / 80</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.ko}
              type="button"
              onClick={() => setText(preset.ko)}
              className="rounded-full bg-[#F2F4F6] px-2.5 py-1 text-[11px] font-semibold text-ink-soft active:bg-[#E9EDF2]"
            >
              + {tr(preset.ko, preset.en)}
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-[#EEF1F5] p-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[12.5px] font-bold text-ink">
              <Clock size={14} className="text-brand" /> {tr('시간', 'Time')}
            </span>
            <button
              type="button"
              onClick={() => setAnytime((v) => !v)}
              aria-pressed={anytime}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                anytime ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200' : 'bg-[#F2F4F6] text-ink-mute'
              }`}
              data-testid="memo-anytime"
            >
              {anytime ? tr('시간 미정', 'Anytime') : tr('시간 정함', 'Time set')}
            </button>
          </div>
          {!anytime && (
            <input
              type="time"
              className="input mt-2"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label={tr('메모 시간', 'Note time')}
              data-testid="memo-time"
            />
          )}
          {anytime && (
            <p className="mt-1.5 text-[10.5px] leading-relaxed text-ink-faint">
              {tr('시간 미정으로 두면 그날 맨 아래에 붙고, 나중에 시간을 정할 수 있어요.', 'Anytime notes sit at the end of the day and can get a time later.')}
            </p>
          )}
          {!anytime && flightWarn && (
            <p
              className="mt-2 flex items-start gap-1 rounded-xl border border-[#F3DFB8] bg-[#FFF8EC] px-2.5 py-2 text-[11px] font-semibold leading-relaxed text-[#8A5A12]"
              data-testid="memo-flight-time-warning"
            >
              <span>{flightTimingMessage(flightWarn, getLang())}</span>
            </p>
          )}
        </div>

        {days > 1 && (
          <div>
            <label className="label" htmlFor="memo-day">
              {tr('일자', 'Day')}
            </label>
            <select id="memo-day" className="input" value={day} onChange={(e) => setDay(Number(e.target.value))} data-testid="memo-day">
              {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Day {d}
                </option>
              ))}
            </select>
          </div>
        )}

        {onOpenMapPin && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMapPin();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 py-2 text-[11.5px] font-bold text-brand"
          >
            <MapPin size={13} /> {tr('지도에 위치도 함께 찍기 →', 'Pin this note on the map →')}
          </button>
        )}
      </div>
    </Sheet>
  );
}
