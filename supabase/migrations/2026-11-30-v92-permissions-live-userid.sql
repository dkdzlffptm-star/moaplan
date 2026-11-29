-- =====================================================================
-- 모아플랜 v9.2 · 제미나이 6차 듀얼 계정 QA P0/P1 보완 (2026-11-30)
-- 실행 방법: Supabase Dashboard > SQL Editor 에 붙여넣고 RUN (idempotent)
--
-- 고치는 것
--  1) 약속 라이브를 user_id 키로 저장 → 동명이인·이름 변경에도 상태가 섞이지 않는다.
--  2) 참여자(B)가 주최자(A) 일정의 제목·날짜·공개설정을 바꾸거나, A를 멤버에서 빼지 못하게 막는다.
--     (plans 메타 컬럼은 owner 만 수정 · plan_members 삭제는 본인 또는 owner 만)
--  3) 참여자가 스스로 빠질 수 있는 leave_plan RPC.
--  4) 방장 전용 초대 링크 재발급(rotate_share_slug) · 참여자 내보내기(remove_plan_member).
--  5) 초대 미리보기(get_plan_by_invite)는 공개 항목만 반환 → 숙소 비번(pinned_info)·항공 예약번호·
--     투표·포토북·초대 명단이 비로그인/수락 전 요청에 내려가지 않는다.
--  6) 행 단위 SELECT 도 주최자·참여자로 제한하고, 공개 코스는 화이트리스트 RPC 로만 노출한다.
--  7) 닉네임 1줄 참여를 위한 set_my_display_name, accept_plan_invite 의 이름 인자.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. 공통 헬퍼
-- ---------------------------------------------------------------------
create or replace function public.is_plan_owner(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.plans p
     where p.id = p_plan_id and p.owner_id = auth.uid()
  );
$$;

revoke all on function public.is_plan_owner(uuid) from public;
grant execute on function public.is_plan_owner(uuid) to authenticated, anon;

-- 공개 미리보기·공개 코스에 내려도 되는 컬럼만 골라 JSON 으로 만든다.
-- (pinned_info·flights·polls·photos·live_status·share_guests·checklist·owner_id·budget_krw 제외)
create or replace function public.public_plan_json(p_plan public.plans)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', p_plan.id,
    'title', p_plan.title,
    'kind', p_plan.kind,
    'start_date', p_plan.start_date,
    'end_date', p_plan.end_date,
    'destination', p_plan.destination,
    'memo', p_plan.memo,
    'emoji', p_plan.emoji,
    'share_slug', p_plan.share_slug,
    'is_public', p_plan.is_public,
    'travel_mode', p_plan.travel_mode,
    'currency', p_plan.currency,
    'exchange_rate', p_plan.exchange_rate,
    'is_public_template', p_plan.is_public_template,
    'clones_count', p_plan.clones_count,
    'created_at', p_plan.created_at,
    'updated_at', p_plan.updated_at,
    'is_preview', true
  );
$$;

