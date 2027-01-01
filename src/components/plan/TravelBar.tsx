import { useEffect, useState } from 'react';
import { Calculator, Clock, CloudSun, RefreshCw, Settings2 } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { QuickFxSheet } from './QuickFxSheet';
import { useToast } from '../ui/Toast';
import { db } from '../../services/db';
import { forecastForDate, slimWeatherText, tempRange, weatherStaleAgo, weatherStaleLabel, type ForecastInfo } from '../../lib/weather';
import {
  clearManualRate,
  formatRate,
  formatRateExact,
  getRate,
  getRateInfo,
  rateDateLabel,
  ratePairLabel,
  setManualRate,
} from '../../lib/exchangeRates';
import { usePlanRate } from '../../lib/useLiveRates';
import { CURRENCY_RATES, type Plan } from '../../types';
import { currencyForDestination } from '../../lib/planCurrency';
import { dataText, getLang, useTranslate } from '../../lib/i18n';
import { addDays, diffDays, formatShort, todayISO } from '../../lib/date';
import {
  destinationCityLabel,
  localTimeHHMM,
  localTodayISO,
  offsetDiffLabel,
  planDestinationLabel,
  planTimezone,
} from '../../lib/timezone';
import { useLocalClock } from '../../hooks/useLocalClock';

