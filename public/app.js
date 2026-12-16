'use strict';

/* ============ helpers ============ */
const $ = (s, r = document) => r.querySelector(s);
const x = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const g = n => (+n).toFixed(2) + ' g';
const NOW = new Date();
const d = n => { const t = new Date(NOW); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const fd = s => new Date(s + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const fdt = iso => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const ic = n => `<i data-lucide="${n}"></i>`;
const icons = () => { try { window.lucide && lucide.createIcons(); } catch (e) {} };
const val = id => { const e = $('#' + id); return e ? e.value.trim() : ''; };
const sum = (a, f) => a.reduce((t, v) => t + f(v), 0);

const TONE = {
  Paid: 'ok', 'In stock': 'ok', Active: 'ok', Received: 'ok', Delivered: 'ok', Present: 'ok', Open: 'ok', Sent: 'ok', Closed: 'ok', Mapped: 'ok', 'In vault': 'ok', Billed: 'ok',
  Matured: 'gd', Redeemed: 'gd', Ready: 'gd', Gold: 'gd', Platinum: 'gd', Converted: 'gd',
  'Pay later': 'wn', 'On hold': 'wn', 'In transit': 'wn', 'Half day': 'wn', 'On leave': 'wn', Accrued: 'wn', Overdue: 'bd', Missing: 'bd', Damaged: 'bd', Returned: 'bd', 'Interest due': 'bd', Absent: 'bd', 'Needs reprint': 'wn', 'Due today': 'wn', Sold: '', Cancelled: 'bd', 'Waiting approval': 'wn'
};
const bdg = s => `<span class="bdg ${TONE[s] ?? 'wn'}">${x(s)}</span>`;
const kpi = (l, v, s = '', t = '') => `<div class="kpi ${t}"><span>${l}</span><b>${v}</b><small>${s}</small></div>`;
const tbl = (h, rows, empty = 'Nothing here yet') => rows.length
  ? `<div class="tw"><table><thead><tr>${h.map(c => `<th${c.startsWith('>') ? ' class="num"' : ''}>${c.replace('>', '')}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
  : `<div class="empty">${ic('inbox')}<b>${empty}</b>Try a different search or filter.</div>`;
const head = (t, s, act = '', crumb = '') => `<div class="ph"><div>${crumb ? `<div class="crumb">${crumb}</div>` : ''}<h1>${t}</h1><p class="sub">${s}</p></div><div class="row">${act}</div></div>`;
const btn = (label, act, arg = '', cls = '', icon = '') => `<button class="btn ${cls}" data-act="${act}" data-arg="${x(arg)}">${icon ? ic(icon) : ''}${label}</button>`;

function toast(m, err) {
  const t = document.createElement('div');
  t.className = 'toast' + (err ? ' e' : '');
  t.textContent = m;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 3800);
}

function modal(title, body, foot = '') {
  $('#modal').innerHTML = `<header><h2>${title}</h2><button class="ib" data-act="closeM" aria-label="Close">${ic('x')}</button></header><div class="mb">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}`;
  $('#mov').classList.add('open');
  icons();
  const f = $('#modal input,#modal select');
  f && f.focus();
}

function drawer(title, body, foot = '') {
  $('#drawer').innerHTML = `<header><h2>${title}</h2><button class="ib" data-act="closeD" aria-label="Close">${ic('x')}</button></header><div class="mb" style="flex:1">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}`;
  $('#dov').classList.add('open');
  icons();
}

let askFn = null;
function ask(title, msg, yes, fn) {
  askFn = fn;
  modal(title, `<p style="margin:0">${msg}</p>`, btn('Cancel', 'closeM') + btn(yes, 'askYes', '', 'p'));
}
const fld = (id, label, type = 'text', v = '', extra = '') => `<div class="fld"><label for="${id}">${label}</label><input class="in" id="${id}" type="${type}" value="${x(v)}" ${extra}></div>`;
const sel = (id, label, opts, v = '') => `<div class="fld"><label for="${id}">${label}</label><select class="in" id="${id}">${opts.map(o => `<option${o == v ? ' selected' : ''}>${x(o)}</option>`).join('')}</select></div>`;

/* ============ state synced with backend ============ */
let BR = ['Main Showroom', 'City Centre', 'Lake Road'];
let AGENTS = ['Ravi', 'Sana', 'Kiran'];
let TREND = [9.4, 12.1, 8.7, 14.6, 11.2, 16.8, 19.5, 10.3, 13.7, 12.9, 15.4, 21.2, 17.6];
let MONTH_BASE = 18460000;
let MODS = {};
let SALESPEOPLE = ['Deepa', 'Vikram', 'Imran', 'Asha', 'Sunita'];

const S = {
  ready: false,
  role: localStorage.getItem('jos-role') || 'owner',
  branch: Number(localStorage.getItem('jos-branch') ?? -1),
  route: 'dashboard',
  tab: {},
  custId: null,
  f: {},
  rates: { g24: 12680, g22: 11620, g18: 9510, ag: 158, pt: 4250 },
  prev: { g24: 12610, g22: 11560, g18: 9460, ag: 156, pt: 4220 },
  rateMeta: null,
  pending: null,
  locked: false,
  rules: [],
  cfg: { pos: true, inv: true, loans: true, scan: false, pinLock: false },
  shopProfile: { name: 'C&D Global Jewellers', gstin: '36AABCC1234D1Z5', bis: 'BIS-HM/C-88412', address: 'MG Road, Main Showroom, Hyderabad 500001', phone: '+91 40 2345 6789' },
  bill: null,
  held: [],
  estimates: [],
  karigarLedger: [],
  auditLogs: [],
  staff: [],
  staffAttendance: [],
  staffCommissions: [],
  dayClosed: false,
  seq: { q: 100, inv: 2048, rc: 5120, it: 1019, cu: 11, en: 8, web: 204, est: 100 },
  rateHistory: [],
  customers: [],
  items: [],
  invoices: [],
  schemes: [],
  enrolls: [],
  cash: [],
  receipts: [],
  uploadUrl: ''
};

const NAV = [
  ['Daily work', [['dashboard', 'Dashboard', 'layout-dashboard'], ['billing', 'Billing', 'receipt'], ['customers', 'Customers', 'users'], ['collections', 'Collections', 'hand-coins']]],
  ['Stock', [['inventory', 'Inventory', 'gem'], ['rates', 'Gold rates', 'trending-up'], ['m-purchases', 'Purchases', 'truck'], ['m-oldgold', 'Old gold', 'recycle'], ['m-tags', 'Tags', 'barcode']]],
  ['Savings', [['schemes', 'Saving schemes', 'piggy-bank']]],
  ['Workshop', [['m-karigar', 'Karigar', 'hammer'], ['m-repairs', 'Repairs', 'wrench'], ['m-orders', 'Orders', 'clipboard-list']]],
  ['Money', [['accounts', 'Accounts', 'wallet'], ['m-b2b', 'Wholesale', 'building-2'], ['m-loans', 'Gold loans', 'landmark'], ['m-bullion', 'Bullion', 'layers']]],
  ['Grow', [['m-loyalty', 'Loyalty', 'award'], ['m-marketing', 'Marketing', 'megaphone'], ['m-store', 'Online orders', 'shopping-bag'], ['shop', 'Customer website', 'globe']]],
  ['Business', [['m-branches', 'Branches', 'store'], ['m-staff', 'Staff', 'user-cog'], ['reports', 'Reports', 'file-text'], ['insights', 'Insights', 'sparkles'], ['auditlog', 'Audit log', 'shield-check'], ['modules', 'All modules', 'layout-grid'], ['setup', 'Settings', 'settings']]]
];
const ALLOW = {
  owner: null,
  cashier: ['dashboard', 'billing', 'customers', 'schemes', 'rates', 'm-repairs', 'm-orders'],
  inventory: ['dashboard', 'inventory', 'rates', 'm-purchases', 'm-tags', 'm-oldgold', 'm-branches'],
  agent: ['dashboard', 'collections', 'customers']
};
const can = r => !(r === 'billing' && !S.cfg.pos) && !(['inventory', 'm-tags'].includes(r) && !S.cfg.inv) && !(r === 'm-loans' && !S.cfg.loans) && (!ALLOW[S.role] || ALLOW[S.role].includes(r));

/* ============ API client ============ */
function applyState(data) {
  if (!data) return;
  BR = data.branches;
  AGENTS = data.agents;
  TREND = data.trend;
  MONTH_BASE = data.monthBase;
  MODS = data.mods;
  S.rates = data.rates;
  S.prev = data.prev;
  S.rateMeta = data.rateMeta || null;
  S.pending = data.pending;
  S.locked = data.locked;
  S.cfg = data.cfg;
  if (data.shopProfile) S.shopProfile = data.shopProfile;
  S.dayClosed = data.dayClosed;
  S.seq = data.seq;
  S.rateHistory = data.rateHistory || [];
  S.rules = data.rules;
  S.customers = data.customers;
  S.items = data.items;
  S.invoices = data.invoices;
  S.estimates = data.estimates || [];
  S.karigarLedger = data.karigarLedger || [];
  S.auditLogs = data.auditLogs || [];
  S.staff = data.staff || [];
  S.staffAttendance = data.staffAttendance || [];
  S.staffCommissions = data.staffCommissions || [];
  if (S.staff.length) SALESPEOPLE = S.staff.map(s => s.name);
  S.schemes = data.schemes;
  S.enrolls = data.enrolls;
  S.cash = data.cash;
  S.receipts = data.receipts;
  S.held = data.held;
  S.ready = true;

  if (data.portalSession) {
    P.user = data.portalSession.user;
    P.cart = data.portalSession.cart || [];
    P.wish = data.portalSession.wish || [];
  }

  const branchSel = $('#branch');
  if (branchSel) {
    branchSel.innerHTML = `<option value="-1">All branches</option>${BR.map((b, i) => `<option value="${i}">${x(b)}</option>`).join('')}`;
    branchSel.value = String(S.branch);
  }
  const roleSel = $('#role');
  if (roleSel && S.role !== 'customer') roleSel.value = S.role;
}

async function api(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  if (data.state) applyState(data.state);
  return data;
}

/* ============ business logic ============ */
const cust = id => S.customers.find(c => c.id === id);
const item = c => S.items.find(i => i.code === c);
const scheme = id => S.schemes.find(s => s.id === id);
const rateFor = i => i.metal === 'Silver' ? S.rates.ag : i.metal === 'Platinum' ? S.rates.pt : ({ '24K': S.rates.g24, '22K': S.rates.g22, '18K': S.rates.g18 }[i.purity]);
function price(i) {
  const net = +(i.gross - i.stoneWt).toFixed(2);
  const r = rateFor(i);
  const metal = net * r;
  const wast = net * i.wastage / 100 * r;
  const mk = net * i.making;
  return { net, r, metal, wast, mk, stone: i.stone, sub: Math.round(metal + wast + mk + i.stone) };
}
const brOK = b => S.branch < 0 || b === S.branch;
const stock = () => S.items.filter(i => i.status === 'In stock' && brOK(i.branch));
const todayInv = () => S.invoices.filter(v => v.date === d(0) && v.status !== 'Returned' && brOK(v.branch));
const outstanding = () => sum(S.invoices.filter(v => v.status !== 'Returned'), v => v.total - v.paid);
function dues() {
  const o = [];
  S.enrolls.forEach(e => {
    if (e.status !== 'Active') return;
    const sc = scheme(e.scheme);
    o.push({ id: 'E' + e.id, cust: e.cust, what: `${sc.name} · instalment ${e.paid + 1} of ${sc.tenure}`, amt: sc.monthly, due: e.due, agent: e.agent, ref: e });
  });
  S.invoices.forEach(v => {
    if (v.status !== 'Returned' && v.total > v.paid) {
      o.push({ id: 'V' + v.no, cust: v.cust, what: 'Balance on ' + v.no, amt: v.total - v.paid, due: v.date, agent: v.agent, ref: v });
    }
  });
  return o.sort((a, b) => a.due < b.due ? -1 : 1);
}
const dueState = u => u.due < d(0) ? 'Overdue' : u.due === d(0) ? 'Due today' : 'Upcoming';

async function collect(id, mode, by) {
  try {
    const res = await api('POST', '/api/collections/collect', {
      dueId: id,
      mode,
      by: by || (S.role === 'agent' ? 'Ravi' : 'Counter')
    });
    render();
    toast(`Receipt ${res.rc} for ${inr(res.amt)} created for ${res.custName}` + (res.gramsBooked ? ` (${res.gramsBooked} g booked)` : ''));
  } catch (err) {
    toast(err.message, 1);
  }
}

function alerts() {
  const a = [];
  if (S.pending) a.push(['Gold rate change is waiting for owner approval', 'rates', 'wn']);
  const tr = S.items.filter(i => i.status === 'In transit');
  if (tr.length) a.push([`${tr.length} item(s) in transit awaiting branch receipt`, 'inventory', 'wn']);
  const od = dues().filter(u => dueState(u) === 'Overdue');
  if (od.length) a.push([`${od.length} payments are overdue (${inr(sum(od, u => u.amt))})`, 'collections', 'bd']);
  const dead = stock().filter(i => i.age > 180);
  if (dead.length) a.push([`${dead.length} items unsold for over 6 months`, 'insights', 'wn']);
  const bad = S.items.filter(i => ['Missing', 'Damaged'].includes(i.status));
  if (bad.length) a.push([`${bad.length} item marked missing or damaged`, 'inventory', 'bd']);
  const mat = S.enrolls.filter(e => e.status === 'Matured');
  if (mat.length) a.push([`${mat.length} scheme has matured and is ready to redeem`, 'schemes', 'gd']);
  S.customers.forEach(c => {
    if (c.bday && c.bday.slice(5) >= d(0).slice(5) && c.bday.slice(5) <= d(7).slice(5)) {
      a.push([`${c.name}'s birthday is on ${fd('2026-' + c.bday.slice(5))}`, 'customers', 'gd']);
    }
  });
  return a;
}

const newBill = () => ({ cust: null, lines: [], disc: 0, og: null, useAdv: false, salesperson: 'Deepa', pays: [] });
function billCalc() {
  const b = S.bill;
  const lines = b.lines.map(c => item(c)).filter(Boolean).map(it => ({ it, p: price(it) }));
  const sub = sum(lines, l => l.p.sub);
  const disc = Math.min(b.disc || 0, sub);
  const gst = Math.round((sub - disc) * 0.03);
  const og = b.og ? b.og.value : 0;
  const adv = b.useAdv && b.cust && cust(b.cust) ? Math.min(cust(b.cust).adv, sub - disc + gst - og) : 0;
  const total = Math.max(0, sub - disc + gst - og - adv);
  const paid = sum(b.pays, p => p.amt);
  return { lines, sub, disc, gst, og, adv, total, paid, bal: total - paid };
}

/* ============ charts ============ */
function area(vals, unit) {
  const W = 620, H = 170, p = 28, mx = Math.ceil(Math.max(...vals, 1) / 5) * 5;
  const X = i => p + i * (W - p - 8) / Math.max(1, vals.length - 1);
  const Y = v => H - 22 - v * (H - 36) / mx;
  const pts = vals.map((v, i) => X(i) + ',' + Y(v)).join(' ');
  const l = vals.length - 1;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Sales for the last ${vals.length} days">${[0, mx / 2, mx].map(v => `<line x1="${p}" x2="${W - 8}" y1="${Y(v)}" y2="${Y(v)}" style="stroke:var(--line)"/><text x="0" y="${Y(v) + 4}" font-size="11" fill="#766E66">${v}${unit}</text>`).join('')}<polygon points="${p},${Y(0)} ${pts} ${X(l)},${Y(0)}" style="fill:var(--wine)" opacity=".08"/><polyline points="${pts}" fill="none" style="stroke:var(--wine)" stroke-width="2"/><circle cx="${X(l)}" cy="${Y(vals[l])}" r="4.5" style="fill:var(--gold)" stroke="#fff" stroke-width="2"/><text x="${p}" y="${H - 4}" font-size="11" fill="#766E66">${fd(d(-l))}</text><text x="${W - 8}" y="${H - 4}" font-size="11" fill="#766E66" text-anchor="end">Today</text></svg>`;
}
const hbar = (rows, fmt) => {
  const mx = Math.max(...rows.map(r => r[1]), 1);
  return `<div class="list">${rows.map(r => `<div><div style="width:120px" class="sm">${x(r[0])}</div><div class="g bar"><i style="width:${r[1] / mx * 100}%"></i></div><b class="sm" style="min-width:84px;text-align:right">${fmt(r[1])}</b></div>`).join('')}</div>`;
};

/* ============ printable sheets ============ */
function triggerPrint(html) {
  $('#printarea').innerHTML = html;
  icons();
  setTimeout(() => window.print(), 80);
}

/* ============ views ============ */
const V = {};
V.dashboard = () => ({ owner: dOwner, cashier: dCashier, inventory: dInv, agent: dAgent })[S.role]();
const invRow = v => `<tr class="c" data-act="invoice" data-arg="${v.no}"><td><b>${v.no}</b><div class="mute sm">${fd(v.date)} · ${BR[v.branch]}${v.salesperson ? ' · ' + x(v.salesperson) : ''}</div></td><td>${x(cust(v.cust)?.name || 'Walk-in customer')}</td><td>${x(v.mode)}</td><td class="num"><b>${inr(v.total)}</b></td><td>${bdg(v.status)}</td></tr>`;
const PAL = ['var(--wine)', 'var(--gold)', 'var(--c3)', 'var(--c4)', 'var(--mute)'], TARGET = 1500000;
const sh = n => n >= 1e7 ? '₹' + (n / 1e7).toFixed(2) + ' Cr' : n >= 1e5 ? '₹' + (n / 1e5).toFixed(1) + ' L' : inr(n);
const DAY = () => NOW.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }), brName = () => S.branch < 0 ? 'All branches' : BR[S.branch];
const sec = (t, s = '') => `<div class="sec"><h2>${t}</h2><span>${s}</span></div>`;
const spark = (v, c) => {
  const mx = Math.max(...v), mn = Math.min(...v), X = i => 2 + i * 86 / (v.length - 1), Y = q => 24 - (q - mn) / (mx - mn || 1) * 20;
  return `<svg viewBox="0 0 90 28" width="90" height="28" aria-hidden="true" style="display:block;margin-top:4px"><polyline points="${v.map((q, i) => X(i) + ',' + Y(q)).join(' ')}" fill="none" style="stroke:${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(v.length - 1)}" cy="${Y(v[v.length - 1])}" r="2.6" style="fill:${c}"/></svg>`;
};
const stat = (icon, l, v, s, tone = '') => `<div class="st ${tone}"><div class="st-h"><span class="st-i">${ic(icon)}</span><span>${l}</span></div><b>${v}</b><small>${s}</small></div>`;
function donut(parts, center, fmt) {
  const tot = sum(parts, p => p[1]) || 1, C = 263.9;
  let acc = 0;
  return `<div class="dn"><svg viewBox="0 0 120 120" width="150" height="150" role="img" aria-label="${parts.map(p => p[0] + ' ' + Math.round(p[1] / tot * 100) + '%').join(', ')}"><circle cx="60" cy="60" r="42" fill="none" style="stroke:var(--line)" stroke-width="16"/>${parts.map((p, i) => { const len = p[1] / tot * C, o = `<circle cx="60" cy="60" r="42" fill="none" style="stroke:${PAL[i % 5]}" stroke-width="16" stroke-dasharray="${Math.max(len - 1.5, 0)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 60 60)"/>`; acc += len; return o; }).join('')}<text x="60" y="59" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--ink)">${center[0]}</text><text x="60" y="73" text-anchor="middle" font-size="9" fill="#766E66">${center[1]}</text></svg><div class="lg">${parts.map((p, i) => `<div><i style="background:${PAL[i % 5]}"></i><span>${x(p[0])}</span><b>${fmt(p[1])}</b><small>${Math.round(p[1] / tot * 100)}%</small></div>`).join('')}</div></div>`;
}
const rateStrip = () => `<div class="rs">${[['Gold 24K', 'g24'], ['Gold 22K', 'g22'], ['Gold 18K', 'g18'], ['Silver', 'ag'], ['Platinum', 'pt']].map(r => { const df = S.rates[r[1]] - S.prev[r[1]]; return `<a href="#rates"><span>${r[0]}</span><b>${inr(S.rates[r[1]])}</b>${df ? `<small class="${df > 0 ? 'up' : 'dn'}">${df > 0 ? '▲' : '▼'} ${Math.abs(df)}</small>` : ''}</a>`; }).join('')}</div>`;
const band = (ey, label, value, sub, pct, actions, minis, rates = true) => `<div class="band"><div class="band-m"><div class="ey">${ey}</div><div class="bl">${label}</div><div class="bv">${value}</div><div class="bs">${sub}</div>${pct == null ? '' : `<div class="tg"><i style="width:${Math.min(100, pct)}%"></i></div>`}<div class="row">${actions}</div></div><div class="band-s">${minis.map(m => `<div><span>${m[0]}</span><b>${m[1]}</b>${m[2] || ''}</div>`).join('')}</div>${rates ? rateStrip() : ''}</div>`;
const payToday = () => ['Cash', 'UPI', 'Card', 'Bank'].map(m => [m, sum(S.cash.filter(c => c.date === d(0) && c.kind === 'sale' && c.mode === m), c => c.in)]).filter(p => p[1]);
const metalSplit = st => ['Gold', 'Diamond', 'Silver', 'Platinum'].map(m => [m, sum(st.filter(i => i.metal === m), i => price(i).sub)]).filter(p => p[1]);
const payCard = () => { const pay = payToday(); return `<div class="card"><h2>How customers paid today</h2>${pay.length ? donut(pay, [sh(sum(pay, p => p[1])), 'received'], sh) : '<div class="mute">No payments yet today.</div>'}</div>`; };

function dOwner() {
  const tv = todayInv(), t = sum(tv, v => v.total), st = stock(), al = alerts(), ds = dues(), od = ds.filter(u => dueState(u) === 'Overdue'), wk = ds.filter(u => u.due <= d(7)), metal = metalSplit(st), AI = { bd: 'flag', wn: 'clock', gd: 'gift' };
  const byBr = BR.map((b, i) => [b, sum(S.invoices.filter(v => v.branch === i && v.status !== 'Returned'), v => v.total)]);
  return band(DAY() + ' · ' + brName(), "Today's sales", inr(t), `${tv.length} invoices · ${Math.round(t / TARGET * 100)}% of the ${sh(TARGET)} day target`, t / TARGET * 100, (can('billing') ? btn('New bill', 'go', 'billing', 'gl', 'plus') : '') + btn('See collections', 'go', 'collections', 'ol'),
    [['This month', sh(MONTH_BASE + t), spark([...TREND, t / 1e5], 'var(--gold)')], ['Customers owe you', sh(outstanding())], ['Gold in stock', g(sum(st.filter(i => i.metal === 'Gold'), i => price(i).net))]]) +
    sec('Sales', 'How the counters are doing') +
    `<div class="grid g21"><div class="card"><h2>Sales in the last 14 days <span class="mute sm" style="font-weight:400">₹ lakh per day</span></h2>${area([...TREND, +(t / 1e5).toFixed(1)], 'L')}</div>${payCard()}</div>` +
    sec('Stock and money', 'What you hold and what is coming in') +
    `<div class="grid g4">${stat('gem', 'Stock value', sh(sum(st, i => price(i).sub)), st.length + " items at today's rates")}${stat('piggy-bank', 'Scheme collections', inr(sum(S.cash.filter(c => c.kind === 'scheme' && c.date === d(0)), c => c.in)), S.enrolls.filter(e => e.status === 'Active').length + ' active members', 'o')}${stat('calendar', 'Due this week', inr(sum(wk, u => u.amt)), wk.length + ' payments expected', 'w')}${stat('flag', 'Overdue', inr(sum(od, u => u.amt)), od.length + ' customers to follow up', 'b')}</div>
    <div class="grid g3"><div class="card"><h2>Stock value by metal</h2>${donut(metal, [sh(sum(metal, p => p[1])), 'in stock'], sh)}</div>
    <div class="card"><h2>Branch sales <span class="mute sm" style="font-weight:400">last 7 days</span></h2>${hbar(byBr, sh)}</div>
    <div class="card"><h2>Needs your attention</h2><div class="list">${al.length ? al.map(a => `<div><span class="al ${a[2]}">${ic(AI[a[2]])}</span><div class="g sm">${x(a[0])}</div>${btn('Open', 'go', a[1], 's')}</div>`).join('') : '<div class="mute">Nothing needs attention right now.</div>'}</div></div></div>
    <div class="card"><h2>Recent transactions</h2>${tbl(['Invoice', 'Customer', 'Paid by', '>Amount', 'Status'], S.invoices.filter(v => brOK(v.branch)).slice(0, 5).map(invRow))}</div>`;
}

