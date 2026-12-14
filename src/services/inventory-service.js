import { db } from '../db.js';

const now = () => new Date().toISOString();
const newId = () => crypto.randomUUID();

function requiredText(value, label) {
  const result = String(value ?? '').trim();
  if (!result) throw new Error(`${label} wajib diisi.`);
  return result;
}

function optionalText(value) {
  return String(value ?? '').trim();
}

function decimal(value, label, { optional = false, minimum = 0 } = {}) {
  if (optional && (value === '' || value === null || value === undefined)) return null;
  const result = Number(value);
  if (!Number.isFinite(result) || result < minimum) {
    throw new Error(`${label} harus berupa angka ${minimum === 0 ? 'nol atau lebih' : 'lebih dari nol'}.`);
  }
  if (result > 1e12) throw new Error(`${label} terlalu besar.`);
  return result;
}

function positiveQuantity(value) {
  const result = decimal(value, 'Jumlah', { minimum: Number.MIN_VALUE });
  if (result > 1e12) throw new Error('Jumlah terlalu besar.');
  return result;
}

function roundStock(value) {
  return Math.round((value + Number.EPSILON) * 1e6) / 1e6;
}

function transactionDate(value) {
  if (!value) return now();
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) throw new Error('Tanggal transaksi tidak valid.');
  return parsed.toISOString();
}

function validateEmail(value) {
  if (!value) return '';
  const email = optionalText(value);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Format email supplier tidak valid.');
  }
  return email;
}

async function ensureUniqueName(table, name, currentId) {
  const rows = await table.toArray();
  const duplicate = rows.some(
    (row) => row.id !== currentId && row.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
  );
  if (duplicate) throw new Error(`Nama "${name}" sudah digunakan.`);
}

async function ensureProductRelations(categoryId, unitId) {
  const [category, unit] = await Promise.all([db.categories.get(categoryId), db.units.get(unitId)]);
  if (!category) throw new Error('Kategori yang dipilih tidak ditemukan.');
  if (!unit) throw new Error('Satuan yang dipilih tidak ditemukan.');
  if (unit.base_unit_id) throw new Error('Pilih satuan dasar untuk produk.');
}

export async function listInventoryData() {
  await db.open();
  const [products, categories, suppliers, units, movements, opnames, opnameItems] = await Promise.all([
    db.products.toArray(),
    db.categories.toArray(),
    db.suppliers.toArray(),
    db.units.toArray(),
    db.stock_movements.toArray(),
    db.stock_opnames.toArray(),
    db.stock_opname_items.toArray(),
  ]);
  return { products, categories, suppliers, units, movements, opnames, opnameItems };
}

export async function saveCategory(values, id = null) {
  const name = requiredText(values.name, 'Nama kategori');
  const description = optionalText(values.description);
  const timestamp = now();
  return db.transaction('rw', db.categories, async () => {
    await ensureUniqueName(db.categories, name, id);
    if (id) {
      const current = await db.categories.get(id);
      if (!current) throw new Error('Kategori tidak ditemukan.');
      await db.categories.update(id, { name, description, updated_at: timestamp });
      return id;
    }
    const newCategoryId = newId();
    await db.categories.add({
      id: newCategoryId,
      name,
      description,
      created_at: timestamp,
      updated_at: timestamp,
    });
    return newCategoryId;
  });
}

export async function deleteCategory(id) {
  return db.transaction('rw', db.categories, db.products, async () => {
    const productCount = await db.products.where('category_id').equals(id).count();
    if (productCount > 0) throw new Error('Kategori masih digunakan produk dan tidak dapat dihapus.');
    await db.categories.delete(id);
  });
}

export async function saveSupplier(values, id = null) {
  const name = requiredText(values.name, 'Nama supplier');
  const data = {
    name,
    contact_person: optionalText(values.contact_person),
    phone: optionalText(values.phone),
    email: validateEmail(values.email),
    address: optionalText(values.address),
    notes: optionalText(values.notes),
    updated_at: now(),
  };
  return db.transaction('rw', db.suppliers, async () => {
    await ensureUniqueName(db.suppliers, name, id);
    if (id) {
      const current = await db.suppliers.get(id);
      if (!current) throw new Error('Supplier tidak ditemukan.');
      await db.suppliers.update(id, data);
      return id;
    }
    const supplierId = newId();
    await db.suppliers.add({ id: supplierId, ...data, created_at: data.updated_at });
    return supplierId;
  });
}

