import {
  createStockMovement,
  deleteCategory,
  deleteProduct,
  deleteSupplier,
  deleteUnit,
  listInventoryData,
  restoreProduct,
  saveCategory,
  saveProduct,
  saveSupplier,
  saveUnit,
} from '../services/inventory-service.js';
import { escapeHtml, refreshMovementRows, refreshProductRows } from './inventory-pages.js';
import {
  captureFlipPositions,
  closeAnimatedDialog,
  playFlipAnimation,
  showAnimatedToast,
  withViewTransition,
} from '../utils/motion.js';

const activeProduct = (product) => product.status !== 'archived' && !product.deleted_at;

function localDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function option(value, label, selected = false) {
  return `<option value="${escapeHtml(value)}" ${selected ? 'selected' : ''}>${escapeHtml(label)}</option>`;
}

function textField(label, name, value = '', options = {}) {
  const type = options.type ?? 'text';
  const required = options.required ? 'required' : '';
  const min = options.min !== undefined ? `min="${options.min}"` : '';
  const step = options.step ? `step="${options.step}"` : '';
  const placeholder = options.placeholder ? `placeholder="${escapeHtml(options.placeholder)}"` : '';
  const autocomplete = options.autocomplete ? `autocomplete="${options.autocomplete}"` : '';
  const disabled = options.disabled ? 'disabled' : '';
  const help = options.help ? `<small class="form-help">${escapeHtml(options.help)}</small>` : '';
  return `<label class="form-field"><span>${escapeHtml(label)}${options.required ? ' *' : ''}</span><input type="${type}" name="${name}" value="${escapeHtml(value)}" ${required} ${min} ${step} ${placeholder} ${autocomplete} ${disabled}>${help}</label>`;
}

function textareaField(label, name, value = '', placeholder = '') {
  return `<label class="form-field form-field-wide"><span>${escapeHtml(label)}</span><textarea name="${name}" rows="3" placeholder="${escapeHtml(placeholder)}">${escapeHtml(value)}</textarea></label>`;
}

function selectField(label, name, options, selected = '', required = true, disabled = false) {
  return `<label class="form-field"><span>${escapeHtml(label)}${required ? ' *' : ''}</span><select name="${name}" ${required ? 'required' : ''} ${disabled ? 'disabled' : ''}>${options}</select></label>`;
}

function modalForm(title, kind, id, fields, submitLabel) {
  return `
    <div class="modal-heading"><div><span class="section-kicker">SMART INVENTORY</span><h2>${escapeHtml(title)}</h2></div><button class="icon-button" type="button" data-action="close-dialog" aria-label="Tutup">${'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="m18 6-12 12M6 6l12 12"/></svg>'}</button></div>
    <form id="inventory-modal-form" data-kind="${kind}" data-id="${escapeHtml(id ?? '')}">
      <div class="modal-body"><div class="form-grid">${fields}</div></div>
      <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Batal</button><button class="button button-primary" type="submit">${escapeHtml(submitLabel)}</button></div>
    </form>
  `;
}

function noticeDialog(title, message, links = '') {
  return `
    <div class="modal-heading"><div><span class="section-kicker">SMART INVENTORY</span><h2>${escapeHtml(title)}</h2></div><button class="icon-button" type="button" data-action="close-dialog" aria-label="Tutup">×</button></div>
    <div class="modal-notice"><p>${escapeHtml(message)}</p><div class="modal-notice-links">${links}</div></div>
    <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Tutup</button></div>
  `;
}

function categorySelectOptions(data, selected = '') {
  return `<option value="">Pilih kategori</option>${data.categories
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((category) => option(category.id, category.name, category.id === selected))
    .join('')}`;
}

function baseUnitSelectOptions(data, selected = '') {
  return `<option value="">Pilih satuan dasar</option>${data.units
    .filter((unit) => !unit.base_unit_id)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((unit) => option(unit.id, `${unit.name} (${unit.symbol})`, unit.id === selected))
    .join('')}`;
}

