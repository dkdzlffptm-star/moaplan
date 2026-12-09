import { useEffect, useState } from 'react';
import { Check, Copy, Maximize2, RefreshCw, Ticket, X } from 'lucide-react';
import type { PlanItem, Voucher } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { compressImageFile } from '../../lib/photobook';
import { copyText } from '../../lib/format';
import { timeText } from '../../lib/itemOrder';
import { useTranslate } from '../../lib/i18n';

/**
 * 사진만 붙인 바우처는 코드 자리에 '예약 캡처'를 저장해 왔다(기존 데이터 호환).
 * English 화면에서는 그 저장값을 영문 라벨로 바꿔 보여 준다.
 */
const IMAGE_ONLY_CODE = '예약 캡처';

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
  const tr = useTranslate();
  const codeText = (value: string) => (value === IMAGE_ONLY_CODE ? tr(IMAGE_ONLY_CODE, 'Reservation photo') : value);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [img, setImg] = useState('');
  const [used, setUsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    setCode(item.voucher?.code ?? '');
    setNote(item.voucher?.note ?? '');
    setImg(item.voucher?.img ?? '');
    setUsed(Boolean(item.voucher?.used));
    setZoomOpen(false);
  }, [open, item]);

  if (!item) return null;

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    setCompressing(true);
    try {
      // 10MB 원본 캡처를 그대로 저장하면 브라우저 저장 공간이 터진다 → 1,280px WebP로 줄인다.
      const compressed = await compressImageFile(file, 1280, 0.72);
      setImg(compressed.data_url);
      toast.show(tr(`예약 캡처를 첨부했어요 (${compressed.orig_kb}KB → ${compressed.comp_kb}KB)`, `Attached the booking photo (${compressed.orig_kb}KB → ${compressed.comp_kb}KB)`), 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('사진을 첨부하지 못했어요.', "Couldn't attach the photo."), 'error');
    } finally {
      setCompressing(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const hasValue = Boolean(code.trim() || note.trim() || img);
      await onSaved(hasValue ? { code: code.trim() || IMAGE_ONLY_CODE, note: note.trim(), img, used } : null);
      toast.show(hasValue ? tr('바우처를 일정 카드에 붙였어요.', 'Voucher attached to the card.') : tr('바우처를 삭제했어요.', 'Voucher deleted.'), 'success');
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : tr('저장하지 못했어요.', "Couldn't save."), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={tr('예약 바우처 지갑', 'Booking voucher wallet')}
        subtitle={`${item.title} · ${timeText(item.time)}`}
        footer={
          <button type="button" className="btn-primary" disabled={saving || compressing} onClick={save}>
            <Ticket size={16} /> {compressing ? tr('사진 압축 중…', 'Compressing photo…') : saving ? tr('저장 중…', 'Saving…') : item.voucher ? tr('바우처 수정 저장', 'Save changes') : tr('바우처 저장하기', 'Save voucher')}
          </button>
        }
      >
        <div className="space-y-3 pb-2">
          {img ? (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="relative block w-full overflow-hidden rounded-xl border border-[#E5E8EB] bg-[#F7F8FA]"
              aria-label={tr('바우처 크게 보기', 'View voucher full size')}
              data-testid="voucher-zoom"
            >
              <img src={img} alt={tr('바우처 캡처', 'Voucher screenshot')} className="max-h-44 w-full object-contain" />
              <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-lg bg-[#191F28]/80 px-2 py-1 text-[10.5px] font-bold text-white">
                <Maximize2 size={11} /> {tr('현장에서 크게 보기', 'Show full size on site')}
              </span>
            </button>
          ) : null}
          {code && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="flex w-full items-center justify-between gap-2 rounded-xl bg-[#0B1220] px-3 py-3 text-left text-white"
              data-testid="voucher-big-code"
            >
              <span className="min-w-0">
                <span className="block text-[10px] font-semibold text-white/60">{tr('예약번호 · 게이트에서 크게 보기', 'Booking ref · open large at the gate')}</span>
                <span className="mt-0.5 block truncate font-mono text-[17px] font-extrabold tracking-wider">{codeText(code)}</span>
              </span>
              <Maximize2 size={16} className="shrink-0 text-white/70" />
            </button>
          )}
          <div>
            <label className="label" htmlFor="v-code">
              {tr('예약번호 / QR 코드 텍스트', 'Booking number / QR text')}
            </label>
            <input id="v-code" className="input font-mono" placeholder={tr('예: RES-2026-8841', 'e.g. RES-2026-8841')} value={code} maxLength={40} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="v-note">
              {tr('예약 메모 (좌석·입장시간)', 'Booking note (seat, entry time)')}
            </label>
            <input id="v-note" className="input" placeholder={tr('예: 창가석 예약, 10분 전 도착', 'e.g. window seat, arrive 10 min early')} value={note} maxLength={60} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="v-file">
              {tr('예약 캡처 사진 첨부 (선택 · 자동 압축)', 'Attach a booking screenshot (optional, auto-compressed)')}
            </label>
            <input id="v-file" type="file" accept="image/*" className="block w-full text-[12px] text-ink-mute" onChange={(e) => void pickImage(e.target.files?.[0])} />
            <p className="mt-1 text-[10.5px] text-ink-faint">{tr('사진은 1,280px WebP로 줄여 저장해요. 원본 그대로면 저장 공간이 금방 차요.', 'Photos are shrunk to 1,280px WebP; originals would fill up storage fast.')}</p>
          </div>
          <label className="flex items-center justify-between rounded-xl border border-[#EEF1F5] p-3">
            <span>
              <span className="block text-[12.5px] font-semibold text-ink">{tr('사용 완료', 'Used')}</span>
              <span className="mt-0.5 block text-[10.5px] text-ink-mute">{tr('입장·탑승 후 체크하면 지갑에서 흐리게 보여요.', 'Tick it after entry and it dims in the wallet.')}</span>
            </span>
            <input type="checkbox" checked={used} onChange={(e) => setUsed(e.target.checked)} className="h-5 w-5 accent-[#3186FF]" aria-label={tr('바우처 사용 완료', 'Mark voucher as used')} />
          </label>
          {item.voucher && (
            <button
              type="button"
              onClick={async () => {
                await onSaved(null);
                toast.show(tr('바우처를 지웠어요.', 'Voucher deleted.'));
                onClose();
              }}
              className="w-full rounded-xl bg-[#FFF1F2] py-2.5 text-[12.5px] font-bold text-[#D14343]"
            >
              {tr('바우처 삭제', 'Delete voucher')}
            </button>
          )}
        </div>
      </Sheet>

      {zoomOpen && (
        <div className="fixed inset-0 z-[980] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label={tr('바우처 크게 보기', 'View voucher full size')}>
          <div className="flex items-center justify-between px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+12px)]">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-extrabold text-ink">{item.title}</p>
              <p className="text-[11px] text-ink-mute">{timeText(item.time)} · {tr('현장 제시용', 'to show on site')}</p>
            </div>
            <button type="button" onClick={() => setZoomOpen(false)} className="rounded-full p-2 text-ink-soft active:bg-[#F2F4F6]" aria-label={tr('닫기', 'Close')}>
              <X size={20} />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-white px-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
            {img ? <img src={img} alt={tr('바우처 원본', 'Voucher image')} className="max-h-[62vh] w-full object-contain" /> : null}
            {code && (
              <div className="w-full rounded-2xl bg-[#0B1220] px-4 py-5 text-center text-white">
                <p className="text-[10.5px] font-semibold text-white/60">{tr('예약번호', 'Booking ref')}</p>
                <p className="mt-1 break-all font-mono text-[26px] font-extrabold tracking-widest">{codeText(code)}</p>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(code);
                    toast.show(ok ? tr('예약번호를 복사했어요.', 'Booking number copied.') : tr('복사에 실패했어요.', "Couldn't copy."), ok ? 'success' : 'error');
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-[12px] font-bold"
                >
                  <Copy size={12} /> {tr('번호 복사', 'Copy number')}
                </button>
              </div>
            )}
            {note && <p className="text-center text-[12.5px] text-ink-mute">{note}</p>}
            <p className="text-center text-[10.5px] text-ink-faint">{tr('화면 밝기를 최대로 올리고 직원에게 보여 주세요.', 'Turn the brightness up and show it to the staff.')}</p>
          </div>
        </div>
      )}
    </>
  );
}

