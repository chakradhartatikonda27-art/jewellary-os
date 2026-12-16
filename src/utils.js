'use strict';

function todayOffset(n = 0) {
  const t = new Date();
  t.setDate(t.getDate() + n);
  return t.toISOString().slice(0, 10);
}

function nowIso() {
  return new Date().toISOString();
}

function inr(n) {
  return '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
}

function rateFor(item, rates) {
  if (item.metal === 'Silver') return rates.ag;
  if (item.metal === 'Platinum') return rates.pt;
  return { '24K': rates.g24, '22K': rates.g22, '18K': rates.g18 }[item.purity] ?? rates.g22;
}

function priceItem(item, rates) {
  const net = +(Number(item.gross) - Number(item.stoneWt ?? item.stone_wt ?? 0)).toFixed(2);
  const r = rateFor(item, rates);
  const metal = net * r;
  const wast = (net * Number(item.wastage) / 100) * r;
  const mk = net * Number(item.making);
  const stone = Number(item.stone ?? item.stone_charge ?? 0);
  return {
    net,
    r,
    metal,
    wast,
    mk,
    stone,
    sub: Math.round(metal + wast + mk + stone)
  };
}

function digitsOnly(s) {
  return String(s ?? '').replace(/\D/g, '');
}

function sendJson(res, status, data, headers = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...headers
  });
  res.end(body);
}

function sendError(res, status, message, details = null) {
  sendJson(res, status, details ? { error: message, details } : { error: message });
}

function readJsonBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve(req.body.trim() ? JSON.parse(req.body) : {});
      } catch {
        return Promise.reject(new Error('Invalid JSON payload'));
      }
    }
    if (Buffer.isBuffer(req.body)) {
      const str = req.body.toString('utf8').trim();
      try {
        return Promise.resolve(str ? JSON.parse(str) : {});
      } catch {
        return Promise.reject(new Error('Invalid JSON payload'));
      }
    }
    return Promise.resolve(req.body || {});
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 3 * 1024 * 1024) {
        reject(new Error('Request payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        out[k] = decodeURIComponent(v);
      } catch {
        out[k] = v;
      }
    }
  }
  return out;
}

module.exports = {
  todayOffset,
  nowIso,
  inr,
  rateFor,
  priceItem,
  digitsOnly,
  sendJson,
  sendError,
  readJsonBody,
  parseCookies
};
