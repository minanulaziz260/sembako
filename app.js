/* ============================================================
   KASIR SEMBAKO — Toko Berkah
   Aplikasi Point of Sale (POS) interaktif
   ============================================================ */

// ---------- Utilities ----------
const rp = (n) => 'Rp' + (n || 0).toLocaleString('id-ID');
const $ = (sel, el = document) => el.querySelector(sel);
const todayKey = () => new Date().toISOString().slice(0, 10);
const uid = () => Math.random().toString(36).slice(2, 9);

// ---------- Product catalog ----------
const PRODUCTS = [
  { id: 'p1', name: 'Beras Premium', cat: 'Beras', price: 14000, unit: '/kg', emoji: '🌾', stock: 120 },
  { id: 'p2', name: 'Beras Medium', cat: 'Beras', price: 11500, unit: '/kg', emoji: '🍚', stock: 200 },
  { id: 'p3', name: 'Minyak Goreng 1L', cat: 'Minyak', price: 17500, unit: '/pcs', emoji: '🛢️', stock: 80 },
  { id: 'p4', name: 'Minyak Goreng 2L', cat: 'Minyak', price: 34000, unit: '/pcs', emoji: '🛢️', stock: 45 },
  { id: 'p5', name: 'Gula Pasir', cat: 'Gula', price: 15000, unit: '/kg', emoji: '🧂', stock: 90 },
  { id: 'p6', name: 'Gula Merah', cat: 'Gula', price: 18000, unit: '/kg', emoji: '🟤', stock: 30 },
  { id: 'p7', name: 'Telur Ayam', cat: 'Telur', price: 28000, unit: '/kg', emoji: '🥚', stock: 60 },
  { id: 'p8', name: 'Tepung Terigu', cat: 'Tepung', price: 12000, unit: '/kg', emoji: '🌼', stock: 70 },
  { id: 'p9', name: 'Tepung Beras', cat: 'Tepung', price: 13000, unit: '/pcs', emoji: '🍙', stock: 40 },
  { id: 'p10', name: 'Mie Instan Goreng', cat: 'Mie', price: 3200, unit: '/pcs', emoji: '🍜', stock: 300 },
  { id: 'p11', name: 'Mie Instan Kuah', cat: 'Mie', price: 3000, unit: '/pcs', emoji: '🍲', stock: 280 },
  { id: 'p12', name: 'Kopi Sachet', cat: 'Minuman', price: 1500, unit: '/pcs', emoji: '☕', stock: 500 },
  { id: 'p13', name: 'Teh Celup', cat: 'Minuman', price: 8500, unit: '/box', emoji: '🍵', stock: 55 },
  { id: 'p14', name: 'Susu Kental Manis', cat: 'Minuman', price: 11000, unit: '/kaleng', emoji: '🥛', stock: 65 },
  { id: 'p15', name: 'Garam Dapur', cat: 'Bumbu', price: 4000, unit: '/pcs', emoji: '🧂', stock: 110 },
  { id: 'p16', name: 'Kecap Manis', cat: 'Bumbu', price: 9500, unit: '/btl', emoji: '🫗', stock: 75 },
  { id: 'p17', name: 'Saus Sambal', cat: 'Bumbu', price: 8000, unit: '/btl', emoji: '🌶️', stock: 60 },
  { id: 'p18', name: 'Sabun Mandi', cat: 'Lainnya', price: 4500, unit: '/pcs', emoji: '🧼', stock: 130 },
  { id: 'p19', name: 'Deterjen Sachet', cat: 'Lainnya', price: 2500, unit: '/pcs', emoji: '🧴', stock: 220 },
  { id: 'p20', name: 'Gas LPG 3kg', cat: 'Lainnya', price: 22000, unit: '/tabung', emoji: '🔥', stock: 25 },
];

const CATEGORIES = ['Semua', ...[...new Set(PRODUCTS.map(p => p.cat))]];
const CAT_EMOJI = { Semua: '🛒', Beras: '🌾', Minyak: '🛢️', Gula: '🧂', Telur: '🥚', Tepung: '🌼', Mie: '🍜', Minuman: '☕', Bumbu: '🌶️', Lainnya: '📦' };

