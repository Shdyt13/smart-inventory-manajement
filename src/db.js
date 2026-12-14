import Dexie from 'dexie';

export const db = new Dexie('gendigital_smart_inventory');

db.version(1).stores({
  products:
    'id, &sku, barcode, name, category_id, unit_id, current_stock, minimum_stock, status, created_at, updated_at, deleted_at',
  categories: 'id, name, created_at, updated_at',
  suppliers: 'id, name, phone, email, created_at',
  units: 'id, name, symbol, base_unit_id, created_at',
  stock_movements:
    'id, product_id, transaction_type, unit_id, supplier_id, transaction_date, created_at',
  stock_opnames: 'id, opname_number, opname_date, status, created_at',
  stock_opname_items: 'id, opname_id, product_id',
  settings: 'id, key, updated_at',
  backup_logs: 'id, backup_date, backup_type, status',
  license_cache: 'id, license_id, device_id, last_verified_at, expires_at',
});
