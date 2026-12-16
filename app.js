'use strict';

/* ================= STATE & DEMO DATA ================= */
const DEFAULT_RATES = {
  g22: 8890,
  g18: 7275,
  g24: 9698,
  silver: 112,
  pt950: 3650,
  updated: '16.12.2026'
};

const CATEGORIES = [
  { id: 'gold', name: '22K Gold', img: './assets/temple-bangles.jpg' },
  { id: 'bridal', name: 'Bridal Sets', img: './assets/hero-kundan.jpg' },
  { id: 'diamond', name: 'Diamonds', img: './assets/diamond-choker.jpg' },
  { id: 'platinum', name: 'Platinum', img: './assets/platinum-rings.jpg' },
  { id: 'silver', name: '925 Silver', img: './assets/silver-pooja.jpg' }
];

const PRODUCTS = [
  {
    id: 'kj-101',
    name: 'Peacock Lakshmi Kundan Haram',
    cat: 'bridal',
    metal: '22',
    metalLabel: '22K BIS 916 Gold',
    weight: 68.5,
    vaPct: 14,
    stonePrice: 28000,
    tag: 'Signature Bridal',
    img: './assets/hero-kundan.jpg',
    desc: 'Handcrafted temple Nakshi work set with Kemp rubies, Burmese-style emeralds and South Sea pearl drops.'
  },
  {
    id: 'kj-102',
    name: 'Noor Solitaire & Baguette Diamond Choker',
    cat: 'diamond',
    metal: '18',
    metalLabel: '18K Gold · VVS-EF Diamonds',
    weight: 34.2,
    vaPct: 16,
    stonePrice: 185000,
    tag: 'IGI Certified',
    img: './assets/diamond-choker.jpg',
    desc: '4.15 ct natural VVS-EF diamonds in articulated 18K rose-white setting with matching drop earrings.'
  },
  {
    id: 'kj-103',
    name: 'Godavari Temple Kadas (Pair)',
    cat: 'gold',
    metal: '22',
    metalLabel: '22K Antique Gold',
    weight: 42.0,
    vaPct: 13,
    stonePrice: 9500,
    tag: 'Bestseller',
    img: './assets/temple-bangles.jpg',
    desc: 'Deep-carved Gajalakshmi motif kadas with screw-clasp hinge for heirloom strength and daily comfort.'
  },
  {
    id: 'kj-104',
    name: 'Eternal Duet Pt950 Couple Bands',
    cat: 'platinum',
    metal: 'PT',
    metalLabel: 'Pt950 Platinum · 0.35 ct',
    weight: 14.8,
    vaPct: 18,
    stonePrice: 42000,
    tag: 'PGI Certified',
    img: './assets/platinum-rings.jpg',
    desc: 'Satin-brushed interior comfort-fit Pt950 couple bands paired with a GIA-graded center solitaire.'
  },
  {
    id: 'kj-105',
    name: 'Kamakshi Nakshi Silver Pooja Deepam',
    cat: 'silver',
    metal: 'S',
    metalLabel: '925 Sterling Silver',
    weight: 480.0,
    vaPct: 22,
    stonePrice: 0,
    tag: 'Heirloom Silver',
    img: './assets/silver-pooja.jpg',
    desc: 'Heavy-gauge hand-chased Kamakshi prabhavali oil lamp crafted for gruhapravesham and wedding gifting.'
  },
  {
    id: 'kj-106',
    name: 'Rajahmundry Kemp Jhumka & Mattal Set',
    cat: 'gold',
    metal: '22',
    metalLabel: '22K BIS 916 Gold',
    weight: 26.4,
    vaPct: 12,
    stonePrice: 4500,
    tag: 'Heritage',
    img: './assets/temple-bangles.jpg',
    desc: 'Classic bell-domed temple jhumkas fringed with natural freshwater pearls and detachable ear chains.'
  },
  {
    id: 'kj-107',
    name: 'Apsara Uncut Polki Bridal Choker',
    cat: 'bridal',
    metal: '22',
    metalLabel: '22K Gold · Uncut Polki',
    weight: 54.0,
    vaPct: 15,
    stonePrice: 96000,
    tag: 'Bridal Trousseau',
    img: './assets/hero-kundan.jpg',
    desc: 'Meenakari-backed bridal choker finished with emerald beads and adjustable zari tassel.'
  },
  {
    id: 'kj-108',
    name: 'Tara Halo Diamond Studs & Pendant',
    cat: 'diamond',
    metal: '18',
    metalLabel: '18K Gold · 1.20 ct',
    weight: 8.6,
    vaPct: 14,
    stonePrice: 74000,
    tag: 'Everyday Luxury',
    img: './assets/diamond-choker.jpg',
    desc: 'Micro-pavé diamond cluster designed for effortless transition from office wear to evening celebrations.'
  },
  {
    id: 'kj-109',
    name: 'Kalyani Silver Thali & Kalash Set',
    cat: 'silver',
    metal: 'S',
    metalLabel: '925 Hallmark Silver',
    weight: 620.0,
    vaPct: 20,
    stonePrice: 0,
    tag: 'Gift Set',
    img: './assets/silver-pooja.jpg',
    desc: 'Complete ceremonial thali, kalash and panchapatra ensemble presented in an emerald velvet keepsake box.'
  },
  {
    id: 'kj-110',
    name: 'Vows Pt950 Solitaire Engagement Ring',
    cat: 'platinum',
    metal: 'PT',
    metalLabel: 'Pt950 Platinum · 0.52 ct',
    weight: 6.2,
    vaPct: 18,
    stonePrice: 68000,
    tag: 'New Arrival',
    img: './assets/platinum-rings.jpg',
    desc: 'Four-prong cathedral mount in pure Pt950 platinum showcasing an EF-VVS1 round brilliant diamond.'
  },
  {
    id: 'kj-111',
    name: 'Aurelia Pt950 Beveled Link Bracelet',
    cat: 'platinum',
    metal: 'PT',
    metalLabel: 'Pt950 Platinum',
    weight: 28.5,
    vaPct: 16,
    stonePrice: 0,
    tag: 'Men’s Platinum',
    img: './assets/platinum-bracelet.jpg',
    desc: 'Precision-milled beveled link Pt950 bracelet with concealed double-safety box clasp.'
  },
  {
    id: 'kj-112',
    name: 'Serene Pt950 Diamond Bar Pendant',
    cat: 'platinum',
    metal: 'PT',
    metalLabel: 'Pt950 Platinum · 0.40 ct',
    weight: 9.4,
    vaPct: 18,
    stonePrice: 54000,
    tag: 'PGI Certified',
    img: './assets/platinum-bracelet.jpg',
    desc: 'Channel-set natural EF-VVS diamonds suspended on an 18-inch Pt950 wheat chain.'
  },
  {
    id: 'kj-113',
    name: 'Godavari 925 Bridal Ghungroo Payal',
    cat: 'silver',
    metal: 'S',
    metalLabel: '925 Sterling Silver',
    weight: 145.0,
    vaPct: 24,
    stonePrice: 0,
    tag: 'Bridal Silver',
    img: './assets/silver-payal.jpg',
    desc: 'Hand-braided bridal anklets finished with soft-chiming traditional ghungroo bells.'
  },
  {
    id: 'kj-114',
    name: 'Nakshatra Antique 925 Silver Cuff',
    cat: 'silver',
    metal: 'S',
    metalLabel: '925 Oxidised Silver',
    weight: 78.0,
    vaPct: 22,
    stonePrice: 3200,
    tag: 'Artisan Silver',
    img: './assets/silver-payal.jpg',
    desc: 'Repoussé antique silver cuff bangle crafted in-house for festive and everyday heirloom wear.'
  }
];

