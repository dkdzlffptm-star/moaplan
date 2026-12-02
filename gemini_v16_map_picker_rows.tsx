// [MapPickerSheet 결과 행 JSX 교체안]
// 리스트 컨테이너에 max-h-[340px] (또는 시트 내 스크롤 영역 max-h-[42vh]) 적용해 48px 썸네일 행 가독성 확보
const { photos: pickerPhotos, loadingMap: pickerLoading } = usePlaceThumbnails(
  suggestions.map((s) => ({
    name: s.name,
    lat: s.lat,
    lng: s.lng,
    address: s.address,
    category: s.category,
  })),
);

<div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-0.5">
  {suggestions.map((row) => {
    const thumbKey = `${row.name}|${row.lat ?? ''}|${row.lng ?? ''}`;
    const sourceLabel =
      row.source === 'local'
        ? '추천'
        : row.source === 'kakao'
          ? '카카오'
          : row.source === 'photon'
            ? 'Photon'
            : row.source === 'wikidata'
              ? 'Wikidata'
              : 'OSM';

    return (
      <div
        key={row.id}
        className="flex min-h-[64px] items-center gap-1.5 rounded-card border border-hairline/70 bg-white p-1.5 transition-colors active:bg-subtle dark:border-white/10 dark:bg-white/[0.03] dark:active:bg-white/10"
      >
        <button
          type="button"
          onClick={() => selectSuggestion(row)}
          data-testid="map-picker-result"
          className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2.5 rounded-btn px-1.5 py-1 text-left"
        >
          <PlaceThumb
            photo={pickerPhotos[thumbKey] ?? null}
            loading={Boolean(pickerLoading[thumbKey])}
            category={row.category ?? 'etc'}
            lat={row.lat}
            lng={row.lng}
            size={48}
            alt={row.name}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-t4 font-semibold leading-snug text-ink dark:text-white">
              {row.name}
            </span>
            <span className="mt-0.5 block truncate text-t6 leading-tight text-ink-mute dark:text-white/60">
              {row.address}
            </span>
          </span>
          <span className="shrink-0 rounded-md bg-subtle px-1.5 py-0.5 text-t7 font-bold tabular-nums text-ink-faint dark:bg-white/10 dark:text-white/60">
            {sourceLabel}
          </span>
        </button>

        {mode === 'plan' && (
          <button
            type="button"
            onClick={() => void quickAdd(row)}
            disabled={Boolean(quickBusyId)}
            aria-label={...}
            data-testid="map-picker-quick-add"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-btn bg-brand-50 text-[17px] font-black text-brand transition-colors hover:bg-brand-100 active:bg-brand-200 disabled:opacity-50 dark:bg-brand-900/40 dark:text-brand-200"
          >
            {quickBusyId === row.id ? <Loader2 size={15} className="animate-spin" /> : '+'}
          </button>
        )}
      </div>
    );
  })}
</div>