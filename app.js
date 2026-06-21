/* ============================================================
   KASIR SEMBAKO — Toko Berkah
   POS v3 - Stok Pintar, Laba/Modal, Multi-Payment, Settings, Backup
   ============================================================ */

// ---------- Utilities ----------
const rp = (n) => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
const $ = (sel, el = document) => el.querySelector(sel);
const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = () => 'p' + Math.random().toString(36).slice(2, 9);

// ---------- Default Data ----------
const baseProducts = [
  { id: 'p1', name: 'Beras Premium', cat: 'Beras', price: 14000, emoji: '🌾', stock: 120 },
  { id: 'p2', name: 'Beras Medium', cat: 'Beras', price: 11500, emoji: '🍚', stock: 200 },
  { id: 'p3', name: 'Minyak Goreng 1L', cat: 'Minyak', price: 17500, emoji: '🛢️', stock: 80 },
  { id: 'p4', name: 'Minyak Goreng 2L', cat: 'Minyak', price: 34000, emoji: '🛢️', stock: 45 },
  { id: 'p5', name: 'Gula Pasir', cat: 'Gula', price: 15000, emoji: '🧂', stock: 90 },
  { id: 'p6', name: 'Telur Ayam', cat: 'Telur', price: 28000, emoji: '🥚', stock: 60 },
  { id: 'p7', name: 'Mie Instan Goreng', cat: 'Mie', price: 3200, emoji: '🍜', stock: 300 },
  { id: 'p8', name: 'Kopi Sachet', cat: 'Minuman', price: 1500, emoji: '☕', stock: 500 },
  { id: 'p9', name: 'Kecap Manis', cat: 'Bumbu', price: 9500, emoji: '🫗', stock: 75 },
  { id: 'p10', name: 'Gas LPG 3kg', cat: 'Lainnya', price: 22000, emoji: '🔥', stock: 25 },
];
// Auto generate cost (modal) roughly 85% of price
const DEFAULT_PRODUCTS = baseProducts.map(p => ({ ...p, cost: Math.round(p.price * 0.85), unit: p.id.includes('p1')||p.id.includes('p2')||p.id.includes('p5')||p.id.includes('p6') ? '/kg' : '/pcs' }));

const DEFAULT_SETTINGS = { name: 'Toko Berkah', address: 'Jl. Sembako Makmur No.1', phone: '08123456789' };
const CAT_EMOJI = { Semua: '🛒', Beras: '🌾', Minyak: '🛢️', Gula: '🧂', Telur: '🥚', Tepung: '🌼', Mie: '🍜', Minuman: '☕', Bumbu: '🌶️', Lainnya: '📦' };

// ---------- State ----------
const state = {
  products: JSON.parse(localStorage.getItem('ks_products') || 'null') || DEFAULT_PRODUCTS,
  cart: JSON.parse(localStorage.getItem('ks_cart') || '[]'),
  sales: JSON.parse(localStorage.getItem('ks_sales') || '[]'),
  discount: JSON.parse(localStorage.getItem('ks_discount') || 'null'),
  settings: JSON.parse(localStorage.getItem('ks_settings') || 'null') || DEFAULT_SETTINGS,
  cat: 'Semua',
  search: '',
  view: 'pos',          // 'pos' | 'products' | 'report' | 'settings'
  modal: null,          // 'payment'|'receipt'|'product'|'discount'
  editing: null,
  draftImg: undefined,
  lastTx: null,
};

const persist = () => {
  localStorage.setItem('ks_products', JSON.stringify(state.products));
  localStorage.setItem('ks_cart', JSON.stringify(state.cart));
  localStorage.setItem('ks_sales', JSON.stringify(state.sales));
  localStorage.setItem('ks_discount', JSON.stringify(state.discount));
  localStorage.setItem('ks_settings', JSON.stringify(state.settings));
};

const categories = () => ['Semua', ...[...new Set(state.products.map(p => p.cat))]];

// ---------- Cart & totals ----------
const subtotal = () => state.cart.reduce((s, i) => s + i.price * i.qty, 0);
const cartCount = () => state.cart.reduce((s, i) => s + i.qty, 0);
function discountAmount() {
  if (!state.discount) return 0;
  const sub = subtotal();
  const d = state.discount.type === 'percent' ? sub * state.discount.value / 100 : state.discount.value;
  return Math.min(Math.max(d, 0), sub);
}
const grandTotal = () => subtotal() - discountAmount();

function addToCart(id) {
  const p = state.products.find(x => x.id === id);
  if (!p) return;
  if (p.stock <= 0) { toast('❌ Stok Habis!'); return; }
  
  const found = state.cart.find(x => x.id === id);
  if (found) {
    if (found.qty >= p.stock) { toast('⚠️ Maksimal stok tercapai!'); return; }
    found.qty++;
  } else {
    state.cart.push({ id: p.id, name: p.name, price: p.price, cost: p.cost || 0, emoji: p.emoji, img: p.img, unit: p.unit, qty: 1 });
  }
  persist();
  toast(`${p.emoji || '📦'} ${p.name} ditambahkan`);
  render();
}

function changeQty(id, d) {
  const it = state.cart.find(x => x.id === id);
  if (!it) return;
  const p = state.products.find(x => x.id === id);
  
  if (d > 0 && it.qty >= p.stock) { toast('⚠️ Maksimal stok tercapai!'); return; }
  it.qty += d;
  if (it.qty <= 0) state.cart = state.cart.filter(x => x.id !== id);
  persist(); render();
}
function clearCart() { if (!state.cart.length) return; state.cart = []; state.discount = null; persist(); render(); }

