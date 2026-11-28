import { useEffect, useState } from 'react';
import { Ticket } from 'lucide-react';
import type { PlanItem, Voucher } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';

export function VoucherSheet({
  open,
  item,
  onClose,
  onSaved,
}: {
  open: boolean;
  item: PlanItem | null;
  onClose: () => void;
  onSaved: (voucher: Voucher | null) => Promise<void> | void;
}) {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [img, setImg] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    setCode(item.voucher?.code ?? '');
    setNote(item.voucher?.note ?? '');
    setImg(item.voucher?.img ?? '');
  }, [open, item]);

  if (!item) return null;

  const pickImage = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImg(String(reader.result ?? ''));
      toast.show('예약 캡처를 첨부했어요.');
    };
    reader.readAsDataURL(file);
  };

  const save = async () => {
    setSaving(true);
    try {
      const hasValue = Boolean(code.trim() || note.trim() || img);
      await onSaved(hasValue ? { code: code.trim() || '예약 캡처', note: note.trim(), img } : null);
      toast.show(hasValue ? '바우처를 일정 카드에 붙였어요.' : '바우처를 삭제했어요.', 'success');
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
      title="예약 바우처 지갑"
      subtitle={`${item.title} · ${item.time}`}
      footer={
        <button type="button" className="btn-primary" disabled={saving} onClick={save}>
          <Ticket size={16} /> {saving ? '저장 중…' : item.voucher ? '바우처 수정 저장' : '바우처 저장하기'}
        </button>
      }
    >
      <div className="space-y-3 pb-2">
        {img && <img src={img} alt="바우처 캡처" className="max-h-44 w-full rounded-xl border border-[#E5E8EB] bg-[#F7F8FA] object-contain" />}
        <div>
          <label className="label" htmlFor="v-code">
            예약번호 / QR 코드 텍스트
          </label>
          <input id="v-code" className="input font-mono" placeholder="예: RES-2026-8841" value={code} maxLength={40} onChange={(e) => setCode(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="v-note">
            예약 메모 (좌석·입장시간)
          </label>
          <input id="v-note" className="input" placeholder="예: 창가석 예약, 10분 전 도착" value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="v-file">
            예약 캡처 사진 첨부 (선택)
          </label>
          <input id="v-file" type="file" accept="image/*" className="block w-full text-[12px] text-ink-mute" onChange={(e) => pickImage(e.target.files?.[0])} />
        </div>
        {item.voucher && (
          <button
            type="button"
            onClick={async () => {
              await onSaved(null);
              toast.show('바우처를 지웠어요.');
              onClose();
            }}
            className="w-full rounded-xl bg-[#FFF1F2] py-2.5 text-[12.5px] font-bold text-[#D14343]"
          >
            바우처 삭제
          </button>
        )}
      </div>
    </Sheet>
  );
}
