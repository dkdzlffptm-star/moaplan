#!/usr/bin/env python3
"""v23.95 회차(round 52) progress.json 갱신 — 단위 10라운드 2차 1,900(누적 3,800/19,068) + A10 14라운드 1차 180(14라운드 180/1,004) + 외부 평가(Gemini Pro 1차 8.0 · Duck.ai 2인 미실시)."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T16:10:00.000Z'  # 2026-12-21 01:10 KST
VERSION = '0.8.95 (v23.95)'

pick = json.loads(Path('qa-results/round10b2-ids.json').read_text(encoding='utf-8'))
per_axis = {k: v['picked'] for k, v in pick['per'].items()}
assert sum(per_axis.values()) == 1900, per_axis
by_family = {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}
assert sum(by_family.values()) == 180

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.95-r10b2', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': list(per_axis.keys()),
    'at': AT,
    'note': '단위 10라운드 2차 — 10라운드 1차(round10b1 1,900)를 제외한 잔여 17,168에서 축별 비례 층화 1,900건(seed 0x10b2 · qa-results/round10b2-ids.json, scripts/_pick-round10b2-unit.mjs, 겹침 0), 475×4 --only(r10b2-c1~c4). 앱 결함 0. 10라운드 누적 3,800/19,068.',
})
d['batches'].append({
    'batch': 'v23.95-a10-r14b1', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 14라운드 1차 — 1,004 풀 새 순환(seed 0x14b1 · rls 116·rpc 24·limit 40 · qa-results/a10-r14b1-ids.json, scripts/_pick-round14b1.mjs) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r14b1-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀. 14라운드 누적 180/1,004.',
})

d['rounds'].append({
    'round': 52,
    'batch': 'v23.95-r10b2 / a10-r14b1',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round10b2-ids.json — 10라운드 1차(1,900) 제외 잔여 17,168에서 축별 비례 층화 1,900건(scripts/_pick-round10b2-unit.mjs · seed 0x10b2 셔플 · 1차와 겹침 0) → 475×4 --only(r10b2-c1~c4) → qa-results/round10b2-c1~c4.json (batch v23.95-r10b2-c1~c4). 앱 결함 0. 10라운드 누적 3,800/19,068.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r14b1-c1.json', 'qa-results/a10-r14b1-c2.json'],
            'note': 'A10 실서버 14라운드 1차 — 1,004 풀 새 순환 1차 180건(stratified rls 116·rpc 24·limit 40, qa-results/a10-r14b1-ids.json, scripts/_pick-round14b1.mjs) → 90×2(--no-cleanup, accounts a10-r14b1-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 14라운드 누적 180/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 7 · A10 종료(_a10-cleanup 204×3 → 7) · v2334 뒤(7) · 라이브 검사 뒤(게스트 정리 204 → 7) · directions:live 뒤(204 → 7) · invite 뒤(204×4 · 안전망 0) · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.95 — 외부 평가 v23.94 후속 무료 범위 후보 6건: ① 게스트 띠·미니 칩 탭 → 저장·백업 시트 직행(PlanScreen saveInfoFromStrip + GuestSaveSheet reason 'strip' · 첫 문장 '로그인 전, 백업 파일을 먼저 받아 두세요' · data-nudge='strip' · 시트 411px · 띠 11px·미니 칩 12px) · ② 페이월 상단 요약 압축(배지 mb-1·소개/무료 한도 leading-snug·무료 한도 상자 py-0·옵션 py-1.5·예시/경계 mt-0.5·기준 줄 py-[2px]·격자 gap-y-[3px]·칸 h-6=24px) + 기준 줄 '지금은 베타 무료 체험 중 (정식 출시 전까지)' / '정식 출시 후 유료 전환 예정 · 출시 일정 미정' + 약관 '지금 (베타)'·FAQ 베타 기간 문장 + 무료 한도 문단에 '포토북은 일정당 30장까지 무료예요' · ③ 최소 12px·대비: 07b place-cost-hint 12px leading-[15px] ink-soft(390/360 한 줄), RouteMap 지도 각주 4곳+누락 안내 ink-mute→ink-soft, 08 라벨 12px ink-soft, FAQ 답변 12px ink-soft · ④ 05h 밀도·힌트·motion-reduce: toast-first-hint top 42→38px·10→11.5px·py-[1.5px], html[data-top-toast='hint'] spacer 60→56px, FAQ 에 알림(토스트) 조작법 문답(ko/en), src tsx animate-spin 29곳 전부 motion-reduce:animate-none.",
    'evals': {
        'gemini': 8.0,
        'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) 1차 + 프롬프트 3,685자 (대화 70298a0e3b4b5dde · 보조 컷 4장은 브라우저 사용량 소진 energy_exhausted 로 2번째 메시지 미첨부)',
        'gpt6luna': None, 'claude': None, 'avg': 8.0, 'prev_avg': 7.8,
        'note': 'Gemini Pro 이미지 10장 1차 8.0(8.1/8.3/7.9/7.7/8.0/8.0 · 직전 v23.94 1차 10장 8.1 → 최종 8.2). Duck.ai GPT-6 Luna·Claude Haiku 5.5 는 Gemini 이미지 세션 뒤 브라우저 사용량 소진(energy_exhausted)으로 이번 회차 미실시 → 3자 평균 대신 Gemini 단독 8.0(조건 다름, 직전 3자 평균 7.8 과 직접 비교 보류). 직전 후보 6건(Gemini 판정): ① 베타 종료 시점 반영 확인 · ② 게스트 백업 띠 직행 부분 확인(정적 캡처로 탭 미검증) · ③ 최소 12px 부분 확인(03/03c 각주 대비 확인, 07b·08·FAQ 컷 미첨부) · ④ 05h 밀도 반영 확인(보통 · 힌트 알약 붙음) · ⑤ 페이월 압축 반영 확인 · ⑥ 무료 한도 일관성 반영 확인. 새 후보: 06a 마이 경고 카드 버튼 우선순위 통일 · 05h 토스트 힌트 알약 경량화 · 지도 로딩 중 체감(기본 지도로 바로 보기) · 페이월 포토북 행 격자 리듬 · 평가 세트에 백업 띠·FAQ 컷 보강. 조건: 구글맵 데모 키 한도 소진 — 05h 로딩(알약·스피너)·03/03c OSM 폴백 실측.',
    },
})

d['note_v2395'] = (
    "v23.95 (0.8.95) — 무료 범위 UX 4묶음(후보 6건)+교차검증: 게스트 띠·미니 칩 탭 → 저장·백업 시트 직행('strip' · '로그인 전, 백업 파일을 먼저 받아 두세요' · 띠 11px·칩 12px) · "
    "페이월 상단 요약 압축(격자 24px)+기준 줄 '정식 출시 전까지/출시 일정 미정'+약관·FAQ 베타 기간 문장+무료 한도에 포토북 30장 · "
    "07b 원화 안내 12px · 지도 각주 4곳 ink-soft · 08 라벨·FAQ 답변 12px ink-soft · 토스트 힌트 38px 아래 11.5px·spacer 56px · FAQ 알림(토스트) 문답 · animate-spin 29곳 motion-reduce:animate-none. "
    "단위 10라운드 2차 1,900/1,900(잔여 17,168 · 475×4 · 누적 3,800/19,068) · A10 14라운드 1차 180/180(90×2 · 14라운드 180/1,004). "
    "v2395 단위 8/8·화면 21/21·라이브 59/59(게스트 204 · DB 7) · 회귀 단위 62종·화면 60종(v2335~v2395 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과 · build:demo 복원. "
    "Gemini Pro 교차검증 [상]0/[중]0/[하]0 — 배포 가능(제안 1건 주석 현행화). "
    "외부 평가 Gemini Pro 이미지 10장 1차 8.0(8.1/8.3/7.9/7.7/8.0/8.0 · 보조 컷 4장 미첨부) · Duck.ai 2인 미실시(브라우저 사용량 소진 energy_exhausted) — 단독 8.0, 직전 3자 평균 7.8·Gemini 최종 8.2 와 조건 다름. "
    "배포 main f45408a → Vercel assets/index-C090TcfW.js · gh-pages 53d8575 assets/index-CRsKdsI3.js, 둘 다 0.8.95 (v23.95)·SW moaplan-v23.95."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