export async function deleteSupplier(id) {
  return db.transaction('rw', db.suppliers, db.stock_movements, async () => {
    const movementCount = await db.stock_movements.where('supplier_id').equals(id).count();
    if (movementCount > 0) throw new Error('Supplier memiliki riwayat transaksi dan tidak dapat dihapus.');
    await db.suppliers.delete(id);
  });
}

export async function saveUnit(values, id = null) {
  const name = requiredText(values.name, 'Nama satuan');
  const symbol = requiredText(values.symbol, 'Simbol satuan');
  const baseUnitId = optionalText(values.base_unit_id) || null;
  const factor = baseUnitId ? decimal(values.conversion_factor, 'Faktor konversi', { minimum: Number.MIN_VALUE }) : 1;
  const timestamp = now();

  return db.transaction('rw', db.units, db.products, db.stock_movements, async () => {
    await ensureUniqueName(db.units, name, id);
    const duplicateSymbol = (await db.units.toArray()).some(
      (unit) => unit.id !== id && unit.symbol.toLocaleLowerCase() === symbol.toLocaleLowerCase(),
    );
    if (duplicateSymbol) throw new Error(`Simbol "${symbol}" sudah digunakan.`);
    if (baseUnitId) {
      const base = await db.units.get(baseUnitId);
      if (!base || base.base_unit_id) throw new Error('Konversi hanya dapat mengacu ke satuan dasar.');
      if (baseUnitId === id) throw new Error('Satuan tidak dapat menjadi konversi untuk dirinya sendiri.');
    }

    if (id) {
      const current = await db.units.get(id);
      if (!current) throw new Error('Satuan tidak ditemukan.');
      const [productCount, movementCount, childCount] = await Promise.all([
        db.products.where('unit_id').equals(id).count(),
        db.stock_movements.where('unit_id').equals(id).count(),
        db.units.where('base_unit_id').equals(id).count(),
      ]);
      const conversionChanged =
        current.base_unit_id !== baseUnitId || current.conversion_factor !== factor;
      if (conversionChanged && (productCount > 0 || movementCount > 0 || childCount > 0)) {
        throw new Error('Satuan yang sudah digunakan tidak dapat mengubah konversinya.');
      }
      await db.units.update(id, {
        name,
        symbol,
        base_unit_id: baseUnitId,
        conversion_factor: factor,
      });
      return id;
    }

    const unitId = newId();
    await db.units.add({
      id: unitId,
      name,
      symbol,
      conversion_factor: factor,
      base_unit_id: baseUnitId,
      created_at: timestamp,
    });
    return unitId;
  });
}

export async function deleteUnit(id) {
  return db.transaction('rw', db.units, db.products, db.stock_movements, async () => {
    const [productCount, movementCount, childCount] = await Promise.all([
      db.products.where('unit_id').equals(id).count(),
      db.stock_movements.where('unit_id').equals(id).count(),
      db.units.where('base_unit_id').equals(id).count(),
    ]);
    if (productCount || movementCount || childCount) {
      throw new Error('Satuan masih digunakan produk, konversi, atau riwayat transaksi.');
    }
    await db.units.delete(id);
  });
}

function productFields(values) {
  return {
    sku: requiredText(values.sku, 'SKU'),
    barcode: optionalText(values.barcode),
    name: requiredText(values.name, 'Nama produk'),
    category_id: requiredText(values.category_id, 'Kategori'),
    unit_id: requiredText(values.unit_id, 'Satuan'),
    purchase_price: decimal(values.purchase_price, 'Harga beli'),
    selling_price: decimal(values.selling_price, 'Harga jual', { optional: true }),
    minimum_stock: decimal(values.minimum_stock, 'Stok minimum'),
    description: optionalText(values.description),
  };
}