const REVIEWS = [
  { text: 'Bought my daughter’s entire bridal haram and vaddanam here. Purity testing on our old gold was done right in front of us with zero hidden deductions.', name: 'Padmavathi & Subba Rao', city: 'Rajamahendravaram', tag: 'Bridal Purchase' },
  { text: 'Our family has trusted Kalepalli Jewellers for three generations. Their Swarna Nidhi plan made our anniversary diamond choker effortless.', name: 'Srinivas Chakravarthy', city: 'Kakinada', tag: 'Swarna Nidhi Member' },
  { text: 'Transparent 916 HUID billing and genuinely patient karigars who customized our temple bangles to exact wrist sizing within five days.', name: 'Dr. Ananya Varma', city: 'Visakhapatnam', tag: 'Custom Order' },
  { text: 'The video shopping concierge helped us shortlist Pt950 couple bands while we were in Hyderabad and reserved them for pickup.', name: 'Karthik & Meghana', city: 'Hyderabad', tag: 'Platinum Collection' }
];

const IG_POSTS = [
  { img: './assets/hero-kundan.jpg', alt: 'Peacock Lakshmi Kundan bridal showcase' },
  { img: './assets/diamond-choker.jpg', alt: 'Certified diamond choker set' },
  { img: './assets/temple-bangles.jpg', alt: 'Antique 22K temple kadas' },
  { img: './assets/karigar-story.jpg', alt: 'Master karigar bench work' },
  { img: './assets/platinum-rings.jpg', alt: 'Pt950 couple bands & solitaire' },
  { img: './assets/silver-pooja.jpg', alt: '925 silver Nakshi pooja set' }
];

const PAGES = {
  shop: { c: 'Collections', t: 'Fine Jewellery Collection', s: 'BIS 916 hallmarked gold, IGI diamonds, Pt950 platinum & pure silver — live-priced.' },
  rates: { c: 'Gold Rate', t: 'Live Gold & Silver Rates', s: 'Updated showroom rates in Rajamahendravaram with an instant price estimator.' },
  schemes: { c: 'Schemes', t: 'Gold Savings Schemes', s: 'Plan your next celebration or bridal trousseau with monthly convenience.' },
  story: { c: 'Our Story', t: 'A Century of Craftsmanship', s: 'Four generations of karigari, purity and family trust since 1926.' },
  visit: { c: 'Visit Us', t: 'Rajamahendravaram Flagship', s: 'Book a private bridal consultation, old-gold valuation or video call.' },
  account: { c: 'My Account', t: 'Patron & Showroom Portal', s: 'Track your Swarna Nidhi instalments, saved wishlist or manage live store rates.' }
};

