// 한국어가 남은 화면 문구를 찾는 스캐너 (리포트 전용, 빌드와 무관)
// 사용: node scripts/scan-hangul.mjs [파일들...]
import fs from 'node:fs';

const files = process.argv.slice(2);
const HANGUL = /[\u3131-\u318E\uAC00-\uD7A3]/;

function lineOf(src, idx) {
  return src.slice(0, idx).split('\n').length;
}

for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  // 1) 문자열 리터럴
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(src))) {
    const body = m[1] ?? m[2] ?? m[3] ?? '';
    if (!HANGUL.test(body)) continue;
    const start = m.index;
    // 앞쪽에서 tr( 바로 뒤인지 확인
    const before = src.slice(Math.max(0, start - 400), start);
    const trIdx = before.lastIndexOf('tr(');
    let translated = false;
    if (trIdx >= 0 && before.slice(trIdx + 3).trim() === '') {
      // 인자 끝 뒤에 , 'english' 가 있는지
      const after = src.slice(start + m[0].length, start + m[0].length + 600);
      const second = after.match(/^\s*,\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\]|\\.)*)`)/);
      if (second) {
        const en = second[1] ?? second[2] ?? second[3] ?? '';
        if (!HANGUL.test(en)) translated = true;
      }
    }
    if (translated) continue;
    const line = lineOf(src, start);
    const ctx = src.split('\n')[line - 1].trim().slice(0, 150);
    out.push(`${line}: ${ctx}`);
  }
  // 2) JSX 텍스트 노드 (태그 사이의 한국어)
  const jsxText = /(?<=>)([^<>{}]*[\u3131-\u318E\uAC00-\uD7A3][^<>{}]*)(?=<)/g;
  while ((m = jsxText.exec(src))) {
    const body = m[1].trim();
    if (!body) continue;
    const line = lineOf(src, m.index);
    const ctx = src.split('\n')[line - 1].trim().slice(0, 150);
    out.push(`(jsx) ${line}: ${ctx}`);
  }
  if (out.length) {
    console.log(`\n=== ${file} (${out.length}) ===`);
    out.forEach((l) => console.log(l));
  } else {
    console.log(`\n=== ${file} (0) ===`);
  }
}
