import { uid } from './format';
import type { PlanPoll, PollBallot } from '../types';

export interface Voter {
  id?: string;
  name: string;
}

function normalizeBallot(raw: Partial<PollBallot>): PollBallot {
  return {
    voter: String(raw.voter ?? '지인'),
    voter_id: raw.voter_id,
    option_ids: Array.isArray(raw.option_ids) ? raw.option_ids.map(String) : [],
    voted_at: raw.voted_at ?? new Date().toISOString(),
  };
}

export function normalizePoll(raw: Partial<PlanPoll>, index = 0): PlanPoll {
  // 부분 손상 백업·구버전 데이터의 null 원소는 빈 투표로 살린다(v23.14).
  const row = (raw && typeof raw === 'object' ? raw : {}) as Partial<PlanPoll>;
  const options = Array.isArray(row.options) ? row.options.filter((option) => option && typeof option === 'object') : [];
  return {
    id: row.id ?? `poll_${index}_${uid('p')}`,
    question: row.question ?? '어디로 갈까요?',
    options: options.map((option, optIdx) => ({
      id: option.id ?? `po_${index}_${optIdx}`,
      name: option.name ?? '선택지',
      category: option.category ?? 'etc',
      votes: Number.isFinite(Number(option.votes)) ? Math.max(0, Number(option.votes)) : 0,
      cost: Number(option.cost ?? 0),
    })),
    multi: Boolean(row.multi),
    closed: Boolean(row.closed),
    ballots: (Array.isArray(row.ballots) ? row.ballots : []).filter((ballot) => ballot && typeof ballot === 'object').map(normalizeBallot),
    created_at: row.created_at ?? new Date().toISOString(),
  };
}

/** 예전 단일 poll 객체와 새 polls 배열을 모두 받아 배열로 만든다. */
export function normalizePolls(source: { polls?: unknown; poll?: unknown }): PlanPoll[] {
  const list = Array.isArray(source.polls)
    ? (source.polls as Partial<PlanPoll>[])
    : source.poll && typeof source.poll === 'object'
      ? [source.poll as Partial<PlanPoll>]
      : [];
  return list.map((row, idx) => normalizePoll(row, idx));
}

export function ownerKey(ballot: PollBallot): string {
  return ballot.voter_id || `name:${ballot.voter}`;
}

export function voterKey(me: Voter): string {
  return me.id || `name:${me.name}`;
}

/** 이 사람이 이미 낸 표 (1인 1표) */
export function myBallot(poll: PlanPoll, me: Voter): PollBallot | undefined {
  const key = voterKey(me);
  const exact = poll.ballots.find((b) => ownerKey(b) === key);
  if (exact) return exact;
  // 계정이 있으면 이름이 같아도 남의 표를 내 표로 가져오지 않는다.
  // 예전에는 같은 이름의 다른 계정이 재투표하면 앞사람 표를 덮어써 표가 사라졌다(v23.0).
  if (me.id) return undefined;
  // 로그인 없이 이름만 있는 옛 표와의 호환.
  return poll.ballots.find((b) => !b.voter_id && b.voter === me.name);
}

export function hasVoted(poll: PlanPoll, me: Voter): boolean {
  return Boolean(myBallot(poll, me));
}

/**
 * 한 사람의 표를 반영한다.
 * - 이미 낸 표가 있으면 그 표를 빼고 새 선택으로 교체한다 (이중 집계 없음).
 * - 단일 선택이면 1개, 복수 선택이면 고른 만큼만 인정한다.
 */
export function castBallot(poll: PlanPoll, me: Voter, optionIds: string[]): PlanPoll {
  if (poll.closed) return poll;
  const valid = new Set(poll.options.map((o) => o.id));
  const picks = [...new Set(optionIds.filter((id) => valid.has(id)))];
  const chosen = poll.multi ? picks : picks.slice(0, 1);
  if (chosen.length === 0) return poll;

  const prev = myBallot(poll, me);
  const counts = new Map(poll.options.map((o) => [o.id, Math.max(0, Number(o.votes) || 0)]));
  if (prev) {
    prev.option_ids.forEach((id) => {
      if (counts.has(id)) counts.set(id, Math.max(0, (counts.get(id) as number) - 1));
    });
  }
  chosen.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));

  const ballots: PollBallot[] = poll.ballots
    .filter((ballot) => ballot !== prev)
    .concat({
      voter: me.name,
      voter_id: me.id,
      option_ids: chosen,
      voted_at: new Date().toISOString(),
    });

  return {
    ...poll,
    options: poll.options.map((option) => ({ ...option, votes: counts.get(option.id) ?? 0 })),
    ballots,
  };
}

/** 참여자별 투표 완료/미투표 상태 */
export function voterSummary(poll: PlanPoll, participants: string[]): {
  voters: string[];
  nonVoters: string[];
} {
  const voted = new Set(poll.ballots.map((b) => b.voter));
  const unique = [...new Set(participants.filter(Boolean))];
  return {
    voters: unique.filter((name) => voted.has(name)),
    nonVoters: unique.filter((name) => !voted.has(name)),
  };
}

export function pollWinner(poll: PlanPoll) {
  return pollWinners(poll)[0];
}

/** 최다 득표 후보 전부 (동점 확인용) */
export function pollWinners(poll: PlanPoll) {
  const top = Math.max(0, ...poll.options.map((option) => Number(option.votes) || 0));
  if (top <= 0) return [];
  return poll.options.filter((option) => (Number(option.votes) || 0) === top);
}

export function pollTotal(poll: PlanPoll): number {
  return poll.options.reduce((sum, option) => sum + (option.votes || 0), 0);
}

/** 이전 버전에서 명단 없이 쌓인 표 (마이그레이션 안내용) */
export function unattributedVotes(poll: PlanPoll): number {
  const attributed = poll.ballots.reduce((sum, ballot) => sum + ballot.option_ids.length, 0);
  return Math.max(0, pollTotal(poll) - attributed);
}

/**
 * 일정을 복제·퍼올 때 투표는 '새 투표'로 시작한다.
 * 표 기록(ballots)과 득표수(votes)를 함께 비워야 화면의 득표 합계와 실제 표가 어긋나지 않는다(v23.12).
 */
export function freshPollsForCopy(polls: PlanPoll[] | undefined): PlanPoll[] {
  return (polls ?? []).map((poll) => ({
    ...poll,
    id: uid('poll'),
    ballots: [],
    options: poll.options.map((option) => ({ ...option, votes: 0 })),
  }));
}
