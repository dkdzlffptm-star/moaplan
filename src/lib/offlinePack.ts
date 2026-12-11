/**
 * 오프라인 팩 — 여행 패스 전용 기능.
 *
 * 일정 하나를 통째로(타임라인·장소·현지어 주소·고정 정보·항공편·바우처 코드·동선 좌표) 기기에
 * 저장해 두고, 네트워크가 끊겨도 앱 안에서 열거나 단독 HTML 파일로 내려받아 열 수 있게 한다.
 *
 * - 저장 위치: localStorage(텍스트만). 사진·바우처 이미지·정산 금액은 담지 않는다(용량·민감정보).
 * - 서비스 워커가 앱 껍데기를 캐시하므로, 비행기 모드에서 앱을 다시 열면 이 팩으로 일정을 그린다.
 * - 지도는 외부 타일을 쓰지 않고 좌표를 SVG 스케치로 그린다(오프라인에서도 100% 표시).
 */
import type { Expense, Member, Plan, PlanItem } from '../types';
import { dayCount, addDays, parseISO } from './date';
import { rateForPlan } from './exchangeRates';
import { haversineKm } from './geo';
import { getLang } from './i18n';
import { destinationCityLabel, planTimezone, utcOffsetLabel } from './timezone';

export const OFFLINE_PACK_VERSION = 1;
const KEY_PREFIX = 'moaplan.offlinepack.v1.';
const INDEX_KEY = 'moaplan.offlinepack.index.v1';
/** localStorage 보호 한도 — 이보다 크면 저장을 거부하고 이유를 알려 준다. */
const MAX_PACK_BYTES = 2_500_000;

export interface OfflineStop {
  id: string;
  day: number;
  order: number;
  time: string;
  title: string;
  category: string;
  address: string;
  localAddress: string;
  memo: string;
  openHours: string;
  closedDay: string;
  lat: number | null;
  lng: number | null;
  voucherCode: string;
  voucherNote: string;
  /** 다음 장소까지 직선 거리(km) — 동선 파악용 */
  nextKm: number | null;
}

export interface OfflineDay {
  day: number;
  date: string;
  stops: OfflineStop[];
  distanceKm: number;
}

export interface OfflineFlight {
  code: string;
  airline: string;
  leg: string;
  depAirport: string;
  depTime: string;
  arrAirport: string;
  arrTime: string;
  gate: string;
  seat: string;
  baggage?: string;
  ref: string;
}

export interface OfflinePin {
  label: string;
  value: string;
}

export interface OfflinePack {
  version: number;
  /** 저장한 사용자 — 같은 기기를 쓰는 다른 계정에 민감한 사본이 보이지 않게 한다. */
  userId: string;
  planId: string;
  title: string;
  kind: string;
  destination: string;
  startDate: string;
  endDate: string;
  currency: string;
  exchangeRate: number;
  budgetKrw: number;
  memo: string;
  savedAt: string;
  savedBy: string;
  /** 여행지 현지 시간대 — 팩 안의 모든 시각이 이 기준이다 */
  timezone: string;
  /** '파리 · UTC+1' — 사람이 읽는 시간대 표기 */
  timezoneLabel: string;
  days: OfflineDay[];
  flights: OfflineFlight[];
  pins: OfflinePin[];
  checklist: { text: string; done: boolean }[];
  spentKrw: number;
  placeCount: number;
}

export interface OfflinePackMeta {
  userId: string;
  planId: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  savedAt: string;
  bytes: number;
  placeCount: number;
  dayCount: number;
}

function weekDayIndex(iso: string): number {
  return parseISO(iso).getDay();
}

