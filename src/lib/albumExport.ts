import type { Plan, PlanPhoto } from '../types';
import { formatRange } from './date';

/** data:image/...;base64,.... → 바이트 */
export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const comma = dataUrl.indexOf(',');
  const meta = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  if (/;base64/i.test(meta)) {
    const bin = atob(body);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new TextEncoder().encode(decodeURIComponent(body));
}

function extOf(dataUrl: string): string {
  const m = /^data:image\/([a-z0-9.+-]+)/i.exec(dataUrl);
  const raw = (m?.[1] ?? 'webp').toLowerCase();
  if (raw === 'jpeg') return 'jpg';
  if (raw === 'svg+xml') return 'svg';
  return raw.replace(/[^a-z0-9]/g, '') || 'webp';
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(d = new Date()): { time: number; date: number } {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

interface ZipEntry {
  name: string;
  bytes: Uint8Array;
}

/** 무압축(store) ZIP — 사진 원본을 그대로 담는다. 라이브러리 없이 브라우저에서 만든다. */
export function makeZip(entries: ZipEntry[]): Blob {
  const enc = new TextEncoder();
  const { time, date } = dosDateTime();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = enc.encode(entry.name);
    const crc = crc32(entry.bytes);
    const size = entry.bytes.length;

    const local = new Uint8Array(30 + name.length + size);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, time, true);
    lv.setUint16(12, date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, name.length, true);
    lv.setUint16(28, 0, true);
    local.set(name, 30);
    local.set(entry.bytes, 30 + name.length);
    locals.push(local);

    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);
    centrals.push(central);

    offset += local.length;
  }

  const centralSize = centrals.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const parts = [...locals, ...centrals, end] as unknown as BlobPart[];
  return new Blob(parts, { type: 'application/zip' });
}

function safeName(value: string): string {
  return value.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'moaplan';
}

/** 보관함·앨범용 정렬 — 올린 순서가 아니라 Day → 올린 시각 순(여행 흐름). 원본 배열은 건드리지 않는다. */
export function sortPhotosForArchive(photos: PlanPhoto[]): PlanPhoto[] {
  return [...photos].sort(
    (a, b) => (a.day_index || 1) - (b.day_index || 1) || String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')),
  );
}

export function downloadAlbumZip(plan: Plan, photos: PlanPhoto[]): void {
  const entries: ZipEntry[] = photos.map((photo, idx) => ({
    name: `photos/${String(idx + 1).padStart(2, '0')}-${safeName(photo.place_name)}.${extOf(photo.data_url)}`,
    bytes: dataUrlToBytes(photo.data_url),
  }));
  const lines = [
    `모아플랜 포토북 · ${plan.title}`,
    `${formatRange(plan.start_date, plan.end_date)}${plan.destination ? ` · ${plan.destination}` : ''}`,
    '',
    ...photos.map(
      (p, idx) => `${idx + 1}. [Day ${p.day_index}] ${p.place_name} — ${p.caption || p.place_name} (${p.uploader})`,
    ),
  ];
  entries.push({ name: 'captions.txt', bytes: new TextEncoder().encode(lines.join('\n')) });
  const blob = makeZip(entries);
  const filename = `${safeName(plan.title)}-포토북.zip`;
  /* iOS Safari 는 blob: 링크의 download 속성을 무시하고 빈 화면으로 가는 경우가 있어,
     파일 공유가 가능한 기기에서는 공유 시트(파일 저장/보내기)로 먼저 넘긴다(v23.28). */
  try {
    const nav = navigator as Navigator & { canShare?: (data: { files?: File[] }) => boolean; share?: (data: { files?: File[]; title?: string }) => Promise<void> };
    const ios = /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
    if (ios && typeof File !== 'undefined' && typeof nav.share === 'function') {
      const file = new File([blob], filename, { type: 'application/zip' });
      if (nav.canShare?.({ files: [file] })) {
        void nav.share({ files: [file], title: filename }).catch(() => saveBlob(blob, filename));
        return;
      }
    }
  } catch {
    /* 공유 판별 실패 → 아래 내려받기로 */
  }
  saveBlob(blob, filename);
}

/** blob 을 파일로 저장(앵커 클릭) — iOS 공유 실패 시의 폴백과 일반 내려받기가 같이 쓴다. */
function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** 인쇄 대화상자를 열어 'PDF로 저장'할 수 있는 앨범 HTML. */
export function printAlbum(plan: Plan, photos: PlanPhoto[]): boolean {
  const win = window.open('', '_blank');
  if (!win) return false;
  const title = `${plan.title} 포토북`;
  const cards = photos
    .map(
      (p) => `<figure>
        <img src="${p.data_url}" alt="${escapeHtml(p.caption || p.place_name)}" />
        <figcaption><strong>Day ${p.day_index} · ${escapeHtml(p.place_name)}</strong><span>${escapeHtml(p.caption || '')}</span></figcaption>
      </figure>`,
    )
    .join('');
  win.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; color: #111827; margin: 0; }
    header { border-bottom: 2px solid #3186ff; padding-bottom: 10px; margin-bottom: 16px; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    .meta { color: #6b7280; font-size: 12px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    figure { margin: 0; break-inside: avoid; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; }
    figure img { width: 100%; height: 190px; object-fit: cover; display: block; background: #f3f4f6; }
    figcaption { padding: 8px 10px; font-size: 11px; display: flex; flex-direction: column; gap: 2px; }
    figcaption span { color: #6b7280; }
    footer { margin-top: 18px; text-align: center; color: #9ca3af; font-size: 10px; }
  </style></head><body>
  <header><h1>${escapeHtml(plan.title)}</h1><p class="meta">${escapeHtml(formatRange(plan.start_date, plan.end_date))}${plan.destination ? ` · ${escapeHtml(plan.destination)}` : ''} · 사진 ${photos.length}장</p></header>
  <div class="grid">${cards}</div>
  <footer>모아플랜으로 만든 추억 앨범</footer>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 400); });</script>
  </body></html>`);
  win.document.close();
  return true;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}
