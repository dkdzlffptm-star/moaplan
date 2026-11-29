-- =====================================================================
-- 모아플랜 · 공유 수락 · 약속 라이브 · 첫 화면 샘플 시드 (2026-11-30)
-- 실행 방법: Supabase Dashboard > SQL Editor 에 붙여넣고 RUN (idempotent)
--
-- 문제였던 것
--  1) plan_members INSERT 정책이 has_plan_write_access() 만 허용해서
--     초대 링크로 들어온 사용자 B 는 자기 자신을 참여자로 넣을 수 없었다.
--  2) plans.live_status(약속 라이브)는 앱이 행 전체를 덮어쓰는 방식이라
--     A↔B 가 동시에 바꾸면 서로의 상태를 지웠다. Realtime publication 도 비어 있었다.
--  3) 실서버 신규 사용자의 첫 화면이 빈 목록이었다.
--
-- 해결: 아래 SECURITY DEFINER RPC + supabase_realtime publication.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. users : 첫 화면 샘플 시드를 한 번만 넣기 위한 표시
-- ---------------------------------------------------------------------
alter table public.users add column if not exists starter_seeded_at timestamptz;

-- ---------------------------------------------------------------------
-- 1. 초대 링크 조회 (로그인 없이도 미리보기)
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
  return to_jsonb(v_plan);
end;
$$;

