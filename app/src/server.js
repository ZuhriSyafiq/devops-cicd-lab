const http = require('node:http');
const os = require('node:os');
const pkg = require('../package.json');

function getAppInfo() {
  return {
    app: pkg.name,
    version: process.env.APP_VERSION || pkg.version,
    environment: process.env.APP_ENV || 'local',
    message: process.env.APP_MESSAGE || 'Versi 2 - Auto Deploy via Jenkins & Kubernetes!',
    podName: os.hostname(),
    nodeVersion: process.version,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
  };
}

function renderHtml(info) {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DevOps CI/CD Lab — ${info.app}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #0f172a;
      color: #e2e8f0;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 16px;
      max-width: 640px;
      width: 100%;
      padding: 32px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
    }
    .badge {
      display: inline-block;
      background: #0ea5e9;
      color: #0f172a;
      font-weight: 700;
      font-size: 12px;
      padding: 4px 10px;
      border-radius: 999px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 14px;
    }
    h1 { font-size: 26px; margin-bottom: 8px; color: #f8fafc; }
    .subtitle { color: #94a3b8; margin-bottom: 24px; line-height: 1.5; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
      margin-bottom: 24px;
    }
    .item {
      background: #0f172a;
      border: 1px solid #334155;
      border-radius: 10px;
      padding: 14px;
    }
    .label { font-size: 12px; color: #94a3b8; margin-bottom: 4px; }
    .value { font-size: 16px; font-weight: 600; color: #38bdf8; word-break: break-all; }
    button {
      background: #22c55e;
      color: #052e16;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-weight: 700;
      cursor: pointer;
      font-size: 14px;
    }
    button:hover { background: #4ade80; }
  </style>
</head>
<body>
  <main class="card">
    <span class="badge">CI/CD Live</span>
    <h1>${info.message}</h1>
    <p class="subtitle">
      Aplikasi ini di-build oleh Jenkins, dikemas ke Docker Image, dan dijalankan di cluster Kubernetes.
    </p>
    <section class="grid">
      <div class="item">
        <div class="label">App Version</div>
        <div class="value" id="version">${info.version}</div>
      </div>
      <div class="item">
        <div class="label">Environment</div>
        <div class="value" id="environment">${info.environment}</div>
      </div>
      <div class="item">
        <div class="label">Pod / Container Hostname</div>
        <div class="value" id="podName">${info.podName}</div>
      </div>
      <div class="item">
        <div class="label">Uptime (detik)</div>
        <div class="value" id="uptime">${info.uptimeSeconds}s</div>
      </div>
    </section>
    <button onclick="refreshInfo()">Muat Ulang Status Pod</button>
  </main>
  <script>
    async function refreshInfo() {
      const res = await fetch('/api/info');
      const data = await res.json();
      document.getElementById('version').textContent = data.version;
      document.getElementById('environment').textContent = data.environment;
      document.getElementById('podName').textContent = data.podName;
      document.getElementById('uptime').textContent = data.uptimeSeconds + 's';
    }
  </script>
</body>
</html>`;
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function createServer() {
  return http.createServer((req, res) => {
    const urlPath = (req.url || '/').split('?')[0];

    if (req.method === 'GET' && urlPath === '/healthz') {
      return sendJson(res, 200, { status: 'ok' });
    }

    if (req.method === 'GET' && urlPath === '/api/info') {
      return sendJson(res, 200, getAppInfo());
    }

    if (req.method === 'GET' && urlPath === '/') {
      const html = renderHtml(getAppInfo());
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    }

    return sendJson(res, 404, { error: 'Not Found' });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const server = createServer();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

module.exports = { createServer, getAppInfo };