/* ================= HELPERS & PERSISTENCE ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');

const loadJSON = (k, fallback) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const saveJSON = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
};

const state = {
  rates: loadJSON('kj_rates', { ...DEFAULT_RATES }),
  wish: loadJSON('kj_wish', ['kj-101']),
  cart: loadJSON('kj_cart', [{ id: 'kj-103', qty: 1 }]),
  user: loadJSON('kj_user', null),
  appts: loadJSON('kj_appts', [
    { name: 'Rama Lakshmi', phone: '+91 98481 22310', type: 'Bridal Trousseau Consultation', date: '2026-12-18', notes: 'Looking for 50g Lakshmi haram' },
    { name: 'Venkatesh Gupta', phone: '+91 99120 44819', type: 'Old Gold Exchange Valuation', date: '2026-12-17', notes: '35g 22K bangles exchange' }
  ]),
  schemePaid: Number(localStorage.getItem('kj_sn_paid') || 8),
  filter: 'all',
  query: '',
  route: 'home',
  slide: 0,
  drawerMode: 'cart'
};

function rateForMetal(metal) {
  if (metal === '22') return state.rates.g22;
  if (metal === '18') return state.rates.g18;
  if (metal === 'S') return state.rates.silver;
  if (metal === 'PT') return state.rates.pt950;
  return state.rates.g22;
}

function priceBreakdown(p) {
  const rate = rateForMetal(p.metal);
  const metalVal = p.weight * rate;
  const making = metalVal * (p.vaPct / 100);
  const subtotal = metalVal + making + p.stonePrice;
  const gst = subtotal * 0.03;
  return { rate, metalVal, making, stone: p.stonePrice, gst, total: Math.round(subtotal + gst) };
}

let toastTimer;
function showToast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 3000);
}

/* ================= TICKER & LIVE RATES ================= */
function renderRates() {
  const r = state.rates;
  const items = [
    `<b>22K GOLD (916)</b> ${inr(r.g22)}/g`,
    `<b>24K GOLD (999)</b> ${inr(r.g24)}/g`,
    `<b>18K GOLD</b> ${inr(r.g18)}/g`,
    `<b>SILVER (925/999)</b> ${inr(r.silver)}/g`,
    `<b>PLATINUM (Pt950)</b> ${inr(r.pt950)}/g`,
    `<b>BIS 916 HUID</b> Certified Purity`,
    `<b>RAJAMAHENDRAVARAM</b> Updated ${r.updated}`
  ];
  const row = items.map(t => `<span>${t} <i>✦</i></span>`).join('');
  $('#tick').innerHTML = row + row;

  $('#r22').textContent = inr(r.g22);
  $('#r18').textContent = inr(r.g18);
  $('#rS').textContent = inr(r.silver);
  $('#rateDate').textContent = `Updated ${r.updated} · Rajamahendravaram · per gram`;

  calcPrice();
  calcScheme();
  renderProducts();
}

function calcPrice() {
  const metal = $('#cM').value;
  const weight = Math.max(0, parseFloat($('#cW').value) || 0);
  const va = parseFloat($('#cV').value) || 12;
  $('#cVv').textContent = va;

  const mv = weight * rateForMetal(metal);
  const vaAmt = mv * (va / 100);
  const gst = (mv + vaAmt) * 0.03;
  const tot = mv + vaAmt + gst;

  $('#o1').textContent = inr(mv);
  $('#o2').textContent = inr(vaAmt);
  $('#o3').textContent = inr(gst);
  $('#o4').textContent = inr(tot);
}

function calcScheme() {
  const monthly = parseFloat($('#sA').value) || 5000;
  const paid = monthly * 11;
  const bonus = monthly;
  const totalVal = paid + bonus;
  const grams = totalVal / state.rates.g22;

  $('#sAv').textContent = `${inr(monthly)} / month`;
  $('#s1').textContent = inr(paid);
  $('#s2').textContent = `+ ${inr(bonus)}`;
  $('#s3').textContent = inr(totalVal);
  $('#s4').textContent = `${grams.toFixed(2)} g`;
}

/* ================= HERO CAROUSEL ================= */
let slideTimer;
function initHero() {
  const slidesEl = $('#slides');
  const total = $$('.slide', slidesEl).length;
  const dotsEl = $('#dots');
  dotsEl.innerHTML = Array.from({ length: total }, (_, i) => `<button class="dot${i === 0 ? ' on' : ''}" aria-label="Slide ${i + 1}" data-slide="${i}"></button>`).join('');

  const go = idx => {
    state.slide = (idx + total) % total;
    slidesEl.style.transform = `translateX(-${state.slide * 100}%)`;
    $$('.dot', dotsEl).forEach((d, i) => d.classList.toggle('on', i === state.slide));
    $('#heroNav').classList.toggle('s3-active', state.slide === 2);
  };

  $('#prev').addEventListener('click', () => go(state.slide - 1));
  $('#next').addEventListener('click', () => go(state.slide + 1));
  dotsEl.addEventListener('click', e => {
    const btn = e.target.closest('[data-slide]');
    if (btn) go(Number(btn.dataset.slide));
  });

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion) {
    const start = () => { slideTimer = setInterval(() => go(state.slide + 1), 6000); };
    start();
    $('.hero').addEventListener('mouseenter', () => clearInterval(slideTimer));
    $('.hero').addEventListener('mouseleave', start);
  }
}

/* ================= CATALOG, CATEGORIES & SEARCH ================= */
function renderCategories() {
  $('#cats').innerHTML = CATEGORIES.map(c => `
    <a class="cat" href="#/shop" data-f="${c.id}">
      <div class="ring"><img src="${c.img}" alt="${c.name}" loading="lazy"></div>
      <span>${c.name}</span>
    </a>
  `).join('');
}

