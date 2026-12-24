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
import { won } from '../../lib/format';
import { getRate } from '../../lib/exchangeRates';
import { usePlanRate } from '../../lib/useLiveRates';
import { CurrencyConvertCard } from './CurrencyConvertCard';
import { RECEIPT_FREE_PER_PLAN, receiptScansUsed as readScansUsed, recordReceiptScan } from '../../lib/freeLimits';
import { usePro } from '../../lib/pro';
import { ProModal } from '../ProModal';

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
  const pro = usePro();
  /** 무료 영수증 스캔 한도(일정당 3장) — 팀 패스면 세지 않는다(v23.25). */
  const [scansUsed, setScansUsed] = useState(0);
  const [paywallOpen, setPaywallOpen] = useState(false);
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

  useEffect(() => {
    if (!open) return;
    setScansUsed(readScansUsed(plan.id));
  }, [open, plan.id, pro]);

  const scanLimitReached = !pro && scansUsed >= RECEIPT_FREE_PER_PLAN;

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
    if (scanLimitReached) {
      setPaywallOpen(true);
      return;
    }
    setReading(true);
    // 한도 차감은 '인식 시도가 끝난 뒤'에 — 사진을 잘못 골랐다가 바로 취소해도 한 장을 잃지 않게(v23.25).
    let consumed = false;
    const consumeScan = () => {
      if (consumed || pro) return;
      consumed = true;
      setScansUsed(recordReceiptScan(plan.id));
    };
    try {
      if (live) {
        // 기기에서 1,280px WebP로 줄인 뒤 Gemini 비전(scan-receipt)에 보낸다.
        const compressed = await compressImageFile(file, 1280, 0.8);
        const mimeType = compressed.data_url.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
        const result = await scanReceipt(compressed.data_url, mimeType, defaultCurrency);
        if (result && (result.title || result.amount > 0)) {
          show(result.title || tr('영수증', 'Receipt'), result.amount, result.category, result.currency, result.amount_krw ?? 0);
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
      show(tr(`${plan.destination || '여행'} 영수증 (${file.name.slice(0, 10)})`, `${plan.destination || 'Trip'} receipt (${file.name.slice(0, 10)})`), 45000);
      if (!live) {
        toast.show(tr('데모: 샘플 금액으로 채웠어요. 아래에서 실제 금액으로 수정할 수 있어요.', 'Demo: filled with a sample amount. Edit it below.'));
      }
    } catch {
      show(tr(`${plan.destination || '여행'} 영수증`, `${plan.destination || 'Trip'} receipt`), 45000);
    } finally {
      consumeScan();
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
              `${currency} ${normalizedValue.toLocaleString()} → ${won(krwValue)}으로 원화 환산해 반영했어요.`,
              `Added as ${won(krwValue)} (${normalizedValue.toLocaleString()} ${currency}).`,
            ),
        'success',
      );
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('반영하지 못했어요.', "Couldn't add it."), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={live ? tr('영수증 자동 정산', 'Receipt to split') : tr('영수증 자동 정산 (샘플 체험)', 'Receipt to split (sample)')}
      subtitle={
        live
          ? tr(
              '영수증·예약 캡처 사진을 올리면 Gemini가 상호명·총액·통화를 읽어 N빵 정산에 담아요. 해외 영수증은 현지 통화 그대로 남기고 원화로 환산해 정산해요. 사람 이름·카드번호는 읽지 않아요.',
              'Upload a receipt or booking screenshot and Gemini reads the merchant, total and currency into the split. Foreign receipts keep the local amount and are converted to KRW. Names and card numbers are not read.',
            )
          : tr(
              '데모에서는 실제 사진 인식 대신 샘플 금액이 들어가요. 실서버에 연결하면 Gemini 비전으로 상호명·총액·통화를 읽어 N빵 정산에 넣습니다.',
              'The demo fills a sample amount instead of reading the photo. Connected to the live server, Gemini Vision reads the merchant, total and currency into the split.',
            )
      }
    >
      <div className="space-y-3 pb-2">
        {!pro && (
          <p className="flex items-center justify-between gap-2 rounded-xl bg-[#FFF9EC] px-3 py-2 text-[12px] font-semibold text-[#7A5A12]" data-testid="receipt-free-limit">
            <span>
              {tr(
                // 기준은 '이 일정 3장'. 베타에서는 기기에 남겨 세므로 기기 기준임을 함께 적는다(v23.29).
                // v23.65 ④ — 햇수 옆에 **남은 장수**를 같이 적어, 스캔할 때마다 줄어드는 것이 보이게 한다.
                `이 일정 무료 스캔 ${Math.min(scansUsed, RECEIPT_FREE_PER_PLAN)}/${RECEIPT_FREE_PER_PLAN}장 · 남은 ${Math.max(0, RECEIPT_FREE_PER_PLAN - scansUsed)}장 (베타: 기기 기준) · 팀 패스는 무제한`,
                `Free scans for this plan ${Math.min(scansUsed, RECEIPT_FREE_PER_PLAN)}/${RECEIPT_FREE_PER_PLAN} · ${Math.max(0, RECEIPT_FREE_PER_PLAN - scansUsed)} left (beta: per device) · unlimited with Team Pass`,
              )}
            </span>
            <button
              type="button"
              onClick={() => setPaywallOpen(true)}
              className="shrink-0 rounded-lg bg-white px-2 py-1 text-[12px] font-bold text-[#8A5A12]"
              data-testid="receipt-limit-paywall"
            >
              {tr('팀 패스 보기', 'Team Pass')}
            </button>
          </p>
        )}
        {/*
         * v23.119 ⑤ — 무료 스캔이 1장 남았을 때 미리 알린다(Claude Haiku 5.5: "한도 임박 경고·나가기 전 백업 권유").
         * 한도에 닿은 뒤(receipt-limit-reached)에야 알리던 것을 한 장 남은 시점으로 앞당겨, 남은 한 장을 쓰기 전에
         * 팀 패스(무제한)나 백업 파일을 고를 수 있게 한다. 숫자·기준은 receipt-free-limit과 같은 '이 일정 3장'.
         */}
        {!pro && !scanLimitReached && RECEIPT_FREE_PER_PLAN - scansUsed === 1 && (
          <p
            className="rounded-xl bg-[#FFF9EC] px-3 py-1.5 text-[12px] font-semibold leading-snug text-[#7A5A12]"
            data-testid="receipt-limit-soon"
            role="status"
          >
            {tr(
              '무료 스캔이 1장 남았어요 — 다음 한 장으로 이 일정의 무료 스캔이 끝나요. 지금까지 내역은 마이 › 백업 파일로 받아 둘 수 있어요.',
              'One free scan left — the next one uses up this plan’s free scans. Save a backup file from My to keep what you have so far.',
            )}
          </p>
        )}
        {/*
         * v23.66 ③ — **차감 시점** 한 줄. 실제 코드(`readFile` 의 finally → `consumeScan`)와 같은 사실만 적는다:
         * 사진을 골라 인식이 **끝나면** 1장(성공·실패 모두), 파일 선택을 취소하면 줄지 않는다.
         */}
        {!pro && (
          <p className="text-[12px] leading-snug text-ink-faint" data-testid="receipt-free-limit-when">
            {tr(
              '차감 시점: 사진을 골라 인식이 끝나면 1장 · 읽지 못해도 1장',
              'Counts one scan when reading finishes — even if the photo could not be read',
            )}
          </p>
        )}
        {/* v23.116 ⑥ — 무료 한도 도달 상태의 다음 행동을 AI 코스 모달(ai-limit-reached)과 같은 톤·문장 구조로 분명히 한다.
             전에는 사진을 고른 뒤에야 조용히 페이월이 떠서 왜 열렸는지 알 수 없었다.
             v23.117 ④ — Claude Haiku 5.5: 한도 도달 안내에 '베타 · 실결제 없음 · 30일 체험' 한 줄을 병기해
             페이월과 같은 조건(실결제 없음 · 30일 체험 · 지금 베타)을 이 자리에서도 분명히 한다. */}
        {scanLimitReached && (
          <p
            className="rounded-xl bg-[#FFF9EC] px-3 py-2 text-[12px] font-semibold leading-relaxed text-[#7A5A12]"
            data-testid="receipt-limit-reached"
            role="status"
          >
            {tr(
              '이 일정 무료 스캔 3장을 다 썼어요. 팀 패스를 켜면 이 일정에서 횟수 제한 없이 더 스캔할 수 있어요.',
              'You used all 3 free scans for this plan. With Team Pass you can scan more on this plan without a limit.',
            )}
            <span
              className="mt-1 block rounded-lg bg-white/70 px-2 py-[3px] text-[12px] font-bold text-[#6B4A08]"
              data-testid="receipt-limit-beta"
            >
              {tr('베타 · 실결제 없음 · 30일 체험', 'Beta · no real payment · 30-day trial')}
            </span>
          </p>
        )}
        <div className="rounded-2xl border-2 border-dashed border-brand/25 bg-brand-50/50 p-4 text-center">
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
            onClick={() => {
              /* v23.116 ⑥ — 한도 도달 시에는 사진 선택창을 띄우지 않고 바로 페이월을 연다(고른 뒤에야 열리던 흐름 제거). */
              if (scanLimitReached) {
                setPaywallOpen(true);
                return;
              }
              fileRef.current?.click();
            }}
            className="mb-2 min-h-[36px] rounded-xl bg-brand px-4 py-2 text-[12px] font-bold text-white disabled:opacity-60"
            data-testid="receipt-photo-button"
          >
            {reading
              ? tr('사진에서 금액을 읽는 중…', 'Reading the amount…')
              : scanLimitReached
                ? tr('무료 스캔을 다 썼어요 · 팀 패스 보기', 'Free scans used · see Team Pass')
                : tr('영수증 사진 선택하기', 'Choose a receipt photo')}
          </button>
          <p className="text-[12px] text-ink-mute">
            {live ? tr('결제 금액이 크게 보이는 사진일수록 정확해요', 'The clearer the total, the more accurate it is') : tr('또는 아래 버튼으로 샘플 영수증 인식을 체험해 보세요', 'Or try a sample receipt with the button below')}
          </p>
          <button
            type="button"
            onClick={() => {
              show(tr('도톤보리 야키니쿠 저녁', 'Dotonbori yakiniku dinner'), 96000);
              toast.show(tr('샘플 영수증(96,000원)을 불러왔어요.', 'Loaded a sample receipt (₩96,000).'));
            }}
            className="mt-2 text-[12px] font-bold text-brand underline"
          >
            {tr('샘플 영수증(도톤보리 야키니쿠 96,000원) 스캔 테스트', 'Try the sample receipt (Dotonbori yakiniku, ₩96,000)')}
          </button>
        </div>

        {detected && (
          <div className="space-y-2 rounded-2xl bg-[#F7F8FA] p-3.5">
            <p className="flex items-center gap-1 text-[12px] font-extrabold text-brand">
              <ScanLine size={13} /> {live ? tr('인식 결과 — 금액을 확인·수정하세요', 'Read result — check and fix the amount') : tr('샘플 인식 결과 — 금액을 확인·수정하세요', 'Sample result — check and fix the amount')}
            </p>
            <input className="input py-2.5 font-bold" value={title} onChange={(e) => setTitle(e.target.value)} aria-label={tr('상호명', 'Merchant')} />
            <div className="grid grid-cols-2 gap-2">
              <select className="input py-2.5" value={payerId} onChange={(e) => setPayerId(e.target.value)} aria-label={tr('결제자', 'Paid by')}>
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
                aria-label={tr('결제 금액', 'Amount paid')}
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
                aria-label={tr('통화', 'Currency')}
                data-testid="scan-currency-select"
              >
                {Object.entries(CURRENCY_RATES).map(([code, meta]) => (
                  <option key={code} value={code}>
                    {code} {meta.symbol}
                  </option>
                ))}
              </select>
              <span
                className={`flex items-center justify-center rounded-lg px-2 py-2 text-[12px] font-extrabold ${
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
            <select className="input py-2.5" value={category} onChange={(e) => setCategory(e.target.value as Expense['category'])} aria-label={tr('분류', 'Category')}>
              <option value="food">{tr('식비', 'Food')}</option>
              <option value="cafe">{tr('카페', 'Café')}</option>
              <option value="stay">{tr('숙소', 'Stay')}</option>
              <option value="move">{tr('교통', 'Transport')}</option>
              <option value="etc">{tr('기타', 'Etc')}</option>
            </select>
            <button type="button" disabled={busy} onClick={apply} className="w-full rounded-xl bg-ink py-2.5 text-[12px] font-bold text-white disabled:opacity-50">
              {busy ? tr('반영 중…', 'Adding…') : tr('N빵 정산에 바로 반영', 'Add to the split')}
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
                {tr('참여자·나누는 방식까지 조정하기', 'Adjust people and how it splits')}
              </button>
            )}
            <p className="text-[12px] text-ink-faint">
              {currency !== 'KRW'
                ? tr(
                    `정산에는 원화 ${won(krwValue)}으로 담기고, 현지 통화(${currency}) 기록도 함께 남아요.`,
                    `Saved in the split as ${won(krwValue)} KRW, keeping the ${currency} receipt amount.`,
                  )
                : live
                  ? tr('인식 결과는 언제든 수정할 수 있어요. 사진은 정산에 저장되지 않고 판독 후 버려집니다.', 'You can edit the result any time. The photo is not saved — it is discarded after reading.')
                  : tr('데모에서는 샘플 인식 결과를 사용해요. 실서비스에서는 Gemini 비전 모델이 판독합니다.', 'The demo uses a sample result. In the live app the Gemini vision model reads the photo.')}
            </p>
          </div>
        )}
      </div>
      <ProModal
        open={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        headline={tr('이 일정에서 영수증 스캔을 무제한으로', 'Unlimited receipt scans on this plan')}
      />
    </Sheet>
  );
}
