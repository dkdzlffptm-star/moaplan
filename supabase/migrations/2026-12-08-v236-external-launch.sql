-- =====================================================================
-- 모아플랜 v23.6 · 외부 공개 보강 (2026-12-08)
-- 실행: Supabase Management API database/query (idempotent)
--
-- 고치는 것
--  1) 공유 미리보기(get_plan_by_invite)가 장소 목록까지 함께 돌려준다.
--     → 아래 2)에서 plan_items 행 단위 SELECT 를 참여자로 좁혀도, 링크를 받은
--       사람(비로그인·게스트 포함)이 일정 장소를 볼 수 있다. 바우처(예약번호·QR)는 제외.
--  2) plan_items 의 SELECT 를 '쓰기 권한자(주최자·참여자)'로 좁힌다.
--     기존에는 is_public 인 일정의 항목을 로그인한 누구나 표에서 직접 덤프할 수 있었다
--     (plans 행은 이미 좁혀져 있었지만 plan_items 는 공개 여부만 보고 통과).
--  3) 공개 Edge Function 남용 방어용 레이트리밋 테이블 + RPC.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 공유 미리보기: 장소 목록 포함 (공개해도 되는 컬럼만)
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
  v_items jsonb;
begin
  select * into v_plan
    from public.plans
   where share_slug = p_slug
     and is_public
   limit 1;
  if v_plan.id is null then
    return null;
  end if;

  -- 바우처(voucher: 예약번호·QR)·memo_pin 등 예약 정보는 내려보내지 않는다.
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', i.id,
               'plan_id', i.plan_id,
               'day_index', i.day_index,
               'sort_order', i.sort_order,
               'time', i.time,
               'title', i.title,
               'category', i.category,
               'memo', i.memo,
               'address', i.address,
               'local_address', i.local_address,
               'cost', i.cost,
               'lat', i.lat,
               'lng', i.lng,
               'open_hours', i.open_hours,
               'closed_day', i.closed_day,
               'likes', i.likes,
               'is_custom_place', i.is_custom_place,
               'memo_pin', i.memo_pin,
               'flight_id', i.flight_id,
               'flight_leg', i.flight_leg
             )
             order by i.day_index, i.sort_order, i.time
           ),
           '[]'::jsonb
         )
    into v_items
    from public.plan_items i
   where i.plan_id = v_plan.id;

  return public.public_plan_json(v_plan) || jsonb_build_object('items', v_items);
end;
$$;

revoke all on function public.get_plan_by_invite(text) from public;
grant execute on function public.get_plan_by_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. plan_items SELECT 를 참여자로 좁힌다 (공개 일정 항목 대량 열람 차단)
-- ---------------------------------------------------------------------
drop policy if exists "plan_items_select" on public.plan_items;
create policy "plan_items_select" on public.plan_items
  for select using (public.has_plan_write_access(plan_id));

-- has_plan_read_access 는 다른 곳에서 쓰지 않지만, 의미를 명확히 남겨 둔다.
create or replace function public.has_plan_read_access(p_plan_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_plan_write_access(p_plan_id);
$$;

revoke all on function public.has_plan_read_access(uuid) from public;
grant execute on function public.has_plan_read_access(uuid) to authenticated, anon;

-- ---------------------------------------------------------------------
-- 3. Edge Function 레이트리밋 (IP + 버킷 기준 슬라이딩 윈도)
--    - service_role 로만 접근한다(RLS 켜고 정책 없음).
--    - 한도 초과면 false → 함수가 429 로 응답한다.
-- ---------------------------------------------------------------------
create table if not exists public.edge_rate_limits (
  bucket text not null,
  subject text not null,
  window_start timestamptz not null default now(),
  count integer not null default 0,
  primary key (bucket, subject)
);

alter table public.edge_rate_limits enable row level security;
revoke all on table public.edge_rate_limits from anon, authenticated;

create or replace function public.bump_rate_limit(p_bucket text, p_subject text, p_window_seconds int, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_bucket is null or p_subject is null or p_window_seconds is null or p_limit is null then
    return true;
  end if;

  insert into public.edge_rate_limits (bucket, subject, window_start, count)
  values (p_bucket, p_subject, now(), 0)
  on conflict (bucket, subject) do nothing;

  update public.edge_rate_limits r
     set count = case
                   when r.window_start < now() - make_interval(secs => greatest(p_window_seconds, 1)) then 1
                   else r.count + 1
                 end,
         window_start = case
                          when r.window_start < now() - make_interval(secs => greatest(p_window_seconds, 1)) then now()
                          else r.window_start
                        end
   where r.bucket = p_bucket
     and r.subject = p_subject
  returning r.count into v_count;

  -- 오래된 행은 가끔 정리한다(하루 지난 것).
  if random() < 0.02 then
    delete from public.edge_rate_limits where window_start < now() - interval '1 day';
  end if;

  return coalesce(v_count, 0) <= p_limit;
end;
$$;

revoke all on function public.bump_rate_limit(text, text, int, int) from public;
grant execute on function public.bump_rate_limit(text, text, int, int) to service_role;
