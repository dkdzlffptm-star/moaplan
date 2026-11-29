import { getLang } from './i18n';

export function won(n: number): string {
  const v = Math.round(n);
  if (getLang() === 'en') return `₩${v.toLocaleString('en-US')}`;
  return `${v.toLocaleString('ko-KR')}원`;
}

export function wonCompact(n: number): string {
  const v = Math.round(n);
  if (v >= 10000) {
    const man = v / 10000;
    const text = man >= 10 ? Math.round(man).toLocaleString('ko-KR') : man.toFixed(1).replace(/\.0$/, '');
    return getLang() === 'en' ? `₩${v.toLocaleString('en-US')}` : `${text}만원`;
  }
  return getLang() === 'en' ? `₩${v.toLocaleString('en-US')}` : `${v.toLocaleString('ko-KR')}원`;
}

export function uid(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 20);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base || 'plan'}-${rand}`;
}

export function clampTime(t: string): string {
  const m = t.match(/(\d{1,2})[:시.]?\s*(\d{1,2})?/);
  if (!m) return '';
  let h = Number(m[1]);
  let min = m[2] ? Number(m[2]) : 0;
  if (!Number.isFinite(h) || h > 23) h = 9;
  if (!Number.isFinite(min) || min > 59) min = 0;
  return `${`${h}`.padStart(2, '0')}:${`${min}`.padStart(2, '0')}`;
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function addMinutes(t: string, minutes: number): string {
  const total = (timeToMinutes(t) + minutes + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${`${h}`.padStart(2, '0')}:${`${m}`.padStart(2, '0')}`;
}

export function prettyTime(t: string): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const period = h < 12 ? '오전' : '오후';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return m ? `${period} ${hh}:${`${m}`.padStart(2, '0')}` : `${period} ${hh}시`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
