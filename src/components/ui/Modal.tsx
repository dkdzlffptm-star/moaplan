import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { registerOverlay } from '../../lib/overlay';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label?: string;
  dismissable?: boolean;
}

export function Modal({ open, onClose, children, label, dismissable = true }: ModalProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissable) closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [open, dismissable]);

  // 안드로이드 뒤로가기 → 이 모달부터 닫기
  useEffect(() => {
    if (!open) return;
    return registerOverlay(() => {
      if (dismissable) closeRef.current();
    });
  }, [open, dismissable]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[940] flex items-center justify-center bg-[#0B1220]/50 px-5 animate-fade-in"
      onClick={() => dismissable && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="max-h-[88dvh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
