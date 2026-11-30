import { useEffect, useState } from 'react';
import { Check, Copy, Maximize2, RefreshCw, Ticket, X } from 'lucide-react';
import type { PlanItem, Voucher } from '../../types';
import { Sheet } from '../ui/Sheet';
import { useToast } from '../ui/Toast';
import { compressImageFile } from '../../lib/photobook';
import { copyText } from '../../lib/format';
import { timeText } from '../../lib/itemOrder';
import { useTranslate } from '../../lib/i18n';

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
      toast.show(`예약 캡처를 첨부했어요 (${compressed.orig_kb}KB → ${compressed.comp_kb}KB)`, 'success');
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '사진을 첨부하지 못했어요.', 'error');
    } finally {
      setCompressing(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const hasValue = Boolean(code.trim() || note.trim() || img);
      await onSaved(hasValue ? { code: code.trim() || '예약 캡처', note: note.trim(), img, used } : null);
      toast.show(hasValue ? '바우처를 일정 카드에 붙였어요.' : '바우처를 삭제했어요.', 'success');
      onClose();
    } catch (error) {
      toast.show(error instanceof Error ? error.message : '저장하지 못했어요.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="예약 바우처 지갑"
        subtitle={`${item.title} · ${timeText(item.time)}`}
        footer={
          <button type="button" className="btn-primary" disabled={saving || compressing} onClick={save}>
            <Ticket size={16} /> {compressing ? '사진 압축 중…' : saving ? '저장 중…' : item.voucher ? '바우처 수정 저장' : '바우처 저장하기'}
          </button>
        }
      >
        <div className="space-y-3 pb-2">
          {img ? (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="relative block w-full overflow-hidden rounded-xl border border-[#E5E8EB] bg-[#F7F8FA]"
              aria-label="바우처 크게 보기"
              data-testid="voucher-zoom"
            >
              <img src={img} alt="바우처 캡처" className="max-h-44 w-full object-contain" />
              <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-lg bg-[#191F28]/80 px-2 py-1 text-[10.5px] font-bold text-white">
                <Maximize2 size={11} /> 현장에서 크게 보기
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
                <span className="block text-[10px] font-semibold text-white/60">예약번호 · 게이트에서 크게 보기</span>
                <span className="mt-0.5 block truncate font-mono text-[17px] font-extrabold tracking-wider">{code}</span>
              </span>
              <Maximize2 size={16} className="shrink-0 text-white/70" />
            </button>
          )}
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
              예약 캡처 사진 첨부 (선택 · 자동 압축)
            </label>
            <input id="v-file" type="file" accept="image/*" className="block w-full text-[12px] text-ink-mute" onChange={(e) => void pickImage(e.target.files?.[0])} />
            <p className="mt-1 text-[10.5px] text-ink-faint">사진은 1,280px WebP로 줄여 저장해요. 원본 그대로면 저장 공간이 금방 차요.</p>
          </div>
          <label className="flex items-center justify-between rounded-xl border border-[#EEF1F5] p-3">
            <span>
              <span className="block text-[12.5px] font-semibold text-ink">사용 완료</span>
              <span className="mt-0.5 block text-[10.5px] text-ink-mute">입장·탑승 후 체크하면 지갑에서 흐리게 보여요.</span>
            </span>
            <input type="checkbox" checked={used} onChange={(e) => setUsed(e.target.checked)} className="h-5 w-5 accent-[#3186FF]" aria-label="바우처 사용 완료" />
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
              바우처 삭제
            </button>
          )}
        </div>
      </Sheet>

      {zoomOpen && (
        <div className="fixed inset-0 z-[980] flex flex-col bg-white" role="dialog" aria-modal="true" aria-label="바우처 크게 보기">
          <div className="flex items-center justify-between px-4 pb-2 pt-[calc(env(safe-area-inset-top,0px)+12px)]">
            <div className="min-w-0">
              <p className="truncate text-[14px] font-extrabold text-ink">{item.title}</p>
              <p className="text-[11px] text-ink-mute">{timeText(item.time)} · 현장 제시용</p>
            </div>
            <button type="button" onClick={() => setZoomOpen(false)} className="rounded-full p-2 text-ink-soft active:bg-[#F2F4F6]" aria-label="닫기">
              <X size={20} />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 bg-white px-4 pb-[calc(env(safe-area-inset-bottom,0px)+16px)]">
            {img ? <img src={img} alt="바우처 원본" className="max-h-[62vh] w-full object-contain" /> : null}
            {code && (
              <div className="w-full rounded-2xl bg-[#0B1220] px-4 py-5 text-center text-white">
                <p className="text-[10.5px] font-semibold text-white/60">예약번호</p>
                <p className="mt-1 break-all font-mono text-[26px] font-extrabold tracking-widest">{code}</p>
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await copyText(code);
                    toast.show(ok ? '예약번호를 복사했어요.' : '복사에 실패했어요.', ok ? 'success' : 'error');
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-lg bg-white/15 px-3 py-1.5 text-[12px] font-bold"
                >
                  <Copy size={12} /> 번호 복사
                </button>
              </div>
            )}
            {note && <p className="text-center text-[12.5px] text-ink-mute">{note}</p>}
            <p className="text-center text-[10.5px] text-ink-faint">화면 밝기를 최대로 올리고 직원에게 보여 주세요.</p>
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
  const vouchers = items
    .filter((item) => item.voucher)
    .sort((a, b) => a.day_index - b.day_index || (a.time || '99:99').localeCompare(b.time || '99:99'));
  const remaining = vouchers.filter((item) => !item.voucher?.used).length;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="바우처 모아보기"
      subtitle={`예약 ${vouchers.length}건 · 사용 전 ${remaining}건`}
    >
      <div className="space-y-2 pb-2" data-testid="voucher-wallet">
        {vouchers.length === 0 && (
          <div className="rounded-2xl bg-[#F7F8FA] px-5 py-8 text-center">
            <span className="text-[26px]">🎫</span>
            <p className="mt-2 text-[13px] font-semibold text-ink-soft">아직 등록된 바우처가 없어요</p>
            <p className="mt-0.5 text-[11.5px] text-ink-mute">일정 카드의 &lsquo;바우처+&rsquo;로 예약번호·QR을 붙여 두면 현장에서 바로 꺼내 쓸 수 있어요.</p>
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
                  <p className="mt-0.5 truncate font-mono text-[11.5px] text-ink-soft">{item.voucher?.code}</p>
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
                  {used ? <Check size={11} /> : <RefreshCw size={11} />} {used ? '사용 완료' : '사용 전'}
                </button>
              </div>
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpen(item)}
                  className="flex-1 rounded-lg bg-[#0B1220] py-2 text-[11.5px] font-bold text-white"
                >
                  크게 보기 · 수정
                </button>
                <button
                  type="button"
                  onClick={() => onCopy(item.voucher?.code ?? '')}
                  className="flex items-center justify-center gap-1 rounded-lg bg-[#F2F4F6] px-3 py-2 text-[11.5px] font-bold text-ink-soft"
                >
                  <Copy size={11} /> 번호
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