function renderTabs() {
  const tabs = [
    { id: 'all', label: 'All Pieces' },
    { id: 'gold', label: '22K Gold' },
    { id: 'bridal', label: 'Bridal' },
    { id: 'diamond', label: 'Diamond' },
    { id: 'platinum', label: 'Platinum' },
    { id: 'silver', label: 'Silver' }
  ];
  $('#tabs').innerHTML = tabs.map(t => `<button class="tab${state.filter === t.id ? ' on' : ''}" data-tab="${t.id}">${t.label}</button>`).join('');
}

function renderProducts() {
  let list = PRODUCTS.filter(p => state.filter === 'all' || p.cat === state.filter);
  if (state.query) {
    const q = state.query.toLowerCase();
    list = list.filter(p => (p.name + ' ' + p.cat + ' ' + p.metalLabel + ' ' + p.tag + ' ' + p.desc).toLowerCase().includes(q));
  }
  const onHome = state.route === 'home' && !state.query;
  const shown = onHome ? list.slice(0, 12) : list;
  $('#viewAll').hidden = !onHome;

  if (!shown.length) {
    $('#grid').innerHTML = `<div class="empty">No jewellery matched "${state.query}". <button class="btn btn-green" style="margin-top:12px" id="clearSearchBtn">Show all pieces</button></div>`;
    return;
  }

  $('#grid').innerHTML = shown.map(p => {
    const pr = priceBreakdown(p);
    const wished = state.wish.includes(p.id);
    return `
      <article class="card">
        <div class="ph" data-qv="${p.id}">
          <span class="tag">${p.tag}</span>
          <button class="heart${wished ? ' on' : ''}" data-wish="${p.id}" aria-label="${wished ? 'Remove from wishlist' : 'Save to wishlist'}">
            <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>
          </button>
          <img src="${p.img}" alt="${p.name}" loading="lazy">
          <div class="qv">Quick View</div>
        </div>
        <div class="bd">
          <span class="ct">${p.metalLabel}</span>
          <h3>${p.name}</h3>
          <div class="meta">${p.weight.toFixed(1)} g · VA ${p.vaPct}%</div>
          <div class="pr">${inr(pr.total)} <small>incl. 3% GST</small></div>
          <button class="add" data-add="${p.id}">Add to bag</button>
        </div>
      </article>
    `;
  }).join('');
}

function openQuickView(id) {
  const p = PRODUCTS.find(x => x.id === id);
  if (!p) return;
  const b = priceBreakdown(p);
  const wished = state.wish.includes(p.id);

  $('#mImg').src = p.img;
  $('#mImg').alt = p.name;
  $('#mInfo').innerHTML = `
    <span class="eyebrow">${p.metalLabel}</span>
    <h3 id="mTitle">${p.name}</h3>
    <p style="font-size:14px;color:var(--mut)">${p.desc}</p>
    <table>
      <tr><td>Gross / Net Weight</td><td>${p.weight.toFixed(2)} g</td></tr>
      <tr><td>Metal Rate</td><td>${inr(b.rate)} / g</td></tr>
      <tr><td>Metal Value</td><td>${inr(b.metalVal)}</td></tr>
      <tr><td>Value Addition (${p.vaPct}%)</td><td>${inr(b.making)}</td></tr>
      ${b.stone ? `<tr><td>Diamond / Stone Value</td><td>${inr(b.stone)}</td></tr>` : ''}
      <tr><td>GST (3%)</td><td>${inr(b.gst)}</td></tr>
      <tr style="font-weight:600;color:var(--g);font-size:16px"><td>Estimated Price</td><td>${inr(b.total)}</td></tr>
    </table>
    <button class="btn btn-green" data-add="${p.id}">Add to bag</button>
    <button class="btn btn-gold" data-wish="${p.id}">${wished ? 'Saved in wishlist' : 'Save to wishlist'}</button>
  `;
  $('#modal').classList.add('on');
  $('#ov').classList.add('on');
}

/* ================= WISHLIST & BAG DRAWERS ================= */
function updateBadges() {
  const cartQty = state.cart.reduce((s, x) => s + x.qty, 0);
  $('#cC').textContent = cartQty || '';
  $('#mCc').textContent = cartQty || '';
  $('#wC').textContent = state.wish.length || '';
}

function toggleWish(id) {
  const idx = state.wish.indexOf(id);
  if (idx >= 0) {
    state.wish.splice(idx, 1);
    showToast('Removed from wishlist');
  } else {
    state.wish.push(id);
    showToast('Saved to wishlist');
  }
  saveJSON('kj_wish', state.wish);
  updateBadges();
  renderProducts();
  if ($('#modal').classList.contains('on')) openQuickView(id);
  if ($('#drawer').classList.contains('on') && state.drawerMode === 'wish') openDrawer('wish');
}

function addToCart(id) {
  const item = state.cart.find(x => x.id === id);
  if (item) item.qty += 1;
  else state.cart.push({ id, qty: 1 });
  saveJSON('kj_cart', state.cart);
  updateBadges();
  const p = PRODUCTS.find(x => x.id === id);
  showToast(`${p ? p.name : 'Piece'} added to bag`);
}