async function ensureUniqueBarcode(barcode, currentId) {
  if (!barcode) return;
  const matches = await db.products.where('barcode').equals(barcode).toArray();
  if (matches.some((product) => product.id !== currentId)) {
    throw new Error(`Barcode "${barcode}" sudah digunakan produk lain.`);
  }
}

function initialStockMovement(product, quantity, timestamp) {
  return {
    id: newId(),
    product_id: product.id,
    product_name: product.name,
    product_sku: product.sku,
    transaction_type: 'IN',
    quantity,
    unit_id: product.unit_id,
    unit_symbol: product.unit_symbol,
    base_unit_symbol: product.unit_symbol,
    base_quantity: quantity,
    stock_before: 0,
    stock_after: quantity,
    purchase_price: null,
    supplier_id: null,
    supplier_name: '',
    reference_number: '',
    destination: '',
    notes: 'Stok awal produk',
    transaction_date: timestamp,
    created_at: timestamp,
  };
}

export async function saveProduct(values, id = null) {
  const fields = productFields(values);
  const timestamp = now();

  return db.transaction(
    'rw',
    db.products,
    db.categories,
    db.units,
    db.stock_movements,
    db.stock_opname_items,
    async () => {
      await ensureProductRelations(fields.category_id, fields.unit_id);
      await ensureUniqueBarcode(fields.barcode, id);

      if (id) {
        const current = await db.products.get(id);
        if (!current) throw new Error('Produk tidak ditemukan.');
        if (current.status === 'archived') throw new Error('Produk arsip tidak dapat diubah.');
        if (current.unit_id !== fields.unit_id) {
          const [movementCount, opnameItemCount] = await Promise.all([
            db.stock_movements.where('product_id').equals(id).count(),
            db.stock_opname_items.where('product_id').equals(id).count(),
          ]);
          if (movementCount > 0 || opnameItemCount > 0 || current.current_stock > 0) {
            throw new Error('Satuan dasar tidak dapat diubah setelah produk memiliki stok, transaksi, atau riwayat opname.');
          }
        }
        await db.products.update(id, { ...fields, updated_at: timestamp });
        return id;
      }

      const openingStock = decimal(values.initial_stock, 'Stok awal');
      const unit = await db.units.get(fields.unit_id);
      const productId = newId();
      const product = {
        id: productId,
        ...fields,
        current_stock: openingStock,
        status: 'active',
        created_at: timestamp,
        updated_at: timestamp,
        deleted_at: null,
        unit_symbol: unit.symbol,
      };
      await db.products.add(product);
      if (openingStock > 0) {
        await db.stock_movements.add(initialStockMovement(product, openingStock, timestamp));
      }
      return productId;
    },
  );
}

export async function deleteProduct(id) {
  return db.transaction('rw', db.products, db.stock_movements, db.stock_opname_items, async () => {
    const product = await db.products.get(id);
    if (!product) throw new Error('Produk tidak ditemukan.');
    const [movementCount, opnameItemCount] = await Promise.all([
      db.stock_movements.where('product_id').equals(id).count(),
      db.stock_opname_items.where('product_id').equals(id).count(),
    ]);
    if (movementCount > 0 || opnameItemCount > 0) {
      const timestamp = now();
      await db.products.update(id, { status: 'archived', deleted_at: timestamp, updated_at: timestamp });
      return 'archived';
    }
    await db.products.delete(id);
    return 'deleted';
  });
}

export async function restoreProduct(id) {
  const product = await db.products.get(id);
  if (!product || product.status !== 'archived') throw new Error('Produk arsip tidak ditemukan.');
  await ensureProductRelations(product.category_id, product.unit_id);
  await db.products.update(id, { status: 'active', deleted_at: null, updated_at: now() });
}