// ---------- State ----------
const state = {
  cart: JSON.parse(localStorage.getItem('ks_cart') || '[]'),
  sales: JSON.parse(localStorage.getItem('ks_sales') || '[]'),
  cat: 'Semua',
  search: '',
  view: 'pos',          // 'pos' | 'report'
  modal: null,          // null | 'payment' | 'receipt'
  lastTx: null,
};

const persist = () => {
  localStorage.setItem('ks_cart', JSON.stringify(state.cart));
  localStorage.setItem('ks_sales', JSON.stringify(state.sales));
};

// ---------- Cart ops ----------
const cartTotal = () => state.cart.reduce((s, i) => s + i.price * i.qty, 0);
const cartCount = () => state.cart.reduce((s, i) => s + i.qty, 0);

function addToCart(id) {
  const p = PRODUCTS.find(x => x.id === id);
  const found = state.cart.find(x => x.id === id);
  if (found) found.qty++;
  else state.cart.push({ id: p.id, name: p.name, price: p.price, emoji: p.emoji, unit: p.unit, qty: 1 });
  persist();
  toast(`${p.emoji} ${p.name} ditambahkan`);
  render();
}
function changeQty(id, d) {
  const it = state.cart.find(x => x.id === id);
  if (!it) return;
  it.qty += d;
  if (it.qty <= 0) state.cart = state.cart.filter(x => x.id !== id);
  persist(); render();
}
function removeItem(id) { state.cart = state.cart.filter(x => x.id !== id); persist(); render(); }
function clearCart() {
  if (!state.cart.length) return;
  state.cart = []; persist(); render();
}

// ---------- Payment ----------
let payCash = 0;
function openPayment() {
  if (!state.cart.length) { toast('Keranjang masih kosong'); return; }
  payCash = 0; state.modal = 'payment'; render();
}
function setCash(v) { payCash = v; renderModal(); }
function appendCash(d) {
  if (d === 'C') payCash = 0;
  else if (d === '000') payCash = payCash * 1000;
  else payCash = payCash * 10 + Number(d);
  renderModal();
}
function finishPayment() {
  const total = cartTotal();
  if (payCash < total) { toast('Uang tunai kurang!'); return; }
  const tx = {
    id: 'TRX' + Date.now().toString().slice(-8),
    date: new Date().toISOString(),
    items: JSON.parse(JSON.stringify(state.cart)),
    total, cash: payCash, change: payCash - total,
    count: cartCount(),
  };
  state.sales.unshift(tx);
  state.lastTx = tx;
  state.cart = [];
  state.modal = 'receipt';
  persist(); render();
}

// ---------- Report helpers ----------
const salesToday = () => state.sales.filter(s => s.date.slice(0, 10) === todayKey());
const revenueToday = () => salesToday().reduce((s, t) => s + t.total, 0);
const itemsSoldToday = () => salesToday().reduce((s, t) => s + t.count, 0);

// ---------- Toast ----------
function toast(msg) {
  let host = $('#toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toast-host';
    host.className = 'fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col items-center gap-2 pointer-events-none';
    document.body.appendChild(host);
  }
  const t = document.createElement('div');
  t.className = 'animate-toast bg-gray-900 dark:bg-white text-white dark:text-gray-900 px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium';
  t.textContent = msg;
  host.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 1600);
}

// ============================================================
//  RENDER
// ============================================================
function render() {
  const app = $('#app');
  app.innerHTML = `
    <div class="min-h-dvh flex flex-col">
      ${headerHTML()}
      <main class="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-4 py-4 w-full">
        ${state.view === 'pos' ? posHTML() : reportHTML()}
      </main>
    </div>
    <div id="modal-root"></div>
  `;
  bindStatic();
  renderModal();
}

