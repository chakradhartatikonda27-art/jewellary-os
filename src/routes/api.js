'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { getDb, resetDatabase, MODULE_DEFS } = require('../db');
const { broadcastEvent } = require('../events');
const {
  todayOffset,
  nowIso,
  inr,
  priceItem,
  digitsOnly,
  sendJson,
  sendError,
  readJsonBody,
  parseCookies
} = require('../utils');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'data', 'uploads');

function getSetting(db, key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

function setSetting(db, key, val) {
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, JSON.stringify(val));
}

function addAudit(db, actor, action, details, tone = 'ok') {
  db.prepare('INSERT INTO audit_logs (actor, action, details, tone, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(String(actor || 'Owner'), String(action), String(details), String(tone), nowIso());
}

function notifyChange(summary) {
  try {
    broadcastEvent('refresh', { summary, ts: nowIso() });
  } catch {}
}

function getCustomerSession(db, req) {
  const cookies = parseCookies(req);
  const token = cookies.jos_cust || req.headers['x-customer-token'];
  if (!token) return null;
  const sess = db.prepare('SELECT * FROM customer_sessions WHERE token = ?').get(token);
  if (!sess) return null;
  return {
    token: sess.token,
    customerId: sess.customer_id,
    wish: JSON.parse(sess.wish_json || '[]'),
    cart: JSON.parse(sess.cart_json || '[]')
  };
}

function buildBootstrap(db, req) {
  const today = todayOffset(0);
  const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all().map(r => r.name);
  const agents = db.prepare('SELECT name FROM agents ORDER BY id').all().map(r => r.name);
  const rates = getSetting(db, 'rates');
  const prev = getSetting(db, 'prev_rates');
  const rateMeta = getSetting(db, 'rate_meta', { source: 'India Retail Market', updatedAt: nowIso() });
  const pending = getSetting(db, 'pending_rates', null);
  const locked = getSetting(db, 'locked', false);
  const cfg = getSetting(db, 'cfg');
  const shopProfile = getSetting(db, 'shop_profile', {
    name: 'C&D Global Jewellers',
    gstin: '36AABCC1234D1Z5',
    bis: 'BIS-HM/C-88412',
    address: 'MG Road, Main Showroom, Hyderabad 500001',
    phone: '+91 40 2345 6789'
  });
  const dayClosedDate = getSetting(db, 'day_closed_date', '');
  const seq = getSetting(db, 'seq');
  const trend = getSetting(db, 'trend', []);
  const monthBase = getSetting(db, 'month_base', 18460000);

  const rules = db.prepare('SELECT category, making, wastage FROM category_rules ORDER BY sort_order').all()
    .map(r => [r.category, r.making, r.wastage]);

  const rateHistory = db.prepare('SELECT date, g24, g22, g18, ag, pt FROM rate_history ORDER BY date DESC LIMIT 30').all().reverse();

  const notesByCust = {};
  for (const n of db.prepare('SELECT id, customer_id, note FROM customer_notes ORDER BY created_at DESC, id ASC').all()) {
    (notesByCust[n.customer_id] ||= []).push(n.note);
  }
  const tasksByCust = {};
  for (const t of db.prepare('SELECT id, customer_id, title, due_date, done FROM customer_tasks ORDER BY created_at DESC, id ASC').all()) {
    (tasksByCust[t.customer_id] ||= []).push({ id: t.id, t: t.title, due: t.due_date, done: !!t.done });
  }
  const wtxByCust = {};
  for (const w of db.prepare('SELECT id, customer_id, on_date, description, amount FROM wallet_transactions ORDER BY created_at DESC, id ASC').all()) {
    (wtxByCust[w.customer_id] ||= []).push({ on: w.on_date, t: w.description, amt: w.amount });
  }

  const customers = db.prepare('SELECT * FROM customers ORDER BY created_at DESC, id ASC').all().map(c => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    tier: c.tier,
    ltv: c.ltv,
    bday: c.bday,
    anniv: c.anniv,
    pref: c.pref,
    adv: c.adv,
    kyc: !!c.kyc,
    notes: notesByCust[c.id] || [],
    tasks: tasksByCust[c.id] || [],
    wtx: wtxByCust[c.id] || []
  }));

  const histByItem = {};
  for (const h of db.prepare('SELECT item_code, on_date, event FROM item_history ORDER BY created_at DESC, id ASC').all()) {
    (histByItem[h.item_code] ||= []).push({ on: h.on_date, t: h.event });
  }

  const items = db.prepare('SELECT * FROM items ORDER BY created_at DESC, code ASC').all().map(i => ({
    code: i.code,
    name: i.name,
    cat: i.cat,
    metal: i.metal,
    purity: i.purity,
    gross: i.gross,
    stoneWt: i.stone_wt,
    stone: i.stone,
    making: i.making,
    wastage: i.wastage,
    branch: i.branch,
    status: i.status,
    age: i.age,
    huid: i.huid,
    quick: !!i.quick,
    photo: i.photo || '',
    transferTo: i.transfer_to ?? null,
    hist: histByItem[i.code] || []
  }));

  const invoices = db.prepare('SELECT * FROM invoices ORDER BY date DESC, created_at DESC, no DESC').all().map(v => ({
    no: v.no,
    date: v.date,
    cust: v.cust,
    items: JSON.parse(v.items_json || '[]'),
    total: v.total,
    paid: v.paid,
    mode: v.mode,
    branch: v.branch,
    status: v.status,
    agent: v.agent,
    cat: v.cat,
    salesperson: v.salesperson || '',
    k: v.k_json ? JSON.parse(v.k_json) : null
  }));

  const estimates = db.prepare('SELECT * FROM estimates ORDER BY created_at DESC, no DESC').all().map(e => ({
    no: e.no,
    date: e.date,
    cust: e.cust,
    items: JSON.parse(e.items_json || '[]'),
    total: e.total,
    branch: e.branch,
    salesperson: e.salesperson || '',
    k: e.k_json ? JSON.parse(e.k_json) : null,
    status: e.status
  }));

  const schemes = db.prepare('SELECT * FROM schemes ORDER BY id ASC').all().map(s => ({
    id: s.id,
    name: s.name,
    type: s.type,
    monthly: s.monthly,
    tenure: s.tenure,
    bonus: s.bonus
  }));

  const enrolls = db.prepare('SELECT * FROM enrolments ORDER BY created_at DESC, id ASC').all().map(e => ({
    id: e.id,
    cust: e.cust,
    scheme: e.scheme,
    paid: e.paid,
    due: e.due,
    agent: e.agent,
    status: e.status,
    gramsBooked: e.grams_booked || 0
  }));

  const cash = db.prepare('SELECT id, date, what, mode, in_amt, out_amt, kind FROM cashbook ORDER BY created_at DESC, id ASC').all().map(c => ({
    id: c.id,
    date: c.date,
    what: c.what,
    mode: c.mode,
    in: c.in_amt,
    out: c.out_amt,
    kind: c.kind
  }));

  const receipts = db.prepare('SELECT * FROM receipts ORDER BY created_at DESC, no DESC').all().map(r => ({
    no: r.no,
    cust: r.cust,
    amt: r.amt,
    mode: r.mode,
    what: r.what,
    by: r.by_agent
  }));

  const held = db.prepare('SELECT id, bill_json FROM held_bills ORDER BY id DESC').all().map(h => ({
    id: h.id,
    ...JSON.parse(h.bill_json)
  }));

  const modRows = {};
  for (const m of db.prepare('SELECT id, module_key, row_json FROM module_entries ORDER BY created_at DESC, id ASC').all()) {
    (modRows[m.module_key] ||= []).push({ id: m.id, cells: JSON.parse(m.row_json) });
  }
  const mods = {};
  for (const [k, def] of Object.entries(MODULE_DEFS)) {
    const entries = modRows[k] || [];
    mods[k] = {
      title: def.title,
      icon: def.icon,
      sub: def.sub,
      cols: def.cols,
      flow: def.flow,
      rows: entries.map(e => e.cells),
      rowIds: entries.map(e => e.id)
    };
  }

  const karigarLedger = db.prepare('SELECT * FROM karigar_ledger ORDER BY created_at DESC, job_no DESC').all().map(k => ({
    jobNo: k.job_no,
    karigar: k.karigar,
    work: k.work,
    purity: k.purity,
    issuedG: k.issued_g,
    fineIssuedG: k.fine_issued_g,
    receivedG: k.received_g,
    lossG: k.loss_g,
    labour: k.labour,
    dueDate: k.due_date,
    status: k.status
  }));

  const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 120').all().map(a => ({
    id: a.id,
    actor: a.actor,
    action: a.action,
    details: a.details,
    tone: a.tone,
    at: a.created_at
  }));

  const staffAttendance = db.prepare('SELECT * FROM staff_attendance ORDER BY date DESC, staff_id ASC').all().map(a => ({
    id: a.id,
    staffId: a.staff_id,
    date: a.date,
    status: a.status,
    checkIn: a.check_in,
    checkOut: a.check_out,
    notes: a.notes
  }));

  const staffCommissions = db.prepare('SELECT * FROM staff_commissions ORDER BY date DESC, id DESC').all().map(c => ({
    id: c.id,
    staffId: c.staff_id,
    staffName: c.staff_name,
    invoiceNo: c.invoice_no,
    date: c.date,
    saleAmount: c.sale_amount,
    ratePct: c.rate_pct,
    commissionAmt: c.commission_amt,
    status: c.status,
    paidOn: c.paid_on
  }));

  const staff = db.prepare('SELECT * FROM staff ORDER BY created_at ASC, id ASC').all().map(s => {
    const myInv = invoices.filter(v => v.salesperson === s.name && v.status !== 'Returned');
    const myAtt = staffAttendance.filter(a => a.staffId === s.id);
    const todayAtt = myAtt.find(a => a.date === today);
    const myComm = staffCommissions.filter(c => c.staffId === s.id);
    return {
      id: s.id,
      name: s.name,
      role: s.role,
      branch: s.branch,
      phone: s.phone,
      target: s.monthly_target,
      baseSalary: s.base_salary,
      commRate: s.comm_rate,
      status: todayAtt ? todayAtt.status : s.status,
      billsCount: myInv.length,
      salesTotal: myInv.reduce((t, v) => t + v.total, 0),
      daysPresent: myAtt.filter(a => a.status === 'Present').length,
      halfDays: myAtt.filter(a => a.status === 'Half day').length,
      leaves: myAtt.filter(a => a.status === 'On leave').length,
      absents: myAtt.filter(a => a.status === 'Absent').length,
      accruedComm: myComm.filter(c => c.status === 'Accrued').reduce((t, c) => t + c.commissionAmt, 0),
      paidComm: myComm.filter(c => c.status === 'Paid').reduce((t, c) => t + c.commissionAmt, 0)
    };
  });

  const sess = getCustomerSession(db, req);

  return {
    branches,
    agents,
    rates,
    prev,
    rateMeta,
    pending,
    locked,
    cfg,
    shopProfile,
    dayClosed: dayClosedDate === today,
    seq,
    trend,
    monthBase,
    rateHistory,
    rules,
    customers,
    items,
    invoices,
    estimates,
    schemes,
    enrolls,
    cash,
    receipts,
    held,
    mods,
    karigarLedger,
    auditLogs,
    staff,
    staffAttendance,
    staffCommissions,
    sse: !process.env.VERCEL,
    portalSession: sess ? { user: sess.customerId, wish: sess.wish, cart: sess.cart } : null
  };
}

