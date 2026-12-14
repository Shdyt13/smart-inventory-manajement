import { icon } from './icons.js';
import { captureFlipPositions, playFlipAnimation, staggerAttrs } from '../utils/motion.js';

const money = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 2,
});
const quantityFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

function formatMoney(value) {
  return money.format(Number(value) || 0);
}

function formatQuantity(value) {
  return quantityFormat.format(Number(value) || 0);
}

function formatDate(value, includeTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return (includeTime ? dateTimeFormat : dateFormat).format(date);
}

function categoryName(id, categories) {
  return categories.find((category) => category.id === id)?.name ?? 'Kategori tidak tersedia';
}

function unitName(id, units) {
  const unit = units.find((item) => item.id === id);
  return unit ? `${unit.name} (${unit.symbol})` : 'Satuan tidak tersedia';
}

function stockStatus(product) {
  const current = Number(product.current_stock) || 0;
  const minimum = Number(product.minimum_stock) || 0;
  if (current <= 0) return { label: 'Habis', className: 'status-empty' };
  if (current <= minimum) return { label: 'Menipis', className: 'status-low' };
  return { label: 'Aman', className: 'status-good' };
}

function movementLabel(type) {
  return ({
    IN: 'Stok masuk',
    OUT: 'Stok keluar',
    ADJUSTMENT: 'Penyesuaian',
    RETURN: 'Retur',
  })[type] ?? type;
}

function movementBadge(movement) {
  const type = movement.transaction_type;
  const isIn = type === 'IN' || type === 'RETURN' || (type === 'ADJUSTMENT' && Number(movement.base_quantity) > 0);
  return `<span class="movement-badge ${isIn ? 'movement-in' : 'movement-out'}">${type === 'ADJUSTMENT' ? '±' : isIn ? '+' : '−'} ${movementLabel(type)}</span>`;
}

function activeProducts(data) {
  return data.products.filter((product) => product.status !== 'archived' && !product.deleted_at);
}

function productSearchMatch(product, query, data) {
  if (!query) return true;
  const text = [
    product.name,
    product.sku,
    product.barcode,
    categoryName(product.category_id, data.categories),
  ].join(' ').toLocaleLowerCase();
  return text.includes(query.toLocaleLowerCase());
}

function productRows(data, filters = {}) {
  const query = filters.query ?? '';
  const category = filters.category ?? '';
  const stock = filters.stock ?? '';
  const supplier = filters.supplier ?? '';
  const minPrice = filters.minPrice === '' ? null : Number(filters.minPrice);
  const maxPrice = filters.maxPrice === '' ? null : Number(filters.maxPrice);
  const status = filters.status || 'active';
  const supplierProductIds = supplier
    ? new Set(data.movements.filter((movement) => movement.supplier_id === supplier).map((movement) => movement.product_id))
    : null;

  const products = data.products.filter((product) => {
    const archived = product.status === 'archived' || Boolean(product.deleted_at);
    if (status === 'active' && archived) return false;
    if (status === 'archived' && !archived) return false;
    if (category && product.category_id !== category) return false;
    if (!productSearchMatch(product, query, data)) return false;
    if (supplierProductIds && !supplierProductIds.has(product.id)) return false;
    if (minPrice !== null && Number(product.purchase_price) < minPrice) return false;
    if (maxPrice !== null && Number(product.purchase_price) > maxPrice) return false;
    if (stock) {
      const current = Number(product.current_stock) || 0;
      const minimum = Number(product.minimum_stock) || 0;
      if (stock === 'empty' && current > 0) return false;
      if (stock === 'low' && current > minimum) return false;
      if (stock === 'safe' && current <= minimum) return false;
    }
    return true;
  });

  if (status === 'active') {
    products.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  } else {
    products.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }
  return products;
}

