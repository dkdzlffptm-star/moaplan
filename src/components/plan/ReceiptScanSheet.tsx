import { useEffect, useRef, useState } from 'react';
import { ScanLine } from 'lucide-react';
import type { Expense, Member, Plan } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { useTranslate } from '../../lib/i18n';
import { dataMode } from '../../services/db';
import { scanReceipt } from '../../services/aiService';
import { compressImageFile } from '../../lib/photobook';

export function ReceiptScanSheet({
  open,
  onClose,
  plan,
  members,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  plan: Plan;
  members: Member[];
  onApply: (input: { title: string; payer_id: string; amount: number; category: Expense['category'] }) => Promise<void>;
}) {
  const toast = useToast();
  const tr = useTranslate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Expense['category']>('food');
  const [payerId, setPayerId] = useState(members[0]?.id ?? '');
  const [detected, setDetected] = useState(false);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const live = dataMode === 'supabase';

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setAmount('');
    setCategory('food');
    setDetected(false);
    setReading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    setPayerId((prev) => prev || members.find((m) => m.is_me)?.id || members[0]?.id || '');
  }, [members]);

  const show = (nextTitle: string, nextAmount: number, nextCategory: Expense['category'] = 'food') => {
    setTitle(nextTitle);
    setAmount(String(nextAmount));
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
        const result = await scanReceipt(compressed.data_url, mimeType);
        if (result && (result.title || result.amount > 0)) {
          show(result.title || '영수증', result.amount, result.category);
          toast.show(
            tr(
              `Gemini가 영수증을 읽었어요.${result.note ? ` (${result.note})` : ''} 금액을 확인해 주세요.`,
              `Gemini read the receipt.${result.note ? ` (${result.note})` : ''} Please check the amount.`,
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
    const value = Number(amount.replace(/[^0-9]/g, ''));
    if (!title.trim() || !value || !payerId) {
      toast.show(tr('상호명·금액·결제자를 확인해 주세요.', 'Check the merchant, amount and payer.'), 'error');
      return;
    }
    setBusy(true);
    try {
      await onApply({ title: title.trim(), payer_id: payerId, amount: value, category });
      toast.show(tr('영수증이 N빵 정산에 자동 반영됐어요.', 'Receipt added to the split.'), 'success');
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
          ? '영수증·예약 캡처 사진을 올리면 Gemini가 상호명·총액·업종을 읽어 N빵 정산에 담아요. 사람 이름·카드번호는 읽지 않아요.'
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
                onChange={(e) => setAmount(e.target.value)}
                aria-label="결제 금액"
              />
            </div>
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
            <p className="text-[10.5px] text-ink-faint">
              {live
                ? '인식 결과는 언제든 수정할 수 있어요. 사진은 정산에 저장되지 않고 판독 후 버려집니다.'
                : '데모에서는 샘플 인식 결과를 사용해요. 실서비스에서는 Gemini 비전 모델이 판독합니다.'}
            </p>
          </div>
        )}
      </div>
    </Sheet>
  );
}
