import { readFileSync, writeFileSync } from 'node:fs';

let s = readFileSync('scripts/v2377-live-shots.mjs', 'utf8');
const rep = (a, b) => {
  if (!s.includes(a)) throw new Error('anchor missing: ' + a.slice(0, 80));
  s = s.split(a).join(b);
};

rep("const OUT = path.join(ROOT, 'qa-results', 'v2377-live');", "const OUT = path.join(ROOT, 'qa-results', 'v2378-live');");
rep("const ONE = path.join(ROOT, 'qa-results', 'v2377-live-1x');", "const ONE = path.join(ROOT, 'qa-results', 'v2378-live-1x');");
rep(' * v23.77 라이브 검사 (Vercel 390×844) — 배포본이 v23.76 인지 실측하고, 평가용 화면을 촬영한다.',
    ' * v23.78 라이브 검사 (Vercel 390×844) — 배포본이 v23.78 인지 실측하고, 평가용 화면을 촬영한다.');
rep(' *   npm run v2377-live-shots', ' *   npm run v2378-live-shots');
rep('console.log(`\\n==== v23.76 라이브', 'console.log(`\\n==== v23.78 라이브');

/* ④-d 0 상태 힌트 색 */
rep("    const zeroOk = zeroes.length === 0 || zeroes.every((zb) => /^(투표 0|일행 0)$/.test(zb.text) && zb.fs === 11.5 && /139, 149, 161/.test(zb.color) && zb.right <= 390);\n    rec(\n      '④-d 라이브 홈 — 0 상태 흐린 보조 힌트(투표 0·일행 0 · 11.5px ink-mute) · 넘침 0',",
    "    const zeroOk = zeroes.length === 0 || zeroes.every((zb) => /^(투표 0|일행 0)$/.test(zb.text) && zb.fs === 11.5 && /78, 89, 104/.test(zb.color) && zb.right <= 390);\n    rec(\n      '④-d 라이브 홈 — 0 상태 흐린 보조 힌트(투표 0·일행 0 · 11.5px ink-soft) · 넘침 0',");

/* ⑤c Day 탭 안내 줄 제거 → 빈 카드 설명 흡수 */
const guideStart = s.indexOf("  rec(\n    '⑤c 라이브 빈 일정 — Day 탭 바로 아래 마이크로 안내");
const guideEnd = s.indexOf("  const fiveChips = [cta.memo, cta.map, cta.course, cta.invite, cta.poll].filter(Boolean);");
if (guideStart < 0 || guideEnd < 0) throw new Error('guide block anchors missing');
const guideBlock = `  const emptyCardText = await p.evaluate(() => (document.querySelector('.empty-art')?.innerText ?? '').replace(/\\s+/g, ' ').trim());
  rec(
    '⑤c 라이브 빈 일정 — Day 탭 안내 줄 제거(v23.78) · 빈 카드 설명에 날짜별 시간순 타임라인 흡수 · 흐름 캡션 ink-soft · 게스트 한 줄 · 넘침 0',
    cta.guide === null && /날짜별 시간순 타임라인/.test(emptyCardText) && cta.flow?.fs === 11.5 && cta.flow?.color === 'rgb(78, 89, 104)' && cta.flow?.bg === 'rgba(0, 0, 0, 0)' && (cta.flow?.h ?? 99) <= 26 && (cta.flow?.bottom ?? 9999) <= (cta.add?.top ?? 0) &&
      /^로그인 없이 바로 시작 — 이 기기에 저장돼요$/.test(cta.note?.text ?? '') && (cta.note?.h ?? 99) <= 20 && cta.scrollW <= 390,
    \`guide=\${cta.guide ? '있음' : '없음'} · flow fs=\${cta.flow?.fs} \${cta.flow?.color} bg=\${cta.flow?.bg} h=\${cta.flow?.h} · note h=\${cta.note?.h} \"\${cta.note?.text}\" · card \"\${emptyCardText.slice(0, 46)}\"\`,
  );
`;
s = s.slice(0, guideStart) + guideBlock + s.slice(guideEnd);