revoke all on function public.get_plan_by_invite(text) from public;
grant execute on function public.get_plan_by_invite(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. 일정 수락(참여하기)
--    - 초대 slug 를 아는 로그인 사용자를 plan_members 에 'member' 로 넣는다.
--    - 약속 라이브에 '확인함(confirmed)' 로 표시한다. (이미 있으면 상태만 갱신)
--    - 여러 번 눌러도 중복되지 않는다.
-- ---------------------------------------------------------------------
create or replace function public.accept_plan_invite(p_slug text)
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
                       || jsonb_build_object(v_name, coalesce(live_status ->> v_name, '준비중'))
   where id = v_plan.id
   returning * into v_plan;

  return to_jsonb(v_plan);
end;
$$;

revoke all on function public.accept_plan_invite(text) from public;
grant execute on function public.accept_plan_invite(text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. 약속 라이브 상태 변경 (한 사람 상태만 서버에서 갱신 → 동시 편집에 안전)
-- ---------------------------------------------------------------------
create or replace function public.set_live_status(p_plan_id uuid, p_name text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status jsonb;
begin
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;
  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'name required';
  end if;

  update public.plans
     set live_status = coalesce(live_status, '{}'::jsonb) || jsonb_build_object(trim(p_name), p_status)
   where id = p_plan_id
   returning live_status into v_status;

  return v_status;
end;
$$;

revoke all on function public.set_live_status(uuid, text, text) from public;
grant execute on function public.set_live_status(uuid, text, text) to authenticated, anon;

-- ---------------------------------------------------------------------
-- 4. 공유 지인(초대 손님) 상태 변경 — 상태만 갱신해 다른 지인을 덮어쓰지 않는다.
-- ---------------------------------------------------------------------
create or replace function public.set_share_guest_status(p_plan_id uuid, p_guest_id text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guests jsonb;
begin
  if not public.has_plan_write_access(p_plan_id) then
    raise exception 'no access to this plan';
  end if;

  update public.plans
     set share_guests = (
           select coalesce(jsonb_agg(
                    case when g ->> 'id' = p_guest_id
                      then jsonb_set(g, '{status}', to_jsonb(p_status))
                      else g end), '[]'::jsonb)
             from jsonb_array_elements(coalesce(share_guests, '[]'::jsonb)) g
         )
   where id = p_plan_id
   returning share_guests into v_guests;

  return v_guests;
end;
$$;

revoke all on function public.set_share_guest_status(uuid, text, text) from public;
grant execute on function public.set_share_guest_status(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 5. 첫 화면 샘플 시드 — 신규 사용자에게 한 번만 기본 일정 2개
--    (성수동 데이트 · 오사카 2박 3일). 이후 삭제해도 다시 생기지 않는다.
-- ---------------------------------------------------------------------
create or replace function public.seed_starter_plans()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_sat date;
  v_osaka date;
  v_plan1 uuid;
  v_plan2 uuid;
begin
  if v_uid is null then
    raise exception 'login required';
  end if;

  if exists (select 1 from public.users u where u.id = v_uid and u.starter_seeded_at is not null) then
    return 0;
  end if;

  -- 이미 일정이 있는 사용자(기존 사용자)는 건드리지 않고 표시만 남긴다.
  if exists (select 1 from public.plans p where p.owner_id = v_uid) then
    update public.users set starter_seeded_at = now() where id = v_uid;
    return 0;
  end if;

  select coalesce(nullif(trim(name), ''), '나') into v_name from public.users where id = v_uid;
  v_name := coalesce(v_name, '나');

  -- 다음 토요일(오늘이 토요일이면 오늘)
  v_sat := current_date + ((6 - extract(dow from current_date)::int + 7) % 7);
  v_osaka := current_date + 21;

  -- 1) 성수동 실내 데이트
  insert into public.plans (
    owner_id, title, kind, start_date, end_date, destination, memo, emoji, share_slug,
    is_public, travel_mode, currency, exchange_rate, checklist, budget_krw, pinned_info,
    live_status, share_guests
  ) values (
    v_uid, '성수동 실내 데이트 5시간', 'daily', v_sat, v_sat, '성수동',
    '비 오는 날에도 좋은 실내 위주 코스예요. 마음에 안 드는 곳은 지우고 내 일정으로 바꿔 보세요.',
    '🌧️', 'seongsu-date-' || substr(md5(random()::text), 1, 5),
    true, false, 'KRW', 1,
    jsonb_build_array(
      jsonb_build_object('id', gen_random_uuid()::text, 'text', '우산 · 편한 신발', 'done', false, 'assignee', '공통'),
      jsonb_build_object('id', gen_random_uuid()::text, 'text', '카페 예약 확인', 'done', false, 'assignee', '공통')
    ),
    150000, '[]'::jsonb,
    jsonb_build_object(v_name, '준비중'),
    '[]'::jsonb
  ) returning id into v_plan1;

  insert into public.plan_items (plan_id, day_index, sort_order, time, title, category, memo, address, cost, lat, lng)
  values
    (v_plan1, 1, 0, '13:00', '성수 연무장길 트러플 파스타', 'food', '지하철역 도보 4분 · 웨이팅 있으면 근처 분식', '서울 성동구 연무장길', 38000, 37.5410, 127.0580),
    (v_plan1, 1, 1, '15:00', '성수 실내 복합문화전시관', 'sight', '우산 접고 1시간 반 관람', '서울 성동구 성수이로', 18000, 37.5445, 127.0455),
    (v_plan1, 1, 2, '17:00', '통창 뷰 LP 로스터리 카페', 'cafe', '빗소리 들으며 드립커피', '서울 성동구 성수동2가', 16000, 37.5434, 127.0557);

  insert into public.plan_members (plan_id, user_id, name, role) values (v_plan1, v_uid, v_name, 'owner');

  -- 2) 오사카 2박 3일
  insert into public.plans (
    owner_id, title, kind, start_date, end_date, destination, memo, emoji, share_slug,
    is_public, travel_mode, currency, exchange_rate, checklist, budget_krw, flights,
    pinned_info, live_status, share_guests
  ) values (
    v_uid, '오사카 2박 3일 먹방 여행', 'travel', v_osaka, v_osaka + 2, '오사카',
    '첫날 도톤보리 야경, 둘째 날은 오전부터 유니버설. 예산은 1인 100만원 기준이에요.',
    '🍜', 'osaka-2n3d-' || substr(md5(random()::text), 1, 5),
    true, true, 'JPY', 9.4,
    jsonb_build_array(
      jsonb_build_object('id', gen_random_uuid()::text, 'text', '여권 · 엔화 환전', 'done', false, 'assignee', '공통'),
      jsonb_build_object('id', gen_random_uuid()::text, 'text', '유니버설 익스프레스 예약', 'done', false, 'assignee', '공통')
    ),
    1000000, '[]'::jsonb, '[]'::jsonb,
    jsonb_build_object(v_name, '준비중'),
    '[]'::jsonb
  ) returning id into v_plan2;

  insert into public.plan_items (plan_id, day_index, sort_order, time, title, category, memo, address, cost, lat, lng)
  values
    (v_plan2, 1, 0, '11:30', '구로몬 시장 먹거리 투어', 'food', '참치 초밥 · 타코야키', '오사카 구로몬 시장', 22000, 34.6650, 135.5060),
    (v_plan2, 1, 1, '15:00', '난바 호텔 체크인', 'stay', '짐 보관 후 산책', '오사카 난바', 160000, 34.6660, 135.5012),
    (v_plan2, 1, 2, '18:30', '도톤보리 & 글리코상', 'sight', '해 질 무렵 네온이 예뻐요', '오사카 도톤보리', 0, 34.6687, 135.5013),
    (v_plan2, 2, 0, '10:00', '유니버설 스튜디오 재팬', 'sight', '오픈런 추천 · 익스프레스권 확인', '오사카 유니버설시티', 89000, 34.6654, 135.4323),
    (v_plan2, 2, 1, '19:00', '오코노미야키 미즈노', 'food', '웨이팅 30분', '오사카 도톤보리', 18000, 34.6685, 135.5027),
    (v_plan2, 3, 0, '11:00', '신사이바시 쇼핑 & 아침 라멘', 'food', '공항 가기 전 마지막 코스', '오사카 신사이바시', 12000, 34.6727, 135.5013);

  insert into public.plan_members (plan_id, user_id, name, role) values (v_plan2, v_uid, v_name, 'owner');

  update public.users set starter_seeded_at = now() where id = v_uid;

  return 2;
end;
$$;

revoke all on function public.seed_starter_plans() from public;
grant execute on function public.seed_starter_plans() to authenticated;

-- ---------------------------------------------------------------------
-- 6. Realtime publication : 약속 라이브·장소·참여자 변경을 즉시 전파
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'plans'
  ) then
    execute 'alter publication supabase_realtime add table public.plans';
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'plan_items'
  ) then
    execute 'alter publication supabase_realtime add table public.plan_items';
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'plan_members'
  ) then
    execute 'alter publication supabase_realtime add table public.plan_members';
  end if;
end;
$$;

-- Realtime 이 UPDATE/DELETE 의 이전 값을 함께 보내도록(구독 필터 정확도)
alter table public.plans replica identity full;
alter table public.plan_items replica identity full;
