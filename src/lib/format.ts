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

/** 한글 자모 → 로마자 (국어의 로마자 표기법을 단순화한 것). */
const HANGUL_INITIAL = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const HANGUL_MEDIAL = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const HANGUL_FINAL = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];

/** '오사카' → 'osaka' 처럼 한글을 ASCII 로 옮긴다(링크에 쓸 수 있게). */
export function romanizeHangul(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0xac00 && code <= 0xd7a3) {
      const index = code - 0xac00;
      const initial = Math.floor(index / (21 * 28));
      const medial = Math.floor((index % (21 * 28)) / 28);
      const final = index % 28;
      out += `${HANGUL_INITIAL[initial]}${HANGUL_MEDIAL[medial]}${HANGUL_FINAL[final]}`;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * 공유·초대 링크용 ASCII 슬러그 본문 — '오사카 맛집' → 'osaka-matjip'.
 * 한글은 로마자로 옮기고, 링크에 쓸 수 없는 글자는 빼며, 24자로 자른다.
 */
export function asciiSlugBase(text: string, fallback = 'board'): string {
  const base = romanizeHangul(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');
  return base || fallback;
}

/**
 * 공유·초대 링크용 ASCII 슬러그 — '오사카 맛집' → 'osaka-matjip-9f2c'.
 * 예전 한글 슬러그(퍼센트 인코딩으로 길어지던 `%EC%98%A4…`) 대신 짧고 읽히는 링크를 만든다.
 * 일정 공유(#/s/…)와 보관함 초대(#/stash?board=…)가 같은 규칙을 쓴다.
 */
export function slugifyAscii(text: string, fallback = 'board'): string {
  const rand = Math.random().toString(36).slice(2, 6);
  return `${asciiSlugBase(text, fallback)}-${rand}`;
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
