import type { FlightCard, Plan, PlanItem } from '../types';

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
}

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

function pack(plan: Plan, items: PlanItem[]): PackedPlan {
  return {
    t: plan.title,
    k: plan.kind,
    s: plan.start_date,
    e: plan.end_date,
    d: plan.destination ?? '',
    m: plan.memo ?? '',
    em: plan.emoji || '📍',
    c: plan.currency || 'KRW',
    r: plan.exchange_rate || 1,
    b: plan.budget_krw || 0,
    fl: (plan.flights ?? []).map((f) => ({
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
      ref: f.ref,
    })),
    ck: (plan.checklist ?? []).map((c) => ({ t: c.text, d: c.done, a: c.assignee })),
    it: items
      .slice()
      .sort((a, b) => a.day_index - b.day_index || a.sort_order - b.sort_order || a.time.localeCompare(b.time))
      .map((item) => ({
        t: item.title,
        tm: item.time,
        c: item.category,
        a: item.address ?? '',
        m: item.memo ?? '',
        co: item.cost || 0,
        dy: item.day_index,
        so: item.sort_order,
        la: typeof item.lat === 'number' ? item.lat : undefined,
        ln: typeof item.lng === 'number' ? item.lng : undefined,
        oh: item.open_hours ?? '',
        cd: item.closed_day ?? '',
        cp: item.is_custom_place ? true : undefined,
      })),
  };
}

function unpack(packed: PackedPlan, slug: string): { plan: Plan; items: PlanItem[] } {
  const now = new Date().toISOString();
  const plan: Plan = {
    id: `link-${slug}`,
    owner_id: 'shared-link',
    title: packed.t || '공유된 일정',
    kind: packed.k === 'travel' ? 'travel' : 'daily',
    start_date: packed.s,
    end_date: packed.e,
    destination: packed.d ?? '',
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
    time: item.tm || '10:00',
    title: item.t || '장소',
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
  const json = JSON.stringify({ v: VERSION, ...pack(plan, items) });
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

export async function decodeShareSnapshot(code: string, slug = 'link'): Promise<{ plan: Plan; items: PlanItem[] } | null> {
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
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as PackedPlan & { v?: number };
    if (!parsed || parsed.v !== VERSION || !parsed.t) return null;
    return unpack(parsed, slug);
  } catch {
    return null;
  }
}
