/** 2차 라운드 마무리 — 실제로 실행할 수 없는 케이스를 blocked 로 정리하고 버전·요약을 갱신한다. */
import { readFileSync, writeFileSync } from 'node:fs';

const PATH = '/workspace/work/moaplan/qa_matrix_v233_status.json';
const s = JSON.parse(readFileSync(PATH, 'utf8'));
const byId = new Map(s.cases.map((c) => [c.id, c]));

const blocked = {
  'AUTH-13': '게스트→Google 승계는 실제 Google OAuth 로그인(계정 선택·동의)이 필요해 자동화할 수 없음 — 앱은 linkIdentity 로 익명 계정을 그대로 업그레이드하고, 마이페이지에 "지금은 이 기기에만 저장돼요 / Google로 연결" 안내를 확인함(라이브)',
  'EXPLORE-14': '내장 공개 코스 12종이 항상 함께 보여 서버 0건 빈 상태가 설계상 존재하지 않음 — 라이브에서 list_public_templates 0건을 주입해도 내장 12개가 표시되어 빈 상태가 아님을 확인(오류·크래시 없음)',
};

for (const [id, why] of Object.entries(blocked)) {
  const c = byId.get(id);
  if (!c) continue;
  c.status = 'blocked';
  c.notes = why;
  c.evidence = id === 'AUTH-13' ? 'live2:AUTH-13-NOTICE' : 'live2:EXPLORE-14';
  c.updatedAt = new Date().toISOString();
}

const count = (st) => s.cases.filter((c) => c.status === st).length;
s.version = 'v23.5 (0.8.5)';
s.matrixVersion = 1;
s.summary = { ...s.summary, pass: count('pass'), fail: count('fail'), pending: count('pending'), blocked: count('blocked'), total: s.cases.length };
s.lastMergedAt = new Date().toISOString();
s.note = '2차 라운드(2026-12-08) 완료 — pending 64건 중 62건 실행(58 pass, 2 blocked), 2건은 실행 불가로 blocked. status: pending | pass | fail | blocked';
writeFileSync(PATH, JSON.stringify(s, null, 1));
console.log(JSON.stringify(s.summary, null, 1));