// ---------- Discount ----------
let draftDisc = { type: 'percent', value: 0 };
function openDiscount() {
  if (!state.cart.length) { toast('Keranjang masih kosong'); return; }
  draftDisc = state.discount ? { ...state.discount } : { type: 'percent', value: 0 };
  state.modal = 'discount'; render();
}
function applyDiscount() {
  if (!draftDisc.value || draftDisc.value <= 0) state.discount = null;
  else state.discount = { ...draftDisc };
  state.modal = null; persist(); render();
  toast(state.discount ? '🎉 Diskon diterapkan' : 'Diskon dihapus');
}

// ---------- Payment ----------
let payMethod = 'Tunai'; // 'Tunai', 'QRIS', 'Transfer', 'Debit'
let payCash = 0;

function openPayment() {
  if (!state.cart.length) { toast('Keranjang masih kosong'); return; }
  payMethod = 'Tunai';
  payCash = 0; 
  state.modal = 'payment'; render();
}
function appendCash(d) {
  if (d === 'C') payCash = 0;
  else if (d === '000') payCash = payCash * 1000;
  else payCash = payCash * 10 + Number(d);
  renderModal();
}
function setCash(v) { payCash = v; renderModal(); }
function setPayMethod(m) { payMethod = m; if (m !== 'Tunai') payCash = grandTotal(); renderModal(); }

function finishPayment() {
  const total = grandTotal();
  if (payMethod === 'Tunai' && payCash < total) { toast('Uang tunai kurang!'); return; }
  
  // Hitung Laba/Profit
  let totalCost = state.cart.reduce((s, i) => s + (i.cost || 0) * i.qty, 0);
  let profit = total - totalCost;

  // Kurangi Stok
  state.cart.forEach(item => {
    let p = state.products.find(x => x.id === item.id);
    if (p) p.stock = Math.max(0, p.stock - item.qty);
  });

  const tx = {
    id: 'TRX' + Date.now().toString().slice(-8),
    date: new Date().toISOString(),
    items: JSON.parse(JSON.stringify(state.cart)),
    subtotal: subtotal(),
    discount: state.discount ? { ...state.discount, amount: discountAmount() } : null,
    total, 
    method: payMethod,
    cash: payMethod === 'Tunai' ? payCash : total, 
    change: payMethod === 'Tunai' ? payCash - total : 0, 
    count: cartCount(),
    profit: profit
  };
  
  state.sales.unshift(tx);
  state.lastTx = tx;
  state.cart = []; state.discount = null;
  state.modal = 'receipt';
  persist(); render();
}

// ---------- Product management ----------
function openProductForm(id) {
  state.editing = id ? { ...state.products.find(p => p.id === id) } : { id: null, name: '', cat: '', cost: '', price: '', stock: '', unit: '/pcs', emoji: '📦' };
  state.draftImg = state.editing.img;
  state.modal = 'product'; render();
}
function saveProduct() {
  const name = $('#f-name').value.trim();
  const cat = ($('#f-cat').value.trim() || 'Lainnya');
  const cost = Number($('#f-cost').value) || 0;
  const price = Number($('#f-price').value) || 0;
  const stock = Number($('#f-stock').value) || 0;
  const unit = $('#f-unit').value.trim() || '/pcs';
  const emoji = $('#f-emoji').value.trim() || '📦';
  if (!name) { toast('Nama produk wajib diisi'); return; }
  if (price <= 0) { toast('Harga jual harus > 0'); return; }
  
  const data = { name, cat, cost, price, stock, unit: unit.startsWith('/') ? unit : '/' + unit, emoji, img: state.draftImg };
  
  if (state.editing.id) {
    const idx = state.products.findIndex(p => p.id === state.editing.id);
    state.products[idx] = { ...state.products[idx], ...data };
    const c = state.cart.find(x => x.id === state.editing.id);
    if (c) Object.assign(c, { name, price, cost, emoji, img: state.draftImg, unit: data.unit });
    toast('✅ Produk diperbarui');
  } else {
    state.products.unshift({ id: uid(), ...data });
    toast('✅ Produk ditambahkan');
  }
  state.modal = null; state.editing = null; state.draftImg = undefined;
  persist(); render();
}
function deleteProduct() {
  if (!state.editing.id) return;
  if (!confirm('Hapus produk ini?')) return;
  state.products = state.products.filter(p => p.id !== state.editing.id);
  state.cart = state.cart.filter(c => c.id !== state.editing.id);
  state.modal = null; state.editing = null;
  persist(); render(); toast('🗑️ Produk dihapus');
}
function handlePhoto(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = () => {
      const max = 240, scale = Math.min(max / img.width, max / img.height, 1);
      const c = document.createElement('canvas'); c.width = img.width * scale; c.height = img.height * scale;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      state.draftImg = c.toDataURL('image/jpeg', 0.8); renderModal();
    }; img.src = e.target.result;
  }; reader.readAsDataURL(file);
}

// ---------- Store Settings & Data ----------
function saveSettings() {
  state.settings.name = $('#s-name').value.trim() || 'Toko Berkah';
  state.settings.address = $('#s-address').value.trim();
  state.settings.phone = $('#s-phone').value.trim();
  persist(); render(); toast('⚙️ Pengaturan disimpan');
}

function exportData() {
  const data = { products: state.products, sales: state.sales, settings: state.settings };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `backup_kasir_${todayKey()}.json`;
  a.click();
  toast('⬇️ Data berhasil diexport');
}

function importData(file) {
  if (!file) return;
  if (!confirm('Peringatan: Data saat ini akan DITIMPA dengan data dari file. Lanjutkan?')) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (data.products) state.products = data.products;
      if (data.sales) state.sales = data.sales;
      if (data.settings) state.settings = data.settings;
      state.cart = []; state.discount = null;
      persist(); render(); toast('✅ Data berhasil di-import!');
    } catch(err) { toast('❌ Format file salah!'); }
  };
  reader.readAsText(file);
}

