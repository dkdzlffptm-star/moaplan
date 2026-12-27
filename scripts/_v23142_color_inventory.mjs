/**
 * v23.142 ① — 잔여 저대비 캡션 토큰 사용처 목록화(inventory).
 *   src 의 text-ink-faint / text-ink-mute 사용처를 줄마다 훑어
 *   정보(info) · 아이콘(icon) · 장식(decor · aria-hidden/불릿/구분점) · placeholder 로 나누고
 *   대비 전/후 토큰 값을 함께 기록한다.
 *
 *   node scripts/_v23142_color_inventory.mjs
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const walk = (dir) => {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (/\.(tsx|ts|css)$/.test(name)) out.push(p);
  }
  return out;
};
const ICON_RE = /<(Chevron|X|Plus|Minus|Arrow|Search|MapPin|Clock|Users|Share|Star|Info|Calendar|Check|Trash|Copy|Edit|Pencil|Plane|Corner|Maximize|Minimize|Hand|Lock|Download|Upload|Rotate|Refresh|Link|Eye|Bell|Camera|Image|Receipt|Sparkles|Wand|Loader|Grip|Compass|Smartphone|Globe|External|MoreVertical|Ellipsis)[A-Za-z0-9]*\b/;
const toLines = (file) => readFileSync(file, 'utf8').split('\n');

const rows = [];
for (const file of walk(path.join(ROOT, 'src'))) {
  const rel = path.relative(ROOT, file);
  const lines = toLines(file);
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    if (!/text-ink-(faint|mute)/.test(l)) continue;
    if (/^\s*(\/\/|\*|\/\*)/.test(l)) continue; /* 주석 */
    const token = /text-ink-faint/.test(l) ? 'faint' : 'mute';
    const ctx = lines.slice(Math.max(0, i - 3), Math.min(lines.length, i + 2)).join(' ');
    let kind = 'info';
    if (/placeholder:text-ink-(faint|mute)/.test(l)) kind = 'placeholder';
    else if (/aria-hidden/.test(l) || /marker:text-ink-/.test(l)) kind = 'decor';
    else if (ICON_RE.test(l) || /size=\{\d+\}/.test(l)) kind = 'icon';
    else if (/rounded-full p-2/.test(l) && /text-ink-faint/.test(l)) kind = 'icon';
    else if (/before:text-ink-faint|before:content-\['·'\]/.test(ctx) && /before:/.test(l)) kind = 'decor';
    rows.push({ file: rel, line: i + 1, token, kind, text: l.trim().slice(0, 180) });
  }
}
const count = (pred) => rows.filter(pred).length;
const by = (fn) => rows.reduce((m, r) => { const k = fn(r); m[k] = (m[k] ?? 0) + 1; return m; }, {});
const summary = {
  at: new Date().toISOString(),
  total: rows.length,
  byToken: by((r) => r.token),
  byKind: by((r) => r.kind),
  byTokenKind: by((r) => `${r.token}:${r.kind}`),
  files: Object.keys(by((r) => r.file)).length,
  tokens: {
    before: {
      mute: { hex: '#8B95A1', white: 3.04, canvas_F4F6F9: 2.81, subtle_EEF1F6: 2.68 },
      faint: { hex: '#B0B8C1', white: 2.01, canvas_F4F6F9: 1.85, subtle_EEF1F6: 1.77 },
    },
    after: {
      mute: { hex: '#576372', white: 6.12, canvas_F4F6F9: 5.65, subtle_EEF1F6: 5.40, seg_E9EDF3: 5.21 },
      faint: { hex: '#5F6B7A', white: 5.43, canvas_F4F6F9: 5.01, subtle_EEF1F6: 4.79, seg_E9EDF3: 4.62 },
      soft: { hex: '#4E5968', white: 7.11, canvas_F4F6F9: 6.57 },
      dark_faint_after: { hex: '#8b96a4', dark_0E1116: 6.30, elevated_1b222c: 5.33, elevated2_242C37: 4.69 },
    },
  },
  topFiles: Object.entries(by((r) => r.file)).sort((a, b) => b[1] - a[1]).slice(0, 12),
  rows,
};
writeFileSync(path.join(ROOT, 'qa-results/_v23142_color_inventory.json'), JSON.stringify(summary, null, 1));

const md = [];
md.push('# v23.142 ① 잔여 저대비 캡션 토큰 — 사용처 목록(자동 분류)');
md.push('');
md.push(`- 전체 **${summary.total}줄** · 파일 ${summary.files}개 · ${JSON.stringify(summary.byToken)} · ${JSON.stringify(summary.byKind)}`);
md.push(`- 토큰 전: ink-mute #8B95A1 (흰 3.04:1 · #F4F6F9 2.81:1) · ink-faint #B0B8C1 (흰 2.01:1 · #F4F6F9 1.85:1)`);
md.push(`- 토큰 후: ink-mute **#576372** (흰 6.12:1 · #F4F6F9 5.65:1 · #EEF1F6 5.40:1) · ink-faint **#5F6B7A** (흰 5.43:1 · #F4F6F9 5.01:1 · #EEF1F6 4.79:1 · #E9EDF3 4.62:1) — 둘 다 WCAG AA 4.5:1 이상`);
md.push(`- 다크: ink-faint #7c8794 → #8b96a4 (다크 카드 #1b222c 4.38→5.33:1 · #242C37 3.86→4.69:1) · 입력 placeholder #6f7a88 → #8792a1 (5.07:1)`);
md.push('');
md.push('## 분류 기준');
md.push('- **info**: 정보를 담은 캡션(문장·라벨·날짜·주소·개수 등) — 토큰 상향으로 전부 AA 이상');
md.push('- **icon**: 아이콘(버튼 안 글리프 포함) — 의미 있는 조작 아이콘은 3:1 이상 필요, 토큰 상향으로 함께 개선');
md.push('- **decor**: `aria-hidden` 화살표·구분점, 불릿 마커 등 장식 — 저대비 허용 대상이지만 토큰을 그대로 쓰므로 함께 상향');
md.push('- **placeholder**: 입력 힌트 — 토큰 상향으로 함께 4.5:1 이상');
md.push('');
md.push('## 파일별 상위');
for (const [f, n] of summary.topFiles) md.push(`- ${n} · ${f}`);
md.push('');
md.push('## 상세 목록');
md.push('| 파일 | 줄 | 토큰 | 분류 | 코드 |');
md.push('|---|---|---|---|---|');
for (const r of rows) md.push(`| ${r.file.replace('src/', '')} | ${r.line} | ${r.token} | ${r.kind} | \`${r.text.replace(/\|/g, '\\|').slice(0, 120)}\` |`);
writeFileSync(path.join(ROOT, 'qa-results/_v23142_color_inventory.md'), md.join('\n'));
console.log(JSON.stringify({ total: summary.total, byToken: summary.byToken, byKind: summary.byKind, byTokenKind: summary.byTokenKind, files: summary.files, topFiles: summary.topFiles.slice(0, 8) }, null, 1));
