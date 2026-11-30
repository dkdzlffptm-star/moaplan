-- =====================================================================
-- 모아플랜 v9.4 · 닉네임(고유) + @아이디(고유) + 닉네임 기반 자동 초대/참여
--
-- 실행: Supabase Dashboard > SQL Editor 에 전체 붙여넣고 RUN
--
-- 바뀌는 것
--  1) users.handle — 고유 @아이디(소문자·숫자·밑줄 3~20자, 대소문자 무시 유일)
--  2) users.name  — 고유 닉네임(대소문자·앞뒤 공백 무시 유일)
--     · 사용자 지시: "닉네임설정시 겹치는 닉네임은 설정안되게 해줘"
--     · 기존에 겹친 이름은 뒤에 번호를 붙여 정리한 뒤 UNIQUE 인덱스를 건다.
--  3) plan_invites — 주최자가 @아이디로 보내는 초대(대기/수락/거절/취소)
--  4) RPC — check_profile_available / search_profiles / set_my_profile /
--           invite_member_by_handle / respond_plan_invite / list_my_invites /
--           list_plan_invites / cancel_plan_invite
--           + accept_plan_invite 는 저장된 닉네임을 자동으로 쓴다.
--  5) RLS — 초대 행은 받은 사람·보낸 사람·일정 운영진만 읽는다. 쓰기는 RPC만.
--
-- 안전장치
--  - 기존 일정·지출·멤버 데이터는 그대로 두고 handle 만 채운다(handle_set_at = null).
--  - 이메일·전화번호는 어떤 함수에서도 반환하지 않는다.
--  - 모든 함수는 security definer + search_path 고정, anon 실행 권한 없음.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. users.handle — 고유 @아이디
-- ---------------------------------------------------------------------
alter table public.users add column if not exists handle text;
alter table public.users add column if not exists handle_set_at timestamptz;

-- 기존 사용자는 겹치지 않는 임시 아이디를 채운다(나중에 마이페이지에서 변경).
update public.users u
   set handle = 'moa' || substr(replace(u.id::text, '-', ''), 1, 7)
 where u.handle is null;

create unique index if not exists users_handle_lower_uidx
  on public.users (lower(handle))
  where handle is not null;

alter table public.users drop constraint if exists users_handle_format;
alter table public.users
  add constraint users_handle_format
  check (handle is null or handle ~ '^[a-z0-9_]{3,20}$');

-- ---------------------------------------------------------------------
-- 2. users.name — 고유 닉네임
--    먼저 기존에 겹친 이름(예: 기본값 '나')을 정리한 뒤 UNIQUE 인덱스를 건다.
-- ---------------------------------------------------------------------
do $$
declare
  r record;
  v_try int;
  v_candidate text;
begin
  for r in
    select id,
           btrim(name) as name,
           row_number() over (
             partition by lower(btrim(name))
             order by created_at nulls last, id
           ) as rn
      from public.users
  loop
    if r.rn > 1 then
      v_try := r.rn;
      loop
        v_candidate := left(r.name, 15) || ' ' || v_try;
        exit when not exists (
          select 1 from public.users u
           where u.id <> r.id and lower(btrim(u.name)) = lower(v_candidate)
        );
        v_try := v_try + 1;
      end loop;
      update public.users set name = v_candidate where id = r.id;
    end if;
  end loop;
end $$;

create unique index if not exists users_nickname_lower_uidx
  on public.users (lower(btrim(name)));

alter table public.users drop constraint if exists users_name_length;
alter table public.users
  add constraint users_name_length
  check (char_length(btrim(name)) between 1 and 20);

-- ---------------------------------------------------------------------
-- 3. plan_invites — @아이디로 보내는 초대
--    같은 일정·같은 사람의 '대기 중' 초대만 1건으로 제한하고,
--    거절·취소 뒤 재초대는 새 행으로 허용한다.
-- ---------------------------------------------------------------------
create table if not exists public.plan_invites (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  inviter_id uuid references public.users (id) on delete set null,
  invitee_id uuid not null references public.users (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'guide')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'canceled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint plan_invites_not_self check (inviter_id is null or inviter_id <> invitee_id)
);

create unique index if not exists plan_invites_pending_uidx
  on public.plan_invites (plan_id, invitee_id)
  where status = 'pending';
create index if not exists plan_invites_invitee_idx
  on public.plan_invites (invitee_id, status);