function supplierSelectOptions(data, selected = '') {
  return `<option value="">Tanpa supplier</option>${data.suppliers
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((supplier) => option(supplier.id, supplier.name, supplier.id === selected))
    .join('')}`;
}

function productSelectOptions(data, selected = '') {
  return `<option value="">Pilih produk</option>${data.products
    .filter(activeProduct)
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, 'id'))
    .map((product) => option(product.id, `${product.name} · ${product.sku}`, product.id === selected))
    .join('')}`;
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function stockUnitOptions(product, units, selected = '') {
  return units
    .filter((unit) => unit.id === product.unit_id || unit.base_unit_id === product.unit_id)
    .sort((a, b) => (a.id === product.unit_id ? -1 : b.id === product.unit_id ? 1 : a.name.localeCompare(b.name, 'id')))
    .map((unit) => option(unit.id, `${unit.name} (${unit.symbol})`, unit.id === selected))
    .join('');
}

function stockFormFields(type, data) {
  const products = data.products.filter(activeProduct);
  if (!products.length) {
    return noticeDialog(
      'Produk belum tersedia',
      'Buat produk terlebih dahulu sebelum mencatat pergerakan stok.',
      '<a class="button button-primary" href="#/products">Buka produk</a>',
    );
  }
  const firstProduct = products[0];
  const initialUnit = data.units.find((unit) => unit.id === firstProduct.unit_id);
  const unitChoices = stockUnitOptions(firstProduct, data.units, firstProduct.unit_id);
  const title = type === 'stock-in' ? 'Catat stok masuk' : 'Catat stok keluar';
  const extraFields = type === 'stock-in'
    ? `${selectField('Supplier', 'supplier_id', supplierSelectOptions(data), '', false)}${textField('Harga beli per satuan transaksi', 'purchase_price', firstProduct.purchase_price ?? '', { type: 'number', min: '0', step: 'any', placeholder: 'Opsional' })}`
    : `${textField('Tujuan / keperluan', 'destination', '', { required: true, placeholder: 'Contoh: penjualan, pemakaian internal' })}`;
  return modalForm(
    title,
    type,
    '',
    `${selectField('Produk', 'product_id', productSelectOptions(data, firstProduct.id), firstProduct.id)}${selectField('Satuan transaksi', 'unit_id', unitChoices, firstProduct.unit_id)}${textField('Jumlah', 'quantity', '1', { type: 'number', required: true, min: '0.000001', step: 'any' })}<p class="form-context" id="stock-context">Stok saat ini: ${firstProduct.current_stock} ${escapeHtml(initialUnit?.symbol ?? '')}</p>${extraFields}${textField('Tanggal transaksi', 'transaction_date', localDateValue(), { type: 'date', required: true })}${textField('Nomor referensi', 'reference_number', '', { placeholder: 'Opsional' })}${textareaField('Catatan', 'notes', '', 'Tambahkan keterangan jika diperlukan')}`,
    type === 'stock-in' ? 'Simpan stok masuk' : 'Simpan stok keluar',
  );
}

async function openForm(root, kind, id = '', triggerEl = null) {
  const data = await listInventoryData();
  const item = id ? data[`${kind === 'product' ? 'products' : `${kind}s`}`]?.find((row) => row.id === id) : null;
  const dialog = root.querySelector('#app-dialog');
  const content = dialog?.querySelector('.dialog-content');
  if (!dialog || !content) throw new Error('Form dialog tidak tersedia.');

  const showWithOptionalTransition = async (renderContent) => {
    if (kind === 'product' && id && triggerEl) {
      await withViewTransition(triggerEl.closest('tr') ?? triggerEl, 'product-detail-transition', () => {
        renderContent();
        dialog.style.viewTransitionName = 'product-detail-transition';
        dialog.showModal();
      });
      dialog.style.viewTransitionName = '';
    } else {
      renderContent();
      if (content.innerHTML) dialog.showModal();
    }
  };

  if (kind === 'product' && (!data.categories.length || !data.units.some((unit) => !unit.base_unit_id))) {
    const links = [
      !data.categories.length ? '<a class="button button-secondary" href="#/categories">Tambah kategori</a>' : '',
      !data.units.some((unit) => !unit.base_unit_id) ? '<a class="button button-secondary" href="#/units">Tambah satuan</a>' : '',
    ].join('');
    content.innerHTML = noticeDialog(
      'Siapkan data dasar',
      'Produk memerlukan kategori dan satuan dasar. Lengkapi data ini terlebih dahulu agar pencatatan stok konsisten.',
      links,
    );
    dialog.showModal();
    return;
  }

  if (kind === 'stock-in' || kind === 'stock-out') {
    content.innerHTML = stockFormFields(kind, data);
    dialog.showModal();
    return;
  }

  if (kind === 'product') {
    const hasMovements = item && data.movements.some((movement) => movement.product_id === id);
    const baseUnits = data.units.filter((unit) => !unit.base_unit_id);
    let unitField = selectField('Satuan dasar', 'unit_id', baseUnitSelectOptions(data, item?.unit_id), item?.unit_id ?? '');
    if (hasMovements || (item && item.current_stock > 0)) {
      unitField = `${selectField('Satuan dasar', 'unit_id', option(item.unit_id, item.unit_symbol || data.units.find((unit) => unit.id === item.unit_id)?.symbol || 'Satuan'), item.unit_id, true, true)}<input type="hidden" name="unit_id" value="${escapeHtml(item.unit_id)}"><small class="form-help">Satuan dasar dikunci karena produk sudah memiliki stok atau riwayat transaksi.</small>`;
    }
    const fields = `
      ${textField('Nama produk', 'name', item?.name, { required: true, placeholder: 'Contoh: Kopi Arabika 250g' })}
      ${textField('Kode barang (SKU)', 'sku', item?.sku, { required: true, placeholder: 'Contoh: KOPI-001' })}
      ${textField('Barcode (jika ada)', 'barcode', item?.barcode, { placeholder: 'Opsional — bisa dikosongkan' })}
      ${selectField('Kategori', 'category_id', categorySelectOptions(data, item?.category_id), item?.category_id ?? '')}
      ${unitField}
      ${textField('Harga beli (modal)', 'purchase_price', item?.purchase_price ?? '0', { type: 'number', min: '0', step: 'any', required: true, help: 'Otomatis menyesuaikan saat Anda mencatat stok masuk dengan harga baru.' })}
      ${textField('Harga jual', 'selling_price', item?.selling_price ?? '', { type: 'number', min: '0', step: 'any', placeholder: 'Opsional' })}
      ${textField('Batas stok minimum', 'minimum_stock', item?.minimum_stock ?? '0', { type: 'number', min: '0', step: 'any', required: true, help: 'Aplikasi akan memberi peringatan jika stok mencapai angka ini.' })}
      ${item ? '' : textField('Stok awal saat ini', 'initial_stock', '0', { type: 'number', min: '0', step: 'any', required: true, help: 'Jumlah barang yang sudah ada di toko/gudang sekarang.' })}
      ${textareaField('Catatan produk', 'description', item?.description, 'Keterangan tambahan (opsional)')}
    `;
    await showWithOptionalTransition(() => {
      content.innerHTML = modalForm(item ? 'Edit produk' : 'Tambah produk', kind, id, fields, item ? 'Simpan perubahan' : 'Simpan produk');
    });
    content.querySelector('input:not([type="hidden"]), select, textarea')?.focus();
    return;
  } else if (kind === 'category') {
    const fields = `${textField('Nama kategori', 'name', item?.name, { required: true })}${textareaField('Deskripsi', 'description', item?.description, 'Contoh: bahan baku, produk jadi')}`;
    content.innerHTML = modalForm(item ? 'Edit kategori' : 'Tambah kategori', kind, id, fields, item ? 'Simpan perubahan' : 'Simpan kategori');
  } else if (kind === 'supplier') {
    const fields = `
      ${textField('Nama supplier', 'name', item?.name, { required: true })}
      ${textField('Nama kontak', 'contact_person', item?.contact_person, { placeholder: 'Opsional' })}
      ${textField('Nomor telepon', 'phone', item?.phone, { type: 'tel', autocomplete: 'tel', placeholder: 'Opsional' })}
      ${textField('Email', 'email', item?.email, { type: 'email', autocomplete: 'email', placeholder: 'Opsional' })}
      ${textField('Alamat', 'address', item?.address, { placeholder: 'Opsional' })}
      ${textareaField('Catatan', 'notes', item?.notes, 'Informasi tambahan tentang supplier')}
    `;
    content.innerHTML = modalForm(item ? 'Edit supplier' : 'Tambah supplier', kind, id, fields, item ? 'Simpan perubahan' : 'Simpan supplier');
  } else if (kind === 'unit') {
    const base = item?.base_unit_id ? data.units.find((unit) => unit.id === item.base_unit_id) : null;
    const unitUsed = item && (
      data.products.some((product) => product.unit_id === id) ||
      data.movements.some((movement) => movement.unit_id === id) ||
      data.units.some((unit) => unit.base_unit_id === id)
    );
    const conversionField = unitUsed
      ? `${selectField('Satuan dasar', 'base_unit_id', baseUnitSelectOptions(data, item.base_unit_id), item.base_unit_id ?? '', false, true)}<input type="hidden" name="base_unit_id" value="${escapeHtml(item.base_unit_id ?? '')}">${textField('Faktor konversi', 'conversion_factor', item.conversion_factor, { type: 'number', min: '0.000001', step: 'any', disabled: true })}<input type="hidden" name="conversion_factor" value="${escapeHtml(item.conversion_factor)}"><small class="form-help">Konversi dikunci karena satuan sudah digunakan.</small>`
      : `${selectField('Satuan dasar', 'base_unit_id', baseUnitSelectOptions(data, item?.base_unit_id ?? ''), item?.base_unit_id ?? '', false)}${textField('Faktor konversi', 'conversion_factor', item?.conversion_factor ?? '1', { type: 'number', min: '0.000001', step: 'any', required: true, help: 'Kosongkan satuan dasar di atas untuk membuat satuan dasar (faktor otomatis 1).' })}`;
    const fields = `${textField('Nama satuan', 'name', item?.name, { required: true })}${textField('Simbol', 'symbol', item?.symbol, { required: true, placeholder: 'Contoh: pcs, kg, dus' })}${conversionField}`;
    content.innerHTML = modalForm(item ? 'Edit satuan' : 'Tambah satuan', kind, id, fields, item ? 'Simpan perubahan' : 'Simpan satuan');
  }

  if (content.innerHTML) dialog.showModal();
  if (kind === 'stock-in' || kind === 'stock-out') updateStockForm(root, data);
  content.querySelector('input:not([type="hidden"]), select, textarea')?.focus();
}

function updateStockForm(root, data) {
  const form = root.querySelector('#inventory-modal-form');
  if (!form) return;
  const product = data.products.find((item) => item.id === form.elements.product_id?.value);
  if (!product) return;
  const unitSelect = form.elements.unit_id;
  const selectedUnit = unitSelect?.value;
  if (unitSelect) unitSelect.innerHTML = stockUnitOptions(product, data.units, selectedUnit);
  const unit = data.units.find((item) => item.id === unitSelect?.value);
  const context = form.querySelector('#stock-context');
  if (context) {
    context.textContent = `Stok saat ini: ${product.current_stock} ${data.units.find((item) => item.id === product.unit_id)?.symbol ?? ''}`;
  }
  const priceInput = form.elements.purchase_price;
  if (priceInput && !priceInput.dataset.edited) {
    const factor = unit?.id === product.unit_id ? 1 : Number(unit?.conversion_factor ?? 1);
    priceInput.value = String((Number(product.purchase_price) || 0) * factor);
  }
}

function showToast(root, message, type = 'success') {
  showAnimatedToast(root, message, type);
}

function friendlyError(error) {
  if (error?.name === 'ConstraintError') return 'SKU sudah digunakan produk lain.';
  if (error instanceof Error && error.message) return error.message;
  return 'Terjadi kesalahan saat menyimpan data. Silakan coba lagi.';
}

async function deleteRecord(root, kind, id, refresh) {
  try {
    const data = await listInventoryData();
    const table = ({ product: 'products', category: 'categories', supplier: 'suppliers', unit: 'units' })[kind];
    const item = data[table]?.find((row) => row.id === id);
    if (!item) {
      showToast(root, 'Data tidak ditemukan.', 'error');
      return;
    }
    const prompt = kind === 'product'
      ? `Arsipkan produk "${item.name}"? Riwayat transaksi akan tetap tersimpan.`
      : `Hapus ${kind === 'category' ? 'kategori' : kind === 'supplier' ? 'supplier' : 'satuan'} "${item.name}"?`;
    if (!window.confirm(prompt)) return;
    const productTbody = kind === 'product' ? root.querySelector('#product-table-body') : null;
    const prevPositions = productTbody ? captureFlipPositions(productTbody) : null;
    let result;
    if (kind === 'product') result = await deleteProduct(id);
    if (kind === 'category') result = await deleteCategory(id);
    if (kind === 'supplier') result = await deleteSupplier(id);
    if (kind === 'unit') result = await deleteUnit(id);
    if (kind === 'product' && productTbody) {
      const updated = await listInventoryData();
      refreshProductRows(root, updated);
      playFlipAnimation(productTbody, prevPositions);
    } else {
      await refresh();
    }
    showToast(root, kind === 'product' && result === 'archived' ? 'Produk diarsipkan; riwayatnya tetap tersedia.' : 'Data berhasil dihapus.');
  } catch (error) {
    console.error(`Gagal menghapus ${kind}:`, error);
    showToast(root, friendlyError(error), 'error');
  }
}

async function saveForm(root, form, refresh) {
  const kind = form.dataset.kind;
  const id = form.dataset.id || null;
  const values = formValues(form);
  try {
    let message;
    if (kind === 'product') {
      await saveProduct(values, id);
      message = id ? 'Produk berhasil diperbarui.' : 'Produk berhasil ditambahkan.';
    } else if (kind === 'category') {
      await saveCategory(values, id);
      message = id ? 'Kategori berhasil diperbarui.' : 'Kategori berhasil ditambahkan.';
    } else if (kind === 'supplier') {
      await saveSupplier(values, id);
      message = id ? 'Supplier berhasil diperbarui.' : 'Supplier berhasil ditambahkan.';
    } else if (kind === 'unit') {
      await saveUnit(values, id);
      message = id ? 'Satuan berhasil diperbarui.' : 'Satuan berhasil ditambahkan.';
    } else if (kind === 'stock-in' || kind === 'stock-out') {
      const result = await createStockMovement(values, kind === 'stock-in' ? 'IN' : 'OUT');
      message = `Transaksi tersimpan. Stok sekarang ${result.stockAfter}.`;
    } else {
      throw new Error('Jenis formulir tidak dikenali.');
    }
    closeAnimatedDialog(root.querySelector('#app-dialog'));
    await refresh();
    showToast(root, message);
  } catch (error) {
    console.error(`Gagal menyimpan ${kind}:`, error);
    showToast(root, friendlyError(error), 'error');
  }
}

export function bindInventoryInteractions(root, refresh) {
  let data = { products: [], categories: [], suppliers: [], units: [], movements: [] };

  async function handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    if (action === 'close-dialog') {
      closeAnimatedDialog(root.querySelector('#app-dialog'));
      return;
    }
    if (action === 'open-filter-sheet') {
      root.querySelector('#product-filters-sheet')?.classList.add('is-sheet-open');
      root.querySelector('#drawer-backdrop')?.classList.add('is-open');
      return;
    }
    if (action === 'close-filter-sheet') {
      root.querySelector('#product-filters-sheet')?.classList.remove('is-sheet-open');
      root.querySelector('#drawer-backdrop')?.classList.remove('is-open');
      return;
    }
    try {
      if (action === 'seed-default-units') {
        const defaults = [
          { name: 'Pieces', symbol: 'Pcs', conversion_factor: 1, base_unit_id: '' },
          { name: 'Box', symbol: 'Box', conversion_factor: 1, base_unit_id: '' },
          { name: 'Dus', symbol: 'Dus', conversion_factor: 1, base_unit_id: '' },
          { name: 'Kilogram', symbol: 'Kg', conversion_factor: 1, base_unit_id: '' },
          { name: 'Liter', symbol: 'Ltr', conversion_factor: 1, base_unit_id: '' },
        ];
        const existingNames = new Set(data.units.map((u) => u.name.toLocaleLowerCase()));
        let added = 0;
        for (const unit of defaults) {
          if (!existingNames.has(unit.name.toLocaleLowerCase())) {
            await saveUnit(unit);
            added += 1;
          }
        }
        await refresh();
        showToast(root, added ? `${added} satuan umum berhasil ditambahkan (Pcs, Box, Dus, Kg, Liter).` : 'Satuan umum sudah tersedia.');
        return;
      }
      if (action === 'add-product' || action === 'edit-product') return await openForm(root, 'product', id, target);
      if (action === 'add-category' || action === 'edit-category') return await openForm(root, 'category', id);
      if (action === 'add-supplier' || action === 'edit-supplier') return await openForm(root, 'supplier', id);
      if (action === 'add-unit' || action === 'edit-unit') return await openForm(root, 'unit', id);
      if (action === 'stock-in' || action === 'stock-out') return await openForm(root, action);
      if (action === 'delete-product' || action === 'delete-category' || action === 'delete-supplier' || action === 'delete-unit') {
        const kind = action.replace('delete-', '');
        return await deleteRecord(root, kind, id, refresh);
      }
      if (action === 'restore-product') {
        await restoreProduct(id);
        await refresh();
        showToast(root, 'Produk berhasil dipulihkan.');
      }
    } catch (error) {
      console.error(`Aksi ${action} gagal:`, error);
      showToast(root, friendlyError(error), 'error');
    }
  }

  root.addEventListener('click', (event) => {
    void handleClick(event);
  });

  root.addEventListener('submit', (event) => {
    if (event.target.id !== 'inventory-modal-form') return;
    event.preventDefault();
    void saveForm(root, event.target, refresh);
  });

  root.addEventListener('input', (event) => {
    if (event.target.name === 'purchase_price' && event.target.form?.dataset.kind === 'stock-in') {
      event.target.dataset.edited = 'true';
    }
    if (event.target.matches('#product-search, #product-min-price, #product-max-price')) {
      refreshProductRows(root, data);
    }
  });

  root.addEventListener('change', (event) => {
    if (event.target.matches('#product-category-filter, #product-stock-filter, #product-supplier-filter, #product-status-filter')) {
      refreshProductRows(root, data);
    }
    if (event.target.matches('#movement-type-filter, #movement-supplier-filter')) {
      refreshMovementRows(root, data, root.querySelector('#movement-supplier-filter')?.value ?? '');
    }
    if (event.target.name === 'product_id' && event.target.form?.dataset.kind?.startsWith('stock-')) {
      updateStockForm(root, data);
    }
    if (event.target.name === 'unit_id' && event.target.form?.dataset.kind === 'stock-in') {
      updateStockForm(root, data);
    }
  });

  return {
    setData(nextData) {
      data = nextData;
    },
  };
}