export function TravelBar({
  plan,
  onChanged,
  onPickDestination,
  forecast,
  day = 1,
  allDays = true,
  showLocalTime = false,
  compact = false,
}: {
  plan: Plan;
  onChanged: (plan: Plan) => void;
  /** 목적지/날씨 영역을 눌렀을 때 — 일정 안에서 도시를 고르는 시트를 연다 */
  onPickDestination?: () => void;
  /** 일정 화면이 받아 둔 현재 날씨 + 16일 예보 */
  forecast?: ForecastInfo | null;
  /** 지금 보고 있는 Day (1부터) */
  day?: number;
  /** '전체' 탭을 보고 있는가 — 이때는 날짜별 예보 대신 현재 날씨를 보여 준다 */
  allDays?: boolean;
  /** 해외 일정 — 여행지 현지 시각을 같은 줄 첫 칩으로 보여 준다 */
  showLocalTime?: boolean;
  /** v23.150 ② — 랜드마크 1탭 직후(05h) 상단 적재 완화: 현지 시각·날씨·환율을 한 줄 슬림 띠로. */
  compact?: boolean;
}) {
  const tr = useTranslate();
  const toast = useToast();
  const clock = useLocalClock(30_000);
  const planTz = planTimezone(plan);
  const planToday = localTodayISO(planTz, clock);
  const cityLabel = destinationCityLabel(plan.destination, plan.destination_meta);
  const fx = usePlanRate(plan);
  const [open, setOpen] = useState(false);
  /**
   * v23.83 ① — 칩 줄이 가로 스크롤에서 **줄바꿈**으로 바뀌어(v23.28 의 페이드·스크롤 판정) 더 볼 칩을 가리던
   * 가장자리 흐림과 ResizeObserver/MutationObserver 배선을 함께 걷어냈다. 넘치는 칩은 둘째 줄로 내려간다.
   */
  /** 1초 환율 계산기 — 환율 칩을 눌러 열린다(설정은 옆 톱니바퀴로 그대로). */
  const [fxOpen, setFxOpen] = useState(false);
  const [currency, setCurrency] = useState(plan.currency || 'JPY');
  const [rate, setRate] = useState(formatRate(fx.rate));

  useEffect(() => {
    setCurrency(plan.currency || 'JPY');
  }, [plan.currency]);

  useEffect(() => {
    setRate(formatRate(fx.rate));
  }, [fx.rate, currency]);

  /* v23.99 ② — 무료 날씨 API 실패(failed) 때는 추정값을 실시간처럼 보여 주지 않고 안내 문구로 바꾼다. */
  const weatherFailed = Boolean(forecast?.failed);
  const weather = weatherFailed ? null : forecast?.current ?? null;
  /* v23.187 ② — 낮 '흐림'구름(☁️)·안개(🌫️)는 옅은 이모지가 흰 카드에 묻혀 보이던 지적(Gemini) → 슬림 띠 이모지 뒤에 칩을 깔아 대비를 올린다.
     v23.187 ② — 남색(#33475E) 칩이 밤 남색 알약(#26364D)과 비슷해 낮/밤 구분이 약하던 지적 → 중간 톤 회청색(#64748B)으로 분리한다. */
  const weatherCloudChip = Boolean(weather && !weather.night && (weather.emoji === '☁️' || weather.emoji === '🌫️'));
  /* v23.187 ③ — 낮 비·이슬비·눈(🌧️·🌦️·🌨️·❄️)도 옅은 하늘색 그림이라 흰 카드에서 묻힌다(낮 '강한 비' 지적).
     흐름·안개의 회청색 칩(#64748B)과 구분되는 짙은 파랑 칩(#3D6EA8)을 깔아 글리프 대비를 올린다. */
  const weatherWetChip = Boolean(weather && !weather.night && (weather.emoji === '🌧️' || weather.emoji === '🌦️' || weather.emoji === '🌨️' || weather.emoji === '❄️'));
  const weatherDayChip = weatherCloudChip || weatherWetChip;
  /* v23.187 ③ — 밤 남색 알약(#26364D) 위 구름·비 그림(중간 회색)이 어둡게 깔리던 지적(밤 '흐림')
     → 달(🌙)을 제외한 밤 그림에 밝기 필터를 얹어 어두운 남색 위에서도 또렷하게 읽힌다. */
  const weatherNightDimGlyph = Boolean(weather && weather.night && weather.emoji !== '🌙');
  /* v23.101 ② — 실패해도 마지막 성공 값(갱신 시각 포함)이 있으면 칩을 비우지 않고 그 값을 보여 준다. */
  const stale = weatherFailed ? forecast?.lastGood ?? null : null;
  const selectedDate = !allDays && day >= 1 ? addDays(plan.start_date, day - 1) : null;
  const dayForecast = selectedDate ? forecastForDate(forecast ?? null, selectedDate) : null;
  const startIn = plan.start_date ? diffDays(todayISO(), plan.start_date) : 0;
  const hasForecastRange = Boolean(forecast?.days?.length);
  /**
   * v23.156 ② — 슬림 띠(05h)는 지금 날씨(forecast.current)만 한 줄로 보여 준다.
   * 선택한 날(또는 출발일)이 Open-Meteo 16일 예보 범위 밖이면 그 기온이 '그날 예보'처럼 읽힐 수 있어
   * (예: 출발 D-20 일정의 6° 구름 조금) 짧은 '현재' 표기를 붙인다.
   */
  const compactWeatherNow = hasForecastRange && (selectedDate ? !dayForecast : startIn > 15);
  /** v23.170 ④ — 비압축 띠의 '출발 D-N · 예보 밖' 칩과 같은 조건(선택한 날짜가 16일 예보 범위 밖). 슬림 띠에서는 '현재' 자리에 '예보 밖'을 쓴다. */
  const outOfForecastNote = Boolean(selectedDate && hasForecastRange && !dayForecast);

  const changeCurrency = (next: string) => {
    setCurrency(next);
    setRate(formatRate(getRateInfo(next).rate));
  };

  const save = async () => {
    const numeric = Number(rate.replace(/[^0-9.]/g, ''));
    if (!numeric || numeric <= 0) {
      toast.show(tr('환율을 숫자로 입력해 주세요.', 'Enter the rate as a number.'), 'error');
      return;
    }
    try {
      const updated = await db.updatePlan(plan.id, { currency, exchange_rate: numeric });
      // 사용자가 직접 넣은 값은 기기에 남겨 두고, 실시간 환율이 덮어쓰지 않게 한다.
      setManualRate(plan.id, currency, numeric);
      onChanged(updated);
      setOpen(false);
      toast.show(
        tr(`1 ${currency} = ${formatRate(numeric)}원으로 저장했어요.`, `Saved 1 ${currency} = ₩${formatRate(numeric)}.`),
        'success',
      );
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    }
  };

  const useLiveRate = () => {
    clearManualRate(plan.id, plan.currency);
    setRate(formatRate(getRateInfo(plan.currency).rate));
    toast.show(tr('참고 환율로 되돌렸어요.', 'Back to the reference rate.'), 'success');
  };

  const symbol = CURRENCY_RATES[plan.currency]?.symbol ?? plan.currency;
  /**
   * 환율 칩 문구 — 칩 줄 오른쪽에서 잘리지 않게 짧게 쓴다(v23.29).
   * 엔·동처럼 1단위가 20원 미만인 통화는 100단위로 보여 준다(여행지 가격표가 100·1000 단위라 더 유용).
   * v23.31: 100단위 값을 정수로 반올림하지 않고 소수 둘째 자리까지 적어, 표시한 환율로
   * 실제 환산이 그대로 재현되게 한다(`¥100 = 821.89원` → 30,000엔 = 246,567원).
   * 예: `¥ 100 = 821.89원`, `$ 1 = 1,380.41원`.
   */
  const rateUnit = plan.currency !== 'KRW' && fx.rate > 0 && fx.rate < 20 ? 100 : 1;
  const rateLabel =
    plan.currency === 'KRW'
      ? tr('원화 사용', 'Using KRW')
      : tr(
          `${rateUnit} = ${formatRateExact(fx.rate * rateUnit)}원`,
          `${rateUnit} = ₩${formatRateExact(fx.rate * rateUnit)}`,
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
  const suggestedRate = getRateInfo(suggestedCurrency).rate;
  const applySuggestedCurrency = async () => {
    try {
      const updated = await db.updatePlan(plan.id, {
        currency: suggestedCurrency,
        exchange_rate: getRate(suggestedCurrency),
        travel_mode: true,
      });
      clearManualRate(plan.id, suggestedCurrency);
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

  const rateBadge =
    fx.source === 'live'
      ? tr('참고', 'Ref.')
      : fx.source === 'manual'
        ? tr('직접 입력', 'Custom')
        : '';

  /**
   * 여행 모드 OFF — 해외 일정이라도 현지 시각만 남기고 날씨·환율은 접는다(v23.25).
   * (일상 약속에 환율 칩이 붙어 있으면 여행 화면처럼 보인다.)
   */
  if (!plan.travel_mode) {
    if (!showLocalTime) return null;
    return (
      <div className="mx-4 mb-1.5 flex" data-testid="travelbar">
        <span
          className="flex items-center gap-1 rounded-full bg-[#F2F7FF] px-2.5 py-1 text-[12px] text-ink-soft"
          data-testid="plan-local-time"
          title={`${planTz} · ${cityLabel} · ${offsetDiffLabel(planTz, getLang(), clock)}`}
        >
          <Clock size={11} className="shrink-0 text-brand" />
          <span className="whitespace-nowrap font-extrabold text-ink" data-testid="plan-local-time-value">
            {tr('현지', 'local')} {localTimeHHMM(planTz, clock)}
          </span>
        </span>
      </div>
    );
  }

  return (
    <>
      {/* 현지 시각 · 날씨 · 환율 · 예보를 한 줄 가로 스크롤 칩으로 모은다 — 타임라인 카드가 첫 화면에 더 들어온다.
          v23.28: 오른쪽이 잘린 것처럼 보이지 않게, 더 볼 칩이 있을 때만 가장자리에 흐림(fade)을 준다. */}
      {/* v23.150 ② — 랜드마크 1탭 직후 05h 상단 적재 높이 완화: 칩 2줄 카드(96px) → 한 줄 슬림 띠(30px).
          현지 시각 · 날씨 · 환율의 같은 정보(testid 유지)를 배경·여백만 걷어 한 줄에 놓는다.
          넘치면 날씨 글자만 말줄임(현지 시각·환율은 고정). 설정 톱니·D-day 칩·예보 칩은 배너를 닫으면 돌아온다. */}
      {!compact ? (
      <div className="mx-4 mb-2 rounded-[18px] border border-[#E9EDF2] bg-white px-2 py-1.5 shadow-card" data-testid="travelbar">
        <div className="relative">
        {/*
         * v23.83 ① — 칩 줄을 가로 스크롤에서 **줄바꿈**으로 바꾼다(외부 평가 실측: 오른쪽 '참고' 배지가 컨테이너 밖에서
         * 잘려 보였다). 12px 로 키운 환율 캡슐이 390px 한 줄을 넘기면서 스크롤 끝 칩이 중간에서 잘렸는데, 넘치는 칩을
         * 둘째 줄로 내리면 390·360px 모두 잘림이 0 이 된다. 칩 순서·문구·testid·페이드 요소는 그대로다.
         */}
        <div
          className="flex flex-wrap items-center gap-x-1.5 gap-y-1"
          data-testid="travelbar-row"
        >
          {showLocalTime && (
            <span
              className="flex shrink-0 items-center gap-1 rounded-full bg-[#EEF5FF] px-2.5 py-1 text-[12px] text-ink-soft"
              data-testid="plan-local-time"
              title={`${planTz} · ${cityLabel} · ${offsetDiffLabel(planTz, getLang(), clock)}`}
            >
              <Clock size={11} className="shrink-0 text-brand" />
              {/* 목적지 줄에 이미 도시가 있어, 여기서 또 쓰지 않는다 — 상단 200px 안 '오사카' 반복(v23.29). */}
              <span className="whitespace-nowrap font-extrabold text-ink" data-testid="plan-local-time-value">
                {tr('현지', 'local')} {localTimeHHMM(planTz, clock)}
              </span>
              {/* v23.176 ② — Q3: 시차를 title 에만 두지 않고 03d 첫 칩에 상시 보인다(예: '현지 07:22 · 한국보다 1시간 빠름'). */}
              <span className="whitespace-nowrap font-semibold text-ink-soft" data-testid="plan-local-time-offset">
                · {offsetDiffLabel(planTz, getLang(), clock)}
              </span>
              {planToday !== localTodayISO(undefined, clock) && (
                <span className="tnum shrink-0 text-ink-faint">{formatShort(planToday)}</span>
              )}
            </span>
          )}
          <button
            type="button"
            onClick={onPickDestination}
            disabled={!onPickDestination}
            aria-label={tr('목적지 선택·변경', 'Choose or change destination')}
            data-testid="travelbar-destination"
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full py-1 text-[12.5px] text-left disabled:cursor-default"
          >
            {weather ? (
              <>
                {/* v23.164 ⑤ — 슬림 띠(05h)와 같은 '현재' 표기 — 선택한 날이 16일 예보 범위 밖일 때 지금 날씨임을 두 띠에서 같게 말한다(03d '예보 밖' 안내와 짝). */}
                {compactWeatherNow && (
                  <span
                    className="shrink-0 whitespace-nowrap text-[12px] font-bold text-ink-faint"
                    data-testid="travelbar-weather-now"
                    title={tr('예보가 아니라 지금 이곳 날씨예요', 'Current weather here — not a forecast for that day')}
                  >
                    {tr('현재', 'Now')}
                  </span>
                )}
                {/* v23.175 ① — 밤(현지 is_day=0)이면 달 아이콘에 옅은 그림자를 더해 흰 배경 대비를 올리고 '현지 밤'을 title 로 알린다. */}
                {/* v23.175 ④ — 밤(현지 is_day=0) 이슬비 아이콘(🌧️)이 흰 배경에 묻히던 지적(Gemini·Haiku):
                    밤 아이콘을 짙은 남색 알약 위에 올려 또렷하게 하고, 터치 화면에서도 보이도록 '밤' 눈표기를 붙인다. */}
                <span
                  className={`shrink-0 text-[15px] ${weather.night ? 'rounded-full bg-[#26364D] px-[5px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)]' : ''}`}
                  data-testid="travelbar-weather-emoji-lg"
                  data-night={weather.night ? '1' : '0'}
                  title={weather.night ? tr('현지 밤', 'Night here') : undefined}
                >
                  {weather.emoji}
                </span>
                {weather.night && (
                  <span
                    className="shrink-0 rounded-full bg-[#EEF2F8] px-1 py-[1px] text-[12px] font-bold leading-none text-ink-soft"
                    data-testid="travelbar-weather-night"
                    aria-label={tr('현지 밤', 'Night here')}
                  >
                    {tr('밤', 'Night')}
                  </span>
                )}
                <span className="shrink-0 font-extrabold text-ink">{weather.temp}°</span>
                <span className="max-w-[92px] truncate text-ink-soft">{dataText(weather.text)}</span>
                {/* 날씨 위치가 목적지와 같으면 생략 — 같은 줄에서 도시명이 세 번 반복되던 문제(v23.29). */}
                {dataText(weather.location) && dataText(weather.location) !== cityLabel && (
                  <span className="shrink-0 text-[12px] text-ink-faint">{dataText(weather.location)}</span>
                )}
              </>
            ) : stale ? (
              /* v23.101 ② — 지금 날씨를 못 불러왔지만 마지막 성공 값이 있으면 시각과 함께 보여 준다. */
              <span
                className="flex min-w-0 items-center gap-1"
                data-testid="travelbar-weather-stale-chip"
                title={tr(
                  `지금 날씨를 불러오지 못해 마지막 성공 값을 보여 줘요 — ${weatherStaleLabel(stale, Date.now(), false)}`,
                  `Live weather failed — showing the last good reading · ${weatherStaleLabel(stale, Date.now(), true)}`,
                )}
              >
                <span className="shrink-0 text-[15px]">{stale.emoji}</span>
                <span className="shrink-0 font-extrabold text-ink">{stale.temp}°</span>
                <span className="max-w-[72px] truncate text-ink-soft">{dataText(stale.text)}</span>
                <span
                  className="shrink-0 whitespace-nowrap rounded-full bg-[#FFF3D6] px-1.5 py-[1px] text-[12px] font-bold text-[#7A5A12]"
                  data-testid="travelbar-weather-stale"
                >
                  {tr(`${weatherStaleAgo(stale.at, Date.now(), false)} 기준`, `${weatherStaleAgo(stale.at, Date.now(), true)}`)}
                </span>
              </span>
            ) : (
              <>
                <CloudSun size={14} className="shrink-0 text-ink-faint" />
                <span className="max-w-[160px] truncate text-ink-mute">
                  {forecast === undefined
                    ? tr('날씨 불러오는 중…', 'Loading weather…')
                    : weatherFailed
                      ? tr('날씨 연결이 안 돼요', 'Weather connection is down')
                      : planDestinationLabel(plan) || tr('목적지 미설정', 'No destination')}
                </span>
              </>
            )}
          </button>

          {/* 환율 칩 — 본문을 누르면 1초 계산기, 톱니바퀴를 누르면 기존 환율 설정. */}
          <span className="flex shrink-0 items-center rounded-full bg-[#F2F5F9] pl-1.5" data-testid="travelbar-fx">
            <button
              type="button"
              onClick={() => (plan.currency === 'KRW' ? setOpen(true) : setFxOpen(true))}
              className="flex min-h-[32px] items-center gap-1 rounded-full py-1 pr-1 text-[12px] font-semibold text-ink-soft active:bg-white"
              data-testid="travelbar-rate"
              aria-label={
                plan.currency === 'KRW'
                  ? tr('환율 설정 열기', 'Open exchange rate settings')
                  : tr('1초 환율 계산기 열기', 'Open the quick converter')
              }
            >
              <span className="text-ink-faint">{symbol}</span>
              {rateLabel}
              {rateBadge && (
                <span
                  className={`rounded-full px-1.5 py-[1px] text-[12px] font-extrabold ${
                    fx.source === 'live' ? 'bg-[#E8F7EF] text-[#0B6E3B]' : 'bg-[#FFF4E5] text-[#9C5F00]'
                  }`}
                  data-testid="travelbar-rate-source"
                >
                  {rateBadge}
                </span>
              )}
              {plan.currency !== 'KRW' && <Calculator size={12} className="text-brand" />}
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint active:bg-white"
              data-testid="travelbar-rate-settings"
              aria-label={tr('환율 설정·직접 입력', 'Exchange rate settings')}
              title={tr('환율 설정', 'Exchange rate settings')}
            >
              <Settings2 size={12} />
            </button>
          </span>
          {currencyMismatch && (
            <button
              type="button"
              onClick={() => void applySuggestedCurrency()}
              className="shrink-0 rounded-full border border-[#DCE9FF] bg-[#F4F9FF] px-2 py-[3px] text-[12px] font-extrabold text-brand"
              data-testid="travelbar-currency-fix"
              title={tr(`목적지 통화 ${suggestedMeta.label}로 바꾸기`, `Switch to ${suggestedMeta.label}`)}
            >
              {tr(`${suggestedMeta.symbol} ${suggestedCurrency}로`, `Use ${suggestedCurrency}`)}
            </button>
          )}
          {/* 선택한 Day의 예보 — 같은 줄 끝 칩으로 붙여 두 번째 줄을 만들지 않는다. */}
          {dayForecast ? (
            <span
              className="flex shrink-0 items-center gap-1 rounded-full bg-[#F7F8FA] px-2 py-1 text-[12px] font-semibold text-ink-mute"
              data-testid="travelbar-forecast"
            >
              <span className="whitespace-nowrap text-ink-faint">
                {tr(`Day ${day}`, `Day ${day}`)} {tr('예보', 'forecast')}
              </span>
              <span className="text-[12px]">{dayForecast.emoji}</span>
              <span className="tnum whitespace-nowrap font-extrabold text-ink">{tempRange(dayForecast)}</span>
              {(dayForecast.precip >= 20 || [51, 53, 55, 61, 63, 65, 71, 73, 75, 80, 81, 82, 95].includes(dayForecast.code)) && (
                <span className="tnum whitespace-nowrap text-brand">{tr(`비 ${dayForecast.precip}%`, `rain ${dayForecast.precip}%`)}</span>
              )}
            </span>
          ) : weather ? (
            <span
              className="shrink-0 whitespace-nowrap rounded-full bg-[#E5EDF6] px-2 py-1 text-[12px] font-semibold text-[#3B4A5A] ring-1 ring-inset ring-[#C9D6E6]"
              data-testid="travelbar-weather-note"
              /* v23.83 ① 보정 — 범위 밖 안내는 title 만 두면 모바일에서 볼 수 없다(교차검증 [상]).
                 화면에는 짧게 '· 예보 밖' 만 남기고, 긴 설명은 aria-label·title 로 함께 둔다. */
              aria-label={
                selectedDate && hasForecastRange
                  ? tr('선택한 날짜가 16일 예보 범위 밖이에요', 'That date is beyond the 16-day forecast')
                  : undefined
              }
              title={
                selectedDate && hasForecastRange
                  ? tr('선택한 날짜가 16일 예보 범위 밖이에요', 'That date is beyond the 16-day forecast')
                  : undefined
              }
            >
              {startIn > 0 ? tr(`출발 D-${startIn}`, `D-${startIn} to go`) : tr('현지 현재 날씨', 'Local weather now')}
              {selectedDate && hasForecastRange ? tr(' · 예보 밖', ' · past forecast') : ''}
            </span>
          ) : null}
        </div>
        {/* v23.176 ② — Q3: 선택한 Day 가 16일 예보 범위 밖이면 왜 '예보 밖'인지·언제부터 열리는지 한 줄로 알린다(03d). */}
        {outOfForecastNote && (
          <p
            className="mt-1.5 px-1 pb-0.5 text-[12px] leading-snug text-ink-soft"
            data-testid="travelbar-forecast-range-note"
          >
            {tr(
              '여행일 예보는 출발 16일 전부터 열려요 · 지금은 현재 날씨만 보여요',
              'Trip-day forecasts open 16 days before departure — showing current weather for now',
            )}
          </p>
        )}
        </div>
      </div>
      ) : (
          /* v23.177 ⑤ — '예보 밖' 알약 좌우 여백을 px-0.5→px-1 로 넓히고, 360 한 줄 여유를 카드 좌우 패딩 px-2→px-1.5 에서 만든다. */
          <div className="mx-4 mb-1 flex items-center overflow-hidden rounded-[14px] border border-[#E9EDF2] bg-white px-1.5 py-1 shadow-card max-[380px]:px-0.5"
          data-testid="travelbar"
          data-compact="1"
        >
          {/* v23.172 ② — '현재' 표기를 예보 범위 밖 일정에도 되살리면서(아래) 360px 한 줄에 여백을 만들기 위해
              슬림 띠 안쪽 간격만 촘촘하게 조정(px 2.5→2 · gap 1→0.5 · 참고 배지 px 1.5→1 · ≤380 시계 아이콘 숨김). */}
          <div className="flex min-w-0 flex-1 items-center gap-x-0.5 whitespace-nowrap text-[12px] leading-4" data-testid="travelbar-row">
            {showLocalTime && (
              <span
                className="flex shrink-0 items-center gap-0.5 text-ink-soft"
                data-testid="plan-local-time"
                title={`${planTz} · ${cityLabel} · ${offsetDiffLabel(planTz, getLang(), clock)}`}
              >
                <Clock size={11} className="shrink-0 text-brand max-[380px]:hidden" />
                <span
                  className="whitespace-nowrap font-extrabold text-ink"
                  data-testid="plan-local-time-value"
                  aria-label={`${tr('현지', 'local')} ${localTimeHHMM(planTz, clock)}`}
                >
                  {/* v23.175 ③ — 슬림 띠 한 줄에 날씨 상태 문구('이슬비')를 되살리기 위해 '현지' 낱말을 덜어 낸다.
                      현지 시각이라는 뜻은 title(시간대·도시)과 aria-label 이 그대로 맡는다. */}
                  {localTimeHHMM(planTz, clock)}
                </span>
              </span>
            )}
            <button
              type="button"
              onClick={onPickDestination}
              disabled={!onPickDestination}
              aria-label={tr('목적지 선택·변경', 'Choose or change destination')}
              data-testid="travelbar-destination"
              className="flex min-w-0 shrink items-center gap-x-0.5 overflow-hidden text-[12px] text-left disabled:cursor-default max-[380px]:gap-x-px"
            >
              {weather ? (
                <>
                  {/* v23.170 ④ — 05h 슬림 띠에 '참고'·'예보 밖' 표기 보강(디자인·UI 개편 38탄 · Gemini).
                      비압축 띠(03d)는 '현재' 라벨 + '출발 D-21 · 예보 밖' 칩 + 환율 '참고' 배지를 보여 주는데,
                      슬림 띠(05h)만 셋이 빠져 있었다.
                      v23.172 ② — 예보 범위 밖에서 '현재' 자리에 '예보 밖'을 쓴 탓에 '현재' 표기가 사라졌다(Gemini: 05h '현재' 부재).
                      이제 범위 밖에서도 '현재'(지금 날씨)를 함께 보여 주고 '· 예보 밖'(그날 예보가 아니라 범위 밖)은 그대로 둔다. */}
                  {compactWeatherNow && (
                    <span
                      /* v23.181 ② — 360px 슬림 띠에서 '현재' 글자와 밤 달 알약이 1px 로 밀착했다(Gemini 지적) → 오른쪽 여백 2px(mr-0.5).
                         부모 gap(390 2px · ≤380 1px)에 더해져 390 4px · 360 3px 이 된다.
                         v23.187 ③ — 360 에서 '현재'↔달이 여전히 좁다는 지적 → ≤380 은 mr-1(4px + gap 1 = 5px).
                         폭은 카드 좌우 패딩(px-1.5→≤380 px-0.5)과 밤 알약 안쪽 여백으로 마련한다(v23.187 실측: 시각 숫자 폭 변동에도 여백 ≥8 유지). */
                      className="mr-0.5 shrink-0 whitespace-nowrap text-[12px] font-bold leading-4 text-ink-faint max-[380px]:mr-1"
                      data-testid="travelbar-weather-now"
                      title={tr('예보가 아니라 지금 이곳 날씨예요', 'Current weather here — not a forecast for that day')}
                    >
                      {tr('현재', 'Now')}
                    </span>
                  )}
                  {/* v23.175 ① — 밤(현지 is_day=0)이면 달 아이콘 + 옅은 그림자(대비) + title '현지 밤' — 05h·03d 공통.
                      v23.187 ② — 슬림 띠(05h) 밤 아이콘에 '밤' 글자를 함께 넣어(남색 알약) 모양만으로 구분하던 것을 글자로도 알리고,
                      낮 '흐림' 구름(☁️)은 회청색 칩으로 대비를 보강한다.
                      v23.187 ③ — 낮 비·눈은 짙은 파랑 칩(#3D6EA8), 밤 구름·비 그림은 밝기 필터로 남색 알약 위 대비를 올리고
                      ≤380 밤 알약 안쪽 여백을 2→3px 로 늘린다. v23.193 ④ — 360px '밤' 글자 우측 근접(Gemini) → 기본 3px · ≤380 4px.
                      v23.193 ② — 390px(19번 컷)에서도 '밤' 글자가 알약 오른쪽에 붙어 보였다 → 기본도 3→4px(≤380 과 같은 4px). */}
                  <span
                    className={`shrink-0 text-[12px] leading-none ${weather.night ? 'inline-flex items-center gap-px rounded-full bg-[#26364D] px-[4px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.45)] max-[380px]:gap-0 max-[380px]:px-[4px]' : weatherDayChip ? (weatherWetChip ? 'inline-flex items-center rounded-full bg-[#3D6EA8] px-[2px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)] max-[380px]:px-[1px]' : 'inline-flex items-center rounded-full bg-[#64748B] px-[2px] py-[1px] text-white drop-shadow-[0_1px_1px_rgba(15,23,42,0.35)] max-[380px]:px-[2px]') : ''}`}
                    data-testid="travelbar-weather-emoji"
                    data-night={weather.night ? '1' : '0'}
                    data-cloud-chip={weatherCloudChip ? '1' : '0'}
                    data-wet-chip={weatherWetChip ? '1' : '0'}
                    title={weather.night ? tr('현지 밤', 'Night here') : undefined}
                  >
                    <span aria-hidden="true" data-testid="travelbar-weather-glyph" className={weatherNightDimGlyph ? 'inline-block brightness-[1.8] saturate-[0.75]' : undefined}>{weather.emoji}</span>
                    {weather.night && (
                      <span className="text-[12px] font-extrabold leading-none" data-testid="travelbar-weather-night-label">
                        {tr('밤', 'Night')}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-extrabold text-ink">{weather.temp}°</span>
                  {/* v23.175 ③ — 42탄에서 '현재'가 붙는 예보 범위 밖 일정의 상태 문구('이슬비')를 숨겼더니
                      05h 만 '현재 4° 예보 밖'으로 03d 와 달라졌다(Gemini: 상태 문구 상실 · '중간').
                      문구를 되살리고, 슬림 띠 시각의 '현지' 낱말을 덜어 한 줄에 넣는다(↳ 위 plan-local-time-value). */}
                  <span
                    className="min-w-0 truncate text-ink-soft"
                    data-testid="travelbar-weather-text"
                    title={dataText(weather.text)}
                    aria-label={
                      slimWeatherText(dataText(weather.text)) !== dataText(weather.text)
                        ? dataText(weather.text)
                        : undefined
                    }
                  >
                    {/* v23.180 ① — 슬림 띠(05h)는 4자 이상 상태 문구를 짧게('구름 조금'→'구름' · '대체로 맑음'→'맑음') 보여
                        날씨→환율 여백 ≥8px · 말줄임 0을 지킨다. 전체 문구는 title·aria-label 에 그대로 둔다. */}
                    {slimWeatherText(dataText(weather.text))}
                  </span>
                  {outOfForecastNote && (
                    /* v23.175 ④ — '4° · 예보 밖'이 기온과 한 덩어리로 붙어 읽히던 지적(Gemini: 03d 와 불일치):
                       03d 의 '예보 밖' 알약과 같은 모양의 작은 칩으로 갈라 붙인다(≤340 은 함께 숨김).
                       v23.175 ③ — #F2F5F9 바탕이 흰 카드에 묻혀 평문처럼 보이던 지적(Gemini: 대비 옅음) →
                       바탕을 한 단계 진한 푸른 회색(#E1E9F3)으로, 글자를 #334155 로 올리고 옅은 테두리 링을 더한다(대비 8:1 이상). */
                    <span
                      className="shrink-0 whitespace-nowrap rounded-full bg-[#E1E9F3] px-1 py-[1px] text-[12px] font-bold leading-tight text-[#334155] ring-1 ring-inset ring-[#C2D1E3] max-[340px]:hidden"
                      data-testid="travelbar-weather-out"
                      title={tr('선택한 날짜가 16일 예보 범위 밖이라 지금 이곳 날씨를 보여 줘요', 'That date is beyond the 16-day forecast — showing current weather here')}
                    >
                      {tr('예보 밖', 'Out of forecast')}
                    </span>
                  )}
                </>
              ) : stale ? (
                <span className="flex min-w-0 items-center gap-1" data-testid="travelbar-weather-stale-chip">
                  <span className="shrink-0 text-[13px]">{stale.emoji}</span>
                  <span className="shrink-0 font-extrabold text-ink">{stale.temp}°</span>
                  <span className="truncate text-ink-soft">{dataText(stale.text)}</span>
                </span>
              ) : (
                <>
                  <CloudSun size={13} className="shrink-0 text-ink-faint" />
                  <span className="truncate text-ink-mute">
                    {forecast === undefined
                      ? tr('날씨 불러오는 중…', 'Loading weather…')
                      : weatherFailed
                        ? tr('날씨 연결이 안 돼요', 'Weather connection is down')
                        : planDestinationLabel(plan) || tr('목적지 미설정', 'No destination')}
                  </span>
                </>
              )}
            </button>
            <span className="ml-auto flex shrink-0 items-center" data-testid="travelbar-fx">
              <button
                type="button"
                onClick={() => (plan.currency === 'KRW' ? setOpen(true) : setFxOpen(true))}
                className="flex min-h-[24px] items-center gap-x-0.5 whitespace-nowrap text-[12px] font-semibold text-ink-soft active:opacity-70 max-[380px]:gap-x-px"
                data-testid="travelbar-rate"
                aria-label={
                  plan.currency === 'KRW'
                    ? tr('환율 설정 열기', 'Open exchange rate settings')
                    : tr('1초 환율 계산기 열기', 'Open the quick converter')
                }
              >
                <span className="text-ink-faint">{symbol}</span>
                {rateLabel}
                {rateBadge && (
                  <span
                    className={`rounded-full px-1 py-[1px] text-[12px] font-extrabold max-[380px]:px-0.5 ${
                      fx.source === 'live' ? 'bg-[#E8F7EF] text-[#0B6E3B]' : 'bg-[#FFF4E5] text-[#9C5F00]'
                    }`}
                    data-testid="travelbar-rate-source"
                  >
                    {rateBadge}
                  </span>
                )}
                {/* v23.170 ④ — 390·360 에서는 환율이 눌러서 1초 계산기가 열린다는 계산기 아이콘을 유지(≤359 만 폭 때문에 숨김).
                    v23.171 ② — 옅다는 지적(Gemini): 12px brand(흰 바탕 5.77:1) → 13px brand-700(6.90:1) · 굵은 선(2.25). */}
                {plan.currency !== 'KRW' && <Calculator size={13} strokeWidth={2.25} className="shrink-0 text-brand-700 max-[359px]:hidden" data-testid="travelbar-calc-icon" />}
              </button>
            </span>
          </div>
        </div>

      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={tr('환율 설정', 'Exchange rate')}
        subtitle={tr('현재 참고 환율을 기본으로 쓰고, 필요하면 직접 고칠 수 있어요.', 'Reference rates by default — adjust if you need to.')}
        footer={
          <button type="button" className="btn-primary" onClick={save}>
            <RefreshCw size={15} /> {tr('환율 저장', 'Save rate')}
          </button>
        }
      >
        <div className="space-y-4 pb-2">
          {currencyMismatch && (
            <div
              className="rounded-xl border border-[#DCE9FF] bg-[#F4F9FF] p-3 text-[12px] leading-relaxed text-brand"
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
                  `${suggestedMeta.label} ${suggestedMeta.symbol}${suggestedCurrency} · 1 ${suggestedCurrency} = ${formatRate(suggestedRate)}원로 맞춰 둘까요?`,
                  `${suggestedMeta.label} · 1 ${suggestedCurrency} = ₩${formatRate(suggestedRate)}`,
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

          <div
            className={`rounded-xl border p-3 text-[12px] leading-relaxed ${
              fx.source === 'live'
                ? 'border-[#CDEBD9] bg-[#F1FBF5] text-[#0F7A45]'
                : fx.source === 'manual'
                  ? 'border-[#F6E0BE] bg-[#FFF9F0] text-[#9A5B00]'
                  : 'border-[#E5E8EB] bg-[#F7F8FA] text-ink-mute'
            }`}
            data-testid="travelbar-rate-note"
          >
            {fx.source === 'live' ? (
              <p className="font-extrabold">
                {tr(
                  `현재 참고 환율이에요 · ${rateDateLabel(fx.asOf)} 기준`,
                  `Reference rate · as of ${fx.asOf ?? 'today'}`,
                )}
              </p>
            ) : fx.source === 'manual' ? (
              <>
                <p className="font-extrabold">{tr('직접 입력한 환율을 쓰고 있어요.', 'Using your custom rate.')}</p>
                <p className="mt-0.5">
                  {tr(
                    `참고 환율은 ${ratePairLabel(plan.currency, getRateInfo(plan.currency).rate)}이에요.`,
                    `Reference rate is ${ratePairLabel(plan.currency, getRateInfo(plan.currency).rate, true)}.`,
                  )}
                </p>
                <button
                  type="button"
                  onClick={useLiveRate}
                  className="mt-2 rounded-lg border border-[#E9C98E] bg-white px-2.5 py-1.5 text-[12px] font-bold text-[#9A5B00]"
                  data-testid="travelbar-rate-reset"
                >
                  {tr('참고 환율로 되돌리기', 'Use the reference rate')}
                </button>
              </>
            ) : (
              <p>
                {tr(
                  '지금은 참고 환율을 받지 못해 기준 환율을 쓰고 있어요. 직접 입력해도 됩니다.',
                  "Couldn't fetch a current rate, so the baseline rate is in use. You can enter your own.",
                )}
              </p>
            )}
          </div>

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
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-mute">
              {tr(
                '예) 100엔이 940원이면 1 JPY = 9.4원으로 입력하세요. 예상 비용은 원화로 표시돼요.',
                'e.g. if 100 JPY is ₩940, enter 9.4. Estimated costs show in KRW.',
              )}
            </p>
          </div>
        </div>
      </Sheet>

      <QuickFxSheet
        open={fxOpen}
        onClose={() => setFxOpen(false)}
        plan={plan}
        onOpenSettings={() => setOpen(true)}
      />
    </>
  );
}