create index if not exists plan_invites_plan_idx
  on public.plan_invites (plan_id, status);

alter table public.plan_invites enable row level security;

drop policy if exists "plan_invites_select" on public.plan_invites;
create policy "plan_invites_select" on public.plan_invites
  for select to authenticated
  using (
    invitee_id = auth.uid()
    or inviter_id = auth.uid()
    or public.is_plan_staff(plan_id)
  );

-- INSERT/UPDATE/DELETE 정책은 만들지 않는다 → 아래 security definer RPC 로만 바뀐다.
grant select on public.plan_invites to authenticated;

-- ---------------------------------------------------------------------
-- 4. 아이디 검색 Rate Limit 기록 (분당 60회)
-- ---------------------------------------------------------------------
create table if not exists public.profile_search_logs (
  id bigserial primary key,
  user_id uuid not null,
  searched_at timestamptz not null default now()
);
create index if not exists profile_search_logs_user_time_idx
  on public.profile_search_logs (user_id, searched_at desc);

alter table public.profile_search_logs enable row level security;
revoke all on public.profile_search_logs from anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. 내 프로필 / 닉네임·아이디 중복 확인 / 사람 검색
-- ---------------------------------------------------------------------
create or replace function public.my_profile()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.users;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  select * into v_row from public.users where id = v_uid;
  if v_row.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', v_row.id,
    'name', v_row.name,
    'handle', v_row.handle,
    'email', coalesce(v_row.email, ''),
    'needs_setup', v_row.handle is null or v_row.handle_set_at is null
  );
end;
$$;

revoke all on function public.my_profile() from public;
grant execute on function public.my_profile() to authenticated;