// ---------- Reports ----------
const salesToday = () => state.sales.filter(s => s.date.slice(0, 10) === todayKey());
const revenueToday = () => salesToday().reduce((s, t) => s + t.total, 0);
const profitToday = () => salesToday().reduce((s, t) => s + (t.profit || 0), 0);
const itemsSoldToday = () => salesToday().reduce((s, t) => s + t.count, 0);

// ---------- Toast ----------
function toast(msg) {
  let host = $('#toast-host');
  if (!host) { host = document.createElement('div'); host.id = 'toast-host'; host.className = 'fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none'; document.body.appendChild(host); }
  const t = document.createElement('div');
  t.className = 'animate-toast bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium';
  t.textContent = msg; host.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 1600);
}

const thumb = (p, size = 'text-4xl') => p.img ? `<img src="${p.img}" alt="" class="w-full h-full object-cover">` : `<span class="${size}">${p.emoji || '📦'}</span>`;

// ============================================================
//  RENDER
// ============================================================
function render() {
  $('#app').innerHTML = `
    <div class="min-h-dvh flex flex-col">
      ${headerHTML()}
      <main class="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-4 py-4">
        ${state.view === 'pos' ? posHTML() : state.view === 'report' ? reportHTML() : state.view === 'products' ? productsHTML() : settingsHTML()}
      </main>
    </div>
    <div id="modal-root"></div>`;
  bindStatic(); renderModal();
}

function headerHTML() {
  const tab = (id, icon, label) => `<button data-nav="${id}" class="hidden sm:flex px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.view === id ? 'bg-white text-brand-600 shadow' : 'text-white hover:bg-white/10'} items-center gap-1.5"><span>${icon}</span> <span>${label}</span></button>
  <button data-nav="${id}" class="sm:hidden px-2.5 py-1.5 rounded-lg text-sm transition ${state.view === id ? 'bg-white text-brand-600 shadow' : 'text-white hover:bg-white/10'}">${icon}</button>`;
  
  return `
  <header class="sticky top-0 z-40 bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-lg shadow-orange-500/20">
    <div class="max-w-7xl mx-auto px-3 sm:px-4 py-3 flex items-center gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-10 h-10 rounded-xl bg-white/20 backdrop-blur grid place-items-center text-2xl shrink-0">🏪</div>
        <div class="min-w-0">
          <h1 class="font-bold text-base sm:text-lg leading-tight truncate">${state.settings.name}</h1>
          <p class="text-[11px] text-orange-100 leading-tight">Kasir Sembako</p>
        </div>
      </div>
      <div class="ml-auto flex items-center gap-1 bg-white/15 rounded-xl p-1">
        ${tab('pos', '🛒', 'Kasir')}
        ${tab('products', '📦', 'Barang')}
        ${tab('report', '📊', 'Laporan')}
        ${tab('settings', '⚙️', 'Toko')}
      </div>
    </div>
  </header>`;
}

// ---------- POS ----------
function posHTML() {
  return `
  <div class="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start">
    <section class="space-y-3">
      <div class="relative">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
        <input id="search" value="${state.search}" placeholder="Cari nama barang..."
          class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-400 placeholder:text-gray-400" />
      </div>
      <div class="flex gap-2 overflow-x-auto scroll-area pb-1 -mx-1 px-1">
        ${categories().map(c => `
          <button data-cat="${c}" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${state.cat === c
            ? 'bg-brand-500 border-brand-500 text-white shadow-sm'
            : 'bg-white dark:bg-gray-900 border-orange-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-brand-400'}">
            ${CAT_EMOJI[c] || '📦'} ${c}</button>`).join('')}
      </div>
      ${productGridHTML()}
    </section>
    <aside class="lg:sticky lg:top-20">${cartHTML()}</aside>
  </div>`;
}

function productGridHTML() {
  let list = state.products.filter(p => (state.cat === 'Semua' || p.cat === state.cat) && p.name.toLowerCase().includes(state.search.toLowerCase()));
  if (!list.length) return `<div class="py-16 text-center text-gray-400">🙁 Produk tidak ditemukan</div>`;
  return `<div class="product-grid">
    ${list.map(p => {
      const inCart = state.cart.find(c => c.id === p.id);
      const isOut = p.stock <= 0;
      const isLow = !isOut && p.stock <= 5;
      
      return `
      <div class="group relative bg-white dark:bg-gray-900 rounded-2xl p-3 border ${isOut ? 'border-red-100 dark:border-red-900/40 opacity-75' : isLow ? 'border-amber-200 dark:border-amber-800' : 'border-orange-100 dark:border-gray-800 hover:border-brand-400 hover:shadow-lg hover:shadow-orange-200/40'} dark:hover:shadow-none transition ${!isOut ? 'card-hover cursor-pointer' : ''}" ${!isOut ? `data-add="${p.id}"` : ''}>
        ${inCart ? `<span class="absolute top-2 right-2 w-6 h-6 grid place-items-center rounded-full bg-brand-500 text-white text-[11px] font-bold animate-bounce-in z-10">${inCart.qty}</span>` : ''}
        <button data-edit="${p.id}" title="Edit produk" class="absolute top-2 left-2 w-6 h-6 grid place-items-center rounded-full bg-white/90 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs shadow-sm hover:bg-gray-100 z-10">✏️</button>
        <div class="w-full text-left">
          <div class="relative w-full aspect-square rounded-xl bg-orange-50 dark:bg-gray-800 grid place-items-center overflow-hidden mb-2 ${!isOut ? 'group-active:animate-pop' : 'grayscale'}">
            ${thumb(p)}
            ${isOut ? `<div class="absolute inset-0 bg-white/60 dark:bg-black/60 grid place-items-center"><span class="bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-md backdrop-blur-sm">HABIS</span></div>` : ''}
          </div>
          <p class="font-semibold text-[13px] leading-tight line-clamp-2 min-h-[2.4em]">${p.name}</p>
          <p class="text-[11px] mb-1 font-medium ${isOut ? 'text-red-500' : isLow ? 'text-amber-500' : 'text-gray-400'}">Stok ${p.stock} ${p.unit.replace('/', '')}</p>
          <p class="font-bold text-brand-600 dark:text-brand-400">${rp(p.price)}<span class="text-[10px] font-normal text-gray-400">${p.unit}</span></p>
        </div>
      </div>`;
    }).join('')}
  </div>`;
}