-- ---------------------------------------------------------------------
-- 1. 초대 미리보기 — 공개 항목만(비로그인 허용)
-- ---------------------------------------------------------------------
create or replace function public.get_plan_by_invite(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
begin
  select * into v_plan
    from public.plans
   where share_slug = p_slug
     and is_public
   limit 1;
  if v_plan.id is null then
    return null;
  end if;
  return public.public_plan_json(v_plan);
end;
$$;

revoke all on function public.get_plan_by_invite(text) from public;
grant execute on function public.get_plan_by_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. 내 표시 이름(일행에게 보일 이름) 변경 — 닉네임 1줄 참여용
-- ---------------------------------------------------------------------
create or replace function public.set_my_display_name(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := nullif(trim(coalesce(p_name, '')), '');
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if v_name is null then
    raise exception 'name required';
  end if;
  if length(v_name) > 20 then
    v_name := left(v_name, 20);
  end if;

  insert into public.users (id, name) values (v_uid, v_name)
  on conflict (id) do update set name = excluded.name;

  -- 이미 참여 중인 일정의 참여자 이름도 같이 바꿔 정산·목록이 어긋나지 않게 한다.
  update public.plan_members
     set name = v_name
   where user_id = v_uid;

  -- 약속 라이브에 남은 이 사람 항목의 이름도 갱신한다.
  update public.plans
     set live_status = jsonb_set(
           live_status,
           array[v_uid::text],
           coalesce(live_status -> (v_uid::text), '{}'::jsonb) || jsonb_build_object('name', v_name)
         )
   where owner_id = v_uid
      or exists (select 1 from public.plan_members m where m.plan_id = plans.id and m.user_id = v_uid);

  return jsonb_build_object('id', v_uid, 'name', v_name);
end;
$$;

revoke all on function public.set_my_display_name(text) from public;
grant execute on function public.set_my_display_name(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. 일정 수락(참여하기) — 닉네임(이름)을 함께 받을 수 있다.
-- ---------------------------------------------------------------------
drop function if exists public.accept_plan_invite(text);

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
    -- 익명(게스트) 계정이 아직 이름을 못 받은 경우 서로 구분되도록 짧은 꼬리를 붙인다.
    v_name := '참여자-' || substr(v_uid::text, 1, 4);
  end if;

  -- 주최자가 자기 링크를 열어도 참여자 행이 늘어나지 않는다.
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
-- 4. 약속 라이브 상태 변경 — user_id 키로 저장(레거시 이름 키는 읽을 때만 폴백)
--    p_user_id 를 비우면 내 상태, 주최자만 다른 참여자 상태를 대신 바꿀 수 있다.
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
  v_live jsonb;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if v_target is distinct from v_uid and not public.is_plan_owner(p_plan_id) then
    raise exception 'only the host can change someone else''s status';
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

  update public.plans
     set live_status = coalesce(live_status, '{}'::jsonb)
                       || jsonb_build_object(
                            v_target::text,
                            jsonb_build_object('name', v_name, 'status', p_status, 'updated_at', now())
                          )
   where id = p_plan_id
   returning live_status into v_live;

  return v_live;
end;
$$;

revoke all on function public.set_participant_status(uuid, text, uuid) from public;
grant execute on function public.set_participant_status(uuid, text, uuid) to authenticated;

-- 예전 클라이언트 호환: (plan, 이름, 상태) 로 불러도 user_id 키에 저장한다.
create or replace function public.set_live_status(p_plan_id uuid, p_name text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target uuid;
begin
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'name required';
  end if;

  select user_id into v_target
    from public.plan_members
   where plan_id = p_plan_id and name = trim(p_name) and user_id is not null
   limit 1;

  return public.set_participant_status(p_plan_id, p_status, coalesce(v_target, auth.uid()));
end;
$$;

revoke all on function public.set_live_status(uuid, text, text) from public;
grant execute on function public.set_live_status(uuid, text, text) to authenticated, anon;

-- ---------------------------------------------------------------------
-- 5. 참여자 스스로 나가기
-- ---------------------------------------------------------------------
create or replace function public.leave_plan(p_plan_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_member public.plan_members;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then
    raise exception 'plan not found';
  end if;
  if v_plan.owner_id = v_uid then
    raise exception 'host cannot leave — delete the plan instead';
  end if;

  select * into v_member
    from public.plan_members
   where plan_id = p_plan_id and user_id = v_uid
   limit 1;

  if v_member.id is not null then
    -- 내가 결제한 지출과 참여자 목록에서 내 몫을 정리한다.
    delete from public.expenses where plan_id = p_plan_id and payer_id = v_member.id;
    update public.expenses
       set participant_ids = array_remove(participant_ids, v_member.id)
     where plan_id = p_plan_id and v_member.id = any (participant_ids);

    delete from public.plan_members where id = v_member.id;

    update public.plans p
       set live_status = coalesce(p.live_status, '{}'::jsonb) - v_member.user_id::text,
           share_guests = (
             select coalesce(jsonb_agg(g), '[]'::jsonb)
               from jsonb_array_elements(coalesce(p.share_guests, '[]'::jsonb)) g
              where (g ->> 'name') is distinct from v_member.name
           )
     where p.id = p_plan_id;
  end if;

  return jsonb_build_object('left', true, 'plan_id', p_plan_id);
end;
$$;

revoke all on function public.leave_plan(uuid) from public;
grant execute on function public.leave_plan(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. 방장 전용 : 초대 링크 재발급 · 참여자 내보내기
-- ---------------------------------------------------------------------
create or replace function public.rotate_share_slug(p_plan_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
  v_base text;
  v_slug text;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then
    raise exception 'plan not found';
  end if;
  if v_plan.owner_id <> auth.uid() then
    raise exception 'only the host can reset the invite link';
  end if;

  v_base := coalesce(nullif(regexp_replace(lower(v_plan.share_slug), '-[a-z0-9]{4,8}$', ''), ''), 'moaplan');
  v_slug := v_base || '-' || substr(md5(random()::text), 1, 6);

  update public.plans set share_slug = v_slug where id = p_plan_id;
  return v_slug;
end;
$$;

revoke all on function public.rotate_share_slug(uuid) from public;
grant execute on function public.rotate_share_slug(uuid) to authenticated;

create or replace function public.remove_plan_member(p_plan_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member public.plan_members;
  v_plan public.plans;
begin
  if auth.uid() is null then
    raise exception 'login required';
  end if;
  if not public.is_plan_owner(p_plan_id) then
    raise exception 'only the host can remove a member';
  end if;

  select * into v_member
    from public.plan_members
   where plan_id = p_plan_id and user_id = p_user_id
   limit 1;
  if v_member.id is null then
    raise exception 'member not found';
  end if;
  if v_member.role = 'owner' then
    raise exception 'cannot remove the host';
  end if;

  delete from public.expenses where plan_id = p_plan_id and payer_id = v_member.id;
  update public.expenses
     set participant_ids = array_remove(participant_ids, v_member.id)
   where plan_id = p_plan_id and v_member.id = any (participant_ids);

  delete from public.plan_members where id = v_member.id;

  update public.plans
     set live_status = coalesce(live_status, '{}'::jsonb) - p_user_id::text,
         share_guests = (
           select coalesce(jsonb_agg(g), '[]'::jsonb)
             from jsonb_array_elements(coalesce(share_guests, '[]'::jsonb)) g
            where (g ->> 'name') is distinct from v_member.name
         )
   where id = p_plan_id
   returning * into v_plan;

  return jsonb_build_object('removed', true, 'name', v_member.name);
end;
$$;

revoke all on function public.remove_plan_member(uuid, uuid) from public;
grant execute on function public.remove_plan_member(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 7. 공개 코스(퍼가기) — 행 전체 대신 공개 항목만 RPC 로 노출
-- ---------------------------------------------------------------------
create or replace function public.get_public_template(p_plan_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
begin
  select * into v_plan
    from public.plans
   where id = p_plan_id
     and is_public_template
   limit 1;
  if v_plan.id is null then
    return null;
  end if;
  return public.public_plan_json(v_plan);
end;
$$;

revoke all on function public.get_public_template(uuid) from public;
grant execute on function public.get_public_template(uuid) to anon, authenticated;

create or replace function public.list_public_templates()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_rows jsonb;
begin
  select coalesce(jsonb_agg(public.public_plan_json(p) order by p.clones_count desc, p.created_at desc), '[]'::jsonb)
    into v_rows
    from (
      select * from public.plans
       where is_public_template
       order by clones_count desc, created_at desc
       limit 30
    ) p;
  return v_rows;
end;
$$;

revoke all on function public.list_public_templates() from public;
grant execute on function public.list_public_templates() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. 일정 메타는 주최자만 수정 (참여자는 장소·지출·자기 상태만)
-- ---------------------------------------------------------------------
create or replace function public.guard_plan_meta_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- 서버(서비스 롤)·마이그레이션처럼 auth 컨텍스트가 없는 경우는 통과.
  if auth.uid() is null then
    return new;
  end if;
  if old.owner_id = auth.uid() then
    return new;
  end if;

  if new.owner_id is distinct from old.owner_id
     or new.title is distinct from old.title
     or new.kind is distinct from old.kind
     or new.start_date is distinct from old.start_date
     or new.end_date is distinct from old.end_date
     or new.destination is distinct from old.destination
     or new.memo is distinct from old.memo
     or new.emoji is distinct from old.emoji
     or new.share_slug is distinct from old.share_slug
     or new.is_public is distinct from old.is_public
     or new.is_public_template is distinct from old.is_public_template
     or new.clones_count is distinct from old.clones_count then
    raise exception 'only the host can change the plan details' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists plans_guard_meta on public.plans;
create trigger plans_guard_meta
  before update on public.plans
  for each row execute function public.guard_plan_meta_update();

-- ---------------------------------------------------------------------
-- 9. RLS 정책 조정
--    · plans SELECT : 주최자·참여자만 (공개 링크 미리보기는 RPC 화이트리스트)
--    · plan_members DELETE/UPDATE : 본인 행 또는 주최자만
-- ---------------------------------------------------------------------
drop policy if exists "plans_select_readable" on public.plans;
create policy "plans_select_readable" on public.plans
  for select using (owner_id = auth.uid() or public.has_plan_write_access(id));

drop policy if exists "plan_members_delete" on public.plan_members;
create policy "plan_members_delete" on public.plan_members
  for delete using (user_id = auth.uid() or public.is_plan_owner(plan_id));

drop policy if exists "plan_members_update" on public.plan_members;
create policy "plan_members_update" on public.plan_members
  for update using (user_id = auth.uid() or public.is_plan_owner(plan_id))
  with check (user_id = auth.uid() or public.is_plan_owner(plan_id));

notify pgrst, 'reload schema';
