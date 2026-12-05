-- v22.5 (0.7.5) · 전 세계 도시 목적지의 좌표·확정 시간대를 일정에 저장한다
--
-- 배경(2026-12-05 사용자 요청 "해외도시 선택권이 좁아 모든도시를 선택가능하게 해주겠니"):
--   지금까지 목적지는 문자열(plans.destination, 예: '필리핀 보홀') 하나였고, 통화·현지 시간대·지도 중심·
--   날씨는 그 문자열을 사전(data/destinations.ts)에서 찾아 정했다. 사전에 없는 도시(코론·그린델발트·
--   퀸스타운…)는 이름만으로 좌표를 알 수 없어 현지 시각·지도·날씨가 맞지 않았다.
--
--   · 클라이언트는 전 세계 검색으로 고른 도시의 {city, country, cc, lat, lng, tz, currency} 를
--     plans.destination_meta(jsonb) 에 함께 저장한다. 시간대(tz)는 좌표로 확정한 IANA 이름이다.
--   · 일정을 불러올 때 이 값을 기기(localStorage)에 심어, 문자열만 보는 기존 화면도 그대로 동작한다.
--   · 공유 링크 미리보기(get_plan_by_invite → public_plan_json)에도 넣어, 링크를 받은 사람의 화면도
--     같은 도시의 현지 시각·지도로 열린다. (좌표·시간대·나라 이름뿐 — 숙소 비번 같은 민감정보 아님)
--
--   기존 일정은 값이 null 이고, 이전과 똑같이 문자열로 해석된다(호환성 유지).

alter table public.plans add column if not exists destination_meta jsonb;

comment on column public.plans.destination_meta is
  '전 세계 검색으로 고른 목적지의 좌표·확정 시간대(IANA)·국가·통화 — 사전 도시면 null';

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
    'destination_meta', p_plan.destination_meta,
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
