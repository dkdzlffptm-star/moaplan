// [PlaceSheet 전세계 검색 결과 JSX 교체안]
// 검색 결과 영역 max-h-[380px] 스크롤 적용
const { photos: remotePhotos, loadingMap: remoteLoading } = usePlaceThumbnails(
  remote.map((r) => ({
    name: r.name,
    lat: r.lat,
    lng: r.lng,
    address: r.address,
    category: r.category,
  })),
);

<div className="max-h-[380px] space-y-2 overflow-y-auto pr-0.5">
  {remote.map((row) => {
    const meta = CATEGORY_META[row.category ?? 'etc'];
    const thumbKey = `${row.name}|${row.lat ?? ''}|${row.lng ?? ''}`;

    return (
      <button
        key={row.id}
        type="button"
        onClick={() => pick(...)}
        data-testid="place-remote-result"
        className="flex min-h-[68px] w-full items-center gap-3 rounded-card border border-hairline/70 bg-white p-2.5 text-left transition-colors active:bg-subtle dark:border-white/10 dark:bg-white/[0.03] dark:active:bg-white/10"
      >
        <PlaceThumb
          photo={remotePhotos[thumbKey] ?? null}
          loading={Boolean(remoteLoading[thumbKey])}
          category={row.category ?? 'etc'}
          lat={row.lat}
          lng={row.lng}
          size={48}
          alt={row.name}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-t3 font-semibold leading-snug text-ink dark:text-white">
            {row.name}
          </span>
          <span className="mt-0.5 flex items-center gap-1 truncate text-t6 leading-tight text-ink-mute dark:text-white/60">
            <MapPin size={11} className="shrink-0" />
            <span className="truncate">{row.address}</span>
          </span>
        </span>
        <span className={`chip shrink-0 ${meta.badge}`}>{meta.label}</span>
      </button>
    );
  })}
</div>