/** 일정·항목·지출로 오프라인 팩을 만든다. 텍스트만 담는다. */
export function buildOfflinePack(
  plan: Plan,
  items: PlanItem[],
  expenses: Expense[] = [],
  members: Member[] = [],
  savedBy = '',
  userId = '',
): OfflinePack {
  const days = dayCount(plan.start_date, plan.end_date);
  const dayRows: OfflineDay[] = [];
  for (let d = 1; d <= days; d += 1) {
    const list = items
      .filter((it) => it.day_index === d)
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order);
    const stops: OfflineStop[] = list.map((it, idx) => {
      const next = list[idx + 1];
      const has = typeof it.lat === 'number' && typeof it.lng === 'number';
      const nextHas = next && typeof next.lat === 'number' && typeof next.lng === 'number';
      const rawAddress = (it.address ?? '').trim();
      // 현지어 주소 칸이 비어 있어도, 주소가 한글이 아니면 그 자체가 현지어 주소다(기사님께 보여줄 값).
      const localAddress = (it.local_address ?? '').trim() || (rawAddress && !/[가-힣]/.test(rawAddress) ? rawAddress : '');
      return {
        id: it.id,
        day: d,
        order: idx + 1,
        time: it.time ?? '',
        title: it.title,
        category: it.category,
        address: rawAddress,
        localAddress,
        memo: it.memo ?? '',
        openHours: it.open_hours ?? '',
        closedDay: it.closed_day ?? '',
        lat: has ? (it.lat as number) : null,
        lng: has ? (it.lng as number) : null,
        voucherCode: it.voucher?.code ?? '',
        voucherNote: it.voucher?.note ?? '',
        nextKm:
          has && nextHas ? Math.round(haversineKm(it.lat as number, it.lng as number, next.lat as number, next.lng as number) * 10) / 10 : null,
      };
    });
    const distanceKm = Math.round(
      stops.reduce((sum, s) => sum + (s.nextKm ?? 0), 0) * 10,
    ) / 10;
    dayRows.push({ day: d, date: addDays(plan.start_date, d - 1), stops, distanceKm });
  }

  const spentKrw = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const packTz = planTimezone(plan);
  const packCity = destinationCityLabel(plan.destination);

  return {
    version: OFFLINE_PACK_VERSION,
    userId,
    planId: plan.id,
    title: plan.title,
    kind: plan.kind,
    destination: plan.destination ?? '',
    startDate: plan.start_date,
    endDate: plan.end_date,
    currency: plan.currency || 'KRW',
    exchangeRate: rateForPlan(plan).rate,
    budgetKrw: Number(plan.budget_krw) || 0,
    memo: plan.memo ?? '',
    savedAt: new Date().toISOString(),
    savedBy: savedBy || members.find((m) => m.is_me)?.name || '',
    timezone: packTz,
    timezoneLabel: `${packCity || plan.destination || '한국'} · ${utcOffsetLabel(packTz)}`,
    days: dayRows,
    // 손상 데이터에 섞인 null 원소는 버린다(읽는 쪽에서 f.code·c.text 를 쓰면 화면·팩이 죽는다 — v23.15).
    flights: (plan.flights ?? [])
      .filter((f) => f && typeof f === 'object')
      .map((f) => ({
        code: f.code,
      airline: f.airline,
      leg: f.leg,
      depAirport: f.dep_airport,
      depTime: f.dep_time,
      arrAirport: f.arr_airport,
      arrTime: f.arr_time,
      gate: f.gate ?? '',
      seat: f.seat ?? '',
      baggage: f.baggage ?? '',
      ref: f.ref ?? '',
    })),
    pins: (plan.pinned_info ?? []).filter((p) => p && typeof p === 'object').map((p) => ({ label: p.label, value: p.value })),
    checklist: (plan.checklist ?? []).filter((c) => c && typeof c === 'object').map((c) => ({ text: c.text, done: Boolean(c.done) })),
    spentKrw,
    // 기간이 줄어 사라진 Day 의 장소는 팩에 담기지 않으므로 개수에서도 빼야 한다(v23.8).
    placeCount: items.filter((i) => i.day_index >= 1 && i.day_index <= days && !(i.memo_pin && (i.lat == null || i.lng == null))).length,
  };
}

