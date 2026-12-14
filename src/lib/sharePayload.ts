import type { DestinationMeta, FlightCard, Plan, PlanItem } from '../types';
import { rateForPlan } from './exchangeRates';
import { maskSecretText } from './scheduleSummary';
import type { Lang } from './i18n';

/**
 * 데모 모드(localStorage)에서도 카톡으로 링크를 받은 지인의 폰에서 일정이 열리도록,
 * 공유 링크에 일정 스냅샷을 압축해 담는다.
 *
 * - 민감정보는 담지 않는다: 숙소 비밀번호(pinned_info), 바우처(예약번호·QR), 정산/지출,
 *   투표·라이브 상태·포토북은 제외한다. (일정 제목·날짜·장소·메모만)
 * - 형식: `1z` + base64url(deflate-raw(JSON))  (압축 지원 브라우저)
 *         `1r` + base64url(JSON)                 (압축 미지원 시)
 * - 서버(Supabase) 연결 시에는 이 스냅샷 대신 DB의 일정을 그대로 보여 준다.
 */
const VERSION = 1;

interface PackedPlan {
  t: string;
  k: string;
  s: string;
  e: string;
  d: string;
  m: string;
  em: string;
  c: string;
  r: number;
  b: number;
  fl: FlightCard[];
  ck: { t: string; d: boolean; a?: string }[];
  it: PackedItem[];
  /**
   * 목적지 좌표·확정 시간대 — 링크를 받은 사람의 화면도 같은 도시의 현지 시각·통화로 열리게 한다.
   * 서버에서 여는 링크는 DB의 plans.destination_meta 를 쓰지만, 서버 없이 링크만으로 여는
   * (데모·지인 폰) 경우에는 이 값이 없으면 한국 시간(KST)·KRW로 보였다(v22.6).
   */
  dm?: { city?: string; cityEn?: string; country?: string; countryEn?: string; cc?: string; flag?: string; lat?: number; lng?: number; tz?: string; currency?: string } | null;
  /** 경량화 단계(1=메모·좌표 일부 제외, 2=좌표·메모 전부 제외) */
  lt?: number;
  /** 길이 때문에 잘라낸 장소 수 */
  cut?: number;
}

/**
 * 카톡·문자·구형 Android 공유 시트가 잘라 버리는 길이를 넘지 않도록 잡은 한도.
 * 초과하면 메모·좌표를 단계적으로 빼고, 그래도 넘치면 장소를 뒤에서부터 줄인다.
 */
export const SHARE_URL_LIMIT = 1800;

/**
 * 공유 시트가 '링크가 길어요' 안내를 띄우기 시작하는 길이.
 * 화면에서 한 줄로 보여 주기 어려운 900자를 넘으면, 복사하면 전체가 복사된다는 점과
 * 받는 화면의 잘림 안내를 미리 알린다(링크 자체를 자르지는 않는다).
 */
export const SHARE_URL_WARN = 900;

