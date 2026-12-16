'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { todayOffset, nowIso } = require('./utils');

const DATA_DIR = process.env.VERCEL
  ? '/tmp/jewellery-os-data'
  : path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'jewellery_os.db');

let dbInstance = null;

const MODULE_DEFS = {
  purchases: {
    title: 'Purchases & vendors',
    icon: 'truck',
    sub: 'Orders to suppliers, goods received and vendor payments.',
    cols: ['Order no', 'Vendor', 'Item', 'Weight', 'Amount', 'Status'],
    flow: ['Ordered', 'Received', 'Checked', 'Paid'],
    rows: [
      ['PO-311', 'Sri Balaji Bullion', '22K gold ornaments', '420 g', '₹38,40,000', 'Received'],
      ['PO-312', 'Shree Diamonds', 'Loose diamonds 2 ct', '0.4 g', '₹3,10,000', 'Ordered'],
      ['PO-310', 'Silver Craft Co', 'Silver articles', '2.1 kg', '₹2,52,000', 'Paid']
    ]
  },
  oldgold: {
    title: 'Old gold & exchange',
    icon: 'recycle',
    sub: 'Gold bought back from customers, tested and sent for melting.',
    cols: ['Ref', 'Customer', 'Purity', 'Net weight', 'Value', 'Status'],
    flow: ['Tested', 'Purchased', 'Sent to refinery', 'Melted'],
    rows: [
      ['OG-118', 'Anita Kulkarni', '22K', '18.40 g', '₹1,61,200', 'Purchased'],
      ['OG-117', 'Ramesh Gupta', '18K', '9.10 g', '₹65,200', 'Sent to refinery']
    ]
  },
  karigar: {
    title: 'Karigar & making',
    icon: 'hammer',
    sub: 'Job work given to goldsmiths, metal issued and received back.',
    cols: ['Job no', 'Karigar', 'Work', 'Metal issued', 'Due date', 'Status'],
    flow: ['Metal issued', 'In making', 'Quality check', 'Received'],
    rows: [
      ['JW-204', 'Mohan Works', 'Bridal haram, antique finish', '104 g', '22 Dec', 'In making'],
      ['JW-203', 'Salim Karigar', 'Bangle resizing × 6', '0 g', '18 Dec', 'Quality check'],
      ['JW-202', 'Mohan Works', 'Custom nameplate pendant', '12 g', '15 Dec', 'Received']
    ]
  },
  repairs: {
    title: 'Repairs',
    icon: 'wrench',
    sub: 'Items left by customers for repair, polish or resizing.',
    cols: ['Repair no', 'Customer', 'Item', 'Work needed', 'Charge', 'Status'],
    flow: ['Booked', 'With karigar', 'Ready', 'Delivered'],
    rows: [
      ['RP-88', 'Priya Nair', 'Gold chain', 'Hook replacement', '₹450', 'Ready'],
      ['RP-87', 'Suresh Reddy', 'Ring', 'Resize to 18', '₹600', 'With karigar'],
      ['RP-86', 'Meena Iyer', 'Antique necklace', 'Polish and stone fix', '₹2,200', 'Booked']
    ]
  },
  orders: {
    title: 'Customer orders',
    icon: 'clipboard-list',
    sub: 'Made-to-order jewellery from design to final bill.',
    cols: ['Order no', 'Customer', 'Design', 'Est. weight', 'Advance', 'Status'],
    flow: ['Confirmed', 'In making', 'Ready', 'Billed'],
    rows: [
      ['CO-57', 'Lakshmi Rao', 'Bridal set from reference photo', '110 g', '₹3,00,000', 'In making'],
      ['CO-56', 'Fatima Sheikh', 'Diamond bracelet', '22 g', '₹1,50,000', 'Confirmed']
    ]
  },
  b2b: {
    title: 'Dealers & wholesale',
    icon: 'building-2',
    sub: 'Wholesale customers, credit limits and outstanding.',
    cols: ['Dealer', 'City', 'Credit limit', 'Outstanding', 'Last order', 'Status'],
    flow: ['Active', 'On hold'],
    rows: [
      ['Sai Jewels', 'Vijayawada', '₹25,00,000', '₹8,40,000', '12 Dec', 'Active'],
      ['Noor Gold House', 'Hyderabad', '₹40,00,000', '₹41,20,000', '02 Dec', 'On hold']
    ]
  },
  loans: {
    title: 'Gold loans',
    icon: 'landmark',
    sub: 'Optional module. Loans against pledged gold with interest tracking.',
    cols: ['Loan no', 'Customer', 'Gold weight', 'Loan amount', 'Interest', 'Status'],
    flow: ['Active', 'Interest due', 'Renewed', 'Closed'],
    rows: [
      ['GL-31', 'Ramesh Gupta', '40 g 22K', '₹2,50,000', '1.5% a month', 'Active'],
      ['GL-30', 'Suresh Reddy', '18 g 22K', '₹1,10,000', '1.5% a month', 'Interest due']
    ]
  },
  bullion: {
    title: 'Bullion',
    icon: 'layers',
    sub: 'Gold and silver bars held, sold or sent to the refinery.',
    cols: ['Bar no', 'Metal', 'Weight', 'Purity', 'Rate', 'Status'],
    flow: ['In vault', 'At refinery', 'Sold'],
    rows: [
      ['B-1007', 'Gold', '100 g', '999', '₹12,680 / g', 'In vault'],
      ['B-1006', 'Gold', '50 g', '999', '₹12,680 / g', 'Sold'],
      ['S-0412', 'Silver', '1 kg', '999', '₹158 / g', 'In vault']
    ]
  },
  tags: {
    title: 'Tags & barcodes',
    icon: 'barcode',
    sub: 'Barcode, QR and RFID tags mapped to each item.',
    cols: ['Tag', 'Item', 'Type', 'Printed on', 'Branch', 'Status'],
    flow: ['Mapped', 'Needs reprint', 'Replaced'],
    rows: [
      ['T-J1001', 'Temple necklace', 'RFID + barcode', '06 Nov', 'Main Showroom', 'Mapped'],
      ['T-J1016', 'Kids bangles (pair)', 'Barcode', '19 Sep', 'Lake Road', 'Needs reprint']
    ]
  },
  staff: {
    title: 'Staff',
    icon: 'user-cog',
    sub: 'Employees, roles, attendance and sales targets.',
    cols: ['Name', 'Role', 'Branch', 'Target', 'Achieved', 'Status'],
    flow: ['Present', 'On leave'],
    rows: [
      ['Deepa', 'Sales executive', 'Main Showroom', '₹40,00,000', '₹33,60,000', 'Present'],
      ['Imran', 'Cashier', 'City Centre', '—', '—', 'Present'],
      ['Ravi', 'Collection agent', 'Main Showroom', '₹6,00,000', '₹4,85,000', 'Present'],
      ['Sunita', 'Inventory manager', 'Lake Road', '—', '—', 'On leave']
    ]
  },
  loyalty: {
    title: 'Loyalty & referrals',
    icon: 'award',
    sub: 'Points, tiers, referral codes and rewards.',
    cols: ['Customer', 'Tier', 'Points', 'Referrals', 'Last reward', 'Status'],
    flow: ['Active', 'Redeemed'],
    rows: [
      ['Meena Iyer', 'Platinum', '21,050', '4', 'Anniversary voucher', 'Active'],
      ['Lakshmi Rao', 'Gold', '8,420', '2', 'Birthday voucher', 'Redeemed']
    ]
  },
  marketing: {
    title: 'Marketing',
    icon: 'megaphone',
    sub: 'WhatsApp and SMS campaigns, reminders and festival offers.',
    cols: ['Campaign', 'Channel', 'Audience', 'Sent', 'Replies', 'Status'],
    flow: ['Draft', 'Scheduled', 'Sent'],
    rows: [
      ['Sankranti early offer', 'WhatsApp', 'Gold and Platinum tiers', '—', '—', 'Scheduled'],
      ['Scheme due reminder', 'SMS', 'Members with dues', '46', '9', 'Sent'],
      ['December birthdays', 'WhatsApp', 'Birthdays this month', '3', '2', 'Sent']
    ]
  },
  store: {
    title: 'Online store',
    icon: 'shopping-bag',
    sub: 'Catalogue orders and enquiries from your website.',
    cols: ['Order no', 'Customer', 'Product', 'Amount', 'Payment', 'Status'],
    flow: ['New', 'Packed', 'Shipped', 'Delivered'],
    rows: [
      ['WEB-204', 'Kavya Sharma', 'Diamond studs', '₹72,400', 'Paid online', 'New'],
      ['WEB-203', 'Joseph Mathew', 'Platinum band', '₹48,900', 'Paid online', 'Shipped']
    ]
  },
  branches: {
    title: 'Branches',
    icon: 'store',
    sub: 'Each showroom with its staff, stock and sales.',
    cols: ['Branch', 'Manager', 'Staff', 'Stock value', 'Month sales', 'Status'],
    flow: ['Open', 'Closed today'],
    rows: [
      ['Main Showroom', 'Vikram', '14', '₹2.9 Cr', '₹1.02 Cr', 'Open'],
      ['City Centre', 'Asha', '8', '₹1.4 Cr', '₹54 L', 'Open'],
      ['Lake Road', 'Sunita', '6', '₹0.8 Cr', '₹29 L', 'Open']
    ]
  }
};