/**
 * 저장한 오프라인 팩과 지금 일정이 같은지 비교하는 서명.
 *
 * 여행 날짜·목적지·통화처럼 '현지에서 보게 될 뼈대'가 바뀌면 다시 저장해야 한다.
 * 예전에는 제목·Day 장소·pins·항공편 시각·준비물만 비교해, 날짜를 하루 밀거나 도시·통화를
 * 바꾸거나 항공편 좌석·예약번호를 고쳐도 '최신'으로 잘못 표시됐다(v22.10).
 * 환율은 실시간 값이라 12시간마다 바뀔 수 있어 일부러 넣지 않는다(불필요한 '바뀜' 방지).
 */
export function offlinePackSignature(pack: {
  title: string;
  startDate: string;
  endDate: string;
  destination: string;
  currency: string;
  days: { day: number; stops: { time: string; title: string; memo: string; localAddress: string; voucherCode: string }[] }[];
  pins: { label: string; value: string }[];
  flights: {
    code: string;
    leg?: string;
    depAirport?: string;
    depTime: string;
    arrAirport?: string;
    arrTime: string;
    gate?: string;
    seat?: string;
    baggage?: string;
    ref?: string;
  }[];
  checklist: { text: string; done: boolean }[];
}): string {
  return JSON.stringify({
    t: pack.title,
    s: pack.startDate,
    e: pack.endDate,
    d: pack.destination,
    c: pack.currency,
    days: pack.days.map((d) => [d.day, d.stops.map((x) => [x.time, x.title, x.memo, x.localAddress, x.voucherCode])]),
    p: pack.pins.map((x) => [x.label, x.value]),
    f: pack.flights.map((x) => [x.code, x.leg ?? '', x.depAirport ?? '', x.depTime, x.arrAirport ?? '', x.arrTime, x.gate ?? '', x.seat ?? '', x.baggage ?? '', x.ref ?? '']),
    ck: pack.checklist.map((x) => [x.text, x.done]),
  });
}

function packKey(planId: string) {
  return `${KEY_PREFIX}${planId}`;
}

export function loadOfflinePack(planId: string, userId?: string): OfflinePack | null {
  try {
    const raw = localStorage.getItem(packKey(planId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflinePack;
    if (!parsed || parsed.version !== OFFLINE_PACK_VERSION) return null;
    if (userId && parsed.userId && parsed.userId !== userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveOfflinePack(pack: OfflinePack): { ok: boolean; bytes: number; error?: string } {
  let raw = '';
  try {
    raw = JSON.stringify(pack);
  } catch {
    return { ok: false, bytes: 0, error: 'serialize' };
  }
  const bytes = new TextEncoder().encode(raw).length;
  if (bytes > MAX_PACK_BYTES) return { ok: false, bytes, error: 'too-large' };
  try {
    localStorage.setItem(packKey(pack.planId), raw);
    const index = listOfflinePacks().filter((row) => row.planId !== pack.planId);
    index.push(toMeta(pack, bytes));
    index.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
    localStorage.setItem(INDEX_KEY, JSON.stringify(index.slice(0, 20)));
    return { ok: true, bytes };
  } catch {
    return { ok: false, bytes, error: 'quota' };
  }
}

function toMeta(pack: OfflinePack, bytes: number): OfflinePackMeta {
  return {
    userId: pack.userId,
    planId: pack.planId,
    title: pack.title,
    destination: pack.destination,
    startDate: pack.startDate,
    endDate: pack.endDate,
    savedAt: pack.savedAt,
    bytes,
    placeCount: pack.placeCount,
    dayCount: pack.days.length,
  };
}

/** 저장된 팩 목록(최신순). index가 없거나 깨졌으면 실제 저장 키를 훑어 복구한다. */
export function listOfflinePacks(userId?: string): OfflinePackMeta[] {
  const owned = (rows: OfflinePackMeta[]) => (userId ? rows.filter((row) => !row.userId || row.userId === userId) : rows);
  let rows: OfflinePackMeta[] = [];
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    const parsed = raw ? (JSON.parse(raw) as OfflinePackMeta[]) : [];
    if (Array.isArray(parsed)) rows = parsed;
  } catch {
    rows = [];
  }
  const valid = owned(rows.filter((row) => row && row.planId && localStorage.getItem(packKey(row.planId))));
  if (valid.length > 0) return valid;
  if (rows.length > 0) {
    // index에는 있는데 실제 데이터가 사라진 경우만 복구를 시도한다.
    try {
      const rest = owned(rows.filter((row) => row && row.planId && localStorage.getItem(packKey(row.planId))));
      if (rest.length > 0) return rest;
    } catch {
      /* ignore */
    }
  }
  const recovered: OfflinePackMeta[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(KEY_PREFIX)) continue;
      const pack = loadOfflinePack(key.slice(KEY_PREFIX.length), userId);
      if (!pack) continue;
      const raw = localStorage.getItem(key) ?? '';
      recovered.push(toMeta(pack, new TextEncoder().encode(raw).length));
    }
  } catch {
    /* ignore */
  }
  recovered.sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1));
  return recovered;
}

