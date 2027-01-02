-- v23.203 ① — D-20 vs D-21 하루 불일치 서버 쪽 근본 수정 (초안 · 아직 적용하지 않음)
--
-- 원인: seed_starter_plans 가 Postgres current_date(서버 UTC 날짜) 기준으로 시작 일정 날짜를 박아,
--       기기 로컬 날짜(KST 등)와 UTC 날짜가 다른 시간대(예: KST 00:00~09:00)에서 시드하면
--       오사카 예시(+21일)·성수동 예시(다음 토요일)가 기기 오늘 기준 하루 어긋났다.
--       앱은 v23.203 ① 에서 시드 직후 기기 오늘 기준으로 날짜를 바로잡는다(클라이언트 보정).
-- 수정: p_today(기기 오늘)를 받고, 없으면 KST 날짜로 떨어뜨린다. 기존 1인자 호출(p_lang)도 default 로 동작.
-- 적용: Supabase 대시보드 SQL Editor 에서 이 파일을 실행해야 반영된다(이번 회차는 DB DDL 권한이 없어 미적용).
--       적용 전에도 앱의 클라이언트 보정으로 화면의 D-day 는 일관된다.

begin;

-- 인자(default 포함)가 바뀌므로 기존 시그니처를 먼저 지운다(0/1인자 호출 모호함 방지).
drop function if exists public.seed_starter_plans(text);
drop function if exists public.seed_starter_plans();

create or replace function public.seed_starter_plans(p_lang text default 'ko', p_today date default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  -- v23.203 ①: 날짜 기준을 기기 오늘(클라이언트가 넘긴 p_today)로 쓴다.
  -- 없으면 서버 UTC 대신 KST 날짜로 떨어뜨린다(예전에는 current_date=UTC 라 KST 00:00~09:00 에 하루 밀렸다).
  v_today date := coalesce(p_today, (now() at time zone 'Asia/Seoul')::date);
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
  v_sat := v_today + ((6 - extract(dow from v_today)::int + 7) % 7);
  v_osaka := v_today + 21;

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

revoke all on function public.seed_starter_plans(text, date) from public;
grant execute on function public.seed_starter_plans(text, date) to authenticated;

commit;
