// ====== KONFIGURASI SUPABASE ======
// Supabase Dashboard > Project Settings > API
const SUPABASE_URL = 'https://XXXX.supabase.co';
const SUPABASE_ANON_KEY = 'ISI_ANON_KEY';
// ==================================

const configured = !SUPABASE_URL.includes('XXXX') && !SUPABASE_ANON_KEY.startsWith('ISI_');
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const DEMO = [
  { id: 1, name: 'Trailblazer 29', brand: 'Polygon', category: 'Gunung', price: 4850000, stock: 8, description: 'MTB 29 inci, rangka alloy, 21 speed, rem cakram hidrolik.' },
  { id: 2, name: 'Fold Mini 20', brand: 'Pacific', category: 'Lipat', price: 2950000, stock: 10, description: 'Sepeda lipat 20 inci, 7 speed, ringan dan mudah dibawa.' },
  { id: 3, name: 'Velocity R7', brand: 'Polygon', category: 'Balap', price: 7900000, stock: 4, description: 'Road bike aluminium, groupset 2x8, garpu karbon.' },
  { id: 4, name: 'Kota Klasik', brand: 'Pacific', category: 'Kota', price: 2150000, stock: 15, description: 'Sepeda kota gaya klasik dengan keranjang depan dan bel.' },
  { id: 5, name: 'Bocil Rider 16', brand: 'Wimcycle', category: 'Anak', price: 1350000, stock: 20, description: 'Sepeda anak 16 inci dengan roda bantu.' }
];

const $ = (id) => document.getElementById(id);
const rupiah = (n) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { products: [], category: 'Semua', query: '', sort: 'new', cart: loadCart() };

function loadCart() {
  try { return JSON.parse(localStorage.getItem('gowes-cart')) || {}; } catch { return {}; }
}
function saveCart() {
  try { localStorage.setItem('gowes-cart', JSON.stringify(state.cart)); } catch {}
}

const BIKE_SVG = '<svg viewBox="0 0 440 240" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><circle cx="110" cy="170" r="70"/><circle cx="330" cy="170" r="70"/><path d="M110 170 L185 90 L210 170 Z"/><path d="M185 90 L300 90 L210 170"/><path d="M300 90 L330 170"/><path d="M300 90 L292 66 L322 62"/></g></svg>';

// ---------- Data ----------
async function loadProducts() {
  $('status').textContent = 'Memuat produk…';
  if (!configured) {
    $('demoBanner').hidden = false;
    state.products = DEMO;
    return;
  }
  const { data, error } = await db.from('products').select('*').order('created_at', { ascending: false });
  if (error) {
    $('status').textContent = 'Produk gagal dimuat. Periksa URL, anon key, dan kebijakan RLS di Supabase.';
    console.error(error);
    state.failed = true;
    $('grid').innerHTML = '';
    return;
  }
  state.products = data;
}

