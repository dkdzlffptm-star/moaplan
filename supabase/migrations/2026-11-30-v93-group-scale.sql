-- =====================================================================
-- 모아플랜 v9.3 · 1인 ~ 15인+ 규모 확장 (단체·패키지 여행) (2026-11-30)
-- 실행 방법: Supabase Dashboard > SQL Editor 에 붙여넣고 RUN (idempotent)
--
-- 고치는 것
--  1) 약속 라이브 상태를 plans JSONB → plan_members 컬럼으로 승격.
--     상태를 바꿔도 plans 행(사진·투표 포함) 전체가 브로드캐스트되지 않는다(15명+ 부하 해결).
--  2) 인솔자/가이드 역할(owner | guide | member) + 조/호차 태그(group_tag).
--  3) 단체 공지 + 인원 체크(출석/버스 탑승) 테이블·RPC — 참가자 1탭 확인, 인솔자 대리 체크.
--  4) 15명+ 동시 투표에서 표가 유실되지 않는 원자적 RPC(cast_poll_vote).
--  5) 15명+ 정산의 송금 완료를 기기 로컬 → 일정 공유 상태(split_settled)로.
--  6) 새 테이블 RLS + Realtime publication.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. plan_members : 역할 확장 + 약속 라이브 상태 컬럼 + 조/호차 태그
-- ---------------------------------------------------------------------
alter table public.plan_members drop constraint if exists plan_members_role_check;
alter table public.plan_members
  add constraint plan_members_role_check check (role in ('owner', 'guide', 'member'));

alter table public.plan_members
  add column if not exists live_status text not null default '준비중',
  add column if not exists live_updated_at timestamptz,
  add column if not exists group_tag text not null default '';

-- 기존 plans.live_status(JSONB, user_id 키) 값을 참여자 행으로 옮긴다.
update public.plan_members pm
   set live_status = coalesce(nullif(p.live_status -> (pm.user_id::text) ->> 'status', ''), pm.live_status),
       live_updated_at = nullif(p.live_status -> (pm.user_id::text) ->> 'updated_at', '')::timestamptz
  from public.plans p
 where p.id = pm.plan_id
   and pm.user_id is not null
   and p.live_status ? (pm.user_id::text)
   and coalesce(p.live_status -> (pm.user_id::text) ->> 'status', '') <> '';