function cartHTML() {
  const sub = subtotal(), disc = discountAmount(), total = grandTotal();
  return `
  <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 shadow-sm overflow-hidden flex flex-col max-h-[calc(100dvh-7rem)]">
    <div class="px-4 py-3 bg-orange-50 dark:bg-gray-800/60 flex items-center justify-between border-b border-orange-100 dark:border-gray-800">
      <h2 class="font-bold flex items-center gap-2">🧾 Keranjang <span class="text-xs font-medium text-gray-400">(${cartCount()} item)</span></h2>
      ${state.cart.length ? `<button id="clear-cart" class="text-xs text-red-500 hover:text-red-600 font-medium">Kosongkan</button>` : ''}
    </div>
    <div class="flex-1 overflow-y-auto scroll-area p-3 space-y-2 min-h-[120px]">
      ${state.cart.length ? state.cart.map(it => `
        <div class="flex items-center gap-2.5 bg-orange-50/50 dark:bg-gray-800/50 rounded-xl p-2 animate-fade-in">
          <div class="w-9 h-9 rounded-lg bg-white dark:bg-gray-700 grid place-items-center overflow-hidden shrink-0">${thumb(it, 'text-xl')}</div>
          <div class="min-w-0 flex-1">
            <p class="font-semibold text-[13px] truncate">${it.name}</p>
            <p class="text-[11px] text-brand-600 dark:text-brand-400 font-medium">${rp(it.price)} × ${it.qty} = ${rp(it.price * it.qty)}</p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button data-dec="${it.id}" class="w-7 h-7 rounded-lg bg-white dark:bg-gray-700 border border-orange-200 dark:border-gray-600 font-bold text-brand-600 grid place-items-center active:scale-90">−</button>
            <span class="w-6 text-center font-bold text-sm">${it.qty}</span>
            <button data-inc="${it.id}" class="w-7 h-7 rounded-lg bg-brand-500 text-white font-bold grid place-items-center active:scale-90">+</button>
          </div>
        </div>`).join('')
      : `<div class="h-full grid place-items-center text-center text-gray-400 py-8"><div><div class="text-5xl mb-2">🛒</div><p class="text-sm">Keranjang kosong</p></div></div>`}
    </div>
    <div class="p-4 border-t border-orange-100 dark:border-gray-800 space-y-2.5">
      <div class="flex items-center justify-between text-gray-500 dark:text-gray-400 text-[13px]"><span>Subtotal</span><span>${rp(sub)}</span></div>
      <div class="flex items-center justify-between">
        <button id="disc-btn" class="flex items-center gap-1 text-[13px] font-medium ${disc > 0 ? 'text-green-600' : 'text-brand-600 dark:text-brand-400'} hover:underline">
          🎉 ${state.discount ? `Diskon ${state.discount.type === 'percent' ? state.discount.value + '%' : rp(state.discount.value)}` : '+ Tambah Diskon'}
        </button>
        <span class="text-green-600 text-[13px] font-medium">${disc > 0 ? '−' + rp(disc) : ''}</span>
      </div>
      <div class="flex items-center justify-between pt-1 border-t border-dashed border-orange-200 dark:border-gray-700">
        <span class="text-gray-500 dark:text-gray-400">Total</span>
        <span class="text-2xl font-extrabold text-brand-600 dark:text-brand-400">${rp(total)}</span>
      </div>
      <button id="pay-btn" ${!state.cart.length ? 'disabled' : ''}
        class="w-full py-3 rounded-xl font-bold text-white transition ${state.cart.length ? 'bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 shadow-lg shadow-orange-500/30 active:scale-[.98]' : 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'}">💵 Bayar Sekarang</button>
    </div>
  </div>`;
}

