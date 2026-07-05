const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const OLLAMA_HOST = process.env.OLLAMA_HOST || 'localhost';
const OLLAMA_PORT = Number(process.env.OLLAMA_PORT || 11434);
const PROXY_PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
};

function sendText(res, statusCode, message) {
  res.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
}

function proxyToOllama(req, res, targetPath) {
  const proxyReq = http.request(
    {
      hostname: OLLAMA_HOST,
      port: OLLAMA_PORT,
      path: targetPath,
      method: req.method,
      headers: {
        ...req.headers,
        host: `${OLLAMA_HOST}:${OLLAMA_PORT}`,
      },
    },
    (proxyRes) => {
      res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
      proxyRes.pipe(res);
    },
  );

  proxyReq.on('error', (err) => {
    console.error('Proxy error:', err.message);
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ error: `Ollama connection failed: ${err.message}` }));
  });

  req.pipe(proxyReq);
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function getWindowsTheme(callback) {
  execFile(
    'reg',
    [
      'query',
      'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize',
      '/v',
      'AppsUseLightTheme',
    ],
    (err, stdout) => {
      if (err) {
        callback(null);
        return;
      }

      const match = stdout.match(/AppsUseLightTheme\s+REG_DWORD\s+0x([0-9a-f]+)/i);
      if (!match) {
        callback(null);
        return;
      }

      callback(parseInt(match[1], 16) === 0 ? 'dark' : 'light');
    },
  );
}

function sendSystemTheme(res) {
  if (process.platform !== 'win32') {
    sendJson(res, 200, { theme: null, source: 'unsupported-platform' });
    return;
  }

  getWindowsTheme((theme) => {
    sendJson(res, 200, { theme, source: theme ? 'windows-registry' : 'unknown' });
  });
}

function resolveStaticPath(pathname) {
  const requestedPath = pathname === '/' ? '/index.html' : pathname;

  let relativePath;
  try {
    relativePath = decodeURIComponent(requestedPath).replace(/^\/+/, '');
  } catch {
    return null;
  }

  const normalizedRelativePath = path.normalize(relativePath);
  const allowedStaticPath =
    normalizedRelativePath === 'index.html' ||
    normalizedRelativePath.startsWith(`scripts${path.sep}`) ||
    normalizedRelativePath.startsWith(`styles${path.sep}`);

  if (
    !allowedStaticPath ||
    path.isAbsolute(normalizedRelativePath) ||
    normalizedRelativePath.startsWith('..')
  ) {
    return null;
  }

  const filePath = path.resolve(ROOT_DIR, normalizedRelativePath);
  const rootPrefix = ROOT_DIR.endsWith(path.sep) ? ROOT_DIR : `${ROOT_DIR}${path.sep}`;
  return filePath.startsWith(rootPrefix) ? filePath : null;
}

function serveStaticFile(res, pathname) {
  const filePath = resolveStaticPath(pathname);
  if (!filePath) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      sendText(res, 404, 'Not Found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    };

    if (ext === '.html' || ext === '.css' || ext === '.js') {
      headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
      headers.Pragma = 'no-cache';
      headers.Expires = '0';
    }

    res.writeHead(200, headers);
    res.end(content);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/api/system-theme') {
    sendSystemTheme(res);
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    proxyToOllama(req, res, `${url.pathname}${url.search}`);
    return;
  }

  serveStaticFile(res, url.pathname);
});

server.listen(PROXY_PORT, () => {
  console.log('');
  console.log('Ollama Chat Server running');
  console.log(`Open:  http://localhost:${PROXY_PORT}`);
  console.log(`Proxy: http://${OLLAMA_HOST}:${OLLAMA_PORT}`);
  console.log('');
});
