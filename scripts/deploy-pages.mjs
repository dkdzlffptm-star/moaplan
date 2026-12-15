/**
 * GitHub Pages 배포 (gh-pages 브랜치 방식).
 *
 * 1) GITHUB_PAGES=1 로 빌드해 dist/ 를 만들고
 * 2) dist/ 내용만 담은 임시 저장소를 만들어 gh-pages 브랜치로 force-push 합니다.
 *
 * GitHub Pages 설정(Settings → Pages → Deploy from a branch → gh-pages / root)은
 * 한 번만 해두면 됩니다. 이후로는 `npm run deploy:pages` 만 실행하면 반영됩니다.
 *
 * GitHub Actions 워크플로(.github/workflows/deploy.yml)로 옮기고 싶다면 그 파일을
 * GitHub 웹에서 직접 커밋하세요. (Pickle 의 GitHub 연결은 workflows 권한이 없어
 * 워크플로 파일이 포함된 push 를 GitHub 이 거부합니다.)
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, existsSync, statSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();
const BRANCH = process.env.DEPLOY_BRANCH ?? 'gh-pages';

function git(args, cwd, env = process.env) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function remoteUrl() {
  const url = git(['remote', 'get-url', process.env.DEPLOY_REMOTE ?? 'origin'], ROOT);
  return url.replace(/\.git$/, '');
}

console.log('▸ 1/3 Pages 빌드 (base /moaplan/)');
execFileSync('npm', ['run', 'build:pages'], {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, GITHUB_PAGES: '1' },
});

// ── 빈 산출물 가드 (2026-12-14) ─────────────────────────────────
// 빌드가 중간에 끊기면 dist/index.html 이 0바이트로 남을 수 있고, 그대로 올리면
// 사이트 전체가 흰 화면이 된다(실제로 12-14 04:46 배포분이 0바이트 index.html 로 올라가
// 라이브가 약 2시간 빈 화면이었다). 올리기 전에 최소 크기를 확인한다.
{
  const indexPath = path.join(ROOT, 'dist', 'index.html');
  const assetsDir = path.join(ROOT, 'dist', 'assets');
  const size = existsSync(indexPath) ? statSync(indexPath).size : 0;
  const assets = existsSync(assetsDir) ? readdirSync(assetsDir).filter((f) => f.endsWith('.js')) : [];
  if (size < 500 || assets.length === 0) {
    console.error(`✖ 배포 중단: dist 가 비정상입니다 (index.html ${size}B, js ${assets.length}개). 빌드를 다시 실행하세요.`);
    process.exit(1);
  }
  console.log(`  dist 확인: index.html ${size}B · js ${assets.length}개`);
}

console.log('▸ 2/3 dist/ → 임시 저장소 준비');
const tmp = mkdtempSync(path.join(tmpdir(), 'moaplan-pages-'));
cpSync(path.join(ROOT, 'dist'), tmp, { recursive: true });

// ── Vercel 프리뷰 배포 차단 (2026-12-15) ────────────────────────
// gh-pages 브랜치에는 package.json 이 없어 Vercel 이 이 푸시마다 프리뷰 빌드를
// 걸고 3~5초 만에 실패한다(하루 여러 통 "Preview deployment failed for moaplan-app"
// 메일). Vercel 은 배포 커밋에 들어 있는 vercel.json 을 읽으므로, gh-pages
// 브랜치 루트에 이 파일을 함께 올려 gh-pages 푸시는 배포 자체를 만들지 않게 한다.
// main 브랜치의 vercel.json(프로덕션 빌드 설정)과는 별개 파일이다.
writeFileSync(
  path.join(tmp, 'vercel.json'),
  JSON.stringify(
    {
      $schema: 'https://openapi.vercel.sh/vercel.json',
      git: { deploymentEnabled: { [BRANCH]: false } },
    },
    null,
    2,
  ) + '\n',
);

git(['init', '-q', '-b', BRANCH], tmp);
git(['config', 'user.name', git(['config', 'user.name'], ROOT) || 'MoaPlan Deploy'], tmp);
git(['config', 'user.email', git(['config', 'user.email'], ROOT) || 'deploy@moaplan.local'], tmp);
git(['add', '-A'], tmp);

const hasChanges = (() => {
  try {
    git(['diff', '--cached', '--quiet'], tmp);
    return false;
  } catch {
    return true;
  }
})();

const stamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
git(['-c', 'core.quotepath=false', 'commit', '-q', '-m', `모아플랜 웹 배포 ${stamp} UTC`], tmp);

console.log(`▸ 3/3 ${remoteUrl()} → ${BRANCH} 브랜치 push`);
git(['push', '-f', remoteUrl(), `HEAD:${BRANCH}`], tmp, { ...process.env, GIT_TERMINAL_PROMPT: '0' });
rmSync(tmp, { recursive: true, force: true });

const repo = remoteUrl().replace(/^https:\/\/github\.com\//, '');
const [owner, name] = repo.split('/');
console.log(`\n✅ 배포 완료: https://${owner}.github.io/${name}/`);
if (!hasChanges) console.log('(빌드 결과가 이전 배포와 같습니다.)');