function dCashier() {
  const tv = todayInv(), pend = S.invoices.filter(v => v.total > v.paid && v.status !== 'Returned');
  return band(DAY() + ' · ' + brName(), 'Counter', 'Ready to bill', 'Select customer, scan item, take payment. Three steps.', null, btn('Start new bill', 'go', 'billing', 'gl big', 'receipt') + (S.held.length ? btn('Resume held bill (' + S.held.length + ')', 'heldTab', '', 'ol big') : ''), [['Bills today', tv.length], ['Billed today', sh(sum(tv, v => v.total))]]) +
    `<div class="grid g4">${stat('receipt', 'Bills today', tv.length, inr(sum(tv, v => v.total)) + ' billed')}${stat('check', 'Fully paid today', tv.filter(v => v.status === 'Paid').length, 'No balance left', 'o')}${stat('pause', 'On hold', S.held.length, 'Resume from Billing', 'w')}${stat('clock', 'Pending payments', pend.length, inr(sum(pend, v => v.total - v.paid)) + ' to collect', 'b')}</div>
    <div class="grid g21"><div class="card"><h2>Today's transactions</h2>${tbl(['Invoice', 'Customer', 'Paid by', '>Amount', 'Status'], tv.map(invRow), 'No bills yet today')}</div>${payCard()}</div>`;
}

function dInv() {
  const all = S.items.filter(i => !i.quick && brOK(i.branch)), st = stock(), bad = all.filter(i => ['Missing', 'Damaged', 'On hold', 'In transit'].includes(i.status)), metal = metalSplit(st), cats = [...new Set(S.items.filter(i => !i.quick).map(i => i.cat))].map(c => [c, st.filter(i => i.cat === c).length]);
  return band(DAY() + ' · ' + brName(), 'Available to sell', `${st.length} <small>of ${all.length} items</small>`, 'Every piece has its own code, weight and history.', st.length / (all.length || 1) * 100, btn('Add item', 'addItem', '', 'gl', 'plus') + btn('Start stock check', 'audit', '', 'ol'),
    [['Net gold weight', g(sum(st.filter(i => i.metal === 'Gold'), i => price(i).net))], ['Stock value', sh(sum(st, i => price(i).sub))], ['Sold', all.filter(i => i.status === 'Sold').length]]) +
    `<div class="grid g4">${stat('gem', 'Total items', all.length, 'Each with a unique code')}${stat('check', 'Available', st.length, 'Ready on the counter', 'o')}${stat('pause', 'On hold / Transit', all.filter(i => ['On hold', 'In transit'].includes(i.status)).length, 'Reserved or moving branches', 'w')}${stat('flag', 'Missing or damaged', all.filter(i => ['Missing', 'Damaged'].includes(i.status)).length, 'Needs action', 'b')}</div>
    <div class="grid g3"><div class="card"><h2>Stock value by metal</h2>${donut(metal, [sh(sum(metal, p => p[1])), 'in stock'], sh)}</div>
    <div class="card"><h2>Available by category</h2>${hbar(cats, n => n + (n < 2 ? ' · low' : ''))}</div>
    <div class="card"><h2>Available by branch</h2>${hbar(BR.map((b, i) => [b, S.items.filter(q => q.branch === i && q.status === 'In stock').length]), n => n + ' items')}</div></div>
    <div class="grid g2"><div class="card"><h2>Needs action</h2><div class="list">${bad.length ? bad.map(i => `<div><div class="sw ${i.metal}">${ic('gem')}</div><div class="g"><b>${x(i.name)}</b><div class="mute sm">${i.code} · ${BR[i.branch]}${i.transferTo !== null ? ' → ' + BR[i.transferTo] : ''}</div></div>${bdg(i.status)}${btn('Open', 'itemD', i.code, 's')}</div>`).join('') : '<div class="mute">Nothing needs action.</div>'}</div></div>
    <div class="card"><h2>Recent stock movement</h2><div class="list">${S.items.flatMap(i => i.hist.map(h => ({ ...h, i }))).sort((a, b) => a.on < b.on ? 1 : -1).slice(0, 5).map(h => `<div><div class="sw ${h.i.metal}">${ic('gem')}</div><div class="g"><b>${x(h.i.name)}</b><div class="mute sm">${x(h.t)}</div></div><span class="mute sm">${fd(h.on)}</span></div>`).join('')}</div></div></div>`;
}

function dAgent() {
  const my = dues().filter(u => u.agent === 'Ravi'), got = S.receipts.filter(r => r.by === 'Ravi'), tc = sum(my, u => u.amt), gc = sum(got, r => r.amt);
  return `<div class="phone">${band('Hello, Ravi · ' + DAY(), 'Still to collect', inr(tc), `${my.length} customers left · ${inr(gc)} collected in ${got.length} receipts`, gc + tc ? gc / (gc + tc) * 100 : 0, '', [], false)}
  <div class="card"><h2>Customers to visit</h2><div class="list">${my.length ? my.map(u => `<div style="flex-wrap:wrap"><div class="av">${cust(u.cust).name.split(' ').map(w => w[0]).join('')}</div><div class="g"><b>${x(cust(u.cust).name)}</b><div class="mute sm">${x(u.what)}</div><div class="sm">${bdg(dueState(u))} ${cust(u.cust).phone}</div></div><div style="text-align:right"><b>${inr(u.amt)}</b><div>${btn('Collect', 'collect', u.id, 'p s')}</div></div></div>`).join('') : `<div class="empty">${ic('check')}<b>All collected</b>No more visits today.</div>`}</div></div>
  <div class="card"><h2>Receipts given today</h2><div class="list">${got.length ? got.map(r => `<div><div class="g"><b>${r.no}</b><div class="mute sm">${x(r.cust)} · ${r.mode}</div></div><b>${inr(r.amt)}</b></div>`).join('') : '<div class="mute">No receipts yet.</div>'}</div></div></div>`;
}

