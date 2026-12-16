'use strict';

const { getDb } = require('../src/db');
const { handleApi } = require('../src/routes/api');

module.exports = async (req, res) => {
  try {
    getDb();
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let pathname = url.pathname;
    const vpaths = url.searchParams.getAll('__vpath').filter(v => v && v !== '$1' && v !== 'index.js');
    if (vpaths.length) {
      pathname = '/api/' + vpaths.join('/').replace(/^\/+/, '');
      url.searchParams.delete('__vpath');
      const qs = url.searchParams.toString();
      req.url = pathname + (qs ? '?' + qs : '');
    } else if (!pathname.startsWith('/api/') || pathname === '/api/index' || pathname === '/api/index.js') {
      const m = req.headers['x-matched-path'] || req.headers['x-vercel-original-path'] || '';
      if (m && m !== '/api/index' && m !== '/api/index.js') {
        pathname = m.startsWith('/api') ? m : '/api' + (m.startsWith('/') ? m : '/' + m);
      } else if (!pathname.startsWith('/api/') && pathname !== '/') {
        pathname = '/api' + pathname;
      }
    }
    console.log('[API REQ]', req.method, 'orig=', req.url, 'resolved=', pathname, 'x-matched-path=', req.headers['x-matched-path'] || '');
    if (pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end('{"ok":true,"sse":false}');
    }
    return await handleApi(req, res, pathname);
  } catch (err) {
    console.error('[VERCEL API ERROR]', err);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: err.message || 'Serverless function error' }));
  }
};