function productTableRows(data, filters = {}) {
  const products = productRows(data, filters);
  if (!products.length) {
    return `<tr><td class="table-empty" colspan="8">${filters.query || filters.category || filters.stock || filters.supplier || filters.minPrice || filters.maxPrice ? 'Tidak ada produk yang cocok dengan filter.' : 'Belum ada produk. Tambahkan produk pertama untuk mulai mencatat persediaan.'}</td></tr>`;
  }

  return products.map((product) => {
    const status = stockStatus(product);
    const archived = product.status === 'archived' || Boolean(product.deleted_at);
    const category = categoryName(product.category_id, data.categories);
    const unit = data.units.find((item) => item.id === product.unit_id);
    return `
      <tr data-flip-id="${escapeHtml(product.id)}">
        <td><strong class="table-primary">${escapeHtml(product.name)}</strong><small class="table-secondary">${escapeHtml(product.sku)}${product.barcode ? ` · ${escapeHtml(product.barcode)}` : ''}</small></td>
        <td>${escapeHtml(category)}</td>
        <td>${formatQuantity(product.current_stock)} <span class="unit-muted">${escapeHtml(unit?.symbol ?? '')}</span></td>
        <td>${formatQuantity(product.minimum_stock)} <span class="unit-muted">${escapeHtml(unit?.symbol ?? '')}</span></td>
        <td>${formatMoney(product.purchase_price)}</td>
        <td><span class="status-badge ${archived ? 'status-archived' : status.className}">${archived ? 'Diarsipkan' : status.label}</span></td>
        <td class="table-actions">${archived
          ? `<button class="icon-button" type="button" data-action="restore-product" data-id="${escapeHtml(product.id)}" aria-label="Pulihkan ${escapeHtml(product.name)}">${icon('arrow')}</button>`
          : `<button class="icon-button" type="button" data-action="product-code" data-id="${escapeHtml(product.id)}" aria-label="Buat label barcode dan QR ${escapeHtml(product.name)}">${icon('barcode')}</button><button class="icon-button" type="button" data-action="edit-product" data-id="${escapeHtml(product.id)}" aria-label="Edit ${escapeHtml(product.name)}">${icon('edit')}</button><button class="icon-button is-danger" type="button" data-action="delete-product" data-id="${escapeHtml(product.id)}" aria-label="Arsipkan ${escapeHtml(product.name)}">${icon('trash')}</button>`}
        </td>
      </tr>
    `;
  }).join('');
}

function categoryOptions(categories, selected = '') {
  return `<option value="">Semua kategori</option>${categories
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((category) => `<option value="${escapeHtml(category.id)}" ${category.id === selected ? 'selected' : ''}>${escapeHtml(category.name)}</option>`)
    .join('')}`;
}

function supplierOptions(suppliers, selected = '') {
  return `<option value="">Semua supplier</option>${suppliers
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((supplier) => `<option value="${escapeHtml(supplier.id)}" ${supplier.id === selected ? 'selected' : ''}>${escapeHtml(supplier.name)}</option>`)
    .join('')}`;
}

