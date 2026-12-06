import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Calculator, RefreshCw, Settings2, WifiOff, X } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { usePlanRate } from '../../lib/useLiveRates';
import { rateDateLabel } from '../../lib/exchangeRates';
import { CURRENCY_RATES, type Plan } from '../../types';
import { getLang, useTranslate } from '../../lib/i18n';
import {
  currencyDecimals,
  currencySymbol,
  formatAmount,
  krwFromLocal,
  localFromKrw,
  normalizeAmountText,
  parseAmountInput,
  quickAmounts,
  quickChipLabel,
  rateLine,
} from '../../lib/quickFx';

/**
 * 1초 환율 계산기.
 *
 * 상단 환율 칩(예: `¥ 1 JPY = 8.21원`)을 누르면 열린다. 여행지에서 가격표를 보고
 * 현지 금액만 넣으면 원화가, 원화만 넣으면 현지 금액이 바로 나온다.
 *
 * - 환율은 일정에 적용 중인 값(직접 입력 > 실시간 > 저장값 > 기준값)을 그대로 쓴다.
 *   실시간 값을 못 받는 오프라인에서도 마지막으로 받아 둔 값으로 계산된다.
 * - 통화 단위에 맞는 빠른 금액 칩(엔 100·500·1,000…, 동 1만·5만…)으로 한 손 입력.
 * - 기존 환율 설정(직접 입력·실시간 되돌리기)은 아래 `환율 직접 수정` 버튼으로 그대로 열린다.
 */
