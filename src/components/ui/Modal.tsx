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

  /* v23.107 ② — 딤을 소폭 올리고(50% → 60%) 약한 블러(2px)를 더해 뒤 화면(예: 마이의 노란 경고 배너)이 모달 내용과 겹쳐 읽히지 않게 한다.
     v23.108 ② — 60% + blur 2px 로는 노란 배너 바탕색·윤곽 잔상이 남아(Gemini Pro 05i·05b-360) → 70% + blur 4px 로 한 단계 더. */
  return createPortal(
    <div
      className="fixed inset-0 z-[940] flex items-center justify-center bg-[#0B1220]/70 px-5 backdrop-blur-[4px] animate-fade-in"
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