function headerHTML() {
  return `
  <header class="sticky top-0 z-40 bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-lg shadow-orange-500/20">
    <div class="max-w-7xl mx-auto px-3 sm:px-4 py-3 flex items-center gap-3">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-10 h-10 rounded-xl bg-white/20 backdrop-blur grid place-items-center text-2xl shrink-0">🏪</div>
        <div class="min-w-0">
          <h1 class="font-bold text-base sm:text-lg leading-tight truncate">Toko Berkah</h1>
          <p class="text-[11px] text-orange-100 leading-tight">Kasir Sembako Digital</p>
        </div>
      </div>
      <div class="ml-auto flex items-center gap-1.5 bg-white/15 rounded-xl p-1">
        <button data-nav="pos" class="px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.view === 'pos' ? 'bg-white text-brand-600 shadow' : 'text-white hover:bg-white/10'}">🛒 Kasir</button>
        <button data-nav="report" class="px-3 py-1.5 rounded-lg text-xs font-semibold transition ${state.view === 'report' ? 'bg-white text-brand-600 shadow' : 'text-white hover:bg-white/10'}">📊 Laporan</button>
      </div>
    </div>
  </header>`;
}

// ---------- POS view ----------
function posHTML() {
  return `
  <div class="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start">
    <!-- Left: catalog -->
    <section class="space-y-3">
      <div class="relative">
        <span class="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
        <input id="search" value="${state.search}" placeholder="Cari produk sembako..."
          class="w-full pl-9 pr-3 py-2.5 rounded-xl border border-orange-200 dark:border-gray-700 bg-white dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-400 placeholder:text-gray-400" />
      </div>
      <div class="flex gap-2 overflow-x-auto scroll-area pb-1 -mx-1 px-1">
        ${CATEGORIES.map(c => `
          <button data-cat="${c}" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${state.cat === c
            ? 'bg-brand-500 border-brand-500 text-white shadow-sm'
            : 'bg-white dark:bg-gray-900 border-orange-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-brand-400'}">
            ${CAT_EMOJI[c] || ''} ${c}
          </button>`).join('')}
      </div>
      ${productGridHTML()}
    </section>
    <!-- Right: cart -->
    <aside class="lg:sticky lg:top-20">${cartHTML()}</aside>
  </div>`;
}

function productGridHTML() {
  let list = PRODUCTS.filter(p =>
    (state.cat === 'Semua' || p.cat === state.cat) &&
    p.name.toLowerCase().includes(state.search.toLowerCase()));
  if (!list.length) return `<div class="py-16 text-center text-gray-400">🙁 Produk tidak ditemukan</div>`;
  return `<div class="product-grid">
    ${list.map(p => {
      const inCart = state.cart.find(c => c.id === p.id);
      return `
      <button data-add="${p.id}" class="card-hover group relative text-left bg-white dark:bg-gray-900 rounded-2xl p-3 border border-orange-100 dark:border-gray-800 hover:border-brand-400 hover:shadow-lg hover:shadow-orange-200/40 dark:hover:shadow-none">
        ${inCart ? `<span class="absolute top-2 right-2 w-6 h-6 grid place-items-center rounded-full bg-brand-500 text-white text-[11px] font-bold animate-bounce-in">${inCart.qty}</span>` : ''}
        <div class="w-full aspect-square rounded-xl bg-orange-50 dark:bg-gray-800 grid place-items-center text-4xl mb-2 group-active:animate-pop">${p.emoji}</div>
        <p class="font-semibold text-[13px] leading-tight line-clamp-2 min-h-[2.4em]">${p.name}</p>
        <p class="text-[11px] text-gray-400 mb-1">Stok ${p.stock} ${p.unit.replace('/', '')}</p>
        <p class="font-bold text-brand-600 dark:text-brand-400">${rp(p.price)}<span class="text-[10px] font-normal text-gray-400">${p.unit}</span></p>
      </button>`;
    }).join('')}
  </div>`;
}