function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  migrateSchema(db);
  seedIfEmpty(db);
  ensureNewDefaults(db);
  dbInstance = db;
  return db;
}

function ensureColumn(db, table, col, defSql) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(r => r.name);
  if (!cols.includes(col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${defSql}`);
  }
}

function migrateSchema(db) {
  ensureColumn(db, 'items', 'photo', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'items', 'transfer_to', 'INTEGER DEFAULT NULL');
  ensureColumn(db, 'invoices', 'salesperson', "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, 'enrolments', 'grams_booked', 'REAL NOT NULL DEFAULT 0');
}

function ensureNewDefaults(db) {
  const insSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  insSetting.run('shop_profile', JSON.stringify({
    name: 'C&D Global Jewellers',
    gstin: '36AABCC1234D1Z5',
    bis: 'BIS-HM/C-88412',
    address: 'MG Road, Main Showroom, Hyderabad 500001',
    phone: '+91 40 2345 6789'
  }));
  insSetting.run('owner_pin', JSON.stringify('1234'));
  const cfgRow = db.prepare("SELECT value FROM settings WHERE key = 'cfg'").get();
  if (cfgRow) {
    const cfg = JSON.parse(cfgRow.value);
    if (cfg.pinLock === undefined) {
      cfg.pinLock = false;
      db.prepare("UPDATE settings SET value = ? WHERE key = 'cfg'").run(JSON.stringify(cfg));
    }
  }
  const seqRow = db.prepare("SELECT value FROM settings WHERE key = 'seq'").get();
  if (seqRow) {
    const seq = JSON.parse(seqRow.value);
    if (seq.est === undefined) {
      seq.est = 100;
      db.prepare("UPDATE settings SET value = ? WHERE key = 'seq'").run(JSON.stringify(seq));
    }
  }
  // Seed karigar_ledger if empty on an existing DB
  const klCount = db.prepare('SELECT COUNT(*) AS cnt FROM karigar_ledger').get().cnt;
  if (klCount === 0) {
    const ts = nowIso();
    const insKL = db.prepare('INSERT INTO karigar_ledger (job_no, karigar, work, purity, issued_g, fine_issued_g, received_g, loss_g, labour, due_date, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    insKL.run('JW-204', 'Mohan Works', 'Bridal haram, antique finish', '22K', 104, 95.26, 0, 0, 18500, '22 Dec', 'In making', ts);
    insKL.run('JW-203', 'Salim Karigar', 'Bangle resizing × 6', '22K', 0, 0, 0, 0, 2400, '18 Dec', 'Quality check', ts);
    insKL.run('JW-202', 'Mohan Works', 'Custom nameplate pendant', '22K', 12, 10.99, 11.85, 0.15, 3200, '15 Dec', 'Received', ts);
  }
  // Backfill grams_booked for active Gold saving enrolments if 0
  const zeroGrams = db.prepare("SELECT e.id, e.paid, s.monthly, s.type FROM enrolments e JOIN schemes s ON e.scheme = s.id WHERE e.grams_booked = 0 AND e.paid > 0 AND s.type = 'Gold saving'").all();
  for (const z of zeroGrams) {
    const booked = +((z.paid * z.monthly) / 9030).toFixed(3);
    db.prepare('UPDATE enrolments SET grams_booked = ? WHERE id = ?').run(booked, z.id);
  }
  const stCount = db.prepare('SELECT COUNT(*) AS cnt FROM staff').get().cnt;
  if (stCount === 0) {
    seedStaffData(db, nowIso());
  }
  // Backfill real jewellery photos for seeded items if empty
  const imgDir = path.join(__dirname, '..', 'public', 'images', 'items');
  if (fs.existsSync(imgDir)) {
    const emptyItems = db.prepare("SELECT code FROM items WHERE quick = 0 AND photo = ''").all();
    for (const it of emptyItems) {
      const f = path.join(imgDir, it.code + '.jpg');
      if (fs.existsSync(f)) {
        db.prepare('UPDATE items SET photo = ? WHERE code = ?').run('/images/items/' + it.code + '.jpg', it.code);
      }
    }
  }
  insSetting.run('rate_meta', JSON.stringify({
    source: 'India Retail Market · Dec 2026',
    updatedAt: nowIso(),
    spotXau: 3686.16,
    spotXag: 42.63,
    spotXpt: 1305.03,
    usdInr: 92.08
  }));
}

function seedStaffData(db, ts) {
  const staffRows = [
    ['STF-01', 'Deepa', 'Sales executive', 0, '98480 11201', 4000000, 28000, 1.0, 'Present'],
    ['STF-02', 'Vikram', 'Showroom manager', 0, '98480 11202', 5000000, 45000, 0.5, 'Present'],
    ['STF-03', 'Imran', 'Cashier', 1, '98480 11203', 1000000, 24000, 0.25, 'Present'],
    ['STF-04', 'Asha', 'Sales executive', 1, '98480 11204', 3000000, 26000, 1.0, 'Present'],
    ['STF-05', 'Ravi', 'Collection agent', 0, '98480 11205', 600000, 20000, 1.5, 'Present'],
    ['STF-06', 'Sunita', 'Inventory manager', 2, '98480 11206', 1500000, 32000, 0.5, 'On leave']
  ];
  const insStaff = db.prepare(
    'INSERT OR IGNORE INTO staff (id, name, role, branch, phone, monthly_target, base_salary, comm_rate, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  staffRows.forEach(s => insStaff.run(s[0], s[1], s[2], s[3], s[4], s[5], s[6], s[7], s[8], ts));

  const insAtt = db.prepare(
    'INSERT OR IGNORE INTO staff_attendance (staff_id, date, status, check_in, check_out, notes) VALUES (?, ?, ?, ?, ?, ?)'
  );
  const attPatterns = {
    'STF-01': ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present'],
    'STF-02': ['Present', 'Present', 'Present', 'Half day', 'Present', 'Present', 'Present'],
    'STF-03': ['Present', 'Present', 'On leave', 'Present', 'Present', 'Present', 'Present'],
    'STF-04': ['Present', 'Present', 'Present', 'Present', 'Half day', 'Present', 'Present'],
    'STF-05': ['Present', 'Present', 'Present', 'Present', 'Present', 'Present', 'Present'],
    'STF-06': ['Present', 'Present', 'Present', 'Present', 'Present', 'On leave', 'On leave']
  };
  for (const [sid, arr] of Object.entries(attPatterns)) {
    arr.forEach((st, idx) => {
      const offset = idx - 6;
      const cin = st === 'Present' || st === 'Half day' ? '09:45 AM' : '';
      const cout = st === 'Present' ? (offset === 0 ? '' : '08:30 PM') : st === 'Half day' ? '02:00 PM' : '';
      insAtt.run(sid, todayOffset(offset), st, cin, cout, st === 'On leave' ? 'Approved leave' : '');
    });
  }

  const invs = db.prepare("SELECT no, date, total, salesperson, status FROM invoices WHERE status != 'Returned'").all();
  const byName = Object.fromEntries(staffRows.map(s => [s[1], { id: s[0], rate: s[7] }]));
  const insComm = db.prepare(
    'INSERT INTO staff_commissions (staff_id, staff_name, invoice_no, date, sale_amount, rate_pct, commission_amt, status, paid_on, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  invs.forEach((v, idx) => {
    const sp = byName[v.salesperson];
    if (!sp) return;
    const comm = Math.round(v.total * sp.rate / 100);
    const isPaid = idx >= 5;
    insComm.run(sp.id, v.salesperson, v.no, v.date, v.total, sp.rate, comm, isPaid ? 'Paid' : 'Accrued', isPaid ? todayOffset(-2) : '', ts);
  });
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branches (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS category_rules (
      category TEXT PRIMARY KEY,
      making REAL NOT NULL,
      wastage REAL NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS rate_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      g24 REAL NOT NULL,
      g22 REAL NOT NULL,
      g18 REAL NOT NULL,
      ag REAL NOT NULL,
      pt REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'Member',
      ltv REAL NOT NULL DEFAULT 0,
      bday TEXT NOT NULL DEFAULT '',
      anniv TEXT NOT NULL DEFAULT '',
      pref TEXT NOT NULL DEFAULT '',
      adv REAL NOT NULL DEFAULT 0,
      kyc INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customer_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id TEXT NOT NULL,
      note TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS customer_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id TEXT NOT NULL,
      title TEXT NOT NULL,
      due_date TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wallet_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id TEXT NOT NULL,
      on_date TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS items (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      cat TEXT NOT NULL,
      metal TEXT NOT NULL,
      purity TEXT NOT NULL,
      gross REAL NOT NULL,
      stone_wt REAL NOT NULL DEFAULT 0,
      stone REAL NOT NULL DEFAULT 0,
      making REAL NOT NULL,
      wastage REAL NOT NULL,
      branch INTEGER NOT NULL,
      status TEXT NOT NULL,
      age INTEGER NOT NULL DEFAULT 0,
      huid TEXT NOT NULL,
      quick INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS item_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_code TEXT NOT NULL,
      on_date TEXT NOT NULL,
      event TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (item_code) REFERENCES items(code) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS invoices (
      no TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      cust TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL,
      total REAL NOT NULL,
      paid REAL NOT NULL,
      mode TEXT NOT NULL,
      branch INTEGER NOT NULL,
      status TEXT NOT NULL,
      agent TEXT NOT NULL,
      cat TEXT NOT NULL,
      k_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS schemes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      monthly REAL NOT NULL,
      tenure INTEGER NOT NULL,
      bonus TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enrolments (
      id INTEGER PRIMARY KEY,
      cust TEXT NOT NULL,
      scheme TEXT NOT NULL,
      paid INTEGER NOT NULL DEFAULT 0,
      due TEXT NOT NULL,
      agent TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (cust) REFERENCES customers(id) ON DELETE CASCADE,
      FOREIGN KEY (scheme) REFERENCES schemes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cashbook (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      what TEXT NOT NULL,
      mode TEXT NOT NULL,
      in_amt REAL NOT NULL DEFAULT 0,
      out_amt REAL NOT NULL DEFAULT 0,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS receipts (
      no TEXT PRIMARY KEY,
      cust_id TEXT,
      cust TEXT NOT NULL,
      amt REAL NOT NULL,
      mode TEXT NOT NULL,
      what TEXT NOT NULL,
      by_agent TEXT NOT NULL,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS held_bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS module_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_key TEXT NOT NULL,
      row_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customer_sessions (
      token TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      wish_json TEXT NOT NULL DEFAULT '[]',
      cart_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS estimates (
      no TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      cust TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL,
      total REAL NOT NULL,
      branch INTEGER NOT NULL,
      salesperson TEXT NOT NULL DEFAULT '',
      k_json TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      tone TEXT NOT NULL DEFAULT 'ok',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS karigar_ledger (
      job_no TEXT PRIMARY KEY,
      karigar TEXT NOT NULL,
      work TEXT NOT NULL,
      purity TEXT NOT NULL,
      issued_g REAL NOT NULL,
      fine_issued_g REAL NOT NULL,
      received_g REAL NOT NULL DEFAULT 0,
      loss_g REAL NOT NULL DEFAULT 0,
      labour REAL NOT NULL DEFAULT 0,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      branch INTEGER NOT NULL DEFAULT 0,
      phone TEXT NOT NULL DEFAULT '',
      monthly_target REAL NOT NULL DEFAULT 0,
      base_salary REAL NOT NULL DEFAULT 0,
      comm_rate REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Present',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL,
      check_in TEXT NOT NULL DEFAULT '',
      check_out TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      UNIQUE(staff_id, date),
      FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS staff_commissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      staff_id TEXT NOT NULL,
      staff_name TEXT NOT NULL,
      invoice_no TEXT NOT NULL,
      date TEXT NOT NULL,
      sale_amount REAL NOT NULL,
      rate_pct REAL NOT NULL,
      commission_amt REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'Accrued',
      paid_on TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE
    );
  `);
}