export async function createStockMovement(values, type) {
  if (type !== 'IN' && type !== 'OUT') throw new Error('Jenis transaksi tidak valid.');
  const productId = requiredText(values.product_id, 'Produk');
  const unitId = requiredText(values.unit_id, 'Satuan transaksi');
  const quantity = positiveQuantity(values.quantity);
  const supplierId = optionalText(values.supplier_id) || null;
  const referenceNumber = optionalText(values.reference_number);
  const notes = optionalText(values.notes);
  const destination = type === 'OUT' ? requiredText(values.destination, 'Tujuan atau keperluan') : '';
  const purchasePrice =
    type === 'IN' ? decimal(values.purchase_price, 'Harga beli', { optional: true }) : null;
  const date = transactionDate(values.transaction_date);
  const timestamp = now();

  return db.transaction(
    'rw',
    db.products,
    db.units,
    db.suppliers,
    db.stock_movements,
    async () => {
      const product = await db.products.get(productId);
      if (!product || product.status !== 'active') throw new Error('Produk tidak tersedia.');
      const [unit, baseUnit] = await Promise.all([
        db.units.get(unitId),
        db.units.get(product.unit_id),
      ]);
      if (!unit) throw new Error('Satuan transaksi tidak ditemukan.');
      if (!baseUnit) throw new Error('Satuan dasar produk tidak ditemukan.');
      if (unit.id !== product.unit_id && unit.base_unit_id !== product.unit_id) {
        throw new Error('Satuan transaksi tidak sesuai dengan satuan dasar produk.');
      }
      const supplier = supplierId ? await db.suppliers.get(supplierId) : null;
      if (supplierId && !supplier) throw new Error('Supplier yang dipilih tidak ditemukan.');

      const conversionFactor = unit.id === product.unit_id ? 1 : unit.conversion_factor;
      const baseQuantity = roundStock(quantity * conversionFactor);
      const stockBefore = roundStock(product.current_stock);
      if (!Number.isFinite(baseQuantity) || baseQuantity <= 0 || baseQuantity > 1e12) {
        throw new Error('Jumlah setelah konversi di luar batas yang dapat disimpan.');
      }
      if (!Number.isFinite(stockBefore) || stockBefore < 0 || stockBefore > 1e12) {
        throw new Error('Data stok produk tidak valid. Periksa stok sebelum melanjutkan.');
      }
      if (type === 'OUT' && baseQuantity > stockBefore) {
        throw new Error(`Stok tidak cukup. Stok tersedia ${stockBefore} ${baseUnit.symbol}.`);
      }
      const stockAfter = roundStock(stockBefore + (type === 'IN' ? baseQuantity : -baseQuantity));
      if (!Number.isFinite(stockAfter) || stockAfter < 0 || stockAfter > 1e12) {
        throw new Error('Hasil transaksi membuat stok berada di luar batas yang dapat disimpan.');
      }

      let averagePurchasePrice = null;
      if (type === 'IN' && purchasePrice !== null) {
        const incomingBaseUnitPrice = purchasePrice / conversionFactor;
        const currentUnitPrice = Number(product.purchase_price) || 0;
        averagePurchasePrice = stockBefore === 0
          ? incomingBaseUnitPrice
          : ((stockBefore * currentUnitPrice) + (baseQuantity * incomingBaseUnitPrice)) / stockAfter;
        if (!Number.isFinite(averagePurchasePrice) || averagePurchasePrice > 1e12) {
          throw new Error('Harga rata-rata setelah transaksi berada di luar batas yang dapat disimpan.');
        }
        averagePurchasePrice = roundStock(averagePurchasePrice);
      }

      await db.products.update(product.id, {
        current_stock: stockAfter,
        ...(averagePurchasePrice === null ? {} : { purchase_price: averagePurchasePrice }),
        updated_at: timestamp,
      });
      const movementId = newId();
      await db.stock_movements.add({
        id: movementId,
        product_id: product.id,
        product_name: product.name,
        product_sku: product.sku,
        transaction_type: type,
        quantity,
        unit_id: unit.id,
        unit_symbol: unit.symbol,
        base_unit_symbol: product.unit_symbol,
        base_quantity: baseQuantity,
        stock_before: stockBefore,
        stock_after: stockAfter,
        purchase_price: purchasePrice,
        supplier_id: supplier?.id ?? null,
        supplier_name: supplier?.name ?? '',
        reference_number: referenceNumber,
        destination,
        notes,
        transaction_date: date,
        created_at: timestamp,
      });
      return { id: movementId, stockBefore, stockAfter, baseQuantity };
    },
  );
}

