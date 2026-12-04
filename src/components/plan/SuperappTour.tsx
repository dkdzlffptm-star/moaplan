import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, HelpCircle, X } from 'lucide-react';
import { tr } from '../../lib/i18n';

/**
 * 초보자 3단계 가이드 — "처음 열어도 3분 안에 쓰는 법을 알게" 하는 장치.
 *
 *  - 일정 화면을 처음 열면 한 번 자동으로 뜨고, 건너뛰기/완료하면 다시 뜨지 않는다(localStorage).
 *  - 도구(⋯) 시트의 '사용법 다시 보기'로 언제든 다시 열 수 있다.
 *  - 화면을 잠그지 않는다: 딤 위에서도 스크롤·뒤로가기는 그대로 동작하고, '건너뛰기'는 항상 있다.
 */
const STORAGE_PREFIX = 'moaplan:tour:v20';

export interface TourStep {
  /** 스포트라이트를 비출 요소 (CSS selector) */
  selector: string;
  title: string;
  body: string;
}

/** 안내는 기기당 한 번만 — 어느 일정에서 닫았든 다시 자동으로 뜨지 않는다(? 로는 언제든). */
export function tourStorageKey(): string {
  return STORAGE_PREFIX;
}

export function isTourDone(_planId?: string): boolean {
  try {
    // 회귀 테스트는 '이미 쓰던 사용자'로 실행한다(가이드가 클릭을 가리지 않도록).
    if (window.localStorage.getItem('moaplan:tour:optout') === '1') return true;
    return window.localStorage.getItem(tourStorageKey()) === 'done';
  } catch {
    return true; // 저장이 막힌 브라우저에서는 방해하지 않는다
  }
}

export function markTourDone(_planId?: string): void {
  try {
    window.localStorage.setItem(tourStorageKey(), 'done');
  } catch {
    /* ignore */
  }
}