function seedIfEmpty(db) {
  const row = db.prepare('SELECT COUNT(*) AS cnt FROM settings').get();
  if (row.cnt > 0) return;
  seedAll(db);
}

function seedAll(db) {
  const ts = nowIso();
  const BR = ['Main Showroom', 'City Centre', 'Lake Road'];
  const AGENTS = ['Ravi', 'Sana', 'Kiran'];

  const setSetting = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  setSetting.run('rates', JSON.stringify({ g24: 12680, g22: 11620, g18: 9510, ag: 158, pt: 4250 }));
  setSetting.run('prev_rates', JSON.stringify({ g24: 12610, g22: 11560, g18: 9460, ag: 156, pt: 4220 }));
  setSetting.run('rate_meta', JSON.stringify({
    source: 'India Retail Market · Live Bullion Feed',
    updatedAt: ts,
    spotXau: 3686.16,
    spotXag: 42.63,
    spotXpt: 1305.03,
    usdInr: 92.08
  }));
  setSetting.run('pending_rates', JSON.stringify(null));
  setSetting.run('locked', JSON.stringify(false));
  setSetting.run('cfg', JSON.stringify({ pos: true, inv: true, loans: true, scan: false, pinLock: false }));
  setSetting.run('owner_pin', JSON.stringify('1234'));
  setSetting.run('shop_profile', JSON.stringify({
    name: 'C&D Global Jewellers',
    gstin: '36AABCC1234D1Z5',
    bis: 'BIS-HM/C-88412',
    address: 'MG Road, Main Showroom, Hyderabad 500001',
    phone: '+91 40 2345 6789'
  }));
  setSetting.run('day_closed_date', JSON.stringify(''));
  setSetting.run('seq', JSON.stringify({ q: 100, inv: 2048, rc: 5120, it: 1019, cu: 11, en: 8, web: 204, est: 100 }));
  setSetting.run('trend', JSON.stringify([9.4, 12.1, 8.7, 14.6, 11.2, 16.8, 19.5, 10.3, 13.7, 12.9, 15.4, 21.2, 17.6]));
  setSetting.run('month_base', JSON.stringify(18460000));

  const insBr = db.prepare('INSERT INTO branches (id, name) VALUES (?, ?)');
  BR.forEach((b, i) => insBr.run(i, b));

  const insAg = db.prepare('INSERT INTO agents (name) VALUES (?)');
  AGENTS.forEach(a => insAg.run(a));

  const rules = [
    ['Necklace', 650, 8],
    ['Bangle', 550, 6],
    ['Ring', 700, 5],
    ['Earrings', 750, 7],
    ['Chain', 450, 4],
    ['Silverware', 40, 2]
  ];
  const insRule = db.prepare('INSERT INTO category_rules (category, making, wastage, sort_order) VALUES (?, ?, ?, ?)');
  rules.forEach((r, idx) => insRule.run(r[0], r[1], r[2], idx));

  const insRateHist = db.prepare('INSERT INTO rate_history (date, g24, g22, g18, ag, pt) VALUES (?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < 30; i++) {
    const g22 = i === 29 ? 11620 : Math.round(11620 - 480 + i * 16 + Math.sin(i / 2.3) * 110);
    const g24 = Math.round(g22 * 1.0912);
    const g18 = Math.round(g22 * 0.8184);
    insRateHist.run(todayOffset(i - 29), g24, g22, g18, 158, 4250);
  }

  const customersData = [
    ['C001', 'Lakshmi Rao', '90000 00101', 'Gold', 842000, '1988-12-22', '2012-02-14', 'Temple jewellery, 22K', 0],
    ['C002', 'Arjun Mehta', '90000 00102', 'Silver', 215000, '1991-03-09', '', "Men's chains and rings", 0],
    ['C003', 'Fatima Sheikh', '90000 00103', 'Platinum', 1560000, '1979-07-30', '2001-11-05', 'Diamond sets', 25000],
    ['C004', 'Priya Nair', '90000 00104', 'Gold', 498000, '1994-12-18', '2020-01-26', 'Lightweight daily wear', 0],
    ['C005', 'Ramesh Gupta', '90000 00105', 'Silver', 128000, '1970-05-12', '1996-12-20', 'Silver articles, coins', 0],
    ['C006', 'Anita Kulkarni', '90000 00106', 'Gold', 610000, '1985-09-03', '2009-05-17', 'Bangles', 0],
    ['C007', 'Suresh Reddy', '90000 00107', 'Member', 42000, '1998-01-25', '', 'Gifting', 0],
    ['C008', 'Meena Iyer', '90000 00108', 'Platinum', 2105000, '1968-12-28', '1990-06-08', 'Antique and bridal', 0],
    ['C009', 'Joseph Mathew', '90000 00109', 'Member', 67000, '1989-10-10', '2016-12-30', 'Platinum bands', 0],
    ['C010', 'Kavya Sharma', '90000 00110', 'Silver', 189000, '1996-04-21', '', 'Earrings', 0]
  ];
  const insCust = db.prepare(
    'INSERT INTO customers (id, name, phone, tier, ltv, bday, anniv, pref, adv, kyc, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  customersData.forEach(c => insCust.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8], c[3] !== 'Member' ? 1 : 0, ts));

  const insTask = db.prepare('INSERT INTO customer_tasks (customer_id, title, due_date, done, created_at) VALUES (?, ?, ?, 0, ?)');
  insTask.run('C001', "Call about bridal set for daughter's wedding", todayOffset(1), ts);
  insTask.run('C003', 'Show new diamond collection', todayOffset(0), ts);
  const dec18Label = new Date('2026-12-18T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  insTask.run('C004', 'Birthday wish and offer on ' + dec18Label, todayOffset(2), ts);

  const insNote = db.prepare('INSERT INTO customer_notes (customer_id, note, created_at) VALUES (?, ?, ?)');
  insNote.run('C008', 'Prefers Saturday morning visits.', ts);

  const insWallet = db.prepare('INSERT INTO wallet_transactions (customer_id, on_date, description, amount, created_at) VALUES (?, ?, ?, ?, ?)');
  insWallet.run('C003', todayOffset(-20), 'Advance paid at the store', 25000, ts);

  const itemsData = [
    ['J1001', 'Temple necklace', 'Necklace', 'Gold', '22K', 42.5, 1.2, 3500, 650, 8, 0, 'In stock', 40],
    ['J1002', 'Kasu mala long chain', 'Necklace', 'Gold', '22K', 64.8, 0, 0, 650, 8, 0, 'In stock', 212],
    ['J1003', 'Plain bangles (pair)', 'Bangle', 'Gold', '22K', 31.2, 0, 0, 550, 6, 0, 'In stock', 18],
    ['J1004', 'Stone-studded bangle', 'Bangle', 'Gold', '22K', 18.6, 0.9, 2200, 550, 6, 1, 'In stock', 75],
    ['J1005', 'Solitaire ring', 'Ring', 'Diamond', '18K', 4.1, 0.15, 68000, 700, 5, 0, 'In stock', 33],
    ['J1006', "Men's signet ring", 'Ring', 'Gold', '22K', 8.4, 0, 0, 700, 5, 1, 'In stock', 9],
    ['J1007', 'Jhumka earrings', 'Earrings', 'Gold', '22K', 12.3, 0.4, 1200, 750, 7, 0, 'In stock', 56],
    ['J1008', 'Diamond studs', 'Earrings', 'Diamond', '18K', 3.2, 0.2, 42000, 750, 7, 2, 'In stock', 240],
    ['J1009', 'Rope chain 20 inch', 'Chain', 'Gold', '22K', 15.7, 0, 0, 450, 4, 0, 'Sold', 5],
    ['J1010', 'Box chain 18 inch', 'Chain', 'Gold', '22K', 9.8, 0, 0, 450, 4, 2, 'In stock', 22],
    ['J1011', 'Platinum couple bands', 'Ring', 'Platinum', '950', 11.6, 0, 0, 900, 3, 0, 'In stock', 61],
    ['J1012', 'Silver pooja plate', 'Silverware', 'Silver', '925', 310, 0, 0, 40, 2, 1, 'In stock', 130],
    ['J1013', 'Silver anklets (pair)', 'Silverware', 'Silver', '925', 86, 0, 0, 40, 2, 2, 'In stock', 47],
    ['J1014', 'Bridal haram set', 'Necklace', 'Gold', '22K', 96.4, 3.1, 9800, 650, 8, 0, 'On hold', 14],
    ['J1015', 'Diamond pendant', 'Necklace', 'Diamond', '18K', 5.6, 0.3, 54000, 650, 8, 1, 'In stock', 198],
    ['J1016', 'Kids bangles (pair)', 'Bangle', 'Gold', '22K', 7.9, 0, 0, 550, 6, 2, 'Damaged', 88],
    ['J1017', '24K gold coin 10 g', 'Chain', 'Gold', '24K', 10, 0, 0, 90, 0, 0, 'In stock', 3],
    ['J1018', 'Antique choker', 'Necklace', 'Gold', '22K', 38.9, 2.2, 4100, 650, 8, 1, 'Sold', 27]
  ];
  const insItem = db.prepare(
    'INSERT INTO items (code, name, cat, metal, purity, gross, stone_wt, stone, making, wastage, branch, status, age, huid, quick, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)'
  );
  const insItemHist = db.prepare('INSERT INTO item_history (item_code, on_date, event, created_at) VALUES (?, ?, ?, ?)');
  itemsData.forEach(i => {
    const huid = 'H' + i[0].slice(1) + 'K' + (i[12] % 9) + 'Z';
    const photoPath = '/images/items/' + i[0] + '.jpg';
    insItem.run(i[0], i[1], i[2], i[3], i[4], i[5], i[6], i[7], i[8], i[9], i[10], i[11], i[12], huid, photoPath, ts);
    insItemHist.run(i[0], todayOffset(-i[12]), 'Added to stock at ' + BR[i[10]], ts);
  });

  const cats = ['Chain', 'Earrings', 'Necklace', 'Ring', 'Bangle', 'Earrings', 'Necklace', 'Silverware'];
  const invoicesData = [
    ['INV-2047', 0, 'C001', ['J1009'], 158240, 158240, 'UPI', 0, 'Paid'],
    ['INV-2046', 0, 'C004', [], 86400, 86400, 'Card', 0, 'Paid'],
    ['INV-2045', 0, 'C008', ['J1018'], 412300, 300000, 'Cash + UPI', 1, 'Pay later'],
    ['INV-2044', -1, 'C002', [], 64900, 64900, 'Cash', 1, 'Paid'],
    ['INV-2043', -1, 'C006', [], 231700, 231700, 'UPI', 0, 'Paid'],
    ['INV-2042', -3, 'C010', [], 48200, 30000, 'UPI', 2, 'Pay later'],
    ['INV-2041', -4, 'C003', [], 526000, 526000, 'Bank', 0, 'Paid'],
    ['INV-2040', -6, 'C005', [], 39800, 39800, 'Cash', 2, 'Paid']
  ];
  const insInv = db.prepare(
    'INSERT INTO invoices (no, date, cust, items_json, total, paid, mode, branch, status, agent, cat, salesperson, k_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)'
  );
  const salespeople = ['Deepa', 'Deepa', 'Vikram', 'Imran', 'Deepa', 'Asha', 'Vikram', 'Sunita'];
  invoicesData.forEach((v, idx) => {
    insInv.run(v[0], todayOffset(v[1]), v[2], JSON.stringify(v[3]), v[4], v[5], v[6], v[7], v[8], AGENTS[v[7]], cats[idx], salespeople[idx], ts);
  });

  const schemesData = [
    ['SC1', 'Swarna Nidhi 11+1', 'Gold saving', 5000, 11, '12th instalment paid by the store'],
    ['SC2', 'Gold Weight Saver', 'Gold saving', 10000, 12, 'No wastage on redemption'],
    ['SC3', 'Dhana Laxmi Deposit', 'Money saving', 3000, 10, '7% bonus at maturity']
  ];
  const insScheme = db.prepare('INSERT INTO schemes (id, name, type, monthly, tenure, bonus, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  schemesData.forEach(s => insScheme.run(s[0], s[1], s[2], s[3], s[4], s[5], ts));

  const enrollsData = [
    [1, 'C001', 'SC1', 7, 0, 0],
    [2, 'C004', 'SC1', 3, -4, 1],
    [3, 'C006', 'SC2', 10, 2, 0],
    [4, 'C002', 'SC3', 5, 0, 1],
    [5, 'C008', 'SC2', 12, 0, 2],
    [6, 'C010', 'SC1', 1, -9, 2],
    [7, 'C005', 'SC3', 8, 5, 0]
  ];
  const insEnroll = db.prepare('INSERT INTO enrolments (id, cust, scheme, paid, due, agent, status, grams_booked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  enrollsData.forEach(e => {
    const status = e[2] === 'SC2' && e[3] === 12 ? 'Matured' : 'Active';
    const sc = schemesData.find(s => s[0] === e[2]);
    const booked = sc[2] === 'Gold saving' ? +((e[3] * sc[3]) / 9030).toFixed(3) : 0;
    insEnroll.run(e[0], e[1], e[2], e[3], todayOffset(e[4]), AGENTS[e[5]], status, booked, ts);
  });

  const cashData = [
    [0, 'Sale INV-2047', 'UPI', 158240, 0, 'sale'],
    [0, 'Sale INV-2046', 'Card', 86400, 0, 'sale'],
    [0, 'Sale INV-2045 (part)', 'Cash', 300000, 0, 'sale'],
    [0, 'Scheme instalment · Lakshmi Rao', 'Cash', 5000, 0, 'scheme'],
    [0, 'Tea and refreshments', 'Cash', 0, 640, 'expense'],
    [0, 'Karigar payment · Mohan Works', 'Bank', 0, 18500, 'expense'],
    [-1, 'Sale INV-2044', 'Cash', 64900, 0, 'sale'],
    [-1, 'Electricity bill', 'Bank', 0, 12400, 'expense']
  ];
  const insCash = db.prepare('INSERT INTO cashbook (date, what, mode, in_amt, out_amt, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  cashData.forEach(c => insCash.run(todayOffset(c[0]), c[1], c[2], c[3], c[4], c[5], ts));

  const insMod = db.prepare('INSERT INTO module_entries (module_key, row_json, created_at) VALUES (?, ?, ?)');
  Object.entries(MODULE_DEFS).forEach(([k, def]) => {
    def.rows.forEach(r => insMod.run(k, JSON.stringify(r), ts));
  });

  const insKL = db.prepare('INSERT INTO karigar_ledger (job_no, karigar, work, purity, issued_g, fine_issued_g, received_g, loss_g, labour, due_date, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insKL.run('JW-204', 'Mohan Works', 'Bridal haram, antique finish', '22K', 104, 95.26, 0, 0, 18500, '22 Dec', 'In making', ts);
  insKL.run('JW-203', 'Salim Karigar', 'Bangle resizing × 6', '22K', 0, 0, 0, 0, 2400, '18 Dec', 'Quality check', ts);
  insKL.run('JW-202', 'Mohan Works', 'Custom nameplate pendant', '22K', 12, 10.99, 11.85, 0.15, 3200, '15 Dec', 'Received', ts);

  db.prepare('INSERT INTO audit_logs (actor, action, details, tone, created_at) VALUES (?, ?, ?, ?, ?)')
    .run('System', 'Database initialized', 'C&D Global Jewellery OS live database ready', 'ok', ts);

  seedStaffData(db, ts);
}

function resetDatabase() {
  const db = getDb();
  db.exec('BEGIN');
  try {
    db.exec(`
      DELETE FROM staff_commissions;
      DELETE FROM staff_attendance;
      DELETE FROM staff;
      DELETE FROM karigar_ledger;
      DELETE FROM audit_logs;
      DELETE FROM estimates;
      DELETE FROM customer_sessions;
      DELETE FROM module_entries;
      DELETE FROM held_bills;
      DELETE FROM receipts;
      DELETE FROM cashbook;
      DELETE FROM enrolments;
      DELETE FROM schemes;
      DELETE FROM invoices;
      DELETE FROM item_history;
      DELETE FROM items;
      DELETE FROM wallet_transactions;
      DELETE FROM customer_tasks;
      DELETE FROM customer_notes;
      DELETE FROM customers;
      DELETE FROM rate_history;
      DELETE FROM category_rules;
      DELETE FROM agents;
      DELETE FROM branches;
      DELETE FROM settings;
    `);
    seedAll(db);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = {
  MODULE_DEFS,
  getDb,
  resetDatabase
};
