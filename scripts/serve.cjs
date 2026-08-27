// Minimal static server for the built app, with SPA fallback so client-side
// routes like /console/payouts/po_ABC resolve to index.html.
//
//   ELECTRON_RUN_AS_NODE=1 <Code.exe> scripts/serve.cjs [port]

const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const port = Number(process.argv[2] || 5173);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = path.join(dist, url);

  if (!file.startsWith(dist)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(dist, 'index.html');
  }

  const ext = path.extname(file);
  res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

server.listen(port, () => {
  fs.appendFileSync(
    path.join(root, 'serve.log'),
    `listening on http://localhost:${port}\n`,
    'utf8',
  );
});

// Keep the event loop alive under Electron-as-Node.
setInterval(() => {}, 1 << 30);
