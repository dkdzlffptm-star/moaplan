import { useEffect, useState } from 'react';
import { CloudSun, RefreshCw, Settings2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { fetchWeather, type WeatherInfo } from '../../lib/weather';
import { CURRENCY_RATES, type Plan } from '../../types';
import { currencyForDestination } from '../../lib/planCurrency';
import { dataText, useTranslate } from '../../lib/i18n';

export function TravelBar({
  plan,
  onChanged,
  onPickDestination,
}: {
  plan: Plan;
  onChanged: (plan: Plan) => void;
  /** 목적지/날씨 영역을 눌렀을 때 — 일정 안에서 도시를 고르는 시트를 연다 */
  onPickDestination?: () => void;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [currency, setCurrency] = useState(plan.currency || 'JPY');
  const [rate, setRate] = useState(String(plan.exchange_rate || CURRENCY_RATES.JPY.rate));

  useEffect(() => {
    let alive = true;
    if (!plan.destination) {
      setWeather(null);
      return;
    }
    setLoading(true);
    fetchWeather(plan.destination)
      .then((info) => {
        if (alive) setWeather(info);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [plan.destination]);

  useEffect(() => {
    setCurrency(plan.currency || 'JPY');
    setRate(String(plan.exchange_rate || CURRENCY_RATES[plan.currency || 'JPY']?.rate || 1));
  }, [plan.currency, plan.exchange_rate]);

  const changeCurrency = (next: string) => {
    setCurrency(next);
    setRate(String(CURRENCY_RATES[next]?.rate ?? 1));
  };

  const save = async () => {
    const numeric = Number(rate.replace(/[^0-9.]/g, ''));
    if (!numeric || numeric <= 0) {
      toast.show(tr('환율을 숫자로 입력해 주세요.', 'Enter the rate as a number.'), 'error');
      return;
    }
    try {
      const updated = await db.updatePlan(plan.id, { currency, exchange_rate: numeric });
      onChanged(updated);
      setOpen(false);
      toast.show(tr('환율을 저장했어요.', 'Exchange rate saved.'), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    }
  };

  const symbol = CURRENCY_RATES[plan.currency]?.symbol ?? plan.currency;
  const rateLabel =
    plan.currency === 'KRW'
      ? tr('원화 사용', 'Using KRW')
      : tr(
          `1 ${plan.currency} = ${plan.exchange_rate.toLocaleString()}원`,
          `1 ${plan.currency} = ₩${plan.exchange_rate.toLocaleString('en-US')}`,
        );
  /**
   * 목적지에서 정해지는 통화와 지금 일정 통화가 다르면 한 탭으로 맞춘다.
   * (예: v22.4 이전에 '필리핀 보홀'로 만든 일정이 USD로 남아 있는 경우 → ₱ PHP)
   */
  const suggestedCurrency = currencyForDestination(plan.destination);
  const currencyMismatch =
    Boolean(plan.destination.trim()) &&
    suggestedCurrency !== plan.currency &&
    Boolean(CURRENCY_RATES[suggestedCurrency]);
  const suggestedMeta = CURRENCY_RATES[suggestedCurrency];
  const applySuggestedCurrency = async () => {
    try {
      const updated = await db.updatePlan(plan.id, {
        currency: suggestedCurrency,
        exchange_rate: suggestedMeta.rate,
        travel_mode: true,
      });
      onChanged(updated);
      setOpen(false);
      toast.show(
        tr(`통화를 ${suggestedCurrency}로 맞췄어요.`, `Currency set to ${suggestedCurrency}.`),
        'success',
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    }
  };

  return (
    <>
      <div className="mx-4 mb-1.5 flex items-center gap-2 rounded-2xl bg-white px-3 py-1.5 shadow-card">
        <button
          type="button"
          onClick={onPickDestination}
          disabled={!onPickDestination}
          aria-label={tr('목적지 선택·변경', 'Choose or change destination')}
          data-testid="travelbar-destination"
          className="flex min-w-0 items-center gap-1 text-[12.5px] text-left disabled:cursor-default"
        >
          {weather ? (
            <>
              <span className="shrink-0 text-[16px]">{weather.emoji}</span>
              <span className="shrink-0 font-extrabold text-ink">{weather.temp}°</span>
              <span className="truncate text-ink-soft">{dataText(weather.text)}</span>
              <span className="shrink-0 text-[10.5px] text-ink-faint">{dataText(weather.location)}</span>
            </>
          ) : (
            <>
              <CloudSun size={15} className="shrink-0 text-ink-faint" />
              <span className="truncate text-ink-mute">
                {loading ? tr('날씨 불러오는 중…', 'Loading weather…') : plan.destination || tr('목적지 미설정', 'No destination')}
              </span>
            </>
          )}
        </button>

        <span className="ml-auto h-6 w-px bg-[#EEF1F5]" />

        <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1 text-[12px] font-semibold text-ink-soft">
          <span className="text-ink-faint">{symbol}</span>
          {rateLabel}
          <Settings2 size={12} className="text-ink-faint" />
        </button>
        {currencyMismatch && (
          <button
            type="button"
            onClick={() => void applySuggestedCurrency()}
            className="shrink-0 rounded-full border border-[#DCE9FF] bg-[#F4F9FF] px-2 py-[3px] text-[10.5px] font-extrabold text-brand"
            data-testid="travelbar-currency-fix"
            title={tr(
              `목적지 통화 ${suggestedMeta.label}로 바꾸기`,
              `Switch to ${suggestedMeta.label}`,
            )}
          >
            {tr(`${suggestedMeta.symbol} ${suggestedCurrency}로`, `Use ${suggestedCurrency}`)}
          </button>
        )}
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={tr('환율 직접 설정', 'Set the exchange rate')}
        subtitle={tr('여행지 통화를 고르고 오늘 환율로 맞춰 두세요.', 'Pick the local currency and set today’s rate.')}
        footer={
          <button type="button" className="btn-primary" onClick={save}>
            <RefreshCw size={15} /> {tr('환율 저장', 'Save rate')}
          </button>
        }
      >
        <div className="space-y-4 pb-2">
          {currencyMismatch && (
            <div
              className="rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] p-3 text-[11.5px] leading-relaxed text-[#1B6BE8]"
              data-testid="travelbar-currency-mismatch"
            >
              <p className="font-extrabold">
                {tr(
                  `이 일정 목적지(${plan.destination})의 통화는 ${suggestedCurrency}예요.`,
                  `This trip's destination uses ${suggestedCurrency}.`,
                )}
              </p>
              <p className="mt-0.5">
                {tr(
                  `${suggestedMeta.label} ${suggestedMeta.symbol}${suggestedCurrency} · 1 ${suggestedCurrency} = ${suggestedMeta.rate.toLocaleString()}원로 맞춰 둘까요?`,
                  `${suggestedMeta.label} · 1 ${suggestedCurrency} = ₩${suggestedMeta.rate.toLocaleString('en-US')}`,
                )}
              </p>
              <button
                type="button"
                onClick={() => void applySuggestedCurrency()}
                className="mt-2 w-full rounded-lg bg-brand px-3 py-2 text-[12px] font-bold text-white"
                data-testid="travelbar-currency-apply"
              >
                {tr(`${suggestedMeta.symbol} ${suggestedCurrency}로 맞추기`, `Use ${suggestedCurrency}`)}
              </button>
            </div>
          )}
          <div>
            <label className="label" htmlFor="travel-currency">
              {tr('통화', 'Currency')}
            </label>
            <select id="travel-currency" className="input" value={currency} onChange={(e) => changeCurrency(e.target.value)}>
              {Object.entries(CURRENCY_RATES).map(([code, info]) => (
                <option key={code} value={code}>
                  {code} · {info.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="travel-rate">
              {tr(`1 ${currency} = ? 원`, `1 ${currency} = ? KRW`)}
            </label>
            <input
              id="travel-rate"
              className="input text-right"
              inputMode="decimal"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
              {tr(
                '예) 100엔이 940원이면 1 JPY = 9.4원으로 입력하세요. 예상 비용은 원화로 표시돼요.',
                'e.g. if 100 JPY is ₩940, enter 9.4. Estimated costs show in KRW.',
              )}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F8FA] p-3 text-[11.5px] leading-relaxed text-ink-mute">
            {tr(
              '환율은 자동 갱신되지 않아요. 출발 전 실제 환율로 한 번 더 확인해 주세요.',
              'The rate does not update automatically — check the real rate before you go.',
            )}
          </div>
        </div>
      </Sheet>
    </>
  );
}