function openDrawer(mode) {
  state.drawerMode = mode;
  const body = $('#dBody');
  const foot = $('#dFoot');

  if (mode === 'wish') {
    $('#dTitle').textContent = `Wishlist (${state.wish.length})`;
    const items = state.wish.map(id => PRODUCTS.find(p => p.id === id)).filter(Boolean);
    if (!items.length) {
      body.innerHTML = `<p style="padding:30px 0;color:var(--mut);text-align:center">Your wishlist is empty. Tap the heart icon on any piece to save it for your showroom visit.</p>`;
      foot.innerHTML = `<a class="btn btn-green" href="#/shop" id="dBrowseBtn">Browse jewellery</a>`;
    } else {
      body.innerHTML = items.map(p => {
        const b = priceBreakdown(p);
        return `
          <div class="li">
            <img src="${p.img}" alt="${p.name}">
            <div>
              <h4>${p.name}</h4>
              <small>${p.weight.toFixed(1)} g · ${inr(b.total)}</small>
              <button class="rm" data-wish="${p.id}">Remove</button>
            </div>
            <button class="btn btn-green" style="min-height:36px;padding:6px 12px;font-size:11px" data-add="${p.id}">Add</button>
          </div>
        `;
      }).join('');
      foot.innerHTML = `<a class="btn btn-gold" href="#/visit" id="dVisitBtn">Book showroom viewing</a>`;
    }
  } else {
    const count = state.cart.reduce((s, x) => s + x.qty, 0);
    $('#dTitle').textContent = `Shopping Bag (${count})`;
    const lines = state.cart.map(c => ({ ...c, p: PRODUCTS.find(p => p.id === c.id) })).filter(x => x.p);
    if (!lines.length) {
      body.innerHTML = `<p style="padding:30px 0;color:var(--mut);text-align:center">Your bag is empty. Add pieces to estimate your total or reserve them at our showroom.</p>`;
      foot.innerHTML = `<a class="btn btn-green" href="#/shop" id="dBrowseBtn">Explore collections</a>`;
    } else {
      let grand = 0;
      body.innerHTML = lines.map(({ p, qty }) => {
        const lineTotal = priceBreakdown(p).total * qty;
        grand += lineTotal;
        return `
          <div class="li">
            <img src="${p.img}" alt="${p.name}">
            <div>
              <h4>${p.name}</h4>
              <small>${p.weight.toFixed(1)} g × ${qty} · <b>${inr(lineTotal)}</b></small>
              <button class="rm" data-rmcart="${p.id}">Remove</button>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <button style="width:28px;height:28px;border:1px solid var(--line)" data-qty="${p.id}:-1" aria-label="Decrease">−</button>
              <span class="num">${qty}</span>
              <button style="width:28px;height:28px;border:1px solid var(--line)" data-qty="${p.id}:1" aria-label="Increase">+</button>
            </div>
          </div>
        `;
      }).join('');
      foot.innerHTML = `
        <div class="out t" style="padding-top:0"><span>Estimated Total</span><span>${inr(grand)}</span></div>
        <button class="btn btn-gold" id="reserveBagBtn">Reserve for showroom pickup</button>
      `;
    }
  }

  $('#drawer').classList.add('on');
  $('#ov').classList.add('on');
}

function closeOverlays() {
  $('#drawer').classList.remove('on');
  $('#modal').classList.remove('on');
  $('#ov').classList.remove('on');
  $('#searchBox').classList.remove('on');
}

/* ================= REVIEWS & SOCIAL ================= */
function renderReviewsAndSocial() {
  $('#revs').innerHTML = REVIEWS.map(r => `
    <article class="rev">
      <span class="smp">${r.tag}</span>
      <p>${r.text}</p>
      <div class="who">
        <div class="av" aria-hidden="true">${r.name[0]}</div>
        <div><b>${r.name}</b><small>${r.city}</small></div>
      </div>
    </article>
  `).join('');

  $('#ig').innerHTML = IG_POSTS.map(p => `<a href="#/shop"><img src="${p.img}" alt="${p.alt}" loading="lazy"></a>`).join('');
}

