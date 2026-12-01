/**
 * 배포 도메인 흉내 서버 (검증 전용).
 *
 * Google Maps 키는 HTTP 리퍼러가 `https://dkdzlffptm-star.github.io/*` 로 제한돼 있어
 * 127.0.0.1 로는 RefererNotAllowedMapError 가 난다. 그래서
 *  - Chromium: --host-resolver-rules 로 그 도메인을 127.0.0.1 로 돌리고
 *  - 이 서버: 자체 서명 인증서로 https(기본 8443)에서 dist/ 를 `/moaplan/` 아래에 내준다.
 * 로컬에서도 실제 배포와 같은 도메인·경로로 구글맵을 검증한다.
 */
import { createServer } from 'node:https';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

export function startPagesServer({ root = process.cwd(), port = Number(process.env.MAPZOOM_HTTPS_PORT ?? 8443), base = '/moaplan/' } = {}) {
  const dist = path.join(root, 'dist');
  const certDir = path.join(root, '.certs');
  const server = createServer(
    {
      key: readFileSync(path.join(certDir, 'key.pem')),
      cert: readFileSync(path.join(certDir, 'cert.pem')),
    },
    (req, res) => {
      const url = new URL(req.url ?? '/', 'https://localhost');
      let rel = decodeURIComponent(url.pathname);
      if (!rel.startsWith(base)) {
        res.writeHead(404).end('not found');
        return;
      }
      rel = rel.slice(base.length);
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const file = path.join(dist, rel);
      if (!file.startsWith(dist) || !existsSync(file) || !statSync(file).isFile()) {
        const fallback = path.join(dist, 'index.html');
        res.writeHead(200, { 'content-type': MIME['.html'] }).end(readFileSync(fallback));
        return;
      }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
    },
  );
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}