export function QuickFxSheet({
  open,
  onClose,
  plan,
  onOpenSettings,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  /** 기존 환율 설정 시트 열기 — 수동 환율 기능을 없애지 않고 이어 준다. */
  onOpenSettings: () => void;
}) {
  const tr = useTranslate();
  const lang = getLang();
  const fx = usePlanRate(plan);
  const currency = (plan.currency || 'JPY').toUpperCase();
  const symbol = currencySymbol(currency);
  const meta = CURRENCY_RATES[currency];
  const [local, setLocal] = useState('');
  const [krw, setKrw] = useState('');
  const [editing, setEditing] = useState<'local' | 'krw'>('local');
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  const localRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const sync = () => setOnline(typeof navigator === 'undefined' ? true : navigator.onLine !== false);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  // 다시 열 때마다 '현지 금액' 칸부터 — 지난번 숫자가 남아 있으면 헷갈린다.
  useEffect(() => {
    if (!open) return;
    setLocal('');
    setKrw('');
    setEditing('local');
    const timer = window.setTimeout(() => localRef.current?.focus(), 260);
    return () => window.clearTimeout(timer);
  }, [open]);

  const chips = useMemo(() => quickAmounts(currency, fx.rate), [currency, fx.rate]);
  const decimals = currencyDecimals(currency);

  // 입력칸도 정리된 표기로 다시 그린다 — `1..2` 처럼 소수점이 겹친 값이 남지 않게.
  const changeLocal = (raw: string) => {
    const cleaned = normalizeAmountText(raw);
    setEditing('local');
    setLocal(cleaned);
    const amount = parseAmountInput(cleaned);
    setKrw(amount === null ? '' : formatAmount(krwFromLocal(amount, fx.rate), 'KRW'));
  };

  const changeKrw = (raw: string) => {
    const cleaned = normalizeAmountText(raw);
    setEditing('krw');
    setKrw(cleaned);
    const amount = parseAmountInput(cleaned);
    setLocal(amount === null ? '' : formatAmount(localFromKrw(amount, fx.rate, currency), currency));
  };

  const pickChip = (amount: number) => {
    setEditing('local');
    setLocal(String(amount));
    setKrw(formatAmount(krwFromLocal(amount, fx.rate), 'KRW'));
    localRef.current?.focus();
  };

  const clearAll = () => {
    setLocal('');
    setKrw('');
    setEditing('local');
    localRef.current?.focus();
  };

  const sourceLabel =
    fx.source === 'live'
      ? tr('실시간', 'Live')
      : fx.source === 'manual'
        ? tr('직접 입력', 'Custom')
        : tr('기준 환율', 'Baseline');

  const rateNote =
    fx.source === 'live'
      ? tr(`${rateDateLabel(fx.asOf)} 기준`, `as of ${fx.asOf ?? 'today'}`)
      : fx.source === 'manual'
        ? tr('내가 넣은 환율로 계산해요', 'Using your own rate')
        : tr('실시간 환율을 못 받아 기준값으로 계산해요', "Live rate unavailable — using the baseline");

  const parsed = editing === 'local' ? parseAmountInput(local) : parseAmountInput(krw);

  /**
   * 12자리 이상 초대형 금액은 30px 글자로는 칸 밖으로 넘친다(1,000조 원).
   * 글자 수에 맞춰 크기를 줄여, 숫자가 잘리지 않고 한눈에 들어오게 한다.
   */
  const sizeFor = (text: string) => {
    const len = (text ?? '').length;
    if (len >= 20) return 'text-[15px]';
    if (len >= 17) return 'text-[18px]';
    if (len >= 14) return 'text-[22px]';
    if (len >= 11) return 'text-[26px]';
    return 'text-[30px]';
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('1초 환율 계산기', 'Quick converter')}
      subtitle={tr('현지 금액을 넣으면 원화로, 원화를 넣으면 현지 금액으로 바로 바뀌어요.', 'Type a price in either currency and the other updates instantly.')}
      footer={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-ghost flex min-h-[46px] flex-1 items-center justify-center gap-1 text-[12.5px]"
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            data-testid="quickfx-settings"
          >
            <Settings2 size={14} /> {tr('환율 직접 수정', 'Edit the rate')}
          </button>
          <button
            type="button"
            className="btn-primary flex min-h-[46px] flex-1 items-center justify-center gap-1 text-[13px]"
            onClick={onClose}
            data-testid="quickfx-close"
          >
            <Calculator size={15} /> {tr('닫기', 'Done')}
          </button>
        </div>
      }
    >
      <div className="space-y-3 pb-2" data-testid="quickfx-sheet">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#F7F8FA] px-3 py-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-extrabold text-ink-soft">
            {symbol}
          </span>
          <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-ink" data-testid="quickfx-rate">
            {rateLine(fx.rate, currency, lang)}
          </span>
          <span
            className={`shrink-0 rounded-full px-1.5 py-[1px] text-[9.5px] font-extrabold ${
              fx.source === 'live' ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-[#FFF4E5] text-[#B25E00]'
            }`}
            data-testid="quickfx-rate-source"
          >
            {sourceLabel}
          </span>
          {meta && <span className="shrink-0 text-[10px] text-ink-faint">{meta.label}</span>}
        </div>

        {(!online || fx.source !== 'live') && (
          <p
            className="flex items-start gap-1.5 rounded-xl border border-[#F1E3C8] bg-[#FFFBF2] px-2.5 py-2 text-[10.5px] leading-relaxed text-[#8A6A2A]"
            data-testid="quickfx-offline"
          >
            {online ? <RefreshCw size={12} className="mt-0.5 shrink-0" /> : <WifiOff size={12} className="mt-0.5 shrink-0" />}
            <span>{rateNote}</span>
          </p>
        )}

        <div className="rounded-2xl border border-[#E5E8EB] bg-white p-3">
          <div className="flex items-center justify-between">
            <label htmlFor="quickfx-local" className="text-[11px] font-bold text-ink-mute">
              {tr(`현지 금액 (${currency})`, `Local amount (${currency})`)}
            </label>
            {local && (
              <button
                type="button"
                onClick={clearAll}
                className="flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-faint active:bg-[#F2F4F6]"
                data-testid="quickfx-clear"
                aria-label={tr('금액 지우기', 'Clear amounts')}
              >
                <X size={11} /> {tr('지우기', 'Clear')}
              </button>
            )}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[17px] font-extrabold text-ink-faint">{symbol}</span>
            <input
              id="quickfx-local"
              ref={localRef}
              className={`min-w-0 flex-1 border-0 bg-transparent text-right font-extrabold tracking-tight text-ink outline-none placeholder:text-[#C7CDD4] ${sizeFor(local)}`}
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              value={local}
              onChange={(e) => changeLocal(e.target.value)}
              data-testid="quickfx-local"
              aria-label={tr('현지 금액', 'Local amount')}
            />
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 text-[10.5px] font-semibold text-ink-faint">
          <span className="h-px w-10 bg-[#E7EBF0]" />
          <ArrowLeftRight size={13} className="text-brand" />
          {editing === 'local' ? tr('현지 금액을 원화로', 'Local → KRW') : tr('원화를 현지 금액으로', 'KRW → Local')}
          <span className="h-px w-10 bg-[#E7EBF0]" />
        </div>

        <div className="rounded-2xl border border-brand-100 bg-brand-50/50 p-3">
          <label htmlFor="quickfx-krw" className="text-[11px] font-bold text-[#1B6BE8]">
            {tr('한국 원화 (KRW)', 'Korean won (KRW)')}
          </label>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[17px] font-extrabold text-[#1B6BE8]">₩</span>
            <input
              id="quickfx-krw"
              className={`min-w-0 flex-1 border-0 bg-transparent text-right font-extrabold tracking-tight text-[#0B3E8F] outline-none placeholder:text-[#B9CBE8] ${sizeFor(krw)}`}
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              value={krw}
              onChange={(e) => changeKrw(e.target.value)}
              data-testid="quickfx-krw"
              aria-label={tr('원화 금액', 'KRW amount')}
            />
            <span className="text-[13px] font-bold text-[#4B77B8]">{tr('원', 'KRW')}</span>
          </div>
          {parsed !== null && (
            <p className="mt-1 text-right text-[10.5px] font-semibold text-[#4B77B8]" data-testid="quickfx-result">
              {editing === 'local'
                ? tr(`약 ${formatAmount(krwFromLocal(parsed, fx.rate), 'KRW')}원`, `≈ ₩${formatAmount(krwFromLocal(parsed, fx.rate), 'KRW')}`)
                : tr(
                    `약 ${formatAmount(localFromKrw(parsed, fx.rate, currency), currency)} ${currency}`,
                    `≈ ${formatAmount(localFromKrw(parsed, fx.rate, currency), currency)} ${currency}`,
                  )}
            </p>
          )}
          {/* 0원 환율·알 수 없는 통화처럼 계산할 수 없는 값 — 빈칸 대신 이유를 알려 준다. */}
          {!Number.isFinite(fx.rate) || fx.rate <= 0 ? (
            <p className="mt-1 text-right text-[10.5px] font-semibold text-[#B4453B]" data-testid="quickfx-rate-invalid">
              {tr('환율이 0이라 계산할 수 없어요. 환율을 직접 넣어 주세요.', 'The rate is 0 — enter a rate to convert.')}
            </p>
          ) : null}
        </div>

        <div>
          <p className="mb-1.5 text-[10.5px] font-bold text-ink-faint">
            {tr('자주 쓰는 금액', 'Quick amounts')}
          </p>
          <div className="grid grid-cols-5 gap-1.5" data-testid="quickfx-chips">
            {chips.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => pickChip(amount)}
                className={`flex min-h-[40px] items-center justify-center rounded-xl border text-[12px] font-extrabold tabular-nums transition-colors ${
                  parseAmountInput(local) === amount
                    ? 'border-brand bg-brand text-white'
                    : 'border-[#E5E8EB] bg-white text-ink-soft active:bg-[#F2F4F6]'
                }`}
                data-testid={`quickfx-chip-${amount}`}
              >
                {quickChipLabel(amount, lang)}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[10px] leading-relaxed text-ink-faint">
            {decimals === 0
              ? tr('이 통화는 소수점 없이 보여 줘요. 인터넷이 없어도 마지막으로 받은 환율로 계산돼요.', 'Whole units for this currency. Works offline with the last saved rate.')
              : tr('소수 둘째 자리까지 보여 줘요. 인터넷이 없어도 마지막으로 받은 환율로 계산돼요.', 'Shown to two decimals. Works offline with the last saved rate.')}
          </p>
        </div>
      </div>
    </Sheet>
  );
}
