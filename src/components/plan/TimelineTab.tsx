import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowUpDown,
  BedDouble,
  Bookmark,
  BookmarkPlus,
  ChevronDown,
  Coffee,
  Check,
  Compass,
  CornerUpRight,
  GripVertical,
  Heart,
  Info,
  MapPin,
  MessageCircle,
  Pencil,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Clock,
  Ticket,
  TrainFront,
  Trash2,
  TriangleAlert,
  UserPlus,
  Utensils,
  Vote,
  X,
} from 'lucide-react';
import { CATEGORY_META, type Plan, type PlanItem, type PlanNotice, type NoticeCheck } from '../../types';
import type { Voter } from '../../lib/polls';
import { won, wonCompact } from '../../lib/format';
import { hasTime } from '../../lib/itemOrder';
import { haversineKm, isClosedOnDay, realCoordsOf, routeGapLabel, weekdayKo } from '../../lib/geo';
import { AI_FREE_TRIES } from '../../lib/freeLimits';
import { directionsUrl, mapAppUrl, osmSourceUrl } from '../../lib/mapLinks';
import { MAP_TEXT } from '../../lib/mapCopy';
import { destinationOverseas, isKoreaPoint } from '../../lib/mapScope';
import type { LandmarkSuggestion } from '../../lib/landmarkSuggest';
import { categoryLabel, getLang, t, tr, useLang } from '../../lib/i18n';
import { useLocalClock } from '../../hooks/useLocalClock';
import { planTimezone, planTodayDayIndex, zonedMinutes } from '../../lib/timezone';
import { timelineNowStates, type ItemNowState } from '../../lib/nowState';
import { RouteMap } from './RouteMap';
import { LAYOUT, scrollDeltaToRevealCard } from '../../lib/layout';
import { FlightCards, PinnedInfoCard } from './FlightCards';
import { PollCards } from './PollCard';
import { LiveBar } from './LiveBar';
import { NoticeStrip } from './NoticeStrip';
import type { LivePerson } from '../../lib/liveStatus';

interface TimelineActions {
  onLike: (item: PlanItem) => void;
  onOpenPlanB: (item: PlanItem) => void;
  onOpenVoucher: (item: PlanItem) => void;
  onAddFlight: () => void;
  onDeleteFlight: (id: string) => void;
  onCopy: (text: string) => void;
  onEditPinned: () => void;
  onVotePoll: (pollId: string, optionIds: string[]) => void;
  onTogglePollClosed: (pollId: string, closed: boolean) => void;
  onConfirmPoll: (pollId: string, pick: { optionId: string; day: number; time: string }) => void;
  onCreatePoll: () => void;
  /** 공유 시트 열기(일행 초대) — 빈 일정 협업 트리거 칩 (v23.71 ⑤) */
  onOpenShare: () => void;
  onOpenMapPicker: () => void;
  /** v23.87 ③ — 랜드마크 1탭 뒤 다음 행동 안내: 안내 닫기(v23.115 ② — 상단 '지도 보기' 동선 제거) */
  onDismissLandmarkFollowUp?: () => void;
  /** 지도·주소 없이 시간+내용만으로 넣는 단순 메모 */
  onAddMemo: () => void;
  /** 장소 상세 지도 시트(기본 지도·네이버·카카오·구글) */
  onOpenItemMap: (item: PlanItem) => void;
  /** 카드에서 바로 '길 찾기' — 국내는 지도 앱 선택, 해외는 구글맵 길 안내 */
  onOpenDirections: (item: PlanItem) => void;
  /** 한 줄 코멘트 시트 */
  onOpenComments: (item: PlanItem) => void;
  /** 다른 Day로 이동 */
  onMoveToDay: (item: PlanItem, day: number) => void;
  onOpenBulk: () => void;
  onShift: (delta: number) => void;
  onCycleSelf: () => void;
  onCycleOther: (person: LivePerson) => void;
  canEditOthers: boolean;
  onCycleGuest: (guestId: string) => void;
  onToggleLive: () => void;
  onToggleMap: () => void;
  /** 공동보관함을 열어 후보 장소를 이 일정에 담는다(v23.25) */
  onOpenStash: () => void;
  /** 오프라인 팩(팀 패스) — 저장 시트 열기, 저장된 시각(없으면 null) */
  onOpenOfflinePack: () => void;
  offlineSavedAt: string | null;
  /** 단체(7명+) — 요약·명단·공지 */
  isGroup: boolean;
  isStaff: boolean;
  groupTotal: number;
  notices: PlanNotice[];
  noticeChecks: NoticeCheck[];
  onOpenGroup: () => void;
  onToggleNoticeCheck: (noticeId: string, userId: string | null, checked: boolean) => void;
  myUserId: string;
  myName: string;
}

/** v15: 카테고리 칩은 이모지 대신 lucide 라인 아이콘 + 저채도 틴트 */
const CATEGORY_ICON: Record<string, typeof MapPin> = {
  food: Utensils,
  cafe: Coffee,
  stay: BedDouble,
  move: TrainFront,
  sight: Compass,
  etc: Bookmark,
};

