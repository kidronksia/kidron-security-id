// Runs the website on this computer only, for testing. Vercel does not use this file.
const http = require('http'), fs = require('fs'), path = require('path');
const unlock = require('./api/unlock');
const root = path.join(__dirname, 'public');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };

http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  if (url === '/api/unlock') {
    let body = '';
    req.on('data', d => body += d);
    req.on('end', () => {
      req.body = body;
      res.status = code => { res.statusCode = code; return res; };
      res.json = data => res.end(JSON.stringify(data));
      unlock(req, res);
    });
    return;
  }
  const file = path.join(root, url === '/' ? 'index.html' : url);
  if (!file.startsWith(root + path.sep)) { res.statusCode = 404; return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
}).listen(3000, '127.0.0.1', () => console.log('Open http://localhost:3000   (close this window to stop)'));