function cartHTML() {
  const total = cartTotal();
  return `
  <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 shadow-sm overflow-hidden flex flex-col max-h-[calc(100dvh-7rem)]">
    <div class="px-4 py-3 bg-orange-50 dark:bg-gray-800/60 flex items-center justify-between border-b border-orange-100 dark:border-gray-800">
      <h2 class="font-bold flex items-center gap-2">🧾 Keranjang <span class="text-xs font-medium text-gray-400">(${cartCount()} item)</span></h2>
      ${state.cart.length ? `<button id="clear-cart" class="text-xs text-red-500 hover:text-red-600 font-medium">Kosongkan</button>` : ''}
    </div>
    <div class="flex-1 overflow-y-auto scroll-area p-3 space-y-2 min-h-[120px]">
      ${state.cart.length ? state.cart.map(it => `
        <div class="flex items-center gap-2.5 bg-orange-50/50 dark:bg-gray-800/50 rounded-xl p-2 animate-fade-in">
          <div class="w-9 h-9 rounded-lg bg-white dark:bg-gray-700 grid place-items-center text-xl shrink-0">${it.emoji}</div>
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
      : `<div class="h-full grid place-items-center text-center text-gray-400 py-8">
           <div><div class="text-5xl mb-2">🛒</div><p class="text-sm">Keranjang kosong</p><p class="text-xs">Pilih produk untuk mulai transaksi</p></div>
         </div>`}
    </div>
    <div class="p-4 border-t border-orange-100 dark:border-gray-800 space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-gray-500 dark:text-gray-400">Total</span>
        <span class="text-2xl font-extrabold text-brand-600 dark:text-brand-400">${rp(total)}</span>
      </div>
      <button id="pay-btn" ${!state.cart.length ? 'disabled' : ''}
        class="w-full py-3 rounded-xl font-bold text-white transition ${state.cart.length
          ? 'bg-gradient-to-r from-brand-500 to-brand-600 hover:from-brand-600 hover:to-brand-700 shadow-lg shadow-orange-500/30 active:scale-[.98]'
          : 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'}">
        💵 Bayar Sekarang
      </button>
    </div>
  </div>`;
}

// ---------- Report view ----------
function reportHTML() {
  const today = salesToday();
  return `
  <div class="space-y-4">
    <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
      ${statCard('💰', 'Pendapatan Hari Ini', rp(revenueToday()), 'from-brand-500 to-brand-600')}
      ${statCard('🧾', 'Transaksi', today.length + 'x', 'from-amber-500 to-orange-500')}
      ${statCard('📦', 'Item Terjual', itemsSoldToday() + ' pcs', 'from-orange-400 to-brand-500')}
    </div>
    <div class="bg-white dark:bg-gray-900 rounded-2xl border border-orange-100 dark:border-gray-800 overflow-hidden">
      <div class="px-4 py-3 bg-orange-50 dark:bg-gray-800/60 border-b border-orange-100 dark:border-gray-800 flex items-center justify-between">
        <h2 class="font-bold">📋 Riwayat Transaksi</h2>
        ${state.sales.length ? `<button id="reset-sales" class="text-xs text-red-500 hover:text-red-600 font-medium">Reset Data</button>` : ''}
      </div>
      <div class="divide-y divide-orange-50 dark:divide-gray-800 max-h-[60vh] overflow-y-auto scroll-area">
        ${state.sales.length ? state.sales.map(t => `
          <button data-tx="${t.id}" class="w-full text-left px-4 py-3 hover:bg-orange-50/60 dark:hover:bg-gray-800/40 flex items-center gap-3 transition">
            <div class="w-10 h-10 rounded-xl bg-orange-100 dark:bg-gray-800 grid place-items-center text-lg shrink-0">🧾</div>
            <div class="min-w-0 flex-1">
              <p class="font-semibold text-[13px]">${t.id}</p>
              <p class="text-[11px] text-gray-400">${new Date(t.date).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })} • ${t.count} item</p>
            </div>
            <div class="text-right shrink-0">
              <p class="font-bold text-brand-600 dark:text-brand-400">${rp(t.total)}</p>
              <p class="text-[11px] text-gray-400">Lihat ›</p>
            </div>
          </button>`).join('')
        : `<div class="py-16 text-center text-gray-400"><div class="text-5xl mb-2">📭</div>Belum ada transaksi hari ini</div>`}
      </div>
    </div>
  </div>`;
}

function statCard(emoji, label, value, grad) {
  return `
  <div class="rounded-2xl p-4 bg-gradient-to-br ${grad} text-white shadow-lg shadow-orange-500/20">
    <div class="text-2xl mb-1">${emoji}</div>
    <p class="text-xs text-white/80">${label}</p>
    <p class="text-xl font-extrabold mt-0.5">${value}</p>
  </div>`;
}

// ============================================================
//  MODALS
// ============================================================
function renderModal() {
  const root = $('#modal-root');
  if (!root) return;
  if (!state.modal) { root.innerHTML = ''; return; }
  if (state.modal === 'payment') root.innerHTML = paymentModalHTML();
  if (state.modal === 'receipt') root.innerHTML = receiptModalHTML();
  bindModal();
}

function paymentModalHTML() {
  const total = cartTotal();
  const change = payCash - total;
  const quick = [total, 50000, 100000, 150000, 200000].filter((v, i, a) => a.indexOf(v) === i);
  return `
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="absolute inset-0 bg-black/50 animate-fade-in" data-close></div>
    <div class="relative w-full sm:max-w-md bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl shadow-2xl animate-slide-up max-h-[92dvh] overflow-y-auto scroll-area">
      <div class="sticky top-0 bg-white dark:bg-gray-900 px-5 pt-4 pb-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
        <h2 class="font-bold text-lg">💵 Pembayaran</h2>
        <button data-close class="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-800 grid place-items-center text-gray-500">✕</button>
      </div>
      <div class="p-5 space-y-4">
        <div class="rounded-2xl bg-orange-50 dark:bg-gray-800 p-4 text-center">
          <p class="text-xs text-gray-500">Total Belanja</p>
          <p class="text-3xl font-extrabold text-brand-600 dark:text-brand-400">${rp(total)}</p>
        </div>
        <div>
          <label class="text-xs text-gray-500 font-medium">Uang Tunai Diterima</label>
          <div class="mt-1 w-full px-4 py-3 rounded-xl border-2 border-brand-300 dark:border-gray-700 bg-white dark:bg-gray-950 text-2xl font-bold text-right ${payCash > 0 ? 'text-gray-900 dark:text-white' : 'text-gray-300'}">${rp(payCash)}</div>
        </div>
        <div class="grid grid-cols-3 gap-2">
          ${quick.map(v => `<button data-cash="${v}" class="py-2 rounded-xl bg-orange-100 dark:bg-gray-800 text-brand-700 dark:text-brand-300 font-semibold text-xs hover:bg-orange-200 transition">${v === total ? 'Uang Pas' : rp(v)}</button>`).join('')}
        </div>
        <div class="grid grid-cols-3 gap-2">
          ${['1','2','3','4','5','6','7','8','9','000','0','C'].map(k => `
            <button data-key="${k}" class="keypad-btn py-3.5 rounded-xl font-bold text-lg ${k === 'C' ? 'bg-red-100 dark:bg-red-900/40 text-red-600' : 'bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-100'}">${k}</button>`).join('')}
        </div>
        <div class="flex items-center justify-between px-1">
          <span class="text-gray-500">Kembalian</span>
          <span class="text-xl font-bold ${change >= 0 ? 'text-green-600' : 'text-gray-300'}">${rp(change >= 0 ? change : 0)}</span>
        </div>
        <button data-finish class="w-full py-3.5 rounded-xl font-bold text-white transition ${payCash >= total
          ? 'bg-gradient-to-r from-green-500 to-emerald-600 shadow-lg shadow-green-500/30 active:scale-[.98]'
          : 'bg-gray-300 dark:bg-gray-700 cursor-not-allowed'}">
          ✅ Selesaikan Transaksi
        </button>
      </div>
    </div>
  </div>`;
}

function receiptModalHTML() {
  const t = state.lastTx;
  if (!t) return '';
  return `
  <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div class="absolute inset-0 bg-black/50 animate-fade-in" data-close></div>
    <div class="relative w-full sm:max-w-sm bg-white dark:bg-gray-900 rounded-t-3xl sm:rounded-3xl shadow-2xl animate-slide-up max-h-[92dvh] overflow-y-auto scroll-area">
      <div class="p-5 text-center border-b border-gray-100 dark:border-gray-800">
        <div class="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/40 grid place-items-center text-3xl mx-auto mb-2 animate-bounce-in">✅</div>
        <h2 class="font-bold text-lg">Transaksi Berhasil!</h2>
        <p class="text-xs text-gray-400">Kembalian ${rp(t.change)}</p>
      </div>
      <div id="print-receipt" class="p-5 font-mono text-[12px] text-gray-700 dark:text-gray-200">
        <div class="text-center mb-2">
          <p class="font-bold text-sm tracking-wide">🏪 TOKO BERKAH</p>
          <p class="text-[10px] text-gray-400">Jl. Sembako Makmur No.1</p>
          <p class="text-[10px] text-gray-400">${t.id} • ${new Date(t.date).toLocaleString('id-ID')}</p>
        </div>
        <div class="dashed-line my-2"></div>
        ${t.items.map(i => `
          <div class="flex justify-between gap-2">
            <span class="truncate">${i.emoji} ${i.name}</span>
            <span class="shrink-0">${i.qty}×${(i.price/1000)}k</span>
          </div>
          <div class="text-right text-gray-400 mb-1">${rp(i.price * i.qty)}</div>`).join('')}
        <div class="dashed-line my-2"></div>
        <div class="flex justify-between font-bold text-sm"><span>TOTAL</span><span>${rp(t.total)}</span></div>
        <div class="flex justify-between"><span>Tunai</span><span>${rp(t.cash)}</span></div>
        <div class="flex justify-between"><span>Kembali</span><span>${rp(t.change)}</span></div>
        <div class="dashed-line my-2"></div>
        <p class="text-center text-[10px] text-gray-400 mt-2">~ Terima Kasih Telah Berbelanja ~<br/>Barang yang sudah dibeli tidak dapat ditukar</p>
      </div>
      <div class="p-4 grid grid-cols-2 gap-2 border-t border-gray-100 dark:border-gray-800">
        <button data-print class="py-3 rounded-xl bg-gray-100 dark:bg-gray-800 font-semibold text-gray-700 dark:text-gray-200 active:scale-95 transition">🖨️ Cetak</button>
        <button data-close class="py-3 rounded-xl bg-gradient-to-r from-brand-500 to-brand-600 text-white font-semibold shadow-lg shadow-orange-500/30 active:scale-95 transition">🛒 Transaksi Baru</button>
      </div>
    </div>
  </div>`;
}

// ============================================================
//  EVENT BINDING
// ============================================================
function bindStatic() {
  document.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { state.view = b.dataset.nav; render(); });
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addToCart(b.dataset.add));
  document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { state.cat = b.dataset.cat; render(); });
  document.querySelectorAll('[data-inc]').forEach(b => b.onclick = () => changeQty(b.dataset.inc, 1));
  document.querySelectorAll('[data-dec]').forEach(b => b.onclick = () => changeQty(b.dataset.dec, -1));
  const cc = $('#clear-cart'); if (cc) cc.onclick = clearCart;
  const pb = $('#pay-btn'); if (pb) pb.onclick = openPayment;
  const rs = $('#reset-sales'); if (rs) rs.onclick = () => { if (confirm('Hapus semua riwayat transaksi?')) { state.sales = []; persist(); render(); } };
  document.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => { state.lastTx = state.sales.find(s => s.id === b.dataset.tx); state.modal = 'receipt'; render(); });
  const s = $('#search');
  if (s) s.oninput = (e) => { state.search = e.target.value; const list = $('.product-grid')?.parentElement; if (list) { const grid = document.createElement('div'); grid.innerHTML = productGridHTML(); list.querySelector('.product-grid')?.replaceWith(grid.firstElementChild); document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addToCart(b.dataset.add)); } };
}

function bindModal() {
  document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => { state.modal = null; render(); });
  document.querySelectorAll('[data-key]').forEach(b => b.onclick = () => appendCash(b.dataset.key));
  document.querySelectorAll('[data-cash]').forEach(b => b.onclick = () => setCash(Number(b.dataset.cash)));
  const f = $('[data-finish]'); if (f) f.onclick = finishPayment;
  const p = $('[data-print]'); if (p) p.onclick = () => window.print();
}

// ---------- Boot ----------
render();