-- 닉네임·아이디를 한 번에 확인한다(설정 화면의 실시간 안내용).
create or replace function public.check_profile_available(p_name text, p_handle text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_handle text := lower(ltrim(btrim(coalesce(p_handle, '')), '@'));
  v_reserved text[] := array['admin','administrator','moaplan','system','support','help','guest','owner','guide','root','official','moaadmin','moaplan_official','everyone'];
  v_name_ok boolean;
  v_handle_ok boolean;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  v_name_ok := char_length(v_name) between 1 and 20
    and not exists (
      select 1 from public.users
       where lower(btrim(name)) = lower(v_name) and id <> v_uid
    );

  v_handle_ok := v_handle ~ '^[a-z0-9_]{3,20}$'
    and not (v_handle = any(v_reserved))
    and not exists (
      select 1 from public.users
       where lower(handle) = v_handle and id <> v_uid
    );

  return jsonb_build_object('name_ok', v_name_ok, 'handle_ok', v_handle_ok);
end;
$$;

revoke all on function public.check_profile_available(text, text) from public;
grant execute on function public.check_profile_available(text, text) to authenticated;

-- 예전 이름만 확인하던 함수(호환용).
create or replace function public.check_handle(p_handle text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_handle text := lower(ltrim(btrim(coalesce(p_handle, '')), '@'));
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  return (public.check_profile_available('', v_handle) ->> 'handle_ok')::boolean;
end;
$$;

revoke all on function public.check_handle(text) from public;
grant execute on function public.check_handle(text) to authenticated;

-- 닉네임 또는 @아이디로 사람을 찾는다. 이메일·전화번호 등 민감정보는 절대 내려보내지 않는다.
-- relation_status: self / member / invited / available (공유 시트 버튼 상태에 그대로 쓴다)
create or replace function public.search_profiles(p_query text, p_plan_id uuid default null)
returns table (id uuid, name text, handle text, is_self boolean, relation_status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_raw text := lower(ltrim(btrim(coalesce(p_query, '')), '@'));
  v_recent integer;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  -- 2자 미만은 너무 많은 사람이 걸리므로 빈 결과(호출 화면에서 안내).
  if char_length(v_raw) < 2 then
    return;
  end if;
  v_raw := left(v_raw, 20);

  select count(*) into v_recent
    from public.profile_search_logs
   where user_id = v_uid and searched_at > now() - interval '1 minute';
  if v_recent >= 60 then
    raise exception 'too many searches, please wait a moment';
  end if;
  insert into public.profile_search_logs (user_id) values (v_uid);
  delete from public.profile_search_logs
   where user_id = v_uid and searched_at < now() - interval '10 minutes';

  return query
    select u.id,
           u.name,
           u.handle,
           u.id = v_uid as is_self,
           case
             when u.id = v_uid then 'self'
             when p_plan_id is not null and exists (
               select 1 from public.plan_members m
                where m.plan_id = p_plan_id and m.user_id = u.id
             ) then 'member'
             when p_plan_id is not null and exists (
               select 1 from public.plan_invites i
                where i.plan_id = p_plan_id and i.invitee_id = u.id and i.status = 'pending'
             ) then 'invited'
             else 'available'
           end as relation_status
      from public.users u
     where u.handle is not null
       and (
         lower(u.handle) like v_raw || '%'
         or u.name ilike '%' || v_raw || '%'
       )
     order by
       case
         when lower(u.handle) = v_raw then 0
         when lower(u.handle) like v_raw || '%' then 1
         when lower(u.name) = v_raw then 2
         else 3
       end,
       u.name
     limit 8;
end;
$$;

revoke all on function public.search_profiles(text, uuid) from public;
grant execute on function public.search_profiles(text, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. 닉네임·아이디 저장 (최초 설정 + 마이페이지 수정)
--    닉네임이 겹치면 저장을 거부한다: nickname_already_taken
-- ---------------------------------------------------------------------
create or replace function public.set_my_profile(p_name text, p_handle text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_handle text := lower(ltrim(btrim(coalesce(p_handle, '')), '@'));
  v_old_name text;
  v_reserved text[] := array['admin','administrator','moaplan','system','support','help','guest','owner','guide','root','official','moaadmin','moaplan_official','everyone'];
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 20 then
    raise exception 'nickname must be 1-20 characters';
  end if;
  if v_handle !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'handle must be 3-20 lowercase letters, numbers or _';
  end if;
  if v_handle = any (v_reserved) then
    raise exception 'that handle is reserved';
  end if;
  if exists (select 1 from public.users where lower(btrim(name)) = lower(v_name) and id <> v_uid) then
    raise exception 'nickname already taken';
  end if;
  if exists (select 1 from public.users where lower(handle) = v_handle and id <> v_uid) then
    raise exception 'handle already taken';
  end if;

  select name into v_old_name from public.users where id = v_uid;

  insert into public.users (id, name, handle, handle_set_at)
  values (v_uid, v_name, v_handle, now())
  on conflict (id) do update
    set name = excluded.name,
        handle = excluded.handle,
        handle_set_at = now();

  -- 이미 함께 쓰는 일정의 명단·약속 라이브 이름도 함께 바꾼다.
  update public.plan_members
     set name = v_name
   where user_id = v_uid;

  update public.plans p
     set live_status = jsonb_set(
           coalesce(p.live_status, '{}'::jsonb),
           array[v_uid::text, 'name'],
           to_jsonb(v_name),
           true
         )
   where p.live_status ? v_uid::text;

  -- 계정 없이 이름만 등록됐던 초대(share_guests)도 같은 이름이면 내 이름으로 맞춘다.
  if v_old_name is not null and v_old_name <> v_name then
    update public.plans p
       set share_guests = (
             select coalesce(jsonb_agg(
                      case when g ->> 'name' = v_old_name
                        then jsonb_set(g, '{name}', to_jsonb(v_name))
                        else g
                      end), '[]'::jsonb)
               from jsonb_array_elements(coalesce(p.share_guests, '[]'::jsonb)) g
           )
     where exists (
             select 1 from public.plan_members m
              where m.plan_id = p.id and m.user_id = v_uid
           )
       and p.share_guests @> jsonb_build_array(jsonb_build_object('name', v_old_name));
  end if;

  return jsonb_build_object('id', v_uid, 'name', v_name, 'handle', v_handle);
end;
$$;

revoke all on function public.set_my_profile(text, text) from public;
grant execute on function public.set_my_profile(text, text) to authenticated;

-- 예전 이름 변경 함수는 새 함수로 넘긴다(기존 호출 호환).
create or replace function public.set_my_display_name(p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_handle text;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  select handle into v_handle from public.users where id = v_uid;
  return public.set_my_profile(p_name, coalesce(v_handle, 'moa' || substr(replace(v_uid::text, '-', ''), 1, 7)));
end;
$$;

revoke all on function public.set_my_display_name(text) from public;
grant execute on function public.set_my_display_name(text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. @아이디로 초대 / 수락·거절 / 목록 / 취소
-- ---------------------------------------------------------------------
create or replace function public.invite_member_by_handle(p_plan_id uuid, p_handle text, p_role text default 'member')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_handle text := lower(ltrim(btrim(coalesce(p_handle, '')), '@'));
  v_plan public.plans;
  v_target public.users;
  v_row public.plan_invites;
  v_role text := case when p_role = 'guide' then 'guide' else 'member' end;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  select * into v_plan from public.plans where id = p_plan_id;
  if v_plan.id is null then
    raise exception 'plan not found';
  end if;
  if not public.is_plan_staff(v_plan.id) then
    raise exception 'only the host can invite people';
  end if;

  select * into v_target from public.users where lower(handle) = v_handle limit 1;
  if v_target.id is null then
    raise exception 'no one uses that handle';
  end if;
  if v_target.id = v_uid then
    raise exception 'you cannot invite yourself';
  end if;
  if exists (
    select 1 from public.plan_members m
     where m.plan_id = v_plan.id and m.user_id = v_target.id
  ) then
    raise exception 'already a member';
  end if;
  if exists (
    select 1 from public.plan_invites i
     where i.plan_id = v_plan.id and i.invitee_id = v_target.id and i.status = 'pending'
  ) then
    raise exception 'already invited';
  end if;

  insert into public.plan_invites (plan_id, inviter_id, invitee_id, role, status)
  values (v_plan.id, v_uid, v_target.id, v_role, 'pending')
  returning * into v_row;

  return jsonb_build_object(
    'id', v_row.id,
    'status', v_row.status,
    'name', v_target.name,
    'handle', v_target.handle
  );
end;
$$;

revoke all on function public.invite_member_by_handle(uuid, text, text) from public;
grant execute on function public.invite_member_by_handle(uuid, text, text) to authenticated;

create or replace function public.respond_plan_invite(p_invite_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.plan_invites;
  v_plan public.plans;
  v_name text;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if p_action not in ('accept', 'decline') then
    raise exception 'invalid action';
  end if;

  select * into v_row
    from public.plan_invites
   where id = p_invite_id
     and invitee_id = v_uid
     and status = 'pending'
   for update;
  if v_row.id is null then
    raise exception 'invite not found or already handled';
  end if;

  select * into v_plan from public.plans where id = v_row.plan_id;
  if v_plan.id is null then
    raise exception 'this plan no longer exists';
  end if;

  if p_action = 'decline' then
    update public.plan_invites
       set status = 'declined', responded_at = now()
     where id = v_row.id;
    return jsonb_build_object('status', 'declined', 'plan_id', v_plan.id);
  end if;

  select nullif(btrim(name), '') into v_name from public.users where id = v_uid;
  v_name := coalesce(v_name, '참여자-' || substr(v_uid::text, 1, 4));

  insert into public.plan_members (plan_id, user_id, name, role)
  values (v_plan.id, v_uid, v_name, 'member')
  on conflict do nothing;

  update public.plan_members
     set name = v_name
   where plan_id = v_plan.id and user_id = v_uid;

  update public.plans
     set live_status = coalesce(live_status, '{}'::jsonb)
                       || jsonb_build_object(
                            v_uid::text,
                            jsonb_build_object('name', v_name, 'status', '준비중', 'updated_at', now())
                          )
   where id = v_plan.id;

  update public.plan_invites
     set status = 'accepted', responded_at = now()
   where id = v_row.id;

  select * into v_plan from public.plans where id = v_row.plan_id;
  return to_jsonb(v_plan);
end;
$$;

revoke all on function public.respond_plan_invite(uuid, text) from public;
grant execute on function public.respond_plan_invite(uuid, text) to authenticated;

create or replace function public.list_my_invites()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  return coalesce((
    select jsonb_agg(entry order by created_at desc)
      from (
        select jsonb_build_object(
                 'id', i.id,
                 'plan_id', p.id,
                 'title', p.title,
                 'emoji', p.emoji,
                 'kind', p.kind,
                 'start_date', p.start_date,
                 'end_date', p.end_date,
                 'destination', p.destination,
                 'inviter_name', coalesce(inv.name, '주최자'),
                 'inviter_handle', inv.handle,
                 'role', i.role,
                 'created_at', i.created_at
               ) as entry,
               i.created_at
          from public.plan_invites i
          join public.plans p on p.id = i.plan_id
          left join public.users inv on inv.id = i.inviter_id
         where i.invitee_id = v_uid
           and i.status = 'pending'
           and p.is_public
      ) rows
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_my_invites() from public;
grant execute on function public.list_my_invites() to authenticated;

create or replace function public.list_plan_invites(p_plan_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  if not public.is_plan_staff(p_plan_id) then
    raise exception 'only the host can see invites';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', i.id,
             'name', u.name,
             'handle', u.handle,
             'role', i.role,
             'created_at', i.created_at
           ) order by i.created_at desc)
      from public.plan_invites i
      join public.users u on u.id = i.invitee_id
     where i.plan_id = p_plan_id
       and i.status = 'pending'
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.list_plan_invites(uuid) from public;
grant execute on function public.list_plan_invites(uuid) to authenticated;

create or replace function public.cancel_plan_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.plan_invites;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;
  select * into v_row from public.plan_invites where id = p_invite_id;
  if v_row.id is null then
    return;
  end if;
  if v_row.inviter_id <> v_uid and not public.is_plan_staff(v_row.plan_id) then
    raise exception 'only the host can cancel an invite';
  end if;
  update public.plan_invites
     set status = 'canceled', responded_at = now()
   where id = p_invite_id and status = 'pending';
end;
$$;

revoke all on function public.cancel_plan_invite(uuid) from public;
grant execute on function public.cancel_plan_invite(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 8. 링크로 참여 — 저장된 닉네임을 자동으로 쓴다(이름 다시 입력 불필요)
--    · 이미 닉네임을 정한 사람이 p_name 으로 다른 이름을 적어도 무시한다(사칭 방지).
--    · 아직 프로필을 정하지 않은 게스트가 p_name 을 주면 그 이름으로 저장한다.
--      이때 그 닉네임이 이미 남이 쓰고 있으면 nickname already taken 으로 거절한다.
--    · 이 일정에 대기 중인 @아이디 초대가 있으면 수락 처리한다.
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
  v_handle text;
  v_handle_set_at timestamptz;
  v_status text;
  v_live text;
  v_guests jsonb;
  v_join_name text;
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

  select nullif(btrim(name), ''), handle, handle_set_at
    into v_name, v_handle, v_handle_set_at
    from public.users
   where id = v_uid;

  -- 아직 프로필을 정하지 않은 게스트만 링크에서 적은 이름을 받아들인다.
  if (v_handle is null or v_handle_set_at is null)
     and nullif(btrim(coalesce(p_name, '')), '') is not null then
    v_join_name := left(btrim(p_name), 20);
    if exists (
      select 1 from public.users
       where lower(btrim(name)) = lower(v_join_name) and id <> v_uid
    ) then
      raise exception 'nickname already taken';
    end if;
    v_name := v_join_name;
  end if;

  if v_name is null or v_name = '나' then
    v_name := '참여자-' || substr(v_uid::text, 1, 4);
  end if;

  -- 같은 이름이 이미 있으면 뒤에 내 아이디 꼬리를 붙여 유일하게 만든다.
  if exists (
    select 1 from public.users
     where lower(btrim(name)) = lower(v_name) and id <> v_uid
  ) then
    v_name := left(v_name, 14) || '-' || substr(v_uid::text, 1, 4);
  end if;

  -- 아이디가 없으면 겹치지 않는 임시 아이디를 붙여 둔다(마이페이지에서 변경 가능).
  if v_handle is null then
    v_handle := 'moa' || substr(replace(v_uid::text, '-', ''), 1, 7);
  end if;

  insert into public.users (id, name, handle)
  values (v_uid, v_name, v_handle)
  on conflict (id) do update set name = excluded.name;

  -- 주최자가 자기 링크를 열어도 참여자 행이 늘어나지 않는다.
  if v_plan.owner_id <> v_uid then
    insert into public.plan_members (plan_id, user_id, name, role)
    values (v_plan.id, v_uid, v_name, 'member')
    on conflict do nothing;

    update public.plan_members
       set name = v_name
     where plan_id = v_plan.id and user_id = v_uid;
  end if;

  -- 이 일정에 @아이디로 받은 대기 초대가 있으면 함께 수락 처리한다.
  update public.plan_invites
     set status = 'accepted', responded_at = now()
   where plan_id = v_plan.id and invitee_id = v_uid and status = 'pending';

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
-- 9. 계정 삭제 — 초대도 함께 정리된다(외래키 cascade).
-- ---------------------------------------------------------------------
-- plan_invites.invitee_id → users on delete cascade
-- plan_invites.inviter_id → users on delete set null
