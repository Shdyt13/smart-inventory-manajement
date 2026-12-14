import { escapeHtml } from './inventory-pages.js';
import { icon } from './icons.js';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 });
const quantity = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });

function formatDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : date.format(parsed);
}

function localDateValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function activeProducts(data) {
  return data.products.filter((product) => product.status !== 'archived' && !product.deleted_at);
}

function opnameItemsFor(data, opnameId) {
  return data.opnameItems.filter((item) => item.opname_id === opnameId);
}

function stockOpnameRows(data) {
  const opnames = data.opnames.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  if (!opnames.length) {
    return '<tr><td class="table-empty" colspan="6">Belum ada stock opname. Mulai pencatatan untuk membandingkan stok fisik dengan stok sistem.</td></tr>';
  }
  return opnames.map((opname) => {
    const items = opnameItemsFor(data, opname.id);
    const counted = items.filter((item) => item.physical_stock !== null && item.physical_stock !== undefined).length;
    const finished = opname.status !== 'draft';
    const statusLabel = opname.status === 'completed' ? 'Selesai' : opname.status === 'cancelled' ? 'Dibatalkan' : 'Draf';
    const statusClass = opname.status === 'completed' ? 'status-good' : opname.status === 'cancelled' ? 'status-archived' : 'status-low';
    const finishedDate = opname.completed_at ?? opname.cancelled_at;
    return `
      <tr data-flip-id="${escapeHtml(opname.id)}">
        <td><strong class="table-primary">${escapeHtml(opname.opname_number)}</strong><small class="table-secondary">${escapeHtml(opname.notes || 'Tanpa catatan')}</small></td>
        <td>${formatDate(opname.opname_date)}</td>
        <td>${counted} / ${items.length} produk dihitung</td>
        <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
        <td>${finishedDate ? formatDate(finishedDate) : 'Belum diselesaikan'}</td>
        <td class="table-actions"><button class="button button-secondary button-small" type="button" data-action="edit-stock-opname" data-id="${escapeHtml(opname.id)}">${finished ? 'Lihat ringkasan' : 'Isi jumlah'}</button>${opname.status === 'draft' ? `<button class="button button-primary button-small" type="button" data-action="finalize-stock-opname" data-id="${escapeHtml(opname.id)}" ${counted < items.length ? 'disabled' : ''}>Selesaikan</button><button class="button button-secondary button-small" type="button" data-action="cancel-stock-opname" data-id="${escapeHtml(opname.id)}">Batalkan</button>` : ''}</td>
      </tr>
    `;
  }).join('');
}

export function renderStockOpnamePage(data) {
  const drafts = data.opnames.filter((opname) => opname.status === 'draft').length;
  return `
    <div class="toolbar">
      <div><h2 class="content-title">Hitung stok fisik (Stock Opname)</h2><p class="content-hint">Cocokkan jumlah barang nyata di rak/gudang dengan catatan aplikasi, lalu sesuaikan selisihnya dengan aman.</p></div>
      <button class="button button-primary" type="button" data-action="new-stock-opname">${icon('plus')} Mulai hitung stok</button>
    </div>
    <section class="surface-card report-note"><strong>${drafts} penghitungan belum selesai</strong><span>Stok baru akan berubah setelah Anda menekan tombol Selesaikan. Semua riwayat transaksi lama tetap tersimpan rapi.</span></section>
    <section class="surface-card list-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Nomor hitung</th><th>Tanggal hitung</th><th>Produk dihitung</th><th>Status</th><th>Diselesaikan</th><th>Aksi</th></tr></thead><tbody id="opname-table-body">${stockOpnameRows(data)}</tbody></table></div></section>
  `;
}

function reportColumns(kind) {
  if (kind === 'movements') {
    return [
      { key: 'date', label: 'Tanggal' },
      { key: 'sku', label: 'SKU' },
      { key: 'product', label: 'Produk' },
      { key: 'type', label: 'Jenis' },
      { key: 'quantity', label: 'Jumlah' },
      { key: 'unit', label: 'Satuan' },
      { key: 'before', label: 'Stok sebelum' },
      { key: 'after', label: 'Stok sesudah' },
      { key: 'reference', label: 'Referensi' },
      { key: 'notes', label: 'Catatan' },
    ];
  }
  return [
    { key: 'sku', label: 'SKU' },
    { key: 'barcode', label: 'Barcode' },
    { key: 'product', label: 'Produk' },
    { key: 'category', label: 'Kategori' },
    { key: 'stock', label: 'Stok' },
    { key: 'unit', label: 'Satuan' },
    { key: 'minimum', label: 'Stok minimum' },
    { key: 'cost', label: 'Harga pokok rata-rata' },
    { key: 'value', label: 'Nilai persediaan' },
  ];
}

