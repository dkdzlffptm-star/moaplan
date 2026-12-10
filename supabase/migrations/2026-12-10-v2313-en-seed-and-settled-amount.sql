-- v23.13 (0.8.13) — 서버가 만드는 시작 일정의 언어 + 정산 금액을 RPC 한 번에 남기기
--
-- 1) seed_starter_plans(p_lang text default 'ko')
--    EN 화면으로 처음 들어온 사용자의 첫 화면이 한국어 일정이던 문제를 고친다.
--    제목·메모·체크리스트·장소명·장소 메모만 언어에 맞춰 쓰고, 좌표·비용·통화·emoji 는 그대로 둔다.
--    (인자 없이 부르던 기존 앱도 default 로 계속 동작한다.)
--
-- 2) set_transfer_settled(p_plan_id, p_key, p_done, p_amount numeric default null)
--    '송금 완료'를 찍은 시점의 금액을 같은 RPC 안에서 기록한다.
--    예전에는 RPC 뒤 앱이 plans.split_settled 를 2차로 덮어써서, 그 쓰기가 실패하면
--    금액 스냅샷 없이 '완료'만 남았다(v23.12). 3인자로 부르던 기존 앱도 계속 동작한다.

begin;

-- 기존 시그니처를 먼저 지운다. (default 인자를 가진 새 함수와 함께 두면 0/3인자 호출이 모호해진다)
drop function if exists public.seed_starter_plans();
drop function if exists public.set_transfer_settled(uuid, text, boolean);

