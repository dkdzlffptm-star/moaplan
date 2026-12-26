import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { registerOverlay } from '../../lib/overlay';
import { t } from '../../lib/i18n';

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
  /**
   * tall: 화면을 거의 다 채우는 시트(v23.25) — 장소 검색처럼 목록이 길고
   * 입력창이 늘 위에 있어야 하는 화면에서 쓴다. 기본은 내용 높이만큼만 올라온다.
   */
  size?: 'default' | 'tall';
}

/** 겹쳐 열린 시트 수 — 하나가 닫혀도 아래 시트가 열려 있으면 본문 스크롤 잠금을 유지한다. */
let openSheetCount = 0;

export function Sheet({ open, onClose, title, subtitle, children, footer, escapeDisabled = false, size = 'default' }: SheetProps) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const escapeRef = useRef(escapeDisabled);
  escapeRef.current = escapeDisabled;
  const dialogRef = useRef<HTMLDivElement | null>(null);
  /** 키보드가 올라오면 visual viewport 가 줄어든다 — 시트 바닥을 그 위로 올린다. */
  const [viewport, setViewport] = useState<{ height: number; bottom: number } | null>(null);

  /*
   * v23.141 ③ — 모달과 같은 포커스 계약: 열면 시트 안으로 포커스를 옮기고(내용의 autoFocus 가 있으면 그대로),
   * 닫으면 열기 전 요소로 돌려보낸다. Tab 은 시트 안에서만 돈다.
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
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !escapeRef.current) {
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

  useEffect(() => {
    if (!open) return;
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!vv) return;
    const update = () => {
      // iOS 사파리는 키보드가 열려도 layout viewport 가 그대로라, fixed bottom 시트가 가려진다.
      const gap = Math.max(0, window.innerHeight - (vv.height + vv.offsetTop));
      setViewport({ height: Math.round(vv.height), bottom: Math.round(gap) });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [open]);

  if (!open) return null;

  /* v23.107 ② — 모달과 같은 결로 딤 45% → 55% + 약한 블러(2px). 뒤 화면이 시트 내용과 겹쳐 보이지 않게.
     v23.108 ② — 모달과 함께 한 단계 더(55% → 65% + blur 4px). */
  return createPortal(
    <div className="fixed inset-0 z-[900] flex justify-center bg-[#0B1220]/65 backdrop-blur-[4px] animate-fade-in" onClick={onClose}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`absolute flex w-full max-w-[480px] flex-col overflow-hidden rounded-t-[24px] bg-white shadow-sheet animate-sheet-up outline-none ${
          size === 'tall' ? 'h-[92dvh]' : 'max-h-[92dvh]'
        }`}
        style={{
          bottom: viewport?.bottom ? viewport.bottom : 0,
          maxHeight: viewport ? Math.max(240, Math.min(viewport.height - 8, 900)) : undefined,
        }}
        onClick={(e) => e.stopPropagation()}
        onFocusCapture={(e) => {
          // 키보드에 가려진 입력칸을 화면 가운데로 끌어올린다.
          const target = e.target as HTMLElement | null;
          if (!target || !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
          window.setTimeout(() => {
            try {
              target.scrollIntoView({ block: 'center', behavior: 'smooth' });
            } catch {
              /* ignore */
            }
          }, 260);
        }}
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
            aria-label={t('common.close')}
          >
            <X size={18} />
          </button>
        </div>
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 ${footer ? 'pb-5' : 'pb-[calc(env(safe-area-inset-bottom,0px)+20px)]'}`}>{children}</div>
        {footer && <div className="border-t border-[#F2F4F6] px-5 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] pt-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