function reportData(data, filters) {
  const products = activeProducts(data).filter((product) => !filters.category || product.category_id === filters.category);
  if (filters.kind === 'movements') {
    const categoryProductIds = filters.category
      ? new Set(data.products.filter((product) => product.category_id === filters.category).map((product) => product.id))
      : null;
    const movements = data.movements.filter((movement) => {
      const movementDate = String(movement.transaction_date ?? '').slice(0, 10);
      return (!filters.from || movementDate >= filters.from)
        && (!filters.to || movementDate <= filters.to)
        && (!filters.type || movement.transaction_type === filters.type)
        && (!categoryProductIds || categoryProductIds.has(movement.product_id));
    }).sort((a, b) => new Date(a.transaction_date) - new Date(b.transaction_date)
      || new Date(a.created_at) - new Date(b.created_at));
    const rows = movements.map((movement) => ({
      date: movement.transaction_date,
      sku: movement.product_sku ?? '',
      product: movement.product_name ?? '',
      type: movement.transaction_type,
      quantity: movement.transaction_type === 'ADJUSTMENT' ? Number(movement.base_quantity) : Number(movement.quantity),
      unit: movement.transaction_type === 'ADJUSTMENT' ? movement.base_unit_symbol ?? '' : movement.unit_symbol ?? '',
      before: Number(movement.stock_before) || 0,
      after: Number(movement.stock_after) || 0,
      reference: movement.reference_number ?? '',
      notes: movement.notes ?? '',
    }));
    return {
      columns: reportColumns('movements'),
      rows,
      summary: [
        { label: 'Total transaksi', value: quantity.format(rows.length) },
        { label: 'Stok masuk', value: quantity.format(rows.filter((row) => row.type === 'IN').length) },
        { label: 'Stok keluar', value: quantity.format(rows.filter((row) => row.type === 'OUT').length) },
        { label: 'Penyesuaian', value: quantity.format(rows.filter((row) => row.type === 'ADJUSTMENT').length) },
      ],
      title: 'Laporan pergerakan stok',
    };
  }

  const rows = products
    .filter((product) => filters.kind !== 'low-stock' || Number(product.current_stock) <= Number(product.minimum_stock))
    .map((product) => {
      const category = data.categories.find((item) => item.id === product.category_id);
      const unit = data.units.find((item) => item.id === product.unit_id);
      const stock = Number(product.current_stock) || 0;
      const cost = Number(product.purchase_price) || 0;
      return {
        sku: product.sku,
        barcode: product.barcode ?? '',
        product: product.name,
        category: category?.name ?? '',
        stock,
        unit: unit?.symbol ?? '',
        minimum: Number(product.minimum_stock) || 0,
        cost,
        value: stock * cost,
      };
    })
    .sort((a, b) => a.product.localeCompare(b.product, 'id'));
  const valuation = rows.reduce((sum, row) => sum + row.value, 0);
  return {
    columns: reportColumns(filters.kind),
    rows,
    summary: [
      { label: 'Produk ditampilkan', value: quantity.format(rows.length) },
      { label: 'Nilai persediaan', value: money.format(valuation) },
      { label: 'Stok habis', value: quantity.format(rows.filter((row) => row.stock <= 0).length) },
      { label: 'Stok menipis', value: quantity.format(rows.filter((row) => row.stock > 0 && row.stock <= row.minimum).length) },
    ],
    title: filters.kind === 'low-stock' ? 'Laporan stok minimum' : 'Laporan persediaan',
  };
}

function reportFilters(root) {
  return {
    kind: root.querySelector('#report-kind')?.value ?? 'inventory',
    category: root.querySelector('#report-category')?.value ?? '',
    from: root.querySelector('#report-from')?.value ?? '',
    to: root.querySelector('#report-to')?.value ?? '',
    type: root.querySelector('#report-movement-type')?.value ?? '',
  };
}