/* ---- billing ---- */
V.billing = () => {
  const tab = S.tab.billing || 'new';
  if (!S.bill) S.bill = newBill();
  const tabs = `<div class="tabs">${[['new', 'New bill'], ['held', 'On hold (' + S.held.length + ')'], ['est', 'Estimates (' + S.estimates.length + ')'], ['all', 'Invoices']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="tab" data-arg="billing:${t[0]}">${t[1]}</button>`).join('')}</div>`;
  if (tab === 'held') {
    return head('Billing', 'Bills you paused. Resume any time.') + tabs + `<div class="card">${S.held.length ? `<div class="list">${S.held.map((b, i) => `<div><div class="g"><b>${x(b.cust && cust(b.cust) ? cust(b.cust).name : 'Walk-in customer')}</b><div class="mute sm">${b.lines.length} item(s)</div></div>${btn('Resume', 'resume', b.id ?? i, 'p s')}</div>`).join('')}</div>` : `<div class="empty">${ic('pause')}<b>No bills on hold</b>Use Hold on a bill to park it here.</div>`}</div>`;
  }
  if (tab === 'est') {
    return head('Billing', 'Saved quotations and rough estimates. Print or convert to a final invoice in one click.') + tabs + `<div class="card">${tbl(['Estimate', 'Customer', 'Salesperson', '>Amount', 'Status', ''], S.estimates.map(e => `<tr><td><b>${e.no}</b><div class="mute sm">${fd(e.date)} · ${BR[e.branch]}</div></td><td>${x(cust(e.cust)?.name || 'Walk-in customer')}</td><td>${x(e.salesperson || '—')}</td><td class="num"><b>${inr(e.total)}</b></td><td>${bdg(e.status)}</td><td class="num">${btn('Print', 'printEst', e.no, 's', 'printer')}${e.status === 'Open' ? ' ' + btn('Convert to bill', 'estConvert', e.no, 's p') : ''}</td></tr>`), 'No estimates saved yet')}</div>`;
  }
  if (tab === 'all') {
    return head('Billing', 'All invoices. Open one to print, share, or take a return.') + tabs + `<div class="card">${tbl(['Invoice', 'Customer', 'Paid by', '>Amount', 'Status'], S.invoices.filter(v => brOK(v.branch)).map(invRow))}</div>`;
  }
  const b = S.bill, k = billCalc(), c = b.cust && cust(b.cust);
  return head('Billing', S.cfg.inv ? 'Select customer, pick items from your stock list, take payment.' : 'Select customer, tap a category and enter the weight, take payment.', invSw()) + tabs + `<div class="pos"><div class="grid">
  <div class="card"><div class="step"><i>1</i><h2>Customer &amp; salesperson</h2></div><div class="row" style="align-items:flex-end"><div style="flex:1;min-width:200px">${c ? `<div class="row"><div class="av">${c.name.split(' ').map(w => w[0]).join('')}</div><div style="flex:1"><b>${x(c.name)}</b><div class="mute sm">${c.phone} · ${c.tier} member</div></div>${btn('Change', 'billCust', '', 's')}</div>` : `<div class="rel"><input class="in" id="bc" placeholder="Type customer name or phone" data-inp="custSug" autocomplete="off"><div id="bcs"></div></div>`}</div><div style="width:170px"><div class="fld"><label for="bsp">Salesperson</label><select class="in" id="bsp" data-chg="billSp">${SALESPEOPLE.map(sp => `<option${(b.salesperson || 'Deepa') === sp ? ' selected' : ''}>${sp}</option>`).join('')}</select></div></div></div>${c ? '' : '<p class="sub sm">Leave customer empty for a walk-in customer.</p>'}</div>
  <div class="card"><div class="step"><i>2</i><h2>Items</h2></div>${billPick()}
  <div class="grid" style="margin-top:12px">${k.lines.length ? k.lines.map(({ it, p }) => `<div class="line"><div class="row"><div class="sw ${it.metal}">${ic('gem')}</div><div style="flex:1;min-width:140px"><b>${x(it.name)}</b><div class="mute sm">${it.code} · ${it.metal} ${it.purity} · HUID ${it.huid}</div></div><b>${inr(p.sub)}</b><button class="ib" data-act="rmLine" data-arg="${it.code}" aria-label="Remove ${x(it.name)}">${ic('trash-2')}</button></div>
  <div class="brk"><div><span>Gross / stone / net</span>${it.gross} / ${it.stoneWt} / <b>${p.net} g</b></div><div><span>Metal value @ ${inr(p.r)}</span>${inr(p.metal)}</div><div><span>Wastage ${it.wastage}%</span>${inr(p.wast)}</div><div><span>Making ₹${it.making}/g</span>${inr(p.mk)}</div><div><span>Stone charges</span>${inr(p.stone)}</div></div></div>`).join('') : `<div class="empty">${ic('scan-line')}<b>No items on this bill yet</b>Tap a category above to add the first one.</div>`}</div></div></div>
  <div class="card" style="position:sticky;top:0"><div class="step"><i>3</i><h2>Payment</h2></div>
  <div class="tot"><span>Items total</span><b>${inr(k.sub)}</b></div>
  <div class="tot" style="align-items:center"><label for="bd">Discount</label><input class="in" id="bd" type="number" min="0" value="${b.disc || ''}" placeholder="0" style="width:120px;text-align:right" data-chg="disc"></div>
  <div class="tot"><span>GST 3%</span><b>${inr(k.gst)}</b></div>
  ${b.og ? `<div class="tot"><span>Old gold exchange (${b.og.net} g ${b.og.purity}) <a class="sm" style="color:var(--wine);cursor:pointer" data-act="ogClear">remove</a></span><b>− ${inr(k.og)}</b></div>` : ''}
  ${k.adv ? `<div class="tot"><span>Advance adjusted</span><b>− ${inr(k.adv)}</b></div>` : ''}
  <div class="chips" style="margin:6px 0">${b.og ? '' : `<button class="chip" data-act="ogOpen">+ Old gold exchange</button>`}${c && c.adv ? `<button class="chip ${b.useAdv ? 'on' : ''}" data-act="advT">${b.useAdv ? 'Using' : 'Use'} advance ${inr(c.adv)}</button>` : ''}</div>
  <div class="tot g"><span>To pay</span><span>${inr(k.total)}</span></div>
  <p class="sm mute" style="margin:10px 0 6px">Tap a method to add the remaining amount. Add more than one to split.</p>
  <div class="chips">${['Cash', 'UPI', 'Card', 'Bank'].map(m => `<button class="chip" data-act="pay" data-arg="${m}">${m}</button>`).join('')}</div>
  ${b.pays.map((p, i) => `<div class="tot" style="align-items:center"><span>${p.mode}</span><span class="row"><input class="in" type="number" value="${p.amt}" style="width:130px;text-align:right" data-chg="payAmt" data-i="${i}" aria-label="${p.mode} amount"><button class="ib" data-act="rmPay" data-arg="${i}" aria-label="Remove ${p.mode}">${ic('x')}</button></span></div>`).join('')}
  ${k.lines.length ? `<div class="tot"><span>${k.bal > 0 ? (c ? 'Balance (will be added to pay later)' : 'Still to collect') : k.bal < 0 ? 'Paid too much' : 'Fully paid'}</span><b style="color:var(--${k.bal === 0 ? 'ok' : k.bal < 0 ? 'bad' : 'warn'})">${inr(Math.abs(k.bal))}</b></div>` : ''}
  <div class="row" style="margin-top:12px">${btn('Hold', 'hold', '', '', 'pause')}${btn('Estimate', 'saveEst', '', '', 'file-text')}<button class="btn p" style="flex:1;justify-content:center" data-act="genInv" ${k.lines.length ? '' : 'disabled'}>${ic('check')}Generate invoice</button></div></div></div>`;
};

/* ---- inventory ---- */
V.inventory = () => {
  const f = S.f, q = (f.iq || '').toLowerCase(), rows = S.items.filter(i => !i.quick && (brOK(i.branch) || (i.status === 'In transit' && brOK(i.transferTo))) && (!f.im || i.metal === f.im) && (!f.is || i.status === f.is) && (!q || (i.name + i.code + i.huid).toLowerCase().includes(q)));
  return head('Inventory', 'Every piece has its own code, weight and history.', btn('Start stock check', 'audit', '', '', 'scan-line') + btn('Add item', 'addItem', '', 'p', 'plus')) +
    `<div class="card"><div class="row" style="margin-bottom:14px"><input class="in" style="flex:1;min-width:180px" placeholder="Search by name, code or HUID" value="${x(f.iq || '')}" data-inp="fq" data-k="iq" id="iq" aria-label="Search items">
    <select class="in" style="width:150px" data-chg="fset" data-k="im" aria-label="Metal"><option value="">All metals</option>${['Gold', 'Silver', 'Diamond', 'Platinum'].map(m => `<option${f.im === m ? ' selected' : ''}>${m}</option>`).join('')}</select>
    <select class="in" style="width:150px" data-chg="fset" data-k="is" aria-label="Status"><option value="">All status</option>${['In stock', 'In transit', 'Sold', 'On hold', 'Damaged', 'Missing'].map(m => `<option${f.is === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div>
    <div id="itbl">${itemTable(rows)}</div></div>`;
};
const itemTable = rows => tbl(['Item', 'Metal', '>Net weight', '>Price today', 'Branch', 'Status'], rows.map(i => {
  const p = price(i);
  return `<tr class="c" data-act="itemD" data-arg="${i.code}"><td><div class="row" style="flex-wrap:nowrap"><div class="sw ${i.metal}">${i.photo ? `<img src="${x(i.photo)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:7px">` : ic('gem')}</div><div><b>${x(i.name)}</b><div class="mute sm">${i.code}</div></div></div></td><td>${i.metal} ${i.purity}</td><td class="num">${g(p.net)}</td><td class="num"><b>${inr(p.sub)}</b></td><td>${BR[i.branch]}${i.status === 'In transit' && i.transferTo !== null ? ' → ' + BR[i.transferTo] : ''}</td><td>${bdg(i.status)}</td></tr>`;
}), 'No items match');

/* ---- rates ---- */
V.rates = () => {
  const R = [['g24', 'Gold 24K'], ['g22', 'Gold 22K'], ['g18', 'Gold 18K'], ['ag', 'Silver'], ['pt', 'Platinum']], own = S.role === 'owner';
  const hist = S.rateHistory.length
    ? S.rateHistory.map(r => +(r.g22 / 1000).toFixed(2))
    : Array.from({ length: 30 }, (_, i) => +((S.rates.g22 - 420 + i * 14 + Math.sin(i / 2.3) * 90) / 1000).toFixed(2));
  hist[hist.length - 1] = +(S.rates.g22 / 1000).toFixed(2);
  const metaStr = S.rateMeta
    ? `${S.rateMeta.source}${S.rateMeta.spotXau ? ` · XAU $${S.rateMeta.spotXau} · USD ₹${S.rateMeta.usdInr}` : ''}${S.rateMeta.updatedAt ? ` · Updated ${fdt(S.rateMeta.updatedAt)}` : ''}`
    : "Today's selling rates per gram. Every bill uses these.";
  return head('Gold rates', metaStr, (own ? btn('Sync live market', 'syncLiveRates', '', '', 'refresh-cw') : '') + (own || S.role === 'inventory' ? btn(S.locked ? 'Unlock rates' : "Lock today's rates", 'lock', '', '', S.locked ? 'key' : 'lock') + btn('Update rates', 'rateEdit', '', 'p', 'pencil') : '')) +
    (S.pending ? `<div class="card row" style="border-color:var(--warn);background:var(--warn-bg)"><div style="flex:1;min-width:220px"><b>New rates are waiting for approval</b><div class="sm">${R.filter(r => S.pending[r[0]] !== S.rates[r[0]]).map(r => `${r[1]}: ${inr(S.rates[r[0]])} → ${inr(S.pending[r[0]])}`).join(' · ')}</div></div>${own ? btn('Reject', 'rateNo') + btn('Approve', 'rateOk', '', 'p', 'check') : '<span class="sm">Only the owner can approve.</span>'}</div>` : '') +
    `<div class="grid g4">${R.map(r => { const df = S.rates[r[0]] - S.prev[r[0]]; return kpi(r[1], inr(S.rates[r[0]]) + ' <small>/ g</small>', df === 0 ? 'No change since yesterday' : (df > 0 ? '▲ ' : '▼ ') + inr(Math.abs(df)) + ' since yesterday', df > 0 ? 'o' : df < 0 ? 'b' : ''); }).join('')}</div>
    <div class="grid g2"><div class="card"><h2>22K rate, last 30 days <span class="mute sm" style="font-weight:400">₹ thousand per gram</span></h2>${area(hist, 'k')}</div>
    <div class="card"><h2>Making and wastage rules</h2><p class="sub sm" style="margin:-6px 0 12px">Used for new items in each category. ${own ? 'Change a value and it saves.' : 'Only the owner can change these.'}</p>${tbl(['Category', 'Making ₹ / g', 'Wastage %'], S.rules.map((r, i) => `<tr><td><b>${r[0]}</b></td><td><input class="in" style="width:110px" type="number" value="${r[1]}" data-chg="rule" data-i="${i}" data-j="1" ${own ? '' : 'disabled'} aria-label="${r[0]} making"></td><td><input class="in" style="width:90px" type="number" value="${r[2]}" data-chg="rule" data-i="${i}" data-j="2" ${own ? '' : 'disabled'} aria-label="${r[0]} wastage"></td></tr>`))}</div></div>`;
};

/* ---- customers ---- */
const custLtv = c => c.ltv + sum(S.invoices.filter(v => v.cust === c.id && v.status !== 'Returned'), v => v.total);
V.customers = () => {
  if (S.custId) return custProfile(cust(S.custId));
  const f = S.f;
  return head('Customers', 'Everyone who buys or saves with you.', btn('Add customer', 'addCust', '', 'p', 'user-plus')) +
    `<div class="card"><div class="row" style="margin-bottom:14px"><input class="in" style="flex:1;min-width:180px" placeholder="Search by name or phone" value="${x(f.cq || '')}" data-inp="fq" data-k="cq" id="cq" aria-label="Search customers"><select class="in" style="width:160px" data-chg="fset" data-k="ct" aria-label="Tier"><option value="">All tiers</option>${['Platinum', 'Gold', 'Silver', 'Member'].map(m => `<option${f.ct === m ? ' selected' : ''}>${m}</option>`).join('')}</select></div><div id="ctbl">${custTable()}</div></div>`;
};
const custTable = () => {
  const f = S.f, q = (f.cq || '').toLowerCase();
  return tbl(['Customer', 'Phone', 'Tier', '>Lifetime purchases', 'Likes'], S.customers.filter(c => (!f.ct || c.tier === f.ct) && (!q || (c.name + c.phone).toLowerCase().includes(q))).map(c => `<tr class="c" data-act="custOpen" data-arg="${c.id}"><td><div class="row" style="flex-wrap:nowrap"><div class="av">${x(c.name.split(' ').map(w => w[0]).join(''))}</div><b>${x(c.name)}</b></div></td><td>${x(c.phone)}</td><td>${bdg(c.tier)}</td><td class="num"><b>${inr(custLtv(c))}</b></td><td class="mute">${x(c.pref)}</td></tr>`), 'No customers match');
};
function custProfile(c) {
  if (!c) { S.custId = null; return V.customers(); }
  const tab = S.tab.cust || 'overview', inv = S.invoices.filter(v => v.cust === c.id), en = S.enrolls.filter(e => e.cust === c.id), du = dues().filter(u => u.cust === c.id);
  const body = {
    overview: `<div class="grid g2"><div class="card"><h2>Contact and KYC</h2><dl class="kv"><dt>Phone</dt><dd>${x(c.phone)}</dd><dt>KYC</dt><dd>${c.kyc ? bdg('Paid').replace('Paid', 'Verified') : bdg('Pay later').replace('Pay later', 'Not collected')}</dd><dt>Birthday</dt><dd>${c.bday ? fd(c.bday) : '—'}</dd><dt>Anniversary</dt><dd>${c.anniv ? fd(c.anniv) : '—'}</dd><dt>Likes</dt><dd>${x(c.pref) || '—'}</dd><dt>Advance with store</dt><dd>${inr(c.adv)}</dd></dl></div>
    <div class="card"><h2>Money</h2><dl class="kv"><dt>Lifetime purchases</dt><dd>${inr(custLtv(c))}</dd><dt>Bills</dt><dd>${inv.length} recent</dd><dt>Saving schemes</dt><dd>${en.length}</dd><dt>Amount due now</dt><dd style="color:var(--${du.length ? 'bad' : 'ok'})">${inr(sum(du, u => u.amt))}</dd><dt>Loyalty points</dt><dd>${Math.round(custLtv(c) / 100).toLocaleString('en-IN')}</dd></dl></div></div>`,
    purchases: `<div class="card">${tbl(['Invoice', 'Customer', 'Paid by', '>Amount', 'Status'], inv.map(invRow), 'No purchases yet')}</div>`,
    schemes: `<div class="card">${tbl(['Scheme', 'Paid', 'Booked gold', 'Next due', 'Status'], en.map(e => { const sc = scheme(e.scheme); return `<tr><td><b>${x(sc.name)}</b></td><td>${e.paid} of ${sc.tenure}</td><td>${sc.type === 'Gold saving' ? (e.gramsBooked || 0).toFixed(3) + ' g' : '—'}</td><td>${e.status === 'Active' ? fd(e.due) : '—'}</td><td>${bdg(e.status)}</td></tr>`; }), 'Not in any scheme')}</div>`,
    tasks: `<div class="card"><div class="row" style="margin-bottom:10px"><input class="in" id="tk" style="flex:1;min-width:180px" placeholder="What should we follow up on?" aria-label="New follow-up">${btn('Add follow-up', 'addTask', c.id, 'p')}</div><div class="list">${c.tasks.length ? c.tasks.map((t, i) => `<div><input type="checkbox" id="t${i}" ${t.done ? 'checked' : ''} data-chg="taskT" data-i="${i}" data-tid="${t.id ?? ''}" style="width:18px;height:18px"><label for="t${i}" class="g" style="${t.done ? 'text-decoration:line-through;color:var(--mute)' : ''}">${x(t.t)}</label><span class="mute sm">${fd(t.due)}</span></div>`).join('') : '<div class="mute">No follow-ups yet.</div>'}</div></div>`,
    notes: `<div class="card"><div class="row" style="margin-bottom:10px"><input class="in" id="nt" style="flex:1;min-width:180px" placeholder="Add a note about this customer" aria-label="New note">${btn('Save note', 'addNote', c.id, 'p')}</div><div class="list">${c.notes.length ? c.notes.map(n => `<div><div class="g">${x(n)}</div></div>`).join('') : '<div class="mute">No notes yet.</div>'}</div></div>`
  }[tab];
  return head(`<span class="row"><span class="av l">${x(c.name.split(' ').map(w => w[0]).join(''))}</span><span>${x(c.name)}<div class="sm" style="font-weight:400;margin-top:4px">${bdg(c.tier)} <span class="mute">${c.id} · ${x(c.phone)}</span></div></span></span>`, '', !can('billing') ? '' : btn('New bill for ' + x(c.name.split(' ')[0]), 'billFor', c.id, 'p', 'receipt'), '<a data-act="custBack">Customers</a> / Profile') +
    `<div class="tabs">${[['overview', 'Overview'], ['purchases', 'Purchases'], ['schemes', 'Schemes'], ['tasks', 'Follow-ups'], ['notes', 'Notes']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="tab" data-arg="cust:${t[0]}">${t[1]}</button>`).join('')}</div>${body}`;
}

/* ---- schemes ---- */
V.schemes = () => {
  const tab = S.tab.schemes || 'members';
  return head('Saving schemes', 'Monthly gold and money saving plans with automatic 22K gold weight booking.', btn('Enrol customer', 'enrol', '', '', 'user-plus') + (S.role === 'owner' ? btn('Create scheme', 'wiz', '', 'p', 'plus') : '')) +
    `<div class="tabs">${[['members', 'Members'], ['plans', 'Plans']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="tab" data-arg="schemes:${t[0]}">${t[1]}</button>`).join('')}</div>` +
    (tab === 'plans'
      ? `<div class="grid g3">${S.schemes.map(s => { const m = S.enrolls.filter(e => e.scheme === s.id); return `<div class="card"><div class="row" style="justify-content:space-between"><h2>${x(s.name)}</h2>${bdg(s.type === 'Gold saving' ? 'Gold' : 'Active').replace('Active', 'Money')}</div><dl class="kv" style="margin-top:12px"><dt>Monthly amount</dt><dd>${inr(s.monthly)}</dd><dt>Months</dt><dd>${s.tenure}</dd><dt>Benefit</dt><dd>${x(s.bonus)}</dd><dt>Members</dt><dd>${m.length}</dd><dt>Collected so far</dt><dd>${inr(sum(m, e => e.paid * s.monthly))}</dd></dl></div>`; }).join('')}</div>`
      : `<div class="card">${tbl(['Customer', 'Scheme', 'Progress', 'Gold booked', 'Next due', 'Status', ''], S.enrolls.map(e => { const s = scheme(e.scheme); return `<tr><td><b>${x(cust(e.cust).name)}</b></td><td>${x(s.name)}<div class="mute sm">${inr(s.monthly)} a month</div></td><td><div class="row" style="flex-wrap:nowrap"><div class="bar" style="width:90px"><i style="width:${e.paid / s.tenure * 100}%"></i></div><span class="sm">${e.paid}/${s.tenure}</span></div></td><td>${s.type === 'Gold saving' ? `<b>${(e.gramsBooked || 0).toFixed(3)} g</b>` : '—'}</td><td>${e.status === 'Active' ? fd(e.due) + (e.due < d(0) ? ' ' + bdg('Overdue') : '') : '—'}</td><td>${bdg(e.status)}</td><td class="num">${e.status === 'Active' ? btn('Collect', 'collect', 'E' + e.id, 's p') : e.status === 'Matured' ? btn('Redeem', 'redeem', e.id, 's') : ''}</td></tr>`; }))}</div>`);
};

/* ---- collections ---- */
V.collections = () => {
  const ds = dues(), tc = S.cash.filter(c => c.date === d(0) && c.kind === 'scheme');
  return head('Collections', 'Who owes what, who is collecting it, and what came in today.') +
    `<div class="grid g4">${kpi('Due today', inr(sum(ds.filter(u => dueState(u) === 'Due today'), u => u.amt)), ds.filter(u => dueState(u) === 'Due today').length + ' customers', 'w')}${kpi('Overdue', inr(sum(ds.filter(u => dueState(u) === 'Overdue'), u => u.amt)), ds.filter(u => dueState(u) === 'Overdue').length + ' customers', 'b')}${kpi('Scheme money in today', inr(sum(tc, c => c.in)), tc.length + ' payments', 'o')}${kpi('Receipts today', S.receipts.length, 'Created in this session')}</div>
    <div class="card"><h2>Customer dues</h2>${tbl(['Customer', 'For', '>Amount', 'Due', 'Collected by', ''], ds.map(u => `<tr><td><b>${x(cust(u.cust).name)}</b><div class="mute sm">${cust(u.cust).phone}</div></td><td>${x(u.what)}</td><td class="num"><b>${inr(u.amt)}</b></td><td>${fd(u.due)} ${dueState(u) !== 'Upcoming' ? bdg(dueState(u)) : ''}</td><td>${S.role === 'agent' ? u.agent : `<select class="in" style="width:120px;height:34px" data-chg="agent" data-id="${u.id}" aria-label="Agent for ${x(cust(u.cust).name)}">${AGENTS.map(a => `<option${a === u.agent ? ' selected' : ''}>${a}</option>`).join('')}</select>`}</td><td class="num">${btn('Collect', 'collect', u.id, 'p s')}</td></tr>`), 'No dues. Everything is collected.')}</div>
    <div class="grid g2"><div class="card"><h2>Pending by agent</h2>${hbar(AGENTS.map(a => [a, sum(ds.filter(u => u.agent === a), u => u.amt)]), inr)}</div>
    <div class="card"><h2>Receipts</h2><div class="list">${S.receipts.length ? S.receipts.map(r => `<div><div class="g"><b>${r.no}</b> · ${x(r.cust)}<div class="mute sm">${x(r.what)} · ${r.mode} · ${r.by}</div></div><b>${inr(r.amt)}</b></div>`).join('') : '<div class="mute">Receipts appear here as you collect.</div>'}</div></div></div>`;
};

/* ---- accounts ---- */
V.accounts = () => {
  const tab = S.tab.accounts || 'cash', t = S.cash.filter(c => c.date === d(0)), cashIn = sum(t.filter(c => c.mode === 'Cash'), c => c.in - c.out), sales = MONTH_BASE + sum(todayInv(), v => v.total), exp = 412000 + sum(S.cash.filter(c => c.kind === 'expense'), c => c.out);
  const payables = (MODS.purchases?.rows || []).filter(r => r[5] !== 'Paid');
  const parseAmt = str => Number(String(str).replace(/[^\d.]/g, '')) || 0;
  const payablesTotal = sum(payables, r => parseAmt(r[4]));
  const tabs = `<div class="tabs">${[['cash', 'Cash book'], ['due', 'To receive and to pay'], ['pl', 'Profit and GST'], ['close', 'Day closing']].map(q => `<button class="${tab === q[0] ? 'on' : ''}" data-act="tab" data-arg="accounts:${q[0]}">${q[1]}</button>`).join('')}</div>`;
  const body = {
    cash: `<div class="grid g4">${kpi('Money in today', inr(sum(t, c => c.in)), 'All payment methods', 'o')}${kpi('Money out today', inr(sum(t, c => c.out)), 'Expenses and payments', 'b')}${kpi('Cash in drawer', inr(cashIn), 'Cash only, today')}</div><div class="card">${tbl(['Date', 'Details', 'Method', '>In', '>Out'], S.cash.map(c => `<tr><td>${fd(c.date)}</td><td>${x(c.what)}</td><td>${c.mode}</td><td class="num" style="color:var(--ok)">${c.in ? inr(c.in) : ''}</td><td class="num" style="color:var(--bad)">${c.out ? inr(c.out) : ''}</td></tr>`))}</div>`,
    due: `<div class="grid g2"><div class="card"><h2>Customers to pay you · ${inr(outstanding())}</h2>${tbl(['Invoice', 'Customer', '>Balance'], S.invoices.filter(v => v.total > v.paid && v.status !== 'Returned').map(v => `<tr><td><b>${v.no}</b></td><td>${x(cust(v.cust).name)}</td><td class="num"><b>${inr(v.total - v.paid)}</b></td></tr>`), 'No one owes you')}</div><div class="card"><h2>You need to pay · ${inr(payablesTotal)}</h2>${tbl(['Vendor', 'For', '>Amount'], payables.map(r => `<tr><td><b>${x(r[1])}</b></td><td>${x(r[0] + ' ' + r[2])}</td><td class="num"><b>${x(r[4])}</b></td></tr>`), 'No pending vendor payables')}</div></div>`,
    pl: `<div class="grid g2"><div class="card"><h2>Profit this month <span class="mute sm" style="font-weight:400">estimate from sample data</span></h2><dl class="kv"><dt>Sales</dt><dd>${inr(sales)}</dd><dt>Cost of metal and stones</dt><dd>− ${inr(sales * .86)}</dd><dt>Expenses</dt><dd>− ${inr(exp)}</dd><dt><b>Profit</b></dt><dd style="font-size:20px;color:var(--ok)">${inr(sales * .14 - exp)}</dd></dl></div><div class="card"><h2>GST this month (HSN 7113)</h2><dl class="kv"><dt>Taxable sales</dt><dd>${inr(sales / 1.03)}</dd><dt>GST collected at 3%</dt><dd>${inr(sales - sales / 1.03)}</dd><dt>CGST 1.5%</dt><dd>${inr((sales - sales / 1.03) / 2)}</dd><dt>SGST 1.5%</dt><dd>${inr((sales - sales / 1.03) / 2)}</dd></dl><div class="row" style="margin-top:14px"><a class="btn s" href="/api/export/csv">${ic('download')}Sales CSV (Tally)</a><a class="btn s p" href="/api/export/gstr1">${ic('file-json')}GSTR-1 JSON</a></div></div></div>`,
    close: `<div class="card" style="max-width:560px"><h2>Close the day</h2>${S.dayClosed ? `<div class="empty">${ic('lock')}<b>Today is closed</b>Counted cash matched the books at closing.</div>` : `<p class="sub" style="margin:0 0 14px">Count the cash in the drawer and enter it. We compare it with today's cash bills and expenses.</p><dl class="kv"><dt>Cash expected in drawer</dt><dd><b>${inr(cashIn)}</b></dd></dl><div class="row" style="margin-top:14px;align-items:flex-end">${fld('cc', 'Cash you counted', 'number', '', 'placeholder="Enter amount" style="width:200px"')}${btn('Check and close', 'closeDay', cashIn, 'p', 'lock')}</div><div id="cce" class="err" style="margin-top:8px"></div>`}</div>`
  }[tab];
  return head('Accounts', 'Money in, money out, and what is still due.', btn('Add expense', 'addExp', '', 'p', 'plus')) + tabs + body;
};

/* ---- insights ---- */
V.insights = () => {
  const st = stock(), dead = st.filter(i => i.age > 180), slow = st.filter(i => i.age > 90 && i.age <= 180), ds = dues(), top = [...S.customers].sort((a, b) => custLtv(b) - custLtv(a)).slice(0, 5);
  const Q = [
    ['Which items are not selling?', dead.length ? `${dead.length} items have been in stock for more than 6 months: ${dead.map(i => i.name + ' (' + i.age + ' days)').join(', ')}. Together they hold ${inr(sum(dead, i => price(i).sub))}. Consider a festive offer or moving them to another branch.` : 'No item has been in stock for more than 6 months.'],
    ['How much will I collect this week?', `${inr(sum(ds.filter(u => u.due <= d(7)), u => u.amt))} is due within 7 days from ${ds.filter(u => u.due <= d(7)).length} customers. ${inr(sum(ds.filter(u => dueState(u) === 'Overdue'), u => u.amt))} of that is already overdue.`],
    ['Who are my best customers?', top.map((c, i) => `${i + 1}. ${c.name} (${inr(custLtv(c))})`).join(' · ')],
    ['Which branch is doing best?', BR.map((b, i) => b + ': ' + inr(sum(S.invoices.filter(v => v.branch === i && v.status !== 'Returned'), v => v.total))).join(' · ') + ' in the last 7 days.']
  ];
  const a = S.f.qa ?? 0;
  return head('Insights', 'Plain answers worked out from the numbers in this app. Nothing is guessed.') +
    `<div class="card"><h2>Ask about your business</h2><div class="chips">${Q.map((q, i) => `<button class="chip ${a === i ? 'on' : ''}" data-act="qa" data-arg="${i}">${q[0]}</button>`).join('')}</div><p style="margin:16px 0 0;max-width:75ch;font-size:16px">${x(Q[a][1])}</p></div>
    <div class="grid g4">${kpi('Dead stock', dead.length + ' items', inr(sum(dead, i => price(i).sub)) + ' locked for 6+ months', 'b')}${kpi('Slow moving', slow.length + ' items', 'In stock for 3 to 6 months', 'w')}${kpi('Collection forecast', inr(sum(ds.filter(u => u.due <= d(7)), u => u.amt)), 'Expected in next 7 days', 'o')}${kpi('Average bill', inr(sum(S.invoices, v => v.total) / (S.invoices.length || 1)), 'Last ' + S.invoices.length + ' invoices')}</div>
    <div class="grid g2"><div class="card"><h2>Stock ageing</h2>${tbl(['Item', 'Branch', '>Days in stock', '>Value'], [...dead, ...slow].map(i => `<tr class="c" data-act="itemD" data-arg="${i.code}"><td><b>${x(i.name)}</b></td><td>${BR[i.branch]}</td><td class="num">${i.age} ${i.age > 180 ? bdg('Overdue').replace('Overdue', 'Dead') : ''}</td><td class="num">${inr(price(i).sub)}</td></tr>`), 'All stock is moving')}</div><div class="card"><h2>Top customers by purchases</h2>${hbar(top.map(c => [c.name, custLtv(c)]), inr)}</div></div>`;
};

/* ---- owner audit log ---- */
V.auditlog = () => head('Owner audit log', 'Tamper-proof record of discounts, returns, rate approvals, missing stock, transfers and day closings.') +
  `<div class="card">${tbl(['When', 'Actor', 'Action', 'Details', 'Level'], S.auditLogs.map(l => `<tr><td class="sm mute">${fdt(l.at)}</td><td><b>${x(l.actor)}</b></td><td>${x(l.action)}</td><td>${x(l.details)}</td><td><span class="bdg ${l.tone === 'bd' ? 'bd' : l.tone === 'wn' ? 'wn' : 'ok'}">${l.tone === 'bd' ? 'Alert' : l.tone === 'wn' ? 'Watch' : 'Logged'}</span></td></tr>`), 'No audit events yet')}</div>`;

const big = (icon, l, v, s, t) => `<div class="bt ${t}"><span>${ic(icon)}${l}</span><b>${v}</b><small>${s}</small></div>`;
function vbar(rows, fmt, hi = -1) {
  const W = 560, H = 230, p = 10, bw = (W - 2 * p) / rows.length, mx = Math.max(...rows.map(r => r[1]), 1);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${rows.map(r => r[0] + ' ' + fmt(r[1])).join(', ')}"><line x1="0" x2="${W}" y1="${H - 28}" y2="${H - 28}" style="stroke:var(--line)"/>${rows.map((r, i) => { const h = r[1] / mx * (H - 70), w = bw * .64, x0 = p + i * bw + bw * .18, y = H - 28 - h; return `<rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="6" style="fill:var(--${i === hi ? 'gold' : 'wine'})"/><text x="${x0 + w / 2}" y="${y - 8}" text-anchor="middle" font-size="13" font-weight="700" style="fill:var(--ink)">${fmt(r[1])}</text><text x="${x0 + w / 2}" y="${H - 8}" text-anchor="middle" font-size="12" style="fill:var(--mute)">${x(r[0])}</text>`; }).join('')}</svg>`;
}
function gbar(rows, names, fmt) {
  const W = 560, H = 230, p = 10, gw = (W - 2 * p) / rows.length, mx = Math.max(...rows.flatMap(r => [r[1], r[2]]), 1);
  return `<div class="lg" style="flex-direction:row;gap:18px;margin-bottom:8px;flex:none">${names.map((n, i) => `<div><i style="background:var(--${i ? 'gold' : 'wine'})"></i>${n}</div>`).join('')}</div><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="${rows.map(r => `${r[0]}: ${names[0]} ${fmt(r[1])}, ${names[1]} ${fmt(r[2])}`).join('; ')}"><line x1="0" x2="${W}" y1="${H - 28}" y2="${H - 28}" style="stroke:var(--line)"/>${rows.map((r, i) => [1, 2].map(j => { const h = r[j] / mx * (H - 70), w = gw * .3, x0 = p + i * gw + gw * .18 + (j - 1) * (w + 6), y = H - 28 - h; return `<rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="5" style="fill:var(--${j === 2 ? 'gold' : 'wine'})"/><text x="${x0 + w / 2}" y="${y - 7}" text-anchor="middle" font-size="11.5" font-weight="700" style="fill:var(--ink)">${fmt(r[j])}</text>`; }).join('') + `<text x="${p + i * gw + gw / 2}" y="${H - 8}" text-anchor="middle" font-size="12" style="fill:var(--mute)">${x(r[0])}</text>`).join('')}</svg>`;
}

/* ---- reports ---- */
V.reports = () => {
  const tab = S.tab.reports || 'mis', per = S.f.per || '7', inP = dt => per === '1' ? dt === d(0) : dt >= d(-6) && dt <= d(0), perL = per === '1' ? 'Today' : 'Last 7 days';
  const inv = S.invoices.filter(v => inP(v.date) && v.status !== 'Returned' && brOK(v.branch)), sales = sum(inv, v => v.total), rec = sum(inv, v => v.paid), cash = S.cash.filter(c => inP(c.date)), st = stock(), ds = dues();
  const share = (n, t) => `<div class="row" style="flex-wrap:nowrap;justify-content:flex-end"><div class="bar" style="width:70px"><i style="width:${t ? n / t * 100 : 0}%"></i></div><span class="sm" style="width:38px;text-align:right">${t ? Math.round(n / t * 100) : 0}%</span></div>`;
  const totR = c => `<tr style="background:var(--soft)">${c.map((q, i) => `<td${i ? ' class="num"' : ''}><b>${q}</b></td>`).join('')}</tr>`;
  const tabs = `<div class="tabs">${[['mis', 'MIS report'], ['sales', 'Sales analysis'], ['stock', 'Stock analysis'], ['cust', 'Customer analysis'], ['staff', 'Staff performance']].map(q => `<button class="${tab === q[0] ? 'on' : ''}" data-act="tab" data-arg="reports:${q[0]}">${q[1]}</button>`).join('')}</div>`;
  const cats = [...new Set(inv.map(v => v.cat))].map(c => { const q = inv.filter(v => v.cat === c); return [c, q.length, sum(q, v => v.total)]; }).sort((a, b) => b[2] - a[2]);
  const brR = BR.map((b, i) => { const q = inv.filter(v => v.branch === i); return [b, q.length, sum(q, v => v.total), sum(q, v => v.paid)]; });
  const exportBtns = `<a class="btn" href="/api/export/csv">${ic('download')}CSV</a><a class="btn" href="/api/export/gstr1">${ic('file-json')}GSTR-1</a>`;
  let body = '', act = exportBtns;
  if (tab === 'mis') {
    const modes = ['Cash', 'UPI', 'Card', 'Bank'].map(m => { const q = cash.filter(c => c.mode === m); return [m, sum(q, c => c.in), sum(q, c => c.out)]; }), exp = cash.filter(c => c.kind === 'expense'), ex = sum(exp, c => c.out),
      metals = ['Gold', 'Diamond', 'Silver', 'Platinum'].map(m => { const q = st.filter(i => i.metal === m); return [m, q.length, sum(q, i => price(i).net), sum(q, i => price(i).sub)]; }), od = ds.filter(u => dueState(u) === 'Overdue'), sc = sum(cash.filter(c => c.kind === 'scheme'), c => c.in), tin = sum(cash, c => c.in), tout = sum(cash, c => c.out);
    S.f.mis = [`MIS REPORT · ${perL} · ${brName()} · ${DAY()}`, `Sales ${inr(sales)} from ${inv.length} invoices (average ${inr(inv.length ? sales / inv.length : 0)})`, `Received ${inr(rec)} · Balance ${inr(sales - rec)} · GST ${inr(sales - sales / 1.03)}`, 'Branch: ' + brR.map(r => `${r[0]} ${inr(r[2])}`).join(' | '), 'Category: ' + cats.map(r => `${r[0]} ${inr(r[2])}`).join(' | '), 'Money: ' + modes.map(r => `${r[0]} in ${inr(r[1])} out ${inr(r[2])}`).join(' | '), 'Stock: ' + metals.map(r => `${r[0]} ${r[1]} items ${inr(r[3])}`).join(' | '), `Dues ${inr(sum(ds, u => u.amt))} · Overdue ${inr(sum(od, u => u.amt))} · Scheme collections ${inr(sc)}`, `Expenses ${inr(ex)}`].join('\n');
    act = `<div class="chips">${[['1', 'Today'], ['7', 'Last 7 days']].map(p => `<button class="chip ${per === p[0] ? 'on' : ''}" data-act="per" data-arg="${p[0]}">${p[1]}</button>`).join('')}</div>` + exportBtns + btn('Copy report', 'copyMis', '', 'p', 'copy');
    const tables = `<div class="grid g2"><div class="card"><h2>Branch-wise sales</h2>${tbl(['Branch', '>Invoices', '>Sales', '>Received', '>Balance', '>Share'], [...brR.map(r => `<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}</td><td class="num">${inr(r[2])}</td><td class="num">${inr(r[3])}</td><td class="num">${inr(r[2] - r[3])}</td><td class="num">${share(r[2], sales)}</td></tr>`), totR(['Total', inv.length, inr(sales), inr(rec), inr(sales - rec), ''])])}</div>
    <div class="card"><h2>Category-wise sales</h2>${tbl(['Category', '>Invoices', '>Sales', '>Share'], cats.map(r => `<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}</td><td class="num">${inr(r[2])}</td><td class="num">${share(r[2], sales)}</td></tr>`), 'No sales in this period')}</div></div>
    <div class="grid g2"><div class="card"><h2>Money in and out by method</h2>${tbl(['Method', '>In', '>Out', '>Net'], [...modes.map(r => `<tr><td><b>${r[0]}</b></td><td class="num">${inr(r[1])}</td><td class="num">${inr(r[2])}</td><td class="num">${inr(r[1] - r[2])}</td></tr>`), totR(['Total', inr(tin), inr(tout), inr(tin - tout)])])}</div>
    <div class="card"><h2>Stock position <span class="mute sm" style="font-weight:400">as of now</span></h2>${tbl(['Metal', '>Items', '>Net weight', '>Value'], [...metals.map(r => `<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}</td><td class="num">${g(r[2])}</td><td class="num">${inr(r[3])}</td></tr>`), totR(['Total', st.length, '', inr(sum(metals, r => r[3]))])])}</div></div>
    <div class="grid g2"><div class="card"><h2>Collections by agent <span class="mute sm" style="font-weight:400">pending now</span></h2>${tbl(['Agent', '>Customers', '>Pending', '>Overdue'], [...AGENTS.map(a => { const q = ds.filter(u => u.agent === a); return `<tr><td><b>${a}</b></td><td class="num">${q.length}</td><td class="num">${inr(sum(q, u => u.amt))}</td><td class="num" style="color:var(--bad)">${inr(sum(q.filter(u => dueState(u) === 'Overdue'), u => u.amt))}</td></tr>`; }), totR(['Total', ds.length, inr(sum(ds, u => u.amt)), inr(sum(od, u => u.amt))])])}</div>
    <div class="card"><h2>Expenses</h2>${tbl(['Date', 'Details', 'Method', '>Amount'], exp.map(c => `<tr><td>${fd(c.date)}</td><td>${x(c.what)}</td><td>${c.mode}</td><td class="num">${inr(c.out)}</td></tr>`), 'No expenses in this period')}</div></div>`;
    const days = [...TREND.slice(-6), +(sum(todayInv(), v => v.total) / 1e5).toFixed(1)].map((v, i) => [i === 6 ? 'Today' : fd(d(i - 6)), v * 1e5]), none = '<div class="mute">Nothing in this period.</div>', brP = brR.filter(r => r[2]).map(r => [r[0], r[2]]), mdP = modes.filter(r => r[1]).map(r => [r[0], r[1]]), mtP = metals.filter(r => r[3]).map(r => [r[0], r[3]]), sub = '<span class="mute sm" style="font-weight:400">';
    body = sec('Management summary', `${perL} · ${brName()}`) +
      `<div class="grid g4">${big('receipt', 'Sales', sh(sales), inr(sales) + ' · ' + inv.length + ' invoices', 'd')}${big('check', 'Received', sh(rec), (sales ? Math.round(rec / sales * 100) : 0) + '% of sales', 'o')}${big('clock', 'Balance to receive', sh(sales - rec), 'From these invoices', 'w')}${big('flag', 'Expenses', sh(ex), exp.length + ' entries', 'b')}</div>
      <div class="grid g4">${stat('wallet', 'Average bill', inr(inv.length ? sales / inv.length : 0), 'Per invoice')}${stat('landmark', 'GST collected', inr(sales - sales / 1.03), '3% inside sales')}${stat('piggy-bank', 'Scheme collections', inr(sc), 'Instalments received', 'o')}${stat('trending-up', 'Net money movement', inr(tin - tout), 'Money in less money out')}</div>
      <div class="grid g21"><div class="card"><h2>Day-wise sales ${sub}last 7 days</span></h2>${vbar(days, sh, 6)}</div><div class="card"><h2>Sales by category</h2>${cats.length ? donut(cats.slice(0, 5).map(r => [r[0], r[2]]), [sh(sales), 'sales'], sh) : none}</div></div>
      <div class="grid g3"><div class="card"><h2>Sales by branch</h2>${brP.length ? donut(brP, [sh(sales), 'sales'], sh) : none}</div><div class="card"><h2>Money received by method</h2>${mdP.length ? donut(mdP, [sh(tin), 'received'], sh) : none}</div><div class="card"><h2>Stock value by metal</h2>${donut(mtP, [sh(sum(mtP, r => r[1])), 'in stock'], sh)}</div></div>
      <div class="grid g2"><div class="card"><h2>Sales and money received by branch</h2>${gbar(brR.map(r => [r[0], r[2], r[3]]), ['Sales', 'Received'], sh)}</div><div class="card"><h2>Collections by agent ${sub}pending now</span></h2>${gbar(AGENTS.map(a => { const q = ds.filter(u => u.agent === a); return [a, sum(q, u => u.amt), sum(q.filter(u => dueState(u) === 'Overdue'), u => u.amt)]; }), ['Pending', 'Overdue'], sh)}</div></div>
      <details class="dt"><summary>Show detailed tables</summary><div class="wrap" style="margin-top:16px">${tables}</div></details>`;
  }
  if (tab === 'sales') {
    const days = [...TREND.slice(-6), +(sum(todayInv(), v => v.total) / 1e5).toFixed(1)], prev = TREND[TREND.length - 7], top = S.customers.map(c => [c.name, sum(S.invoices.filter(v => v.cust === c.id && v.status !== 'Returned'), v => v.total)]).filter(r => r[1]).sort((a, b) => b[1] - a[1]).slice(0, 5), inv7 = S.invoices.filter(v => v.status !== 'Returned' && brOK(v.branch)), c7 = [...new Set(inv7.map(v => v.cat))].map(c => [c, sum(inv7.filter(v => v.cat === c), v => v.total)]).sort((a, b) => b[1] - a[1]);
    const bySp = SALESPEOPLE.map(sp => [sp, sum(inv7.filter(v => v.salesperson === sp), v => v.total)]).filter(r => r[1] > 0);
    body = `<div class="grid g21"><div class="card"><h2>Sales in the last 14 days <span class="mute sm" style="font-weight:400">₹ lakh per day</span></h2>${area([...TREND, days[6]], 'L')}</div><div class="card"><h2>Sales by category <span class="mute sm" style="font-weight:400">last 7 days</span></h2>${donut(c7.slice(0, 5), [sh(sum(c7, r => r[1])), 'sales'], sh)}</div></div>
    <div class="grid g3"><div class="card"><h2>Sales by branch</h2>${hbar(BR.map((b, i) => [b, sum(S.invoices.filter(v => v.branch === i && v.status !== 'Returned'), v => v.total)]), sh)}</div><div class="card"><h2>Top buyers this week</h2>${hbar(top, sh)}</div><div class="card"><h2>Salesperson leaderboard</h2>${bySp.length ? hbar(bySp, sh) : '<div class="mute">No salesperson tags yet.</div>'}</div></div>
    <div class="card"><h2>Day-wise sales</h2>${tbl(['Date', '>Sales', '>Change from previous day'], days.map((v, i) => { const p = i ? days[i - 1] : prev, c = Math.round((v - p) / (p || 1) * 100); return `<tr><td><b>${i === 6 ? 'Today' : fd(d(i - 6))}</b></td><td class="num">${sh(v * 1e5)}</td><td class="num" style="color:var(--${c >= 0 ? 'ok' : 'bad'})">${c >= 0 ? '▲' : '▼'} ${Math.abs(c)}%</td></tr>`; }).reverse())}</div>`;
  }
  if (tab === 'stock') {
    const B = [['0 to 30 days', 0, 30], ['31 to 90 days', 31, 90], ['91 to 180 days', 91, 180], ['Over 180 days', 181, 1e9]].map(b => { const q = st.filter(i => i.age >= b[1] && i.age <= b[2]); return [b[0], sum(q, i => price(i).sub), q.length]; }), tv = sum(st, i => price(i).sub), metal = metalSplit(st), cs = [...new Set(st.map(i => i.cat))].map(c => { const q = st.filter(i => i.cat === c); return [c, q.length, sum(q, i => price(i).net), sum(q, i => price(i).sub)]; }).sort((a, b) => b[3] - a[3]);
    body = `<div class="grid g4">${stat('gem', 'Stock value', sh(tv), st.length + ' items available')}${stat('check', 'Fresh stock', sh(B[0][1]), B[0][2] + ' items under 30 days', 'o')}${stat('clock', 'Slow moving', sh(B[2][1]), B[2][2] + ' items, 3 to 6 months', 'w')}${stat('flag', 'Dead stock', sh(B[3][1]), B[3][2] + ' items over 6 months', 'b')}</div>
    <div class="grid g2"><div class="card"><h2>Stock ageing by value</h2>${hbar(B.map(b => [b[0], b[1]]), sh)}</div><div class="card"><h2>Stock value by metal</h2>${donut(metal, [sh(tv), 'in stock'], sh)}</div></div>
    <div class="grid g2"><div class="card"><h2>Category-wise stock</h2>${tbl(['Category', '>Items', '>Net weight', '>Value', '>Share'], cs.map(r => `<tr><td><b>${r[0]}</b></td><td class="num">${r[1]}</td><td class="num">${g(r[2])}</td><td class="num">${inr(r[3])}</td><td class="num">${share(r[3], tv)}</td></tr>`))}</div>
    <div class="card"><h2>Branch-wise stock</h2>${tbl(['Branch', '>Items', '>Value', '>Share'], BR.map((b, i) => { const q = S.items.filter(k => k.branch === i && k.status === 'In stock'), v = sum(q, k => price(k).sub), all = sum(S.items.filter(k => k.status === 'In stock'), k => price(k).sub); return `<tr><td><b>${b}</b></td><td class="num">${q.length}</td><td class="num">${inr(v)}</td><td class="num">${share(v, all)}</td></tr>`; }))}</div></div>`;
  }
  if (tab === 'cust') {
    const tiers = ['Platinum', 'Gold', 'Silver', 'Member'].map(t => [t, S.customers.filter(c => c.tier === t).length]), top = [...S.customers].sort((a, b) => custLtv(b) - custLtv(a)).slice(0, 5).map(c => [c.name, custLtv(c)]), tl = sum(S.customers, custLtv), t0 = new Date(d(0) + 'T00:00');
    const occ = S.customers.flatMap(c => [['Birthday', c.bday], ['Anniversary', c.anniv]].filter(o => o[1]).map(o => { let n = new Date(t0.getFullYear() + o[1].slice(4) + 'T00:00'); if (n < t0) n.setFullYear(n.getFullYear() + 1); return { c, what: o[0], n, days: Math.round((n - t0) / 864e5) }; })).filter(o => o.days <= 30).sort((a, b) => a.days - b.days);
    body = `<div class="grid g4">${stat('users', 'Customers', S.customers.length, 'On record')}${stat('piggy-bank', 'In saving schemes', new Set(S.enrolls.filter(e => e.status === 'Active').map(e => e.cust)).size, 'Active members', 'o')}${stat('clock', 'With dues', new Set(ds.map(u => u.cust)).size, inr(sum(ds, u => u.amt)) + ' pending', 'w')}${stat('award', 'Average lifetime value', sh(tl / (S.customers.length || 1)), 'Per customer')}</div>
    <div class="grid g2"><div class="card"><h2>Customers by tier</h2>${donut(tiers, [S.customers.length, 'customers'], n => n)}</div><div class="card"><h2>Top customers by lifetime purchases</h2>${hbar(top, sh)}</div></div>
    <div class="card"><h2>Birthdays and anniversaries in the next 30 days</h2>${tbl(['Customer', 'Occasion', 'Date', '>In', 'Tier'], occ.map(o => `<tr class="c" data-act="custOpen" data-arg="${o.c.id}"><td><b>${x(o.c.name)}</b><div class="mute sm">${o.c.phone}</div></td><td>${o.what}</td><td>${o.n.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</td><td class="num">${o.days ? o.days + ' days' : 'Today'}</td><td>${bdg(o.c.tier)}</td></tr>`), 'No occasions coming up')}</div>`;
  }
  if (tab === 'staff') {
    act = `<a class="btn p" href="/api/export/staff-csv">${ic('download')}Export payroll CSV</a>`;
    body = staffPerfReport(false);
  }
  return head('Reports', 'MIS report, analysis, and CA-ready GST/CSV exports.', act) + tabs + body;
};

