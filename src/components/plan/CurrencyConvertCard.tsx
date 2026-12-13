import { ArrowRight } from 'lucide-react';
import { won } from '../../lib/format';
import { ratePairLabel } from '../../lib/exchangeRates';
import { useTranslate } from '../../lib/i18n';

/**
 * 현지 통화 금액을 원화로 환산해 크게 보여주는 카드.
 *
 * 지출 추가(AddExpenseSheet)와 영수증 스캔(ReceiptScanSheet)이 같은 카드를 쓰도록 뽑았다.
 * 두 화면에서 환산 금액·환율 표기가 달라 보이면 사용자가 어느 쪽을 믿어야 할지 헷갈린다.
 */
export function CurrencyConvertCard({
  currency,
  amount,
  rate,
  krwValue,
  eachCount = 0,
  className = '',
  testId = 'exp-currency-preview',
  sourceNote,
}: {
  currency: string;
  amount: number;
  rate: number;
  krwValue: number;
  /** 1인당 금액을 함께 보여줄 참여자 수 (0이면 숨김) */
  eachCount?: number;
  className?: string;
  testId?: string;
  /** 영수증에 원화 금액이 함께 찍힌 경우처럼, 환율 계산이 아닌 근거를 알려주는 한 줄 */
  sourceNote?: string;
}) {
  const tr = useTranslate();
  return (
    <div className={`rounded-2xl border-2 border-brand-300 bg-brand-50 px-3.5 py-3 ${className}`} data-testid={testId}>
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-brand">
        <ArrowRight size={13} strokeWidth={3} />
        {tr(
          `${currency} ${amount.toLocaleString()}을(를) 원화로 바꾸면`,
          `${amount.toLocaleString()} ${currency} in KRW`,
        )}
      </p>
      <p className="mt-0.5 text-[30px] font-black leading-[1.15] tracking-tight text-brand tabular-nums">
        ≈ {tr('약', 'about')} {won(krwValue)}
      </p>
      <p className="mt-1 text-[11.5px] font-bold text-ink-soft">
        {tr('정산은 이 원화 금액으로 합산돼요', 'Settled at this KRW amount')}
        {eachCount > 0 && (
          <span>
            {' '}
            · {tr('1인당', 'each')} {won(Math.round(krwValue / eachCount) || 0)}
          </span>
        )}
      </p>
      <p className="mt-0.5 text-[10.5px] font-semibold text-ink-mute">
        {/* 1단위가 20원 미만인 통화는 100단위 표기(칩과 같게) — 1단위 반올림은 큰 금액에서 오차가 커진다(v23.31). */}
        {sourceNote ?? tr(ratePairLabel(currency, rate), ratePairLabel(currency, rate, true))}
      </p>
    </div>
  );
}