// ---------- Katalog ----------
function renderChips() {
  const cats = ['Semua', ...new Set(state.products.map((p) => p.category))];
  $('chips').innerHTML = cats.map((c) =>
    `<button class="chip" role="tab" aria-selected="${c === state.category}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
}

function visibleProducts() {
  const q = state.query.trim().toLowerCase();
  let list = state.products.filter((p) =>
    (state.category === 'Semua' || p.category === state.category) &&
    (!q || `${p.name} ${p.brand}`.toLowerCase().includes(q)));
  if (state.sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
  if (state.sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
  return list;
}

function renderGrid() {
  if (state.failed) return;
  const list = visibleProducts();
  $('status').textContent = list.length ? `${list.length} sepeda` : 'Tidak ada sepeda yang cocok. Coba kategori atau kata kunci lain.';
  $('grid').innerHTML = list.map((p, i) => `
    <article class="card" style="--i:${Math.min(i, 10)}">
      <div class="thumb"><span class="tag">${esc(p.category)}</span>${p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : BIKE_SVG}</div>
      <div class="card-body">
        <span class="meta">${esc(p.brand)}</span>
        <h3>${esc(p.name)}</h3>
        <p class="desc">${esc(p.description)}</p>
        <span class="price">${rupiah(p.price)}</span>
        <span class="stock ${p.stock <= 3 ? 'low' : ''}">${p.stock > 0 ? `Stok ${p.stock}` : 'Stok habis'}</span>
        <button class="btn add" data-add="${p.id}" ${p.stock < 1 ? 'disabled' : ''}>Tambah ke keranjang</button>
      </div>
    </article>`).join('');
}

// ---------- Keranjang ----------
const findProduct = (id) => state.products.find((p) => String(p.id) === String(id));

function cartLines() {
  return Object.entries(state.cart)
    .map(([id, qty]) => ({ p: findProduct(id), qty }))
    .filter((l) => l.p);
}
const cartTotal = () => cartLines().reduce((s, l) => s + l.p.price * l.qty, 0);

function addToCart(id) {
  const p = findProduct(id);
  if (!p) return;
  const now = state.cart[id] || 0;
  if (now >= p.stock) { toast(`Stok ${p.name} hanya ${p.stock}.`); return false; }
  state.cart[id] = now + 1;
  saveCart(); renderCart(); bump();
  toast(`${p.name} masuk keranjang.`);
  return true;
}

function changeQty(id, delta) {
  const p = findProduct(id);
  const next = (state.cart[id] || 0) + delta;
  if (next <= 0) delete state.cart[id];
  else if (next > p.stock) return toast(`Stok ${p.name} hanya ${p.stock}.`);
  else state.cart[id] = next;
  saveCart(); renderCart();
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
        <button data-dec="${p.id}" aria-label="Kurangi">−</button>
        <span>${qty}</span>
        <button data-inc="${p.id}" aria-label="Tambah">+</button>
      </div>
      <button class="remove" data-del="${p.id}">Hapus</button>
    </div>`).join('') : '<p class="cart-empty">Keranjang masih kosong. Pilih sepeda dari katalog.</p>';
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
  const total = cartTotal();
  const btn = $('submitOrder');
  btn.disabled = true;

  try {
    if (configured) {
      const orderId = crypto.randomUUID();
      const { error: e1 } = await db.from('orders').insert({
        id: orderId,
        customer_name: form.name.value.trim(),
        phone: form.phone.value.trim(),
        address: form.address.value.trim(),
        total
      });
      if (e1) throw e1;
      const { error: e2 } = await db.from('order_items').insert(
        lines.map(({ p, qty }) => ({ order_id: orderId, product_id: p.id, qty, price: p.price })));
      if (e2) throw e2;
    }
    state.cart = {};
    saveCart(); renderCart();
    $('checkout').close(); setDrawer(false); form.reset();
    toast('Pesanan terkirim. Kami akan menghubungi lewat WhatsApp.');
  } catch (err) {
    console.error(err);
    toast('Pesanan gagal dikirim. Periksa koneksi lalu coba lagi.');
  } finally {
    btn.disabled = false;
  }
}

// ---------- UI ----------
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

document.addEventListener('click', (e) => {
  const t = e.target;
  if (t.dataset.cat) { state.category = t.dataset.cat; renderChips(); renderGrid(); }
  if (t.dataset.add && addToCart(t.dataset.add)) flash(t);
  if (t.dataset.inc) changeQty(t.dataset.inc, 1);
  if (t.dataset.dec) changeQty(t.dataset.dec, -1);
  if (t.dataset.del) { delete state.cart[t.dataset.del]; saveCart(); renderCart(); }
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

function bump() {
  const c = $('cartCount');
  c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump');
}
function flash(btn) {
  btn.textContent = 'Ditambahkan';
  btn.classList.add('done');
  setTimeout(() => { btn.textContent = 'Tambah ke keranjang'; btn.classList.remove('done'); }, 1200);
}
window.addEventListener('scroll', () => $('top').classList.toggle('scrolled', window.scrollY > 8), { passive: true });

(async function init() {
  renderCart();
  $('grid').innerHTML = '<div class="card skel"></div>'.repeat(6);
  await loadProducts();
  renderChips();
  renderGrid();
  renderCart();
})();