/** 계정을 지울 때 그 사용자의 오프라인 사본도 기기에서 함께 지운다. */
export function clearOfflinePacksForUser(userId: string): number {
  let removed = 0;
  try {
    const rows = listOfflinePacks(userId);
    rows.forEach((row) => {
      if (localStorage.getItem(packKey(row.planId))) removed += 1;
      deleteOfflinePack(row.planId);
    });
  } catch {
    /* ignore */
  }
  return removed;
}

export function deleteOfflinePack(planId: string): void {
  try {
    localStorage.removeItem(packKey(planId));
    const rest = listOfflinePacks().filter((row) => row.planId !== planId);
    localStorage.setItem(INDEX_KEY, JSON.stringify(rest));
  } catch {
    /* ignore */
  }
}

/** 저장 직후 목록(홈 카드)이 바로 갱신되도록 알리는 이벤트. */
export const OFFLINE_PACK_EVENT = 'moaplan:offlinepack';

export function notifyOfflinePackChanged(): void {
  try {
    window.dispatchEvent(new CustomEvent(OFFLINE_PACK_EVENT));
  } catch {
    /* ignore */
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function esc(value: string): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

function safeFile(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48) || 'moaplan';
}

const KO_WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const EN_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function weekdayLabel(iso: string): string {
  const idx = weekDayIndex(iso);
  return getLang() === 'en' ? EN_WEEK[idx] : KO_WEEK[idx];
}

function minutesLabel(km: number): string {
  // 도보 4km/h 가정. 실제 이동수단 안내가 아니라 '대략'임을 표기한다.
  const min = Math.round((km / 4) * 60);
  if (min < 1) return getLang() === 'en' ? 'under 1 min' : '1분 이내';
  if (min < 60) return getLang() === 'en' ? `~${min} min walk` : `도보 약 ${min}분`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return getLang() === 'en' ? `~${h}h ${m}m walk` : `도보 약 ${h}시간 ${m}분`;
}

/** 좌표를 정규화해 SVG 폴리라인 path 데이터를 만든다. */
export interface SketchPoint {
  day: number;
  id: string;
  order: number;
  title: string;
  lat: number;
  lng: number;
  x: number;
  y: number;
}

export function sketchPoints(pack: OfflinePack, width = 320, height = 180, pad = 18): { pts: SketchPoint[]; path: string } {
  const pts = pack.days.flatMap((day) =>
    day.stops
      .filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number')
      .map((s) => ({ day: day.day, id: s.id, order: s.order, title: s.title, lat: s.lat as number, lng: s.lng as number })),
  );
  if (pts.length === 0) return { pts: [], path: '' };
  const lats = pts.map((p) => p.lat);
  const lngs = pts.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const latSpan = maxLat - minLat || 0.0008;
  const lngSpan = maxLng - minLng || 0.0008;
  const innerW = width - pad * 2;
  const innerH = height - pad * 2;
  const placed: SketchPoint[] = pts.map((p) => ({
    ...p,
    x: pad + ((p.lng - minLng) / lngSpan) * innerW,
    // 위도는 북쪽이 위 — y를 뒤집는다.
    y: pad + (1 - (p.lat - minLat) / latSpan) * innerH,
  }));
  const byDay = new Map<number, SketchPoint[]>();
  placed.forEach((p) => {
    const list = byDay.get(p.day) ?? [];
    list.push(p);
    byDay.set(p.day, list);
  });
  const path = [...byDay.values()]
    .filter((list) => list.length > 1)
    .map((list) =>
      list
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
        .join(' '),
    )
    .join(' ');
  return { pts: placed, path };
}

/** 인터넷 없이 열리는 단독 HTML 뷰어. 외부 요청·스크립트 없이 텍스트와 SVG만 쓴다. */
export function buildOfflinePackHtml(pack: OfflinePack): string {
  const ko = getLang() !== 'en';
  const L = (a: string, b: string) => (ko ? a : b);
  const { pts, path } = sketchPoints(pack);
  const dayColors = ['#3186FF', '#F97316', '#0F8A4B', '#7C3AED', '#E8590C', '#0891B2'];

  const dayBlocks = pack.days
    .map((day) => {
      const stops = day.stops.length
        ? day.stops
            .map(
              (s) => `<li class="stop">
        <span class="dot">${s.order}</span>
        <div class="body">
          <p class="line1"><b class="time">${esc(s.time || L('시간 미정', 'Time TBD'))}</b> ${esc(s.title)}</p>
          ${s.localAddress ? `<p class="addr local">${esc(s.localAddress)}</p>` : ''}
          ${s.address && s.address !== s.localAddress ? `<p class="addr">${esc(s.address)}</p>` : ''}
          ${s.openHours || s.closedDay ? `<p class="meta">${esc(s.openHours)}${s.openHours && s.closedDay ? ' · ' : ''}${s.closedDay ? esc(L(`휴무 ${s.closedDay}`, `Closed ${s.closedDay}`)) : ''}</p>` : ''}
          ${s.memo ? `<p class="memo">${esc(s.memo)}</p>` : ''}
          ${s.voucherCode ? `<p class="voucher">${esc(L('예약', 'Booking'))} ${esc(s.voucherCode)}${s.voucherNote ? ` · ${esc(s.voucherNote)}` : ''}</p>` : ''}
          ${s.nextKm != null && s.nextKm > 0 ? `<p class="meta">→ ${L('다음 장소', 'next')} ${s.nextKm}km · ${esc(minutesLabel(s.nextKm))}</p>` : ''}
        </div>
      </li>`,
            )
            .join('')
        : `<li class="empty">${esc(L('일정 없음', 'No stops'))}</li>`;
      return `<section class="day">
      <h2><span class="daytag">Day ${day.day}</span> ${esc(day.date)} (${esc(weekdayLabel(day.date))})${day.distanceKm > 0 ? `<span class="dist">${day.distanceKm}km · ${esc(minutesLabel(day.distanceKm))}</span>` : ''}</h2>
      <ul>${stops}</ul>
    </section>`;
    })
    .join('');

  const flightBlock = pack.flights.length
    ? `<section class="card">
      <h2>${esc(L('항공편', 'Flights'))}</h2>
      ${pack.flights
        .map(
          (f) => `<p class="flight"><b>${esc(f.leg)} ${esc(f.code)}</b> ${esc(f.depAirport)} ${esc(f.depTime)} → ${esc(f.arrAirport)} ${esc(f.arrTime)}
        ${f.gate || f.seat || f.ref ? `<span class="meta">${f.gate ? `Gate ${esc(f.gate)} · ` : ''}${f.seat ? `Seat ${esc(f.seat)} · ` : ''}${f.ref ? `PNR ${esc(f.ref)}` : ''}</span>` : ''}</p>`,
        )
        .join('')}
    </section>`
    : '';

  const pinBlock = pack.pins.length
    ? `<section class="card pins">
      <h2>${esc(L('고정 정보 (숙소 비번·와이파이)', 'Pinned info (door code, Wi-Fi)'))}</h2>
      ${pack.pins.map((p) => `<p><b>${esc(p.label)}</b> <span>${esc(p.value)}</span></p>`).join('')}
    </section>`
    : '';

  const checklistBlock = pack.checklist.length
    ? `<section class="card">
      <h2>${esc(L('준비물', 'Checklist'))}</h2>
      <ul class="check">${pack.checklist
        .map((c) => `<li>${c.done ? '☑' : '☐'} ${esc(c.text)}</li>`)
        .join('')}</ul>
    </section>`
    : '';

  const mapBlock = pts.length
    ? `<section class="card">
      <h2>${esc(L('동선 스케치', 'Route sketch'))}</h2>
      <svg viewBox="0 0 320 180" role="img" aria-label="${esc(L('장소 위치 스케치', 'Sketch of stops'))}">
        <rect x="0" y="0" width="320" height="180" rx="12" fill="#F3F6FA"/>
        <path d="${path}" fill="none" stroke="#9FB3C8" stroke-width="2" stroke-dasharray="5 4"/>
        ${Array.from(new Set(pack.days.map((d) => d.day)))
          .map((dayNo) => {
            const color = dayColors[(dayNo - 1) % dayColors.length];
            const list = pts.filter((p) => p.day === dayNo).sort((a, b) => a.order - b.order);
            return (
              list
                .map(
                  (p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="9" fill="${color}" stroke="#fff" stroke-width="2"/>
          <text x="${p.x.toFixed(1)}" y="${(p.y + 3.2).toFixed(1)}" font-size="9" font-weight="700" fill="#fff" text-anchor="middle">${p.order}</text>`,
                )
                .join('') + ''
            );
          })
          .join('')}
      </svg>
      <p class="meta">${esc(L('좌표를 이은 개략도예요. 실제 도로·지하철 안내는 온라인일 때 지도를 열어 확인하세요.', 'A rough sketch of coordinates. Open the map when online for real routes.'))}</p>
    </section>`
    : '';

  return `<!doctype html>
