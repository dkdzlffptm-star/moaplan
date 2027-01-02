/**
 * v23.204 ① — 하단 토스트 문구의 가운뎃점(`·`)이 다음 줄 **맨 앞**으로 넘어가는 조판 편차 해소.
 *
 * Gemini 고해상도 포착: `보관함에서 삭제했어요 · 오코노미야키 미즈노` 같은 토스트가 2줄로 접힐 때
 * 폭에 따라 줄바꿈이 `·` **앞**에서 일어나 둘째 줄이 `· 오코노미야키 미즈노`로 시작했다(ev3·ev5·ev12).
 * 해법: `" · "` 의 **앞 공백만** 줄바꿈 금지 공백(U+00A0)으로 바꾼다 —
 *   `"보관함에서 삭제했어요\u00A0· 오코노미야키 미즈노"`
 * 그러면 줄바꿈 자리는 `·` **뒤**의 일반 공백 하나만 남아, 2줄이 되면 1행이 `… ·` 로 끝난다.
 * 화면에 읽히는 글자(문장·기호)는 그대로고, `innerText` 정규화(`/\s+/g`→' ')에도 같은 문장이 된다.
 * `카카오·새 계정`·`백업·복원`처럼 공백 없는 `·` 는 건드리지 않는다. 상단 알약(한 줄 말줄임)에는 쓰지 않는다.
 */
export const NBSP = '\u00A0';

export function glueToastDots(message: string): string {
  return message.replace(/ · /g, `${NBSP}· `);
}

/** 이 문구에 '·' 앞 일반 공백(줄바꿈이 '·' 앞에서 일어날 수 있는 자리)이 남아 있는가 — 단위 검증용. */
export function canStartLineWithDot(glued: string): boolean {
  return /(^|[ \t])·/.test(glued);
}

/**
 * v23.204 ① — 상단 wrap 알약에서 `숙소 비번` 같은 복합어가 줄바꿈으로 갈라지던 것(ev5 라이브: `숙소` / `비번·예약번호…`) 해소.
 * `숙소 비번` 의 공백을 줄바꿈 금지 공백(U+00A0)으로 묶어 한 단어처럼 붙여 둔다.
 * 글자·문장은 그대로이고, 이 함수는 glueToastDots 뒤에 적용한다.
 */
export function glueToastWords(message: string): string {
  /* v23.204 ① — '숙소 비번·예약번호' 는 공백을 nbsp 로 묶고(숙소 비번), '비번·예약번호' 사이 '·' 줄바꿈은
     인라인 알림 띠 JSX 의 whitespace-nowrap 스팬이 막는다(글자·문장은 그대로). */
  return message.replace(/숙소 비번/g, `숙소${NBSP}비번`);
}
