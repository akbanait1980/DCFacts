'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

// MIME type map for supported file extensions
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

const PUBLIC_DIR = path.join(__dirname, 'public');
const INDEX_HTML = path.join(PUBLIC_DIR, 'index.html');

/**
 * Serve the index.html SPA entry point.
 * @param {http.ServerResponse} res
 */
function serveIndex(res) {
  fs.readFile(INDEX_HTML, (err, data) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Internal Server Error');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(data);
  });
}

/**
 * Serve a static file from public/static/<filePath>.
 * Returns 404 if the file does not exist.
 * @param {string} filePath - The portion of the URL after /static/
 * @param {http.ServerResponse} res
 */
function serveStatic(filePath, res) {
  // Resolve and guard against path traversal outside public/static/
  const staticDir = path.join(PUBLIC_DIR, 'static');
  const absPath = path.resolve(staticDir, filePath);

  if (!absPath.startsWith(staticDir + path.sep) && absPath !== staticDir) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(absPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(absPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url = req.url || '/';

  // Only handle GET (and HEAD) requests
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    res.end('Method Not Allowed');
    return;
  }

  // Strip query string for routing purposes
  const pathname = url.split('?')[0];

  if (pathname === '/') {
    // Requirement 6.2: root path → SPA index.html
    serveIndex(res);
  } else if (pathname.startsWith('/static/')) {
    // Requirement 6.3 / 6.4: static asset serving
    const filePath = pathname.slice('/static/'.length);
    serveStatic(filePath, res);
  } else {
    // Requirement 6.6: any other path → SPA fallback (client-side routing)
    serveIndex(res);
  }
});

// Requirement 6.7: catch unhandled startup errors
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  process.exit(1);
});

// Requirement 6.5: listen on PORT env var or default 3000
const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`DC Facts server listening on http://localhost:${PORT}`);
});

module.exports = { server, MIME_TYPES };
