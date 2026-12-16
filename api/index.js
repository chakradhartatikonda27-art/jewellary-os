'use strict';

const { getDb } = require('../src/db');
const { handleApi } = require('../src/routes/api');

module.exports = async (req, res) => {
  try {
    getDb();
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end('{"ok":true,"sse":false}');
    }
    return await handleApi(req, res, url.pathname);
  } catch (err) {
    console.error('[VERCEL API ERROR]', err);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: err.message || 'Serverless function error' }));
  }
};
