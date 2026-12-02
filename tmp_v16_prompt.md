# 모아플랜 v16 — 장소 검색 썸네일 + 하단 액션 버튼 개선 요청 (코드 작성)

너는 모바일 퍼스트 여행/일상 타임라인 앱 '모아플랜'(React 19 + TypeScript + Vite + Tailwind, 한국어/영어)의 시니어 프로덕트 디자이너 겸 프론트엔드 엔지니어다. 아래 첨부 스크린샷 4장은 **현재 라이브 화면(390×844)**이다.

1. `02_search_overseas` — '시부야 스카이' 검색 결과. Shibuya Sky / Ebisu Sky Walk / SKY COURT / Sky High / Sky Court Harajuku / (캘거리에 있는) Shibuya Izakaya Sushi Restaurant 이 전부 같은 아이콘·같은 형태라 **동명/다른 지점을 구분할 수 없다**.
2. `05_search_domestic` — '성수 카페' 카카오 검색 결과. 메쉬커피/포어플랜/카페마트리/슈펠말차/프라이데이무브먼트/발루토커피 전부 커피 아이콘 + 주소만.
3. `01_timeline_buttons` — 일정 하단 `+ 장소 추가 · 자유 핀` / `📝 메모 추가` / `일괄 순서 변경`. 라벨이 2줄로 깨지고, 3버튼 폭·대비·아이콘이 제각각이며, 지도 카드 헤더의 `+ 지도에서 추가` 버튼과 `접기`가 서로 붙어 잘린다.
4. `07_mappicker_domestic` — '지도에서 장소 추가' 시트의 검색 결과(같은 문제).

## 요청 A — 장소 검색 결과 썸네일 (무료 소스만, 가짜 사진 금지)

원칙: **실제 그 장소의 사진**이면 사진, 없으면 **실제 위치 미니맵 타일 프리뷰**, 그것도 안 되면 **카테고리 비주얼**. 절대 무관한 랜덤 사진을 붙이지 않는다. 검색 속도를 늦추지 않도록 결과 텍스트는 먼저 그리고 썸네일은 비동기로 채운다.

사용 가능한 무료 소스(브라우저에서 CORS 허용, 키 불필요):
- Wikimedia Commons geosearch + imageinfo:
  `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=geosearch&ggscoord=LAT|LNG&ggsradius=120&ggsnamespace=6&ggslimit=6&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=240`
- Wikipedia pageimages (이름 기반):
  `https://ko.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=NAME&gsrlimit=3&prop=pageimages&piprop=thumbnail|original&pithumbsize=240`
  (영어 위키도 동일, `en.wikipedia.org`)
- Wikidata P18: 기존 검색이 이미 `wikidata.ts`에서 `wbgetentities`로 엔티티를 받아온다. P18 값(파일명)이 있으면 `https://commons.wikimedia.org/wiki/Special:FilePath/FILE?width=240` 로 썸네일.
- OSM 정적 미니맵(폴백): 좌표 → 타일 계산(`z=16`, `x=floor((lng+180)/360*2^z)`, `y=floor((1-ln(tan(lat)+sec(lat))/π)/2*2^z)`) 후 `https://tile.openstreetmap.org/{z}/{x}/{y}.png` 한 장을 56×56 박스의 `background-image`로 두고 `background-position`을 좌표의 타일 내 픽셀 위치만큼 음수 오프셋해 **핀이 놓일 자리가 가운데 오는** 프리뷰. (타일 1장만 받으므로 부담 적음. 44~56px라 도로/블록 질감만 보이면 충분.)

요구사항:
1. 이름이 결과와 **충분히 일치**할 때만 사진을 쓴다(예: 검색어·장소명 토큰이 위키 문서 제목/파일 설명에 포함, 또는 좌표 거리 120m 이내의 Commons 지오서치). 애매하면 버린다.
2. 파일명/설명에 `map`, `logo`, `icon`, `diagram`, `plan`, `sign`, `banner`, `flag` 등이 들어간 이미지는 제외.
3. 캐시: `localStorage`에 좌표(소수 3자리)+정규화 이름 키로 7일 보관, 만료 시 재조회. 메모리 Map 캐시도 함께.
4. 동시성 제한(예: 3~4개) + 요청당 3.5초 타임아웃 + 결과 목록이 바뀌면 이전 요청 abort. 검색창 입력이 이어지는 동안엔 썸네일 요청을 미룬다(디바운스 후 시작).
5. 결과 행은 사진 로딩 전/실패 시에도 레이아웃이 흔들리지 않아야 한다(고정 크기 + 스켈레톤).
6. 다크모드 대응. 사진 위에 아무 텍스트도 얹지 않는다(오해 방지).

**출력 1**: `src/lib/placePhoto.ts` 전체 코드 — 타입(`PlacePhoto { url, kind, credit, pageUrl }`), `findPlacePhoto({name, lat, lng, address, category, wikidataId?})`, 캐시, 동시성 큐, `miniMapStyle(lat,lng,size)` 유틸 포함. 브라우저 API만 사용(서버 없음).
**출력 2**: `src/components/place/PlaceThumb.tsx` — 44~56px 라운드 썸네일. props: `photo | null`, `loading`, `category`, `lat/lng`, `size`. 사진>미니맵>카테고리 아이콘 순. `<img loading="lazy" decoding="async" referrerPolicy="no-referrer">`, `onError` 폴백.
**출력 3**: 두 시트의 결과 행 JSX 교체안(아래 현재 코드 참고). 행 높이·타이포·`선택`/`+` 버튼 위계까지. 검색 결과 리스트 `max-height`도 썸네일 행에 맞게 조정.

## 요청 B — 하단 액션 버튼 (장소 추가 · 메모 추가 · 일괄 순서 변경)

