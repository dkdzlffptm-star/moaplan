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

/**
 * 이름을 정하지 않은 게스트의 자동 이름(`게스트8983`·`Guest8983`)인가.
 * 서버가 일행과 구분하려고 붙이는 임시 이름이라, 사람에게 보여 줄 때는 그대로 쓰지 않는다(v23.29).
 */
export function isAutoGuestName(name: string): boolean {
  // 앞뒤 공백(전각 공백 포함)만 다듬는다 — 가운데 글자를 건드리지 않는다.
  return /^(게스트|Guest)\d{3,4}$/.test(String(name ?? '').replace(/^[\s\u3000]+|[\s\u3000]+$/g, ''));
}

/**
 * 정산·참여자 목록에 보여 줄 이름.
 * 자동 이름은 `이름 미정`(여러 명이면 `이름 미정 2`…)으로 — '태호 → 게스트8983'처럼
 * 임시 ID가 그대로 노출되던 문제를 줄인다(v23.29). 사람이 정한 이름은 건드리지 않는다.
 */
export function displayMemberName(name: string, ordinal = 0): string {
  if (!isAutoGuestName(name)) return name;
  const base = getLang() === 'en' ? 'Unnamed' : '이름 미정';
  return ordinal > 1 ? `${base} ${ordinal}` : base;
}

/** 참여자 목록 → { id: 화면용 이름 } (자동 이름은 순번을 붙여 서로 구분) */
export function memberDisplayNames(members: { id: string; name: string }[]): Record<string, string> {
  const map: Record<string, string> = {};
  let autoCount = 0;
  members.forEach((m) => {
    if (isAutoGuestName(m.name)) {
      autoCount += 1;
      map[m.id] = displayMemberName(m.name, autoCount);
    } else {
      map[m.id] = m.name;
    }
  });
  return map;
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

/**
 * 받침에 맞는 조사 — '돼지국밥을', '밀면을', '회를'.
 * 한글 음절은 (코드-0xAC00)%28 이 0이면 받침이 없다. 한글이 아닌 글자(영문·숫자·이모지)로 끝나면
 * 읽는 소리를 알 수 없으므로 예전처럼 '(을)를' 로 둔다.
 */
function hasFinalConsonant(word: string): boolean | null {
  const text = (word ?? '').trim();
  if (!text) return null;
  const lastChar = text[text.length - 1];
  // 숫자로 끝나면 읽는 소리가 규칙적이다 — 영(0)·일(1)·삼(3)·육(6)·칠(7)·팔(8)은 받침이 있고, 이(2)·사(4)·오(5)·구(9)는 없다.
  if (/[0-9]/.test(lastChar)) return /[013678]/.test(lastChar);
  const last = text.charCodeAt(text.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return null;
  return (last - 0xac00) % 28 !== 0;
}

/** '을/를' — 받침이 있으면 '을', 없으면 '를'. 알 수 없으면 '(을)를'. */
export function withEulReul(word: string): string {
  const text = (word ?? '').trim();
  if (!text) return '(을)를';
  const final = hasFinalConsonant(text);
  if (final === null) return '(을)를';
  return final ? '을' : '를';
}

/** '은/는' — 받침이 있으면 '은', 없으면 '는'. 알 수 없으면 '(은)는'. */
export function withEunNeun(word: string): string {
  const text = (word ?? '').trim();
  if (!text) return '(은)는';
  const final = hasFinalConsonant(text);
  if (final === null) return '(은)는';
  return final ? '은' : '는';
}

/**
 * 어떤 예외에서든 사용자에게 보여 줄 문구를 꺼낸다.
 *
 * Supabase(PostgREST)·Auth 오류는 Error 인스턴스가 아니라 `{ message, details, hint, code }`
 * 모양의 평범한 객체라서, `err instanceof Error ? err.message : String(err)` 로는
 * "[object Object]" 가 화면에 찍힌다. 이름 저장처럼 서버가 이유를 알려 주는 곳에서 특히 그렇다.
 */
export function errorMessage(err: unknown, fallback = ''): string {
  if (typeof err === 'string') return err.trim() || fallback;
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object') {
    const raw = err as { message?: unknown; error_description?: unknown; details?: unknown };
    for (const value of [raw.message, raw.error_description, raw.details]) {
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
  }
  return fallback;
}
