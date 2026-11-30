import type { LivePerson } from './liveStatus';
import type { Member, NoticeCheck, PlanNotice } from '../types';

/**
 * 단체(패키지·단체 여행) 판단 기준.
 * 7명부터는 사람 목록·상태 칩이 한 화면을 넘기므로 요약·필터·명단 화면을 켠다.
 * 1~6명(1인 여행 포함)은 지금까지의 가벼운 화면을 그대로 쓴다.
 */
export const GROUP_MIN = 7;

export function isGroupSize(count: number): boolean {
  return count >= GROUP_MIN;
}

export interface GroupCounts {
  total: number;
  arrived: number;
  moving: number;
  ready: number;
  /** 아직 도착하지 않은 사람 (준비중 + 출발함) */
  missing: number;
}

export function countStatuses(people: { status: string }[]): GroupCounts {
  const counts: GroupCounts = { total: people.length, arrived: 0, moving: 0, ready: 0, missing: 0 };
  people.forEach((person) => {
    if (person.status === '도착완료') counts.arrived += 1;
    else if (person.status === '출발함') counts.moving += 1;
    else counts.ready += 1;
  });
  counts.missing = counts.total - counts.arrived;
  return counts;
}

export function roleLabel(role?: string): { ko: string; en: string } {
  if (role === 'owner') return { ko: '인솔자', en: 'Lead' };
  if (role === 'guide') return { ko: '가이드', en: 'Guide' };
  return { ko: '참가자', en: 'Member' };
}

/** 공지·인원 체크의 확인 현황 (참여자 행 기준) */
export interface NoticeProgress {
  done: number;
  total: number;
  doneNames: string[];
  missingNames: string[];
}

export function noticeProgress(
  notice: PlanNotice,
  checks: NoticeCheck[],
  people: { userId?: string | null; name: string }[],
): NoticeProgress {
  const checked = new Set(
    checks.filter((check) => check.notice_id === notice.id).map((check) => check.user_id),
  );
  const rows = people.filter((person) => person.userId);
  const doneNames: string[] = [];
  const missingNames: string[] = [];
  rows.forEach((person) => {
    if (checked.has(person.userId as string)) doneNames.push(person.name);
    else missingNames.push(person.name);
  });
  return {
    done: doneNames.length,
    total: rows.length,
    doneNames,
    missingNames,
  };
}

/** 정산 송금 완료 키 — 보내는 사람 참여자 id > 받는 사람 참여자 id */
export function transferKey(fromId: string, toId: string): string {
  return `${fromId}>${toId}`;
}

/** 명단을 카톡에 붙여넣을 수 있는 한 줄 텍스트로 만든다 (인솔자용) */
export function rosterText(title: string, people: { name: string; status: string; groupTag?: string }[]): string {
  const counts = countStatuses(people.map((p) => ({ status: p.status })));
  const lines = people.map(
    (person) => `· ${person.groupTag ? `[${person.groupTag}] ` : ''}${person.name} — ${person.status}`,
  );
  return [
    `[${title}] 참여자 ${counts.total}명 · 도착 ${counts.arrived} · 미도착 ${counts.missing}`,
    ...lines,
  ].join('\n');
}

/** LivePerson 목록을 명단·요약에서 쓰는 형태로 맞춘다 */
export function toRosterPeople(people: LivePerson[], members: Member[]) {
  const tagByUser = new Map(members.map((member) => [member.user_id ?? '', member.group_tag ?? '']));
  const roleByUser = new Map(members.map((member) => [member.user_id ?? '', member.role ?? 'member']));
  return people.map((person) => ({
    key: person.key,
    userId: person.userId ?? null,
    name: person.name,
    status: person.status,
    isMe: person.isMe,
    role: person.userId ? roleByUser.get(person.userId) ?? 'member' : 'member',
    groupTag: person.userId ? tagByUser.get(person.userId) ?? '' : '',
  }));
}