function collectDueTx(db, dueId, mode, byAgent) {
  const today = todayOffset(0);
  const seq = getSetting(db, 'seq');
  const rates = getSetting(db, 'rates');
  const rc = 'RC-' + (++seq.rc);
  const ts = nowIso();

  if (dueId.startsWith('E')) {
    const eid = Number(dueId.slice(1));
    const e = db.prepare('SELECT * FROM enrolments WHERE id = ?').get(eid);
    if (!e || e.status !== 'Active') throw new Error('Active enrolment not found');
    const sc = db.prepare('SELECT * FROM schemes WHERE id = ?').get(e.scheme);
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(e.cust);
    const newPaid = e.paid + 1;
    const nextDate = new Date(e.due + 'T00:00');
    nextDate.setMonth(nextDate.getMonth() + 1);
    const nextDueStr = nextDate.toISOString().slice(0, 10);
    const newStatus = newPaid >= sc.tenure ? 'Matured' : 'Active';
    const gramsAdd = sc.type === 'Gold saving' ? +(sc.monthly / rates.g22).toFixed(3) : 0;
    const newGrams = +((e.grams_booked || 0) + gramsAdd).toFixed(3);
    const what = `${sc.name} · instalment ${newPaid} of ${sc.tenure}` + (gramsAdd ? ` (${gramsAdd} g booked @ ${inr(rates.g22)}/g)` : '');

    db.prepare('UPDATE enrolments SET paid = ?, due = ?, status = ?, grams_booked = ? WHERE id = ?')
      .run(newPaid, nextDueStr, newStatus, newGrams, eid);
    db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
      .run(today, 'Scheme instalment · ' + c.name, mode, sc.monthly, 'scheme', ts);
    db.prepare('INSERT INTO receipts (no, cust_id, cust, amt, mode, what, by_agent, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(rc, c.id, c.name, sc.monthly, mode, what, byAgent || 'Counter', today, ts);
    setSetting(db, 'seq', seq);
    return { rc, amt: sc.monthly, custName: c.name, gramsBooked: gramsAdd };
  }

  if (dueId.startsWith('V')) {
    const invNo = dueId.slice(1);
    const inv = db.prepare('SELECT * FROM invoices WHERE no = ?').get(invNo);
    if (!inv || inv.status === 'Returned' || inv.total <= inv.paid) {
      throw new Error('Pending invoice balance not found');
    }
    const amt = inv.total - inv.paid;
    const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(inv.cust);
    const custName = c ? c.name : 'Walk-in customer';
    const what = 'Balance on ' + inv.no;

    db.prepare('UPDATE invoices SET paid = ?, status = ? WHERE no = ?').run(inv.total, 'Paid', inv.no);
    db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
      .run(today, 'Balance received ' + inv.no, mode, amt, 'sale', ts);
    db.prepare('INSERT INTO receipts (no, cust_id, cust, amt, mode, what, by_agent, date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(rc, inv.cust || null, custName, amt, mode, what, byAgent || 'Counter', today, ts);
    setSetting(db, 'seq', seq);
    return { rc, amt, custName };
  }

  throw new Error('Unknown due item');
}

function runTx(db, fn) {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function handleApi(req, res, pathname) {
  const db = getDb();
  const method = req.method;

  try {
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, product: 'Jewellery OS', vendor: 'C&D Global', time: nowIso() });
    }

    if (method === 'GET' && pathname === '/api/bootstrap') {
      return sendJson(res, 200, buildBootstrap(db, req));
    }

    // ---- CA-READY EXPORTS ----
    if (method === 'GET' && pathname === '/api/export/csv') {
      const rows = db.prepare('SELECT * FROM invoices ORDER BY date DESC, no DESC').all();
      const custMap = Object.fromEntries(db.prepare('SELECT id, name, phone FROM customers').all().map(c => [c.id, c]));
      const branches = db.prepare('SELECT id, name FROM branches').all().reduce((m, b) => (m[b.id] = b.name, m), {});
      const header = ['Invoice No', 'Date', 'Branch', 'Customer', 'Phone', 'Category', 'Salesperson', 'HSN', 'Taxable Value', 'CGST 1.5%', 'SGST 1.5%', 'Total', 'Paid', 'Mode', 'Status'];
      const lines = [header.map(csvCell).join(',')];
      for (const v of rows) {
        const c = custMap[v.cust];
        const taxable = +(v.total / 1.03).toFixed(2);
        const cgst = +((v.total - taxable) / 2).toFixed(2);
        lines.push([
          v.no,
          v.date,
          branches[v.branch] || 'Main Showroom',
          c ? c.name : 'Walk-in customer',
          c ? c.phone : '',
          v.cat,
          v.salesperson || '',
          '7113',
          taxable,
          cgst,
          cgst,
          v.total,
          v.paid,
          v.mode,
          v.status
        ].map(csvCell).join(','));
      }
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="jewellery-os-sales-${todayOffset(0)}.csv"`
      });
      return res.end(lines.join('\n'));
    }

    if (method === 'GET' && pathname === '/api/export/gstr1') {
      const shopProfile = getSetting(db, 'shop_profile', { gstin: '36AABCC1234D1Z5', name: 'C&D Global Jewellers' });
      const rows = db.prepare("SELECT * FROM invoices WHERE status != 'Returned' ORDER BY date DESC").all();
      const totalVal = rows.reduce((s, r) => s + r.total, 0);
      const taxable = +(totalVal / 1.03).toFixed(2);
      const tax = +(totalVal - taxable).toFixed(2);
      const gstr1 = {
        gstin: shopProfile.gstin,
        legal_name: shopProfile.name,
        fp: todayOffset(0).slice(5, 7) + todayOffset(0).slice(0, 4),
        b2cs: [{
          sply_ty: 'INTRA',
          rt: 3,
          typ: 'OE',
          txval: taxable,
          camt: +(tax / 2).toFixed(2),
          samt: +(tax / 2).toFixed(2)
        }],
        hsn: {
          data: [{
            num: 1,
            hsn_sc: '7113',
            desc: 'Articles of jewellery and parts thereof, of precious metal',
            uqc: 'GMS',
            txval: taxable,
            camt: +(tax / 2).toFixed(2),
            samt: +(tax / 2).toFixed(2),
            val: totalVal
          }]
        },
        invoice_count: rows.length
      };
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="gstr1-7113-${todayOffset(0)}.json"`
      });
      return res.end(JSON.stringify(gstr1, null, 2));
    }

    if (method === 'GET' && pathname === '/api/export/staff-csv') {
      const boot = buildBootstrap(db, req);
      const header = ['Staff ID', 'Name', 'Role', 'Branch', 'Today Status', 'Days Present', 'Half Days', 'Leaves', 'Absent', 'Bills Closed', 'Total Sales', 'Monthly Target', 'Target %', 'Comm Rate %', 'Accrued Comm', 'Paid Comm', 'Base Salary', 'Est. Total Payout'];
      const lines = [header.map(csvCell).join(',')];
      for (const s of boot.staff) {
        const tgtPct = s.target ? Math.round((s.salesTotal / s.target) * 100) : 0;
        const estPayout = s.baseSalary + s.accruedComm + s.paidComm;
        lines.push([
          s.id, s.name, s.role, boot.branches[s.branch] || 'Main Showroom', s.status,
          s.daysPresent, s.halfDays, s.leaves, s.absents,
          s.billsCount, s.salesTotal, s.target, tgtPct + '%',
          s.commRate + '%', s.accruedComm, s.paidComm, s.baseSalary, estPayout
        ].map(csvCell).join(','));
      }
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="staff-performance-payroll-${todayOffset(0)}.csv"`
      });
      return res.end(lines.join('\n'));
    }

    const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? await readJsonBody(req) : {};

    // ---- IMAGE UPLOADS ----
    if (method === 'POST' && pathname === '/api/upload') {
      const dataUrl = String(body.dataUrl || '');
      const m = /^data:image\/(png|jpeg|jpg|webp|svg\+xml);base64,(.+)$/i.exec(dataUrl);
      if (!m) return sendError(res, 400, 'Please choose a valid PNG, JPG, or WEBP image.');
      const ext = m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase().replace('+xml', '');
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 2 * 1024 * 1024) return sendError(res, 400, 'Image must be under 2 MB.');
      if (process.env.VERCEL) {
        return sendJson(res, 201, { url: dataUrl });
      }
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      const fname = crypto.randomBytes(10).toString('hex') + '.' + ext;
      fs.writeFileSync(path.join(UPLOAD_DIR, fname), buf);
      return sendJson(res, 201, { url: '/uploads/' + fname });
    }

    // ---- RATES & RULES ----
    if (method === 'POST' && pathname === '/api/rates/sync-live') {
      if (getSetting(db, 'locked', false)) return sendError(res, 400, 'Rates are locked for today. Unlock them first.');
      const fetchJson = async url => {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 7000);
        try {
          const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'JewelleryOS/1.0' } });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return await r.json();
        } finally {
          clearTimeout(t);
        }
      };
      const [xau, xag, xpt, fx] = await Promise.all([
        fetchJson('https://api.gold-api.com/price/XAU'),
        fetchJson('https://api.gold-api.com/price/XAG'),
        fetchJson('https://api.gold-api.com/price/XPT'),
        fetchJson('https://open.er-api.com/v6/latest/USD')
      ]);
      const usdInr = Number(fx?.rates?.INR || 92.08);
      const ozToG = 31.1034768;
      // Convert international spot to India retail per-gram (customs duty + bullion spread)
      const g24 = Math.round((Number(xau.price) * usdInr / ozToG) * 1.158);
      const g22 = Math.round(g24 * 0.9167);
      const g18 = Math.round(g24 * 0.75);
      const ag = Math.round((Number(xag.price) * usdInr / ozToG) * 1.24);
      const pt = Math.round((Number(xpt.price) * usdInr / ozToG) * 1.10);
      const next = { g24, g22, g18, ag, pt };
      const meta = {
        source: 'Live Global Bullion Feed (XAU/XAG/XPT · USD/INR)',
        updatedAt: nowIso(),
        spotXau: +Number(xau.price).toFixed(2),
        spotXag: +Number(xag.price).toFixed(2),
        spotXpt: +Number(xpt.price).toFixed(2),
        usdInr: +usdInr.toFixed(2)
      };
      runTx(db, () => {
        const curr = getSetting(db, 'rates');
        setSetting(db, 'prev_rates', curr);
        setSetting(db, 'rates', next);
        setSetting(db, 'rate_meta', meta);
        setSetting(db, 'pending_rates', null);
        const today = todayOffset(0);
        const existing = db.prepare('SELECT id FROM rate_history WHERE date = ?').get(today);
        if (existing) {
          db.prepare('UPDATE rate_history SET g24=?, g22=?, g18=?, ag=?, pt=? WHERE id=?')
            .run(next.g24, next.g22, next.g18, next.ag, next.pt, existing.id);
        } else {
          db.prepare('INSERT INTO rate_history (date, g24, g22, g18, ag, pt) VALUES (?, ?, ?, ?, ?, ?)')
            .run(today, next.g24, next.g22, next.g18, next.ag, next.pt);
        }
        addAudit(db, 'Live Feed', 'Market rates synced', `24K ${inr(g24)}/g, 22K ${inr(g22)}/g, Silver ${inr(ag)}/g (XAU $${meta.spotXau}, USD ₹${meta.usdInr})`, 'ok');
      });
      notifyChange('Live bullion market rates synced');
      return sendJson(res, 200, { rates: next, meta, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/rates/lock') {
      const locked = !getSetting(db, 'locked', false);
      setSetting(db, 'locked', locked);
      addAudit(db, body.actor || 'Owner', locked ? 'Rates locked' : 'Rates unlocked', locked ? 'Daily metal rates locked' : 'Daily metal rates unlocked', 'wn');
      notifyChange('Rates lock updated');
      return sendJson(res, 200, { locked, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/rates') {
      if (getSetting(db, 'locked', false)) return sendError(res, 400, 'Rates are locked for today. Unlock them first.');
      const next = {
        g24: Number(body.g24),
        g22: Number(body.g22),
        g18: Number(body.g18),
        ag: Number(body.ag),
        pt: Number(body.pt)
      };
      for (const k of ['g24', 'g22', 'g18', 'ag', 'pt']) {
        if (!(next[k] > 0)) return sendError(res, 400, 'Every rate must be more than zero.');
      }
      if (next.g24 < next.g22 || next.g22 < next.g18) {
        return sendError(res, 400, '24K should be higher than 22K, and 22K higher than 18K.');
      }
      const role = body.role || 'owner';
      runTx(db, () => {
        if (role === 'owner') {
          const curr = getSetting(db, 'rates');
          setSetting(db, 'prev_rates', curr);
          setSetting(db, 'rates', next);
          setSetting(db, 'pending_rates', null);
          const today = todayOffset(0);
          const existing = db.prepare('SELECT id FROM rate_history WHERE date = ?').get(today);
          if (existing) {
            db.prepare('UPDATE rate_history SET g24=?, g22=?, g18=?, ag=?, pt=? WHERE id=?')
              .run(next.g24, next.g22, next.g18, next.ag, next.pt, existing.id);
          } else {
            db.prepare('INSERT INTO rate_history (date, g24, g22, g18, ag, pt) VALUES (?, ?, ?, ?, ?, ?)')
              .run(today, next.g24, next.g22, next.g18, next.ag, next.pt);
          }
          addAudit(db, 'Owner', 'Rates updated', `22K set to ${inr(next.g22)}/g, 24K ${inr(next.g24)}/g`, 'ok');
        } else {
          setSetting(db, 'pending_rates', next);
          addAudit(db, role, 'Rate change requested', `Proposed 22K ${inr(next.g22)}/g (waiting owner approval)`, 'wn');
        }
      });
      notifyChange('Gold rates updated');
      return sendJson(res, 200, { applied: role === 'owner', state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/rates/approve') {
      const pending = getSetting(db, 'pending_rates', null);
      if (!pending) return sendError(res, 400, 'No pending rate change.');
      runTx(db, () => {
        const curr = getSetting(db, 'rates');
        setSetting(db, 'prev_rates', curr);
        setSetting(db, 'rates', pending);
        setSetting(db, 'pending_rates', null);
        const today = todayOffset(0);
        const existing = db.prepare('SELECT id FROM rate_history WHERE date = ?').get(today);
        if (existing) {
          db.prepare('UPDATE rate_history SET g24=?, g22=?, g18=?, ag=?, pt=? WHERE id=?')
            .run(pending.g24, pending.g22, pending.g18, pending.ag, pending.pt, existing.id);
        } else {
          db.prepare('INSERT INTO rate_history (date, g24, g22, g18, ag, pt) VALUES (?, ?, ?, ?, ?, ?)')
            .run(today, pending.g24, pending.g22, pending.g18, pending.ag, pending.pt);
        }
        addAudit(db, 'Owner', 'Rates approved', `22K approved at ${inr(pending.g22)}/g`, 'ok');
      });
      notifyChange('Pending gold rates approved');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/rates/reject') {
      setSetting(db, 'pending_rates', null);
      addAudit(db, 'Owner', 'Rates rejected', 'Pending rate update rejected', 'bd');
      notifyChange('Pending gold rates rejected');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'PATCH' && pathname === '/api/rules') {
      const { category, making, wastage } = body;
      const existing = db.prepare('SELECT * FROM category_rules WHERE category = ?').get(category);
      if (!existing) return sendError(res, 404, 'Category rule not found');
      const mk = making !== undefined ? Math.max(0, Number(making) || 0) : existing.making;
      const ws = wastage !== undefined ? Math.max(0, Number(wastage) || 0) : existing.wastage;
      db.prepare('UPDATE category_rules SET making = ?, wastage = ? WHERE category = ?').run(mk, ws, category);
      addAudit(db, 'Owner', 'Category rule updated', `${category}: making ₹${mk}/g, wastage ${ws}%`, 'ok');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    // ---- INVENTORY & ITEMS ----
    if (method === 'POST' && pathname === '/api/items') {
      const name = String(body.name || '').trim();
      const cat = String(body.cat || '');
      const metalPurity = String(body.metalPurity || '');
      const [metal, purity] = metalPurity.split(' ');
      const gross = Number(body.gross);
      const stoneWt = Number(body.stoneWt || 0);
      const stone = Number(body.stone || 0);
      const branchName = String(body.branchName || '');
      const photo = String(body.photo || '');

      if (!name) return sendError(res, 400, 'Enter the item name.');
      if (!(gross > 0) || stoneWt >= gross) return sendError(res, 400, 'Gross weight must be more than the stone weight.');

      const rule = db.prepare('SELECT * FROM category_rules WHERE category = ?').get(cat);
      if (!rule) return sendError(res, 400, 'Invalid category.');

      const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all();
      const br = branches.find(b => b.name === branchName) || branches[0];

      const code = runTx(db, () => {
        const seq = getSetting(db, 'seq');
        const newCode = 'J' + (++seq.it);
        setSetting(db, 'seq', seq);
        const huid = 'H' + newCode.slice(1) + 'NEW';
        const ts = nowIso();
        db.prepare(
          'INSERT INTO items (code, name, cat, metal, purity, gross, stone_wt, stone, making, wastage, branch, status, age, huid, quick, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0, ?, ?)'
        ).run(newCode, name, cat, metal, purity, gross, stoneWt, stone, rule.making, rule.wastage, br.id, 'In stock', huid, photo, ts);
        db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
          .run(newCode, todayOffset(0), 'Added to stock at ' + br.name, ts);
        addAudit(db, body.actor || 'Inventory', 'Item added', `${newCode} ${name} (${gross} g) at ${br.name}`, 'ok');
        return newCode;
      });
      notifyChange(`New item ${code} added to stock`);
      return sendJson(res, 201, { code, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/items/quick') {
      const cat = String(body.cat || '');
      const [metal, purity] = String(body.metalPurity || '').split(' ');
      const gross = Number(body.gross);
      const stoneWt = Number(body.stoneWt || 0);
      const stone = Number(body.stone || 0);
      const branch = Math.max(0, Number(body.branch) || 0);
      if (!(gross > 0) || stoneWt >= gross) return sendError(res, 400, 'Enter a gross weight greater than the stone weight.');
      const rule = db.prepare('SELECT * FROM category_rules WHERE category = ?').get(cat);
      if (!rule) return sendError(res, 400, 'Invalid category.');

      const code = runTx(db, () => {
        const seq = getSetting(db, 'seq');
        const newCode = 'Q' + (++seq.q);
        setSetting(db, 'seq', seq);
        const ts = nowIso();
        db.prepare(
          'INSERT INTO items (code, name, cat, metal, purity, gross, stone_wt, stone, making, wastage, branch, status, age, huid, quick, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?)'
        ).run(newCode, cat + ' (quick item)', cat, metal, purity, gross, stoneWt, stone, rule.making, rule.wastage, branch, 'Quick', 'not recorded', ts);
        db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
          .run(newCode, todayOffset(0), 'Billed by weight as a quick item', ts);
        return newCode;
      });
      return sendJson(res, 201, { code, state: buildBootstrap(db, req) });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/items/')) {
      const code = decodeURIComponent(pathname.slice('/api/items/'.length));
      const it = db.prepare('SELECT * FROM items WHERE code = ?').get(code);
      if (it && it.quick) {
        db.prepare('DELETE FROM items WHERE code = ?').run(code);
      }
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/items\/[^/]+\/status$/.test(pathname)) {
      const code = decodeURIComponent(pathname.split('/')[3]);
      const it = db.prepare('SELECT * FROM items WHERE code = ?').get(code);
      if (!it) return sendError(res, 404, 'Item not found');
      const status = String(body.status || '');
      const event = String(body.event || `Marked ${status.toLowerCase()}`);
      runTx(db, () => {
        db.prepare('UPDATE items SET status = ?, transfer_to = NULL WHERE code = ?').run(status, code);
        db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
          .run(code, todayOffset(0), event, nowIso());
        addAudit(db, body.actor || 'Staff', 'Item status changed', `${code} (${it.name}) → ${status}`, status === 'In stock' ? 'ok' : 'bd');
      });
      notifyChange(`Item ${code} marked ${status}`);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/items\/[^/]+\/transfer$/.test(pathname)) {
      const code = decodeURIComponent(pathname.split('/')[3]);
      const it = db.prepare('SELECT * FROM items WHERE code = ?').get(code);
      if (!it) return sendError(res, 404, 'Item not found');
      const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all();
      const fromBr = branches.find(b => b.id === it.branch);
      const toBr = branches.find(b => b.name === body.toBranch);
      if (!toBr) return sendError(res, 400, 'Invalid target branch');
      const inTransit = !!body.inTransit;
      runTx(db, () => {
        if (inTransit) {
          db.prepare('UPDATE items SET status = ?, transfer_to = ? WHERE code = ?').run('In transit', toBr.id, code);
          db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
            .run(code, todayOffset(0), `Transfer initiated from ${fromBr ? fromBr.name : 'Branch'} to ${toBr.name} (In transit)`, nowIso());
          addAudit(db, body.actor || 'Inventory', 'Transfer challan issued', `${code} sent to ${toBr.name} (In transit)`, 'wn');
        } else {
          db.prepare('UPDATE items SET branch = ?, transfer_to = NULL WHERE code = ?').run(toBr.id, code);
          db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
            .run(code, todayOffset(0), `Transferred from ${fromBr ? fromBr.name : 'Branch'} to ${toBr.name}`, nowIso());
          addAudit(db, body.actor || 'Inventory', 'Item transferred', `${code} moved from ${fromBr ? fromBr.name : 'Branch'} to ${toBr.name}`, 'ok');
        }
      });
      notifyChange(`${code} transfer ${inTransit ? 'in transit' : 'completed'}`);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/items\/[^/]+\/accept-transfer$/.test(pathname)) {
      const code = decodeURIComponent(pathname.split('/')[3]);
      const it = db.prepare('SELECT * FROM items WHERE code = ?').get(code);
      if (!it || it.status !== 'In transit' || it.transfer_to === null) {
        return sendError(res, 400, 'Item is not awaiting transfer acceptance');
      }
      const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all();
      const toBr = branches.find(b => b.id === it.transfer_to);
      runTx(db, () => {
        db.prepare('UPDATE items SET branch = ?, status = ?, transfer_to = NULL WHERE code = ?')
          .run(it.transfer_to, 'In stock', code);
        db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
          .run(code, todayOffset(0), `Transfer accepted into stock at ${toBr ? toBr.name : 'Branch'}`, nowIso());
        addAudit(db, body.actor || 'Inventory', 'Transfer accepted', `${code} received into stock at ${toBr ? toBr.name : 'Branch'}`, 'ok');
      });
      notifyChange(`${code} received at ${toBr ? toBr.name : 'branch'}`);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/items/audit') {
      const missing = Array.isArray(body.missingCodes) ? body.missingCodes : [];
      runTx(db, () => {
        const ts = nowIso();
        const today = todayOffset(0);
        for (const code of missing) {
          db.prepare('UPDATE items SET status = ? WHERE code = ?').run('Missing', code);
          db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
            .run(code, today, 'Not found in stock check', ts);
        }
        addAudit(db, body.actor || 'Inventory', 'Stock check completed', missing.length ? `${missing.length} item(s) marked Missing (${missing.join(', ')})` : 'All checked items accounted for', missing.length ? 'bd' : 'ok');
      });
      notifyChange('Stock check finished');
      return sendJson(res, 200, { missingCount: missing.length, state: buildBootstrap(db, req) });
    }

    // ---- BILLING, ESTIMATES & INVOICES ----
    if (method === 'POST' && pathname === '/api/bills/hold') {
      const bill = body.bill;
      if (!bill || !Array.isArray(bill.lines) || !bill.lines.length) {
        return sendError(res, 400, 'Nothing to hold yet');
      }
      db.prepare('INSERT INTO held_bills (bill_json, created_at) VALUES (?, ?)').run(JSON.stringify(bill), nowIso());
      return sendJson(res, 201, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/bills\/held\/\d+\/resume$/.test(pathname)) {
      const id = Number(pathname.split('/')[4]);
      const row = db.prepare('SELECT * FROM held_bills WHERE id = ?').get(id);
      if (!row) return sendError(res, 404, 'Held bill not found');
      db.prepare('DELETE FROM held_bills WHERE id = ?').run(id);
      return sendJson(res, 200, { bill: JSON.parse(row.bill_json), state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/estimates') {
      const { custId, lines, disc = 0, og = null, useAdv = false, salesperson = '' } = body;
      if (!Array.isArray(lines) || !lines.length) return sendError(res, 400, 'Add at least one item to save an estimate.');
      const rates = getSetting(db, 'rates');
      const estNo = runTx(db, () => {
        const itemRows = lines.map(c => db.prepare('SELECT * FROM items WHERE code = ?').get(c)).filter(Boolean);
        if (!itemRows.length) throw new Error('Items not found.');
        const sub = itemRows.reduce((s, it) => s + priceItem(it, rates).sub, 0);
        const appliedDisc = Math.min(Math.max(0, Number(disc) || 0), sub);
        const gst = Math.round((sub - appliedDisc) * 0.03);
        const ogVal = og ? Number(og.value) || 0 : 0;
        const c = custId ? db.prepare('SELECT * FROM customers WHERE id = ?').get(custId) : null;
        const advUsed = useAdv && c ? Math.min(c.adv, Math.max(0, sub - appliedDisc + gst - ogVal)) : 0;
        const total = Math.max(0, sub - appliedDisc + gst - ogVal - advUsed);
        const seq = getSetting(db, 'seq');
        const no = 'EST-' + (++seq.est);
        setSetting(db, 'seq', seq);
        const kObj = { sub, disc: appliedDisc, gst, og: ogVal, adv: advUsed, ogObj: og };
        db.prepare('INSERT INTO estimates (no, date, cust, items_json, total, branch, salesperson, k_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(no, todayOffset(0), c ? c.id : '', JSON.stringify(lines), total, itemRows[0].branch, String(salesperson || ''), JSON.stringify(kObj), 'Open', nowIso());
        return no;
      });
      return sendJson(res, 201, { no: estNo, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/estimates\/[^/]+\/convert$/.test(pathname)) {
      const no = decodeURIComponent(pathname.split('/')[3]);
      const est = db.prepare('SELECT * FROM estimates WHERE no = ?').get(no);
      if (!est) return sendError(res, 404, 'Estimate not found');
      db.prepare('UPDATE estimates SET status = ? WHERE no = ?').run('Converted', no);
      const k = est.k_json ? JSON.parse(est.k_json) : {};
      return sendJson(res, 200, {
        bill: {
          cust: est.cust || null,
          lines: JSON.parse(est.items_json || '[]'),
          disc: k.disc || 0,
          og: k.ogObj || null,
          useAdv: (k.adv || 0) > 0,
          salesperson: est.salesperson || '',
          pays: []
        },
        state: buildBootstrap(db, req)
      });
    }

    if (method === 'POST' && pathname === '/api/invoices') {
      const { custId, lines, disc = 0, og = null, useAdv = false, pays = [], salesperson = '' } = body;
      if (!Array.isArray(lines) || !lines.length) return sendError(res, 400, 'Add at least one item to the bill.');

      const rates = getSetting(db, 'rates');
      const agents = db.prepare('SELECT name FROM agents ORDER BY id').all().map(r => r.name);

      const invNo = runTx(db, () => {
        const itemRows = lines.map(c => db.prepare('SELECT * FROM items WHERE code = ?').get(c));
        if (itemRows.some(i => !i || (i.status !== 'In stock' && !i.quick))) {
          throw new Error('One or more items are no longer available in stock.');
        }

        const sub = itemRows.reduce((s, it) => s + priceItem(it, rates).sub, 0);
        const appliedDisc = Math.min(Math.max(0, Number(disc) || 0), sub);
        const gst = Math.round((sub - appliedDisc) * 0.03);
        const ogVal = og ? Number(og.value) || 0 : 0;

        const c = custId ? db.prepare('SELECT * FROM customers WHERE id = ?').get(custId) : null;
        const advUsed = useAdv && c ? Math.min(c.adv, Math.max(0, sub - appliedDisc + gst - ogVal)) : 0;
        const total = Math.max(0, sub - appliedDisc + gst - ogVal - advUsed);
        const cleanPays = (Array.isArray(pays) ? pays : [])
          .map(p => ({ mode: String(p.mode), amt: Math.max(0, Math.round(Number(p.amt) || 0)) }))
          .filter(p => p.amt > 0);
        const paid = cleanPays.reduce((s, p) => s + p.amt, 0);
        const bal = total - paid;

        if (bal < 0) throw new Error('Payments are more than the bill. Reduce a payment amount.');
        if (bal > 0 && !c) throw new Error('Collect the full amount, or select a customer to allow pay later.');

        const seq = getSetting(db, 'seq');
        const no = 'INV-' + (++seq.inv);
        setSetting(db, 'seq', seq);

        const today = todayOffset(0);
        const ts = nowIso();
        const br = itemRows[0].branch;

        for (const it of itemRows) {
          db.prepare('UPDATE items SET status = ?, transfer_to = NULL WHERE code = ?').run('Sold', it.code);
          db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
            .run(it.code, today, 'Sold on ' + no + (c ? ' to ' + c.name : ''), ts);
        }

        if (c && advUsed > 0) {
          db.prepare('UPDATE customers SET adv = adv - ? WHERE id = ?').run(advUsed, c.id);
          db.prepare('INSERT INTO wallet_transactions (customer_id, on_date, description, amount, created_at) VALUES (?, ?, ?, ?, ?)')
            .run(c.id, today, 'Used on bill ' + no, -advUsed, ts);
        }

        if (og && ogVal > 0) {
          const ogCount = db.prepare("SELECT COUNT(*) AS cnt FROM module_entries WHERE module_key = 'oldgold'").get().cnt;
          const ogRow = [
            'OG-' + (119 + ogCount),
            c ? c.name : 'Walk-in customer',
            og.purity,
            Number(og.net).toFixed(2) + ' g',
            inr(ogVal),
            'Purchased'
          ];
          db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)')
            .run('oldgold', JSON.stringify(ogRow), ts);
        }

        for (const p of cleanPays) {
          db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
            .run(today, 'Sale ' + no, p.mode, p.amt, 'sale', ts);
        }

        const kObj = { sub, disc: appliedDisc, gst, og: ogVal, adv: advUsed };
        const modeStr = cleanPays.map(p => p.mode).join(' + ') || 'Pay later';
        const statusStr = bal > 0 ? 'Pay later' : 'Paid';
        const agentStr = agents[br] || agents[0] || 'Ravi';

        db.prepare(
          'INSERT INTO invoices (no, date, cust, items_json, total, paid, mode, branch, status, agent, cat, salesperson, k_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(no, today, c ? c.id : '', JSON.stringify(lines), total, paid, modeStr, br, statusStr, agentStr, itemRows[0].cat, String(salesperson || ''), JSON.stringify(kObj), ts);

        if (salesperson) {
          const stMember = db.prepare('SELECT * FROM staff WHERE name = ?').get(String(salesperson));
          if (stMember && stMember.comm_rate > 0 && total > 0) {
            const commAmt = Math.round(total * stMember.comm_rate / 100);
            db.prepare(
              'INSERT INTO staff_commissions (staff_id, staff_name, invoice_no, date, sale_amount, rate_pct, commission_amt, status, paid_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            ).run(stMember.id, stMember.name, no, today, total, stMember.comm_rate, commAmt, 'Accrued', '', ts);
          }
        }

        if (appliedDisc > 0) {
          addAudit(db, salesperson || 'Counter', 'Discount applied', `${no}: discount of ${inr(appliedDisc)} on ${inr(sub)}`, 'wn');
        }
        return no;
      });

      notifyChange(`New invoice ${invNo} generated`);
      return sendJson(res, 201, { no: invNo, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/invoices\/[^/]+\/return$/.test(pathname)) {
      const no = decodeURIComponent(pathname.split('/')[3]);
      const inv = db.prepare('SELECT * FROM invoices WHERE no = ?').get(no);
      if (!inv) return sendError(res, 404, 'Invoice not found');
      if (inv.status === 'Returned') return sendError(res, 400, 'Invoice is already returned');

      runTx(db, () => {
        const today = todayOffset(0);
        const ts = nowIso();
        db.prepare('UPDATE invoices SET status = ? WHERE no = ?').run('Returned', no);
        const codes = JSON.parse(inv.items_json || '[]');
        for (const code of codes) {
          const it = db.prepare('SELECT * FROM items WHERE code = ?').get(code);
          if (it) {
            db.prepare('UPDATE items SET status = ? WHERE code = ?').run(it.quick ? 'Quick' : 'In stock', code);
            db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
              .run(code, today, 'Returned from ' + no, ts);
          }
        }
        if (inv.paid > 0) {
          db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, 0, ?, ?, ?)')
            .run(today, 'Refund for return ' + no, 'Cash', inv.paid, 'refund', ts);
        }
        db.prepare("DELETE FROM staff_commissions WHERE invoice_no = ? AND status = 'Accrued'").run(no);
        addAudit(db, body.actor || 'Counter', 'Sales return', `${no} returned (${inr(inv.paid)} refunded)`, 'bd');
      });
      notifyChange(`Invoice ${no} returned`);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    // ---- CUSTOMERS ----
    if (method === 'POST' && pathname === '/api/customers') {
      const name = String(body.name || '').trim();
      const phoneDigits = digitsOnly(body.phone);
      if (!name) return sendError(res, 400, 'Enter the customer name.');
      if (phoneDigits.length !== 10) return sendError(res, 400, 'Mobile number must have 10 digits.');
      const formattedPhone = phoneDigits.slice(0, 5) + ' ' + phoneDigits.slice(5);

      const id = runTx(db, () => {
        const seq = getSetting(db, 'seq');
        const newId = 'C0' + (++seq.cu);
        setSetting(db, 'seq', seq);
        db.prepare(
          'INSERT INTO customers (id, name, phone, tier, ltv, bday, anniv, pref, adv, kyc, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 0, 0, ?)'
        ).run(newId, name, formattedPhone, 'Member', String(body.bday || ''), String(body.anniv || ''), String(body.pref || ''), nowIso());
        return newId;
      });
      notifyChange(`New customer ${name} added`);
      return sendJson(res, 201, { id, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/customers\/[^/]+\/tasks$/.test(pathname)) {
      const cid = decodeURIComponent(pathname.split('/')[3]);
      const title = String(body.title || '').trim();
      if (!title) return sendError(res, 400, 'Type the follow-up first');
      db.prepare('INSERT INTO customer_tasks (customer_id, title, due_date, done, created_at) VALUES (?, ?, ?, 0, ?)')
        .run(cid, title, todayOffset(1), nowIso());
      return sendJson(res, 201, { state: buildBootstrap(db, req) });
    }

    if (method === 'PATCH' && /^\/api\/customers\/[^/]+\/tasks\/\d+$/.test(pathname)) {
      const parts = pathname.split('/');
      const taskId = Number(parts[5]);
      const done = body.done ? 1 : 0;
      db.prepare('UPDATE customer_tasks SET done = ? WHERE id = ?').run(done, taskId);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/customers\/[^/]+\/notes$/.test(pathname)) {
      const cid = decodeURIComponent(pathname.split('/')[3]);
      const note = String(body.note || '').trim();
      if (!note) return sendError(res, 400, 'Type the note first');
      db.prepare('INSERT INTO customer_notes (customer_id, note, created_at) VALUES (?, ?, ?)')
        .run(cid, note, nowIso());
      return sendJson(res, 201, { state: buildBootstrap(db, req) });
    }

    // ---- SCHEMES & COLLECTIONS ----
    if (method === 'POST' && pathname === '/api/schemes') {
      const name = String(body.name || '').trim();
      const type = String(body.type || 'Gold saving');
      const monthly = Number(body.monthly);
      const tenure = Number(body.tenure);
      const bonus = String(body.bonus || 'No extra benefit').trim();
      if (!name) return sendError(res, 400, 'Give the scheme a name customers will recognise.');
      if (!(monthly >= 500)) return sendError(res, 400, 'Monthly amount should be at least ₹500.');
      if (!(tenure >= 3 && tenure <= 36)) return sendError(res, 400, 'Choose between 3 and 36 months.');

      const count = db.prepare('SELECT COUNT(*) AS cnt FROM schemes').get().cnt;
      const id = 'SC' + (count + 1);
      db.prepare('INSERT INTO schemes (id, name, type, monthly, tenure, bonus, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(id, name, type, monthly, tenure, bonus, nowIso());
      addAudit(db, 'Owner', 'Scheme created', `${name} (${type}, ${inr(monthly)} × ${tenure}m)`, 'ok');
      return sendJson(res, 201, { id, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/enrolments') {
      const { custId, schemeId, agent } = body;
      const dup = db.prepare("SELECT id FROM enrolments WHERE cust = ? AND scheme = ? AND status = 'Active'").get(custId, schemeId);
      if (dup) return sendError(res, 400, 'Customer is already in this scheme');

      const id = runTx(db, () => {
        const seq = getSetting(db, 'seq');
        const newId = ++seq.en;
        setSetting(db, 'seq', seq);
        db.prepare('INSERT INTO enrolments (id, cust, scheme, paid, due, agent, status, grams_booked, created_at) VALUES (?, ?, ?, 0, ?, ?, ?, 0, ?)')
          .run(newId, custId, schemeId, todayOffset(0), agent || 'Ravi', 'Active', nowIso());
        return newId;
      });
      notifyChange('Customer enrolled in scheme');
      return sendJson(res, 201, { id, state: buildBootstrap(db, req) });
    }

    if (method === 'PATCH' && /^\/api\/enrolments\/\d+\/agent$/.test(pathname)) {
      const id = Number(pathname.split('/')[3]);
      db.prepare('UPDATE enrolments SET agent = ? WHERE id = ?').run(String(body.agent || 'Ravi'), id);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/enrolments\/\d+\/redeem$/.test(pathname)) {
      const id = Number(pathname.split('/')[3]);
      const e = db.prepare('SELECT * FROM enrolments WHERE id = ?').get(id);
      if (!e || e.status !== 'Matured') return sendError(res, 400, 'Scheme is not ready for redemption');
      const sc = db.prepare('SELECT * FROM schemes WHERE id = ?').get(e.scheme);
      const amt = e.paid * sc.monthly;
      runTx(db, () => {
        db.prepare('UPDATE enrolments SET status = ? WHERE id = ?').run('Redeemed', id);
        db.prepare('UPDATE customers SET adv = adv + ? WHERE id = ?').run(amt, e.cust);
        db.prepare('INSERT INTO wallet_transactions (customer_id, on_date, description, amount, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(e.cust, todayOffset(0), 'Redeemed ' + sc.name, amt, nowIso());
        addAudit(db, 'Counter', 'Scheme redeemed', `${sc.name} redeemed for ${inr(amt)} credit`, 'ok');
      });
      notifyChange('Scheme redeemed');
      return sendJson(res, 200, { amt, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/collections/collect') {
      const { dueId, mode = 'Cash', by } = body;
      const result = runTx(db, () => collectDueTx(db, String(dueId), String(mode), by));
      notifyChange(`Payment collected: ${inr(result.amt)} from ${result.custName}`);
      return sendJson(res, 200, { ...result, state: buildBootstrap(db, req) });
    }

    // ---- ACCOUNTS ----
    if (method === 'POST' && pathname === '/api/accounts/expense') {
      const what = String(body.what || '').trim();
      const amount = Number(body.amount);
      const mode = String(body.mode || 'Cash');
      if (!what || !(amount > 0)) return sendError(res, 400, 'Enter what it was for and an amount above zero.');
      if (getSetting(db, 'day_closed_date', '') === todayOffset(0)) {
        return sendError(res, 400, 'Today is already closed. Add this tomorrow.');
      }
      db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, 0, ?, ?, ?)')
        .run(todayOffset(0), what, mode, amount, 'expense', nowIso());
      addAudit(db, 'Accounts', 'Expense recorded', `${what}: ${inr(amount)} (${mode})`, 'wn');
      notifyChange('New expense recorded');
      return sendJson(res, 201, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/accounts/close-day') {
      const counted = body.counted;
      if (counted === '' || counted === undefined || counted === null) {
        return sendError(res, 400, 'Enter the cash you counted.');
      }
      const today = todayOffset(0);
      const row = db.prepare("SELECT COALESCE(SUM(in_amt - out_amt), 0) AS expected FROM cashbook WHERE date = ? AND mode = 'Cash'").get(today);
      const diff = Number(counted) - row.expected;
      if (diff !== 0) {
        addAudit(db, 'Accounts', 'Day close mismatch', `Counted ${inr(counted)} vs expected ${inr(row.expected)}`, 'bd');
        return sendError(
          res,
          400,
          `Counted cash is ${inr(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than expected. Recount, or add the missing bill or expense, then try again.`
        );
      }
      setSetting(db, 'day_closed_date', today);
      addAudit(db, 'Accounts', 'Day closed', `Drawer cash matched at ${inr(counted)}`, 'ok');
      notifyChange('Day closed');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    // ---- KARIGAR FINE GOLD LEDGER ----
    if (method === 'POST' && pathname === '/api/karigar') {
      const karigar = String(body.karigar || '').trim();
      const work = String(body.work || '').trim();
      const purity = String(body.purity || '22K');
      const issuedG = Number(body.issuedG || 0);
      const labour = Number(body.labour || 0);
      const dueDate = String(body.dueDate || '25 Dec').trim();
      if (!karigar || !work) return sendError(res, 400, 'Enter karigar name and work details.');
      const factor = purity === '24K' ? 1 : purity === '18K' ? 0.75 : 0.916;
      const fineIssued = +(issuedG * factor).toFixed(2);
      const count = db.prepare('SELECT COUNT(*) AS cnt FROM karigar_ledger').get().cnt;
      const jobNo = 'JW-' + (205 + count);
      const ts = nowIso();
      runTx(db, () => {
        db.prepare('INSERT INTO karigar_ledger (job_no, karigar, work, purity, issued_g, fine_issued_g, received_g, loss_g, labour, due_date, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?)')
          .run(jobNo, karigar, work, purity, issuedG, fineIssued, labour, dueDate, 'Metal issued', ts);
        db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)')
          .run('karigar', JSON.stringify([jobNo, karigar, work, `${issuedG} g (${fineIssued} g fine)`, dueDate, 'Metal issued']), ts);
        addAudit(db, 'Workshop', 'Karigar job issued', `${jobNo} to ${karigar}: ${issuedG} g ${purity} (${fineIssued} g 24K fine)`, 'ok');
      });
      return sendJson(res, 201, { jobNo, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/karigar\/[^/]+\/advance$/.test(pathname)) {
      const jobNo = decodeURIComponent(pathname.split('/')[3]);
      const job = db.prepare('SELECT * FROM karigar_ledger WHERE job_no = ?').get(jobNo);
      if (!job) return sendError(res, 404, 'Karigar job not found');
      const flow = ['Metal issued', 'In making', 'Quality check', 'Received'];
      const idx = flow.indexOf(job.status);
      if (idx < 0 || idx >= flow.length - 1) return sendError(res, 400, 'Job is already received');
      const nextStatus = flow[idx + 1];
      const receivedG = body.receivedG !== undefined ? Number(body.receivedG) : job.issued_g;
      const lossG = nextStatus === 'Received' ? Math.max(0, +(job.issued_g - receivedG).toFixed(2)) : job.loss_g;
      const labour = body.labour !== undefined ? Number(body.labour) : job.labour;
      runTx(db, () => {
        db.prepare('UPDATE karigar_ledger SET status = ?, received_g = ?, loss_g = ?, labour = ? WHERE job_no = ?')
          .run(nextStatus, receivedG, lossG, labour, jobNo);
        const rows = db.prepare("SELECT id, row_json FROM module_entries WHERE module_key = 'karigar'").all();
        for (const r of rows) {
          const cells = JSON.parse(r.row_json);
          if (cells[0] === jobNo) {
            cells[5] = nextStatus;
            db.prepare('UPDATE module_entries SET row_json = ? WHERE id = ?').run(JSON.stringify(cells), r.id);
          }
        }
        if (nextStatus === 'Received') {
          addAudit(db, 'Workshop', 'Karigar job received', `${jobNo}: received ${receivedG} g, making loss ${lossG} g, labour ${inr(labour)}`, 'ok');
        }
      });
      return sendJson(res, 200, { nextStatus, state: buildBootstrap(db, req) });
    }

    // ---- OLD GOLD -> BULLION & GOLD LOANS ----
    if (method === 'POST' && /^\/api\/oldgold\/\d+\/to-bullion$/.test(pathname)) {
      const entryId = Number(pathname.split('/')[3]);
      const row = db.prepare("SELECT * FROM module_entries WHERE id = ? AND module_key = 'oldgold'").get(entryId);
      if (!row) return sendError(res, 404, 'Old gold entry not found');
      const cells = JSON.parse(row.row_json);
      const netMatch = /([\d.]+)/.exec(cells[3] || '');
      const netG = netMatch ? Number(netMatch[1]) : 10;
      const factor = cells[2] === '24K' ? 1 : cells[2] === '18K' ? 0.75 : 0.916;
      const pureG = +(netG * factor * 0.97).toFixed(2);
      const rates = getSetting(db, 'rates');
      const bCount = db.prepare("SELECT COUNT(*) AS cnt FROM module_entries WHERE module_key = 'bullion'").get().cnt;
      const barNo = 'B-' + (1008 + bCount);
      runTx(db, () => {
        cells[5] = 'Melted';
        db.prepare('UPDATE module_entries SET row_json = ? WHERE id = ?').run(JSON.stringify(cells), entryId);
        db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)')
          .run('bullion', JSON.stringify([barNo, 'Gold', `${pureG} g`, '999', `${inr(rates.g24)} / g`, 'In vault']), nowIso());
        addAudit(db, 'Refinery', 'Old gold refined to bullion', `${cells[0]} melted into ${barNo} (${pureG} g 999)`, 'ok');
      });
      return sendJson(res, 200, { barNo, pureG, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/loans') {
      const custName = String(body.customer || '').trim();
      const goldWeight = Number(body.goldWeight || 0);
      const purity = String(body.purity || '22K');
      const amount = Number(body.amount || 0);
      const interest = String(body.interest || '1.5% a month');
      if (!custName || !(goldWeight > 0) || !(amount > 0)) {
        return sendError(res, 400, 'Enter customer, gold weight, and loan amount.');
      }
      const rates = getSetting(db, 'rates');
      const rate = purity === '24K' ? rates.g24 : purity === '18K' ? rates.g18 : rates.g22;
      const maxLtv = Math.round(goldWeight * rate * 0.75);
      if (amount > maxLtv) {
        return sendError(res, 400, `Exceeds 75% LTV limit (${inr(maxLtv)} max for ${goldWeight} g ${purity}).`);
      }
      const lCount = db.prepare("SELECT COUNT(*) AS cnt FROM module_entries WHERE module_key = 'loans'").get().cnt;
      const loanNo = 'GL-' + (32 + lCount);
      const ts = nowIso();
      runTx(db, () => {
        db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)')
          .run('loans', JSON.stringify([loanNo, custName, `${goldWeight} g ${purity}`, inr(amount), interest, 'Active']), ts);
        db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, 0, ?, ?, ?)')
          .run(todayOffset(0), `Gold loan ${loanNo} · ${custName}`, 'Cash', amount, 'loan', ts);
        addAudit(db, 'Loans', 'Gold loan disbursed', `${loanNo} to ${custName} for ${inr(amount)} (${goldWeight} g ${purity})`, 'ok');
      });
      return sendJson(res, 201, { loanNo, state: buildBootstrap(db, req) });
    }

    // ---- STAFF, ATTENDANCE & COMMISSIONS ----
    if (method === 'POST' && pathname === '/api/staff') {
      const name = String(body.name || '').trim();
      const role = String(body.role || 'Sales executive').trim();
      const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all();
      const br = branches.find(b => b.name === body.branchName) || branches[Number(body.branch) || 0] || branches[0];
      const phone = String(body.phone || '').trim();
      const target = Math.max(0, Number(body.target) || 0);
      const baseSalary = Math.max(0, Number(body.baseSalary) || 0);
      const commRate = Math.max(0, Number(body.commRate) || 0);
      if (!name) return sendError(res, 400, 'Enter the staff member name.');
      const count = db.prepare('SELECT COUNT(*) AS cnt FROM staff').get().cnt;
      const id = 'STF-' + String(count + 1).padStart(2, '0');
      const ts = nowIso();
      runTx(db, () => {
        db.prepare(
          'INSERT INTO staff (id, name, role, branch, phone, monthly_target, base_salary, comm_rate, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(id, name, role, br.id, phone, target, baseSalary, commRate, 'Present', ts);
        db.prepare(
          'INSERT OR IGNORE INTO staff_attendance (staff_id, date, status, check_in, check_out, notes) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(id, todayOffset(0), 'Present', '09:45 AM', '', 'Joined shift');
        addAudit(db, 'Owner', 'Staff added', `${name} (${role} at ${br.name}, ${commRate}% comm)`, 'ok');
      });
      notifyChange(`New staff member ${name} added`);
      return sendJson(res, 201, { id, state: buildBootstrap(db, req) });
    }

    if (method === 'PATCH' && /^\/api\/staff\/[^/]+$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[3]);
      const st = db.prepare('SELECT * FROM staff WHERE id = ?').get(id);
      if (!st) return sendError(res, 404, 'Staff member not found');
      const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all();
      const br = body.branchName ? (branches.find(b => b.name === body.branchName) || { id: st.branch }) : { id: st.branch };
      const role = body.role !== undefined ? String(body.role).trim() : st.role;
      const target = body.target !== undefined ? Math.max(0, Number(body.target) || 0) : st.monthly_target;
      const baseSalary = body.baseSalary !== undefined ? Math.max(0, Number(body.baseSalary) || 0) : st.base_salary;
      const commRate = body.commRate !== undefined ? Math.max(0, Number(body.commRate) || 0) : st.comm_rate;
      db.prepare('UPDATE staff SET role = ?, branch = ?, monthly_target = ?, base_salary = ?, comm_rate = ? WHERE id = ?')
        .run(role, br.id, target, baseSalary, commRate, id);
      addAudit(db, 'Owner', 'Staff updated', `${st.name}: target ${inr(target)}, base ${inr(baseSalary)}, comm ${commRate}%`, 'ok');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/staff\/[^/]+\/attendance$/.test(pathname)) {
      const id = decodeURIComponent(pathname.split('/')[3]);
      const st = db.prepare('SELECT * FROM staff WHERE id = ?').get(id);
      if (!st) return sendError(res, 404, 'Staff member not found');
      const date = String(body.date || todayOffset(0));
      const status = String(body.status || 'Present');
      const checkIn = body.checkIn !== undefined ? String(body.checkIn) : (status === 'Present' || status === 'Half day' ? '09:45 AM' : '');
      const checkOut = body.checkOut !== undefined ? String(body.checkOut) : (status === 'Half day' ? '02:00 PM' : '');
      const notes = String(body.notes || '');
      runTx(db, () => {
        db.prepare(
          'INSERT INTO staff_attendance (staff_id, date, status, check_in, check_out, notes) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out, notes = excluded.notes'
        ).run(id, date, status, checkIn, checkOut, notes);
        if (date === todayOffset(0)) {
          db.prepare('UPDATE staff SET status = ? WHERE id = ?').run(status, id);
        }
      });
      notifyChange(`Attendance updated for ${st.name}`);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/staff\/commissions\/\d+\/pay$/.test(pathname)) {
      const cid = Number(pathname.split('/')[4]);
      const comm = db.prepare('SELECT * FROM staff_commissions WHERE id = ?').get(cid);
      if (!comm || comm.status === 'Paid') return sendError(res, 400, 'Commission is not pending payment');
      const today = todayOffset(0);
      const mode = String(body.mode || 'Bank');
      const ts = nowIso();
      runTx(db, () => {
        db.prepare("UPDATE staff_commissions SET status = 'Paid', paid_on = ? WHERE id = ?").run(today, cid);
        db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, 0, ?, ?, ?)')
          .run(today, `Commission payout · ${comm.staff_name} (${comm.invoice_no})`, mode, comm.commission_amt, 'expense', ts);
        addAudit(db, 'Owner', 'Commission paid', `${comm.staff_name}: ${inr(comm.commission_amt)} for ${comm.invoice_no} (${mode})`, 'ok');
      });
      notifyChange(`Commission paid to ${comm.staff_name}`);
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/staff\/[^/]+\/pay-commissions$/.test(pathname)) {
      const sid = decodeURIComponent(pathname.split('/')[3]);
      const st = db.prepare('SELECT * FROM staff WHERE id = ?').get(sid);
      if (!st) return sendError(res, 404, 'Staff member not found');
      const pending = db.prepare("SELECT * FROM staff_commissions WHERE staff_id = ? AND status = 'Accrued'").all(sid);
      if (!pending.length) return sendError(res, 400, 'No accrued commissions due for this staff member');
      const totalAmt = pending.reduce((s, c) => s + c.commission_amt, 0);
      const today = todayOffset(0);
      const mode = String(body.mode || 'Bank');
      const ts = nowIso();
      runTx(db, () => {
        db.prepare("UPDATE staff_commissions SET status = 'Paid', paid_on = ? WHERE staff_id = ? AND status = 'Accrued'").run(today, sid);
        db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, 0, ?, ?, ?)')
          .run(today, `Commission payout · ${st.name} (${pending.length} bills)`, mode, totalAmt, 'expense', ts);
        addAudit(db, 'Owner', 'Commissions settled', `${st.name}: ${inr(totalAmt)} across ${pending.length} bill(s) via ${mode}`, 'ok');
      });
      notifyChange(`All commissions paid to ${st.name}`);
      return sendJson(res, 200, { paidAmount: totalAmt, count: pending.length, state: buildBootstrap(db, req) });
    }

    // ---- MODULES (14 SUMMARY MODULES) ----
    if (method === 'POST' && /^\/api\/modules\/[^/]+$/.test(pathname)) {
      const key = pathname.split('/')[3];
      const def = MODULE_DEFS[key];
      if (!def) return sendError(res, 404, 'Module not found');
      const cells = Array.isArray(body.cells) ? body.cells.map(v => String(v || '').trim() || '—') : [];
      if (!cells[0] || cells[0] === '—') {
        return sendError(res, 400, 'Enter the ' + def.cols[0].toLowerCase() + '.');
      }
      db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)')
        .run(key, JSON.stringify(cells), nowIso());
      notifyChange(`New entry in ${def.title}`);
      return sendJson(res, 201, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && /^\/api\/modules\/[^/]+\/\d+\/advance$/.test(pathname)) {
      const parts = pathname.split('/');
      const key = parts[3];
      const entryId = Number(parts[4]);
      const def = MODULE_DEFS[key];
      if (!def) return sendError(res, 404, 'Module not found');
      const row = db.prepare('SELECT * FROM module_entries WHERE id = ? AND module_key = ?').get(entryId, key);
      if (!row) return sendError(res, 404, 'Entry not found');
      const cells = JSON.parse(row.row_json);
      const si = def.cols.length - 1;
      const idx = def.flow.indexOf(cells[si]);
      if (idx < 0 || idx >= def.flow.length - 1) return sendError(res, 400, 'Entry is already at final step');
      cells[si] = def.flow[idx + 1];
      db.prepare('UPDATE module_entries SET row_json = ? WHERE id = ?').run(JSON.stringify(cells), entryId);
      notifyChange(`${def.title} updated`);
      return sendJson(res, 200, { nextStatus: cells[si], state: buildBootstrap(db, req) });
    }

    // ---- SETTINGS, PIN LOCK & RESET ----
    if (method === 'PATCH' && pathname === '/api/settings/cfg') {
      const key = String(body.key || '');
      const cfg = getSetting(db, 'cfg');
      if (!(key in cfg)) return sendError(res, 400, 'Unknown setting');
      if ((key === 'pos' || key === 'inv') && cfg[key]) {
        const heldCount = db.prepare('SELECT COUNT(*) AS cnt FROM held_bills').get().cnt;
        if (heldCount > 0) {
          return sendError(res, 400, 'Finish or clear the held bills before turning this off.');
        }
      }
      cfg[key] = !cfg[key];
      setSetting(db, 'cfg', cfg);
      addAudit(db, 'Owner', 'Feature toggled', `${key} turned ${cfg[key] ? 'ON' : 'OFF'}`, 'wn');
      return sendJson(res, 200, { cfg, state: buildBootstrap(db, req) });
    }

    if (method === 'PATCH' && pathname === '/api/settings/shop') {
      const current = getSetting(db, 'shop_profile', {});
      const next = {
        name: String(body.name || current.name || 'C&D Global Jewellers').trim(),
        gstin: String(body.gstin || current.gstin || '').trim(),
        bis: String(body.bis || current.bis || '').trim(),
        address: String(body.address || current.address || '').trim(),
        phone: String(body.phone || current.phone || '').trim()
      };
      setSetting(db, 'shop_profile', next);
      if (body.ownerPin && /^\d{4}$/.test(String(body.ownerPin))) {
        setSetting(db, 'owner_pin', String(body.ownerPin));
      }
      addAudit(db, 'Owner', 'Shop profile updated', `${next.name} (${next.gstin})`, 'ok');
      return sendJson(res, 200, { shopProfile: next, state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/settings/pin-verify') {
      const pin = String(body.pin || '').trim();
      const expected = getSetting(db, 'owner_pin', '1234');
      if (pin !== String(expected)) return sendError(res, 403, 'Incorrect Owner PIN (default is 1234).');
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && pathname === '/api/settings/reset') {
      resetDatabase();
      notifyChange('Database reset to sample data');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    // ---- CUSTOMER WEBSITE (PORTAL) ----
    if (method === 'POST' && pathname === '/api/portal/otp') {
      const phoneDigits = digitsOnly(body.phone);
      if (phoneDigits.length !== 10) return sendError(res, 400, 'Enter your 10-digit mobile number.');
      const cust = db.prepare('SELECT * FROM customers').all().find(c => digitsOnly(c.phone) === phoneDigits);
      if (!cust) return sendError(res, 404, 'This number is not registered. Use Sign up to create your account.');
      return sendJson(res, 200, { ok: true, demoOtp: '1234' });
    }

    if (method === 'POST' && pathname === '/api/portal/verify') {
      const phoneDigits = digitsOnly(body.phone);
      const otp = String(body.otp || '').trim();
      if (otp !== '1234') return sendError(res, 400, 'That OTP is not right. In this demo the OTP is 1234.');
      const cust = db.prepare('SELECT * FROM customers').all().find(c => digitsOnly(c.phone) === phoneDigits);
      if (!cust) return sendError(res, 404, 'Customer not found.');
      const token = crypto.randomBytes(24).toString('hex');
      const cart = Array.isArray(body.cart) ? body.cart : [];
      const wish = Array.isArray(body.wish) ? body.wish : [];
      db.prepare('INSERT INTO customer_sessions (token, customer_id, wish_json, cart_json, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(token, cust.id, JSON.stringify(wish), JSON.stringify(cart), nowIso());
      return sendJson(
        res,
        200,
        { customerId: cust.id, customerName: cust.name, state: buildBootstrap(db, { headers: { ...req.headers, cookie: `jos_cust=${token}` } }) },
        { 'Set-Cookie': `jos_cust=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000` }
      );
    }

    if (method === 'POST' && pathname === '/api/portal/signup') {
      const name = String(body.name || '').trim();
      const phoneDigits = digitsOnly(body.phone);
      if (!name) return sendError(res, 400, 'Enter your name.');
      if (phoneDigits.length !== 10) return sendError(res, 400, 'Mobile number must have 10 digits.');
      const exists = db.prepare('SELECT * FROM customers').all().find(c => digitsOnly(c.phone) === phoneDigits);
      if (exists) return sendError(res, 400, 'This number already has an account. Please login.');

      const formattedPhone = phoneDigits.slice(0, 5) + ' ' + phoneDigits.slice(5);
      const token = crypto.randomBytes(24).toString('hex');
      const cart = Array.isArray(body.cart) ? body.cart : [];
      const wish = Array.isArray(body.wish) ? body.wish : [];

      const custId = runTx(db, () => {
        const seq = getSetting(db, 'seq');
        const newId = 'C0' + (++seq.cu);
        setSetting(db, 'seq', seq);
        const ts = nowIso();
        db.prepare(
          'INSERT INTO customers (id, name, phone, tier, ltv, bday, anniv, pref, adv, kyc, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, 0, 0, ?)'
        ).run(newId, name, formattedPhone, 'Member', '', '', '', ts);
        db.prepare('INSERT INTO customer_sessions (token, customer_id, wish_json, cart_json, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(token, newId, JSON.stringify(wish), JSON.stringify(cart), ts);
        return newId;
      });

      notifyChange(`New online customer ${name} registered`);
      return sendJson(
        res,
        201,
        { customerId: custId, customerName: name, state: buildBootstrap(db, { headers: { ...req.headers, cookie: `jos_cust=${token}` } }) },
        { 'Set-Cookie': `jos_cust=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000` }
      );
    }

    if (method === 'POST' && pathname === '/api/portal/logout') {
      const sess = getCustomerSession(db, req);
      if (sess) db.prepare('DELETE FROM customer_sessions WHERE token = ?').run(sess.token);
      return sendJson(
        res,
        200,
        { state: buildBootstrap(db, { headers: {} }) },
        { 'Set-Cookie': 'jos_cust=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' }
      );
    }

    if (method === 'PUT' && pathname === '/api/portal/state') {
      const sess = getCustomerSession(db, req);
      if (sess) {
        const wish = Array.isArray(body.wish) ? body.wish : sess.wish;
        const cart = Array.isArray(body.cart) ? body.cart : sess.cart;
        db.prepare('UPDATE customer_sessions SET wish_json = ?, cart_json = ? WHERE token = ?')
          .run(JSON.stringify(wish), JSON.stringify(cart), sess.token);
      }
      return sendJson(res, 200, { ok: true });
    }

    if (method === 'POST' && pathname === '/api/portal/wallet/topup') {
      const sess = getCustomerSession(db, req);
      const custId = (sess && sess.customerId) || body.customerId;
      const amt = Number(body.amount);
      const mode = String(body.mode || 'UPI');
      const bankMode = mode === 'Net banking' ? 'Bank' : mode;
      if (!custId) return sendError(res, 401, 'Please login first');
      if (!(amt >= 100)) return sendError(res, 400, 'Enter an amount of ₹100 or more');

      runTx(db, () => {
        const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(custId);
        if (!c) throw new Error('Customer not found');
        const today = todayOffset(0);
        const ts = nowIso();
        db.prepare('UPDATE customers SET adv = adv + ? WHERE id = ?').run(amt, c.id);
        db.prepare('INSERT INTO wallet_transactions (customer_id, on_date, description, amount, created_at) VALUES (?, ?, ?, ?, ?)')
          .run(c.id, today, 'Added online by ' + mode, amt, ts);
        db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
          .run(today, 'Wallet top-up · ' + c.name, bankMode, amt, 'advance', ts);
      });
      notifyChange('Online wallet top-up received');
      return sendJson(res, 200, { state: buildBootstrap(db, req) });
    }

    if (method === 'POST' && pathname === '/api/portal/checkout') {
      const sess = getCustomerSession(db, req);
      const custId = (sess && sess.customerId) || body.customerId;
      if (!custId) return sendError(res, 401, 'Please login to pay for your order');
      const cartCodes = Array.isArray(body.cart) ? body.cart : [];
      const useWallet = !!body.useWallet;
      const mode = String(body.mode || 'UPI');
      const delivery = String(body.delivery || 'Store pickup');
      const bankMode = mode === 'Net banking' ? 'Bank' : mode;

      const rates = getSetting(db, 'rates');
      const agents = db.prepare('SELECT name FROM agents ORDER BY id').all().map(r => r.name);

      const resOrder = runTx(db, () => {
        const c = db.prepare('SELECT * FROM customers WHERE id = ?').get(custId);
        if (!c) throw new Error('Customer not found');
        const its = cartCodes.map(code => db.prepare('SELECT * FROM items WHERE code = ?').get(code))
          .filter(i => i && i.status === 'In stock');
        if (!its.length) throw new Error('Your cart items are no longer available');

        const sub = its.reduce((s, it) => s + priceItem(it, rates).sub, 0);
        const gst = Math.round(sub * 0.03);
        const advUsed = useWallet ? Math.min(c.adv, sub + gst) : 0;
        const total = sub + gst - advUsed;

        const seq = getSetting(db, 'seq');
        const invNo = 'INV-' + (++seq.inv);
        const webNo = 'WEB-' + (++seq.web);
        setSetting(db, 'seq', seq);

        const today = todayOffset(0);
        const ts = nowIso();
        const br = its[0].branch;

        for (const it of its) {
          db.prepare('UPDATE items SET status = ? WHERE code = ?').run('Sold', it.code);
          db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)')
            .run(it.code, today, `Sold online on ${invNo} to ${c.name}`, ts);
        }

        if (advUsed > 0) {
          db.prepare('UPDATE customers SET adv = adv - ? WHERE id = ?').run(advUsed, c.id);
          db.prepare('INSERT INTO wallet_transactions (customer_id, on_date, description, amount, created_at) VALUES (?, ?, ?, ?, ?)')
            .run(c.id, today, 'Used for order ' + webNo, -advUsed, ts);
        }

        if (total > 0) {
          db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, ?, 0, ?, ?)')
            .run(today, 'Online sale ' + invNo, bankMode, total, 'sale', ts);
        }

        const kObj = { sub, disc: 0, gst, og: 0, adv: advUsed };
        db.prepare(
          'INSERT INTO invoices (no, date, cust, items_json, total, paid, mode, branch, status, agent, cat, salesperson, k_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(
          invNo,
          today,
          c.id,
          JSON.stringify(its.map(i => i.code)),
          total,
          total,
          total > 0 ? 'Online · ' + mode : 'Wallet',
          br,
          'Paid',
          agents[br] || agents[0] || 'Ravi',
          its[0].cat,
          'Online Store',
          JSON.stringify(kObj),
          ts
        );

        const storeRow = [
          webNo,
          c.name,
          its.map(i => i.name).join(', '),
          inr(total),
          total > 0 ? 'Paid online' : 'Paid from wallet',
          'New'
        ];
        db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)')
          .run('store', JSON.stringify(storeRow), ts);

        if (sess) {
          db.prepare('UPDATE customer_sessions SET cart_json = ? WHERE token = ?').run('[]', sess.token);
        }

        addAudit(db, c.name, 'Online order placed', `${webNo} (${invNo}) for ${inr(total)}`, 'ok');
        return { invNo, webNo, delivery };
      });

      notifyChange(`New online order ${resOrder.webNo} placed!`);
      return sendJson(res, 201, { ...resOrder, state: buildBootstrap(db, req) });
    }

    return sendError(res, 404, 'API endpoint not found');
  } catch (err) {
    console.error('[API ERROR]', method, pathname, err);
    return sendError(res, 400, err.message || 'Unexpected error');
  }
}

module.exports = { handleApi };
