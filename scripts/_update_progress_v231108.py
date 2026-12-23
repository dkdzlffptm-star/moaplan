#!/usr/bin/env python3
"""v23.108 회차(round 65) progress.json 갱신 — 12라운드 4차 단위 1,900(12r1~3 제외 잔여 16,737 비례 층화 · 475×4) +
A10 16라운드 3차 180(rls 116·rpc 24·limit 40 · 16라운드 누적 540/1,004) + 3자 외부 평가(Gemini Pro 이미지 17장 8.3 · GPT-6 Luna 8.2 · Haiku 5.5 7.4 → 평균 8.0)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-22T14:50:00.000Z'  # 2026-12-22 23:50 KST
VERSION = '0.8.108 (v23.108)'

r12 = json.loads(Path('qa-results/round12b4-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 16737, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r16b3-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.107-a10-r16b2', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 16라운드 2차 — 16라운드 1차(v23.106-a10-r16b1 180) 제외 잔여 824에서 층화 180(live.rls 116·live.rpc 24·live.limit 40 · seed 0x16b2 · qa-results/a10-r16b3-ids.json · scripts/_pick-round16b2.mjs · 90+90 두 회차 185s·146s · --accounts a10-r16b2-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 16라운드 누적 360/1,004.',
})

d['batches'].append({
    'batch': 'v23.108-r12b4', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 4차(단위) — 12라운드 1~3차(r12b1·r12b2·r12b3 합 5,700) 제외 잔여 16,737(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b4 · qa-results/round12b4-ids.json · scripts/_pick-round12b4-unit.mjs · 1~3차 겹침 0), 475×4 --only. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.108-a10-r16b3', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 16라운드 3차(180 · rls 116·rpc 24·limit 40 · 90+90). 16라운드 누적 540/1,004. _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 65,
    'batch': 'v23.108-r12b4 / a10-r16b3',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 4차 — 12라운드 1~3차(r12b1·r12b2·r12b3 합 5,700) 제외 잔여 16,737 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b4 · qa-results/round12b4-ids.json · scripts/_pick-round12b4-unit.mjs · 1~3차 겹침 0) → 475×4 청크(round12b4-c1~c4.json · qa-results/_round12b4-c1~c4.log · 전부 통과). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r16b3-c1.json', 'qa-results/a10-r16b3-c2.json'],
            'note': 'A10 실서버 16라운드 3차 — 16r1·r2(각 180) 제외 잔여 644에서 층화 180(rls 116·rpc 24·limit 40 · seed 0x16b3). 90+90 두 회차(180s·149s, accounts a10-r16b3-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 16라운드 누적 540/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 16r3 게스트 3 생성·재로그인 → _a10-cleanup 204×3 → verify:accounts → 7 · v23108 라이브 검사(게스트 1→delete_my_account 204) → 잔존 1(8600af9d · 23:25 생성) → verify:accounts --sweep → 7 · directions:live 17/17(204) → 7 · verify:invite 47/47 → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.108 — v23.107 3자 평가 후보 반영(무료 범위): ① 05c 견본 모달 CTA 용어 통일 — "무료로 써 보기" → "결제 없이 30일 체험 켜기"(en "Start the 30-day trial" · 페이월 CTA 와 같은 용어 · 390/360 한 줄 h=40) ② 모달·시트 backdrop 딤·블러 한 상향 — Modal /60→/70 · Sheet /55→/65 · backdrop-blur 2px→4px (실측 rgba(11,18,32,0.7/0.65) + blur(4px)) ③ 국내 OSM 폴백 지도 하단 안내 1줄 압축 — 고지(13px)+지도 안내 토글+출처 배지를 한 상자 한 줄로(mapMetaHead 상수 · flex-wrap · max-[380px] 간격 보정), 파란 구글맵 동선 버튼은 해외 폴백 전용(fallbackRouteOnly), 길찾기는 외부 지도 길찾기 알약 36px · map-note 119→91px(펼침 124px) · 390/360 동일 · 누름 띠 mb-2.5 로 분리(겹침 0). 교차검증(gemini-ask · diff 7파일 +126/−116 · 3.8-flash 503×3 → 3.5-flash-lite 대체) [상]0/[중]0/[하]0. 구계약 갱신(버전 리터럴 109스크립트 · CTA 4파일 · 딤 3파일 · 지도 폴백 화면 4파일·단위 8파일).',
    'evals': {
        'gemini': 8.3,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 17장(고정 10 + 보조 5 + 360×800 2) — 10장 8.3 → 17장 최종 8.3 (대화 98bc792648c4b550 · 8.4/8.6/8.4/8.1/8.1/8.3).',
        'gemini_first': 8.3,
        'gpt6luna': 8.2,
        'claude': 7.4,
        'avg': 8.0,
        'prev_avg': 8.1,
        'note': '3자 전원 실시 — Gemini Pro 이미지 17장 최종 8.3(8.4/8.6/8.4/8.1/8.1/8.3 · ▼0.1). Duck.ai GPT-6 Luna 텍스트 8.2(8.0/8.6/8.2/8.3/7.8/8.2 · ▼0.0). Duck.ai Claude Haiku 5.5 텍스트 7.4(7.0/8.0/7.5/8.0/6.5/7.4 · ▼0.3). 3자 평균 8.0(▼0.1 · 목표 8.5까지 −0.5). 후보 3건 판정: ① 완료(용어 통일 확인) ② 완료(잔상 사실상 제거) ③ 완료(1줄 압축·중복 버튼 제거). Gemini 새 후보: 05b-360 하단 노란 알약 2줄 → 1줄 · 03c 펼침 OSM 표기 중복 · 06b 백업 카드·게스트 시트 안내 중복. Haiku 제안: 폴백 이유 한 줄. 외부 API: 구글맵 데모 키 일일 한도 소진 지속(미회복 · 캡처 OSM 폴백) · Open-Meteo 200 정상.',
    },
})

d['note_v231108'] = (
    'v23.108 (0.8.108) — v23.107 평가 후보 무료 범위 UX + 교차검증 반영: ① 05c 견본 모달 CTA 용어 통일("무료로 써 보기" → "결제 없이 30일 체험 켜기" · en 동기화 · 390/360 한 줄 h=40) · '
    '② 모달·시트 딤·블러 한 상향(Modal 60→70% · Sheet 55→65% + backdrop-blur 2→4px) · '
    '③ 국내 OSM 폴백 지도 하단 안내 1줄 압축(고지+지도 안내 토글+출처 배지 한 상자 · mapMetaHead 상수 · flex-wrap+max-[380px] · 파란 구글맵 버튼은 해외 폴백 전용 · map-note 119→91px · 펼침 124px · 누름 띠 겹침 0). '
    '교차검증(gemini-ask · diff 7파일 +126/−116 · gemini-3.5-flash-lite 대체) [상]0/[중]0/[하]0. '
    '12라운드 4차 단위 1,900/1,900(1~3차 5,700 제외 잔여 16,737 비례 층화 · 475×4 · 누적 23,441/23,441) · A10 16라운드 3차 180/180(rls 116·rpc 24·limit 40 · 누적 540/1,004). '
    'v23108 단위 5/5 · 화면 10/10 · 라이브 103/103(게스트 204 · quotaHit=true) · 회귀 단위 75종 실패 0 · 화면 73/73 · v2334 13/13 · directions PASS 0 FAIL · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '3자 외부 평가: Gemini Pro 이미지 17장 8.3(8.4/8.6/8.4/8.1/8.1/8.3) · GPT-6 Luna 8.2(8.0/8.6/8.2/8.3/7.8/8.2) · Haiku 5.5 7.4(7.0/8.0/7.5/8.0/6.5/7.4) → 3자 평균 8.0(▼0.1 · 목표 8.5까지 −0.5). '
    '배포 main 16d4c2c → Vercel index-CvxbGRU4.js · gh-pages index-C8J4Xc4n.js, 둘 다 0.8.108 (v23.108)·SW moaplan-v23.108. '
    'auth.users 7계정 유지(라이브 검사 후 잔존 익명 1건 sweep).'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