create or replace function public.seed_starter_plans(p_lang text default 'ko')
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_en boolean := lower(coalesce(p_lang, 'ko')) like 'en%';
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
    v_uid,
    case when v_en then 'Seongsu indoor date, 5 hours' else '성수동 실내 데이트 5시간' end,
    'daily', v_sat, v_sat, '성수동',
    case when v_en
      then 'An indoor-first course that works on rainy days too. Delete what you do not like and make it your own.'
      else '비 오는 날에도 좋은 실내 위주 코스예요. 마음에 안 드는 곳은 지우고 내 일정으로 바꿔 보세요.' end,
    '🌧️', 'seongsu-date-' || substr(md5(random()::text), 1, 5),
    true, false, 'KRW', 1,
    jsonb_build_array(
      jsonb_build_object('id', gen_random_uuid()::text,
        'text', case when v_en then 'Umbrella · comfy shoes' else '우산 · 편한 신발' end,
        'done', false, 'assignee', case when v_en then 'Everyone' else '공통' end),
      jsonb_build_object('id', gen_random_uuid()::text,
        'text', case when v_en then 'Confirm the cafe booking' else '카페 예약 확인' end,
        'done', false, 'assignee', case when v_en then 'Everyone' else '공통' end)
    ),
    150000, '[]'::jsonb,
    jsonb_build_object(v_name, '준비중'),
    '[]'::jsonb
  ) returning id into v_plan1;

  insert into public.plan_items (plan_id, day_index, sort_order, time, title, category, memo, address, cost, lat, lng)
  values
    (v_plan1, 1, 0, '13:00',
      case when v_en then 'Truffle pasta on Yeonmujang-gil, Seongsu' else '성수 연무장길 트러플 파스타' end,
      'food',
      case when v_en then '4 min walk from the subway · if there is a wait, try a snack bar nearby'
           else '지하철역 도보 4분 · 웨이팅 있으면 근처 분식' end,
      case when v_en then 'Yeonmujang-gil, Seongdong-gu, Seoul' else '서울 성동구 연무장길' end,
      38000, 37.5410, 127.0580),
    (v_plan1, 1, 1, '15:00',
      case when v_en then 'Seongsu indoor culture complex' else '성수 실내 복합문화전시관' end,
      'sight',
      case when v_en then 'Umbrella down, 1.5 hours inside' else '우산 접고 1시간 반 관람' end,
      case when v_en then 'Seongsu-i-ro, Seongdong-gu, Seoul' else '서울 성동구 성수이로' end,
      18000, 37.5445, 127.0455),
    (v_plan1, 1, 2, '17:00',
      case when v_en then 'LP roastery cafe with big windows' else '통창 뷰 LP 로스터리 카페' end,
      'cafe',
      case when v_en then 'Drip coffee with the sound of rain' else '빗소리 들으며 드립커피' end,
      case when v_en then 'Seongsu-dong 2-ga, Seongdong-gu, Seoul' else '서울 성동구 성수동2가' end,
      16000, 37.5434, 127.0557);

  insert into public.plan_members (plan_id, user_id, name, role) values (v_plan1, v_uid, v_name, 'owner');

  -- 2) 오사카 2박 3일
  insert into public.plans (
    owner_id, title, kind, start_date, end_date, destination, memo, emoji, share_slug,
    is_public, travel_mode, currency, exchange_rate, checklist, budget_krw, flights,
    pinned_info, live_status, share_guests
  ) values (
    v_uid,
    case when v_en then 'Osaka food trip, 2 nights 3 days' else '오사카 2박 3일 먹방 여행' end,
    'travel', v_osaka, v_osaka + 2, '오사카',
    case when v_en
      then 'Dotonbori lights on day one, Universal from the morning on day two. Budget assumes KRW 1,000,000 per person.'
      else '첫날 도톤보리 야경, 둘째 날은 오전부터 유니버설. 예산은 1인 100만원 기준이에요.' end,
    '🍜', 'osaka-2n3d-' || substr(md5(random()::text), 1, 5),
    true, true, 'JPY', 9.4,
    jsonb_build_array(
      jsonb_build_object('id', gen_random_uuid()::text,
        'text', case when v_en then 'Passport · exchange for yen' else '여권 · 엔화 환전' end,
        'done', false, 'assignee', case when v_en then 'Everyone' else '공통' end),
      jsonb_build_object('id', gen_random_uuid()::text,
        'text', case when v_en then 'Book the Universal Express pass' else '유니버설 익스프레스 예약' end,
        'done', false, 'assignee', case when v_en then 'Everyone' else '공통' end)
    ),
    1000000, '[]'::jsonb, '[]'::jsonb,
    jsonb_build_object(v_name, '준비중'),
    '[]'::jsonb
  ) returning id into v_plan2;

  insert into public.plan_items (plan_id, day_index, sort_order, time, title, category, memo, address, cost, lat, lng)
  values
    (v_plan2, 1, 0, '11:30',
      case when v_en then 'Kuromon Market food tour' else '구로몬 시장 먹거리 투어' end,
      'food',
      case when v_en then 'Tuna sushi · takoyaki' else '참치 초밥 · 타코야키' end,
      case when v_en then 'Kuromon Market, Osaka' else '오사카 구로몬 시장' end,
      22000, 34.6650, 135.5060),
    (v_plan2, 1, 1, '15:00',
      case when v_en then 'Namba hotel check-in' else '난바 호텔 체크인' end,
      'stay',
      case when v_en then 'Drop the bags, then walk' else '짐 보관 후 산책' end,
      case when v_en then 'Namba, Osaka' else '오사카 난바' end,
      160000, 34.6660, 135.5012),
    (v_plan2, 1, 2, '18:30',
      case when v_en then 'Dotonbori & Glico sign' else '도톤보리 & 글리코상' end,
      'sight',
      case when v_en then 'Neon looks best around sunset' else '해 질 무렵 네온이 예뻐요' end,
      case when v_en then 'Dotonbori, Osaka' else '오사카 도톤보리' end,
      0, 34.6687, 135.5013),
    (v_plan2, 2, 0, '10:00',
      case when v_en then 'Universal Studios Japan' else '유니버설 스튜디오 재팬' end,
      'sight',
      case when v_en then 'Rope drop recommended · check your Express pass' else '오픈런 추천 · 익스프레스권 확인' end,
      case when v_en then 'Universal City, Osaka' else '오사카 유니버설시티' end,
      89000, 34.6654, 135.4323),
    (v_plan2, 2, 1, '19:00',
      case when v_en then 'Okonomiyaki Mizuno' else '오코노미야키 미즈노' end,
      'food',
      case when v_en then 'About a 30 min wait' else '웨이팅 30분' end,
      case when v_en then 'Dotonbori, Osaka' else '오사카 도톤보리' end,
      18000, 34.6685, 135.5027),
    (v_plan2, 3, 0, '11:00',
      case when v_en then 'Shinsaibashi shopping & morning ramen' else '신사이바시 쇼핑 & 아침 라멘' end,
      'food',
      case when v_en then 'Last stop before the airport' else '공항 가기 전 마지막 코스' end,
      case when v_en then 'Shinsaibashi, Osaka' else '오사카 신사이바시' end,
      12000, 34.6727, 135.5013);

  insert into public.plan_members (plan_id, user_id, name, role) values (v_plan2, v_uid, v_name, 'owner');

  update public.users set starter_seeded_at = now() where id = v_uid;

  return 2;
end;
$$;

revoke all on function public.seed_starter_plans(text) from public;
grant execute on function public.seed_starter_plans(text) to authenticated;

create or replace function public.set_transfer_settled(
  p_plan_id uuid,
  p_key text,
  p_done boolean default true,
  p_amount numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_from text;
  v_entry jsonb;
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
    v_entry := jsonb_build_object('done_at', now(), 'by', v_uid);
    -- 그때의 금액을 같은 쓰기에서 남긴다 — 나중에 지출이 바뀌면 화면이 '다시 확인'으로 되돌린다.
    if p_amount is not null then
      v_entry := v_entry || jsonb_build_object('amount', p_amount);
    end if;
    update public.plans
       set split_settled = coalesce(split_settled, '{}'::jsonb) || jsonb_build_object(p_key, v_entry)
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

revoke all on function public.set_transfer_settled(uuid, text, boolean, numeric) from public;
grant execute on function public.set_transfer_settled(uuid, text, boolean, numeric) to authenticated;

commit;
