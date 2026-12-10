-- v23.14 (0.8.14) — 투표 집계가 서버에서 갱신되지 않던 문제 수정
--
-- cast_poll_vote 는 표 기록(ballots)만 바꾸고 선택지 득표수(options[].votes)는 그대로 두었다.
-- 그래서 실서버에서 투표하면 화면이 '투표 완료'는 보여 주지만 "0표 (0%)"·"총 0표"로 남고
-- 1위(확정 대상)도 잡히지 않았다. (데모/로컬 백엔드는 castBallot 이 둘을 함께 맞춘다.)
--
-- 이제 한 번의 쓰기 안에서
--   ① 이 사람의 이전 표에 들어 있던 선택지의 득표를 1씩 되돌리고(0 아래로는 내리지 않는다)
--   ② 새로 고른 선택지(중복 제거·실제 선택지·단일 선택이면 1개)의 득표를 1씩 올린다.
-- 예전에 표 기록 없이 쌓인 득표(unattributed)는 건드리지 않는다 — 되돌릴 근거가 없다.
create or replace function public.cast_poll_vote(
  p_plan_id uuid,
  p_poll_id text,
  p_option_ids jsonb,
  p_voter_name text default null,
  p_voter_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := coalesce(nullif(trim(coalesce(p_voter_key, '')), ''), auth.uid()::text);
  v_name text := coalesce(nullif(trim(coalesce(p_voter_name, '')), ''), '참여자');
  v_polls jsonb;
  v_poll jsonb;
  v_next jsonb;
  v_poll_next jsonb;
  v_old_ids jsonb := '[]'::jsonb;
  v_new_ids jsonb := '[]'::jsonb;
  v_ballots jsonb := '[]'::jsonb;
  v_options jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if v_uid is null or v_uid = '' then
    raise exception 'voter required';
  end if;

  select polls into v_polls from public.plans where id = p_plan_id for update;
  if v_polls is null then
    raise exception 'no polls';
  end if;

  select poll into v_poll
    from jsonb_array_elements(v_polls) poll
   where poll ->> 'id' = p_poll_id
   limit 1;
  if v_poll is null then
    raise exception 'poll not found';
  end if;
  if coalesce((v_poll ->> 'closed')::boolean, false) then
    raise exception 'poll closed';
  end if;

  -- 이 사람이 이미 낸 표 (있으면 그 선택지 득표를 먼저 되돌린다)
  select b -> 'option_ids' into v_old_ids
    from jsonb_array_elements(coalesce(v_poll -> 'ballots', '[]'::jsonb)) b
   where b ->> 'voter_id' = v_uid
   limit 1;
  v_old_ids := coalesce(v_old_ids, '[]'::jsonb);

  -- 새 선택 — 실제 선택지에 있는 것만, 중복 제거, 단일 선택이면 1개
  select coalesce(jsonb_agg(distinct opt ->> 'id'), '[]'::jsonb) into v_new_ids
    from jsonb_array_elements(coalesce(v_poll -> 'options', '[]'::jsonb)) opt
   where coalesce(p_option_ids, '[]'::jsonb) ? (opt ->> 'id');
  if not coalesce((v_poll ->> 'multi')::boolean, false) and jsonb_array_length(v_new_ids) > 1 then
    v_new_ids := jsonb_build_array(v_new_ids ->> 0);
  end if;
  if jsonb_array_length(v_new_ids) = 0 then
    -- 고른 것이 없으면 아무것도 바꾸지 않는다(기존 표 유지).
    return v_polls;
  end if;

  -- 표 기록: 이 사람의 옛 표를 빼고 새 표를 넣는다.
  select coalesce(jsonb_agg(b), '[]'::jsonb) into v_ballots
    from jsonb_array_elements(coalesce(v_poll -> 'ballots', '[]'::jsonb)) b
   where b ->> 'voter_id' is distinct from v_uid;
  v_ballots := v_ballots || jsonb_build_array(jsonb_build_object(
    'voter_id', v_uid,
    'voter', v_name,
    'option_ids', v_new_ids,
    'voted_at', now()
  ));

  -- 득표수: 옛 선택 -1, 새 선택 +1 (0 아래로 내리지 않는다)
  select coalesce(jsonb_agg(
           jsonb_set(
             opt,
             '{votes}',
             to_jsonb(
               greatest(
                 0,
                 coalesce((opt ->> 'votes')::int, 0)
                 - case when (v_old_ids ? (opt ->> 'id')) then 1 else 0 end
                 + case when (v_new_ids ? (opt ->> 'id')) then 1 else 0 end
               )
             )
           )
         ), '[]'::jsonb)
    into v_options
    from jsonb_array_elements(coalesce(v_poll -> 'options', '[]'::jsonb)) opt;

  v_poll_next := jsonb_set(jsonb_set(v_poll, '{ballots}', v_ballots), '{options}', v_options);

  select jsonb_agg(case when poll ->> 'id' = p_poll_id then v_poll_next else poll end)
    into v_next
    from jsonb_array_elements(v_polls) poll;

  update public.plans
     set polls = coalesce(v_next, '[]'::jsonb)
   where id = p_plan_id
   returning polls into v_polls;

  return coalesce(v_polls, '[]'::jsonb);
end;
$$;

revoke all on function public.cast_poll_vote(uuid, text, jsonb, text, text) from public;
grant execute on function public.cast_poll_vote(uuid, text, jsonb, text, text) to authenticated;
