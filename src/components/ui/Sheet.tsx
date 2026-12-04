import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { registerOverlay } from '../../lib/overlay';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * 시트 위에 또 다른 시트(장소 설명 등)가 열려 있을 때 부모 시트가 Escape 로 함께 닫히지 않게 한다.
   */
  escapeDisabled?: boolean;
}

/** 겹쳐 열린 시트 수 — 하나가 닫혀도 아래 시트가 열려 있으면 본문 스크롤 잠금을 유지한다. */
let openSheetCount = 0;

export function Sheet({ open, onClose, title, subtitle, children, footer, escapeDisabled = false }: SheetProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const escapeRef = useRef(escapeDisabled);
  escapeRef.current = escapeDisabled;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !escapeRef.current) closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    openSheetCount += 1;
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      openSheetCount = Math.max(0, openSheetCount - 1);
      if (openSheetCount === 0) document.body.classList.remove('modal-open');
    };
  }, [open]);

  // 안드로이드 뒤로가기 → 이 시트부터 닫기
  useEffect(() => {
    if (!open) return;
    return registerOverlay(() => closeRef.current());
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[900] flex justify-center bg-[#0B1220]/45 animate-fade-in" onClick={onClose}>
      <div
        className="absolute bottom-0 flex max-h-[92dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[24px] bg-white shadow-sheet animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-start justify-between px-5 pb-2 pt-3">
          <div>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E5E8EB]" />
            {title && <h2 className="text-[18px] font-bold tracking-tight text-ink">{title}</h2>}
            {subtitle && <p className="mt-1 text-[13px] leading-relaxed text-ink-mute">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-3 rounded-full p-2 text-ink-mute transition-colors active:bg-[#F2F4F6]"
            aria-label="닫기"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-[#F2F4F6] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] pt-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
