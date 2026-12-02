// [TimelineTab 하단 액션 바 TSX]
// 기존 i18n 키(timeline.addPlace, timeline.bulkOrder) 및 data-testid 유지
<div className="timeline-action-bar flex items-stretch gap-2 pt-1">
  {/* 주 액션: 장소 추가 */}
  <button
    type="button"
    onClick={onAdd}
    data-testid="timeline-add-place"
    className="flex min-h-[46px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn bg-brand px-3.5 py-2.5 text-[13px] font-bold leading-none text-white shadow-sm transition-colors hover:bg-brand-600 active:bg-brand-700"
  >
    <Plus size={17} strokeWidth={2.5} className="shrink-0" />
    <span className="truncate">{t('timeline.addPlace')}</span>
  </button>

  {/* 보조 액션 1: 메모 추가 */}
  <button
    type="button"
    onClick={onAddMemo}
    data-testid="timeline-add-memo"
    aria-label={tr('메모 추가', 'Add note')}
    className="flex min-h-[46px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-btn border border-[#E5C98F] bg-[#FFF9EC] px-3 py-2.5 text-[12.5px] font-bold leading-none text-[#7A5A12] transition-colors active:bg-[#FFF3D6] dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200"
  >
    <span aria-hidden="true" className="text-[14px] leading-none">
      📝
    </span>
    <span>{tr('메모', 'Note')}</span>
  </button>

  {/* 보조 액션 2: 일괄 순서 변경 (아이콘 전용 + aria-label + testid) */}
  <button
    type="button"
    onClick={actions.onOpenBulk}
    data-testid="timeline-bulk-order"
    aria-label={t('timeline.bulkOrder')}
    title={t('timeline.bulkOrder')}
    className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-btn border border-hairline bg-white text-ink-soft transition-colors hover:bg-subtle active:bg-subtle dark:border-white/15 dark:bg-white/5 dark:text-white/80"
  >
    <ArrowUpDown size={18} strokeWidth={2} aria-hidden="true" />
  </button>
</div>