function staffPerfReport(compact = false) {
  const list = S.staff.filter(s => brOK(s.branch));
  const totalSales = sum(list, s => s.salesTotal);
  const totalComm = sum(list, s => s.accruedComm + s.paidComm);
  const totalBase = sum(list, s => s.baseSalary);
  const avgTgt = list.length ? Math.round(sum(list, s => s.target ? (s.salesTotal / s.target) * 100 : 0) / list.length) : 0;
  const vsTarget = list.map(s => [s.name, s.salesTotal, s.target]);
  const commChart = list.map(s => [s.name, s.accruedComm + s.paidComm]);
  const shk = n => n >= 1e7 ? '₹' + (n / 1e7).toFixed(1) + 'Cr' : n >= 1e5 ? '₹' + (n / 1e5).toFixed(1) + 'L' : n >= 1e3 ? '₹' + Math.round(n / 1000) + 'k' : inr(n);
  const kpiRow = compact ? '' : `<div class="grid g4">${stat('trending-up', 'Team sales', sh(totalSales), sum(list, s => s.billsCount) + ' bills closed', 'o')}${stat('award', 'Avg target hit', avgTgt + '%', list.length + ' staff evaluated')}${stat('wallet', 'Commissions earned', inr(totalComm), inr(sum(list, s => s.accruedComm)) + ' accrued unpaid', 'w')}${stat('landmark', 'Est. monthly payroll', sh(totalBase + totalComm), 'Base salary + commissions')}</div>`;
  return kpiRow +
  `<div class="grid g2"><div class="card"><h2>Sales vs Target by staff</h2>${vsTarget.length ? gbar(vsTarget, ['Sales', 'Target'], shk) : '<div class="mute">No staff data.</div>'}</div><div class="card"><h2>Commissions earned by staff</h2>${commChart.length ? vbar(commChart, inr) : '<div class="mute">No commissions yet.</div>'}</div></div>
  <div class="card"><div class="row" style="justify-content:space-between;margin-bottom:12px"><h2>Complete staff performance, attendance &amp; payroll report</h2><a class="btn s" href="/api/export/staff-csv">${ic('download')}Download CSV</a></div>${tbl(['Staff', 'Role / Branch', 'P / H / L', '>Bills', '>Avg bill', '>Sales', '>Target %', '>Comm.', '>Base salary', '>Est. payout'], list.map(s => {
    const pct = s.target ? Math.round((s.salesTotal / s.target) * 100) : 0;
    const comm = s.accruedComm + s.paidComm;
    const avgBill = s.billsCount ? s.salesTotal / s.billsCount : 0;
    return `<tr class="c" data-act="staffD" data-arg="${s.id}"><td><b>${x(s.name)}</b><div class="mute sm">${s.id}</div></td><td>${x(s.role)}<div class="mute sm">${BR[s.branch]}</div></td><td class="sm">${s.daysPresent} / ${s.halfDays} / ${s.leaves + s.absents}</td><td class="num">${s.billsCount}</td><td class="num">${avgBill ? inr(avgBill) : '—'}</td><td class="num"><b>${inr(s.salesTotal)}</b></td><td class="num">${pct}%</td><td class="num">${inr(comm)}</td><td class="num">${inr(s.baseSalary)}</td><td class="num"><b>${inr(s.baseSalary + comm)}</b></td></tr>`;
  }), 'No staff members found')}</div>`;
}

/* ---- all modules + summary modules ---- */
V.modules = () => {
  const full = ['dashboard', 'billing', 'inventory', 'rates', 'customers', 'schemes', 'collections', 'accounts', 'insights', 'reports', 'auditlog', 'm-karigar', 'm-staff', 'shop', 'setup'];
  return head('All modules', 'Everything Jewellery OS covers. All modules persist directly to SQLite.') +
    `<div class="grid g3">${NAV.flatMap(n => n[1]).filter(n => n[0] !== 'modules' && can(n[0])).map(n => `<a class="card" href="#${n[0]}" style="text-decoration:none;color:inherit;display:flex;gap:12px;align-items:center"><div class="sw Gold">${ic(n[2])}</div><div style="flex:1"><b>${n[1]}</b><div class="mute sm">${full.includes(n[0]) ? 'Full flow' : 'Module screen'}</div></div>${ic('chevron-right')}</a>`).join('')}</div>`;
};
function vMod(k) {
  if (k === 'staff') {
    const tab = S.tab.staff || 'team', attD = S.f.attDate || d(0), list = S.staff.filter(s => brOK(s.branch));
    const presentCnt = list.filter(s => ['Present', 'Half day'].includes(s.status)).length;
    const leaveCnt = list.filter(s => ['On leave', 'Absent'].includes(s.status)).length;
    const accruedTot = sum(list, s => s.accruedComm);
    const tabs = `<div class="tabs">${[['team', 'Team & performance'], ['att', 'Daily attendance'], ['comm', 'Commissions'], ['perf', 'Performance report']].map(t => `<button class="${tab === t[0] ? 'on' : ''}" data-act="tab" data-arg="staff:${t[0]}">${t[1]}</button>`).join('')}</div>`;
    let body = '';
    if (tab === 'team') {
      body = `<div class="card">${tbl(['Staff', 'Role & Branch', 'Today', '>Bills', 'Sales vs Target', '>Comm. %', '>Accrued comm.', '>Est. payout'], list.map(s => {
        const pct = s.target ? Math.min(100, Math.round((s.salesTotal / s.target) * 100)) : 0;
        return `<tr class="c" data-act="staffD" data-arg="${s.id}"><td><div class="row" style="flex-wrap:nowrap"><div class="av">${x(s.name.split(' ').map(w => w[0]).join(''))}</div><div><b>${x(s.name)}</b><div class="mute sm">${s.id} · ${x(s.phone || '—')}</div></div></div></td><td>${x(s.role)}<div class="mute sm">${BR[s.branch]}</div></td><td>${bdg(s.status)}</td><td class="num">${s.billsCount}</td><td><div class="row" style="flex-wrap:nowrap"><div class="bar" style="width:90px"><i style="width:${pct}%"></i></div><span class="sm">${inr(s.salesTotal)} / ${sh(s.target)}</span></div></td><td class="num">${s.commRate}%</td><td class="num"><b>${inr(s.accruedComm)}</b></td><td class="num"><b>${inr(s.baseSalary + s.accruedComm + s.paidComm)}</b></td></tr>`;
      }), 'No staff members yet')}</div>`;
    }
    if (tab === 'att') {
      const days7 = Array.from({ length: 7 }, (_, i) => d(i - 6));
      body = `<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:14px"><div><h2>Attendance register</h2><p class="sub sm" style="margin:2px 0 0">Mark daily attendance in one click. Today's status updates team availability.</p></div><input class="in" type="date" style="width:170px" value="${attD}" data-chg="attDate" aria-label="Attendance date"></div>
      ${tbl(['Staff', 'Role / Branch', 'Check-in', 'Status', 'Mark attendance'], list.map(s => {
        const rec = S.staffAttendance.find(a => a.staffId === s.id && a.date === attD);
        const st = rec ? rec.status : (attD === d(0) ? s.status : 'Absent');
        return `<tr><td><b>${x(s.name)}</b><div class="mute sm">${s.id}</div></td><td>${x(s.role)}<div class="mute sm">${BR[s.branch]}</div></td><td class="sm">${rec && rec.checkIn ? x(rec.checkIn) : '—'}</td><td>${bdg(st)}</td><td><div class="chips">${['Present', 'Half day', 'On leave', 'Absent'].map(opt => `<button class="chip ${st === opt ? 'on' : ''}" data-act="markAtt" data-arg="${s.id}:${attD}:${opt}">${opt}</button>`).join('')}</div></td></tr>`;
      }))}</div>
      <div class="card"><h2>7-day attendance summary</h2>${tbl(['Staff', ...days7.map(dt => fd(dt)), '>Present days'], list.map(s => {
        const cells = days7.map(dt => {
          const r = S.staffAttendance.find(a => a.staffId === s.id && a.date === dt);
          const v = r ? r.status : '—';
          const short = v === 'Present' ? 'P' : v === 'Half day' ? 'H' : v === 'On leave' ? 'L' : v === 'Absent' ? 'A' : '—';
          const cls = v === 'Present' ? 'ok' : v === 'Absent' ? 'bd' : v === '—' ? '' : 'wn';
          return `<td><span class="bdg ${cls}">${short}</span></td>`;
        }).join('');
        return `<tr><td><b>${x(s.name)}</b></td>${cells}<td class="num"><b>${s.daysPresent}</b></td></tr>`;
      }))}</div>`;
    }
    if (tab === 'comm') {
      const comms = S.staffCommissions.filter(c => { const st = S.staff.find(q => q.id === c.staffId); return !st || brOK(st.branch); });
      body = `<div class="grid g3">${list.filter(s => s.accruedComm > 0 || s.paidComm > 0).map(s => `<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div style="min-width:0"><b>${x(s.name)}</b><div class="mute sm">${x(s.role)} · ${s.commRate}%</div></div>${s.accruedComm > 0 ? btn('Pay ' + inr(s.accruedComm), 'payStaffComm', s.id, 'p s') : bdg('Paid')}</div><dl class="kv" style="margin-top:10px"><dt>Accrued (due)</dt><dd><b>${inr(s.accruedComm)}</b></dd><dt>Paid so far</dt><dd>${inr(s.paidComm)}</dd></dl></div>`).join('')}</div>
      <div class="card"><h2>Commission ledger (per invoice)</h2>${tbl(['Date', 'Invoice', 'Staff', '>Sale amount', '>Rate', '>Commission', 'Status', ''], comms.map(c => `<tr><td>${fd(c.date)}</td><td><b class="c" style="color:var(--wine);cursor:pointer" data-act="invoice" data-arg="${c.invoiceNo}">${c.invoiceNo}</b></td><td><b>${x(c.staffName)}</b></td><td class="num">${inr(c.saleAmount)}</td><td class="num">${c.ratePct}%</td><td class="num"><b>${inr(c.commissionAmt)}</b></td><td>${bdg(c.status)}</td><td class="num">${c.status === 'Accrued' ? btn('Pay', 'payComm', c.id, 's p') : `<span class="mute sm">${c.paidOn ? fd(c.paidOn) : ''}</span>`}</td></tr>`), 'No commissions recorded yet')}</div>`;
    }
    if (tab === 'perf') {
      body = staffPerfReport(true);
    }
    return head('Staff, attendance & commissions', 'Daily attendance, automatic invoice commissions, targets and payroll performance.', `<a class="btn" href="/api/export/staff-csv">${ic('download')}Payroll CSV</a>` + btn('Add staff', 'staffNew', '', 'p', 'user-plus')) +
      `<div class="grid g4">${kpi('Present today', presentCnt + ' of ' + list.length, 'On shift across branches', 'o')}${kpi('On leave / Absent', leaveCnt, 'Away today', leaveCnt ? 'w' : '')}${kpi('Team sales closed', sh(sum(list, s => s.salesTotal)), sum(list, s => s.billsCount) + ' invoices attributed')}${kpi('Pending commissions', inr(accruedTot), 'Accrued & ready for payout', accruedTot ? 'w' : 'o')}</div>` +
      tabs + body;
  }
  if (k === 'karigar') {
    const kl = S.karigarLedger;
    const fineOut = sum(kl.filter(j => j.status !== 'Received'), j => j.fineIssuedG);
    const totalLoss = sum(kl.filter(j => j.status === 'Received'), j => j.lossG);
    return head('Karigar & fine gold metal ledger', 'Issue 24K/22K gold to goldsmiths, track fine weight balance, wastage loss and labour dues.', btn('Issue metal job', 'karigarNew', '', 'p', 'plus')) +
      `<div class="grid g4">${kpi('Metal issued', kl.filter(j => j.status === 'Metal issued').length, 'Jobs started')}${kpi('In making / QC', kl.filter(j => ['In making', 'Quality check'].includes(j.status)).length, 'With goldsmiths', 'w')}${kpi('Fine 24K gold out', fineOut.toFixed(2) + ' g', 'Pending return from karigars', 'b')}${kpi('Recorded making loss', totalLoss.toFixed(2) + ' g', 'Completed jobs', 'o')}</div>
      <div class="card">${tbl(['Job no', 'Karigar', 'Work', 'Purity', '>Issued', '>Fine 24K', '>Received', '>Loss', 'Status'], kl.map(j => `<tr class="c" data-act="karigarRow" data-arg="${j.jobNo}"><td><b>${x(j.jobNo)}</b></td><td>${x(j.karigar)}</td><td>${x(j.work)}</td><td>${j.purity}</td><td class="num">${g(j.issuedG)}</td><td class="num"><b>${g(j.fineIssuedG)}</b></td><td class="num">${j.receivedG ? g(j.receivedG) : '—'}</td><td class="num">${j.lossG ? g(j.lossG) : '—'}</td><td>${bdg(j.status)}</td></tr>`), 'No karigar jobs yet')}</div>`;
  }
  const m = MODS[k];
  if (!m) return '<div class="empty"><b>Module not found</b></div>';
  const si = m.cols.length - 1;
  const actionBtn = k === 'loans' ? btn('New gold loan (75% LTV)', 'loanNew', '', 'p', 'plus') : btn('New entry', 'modNew', k, 'p', 'plus');
  return head(m.title, m.sub, actionBtn) +
    `<div class="grid g4">${m.flow.map(s => kpi(s, m.rows.filter(r => r[si] === s).length, 'entries')).join('')}</div>
    <div class="card">${tbl(m.cols, m.rows.map((r, i) => `<tr class="c" data-act="modRow" data-arg="${k}:${i}">${r.map((c, j) => `<td>${j === si ? bdg(c) : j === 0 ? '<b>' + x(c) + '</b>' : x(c)}</td>`).join('')}</tr>`), 'No entries yet')}</div>`;
}