interface PackedItem {
  t: string;
  tm: string;
  c: string;
  a: string;
  m: string;
  co: number;
  dy: number;
  so: number;
  la?: number;
  ln?: number;
  oh: string;
  cd: string;
  cp?: boolean;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function pipeThrough(bytes: Uint8Array, stream: ReadableWritablePair<Uint8Array, Uint8Array>): Promise<Uint8Array> {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const source = new Blob([buffer]).stream().pipeThrough(stream);
  const result = await new Response(source).arrayBuffer();
  return new Uint8Array(result);
}

function pack(plan: Plan, items: PlanItem[], level = 0): PackedPlan {
  /* 링크가 길어질 때 무엇을 먼저 던질지 (v23.36)
   *   level 1 — 메모·영업시간·휴무일을 던진다. **좌표는 남긴다**(공유 화면의 Day별 동선 지도가 핵심).
   *   level 2 — 주소까지 던진다. 그래도 좌표는 남겨 핀과 동선을 볼 수 있게 한다.
   *   (예전에는 level 1부터 좌표를 버려, 장소가 15곳만 넘어도 공유 화면이 '지도에 0곳'이 됐다.) */
  const lite = level >= 1;
  const lean = level >= 2;
  return {
    t: maskSecretText(plan.title ?? ''),
    k: plan.kind,
    s: plan.start_date,
    e: plan.end_date,
    d: plan.destination ?? '',
    // 링크를 받은 사람도 볼 수 있는 글이다. 비밀번호·계좌·예약번호처럼 라벨이 붙은
    // 민감한 값은 카톡 요약과 같은 규칙으로 가린다(v23.9).
    m: lite ? '' : maskSecretText(plan.memo ?? ''),
    em: plan.emoji || '📍',
    c: plan.currency || 'KRW',
    r: rateForPlan(plan).rate,
    b: plan.budget_krw || 0,
    fl: (plan.flights ?? []).filter((f) => f && typeof f === 'object').map((f) => ({
      id: f.id,
      code: f.code,
      airline: f.airline,
      leg: f.leg,
      dep_airport: f.dep_airport,
      dep_time: f.dep_time,
      arr_airport: f.arr_airport,
      arr_time: f.arr_time,
      duration: f.duration,
      gate: f.gate,
      seat: f.seat,
      baggage: f.baggage,
      // 예약번호(PNR)는 링크를 받은 누구나 볼 수 있으므로 담지 않는다(v23.0).
      ref: '',
    })),
    ck: (plan.checklist ?? []).filter((c) => c && typeof c === 'object').map((c) => ({ t: maskSecretText(c.text ?? ''), d: c.done, a: c.assignee })),
    // 링크에는 좌표·시간대·나라 이름만 담는다(숙소 비번 같은 민감정보 아님). 길이도 수십 바이트.
    dm: plan.destination_meta
      ? {
          city: plan.destination_meta.city,
          cityEn: plan.destination_meta.cityEn,
          country: plan.destination_meta.country,
          countryEn: plan.destination_meta.countryEn,
          cc: plan.destination_meta.cc,
          flag: plan.destination_meta.flag,
          lat: plan.destination_meta.lat,
          lng: plan.destination_meta.lng,
          tz: plan.destination_meta.tz,
          currency: plan.destination_meta.currency,
        }
      : null,
    it: items
      .slice()
      .sort((a, b) => a.day_index - b.day_index || a.sort_order - b.sort_order || (a.time || '99:99').localeCompare(b.time || '99:99'))
      .map((item) => ({
        t: maskSecretText(item.title ?? ''),
        tm: item.time,
        c: item.category,
        a: lean ? '' : item.address ?? '',
        m: lite ? '' : maskSecretText(item.memo ?? ''),
        co: item.cost || 0,
        dy: item.day_index,
        so: item.sort_order,
        la: typeof item.lat !== 'number' ? undefined : item.lat,
        ln: typeof item.lng !== 'number' ? undefined : item.lng,
        oh: lite ? '' : item.open_hours ?? '',
        cd: lite ? '' : item.closed_day ?? '',
        cp: item.is_custom_place ? true : undefined,
      })),
    lt: level || undefined,
  };
}

function unpack(packed: PackedPlan, slug: string, lang: Lang = 'ko'): { plan: Plan; items: PlanItem[] } {
  const now = new Date().toISOString();
  const en = lang === 'en';
  const plan: Plan = {
    id: `link-${slug}`,
    owner_id: 'shared-link',
    title: packed.t || (en ? 'Shared plan' : '공유된 일정'),
    kind: packed.k === 'travel' ? 'travel' : 'daily',
    start_date: packed.s,
    end_date: packed.e,
    destination: packed.d ?? '',
    /** 링크에 실린 목적지 메타 — 없으면 목적지 문자열로 다시 찾는다(옛 링크 호환). */
    destination_meta: packed.dm
      ? ({
          ...(packed.dm as DestinationMeta),
          city: packed.dm.city ?? '',
          cityEn: packed.dm.cityEn ?? '',
          country: packed.dm.country ?? '',
          countryEn: packed.dm.countryEn ?? '',
          cc: packed.dm.cc ?? '',
          flag: packed.dm.flag ?? '',
          lat: typeof packed.dm.lat === 'number' ? packed.dm.lat : 0,
          lng: typeof packed.dm.lng === 'number' ? packed.dm.lng : 0,
          tz: packed.dm.tz ?? '',
          currency: packed.dm.currency ?? '',
        } as DestinationMeta)
      : null,
    memo: packed.m ?? '',
    emoji: packed.em || '📍',
    share_slug: slug,
    is_public: true,
    travel_mode: packed.k === 'travel',
    currency: packed.c || 'KRW',
    exchange_rate: packed.r || 1,
    checklist: (packed.ck ?? []).map((c, idx) => ({
      id: `link-ck-${idx}`,
      text: c.t,
      done: Boolean(c.d),
      assignee: c.a,
    })),
    budget_krw: packed.b || 0,
    flights: (packed.fl ?? []) as FlightCard[],
    // 숙소 비밀번호 등 민감정보는 링크에 담지 않는다.
    pinned_info: [],
    polls: [],
    photos: [],
    live_status: {},
    share_guests: [],
    is_public_template: false,
    clones_count: 0,
    created_at: now,
    updated_at: now,
  };
  const items: PlanItem[] = (packed.it ?? []).map((item, idx) => ({
    id: `link-item-${idx}`,
    plan_id: plan.id,
    day_index: item.dy || 1,
    sort_order: typeof item.so === 'number' ? item.so : idx,
    time: item.tm ?? '',
    title: item.t || (en ? 'Place' : '장소'),
    category: (item.c as PlanItem['category']) || 'etc',
    memo: item.m ?? '',
    address: item.a ?? '',
    cost: item.co || 0,
    is_custom_place: Boolean(item.cp),
    likes: 0,
    lat: typeof item.la === 'number' ? item.la : null,
    lng: typeof item.ln === 'number' ? item.ln : null,
    open_hours: item.oh ?? '',
    closed_day: item.cd ?? '',
    voucher: null,
  }));
  return { plan, items };
}

export async function encodeShareSnapshot(plan: Plan, items: PlanItem[]): Promise<string> {
  const levels = [0, 1, 2];
  // 메모·좌표를 모두 빼도 한도를 넘으면, 가장 짧게 만든 코드를 돌려준다(예전에는 맨 처음 코드를
  // 그대로 돌려주어 한도를 넘는 긴 링크가 카톡에서 잘렸다 — v23.8).
  let shortest = '';
  const remember = (code: string) => {
    if (!shortest || code.length < shortest.length) shortest = code;
    return code;
  };
  for (const level of levels) {
    const code = remember(await encodeLevel(plan, items, level));
    if (code.length <= SHARE_URL_LIMIT) return code;
  }
  // 메모·좌표를 다 빼도 길면 뒤쪽 장소부터 잘라 낸다(핵심 요약본).
  const sorted = items.slice().sort(
    (a, b) => a.day_index - b.day_index || a.sort_order - b.sort_order || (a.time || '99:99').localeCompare(b.time || '99:99'),
  );
  let keep = sorted.length;
  while (keep > 1) {
    keep = Math.max(1, Math.floor(keep * 0.85));
    const code = remember(await encodeLevel(plan, sorted.slice(0, keep), 2, sorted.length - keep));
    if (code.length <= SHARE_URL_LIMIT) return code;
  }
  return shortest;
}

async function encodeLevel(plan: Plan, items: PlanItem[], level: number, cut = 0): Promise<string> {
  const json = JSON.stringify({ v: VERSION, ...pack(plan, items, level), ...(cut > 0 ? { cut } : {}) });
  const bytes = new TextEncoder().encode(json);
  const Compressor = (globalThis as unknown as { CompressionStream?: new (format: string) => TransformStream<Uint8Array, Uint8Array> })
    .CompressionStream;
  if (Compressor) {
    try {
      const compressed = await pipeThrough(bytes, new Compressor('deflate-raw'));
      return `1z${toBase64Url(compressed)}`;
    } catch {
      // 압축이 막히면 원문을 그대로 담는다.
    }
  }
  return `1r${toBase64Url(bytes)}`;
}

export interface DecodedSnapshot {
  plan: Plan;
  items: PlanItem[];
  /** 메모·좌표를 줄여 링크에 담은 경우 */
  trimmed: boolean;
  /** 길이 때문에 링크에서 빠진 장소 수 */
  dropped: number;
}

export async function decodeShareSnapshot(code: string, slug = 'link', lang: Lang = 'ko'): Promise<DecodedSnapshot | null> {
  if (!code || code.length < 6) return null;
  const mode = code.slice(0, 2);
  try {
    let bytes = fromBase64Url(code.slice(2));
    if (mode === '1z') {
      const Decompressor = (globalThis as unknown as { DecompressionStream?: new (format: string) => TransformStream<Uint8Array, Uint8Array> })
        .DecompressionStream;
      if (!Decompressor) return null;
      bytes = await pipeThrough(bytes, new Decompressor('deflate-raw'));
    } else if (mode !== '1r') {
      return null;
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as PackedPlan & { v?: number; cut?: number };
    // 제목이 비어 있는 일정(예전 데이터·링크로 받은 일정)도 열려야 한다.
    // 예전에는 빈 제목을 '잘못된 링크'로 보아 공유 링크가 아예 열리지 않았다(v23.8).
    if (!parsed || parsed.v !== VERSION || typeof parsed.t !== 'string') return null;
    const result = unpack(parsed, slug, lang);
    return { ...result, trimmed: Boolean(parsed.lt), dropped: parsed.cut ?? 0 };
  } catch {
    return null;
  }
}
