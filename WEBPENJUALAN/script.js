// ---------- Koneksi Supabase ----------
// URL = alamat dasar saja (tanpa /rest/v1/). KEY = publishable key. Keduanya WAJIB di dalam tanda kutip.
const SUPABASE_URL = 'https://nsrrediixagzswrejmbh.supabase.co';
const SUPABASE_KEY = 'sb_publishable_XkICCyZgBvRTzrSgrW_tpg_bnHCm7sv';

const configured = !SUPABASE_URL.includes('PROJECT-ANDA') && !SUPABASE_KEY.includes('GANTI_INI');
const db = configured && window.supabase
  ? window.supabase.createClient(SUPABASE_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, ''), SUPABASE_KEY)
  : null;

const $ = (id) => document.getElementById(id);
const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BIKE_SVG = '<svg viewBox="0 0 440 240" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><circle cx="110" cy="170" r="70"/><circle cx="330" cy="170" r="70"/><path d="M110 170 L185 90 L210 170 Z"/><path d="M185 90 L300 90 L210 170"/><path d="M300 90 L330 170"/><path d="M300 90 L292 66 L322 62"/></g></svg>';

function loadCart() {
  try { return JSON.parse(localStorage.getItem('gowes-cart')) || {}; } catch { return {}; }
}
function saveCart() {
  try { localStorage.setItem('gowes-cart', JSON.stringify(state.cart)); } catch {}
}
const state = { products: [], category: 'Semua', query: '', sort: 'new', cart: loadCart() };

// ---------- Bantuan ----------
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function explainError(err, prefix) {
  const msg = String(err?.message || '');
  const code = String(err?.code || '');
  let hint = msg;
  if (code === 'PGRST205' || code === '42P01' || /does not exist|schema cache/i.test(msg)) hint = 'Tabel belum ada. Jalankan supabase.sql di SQL Editor.';
  else if (code === '42501' || /row-level security|permission denied/i.test(msg)) hint = 'Izin ditolak. Jalankan supabase.sql (bagian RLS dan GRANT).';
  else if (err?.status === 401 || /api key|jwt|unauthorized/i.test(msg)) hint = 'API key atau URL salah. Periksa bagian atas script.js.';
  else if (/fetch|network/i.test(msg)) hint = 'Tidak bisa terhubung ke Supabase. Periksa internet dan URL.';
  return `${prefix} ${hint}`;
}

