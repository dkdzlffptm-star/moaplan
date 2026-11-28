import { useEffect, useState } from 'react';
import { Copy, Plane, X } from 'lucide-react';
import type { FlightCard, Plan } from '../../types';
import { FLIGHT_PRESETS, QUICK_FLIGHTS, guessAirline } from '../../lib/flights';
import { copyText, uid } from '../../lib/format';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';

export function FlightCards({
  plan,
  onAdd,
  onDelete,
  onCopy,
}: {
  plan: Plan;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onCopy: (text: string) => void;
}) {
  const flights = plan.flights ?? [];
  return (
    <section className="space-y-2" aria-label="항공편 번호 카드">
      <div className="flex items-center justify-between px-0.5">
        <span className="flex items-center gap-1 text-[12px] font-extrabold text-ink">
          <Plane size={14} className="text-brand" /> 항공편 번호 카드 ({flights.length})
        </span>
        <button type="button" onClick={onAdd} className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand">
          + 편명 번호로 추가
        </button>
      </div>

      {flights.length === 0 ? (
        <button
          type="button"
          onClick={onAdd}
          className="w-full rounded-2xl border border-dashed border-brand-200 bg-brand-50/40 py-3 text-[12px] font-bold text-brand"
        >
          + 항공편 번호(예: KE723, OZ112)를 입력해 자동 등록하기
        </button>
      ) : (
        flights.map((fl) => (
          <div key={fl.id} className="rounded-2xl bg-gradient-to-r from-[#0B1220] to-[#132B52] p-3.5 text-white shadow-card">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 rounded-full bg-brand-500/30 px-2 py-0.5 text-[10px] font-bold text-brand-100">
                  {fl.leg}
                </span>
                <span className="shrink-0 font-mono text-[12px] font-bold">{fl.code}</span>
                <span className="truncate text-[11px] text-white/70">{fl.airline}</span>
              </div>
              <button
                type="button"
                onClick={() => onDelete(fl.id)}
                className="shrink-0 rounded p-1 text-white/50 active:bg-white/10"
                aria-label={`${fl.code} 항공편 카드 삭제`}
              >
                <X size={13} />
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2">
              <div className="min-w-0">
                <p className="text-[14px] font-extrabold">{fl.dep_time}</p>
                <p className="truncate text-[10.5px] text-white/70">{fl.dep_airport}</p>
              </div>
              <div className="flex min-w-0 flex-1 flex-col items-center px-1">
                <span className="text-[9.5px] text-brand-100">{fl.duration || '직항'}</span>
                <span className="my-1 w-full border-t border-dashed border-brand-200/60" />
                <span className="truncate text-[9.5px] text-white/70">{fl.baggage || '수하물'}</span>
              </div>
              <div className="min-w-0 text-right">
                <p className="text-[14px] font-extrabold">{fl.arr_time}</p>
                <p className="truncate text-[10.5px] text-white/70">{fl.arr_airport}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-white/70">
              <div className="flex min-w-0 items-center gap-2.5">
                {fl.gate && (
                  <span>
                    게이트 <strong className="text-white">{fl.gate}</strong>
                  </span>
                )}
                {fl.seat && (
                  <span>
                    좌석 <strong className="text-white">{fl.seat}</strong>
                  </span>
                )}
              </div>
              {fl.ref && (
                <button
                  type="button"
                  onClick={() => onCopy(fl.ref)}
                  className="flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-mono text-white"
                >
                  <Copy size={9} /> PNR {fl.ref}
                </button>
              )}
            </div>
          </div>
        ))
      )}
    </section>
  );
}