/* ================= ACCOUNT PORTAL ================= */
function renderAccount() {
  const root = $('#accRoot');
  if (!state.user) {
    root.innerHTML = `
      <div class="login">
        <div class="login-art">
          <img src="./assets/logo.png" alt="Kalepalli Jewellers logo">
          <span class="eyebrow">Kalepalli Patron Portal</span>
          <h2>Swarna Nidhi &amp; Showroom</h2>
          <p>Sign in with one click using the demo profiles below to inspect scheme passbooks or edit live showroom rates.</p>
        </div>
        <div class="login-f">
          <span class="eyebrow">Sign in</span>
          <h3>Welcome back</h3>
          <form id="loginForm">
            <div class="f"><label for="lPhone">Mobile Number</label><input id="lPhone" type="tel" placeholder="+91 98480 19260" required></div>
            <button class="btn btn-green" type="submit" style="width:100%">Continue as Demo Patron</button>
          </form>
          <div class="demo-l">
            <b>Instant Demo Logins</b>
            <button class="dl" id="demoCustomer">
              <div><span>Lakshmi Narayana</span><small style="display:block">Swarna Nidhi Member · 8/11 Months Paid</small></div>
              <span>Sign in →</span>
            </button>
            <button class="dl" id="demoOwner">
              <div><span>Showroom Owner Console</span><small style="display:block">Update Live Rates &amp; View Appointments</small></div>
              <span>Sign in →</span>
            </button>
          </div>
        </div>
      </div>
    `;
    return;
  }

  if (state.user.role === 'owner') {
    const r = state.rates;
    root.innerHTML = `
      <div class="dash-h">
        <div>
          <h2>Showroom Owner Console</h2>
          <p>Live rate edits update the ticker, estimator, scheme gold weights and every piece across the storefront.</p>
        </div>
        <button class="btn btn-green" id="logoutBtn">Sign out</button>
      </div>
      <div class="stats">
        <div class="stat"><b>${inr(r.g22)}</b><span>22K Gold / g</span></div>
        <div class="stat"><b>${inr(r.g18)}</b><span>18K Gold / g</span></div>
        <div class="stat"><b>${inr(r.silver)}</b><span>Silver / g</span></div>
        <div class="stat"><b>${state.appts.length}</b><span>Showroom Enquiries</span></div>
      </div>
      <div class="dgrid">
        <div class="panel">
          <h3>Update Today's Metal Rates</h3>
          <form id="rateUpdateForm">
            <div class="rate-ed">
              <div><label for="ed22">22K / g</label><input id="ed22" type="number" value="${r.g22}" required></div>
              <div><label for="ed18">18K / g</label><input id="ed18" type="number" value="${r.g18}" required></div>
              <div><label for="edS">Silver / g</label><input id="edS" type="number" value="${r.silver}" required></div>
            </div>
            <button class="btn btn-gold" type="submit" style="width:100%">Publish live rates</button>
          </form>
        </div>
        <div class="panel">
          <h3>Recent Appointments &amp; Enquiries</h3>
          ${state.appts.map(a => `
            <div class="rowi">
              <div><b>${a.name}</b> <small>${a.type} · ${a.date || 'Flexible'} · ${a.phone}</small><small>${a.notes || ''}</small></div>
              <span class="pill w">Pending</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    return;
  }

  // Customer dashboard
  const paid = state.schemePaid;
  const pct = Math.min(100, Math.round((paid / 11) * 100));
  const totalDeposited = paid * 5000;
  root.innerHTML = `
    <div class="dash-h">
      <div>
        <h2>Namaste, ${state.user.name}</h2>
        <p>Passbook #KJ-SN-1926 · Rajamahendravaram Flagship</p>
      </div>
      <button class="btn btn-green" id="logoutBtn">Sign out</button>
    </div>
    <div class="stats">
      <div class="stat"><b>${paid} / 11</b><span>Swarna Nidhi Months</span></div>
      <div class="stat"><b>${inr(totalDeposited)}</b><span>Total Paid</span></div>
      <div class="stat"><b>${(totalDeposited / state.rates.g22).toFixed(2)} g</b><span>22K Equivalent</span></div>
      <div class="stat"><b>${state.wish.length}</b><span>Saved Wishlist Pieces</span></div>
    </div>
    <div class="dgrid">
      <div class="panel">
        <h3>Swarna Nidhi Passbook (₹5,000 / mo)</h3>
        <p style="font-size:14px;color:var(--mut)">${paid >= 11 ? 'Matured! Eligible for ₹5,000 bonus + ₹60,000 total redemption.' : `${11 - paid} monthly instalments remaining for maturity bonus.`}</p>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--mut);margin-bottom:14px"><span>Paid: ${inr(totalDeposited)}</span><span>Maturity Value: ₹60,000</span></div>
        ${paid < 11 ? `<button class="btn btn-gold" id="payInstBtn" style="width:100%">Record Demo Instalment #${paid + 1} (₹5,000)</button>` : `<a class="btn btn-green" href="#/shop" style="width:100%">Redeem on Jewellery</a>`}
      </div>
      <div class="panel">
        <h3>Recent Showroom Bills</h3>
        <div class="rowi"><div><b>Peacock Lakshmi Jhumka (18.2 g)</b><small>Invoice #KJ-4419 · 14 Oct 2026 · HUID Verified</small></div><span class="pill">Delivered</span></div>
        <div class="rowi"><div><b>925 Silver Pooja Thali (420 g)</b><small>Invoice #KJ-3892 · 02 Aug 2026</small></div><span class="pill">Delivered</span></div>
      </div>
    </div>
  `;
}

/* ================= AI CONCIERGE ("KALA") ================= */
function initBot() {
  const msgs = $('#botMsgs');
  const addMsg = (text, who, html = false) => {
    const div = document.createElement('div');
    div.className = `msg ${who}`;
    if (html) div.innerHTML = text;
    else div.textContent = text;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
  };

  const reply = q => {
    const s = q.toLowerCase();
    const r = state.rates;
    if (s.includes('rate') || s.includes('gold') || s.includes('price') || s.includes('silver')) {
      return `Today's Rajamahendravaram rates:\n• 22K Gold: ${inr(r.g22)}/g\n• 18K Gold: ${inr(r.g18)}/g\n• Silver: ${inr(r.silver)}/g\n• Pt950 Platinum: ${inr(r.pt950)}/g\n\nYou can also calculate exact jewellery estimates in <a href="#/rates">Gold Rate & Estimator</a>.`;
    }
    if (s.includes('scheme') || s.includes('nidhi') || s.includes('vriddhi') || s.includes('save')) {
      return `We offer two popular monthly plans starting at ₹2,000/month:\n• <b>Swarna Nidhi</b> (11 months + up to 1 month bonus)\n• <b>Swarna Vriddhi</b> (books gold weight each month)\n\nTry the <a href="#/schemes">Scheme Calculator</a> to preview maturity value.`;
    }
    if (s.includes('bridal') || s.includes('wedding') || s.includes('haram') || s.includes('choker')) {
      return `Our bridal trunk features 22K Peacock Lakshmi Kundan Harams, Uncut Polki sets, and IGI-certified Diamond Chokers. Browse <a href="#/shop" data-f="bridal">Bridal Jewellery</a> or <a href="#/visit">book a private trousseau viewing</a>.`;
    }
    if (s.includes('lakh') || s.includes('budget') || s.includes('gift') || s.includes('silver') || s.includes('platinum')) {
      const under1L = PRODUCTS.filter(p => priceBreakdown(p).total <= 100000);
      return `Pieces currently under ₹1,00,000:\n${under1L.map(p => `• ${p.name} (${inr(priceBreakdown(p).total)})`).join('\n')}\n\nExplore them in <a href="#/shop">Collections</a>.`;
    }
    if (s.includes('time') || s.includes('hour') || s.includes('address') || s.includes('where') || s.includes('location')) {
      return `We are on Main Road, near Kotipalli Bus Stand, Rajamahendravaram. Open daily 10:30 AM – 8:30 PM. <a href="#/visit">Book a store visit or video call</a>.`;
    }
    return `I can help with today's live gold & silver rates, bridal & diamond pieces, Swarna Nidhi savings plans, or booking a store/video appointment. Try one of the quick options above!`;
  };

  addMsg('Namaste! I am Kala, your Kalepalli Jewellers concierge. How may I assist you today?', 'b');
  const chips = document.createElement('div');
  chips.className = 'chips';
  chips.innerHTML = [
    "Today's 22K rate",
    'Bridal sets',
    'Swarna Nidhi scheme',
    'Pieces under ₹1 Lakh',
    'Store hours & address'
  ].map(c => `<button class="chip" type="button">${c}</button>`).join('');
  msgs.appendChild(chips);

  const handleQuery = text => {
    addMsg(text, 'u');
    setTimeout(() => addMsg(reply(text), 'b', true), 260);
  };

  chips.addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (c) handleQuery(c.textContent);
  });

  $('#botForm').addEventListener('submit', e => {
    e.preventDefault();
    const val = $('#botIn').value.trim();
    if (!val) return;
    $('#botIn').value = '';
    handleQuery(val);
  });

  $('#botOpen').addEventListener('click', () => $('#bot').classList.toggle('on'));
  $('#botClose').addEventListener('click', () => $('#bot').classList.remove('on'));
}

