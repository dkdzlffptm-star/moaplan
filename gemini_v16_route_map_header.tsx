// [RouteMap 카드 헤더 버튼부 TSX 수정안]
// 390px 폭에서도 '+ 지도에서 추가' 라벨이 줄바꿈·잘림 없이 유지되고 '접기' 버튼과 6px 간격 확보
<div className="flex min-w-0 items-center justify-between gap-2">
  <div className="flex min-w-0 items-center gap-1.5">
    <span className="truncate text-t3 font-bold text-ink dark:text-white">
      {tr(`Day ${dayNumber} 이동 동선 지도`, `Day ${dayNumber} Route Map`)}
    </span>
    {totalDistanceText && (
      <span className="shrink-0 text-t6 font-semibold tabular-nums text-ink-mute dark:text-white/60">
        {totalDistanceText}
      </span>
    )}
  </div>

  <div className="route-map-header-actions">
    <button
      type="button"
      onClick={onOpenMapPicker}
      data-testid="route-map-add-place"
      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-btn bg-brand px-2.5 py-1.5 text-t6 font-bold leading-none text-white transition-colors hover:bg-brand-600 active:bg-brand-700"
    >
      <Plus size={14} strokeWidth={2.5} className="shrink-0" />
      <span>{tr('지도에서 추가', 'Add on map')}</span>
    </button>

    <button
      type="button"
      onClick={onToggleCollapse}
      data-testid="route-map-toggle-collapse"
      className="inline-flex min-h-[36px] shrink-0 items-center justify-center whitespace-nowrap rounded-btn border border-hairline bg-white px-2.5 py-1.5 text-t6 font-semibold leading-none text-ink-soft transition-colors active:bg-subtle dark:border-white/15 dark:bg-white/5 dark:text-white/80"
    >
      {isCollapsed ? tr('펼치기', 'Expand') : tr('접기', 'Collapse')}
    </button>
  </div>
</div>