export function FlightSheet({
  open,
  plan,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan;
  onClose: () => void;
  onSaved: (flights: FlightCard[]) => Promise<void> | void;
}) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [lookup, setLookup] = useState('');
  const [leg, setLeg] = useState<FlightCard['leg']>('출국편');
  const [airline, setAirline] = useState('');
  const [depAirport, setDepAirport] = useState('');
  const [depTime, setDepTime] = useState('09:00');
  const [arrAirport, setArrAirport] = useState('');
  const [arrTime, setArrTime] = useState('10:50');
  const [duration, setDuration] = useState('직항');
  const [gate, setGate] = useState('');
  const [seat, setSeat] = useState('');
  const [ref, setRef] = useState('');
  const [baggage, setBaggage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCode('');
    setLookup('');
    setLeg('출국편');
    setAirline('');
    setDepAirport('');
    setDepTime('09:00');
    setArrAirport('');
    setArrTime('10:50');
    setDuration('직항');
    setGate('');
    setSeat('');
    setRef('');
    setBaggage('');
  }, [open]);

  const fill = (raw: string) => {
    const next = raw.trim().toUpperCase();
    if (!next) return;
    setLookup(next);
    setCode(next);
    const preset = FLIGHT_PRESETS[next];
    if (preset) {
      setLeg(preset.leg);
      setAirline(preset.airline);
      setDepAirport(preset.dep_airport);
      setDepTime(preset.dep_time);
      setArrAirport(preset.arr_airport);
      setArrTime(preset.arr_time);
      setDuration(preset.duration);
      setGate(preset.gate);
      setSeat(preset.seat);
      setBaggage(preset.baggage);
      toast.show(`${next} (${preset.airline}) 정보를 자동 입력했어요.`, 'success');
    } else {
      setAirline(guessAirline(next));
      toast.show(`${next} 편명을 입력했어요. 출도착 정보를 확인해 주세요.`);
    }
  };

  const submit = async () => {
    const finalCode = code.trim().toUpperCase();
    if (!finalCode || !depAirport.trim() || !arrAirport.trim()) {
      toast.show('편명과 출발·도착 공항을 입력해 주세요.', 'error');
      return;
    }
    setSaving(true);
    try {
      const preset = FLIGHT_PRESETS[finalCode];
      const flight: FlightCard = {
        id: uid('fl'),
        code: finalCode,
        leg,
        airline: airline.trim(),
        dep_airport: depAirport.trim(),
        dep_time: depTime,
        arr_airport: arrAirport.trim(),
        arr_time: arrTime,
        duration: duration || preset?.duration || '직항',
        gate: gate.trim(),
        seat: seat.trim(),
        baggage: baggage.trim() || preset?.baggage || '',
        ref: ref.trim().toUpperCase(),
      };
      await onSaved([...(plan.flights ?? []), flight]);
      toast.show(`${finalCode} 항공편 카드를 추가했어요.`, 'success');
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="항공편 번호 조회 · 카드 추가"
      subtitle="편명을 조회하면 항공사·터미널·시간·수하물이 자동으로 채워져요."
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={submit}>
          {saving ? '저장 중…' : '항공편 번호 카드 등록'}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        <div className="rounded-2xl border border-brand-100 bg-brand-50/70 p-3">
          <label className="mb-1.5 block text-[11px] font-bold text-brand" htmlFor="fl-lookup">
            편명 번호 입력 시 출도착·터미널 자동 완성
          </label>
          <div className="flex gap-1.5">
            <input
              id="fl-lookup"
              className="input flex-1 py-2 font-mono uppercase"
              placeholder="예: KE723, OZ112, 7C1302"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  fill(lookup);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fill(lookup)}
              className="shrink-0 rounded-xl bg-brand px-3 py-2 text-[12px] font-bold text-white"
            >
              번호 조회
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {QUICK_FLIGHTS.map((quick) => (
              <button
                key={quick}
                type="button"
                onClick={() => fill(quick)}
                className="rounded-full border border-brand-200 bg-white px-2 py-1 text-[10px] font-bold text-ink-soft"
              >
                {quick}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <select className="input px-2 py-2.5 text-[13px]" value={leg} onChange={(e) => setLeg(e.target.value as FlightCard['leg'])} aria-label="구간">
            <option value="출국편">출국편</option>
            <option value="귀국편">귀국편</option>
            <option value="경유편">경유편</option>
          </select>
          <input className="input py-2.5 font-mono uppercase" placeholder="편명" value={code} onChange={(e) => setCode(e.target.value)} aria-label="편명" />
          <input className="input py-2.5" placeholder="항공사" value={airline} onChange={(e) => setAirline(e.target.value)} aria-label="항공사" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input className="input py-2.5" placeholder="출발 공항·터미널" value={depAirport} onChange={(e) => setDepAirport(e.target.value)} aria-label="출발 공항" />
          <input type="time" className="input py-2.5" value={depTime} onChange={(e) => setDepTime(e.target.value)} aria-label="출발 시간" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input className="input py-2.5" placeholder="도착 공항·터미널" value={arrAirport} onChange={(e) => setArrAirport(e.target.value)} aria-label="도착 공항" />
          <input type="time" className="input py-2.5" value={arrTime} onChange={(e) => setArrTime(e.target.value)} aria-label="도착 시간" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <input className="input py-2.5" placeholder="게이트" value={gate} onChange={(e) => setGate(e.target.value)} aria-label="게이트" />
          <input className="input py-2.5" placeholder="좌석" value={seat} onChange={(e) => setSeat(e.target.value)} aria-label="좌석" />
          <input className="input py-2.5 font-mono uppercase" placeholder="PNR" value={ref} onChange={(e) => setRef(e.target.value)} aria-label="예약번호" />
        </div>
        <input className="input py-2.5" placeholder="수하물 (예: 위탁 23kg · 기내 10kg)" value={baggage} onChange={(e) => setBaggage(e.target.value)} aria-label="수하물" />
        <input className="input py-2.5" placeholder="비행 시간 (예: 1시간 50분)" value={duration} onChange={(e) => setDuration(e.target.value)} aria-label="비행 시간" />
      </div>
    </Sheet>
  );
}

export function PinnedInfoCard({
  plan,
  onEdit,
  onCopy,
}: {
  plan: Plan;
  onEdit: () => void;
  onCopy: (value: string) => void;
}) {
  const list = plan.pinned_info ?? [];
  return (
    <section className="rounded-2xl border border-amber-200/80 bg-amber-50/80 p-3" aria-label="고정 공용 정보">
      <div className="mb-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[12px] font-extrabold text-amber-900">
          📌 고정 공용 정보 (탭해 복사)
        </span>
        <button type="button" onClick={onEdit} className="text-[11px] font-bold text-amber-700 underline-offset-2 active:underline">
          + 편집
        </button>
      </div>
      {list.length === 0 ? (
        <p className="text-[11px] text-amber-700/70">숙소 비번, 와이파이, 주차 정보를 고정해 두세요.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {list.map((pi) => (
            <button
              key={pi.id}
              type="button"
              onClick={() => onCopy(pi.value)}
              className="flex items-center gap-1.5 rounded-xl border border-amber-200/80 bg-white px-2.5 py-1.5 text-left text-[11px] active:bg-amber-100/60"
            >
              <span className="font-bold text-amber-800">{pi.label}</span>
              <span className="max-w-[150px] truncate font-mono text-ink-soft">{pi.value}</span>
              <Copy size={11} className="shrink-0 text-ink-faint" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function PinnedSheet({
  open,
  plan,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan;
  onClose: () => void;
  onSaved: (next: Plan['pinned_info']) => Promise<void> | void;
}) {
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const list = plan.pinned_info ?? [];

  useEffect(() => {
    if (!open) return;
    setLabel('');
    setValue('');
  }, [open]);

  const add = async () => {
    if (!label.trim() || !value.trim()) {
      toast.show('항목명과 내용을 입력해 주세요.', 'error');
      return;
    }
    await onSaved([...list, { id: uid('pi'), label: label.trim(), value: value.trim() }]);
    setLabel('');
    setValue('');
    toast.show('공용 정보를 최상단에 고정했어요.', 'success');
  };

  return (
    <Sheet open={open} onClose={onClose} title="고정 공용 정보" subtitle="일행 모두가 계속 묻는 정보를 일정 맨 위에 고정해 두세요.">
      <div className="space-y-3 pb-2">
        <div className="space-y-2">
          <input className="input" placeholder="항목명 (예: 숙소 비번, 렌터카 번호)" value={label} maxLength={20} onChange={(e) => setLabel(e.target.value)} aria-label="항목명" />
          <input className="input" placeholder="내용 (예: 1234*, 12가 3456)" value={value} maxLength={40} onChange={(e) => setValue(e.target.value)} aria-label="내용" />
          <button type="button" onClick={add} className="w-full rounded-xl bg-amber-500 py-2.5 text-[13px] font-bold text-white">
            고정 카드에 추가
          </button>
        </div>
        <div className="space-y-1.5">
          {list.map((pi) => (
            <div key={pi.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F7F8FA] px-3 py-2 text-[12px]">
              <span className="min-w-0 truncate">
                <strong>{pi.label}</strong>: {pi.value}
              </span>
              <button
                type="button"
                onClick={() => onSaved(list.filter((x) => x.id !== pi.id))}
                className="shrink-0 text-[11px] font-bold text-[#D14343]"
              >
                삭제
              </button>
            </div>
          ))}
          {list.length === 0 && <p className="py-4 text-center text-[12px] text-ink-mute">아직 고정된 정보가 없어요.</p>}
        </div>
      </div>
    </Sheet>
  );
}

export function copyValue(text: string): Promise<boolean> {
  return copyText(text);
}
