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
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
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

console.log('▸ 2/3 dist/ → 임시 저장소 준비');
const tmp = mkdtempSync(path.join(tmpdir(), 'moaplan-pages-'));
cpSync(path.join(ROOT, 'dist'), tmp, { recursive: true });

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