/* ============ actions ============ */
const A = {
  go: r => { location.hash = r; },
  menu: () => { const a = $('#app'); if (innerWidth <= 900) a.classList.toggle('mo'); else a.classList.toggle('col'); },
  closeM: () => $('#mov').classList.remove('open'),
  closeD: () => $('#dov').classList.remove('open'),
  askYes: () => { A.closeM(); askFn && askFn(); },
  tab: a => { const [k, v] = a.split(':'); S.tab[k] = v; render(); },
  role: v => {
    if (v === 'customer') { $('#role').value = S.role; location.hash = 'shop'; return; }
    if (S.cfg.pinLock && v === 'owner' && S.role !== 'owner') {
      $('#role').value = S.role;
      return modal('Owner PIN required', `<p class="sub" style="margin:0">Counter PIN lock is active. Enter the 4-digit Owner PIN (default 1234).</p>${fld('opin', 'Owner PIN', 'password', '', 'maxlength="4" inputmode="numeric"')}<div id="pine" class="err"></div>`, btn('Cancel', 'closeM') + btn('Unlock Owner', 'pinUnlock', '', 'p'));
    }
    S.role = v;
    localStorage.setItem('jos-role', v);
    S.custId = null;
    if (!can(S.route)) location.hash = 'dashboard';
    render();
    toast('Now viewing as ' + $('#role').selectedOptions[0].text);
  },
  pinUnlock: async () => {
    try {
      await api('POST', '/api/settings/pin-verify', { pin: val('opin') });
      A.closeM();
      S.role = 'owner';
      localStorage.setItem('jos-role', 'owner');
      render();
      toast('Unlocked Owner view');
    } catch (err) { $('#pine').textContent = err.message; }
  },
  branch: v => { S.branch = +v; localStorage.setItem('jos-branch', String(S.branch)); render(); },
  notif: () => {
    const p = $('#np'), al = alerts();
    p.innerHTML = p.innerHTML ? '' : `<div class="pop r">${al.length ? al.map(a => `<button data-act="go" data-arg="${a[1]}"><span class="bdg ${a[2]}"></span>${x(a[0])}</button>`).join('') : '<p>No alerts.</p>'}</div>`;
  },
  gsearch: q => {
    const p = $('#gsp');
    q = q.toLowerCase().trim();
    if (!q) { p.innerHTML = ''; return; }
    const r = [
      ...S.customers.filter(c => (c.name + c.phone).toLowerCase().includes(q)).map(c => `<button data-act="custOpen" data-arg="${c.id}">${ic('user')}${x(c.name)}<small>Customer</small></button>`),
      ...(can('inventory') ? S.items.filter(i => !i.quick && (i.name + i.code + i.huid).toLowerCase().includes(q)).map(i => `<button data-act="itemD" data-arg="${i.code}">${ic('gem')}${x(i.name)}<small>${i.code}</small></button>`) : []),
      ...(can('billing') ? S.invoices.filter(v => v.no.toLowerCase().includes(q)).map(v => `<button data-act="invoice" data-arg="${v.no}">${ic('receipt')}${v.no}<small>Invoice</small></button>`) : []),
      ...NAV.flatMap(n => n[1]).filter(n => can(n[0]) && n[1].toLowerCase().includes(q)).map(n => `<button data-act="go" data-arg="${n[0]}">${ic(n[2])}${n[1]}<small>Screen</small></button>`)
    ].slice(0, 8);
    p.innerHTML = `<div class="pop">${r.join('') || '<p>No results. Try a name, phone, item code or invoice number.</p>'}</div>`;
    icons();
  },
  fq: (v, el) => {
    S.f[el.dataset.k] = v;
    if (el.dataset.k === 'iq') { render(); const e = $('#iq'); e.focus(); e.setSelectionRange(v.length, v.length); }
    else { $('#ctbl').innerHTML = custTable(); icons(); }
  },
  fset: (v, el) => { S.f[el.dataset.k] = v; render(); },
  qa: i => { S.f.qa = +i; render(); },

  /* billing */
  custSug: q => {
    q = q.toLowerCase();
    $('#bcs').innerHTML = q ? `<div class="pop">${S.customers.filter(c => (c.name + c.phone).toLowerCase().includes(q)).map(c => `<button data-act="billPick" data-arg="${c.id}"><b>${x(c.name)}</b><small>${c.phone}</small></button>`).join('') || `<p>No customer found.</p>`}<button data-act="addCust">${ic('user-plus')}Add new customer</button></div>` : '';
    icons();
  },
  billPick: id => { S.bill.cust = id; render(); },
  billCust: () => { S.bill.cust = null; S.bill.useAdv = false; render(); },
  billSp: v => { if (S.bill) S.bill.salesperson = v; },
  billFor: id => { S.bill = newBill(); S.bill.cust = id; S.tab.billing = 'new'; S.custId = null; location.hash = 'billing'; render(); },
  itemSug: q => {
    q = q.toLowerCase();
    $('#bis').innerHTML = q ? `<div class="pop">${S.items.filter(i => i.status === 'In stock' && !S.bill.lines.includes(i.code) && (i.name + i.code).toLowerCase().includes(q)).map(i => `<button data-act="addLine" data-arg="${i.code}"><b>${x(i.name)}</b> ${i.code}<small>${inr(price(i).sub)}</small></button>`).join('') || '<p>No available item matches. Sold and on-hold items are not shown.</p>'}</div>` : '';
  },
  addLine: c => { S.bill.lines.push(c); S.bill.pays = []; render(); },
  scan: () => {
    const i = S.items.find(i => i.status === 'In stock' && !S.bill.lines.includes(i.code));
    if (!i) return toast('No more items available to scan', 1);
    A.addLine(i.code);
    toast('Scanned ' + i.code + ' · ' + i.name);
  },
  rmLine: async c => {
    const it = item(c);
    S.bill.lines = S.bill.lines.filter(l => l !== c);
    S.bill.pays = [];
    if (it && it.quick) {
      try { await api('DELETE', '/api/items/' + encodeURIComponent(c)); } catch (e) {}
    }
    render();
  },
  disc: v => { S.bill.disc = Math.max(0, +v || 0); S.bill.pays = []; render(); },
  advT: () => { S.bill.useAdv = !S.bill.useAdv; S.bill.pays = []; render(); },
  pay: m => {
    const k = billCalc();
    if (!k.lines.length) return toast('Add an item first', 1);
    if (k.bal <= 0) return toast('The bill is already fully paid', 1);
    const e = S.bill.pays.find(p => p.mode === m);
    e ? e.amt += k.bal : S.bill.pays.push({ mode: m, amt: k.bal });
    render();
  },
  payAmt: (v, el) => { S.bill.pays[+el.dataset.i].amt = Math.max(0, Math.round(+v || 0)); render(); },
  rmPay: i => { S.bill.pays.splice(+i, 1); render(); },
  hold: async () => {
    if (!S.bill.lines.length) return toast('Nothing to hold yet', 1);
    try {
      await api('POST', '/api/bills/hold', { bill: S.bill });
      S.bill = newBill();
      render();
      toast('Bill put on hold. Find it under On hold.');
    } catch (err) { toast(err.message, 1); }
  },
  resume: async id => {
    try {
      const res = await api('POST', `/api/bills/held/${id}/resume`);
      S.bill = res.bill;
      S.tab.billing = 'new';
      render();
    } catch (err) { toast(err.message, 1); }
  },
  saveEst: async () => {
    if (!S.bill.lines.length) return toast('Add at least one item to save an estimate', 1);
    try {
      const res = await api('POST', '/api/estimates', {
        custId: S.bill.cust,
        lines: S.bill.lines,
        disc: S.bill.disc,
        og: S.bill.og,
        useAdv: S.bill.useAdv,
        salesperson: S.bill.salesperson || 'Deepa'
      });
      S.bill = newBill();
      S.tab.billing = 'est';
      render();
      toast('Estimate ' + res.no + ' saved');
    } catch (err) { toast(err.message, 1); }
  },
  estConvert: async no => {
    try {
      const res = await api('POST', `/api/estimates/${encodeURIComponent(no)}/convert`);
      S.bill = res.bill;
      S.tab.billing = 'new';
      render();
      toast(no + ' loaded into billing');
    } catch (err) { toast(err.message, 1); }
  },
  printEst: no => {
    const e = S.estimates.find(q => q.no === no);
    if (!e) return;
    const c = cust(e.cust), its = e.items.map(item).filter(Boolean), sp = S.shopProfile;
    triggerPrint(`<div class="psheet"><h2 style="margin:0">${x(sp.name)}</h2><div style="font-size:12px;color:#555">${x(sp.address)} · ${x(sp.phone)}</div><hr><h3>ROUGH ESTIMATE / QUOTATION · ${e.no}</h3><div>Date: ${fd(e.date)} · Branch: ${BR[e.branch]} · Customer: ${x(c ? c.name + ' (' + c.phone + ')' : 'Walk-in customer')}</div><table><thead><tr><th>Item</th><th>Purity</th><th>HUID</th><th class="num">Net wt</th><th class="num">Price</th></tr></thead><tbody>${its.map(i => `<tr><td>${x(i.name)} (${i.code})</td><td>${i.metal} ${i.purity}</td><td>${i.huid}</td><td class="num">${g(price(i).net)}</td><td class="num">${inr(price(i).sub)}</td></tr>`).join('')}</tbody></table><div style="text-align:right"><div>Estimated total (incl. 3% GST): <b style="font-size:18px">${inr(e.total)}</b></div><div style="font-size:11px;color:#666;margin-top:6px">Valid today only (subject to gold rate changes). Not a tax invoice.</div></div></div>`);
  },
  ogOpen: () => modal('Old gold exchange', `<p class="sub" style="margin:0">Weigh and test the customer's old gold. Its value is taken off this bill.</p><div class="fg">${fld('ogw', 'Gross weight (g)', 'number', '', 'min="0" step="0.01"')}${fld('ogs', 'Stone deduction (g)', 'number', '0', 'min="0" step="0.01"')}${sel('ogp', 'Tested purity', ['22K', '24K', '18K'])}</div><p class="sm mute" style="margin:0">Value = net weight × today's rate, less 3% melting loss.</p><div id="oge" class="err"></div>`, btn('Cancel', 'closeM') + btn('Add to bill', 'ogSave', '', 'p')),
  ogSave: () => {
    const w = +val('ogw'), s = +val('ogs'), p = val('ogp'), net = +(w - s).toFixed(2);
    if (!(w > 0) || net <= 0) { $('#oge').textContent = 'Enter a gross weight greater than the stone deduction.'; return; }
    const value = Math.round(net * S.rates[{ '22K': 'g22', '24K': 'g24', '18K': 'g18' }[p]] * .97);
    S.bill.og = { net, purity: p, value };
    S.bill.pays = [];
    A.closeM();
    render();
    toast('Old gold worth ' + inr(value) + ' added');
  },
  ogClear: () => { S.bill.og = null; S.bill.pays = []; render(); },
  genInv: async () => {
    const b = S.bill, k = billCalc();
    if (k.bal < 0) return toast('Payments are more than the bill. Reduce a payment amount.', 1);
    if (k.bal > 0 && !b.cust) return toast('Collect the full amount, or select a customer to allow pay later.', 1);
    try {
      const res = await api('POST', '/api/invoices', {
        custId: b.cust,
        lines: b.lines,
        disc: b.disc,
        og: b.og,
        useAdv: b.useAdv,
        salesperson: b.salesperson || 'Deepa',
        pays: b.pays
      });
      S.bill = newBill();
      render();
      A.invoice(res.no);
      toast('Invoice ' + res.no + ' generated');
    } catch (err) { toast(err.message, 1); }
  },
  invoice: no => {
    const v = S.invoices.find(i => i.no === no), c = cust(v.cust), its = v.items.map(item).filter(Boolean), txt = `${no} · ${fd(v.date)}\n${c ? c.name : 'Walk-in customer'}\n${its.map(i => '• ' + i.name + ' (' + i.code + ')').join('\n')}\nTotal ${inr(v.total)} · Paid ${inr(v.paid)}\nThank you for shopping with us.`;
    S.f.inv = txt;
    modal('Invoice ' + no, `<div class="row" style="justify-content:space-between"><div><b>${x(c ? c.name : 'Walk-in customer')}</b><div class="mute sm">${c ? c.phone + ' · ' : ''}${fd(v.date)} · ${BR[v.branch]}${v.salesperson ? ' · By ' + x(v.salesperson) : ''}</div></div>${bdg(v.status)}</div>
    ${its.length ? `<div class="list">${its.map(i => `<div><div class="sw ${i.metal}">${ic('gem')}</div><div class="g"><b>${x(i.name)}</b><div class="mute sm">${i.code} · ${i.metal} ${i.purity} · ${g(i.gross - i.stoneWt)} net · HUID ${i.huid}</div></div></div>`).join('')}</div>` : '<p class="mute sm" style="margin:0">Item lines for older sample invoices are not loaded in this view.</p>'}
    <dl class="kv">${v.k ? `<dt>Items total</dt><dd>${inr(v.k.sub)}</dd><dt>Discount</dt><dd>− ${inr(v.k.disc)}</dd><dt>GST 3%</dt><dd>${inr(v.k.gst)}</dd>${v.k.og ? `<dt>Old gold exchange</dt><dd>− ${inr(v.k.og)}</dd>` : ''}${v.k.adv ? `<dt>Advance adjusted</dt><dd>− ${inr(v.k.adv)}</dd>` : ''}` : ''}<dt><b>Invoice total</b></dt><dd><b>${inr(v.total)}</b></dd><dt>Paid (${x(v.mode)})</dt><dd>${inr(v.paid)}</dd><dt>Balance</dt><dd>${inr(v.total - v.paid)}</dd></dl>`,
    (v.status !== 'Returned' && S.role !== 'agent' && S.route !== 'shop' ? btn('Take return', 'ret', no, 'd') : '') + btn('Print / PDF', 'printInv', no, '', 'printer') + btn('Copy invoice', 'copyInv', '', '', 'copy') + `<a class="btn p" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">${ic('send')}Share on WhatsApp</a>`);
  },
  printInv: no => {
    const v = S.invoices.find(i => i.no === no), c = cust(v.cust), its = v.items.map(item).filter(Boolean), sp = S.shopProfile;
    const taxable = +(v.total / 1.03).toFixed(2), cgst = +((v.total - taxable) / 2).toFixed(2);
    triggerPrint(`<div class="psheet">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #222;padding-bottom:8px;margin-bottom:10px">
        <div><h2 style="margin:0;font-size:20px">${x(sp.name)}</h2><div style="font-size:12px">${x(sp.address)}</div><div style="font-size:12px">Phone: ${x(sp.phone)} · GSTIN: <b>${x(sp.gstin)}</b> · ${x(sp.bis)}</div></div>
        <div style="text-align:right"><b>TAX INVOICE</b><div>${v.no}</div><div>Date: ${fd(v.date)}</div><div>Branch: ${BR[v.branch]}</div></div>
      </div>
      <div style="margin-bottom:8px"><b>Billed to:</b> ${x(c ? c.name + ' (' + c.phone + ')' : 'Walk-in customer')}${v.salesperson ? ' · <b>Salesperson:</b> ' + x(v.salesperson) : ''}</div>
      <table><thead><tr><th>Description (HSN 7113)</th><th>Purity / HUID</th><th class="num">Gross</th><th class="num">Net</th><th class="num">Making + Wastage</th><th class="num">Amount</th></tr></thead>
      <tbody>${its.length ? its.map(i => { const p = price(i); return `<tr><td>${x(i.name)} (${i.code})</td><td>${i.metal} ${i.purity} · ${i.huid}</td><td class="num">${g(i.gross)}</td><td class="num">${g(p.net)}</td><td class="num">${inr(p.mk + p.wast)}</td><td class="num">${inr(p.sub)}</td></tr>`; }).join('') : `<tr><td>${x(v.cat)} Jewellery</td><td>BIS Hallmarked</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td class="num">${inr(taxable)}</td></tr>`}</tbody></table>
      <div style="display:flex;justify-content:space-between;margin-top:12px">
        <div style="font-size:11px;max-width:340px"><b>Terms:</b> Certified BIS Hallmarked jewellery. Subject to local jurisdiction. Exchange as per store policy.</div>
        <div style="min-width:240px">
          ${v.k && v.k.disc ? `<div style="display:flex;justify-content:space-between"><span>Discount</span><span>− ${inr(v.k.disc)}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between"><span>Taxable value</span><span>${inr(taxable)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>CGST 1.5%</span><span>${inr(cgst)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>SGST 1.5%</span><span>${inr(cgst)}</span></div>
          ${v.k && v.k.og ? `<div style="display:flex;justify-content:space-between"><span>Old gold exchange</span><span>− ${inr(v.k.og)}</span></div>` : ''}
          ${v.k && v.k.adv ? `<div style="display:flex;justify-content:space-between"><span>Advance adjusted</span><span>− ${inr(v.k.adv)}</span></div>` : ''}
          <div style="display:flex;justify-content:space-between;border-top:1px solid #222;padding-top:4px;margin-top:4px;font-weight:700;font-size:15px"><span>Grand Total</span><span>${inr(v.total)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>Paid (${x(v.mode)})</span><span>${inr(v.paid)}</span></div>
          <div style="display:flex;justify-content:space-between"><span>Balance</span><span>${inr(v.total - v.paid)}</span></div>
        </div>
      </div>
      <div style="margin-top:34px;display:flex;justify-content:space-between;font-size:12px"><span>Customer Signature</span><span>For ${x(sp.name)} · Authorised Signatory</span></div>
    </div>`);
  },
  copyInv: () => { navigator.clipboard.writeText(S.f.inv).then(() => toast('Invoice text copied'), () => toast('Copy was blocked by the browser', 1)); },
  ret: no => ask('Take a sales return?', `Invoice <b>${no}</b> will be marked returned and its items go back into stock. The refund of the paid amount is recorded in the cash book.`, 'Yes, take return', async () => {
    try {
      await api('POST', `/api/invoices/${encodeURIComponent(no)}/return`, { actor: S.role });
      render();
      toast(no + ' returned. Items are back in stock.');
    } catch (err) { toast(err.message, 1); }
  }),

  /* inventory */
  itemD: c => {
    const i = item(c);
    if (!i) return;
    const p = price(i);
    $('#gsp').innerHTML = '';
    const transitInfo = i.status === 'In transit' && i.transferTo !== null ? `<div class="card" style="background:var(--warn-bg);border-color:var(--warn)"><b>In transit to ${BR[i.transferTo]}</b><div class="sm">Awaiting acceptance at receiving showroom.</div></div>` : '';
    drawer(x(i.name), `<div class="hero sw ${i.metal}" style="width:auto">${i.photo ? `<img src="${x(i.photo)}" alt="${x(i.name)}">` : ic('gem')}</div>${transitInfo}<div class="row" style="justify-content:space-between"><div><b style="font-size:18px">${inr(p.sub)}</b><div class="mute sm">Price at today's rate, before GST</div></div>${bdg(i.status)}</div>
    <div><div class="bc"></div><div class="sm mute" style="letter-spacing:.3em;text-align:center;margin-top:4px">${i.code}</div></div>
    <dl class="kv"><dt>Item code</dt><dd>${i.code}</dd><dt>HUID</dt><dd>${i.huid}</dd><dt>Category</dt><dd>${i.cat}</dd><dt>Metal and purity</dt><dd>${i.metal} ${i.purity}</dd><dt>Gross weight</dt><dd>${g(i.gross)}</dd><dt>Stone weight</dt><dd>${g(i.stoneWt)}</dd><dt>Net weight</dt><dd><b>${g(p.net)}</b></dd><dt>Branch</dt><dd>${BR[i.branch]}</dd></dl>
    <h3>Price breakdown</h3><dl class="kv"><dt>Metal value @ ${inr(p.r)} / g</dt><dd>${inr(p.metal)}</dd><dt>Wastage ${i.wastage}%</dt><dd>${inr(p.wast)}</dd><dt>Making ₹${i.making} / g</dt><dd>${inr(p.mk)}</dd><dt>Stone charges</dt><dd>${inr(p.stone)}</dd></dl>
    <h3>History</h3><div class="list">${i.hist.map(h => `<div><div class="g">${x(h.t)}</div><span class="mute sm">${fd(h.on)}</span></div>`).join('')}</div>`,
    btn('Print tag', 'printTag', c, '', 'printer') + (i.status === 'In transit' && can('inventory') ? btn('Accept transfer', 'acceptXfer', c, 'p', 'check') : i.status === 'In stock' && can('inventory') ? btn('Mark damaged', 'dmg', c, 'd') + btn('Transfer', 'xfer', c, '', 'arrow-right-left') + (can('billing') ? btn('Add to bill', 'toBill', c, 'p') : '') : i.status === 'In stock' && can('billing') ? btn('Add to bill', 'toBill', c, 'p') : ['Damaged', 'Missing', 'On hold'].includes(i.status) && can('inventory') ? btn('Put back in stock', 'restock', c, 'p') : ''));
  },
  printTag: c => {
    const i = item(c);
    if (!i) return;
    triggerPrint(`<div class="ptag"><b>${x(S.shopProfile.name)}</b><div style="font-size:12px"><b>${x(i.name)}</b> · ${i.code}</div><div class="bc" style="height:26px;margin:4px 0"></div><div style="font-size:11px">Purity: ${i.metal} ${i.purity} · HUID: ${i.huid}</div><div style="font-size:11px">Gross: ${g(i.gross)} · Net: <b>${g(price(i).net)}</b></div><div style="font-size:11px">Branch: ${BR[i.branch]}</div></div>`);
  },
  acceptXfer: async c => {
    try {
      await api('POST', `/api/items/${encodeURIComponent(c)}/accept-transfer`, { actor: S.role });
      A.closeD();
      render();
      toast('Transfer accepted into branch stock');
    } catch (err) { toast(err.message, 1); }
  },
  toBill: c => { if (!S.bill) S.bill = newBill(); if (!S.bill.lines.includes(c)) S.bill.lines.push(c); S.bill.pays = []; S.tab.billing = 'new'; A.closeD(); location.hash = 'billing'; render(); },
  dmg: c => ask('Mark as damaged?', 'This item will be taken out of saleable stock until you put it back.', 'Mark damaged', async () => {
    try {
      const i = item(c);
      await api('POST', `/api/items/${encodeURIComponent(c)}/status`, { status: 'Damaged', event: 'Marked damaged', actor: S.role });
      A.closeD();
      render();
      toast(i.name + ' marked damaged');
    } catch (err) { toast(err.message, 1); }
  }),
  restock: async c => {
    try {
      const i = item(c);
      await api('POST', `/api/items/${encodeURIComponent(c)}/status`, { status: 'In stock', event: 'Put back in stock', actor: S.role });
      A.closeD();
      render();
      toast(i.name + ' is back in stock');
    } catch (err) { toast(err.message, 1); }
  },
  xfer: c => { const i = item(c); modal('Transfer ' + x(i.name), `<p class="sub" style="margin:0">Item will be marked <b>In transit</b> until the receiving branch accepts it.</p>` + sel('xb', 'Send to branch', BR.filter((b, j) => j !== i.branch)), btn('Cancel', 'closeM') + btn('Issue transfer challan', 'xferGo', c, 'p')); },
  xferGo: async c => {
    const i = item(c), to = val('xb');
    try {
      await api('POST', `/api/items/${encodeURIComponent(c)}/transfer`, { toBranch: to, inTransit: true, actor: S.role });
      A.closeM();
      A.closeD();
      render();
      toast(i.name + ' sent to ' + to + ' (In transit)');
    } catch (err) { toast(err.message, 1); }
  },
  uploadItemImg: (v, el) => {
    const file = el.files && el.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api('POST', '/api/upload', { filename: file.name, dataUrl: reader.result });
        S.uploadUrl = res.url;
        const prev = $('#imgprev');
        if (prev) prev.innerHTML = `<img src="${x(res.url)}" alt="Preview" style="width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line)">`;
        toast('Photo attached');
      } catch (err) { toast(err.message, 1); }
    };
    reader.readAsDataURL(file);
  },
  addItem: () => {
    S.uploadUrl = '';
    modal('Add item', `<div class="fg">${fld('ni', 'Item name')}${sel('nc', 'Category', S.rules.map(r => r[0]))}${sel('nm', 'Metal and purity', ['Gold 22K', 'Gold 24K', 'Gold 18K', 'Diamond 18K', 'Silver 925', 'Platinum 950'])}${sel('nb', 'Branch', BR)}${fld('ng', 'Gross weight (g)', 'number', '', 'min="0" step="0.01"')}${fld('ns', 'Stone weight (g)', 'number', '0', 'min="0" step="0.01"')}${fld('nsc', 'Stone charges (₹)', 'number', '0', 'min="0"')}</div><div class="fld"><label for="nimg">Product photo (optional · shown in Store &amp; Stock)</label><div class="row"><input type="file" id="nimg" accept="image/*" data-chg="uploadItemImg"><span id="imgprev"></span></div></div><p class="sm mute" style="margin:0">Making and wastage come from the category rule. Item code, barcode and HUID slot are created for you.</p><div id="nie" class="err"></div>`, btn('Cancel', 'closeM') + btn('Add to stock', 'addItemGo', '', 'p'));
  },
  addItemGo: async () => {
    const n = val('ni'), gr = +val('ng'), sw = +val('ns');
    if (!n) return $('#nie').textContent = 'Enter the item name.';
    if (!(gr > 0) || sw >= gr) return $('#nie').textContent = 'Gross weight must be more than the stone weight.';
    try {
      const res = await api('POST', '/api/items', {
        name: n,
        cat: val('nc'),
        metalPurity: val('nm'),
        branchName: val('nb'),
        gross: gr,
        stoneWt: sw,
        stone: +val('nsc') || 0,
        photo: S.uploadUrl || '',
        actor: S.role
      });
      S.uploadUrl = '';
      A.closeM();
      render();
      toast(res.code + ' added to stock');
    } catch (err) { $('#nie').textContent = err.message; }
  },
  audit: () => {
    const b = S.branch < 0 ? 0 : S.branch, its = S.items.filter(i => !i.quick && i.branch === b && i.status === 'In stock');
    modal('Stock check · ' + BR[b], `<p class="sub" style="margin:0">Scan each tag. Scanned items are ticked. Untick anything you cannot find.</p><div class="list">${its.map(i => `<div><input type="checkbox" checked id="au${i.code}" value="${i.code}" style="width:18px;height:18px"><label class="g" for="au${i.code}"><b>${x(i.name)}</b> <span class="mute sm">${i.code}</span></label><span class="sm">${g(i.gross)}</span></div>`).join('')}</div>`, btn('Cancel', 'closeM') + btn('Finish check', 'auditGo', '', 'p'));
  },
  auditGo: async () => {
    const missingCodes = [...document.querySelectorAll('#modal input[type=checkbox]:not(:checked)')].map(e => e.value);
    try {
      await api('POST', '/api/items/audit', { missingCodes, actor: S.role });
      A.closeM();
      render();
      toast(missingCodes.length ? missingCodes.length + ' item(s) marked missing' : 'Stock check complete. Everything was found.', missingCodes.length);
    } catch (err) { toast(err.message, 1); }
  },

  /* rates */
  syncLiveRates: async () => {
    try {
      toast('Fetching live global bullion & USD/INR rates...');
      const res = await api('POST', '/api/rates/sync-live');
      render();
      toast(`Live rates synced: 24K ${inr(res.rates.g24)}/g, 22K ${inr(res.rates.g22)}/g`);
    } catch (err) { toast('Live sync failed: ' + err.message, 1); }
  },
  lock: async () => {
    try {
      const res = await api('POST', '/api/rates/lock', { actor: S.role });
      render();
      toast(res.locked ? 'Rates locked for today' : 'Rates unlocked');
    } catch (err) { toast(err.message, 1); }
  },
  rateEdit: () => {
    if (S.locked) return toast('Rates are locked for today. Unlock them first.', 1);
    modal("Update today's rates", `<div class="fg">${[['g24', 'Gold 24K'], ['g22', 'Gold 22K'], ['g18', 'Gold 18K'], ['ag', 'Silver'], ['pt', 'Platinum']].map(r => fld('r_' + r[0], r[1] + ' (₹ / g)', 'number', S.rates[r[0]], 'min="1"')).join('')}</div><p class="sm mute" style="margin:0">${S.role === 'owner' ? 'As owner, your change applies straight away.' : 'Your change is sent to the owner for approval before bills use it.'}</p><div id="re" class="err"></div>`, btn('Cancel', 'closeM') + btn(S.role === 'owner' ? 'Apply rates' : 'Send for approval', 'rateSave', '', 'p'));
  },
  rateSave: async () => {
    const n = { role: S.role };
    for (const k of Object.keys(S.rates)) {
      n[k] = +val('r_' + k);
      if (!(n[k] > 0)) return $('#re').textContent = 'Every rate must be more than zero.';
    }
    if (n.g24 < n.g22 || n.g22 < n.g18) return $('#re').textContent = '24K should be higher than 22K, and 22K higher than 18K.';
    try {
      const res = await api('POST', '/api/rates', n);
      A.closeM();
      render();
      toast(res.applied ? 'New rates applied to all bills' : 'Sent to the owner for approval');
    } catch (err) { $('#re').textContent = err.message; }
  },
  rateOk: async () => {
    try { await api('POST', '/api/rates/approve'); render(); toast('Rates approved and applied'); }
    catch (err) { toast(err.message, 1); }
  },
  rateNo: async () => {
    try { await api('POST', '/api/rates/reject'); render(); toast('Rate change rejected'); }
    catch (err) { toast(err.message, 1); }
  },
  rule: async (v, el) => {
    const i = +el.dataset.i, j = +el.dataset.j;
    const cat = S.rules[i][0];
    const payload = { category: cat };
    if (j === 1) payload.making = Math.max(0, +v || 0);
    if (j === 2) payload.wastage = Math.max(0, +v || 0);
    try {
      await api('PATCH', '/api/rules', payload);
      toast('Rule saved for ' + cat);
    } catch (err) { toast(err.message, 1); }
  },

  /* customers */
  custOpen: id => { S.custId = id; S.tab.cust = 'overview'; $('#gsp').innerHTML = ''; $('#gs').value = ''; if (S.route !== 'customers') location.hash = 'customers'; else render(); },
  custBack: () => { S.custId = null; render(); },
  addCust: () => modal('Add customer', `<div class="fg">${fld('cn', 'Full name')}${fld('cp', 'Mobile number', 'tel', '', 'placeholder="10 digits"')}${fld('cb', 'Birthday', 'date')}${fld('ca', 'Anniversary', 'date')}</div>${fld('cl', 'What do they like? (optional)')}<div id="ce" class="err"></div>`, btn('Cancel', 'closeM') + btn('Save customer', 'addCustGo', '', 'p')),
  addCustGo: async () => {
    const n = val('cn'), p = val('cp').replace(/\D/g, '');
    if (!n) return $('#ce').textContent = 'Enter the customer name.';
    if (p.length !== 10) return $('#ce').textContent = 'Mobile number must have 10 digits.';
    try {
      const res = await api('POST', '/api/customers', { name: n, phone: p, bday: val('cb'), anniv: val('ca'), pref: val('cl') });
      A.closeM();
      if (S.route === 'billing' && S.bill) S.bill.cust = res.id;
      render();
      toast(n + ' added');
    } catch (err) { $('#ce').textContent = err.message; }
  },
  addTask: async id => {
    const t = val('tk');
    if (!t) return toast('Type the follow-up first', 1);
    try {
      await api('POST', `/api/customers/${encodeURIComponent(id)}/tasks`, { title: t });
      render();
      toast('Follow-up added for tomorrow');
    } catch (err) { toast(err.message, 1); }
  },
  taskT: async (v, el) => {
    const taskId = el.dataset.tid;
    try {
      await api('PATCH', `/api/customers/${encodeURIComponent(S.custId)}/tasks/${taskId}`, { done: el.checked });
      render();
    } catch (err) { toast(err.message, 1); }
  },
  addNote: async id => {
    const t = val('nt');
    if (!t) return toast('Type the note first', 1);
    try {
      await api('POST', `/api/customers/${encodeURIComponent(id)}/notes`, { note: t });
      render();
      toast('Note saved');
    } catch (err) { toast(err.message, 1); }
  },

  /* schemes + collections */
  collect: id => {
    const u = dues().find(q => q.id === id);
    if (!u) return;
    S.f.cm = 'Cash';
    modal('Collect payment', `<div class="row"><div class="av">${x(cust(u.cust).name.split(' ').map(w => w[0]).join(''))}</div><div><b>${x(cust(u.cust).name)}</b><div class="mute sm">${x(u.what)}</div></div></div><div class="tot g" style="border:0;margin:0;padding:0"><span>Amount</span><span>${inr(u.amt)}</span></div>${sel('cm', 'Received by', ['Cash', 'UPI'])}`, btn('Cancel', 'closeM') + btn('Collect and give receipt', 'collectGo', id, 'p', 'check'));
  },
  collectGo: id => { const m = val('cm'); A.closeM(); collect(id, m); },
  agent: async (v, el) => {
    const u = dues().find(q => q.id === el.dataset.id);
    if (!u || !u.id.startsWith('E')) return toast('Agent updated for session');
    try {
      await api('PATCH', `/api/enrolments/${u.ref.id}/agent`, { agent: v });
      render();
      toast('Assigned to ' + v);
    } catch (err) { toast(err.message, 1); }
  },
  redeem: id => ask('Redeem this scheme?', "The saved amount and benefit become credit for the customer's next purchase.", 'Redeem', async () => {
    try {
      const e = S.enrolls.find(q => q.id == id), c = cust(e.cust);
      const res = await api('POST', `/api/enrolments/${id}/redeem`);
      render();
      toast(inr(res.amt) + ' added to ' + c.name + "'s advance");
    } catch (err) { toast(err.message, 1); }
  }),
  enrol: () => modal('Enrol customer in a scheme', `${sel('ec', 'Customer', S.customers.map(c => c.name))}${sel('es', 'Scheme', S.schemes.map(s => s.name))}${sel('ea', 'Collection agent', AGENTS)}<p class="sm mute" style="margin:0">The first instalment becomes due today.</p>`, btn('Cancel', 'closeM') + btn('Enrol', 'enrolGo', '', 'p')),
  enrolGo: async () => {
    const c = S.customers.find(c => c.name === val('ec')), s = S.schemes.find(s => s.name === val('es'));
    try {
      await api('POST', '/api/enrolments', { custId: c.id, schemeId: s.id, agent: val('ea') });
      A.closeM();
      S.tab.schemes = 'members';
      render();
      toast(c.name + ' enrolled in ' + s.name);
    } catch (err) { toast(err.message, 1); }
  },
  wiz: () => { S.wiz = { step: 1, type: 'Gold saving', name: '', monthly: 5000, tenure: 11, bonus: 'Last instalment paid by the store' }; wizDraw(); },
  wizType: t => { S.wiz.type = t; S.wiz.name = val('wn'); wizDraw(); },
  wizNext: async () => {
    const w = S.wiz;
    if (w.step === 1) { w.name = val('wn'); if (!w.name) return $('#we').textContent = 'Give the scheme a name customers will recognise.'; }
    if (w.step === 2) { w.monthly = +val('wm'); w.tenure = +val('wt'); if (!(w.monthly >= 500)) return $('#we').textContent = 'Monthly amount should be at least ₹500.'; if (!(w.tenure >= 3 && w.tenure <= 36)) return $('#we').textContent = 'Choose between 3 and 36 months.'; }
    if (w.step === 3) {
      w.bonus = val('wb') || 'No extra benefit';
      try {
        await api('POST', '/api/schemes', w);
        A.closeM();
        S.tab.schemes = 'plans';
        render();
        return toast(w.name + ' is ready. You can enrol customers now.');
      } catch (err) { return $('#we').textContent = err.message; }
    }
    w.step++;
    wizDraw();
  },
  wizBack: () => { S.wiz.step--; wizDraw(); },

  /* accounts */
  addExp: () => modal('Add expense', `<div class="fg">${fld('xw', 'What was it for?')}${fld('xa', 'Amount (₹)', 'number', '', 'min="1"')}${sel('xm', 'Paid by', ['Cash', 'Bank', 'UPI'])}</div><div id="xe" class="err"></div>`, btn('Cancel', 'closeM') + btn('Save expense', 'addExpGo', '', 'p')),
  addExpGo: async () => {
    const w = val('xw'), a = +val('xa');
    if (!w || !(a > 0)) return $('#xe').textContent = 'Enter what it was for and an amount above zero.';
    try {
      await api('POST', '/api/accounts/expense', { what: w, amount: a, mode: val('xm') });
      A.closeM();
      S.tab.accounts = 'cash';
      render();
      toast('Expense of ' + inr(a) + ' saved');
    } catch (err) { $('#xe').textContent = err.message; }
  },
  closeDay: async () => {
    const c = val('cc');
    if (c === '') return $('#cce').textContent = 'Enter the cash you counted.';
    try {
      await api('POST', '/api/accounts/close-day', { counted: +c });
      render();
      toast('Day closed. Cash matches the books.');
    } catch (err) { $('#cce').textContent = err.message; }
  },

  /* karigar fine gold ledger */
  karigarNew: () => modal('Issue metal job to karigar', `<div class="fg">${fld('kk', 'Karigar name', 'text', 'Mohan Works')}${fld('kw', 'Work description')}${sel('kp', 'Purity', ['22K', '24K', '18K'])}${fld('kg', 'Metal issued (g)', 'number', '', 'min="0" step="0.01"')}${fld('kl', 'Expected labour (₹)', 'number', '0', 'min="0"')}${fld('kd', 'Due date', 'text', '25 Dec')}</div><div id="ke" class="err"></div>`, btn('Cancel', 'closeM') + btn('Issue job', 'karigarSave', '', 'p')),
  karigarSave: async () => {
    try {
      const res = await api('POST', '/api/karigar', { karigar: val('kk'), work: val('kw'), purity: val('kp'), issuedG: +val('kg'), labour: +val('kl'), dueDate: val('kd') });
      A.closeM();
      render();
      toast(res.jobNo + ' issued');
    } catch (err) { $('#ke').textContent = err.message; }
  },
  karigarRow: jobNo => {
    const j = S.karigarLedger.find(q => q.jobNo === jobNo);
    if (!j) return;
    const flow = ['Metal issued', 'In making', 'Quality check', 'Received'];
    const nx = flow[flow.indexOf(j.status) + 1];
    drawer(x(j.jobNo + ' · ' + j.karigar), `<dl class="kv"><dt>Work</dt><dd>${x(j.work)}</dd><dt>Purity</dt><dd>${j.purity}</dd><dt>Issued weight</dt><dd>${g(j.issuedG)}</dd><dt>Fine 24K equivalent</dt><dd><b>${g(j.fineIssuedG)}</b></dd><dt>Received weight</dt><dd>${j.receivedG ? g(j.receivedG) : '—'}</dd><dt>Making loss</dt><dd>${j.lossG ? g(j.lossG) : '—'}</dd><dt>Labour</dt><dd>${inr(j.labour)}</dd><dt>Due date</dt><dd>${x(j.dueDate)}</dd><dt>Status</dt><dd>${bdg(j.status)}</dd></dl>${nx === 'Received' ? `<div class="fg" style="margin-top:14px">${fld('krec', 'Received weight (g)', 'number', j.issuedG, 'min="0" step="0.01"')}${fld('klab', 'Final labour (₹)', 'number', j.labour, 'min="0"')}</div>` : ''}`, nx ? btn('Move to ' + nx, 'karigarNext', jobNo, 'p', 'arrow-right') : '');
  },
  karigarNext: async jobNo => {
    try {
      const payload = {};
      if ($('#krec')) payload.receivedG = +val('krec');
      if ($('#klab')) payload.labour = +val('klab');
      const res = await api('POST', `/api/karigar/${encodeURIComponent(jobNo)}/advance`, payload);
      render();
      A.karigarRow(jobNo);
      toast(jobNo + ' moved to ' + res.nextStatus);
    } catch (err) { toast(err.message, 1); }
  },

  /* staff, attendance & commissions */
  staffNew: () => modal('Add staff member', `<div class="fg">${fld('stfn', 'Full name')}${sel('stfr', 'Role', ['Sales executive', 'Showroom manager', 'Cashier', 'Collection agent', 'Inventory manager'])}${sel('stfb', 'Branch', BR)}${fld('stfp', 'Mobile', 'tel', '', 'placeholder="10 digits"')}${fld('stft', 'Monthly target (₹)', 'number', '2500000', 'min="0" step="50000"')}${fld('stfs', 'Base salary (₹)', 'number', '25000', 'min="0" step="1000"')}${fld('stfc', 'Commission rate (%)', 'number', '1.0', 'min="0" max="20" step="0.1"')}</div><div id="stfe" class="err"></div>`, btn('Cancel', 'closeM') + btn('Save staff', 'staffSave', '', 'p')),
  staffSave: async () => {
    try {
      await api('POST', '/api/staff', { name: val('stfn'), role: val('stfr'), branchName: val('stfb'), phone: val('stfp'), target: +val('stft'), baseSalary: +val('stfs'), commRate: +val('stfc') });
      A.closeM();
      render();
      toast('Staff member added');
    } catch (err) { $('#stfe').textContent = err.message; }
  },
  staffD: id => {
    const s = S.staff.find(q => q.id === id);
    if (!s) return;
    const pct = s.target ? Math.round((s.salesTotal / s.target) * 100) : 0;
    const myInv = S.invoices.filter(v => v.salesperson === s.name && v.status !== 'Returned').slice(0, 5);
    drawer(x(s.name), `<div class="row"><div class="av l">${x(s.name.split(' ').map(w => w[0]).join(''))}</div><div><b>${x(s.role)}</b><div class="mute sm">${s.id} · ${BR[s.branch]} · ${x(s.phone || '—')}</div><div style="margin-top:4px">${bdg(s.status)}</div></div></div>
    <dl class="kv"><dt>Sales closed</dt><dd><b>${inr(s.salesTotal)}</b> (${s.billsCount} bills)</dd><dt>Monthly target</dt><dd>${inr(s.target)} (${pct}%)</dd><dt>Base salary</dt><dd>${inr(s.baseSalary)}</dd><dt>Commission rate</dt><dd>${s.commRate}%</dd><dt>Accrued commission</dt><dd><b>${inr(s.accruedComm)}</b></dd><dt>Paid commission</dt><dd>${inr(s.paidComm)}</dd><dt>Attendance (7d)</dt><dd>${s.daysPresent} P · ${s.halfDays} H · ${s.leaves + s.absents} L/A</dd></dl>
    <h3>Mark today's attendance</h3>
    <div class="chips">${['Present', 'Half day', 'On leave', 'Absent'].map(opt => `<button class="chip ${s.status === opt ? 'on' : ''}" data-act="markAtt" data-arg="${s.id}:${d(0)}:${opt}:drawer">${opt}</button>`).join('')}</div>
    <h3>Recent bills closed</h3>
    <div class="list">${myInv.length ? myInv.map(v => `<div><div class="g"><b style="color:var(--wine);cursor:pointer" data-act="invoice" data-arg="${v.no}">${v.no}</b><div class="mute sm">${fd(v.date)} · ${x(cust(v.cust)?.name || 'Walk-in')}</div></div><b>${inr(v.total)}</b></div>`).join('') : '<div class="mute sm">No bills closed yet.</div>'}</div>`,
    btn('Edit target & rate', 'staffEdit', s.id) + (s.accruedComm > 0 ? btn('Pay ' + inr(s.accruedComm), 'payStaffComm', s.id, 'p', 'check') : ''));
  },
  staffEdit: id => {
    const s = S.staff.find(q => q.id === id);
    if (!s) return;
    modal('Edit ' + x(s.name), `<div class="fg">${sel('ser', 'Role', ['Sales executive', 'Showroom manager', 'Cashier', 'Collection agent', 'Inventory manager'], s.role)}${sel('seb', 'Branch', BR, BR[s.branch])}${fld('setg', 'Monthly target (₹)', 'number', s.target, 'min="0" step="50000"')}${fld('sesal', 'Base salary (₹)', 'number', s.baseSalary, 'min="0" step="1000"')}${fld('secm', 'Commission rate (%)', 'number', s.commRate, 'min="0" max="20" step="0.1"')}</div><div id="see" class="err"></div>`, btn('Cancel', 'closeM') + btn('Save changes', 'staffUpdate', s.id, 'p'));
  },
  staffUpdate: async id => {
    try {
      await api('PATCH', `/api/staff/${encodeURIComponent(id)}`, { role: val('ser'), branchName: val('seb'), target: +val('setg'), baseSalary: +val('sesal'), commRate: +val('secm') });
      A.closeM();
      render();
      A.staffD(id);
      toast('Staff targets and commission updated');
    } catch (err) { $('#see').textContent = err.message; }
  },
  attDate: v => { S.f.attDate = v; render(); },
  markAtt: async arg => {
    const [sid, dateStr, status, fromDrawer] = arg.split(':');
    try {
      await api('POST', `/api/staff/${encodeURIComponent(sid)}/attendance`, { date: dateStr, status });
      render();
      if (fromDrawer) A.staffD(sid);
      toast('Attendance marked: ' + status);
    } catch (err) { toast(err.message, 1); }
  },
  payComm: async cid => {
    try {
      await api('POST', `/api/staff/commissions/${cid}/pay`, { mode: 'Bank' });
      render();
      toast('Commission paid & logged in cashbook');
    } catch (err) { toast(err.message, 1); }
  },
  payStaffComm: async sid => {
    try {
      const res = await api('POST', `/api/staff/${encodeURIComponent(sid)}/pay-commissions`, { mode: 'Bank' });
      if ($('#dov.open')) A.staffD(sid);
      render();
      toast(`Paid ${inr(res.paidAmount)} across ${res.count} bill(s)`);
    } catch (err) { toast(err.message, 1); }
  },

  /* gold loan 75% LTV + old gold -> bullion */
  loanNew: () => modal('New gold loan (75% LTV check)', `<div class="fg">${sel('lc', 'Customer', S.customers.map(c => c.name))}${fld('lw', 'Gold weight (g)', 'number', '', 'min="0.1" step="0.1" data-inp="loanPrev"')}${sel('lp', 'Purity', ['22K', '24K', '18K'])}${fld('la', 'Loan amount (₹)', 'number', '', 'min="100"')}${fld('li', 'Interest', 'text', '1.5% a month')}</div><div class="tot" style="margin:0"><span>Max eligible (75% LTV)</span><b id="lmax">—</b></div><div id="le2" class="err"></div>`, btn('Cancel', 'closeM') + btn('Disburse loan', 'loanSave', '', 'p')),
  loanPrev: () => {
    const w = +val('lw'), p = val('lp'), r = p === '24K' ? S.rates.g24 : p === '18K' ? S.rates.g18 : S.rates.g22;
    $('#lmax').textContent = w > 0 ? inr(Math.round(w * r * 0.75)) : '—';
  },
  loanSave: async () => {
    try {
      const res = await api('POST', '/api/loans', { customer: val('lc'), goldWeight: +val('lw'), purity: val('lp'), amount: +val('la'), interest: val('li') });
      A.closeM();
      render();
      toast('Loan ' + res.loanNo + ' disbursed');
    } catch (err) { $('#le2').textContent = err.message; }
  },
  ogToBullion: async entryId => {
    try {
      const res = await api('POST', `/api/oldgold/${entryId}/to-bullion`);
      A.closeD();
      render();
      toast(`Melted into pure 999 bar ${res.barNo} (${res.pureG} g) in Bullion`);
    } catch (err) { toast(err.message, 1); }
  },

  /* summary modules */
  modNew: k => {
    const m = MODS[k];
    modal('New entry · ' + m.title, `<div class="fg">${m.cols.slice(0, -1).map((c, i) => fld('mf' + i, c)).join('')}${sel('mfs', 'Status', m.flow)}</div><div id="me" class="err"></div>`, btn('Cancel', 'closeM') + btn('Save', 'modSave', k, 'p'));
  },
  modSave: async k => {
    const m = MODS[k], r = m.cols.slice(0, -1).map((c, i) => val('mf' + i));
    if (!r[0]) return $('#me').textContent = 'Enter the ' + m.cols[0].toLowerCase() + '.';
    try {
      await api('POST', `/api/modules/${k}`, { cells: [...r.map(v => v || '—'), val('mfs')] });
      A.closeM();
      render();
      toast('Entry saved');
    } catch (err) { $('#me').textContent = err.message; }
  },
  modRow: a => {
    const [k, i] = a.split(':'), m = MODS[k], r = m.rows[+i], si = m.cols.length - 1, nx = m.flow[m.flow.indexOf(r[si]) + 1];
    const extra = k === 'oldgold' && r[si] !== 'Melted' ? btn('Refine to bullion vault', 'ogToBullion', m.rowIds[+i], '', 'layers') : '';
    drawer(x(r[0]), `<dl class="kv">${m.cols.map((c, j) => `<dt>${c}</dt><dd>${j === si ? bdg(r[j]) : x(r[j])}</dd>`).join('')}</dl><h3>Steps</h3><div class="chips">${m.flow.map(s => `<span class="chip ${s === r[si] ? 'on' : ''}" style="cursor:default">${s}</span>`).join('')}</div>`, extra + (nx ? btn('Move to ' + nx, 'modNext', a, 'p', 'arrow-right') : ''));
  },
  modNext: async a => {
    const [k, i] = a.split(':'), m = MODS[k], entryId = m.rowIds[+i];
    try {
      const res = await api('POST', `/api/modules/${k}/${entryId}/advance`);
      render();
      A.modRow(a);
      toast(MODS[k].rows[+i][0] + ' moved to ' + res.nextStatus);
    } catch (err) { toast(err.message, 1); }
  }
};

function wizDraw() {
  const w = S.wiz, steps = ['Type and name', 'Amount and months', 'Benefit and review'];
  const body = [
    `<div class="chips">${['Gold saving', 'Money saving'].map(t => `<button class="chip ${w.type === t ? 'on' : ''}" data-act="wizType" data-arg="${t}">${t}</button>`).join('')}</div><p class="sm mute" style="margin:0">${w.type === 'Gold saving' ? 'Customer pays monthly and locks 22K gold weight every instalment.' : 'Customer deposits monthly and gets the amount with a bonus.'}</p>${fld('wn', 'Scheme name', 'text', w.name, 'placeholder="For example, Akshaya 11+1"')}`,
    `<div class="fg">${fld('wm', 'Monthly amount (₹)', 'number', w.monthly, 'min="500" step="500"')}${fld('wt', 'Number of months', 'number', w.tenure, 'min="3" max="36"')}</div>`,
    `${fld('wb', 'Benefit at maturity', 'text', w.bonus)}<div class="card" style="background:var(--ivory)"><dl class="kv"><dt>Scheme</dt><dd>${x(w.name)}</dd><dt>Type</dt><dd>${w.type}</dd><dt>Customer pays</dt><dd>${inr(w.monthly)} × ${w.tenure} months</dd><dt>Total saved</dt><dd><b>${inr(w.monthly * w.tenure)}</b></dd></dl></div>`
  ][w.step - 1];
  modal('Create scheme', `<div class="row sm">${steps.map((s, i) => `<span class="bdg ${i + 1 === w.step ? 'gd' : i + 1 < w.step ? 'ok' : ''}">${i + 1}. ${s}</span>`).join('')}</div>${body}<div id="we" class="err"></div>`, (w.step > 1 ? btn('Back', 'wizBack') : btn('Cancel', 'closeM')) + btn(w.step === 3 ? 'Create scheme' : 'Next', 'wizNext', '', 'p'));
}

/* ---- catalogue billing + settings ---- */
function billPick() {
  const inv = S.cfg.inv, c = inv ? S.f.bcat || '' : '', its = c ? S.items.filter(i => i.status === 'In stock' && i.cat === c && brOK(i.branch) && !S.bill.lines.includes(i.code)) : [];
  return (inv ? `<div class="row"><div class="rel" style="flex:1;min-width:200px"><input class="in" id="bi" placeholder="${S.cfg.scan ? 'Scan barcode or type item name / code' : 'Search by item name or code'}" data-inp="itemSug" autocomplete="off" aria-label="Find item"><div id="bis"></div></div>${S.cfg.scan ? btn('Scan next item', 'scan', '', '', 'scan-line') : ''}</div>` : '') +
    `<div class="cats" style="margin-top:${inv ? 14 : 0}px">${S.rules.map(r => `<button class="cat ${c === r[0] ? 'on' : ''}" data-act="bcat" data-arg="${r[0]}"><span>${art(r[0], 40)}</span>${r[0]}</button>`).join('')}</div>
    ${!inv ? `<p class="mute sm" style="margin:12px 0 0">Tap a category and enter the weight. The price is worked out from today's rate.</p>` : c ? `<div class="row" style="justify-content:space-between;margin:12px 0 8px"><b>${c} <span class="mute sm" style="font-weight:400">${its.length} in stock</span></b>${btn('Not in stock list? Enter weight', 'quick', c, 's', 'plus')}</div>${its.length ? `<div class="bgrid">${its.map(i => `<button class="bi" data-act="addLine" data-arg="${i.code}"><b>${x(i.name)}</b><span class="mute sm">${i.code} · ${i.metal} ${i.purity} · ${g(price(i).net)}</span><span class="pr" style="font-size:16px">${inr(price(i).sub)}</span></button>`).join('')}</div>` : `<p class="mute sm" style="margin:0">No ${c.toLowerCase()} pieces in stock here. Enter the weight to bill one.</p>`}` : `<p class="mute sm" style="margin:12px 0 0">Tap a category to see its pieces.</p>`}`;
}
const invSw = () => S.role === 'owner' ? `<div class="row card" style="padding:8px 14px;gap:14px;flex-wrap:nowrap"><div><b class="sm">Inventory</b><div class="mute sm">${S.cfg.inv ? 'On · bill from stock list' : 'Off · bill by weight only'}</div></div><button class="tgl ${S.cfg.inv ? 'on' : ''}" role="switch" aria-checked="${S.cfg.inv}" aria-label="Inventory" data-act="cfgT" data-arg="inv"></button></div>` : '';
function qMake() {
  const c = val('qc'), [m, pu] = val('qm').split(' '), gr = +val('qg'), sw = +val('qs') || 0, r = S.rules.find(r => r[0] === c);
  if (!(gr > 0) || sw >= gr) return null;
  return { code: '', name: c + ' (quick item)', cat: c, metal: m, purity: pu, gross: gr, stoneWt: sw, stone: +val('qsc') || 0, making: r[1], wastage: r[2], branch: S.branch < 0 ? 0 : S.branch, status: 'Quick', age: 0, huid: 'not recorded', quick: true, hist: [{ on: d(0), t: 'Billed by weight as a quick item' }] };
}
const tgl = (k, label, desc) => `<div><div class="g"><b>${label}</b><div class="mute sm">${desc}</div></div><button class="tgl ${S.cfg[k] ? 'on' : ''}" role="switch" aria-checked="${!!S.cfg[k]}" aria-label="${label}" data-act="cfgT" data-arg="${k}"></button></div>`;
V.setup = () => head('Settings', 'Switch optional features on or off and configure GST / BIS invoice details.') +
  `<div class="grid g2"><div class="card"><h2>Optional features &amp; security</h2><div class="list">${tgl('pos', 'Billing & POS', 'Counter billing, invoices, returns and the cashier role. Turn off if the shop does not bill from this app.')}${tgl('inv', 'Inventory', 'On: every piece is kept in a stock list and billed from it. Off: no stock list is needed and bills are made by category and weight.')}${tgl('loans', 'Gold loans', 'Loans against pledged gold with 75% LTV check and interest tracking.')}${tgl('pinLock', 'Owner PIN lock', 'Requires 4-digit Owner PIN (default 1234) when switching back to Owner role.')}</div></div>
  <div class="card"><h2>Scanner &amp; database</h2>${S.cfg.pos && S.cfg.inv ? `<div class="list">${tgl('scan', 'Barcode scanner', 'Adds a scan box to billing for shops with tagged stock. Leave off to bill from the catalogue only.')}</div>` : '<p class="mute" style="margin:0 0 12px">Scanning needs both Billing &amp; POS and Inventory turned on.</p>'}<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)"><h3>C&amp;D Global · Live SQLite Database</h3><p class="sub sm" style="margin:4px 0 12px">Reset all data back to the initial showroom sample records.</p>${btn('Reset database to sample data', 'resetDb', '', 'd', 'rotate-ccw')}</div></div></div>
  <div class="card"><h2>Showroom &amp; GST invoice profile</h2><div class="fg">${fld('spn', 'Legal / Shop name', 'text', S.shopProfile.name)}${fld('spg', 'GSTIN', 'text', S.shopProfile.gstin)}${fld('spb', 'BIS Hallmark Reg', 'text', S.shopProfile.bis)}${fld('spp', 'Phone', 'text', S.shopProfile.phone)}${fld('spa', 'Address', 'text', S.shopProfile.address)}${fld('spin', 'New Owner PIN (4 digits, optional)', 'password', '', 'maxlength="4" placeholder="Leave blank to keep current"')}</div><div style="margin-top:14px">${btn('Save shop profile', 'saveShop', '', 'p', 'check')}</div></div>`;

Object.assign(A, {
  bcat: k => { if (!S.cfg.inv) return A.quick(k); S.f.bcat = S.f.bcat === k ? '' : k; render(); },
  quick: c => modal('Quick item · ' + c, `<p class="sub" style="margin:0">Bill a piece by weight when it is not in your stock list.</p><input type="hidden" id="qc" value="${c}"><div class="fg"><div class="fld"><label for="qm">Metal and purity</label><select class="in" id="qm" data-chg="qPrev">${(c === 'Silverware' ? ['Silver 925'] : ['Gold 22K', 'Gold 24K', 'Gold 18K', 'Diamond 18K', 'Platinum 950', 'Silver 925']).map(o => `<option>${o}</option>`).join('')}</select></div>${fld('qg', 'Gross weight (g)', 'number', '', 'min="0" step="0.01" data-inp="qPrev"')}${fld('qs', 'Stone weight (g)', 'number', '0', 'min="0" step="0.01" data-inp="qPrev"')}${fld('qsc', 'Stone charges (₹)', 'number', '0', 'min="0" data-inp="qPrev"')}</div><div class="tot g" style="margin:0"><span>Price before GST</span><span id="qp">—</span></div><p class="sm mute" style="margin:0">Uses today's rate and the ${c} rule for making and wastage.</p><div id="qe" class="err"></div>`, btn('Cancel', 'closeM') + btn('Add to bill', 'quickGo', '', 'p')),
  qPrev: () => { const i = qMake(); $('#qp').textContent = i ? inr(price(i).sub) : '—'; },
  quickGo: async () => {
    const i = qMake();
    if (!i) return $('#qe').textContent = 'Enter a gross weight greater than the stone weight.';
    try {
      const res = await api('POST', '/api/items/quick', {
        cat: val('qc'),
        metalPurity: val('qm'),
        gross: +val('qg'),
        stoneWt: +val('qs') || 0,
        stone: +val('qsc') || 0,
        branch: S.branch < 0 ? 0 : S.branch
      });
      S.bill.lines.push(res.code);
      S.bill.pays = [];
      A.closeM();
      render();
      toast('Quick item added · ' + inr(price(item(res.code)).sub));
    } catch (err) { $('#qe').textContent = err.message; }
  },
  cfgT: async k => {
    const names = { pos: 'Billing & POS', loans: 'Gold loans', inv: 'Inventory', scan: 'Barcode scanner', pinLock: 'Owner PIN lock' }, busy = S.held.length || (S.bill && S.bill.lines.length);
    const toggleNow = async () => {
      try {
        await api('PATCH', '/api/settings/cfg', { key: k });
        if (k === 'inv' && !S.cfg.inv) { S.f.bcat = ''; if (!can(S.route)) location.hash = 'dashboard'; }
        if (!can(S.route)) location.hash = 'dashboard';
        render();
        toast(names[k] + (S.cfg[k] ? ' turned on' : ' turned off'));
      } catch (err) { toast(err.message, 1); }
    };
    if (k === 'pos' && S.cfg.pos) {
      if (busy) return toast('Finish or clear the open and held bills before turning billing off.', 1);
      return ask('Turn off Billing & POS?', 'Billing leaves the menu and the cashier role is hidden. Past invoices stay in Reports and customer profiles. You can turn it back on any time.', 'Turn off', toggleNow);
    }
    if (k === 'inv' && S.cfg.inv) {
      if (busy) return toast('Finish or clear the open and held bills before turning inventory off.', 1);
      return ask('Turn off Inventory?', 'The stock list, tags and the inventory manager role are hidden. Bills are made by tapping a category and entering the weight. Your existing stock records are kept and come back when you turn it on again.', 'Turn off', toggleNow);
    }
    toggleNow();
  },
  saveShop: async () => {
    try {
      await api('PATCH', '/api/settings/shop', {
        name: val('spn'),
        gstin: val('spg'),
        bis: val('spb'),
        phone: val('spp'),
        address: val('spa'),
        ownerPin: val('spin')
      });
      render();
      toast('Showroom & GST profile saved');
    } catch (err) { toast(err.message, 1); }
  },
  resetDb: () => ask('Reset database to sample data?', 'All changes made in this database will be replaced with the original sample data.', 'Reset database', async () => {
    try {
      await api('POST', '/api/settings/reset');
      S.bill = newBill();
      S.custId = null;
      P.user = null; P.cart = []; P.wish = [];
      render();
      toast('Database reset to sample data');
    } catch (err) { toast(err.message, 1); }
  })
});

/* ============ customer website (separate login) ============ */
const P = {
  user: null,
  page: 'home',
  cat: '',
  q: '',
  cart: JSON.parse(localStorage.getItem('jos-guest-cart') || '[]'),
  wish: JSON.parse(localStorage.getItem('jos-guest-wish') || '[]'),
  prod: null,
  tab: 'overview',
  del: 'Store pickup',
  wal: false,
  next: null,
  otp: false,
  lm: '',
  pm: 'UPI',
  payFn: null,
  pf: ''
};
const syncGuestPortal = () => {
  if (P.user) {
    api('PUT', '/api/portal/state', { cart: P.cart, wish: P.wish }).catch(() => {});
  } else {
    localStorage.setItem('jos-guest-cart', JSON.stringify(P.cart));
    localStorage.setItem('jos-guest-wish', JSON.stringify(P.wish));
  }
};
const me = () => {
  const c = cust(P.user);
  if (c && !c.wtx) c.wtx = c.adv ? [{ on: d(-20), t: 'Advance paid at the store', amt: c.adv }] : [];
  return c;
};
const gp = i => Math.round(price(i).sub * 1.03), bankMode = m => m === 'Net banking' ? 'Bank' : m, digits = s => s.replace(/\D/g, '');
const ART = {
  Ring: '<circle cx="32" cy="41" r="15"/><path d="M24 19l8-9 8 9-8 8z"/>',
  Bangle: '<circle cx="32" cy="32" r="23"/><circle cx="32" cy="32" r="16"/><path d="M32 9v7M32 48v7M9 32h7M48 32h7"/>',
  Necklace: '<path d="M9 10c0 30 46 30 46 0"/><path d="M15 12c0 22 34 22 34 0"/><path d="M32 33l6 8-6 11-6-11z"/>',
  Earrings: '<circle cx="19" cy="12" r="3"/><path d="M19 16c-9 13-9 28 0 32 9-4 9-19 0-32z"/><circle cx="45" cy="12" r="3"/><path d="M45 16c-9 13-9 28 0 32 9-4 9-19 0-32z"/>',
  Chain: '<ellipse cx="16" cy="20" rx="10" ry="6" transform="rotate(-35 16 20)"/><ellipse cx="32" cy="32" rx="10" ry="6" transform="rotate(-35 32 32)"/><ellipse cx="48" cy="44" rx="10" ry="6" transform="rotate(-35 48 44)"/>',
  Silverware: '<ellipse cx="32" cy="24" rx="23" ry="7"/><path d="M9 24c0 20 46 20 46 0"/><path d="M22 48h20M32 40v8"/>'
};
const art = (c, s = 84) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:${s}px;height:${s}px">${ART[c] || ART.Ring}</svg>`;
const shopItems = () => {
  const q = P.q.toLowerCase(), f = P.pf;
  return S.items.filter(i => { const v = gp(i); return i.status === 'In stock' && (!P.cat || i.cat === P.cat) && (!f || (f === 'a' ? v < 1e5 : f === 'b' ? v >= 1e5 && v <= 3e5 : v > 3e5)) && (!q || (i.name + ' ' + i.cat + ' ' + i.metal).toLowerCase().includes(q)); });
};
const pcard = i => {
  const inC = P.cart.includes(i.code);
  return `<div class="pc"><button class="ph2 sw ${i.metal}" data-act="pProd" data-arg="${i.code}" aria-label="View ${x(i.name)}">${i.photo ? `<img src="${x(i.photo)}" alt="${x(i.name)}">` : art(i.cat)}<span class="tag">${i.metal} ${i.purity}</span></button><button class="hb ${P.wish.includes(i.code) ? 'on' : ''}" data-act="pWish" data-arg="${i.code}" aria-label="Save ${x(i.name)} to wishlist">${ic('heart')}</button><div class="pcb"><b>${x(i.name)}</b><div class="mute sm">${g(price(i).net)} · Hallmarked</div><div class="pcf"><div class="pr">${inr(gp(i))}</div><button class="add ${inC ? 'on' : ''}" data-act="pToggle" data-arg="${i.code}" aria-label="${inC ? 'Remove from cart' : 'Add to cart'}: ${x(i.name)}">${inC ? 'Added ✓' : 'ADD'}</button></div></div></div>`;
};
const pgrid = () => { const l = shopItems(); return l.length ? l.map(pcard).join('') : `<div class="empty" style="grid-column:1/-1">${ic('search')}<b>No jewellery matches</b>Try another word or pick a different category.</div>`; };
const schemeCards = () => S.schemes.map(s => `<div class="card"><div class="row" style="justify-content:space-between"><h2>${x(s.name)}</h2><span class="bdg gd">${s.type}</span></div><div class="pr" style="margin:10px 0 2px">${inr(s.monthly)}<small> a month for ${s.tenure} months</small></div><p class="sub sm">${x(s.bonus)}</p><div style="margin-top:12px">${btn('Join this scheme', 'pJoin', s.id, 'p')}</div></div>`).join('');
function cartCalc() {
  P.cart = P.cart.filter(c => item(c) && item(c).status === 'In stock');
  const its = P.cart.map(item), c = P.user && me(), sub = sum(its, i => price(i).sub), gst = Math.round(sub * .03), adv = c && P.wal ? Math.min(c.adv, sub + gst) : 0;
  return { its, sub, gst, adv, total: sub + gst - adv };
}
const pmChips = () => ['UPI', 'Card', 'Net banking'].map(m => `<button class="chip ${P.pm === m ? 'on' : ''}" data-act="pPm" data-arg="${m}">${m}</button>`).join('');
function payModal(title, amt, fn) {
  P.payFn = fn; P.pm = 'UPI';
  modal(title, `<div class="tot g" style="border:0;margin:0;padding:0"><span>Amount</span><span>${inr(amt)}</span></div><div class="fld"><label>Pay with</label><div class="chips" id="pmc">${pmChips()}</div></div><p class="sm mute" style="margin:0">Simulated online payment. Order and ledger update immediately.</p>`, btn('Cancel', 'closeM') + btn('Pay ' + inr(amt), 'pPay', '', 'p', 'check'));
}

const PV = {};
PV.home = () => {
  const u = P.user && me(), due = u && dues().filter(q => q.cust === u.id)[0], n = shopItems().length, plain = !P.q;
  const catsList = [...new Set(S.items.filter(i => !i.quick).map(i => i.cat))];
  return (plain ? `<div><h1>${u ? 'Hello, ' + x(u.name.split(' ')[0]) : 'Find jewellery you will love'}</h1><p class="sub">Tap ADD, pay, done. Every price already includes GST.</p></div>
  <div class="bns"><div class="bn d"><small>Today's gold rate</small><b>22K · ${inr(S.rates.g22)} / g</b><span>24K ${inr(S.rates.g24)} · 18K ${inr(S.rates.g18)} · Silver ${inr(S.rates.ag)}</span></div>
  <button class="bn g" data-act="pGo" data-arg="schemes"><small>Gold saving schemes</small><b>Save from ${inr(Math.min(...S.schemes.map(s => s.monthly)))} a month</b><span>Lock 22K gold weight monthly ›</span></button>
  ${due ? `<button class="bn w" data-act="pPayDue" data-arg="${due.id}"><small>Payment due</small><b>Pay ${inr(due.amt)} now</b><span>${x(due.what)} ›</span></button>` : u ? `<button class="bn w" data-act="pGo" data-arg="account"><small>Your account</small><b>Wallet ${inr(u.adv)}</b><span>Bills, orders and savings ›</span></button>` : `<button class="bn w" data-act="pGo" data-arg="login"><small>Already our customer?</small><b>Login with your mobile</b><span>See your schemes, wallet and bills ›</span></button>`}</div>` : '') +
    `<div class="cats">${['', ...catsList].map(c => `<button class="cat ${P.cat === c ? 'on' : ''}" data-act="pCat" data-arg="${c}"><span>${c ? art(c, 40) : ic('layout-grid')}</span>${c || 'All'}</button>`).join('')}</div>
    <div class="row" style="justify-content:space-between"><h2 style="font-size:18px">${P.cat || 'All jewellery'} <span class="mute sm" style="font-weight:400" id="pcount">${n} ready to buy</span></h2><div class="chips">${[['', 'Any price'], ['a', 'Under ₹1 lakh'], ['b', '₹1 to 3 lakh'], ['c', 'Above ₹3 lakh']].map(f => `<button class="chip ${P.pf === f[0] ? 'on' : ''}" data-act="pPf" data-arg="${f[0]}">${f[1]}</button>`).join('')}</div></div>
    <div class="pgrid" id="pgrid">${pgrid()}</div>` + (plain ? sec('Save every month', 'Pay a small amount monthly and buy jewellery at the end') + `<div class="grid g3">${schemeCards()}</div>` : '');
};
PV.schemes = () => head('Saving schemes', 'Pay monthly from this website and lock 22K gold weight in your account.', '', '<a data-act="pGo" data-arg="home">Store</a> / Schemes') + `<div class="grid g3">${schemeCards()}</div>`;
PV.product = () => {
  const i = item(P.prod);
  if (!i) { P.page = 'home'; return PV.home(); }
  const p = price(i), ok = i.status === 'In stock';
  return `<div class="crumb"><a data-act="pGo" data-arg="home">Store</a> / ${i.cat}</div><div class="grid g2"><div class="hero sw ${i.metal}" style="width:auto;height:320px;border-radius:18px">${i.photo ? `<img src="${x(i.photo)}" alt="${x(i.name)}">` : art(i.cat, 170)}</div>
  <div class="card"><h1>${x(i.name)}</h1><p class="sub">${i.metal} ${i.purity} · ${i.cat} · Item ${i.code}</p><div class="pr" style="font-size:30px;margin:14px 0 4px">${inr(gp(i))}<small> incl. GST</small></div><p class="sm mute" style="margin:0 0 14px">Price uses today's rate of ${inr(p.r)} per gram.</p>
  <div class="row">${ok ? (P.cart.includes(i.code) ? btn('In cart · view', 'pGo', 'cart', 'big') : btn('Add to cart', 'pAdd', i.code, 'big', 'shopping-bag')) + btn('Buy now', 'pBuy', i.code, 'p big') : bdg('Sold')}<button class="ib" style="width:52px;height:52px;${P.wish.includes(i.code) ? 'color:var(--bad)' : ''}" data-act="pWish" data-arg="${i.code}" aria-label="Save to wishlist">${ic('heart')}</button></div>
  <h3 style="margin:20px 0 8px">How this price is made</h3><dl class="kv"><dt>Net weight</dt><dd>${g(p.net)} (gross ${g(i.gross)})</dd><dt>Metal value</dt><dd>${inr(p.metal)}</dd><dt>Wastage ${i.wastage}%</dt><dd>${inr(p.wast)}</dd><dt>Making charges</dt><dd>${inr(p.mk)}</dd><dt>Stone charges</dt><dd>${inr(p.stone)}</dd><dt>GST 3%</dt><dd>${inr(gp(i) - p.sub)}</dd><dt><b>You pay</b></dt><dd><b>${inr(gp(i))}</b></dd></dl>
  <p class="sm mute" style="margin:14px 0 0">Hallmark HUID ${i.huid} · Available at ${BR[i.branch]}</p></div></div>`;
};
PV.cart = () => {
  const k = cartCalc(), c = P.user && me();
  return head('Your cart', k.its.length + ' item(s)', '', '<a data-act="pGo" data-arg="home">Store</a> / Cart') + (k.its.length ? `<div class="pos"><div class="card"><div class="list">${k.its.map(i => `<div><div class="sw ${i.metal}">${i.photo ? `<img src="${x(i.photo)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:7px">` : ic('gem')}</div><div class="g"><b>${x(i.name)}</b><div class="mute sm">${i.metal} ${i.purity} · ${g(price(i).net)}</div></div><b>${inr(price(i).sub)}</b><button class="ib" data-act="pRm" data-arg="${i.code}" aria-label="Remove ${x(i.name)}">${ic('trash-2')}</button></div>`).join('')}</div></div>
  <div class="card"><h2>Bill details</h2><div class="tot"><span>Items</span><b>${inr(k.sub)}</b></div><div class="tot"><span>GST 3%</span><b>${inr(k.gst)}</b></div>
  <div class="fld" style="margin:8px 0"><label for="pdel">How do you want it?</label><select class="in" id="pdel" data-chg="pDel">${['Store pickup', 'Insured home delivery'].map(o => `<option${P.del === o ? ' selected' : ''}>${o}</option>`).join('')}</select></div>
  ${c && c.adv ? `<div class="chips"><button class="chip ${P.wal ? 'on' : ''}" data-act="pWal">${P.wal ? 'Using' : 'Use'} wallet ${inr(c.adv)}</button></div>` : ''}${k.adv ? `<div class="tot"><span>Wallet used</span><b>− ${inr(k.adv)}</b></div>` : ''}
  <div class="tot g"><span>To pay</span><span>${inr(k.total)}</span></div><button class="btn p big" style="width:100%;justify-content:center;margin-top:12px" data-act="pCheckout">${ic('lock')}${c ? 'Pay ' + inr(k.total) : 'Login to pay ' + inr(k.total)}</button></div></div>` : `<div class="card"><div class="empty">${ic('shopping-bag')}<b>Your cart is empty</b>Browse the store and add something you like.<div style="margin-top:12px">${btn('Go to store', 'pGo', 'home', 'p')}</div></div></div>`);
};
PV.login = () => `<div class="card" style="max-width:440px;margin:24px auto;width:100%;display:flex;flex-direction:column;gap:14px"><div><h1>Customer login</h1><p class="sub">Use the mobile number you gave at the store.</p></div>${fld('lm', 'Mobile number', 'tel', P.lm || '90000 00101', P.otp ? 'disabled' : '')}${P.otp ? fld('lo', 'Enter OTP', 'text', '', 'inputmode="numeric" maxlength="4" placeholder="4 digits"') + '<p class="sm mute" style="margin:0">Demo OTP is 1234. No SMS is sent.</p>' : ''}<div id="le" class="err"></div><div class="row">${btn(P.otp ? 'Verify and login' : 'Send OTP', P.otp ? 'pVerify' : 'pOtp', '', 'p')}${P.otp ? btn('Change number', 'pOtpX') : btn('New customer? Sign up', 'pSignup')}</div><p class="sm mute" style="margin:0">Sample customers in this demo: 90000 00101 to 90000 00110.</p></div>`;
PV.account = () => {
  if (!P.user || !me()) { P.user = null; P.next = 'account'; return PV.login(); }
  const c = me(), en = S.enrolls.filter(e => e.cust === c.id), du = dues().filter(u => u.cust === c.id), inv = S.invoices.filter(v => v.cust === c.id), saved = sum(en.filter(e => e.status !== 'Redeemed'), e => e.paid * scheme(e.scheme).monthly), ord = (MODS.store?.rows || []).filter(r => r[1] === c.name), t = P.tab;
  const dueList = du.length ? `<div class="list">${du.map(u => `<div style="flex-wrap:wrap"><div class="g"><b>${x(u.what)}</b><div class="sm">${bdg(dueState(u))} <span class="mute">due ${fd(u.due)}</span></div></div><b>${inr(u.amt)}</b>${btn('Pay now', 'pPayDue', u.id, 'p s')}</div>`).join('')}</div>` : `<div class="mute">Nothing to pay right now.</div>`;
  const body = {
    overview: `<div class="grid g4">${big('wallet', 'Wallet balance', inr(c.adv), 'Use it on any purchase', 'd')}${big('piggy-bank', 'Scheme savings', inr(saved), en.filter(e => e.status === 'Active').length + ' active scheme(s)', 'o')}${big('clock', 'To pay now', inr(sum(du, u => u.amt)), du.length ? du.length + ' payment(s) pending' : 'All clear', 'w')}${big('award', 'Loyalty points', Math.round(custLtv(c) / 100).toLocaleString('en-IN'), c.tier + ' member', '')}</div>
    <div class="grid g2"><div class="card"><h2>Payments due</h2>${dueList}</div><div class="card"><h2>Recent bills</h2>${tbl(['Invoice', 'Customer', 'Paid by', '>Amount', 'Status'], inv.slice(0, 3).map(invRow), 'No bills yet')}</div></div>`,
    schemes: (en.length ? `<div class="grid g2">${en.map(e => { const s = scheme(e.scheme); return `<div class="card"><div class="row" style="justify-content:space-between"><h2>${x(s.name)}</h2>${bdg(e.status)}</div><div class="pr" style="margin:10px 0 6px">${inr(e.paid * s.monthly)}<small> saved of ${inr(s.monthly * s.tenure)}</small></div><div class="bar" style="height:12px"><i style="width:${e.paid / s.tenure * 100}%"></i></div><p class="sm mute" style="margin:8px 0 12px">${e.paid} of ${s.tenure} instalments paid${s.type === 'Gold saving' ? ` · <b>${(e.gramsBooked || 0).toFixed(3)} g 22K booked</b>` : ''}${e.status === 'Active' ? ' · next due ' + fd(e.due) : e.status === 'Matured' ? ' · visit the store or shop here to redeem' : ''}</p>${e.status === 'Active' ? btn('Pay ' + inr(s.monthly) + ' instalment', 'pPayDue', 'E' + e.id, 'p') : ''}</div>`; }).join('')}</div>` : `<div class="card"><div class="empty">${ic('piggy-bank')}<b>You are not in a scheme yet</b>Pick one below to start saving.</div></div>`) + sec('Join another scheme') + `<div class="grid g3">${schemeCards()}</div>`,
    wallet: `<div class="grid g2"><div>${big('wallet', 'Wallet balance', inr(c.adv), 'Money kept with the store for your next purchase', 'd')}<div class="card" style="margin-top:14px"><h2>Add money</h2><div class="chips">${[5000, 10000, 25000].map(a => `<button class="chip" data-act="pTop" data-arg="${a}">+ ${inr(a)}</button>`).join('')}</div><div class="row" style="margin-top:12px"><input class="in" id="wamt" type="number" min="100" placeholder="Other amount" style="flex:1;min-width:140px" aria-label="Other amount">${btn('Add', 'pTop', '', 'p')}</div></div></div>
    <div class="card"><h2>Wallet history</h2><div class="list">${c.wtx.length ? c.wtx.map(w => `<div><div class="g">${x(w.t)}<div class="mute sm">${fd(w.on)}</div></div><b style="color:var(--${w.amt > 0 ? 'ok' : 'bad'})">${w.amt > 0 ? '+' : '−'} ${inr(Math.abs(w.amt))}</b></div>`).join('') : '<div class="mute">No wallet activity yet.</div>'}</div></div></div>`,
    bills: `<div class="card"><h2>My bills</h2>${tbl(['Invoice', 'Customer', 'Paid by', '>Amount', 'Status'], inv.map(invRow), 'No bills yet')}</div>`,
    orders: ord.length ? `<div class="grid">${ord.map(r => `<div class="card"><div class="row" style="justify-content:space-between"><div><h2>${r[0]}</h2><p class="sub sm">${x(r[2])} · ${r[3]}</p></div>${bdg(r[5])}</div><div class="chips" style="margin-top:12px">${MODS.store.flow.map((s, i) => `<span class="bdg ${i <= MODS.store.flow.indexOf(r[5]) ? 'ok' : ''}">${s}</span>`).join('')}</div></div>`).join('')}</div>` : `<div class="card"><div class="empty">${ic('shopping-bag')}<b>No online orders yet</b>Orders you place here show up with live status.</div></div>`,
    wishlist: P.wish.length ? `<div class="pgrid">${P.wish.map(item).filter(Boolean).map(pcard).join('')}</div>` : `<div class="card"><div class="empty">${ic('heart')}<b>Nothing saved yet</b>Tap the heart on any jewellery to save it.</div></div>`,
    profile: `<div class="card" style="max-width:520px"><h2>My details</h2><dl class="kv"><dt>Name</dt><dd>${x(c.name)}</dd><dt>Mobile</dt><dd>${x(c.phone)}</dd><dt>Customer ID</dt><dd>${c.id}</dd><dt>Membership</dt><dd>${bdg(c.tier)}</dd><dt>Birthday</dt><dd>${c.bday ? fd(c.bday) : '—'}</dd><dt>Anniversary</dt><dd>${c.anniv ? fd(c.anniv) : '—'}</dd></dl><div style="margin-top:16px">${btn('Log out', 'pOut', '', 'd')}</div></div>`
  }[t];
  return head('Hello, ' + x(c.name.split(' ')[0]), 'Track your savings, wallet, bills and orders in one place.', btn('Continue shopping', 'pGo', 'home', '', 'shopping-bag')) + `<div class="tabs">${[['overview', 'Overview'], ['schemes', 'My schemes'], ['wallet', 'Wallet'], ['bills', 'Bills'], ['orders', 'Orders'], ['wishlist', 'Wishlist'], ['profile', 'Profile']].map(q => `<button class="${t === q[0] ? 'on' : ''}" data-act="pTab" data-arg="${q[0]}">${q[1]}</button>`).join('')}</div>${body}`;
};

function renderP() {
  if (!S.ready) return;
  const u = P.user && me(), k = P.cart.length ? cartCalc() : null, nav = [['home', 'Home', 'store'], ['schemes', 'Schemes', 'piggy-bank'], ['cart', 'Cart', 'shopping-bag'], ['account', 'Account', 'user']];
  $('#ptop').innerHTML = `<a class="pbrand" data-act="pGo" data-arg="home"><b>J</b><span>Jewellery OS <small>Store</small></span></a><div class="gs">${ic('search')}<input id="pq" placeholder="Search rings, chains, bangles" value="${x(P.q)}" data-inp="pSearch" autocomplete="off" aria-label="Search jewellery"></div><nav class="pnav">${nav.slice(0, 2).map(n => `<a class="${P.page === n[0] ? 'on' : ''}" data-act="pGo" data-arg="${n[0]}">${n[1]}</a>`).join('')}<a data-act="pTab" data-arg="orders">Orders</a></nav><div class="sp"></div>
  <button class="ib" data-act="pTab" data-arg="wishlist" aria-label="Wishlist">${ic('heart')}${P.wish.length ? `<span class="cnt">${P.wish.length}</span>` : ''}</button><button class="ib pdesk" data-act="pGo" data-arg="cart" aria-label="Cart">${ic('shopping-bag')}${P.cart.length ? `<span class="cnt">${P.cart.length}</span>` : ''}</button><span class="pdesk">${u ? btn(x(u.name.split(' ')[0]), 'pGo', 'account', '', 'user') : btn('Login', 'pGo', 'login', 'p', 'user')}</span>`;
  $('#pview').innerHTML = PV[P.page]() + `<p class="sm mute" style="text-align:center;margin:12px 0 0">C&amp;D Global Jewellery OS · Online Storefront. <a href="#dashboard" style="color:var(--wine)">Staff login</a></p>`;
  $('#pbar').innerHTML = (k && k.its.length && !['cart', 'login'].includes(P.page) ? `<button class="cbar" data-act="pGo" data-arg="cart"><span><b>${k.its.length} item${k.its.length > 1 ? 's' : ''}</b> · ${inr(k.sub + k.gst)}</span><span>View cart ›</span></button>` : '') + `<nav class="pbn">${nav.map(n => `<a class="${P.page === n[0] ? 'on' : ''}" data-act="pGo" data-arg="${n[0]}"><span style="position:relative">${ic(n[2])}${n[0] === 'cart' && P.cart.length ? `<span class="cnt">${P.cart.length}</span>` : ''}</span>${n[1]}</a>`).join('')}</nav>`;
  icons();
}

Object.assign(A, {
  pGo: p => { P.page = p; if (p === 'account' && !['overview', 'schemes', 'wallet', 'bills', 'orders', 'wishlist', 'profile'].includes(P.tab)) P.tab = 'overview'; renderP(); $('#portal .content').scrollTop = 0; },
  pTab: t => { P.tab = t; A.pGo('account'); },
  pCat: c => { P.cat = c; P.page = 'home'; renderP(); },
  pPf: f => { P.pf = f; renderP(); },
  pToggle: c => {
    const on = P.cart.includes(c);
    P.cart = on ? P.cart.filter(q => q !== c) : [...P.cart, c];
    syncGuestPortal();
    renderP();
    toast(item(c).name + (on ? ' removed from cart' : ' added to cart'));
  },
  pSearch: v => {
    P.q = v;
    if (P.page !== 'home') { P.page = 'home'; renderP(); const e = $('#pq'); e.focus(); e.setSelectionRange(v.length, v.length); }
    else if (!$('#pgrid') || !v !== !$('.bns')) { renderP(); const e = $('#pq'); e.focus(); e.setSelectionRange(v.length, v.length); }
    else { $('#pgrid').innerHTML = pgrid(); $('#pcount').textContent = shopItems().length + ' ready to buy'; icons(); }
  },
  pProd: c => { P.prod = c; A.pGo('product'); },
  pAdd: c => { if (!P.cart.includes(c)) P.cart.push(c); syncGuestPortal(); renderP(); toast(item(c).name + ' added to cart'); },
  pBuy: c => { if (!P.cart.includes(c)) P.cart.push(c); syncGuestPortal(); A.pGo('cart'); },
  pRm: c => { P.cart = P.cart.filter(q => q !== c); syncGuestPortal(); renderP(); },
  pWish: c => { P.wish = P.wish.includes(c) ? P.wish.filter(q => q !== c) : [...P.wish, c]; syncGuestPortal(); renderP(); },
  pDel: v => { P.del = v; },
  pWal: () => { P.wal = !P.wal; renderP(); },
  pPm: m => { P.pm = m; $('#pmc').innerHTML = pmChips(); },
  pPay: () => { A.closeM(); const f = P.payFn; P.payFn = null; f && f(P.pm); },
  pOtp: async () => {
    const n = digits(val('lm'));
    if (n.length !== 10) return $('#le').textContent = 'Enter your 10-digit mobile number.';
    try {
      await api('POST', '/api/portal/otp', { phone: n });
      P.lm = val('lm');
      P.otp = true;
      renderP();
      toast('OTP sent (demo OTP is 1234)');
    } catch (err) { $('#le').textContent = err.message; }
  },
  pOtpX: () => { P.otp = false; renderP(); },
  pVerify: async () => {
    try {
      const res = await api('POST', '/api/portal/verify', { phone: P.lm, otp: val('lo'), cart: P.cart, wish: P.wish });
      P.user = res.customerId;
      P.otp = false;
      P.page = P.next || 'account';
      P.next = null;
      renderP();
      toast('Welcome, ' + res.customerName);
    } catch (err) { $('#le').textContent = err.message; }
  },
  pSignup: () => modal('Create your account', `<div class="fg">${fld('sn', 'Full name')}${fld('sm', 'Mobile number', 'tel', '', 'placeholder="10 digits"')}</div><div id="se" class="err"></div>`, btn('Cancel', 'closeM') + btn('Create account', 'pSignupGo', '', 'p')),
  pSignupGo: async () => {
    const n = val('sn'), p = digits(val('sm'));
    if (!n) return $('#se').textContent = 'Enter your name.';
    if (p.length !== 10) return $('#se').textContent = 'Mobile number must have 10 digits.';
    try {
      const res = await api('POST', '/api/portal/signup', { name: n, phone: p, cart: P.cart, wish: P.wish });
      P.user = res.customerId;
      P.page = P.next || 'account';
      P.next = null;
      A.closeM();
      renderP();
      toast('Account created. Welcome, ' + n);
    } catch (err) { $('#se').textContent = err.message; }
  },
  pOut: async () => {
    try { await api('POST', '/api/portal/logout'); } catch (e) {}
    P.user = null; P.wal = false; P.page = 'home'; renderP(); toast('You are logged out');
  },
  pJoin: id => {
    const s = scheme(id);
    if (!P.user) { P.next = 'schemes'; P.page = 'login'; renderP(); return toast('Login to join a scheme'); }
    if (S.enrolls.some(e => e.cust === P.user && e.scheme === id && e.status === 'Active')) return toast('You are already in this scheme', 1);
    ask('Join ' + x(s.name) + '?', `You pay <b>${inr(s.monthly)}</b> every month for ${s.tenure} months. Your first instalment is due today.`, 'Join scheme', async () => {
      try {
        await api('POST', '/api/enrolments', { custId: P.user, schemeId: id, agent: 'Online' });
        P.tab = 'schemes';
        P.page = 'account';
        renderP();
        toast('You joined ' + s.name + '. Pay the first instalment to start.');
      } catch (err) { toast(err.message, 1); }
    });
  },
  pPayDue: id => {
    const u = dues().find(q => q.id === id);
    if (u) payModal('Pay ' + x(u.what), u.amt, async m => {
      await collect(id, bankMode(m), 'Online');
      renderP();
    });
  },
  pTop: a => {
    a = +(a || val('wamt'));
    if (!(a >= 100)) return toast('Enter an amount of ₹100 or more', 1);
    payModal('Add money to wallet', a, async m => {
      try {
        await api('POST', '/api/portal/wallet/topup', { customerId: P.user, amount: a, mode: m });
        renderP();
        toast(inr(a) + ' added to your wallet');
      } catch (err) { toast(err.message, 1); }
    });
  },
  pCheckout: () => {
    if (!P.user) { P.next = 'cart'; P.page = 'login'; renderP(); return toast('Login to pay for your order'); }
    const k = cartCalc();
    if (!k.its.length) return renderP();
    const place = async m => {
      try {
        const res = await api('POST', '/api/portal/checkout', {
          customerId: P.user,
          cart: P.cart,
          useWallet: P.wal,
          mode: m,
          delivery: P.del
        });
        P.cart = [];
        P.wal = false;
        syncGuestPortal();
        P.tab = 'orders';
        P.page = 'account';
        renderP();
        toast(`Order ${res.webNo} placed · ${P.del}. Invoice ${res.invNo} is in your bills.`);
      } catch (err) { toast(err.message, 1); }
    };
    k.total ? payModal('Pay for your order', k.total, place) : place('Wallet');
  }
});

/* ============ shell & live SSE sync ============ */
function render() {
  if (!S.ready) return;
  if (S.route === 'shop') return renderP();
  const r = S.route, items = NAV.map(([h, l]) => [h, l.filter(n => can(n[0]))]).filter(n => n[1].length);
  $('#nav').innerHTML = items.map(([h, l]) => `<h6>${h}</h6>${l.map(n => `<a href="#${n[0]}" class="${n[0] === r ? 'on' : ''}" title="${n[1]}">${ic(n[2])}<span>${n[1]}</span></a>`).join('')}`).join('');
  $('#bnav').innerHTML = items.flatMap(n => n[1]).slice(0, 4).map(n => `<a href="#${n[0]}" class="${n[0] === r ? 'on' : ''}">${ic(n[2])}${n[1].split(' ')[0]}</a>`).join('') + `<a data-act="menu" style="cursor:pointer">${ic('menu')}More</a>`;
  $('#ndot').style.display = alerts().length ? '' : 'none';
  {
    const o = $('#role option[value=cashier]'); o.hidden = o.disabled = !S.cfg.pos;
    const q = $('#role option[value=inventory]'); q.hidden = q.disabled = !S.cfg.inv;
  }
  $('#view').innerHTML = r.startsWith('m-') ? vMod(r.slice(2)) : V[r]();
  icons();
}

function route() {
  let r = location.hash.slice(1) || 'dashboard';
  document.body.classList.toggle('pm', r === 'shop');
  if (r === 'shop') { S.route = r; A.closeD(); return renderP(); }
  if (!(V[r] || MODS[r.slice(2)]) || !can(r)) r = 'dashboard';
  if (r !== S.route && r !== 'customers') S.custId = null;
  S.route = r;
  $('#app').classList.remove('mo');
  $('#np').innerHTML = '';
  render();
  $('.content').scrollTop = 0;
}

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!e.target.closest('.gs')) $('#gsp').innerHTML = '';
  if (!e.target.closest('.rel')) ['#bcs', '#bis', '#np', '#sp'].forEach(s => { const el = $(s); if (el) el.innerHTML = ''; });
  if (e.target.id === 'mov') return A.closeM();
  if (e.target.id === 'dov') return A.closeD();
  if (!t || t.disabled) return;
  const f = A[t.dataset.act];
  f && f(t.dataset.arg, t);
});
document.addEventListener('change', e => { const t = e.target.closest('[data-chg]'); t && A[t.dataset.chg](t.value, t); });
document.addEventListener('input', e => { const t = e.target.closest('[data-inp]'); t && A[t.dataset.inp](t.value, t); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { A.closeM(); A.closeD(); $('#gsp').innerHTML = ''; } });