export function renderDashboard(data) {
  const products = activeProducts(data);
  const lowCount = products.filter((product) => {
    const current = Number(product.current_stock) || 0;
    return current > 0 && current <= (Number(product.minimum_stock) || 0);
  }).length;
  const emptyCount = products.filter((product) => (Number(product.current_stock) || 0) <= 0).length;
  const totalStock = products.reduce((sum, product) => sum + (Number(product.current_stock) || 0), 0);
  const valuation = products.reduce(
    (sum, product) => sum + (Number(product.current_stock) || 0) * (Number(product.purchase_price) || 0),
    0,
  );
  const recent = data.movements
    .slice()
    .sort((a, b) => new Date(b.created_at ?? b.transaction_date) - new Date(a.created_at ?? a.transaction_date))
    .slice(0, 5);
  const alerts = products
    .filter((product) => (Number(product.current_stock) || 0) <= (Number(product.minimum_stock) || 0))
    .sort((a, b) => (Number(a.current_stock) || 0) - (Number(b.current_stock) || 0))
    .slice(0, 5);

  const hasUnits = data.units.some((unit) => !unit.base_unit_id);
  const hasCategories = data.categories.length > 0;
  const hasProducts = products.length > 0;
  const needsOnboarding = !hasUnits || !hasCategories || !hasProducts;
  const onboardingCard = needsOnboarding ? `
    <section class="surface-card onboarding-card" aria-label="Langkah mulai cepat">
      <div class="card-heading">
        <div>
          <span class="section-kicker">MULAI DALAM 3 LANGKAH MUDAH</span>
          <h3>Siapkan catatan stok usaha Anda</h3>
        </div>
        <a class="text-link" href="#/showcase">Lihat panduan lengkap ${icon('arrow')}</a>
      </div>
      <div class="onboarding-steps">
        <div class="onboarding-step ${hasUnits ? 'is-done' : ''}">
          <span class="onboarding-badge">${hasUnits ? '✓' : '1'}</span>
          <div class="onboarding-copy"><strong>Siapkan satuan barang</strong><small>Contoh: Pcs, Dus, Box, Kg, atau Liter.</small></div>
          ${hasUnits ? '<span class="status-badge status-good">Selesai</span>' : '<div class="onboarding-actions"><button class="button button-primary button-small" type="button" data-action="seed-default-units">Isi Satuan Umum</button><button class="button button-secondary button-small" type="button" data-action="add-unit">Buat Sendiri</button></div>'}
        </div>
        <div class="onboarding-step ${hasCategories ? 'is-done' : ''}">
          <span class="onboarding-badge">${hasCategories ? '✓' : '2'}</span>
          <div class="onboarding-copy"><strong>Buat kategori barang</strong><small>Kelompokkan produk agar mudah dicari (mis. Makanan, Minuman).</small></div>
          ${hasCategories ? '<span class="status-badge status-good">Selesai</span>' : '<button class="button button-primary button-small" type="button" data-action="add-category">Tambah Kategori</button>'}
        </div>
        <div class="onboarding-step ${hasProducts ? 'is-done' : ''}">
          <span class="onboarding-badge">${hasProducts ? '✓' : '3'}</span>
          <div class="onboarding-copy"><strong>Masukkan produk pertama</strong><small>Catat nama barang, harga modal, dan stok awal yang ada di toko.</small></div>
          ${hasProducts ? '<span class="status-badge status-good">Selesai</span>' : `<button class="button button-primary button-small" type="button" data-action="add-product" ${hasUnits && hasCategories ? '' : 'disabled'}>Tambah Produk</button>`}
        </div>
      </div>
    </section>
  ` : '';

  return `
    <section class="welcome-card">
      <div class="welcome-copy">
        <span class="section-kicker">SMART INVENTORY MANAGEMENT</span>
        <h2>Kelola stok usaha lebih rapi &amp; tenang.</h2>
        <p>Semua data barang tersimpan langsung di perangkat ini dan tetap bisa dipakai walau tanpa internet.</p>
        <div class="button-group">
          <button class="button button-primary" type="button" data-action="add-product">${icon('plus')} Tambah produk</button>
          <button class="button button-secondary" type="button" data-action="stock-in">${icon('arrows')} Catat stok masuk</button>
        </div>
      </div>
      <div class="welcome-mark" aria-hidden="true"><div class="mark-box mark-a"></div><div class="mark-box mark-b"></div><div class="mark-box mark-c"></div><span>G</span></div>
    </section>
    ${onboardingCard}
    <section class="metrics-grid" aria-label="Ringkasan inventaris">
      <article class="metric-card"><div class="metric-heading"><span>Total produk</span>${icon('box')}</div><strong data-roll-value="${products.length}" data-roll-format="integer">${products.length}</strong><small>Jenis barang aktif</small></article>
      <article class="metric-card"><div class="metric-heading"><span>Kategori</span>${icon('layers')}</div><strong data-roll-value="${data.categories.length}" data-roll-format="integer">${data.categories.length}</strong><small>Kelompok barang</small></article>
      <article class="metric-card"><div class="metric-heading"><span>Pemasok</span>${icon('users')}</div><strong data-roll-value="${data.suppliers.length}" data-roll-format="integer">${data.suppliers.length}</strong><small>Pemasok tercatat</small></article>
      <article class="metric-card"><div class="metric-heading"><span>Total stok</span>${icon('box')}</div><strong data-roll-value="${totalStock}" data-roll-format="quantity">${formatQuantity(totalStock)}</strong><small>Total seluruh barang</small></article>
      <article class="metric-card"><div class="metric-heading"><span>Nilai persediaan</span>${icon('chart')}</div><strong class="metric-money" data-roll-value="${valuation}" data-roll-format="money">${formatMoney(valuation)}</strong><small>Estimasi modal stok saat ini</small></article>
      <article class="metric-card"><div class="metric-heading"><span>Stok menipis</span>${icon('chart')}</div><strong data-roll-value="${lowCount}" data-roll-format="integer">${lowCount}</strong><small>Perlu segera dibeli lagi</small></article>
      <article class="metric-card"><div class="metric-heading"><span>Stok habis</span>${icon('box')}</div><strong data-roll-value="${emptyCount}" data-roll-format="integer">${emptyCount}</strong><small>Barang sedang kosong</small></article>
    </section>
    <section class="surface-card stock-alert-card">
      <div class="card-heading"><div><span class="section-kicker">PERLU DIPERHATIKAN</span><h3>Peringatan stok minimum</h3></div><a class="text-link" href="#/products?stock=low">Lihat produk ${icon('arrow')}</a></div>
      ${alerts.length ? `<div class="stock-alert-list">${alerts.map((product) => {
        const unit = data.units.find((item) => item.id === product.unit_id);
        const current = Number(product.current_stock) || 0;
        const minimum = Number(product.minimum_stock) || 0;
        return `<div class="stock-alert-row"><span class="stock-alert-mark ${current <= 0 ? 'is-empty' : ''}">${icon(current <= 0 ? 'box' : 'chart')}</span><span class="stock-alert-name"><strong>${escapeHtml(product.name)}</strong><small>${escapeHtml(product.sku)}</small></span><span class="stock-alert-quantity"><strong>${formatQuantity(current)} ${escapeHtml(unit?.symbol ?? '')}</strong><small>Minimum ${formatQuantity(minimum)}</small></span><span class="status-badge ${current <= 0 ? 'status-empty' : 'status-low'}">${current <= 0 ? 'Habis' : 'Menipis'}</span></div>`;
      }).join('')}</div>` : '<div class="stock-alert-empty">Semua stok produk aktif berada di atas batas minimum.</div>'}
    </section>
    <section class="dashboard-grid">
      <article class="surface-card activity-card">
        <div class="card-heading"><div><span class="section-kicker">AKTIVITAS</span><h3>Riwayat stok terbaru</h3></div><a class="text-link" href="#/inventory">Lihat semua ${icon('arrow')}</a></div>
        ${recent.length ? `<div class="recent-list">${recent.map((movement, index) => `
          <div class="recent-row stagger-item motion-reduce:animate-none" style="--stagger-index:${index}"><span class="recent-dot ${movement.transaction_type === 'IN' || (movement.transaction_type === 'ADJUSTMENT' && movement.base_quantity > 0) ? 'dot-in' : 'dot-out'}">${movement.transaction_type === 'ADJUSTMENT' ? '±' : movement.transaction_type === 'IN' ? '+' : '−'}</span><span class="recent-copy"><strong>${escapeHtml(movement.product_name ?? 'Produk')}</strong><small>${escapeHtml(movementLabel(movement.transaction_type))} · ${escapeHtml(formatDate(movement.created_at ?? movement.transaction_date, true))}</small></span><strong class="recent-quantity ${movement.transaction_type === 'IN' || (movement.transaction_type === 'ADJUSTMENT' && movement.base_quantity > 0) ? 'positive' : 'negative'}">${movement.transaction_type === 'ADJUSTMENT' ? (movement.base_quantity > 0 ? '+' : '−') : movement.transaction_type === 'IN' ? '+' : '−'}${formatQuantity(movement.quantity)} ${escapeHtml(movement.unit_symbol ?? '')}</strong></div>
        `).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">${icon('arrows')}</div><strong>Belum ada aktivitas</strong><p>Transaksi barang masuk dan keluar akan muncul di sini.</p></div>`}
      </article>
      <article class="surface-card quick-card">
        <div class="card-heading"><div><span class="section-kicker">AKSES CEPAT</span><h3>Tugas harian</h3></div></div>
        <button class="quick-link" type="button" data-action="stock-in"><span class="quick-icon">${icon('plus')}</span><span><strong>Catat stok masuk</strong><small>Tambah stok dari pembelian / pemasok</small></span>${icon('arrow')}</button>
        <button class="quick-link" type="button" data-action="stock-out"><span class="quick-icon">${icon('arrows')}</span><span><strong>Catat stok keluar</strong><small>Kurangi stok untuk penjualan atau pemakaian</small></span>${icon('arrow')}</button>
        <a class="quick-link" href="#/stock-opname"><span class="quick-icon">${icon('clipboard')}</span><span><strong>Hitung stok fisik</strong><small>Cocokkan jumlah barang di rak &amp; catatan</small></span>${icon('arrow')}</a>
        <a class="quick-link" href="#/backup"><span class="quick-icon">${icon('download')}</span><span><strong>Cadangkan data</strong><small>Simpan salinan data usaha Anda</small></span>${icon('arrow')}</a>
      </article>
    </section>
  `;
}

export function renderProductsPage(data, params = new URLSearchParams()) {
  const initialFilters = {
    query: params.get('q') ?? '',
    category: params.get('category') ?? '',
    stock: params.get('stock') ?? '',
    supplier: params.get('supplier') ?? '',
    status: params.get('status') ?? 'active',
  };
  const productCount = productRows(data, initialFilters).length;
  return `
    <div class="toolbar">
      <div><h2 class="content-title">Daftar produk</h2><p class="content-hint">Cari, filter, dan kelola barang inventaris.</p></div>
      <div class="button-group"><button class="button button-secondary mobile-filter-trigger" type="button" data-action="open-filter-sheet">${icon('layers')} Filter</button><button class="button button-secondary" type="button" data-action="scan-product-code">${icon('search')} Pindai kode</button><button class="button button-primary" type="button" data-action="add-product">${icon('plus')} Tambah produk</button></div>
    </div>
    <section class="surface-card list-card">
      <div class="product-filters-sheet motion-reduce:transition-none" id="product-filters-sheet">
        <span class="sheet-handle" aria-hidden="true"></span>
        <div class="sheet-header"><strong>Filter produk</strong><button class="icon-button" type="button" data-action="close-filter-sheet" aria-label="Tutup filter">×</button></div>
        <div class="filter-grid product-filters">
          <label class="search-field">${icon('search')}<input id="product-search" type="search" placeholder="Cari nama, SKU, barcode, kategori…" aria-label="Cari produk" value="${escapeHtml(initialFilters.query)}"></label>
          <select id="product-category-filter" aria-label="Filter kategori">${categoryOptions(data.categories, initialFilters.category)}</select>
          <select id="product-stock-filter" aria-label="Filter status stok"><option value="">Semua status stok</option><option value="empty" ${initialFilters.stock === 'empty' ? 'selected' : ''}>Stok habis</option><option value="low" ${initialFilters.stock === 'low' ? 'selected' : ''}>Stok menipis / minimum</option><option value="safe" ${initialFilters.stock === 'safe' ? 'selected' : ''}>Stok aman</option></select>
          <select id="product-supplier-filter" aria-label="Filter supplier">${supplierOptions(data.suppliers, initialFilters.supplier)}</select>
          <input id="product-min-price" type="number" min="0" step="any" placeholder="Harga beli min." aria-label="Harga beli minimum">
          <input id="product-max-price" type="number" min="0" step="any" placeholder="Harga beli maks." aria-label="Harga beli maksimum">
          <select id="product-status-filter" aria-label="Filter produk"><option value="active" ${initialFilters.status === 'active' ? 'selected' : ''}>Produk aktif</option><option value="archived" ${initialFilters.status === 'archived' ? 'selected' : ''}>Produk diarsipkan</option></select>
        </div>
      </div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Produk</th><th>Kategori</th><th>Stok tersedia</th><th>Batas minimum</th><th>Harga modal</th><th>Status</th><th>Aksi</th></tr></thead><tbody id="product-table-body">${productTableRows(data, initialFilters)}</tbody></table></div>
      <div class="table-footer"><span id="product-result-count">${productCount} produk${initialFilters.status === 'archived' ? ' diarsipkan' : ' aktif'}</span><span>Harga modal otomatis menyesuaikan saat ada stok masuk dengan harga baru.</span></div>
    </section>
  `;
}

export function refreshProductRows(root, data) {
  const get = (selector) => root.querySelector(selector)?.value ?? '';
  const filters = {
    query: get('#product-search').trim(),
    category: get('#product-category-filter'),
    stock: get('#product-stock-filter'),
    supplier: get('#product-supplier-filter'),
    minPrice: get('#product-min-price'),
    maxPrice: get('#product-max-price'),
    status: get('#product-status-filter') || 'active',
  };
  const rows = root.querySelector('#product-table-body');
  if (!rows) return;
  const prevPositions = captureFlipPositions(rows);
  const products = productRows(data, filters);
  rows.innerHTML = productTableRows(data, filters);
  playFlipAnimation(rows, prevPositions);
  const count = root.querySelector('#product-result-count');
  if (count) count.textContent = `${products.length} produk${filters.status === 'archived' ? ' diarsipkan' : ' aktif'}`;
}

export function renderCategoriesPage(data) {
  const rows = data.categories
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((category) => {
      const count = data.products.filter((product) => product.category_id === category.id).length;
      return `<tr><td><strong class="table-primary">${escapeHtml(category.name)}</strong><small class="table-secondary">${escapeHtml(category.description || 'Tanpa deskripsi')}</small></td><td>${count} produk</td><td>${formatDate(category.created_at)}</td><td class="table-actions"><button class="icon-button" type="button" data-action="edit-category" data-id="${escapeHtml(category.id)}" aria-label="Edit ${escapeHtml(category.name)}">${icon('edit')}</button><button class="icon-button is-danger" type="button" data-action="delete-category" data-id="${escapeHtml(category.id)}" aria-label="Hapus ${escapeHtml(category.name)}">${icon('trash')}</button></td></tr>`;
    })
    .join('');
  return `
    <div class="toolbar"><div><h2 class="content-title">Kategori produk</h2><p class="content-hint">Produk yang masih menggunakan kategori tidak dapat menghapusnya.</p></div><button class="button button-primary" type="button" data-action="add-category">${icon('plus')} Tambah kategori</button></div>
    <section class="surface-card list-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Kategori</th><th>Produk</th><th>Dibuat</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td class="table-empty" colspan="4">Belum ada kategori. Tambahkan kategori sebelum membuat produk.</td></tr>'}</tbody></table></div></section>
  `;
}

export function renderSuppliersPage(data) {
  const rows = data.suppliers
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((supplier) => {
      const historyCount = data.movements.filter((movement) => movement.supplier_id === supplier.id).length;
      return `<tr><td><strong class="table-primary">${escapeHtml(supplier.name)}</strong><small class="table-secondary">${escapeHtml(supplier.contact_person || 'Kontak belum diisi')}</small></td><td>${escapeHtml(supplier.phone || '—')}</td><td>${escapeHtml(supplier.email || '—')}</td><td>${historyCount} transaksi</td><td class="table-actions"><a class="icon-button" href="#/inventory?supplier=${encodeURIComponent(supplier.id)}" aria-label="Lihat riwayat ${escapeHtml(supplier.name)}">${icon('arrows')}</a><button class="icon-button" type="button" data-action="edit-supplier" data-id="${escapeHtml(supplier.id)}" aria-label="Edit ${escapeHtml(supplier.name)}">${icon('edit')}</button><button class="icon-button is-danger" type="button" data-action="delete-supplier" data-id="${escapeHtml(supplier.id)}" aria-label="Hapus ${escapeHtml(supplier.name)}">${icon('trash')}</button></td></tr>`;
    })
    .join('');
  return `
    <div class="toolbar"><div><h2 class="content-title">Daftar supplier</h2><p class="content-hint">Riwayat transaksi pemasok tetap terjaga.</p></div><button class="button button-primary" type="button" data-action="add-supplier">${icon('plus')} Tambah supplier</button></div>
    <section class="surface-card list-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Supplier</th><th>Telepon</th><th>Email</th><th>Riwayat</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td class="table-empty" colspan="5">Belum ada supplier. Tambahkan pemasok untuk mengaitkan transaksi barang masuk.</td></tr>'}</tbody></table></div></section>
  `;
}

export function renderUnitsPage(data) {
  const rows = data.units
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((unit) => {
      const base = unit.base_unit_id ? data.units.find((item) => item.id === unit.base_unit_id) : null;
      const conversion = base
        ? `1 ${escapeHtml(unit.symbol)} = ${formatQuantity(unit.conversion_factor)} ${escapeHtml(base.symbol)}`
        : 'Satuan dasar';
      return `<tr><td><strong class="table-primary">${escapeHtml(unit.name)}</strong><small class="table-secondary">${escapeHtml(unit.symbol)}</small></td><td>${conversion}</td><td class="table-actions"><button class="icon-button" type="button" data-action="edit-unit" data-id="${escapeHtml(unit.id)}" aria-label="Edit ${escapeHtml(unit.name)}">${icon('edit')}</button><button class="icon-button is-danger" type="button" data-action="delete-unit" data-id="${escapeHtml(unit.id)}" aria-label="Hapus ${escapeHtml(unit.name)}">${icon('trash')}</button></td></tr>`;
    })
    .join('');
  return `
    <div class="toolbar"><div><h2 class="content-title">Satuan barang</h2><p class="content-hint">Contoh satuan dasar: Pcs, Kg, Liter. Anda juga bisa membuat satuan kemasan seperti 1 Dus = 12 Pcs.</p></div><div class="button-group">${data.units.length ? '' : '<button class="button button-secondary" type="button" data-action="seed-default-units">Isi satuan umum</button>'}<button class="button button-primary" type="button" data-action="add-unit">${icon('plus')} Tambah satuan</button></div></div>
    <section class="surface-card list-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Satuan</th><th>Konversi</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td class="table-empty" colspan="3">Belum ada satuan. Klik "Isi satuan umum" untuk langsung menambahkan Pcs, Box, Dus, Kg, dan Liter.</td></tr>'}</tbody></table></div></section>
  `;
}

function movementRows(data, filters = {}) {
  const supplier = filters.supplier ?? '';
  const type = filters.type ?? '';
  const rows = data.movements
    .filter((movement) => !supplier || movement.supplier_id === supplier)
    .filter((movement) => !type || movement.transaction_type === type)
    .slice()
    .sort((a, b) => new Date(b.transaction_date) - new Date(a.transaction_date)
      || new Date(b.created_at) - new Date(a.created_at));
  if (!rows.length) {
    return `<tr><td class="table-empty" colspan="8">Belum ada pergerakan stok yang sesuai.</td></tr>`;
  }
  return rows.map((movement, index) => `
    <tr ${staggerAttrs(index)}>
      <td>${formatDate(movement.transaction_date)}</td>
      <td><strong class="table-primary">${escapeHtml(movement.product_name ?? 'Produk tidak tersedia')}</strong><small class="table-secondary">${escapeHtml(movement.product_sku ?? '')}</small></td>
      <td>${movementBadge(movement)}</td>
      <td>${formatQuantity(movement.quantity)} <span class="unit-muted">${escapeHtml(movement.unit_symbol ?? '')}</span></td>
      <td>${formatQuantity(movement.stock_before)} → ${formatQuantity(movement.stock_after)} <span class="unit-muted">${escapeHtml(movement.base_unit_symbol ?? '')}</span></td>
      <td>${escapeHtml(movement.supplier_name || movement.destination || '—')}</td>
      <td>${escapeHtml(movement.reference_number || movement.notes || '—')}</td>
      <td>${movement.purchase_price === null || movement.purchase_price === undefined ? '—' : formatMoney(movement.purchase_price)}</td>
    </tr>
  `).join('');
}

export function renderInventoryPage(data, selectedSupplier = '') {
  const supplierName = data.suppliers.find((supplier) => supplier.id === selectedSupplier)?.name;
  return `
    <div class="toolbar"><div><h2 class="content-title">Pergerakan stok</h2><p class="content-hint">${selectedSupplier && supplierName ? `Riwayat barang masuk dari ${escapeHtml(supplierName)}.` : 'Setiap perubahan stok dicatat sebagai transaksi.'}</p></div><div class="button-group"><button class="button button-secondary" type="button" data-action="stock-out">${icon('arrows')} Stok keluar</button><button class="button button-primary" type="button" data-action="stock-in">${icon('plus')} Stok masuk</button></div></div>
    <section class="surface-card list-card">
      <div class="filter-grid movement-filters">
        <select id="movement-type-filter" aria-label="Filter jenis transaksi"><option value="">Semua transaksi</option><option value="IN">Stok masuk</option><option value="OUT">Stok keluar</option><option value="ADJUSTMENT">Penyesuaian</option></select>
        <select id="movement-supplier-filter" aria-label="Filter supplier" ${selectedSupplier ? 'disabled' : ''}>${supplierOptions(data.suppliers, selectedSupplier)}</select>
        ${selectedSupplier ? `<a class="clear-filter" href="#/inventory">Hapus filter supplier</a>` : ''}
      </div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Tanggal</th><th>Produk</th><th>Jenis</th><th>Jumlah</th><th>Stok sebelum → sesudah</th><th>Supplier / tujuan</th><th>Referensi / catatan</th><th>Harga beli</th></tr></thead><tbody id="movement-table-body">${movementRows(data, { supplier: selectedSupplier })}</tbody></table></div>
      <div class="table-footer"><span id="movement-result-count">${data.movements.filter((movement) => !selectedSupplier || movement.supplier_id === selectedSupplier).length} transaksi</span><span>Histori mencatat nama produk dan satuan saat transaksi.</span></div>
    </section>
  `;
}

export function refreshMovementRows(root, data, selectedSupplier = '') {
  const type = root.querySelector('#movement-type-filter')?.value ?? '';
  const supplier = root.querySelector('#movement-supplier-filter')?.value ?? selectedSupplier;
  const rows = root.querySelector('#movement-table-body');
  if (!rows) return;
  const filters = { supplier, type };
  const visible = data.movements.filter((movement) =>
    (!supplier || movement.supplier_id === supplier) &&
    (!type || movement.transaction_type === type),
  );
  rows.innerHTML = movementRows(data, filters);
  const count = root.querySelector('#movement-result-count');
  if (count) count.textContent = `${visible.length} transaksi`;
}
