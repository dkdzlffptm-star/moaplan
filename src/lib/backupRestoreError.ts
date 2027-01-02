/**
 * v23.206 ③ (3인 공통 최저 축 ④ 데이터 안전·복구) — 백업 JSON 복원이 **왜** 멈췄는지 원인별로 나눈다.
 *
 * 예전에는 JSON.parse 실패·모양 불일치·손상·빈 파일이 모두 `me.restoreInvalid` 한 문장 토스트로 뭉갰다.
 * 사용자는 "내 파일이 깨진 건지, 다른 파일을 고른 건지, 앱이 오래된 건지"를 알 수 없었다.
 * 이 함수는 던져진 오류(또는 파싱된 JSON)를 원인 코드 하나로 분류해, 화면이 원인별 안내와
 * 안전 복귀 문장("아무것도 바뀌지 않았어요")을 그대로 보여 줄 수 있게 한다.
 *
 *   parse          — JSON 문법이 깨져 읽을 수 없음(파일 잘림 · 다른 파일)
 *   foreign        — JSON 이지만 moaplan 백업이 아님(app 값이 다른 앱)
 *   newer-version  — moaplan 백업이지만 앱보다 새 버전에서 만든 형식
 *   invalid        — 모아플랜 백업에 필요한 뼈대(일정·장소)가 없음
 *   bad-data       — data 안의 일정·장소·참여자·지출 형식이 손상됨
 *   bad-state      — 기기 설정 문자열(moaplan.demo.state.*)이 손상됨
 *   empty          — 복원할 내용이 하나도 없음
 *   io             — 파일을 여는 동안 알 수 없는 문제(읽기 실패 등)
 */
import { APP_VERSION } from './version';

export type RestoreFailureCode =
  | 'parse'
  | 'foreign'
  | 'newer-version'
  | 'invalid'
  | 'bad-data'
  | 'bad-state'
  | 'empty'
  | 'io';

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** '0.8.9' · '0.8.206' · '1.2' 같은 점 표기 버전을 숫자 배열로 비교한다. */
export function compareAppVersion(a: string, b: string): number {
  const pa = a.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const pb = b.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da !== db) return da > db ? 1 : -1;
  }
  return 0;
}

/**
 * 복원 실패 원인 분류. `parsed` 는 JSON.parse 에 성공한 값(파싱 실패면 undefined).
 * validateBackupFile 이 돌려주는 error 코드('invalid'|'empty'|'bad-state'|'bad-data')를 그대로 받는다.
 */
export function classifyRestoreFailure(error: unknown, parsed?: unknown): RestoreFailureCode {
  const name = (error as { name?: string } | null)?.name;
  if (error instanceof SyntaxError || name === 'SyntaxError') return 'parse';
  const code = error instanceof Error ? error.message : typeof error === 'string' ? error : '';

  if (isRecord(parsed)) {
    const app = parsed.app;
    if (typeof app === 'string' && app.trim() !== '' && app !== 'moaplan') return 'foreign';
    const version = parsed.version;
    if (app === 'moaplan' && typeof version === 'string' && compareAppVersion(version, APP_VERSION) > 0) {
      return 'newer-version';
    }
  }

  if (code === 'empty') {
    /* `{"hello":"world"}` 처치럼 모아플란 표시(app · items · data)가 하나도 없는 JSON 은 '빈 백업'이 아니라
       '백업 파일 모양이 맞지 않음'으로 안내한다. */
    if (isRecord(parsed)) {
      const hasMoaplanMark = parsed.app === 'moaplan' || 'items' in parsed || 'data' in parsed;
      if (!hasMoaplanMark) return 'invalid';
    }
    return 'empty';
  }
  if (code === 'bad-state') return 'bad-state';
  if (code === 'bad-data') return 'bad-data';
  if (code === 'invalid') return 'invalid';
  return 'io';
}
