import React from 'react';

interface PlanHeaderProTeaserProps {
  isPro: boolean;
  placeCount: number;
  photoCount: number;
  isSharedView?: boolean;
  onOpenProModal: (source: string) => void;
}

/**
 * 무료 기능(일정·지도·공유·N빵·AI 코스·여행 모드)을 전혀 잠그지 않으면서,
 * 일정이 쌓일 때 자연스럽게 포토북 PRO 가치를 인지시키는 경량 티저.
 */
export function PlanHeaderProTeaser({
  isPro,
  placeCount,
  photoCount,
  isSharedView = false,
  onOpenProModal,
}: PlanHeaderProTeaserProps) {
  // 이미 PRO이거나 아직 일정이 비어 있으면 방해하지 않도록 숨김
  if (isPro || (placeCount === 0 && photoCount === 0 && !isSharedView)) {
    return null;
  }

  return (
    <button
      type="button"
      data-testid={isSharedView ? 'shared-pro-teaser' : 'plan-pro-teaser'}
      onClick={() => onOpenProModal(isSharedView ? 'shared_page_teaser' : 'plan_summary_teaser')}
      className="mt-2 flex w-full items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-left transition hover:bg-indigo-50"
    >
      <span className="text-xs text-slate-700">
        {isSharedView ? (
          <>
            함께 만든 일정·사진을 <strong className="font-semibold text-indigo-700">고화질(1,920px) PDF·ZIP</strong>으로 소장해보세요
          </>
        ) : (
          <>
            일정·공유·N빵은 계속 무료 · <strong className="font-semibold text-indigo-700">PRO 포토북</strong>으로 무제한 앨범 저장
          </>
        )}
      </span>
      <span className="ml-2 shrink-0 text-[11px] font-semibold text-indigo-600">자세히 ›</span>
    </button>
  );
}