<html lang="${ko ? 'ko' : 'en'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(pack.title)} · ${esc(L('오프라인 팩', 'Offline pack'))}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #EEF2F7; color: #191F28; font-family: -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', sans-serif; font-size: 14px; line-height: 1.55; }
  .wrap { max-width: 560px; margin: 0 auto; padding: 16px 14px 40px; }
  header { background: linear-gradient(135deg, #1F2A44, #111827); color: #fff; border-radius: 18px; padding: 18px; }
  header h1 { margin: 0; font-size: 21px; letter-spacing: -0.02em; }
  header p { margin: 4px 0 0; color: rgba(255,255,255,.72); font-size: 12px; }
  .badge { display: inline-block; margin-bottom: 8px; padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,.16); font-size: 10.5px; font-weight: 700; letter-spacing: .04em; }
  .offline { margin: 10px 0 0; padding: 9px 11px; border-radius: 12px; background: #FFF9EC; color: #7A5A12; font-size: 11.5px; font-weight: 600; }
  .card, .day { background: #fff; border-radius: 16px; padding: 14px; margin-top: 12px; box-shadow: 0 1px 2px rgba(17,24,39,.05); }
  h2 { margin: 0 0 8px; font-size: 13px; letter-spacing: -0.01em; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .daytag { background: #EEF5FF; color: #1B6BE8; border-radius: 7px; padding: 2px 6px; font-size: 11px; }
  .dist { margin-left: auto; color: #8B95A1; font-weight: 600; font-size: 10.5px; }
  ul { list-style: none; margin: 0; padding: 0; }
  .stop { display: flex; gap: 9px; padding: 8px 0; border-top: 1px solid #F2F4F6; }
  .stop:first-child { border-top: 0; }
  .dot { flex: none; width: 22px; height: 22px; border-radius: 50%; background: #3186FF; color: #fff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; margin-top: 2px; }
  .body { min-width: 0; }
  .line1 { margin: 0; font-size: 13.5px; font-weight: 700; }
  .time { color: #3186FF; margin-right: 4px; }
  .addr { margin: 1px 0 0; color: #6B7684; font-size: 11.5px; }
  .addr.local { color: #1B6BE8; font-weight: 600; }
  .meta { margin: 2px 0 0; color: #8B95A1; font-size: 10.5px; }
  .tz { margin: 2px 0 0; color: #1B6BE8; font-size: 11px; font-weight: 700; }
  .memo { margin: 3px 0 0; color: #4E5968; font-size: 11.5px; white-space: pre-wrap; }
  .voucher { margin: 3px 0 0; font-size: 11px; color: #7A5A12; background: #FFF9EC; border-radius: 8px; padding: 3px 7px; display: inline-block; }
  .empty { color: #8B95A1; font-size: 12px; }
  .pins { background: #FFF9EC; }
  .pins h2 { color: #7A5A12; }
  .pins p { margin: 3px 0; font-size: 12.5px; display: flex; gap: 8px; }
  .pins b { min-width: 84px; color: #7A5A12; }
  .flight { margin: 4px 0; font-size: 12.5px; }
  .flight .meta { display: block; }
  .check li { font-size: 12.5px; color: #4E5968; padding: 2px 0; }
  svg { width: 100%; height: auto; display: block; border-radius: 12px; }
  footer { margin-top: 18px; color: #8B95A1; font-size: 10.5px; text-align: center; line-height: 1.7; }
  @media print { body { background: #fff; } .wrap { max-width: none; padding: 0; } header, .card, .day { box-shadow: none; border: 1px solid #E5E8EB; } .offline { display: none; } }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <span class="badge">MOAPLAN · ${esc(L('오프라인 팩', 'OFFLINE PACK'))}</span>
    <h1>${esc(pack.title)}</h1>
    <p>${esc(pack.startDate)} ~ ${esc(pack.endDate)}${pack.destination ? ` · ${esc(pack.destination)}` : ''} · ${esc(L(`장소 ${pack.placeCount}곳`, `${pack.placeCount} places`))}</p>
    ${pack.timezone ? `<p class="tz">${esc(L('모든 시간은 여행지 현지 시각 기준', 'All times are local to the destination'))} · ${esc(pack.timezoneLabel || pack.timezone)}</p>` : ''}
    <p>${esc(L('저장', 'Saved'))} ${esc(new Date(pack.savedAt).toLocaleString(ko ? 'ko-KR' : 'en-US', { timeZone: 'Asia/Seoul' }))} (${esc(utcOffsetLabel('Asia/Seoul', new Date(pack.savedAt).getTime()))})${pack.savedBy ? ` · ${esc(pack.savedBy)}` : ''}</p>
    <div class="offline">${esc(L('인터넷 연결 없이 열람하는 사본입니다. 숙소 비밀번호·예약번호가 담겨 있으니 다른 사람과 공유하지 마세요.', 'This copy works without internet. It contains door codes and booking numbers — do not share it.'))}</div>
  </header>
  ${pack.destination ? `<p class="offline">${esc(L('현지 긴급 연락처·보험사 번호는 고정 정보에 적어 두면 여기 그대로 남습니다.', 'Put local emergency and insurance numbers in pinned info and they stay here.'))}</p>` : ''}
  ${dayBlocks}
  ${flightBlock}
  ${pinBlock}
  ${mapBlock}
  ${checklistBlock}
  <footer>
    ${esc(L('모아플랜 여행 패스 오프라인 팩 · 온라인일 때 새로 저장하면 최신 일정으로 바뀝니다.', 'MoaPlan Travel Pass offline pack · save again when online to refresh.'))}<br />
    ${esc(L('이 파일은 이 기기에만 보관하세요.', 'Keep this file on this device only.'))}
  </footer>
</div>
</body>
</html>`;
}

export function downloadOfflinePackHtml(pack: OfflinePack): boolean {
  try {
    const html = buildOfflinePackHtml(pack);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeFile(pack.title)}-${L2('오프라인팩', 'offline-pack')}.html`;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 15000);
    return true;
  } catch {
    return false;
  }
}

function L2(a: string, b: string): string {
  return getLang() === 'en' ? b : a;
}