A.per = p => { S.f.per = p; render(); };
A.copyMis = () => { navigator.clipboard.writeText(S.f.mis).then(() => toast('MIS report copied. Paste it into WhatsApp or email.'), () => toast('Copy was blocked by the browser', 1)); };

const SK = [['royal', 'Royal blue', '#27459A'], ['emerald', 'Emerald', '#0F6B57'], ['burgundy', 'Burgundy', '#6E1F2E']];
function setSkin(k) { document.documentElement.dataset.skin = k; try { localStorage.setItem('jos-skin', k); } catch (e) {} }
A.skin = () => { const p = $('#sp'); p.innerHTML = p.innerHTML ? '' : `<div class="pop r" style="width:200px">${SK.map(k => `<button data-act="skinSet" data-arg="${k[0]}"><i style="width:16px;height:16px;border-radius:50%;background:${k[2]}"></i>${k[1]}</button>`).join('')}</div>`; };
A.skinSet = k => { setSkin(k); $('#sp').innerHTML = ''; };
try { setSkin(localStorage.getItem('jos-skin') || 'royal'); } catch (e) { setSkin('royal'); }
A.heldTab = () => { S.tab.billing = 'held'; location.hash = 'billing'; render(); };
addEventListener('hashchange', route);

function startLiveSync() {
  try {
    const es = new EventSource('/api/events');
    let timer = null;
    es.addEventListener('refresh', () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        const activeTag = document.activeElement && document.activeElement.tagName;
        if ($('#mov.open') || activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
        try {
          const data = await api('GET', '/api/bootstrap');
          applyState(data);
          render();
        } catch {}
      }, 400);
    });
  } catch {}
}

(async function init() {
  try {
    const data = await api('GET', '/api/bootstrap');
    applyState(data);
    if (!can(S.route) && S.role !== 'owner') {
      S.role = 'owner';
      localStorage.setItem('jos-role', 'owner');
    }
    route();
    if (data.sse !== false) startLiveSync();
  } catch (err) {
    $('#view').innerHTML = `<div class="card"><h2>Unable to connect to Jewellery OS backend</h2><p class="sub">${x(err.message)}</p></div>`;
  }
})();