export function tourSteps(): TourStep[] {
  return [
    {
      selector: '[data-tour="timeline"]',
      title: tr('일정은 시간 순서대로 보여요', 'Your day, in order'),
      body: tr(
        '장소 카드를 끌면 순서가 바뀌고, 주소·지도를 누르면 길찾기가 열려요.',
        'Drag a card to reorder it. Tap the address or map to open directions.',
      ),
    },
    {
      selector: '[data-testid="timeline-add-place"]',
      title: tr('여기를 눌러 장소를 추가해요', 'Add a place here'),
      body: tr(
        '이름으로 검색하면 사진·주소와 함께 보여서 엉뚱한 곳을 고르지 않아요. 지도에서 찍어도 돼요.',
        'Search by name to see the photo and address, or pick a point on the map.',
      ),
    },
    {
      selector: '[data-testid="plan-share"]',
      title: tr('공유하면 함께 고쳐요', 'Share to plan together'),
      body: tr(
        '링크를 보내면 일행이 같은 일정을 보고 함께 고칠 수 있어요.',
        'Send the link and everyone can view and edit the same plan.',
      ),
    },
  ];
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function measure(selector: string): Rect | null {
  const el = document.querySelector(selector) as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width < 8 || r.height < 8) return null;
  // 화면 밖(스크롤 위)이면 스포트라이트 대신 가운데 카드로 안내한다.
  if (r.bottom < 60 || r.top > window.innerHeight - 40) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

export function SuperappTour({
  open,
  steps,
  onClose,
}: {
  open: boolean;
  steps: TourStep[];
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const total = steps.length;

  const current = steps[Math.min(step, total - 1)];

  const update = useCallback(() => {
    setRect(current ? measure(current.selector) : null);
  }, [current]);

  useLayoutEffect(() => {
    if (!open) return;
    update();
    const id = window.setTimeout(update, 260); // 시트 닫힘 애니메이션 뒤 다시 잰다
    return () => window.clearTimeout(id);
  }, [open, update, step]);

  useEffect(() => {
    if (!open) return;
    const onScroll = () => update();
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, update]);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setStep((s) => Math.min(total - 1, s + 1));
      if (e.key === 'ArrowLeft') setStep((s) => Math.max(0, s - 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, total]);

  if (!open || !current) return null;

  const pad = 6;
  const spot = rect
    ? {
        top: Math.max(0, rect.top - pad),
        left: Math.max(0, rect.left - pad),
        width: Math.min(window.innerWidth, rect.width + pad * 2),
        height: Math.min(window.innerHeight, rect.height + pad * 2),
      }
    : null;

  // 말풍선은 스포트라이트 아래(공간이 없으면 위)에 붙인다.
  const cardTop = spot ? Math.min(window.innerHeight - 190, spot.top + spot.height + 12) : 0;
  const cardAbove = spot ? spot.top + spot.height + 200 > window.innerHeight : false;
  // 스포트라이트가 화면 대부분을 차지하면(타임라인) 위·아래 모두 가리므로 하단에 붙인다.
  const spotlightBig = spot ? spot.height > window.innerHeight * 0.55 : true;

  const dim = 'bg-[#0B1220]/62';
  const overlay = (
    <div className="fixed inset-0 z-[960]" data-testid="tour-overlay" role="dialog" aria-modal="false" aria-label={tr('사용법 안내', 'Quick tour')}>
      {spot ? (
        <>
          <div className={`pointer-events-none absolute inset-x-0 top-0 ${dim}`} style={{ height: spot.top }} />
          <div className={`pointer-events-none absolute inset-x-0 bottom-0 ${dim}`} style={{ top: spot.top + spot.height }} />
          <div className={`pointer-events-none absolute left-0 ${dim}`} style={{ top: spot.top, height: spot.height, width: spot.left }} />
          <div
            className={`pointer-events-none absolute right-0 ${dim}`}
            style={{ top: spot.top, height: spot.height, left: spot.left + spot.width }}
          />
          <div
            className="pointer-events-none absolute rounded-[18px] border-2 border-white shadow-[0_0_0_3px_rgba(27,107,232,0.55)]"
            style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
          />
        </>
      ) : (
        <div className={`pointer-events-none absolute inset-0 ${dim}`} />
      )}

      <div
        className="absolute inset-x-3 mx-auto max-w-[420px]"
        style={
          spotlightBig
            ? { bottom: 86 }
            : spot
              ? cardAbove
                ? { bottom: window.innerHeight - spot.top + 12 }
                : { top: cardTop }
              : { top: '32%' }
        }
        data-testid={`tour-step-${step + 1}`}
      >
        <div className="rounded-[20px] bg-white p-4 shadow-2xl">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand">
              <HelpCircle size={15} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-bold text-brand">
                {tr('처음이신가요?', 'New here?')} {step + 1}/{total}
              </p>
              <p className="mt-0.5 text-[15px] font-extrabold leading-snug text-ink">{current.title}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">{current.body}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={tr('건너뛰기', 'Skip')}
              className="-mr-1 -mt-1 rounded-full p-1.5 text-ink-faint active:bg-subtle"
              data-testid="tour-skip-x"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <div className="flex flex-1 items-center gap-1" aria-hidden>
              {steps.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${i === step ? 'w-4 bg-brand' : 'w-1.5 bg-[#DDE3EA]'}`}
                />
              ))}
            </div>
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="rounded-lg px-2.5 py-2 text-[12px] font-bold text-ink-mute"
                data-testid="tour-prev"
              >
                {tr('이전', 'Back')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (step + 1 >= total) onClose();
                else setStep((s) => s + 1);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-brand px-3.5 py-2 text-[12.5px] font-bold text-white"
              data-testid="tour-next"
            >
              {step + 1 >= total ? tr('알겠어요, 시작할게요', 'Got it') : tr('다음', 'Next')}
              {step + 1 < total && <ArrowRight size={13} />}
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="mt-1 w-full py-1.5 text-[11px] font-semibold text-ink-faint"
            data-testid="tour-skip"
          >
            {tr('건너뛰기 · 도구(⋯) › 사용법 다시 보기에서 언제든 볼 수 있어요', 'Skip · find it again in ⋯ › Show the tour')}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