/** 타임라인에 흩어진 예약 바우처를 시간순으로 한 번에 보는 지갑 */
export function VoucherWalletSheet({
  open,
  items,
  onClose,
  onOpen,
  onToggleUsed,
  onCopy,
}: {
  open: boolean;
  items: PlanItem[];
  onClose: () => void;
  onOpen: (item: PlanItem) => void;
  onToggleUsed: (item: PlanItem) => void;
  onCopy: (text: string) => void;
}) {
  const tr = useTranslate();
  const codeText = (value: string) => (value === IMAGE_ONLY_CODE ? tr(IMAGE_ONLY_CODE, 'Reservation photo') : value);
  const vouchers = items
    .filter((item) => item.voucher)
    .sort((a, b) => a.day_index - b.day_index || (a.time || '99:99').localeCompare(b.time || '99:99'));
  const remaining = vouchers.filter((item) => !item.voucher?.used).length;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tr('바우처 모아보기', 'All vouchers')}
      subtitle={tr(
        `예약 ${vouchers.length}건 · 사용 전 ${remaining}건`,
        `${vouchers.length} booking${vouchers.length === 1 ? '' : 's'} · ${remaining} unused`,
      )}
    >
      <div className="space-y-2 pb-2" data-testid="voucher-wallet">
        {vouchers.length === 0 && (
          <div className="rounded-2xl bg-[#F7F8FA] px-5 py-8 text-center">
            <span className="text-[26px]">🎫</span>
            <p className="mt-2 text-[13px] font-semibold text-ink-soft">{tr('아직 등록된 바우처가 없어요', 'No vouchers saved yet')}</p>
            <p className="mt-0.5 text-[11.5px] text-ink-mute">
              {tr('일정 카드의 ‘바우처+’로 예약번호·QR을 붙여 두면 현장에서 바로 꺼내 쓸 수 있어요.', 'Save a booking number or QR with “Voucher+” on a card and pull it up on site.')}
            </p>
          </div>
        )}
        {vouchers.map((item) => {
          const used = Boolean(item.voucher?.used);
          return (
            <div
              key={item.id}
              className={`rounded-2xl border p-3 ${used ? 'border-[#EEF1F5] bg-[#F7F8FA]' : 'border-[#E5E8EB] bg-white'}`}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[13px] font-bold ${used ? 'text-ink-faint line-through' : 'text-ink'}`}>
                    Day {item.day_index} · {timeText(item.time)} · {item.title}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-soft">{codeText(item.voucher?.code ?? '')}</p>
                  {item.voucher?.note && <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-mute">{item.voucher.note}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => onToggleUsed(item)}
                  className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[10.5px] font-bold ${
                    used ? 'bg-[#E8F7EF] text-[#0F8A4B]' : 'bg-[#F2F4F6] text-ink-soft'
                  }`}
                  aria-pressed={used}
                >
                  {used ? <Check size={11} /> : <RefreshCw size={11} />} {used ? tr('사용 완료', 'Used') : tr('사용 전', 'Unused')}
                </button>
              </div>
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className="flex-1 rounded-lg bg-[#0B1220] py-2 text-[11.5px] font-bold text-white"
                >
                  {tr('크게 보기 · 수정', 'Open · edit')}
                </button>
                <button
                  type="button"
                  onClick={() => onCopy(item.voucher?.code ?? '')}
                  className="flex items-center justify-center gap-1 rounded-lg bg-[#F2F4F6] px-3 py-2 text-[11.5px] font-bold text-ink-soft"
                >
                  <Copy size={11} /> {tr('번호', 'Number')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