function SortableItem({
  plan,
  item,
  idx,
  placeNo,
  onEdit,
  onDelete,
  actions,
  sortable = true,
  commentCount = 0,
  totalDays = 1,
  highlighted = false,
  nowState,
  editing = false,
}: {
  plan: Plan;
  item: PlanItem;
  idx: number;
  /** 지도 마커 번호와 같은 '장소 번호' — 메모는 번호를 쓰지 않으므로 장소만 1,2,3… 으로 센다. */
  placeNo?: number;
  onEdit: (item: PlanItem) => void;
  onDelete: (item: PlanItem) => void;
  actions: TimelineActions;
  sortable?: boolean;
  /** 이 항목의 한 줄 코멘트 수 (💬 뱃지) */
  commentCount?: number;
  totalDays?: number;
  /** v23.177 ① — 지도 핀에서 '카드 보기'로 왔을 때 1.5초 강조 링 */
  highlighted?: boolean;
  /** 현지 오늘일 때만 넘어온다 — 지남·지금·다음 */
  nowState?: ItemNowState;
  /** 편집 모드 — 이때만 순서 핸들과 삭제(휴지통)가 나온다. 기본 보기는 오삭제 위험을 줄인다(v23.25). */
  editing?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !sortable || !editing,
  });
  const [more, setMore] = useState(false);
  const meta = CATEGORY_META[item.category];
  const closed = isClosedOnDay(plan.start_date, item.day_index, item.closed_day);
  const weekday = weekdayKo(plan.start_date, item.day_index);
  const EN_DAY: Record<string, string> = { 일: 'Sun', 월: 'Mon', 화: 'Tue', 수: 'Wed', 목: 'Thu', 금: 'Fri', 토: 'Sat' };
  const timed = hasTime(item);
  const simpleMemo = Boolean(item.memo_pin && (item.lat == null || item.lng == null));
  /* '대안'(플랜 B)은 **머물러 볼 장소**를 바꾸는 제안이다. 항공편 카드에 더해
     이동·공항 일정(예: '간사이 국제공항 도착', '공항 수속')에도 두지 않는다 —
     출발/도착 공항이나 이동 구간을 전시관으로 바꾸자는 제안은 의미가 없다(v23.33). */
  const noBackup = Boolean(item.flight_id) || item.category === 'move';
  /* 이 카드의 '길 찾기'가 어느 지도로 열리는지 — 좌표가 있으면 좌표로, 없으면 일정 목적지로 판단한다
     (`PlanScreen.openDirections` 와 같은 규칙). v23.35: 해외는 구글맵이 바로 열리므로
     버튼의 이름·툴팁에도 어느 앱이 열리는지 적어 둔다. */
  const cardCoords = realCoordsOf(item);
  const abroadTarget = cardCoords
    ? !isKoreaPoint({ lat: cardCoords[0], lng: cardCoords[1] })
    : destinationOverseas(plan.destination);
  /* ⋯ 버튼의 이름은 **짧게** 두고, 메뉴 성격을 속성으로 알린다(v23.35 교차검증).
     예전에는 '코멘트·바우처·대안·다른 날'을 이름에 통째로 넣어 카드마다 30~45자씩 읽혔고,
     대안을 숨긴 이동·공항 카드에서도 '대안'을 읽어 주고 하루짜리 일정에서는 없는 '다른 날'까지 읽었다.
     화면을 보는 사람을 위해 마우스 툴팁(title)에만 실제 항목을 나열한다. */
  const moreKo = ['코멘트', '바우처', ...(noBackup ? [] : ['대안']), ...(totalDays > 1 ? ['다른 날'] : [])];
  const moreEn = ['comments', 'voucher', ...(noBackup ? [] : ['backup']), ...(totalDays > 1 ? ['move day'] : [])];

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`relative flex items-stretch ${isDragging ? 'z-20 opacity-90' : ''}`}
      data-item-id={item.id}
      data-card-highlight={highlighted ? 'true' : undefined}
    >
      <div className="w-[40px] shrink-0 pr-1.5 pt-3.5 text-right">
        {timed ? (
          <button
            type="button"
            onClick={() => onEdit(item)}
            className={`flex min-h-[32px] w-full items-center justify-end whitespace-nowrap rounded-md text-right text-[12px] font-extrabold leading-tight tabular-nums tracking-tight ${
              nowState === 'now' ? 'text-brand' : nowState === 'past' ? 'text-ink-faint' : 'text-ink'
            } active:bg-[#F2F4F6]`}
            data-testid="item-time"
            aria-label={tr(`${item.title} 시간 수정 (현재 ${item.time})`, `Change the time for ${item.title} (${item.time})`)}
            title={tr('눌러서 시간 바꾸기', 'Tap to change the time')}
          >
            {item.time}
          </button>
        ) : (
          // 시간 미정 — '미정'을 누르면 바로 그 항목의 수정 창이 열려 시간을 넣을 수 있다.
          <button
            type="button"
            onClick={() => onEdit(item)}
            // 34×15px 이던 '미정' 버튼이 너무 작아 눌리지 않았다 — 32px 높이로 넓혔다(v23.22).
            className="inline-flex min-h-[32px] min-w-[36px] items-center justify-center rounded-md px-1.5 py-1 text-[10.5px] font-bold tabular-nums text-ink-faint underline decoration-dotted underline-offset-2 active:bg-[#F2F4F6]"
            data-testid="item-time-missing"
            aria-label={tr(`${item.title} 시간 정하기`, `Set a time for ${item.title}`)}
          >
            {tr('미정', 'TBD')}
          </button>
        )}
      </div>
      <div className="relative z-10 flex w-[16px] shrink-0 justify-center pt-[15px]">
        {simpleMemo ? (
          <span className="flex h-[17px] w-[17px] items-center justify-center rounded-full bg-[#F0E6D2] text-[9px] ring-2 ring-white" data-testid="memo-card-dot">
            📝
          </span>
        ) : (
          <span
            className="flex h-[17px] w-[17px] items-center justify-center rounded-full bg-brand text-[9px] font-bold text-white ring-2 ring-white"
            data-testid="item-number"
          >
            {placeNo ?? idx + 1}
          </span>
        )}
      </div>
      <div
        className={`ml-1 min-w-0 flex-1 rounded-[20px] border border-[#EAEEF4] px-3 py-2.5 shadow-card transition-shadow ${
          simpleMemo
            ? 'border-[#F0E6D2] border-l-[3px] border-l-[#D9B979] bg-[#FFFDF6]'
            : 'bg-white'
        } ${nowState === 'now' ? 'ring-2 ring-brand/60 shadow-md' : nowState === 'past' ? 'opacity-55' : ''} ${isDragging ? 'ring-2 ring-brand/40 shadow-lg' : ''} ${highlighted ? 'ring-[3px] ring-brand/80 shadow-md card-highlight' : ''}`}
        data-memo={simpleMemo ? 'true' : undefined}
        data-card-highlight-ring={highlighted ? 'true' : undefined}
        data-now-state={nowState}
        data-testid={nowState === 'now' ? 'item-now' : nowState === 'past' ? 'item-past' : undefined}
      >
        <div className="flex flex-wrap items-center gap-0.5">
          {editing && (
            <button
              type="button"
              className="drag-handle -ml-1.5 rounded-md p-1.5 text-ink-faint active:bg-[#F2F4F6]"
              aria-label={tr(`${item.title} 순서 변경 핸들`, `Reorder handle for ${item.title}`)}
              {...attributes}
              {...listeners}
            >
              <GripVertical size={14} />
            </button>
          )}
          {item.memo_pin ? (
            <span className="chip bg-[#F5F3FF] text-[10px] text-[#6D28D9]" data-testid="item-memo-pin">
              📝 {simpleMemo ? tr('메모', 'Note') : tr('메모 핀', 'Memo pin')}
            </span>
          ) : (
            (() => {
              const CatIcon = CATEGORY_ICON[item.category] ?? Bookmark;
              return (
                <span className={`chip ${meta.badge}`}>
                  <CatIcon size={10} /> {categoryLabel(item.category)}
                </span>
              );
            })()
          )}
          {item.is_custom_place && !simpleMemo && <span className="chip bg-[#FFF6E5] text-[10px] text-[#7A5200]">{t('timeline.customPin')}</span>}
          {!timed && !simpleMemo && (
            <span className="chip bg-[#FFF6E5] text-[10px] text-[#7A5200]" data-testid="item-time-badge">
              🕒 {tr('시간 미정', 'Time TBD')}
            </span>
          )}
          {nowState === 'now' && (
            <span className="chip bg-brand text-[10px] font-extrabold text-white" data-testid="item-now-badge">
              ● {tr('지금', 'Now')}
            </span>
          )}
          {nowState === 'next' && (
            <span className="chip bg-[#EEF5FF] text-[10px] font-bold text-brand" data-testid="item-next-badge">
              {tr('다음', 'Next')}
            </span>
          )}
          {commentCount > 0 && (
            <button
              type="button"
              onClick={() => actions.onOpenComments(item)}
              className="chip border border-[#DDE3EA] bg-white text-[10px] font-bold text-ink-soft"
              aria-label={tr(`${item.title} 코멘트 ${commentCount}개 보기`, `View ${commentCount} comments on ${item.title}`)}
              data-testid="item-comment-badge"
            >
              💬 {commentCount}
            </button>
          )}
          {item.voucher && (
            <button
              type="button"
              onClick={() => actions.onOpenVoucher(item)}
              className="chip border border-purple-200 bg-purple-50 text-[10px] text-purple-700"
              aria-label={tr(`${item.title} 바우처 보기`, `View the voucher for ${item.title}`)}
            >
              <Ticket size={10} /> {t('timeline.voucher')}
            </button>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-1">
            {simpleMemo && (
              <button
                type="button"
                onClick={() => actions.onOpenComments(item)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold text-ink-faint active:bg-[#F7F8FA]"
                aria-label={tr(`${item.title} 한 줄 코멘트`, `Comments on ${item.title}`)}
                data-testid="item-comment"
              >
                <MessageCircle size={12} /> {commentCount > 0 ? commentCount : ''}
              </button>
            )}
            <button
              type="button"
              onClick={() => actions.onLike(item)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-0.5 rounded-lg text-[11px] font-semibold text-ink-soft active:bg-[#F7F8FA]"
              aria-label={tr(`${item.title} 좋아요`, `Like ${item.title}`)}
              data-testid="item-like"
            >
              <Heart size={12} /> {item.likes}
            </button>
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md text-ink-faint active:bg-[#F2F4F6]"
              aria-label={tr(`${item.title} 수정`, `Edit ${item.title}`)}
              data-testid="item-edit"
            >
              <Pencil size={13} />
            </button>
            {/* 삭제는 편집 모드에서만 — 기본 보기의 오터치로 일정이 지워지지 않게 한다(v23.25). */}
            {editing && (
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="-mr-1 ml-0.5 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border-l border-[#F2F4F6] pl-1 text-ink-faint active:bg-[#FFF1F2] active:text-[#B92F2F]"
                aria-label={tr(`${item.title} 삭제`, `Delete ${item.title}`)}
                data-testid="timeline-item-delete"
              >
                <Trash2 size={13} />
              </button>
            )}
          </span>
        </div>

        <button type="button" onClick={() => onEdit(item)} className="mt-0.5 block w-full text-left">
          <h4 className="break-words text-[15px] font-bold leading-snug tracking-[-0.02em] text-ink [overflow-wrap:anywhere]">{item.title}</h4>
          {(item.open_hours || closed || item.cost > 0) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-ink-soft">
              {item.open_hours && (
                <span className="inline-flex items-center gap-0.5 tabular-nums">
                  <Clock size={9} className="shrink-0" /> {item.open_hours}
                </span>
              )}
              {closed && (
                <span className="inline-flex items-center gap-0.5 font-bold text-rose-600">
                  <TriangleAlert size={9} /> {t('timeline.closedWarn', { day: getLang() === 'en' ? EN_DAY[weekday] ?? weekday : weekday })}
                </span>
              )}
              {item.cost > 0 && <span className="ml-auto font-semibold tabular-nums text-ink-soft">{won(item.cost)}</span>}
            </div>
          )}
          {item.address && (
            <div className="mt-0.5 flex items-center gap-0.5 text-[10.5px] text-ink-faint">
              <MapPin size={9} className="shrink-0" />
              <span className="truncate">{item.address}</span>
            </div>
          )}
          {/*
           * v23.104 ⑤ — 장소 카드 데이터 출처 한 줄(Claude Haiku 5.5 · 8.5점 후보).
           * v23.146 ① — 3자 공통 1순위(방어 문구 반복) 반영: 같은 한계 문구를 카드마다 되풀이하지 않는다.
           *   · 국내 카드: 평점·영업시간 없다는 방어 문구 줄을 걷는다(한계는 타임라인 맨 위 1곳
           *     timeline-data-note 와 장소 상세 place-data-source 가 맡는다).
           *   · 해외 카드: 다음 행동인 두 링크만 남긴다 — 'OSM · 구글맵에서 열기'(12px 한 줄).
           *     평점·직선거리 추정 문구는 위 안내 1곳과 상세 시트에만 둔다(title 에 전문은 유지).
           */}
          {item.memo && <p className="mt-0.5 line-clamp-1 text-[11px] leading-relaxed text-ink-mute">{item.memo}</p>}
        </button>
        {/*
         * v23.129 ② — 데이터 출처 한 줄을 카드 버튼 밖으로 옮긴다(버튼 안에는 링크를 넣을 수 없다).
         * v23.145 ④ — 'OSM' 글자 자체가 원본 지도 링크. v23.146 ① — 해외 카드에만 남기고 방어 문구를 걷는다.
         */}
        {!simpleMemo && cardCoords && abroadTarget && (
          <p className="mt-0.5 truncate text-[12px] leading-snug text-ink-soft" data-testid="item-data-source" title={tr('장소 정보 · OSM 기반 · 평점 없음 · 구글맵에서 평점·영업시간 보기 · 직선거리 추정', 'Place data · from OSM · no ratings · open Google Maps for ratings and hours · straight-line estimate')}>
            {tr('', 'from ')}
            <a
              href={osmSourceUrl(cardCoords[0], cardCoords[1])}
              target="_blank"
              rel="noreferrer"
              className="relative font-bold text-brand underline decoration-brand/40 underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']"
              data-testid="item-data-source-osm"
              aria-label={tr(`${item.title} OpenStreetMap 원본에서 보기`, `Open ${item.title} on OpenStreetMap`)}
            >
              OSM
            </a>
            {tr(' · ', ' · ')}
            <a
              href={mapAppUrl('google', { title: item.title, address: item.address, lat: cardCoords[0], lng: cardCoords[1] })}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-brand underline decoration-brand/40 underline-offset-2"
              data-testid="item-data-source-google"
              aria-label={tr(`${item.title} 구글맵에서 평점·리뷰·영업시간 보기`, `Open ${item.title} in Google Maps for ratings, reviews and hours`)}
            >
              {/* v23.185 ④ — OSM 폴백 해외 카드: '구글맵에서 열기'만으로는 왜 눌러야 하는지 모호했다(평점·영업시간 병목).
                  링크 문구가 확인할 것을 직접 말한다 — 줄 길이·링크 두 개 구조·12px truncate 계약은 그대로. */}
              {tr('구글맵 평점·영업시간 보기', 'Google Maps ratings & hours')}
            </a>
          </p>
        )}

        {/* 카드 액션 — 390px 폭에서도 한 줄에 들어오도록 칩을 낮추고, 색은 한 가지만 강조한다.
            (예전에는 대안=남색·지도=회색·길찾기=파랑이 같은 무게로 나란해 눈이 분산됐다 · v23.23)
            v23.33: 카드마다 버튼이 4개(대안·지도·길찾기·⋯)라 눈이 분산된다는 외부 평가에 따라
            '대안'은 ⋯ 메뉴로 옮겨 기본 줄을 3개(지도·길찾기·⋯)로 줄였다. 여행 준비 단계에서 낮은 빈도다. */}
        {!simpleMemo && (
          <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-[#F1F4F8] pt-2">
            <button
              type="button"
              onClick={() => actions.onOpenItemMap(item)}
              className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#F2F5F9] px-3 text-[12px] font-bold text-ink-soft active:bg-[#E6EBF2]"
              data-testid="item-map-open"
              aria-label={tr(`${item.title} 지도로 보기`, `View ${item.title} on a map`)}
            >
              <MapPin size={12} className="shrink-0" /> {tr('지도', 'Map')}
            </button>
            {/* 상세 시트를 거치지 않고 바로 길 안내 — 장소명·좌표가 있는 카드에만 */}
            {((item.title ?? '').trim() || (item.address ?? '').trim()) && (
              <button
                type="button"
                onClick={() => actions.onOpenDirections(item)}
                className="flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-brand-600 px-3 text-[12px] font-bold text-white shadow-[0_3px_8px_rgba(27,107,232,0.22)] active:bg-brand-700"
                data-testid="item-directions"
                aria-label={
                  abroadTarget
                    ? tr(MAP_TEXT.directionsCardAria.ko, MAP_TEXT.directionsCardAria.en, { name: item.title })
                    : tr(`${item.title}로 길찾기`, `Directions to ${item.title}`)
                }
                title={abroadTarget ? tr('구글맵으로 열려요', 'Opens in Google Maps') : undefined}
              >
                <Compass size={12} className="shrink-0" /> {tr('길찾기', 'Go')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMore((v) => !v)}
              className="ml-auto flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-ink-faint active:bg-[#F7F8FA]"
              aria-label={tr(`${item.title} 더보기`, `More for ${item.title}`)}
              aria-haspopup="menu"
              title={tr(`더보기 · ${moreKo.join(' · ')}`, `More · ${moreEn.join(' · ')}`)}
              aria-expanded={more}
              data-testid="item-more"
            >
              <MoreHorizontal size={13} />
            </button>
          </div>
        )}

        {!simpleMemo && more && (
          <div
            className="mt-1 flex flex-wrap items-center gap-1 rounded-lg bg-[#F7F8FA] p-1"
            data-testid="item-more-actions"
            role="menu"
            aria-label={tr(`${item.title} 더보기 메뉴`, `More menu for ${item.title}`)}
          >
            {/* 항공편·이동·공항 일정에는 대안을 두지 않는다(noBackup) — 공항·이동 구간을 다른 장소로 바꾸자는 제안은 의미가 없다. */}
            {!noBackup && (
              <button
                type="button"
                onClick={() => {
                  setMore(false);
                  actions.onOpenPlanB(item);
                }}
                aria-label={`${t('timeline.planB')} (${tr('플랜 B', 'Plan B')})`}
                role="menuitem"
                className="flex min-h-[32px] items-center gap-1 rounded-lg border border-[#E5E8EB] bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft active:bg-[#F2F4F6]"
                data-testid="item-plan-b"
              >
                <RefreshCw size={11} /> {t('timeline.planB')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMore(false);
                actions.onOpenComments(item);
              }}
              className="flex min-h-[32px] items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-ink-soft active:bg-[#F2F4F6]"
              aria-label={tr(`${item.title} 한 줄 코멘트`, `Comments on ${item.title}`)}
              role="menuitem"
              data-testid="item-comment"
            >
              <MessageCircle size={11} /> {commentCount > 0 ? tr(`코멘트 ${commentCount}`, `Comments ${commentCount}`) : tr('코멘트', 'Comments')}
            </button>
            <button
              type="button"
              onClick={() => {
                setMore(false);
                actions.onOpenVoucher(item);
              }}
              className="flex min-h-[32px] items-center gap-1 rounded-lg bg-purple-50 px-2.5 py-1 text-[11px] font-semibold text-purple-700"
              aria-label={item.voucher ? tr(`${item.title} 바우처 보기`, `View the voucher for ${item.title}`) : tr(`${item.title} 바우처 추가`, `Add a voucher for ${item.title}`)}
              role="menuitem"
              data-testid="item-voucher"
            >
              <Ticket size={11} /> {item.voucher ? tr('바우처 보기', 'Voucher') : t('timeline.voucherAdd')}
            </button>
          </div>
        )}

        {!simpleMemo && more && totalDays > 1 && (
          <div className="mt-1 flex items-center gap-1 overflow-x-auto pb-0.5" data-testid="item-move-days">
            <span className="shrink-0 text-[10px] font-semibold text-ink-faint">{tr('다른 날로', 'Move to')}</span>
            {Array.from({ length: totalDays }, (_, i) => i + 1)
              .filter((d) => d !== item.day_index)
              .map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => actions.onMoveToDay(item, d)}
                  className="shrink-0 whitespace-nowrap rounded-full border border-[#E1E6EC] bg-white px-2 py-0.5 text-[10.5px] font-bold text-ink-soft active:bg-[#F2F4F6]"
                >
                  Day {d}
                </button>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function TimelineTab({
  plan,
  items,
  loading,
  showLive,
  showMap,
  liveSelf,
  liveOthers,
  canEditOthers,
  participants,
  me,
  voterOptions,
  onSwitchVoter,
  days,
  onEdit,
  onDelete,
  onAdd,
  onAddMemo,
  onFillAi,
  onFillCourse,
  landmarkSuggestions = [],
  onAddLandmark,
  landmarkFollowUp = null,
  miniChipShown = false,
  onReorder,
  budget = 0,
  spent = 0,
  onOpenBudget,
  commentCounts = {},
  actions,
  dayNumber,
  editing = false,
  onToggleEditing,
  hintOpen = false,
  isGuest = false,
  aiFreeLeft,
}: {
  plan: Plan;
  items: PlanItem[];
  loading: boolean;
  showLive: boolean;
  showMap: boolean;
  liveSelf: LivePerson | null;
  liveOthers: LivePerson[];
  canEditOthers: boolean;
  participants: string[];
  me: Voter;
  voterOptions?: string[];
  onSwitchVoter?: (name: string) => void;
  days?: number;
  onEdit: (item: PlanItem) => void;
  onDelete: (item: PlanItem) => void;
  onAdd: () => void;
  onAddMemo: () => void;
  /** 빈 날 한 번에 채우기 — AI 코스 / 인기 공개 코스 */
  onFillAi?: () => void;
  onFillCourse?: () => void;
  /** v23.80 ① — 빈 일정 '추천 랜드마크 1탭 추가'(무료 로컬 큐레이션 · 자동 시드 아님) */
  landmarkSuggestions?: LandmarkSuggestion[];
  onAddLandmark?: (landmark: LandmarkSuggestion) => void;
  /** v23.87 ③ — 추천 랜드마크 1탭 추가 직후 타임라인 위 다음 행동 안내(지도 보기 · 다음 장소 추가) */
  landmarkFollowUp?: { title: string } | null;
  /** v23.149 ① — 일정 상단에 '이 기기에만 저장' 미니 칩(44px 누름 영역)이 떠 있는 동안 요약 카드의 ⓘ 토글을 비켜 준다. */
  miniChipShown?: boolean;
  onReorder: (orderedIds: string[]) => void;
  /** 목표 예산(원) — 0이면 미설정. 설정 시 요약 바에 '남은 예산' 칩을 보여 준다. */
  budget?: number;
  /** 지금까지 기록된 지출 합계(원) — 정산 탭과 같은 값을 쓴다. */
  spent?: number;
  onOpenBudget?: () => void;
  /** 항목 id → 코멘트 수 */
  commentCounts?: Record<string, number>;
  actions: TimelineActions;
  /** 보고 있는 Day 번호 — 항목이 없는 날에도 '오늘' 판정을 하려면 필요하다. */
  dayNumber?: number;
  /** 카드 편집 모드 — 순서 핸들·삭제 노출 여부 */
  editing?: boolean;
  /** 편집 모드 토글 — 요약 줄의 연필 버튼 */
  onToggleEditing?: () => void;
  /**
   * 헤더 아래 '위치 공유' 말풍선(live-hint)이 떠 있는 동안 true(v23.57 ②).
   * 같은 안내를 빈 일정 화면에서 한 번 더 그리지 않게 한다 — 말풍선을 닫으면 빈 화면 안내가 다시 보인다.
   */
  hintOpen?: boolean;
  /** 게스트(로그인 전) — 빈 일정 화면에서 '로그인 없이 바로 시작' 안내 한 줄을 보여 준다(v23.69 ①). */
  isGuest?: boolean;
  /** v23.167 ④ — 빈 일정 AI 코스 버튼의 무료 한도 배지(홈 '무료 N/2회'와 같은 숫자 · Infinity = 팀 패스 무제한). */
  aiFreeLeft?: number;
}) {
  const aiFreeBadge =
    aiFreeLeft === undefined
      ? null
      : aiFreeLeft === Infinity
        ? tr('무제한', 'Unlimited')
        : tr(`무료 ${aiFreeLeft}/${AI_FREE_TRIES}회`, `${aiFreeLeft}/${AI_FREE_TRIES} free`);
  useLang();
  const [local, setLocal] = useState<PlanItem[]>(items);
  const [tbdOnly, setTbdOnly] = useState(false);
  /* v23.177 ① — 지도 핀 ↔ 타임라인 카드: 핀에서 '카드 보기'를 탔을 때 그 카드로 스크롤하고
     1.5초(LAYOUT.cardHighlightMs) 동안 하이라이트 링을 둘러 준다. */
  const [highlightCardId, setHighlightCardId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const showCardOnTimeline = useCallback((itemId: string) => {
    /* 장소 id 는 영숫자·밑줄·하이픈뿐이라 따옴표만 막으면 선택자로 안전하다(CSS.escape 미지원 환경 포함). */
    const safeId = itemId.replace(/["\\]/g, '');
    const el = document.querySelector(`[data-item-id="${safeId}"]`);
    if (!el) return;
    const header = document.querySelector('header[data-testid="plan-header"]') ?? document.querySelector('header.sticky');
    const nav = document.querySelector('nav.fixed.inset-x-0.bottom-0');
    const rect = el.getBoundingClientRect();
    const delta = scrollDeltaToRevealCard({
      top: rect.top,
      bottom: rect.bottom,
      headerBottom: header ? header.getBoundingClientRect().bottom : 0,
      navTop: nav ? nav.getBoundingClientRect().top : window.innerHeight,
    });
    if (delta) window.scrollBy(0, delta);
    setHighlightCardId(itemId);
    if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => setHighlightCardId(null), LAYOUT.cardHighlightMs);
  }, []);
  useEffect(() => () => { if (highlightTimerRef.current) window.clearTimeout(highlightTimerRef.current); }, []);

  /**
   * v23.44 ③ — 예산 상세는 **접이식 1줄**.
   * 타임라인 위 요약 상자가 두 줄(장소 줄 32px + 예산 줄 32px)이라 첫 항목이 84px 아래에서 시작했고,
   * 세 회차 연속 외부 평가가 "상단이 빽빽하다"고 지적했다. 총 예산·기록된 지출은 정산 탭과 같은 말이라
   * 기본은 칩 한 줄로 접고, 꺾쇠를 누를 때만 펼친다(화면당 40px 회수).
   */
  const [budgetOpen, setBudgetOpen] = useState(false);
  /**
   * v23.149 ① — 상세 화면 상단 5단 스택 완화 1단계.
   * 요약 카드 밖에서 한 줄(17px + 12px 간격)을 차지하던 '장소 데이터 안내'(timeline-data-note)를
   * 카드 안 접이식 ⓘ 로 흡수한다 — 기본은 접힘(헤더·Day 탭·게스트 띠·요약 카드 4단),
   * ⓘ 를 누르면 카드 안 구분선 아래에 같은 문구·Info 아이콘·12px ink-mute 그대로 펼쳐진다.
   * 접힌 펼침 상태를 따로 저장하지 않고 방문 중에만 유지한다(budgetOpen 과 같은 방식).
   */
  const [dataNoteOpen, setDataNoteOpen] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    setLocal(items);
  }, [items]);

  const total = useMemo(() => local.reduce((sum, item) => sum + item.cost, 0), [local]);
  const simpleMemos = useMemo(() => local.filter((i) => i.memo_pin && (i.lat == null || i.lng == null)).length, [local]);
  const placeCount = local.length - simpleMemos;
  const isSimpleMemo = (item: PlanItem) => Boolean(item.memo_pin && (item.lat == null || item.lng == null));
  const tbdCount = useMemo(() => local.filter((i) => !hasTime(i)).length, [local]);
  /**
   * 장소 번호(1,2,3…) — 지도 마커와 같은 규칙으로 메모는 세지 않는다.
   * (예전에는 타임라인이 전체 인덱스로 번호를 매겨, 중간에 메모가 끼면 지도 번호와 어긋났다.)
   */
  const placeNumbers = useMemo(() => {
    const numbers = new Map<string, number>();
    let count = 0;
    local.forEach((item) => {
      if (isSimpleMemo(item)) return;
      count += 1;
      numbers.set(item.id, count);
    });
    return numbers;
  }, [local]);

  /*
   * v23.146 ① — 카드마다 되풀이하던 데이터 한계 문구(이름·좌표만 저장 · 평점·영업시간 없음 · 직선거리 추정)를
   * 타임라인 맨 위 한 곳(timeline-data-note)으로 모은다. 지금 보는 날에 좌표 있는 장소가 있을 때만,
   * 국내/해외(OSM) 여부에 맞는 한 줄을 보여 준다.
   */
  const coordKinds = useMemo(() => {
    let domestic = 0;
    let abroad = 0;
    for (const item of local) {
      if (isSimpleMemo(item)) continue;
      const c = realCoordsOf(item);
      if (!c) continue;
      if (isKoreaPoint({ lat: c[0], lng: c[1] })) domestic += 1;
      else abroad += 1;
    }
    return { domestic, abroad, total: domestic + abroad };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local]);

  /** 필터를 켜도 번호 핀·순서가 그대로 보이도록 원래 인덱스를 함께 넘긴다. */
  const rows = useMemo(
    () =>
      local
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => (tbdOnly ? !hasTime(item) : true)),
    [local, tbdOnly],
  );
  /*
   * v23.147 ② (Gemini) — 맨 위 timeline-data-note('거리는 직선거리 추정')와 겹치는 점선 '4km/h 추정' 배지를
   * 구간마다 되풀이하지 않는다. 좌표 있는 첫 구간에만 배지를 달고, 나머지 구간은 거리·도보 시간 칩과
   * 길찾기 링크(누르는 띠·title·aria 의 추정 근거)만 둔다.
   */
  const firstEstGapIndex = useMemo(() => {
    for (const { item, index } of rows) {
      const next = local[index + 1];
      if (!next) continue;
      if (isSimpleMemo(item) || isSimpleMemo(next)) continue;
      if (item.flight_id && item.flight_id === next.flight_id) continue;
      const a = realCoordsOf(item);
      const b = realCoordsOf(next);
      if (a && b) return index;
    }
    return -1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, local]);
  const budgetLeft = budget > 0 ? budget - spent : 0;
  /** v23.87 ③ — 방금 추천 랜드마크로 담긴 첫 장소 번호(보통 1). */
  const firstPlaceNo = placeNumbers.values().next().value ?? 1;
  /*
   * v23.45 ④ — 칩이 "예상 지출 18만원" 옆에서 "100만원 남음"을 보여 주는 모순을 없앤다.
   * `budgetLeft` 는 **기록된 지출**만 빼므로(정산 탭과 같은 기준) 계획만 세운 상태에서는
   * 예산 전액이 남은 것처럼 읽혔다(외부 평가: "예산 수식이 맞지 않는다").
   * 계획(예상 지출)이 기록된 지출보다 크면 **계획까지 썼을 때 남는 돈**을 '약'을 붙여 보여 주고,
   * 펼친 상세가 두 기준(총 예산·기록된 지출)을 그대로 밝혀 혼동을 막는다.
   */
  const plannedMore = total > spent;
  const chipLeft = budget > 0 && plannedMore ? budget - total : budgetLeft;

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (tbdOnly || !editing) return;
    if (!over || active.id === over.id) return;
    const oldIndex = local.findIndex((i) => i.id === active.id);
    const newIndex = local.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(local, oldIndex, newIndex);
    setLocal(next);
    onReorder(next.map((i) => i.id));
  };

  const dayIndex = local[0]?.day_index ?? 1;

  // 현지 오늘 타임라인에서만 '지난·지금·다음'을 표시한다.
  // 일정의 14:00 은 여행지 현지 시각이므로 기기 시간이 아니라 현지 시계로 판정한다.
  const clock = useLocalClock(30_000);
  const tz = planTimezone(plan);
  const todayDay = planTodayDayIndex(plan, clock);
  const viewingDay = dayNumber ?? dayIndex;
  const isLocalToday = todayDay === viewingDay;
  const nowStates = useMemo(() => {
    if (!isLocalToday) return {} as Record<string, ItemNowState>;
    // 공항 일정은 출발지·도착지 시간대가 섞여 있어 '현지 지금' 판정에서 뺀다.
    return timelineNowStates(local.filter((item) => !item.flight_id), zonedMinutes(clock, tz));
  }, [isLocalToday, local, clock, tz]);

  return (
    <div className="space-y-3 pb-4" data-tour="timeline">
      {/* 요약·예산을 두 줄로 나눠 '예상'(계획 합계)과 '남은 예산'(총 예산 − 기록된 지출)의 기준을 밝힌다(v23.25). */}
      {/*
       * v23.83 ④ — 빈 날에는 요약 카드('장소 0곳' + 편집 버튼)를 그리지 않는다.
       * 바로 아래 빈 카드 제목('이 날은 아직 일정이 없어요')과 같은 사실을 한 번 더 말하면서 44px 을 차지했고,
       * 그만큼 '첫 장소 추가'가 화면 아래로 밀렸다(Claude: 빈 일정 화면 축소·첫 행동 집중).
       * 항목이 있는 날의 요약·예산·편집 계약은 그대로다.
       */}
      {/* v23.83 ④ 보정 — 항목이 없어도 예산이 잡혀 있거나 편집 중이면 요약(예산 칩·편집)을 남긴다(교차검증 [상]). */}
      {/*
       * v23.102 ④-b — 추천 랜드마크 직후 후속 안내 배너(지도에 1번 핀이 찍혔어요)가 떠 있는 동안에는
       * 요약 카드('장소 1곳 · 예상 지출 0원')를 잠시 숨긴다. 미니 칩 + 배너 + 요약 카드가 세 층으로 쌓여
       * 첫 장소 카드(도톤보리)가 첫 화면 아래로 밀리던 것을 줄인다(Gemini 제안 — 첫 카드가 첫 화면 안에 오게).
       * 배너를 닫으면 요약 카드는 그대로 돌아온다.
        * v23.102 교차검증 [중] — 예산을 쓰거나 편집 중이면(그 카드의 예산 칩·편집 버튼이 필요) 숨기지 않는다.
       */}
      {/* v23.148 ② — 요약 카드 세로 여백 다이어트(8→6px): 타임라인 본문에 4px 더 내준다. 32px 버튼(새로 예산·편집) 높이는 그대로. */}
      {(local.length > 0 || budget > 0 || editing) && !(landmarkFollowUp && budget === 0 && !editing) && (
      <div className="rounded-box border border-hairline bg-white px-3 py-1.5" data-testid="timeline-summary">
        <div className="flex items-center justify-between gap-2 text-[12px] text-ink-mute">
          <span className="flex min-w-0 items-center gap-0.5">
            {/* v23.149 ① — 장소 데이터 안내를 카드 안 접이식 ⓘ 로: 보이는 원 24px · 손가락 영역 after 32px.
                랜드마크 후속 안내 중에는 바로 위 '이 기기에만 저장' 미니 칩의 44px 누름 영역(아래 18px)이 닿지 않게
                토글을 잠시 숨긴다(안내를 닫으면 돌아온다 · v2391 ②-2 겹침 0). */}
            {coordKinds.total > 0 && !landmarkFollowUp && !miniChipShown && (
              <button
                type="button"
                onClick={() => setDataNoteOpen((v) => !v)}
                aria-expanded={dataNoteOpen}
                aria-controls={dataNoteOpen ? 'timeline-data-note' : undefined}
                aria-label={
                  dataNoteOpen
                    ? tr('장소 정보 안내 접기', 'Hide the place data note')
                    : tr('장소 정보 안내 보기', 'Show the place data note')
                }
                title={
                  dataNoteOpen
                    ? tr('장소 정보 안내 접기', 'Hide the place data note')
                    : tr('장소 정보 안내 보기 (이름·좌표·평점·영업시간·거리 기준)', 'Show the place data note')
                }
                data-testid="timeline-data-note-toggle"
                className={`relative -ml-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full after:absolute after:-inset-1 after:content-[''] active:bg-[#F2F4F6] ${
                  dataNoteOpen ? 'text-brand' : 'text-ink-faint'
                }`}
              >
                <Info size={13} aria-hidden="true" />
              </button>
            )}
            <span className="min-w-0 truncate">
              <strong className="font-bold text-ink">
                {tr(`장소 ${placeCount}곳`, placeCount === 1 ? '1 place' : `${placeCount} places`)}
                {simpleMemos > 0
                  ? tr(` · 메모 ${simpleMemos}개`, simpleMemos === 1 ? ' · 1 note' : ` · ${simpleMemos} notes`)
                  : ''}
              </strong>
              {actions.offlineSavedAt && (
                <span className="ml-1.5 rounded-full bg-[#E8F7EF] px-1.5 py-0.5 text-[9px] font-bold text-[#0B6E3B]">
                  {tr('오프라인 저장됨', 'Offline saved')}
                </span>
              )}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5">
            {placeCount > 0 && (
              <span className="text-[12px] font-bold text-ink-soft" data-testid="timeline-estimate">
                {tr('예상 지출', 'Est.')} {wonCompact(total)}
              </span>
            )}
            {budget > 0 && (
              <> 
                {/* 접이식 꺾쇠 — 보이는 원은 24px, 손가락 영역은 after 로 32px(작은 화면 오터치 방지). */}
                <button
                  type="button"
                  onClick={() => setBudgetOpen((v) => !v)}
                  aria-expanded={budgetOpen}
                  aria-label={budgetOpen ? tr('예산 상세 접기', 'Hide budget detail') : tr('예산 상세 보기', 'Show budget detail')}
                  title={budgetOpen ? tr('예산 상세 접기', 'Hide budget detail') : tr('예산 상세 보기', 'Show budget detail')}
                  data-testid="timeline-budget-toggle"
                  className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-faint after:absolute after:-inset-1 after:content-[''] active:bg-[#F2F4F6]"
                >
                  <ChevronDown size={13} className={`transition-transform ${budgetOpen ? 'rotate-180' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onOpenBudget}
                  className={`inline-flex min-h-[32px] shrink-0 items-center rounded-full px-2 py-0.5 text-[12px] font-bold tabular-nums ${
                    chipLeft < 0 ? 'bg-[#FFF1F2] text-[#B92F2F]' : 'bg-brand-50 text-brand'
                  }`}
                  data-testid="budget-chip"
                  aria-label={
                    plannedMore
                      ? tr(
                          `총 예산 ${wonCompact(budget)}에서 예상 지출 ${wonCompact(total)}을 뺀 금액 — 정산 탭으로 이동`,
                          `Left of the ${wonCompact(budget)} budget after the ${wonCompact(total)} estimate — open the budget tab`,
                        )
                      : tr(`총 예산 ${wonCompact(budget)}에서 남은 금액 — 정산 탭으로 이동`, `Left of the ${wonCompact(budget)} budget — open the budget tab`)
                  }
                >
                  {chipLeft < 0
                    ? tr('{v} 초과', 'over {v}', { v: wonCompact(Math.abs(chipLeft)) })
                    : plannedMore
                      ? tr('약 {v} 남음', '≈{v} left', { v: wonCompact(chipLeft) })
                      : tr('{v} 남음', '{v} left', { v: wonCompact(chipLeft) })}
                </button>
              </>
            )}
            {onToggleEditing && (
              <button
                type="button"
                onClick={onToggleEditing}
                aria-pressed={editing}
                aria-label={editing ? tr('편집 끝내기', 'Finish editing') : tr('카드 편집·순서 바꾸기', 'Edit cards and order')}
                title={editing ? tr('편집 끝내기', 'Finish editing') : tr('편집', 'Edit')}
                data-testid="timeline-edit-toggle"
                className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                  editing ? 'border-brand bg-brand text-white' : 'border-hairline bg-white text-ink-soft'
                }`}
              >
                {editing ? <Check size={14} /> : <Pencil size={14} />}
              </button>
            )}
          </span>
        </div>
        {/* 펼쳤을 때만 — 총 예산과 기록된 지출의 기준을 밝힌다(기본은 칩 한 줄). */}
        {budget > 0 && budgetOpen && (
          <p className="mt-1 text-[12px] leading-relaxed text-ink-soft" data-testid="timeline-budget-total">
            <span className="font-semibold text-ink-soft">{tr('총 예산', 'Budget')} {wonCompact(budget)}</span>
            <span className="ml-1">{tr(`· 기록된 지출 ${wonCompact(spent)}`, `· spent ${wonCompact(spent)}`)}</span>
            {plannedMore && (
              <span className="ml-1" data-testid="timeline-budget-planned">
                {tr(`· 예상 반영 ${wonCompact(chipLeft)}`, `· after est. ${wonCompact(chipLeft)}`)}
              </span>
            )}
          </p>
        )}
        {/*
         * v23.146 ① — 장소 카드마다 반복하던 방어 문구를 맨 위 한 곳으로 모은다(이 날 좌표 있는 장소가 있을 때만).
         * v23.149 ① — 그 한 곳을 카드 밖 별도 줄 → 카드 안 접이식 ⓘ 본문으로 옮긴다(기본 접힘).
         * 같은 문구·Info 아이콘·12px ink-mute·leading-snug 그대로, 카드 안 얇은 구분선 아래에 펼쳐진다.
         * 랜드마크 후속 안내·미니 칩 중에는 토글을 숨기므로(gemini 교차검증 [중]) 안내 본문도 함께 숨겨
         * '열려 있는데 닫을 버튼이 없는' 고립을 막는다(예산이 있어 요약 카드가 남는 경우 포함).
         */}
        {dataNoteOpen && coordKinds.total > 0 && !landmarkFollowUp && !miniChipShown && (
          <p
            id="timeline-data-note"
            className="mt-1 flex items-start gap-1 border-t border-hairline px-0.5 pt-1 text-[12px] leading-snug text-ink-mute"
            data-testid="timeline-data-note"
          >
            <Info size={12} className="mt-[2px] shrink-0 text-ink-faint" aria-hidden="true" />
            <span className="min-w-0 break-keep">
              {coordKinds.abroad > 0 && coordKinds.domestic > 0
                ? tr(
                    '국내는 이름·좌표만 저장 · 해외는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정',
                    'Domestic: name and coordinates only · abroad: from OpenStreetMap · no ratings or hours · straight-line estimate',
                  )
                : coordKinds.abroad > 0
                  ? tr(
                      '해외 장소는 OSM 기반 · 평점·영업시간 없음 · 거리는 직선거리 추정',
                      'Abroad places come from OSM · no ratings or hours · straight-line estimate',
                    )
                  : tr(
                      '장소 정보는 이름·좌표만 저장 · 평점·영업시간 없음 · 거리는 직선거리 추정',
                      'Place data is name and coordinates only · no ratings or hours · straight-line estimate',
                    )}
            </span>
          </p>
        )}
      </div>
      )}

      {editing && (
        <div
          className="flex items-center justify-between gap-2 rounded-box border border-brand/20 bg-brand-50 px-3 py-1.5 text-[12px] font-semibold text-brand"
          data-testid="timeline-edit-hint"
        >
          <span className="min-w-0 truncate">{tr('⋮⋮ 끌어서 순서 변경 · 🗑 삭제', 'Drag ⋮⋮ to reorder · 🗑 delete')}</span>
          <button
            type="button"
            onClick={actions.onOpenBulk}
            className="shrink-0 rounded-lg bg-white px-2 py-1 text-[12px] font-bold text-brand"
            data-testid="timeline-bulk-open"
          >
            {tr('전체 순서', 'Reorder all')}
          </button>
        </div>
      )}

      {showLive && (
        <LiveBar
          plan={plan}
          self={liveSelf}
          others={liveOthers}
          canEditOthers={canEditOthers}
          onCycleSelf={actions.onCycleSelf}
          onCycleOther={actions.onCycleOther}
          onShift={actions.onShift}
          groupTotal={actions.groupTotal}
          onOpenRoster={actions.onOpenGroup}
        />
      )}

      {/* 단체 공지·인원 체크 — 공지가 있거나 인솔자·가이드가 단체 일정이면 맨 위에 한 줄 */}
      {(actions.notices.length > 0 || (actions.isGroup && actions.isStaff)) && (
        <NoticeStrip
          notices={actions.notices}
          checks={actions.noticeChecks}
          people={[
            { userId: actions.myUserId, name: actions.myName },
            ...liveOthers
              .filter((person) => person.userId)
              .map((person) => ({ userId: person.userId, name: person.name })),
          ]}
          myUserId={actions.myUserId}
          isStaff={actions.isStaff}
          isGroup={actions.isGroup}
          onOpenBoard={actions.onOpenGroup}
          onToggleCheck={actions.onToggleNoticeCheck}
        />
      )}

      <FlightCards plan={plan} onAdd={actions.onAddFlight} onDelete={actions.onDeleteFlight} onCopy={actions.onCopy} hideWhenEmpty />

      <PinnedInfoCard plan={plan} onEdit={actions.onEditPinned} onCopy={actions.onCopy} hideWhenEmpty />

      {(plan.polls ?? []).length > 0 && (
        <PollCards
          plan={plan}
          day={dayIndex}
          participants={participants}
          me={me}
          voterOptions={voterOptions}
          onSwitchVoter={onSwitchVoter}
          days={days}
          onVote={actions.onVotePoll}
          onToggleClosed={actions.onTogglePollClosed}
          onConfirmWinner={actions.onConfirmPoll}
          onCreate={actions.onCreatePoll}
        />
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ml-[70px] h-20 animate-pulse rounded-card bg-white" />
          ))}
        </div>
      ) : local.length === 0 ? (
        <div className="empty-art">
          <span className="empty-art-icon">
            <MapPin size={24} />
          </span>
          <p className="text-[14px] font-bold text-ink">{t('timeline.emptyTitle')}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-mute">{t('timeline.emptyBody')}</p>
          {/* v23.88 ④ — 빈 일정에서도 '무엇을 어떻게 치는지' 예시를 이 여행지의 실제 장소로 보여 준다(외부 호출 0). */}
          {landmarkSuggestions.length > 0 && (
            <p className="mt-1 text-[12px] leading-relaxed text-ink-mute" data-testid="empty-search-example">
              {tr(
                `직접 검색할 땐 '${landmarkSuggestions[0].title}'처럼 이름만 쳐도 돼요`,
                `Or just type a name like '${landmarkSuggestions[0].titleEn}'`,
              )}
            </p>
          )}
          {/*
           * v23.78 ① — 빈 일정 화면 정보 밀도 정리(3자 공통): 흐름 안내를 흰 테두리 알약 3개에서
           * 색·테두리 없는 한 줄 캡션으로 낮춰 첫 CTA('+ 첫 장소 추가')로 시선을 모은다. testid·문구·첫 버튼 위 계약은 그대로.
           */}
          <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[12px] font-semibold leading-snug text-ink-soft" data-testid="empty-flow">
            <span>{tr('장소 추가', 'Add a place')}</span>
            <span aria-hidden="true">→</span>
            <span>{tr('지도 핀', 'Pin on map')}</span>
            <span aria-hidden="true">→</span>
            <span>{tr('N빵 정산', 'Split the bill')}</span>
          </p>
          {/* v23.55 ① → v23.56 ② — 라벨이 '위치 공유'(4자)가 되어 뜻이 바로 읽힌다. 빈 화면 한 줄도 같은 낱말을 쓴다.
              v23.57 ② — 헤더 말풍선이 떠 있는 동안에는 같은 안내를 두 번 말하지 않는다(말풍선을 닫으면 다시 보인다).
              v23.78 ① — 브랜드 알약 배경을 걷어 보조 캡션 한 줄로(첫 CTA와 경쟁하지 않게). */}
          {!hintOpen && (
            <p
              className="mt-1 text-[12px] font-semibold leading-snug text-brand-700"
              data-testid="live-hint-empty"
            >
              {/* v23.118 ⑥ — '위치 공유'는 실제 좌표가 아니라 각자 고른 상태(출발·도착)를 나누는 약속 라이브 — 문구를 사실에 맞춘다. */}
              {tr("'위치 공유'를 켜면 일행 상태(출발·도착)를 함께 볼 수 있어요", "'Share loc.' shows everyone's status (leaving, arrived)")}
            </p>
          )}
          {/*
           * v23.67 ③ — 빈 일정 CTA 위계: 1차 행동은 **장소 추가 + AI 10초 코스** 둘뿐이다(둘 다 브랜드 채움 ·
           * 같은 강도로 나란히). 메모·지도·공개 코스는 1차 행동을 뺀း지 않도록 한 줄의 차분한 보조 칩
           * (흰 배경 · ink-soft · 10.5px · 시각 32px / 누르는 띠 44px)으로 내렸다. Gemini 1순위 지적.
           * 기존 testid(timeline-add-first · memo-add-empty · map-add-place-empty · empty-ai-fill ·
           * empty-course-fill · empty-quick-fill)와 'empty-flow 가 첫 버튼 위'(v2362) 계약은 그대로다.
           */}
          {/*
           * v23.69 ① — 빈 일정 CTA 위계를 더 분명히(GPT 1순위: "시작 행동을 하나로 정리 + '로그인 없이 시작' 구분").
           * 1차 행동은 **첫 장소 추가 하나**다 — 브랜드 채움·전체 폭·48px·굵은 그림자.
           * AI 10초 코스는 같은 강도가 아니라 **브랜드 테두리 흰 버튼**(보조)으로 내려, 처음 보는 사람이
           * 무엇부터 누를지 한눈에 정한다. 그 바로 아래 게스트에게는 '로그인 없이 바로 시작' 한 줄을 붙인다.
           * 기존 testid(timeline-add-first · empty-ai-fill · empty-quick-fill · empty-flow)는 그대로다.
           */}
          <div className="mt-4 flex w-full max-w-[300px] flex-col items-center gap-2">
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-3 text-[14.5px] font-extrabold text-white shadow-[0_6px_16px_rgba(49,134,255,0.28)] active:scale-[0.99]"
              data-testid="timeline-add-first"
            >
              <Plus size={17} strokeWidth={2.6} /> {t('timeline.addFirst')}
            </button>
            {isGuest && (
              <p
                className="flex items-center justify-center gap-1 text-[12px] font-semibold leading-5 text-brand-700"
                data-testid="empty-guest-note"
              >
                <Info size={11} className="shrink-0" />
                {/* v23.78 ① — 390px 에서 두 줄로 넘어가던 문장을 한 줄로 줄인다(문구 의미 유지). */}
                {tr('로그인 없이 바로 시작 — 이 기기에 저장돼요', 'Start without signing in — saved on this device')}
              </p>
            )}
            {onFillAi && (
              <button
                type="button"
                onClick={onFillAi}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1 rounded-xl border border-brand/35 bg-white px-3 py-2.5 text-[12.5px] font-bold text-brand active:bg-brand-50"
                data-testid="empty-ai-fill"
                /* v23.181 ③ — 빈 일정 버튼의 보이는 라벨은 360px 한 줄 계약(v2379)대로 'AI 코스'로 두고,
                   보조 이름(title·aria-label)에 제품 명칭 'AI 10초 코스'를 담아 홈·모달과 같은 기능임을 잇는다. */
                title={tr('AI 10초 코스로 빈 날 채우기', 'Fill this day with a 10-sec AI course')}
                aria-label={tr('AI 10초 코스로 빈 날 채우기', 'Fill this day with a 10-sec AI course')}
              >
                ✨ {tr('AI 코스', 'AI course')}
                {aiFreeBadge && (
                  <span
                    className="rounded-full bg-white px-1.5 py-[1px] text-[11px] font-extrabold text-brand ring-1 ring-brand-100"
                    data-testid="empty-ai-free-badge"
                  >
                    {aiFreeBadge}
                  </span>
                )}
              </button>
            )}
            {/*
             * v23.80 ① — 빈 일정 '추천 랜드마크 1탭 추가' 경량 온보딩(3자 누적 1순위).
             * 자동 시드가 아니라 사용자가 칩을 누를 때만 그 장소가 현재 Day 항목 1개로 담긴다.
             * 무료 로컬 큐레이션(목적지 도시 3곳) · 외부 호출 0.
             */}
            {onAddLandmark && landmarkSuggestions.length > 0 && (
              <div className="mt-1 w-[340px] max-w-[calc(100vw-32px)]" data-testid="empty-landmark-suggest">
                <p className="text-[12px] font-semibold text-ink-mute">
                  {tr('추천 랜드마크 · 누르면 바로 담겨요', 'Suggested landmarks · tap to add')}
                </p>
                <div className="mt-1 flex flex-wrap items-center justify-center gap-1">
                  {landmarkSuggestions.map((lm) => (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => onAddLandmark(lm)}
                      className="relative inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full border border-brand-200 bg-white px-2.5 text-[12px] font-bold text-brand-700 after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:bg-brand-50"
                      data-testid={`empty-landmark-chip-${lm.id}`}
                    >
                      <Plus size={12} strokeWidth={2.6} />
                      {getLang() === 'en' ? lm.titleEn : lm.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {/*
             * v23.75 ③ — 빈 일정 보조 칩 5개의 시각 밀도·줄 균형 정리(Gemini).
             * 두 줄(보조 3 + 협업 2)의 테두리·배경 알약과 이모지를 걷어내고, 한 줄에 흐르는 가벼운 글자 버튼으로
             * 통일한다(보조 3은 ink-soft 글자, 협업 2는 브랜드 글자+작은 아이콘으로 구분은 유지).
             * 누르는 영역은 32px 보이는 높이 + after ±6px = 44px. testid·동작 배선은 그대로다.
             * v23.114 ① — Gemini: 보조(회색 글자)와 협업(파랑 글자)의 활성 구분이 약해 두 묶음이 한 줄의 글자로 뭉쳐 보인다.
             *   두 묶음 사이에 세로 구분점(empty-quick-divider)을 두고, 협업 2개는 브랜드 틴트 알약(bg-brand-50 · ring-brand-200 · px-2)으로
             *   감싸 '지금 눌러 협업을 시작하는 버튼'으로 읽히게 한다. 보조 3개는 투명 배경 글자 링크 그대로다.
             */}
            {/*
             * v23.170 ④ — 03d 하단 유틸리티 위계 정리(디자인·UI 개편 38탄 · Gemini: '하단 평문 메뉴 버튼 인지가 약함').
             * 도구 3개(메모·지도 선택·공개 코스)가 회색 글자만이라 버튼으로 읽히지 않았다 → 흰 바탕·연회색 테두리 알약으로
             * 도구임을 드러낸다(보조 위계). 협업 2개는 브랜드 틴트 알약 그대로, 추천 랜드마크 칩은 흰 바탕+브랜드 테두리로 낮췄다.
             * 세로±6px 누름 띠(44px)·testid·문구는 그대로다. */}
            <div className="flex w-[340px] max-w-[calc(100vw-32px)] flex-wrap items-center justify-center gap-x-0.5 gap-y-1" data-testid="empty-quick-fill">
              <button
                type="button"
                onClick={onAddMemo}
                className="relative inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full border border-[#8A95A3] bg-white px-1.5 text-[12px] font-semibold text-ink-soft after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:bg-[#F2F4F6]"
                data-testid="memo-add-empty"
              >
                {tr('메모', 'Note')}
              </button>
              <button
                type="button"
                onClick={actions.onOpenMapPicker}
                className="relative inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full border border-[#8A95A3] bg-white px-1.5 text-[12px] font-semibold text-ink-soft after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:bg-[#F2F4F6]"
                data-testid="map-add-place-empty"
              >
                {tr('지도 선택', 'On map')}
              </button>
              {onFillCourse && (
                <button
                  type="button"
                  onClick={onFillCourse}
                  className="relative inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full border border-[#8A95A3] bg-white px-1.5 text-[12px] font-semibold text-ink-soft after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:bg-[#F2F4F6]"
                  data-testid="empty-course-fill"
                >
                  {tr('공개 코스', 'Public')}
                </button>
              )}
              {/*
               * v23.71 ⑤ 의 협업 트리거 칩(일행 초대·장소 투표)은 같은 줄 안에서 브랜드 글자+아이콘으로 남긴다.
               * 별도 알약 줄을 없애 두 줄의 3:2 빈틈과 시각 소음이 사라진다.
               */}
              <span className="inline-flex items-center gap-x-0.5" data-testid="empty-collab-chips">
                <span
                  aria-hidden="true"
                  className="mx-0.5 inline-block h-3 w-px self-center bg-[#D5DDE6]"
                  data-testid="empty-quick-divider"
                />
                <button
                  type="button"
                  onClick={actions.onOpenShare}
                  className="relative inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full bg-brand-50 px-2 text-[12px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200 after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:bg-brand-100"
                  data-testid="empty-invite-chip"
                >
                  <UserPlus size={11} /> {tr('일행 초대', 'Invite friends')}
                </button>
                <button
                  type="button"
                  onClick={actions.onCreatePoll}
                  className="relative inline-flex min-h-[32px] items-center justify-center gap-1 rounded-full bg-brand-50 px-2 text-[12px] font-bold text-brand-700 ring-1 ring-inset ring-brand-200 after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-[''] active:bg-brand-100"
                  data-testid="empty-poll-chip"
                >
                  <Vote size={11} /> {tr('장소 투표', 'Vote on places')}
                </button>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/*
           * v23.87 ③ — 추천 랜드마크를 1탭으로 담은 직후, 단순 토스트를 넘어 다음 행동으로 이어 준다.
           * "지도에 1번 핀이 찍혔어요" 한 줄 + [지도 보기]·[다음 장소 추가] — 첫 장소를 담고 나서
           * 사용자가 어디로 가야 할지 바로 보이게 한다(닫으면 사라지고, 다음 날을 고르면 초기화는 하지 않음).
           */}
          {local.length > 0 && landmarkFollowUp && (
            <div
              className="mb-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border border-brand-200 bg-brand-50 px-2 py-1"
              data-testid="landmark-next-action"
            >
              <p
                className="flex min-w-0 flex-1 items-center gap-1 text-[12px] font-bold leading-4 text-brand-700"
                data-testid="landmark-next-text"
              >
                <MapPin size={12} className="shrink-0" aria-hidden="true" />
                <span className="min-w-0">
                  {tr(`지도에 ${firstPlaceNo}번 핀이 찍혔어요`, `Pin ${firstPlaceNo} is on the map`)}
                </span>
              </p>
              <span className="flex shrink-0 items-center gap-1">
                {/* v23.115 ② — 상단 띠의 '지도 보기'는 바로 아래 지도 카드(핀 1 · '지도 크게 보기')와 같은 동선이라 덜어낸다.
                    핀이 지도에 찍혔다는 사실은 문구가 말하고, 남는 다음 행동 '다음 장소 추가' 하나에 집중한다(브랜드 채움). */}
                <button
                  type="button"
                  onClick={() => {
                    actions.onDismissLandmarkFollowUp?.();
                    onAdd();
                  }}
                  className="inline-flex min-h-[30px] items-center rounded-lg bg-brand px-2 text-[12px] font-extrabold text-white active:bg-brand-600"
                  data-testid="landmark-next-add"
                >
                  {tr('다음 장소 추가', 'Add next place')}
                </button>
                <button
                  type="button"
                  onClick={() => actions.onDismissLandmarkFollowUp?.()}
                  className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-brand-700 active:bg-white"
                  aria-label={tr('다음 행동 안내 닫기', 'Dismiss next-step tip')}
                  data-testid="landmark-next-close"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            </div>
          )}
          <div className="relative">
          {tbdCount > 0 && (
            <div className="mb-1.5 flex items-center gap-1.5 pl-[56px]" data-testid="timeline-filter">
              <button
                type="button"
                onClick={() => setTbdOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-bold ${
                  tbdOnly ? 'border-brand bg-brand text-white' : 'border-[#E1E6EC] bg-white text-ink-soft'
                }`}
                data-testid="filter-tbd"
                aria-pressed={tbdOnly}
              >
                <Clock size={10} /> {tr('시간 미정 {n}', 'Time TBD {n}', { n: tbdCount })}
              </button>
              {tbdOnly && (
                <span className="text-[10px] text-ink-faint">{tr('누르면 전체로 돌아가요', 'Tap to show all')}</span>
              )}
            </div>
          )}
          <div className="absolute bottom-6 left-[50px] top-3 w-px bg-[#E7EBF0]" aria-hidden="true" />
          {tbdOnly ? (
            <div>
              {rows.map(({ item, index }) => (
                <SortableItem
                  key={item.id}
                  plan={plan}
                  item={item}
                  idx={index}
                  placeNo={placeNumbers.get(item.id)}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  actions={actions}
                  sortable={false}
                  commentCount={commentCounts[item.id] ?? 0}
                  totalDays={days ?? 1}
                  highlighted={highlightCardId === item.id}
                  nowState={nowStates[item.id]}
                  editing={editing}
                />
              ))}
            </div>
          ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={local.map((i) => i.id)} strategy={verticalListSortingStrategy}>
              <div>
                {rows.map(({ item, index }) => {
                  const next = local[index + 1];
                  const nextSimple = next ? isSimpleMemo(next) : false;
                  return (
                    <div key={item.id}>
                      <SortableItem
                        plan={plan}
                        item={item}
                        idx={index}
                        placeNo={placeNumbers.get(item.id)}
                        onEdit={onEdit}
                        onDelete={onDelete}
                        actions={actions}
                        commentCount={commentCounts[item.id] ?? 0}
                        totalDays={days ?? 1}
                        highlighted={highlightCardId === item.id}
                        nowState={nowStates[item.id]}
                        editing={editing}
                      />
                      {next && !isSimpleMemo(item) && !nextSimple && !(item.flight_id && item.flight_id === next.flight_id) && (
                        <div
                          /* v23.48 ① — above/below 6px band needs room: the row gives 6px padding so
                             the 44px tap band is not covered by the next card. */
                          className="flex items-center justify-center gap-1.5 py-1.5 pl-[46px] text-[10.5px] text-ink-mute"
                          data-testid="route-gap"
                        >
                          {(() => {
                            // 좌표가 없는 장소에 도시 중심 오프셋(coordOf)을 써서 '가짜 좌표'로 길찾기를 열면
                            // 엉뚱한 곳으로 안내한다 — 실제 좌표가 있을 때만 거리·좌표를 쓰고, 없으면 이름으로 넘긴다(v23.16).
                            const a = realCoordsOf(item);
                            const b = realCoordsOf(next);
                            const km = a && b ? haversineKm(a[0], a[1], b[0], b[1]) : null;
                            /* 구간 링크가 여는 앱 — 두 장소 중 하나라도 해외이거나(좌표 기준)
                               해외 일정이면 구글맵, 둘 다 국내면 카카오맵(`directionsUrl` 규칙). v23.35 */
                            const abroadLeg = a || b
                              ? Boolean(a && !isKoreaPoint({ lat: a[0], lng: a[1] })) || Boolean(b && !isKoreaPoint({ lat: b[0], lng: b[1] }))
                              : destinationOverseas(plan.destination);
                            /* v23.48 ① — 구간 칩은 '직선거리 추정'임을 한 번 더 밝히고, **칩 자체가 길찾기 링크**가 된다.
                               이전에는 칩이 글자(span)이고 32px 화살표만 눌렸다. 평가는 "추정이라고 적혀 있지만
                               숫자가 실측처럼 보인다, 실제 경로를 보려면 어디를 눌러야 하는지 모르겠다"고 했다.
                               칩+추정 태그+화살표를 한 링크로 묶어 ⓐ 누르는 곳이 넓어지고(보이는 32px, 누르는 띠 44px)
                               ⓑ 누르면 앞뒤 좌표로 외부 지도 길찾기가 열린다. 문구(routeGapLabel)는 그대로 둔다(v23.30 계약). */
                            const gapHref = directionsUrl(
                              { title: item.title, address: item.address, lat: a?.[0], lng: a?.[1] },
                              { title: next.title, address: next.address, lat: b?.[0], lng: b?.[1] },
                              { km: km ?? undefined },
                            );
                            /* v23.48 ① (교차검증 반영) — aria-label 은 자식 텍스트를 덮어쓰므로,
                               화면에 보이는 '추정 거리·도보 시간'을 라벨 안에 함께 넣는다. */
                            const gapEstimate = km !== null ? tr(`추정 ${routeGapLabel(km, item.title, next.title)}`, `estimated ${routeGapLabel(km, item.title, next.title)}`) : '';
                            const gapAria = abroadLeg
                              ? tr(MAP_TEXT.directionsLegAria.ko, MAP_TEXT.directionsLegAria.en, { from: item.title, to: next.title }) + (gapEstimate ? ` · ${gapEstimate}` : '')
                              : tr(`${item.title}에서 ${next.title}로 길찾기`, `Directions from ${item.title} to ${next.title}`) + (gapEstimate ? ` · ${gapEstimate}` : '');
                            /* v23.48 ① — 툴팁은 '추정 근거 + 누르면 어디로 열리는지'를 함께 말한다.
                               앱 이름(구글맵/카카오맵)은 v23.35 계약대로 남긴다.
                               v23.49 ① — 3자 평가가 "숫자의 근거를 알 수 없다"고 한 곳이라, 도보 시간이
                               **도보 시속 4km·직선거리**에서 나온 어림값임을 한 줄로 밝힌다(v23.30 문구 계약 유지). */
                            const gapApp = abroadLeg ? tr('구글맵', 'Google Maps') : tr('카카오맵', 'Kakao Map');
                            const gapTitle = km !== null
                              ? tr(
                                  `실제 이동시간 아님 · 직선거리로 계산한 추정값이에요(도보 시속 4km 기준) · 차로·대중교통은 평균 속도 환산 · 실제와 다를 수 있어요 — 눌러서 실제 길찾기 열기 (${gapApp})`,
                                  `Not a real travel time · Estimated from straight-line distance at 4 km/h walking · car and transit convert average speeds · may differ from the real route — tap to open real directions (${gapApp})`,
                                )
                              : abroadLeg
                                ? tr('구글맵으로 열려요', 'Opens in Google Maps')
                                : undefined;
                            return (
                              <a
                                href={gapHref}
                                target="_blank"
                                rel="noreferrer"
                                className="relative inline-flex min-h-[32px] max-w-full flex-wrap items-center justify-center gap-1 font-bold text-brand after:absolute after:-bottom-[6px] after:-top-[6px] after:left-0 after:right-0 after:content-['']"
                                data-testid="route-go"
                                aria-label={gapAria}
                                title={gapTitle}
                              >
                                {km !== null && (
                                  <span className="rounded-full bg-brand-50/80 px-2 py-1 font-semibold text-brand" data-testid="route-gap-km">
                                    {routeGapLabel(km, item.title, next.title)}
                                  </span>
                                )}
                                {km !== null && index === firstEstGapIndex && (
                                  <span
                                    /* v23.101 ④ — 9px '추정' 대신 12px '4km/h 추정' 으로: 숫자가 어떤 기준의 어림값인지 한눈에 읽히게.
                                       v23.147 ② — 상단 통합 안내와 겹치는 반복 배지는 좌표 있는 첫 구간에만 남긴다. */
                                    className="rounded-full border border-dashed border-brand-300 bg-white px-1.5 py-1 text-[12px] font-bold leading-none text-brand-700"
                                    data-testid="route-gap-estimate"
                                  >
                                    {tr('4km/h 추정', 'est. 4 km/h')}
                                  </span>
                                )}
                                {/* 카드의 '길 찾기'와 같은 글자를 두 번 쓰지 않는다 — 구간 줄은 아이콘·화살표만.
                                    누르는 기능(앞뒤 좌표로 길안내)은 그대로다(v23.25). 터치 높이는 32px(v23.28),
                                    누르는 띠는 위아래 6px씩 넓힌 44px(v23.48).
                                    v23.29: 카드의 나침반과 겹쳐 보이던 아이콘을 '다음 구간으로' 화살표로 바꿨다. */}
                                <span className="flex min-w-[32px] items-center justify-center gap-0.5 rounded-full border border-brand-200 bg-white px-1.5 py-1" aria-hidden="true">
                                  <CornerUpRight size={12} />
                                  <span className="leading-none">›</span>
                                </span>
                              </a>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </SortableContext>
          </DndContext>
          )}
          {tbdOnly && local.length > 0 && rows.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#DDE3EA] bg-white/60 px-5 py-6 text-center text-[12px] text-ink-mute">
              {tr('시간 미정 장소가 없어요.', 'No places without a time.')}
            </div>
          )}
          </div>
        </>
      )}

      {local.length > 0 && (
        <RouteMap
          plan={plan}
          items={local.filter((i) => !(i.memo_pin && (i.lat == null || i.lng == null)))}
          day={dayIndex}
          show={showMap}
          onToggle={actions.onToggleMap}
          onAddPlace={actions.onOpenMapPicker}
          onShowCard={showCardOnTimeline}
        />
      )}

      {/* 장소가 없는 날은 빈 상태 카드에 같은 액션이 있으므로 하단 고정 바를 숨긴다. */}
      {local.length > 0 && (
      <div className="timeline-action-bar flex items-stretch gap-1.5 pt-1 max-[380px]:pt-0.5" data-testid="timeline-action-bar">
        {/* 주 액션 — 장소 추가(지도 검색·자유 핀 포함) */}
        <button
          type="button"
          onClick={onAdd}
          className="flex min-h-[48px] min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn bg-brand px-3 text-[13px] font-bold leading-none text-white shadow-sm transition-colors active:bg-brand-600"
          data-testid="timeline-add-place"
        >
          <Plus size={17} strokeWidth={2.5} className="shrink-0" />
          <span className="truncate">{t('timeline.addPlace')}</span>
        </button>
        {/* 보조 — 메모 추가(지도·주소 없는 짧은 기록) */}
        <button
          type="button"
          onClick={onAddMemo}
          className="flex min-h-[48px] shrink-0 items-center justify-center gap-1 rounded-btn border border-[#E5C98F] bg-[#FFF9EC] px-3 text-[12.5px] font-bold leading-none text-[#7A5A12] active:bg-[#FFF3D6] dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-200"
          data-testid="timeline-add-memo"
          aria-label={tr('메모 추가', 'Add note')}
        >
          <Pencil size={14} className="shrink-0" />
          <span>{tr('메모', 'Note')}</span>
        </button>
        {/* 보조 — 공동보관함에서 후보 장소 꺼내 담기(일정 ↔ 보관함 동선 단절 해소, v23.25) */}
        <button
          type="button"
          onClick={actions.onOpenStash}
          className="flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-[2px] rounded-btn border border-hairline bg-white text-ink-soft transition-colors active:bg-subtle dark:border-white/15 dark:bg-white/5 dark:text-white/80"
          data-testid="timeline-open-stash"
          aria-label={tr('공동보관함에서 장소 담기', 'Pick places from the shared stash')}
          title={tr('공동보관함에서 장소 담기', 'Pick places from the shared stash')}
        >
          {/* v23.175 ③ — 아이콘만 있던 하단 보조 버튼에 짧은 눈글자('보관함')를 더해 무라벨 아이콘을 없앤다(이름은 aria-label 유지).
              v23.175 ① — 9px 눈글자가 잘려 보이던 지적: 버튼 높이 46→48 · 글자 10px · 간격 2px 로 또렷하게. */}
          <BookmarkPlus size={16} strokeWidth={2} aria-hidden="true" />
          <span className="text-[10px] font-bold leading-none" aria-hidden="true">{tr('보관함', 'Stash')}</span>
        </button>
        {/* 보조 — 일괄 순서 변경(아이콘 전용, 이름은 aria-label·title로 유지) */}
        <button
          type="button"
          onClick={actions.onOpenBulk}
          className="flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-[2px] rounded-btn border border-hairline bg-white text-ink-soft transition-colors active:bg-subtle dark:border-white/15 dark:bg-white/5 dark:text-white/80"
          data-testid="timeline-bulk-order"
          aria-label={t('timeline.bulkOrder')}
          title={t('timeline.bulkOrder')}
        >
          <ArrowUpDown size={16} strokeWidth={2} aria-hidden="true" />
          <span className="text-[10px] font-bold leading-none" aria-hidden="true">{tr('순서', 'Order')}</span>
        </button>
      </div>
      )}
      {/* v23.185 ② — 지도 카드가 타임라인 맨 끝일 때, 화면 맨 아래까지 내려도 바로 위 마지막 장소 카드의
          [지도]·[길찾기] 버튼 줄이 고정 헤더 아래에 반쯤 걸려 '잔상'처럼 보이던 문제(Gemini 6·17) →
          맨 끝에 여유(h-7 · 부모 space-y 12px 포함 40px)를 두어 고정 헤더(101px) 아래로 지도 카드 윗줄이 올라오게 해 버튼 줄은 헤더 뒤로 완전히 숨긴다.
          지도 카드 제목·하단 액션 바는 그대로 보인다(390 카드 top 116 · 360 top 102 · 제목 131/114 실측). */}
      {local.length > 0 && <div aria-hidden="true" className="timeline-tail-gap h-7" data-testid="timeline-tail-gap" />}
    </div>
  );
}
