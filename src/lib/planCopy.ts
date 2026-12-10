import { getLang } from './i18n';

/**
 * 일정 사본의 꼬리표와 '어디서 퍼왔는지' 줄 — 화면 언어를 따른다(v23.13).
 *
 * 저장값 규칙(‘표시만 영문’)과 달리, 사본은 **지금 새로 쓰는 사용자의 일정**이라
 * EN 화면에서 퍼오면 영문으로 써 둔다. 나중에 언어를 바꿔도 사본 내용은 그대로 남는다.
 */
export function copySuffix(kind: 'copy' | 'paste' = 'paste'): string {
  if (getLang() === 'en') return '(copy)';
  return kind === 'copy' ? '(복사)' : '(퍼옴)';
}

/** 사본의 '참고' 줄 문구. authorLabel 은 '공개 코스'·'공유'·'내' 또는 작성자 이름. */
export function copySourceNote(authorLabel: string): string {
  const label = (authorLabel ?? '').trim();
  if (getLang() !== 'en') return `${label}님의 공개 코스에서 퍼옴`;
  if (!label || label === '공개 코스') return 'Copied from a public course';
  if (label === '공유') return 'Copied from a shared plan';
  if (label === '내') return 'Copied from my own plan';
  return `Copied from ${label}'s public course`;
}

/** 사본의 '참고' 줄 라벨. */
export function copyNoteLabel(): string {
  return getLang() === 'en' ? 'Note' : '참고';
}

/** 내장(샘플) 코스처럼 영문 자산(titleEn)을 가진 원본을 EN 화면용 사본으로 바꾼다. */
export function copyReadySource<P extends { title: string }>(source: P, titleEn?: string): P {
  const en = (titleEn ?? '').trim();
  if (getLang() !== 'en' || !en) return source;
  return { ...source, title: en };
}

/** 장소명·메모도 영문 자산이 있으면 영문으로 — 없으면 작성 문구 그대로 둔다. */
export function copyReadyItems<I extends { title: string; memo: string; titleEn?: string; memoEn?: string }>(
  items: I[],
): I[] {
  if (getLang() !== 'en') return items;
  return items.map((item) => ({
    ...item,
    title: (item.titleEn ?? '').trim() || item.title,
    memo: (item.memoEn ?? '').trim() || item.memo,
  }));
}
