#!/usr/bin/env python3
"""v23.87 회차(round 44) progress.json 갱신 — 9라운드 4차 단위 1,900 + A10 12라운드 3차 180 + 3자 외부 평가."""
import json
from pathlib import Path

P = Path('qa-matrix/progress.json')
d = json.loads(P.read_text(encoding='utf-8'))

AT = '2026-12-20T01:50:00.000Z'  # 10:50 KST
VERSION = '0.8.87 (v23.87)'

per_axis = {'A01': 357, 'A02': 147, 'A03': 133, 'A04': 22, 'A05': 669, 'A06': 196, 'A07': 117, 'A08': 75, 'A09': 96, 'A11': 42, 'A12': 46}
assert sum(per_axis.values()) == 1900

d['updated_at'] = AT
d['version'] = VERSION

d['batches'].append({
    'batch': 'v23.87-r9b4', 'size': 1900, 'passed': 1900, 'failed': 0,
    'axes': ['A01', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11', 'A12'],
    'at': AT,
    'note': '9라운드 4차(단위) — 9라운드 1~3차(5,700) 제외 잔여 13,368건에서 축별 비례 층화 1,900건(qa-results/round9b4-ids.json, scripts/_pick-round9b4-unit.mjs), 475×4 --only(r9b4-c1~c4). 앱 결함 0. 9라운드 누적 7,600/19,068, 잔여 11,468.',
})
d['batches'].append({
    'batch': 'v23.87-a10-r12b3', 'size': 180, 'passed': 180, 'failed': 0,
    'axes': ['A10'], 'at': AT,
    'note': 'A10 실서버 12라운드 3차 — 12라운드 1~2차(360) 제외 잔여 644건에서 층화 180건(rls 116·rpc 24·limit 40, qa-results/a10-r12b3-ids.json, 시드 0x12b3), 90+90 두 회차(172s·156s). 게스트 3개 재사용(--no-cleanup) → 종료 시 delete_my_account 204×3, auth.users 7. 12라운드 누적 540/1,004, 잔여 464.',
})

d['rounds'].append({
    'round': 44,
    'batch': 'v23.87-r9b4 / a10-r12b3',
    'at': AT,
    'version': VERSION,
    'unit': {
        'executed': 1900, 'passed': 1900, 'failed': 0, 'per_axis': per_axis,
        'selection': 'qa-results/round9b4-ids.json — 19,068(비A10) 풀에서 9라운드 1~3차(5,700, round9b1/round9b2/round9b3-ids.json)를 제외한 잔여 13,368건에서 축별 비례 층화 1,900건(scripts/_pick-round9b4-unit.mjs) → 475×4 --only 청크(round9b4-c1~c4.json, batch v23.87-r9b4-c1~c4). 9라운드 4차. 9라운드 누적 7,600/19,068, 잔여 11,468.',
    },
    'live': {
        'a10': {
            'executed': 180, 'passed': 180, 'failed': 0,
            'byFamily': {'live.rls': 116, 'live.rpc': 24, 'live.limit': 40},
            'files': ['qa-results/a10-r12b3-c1.json', 'qa-results/a10-r12b3-c2.json'],
            'note': 'A10 실서버 12라운드 3차 — 1,004 풀에서 12라운드 1~2차(360)를 제외한 잔여 644건에서 층화 180건(qa-results/a10-r12b3-ids.json, scripts/_pick-round12b3.mjs, 시드 0x12b3) → 90+90 두 회차(172s·156s, --accounts qa-results/a10-r12b3-accounts.json --no-cleanup) → _a10-cleanup delete_my_account 204×3 → DB 7. 12라운드 누적 540/1,004, 잔여 464.',
        },
    },
    'guests': 'auth.users 7계정 유지(6e6744d7·681900d1·beef658d·2d828ae7·94ca3c8f·8532998f·534ac790) — 회차 시작·A10 종료(204×3)·invite 뒤(204)·directions:live 뒤(204)·라이브 검사 3회 뒤(204)·최종 확인(총 8회 PASS).',
    'ux': "v23.87 — 외부 평가 v23.86 후속 무료 범위 4건: ① ProModal '자세한 이용 안내' 불릿 7줄 → 가격·자동 갱신 없음 / 환불·플랫폼 / 데이터·복원 3묶음(pro-terms-groups, 12px/18px, 굵은 라벨, 약관 사실·3,900원 1회 계약 유지, 펼침 h 304→244px@390 · 280px@360). ② GuestSaveSheet 첫 화면 액션 단일화: 백업 확인 전 로그인 영역을 닫힌 details(guest-sheet-login-fold, summary '로그인 — 백업 파일을 저장한 뒤에 눌러요', 36px)로 접고 주 버튼 '백업 파일로 저장하러 가기'(primary) 하나만, 바로 아래 guest-sheet-backup-status(data-state none/unconfirmed/done · role=status)로 저장 전→확인 전→'백업 저장 확인됨' 표시; backupConfirmed 뒤 접기 사라지고 Google btn-primary primary. 라이브 h 577→503px·스크롤 0. ③ 빈 일정 랜드마크 1탭 뒤 다음 행동 안내(landmark-next-action): '지도에 1번 핀이 찍혔어요' + [지도 보기](showMap→지도 동선으로 rAF×2 후 scrollIntoView) · [다음 장소 추가](PlaceSheet) · [닫기 30×30], Day·일정 변경 시 초기화(교차검증 [중] 반영). ④ RouteMap 지도 안내 펼침 각주 통일: 13px 회색 상자 → 12px ink-mute map-note-footnotes(기본 줄 + 4km/h 어림값 한 묶음, 상자 제거, map-note 208→182px), 배지 근거 4종·한계 줄 유지. Gemini Pro 교차검증 실제 결함 2건([중] landmarkFollowUp 미초기화 · [하] 접기 요약 문구/truncate) + 제안 3건(role=status · 닫기 30×30 · rAF) 반영 후 재배포.",
    'evals': {
        'gemini': 7.5, 'gemini_model': 'Google AI Pro 계정 · 브라우저 gemini.google.com · 헬륨 모드 · 이미지 10장(390px 1x) + 프롬프트 3,489자 (대화 d02e7d28ec4061f0)',
        'gpt6luna': 7.3, 'claude': 7.4, 'avg': 7.4, 'prev_avg': 7.2,
        'note': 'Gemini Pro 이미지 7.5(7.7/8.0/7.6/7.1/7.2) · Duck.ai GPT-6 Luna 텍스트 7.3(7.5/8.0/7.0/7.0/6.5) · Duck.ai Claude Haiku 5.5 텍스트 7.4(7.5/8.0/7.0/8.0/6.5). 3자 평균 7.4(v23.86 7.2 대비 +0.2 — Gemini ±0.0, GPT −0.2, Claude +0.9). 직전 4건 판정: ① 페이월 3묶음 해소(이미지 1·텍스트 1 해소, 1 판단 불가) · ② 게스트 시트 단일화 해소(동일) · ③ 랜드마크 다음 행동 판단 불가~부분(클릭 전 컷) · ④ 보류 항목 전원 미해소(보류 유지).',
    },
})

d['note_v2387'] = (
    "v23.87 (0.8.87) — 무료 범위 UX 4건: 페이월 '자세한 이용 안내' 불릿 7줄 → 3묶음 압축(244px) · "
    "게스트 시트 첫 화면 액션 단일화(로그인 접기 + 백업 상태 표시, 라이브 577→503px) · 빈 일정 랜드마크 1탭 뒤 다음 행동 안내(지도에 1번 핀 + 지도 보기·다음 장소 추가·닫기) · 지도 안내 펼침 각주 12px 통일(208→182px). "
    "9라운드 4차 1,900/1,900(누적 7,600/19,068) · A10 12라운드 3차 180/180(누적 540/1,004) · v2387 단위 6/6·화면 15/15·라이브 46/46(게스트 204) · "
    "회귀 단위 54종·화면 52종·directions 26·ui 42·qa 49·invite 47·pages 44·v2334 13·directions:live 17 전부 통과. "
    "Gemini Pro 교차검증 실제 결함 2건([중] Day·일정 변경 시 landmarkFollowUp 미초기화, [하] 접기 요약 문구·truncate) + 제안 3건 반영 후 재배포. "
    "3자 외부 평가 Gemini Pro 이미지 7.5 + GPT-6 Luna 7.3 + Claude Haiku 5.5 7.4 → 평균 7.4(v23.86 7.2, +0.2). "
    "배포 main b7456dd → Vercel assets/index-CT87-Axp.js · gh-pages assets/index-CBsYZhXN.js, 둘 다 0.8.87 (v23.87)·SW moaplan-v23.87."
)

P.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
print('progress updated: rounds', len(d['rounds']), 'batches', len(d['batches']), 'version', d['version'])
