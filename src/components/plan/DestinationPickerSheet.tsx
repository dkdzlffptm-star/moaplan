import { useEffect, useState } from 'react';
import { Clock, MapPin, RotateCcw } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { findDestination, type TripDestination } from '../../data/destinations';
import { autoTitleForDestination, destinationPatch, withRo } from '../../lib/destinationGuess';
import { setDriverLang, useTranslate } from '../../lib/i18n';
import { localTimeHHMM, offsetDiffLabel, utcOffsetLabel, isValidTimeZone } from '../../lib/timezone';
import { useLocalClock } from '../../hooks/useLocalClock';
import { CURRENCY_RATES, type Plan } from '../../types';
import { DestinationChooser, type DestinationScopeChoice } from './DestinationChooser';

/**
 * 일정 안에서 목적지(나라·도시)를 고르고 바꾸는 시트.
 *
 * 일정은 이미 만들었는데 목적지를 '미정'으로 두었거나, 다른 도시로 옮기고 싶을 때 쓴다.
 * 저장하면 목적지·통화·환율·지도 범위·현지 시간대가 한 번에 바뀐다(현지 시각 배지·Day·지금 판정 포함).
 */
export function DestinationPickerSheet({
  open,
  plan,
  itemCostCount = 0,
  expenseCount = 0,
  onClose,
  onSaved,
}: {
  open: boolean;
  plan: Plan;
  /** 비용이 적힌 장소 수 — 통화가 바뀔 때 숫자를 그대로 읽는다는 것을 알린다 */
  itemCostCount?: number;
  /** 지출 건수 — 결제 당시 환율 스냅샷으로 남는다는 것을 알린다 */
  expenseCount?: number;
  onClose: () => void;
  onSaved: (plan: Plan) => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const clock = useLocalClock(30_000);
  const [scope, setScope] = useState<DestinationScopeChoice>('none');
  const [chosen, setChosen] = useState<TripDestination | null>(null);
  const [query, setQuery] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const known = findDestination(plan.destination);
    setChosen(known);
    setScope(known ? known.scope : plan.destination.trim() ? 'overseas' : 'none');
    setQuery('');
  }, [open, plan.destination]);

  /** 이미 그 도시가 목적지인가 — 같은 도시를 다시 '설정'하는 헛걸음을 막는다(v22.6). */
  const unchanged = Boolean(chosen) && plan.destination.trim() === chosen?.label;

  const choose = (dest: TripDestination) => {
    setChosen(dest);
    setScope(dest.scope);
    setQuery('');
  };

  const save = async (dest: TripDestination | null) => {
    if (saving) return;
    setSaving(true);
    try {
      const patch = destinationPatch(dest);
      // 자동으로 지은 제목('도쿄 2박 3일')이면 도시 이름도 새 도시로 바꾼다.
      const autoBefore = autoTitleForDestination(plan.destination, plan.start_date, plan.end_date);
      const autoAfter = dest ? autoTitleForDestination(dest.label, plan.start_date, plan.end_date) : '';
      if (autoAfter && plan.title.trim() === autoBefore) patch.title = autoAfter;
      const updated = await db.updatePlan(plan.id, patch);
      // 기사님께 보여주기 화면의 기본 현지어도 목적지에 맞춰 둔다(일본 → 日本語).
      if (dest?.scope === 'overseas') setDriverLang(dest.driverLang);
      onSaved(updated);
      toast.show(
        dest
          ? dest.scope === 'overseas'
            ? tr(
                `목적지를 ${withRo(dest.city)} 맞췄어요 · 현지 시간·통화도 함께 바뀌어요.`,
                `Set to ${dest.cityEn} · local time and currency followed.`,
              )
            : tr(
                `목적지를 ${withRo(dest.city)} 맞췄어요 · 원화·카카오맵으로 표시돼요.`,
                `Set to ${dest.cityEn} · shown in KRW with the Kakao map.`,
              )
          : tr('목적지를 미정으로 되돌렸어요.', 'Destination cleared.'),
        'success',
      );
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
    }
  };

  const currencyMeta = chosen ? CURRENCY_RATES[chosen.currency] : null;
  const tz = chosen?.tz ?? (chosen?.scope === 'overseas' ? '' : 'Asia/Seoul');
  /** 지금 저장돼 있는 목적지 — 아래 미리보기는 아직 저장 전에 고른 도시다. */
  const currentDest = findDestination(plan.destination);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('목적지 선택', 'Choose destination')}
      subtitle={tr(
        '도시를 고르면 현지 시간·지도·통화가 함께 맞춰져요.',
        'Pick a city and the local time, map and currency follow.',
      )}
      footer={
        <div className="space-y-1.5">
          <button
            type="button"
            className="btn-primary w-full"
            disabled={saving || !chosen || unchanged}
            onClick={() => void save(chosen)}
            data-testid="destpicker-submit"
          >
            <MapPin size={15} />{' '}
            {!chosen
              ? tr('도시 선택', 'Choose a city')
              : unchanged
                ? tr('지금 목적지예요', 'This is the current destination')
                : tr(`${withRo(chosen.city)} 설정`, `Set ${chosen.cityEn}`)}
          </button>
          {plan.destination.trim() && (
            <button
              type="button"
              className="w-full rounded-xl py-2.5 text-[12.5px] font-bold text-ink-mute active:bg-[#F7F8FA]"
              disabled={saving}
              onClick={() => void save(null)}
              data-testid="destpicker-clear"
            >
              <RotateCcw size={13} className="mr-1 inline" />
              {tr('목적지 미정으로 되돌리기', 'Clear destination')}
            </button>
          )}
        </div>
      }
    >
      <div className="space-y-3 pb-2">
        <div
          className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-xl bg-[#F7F8FA] px-3 py-2 text-[11.5px] font-semibold text-ink-soft"
          data-testid="destpicker-current"
        >
          <span className="text-[10px] font-extrabold text-ink-faint">{tr('지금 목적지', 'Current')}</span>
          <span className="text-ink">
            {currentDest ? `${currentDest.flag} ${currentDest.label}` : plan.destination.trim() ? `📍 ${plan.destination}` : tr('미정', 'Not set')}
          </span>
          <span className="text-ink-faint">·</span>
          <span>{plan.currency}</span>
        </div>

        <DestinationChooser
          scope={scope}
          onScope={(next) => {
            setScope(next);
            setChosen(null);
            setQuery('');
          }}
          value={chosen}
          onChoose={choose}
          onClear={() => {
            setChosen(null);
            setQuery('');
          }}
          query={query}
          onQuery={(next) => {
            setQuery(next);
            setChosen(null);
          }}
          testIdPrefix="destpicker"
          placeholder={{
            domestic: tr('도시 직접 입력 (예: 여수, 전주)', 'Type a city (e.g. Yeosu)'),
            overseas: tr('나라·도시 직접 입력 (예: 다낭, 타이베이, 파리)', 'Type a country or city (e.g. Da Nang)'),
          }}
          noneHint={tr(
            '도시를 고르면 현지 시간·지도·통화가 맞춰져요.',
            'Pick a city to line up local time, map and currency.',
          )}
        />

        {chosen && (
          <div
            className="rounded-2xl border border-[#DCE9FF] bg-[#F4F9FF] px-3 py-2.5 text-[11.5px] leading-relaxed text-[#1B6BE8]"
            data-testid="destpicker-preview"
          >
            <p className="flex flex-wrap items-center gap-x-1.5">
              <span className="shrink-0 text-[13px] text-ink">{chosen.flag}</span>
              <span className="font-extrabold">{chosen.countryLevel ? `${chosen.city} 전체` : chosen.city}</span>
              {currencyMeta && (
                <span className="font-semibold">
                  {currencyMeta.symbol !== chosen.currency ? `${currencyMeta.symbol} ` : ''}
                  {chosen.currency}
                </span>
              )}
              {chosen.airport && (
                <span className="text-[#1B6BE8]/70">
                  {tr('도착 공항', 'Arrival')} {chosen.airport}
                </span>
              )}
              {!chosen.airport && chosen.countryLevel && (
                <span className="text-[#1B6BE8]/70">{tr('도시를 고르면 도착 공항까지', 'Pick a city for the airport')}</span>
              )}
            </p>
            {chosen.scope === 'overseas' && isValidTimeZone(tz) ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 font-semibold">
                <Clock size={11} className="shrink-0" />
                <span>
                  {tr('현지', 'Local')} {localTimeHHMM(tz, clock)}
                </span>
                <span className="text-[#1B6BE8]/70">{utcOffsetLabel(tz, clock)}</span>
                <span className="text-[#1B6BE8]/70">· {offsetDiffLabel(tz, 'ko', clock)}</span>
              </p>
            ) : (
              <p className="mt-0.5 font-semibold text-[#1B6BE8]/80">
                {tr('국내 일정 · 카카오맵과 원화로 표시돼요.', 'Domestic plan · Kakao map and KRW.')}
              </p>
            )}
          </div>
        )}

        {chosen && chosen.currency !== plan.currency && (itemCostCount > 0 || expenseCount > 0) && (
          <div
            className="rounded-xl border border-[#F3DFB8] bg-[#FFF8EC] px-3 py-2 text-[10.5px] leading-relaxed text-[#8A5A12]"
            data-testid="destpicker-currency-note"
          >
            {itemCostCount > 0 && (
              <p>
                {tr(
                  `이미 담은 장소 ${itemCostCount}곳의 비용 숫자는 그대로 두고 새 통화로 읽어요.`,
                  `Costs on ${itemCostCount} saved places keep their numbers and will read in the new currency.`,
                )}
              </p>
            )}
            {expenseCount > 0 && (
              <p className="mt-0.5">
                {tr(
                  `지출 ${expenseCount}건은 결제 당시 환율로 남아 정산이 바뀌지 않아요.`,
                  `${expenseCount} expenses keep the rate from when they were paid, so the split does not change.`,
                )}
              </p>
            )}
          </div>
        )}

        <p className="text-[10.5px] leading-relaxed text-ink-faint">
          {tr(
            '해외 도시를 고르면 타임라인의 시간은 그 도시 현지 시각으로 읽혀요. 장소를 담다가 목적지가 정해지면 자동으로 제안해 드려요.',
            'Times on the timeline are read in the destination’s local timezone. If you add an overseas place with no destination set, we offer to match it.',
          )}
        </p>
      </div>
    </Sheet>
  );
}
