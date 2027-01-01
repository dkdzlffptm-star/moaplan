/**
 * 공동보관함 '여러 곳 한 번에 담기' — 붙여넣은 글에서 장소 이름·링크를 줄 단위로 뽑는다(v23.187 ①).
 *
 * 콜드스타트(보관함이 비어 있는 첫 화면)에서 한 곳씩 검색해 담는 대신, 카톡으로 받은 목록이나
 * 메모를 통째로 붙여넣어 여러 곳을 한 번에 담을 수 있게 한다. 순수 함수라 단위 검사로 고정한다.
 *
 * 규칙
 *  - 줄바꿈으로 나눈다. 빈 줄은 버린다.
 *  - 앞머리의 목록 기호("- ", "• ", "1. ", "1) ", "* ", "☐ ")는 떼어 낸다.
 *  - 따옴표로 감싼 이름은 따옴표를 뗀다.
 *  - 같은 이름(대소문자·연속 공백 무시)은 한 번만 남긴다.
 *  - 이미 보관함에 있는 이름(existing)은 state='existing' 으로 표시해 담기 대상에서 뺀다.
 *  - http(s) 링크는 state='link' 로 남겨 호출부가 db.parseMapLink 로 읽게 한다.
 *  - 한 번에 최대 max(기본 20)곳 — 넘치면 overflow 로 센다.
 */
export interface StashBatchItem {
  /** 화면에 보여 줄 이름(링크면 URL, 이름이면 정리된 이름) */
  name: string;
  /** 'new' | 'existing' | 'link' */
  state: 'new' | 'existing' | 'link';
  /** 원문 링크(링크 줄일 때) */
  url?: string;
}

export interface StashBatchResult {
  items: StashBatchItem[];
  /** 담을 수 있는 새 항목 수(이름 + 링크) */
  addable: number;
  existing: number;
  links: number;
  /** 한도(max)를 넘어 버린 줄 수 */
  overflow: number;
  /** 빈 줄·중복을 빼고 읽은 줄 수 */
  total: number;
}

const BULLET = /^\s*(?:[-*•·☐✓]|\d+\s*[.)]|\[\s?\])\s*/;
const URL_RE = /^https?:\/\/\S+/i;

function cleanLine(raw: string): string {
  let line = raw.replace(/\u00a0/g, ' ').trim();
  line = line.replace(BULLET, '').trim();
  if ((line.startsWith('"') && line.endsWith('"')) || (line.startsWith('“') && line.endsWith('”')) || (line.startsWith("'") && line.endsWith("'"))) {
    line = line.slice(1, -1).trim();
  }
  return line.replace(/\s+/g, ' ');
}

function normKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parseStashBatch(input: string, opts: { existing?: string[]; max?: number } = {}): StashBatchResult {
  const max = Math.max(1, opts.max ?? 20);
  const have = new Set((opts.existing ?? []).map((n) => normKey(n)));
  const seen = new Set<string>();
  const items: StashBatchItem[] = [];
  let overflow = 0;
  const lines = String(input ?? '').split(/\r?\n/);
  for (const raw of lines) {
    const line = cleanLine(raw);
    if (!line) continue;
    if (URL_RE.test(line)) {
      const url = line.split(/\s+/)[0];
      if (seen.has(url)) continue;
      seen.add(url);
      if (items.length >= max) {
        overflow += 1;
        continue;
      }
      items.push({ name: url.length > 60 ? `${url.slice(0, 57)}…` : url, state: 'link', url });
      continue;
    }
    const key = normKey(line);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (items.length >= max) {
      overflow += 1;
      continue;
    }
    items.push({ name: line, state: have.has(key) ? 'existing' : 'new' });
  }
  const newNames = items.filter((i) => i.state === 'new').length;
  const links = items.filter((i) => i.state === 'link').length;
  return {
    items,
    addable: newNames + links,
    existing: items.filter((i) => i.state === 'existing').length,
    links,
    overflow,
    total: items.length,
  };
}