/* ================= ROUTER & EVENTS ================= */
function navigate(routeName) {
  const page = PAGES[routeName] ? routeName : 'home';
  state.route = page;
  document.body.setAttribute('data-cur', page);

  $$('main [data-p]').forEach(el => {
    const pages = el.getAttribute('data-p').split(' ');
    el.hidden = !pages.includes(page);
  });

  const ph = $('#phead');
  if (page === 'home') {
    ph.hidden = true;
  } else {
    ph.hidden = false;
    $('#phC').textContent = PAGES[page].c;
    $('#phT').textContent = PAGES[page].t;
    $('#phS').textContent = PAGES[page].s;
  }

  $$('nav.main a[href^="#/"], .mnav a[href^="#/"]').forEach(a => {
    const target = a.getAttribute('href').replace('#/', '');
    a.classList.toggle('act', target === page || (page === 'shop' && a.dataset.f === 'all'));
  });

  $('#nav').classList.remove('on');
  $('#bMenu').setAttribute('aria-expanded', 'false');
  renderProducts();
  if (page === 'account') renderAccount();
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

function syncRoute() {
  const hash = location.hash.replace('#/', '') || 'home';
  navigate(hash);
}

function bindEvents() {
  window.addEventListener('hashchange', syncRoute);

  $('#bMenu').addEventListener('click', () => {
    const on = $('#nav').classList.toggle('on');
    $('#bMenu').setAttribute('aria-expanded', String(on));
  });

  $('#bSearch').addEventListener('click', () => {
    $('#searchBox').classList.add('on');
    $('#sInput').focus();
  });
  $('#sClose').addEventListener('click', () => {
    $('#searchBox').classList.remove('on');
  });
  $('#sInput').addEventListener('input', e => {
    state.query = e.target.value.trim();
    if (state.route !== 'shop' && state.query) location.hash = '#/shop';
    else renderProducts();
  });

  $('#bWish').addEventListener('click', () => openDrawer('wish'));
  $('#bCart').addEventListener('click', () => openDrawer('cart'));
  $('#mCart').addEventListener('click', () => openDrawer('cart'));
  $('#dClose').addEventListener('click', closeOverlays);
  $('#mClose').addEventListener('click', closeOverlays);
  $('#ov').addEventListener('click', closeOverlays);

  $('#cM').addEventListener('change', calcPrice);
  $('#cW').addEventListener('input', calcPrice);
  $('#cV').addEventListener('input', calcPrice);
  $('#sA').addEventListener('input', calcScheme);

  $('#bVideoCall').addEventListener('click', () => {
    $('#vT').value = 'Gold & Diamond Jewellery';
    $('#vM').value = 'Please schedule a live WhatsApp video shopping session.';
    $('#vN').focus();
    showToast('Fill your name & phone to confirm the video call');
  });

  $('#visitForm').addEventListener('submit', e => {
    e.preventDefault();
    state.appts.unshift({
      name: $('#vN').value.trim(),
      phone: $('#vP').value.trim(),
      type: $('#vT').value,
      date: $('#vD').value || 'Flexible',
      notes: $('#vM').value.trim()
    });
    saveJSON('kj_appts', state.appts);
    e.target.reset();
    showToast('Showroom appointment confirmed! Our concierge will call shortly.');
  });

  document.addEventListener('click', e => {
    const filterLink = e.target.closest('[data-f]');
    if (filterLink) {
      state.filter = filterLink.dataset.f;
      state.query = '';
      $('#sInput').value = '';
      renderTabs();
      renderProducts();
    }

    const tab = e.target.closest('[data-tab]');
    if (tab) {
      state.filter = tab.dataset.tab;
      renderTabs();
      renderProducts();
    }

    const qv = e.target.closest('[data-qv]');
    if (qv && !e.target.closest('[data-wish]')) {
      openQuickView(qv.dataset.qv);
    }

    const wishBtn = e.target.closest('[data-wish]');
    if (wishBtn) {
      e.stopPropagation();
      toggleWish(wishBtn.dataset.wish);
    }

    const addBtn = e.target.closest('[data-add]');
    if (addBtn) {
      addToCart(addBtn.dataset.add);
    }

    const rmCart = e.target.closest('[data-rmcart]');
    if (rmCart) {
      state.cart = state.cart.filter(x => x.id !== rmCart.dataset.rmcart);
      saveJSON('kj_cart', state.cart);
      updateBadges();
      openDrawer('cart');
    }

    const qtyBtn = e.target.closest('[data-qty]');
    if (qtyBtn) {
      const [id, delta] = qtyBtn.dataset.qty.split(':');
      const item = state.cart.find(x => x.id === id);
      if (item) {
        item.qty += Number(delta);
        if (item.qty <= 0) state.cart = state.cart.filter(x => x.id !== id);
        saveJSON('kj_cart', state.cart);
        updateBadges();
        openDrawer('cart');
      }
    }

    if (e.target.id === 'reserveBagBtn') {
      showToast('Pieces reserved for 24h showroom viewing in Rajamahendravaram!');
      closeOverlays();
    }

    if (e.target.id === 'dBrowseBtn' || e.target.id === 'dVisitBtn') {
      closeOverlays();
    }

    if (e.target.id === 'clearSearchBtn') {
      state.query = '';
      state.filter = 'all';
      $('#sInput').value = '';
      renderTabs();
      renderProducts();
    }

    const enqBtn = e.target.closest('[data-enq]');
    if (enqBtn) {
      location.hash = '#/visit';
      setTimeout(() => {
        $('#vT').value = 'Swarna Nidhi / Vriddhi Scheme';
        $('#vM').value = `Interested in ${enqBtn.dataset.enq} (${$('#sAv').textContent || '₹5,000 / month'}).`;
        $('#vN').focus();
      }, 60);
    }

    if (e.target.closest('#demoCustomer')) {
      state.user = { role: 'customer', name: 'Lakshmi Narayana' };
      saveJSON('kj_user', state.user);
      renderAccount();
      showToast('Signed in as Lakshmi Narayana (Demo Patron)');
    }

    if (e.target.closest('#demoOwner')) {
      state.user = { role: 'owner', name: 'Kalepalli Owner' };
      saveJSON('kj_user', state.user);
      renderAccount();
      showToast('Signed in to Showroom Owner Console');
    }

    if (e.target.id === 'logoutBtn') {
      state.user = null;
      saveJSON('kj_user', null);
      renderAccount();
    }

    if (e.target.id === 'payInstBtn') {
      state.schemePaid = Math.min(11, state.schemePaid + 1);
      localStorage.setItem('kj_sn_paid', String(state.schemePaid));
      renderAccount();
      showToast(`Demo instalment #${state.schemePaid} recorded!`);
    }
  });

  document.addEventListener('submit', e => {
    if (e.target.id === 'loginForm') {
      e.preventDefault();
      state.user = { role: 'customer', name: 'Lakshmi Narayana' };
      saveJSON('kj_user', state.user);
      renderAccount();
      showToast('Signed in as Demo Patron');
    }
    if (e.target.id === 'rateUpdateForm') {
      e.preventDefault();
      const g22 = Math.max(1000, Number($('#ed22').value) || state.rates.g22);
      const g18 = Math.max(1000, Number($('#ed18').value) || state.rates.g18);
      const silver = Math.max(20, Number($('#edS').value) || state.rates.silver);
      state.rates = { ...state.rates, g22, g18, g24: Math.round(g22 * 1.0909), silver };
      saveJSON('kj_rates', state.rates);
      renderRates();
      renderAccount();
      showToast('Live showroom rates updated across the website!');
    }
  });
}

/* ================= BOOT ================= */
renderCategories();
renderTabs();
renderRates();
renderReviewsAndSocial();
updateBadges();
initHero();
initBot();
bindEvents();
syncRoute();