export async function createStockOpname(values) {
  const date = transactionDate(values.opname_date);
  const notes = optionalText(values.notes);
  const datePart = date.slice(0, 10).replaceAll('-', '');
  const timestamp = now();

  return db.transaction('rw', db.products, db.stock_movements, db.stock_opnames, db.stock_opname_items, async () => {
    const products = await db.products
      .filter((product) => product.status !== 'archived' && !product.deleted_at)
      .toArray();
    if (!products.length) throw new Error('Tambahkan produk aktif sebelum memulai stock opname.');

    const productIds = new Set(products.map((product) => product.id));
    const movementCounts = new Map();
    for (const movement of await db.stock_movements.toArray()) {
      if (productIds.has(movement.product_id)) {
        movementCounts.set(movement.product_id, (movementCounts.get(movement.product_id) ?? 0) + 1);
      }
    }
    const opnames = await db.stock_opnames.toArray();
    let sequence = opnames.filter((opname) => opname.opname_number?.startsWith(`SO-${datePart}-`)).length + 1;
    let opnameNumber = `SO-${datePart}-${String(sequence).padStart(3, '0')}`;
    while (opnames.some((opname) => opname.opname_number === opnameNumber)) {
      sequence += 1;
      opnameNumber = `SO-${datePart}-${String(sequence).padStart(3, '0')}`;
    }

    const opnameId = newId();
    await db.stock_opnames.add({
      id: opnameId,
      opname_number: opnameNumber,
      opname_date: date,
      status: 'draft',
      notes,
      created_at: timestamp,
      updated_at: timestamp,
    });
    await db.stock_opname_items.bulkAdd(products.map((product) => ({
      id: newId(),
      opname_id: opnameId,
      product_id: product.id,
      product_name: product.name,
      product_sku: product.sku,
      unit_id: product.unit_id,
      unit_symbol: product.unit_symbol ?? '',
      system_stock: Number(product.current_stock) || 0,
      movement_count_at_snapshot: movementCounts.get(product.id) ?? 0,
      physical_stock: null,
      difference: null,
      notes: '',
    })));
    return opnameId;
  });
}

export async function cancelStockOpname(opnameId) {
  const timestamp = now();
  return db.transaction('rw', db.stock_opnames, async () => {
    const opname = await db.stock_opnames.get(opnameId);
    if (!opname || opname.status !== 'draft') throw new Error('Hanya stock opname draf yang dapat dibatalkan.');
    await db.stock_opnames.update(opnameId, {
      status: 'cancelled',
      cancelled_at: timestamp,
      updated_at: timestamp,
    });
  });
}

export async function saveStockOpnameCounts(opnameId, entries) {
  if (!Array.isArray(entries) || !entries.length) throw new Error('Tidak ada jumlah stok fisik untuk disimpan.');
  const updates = entries.map((entry) => {
    const physicalStock = entry.physical_stock === '' || entry.physical_stock === null || entry.physical_stock === undefined
      ? null
      : decimal(entry.physical_stock, 'Stok fisik');
    return {
      id: requiredText(entry.id, 'Item stock opname'),
      physical_stock: physicalStock,
      notes: optionalText(entry.notes),
    };
  });
  if (new Set(updates.map((entry) => entry.id)).size !== updates.length) {
    throw new Error('Item stock opname tidak boleh berulang.');
  }

  return db.transaction('rw', db.stock_opnames, db.stock_opname_items, async () => {
    const opname = await db.stock_opnames.get(opnameId);
    if (!opname || opname.status !== 'draft') throw new Error('Stock opname tidak ditemukan atau sudah selesai.');
    const items = await db.stock_opname_items.where('opname_id').equals(opnameId).toArray();
    const itemIds = new Set(items.map((item) => item.id));
    if (updates.some((entry) => !itemIds.has(entry.id))) {
      throw new Error('Ada item yang bukan bagian dari stock opname ini.');
    }
    await Promise.all(updates.map((entry) => {
      const item = items.find((row) => row.id === entry.id);
      return db.stock_opname_items.update(entry.id, {
        physical_stock: entry.physical_stock,
        difference: entry.physical_stock === null ? null : roundStock(entry.physical_stock - item.system_stock),
        notes: entry.notes,
      });
    }));
  });
}

