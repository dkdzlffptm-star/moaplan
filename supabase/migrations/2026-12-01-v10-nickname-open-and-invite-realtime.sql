-- v10 · 표시 닉네임 중복 허용(@아이디만 고유) + 초대 Realtime
--
-- 배경(사용자 지시 · v9.9 다중 페르소나 QA #6):
--   v9.4 에서는 표시 닉네임까지 고유로 강제해 '지민' 같은 흔한 이름이 첫 화면에서 막혔다.
--   → 표시 닉네임(name)은 중복 허용, @아이디(handle)만 고유(대소문자 무시)로 유지한다.
--   → 초대 검색·홈 초대 카드에는 `닉네임 (@아이디)` 를 함께 보여 동명이인을 구분한다.
--
-- 배경(QA L4): @아이디로 보낸 초대가 상대 홈에 포커스/새로고침 때만 떴다.
--   → plan_invites 를 Supabase Realtime publication 에 추가해 즉시 수신한다(RLS: 본인 초대만 수신).

-- 1) 닉네임 고유 인덱스 제거 (handle 고유 인덱스 users_handle_lower_uidx 는 그대로 둔다)
drop index if exists public.users_nickname_lower_uidx;

-- 2) 사전 확인 RPC — 닉네임은 형식(1~20자)만 확인, 겹침은 허용
create or replace function public.check_profile_available(p_name text, p_handle text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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

  -- 표시 닉네임은 같은 이름을 여럿이 써도 된다(형식만 확인).
  v_name_ok := char_length(v_name) between 1 and 20;

  v_handle_ok := v_handle ~ '^[a-z0-9_]{3,20}$'
    and not (v_handle = any(v_reserved))
    and not exists (
      select 1 from public.users
       where lower(handle) = v_handle and id <> v_uid
    );

  return jsonb_build_object('name_ok', v_name_ok, 'handle_ok', v_handle_ok);
end;
$function$;

-- 3) 저장 RPC — 닉네임 중복 검사 제거(아이디 고유 검사는 유지)
create or replace function public.set_my_profile(p_name text, p_handle text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  -- 표시 닉네임은 중복 허용 — @아이디만 고유하다.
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
$function$;

-- 4) 초대 실시간 수신 — plan_invites 를 Realtime publication 에 추가(여러 번 실행해도 안전)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'plan_invites'
  ) then
    alter publication supabase_realtime add table public.plan_invites;
  end if;
end $$;