// Tes koneksi: buka Console (F12), ketik testConnection() lalu Enter
async function testConnection() {
  if (!db) { console.error('Database belum tersambung (library gagal dimuat atau URL/key belum diisi).'); return false; }
  const { count, error } = await db.from('products').select('*', { count: 'exact', head: true });
  if (error) { console.error('Koneksi gagal:', error.code, error.message, '\n' + explainError(error, 'Penyebab:')); return false; }
  console.log(`Koneksi berhasil. Jumlah produk: ${count}`);
  return true;
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

// ---------- Data ----------
function fail(msg) {
  state.failed = true;
  $('status').textContent = msg;
  $('grid').innerHTML = '';
}

async function loadProducts() {
  $('status').textContent = 'Memuat produk…';
  if (!db) {
    return fail(window.supabase
      ? 'Database belum tersambung. Periksa URL dan key di bagian atas script.js.'
      : 'Library Supabase gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.');
  }
  const { data, error } = await db.from('products').select('*').order('created_at', { ascending: false });
  if (error) { console.error(error); return fail(explainError(error, 'Produk gagal dimuat.')); }
  state.products = data.map((p) => ({ ...p, price: Number(p.price), stock: Number(p.stock) }));
}

// ---------- Katalog ----------
function renderChips() {
  const cats = ['Semua', ...new Set(state.products.map((p) => p.category))];
  $('chips').innerHTML = cats.map((c) =>
    `<button class="chip" role="tab" aria-selected="${c === state.category}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
}

function visibleProducts() {
  const q = state.query.trim().toLowerCase();
  const list = state.products.filter((p) =>
    (state.category === 'Semua' || p.category === state.category) &&
    (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q)));
  if (state.sort === 'low') list.sort((a, b) => a.price - b.price);
  if (state.sort === 'high') list.sort((a, b) => b.price - a.price);
  return list;
}

function renderGrid() {
  if (state.failed) return;
  const list = visibleProducts();
  $('status').textContent = list.length ? `${list.length} sepeda` : 'Tidak ada sepeda yang cocok.';
  $('grid').innerHTML = list.map((p, i) => `
    <article class="card" style="--i:${Math.min(i, 10)}">
      <div class="thumb"><span class="tag">${esc(p.category)}</span>${p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : BIKE_SVG}</div>
      <div class="card-body">
        <span class="meta">${esc(p.brand)}</span>
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.description)}</p>
        <span class="price">${rupiah(p.price)}</span>
        <span class="stock ${p.stock <= 3 ? 'low' : ''}">${p.stock > 0 ? `Stok ${p.stock}` : 'Stok habis'}</span>
        <button class="btn add" data-add="${esc(p.id)}" ${p.stock < 1 ? 'disabled' : ''}>Tambah ke keranjang</button>
      </div>
    </article>`).join('');
}

// ---------- Keranjang ----------
const findProduct = (id) => state.products.find((p) => String(p.id) === String(id));
const cartLines = () => Object.entries(state.cart)
  .map(([id, qty]) => ({ p: findProduct(id), qty }))
  .filter((l) => l.p);
const cartTotal = () => cartLines().reduce((s, l) => s + l.p.price * l.qty, 0);

function changeQty(id, delta) {
  const p = findProduct(id);
  if (!p) return false;
  const next = (state.cart[id] || 0) + delta;
  if (delta > 0 && next > p.stock) { toast(`Stok ${p.name} hanya ${p.stock}.`); return false; }
  if (next <= 0) delete state.cart[id];
  else state.cart[id] = next;
  saveCart(); renderCart();
  return true;
}

function renderCart() {
  const lines = cartLines();
  $('cartCount').textContent = lines.reduce((s, l) => s + l.qty, 0);
  $('cartTotal').textContent = rupiah(cartTotal());
  $('checkoutBtn').disabled = !lines.length;
  $('cartList').innerHTML = lines.length ? lines.map(({ p, qty }) => `
    <div class="cart-item">
      <strong>${esc(p.name)}</strong><span>${rupiah(p.price * qty)}</span>
      <div class="qty">
        <button data-dec="${esc(p.id)}" aria-label="Kurangi">−</button>
        <span>${qty}</span>
        <button data-inc="${esc(p.id)}" aria-label="Tambah">+</button>
      </div>
      <button class="remove" data-del="${esc(p.id)}">Hapus</button>
    </div>`).join('') : '<p class="cart-empty">Keranjang masih kosong.</p>';
}

function setDrawer(open) {
  $('drawer').classList.toggle('open', open);
  $('drawer').setAttribute('aria-hidden', String(!open));
  $('overlay').classList.toggle('show', open);
  document.body.style.overflow = open ? 'hidden' : '';
}

// ---------- Pemesanan ----------
async function submitOrder(e) {
  e.preventDefault();
  const form = e.target;
  const lines = cartLines();
  if (!lines.length) return;
  const btn = $('submitOrder');
  btn.disabled = true;
  try {
    if (!db) throw new Error('Database belum tersambung.');
    const fd = new FormData(form);
    const orderId = uuid();
    const { error: e1 } = await db.from('orders').insert({
      id: orderId,
      customer_name: String(fd.get('name')).trim(),
      phone: String(fd.get('phone')).trim(),
      address: String(fd.get('address')).trim(),
      total: cartTotal()
    });
    if (e1) throw e1;
    const { error: e2 } = await db.from('order_items').insert(
      lines.map(({ p, qty }) => ({ order_id: orderId, product_id: p.id, qty, price: p.price })));
    if (e2) throw e2;
    state.cart = {};
    saveCart(); renderCart();
    $('checkout').close(); setDrawer(false); form.reset();
    toast('Pesanan terkirim. Kami akan menghubungi lewat WhatsApp.');
  } catch (err) {
    console.error(err);
    alert(explainError(err, 'Pesanan gagal dikirim.'));
  } finally {
    btn.disabled = false;
  }
}

// ---------- Event ----------
document.addEventListener('click', (e) => {
  const { cat, add, inc, dec, del } = e.target.dataset || {};
  if (cat) { state.category = cat; renderChips(); renderGrid(); }
  if (add && changeQty(add, 1)) toast('Masuk keranjang.');
  if (inc) changeQty(inc, 1);
  if (dec) changeQty(dec, -1);
  if (del) { delete state.cart[del]; saveCart(); renderCart(); }
});
$('search').addEventListener('input', (e) => { state.query = e.target.value; renderGrid(); });
$('sort').addEventListener('change', (e) => { state.sort = e.target.value; renderGrid(); });
$('openCart').addEventListener('click', () => setDrawer(true));
$('closeCart').addEventListener('click', () => setDrawer(false));
$('overlay').addEventListener('click', () => setDrawer(false));
$('checkoutBtn').addEventListener('click', () => { $('sumTotal').textContent = rupiah(cartTotal()); $('checkout').showModal(); });
$('cancelOrder').addEventListener('click', () => $('checkout').close());
$('orderForm').addEventListener('submit', submitOrder);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });
window.addEventListener('scroll', () => $('top').classList.toggle('scrolled', window.scrollY > 8), { passive: true });

(async function init() {
  renderCart();
  $('grid').innerHTML = '<div class="card skel"></div>'.repeat(6);
  await loadProducts();
  renderChips();
  renderGrid();
  renderCart();
})();