현재 3버튼이 한 줄 flex로 눌려 있다(스크린샷 3). 목표: **누르기 쉽고(최소 44px), 라벨이 한 줄로 읽히고, 위계가 분명한** 하단 액션 바. 제안 예: 주 액션 `장소 추가`(브랜드 채움, 아이콘+라벨) + 보조 `메모`(아이콘 칩 또는 외곽선) + `순서`(아이콘 전용, aria-label). 단, 아래 data-testid와 접근성 이름은 유지: `timeline-add-place`, `timeline-add-memo`, 그리고 일괄 순서 버튼(현재 testid 없음 → `timeline-bulk-order` 추가). 라벨은 i18n 키(`timeline.addPlace` = '장소 추가 · 자유 핀' / 'Add a place', `timeline.bulkOrder` = '일괄 순서 변경' / 'Reorder all')를 그대로 쓰거나, 키를 새로 제안해도 된다(ko/en 쌍 제시).
지도 카드 헤더(`+ 지도에서 추가` + `접기`)가 390px에서 겹치는 문제도 함께 해결안을 달라.

**출력 4**: TimelineTab 하단 액션 바의 최종 TSX + 필요한 CSS 유틸(index.css에 추가할 클래스가 있으면 포함).
**출력 5**: RouteMap 헤더 버튼부 TSX 수정안.

## 현재 코드(발췌)

### MapPickerSheet 결과 행
```tsx
{suggestions.map((row) => (
  <div key={row.id} className="flex items-stretch gap-1 rounded-lg active:bg-[#F7F8FA]">
    <button type="button" onClick={() => selectSuggestion(row)}
      className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left" data-testid="map-picker-result">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F2F4F6] text-[13px]">
        {row.category ? CATEGORY_META[row.category].emoji : '🌐'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-semibold text-ink">{row.name}</span>
        <span className="block truncate text-[10.5px] text-ink-mute">{row.address}</span>
      </span>
      <span className="shrink-0 text-[9px] font-bold text-ink-faint">
        {row.source === 'local' ? '추천' : row.source === 'kakao' ? '카카오' : row.source === 'photon' ? 'Photon' : 'OSM'}
      </span>
    </button>
    {mode === 'plan' && (
      <button type="button" onClick={() => void quickAdd(row)} disabled={Boolean(quickBusyId)}
        className="flex w-9 shrink-0 items-center justify-center text-[15px] font-black text-brand active:bg-brand-50"
        aria-label={...} data-testid="map-picker-quick-add">
        {quickBusyId === row.id ? <Loader2 size={13} className="animate-spin" /> : '+'}
      </button>
    )}
  </div>
))}
```
결과 타입: `{ id, name, address, lat, lng, source: 'local'|'kakao'|'photon'|'osm'|'wikidata', category?: 'food'|'cafe'|'sight'|'stay'|'move'|'etc' }`

### PlaceSheet 전세계 검색 결과
```tsx
{remote.map((row) => {
  const meta = CATEGORY_META[row.category ?? 'etc'];
  return (
    <button key={row.id} type="button" onClick={() => pick(...)}
      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left active:bg-[#F7F8FA]" data-testid="place-remote-result">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F7F8FA] text-[15px]">{meta.emoji}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-ink">{row.name}</span>
        <span className="mt-0.5 flex items-center gap-0.5 truncate text-[10.5px] text-ink-mute"><MapPin size={9} className="shrink-0" /> {row.address}</span>
      </span>
      <span className={`chip ${meta.badge}`}>{meta.label}</span>
    </button>
  );
})}
```

### TimelineTab 하단 액션
```tsx
<div className="flex gap-1.5">
  <button type="button" onClick={onAdd}
    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[#D5DCE4] bg-white/60 py-3.5 text-[12.5px] font-semibold text-ink-soft active:bg-white"
    data-testid="timeline-add-place">
    <Plus size={16} className="text-brand" /> {t('timeline.addPlace')}
  </button>
  <button type="button" onClick={onAddMemo}
    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#E5C98F] bg-[#FFF9EC] py-3.5 text-[12.5px] font-bold text-[#7A5A12] active:bg-[#FFF3D6]"
    data-testid="timeline-add-memo">
    📝 {tr('메모 추가', 'Add note')}
  </button>
  <button type="button" onClick={actions.onOpenBulk}
    className="flex shrink-0 items-center gap-1 rounded-2xl border border-brand-200 bg-brand-50 px-2.5 py-3.5 text-[11.5px] font-bold text-brand">
    {t('timeline.bulkOrder')}
  </button>
</div>
```

### 디자인 토큰(Tailwind)
- brand `#3186FF`(+50 `#EEF5FF`~900), ink `#191F28/#4E5968/#8B95A1/#B0B8C1`, canvas `#F4F6F9`, subtle `#EEF1F6`, hairline `#E6E9EF`
- 카테고리 틴트: `cat-food-bg/ink`, `cat-cafe-*`, `cat-sight-*`, `cat-stay-*`, `cat-move-*`, `cat-etc-*` (+ `-dark`)
- 타이포 `text-t1`~`text-t7`, 라운드 `rounded-box(14)/card(20)/btn(14)`, 그림자 `shadow-card`
- 최소 터치 44px, 한국어 라벨은 12.5~14px, 숫자는 tabular-nums

## 출력 형식
한국어로. ① 진단 요약(3줄 이내) ② 썸네일 UX 규칙 표(사진/미니맵/카테고리 조건) ③ 출력 1~5 코드 블록(각각 파일 경로 명시, 복사해서 바로 붙일 수 있는 완전한 코드) ④ 적용 시 주의(성능·캐시·접근성·테스트 ID 유지) ⑤ 이번 개선 후에도 남는 한계와 다음 후보.