function reportTable(report) {
  if (!report.rows.length) {
    return `<tr><td class="table-empty" colspan="${report.columns.length}">Tidak ada data untuk filter yang dipilih.</td></tr>`;
  }
  return report.rows.map((row) => `<tr>${report.columns.map(({ key }) => {
    let value = row[key] ?? '—';
    if (key === 'date') value = formatDate(value);
    if (['stock', 'minimum', 'before', 'after', 'quantity'].includes(key)) value = quantity.format(Number(value) || 0);
    if (key === 'cost' || key === 'value') value = money.format(Number(value) || 0);
    if (key === 'type') value = ({ IN: 'Stok masuk', OUT: 'Stok keluar', ADJUSTMENT: 'Penyesuaian' })[value] ?? value;
    return `<td>${escapeHtml(value)}</td>`;
  }).join('')}</tr>`).join('');
}

function reportMarkup(data, filters) {
  const report = reportData(data, filters);
  return `
    <div class="report-summary-grid">${report.summary.map((item) => `<article class="metric-card"><span class="metric-heading">${escapeHtml(item.label)}</span><strong class="report-metric-value">${escapeHtml(item.value)}</strong></article>`).join('')}</div>
    <section class="surface-card list-card report-table-card">
      <div class="card-heading report-card-heading"><div><span class="section-kicker">HASIL LAPORAN</span><h3>${escapeHtml(report.title)}</h3></div><span>${report.rows.length} baris</span></div>
      ${filters.kind !== 'movements' ? '<p class="report-method">Valuasi menggunakan harga pokok rata-rata tertimbang berjalan yang tersimpan pada produk.</p>' : ''}
      <div class="table-wrap"><table class="data-table"><thead><tr>${report.columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join('')}</tr></thead><tbody>${reportTable(report)}</tbody></table></div>
    </section>
  `;
}

export function renderReportsPage(data, params = new URLSearchParams()) {
  const categories = data.categories
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((category) => `<option value="${escapeHtml(category.id)}">${escapeHtml(category.name)}</option>`)
    .join('');
  const kind = params.get('jenis') ?? 'inventory';
  return `
    <div class="toolbar"><div><h2 class="content-title">Laporan inventaris</h2><p class="content-hint">Tinjau persediaan, stok minimum, dan pergerakan dalam rentang tanggal.</p></div><div class="button-group"><button class="button button-secondary" type="button" data-action="export-report-csv">${icon('download')} Ekspor CSV</button><button class="button button-primary" type="button" data-action="print-report">${icon('chart')} Cetak / Simpan PDF</button></div></div>
    <section class="surface-card report-filter-card">
      <div class="report-filters">
        <label class="form-field"><span>Jenis laporan</span><select id="report-kind"><option value="inventory" ${kind === 'inventory' ? 'selected' : ''}>Persediaan</option><option value="low-stock" ${kind === 'low-stock' ? 'selected' : ''}>Stok minimum</option><option value="movements" ${kind === 'movements' ? 'selected' : ''}>Pergerakan stok</option></select></label>
        <label class="form-field"><span>Kategori</span><select id="report-category"><option value="">Semua kategori</option>${categories}</select></label>
        <label class="form-field" id="report-date-from" hidden><span>Dari tanggal</span><input id="report-from" type="date"></label>
        <label class="form-field" id="report-date-to" hidden><span>Sampai tanggal</span><input id="report-to" type="date" value="${localDateValue()}"></label>
        <label class="form-field" id="report-movement-filter"><span>Jenis pergerakan</span><select id="report-movement-type"><option value="">Semua transaksi</option><option value="IN">Stok masuk</option><option value="OUT">Stok keluar</option><option value="ADJUSTMENT">Penyesuaian</option></select></label>
      </div>
    </section>
    <div id="report-results" class="report-results"></div>
  `;
}

export function refreshReportResults(root, data) {
  const results = root.querySelector('#report-results');
  if (!results) return;
  const filters = reportFilters(root);
  const movementFilter = root.querySelector('#report-movement-filter');
  const dateFrom = root.querySelector('#report-date-from');
  const dateTo = root.querySelector('#report-date-to');
  if (movementFilter) movementFilter.hidden = filters.kind !== 'movements';
  if (dateFrom) dateFrom.hidden = filters.kind !== 'movements';
  if (dateTo) dateTo.hidden = filters.kind !== 'movements';
  results.innerHTML = reportMarkup(data, filters);
}

export function getReportExport(data, root) {
  const filters = reportFilters(root);
  const report = reportData(data, filters);
  return {
    filename: `laporan-${filters.kind}-${localDateValue()}.csv`,
    headers: report.columns.map((column) => column.label),
    rows: report.rows.map((row) => report.columns.map((column) => row[column.key] ?? '')),
  };
}
