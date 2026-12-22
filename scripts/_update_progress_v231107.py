#!/usr/bin/env python3
"""v23.107 회차(round 64) progress.json 갱신 — 12라운드 3차 단위 1,900(12r1·r2 제외 잔여 18,637 비례 층화 · 475×4) +
A10 16라운드 2차 180(rls 116·rpc 24·limit 40 · 16라운드 누적 360/1,004) + 3자 외부 평가(Gemini Pro 이미지 17장 8.4 · GPT-6 Luna 8.2 · Haiku 5.5 7.7 → 평균 8.1)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-22T09:55:00.000Z'  # 2026-12-22 18:55 KST
VERSION = '0.8.107 (v23.107)'

r12 = json.loads(Path('qa-results/round12b3-ids.json').read_text(encoding='utf-8'))
per_axis = {k: (v['picked'] if isinstance(v, dict) else v) for k, v in r12['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
assert r12['pool_total'] == 18637, r12['pool_total']
a10 = json.loads(Path('qa-results/a10-r16b2-ids.json').read_text(encoding='utf-8'))
by_family = a10['per_counts']
assert sum(by_family.values()) == 180 and by_family == {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}, by_family

d['updated_at'] = AT
d['version'] = VERSION

d['axes']['A10']['batches'].append({
    'batch': 'v23.107-a10-r16b2', 'count': 180, 'passed': 180, 'failed': 0, 'at': AT,
    'note': 'A10 실서버 16라운드 2차 — 16라운드 1차(v23.106-a10-r16b1 180) 제외 잔여 824에서 층화 180(live.rls 116·live.rpc 24·live.limit 40 · seed 0x16b2 · qa-results/a10-r16b2-ids.json · scripts/_pick-round16b2.mjs · 90+90 두 회차 185s·146s · --accounts a10-r16b2-accounts.json --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep → 7). 16라운드 누적 360/1,004.',
})

d['batches'].append({
    'batch': 'v23.107-r12b3', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': sorted(per_axis.keys()), 'at': AT,
    'note': '12라운드 3차(단위) — 12라운드 1차 v23.105-r12b1 + 2차 v23.106-r12b2 합 3,800 제외 잔여 18,637(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b3 · qa-results/round12b3-ids.json · scripts/_pick-round12b3-unit.mjs · 1·2차 겹침 0), 475×4 --only. per_axis: ' + ', '.join(f'{k} {v}' for k, v in per_axis.items()) + '. 앱 결함 0.',
})
d['batches'].append({
    'batch': 'v23.107-a10-r16b2', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 16라운드 2차(180 · rls 116·rpc 24·limit 40 · 90+90). 16라운드 누적 360/1,004. _a10-cleanup 204×3 + verify:accounts --sweep → auth.users 7.',
})

d['rounds'].append({
    'round': 64,
    'batch': 'v23.107-r12b3 / a10-r16b2',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': '12라운드 3차 — 12라운드 1차(v23.105-r12b1 1,900)+2차(v23.106-r12b2 1,900) 제외 잔여 18,637 풀(A01~A09·A11~A13)에서 축별 비례 층화 1,900건(seed 0x12b3 · qa-results/round12b3-ids.json · scripts/_pick-round12b3-unit.mjs · 1·2차 겹침 0) → 475×4 청크(round12b3-c1~c4.json · qa-results/_round12b3-c1~c4.log · 전부 통과). 누적 23,441/23,441(100%) 유지.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r16b2-c1.json', 'qa-results/a10-r16b2-c2.json'],
            'note': 'A10 실서버 16라운드 2차 — 16r1 제외 잔여 824에서 층화 180(rls 116·rpc 24·limit 40 · seed 0x16b2). 90+90 두 회차(185s·146s, accounts a10-r16b2-accounts.json · --no-cleanup → _a10-cleanup 204×3 + verify:accounts --sweep). 16라운드 누적 360/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지 — 회차 시작 7 · A10 16r2 게스트 3 생성·재로그인 → _a10-cleanup 204×3 → verify:accounts --sweep → 7 · 16:29 라이브 프로브 게스트 1 잔존(38bc45e4) → verify:accounts --sweep → 7 · v23107 라이브 검사 3회(게스트 1 생성→delete_my_account 204 ×3) → 7 · directions:live 17/17(204) → 7 · verify:invite 47/47 → 7 · 최종 verify:accounts 7.',
    'ux': 'v23.107 — v23.106 3자 평가 후보 반영(무료 범위): ① 05c 견본 리포트 하단 무료 반복 정리 — "지금은 전부 무료예요 · 팀 패스(지금 무료 · 베타)에서 내 일정으로 이 모양을 만들 수 있어요."(47자) → "베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요."(39자 · en "During the beta, turn on Team Pass to make this from your own plan.") ② 모달 backdrop 딤 대비 강화 — Modal 오버레이 50→60% · Sheet 45→55% + backdrop-blur 2px (실측 rgba(11,18,32,0.6/0.55) + blur(2px)) ③ 00-home 360×800 오사카 카드 배지 정렬 — PlanCard 에만 max-[380px]:gap-1 / gap-x-1 (360: 투표 0·일행 0 한 줄 · 예시 메타 첫 줄 · 카드 162.8→124px · 390 픽셀 diff 0). 교차검증(gemini-ask · diff 7파일 +23/−13 · 3.8-flash 503×3 → 3.5-flash-lite 대체) [상]0/[중]0/[하]0. 구계약 갱신(버전 리터럴 96파일 · 05c 하단 문구 15파일 · 이스케이프 버전 7파일). 구글맵 데모 키 17시경 일시 회복 → 데모 폴백 전제 검사 6종(v2379·v2385~2387·v2393·v2394)에 구글 지도 요청 차단 보강. 라이브 ⑤f 토스트 대기 3→6초 보강.',
    'evals': {
        'gemini': 8.4,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 17장(고정 10 + 보조 5 + 360×800 2) — 10장 8.3 → 17장 최종 8.4 (대화 50087aba36a050a9 · 8.4/8.7/8.3/8.4/8.2/8.4).',
        'gemini_first': 8.3,
        'gpt6luna': 8.2,
        'claude': 7.7,
        'avg': 8.1,
        'prev_avg': 8.2,
        'note': '3자 전원 실시 — Gemini Pro 이미지 17장 최종 8.4(8.4/8.7/8.3/8.4/8.2/8.4 · ▼0.0). Duck.ai GPT-6 Luna 텍스트 8.2(8.2/8.6/8.0/8.3/7.7/8.2 · ▼0.0). Duck.ai Claude Haiku 5.5 텍스트 7.7(7.6/8.3/7.8/8.0/7.0/7.7 · ▼0.3). 3자 평균 8.1(▼0.1 · 목표 8.5까지 −0.4). 후보 3건 판정: ① 완료 ② 부분 개선(잔상 남음 → 딤 65~70%/blur 4~6px) ③ 완료. Gemini 새 후보: 05c CTA 무료로 써 보기→페이월 용어 통일 · 모달 딤·블러 미세 상향 · 지도 하단 안내 1줄 압축. 외부 API: 구글맵 데모 키 17시경 잠시 회복 후 라이브 검사가 다시 소진(quotaHit=true · 캡처 OSM 폴백) · Open-Meteo 200 정상(현지 11° → 추천 묶음 0 · 날씨 카드 숨김 정상).',
    },
})

d['note_v231107'] = (
    'v23.107 (0.8.107) — v23.106 평가 후보 무료 범위 UX + 교차검증 반영: ① 05c 견본 리포트 하단 무료 반복 정리(47→39자 · "베타 기간 중 팀 패스를 켜면 내 일정으로 이 모양을 만들 수 있어요." · 영문 동기화) · '
    '② 모달 backdrop 딤 대비 강화(Modal 50→60% · Sheet 45→55% + backdrop-blur 2px) · '
    '③ 00-home 360×800 오사카 카드 배지 정렬(PlanCard ≤380px gap-1 · gap-x-1 · 360 카드 162.8→124px · 390 픽셀 diff 0). '
    '교차검증(gemini-ask · diff 7파일 +23/−13 · gemini-3.5-flash-lite 대체) [상]0/[중]0/[하]0. '
    '12라운드 3차 단위 1,900/1,900(1·2차 3,800 제외 잔여 18,637 비례 층화 · 475×4 · 누적 23,441/23,441) · A10 16라운드 2차 180/180(rls 116·rpc 24·limit 40 · 누적 360/1,004). '
    'v23107 단위 5/5 · 화면 9/9 · 라이브 103/103(게스트 204 · quotaHit=true) · 회귀 단위 74종 실패 0 · 화면 72/72 · v2334 13/13 · directions 26/26 · directions:live 17/17 · invite 47/47 · ui 42/0 · qa 49/49 · pages 44/44. '
    '구글맵 데모 키 17시경 잠시 회복 → 폴백 전제 데모 검사 6종(v2379·v2385~2387·v2393·v2394) 요청 차단 보강 · 라이브 ⑤f 토스트 대기 3→6초 보강. '
    '3자 외부 평가: Gemini Pro 이미지 17장 8.4(8.4/8.7/8.3/8.4/8.2/8.4) · GPT-6 Luna 8.2(8.2/8.6/8.0/8.3/7.7/8.2) · Haiku 5.5 7.7(7.6/8.3/7.8/8.0/7.0/7.7) → 3자 평균 8.1(▼0.1 · 목표 8.5까지 −0.4). '
    '배포 main e71a9a0 → Vercel index-BgGf0SN8.js · gh-pages index-X8BtjsrE.js, 둘 다 0.8.107 (v23.107)·SW moaplan-v23.107. '
    'auth.users 7계정 유지(중간 잔존 1건 sweep).'
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: total', d['total'], 'rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