/* ⑤d flow 색 확인 */
rep("    Boolean(cta.flow) && cta.flow?.text === '장소 추가 → 지도 핀 → N빵 정산' && cta.flow?.fs === 11.5 && (cta.flow?.h ?? 99) <= 26 && (cta.flow?.right ?? 999) <= 390 && cta.scrollW <= 390,\n    cta.flow ? `\"${cta.flow.text}\" fs=${cta.flow.fs} h=${cta.flow.h} right=${cta.flow.right}` : '흐름 줄 없음',",
    "    Boolean(cta.flow) && cta.flow?.text === '장소 추가 → 지도 핀 → N빵 정산' && cta.flow?.fs === 11.5 && cta.flow?.color === 'rgb(78, 89, 104)' && cta.flow?.bg === 'rgba(0, 0, 0, 0)' && (cta.flow?.h ?? 99) <= 26 && (cta.flow?.right ?? 999) <= 390 && cta.scrollW <= 390,\n    cta.flow ? `\"${cta.flow.text}\" fs=${cta.flow.fs} ${cta.flow.color} bg=${cta.flow.bg} h=${cta.flow.h} right=${cta.flow.right}` : '흐름 줄 없음',");

/* ⑦-c/d: Google 주 버튼(btn-primary) 전환 · 백업 보조 */
const gStart = s.indexOf("  const googleEmph = await p.evaluate(() => {");
const gEnd = s.indexOf("  await p.screenshot({ path: path.join(SRC, '05g-guest-sheet-confirmed.png') });");
if (gStart < 0 || gEnd < 0) throw new Error('google emphasis anchors missing');
const gBlock = `  const emphAfter = await p.evaluate(() => {
    const one = (id) => { const el = document.querySelector(\`[data-testid="\${id}"]\`); if (!el) return null; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return { text: (el.innerText ?? '').replace(/\\s+/g, ' ').trim(), h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom), bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), emphasis: el.getAttribute('data-emphasis'), outlineWidth: cs.outlineWidth }; };
    return { google: one('guest-sheet-link-google'), backup: one('guest-sheet-backup') };
  });
  rec(
    '⑦-d 라이브 게스트 시트 — 백업 완료 뒤 2단계 Google 이 주 버튼(btn-primary · 브랜드 채움 rgb(49,134,255) · 흰 글자 · ≥46px · data-emphasis=primary) · 백업은 흰 테두리 보조(secondary)로 물러남 · h ≤ 743 · 스크롤 0',
    Boolean(emphAfter.google && emphAfter.backup) && emphAfter.google?.emphasis === 'primary' && emphAfter.google?.bg === 'rgb(49, 134, 255)' && /255, 255, 255/.test(emphAfter.google?.color ?? '') && (emphAfter.google?.h ?? 0) >= 46 && emphAfter.backup?.emphasis === 'secondary' && emphAfter.backup?.bg === 'rgb(255, 255, 255)' && (emphAfter.backup?.h ?? 99) <= 44 && /백업 파일 다시 저장/.test(emphAfter.backup?.text ?? '') && Boolean(sheet2.dlg) && (sheet2.scrollH ?? 9999) <= (sheet2.clientH ?? 0) + 1 && (sheet2.h ?? 9999) <= 743 && sheet2.scrollW <= 390,
    emphAfter.google ? \`Google "\${emphAfter.google.text.slice(0, 26)}" \${emphAfter.google.w}×\${emphAfter.google.h} bg=\${emphAfter.google.bg} color=\${emphAfter.google.color} emphasis=\${emphAfter.google.emphasis} · 백업 "\${emphAfter.backup?.text}" \${emphAfter.backup?.w}×\${emphAfter.backup?.h} bg=\${emphAfter.backup?.bg} emphasis=\${emphAfter.backup?.emphasis} · 시트 h=\${sheet2.h} scrollH=\${sheet2.scrollH}/\${sheet2.clientH}\` : 'Google 버튼 없음(데모/미노출)',
  );
  rec(
    '⑦-e 라이브 백업 클릭 — 파일 다운로드(moaplan-backup-YYYY-MM-DD.json) · 기록 저장(lastAt·confirmedAt·count=1)',
    /^moaplan-backup-\\d{4}-\\d{2}-\\d{2}\\.json$/.test(dlName) && Boolean(lsAfter.last) && Boolean(lsAfter.conf) && lsAfter.count === '1',
    \`download=\${dlName} · last=\${lsAfter.last ? '있음' : '없음'} conf=\${lsAfter.conf ? '있음' : '없음'} count=\${lsAfter.count}\`,
  );
`;
s = s.slice(0, gStart) + gBlock + s.slice(gEnd);

/* also add 1x export — check if v2377-live-shots does the 1x set itself; look for 'ONE' usage */
writeFileSync('scripts/v2378-live-shots.mjs', s);
console.log('written', s.length, 'ONE refs:', (s.match(/ONE/g) || []).length);