-- ---------------------------------------------------------------------
-- 2. 단체 공지 + 인원 체크(출석·탑승)
-- ---------------------------------------------------------------------
create table if not exists public.plan_notices (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  kind text not null default 'notice' check (kind in ('notice', 'check')),
  text text not null,
  pinned boolean not null default true,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists plan_notices_plan_idx on public.plan_notices (plan_id, created_at desc);

create table if not exists public.plan_notice_checks (
  notice_id uuid not null references public.plan_notices(id) on delete cascade,
  plan_id uuid not null references public.plans(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  checked_by uuid references public.users(id) on delete set null,
  checked_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);

create index if not exists plan_notice_checks_plan_idx on public.plan_notice_checks (plan_id);

-- ---------------------------------------------------------------------
-- 3. 정산 송금 완료 — 일정 공유 상태 (15명+ 총무 관리)
-- ---------------------------------------------------------------------
alter table public.plans
  add column if not exists split_settled jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------
-- 4. 권한 헬퍼 : 인솔자(owner)·가이드(guide) 판별
-- ---------------------------------------------------------------------
create or replace function public.is_plan_staff(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_plan_owner(p_plan_id)
      or exists (
        select 1 from public.plan_members m
         where m.plan_id = p_plan_id
           and m.user_id = auth.uid()
           and m.role in ('owner', 'guide')
      );
$$;

revoke all on function public.is_plan_staff(uuid) from public;
grant execute on function public.is_plan_staff(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 5. 약속 라이브 상태 — 참여자 행 1개만 갱신(레거시 지인은 plans JSONB 유지)
-- ---------------------------------------------------------------------
create or replace function public.set_participant_status(p_plan_id uuid, p_status text, p_user_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid := coalesce(p_user_id, auth.uid());
  v_name text;
  v_updated integer := 0;
  v_live jsonb;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if v_target is distinct from v_uid and not public.is_plan_staff(p_plan_id) then
    raise exception 'only the host or a guide can change someone else''s status';
  end if;
  if p_status is null or length(trim(p_status)) = 0 then
    raise exception 'status required';
  end if;

  select nullif(trim(name), '') into v_name from public.users where id = v_target;
  if v_name is null then
    select nullif(trim(name), '') into v_name
      from public.plan_members
     where plan_id = p_plan_id and user_id = v_target
     limit 1;
  end if;
  v_name := coalesce(v_name, '참여자');

  -- 참여자 행이 있으면 그 행만 갱신한다 → 15명+에서도 작은 페이로드 1건만 브로드캐스트.
  update public.plan_members
     set live_status = p_status,
         live_updated_at = now()
   where plan_id = p_plan_id and user_id = v_target;
  get diagnostics v_updated = row_count;

  -- 계정 없이 이름만 등록된 지인(share_guests)은 예전처럼 plans JSONB 로.
  if v_updated = 0 then
    update public.plans
       set live_status = coalesce(live_status, '{}'::jsonb)
                           || jsonb_build_object(
                                v_target::text,
                                jsonb_build_object('name', v_name, 'status', p_status, 'updated_at', now())
                              )
     where id = p_plan_id
     returning live_status into v_live;
    return coalesce(v_live, '{}'::jsonb);
  end if;

  select coalesce(live_status, '{}'::jsonb) into v_live from public.plans where id = p_plan_id;
  return coalesce(v_live, '{}'::jsonb);
end;
$$;

revoke all on function public.set_participant_status(uuid, text, uuid) from public;
grant execute on function public.set_participant_status(uuid, text, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. 초대 수락 : 참여자 행의 약속 라이브 상태도 함께 기록
-- ---------------------------------------------------------------------
create or replace function public.accept_plan_invite(p_slug text, p_name text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_name text;
  v_status text;
  v_live text;
  v_guests jsonb;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  select * into v_plan
    from public.plans
   where share_slug = p_slug
     and is_public
   limit 1;
  if v_plan.id is null then
    raise exception 'invite not found';
  end if;

  if nullif(trim(coalesce(p_name, '')), '') is not null then
    perform public.set_my_display_name(p_name);
  end if;

  select nullif(trim(name), '') into v_name from public.users where id = v_uid;
  if v_name is null or v_name = '나' then
    v_name := '참여자-' || substr(v_uid::text, 1, 4);
  end if;

  if v_plan.owner_id <> v_uid then
    insert into public.plan_members (plan_id, user_id, name, role)
    values (v_plan.id, v_uid, v_name, 'member')
    on conflict do nothing;

    update public.plan_members
       set name = v_name
     where plan_id = v_plan.id and user_id = v_uid;
  end if;

  v_status := case
    when v_plan.start_date <= current_date and current_date <= v_plan.end_date then 'moving'
    else 'confirmed'
  end;
  v_live := case when v_status = 'moving' then '출발함' else '준비중' end;

  -- 이 사람 행의 약속 라이브 상태(15명+ 부하 절감)
  update public.plan_members
     set live_status = v_live,
         live_updated_at = now()
   where plan_id = v_plan.id and user_id = v_uid;

  v_guests := coalesce(v_plan.share_guests, '[]'::jsonb);
  if exists (select 1 from jsonb_array_elements(v_guests) g where g ->> 'name' = v_name) then
    v_guests := (
      select jsonb_agg(
               case when g ->> 'name' = v_name
                 then jsonb_set(jsonb_set(g, '{status}', to_jsonb(v_status)), '{confirmed_at}', to_jsonb(now()))
                 else g
               end)
        from jsonb_array_elements(v_guests) g
    );
  else
    v_guests := v_guests || jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'name', v_name,
      'role', '참여자',
      'status', v_status,
      'invited_at', now(),
      'confirmed_at', now()
    ));
  end if;

  update public.plans
     set share_guests = v_guests,
         live_status = coalesce(live_status, '{}'::jsonb)
                       || jsonb_build_object(
                            v_uid::text,
                            jsonb_build_object('name', v_name, 'status', v_live, 'updated_at', now())
                          )
   where id = v_plan.id
   returning * into v_plan;

  return to_jsonb(v_plan);
end;
$$;

revoke all on function public.accept_plan_invite(text, text) from public;
grant execute on function public.accept_plan_invite(text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. 역할(가이드) 지정 · 조/호차 태그
-- ---------------------------------------------------------------------
create or replace function public.set_member_role(p_plan_id uuid, p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if not public.is_plan_owner(p_plan_id) then
    raise exception 'only the host can assign roles';
  end if;
  if p_role not in ('guide', 'member') then
    raise exception 'role must be guide or member';
  end if;
  if exists (select 1 from public.plan_members where plan_id = p_plan_id and user_id = p_user_id and role = 'owner') then
    raise exception 'the host role cannot be changed';
  end if;

  update public.plan_members
     set role = p_role
   where plan_id = p_plan_id and user_id = p_user_id;
end;
$$;

revoke all on function public.set_member_role(uuid, uuid, text) from public;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;

create or replace function public.set_member_group(p_plan_id uuid, p_user_id uuid, p_tag text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tag text := left(trim(coalesce(p_tag, '')), 12);
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if not public.is_plan_staff(p_plan_id) then
    raise exception 'only the host or a guide can tag members';
  end if;

  update public.plan_members
     set group_tag = v_tag
   where plan_id = p_plan_id and user_id = p_user_id;
end;
$$;

revoke all on function public.set_member_group(uuid, uuid, text) from public;
grant execute on function public.set_member_group(uuid, uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 8. 단체 공지 · 인원 체크 RPC
-- ---------------------------------------------------------------------
create or replace function public.post_plan_notice(p_plan_id uuid, p_text text, p_kind text default 'notice')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.plan_notices;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if not public.is_plan_staff(p_plan_id) then
    raise exception 'only the host or a guide can post a notice';
  end if;
  if nullif(trim(coalesce(p_text, '')), '') is null then
    raise exception 'notice text required';
  end if;

  insert into public.plan_notices (plan_id, kind, text, created_by)
  values (p_plan_id, case when p_kind = 'check' then 'check' else 'notice' end, left(trim(p_text), 200), auth.uid())
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

revoke all on function public.post_plan_notice(uuid, text, text) from public;
grant execute on function public.post_plan_notice(uuid, text, text) to authenticated;

create or replace function public.delete_plan_notice(p_plan_id uuid, p_notice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if not public.is_plan_staff(p_plan_id) then
    raise exception 'only the host or a guide can remove a notice';
  end if;

  delete from public.plan_notices where id = p_notice_id and plan_id = p_plan_id;
end;
$$;

revoke all on function public.delete_plan_notice(uuid, uuid) from public;
grant execute on function public.delete_plan_notice(uuid, uuid) to authenticated;

create or replace function public.toggle_notice_check(
  p_notice_id uuid,
  p_user_id uuid default null,
  p_checked boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid := coalesce(p_user_id, auth.uid());
  v_notice public.plan_notices;
  v_plan_id uuid;
  v_total integer;
  v_done integer;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  select * into v_notice from public.plan_notices where id = p_notice_id;
  if v_notice.id is null then
    raise exception 'notice not found';
  end if;
  v_plan_id := v_notice.plan_id;

  if not public.has_plan_write_access(v_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if v_target is distinct from v_uid and not public.is_plan_staff(v_plan_id) then
    raise exception 'only the host or a guide can check someone else';
  end if;

  if coalesce(p_checked, true) then
    insert into public.plan_notice_checks (notice_id, plan_id, user_id, checked_by, checked_at)
    values (p_notice_id, v_plan_id, v_target, v_uid, now())
    on conflict (notice_id, user_id) do update
      set checked_at = now(), checked_by = excluded.checked_by;
  else
    delete from public.plan_notice_checks
     where notice_id = p_notice_id and user_id = v_target;
  end if;

  select count(*) into v_total from public.plan_members where plan_id = v_plan_id;
  select count(*) into v_done
    from public.plan_notice_checks c
    join public.plan_members m on m.plan_id = c.plan_id and m.user_id = c.user_id
   where c.notice_id = p_notice_id;

  return jsonb_build_object('notice_id', p_notice_id, 'done', v_done, 'total', v_total);
end;
$$;

revoke all on function public.toggle_notice_check(uuid, uuid, boolean) from public;
grant execute on function public.toggle_notice_check(uuid, uuid, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 9. 동시 투표 유실 방지 — 원자적 RPC (행 잠금 후 본인 ballot만 교체)
-- ---------------------------------------------------------------------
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

  -- 집계는 변수에서 먼저 끝낸다(UPDATE 문 안에서는 집계 함수를 쓸 수 없다).
  select jsonb_agg(
           case when poll ->> 'id' = p_poll_id then
             jsonb_set(
               poll,
               '{ballots}',
               coalesce(
                 (select jsonb_agg(b)
                    from jsonb_array_elements(coalesce(poll -> 'ballots', '[]'::jsonb)) b
                   where b ->> 'voter_id' is distinct from v_uid),
                 '[]'::jsonb
               ) || case when jsonb_array_length(coalesce(p_option_ids, '[]'::jsonb)) > 0
                   then jsonb_build_array(jsonb_build_object(
                          'voter_id', v_uid,
                          'voter', v_name,
                          'option_ids', coalesce(p_option_ids, '[]'::jsonb),
                          'voted_at', now()))
                   else '[]'::jsonb end
             )
           else poll end)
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

-- ---------------------------------------------------------------------
-- 10. 정산 송금 완료 — 일정 공유 상태
-- ---------------------------------------------------------------------
create or replace function public.set_transfer_settled(p_plan_id uuid, p_key text, p_done boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_from text;
  v_next jsonb;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if nullif(trim(coalesce(p_key, '')), '') is null then
    raise exception 'key required';
  end if;

  v_from := split_part(p_key, '>', 1);
  if not public.is_plan_staff(p_plan_id)
     and not exists (
       select 1 from public.plan_members m
        where m.plan_id = p_plan_id and m.user_id = v_uid and m.id::text = v_from
     ) then
    raise exception 'only the payer, host or a guide can mark this transfer';
  end if;

  if coalesce(p_done, true) then
    update public.plans
       set split_settled = coalesce(split_settled, '{}'::jsonb)
                           || jsonb_build_object(p_key, jsonb_build_object('done_at', now(), 'by', v_uid))
     where id = p_plan_id
     returning split_settled into v_next;
  else
    update public.plans
       set split_settled = coalesce(split_settled, '{}'::jsonb) - p_key
     where id = p_plan_id
     returning split_settled into v_next;
  end if;

  return coalesce(v_next, '{}'::jsonb);
end;
$$;

revoke all on function public.set_transfer_settled(uuid, text, boolean) from public;
grant execute on function public.set_transfer_settled(uuid, text, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 11. RLS — 공지·인원 체크
-- ---------------------------------------------------------------------
alter table public.plan_notices enable row level security;
alter table public.plan_notice_checks enable row level security;

drop policy if exists "plan_notices_select" on public.plan_notices;
create policy "plan_notices_select" on public.plan_notices
  for select using (public.has_plan_write_access(plan_id));

drop policy if exists "plan_notices_staff_write" on public.plan_notices;
create policy "plan_notices_staff_write" on public.plan_notices
  for all using (public.is_plan_staff(plan_id))
  with check (public.is_plan_staff(plan_id));

drop policy if exists "plan_notice_checks_select" on public.plan_notice_checks;
create policy "plan_notice_checks_select" on public.plan_notice_checks
  for select using (public.has_plan_write_access(plan_id));

drop policy if exists "plan_notice_checks_self_write" on public.plan_notice_checks;
create policy "plan_notice_checks_self_write" on public.plan_notice_checks
  for all using (user_id = auth.uid() or public.is_plan_staff(plan_id))
  with check (user_id = auth.uid() or public.is_plan_staff(plan_id));

-- ---------------------------------------------------------------------
-- 12. Realtime publication
-- ---------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.plan_notices;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.plan_notice_checks;
exception when duplicate_object then null;
end $$;

-- 참여자 행 UPDATE 가 실시간으로 전달되도록(행 전체가 작아 부담 없음)
alter table public.plan_members replica identity full;

notify pgrst, 'reload schema';
