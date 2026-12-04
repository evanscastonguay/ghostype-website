// Tiny static server for the tests. Serves the repo root the way GitHub Pages does:
// "/" -> index.html, "/tutorial" -> tutorial.html (likewise /exemple, /example), any other path as a file, else 404.
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT) || 4173;
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.json': 'application/json', '.vtt': 'text/vtt',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8'
};

function resolve(urlPath) {
  const file = path.join(root, path.normalize(decodeURIComponent(urlPath.split('?')[0])));
  if (!file.startsWith(root)) return null;
  for (const candidate of [file, path.join(file, 'index.html'), file + '.html']) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

http.createServer((req, res) => {
  const file = resolve(req.url);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Serving ${root} at http://localhost:${port}`));
