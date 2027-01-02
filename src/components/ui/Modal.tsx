import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { registerOverlay } from '../../lib/overlay';
import { useToast } from './Toast';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  label?: string;
  dismissable?: boolean;
  /** v23.163 ② — 320px 초소형 폭에서 페이월 대화상자가 화면을 더 써서 비교표 값 줄까지 보이게 한다(그 밖 모달은 그대로 88dvh). */
  dialogClassName?: string;
  /**
   * v23.172 ③ — 이 모달 위에 다른 모달(예: 05b 위의 LegalModal)이 열려 있는 동안,
   * 아래 모달의 Esc 닫기·Tab 포커스 가둠을 잠시 멈춘다(두 모달이 같은 키를 가로채는 것을 막는다 — 교차리뷰 [상]).
   */
  inactive?: boolean;
}

export function Modal({ open, onClose, children, label, dismissable = true, dialogClassName = '', inactive = false }: ModalProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  /* v23.202 ② — 확인 모달이 열릴 때 배경의 이전 토스트(백업 완료 등)를 닫는다 — 토스트(z-1000)가 모달(z-940) 위로 겹쳐 보이던 문제. */
  const { dismissToast } = useToast();
  useEffect(() => {
    if (open) dismissToast();
  }, [open, dismissToast]);

  /*
   * v23.141 ③ — 접근성 감사에서 드러난 모달 포커스 결함 수정:
   * 열면 대화상자 안으로 포커스를 옮기고(내용에 autoFocus 가 있으면 그대로 둔다),
   * 닫으면 열기 전에 포커스가 있던 요소로 돌려보낸다. Tab 은 대화상자 안에서만 돈다(포커스 가둠).
   * 대화상자 자신은 tabIndex=-1 이라 :focus-visible 테두리가 그리지 않는다(index.css 예외).
   */
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const dlg = dialogRef.current;
    if (dlg && !dlg.contains(document.activeElement)) {
      try {
        dlg.focus({ preventScroll: true });
      } catch {
        dlg.focus();
      }
    }
    return () => {
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        try {
          prev.focus({ preventScroll: true });
        } catch {
          prev.focus();
        }
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open || inactive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissable) {
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const dlg = dialogRef.current;
      if (!dlg) return;
      const items = (Array.from(dlg.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')) as HTMLElement[]).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 || r.height > 0;
      });
      if (items.length === 0) {
        e.preventDefault();
        dlg.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (active === first || active === dlg || !dlg.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('modal-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
    };
  }, [open, dismissable, inactive]);

  // 안드로이드 뒤로가기 → 이 모달부터 닫기
  useEffect(() => {
    if (!open || inactive) return;
    return registerOverlay(() => {
      if (dismissable) closeRef.current();
    });
  }, [open, dismissable, inactive]);

  if (!open) return null;

  /* v23.107 ② — 딤을 소폭 올리고(50% → 60%) 약한 블러(2px)를 더해 뒤 화면(예: 마이의 노란 경고 배너)이 모달 내용과 겹쳐 읽히지 않게 한다.
     v23.108 ② — 60% + blur 2px 로는 노란 배너 바탕색·윤곽 잔상이 남아(Gemini Pro 05i·05b-360) → 70% + blur 4px 로 한 단계 더. */
  return createPortal(
    <div
      className="fixed inset-0 z-[940] flex items-center justify-center bg-[#0B1220]/70 px-5 backdrop-blur-[4px] animate-fade-in"
      onClick={() => dismissable && onClose()}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`max-h-[88dvh] w-full max-w-[420px] overflow-y-auto rounded-[24px] bg-white p-5 shadow-2xl animate-pop outline-none ${dialogClassName}`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