// ---------- Products ----------
function productsHTML() {
  return `
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-3">
      <div><h2 class="font-bold text-base">📦 Kelola Produk</h2><p class="text-xs text-gray-400">${state.products.length} produk terdaftar</p></div>
      <button id="add-product" class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-semibold text-sm shadow-lg shadow-orange-500/30 active:scale-95 transition">➕ Tambah Produk</button>
    </div>
    <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 divide-y divide-orange-50 dark:divide-gray-800 overflow-hidden">
      ${state.products.map(p => {
        const isOut = p.stock <= 0; const isLow = !isOut && p.stock <= 5;
        return `
        <div class="flex items-center gap-3 px-3 py-2.5 hover:bg-orange-50/50 dark:hover:bg-gray-800/40 transition">
          <div class="w-11 h-11 rounded-xl bg-orange-50 dark:bg-gray-800 grid place-items-center overflow-hidden shrink-0">${thumb(p, 'text-2xl')}</div>
          <div class="min-w-0 flex-1">
            <p class="font-semibold text-[13px] truncate">${p.name}</p>
            <p class="text-[11px] text-gray-400">Modal ${rp(p.cost)} • Jual <span class="font-bold text-brand-600 dark:text-brand-400">${rp(p.price)}</span>${p.unit} • Stok: <span class="font-bold ${isOut ? 'text-red-500' : isLow ? 'text-amber-500' : 'text-gray-700 dark:text-gray-300'}">${p.stock}</span></p>
          </div>
          <button data-edit="${p.id}" class="px-3 py-1.5 rounded-lg bg-orange-100 dark:bg-gray-800 text-brand-700 dark:text-brand-300 text-xs font-semibold hover:bg-orange-200 active:scale-95 transition shrink-0">✏️ Edit</button>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

// ---------- Reports ----------
function reportHTML() {
  const today = salesToday();
  const card = (e, l, v, g) => `<div class="rounded-2xl p-4 bg-gradient-to-br ${g} text-white shadow-lg shadow-gray-500/10"><div class="text-2xl mb-1">${e}</div><p class="text-xs text-white/80">${l}</p><p class="text-xl font-extrabold mt-0.5">${v}</p></div>`;
  return `
  <div class="space-y-4">
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
      ${card('💰', 'Omzet Hari Ini', rp(revenueToday()), 'from-brand-500 to-brand-600')}
      ${card('📈', 'Laba Bersih', rp(profitToday()), 'from-emerald-500 to-teal-600')}
      ${card('🧾', 'Transaksi', today.length + 'x', 'from-amber-500 to-orange-500')}
      ${card('📦', 'Barang Laku', itemsSoldToday() + ' pcs', 'from-blue-500 to-indigo-600')}
    </div>
    <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 overflow-hidden">
      <div class="px-4 py-3 bg-orange-50 dark:bg-gray-800/60 border-b border-orange-100 dark:border-gray-800 flex items-center justify-between">
        <h2 class="font-bold">📋 Riwayat Transaksi</h2>
        ${state.sales.length ? `<button id="reset-sales" class="text-xs text-red-500 hover:text-red-600 font-medium">Reset Data</button>` : ''}
      </div>
      <div class="divide-y divide-orange-50 dark:divide-gray-800 max-h-[60vh] overflow-y-auto scroll-area">
        ${state.sales.length ? state.sales.map(t => `
          <button data-tx="${t.id}" class="w-full text-left px-4 py-3 hover:bg-orange-50/60 dark:hover:bg-gray-800/40 flex items-center gap-3 transition">
            <div class="w-10 h-10 rounded-xl bg-orange-100 dark:bg-gray-800 grid place-items-center text-lg shrink-0">${t.method === 'Tunai' ? '💵' : t.method === 'QRIS' ? '📱' : '💳'}</div>
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-[13px]">${t.id}</p>
              <p class="text-[11px] text-gray-400">${new Date(t.date).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} • ${t.method} • ${t.count} item</p>
            </div>
            <div class="text-right shrink-0">
              <p class="font-bold text-brand-600 dark:text-brand-400">${rp(t.total)}</p>
              <p class="text-[10px] text-emerald-600 font-medium">Laba: ${rp(t.profit)}</p>
            </div>
          </button>`).join('')
        : `<div class="py-16 text-center text-gray-400"><div class="text-5xl mb-2">📭</div>Belum ada transaksi hari ini</div>`}
      </div>
    </div>
  </div>`;
}

// ---------- Settings ----------
function settingsHTML() {
  return `
  <div class="max-w-2xl mx-auto space-y-4">
    <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 overflow-hidden">
      <div class="px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800"><h2 class="font-bold text-lg">⚙️ Pengaturan Toko</h2><p class="text-xs text-gray-400">Info ini akan dicetak di struk</p></div>
      <div class="p-5 space-y-4">
        <label class="block"><span class="text-xs text-gray-500 font-medium">Nama Toko</span>
          <input id="s-name" value="${state.settings.name}" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
        <label class="block"><span class="text-xs text-gray-500 font-medium">Alamat</span>
          <textarea id="s-address" rows="2" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400">${state.settings.address}</textarea></label>
        <label class="block"><span class="text-xs text-gray-500 font-medium">No. Telepon / WA</span>
          <input id="s-phone" value="${state.settings.phone}" class="mt-1 w-full px-4 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
        <button id="save-settings" class="w-full py-3 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-bold shadow-lg shadow-orange-500/30 active:scale-95 transition">💾 Simpan Pengaturan</button>
      </div>
    </div>
    
    <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 overflow-hidden">
      <div class="px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800"><h2 class="font-bold text-lg">💾 Backup & Restore</h2><p class="text-xs text-gray-400">Amankan data produk dan transaksi Anda</p></div>
      <div class="p-5 flex flex-col sm:flex-row gap-3">
        <button id="btn-export" class="flex-1 py-3 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 font-semibold active:scale-95 transition flex items-center justify-center gap-2">⬇️ Download Backup</button>
        <label class="flex-1 cursor-pointer">
          <input type="file" id="btn-import" accept=".json" class="hidden" />
          <div class="h-full py-3 rounded-xl bg-orange-50 dark:bg-orange-900/30 text-brand-600 dark:text-brand-400 border border-orange-200 dark:border-brand-800 font-semibold active:scale-95 transition flex items-center justify-center gap-2">⬆️ Restore Data</div>
        </label>
      </div>
    </div>
  </div>`;
}

// ============================================================
//  MODALS
// ============================================================
function renderModal() {
  const root = $('#modal-root'); if (!root) return;
  if (!state.modal) { root.innerHTML = ''; return; }
  root.innerHTML = ({ payment: paymentModalHTML, receipt: receiptModalHTML, product: productModalHTML, discount: discountModalHTML }[state.modal] || (() => ''))();
  bindModal();
}

function shell(inner, maxw = 'sm:max-w-md') {
  return `<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="absolute inset-0 bg-black/50 animate-fade-in" data-close></div>
    <div class="relative w-full ${maxw} bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl shadow-2xl animate-slide-up max-h-[92dvh] overflow-y-auto scroll-area">${inner}</div>
  </div>`;
}

function discountModalHTML() {
  const sub = subtotal();
  const preview = draftDisc.value > 0 ? (draftDisc.type === 'percent' ? Math.min(sub * draftDisc.value / 100, sub) : Math.min(draftDisc.value, sub)) : 0;
  const tabBtn = (t, l) => `<button data-disctype="${t}" class="flex-1 py-2 rounded-lg text-sm font-semibold transition ${draftDisc.type === t ? 'bg-brand-500 text-white shadow' : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300'}">${l}</button>`;
  const quick = draftDisc.type === 'percent' ? [5, 10, 15, 20, 25, 50] : [2000, 5000, 10000, 20000, 50000, sub];
  return shell(`
    <div class="px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between sticky top-0 bg-white dark:bg-gray-900"><h2 class="font-bold text-lg">🎉 Diskon</h2><button data-close class="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 grid place-items-center text-gray-500">✕</button></div>
    <div class="p-5 space-y-4">
      <div class="flex gap-2">${tabBtn('percent', 'Persen (%)')}${tabBtn('fixed', 'Nominal (Rp)')}</div>
      <div><input id="disc-input" type="number" min="0" value="${draftDisc.value || ''}" placeholder="0" class="w-full px-4 py-3 rounded-xl border-2 border-brand-300 dark:border-gray-700 bg-white dark:bg-gray-950 text-xl font-bold focus:outline-none focus:ring-2 focus:ring-brand-400" /></div>
      <div class="grid grid-cols-3 gap-2">${quick.map(v => `<button data-discq="${v}" class="py-2 rounded-xl bg-orange-100 dark:bg-gray-800 text-brand-700 dark:text-brand-300 font-semibold text-xs hover:bg-orange-200 transition">${draftDisc.type === 'percent' ? v + '%' : (v === sub ? 'Gratis' : rp(v))}</button>`).join('')}</div>
      <div class="rounded-xl bg-orange-50 dark:bg-gray-800 p-3 flex items-center justify-between"><span class="text-xs text-gray-500">Potongan</span><span class="font-bold text-green-600">−${rp(preview)}</span></div>
      <div class="grid grid-cols-2 gap-2"><button data-discclear class="py-3 rounded-xl bg-gray-100 dark:bg-gray-800 font-semibold text-gray-600 dark:text-gray-300 active:scale-95 transition">Hapus Diskon</button><button data-discapply class="py-3 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-bold shadow-lg shadow-orange-500/30 active:scale-95 transition">Terapkan</button></div>
    </div>`);
}

function productModalHTML() {
  const e = state.editing, cats = [...new Set(state.products.map(p => p.cat))];
  return shell(`
    <div class="px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between sticky top-0 bg-white dark:bg-gray-900 z-10">
      <h2 class="font-bold text-lg">${e.id ? '✏️ Edit Produk' : '➕ Tambah Produk'}</h2><button data-close class="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 grid place-items-center text-gray-500">✕</button>
    </div>
    <div class="p-5 space-y-4">
      <div class="flex items-center gap-4">
        <div id="img-preview" class="w-24 h-24 rounded-2xl bg-orange-50 dark:bg-gray-800 grid place-items-center overflow-hidden border-2 border-dashed border-orange-200 dark:border-gray-700 shrink-0">
          ${state.draftImg ? `<img src="${state.draftImg}" class="w-full h-full object-cover">` : `<span class="text-4xl">${e.emoji || '📦'}</span>`}
        </div>
        <div class="flex-1 space-y-2"><label class="block"><span class="text-xs text-gray-500 font-medium">Foto Produk</span><input id="f-photo" type="file" accept="image/*" class="mt-1 block w-full text-xs text-gray-500 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-brand-500 file:text-white file:font-semibold file:text-xs hover:file:bg-brand-600 file:cursor-pointer" /></label>
          ${state.draftImg ? `<button id="f-rmphoto" class="text-xs text-red-500 font-medium">🗑️ Hapus foto</button>` : `<p class="text-[11px] text-gray-400">Pilih foto atau pakai emoji di bawah</p>`}</div>
      </div>
      <div class="grid grid-cols-[80px_1fr] gap-3">
        <label class="block"><span class="text-xs text-gray-500 font-medium">Emoji</span><input id="f-emoji" value="${e.emoji || '📦'}" maxlength="4" class="mt-1 w-full px-3 py-2.5 text-center text-2xl rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
        <label class="block"><span class="text-xs text-gray-500 font-medium">Nama Produk *</span><input id="f-name" value="${e.name || ''}" placeholder="cth: Beras Premium" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
      </div>
      <label class="block"><span class="text-xs text-gray-500 font-medium">Kategori</span><input id="f-cat" list="catlist" value="${e.cat || ''}" placeholder="cth: Beras" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /><datalist id="catlist">${cats.map(c => `<option value="${c}">`).join('')}</datalist></label>
      <div class="grid grid-cols-2 gap-3">
        <label class="block"><span class="text-xs text-gray-500 font-medium">Harga Modal (Beli)</span><input id="f-cost" type="number" value="${e.cost || ''}" placeholder="0" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
        <label class="block"><span class="text-xs text-gray-500 font-medium text-brand-600 dark:text-brand-400">Harga Jual *</span><input id="f-price" type="number" value="${e.price || ''}" placeholder="0" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-brand-300 dark:border-gray-600 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <label class="block"><span class="text-xs text-gray-500 font-medium">Stok Tersedia</span><input id="f-stock" type="number" value="${e.stock || ''}" placeholder="0" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
        <label class="block"><span class="text-xs text-gray-500 font-medium">Satuan (per apa)</span><input id="f-unit" value="${(e.unit || '/pcs').replace('/', '')}" placeholder="pcs" class="mt-1 w-full px-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-950 focus:outline-none focus:ring-2 focus:ring-brand-400" /></label>
      </div>
      <div class="grid ${e.id ? 'grid-cols-2' : 'grid-cols-1'} gap-2 pt-1">
        ${e.id ? `<button data-delete class="py-3 rounded-xl bg-red-100 dark:bg-red-900/40 text-red-600 font-semibold active:scale-95 transition">🗑️ Hapus</button>` : ''}
        <button data-save class="py-3 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-bold shadow-lg shadow-orange-500/30 active:scale-95 transition">💾 Simpan Produk</button>
      </div>
    </div>`, 'sm:max-w-lg');
}

function paymentModalHTML() {
  const total = grandTotal(), change = payCash - total;
  const quick = [total, 50000, 100000, 150000, 200000].filter((v, i, a) => a.indexOf(v) === i);
  const methods = ['Tunai', 'QRIS', 'Transfer', 'Debit'];
  
  return shell(`
    <div class="sticky top-0 bg-white dark:bg-gray-900 px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
      <h2 class="font-bold text-lg">💵 Pembayaran</h2><button data-close class="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 grid place-items-center text-gray-500">✕</button>
    </div>
    <div class="p-5 space-y-4">
      <div class="rounded-2xl bg-orange-50 dark:bg-gray-800 p-4 text-center">
        <p class="text-xs text-gray-500">Total Tagihan${discountAmount() > 0 ? ` (sudah diskon)` : ''}</p>
        <p class="text-3xl font-extrabold text-brand-600 dark:text-brand-400">${rp(total)}</p>
      </div>
      
      <div>
        <label class="text-xs text-gray-500 font-medium mb-1 block">Metode Pembayaran</label>
        <div class="flex gap-2 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl">
          ${methods.map(m => `<button data-paymethod="${m}" class="flex-1 py-2 rounded-lg text-xs font-bold transition ${payMethod === m ? 'bg-white dark:bg-gray-700 text-brand-600 shadow' : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-700'}">${m}</button>`).join('')}
        </div>
      </div>
      
      ${payMethod === 'Tunai' ? `
      <div><label class="text-xs text-gray-500 font-medium">Uang Diterima</label>
        <div class="mt-1 w-full px-4 py-3 rounded-xl border-2 border-brand-300 dark:border-gray-700 bg-white dark:bg-gray-950 text-2xl font-bold text-right ${payCash > 0 ? '' : 'text-gray-300'}">${rp(payCash)}</div></div>
      <div class="grid grid-cols-3 gap-2">${quick.map(v => `<button data-cash="${v}" class="py-2 rounded-xl bg-orange-100 dark:bg-gray-800 text-brand-700 dark:text-brand-300 font-semibold text-xs hover:bg-orange-200 transition">${v === total ? 'Uang Pas' : rp(v)}</button>`).join('')}</div>
      <div class="grid grid-cols-3 gap-2">${['1','2','3','4','5','6','7','8','9','000','0','C'].map(k => `<button data-key="${k}" class="keypad-btn py-3.5 rounded-xl font-bold text-lg ${k === 'C' ? 'bg-red-100 dark:bg-red-900/40 text-red-600' : 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100'}">${k}</button>`).join('')}</div>
      <div class="flex items-center justify-between px-1"><span class="text-gray-500">Kembalian</span><span class="text-xl font-bold ${change >= 0 ? 'text-green-600' : 'text-gray-300'}">${rp(change >= 0 ? change : 0)}</span></div>
      ` : `
      <div class="py-8 text-center bg-gray-50 dark:bg-gray-800/50 rounded-xl border border-gray-100 dark:border-gray-800">
        <div class="text-4xl mb-2">${payMethod === 'QRIS' ? '📱' : '💳'}</div>
        <p class="font-semibold">Pembayaran via ${payMethod}</p>
        <p class="text-xs text-gray-500 mt-1">Pastikan dana ${rp(total)} sudah masuk / berhasil diproses sebelum menyelesaikan.</p>
      </div>`}
      
      <button data-finish class="w-full py-3.5 rounded-xl font-bold text-white transition ${(payMethod === 'Tunai' && payCash >= total) || payMethod !== 'Tunai' ? 'bg-gradient-to-r from-green-500 to-emerald-600 shadow-lg shadow-green-500/30 active:scale-[.98]' : 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'}">✅ Selesaikan Transaksi</button>
    </div>`);
}

function receiptModalHTML() {
  const t = state.lastTx; if (!t) return '';
  return shell(`
    <div class="p-5 text-center border-b border-gray-100 dark:border-gray-800">
      <div class="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/40 grid place-items-center text-3xl mx-auto mb-2 animate-bounce-in">✅</div>
      <h2 class="font-bold text-lg">Transaksi Berhasil!</h2>
      <p class="text-xs text-gray-400">${t.method === 'Tunai' ? 'Kembalian ' + rp(t.change) : 'Dibayar lunas via ' + t.method}</p>
    </div>
    <div id="print-receipt" class="p-5 font-mono text-[12px] text-gray-700 dark:text-gray-200">
      <div class="text-center mb-2">
        <p class="font-bold text-sm tracking-wide uppercase">${state.settings.name}</p>
        <p class="text-[10px] text-gray-400">${state.settings.address}<br/>${state.settings.phone}</p>
        <p class="text-[10px] text-gray-400 mt-1">${t.id} • ${new Date(t.date).toLocaleString('id-ID')}</p>
      </div>
      <div class="dashed-line my-2"></div>
      ${t.items.map(i => `<div class="flex justify-between gap-2"><span class="truncate">${i.name}</span><span class="shrink-0">${i.qty}×${(i.price/1000)}k</span></div><div class="text-right text-gray-400 mb-1">${rp(i.price * i.qty)}</div>`).join('')}
      <div class="dashed-line my-2"></div>
      <div class="flex justify-between"><span>Subtotal</span><span>${rp(t.subtotal)}</span></div>
      ${t.discount ? `<div class="flex justify-between text-green-600"><span>Diskon ${t.discount.type === 'percent' ? '(' + t.discount.value + '%)' : ''}</span><span>−${rp(t.discount.amount)}</span></div>` : ''}
      <div class="flex justify-between font-bold text-sm"><span>TOTAL</span><span>${rp(t.total)}</span></div>
      <div class="flex justify-between"><span>Metode</span><span>${t.method}</span></div>
      ${t.method === 'Tunai' ? `<div class="flex justify-between"><span>Tunai</span><span>${rp(t.cash)}</span></div><div class="flex justify-between"><span>Kembali</span><span>${rp(t.change)}</span></div>` : ''}
      <div class="dashed-line my-2"></div>
      <p class="text-center text-[10px] text-gray-400 mt-2">~ Terima Kasih Telah Berbelanja ~<br/>Barang yang sudah dibeli tidak dapat ditukar</p>
    </div>
    <div class="p-4 grid grid-cols-2 gap-2 border-t border-gray-100 dark:border-gray-800">
      <button data-print class="py-3 rounded-xl bg-gray-100 dark:bg-gray-800 font-semibold text-gray-700 dark:text-gray-200 active:scale-95 transition">🖨️ Cetak Struk</button>
      <button data-close class="py-3 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-semibold shadow-lg shadow-orange-500/30 active:scale-95 transition">🛒 Transaksi Baru</button>
    </div>`, 'sm:max-w-sm');
}

// ============================================================
//  EVENT BINDING
// ============================================================
function bindStatic() {
  document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { state.view = b.dataset.nav; render(); });
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addToCart(b.dataset.add));
  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); openProductForm(b.dataset.edit); });
  document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { state.cat = b.dataset.cat; render(); });
  document.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => changeQty(b.dataset.inc, 1));
  document.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => changeQty(b.dataset.dec, -1));
  
  const cc = $('#clear-cart'); if (cc) cc.onclick = clearCart;
  const pb = $('#pay-btn'); if (pb) pb.onclick = openPayment;
  const db = $('#disc-btn'); if (db) db.onclick = openDiscount;
  const ap = $('#add-product'); if (ap) ap.onclick = () => openProductForm(null);
  const rs = $('#reset-sales'); if (rs) rs.onclick = () => { if (confirm('Hapus semua riwayat transaksi?')) { state.sales = []; persist(); render(); } };
  
  // Settings
  const ss = $('#save-settings'); if (ss) ss.onclick = saveSettings;
  const ex = $('#btn-export'); if (ex) ex.onclick = exportData;
  const im = $('#btn-import'); if (im) im.onchange = (e) => importData(e.target.files[0]);
  
  document.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { state.lastTx = state.sales.find(s => s.id === b.dataset.tx); state.modal = 'receipt'; render(); });
  const s = $('#search'); if (s) s.oninput = (e) => { state.search = e.target.value; const wrap = $('.product-grid'); if (wrap) { const tmp = document.createElement('div'); tmp.innerHTML = productGridHTML(); wrap.replaceWith(tmp.firstElementChild); document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addToCart(b.dataset.add)); document.querySelectorAll('[data-edit]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); openProductForm(b.dataset.edit); }); } };
}

function bindModal() {
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { state.modal = null; state.editing = null; state.draftImg = undefined; render(); });
  // payment
  document.querySelectorAll('[data-key]').forEach(b => b.onclick = () => appendCash(b.dataset.key));
  document.querySelectorAll('[data-cash]').forEach(b => b.onclick = () => setCash(Number(b.dataset.cash)));
  document.querySelectorAll('[data-paymethod]').forEach(b => b.onclick = () => setPayMethod(b.dataset.paymethod));
  const f = $('[data-finish]'); if (f) f.onclick = finishPayment;
  const pr = $('[data-print]'); if (pr) pr.onclick = () => window.print();
  // product
  const ph = $('#f-photo'); if (ph) ph.onchange = (e) => handlePhoto(e.target.files[0]);
  const rm = $('#f-rmphoto'); if (rm) rm.onclick = () => { state.draftImg = undefined; renderModal(); };
  const sv = $('[data-save]'); if (sv) sv.onclick = saveProduct;
  const dl = $('[data-delete]'); if (dl) dl.onclick = deleteProduct;
  // discount
  document.querySelectorAll('[data-disctype]').forEach(b => b.onclick = () => { draftDisc.type = b.dataset.disctype; draftDisc.value = 0; renderModal(); });
  document.querySelectorAll('[data-discq]').forEach(b => b.onclick = () => { draftDisc.value = Number(b.dataset.discq); renderModal(); });
  const di = $('#disc-input'); if (di) di.oninput = (e) => { draftDisc.value = Number(e.target.value) || 0; };
  const da = $('[data-discapply]'); if (da) da.onclick = () => { const di2 = $('#disc-input'); if (di2) draftDisc.value = Number(di2.value) || 0; applyDiscount(); };
  const dc = $('[data-discclear]'); if (dc) dc.onclick = () => { draftDisc.value = 0; applyDiscount(); };
}

// ---------- Boot ----------
render();
