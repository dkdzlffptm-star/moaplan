import React from 'react';

interface PhotobookTabProps {
  photos: Array<{ id: string; url: string; caption?: string }>;
  isPro: boolean;
  onUploadPhotos: () => void;
  onExportPdfZip: () => void;
  onOpenProModal: (source: string) => void;
}

export function PhotobookTab({
  photos,
  isPro,
  onUploadPhotos,
  onExportPdfZip,
  onOpenProModal,
}: PhotobookTabProps) {
  const freeLimit = 30;
  const isEmpty = photos.length === 0;

  return (
    <div data-testid="photobook-tab" className="space-y-4 p-4">
      {/* 상단 용량 및 화질 안내 바 */}
      <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
        <span className="text-xs font-medium text-slate-600">
          {isPro ? 'PRO 무제한 · 고화질(1,920px)' : `무료 한도: 일정당 ${freeLimit}장 · 표준(1,080px)`}
        </span>
        {!isPro && (
          <button
            type="button"
            data-testid="photobook-pro-badge"
            onClick={() => onOpenProModal('photobook_header')}
            className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-600"
          >
            PRO 혜택 보기
          </button>
        )}
      </div>

      {/* 사진 0장일 때도 PRO 가치를 미리 체험·확인할 수 있는 프리뷰 카드 */}
      {isEmpty ? (
        <div
          data-testid="photobook-empty-pro-preview"
          className="rounded-2xl border border-indigo-100 bg-gradient-to-b from-indigo-50/60 to-white p-5 text-center"
        >
          <p className="text-sm font-bold text-slate-900">
            여행 사진을 올리면 자동 타임라인 앨범이 완성돼요
          </p>
          <p className="mt-1 text-xs text-slate-500">
            일정당 30장까지 무료로 만들고, 언제든 원본급 앨범으로 소장할 수 있어요.
          </p>

          {/* PRO로 달라지는 점 시각 비교 카드 */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 text-left">
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <span className="text-[11px] font-semibold text-slate-400">무료 기본</span>
              <p className="mt-1 text-xs font-bold text-slate-700">일정당 30장</p>
              <p className="text-[11px] text-slate-500">표준 화질(1,080px)</p>
            </div>
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
              <span className="text-[11px] font-semibold text-indigo-600">MOAPLAN PRO</span>
              <p className="mt-1 text-xs font-bold text-indigo-950">장수 무제한 · PDF/ZIP</p>
              <p className="text-[11px] text-indigo-700">고화질(1,920px) 일괄 저장</p>
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              data-testid="photobook-upload-btn"
              onClick={onUploadPhotos}
              className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-semibold text-white"
            >
              + 첫 사진 올리기 (무료)
            </button>
            {!isPro && (
              <button
                type="button"
                data-testid="photobook-empty-pro-cta"
                onClick={() => onOpenProModal('photobook_empty_card')}
                className="rounded-xl border border-indigo-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-indigo-600"
              >
                PDF·ZIP 미리보기
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 기존 사진 그리드 영역 */}
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo) => (
              <img
                key={photo.id}
                src={photo.url}
                alt={photo.caption || '여행 사진'}
                className="aspect-square w-full rounded-lg object-cover"
              />
            ))}
          </div>

          {/* 사진이 있을 때 PDF·ZIP 저장 버튼 (무료 유저 클릭 시 PRO 안내 모달 연결) */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              data-testid="photobook-upload-btn"
              onClick={onUploadPhotos}
              className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700"
            >
              + 사진 추가
            </button>
            <button
              type="button"
              data-testid="photobook-export-btn"
              onClick={() => (isPro ? onExportPdfZip() : onOpenProModal('photobook_export'))}
              className="flex-1 rounded-xl bg-slate-900 py-2.5 text-xs font-semibold text-white"
            >
              {isPro ? '고화질 PDF·ZIP 저장' : 'PRO 고화질 PDF·ZIP 저장'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}