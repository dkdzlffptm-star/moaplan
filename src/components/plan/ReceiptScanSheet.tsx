import { useEffect, useMemo, useRef, useState } from 'react';
import { ScanLine } from 'lucide-react';
import { CURRENCY_RATES, type Expense, type Member, type Plan } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useTranslate } from '../../lib/i18n';
import { dataMode } from '../../services/db';
import { scanReceipt } from '../../services/aiService';
import { compressImageFile } from '../../lib/photobook';
import { currencyForDestination } from '../../lib/planCurrency';
import { getRate } from '../../lib/exchangeRates';
import { usePlanRate } from '../../lib/useLiveRates';
import { CurrencyConvertCard } from './CurrencyConvertCard';

/** 영수증 확인 화면에서 함께 넘겨줄 값 — 지출 추가 시트를 미리 채우는 데 쓴다. */
export interface ReceiptScanPrefill {
  title: string;
  amount: string;
  currency: string;
  category: Expense['category'];
}

export function ReceiptScanSheet({
  open,
  onClose,
  plan,
  members,
  onApply,
  onDetail,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  members: Member[];
  onApply: (input: {
    title: string;
    payer_id: string;
    amount: number;
    category: Expense['category'];
    original_amount?: number;
    original_currency?: string;
    applied_rate?: number;
  }) => Promise<void>;
  /** 스캔 결과를 지출 추가 시트에 미리 채워 열어 달라는 요청(참여자·나누는 방식까지 조정) */
  onDetail?: (prefill: ReceiptScanPrefill) => void;
}) {
  const toast = useToast();
  const tr = useTranslate();
  /** 실시간 환율 — 현지 통화 영수증을 원화로 바꿈 때 같은 값을 쓴다. */
  const fx = usePlanRate(plan);
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('KRW');
  /** 영수증에 원화 금액이 함께 찍혀 있으면 그 값을 우선 쓴다(환율 계산보다 정확). */
  const [receiptKrw, setReceiptKrw] = useState(0);
  const [category, setCategory] = useState<Expense['category']>('food');
  const [payerId, setPayerId] = useState(members[0]?.id ?? '');
  const [detected, setDetected] = useState(false);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const live = dataMode === 'supabase';

  /** 일정 통화 → 목적지 추정 → KRW 순서로 기본 통화를 잡는다(판독 실패 시에도 로컬 통화로 남게). */
  const defaultCurrency = useMemo(() => {
    const planned = String(plan.currency || '').toUpperCase();
    if (planned && planned !== 'KRW' && CURRENCY_RATES[planned]) return planned;
    const guessed = currencyForDestination(plan.destination);
    return CURRENCY_RATES[guessed] ? guessed : 'KRW';
  }, [plan.currency, plan.destination]);

  const rate = currency === plan.currency ? fx.rate : getRate(currency);
  const zeroDecimal = currency === 'KRW' || currency === 'JPY' || currency === 'VND';
  const rawValue = Number(amount.replace(/[^0-9.]/g, '')) || 0;
  const normalizedValue = zeroDecimal ? Math.round(rawValue) : Math.round(rawValue * 100) / 100;
  const converted = currency === 'KRW' ? normalizedValue : Math.round(normalizedValue * rate);
  const krwValue = currency !== 'KRW' && receiptKrw > 0 ? receiptKrw : converted;

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setAmount('');
    setCurrency(defaultCurrency);
    setReceiptKrw(0);
    setCategory('food');
    setDetected(false);
    setReading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    setPayerId((prev) => prev || members.find((m) => m.is_me)?.id || members[0]?.id || '');
  }, [members]);

  const show = (
    nextTitle: string,
    nextAmount: number,
    nextCategory: Expense['category'] = 'food',
    nextCurrency = defaultCurrency,
    nextKrw = 0,
  ) => {
    const code = CURRENCY_RATES[nextCurrency] ? nextCurrency : defaultCurrency;
    setTitle(nextTitle);
    setAmount(String(nextAmount));
    setCurrency(code);
    setReceiptKrw(Math.max(0, Math.round(nextKrw) || 0));
    setCategory(nextCategory);
    setDetected(true);
  };

  const readFile = async (file: File) => {
    setReading(true);
    try {
      if (live) {
        // 기기에서 1,280px WebP로 줄인 뒤 Gemini 비전(scan-receipt)에 보낸다.
        const compressed = await compressImageFile(file, 1280, 0.8);
        const mimeType = compressed.data_url.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
        const result = await scanReceipt(compressed.data_url, mimeType, defaultCurrency);
        if (result && (result.title || result.amount > 0)) {
          show(result.title || '영수증', result.amount, result.category, result.currency, result.amount_krw ?? 0);
          toast.show(
            tr(
              `Gemini가 영수증을 읽었어요.${result.note ? ` (${result.note})` : ''} ${result.currency} 금액과 원화 환산을 확인해 주세요.`,
              `Gemini read the receipt.${result.note ? ` (${result.note})` : ''} Check the ${result.currency} amount and the KRW conversion.`,
            ),
            'success',
          );
          return;
        }
        toast.show(
          tr('사진을 또렷하게 읽지 못했어요. 샘플 금액으로 채웠으니 직접 수정해 주세요.', 'Could not read the photo clearly. Filled a sample amount — please edit it.'),
          'error',
        );
      }
      show(`${plan.destination || '여행'} 영수증 (${file.name.slice(0, 10)})`, 45000);
      if (!live) {
        toast.show(tr('데모: 샘플 금액으로 채웠어요. 아래에서 실제 금액으로 수정할 수 있어요.', 'Demo: filled with a sample amount. Edit it below.'));
      }
    } catch {
      show(`${plan.destination || '여행'} 영수증`, 45000);
    } finally {
      setReading(false);
    }
  };

  const apply = async () => {
    const value = currency === 'KRW' ? normalizedValue : krwValue;
    if (!title.trim() || !value || !payerId) {
      toast.show(tr('상호명·금액·결제자를 확인해 주세요.', 'Check the merchant, amount and payer.'), 'error');
      return;
    }
    setBusy(true);
    try {
      await onApply({
        title: title.trim(),
        payer_id: payerId,
        amount: value,
        category,
        original_amount: currency === 'KRW' ? undefined : normalizedValue,
        original_currency: currency,
        applied_rate: currency === 'KRW' ? 1 : rate,
      });
      toast.show(
        currency === 'KRW'
          ? tr('영수증이 N빵 정산에 자동 반영됐어요.', 'Receipt added to the split.')
          : tr(
              `${currency} ${normalizedValue.toLocaleString()} → ${wonText(krwValue)}으로 원화 환산해 반영했어요.`,
              `Added as ${wonText(krwValue)} (${normalizedValue.toLocaleString()} ${currency}).`,
            ),
        'success',
      );
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '반영하지 못했어요.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={live ? '영수증 자동 정산' : '영수증 자동 정산 (샘플 체험)'}
      subtitle={
        live
          ? '영수증·예약 캡처 사진을 올리면 Gemini가 상호명·총액·통화를 읽어 N빵 정산에 담아요. 해외 영수증은 현지 통화 그대로 남기고 원화로 환산해 정산해요. 사람 이름·카드번호는 읽지 않아요.'
          : '데모에서는 실제 사진 인식 대신 샘플 금액이 들어가요. 실서버에 연결하면 Gemini 비전으로 상호명·총액·통화를 읽어 N빵 정산에 넣습니다.'
      }
    >
      <div className="space-y-3 pb-2">
        <div className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-4 text-center">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void readFile(file);
            }}
          />
          <button
            type="button"
            disabled={reading}
            onClick={() => fileRef.current?.click()}
            className="mb-2 rounded-xl bg-indigo-600 px-4 py-2 text-[12px] font-bold text-white disabled:opacity-60"
          >
            {reading ? '사진에서 금액을 읽는 중…' : '영수증 사진 선택하기'}
          </button>
          <p className="text-[11px] text-ink-mute">
            {live ? '결제 금액이 크게 보이는 사진일수록 정확해요' : '또는 아래 버튼으로 샘플 영수증 인식을 체험해 보세요'}
          </p>
          <button
            type="button"
            onClick={() => {
              show('도톤보리 야키니쿠 저녁', 96000);
              toast.show(tr('샘플 영수증(96,000원)을 불러왔어요.', 'Loaded a sample receipt (₩96,000).'));
            }}
            className="mt-2 text-[11.5px] font-bold text-indigo-600 underline"
          >
            샘플 영수증(도톤보리 야키니쿠 96,000원) 스캔 테스트
          </button>
        </div>

        {detected && (
          <div className="space-y-2 rounded-2xl bg-[#F7F8FA] p-3.5">
            <p className="flex items-center gap-1 text-[11.5px] font-extrabold text-indigo-600">
              <ScanLine size={13} /> {live ? '인식 결과 — 금액을 확인·수정하세요' : '샘플 인식 결과 — 금액을 확인·수정하세요'}
            </p>
            <input className="input py-2.5 font-bold" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="상호명" />
            <div className="grid grid-cols-2 gap-2">
              <select className="input py-2.5" value={payerId} onChange={(e) => setPayerId(e.target.value)} aria-label="결제자">
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <input
                className="input py-2.5 font-bold"
                type="number"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setReceiptKrw(0);
                }}
                aria-label="결제 금액"
              />
            </div>
            {/* 통화 — 해외 영수증이 원화로 둔갑하지 않도록 스캔 결과 통화를 그대로 보여주고, 틀리면 고칠 수 있게 한다. */}
            <div className="grid grid-cols-2 gap-2">
              <select
                className="input py-2.5 font-bold"
                value={currency}
                onChange={(e) => {
                  setCurrency(e.target.value);
                  setReceiptKrw(0);
                }}
                aria-label="통화"
                data-testid="scan-currency-select"
              >
                {Object.entries(CURRENCY_RATES).map(([code, meta]) => (
                  <option key={code} value={code}>
                    {code} {meta.symbol}
                  </option>
                ))}
              </select>
              <span
                className={`flex items-center justify-center rounded-lg px-2 py-2 text-[11.5px] font-extrabold ${
                  currency === 'KRW' ? 'bg-[#F2F4F6] text-ink-soft' : 'bg-brand text-white'
                }`}
                data-testid="scan-currency-badge"
              >
                {currency === 'KRW'
                  ? `₩ KRW ${tr('원화', 'KRW')}`
                  : `${CURRENCY_RATES[currency]?.symbol ?? ''} ${currency} ${tr('현지 통화', 'local')}`}
              </span>
            </div>
            {currency !== 'KRW' && normalizedValue > 0 && (
              <CurrencyConvertCard
                className="mt-0"
                currency={currency}
                amount={normalizedValue}
                rate={rate}
                krwValue={krwValue}
                eachCount={members.length}
                testId="scan-currency-preview"
                sourceNote={
                  receiptKrw > 0
                    ? tr('영수증에 찍힌 원화 금액 그대로', 'As printed on the receipt')
                    : undefined
                }
              />
            )}
            <select className="input py-2.5" value={category} onChange={(e) => setCategory(e.target.value as Expense['category'])} aria-label="분류">
              <option value="food">식비</option>
              <option value="cafe">카페</option>
              <option value="stay">숙소</option>
              <option value="move">교통</option>
              <option value="etc">기타</option>
            </select>
            <button type="button" disabled={busy} onClick={apply} className="w-full rounded-xl bg-ink py-2.5 text-[12px] font-bold text-white disabled:opacity-50">
              {busy ? '반영 중…' : 'N빵 정산에 바로 반영'}
            </button>
            {onDetail && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDetail({ title, amount: String(normalizedValue), currency, category });
                }}
                className="w-full rounded-xl border border-hairline bg-white py-2.5 text-[12px] font-bold text-ink-soft"
                data-testid="scan-to-detail"
              >
                참여자·나누는 방식까지 조정하기
              </button>
            )}
            <p className="text-[10.5px] text-ink-faint">
              {currency !== 'KRW'
                ? tr(
                    `정산에는 원화 ${wonText(krwValue)}으로 담기고, 현지 통화(${currency}) 기록도 함께 남아요.`,
                    `Saved in the split as ${wonText(krwValue)} KRW, keeping the ${currency} receipt amount.`,
                  )
                : live
                  ? '인식 결과는 언제든 수정할 수 있어요. 사진은 정산에 저장되지 않고 판독 후 버려집니다.'
                  : '데모에서는 샘플 인식 결과를 사용해요. 실서비스에서는 Gemini 비전 모델이 판독합니다.'}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function wonText(value: number): string {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}
