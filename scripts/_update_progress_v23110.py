#!/usr/bin/env python3
"""v23.110 회차(round 67) progress.json 갱신 — 12라운드 6차 단위 1,900(12r1~5 제외 잔여 11,837 비례 층화 · 475×4) +
A10 16라운드 5차 180(rls 150·rpc 30 · 16라운드 누적 900/1,004) + 3자 외부 평가(Gemini Pro 이미지 18장 8.4 · GPT-6 Luna 8.2 · Haiku 5.5 8.0 → 평균 8.2)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-22T20:55:00.000Z'  # 2026-12-23 05:55 KST
VERSION = '0.8.110 (v23.110)'

r12 = json.loads(Path('qa-results/round12b6-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 11837, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r16b5-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 150, 'live.rpc': 30}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.110-a10-r16b5', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 16라운드 5차 — 16라운드 1~4차(v23.106-r16b1·v23.107-r16b2·v23.108-r16b3·v23.109-r16b4 합 720) 제외 잔여 284에서 층화 180(live.rls 150·live.rpc 30 · seed 0x16b5 · qa-results/a10-r16b5-ids.json · 1~4차 겹침 0 · 90+90 두 회차 171s·153s · --accounts a10-r16b5-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 16라운드 누적 900/1,004(잔여 104: rls 86·rpc 18).',
})

d['batches'].append({
    'batch': 'v23.110-r12b6', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 6차(단위) — 12라운드 1~5차(r12b1~r12b5 합 10,600) 제외 잔여 11,837(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b6 · qa-results/round12b6-ids.json · scripts/_pick-round12b6-unit.mjs · 1~5차 겹침 0), 475×4 --only 순차. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.110-a10-r16b5', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 16라운드 5차(180 · rls 150·rpc 30 · 90+90). 16라운드 누적 900/1,004(잔여 104). _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 67,
    'batch': 'v23.110-r12b6 / a10-r16b5',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 6차 — 12라운드 1~5차(r12b1~r12b5 합 10,600) 제외 잔여 11,837 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b6 · qa-results/round12b6-ids.json · scripts/_pick-round12b6-unit.mjs · 1~5차 겹침 0) → 475×4 청크(round12b6-c1~c4.json · qa-results/_round12b6-c1~c4.log · 전부 통과 · 순차 실행). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r16b5-c1.json', 'qa-results/a10-r16b5-c2.json'],
            'note': 'A10 실서버 16라운드 5차 — 16r1~4(합 720) 제외 잔여 284에서 층화 180(rls 150·rpc 30 · seed 0x16b5). 90+90 두 회차(171s·153s, accounts a10-r16b5-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 16라운드 누적 900/1,004(잔여 104: rls 86·rpc 18).',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 16r5 게스트 3 생성·재로그인 → _a10-cleanup 204×3 + verify:accounts --sweep → 7 · directions:live 17/17(게스트 1 → 204) → 7 · verify:invite 47/47 → 7 · v23110 라이브 105/105(게스트 1 → delete_my_account 204) → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.110 — v23.109 3자 평가 후보 4건 반영(무료 범위, 구글맵 데모 키 한도·유료/보류 항목 미접촉): ① 페이월 중복 문구·띠 압축 — 하단 칩 "지금 무료 · 실결제 없음"→"실결제 없음", 2열 칸 제목 "무료로 충분한 것"→"계속 무료" + 목록 "실시간 위치 공유 · 일정 공유 · 기본 지도 · N빵 정산", pro-free-forever 줄 제거(무료 목록 1곳), 초록 띠 "지금은 베타 기간 · 이 기기 1대에서만", 번역 동기 · 페이월 카드 390px 약 28px 단축 ② 05i 로그인 아코디언 3→2줄 — "로그인해도 이 일정은 계정으로 안 넘어가요 — 백업 파일로 옮기고 · 카카오는 새 계정이에요"(62→51자, 390·360 2줄 h=36) ③ "구글맵 대체" 탭 직하단 이유 힌트 — map-switch-fallback-hint 12px "구글맵이 지금 안 떠서 기본 지도로 보여요"(en "Google Maps is not loading — showing the basic map", Gemini [하] 반영) · 하단 map-fallback-reason 줄 제거 · 폴백 상자 32px·map-note 91px(펼침 126px) 복귀 ④ 00-home-360 최상단 안내 잘림 — 앱 결함 아닌 캡처 스크롤 위치 탓으로 판별(360 홈 981px > 800px, scrollTo(0,0)로 촬영 보정 · 스크롤 끝 컷 00-home-360-bottom 분리), 앱 CSS 변경 없음. 교차검증(gemini-ask · 3.8-flash 13.1s) [상]0/[중]0/[하]1(영문 힌트 말줄임 → 반영).',
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 18장(고정 10 + 보조 5 + 360×800 3) — 10장 8.3 → 18장 최종 8.4 (대화 4b3a9e2f39b1e8dc · 8.5/8.5/8.4/8.4/8.2/8.4 · 1차 생성 오류 1회 후 다시 시도).',
        'gemini_first': 8.3,
        'gpt6luna': 8.2,
        'claude': 8.0,
        'avg': 8.2,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 18장 최종 8.4(8.5/8.5/8.4/8.4/8.2/8.4 · ─0.0). Duck.ai GPT-6 Luna 텍스트 8.2(8.2/8.6/8.0/8.3/7.8/8.2 · ▲0.2). Duck.ai Claude Haiku 5.5 텍스트 8.0(7.9/8.2/8.0/8.3/7.6/8.0 · ▼0.1). 3자 평균 8.2(─0.0 · 목표 8.5까지 −0.3). 후보 4건 판정: ① 통과(390·360 페이월 압축) ② 통과(05i 2줄) ③ 통과(탭 직하단 힌트 · 잔여 이중 고지) ④ 판별 확인(360 최상단 잘림은 캡처 탓 · 신규 지적: 기본 뷰포트 FAB가 "홈 화면에 추가" 가림). Gemini 새 후보: 하단 폴백 상자 "기본 지도로 보는 중" 축약 · 360 FAB/버튼 배치 · 페이월 띠 톤 다운. 외부 API: 구글맵 데모 키 일일 한도 소진 지속(캡처 OSM 폴백) · Open-Meteo 200 정상.',
    },
})

d['note_v231110'] = (
    'v23.110 (0.8.110) — v23.109 평가 후보 무료 범위 UX + 교차검증 반영: '
    '① 페이월 중복 문구·띠 압축(칩 "실결제 없음" · "계속 무료" 2열 + 목록 1곳 · pro-free-forever 줄 제거 · 초록 띠 "이 기기 1대에서만" · 390px −28px) · '
    '② 05i 로그인 아코디언 2줄(51자 · 390/360 2줄) · '
    '③ "구글맵 대체" 탭 직하단 12px 이유 힌트(map-switch-fallback-hint · en 축약 · 하단 이유 줄 제거 · 상자 32px 복귀) · '
    '④ 00-home-360 최상단 잘림 판별(캡처 스크롤 위치 탓 · scrollTo(0,0) 촬영 보정 · 00-home-360-bottom 분리 · 앱 CSS 변경 없음). '
    '교차검증(gemini-ask · gemini-3.8-flash) [상]0/[중]0/[하]1(영문 힌트 말줄임 반영). '
    '12라운드 6차 단위 1,900/1,900(1~5차 10,600 제외 잔여 11,837 비례 층화 · 475×4 · 누적 23,441/23,441) · '
    'A10 16라운드 5차 180/180(rls 150·rpc 30 · 누적 900/1,004 · 잔여 104). '
    'v23110 단위 6/6 · 화면 12/12 · 라이브 105/105(게스트 204 · quotaHit=true · ②b 펼침 하한 110 보정) · '
    '회귀 단위 77종 실패 0 · 화면 76종 중 75 통과(v2334 prod 별도 13/13) · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 18장 8.4(8.5/8.5/8.4/8.4/8.2/8.4) · GPT-6 Luna 8.2(8.2/8.6/8.0/8.3/7.8/8.2) · Haiku 5.5 8.0(7.9/8.2/8.0/8.3/7.6/8.0) → 3자 평균 8.2(─0.0 · 목표 8.5까지 −0.3). '
    '배포 main 7d267ee → Vercel index-Czc2og6t.js · gh-pages index-CCl0kEaq.js, 둘 다 0.8.110 (v23.110)·SW moaplan-v23.110. '
    'auth.users 7계정 유지.'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
