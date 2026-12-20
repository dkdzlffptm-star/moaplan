#!/usr/bin/env python3
"""v23.90 회차(round 47) progress.json 갱신 — 9라운드 7차 단위 1,900 + A10 13라운드 1차 180 + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T06:30:00.000Z'  # 15:30 KST
VERSION = '0.8.90 (v23.90)'

per_axis = {'A01': 357, 'A02': 145, 'A03': 133, 'A04': 22, 'A05': 669, 'A06': 195, 'A07': 117, 'A08': 76, 'A09': 96, 'A11': 43, 'A12': 47}
assert sum(per_axis.values()) == 1900
by_family = {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40}
assert sum(by_family.values()) == 180

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.90-r9b7', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 7차(단위) — 9라운드 1~6차(11,400) 제외 잔여 7,668건에서 축별 비례 층화 1,900건(qa-results/round9b7-ids.json, scripts/_pick-round9b7-unit.mjs), 475×4 --only(r9b7-c1~c4). 앱 결함 0. 9라운드 누적 13,300/19,068(잔여 5,768).',
})
d['batches'].append({
    'batch': 'v23.90-a10-r13b1', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 13라운드 1차 — 새 순환(13라운드) 첫 회차. 1,004 풀에서 층화 180건(rls 116·rpc 24·limit 40, qa-results/a10-r13b1-ids.json, scripts/_pick-round13b1.mjs, seed 0x13b1) → 90×2(chunk1·chunk2, --no-cleanup, accounts a10-r13b1-accounts.json) → _a10-cleanup 204×3, auth.users 7 복귀.',
})

d['rounds'].append({
    'round': 47,
    'batch': 'v23.90-r9b7 / a10-r13b1',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b7-ids.json — 19,068(비A10) 풀에서 9라운드 1~6차(11,400, round9b1~round9b6-ids.json)를 제외한 잔여 7,668건에서 축별 비례 층화 1,900건(scripts/_pick-round9b7-unit.mjs) → 475×4 --only(r9b7-c1~c4) → qa-results/round9b7-c1~c4.json (batch v23.90-r9b7-c1~c4). 앱 결함 0. 9라운드 누적 13,300/19,068(잔여 5,768).',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': by_family,
            'files': ['qa-results/a10-r13b1-c1.json', 'qa-results/a10-r13b1-c2.json'],
            'note': 'A10 실서버 13라운드 1차 — 새 순환(13라운드) 첫 회차. 1,004 풀에서 층화 180건(rls 116·rpc 24·limit 40, qa-results/a10-r13b1-ids.json, scripts/_pick-round13b1.mjs) → 90×2(--no-cleanup, accounts a10-r13b1-accounts.json) → _a10-cleanup 204×3 → auth.users 7. 13라운드 누적 180/1,004.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작 확인(보호 7/7) · A10 종료(_a10-cleanup 204×3 → 7) · 라이브 검사 뒤(204 → 7) · directions:live 뒤(204 → 7) · invite 뒤 · 최종 확인(auth.users 7 · 보호 7/7 · 보호 외 0).',
    'ux': "v23.90 — 외부 평가 v23.89 후속 무료 범위 4건: ① 랜드마크 1탭 완료 토스트를 헤더 아래 상단 컴팩트 알약(Toast placement='top' · top calc(env+104px) · rounded-full 12.5px h=35 · 3초 · 탭/키보드(Enter·Space) 닫기 · cursor-pointer · i18n 툴팁 · dismiss 타이머 정리)으로 → 지도 겹침 0 · ② 마이 배너 4줄(128자)→3줄(87자) 슬림화('1/2 백업 저장 → 2/2 Google 로그인 → 복원' · 카카오 한 줄 · 상세는 '저장·백업 안내 다시 보기' 시트) · ③ 후속 안내 중 '이 기기에만 저장' 미니 칩 guest-device-chip(20px·10px·ShieldCheck·after ±12px=44px·누르면 시트) 유지(전체 띠는 계속 숨김) · ④ 외부 지도 길찾기 보이는 30→36px(after ±4px=44px) · 07b 직접 입력 폼 간격 16→14px(space-y-[14px])로 '지도 앱에서 찾기' 해외 안내 줄 잘림 0(390×844 note 689~705 ≤ body 708 = footer 708).",
    'evals': {
        'gemini': 8.0, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 보조 컷 2장(2번째 메시지) + 프롬프트 3,579자 (대화 701b18f7f1235818)',
        'gpt6luna': 7.6, 'claude': 7.1, 'avg': 7.6, 'prev_avg': 7.5,
        'note': 'Gemini Pro 이미지 8.0(7.7/8.2/7.7/7.9/8.0 · 보조 컷 반영 전 1차 7.9) · Duck.ai GPT-6 Luna 텍스트 7.6(7.7/8.3/7.8/7.2/6.9) · Duck.ai Claude Haiku 5.5 텍스트 7.1(7.0/7.5/7.3/7.4/6.5). 3자 평균 7.6(v23.89 7.5 대비 +0.1 — Gemini +0.1, GPT ±0.0, Claude ±0.0). 직전 4건 판정: ①토스트(해소 3/3 · 이미지 실측은 상단 알약이 현지 시각 영역을 살짝 가리는 신규 미세 겹침) ②배너(이미지 해소 · 텍스트 2인 부분) ③미니 칩(해소 3/3) ④길찾기 높이+07b(이미지 실측 해소). 새 후보: 상단 토스트 미세 겹침 · 알약 12.5px/칩 10px 글자·3초 노출 · 게스트 시트 4중 안내 중첩 · 실지도(구글맵) 재측정 · 360×780 실측 확대 · 미반영 2건(본문 단계 번호·복원 미리보기/장소 출처) · 페이월 이용 안내 문구 혼재.',
    },
})

d['note_v2390'] = (
    "v23.90 (0.8.90) — 무료 범위 UX 4건: 랜드마크 완료 토스트 상단 컴팩트 알약(지도 겹침 0·탭/키보드 닫기·i18n 툴팁) · 마이 배너 4줄→3줄 슬림화('1/2 백업 저장 → 2/2 Google 로그인 → 복원'·상세는 시트) · "
    "후속 안내 중 '이 기기에만 저장' 미니 칩 guest-device-chip(20px·누름 44px) 유지 · 외부 지도 길찾기 보이는 30→36px(누름 44px) · 07b 직접 입력 폼 간격 16→14px로 해외 안내 줄 잘림 0. "
    "9라운드 7차 1,900/1,900(누적 13,300/19,068 · 잔여 5,768) · A10 13라운드 1차 180/180(새 라운드 · rls 116·rpc 24·limit 40) · v2390 단위 7/7·화면 17/17·라이브 51/51(게스트 204) · "
    "회귀 단위 57종·화면 누적 55종(v2335~v2390 데모)·v2334 실서버 13/13·directions 26·directions:live 17·invite 47·ui 42·qa 49·pages 44 전부 통과. "
    "Gemini Pro 교차검증 [하] 3건(상단 토스트 키보드 접근성·툴팁 번역, 주석 위치값 불일치 2건)+제안 3건 반영 후 재검증·재배포. "
    "3자 외부 평가 Gemini Pro 이미지 8.0 + GPT-6 Luna 7.6 + Claude Haiku 5.5 7.1 → 평균 7.6(v23.89 7.5, +0.1 · Gemini 8.0 최고). "
    "배포 main f4347a8 → Vercel assets/index-sRlvgr3B.js · gh-pages assets/index-fURhqjaL.js, 둘 다 0.8.90 (v23.90)·SW moaplan-v23.90."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