export async function finalizeStockOpname(opnameId) {
  const timestamp = now();

  return db.transaction(
    'rw',
    db.stock_opnames,
    db.stock_opname_items,
    db.products,
    db.stock_movements,
    async () => {
      const opname = await db.stock_opnames.get(opnameId);
      if (!opname || opname.status !== 'draft') throw new Error('Stock opname tidak ditemukan atau sudah selesai.');
      const items = await db.stock_opname_items.where('opname_id').equals(opnameId).toArray();
      if (!items.length || items.some((item) => item.physical_stock === null || item.physical_stock === undefined)) {
        throw new Error('Isi jumlah fisik untuk semua produk sebelum menyelesaikan stock opname.');
      }

      const activeProducts = await db.products
        .filter((product) => product.status !== 'archived' && !product.deleted_at)
        .toArray();
      const opnameProductIds = new Set(items.map((item) => item.product_id));
      if (activeProducts.length !== items.length || activeProducts.some((product) => !opnameProductIds.has(product.id))) {
        throw new Error('Daftar produk berubah sejak opname dibuat. Batalkan draf dan mulai opname baru.');
      }
      const movements = await db.stock_movements.toArray();
      const movementCounts = new Map();
      for (const movement of movements) {
        movementCounts.set(movement.product_id, (movementCounts.get(movement.product_id) ?? 0) + 1);
      }
      if (items.some((item) => (movementCounts.get(item.product_id) ?? 0) !== item.movement_count_at_snapshot)) {
        throw new Error('Ada transaksi stok sejak opname dimulai. Batalkan draf, mulai opname baru, lalu hitung ulang.');
      }

      let adjustedCount = 0;
      for (const item of items) {
        const product = await db.products.get(item.product_id);
        if (!product || product.status === 'archived' || product.deleted_at) {
          throw new Error(`Produk "${item.product_name}" tidak aktif. Pulihkan produk sebelum menyelesaikan opname.`);
        }
        const difference = roundStock(Number(item.physical_stock) - Number(item.system_stock));
        const stockBefore = Number(product.current_stock);
        const stockAfter = roundStock(stockBefore + difference);
        if (!Number.isFinite(stockBefore) || stockBefore < 0 || !Number.isFinite(stockAfter) || stockAfter < 0 || stockAfter > 1e12) {
          throw new Error(`Penyesuaian untuk "${item.product_name}" menghasilkan stok tidak valid. Periksa stok dan hitung ulang.`);
        }

        await db.stock_opname_items.update(item.id, { difference });
        if (difference === 0) continue;

        adjustedCount += 1;
        await db.products.update(product.id, { current_stock: stockAfter, updated_at: timestamp });
        await db.stock_movements.add({
          id: newId(),
          product_id: product.id,
          product_name: item.product_name,
          product_sku: item.product_sku,
          transaction_type: 'ADJUSTMENT',
          quantity: Math.abs(difference),
          unit_id: item.unit_id,
          unit_symbol: item.unit_symbol,
          base_unit_symbol: item.unit_symbol,
          base_quantity: difference,
          stock_before: stockBefore,
          stock_after: stockAfter,
          purchase_price: null,
          supplier_id: null,
          supplier_name: '',
          reference_number: opname.opname_number,
          destination: '',
          notes: [opname.notes, item.notes, `Selisih opname: ${difference > 0 ? '+' : ''}${difference}`].filter(Boolean).join(' · '),
          transaction_date: timestamp,
          created_at: timestamp,
          stock_opname_id: opname.id,
        });
      }

      await db.stock_opnames.update(opname.id, {
        status: 'completed',
        completed_at: timestamp,
        updated_at: timestamp,
      });
      return { itemCount: items.length, adjustedCount };
    },
  );
}
