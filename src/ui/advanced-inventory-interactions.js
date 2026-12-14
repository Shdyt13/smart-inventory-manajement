import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import {
  cancelStockOpname,
  createStockOpname,
  finalizeStockOpname,
  saveStockOpnameCounts,
} from '../services/inventory-service.js';
import { getReportExport, refreshReportResults } from './advanced-inventory-pages.js';
import { escapeHtml } from './inventory-pages.js';
import {
  captureFlipPositions,
  closeAnimatedDialog,
  playFlipAnimation,
  rollNumberElement,
  setButtonMorphState,
  showAnimatedToast,
  waitMs,
  withViewTransition,
} from '../utils/motion.js';

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function toast(root, message, error = false) {
  showAnimatedToast(root, message, error ? 'error' : 'success');
}

function displayError(error) {
  if (error instanceof Error && error.message) return error.message;
  return 'Terjadi kesalahan. Silakan coba kembali.';
}

function openDialog(root, html) {
  const dialog = root.querySelector('#app-dialog');
  const content = dialog?.querySelector('.dialog-content');
  if (!dialog || !content) throw new Error('Form dialog tidak tersedia.');
  content.innerHTML = html;
  dialog.showModal();
  content.querySelector('input:not([type="hidden"]), select, textarea, button')?.focus();
  return dialog;
}

function modalHeading(title) {
  return `<div class="modal-heading"><div><span class="section-kicker">SMART INVENTORY</span><h2>${escapeHtml(title)}</h2></div><button class="icon-button" type="button" data-action="close-dialog" aria-label="Tutup">×</button></div>`;
}

function newOpnameForm() {
  return `
    ${modalHeading('Mulai stock opname')}
    <form id="stock-opname-create-form">
      <div class="modal-body"><div class="form-grid">
        <label class="form-field"><span>Tanggal hitung *</span><input name="opname_date" type="date" value="${localDateValue()}" required></label>
        <label class="form-field form-field-wide"><span>Catatan</span><textarea name="notes" rows="3" placeholder="Lokasi atau keterangan pemeriksaan"></textarea></label>
      </div><p class="form-help opname-dialog-help">Daftar produk aktif beserta stok sistem saat ini akan disimpan sebagai snapshot opname.</p></div>
      <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Batal</button><button class="button button-primary" type="submit">Buat draf opname</button></div>
    </form>
  `;
}

function opnameCountForm(opname, items) {
  const locked = opname.status !== 'draft';
  const statusLabel = opname.status === 'completed' ? 'Selesai' : opname.status === 'cancelled' ? 'Dibatalkan' : 'Draf';
  const rows = items.map((item) => {
    const physical = item.physical_stock === null || item.physical_stock === undefined ? '' : item.physical_stock;
    const difference = item.difference === null || item.difference === undefined ? '—' : item.difference;
    return `<tr>
      <td><strong class="table-primary">${escapeHtml(item.product_name ?? 'Produk')}</strong><small class="table-secondary">${escapeHtml(item.product_sku ?? '')}</small></td>
      <td>${escapeHtml(item.system_stock)} ${escapeHtml(item.unit_symbol)}</td>
      <td>${locked
        ? `${escapeHtml(physical)} ${escapeHtml(item.unit_symbol)}`
        : `<input class="opname-physical-input" type="number" min="0" step="any" name="physical_stock" data-item-id="${escapeHtml(item.id)}" value="${escapeHtml(physical)}" aria-label="Stok fisik ${escapeHtml(item.product_name)}">`}</td>
      <td class="opname-difference" data-item-id="${escapeHtml(item.id)}">${escapeHtml(difference)}</td>
      <td>${locked
        ? escapeHtml(item.notes || '—')
        : `<input type="text" name="item_notes" data-item-id="${escapeHtml(item.id)}" value="${escapeHtml(item.notes ?? '')}" aria-label="Catatan ${escapeHtml(item.product_name)}">`}</td>
    </tr>`;
  }).join('');
  return `
    ${modalHeading(`${locked ? 'Ringkasan' : 'Isi'} ${opname.opname_number}`)}
    <form id="stock-opname-count-form" data-id="${escapeHtml(opname.id)}" data-completed="${locked}">
      <div class="modal-body">
        <p class="content-hint opname-count-hint">${formatOpnameDate(opname.opname_date)} · ${items.length} produk · ${statusLabel}</p>
        <div class="table-wrap opname-table-wrap"><table class="data-table opname-table"><thead><tr><th>Produk</th><th>Stok sistem</th><th>Stok fisik</th><th>Selisih</th><th>Catatan</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${locked ? '' : '<p class="form-help opname-dialog-help">Isi jumlah fisik untuk setiap produk. Selisih dihitung terhadap snapshot stok sistem pada saat opname dibuat. Jika ada transaksi selama proses, draf harus dibatalkan dan hitungan diulang.</p>'}
      </div>
      <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-dialog">${locked ? 'Tutup' : 'Batal'}</button>${locked ? '' : '<button class="button button-primary" type="submit">Simpan jumlah fisik</button>'}</div>
    </form>
  `;
}

function productCodeDialog(product) {
  const code = product.barcode || product.sku;
  return `
    ${modalHeading('Label produk')}
    <section class="product-code-content">
      <strong>${escapeHtml(product.name)}</strong><span>${escapeHtml(product.sku)}</span>
      <div class="product-code-mark"><svg id="product-barcode"></svg><canvas id="product-qr" aria-label="QR Code produk"></canvas></div>
      <code>${escapeHtml(code)}</code>
      <p>Barcode dan QR mengidentifikasi produk menggunakan kode di atas.</p>
    </section>
    <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Tutup</button><button class="button button-primary" type="button" data-action="print-product-code">Cetak label</button></div>
  `;
}

function scannerDialog() {
  return `
    ${modalHeading('Pindai barcode / QR')}
    <section class="scanner-content">
      <p id="scanner-status" class="content-hint" role="status">Kamera tersedia pada browser dan perangkat yang mendukung. Anda juga dapat mencari kode secara manual.</p>
      <video id="barcode-camera" playsinline muted></video>
      <form id="manual-code-form" class="manual-code-form">
        <label class="form-field"><span>Masukkan SKU atau barcode</span><input name="code" type="search" autocomplete="off" placeholder="Pindai dengan kamera atau ketik kode" required></label>
        <div class="modal-actions"><button class="button button-secondary" type="button" data-action="close-dialog">Batal</button><button class="button button-primary" type="submit">Cari produk</button></div>
      </form>
    </section>
  `;
}

function formatOpnameDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? 'Tanggal tidak tersedia' : new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(parsed);
}

function updateDifferences(root) {
  const form = root.querySelector('#stock-opname-count-form');
  if (!form) return;
  for (const input of form.querySelectorAll('.opname-physical-input')) {
    const output = form.querySelector(`.opname-difference[data-item-id="${CSS.escape(input.dataset.itemId)}"]`);
    if (!output) continue;
    const physical = input.value === '' ? null : Number(input.value);
    const item = form.querySelector(`input[name="item_notes"][data-item-id="${CSS.escape(input.dataset.itemId)}"]`)?.closest('tr');
    const systemText = item?.children[1]?.textContent?.trim().split(/\s+/)[0] ?? '0';
    const system = Number(systemText);
    if (physical === null || !Number.isFinite(physical)) {
      output.textContent = '—';
      output.dataset.rollCurrent = '';
    } else {
      const diff = Math.round((physical - system + Number.EPSILON) * 1e6) / 1e6;
      rollNumberElement(output, diff, { format: 'signed', duration: 280 });
    }
  }
}

function csvCell(value) {
  let text = String(value ?? '');
  if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function serializeCsv(headers, rows) {
  return [headers, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n');
}

function exportCsv(root, data) {
  const report = getReportExport(data, root);
  const csv = serializeCsv(report.headers, report.rows);
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = report.filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeCode(code) {
  return String(code ?? '').trim();
}

export function bindAdvancedInventoryInteractions(root, refresh) {
  let data = { products: [], opnames: [], opnameItems: [] };
  let cameraStream = null;
  let scanFrame = 0;

  function stopCamera() {
    if (scanFrame) window.cancelAnimationFrame(scanFrame);
    scanFrame = 0;
    cameraStream?.getTracks().forEach((track) => track.stop());
    cameraStream = null;
    const video = root.querySelector('#barcode-camera');
    if (video) video.srcObject = null;
  }

  function findProduct(code) {
    const normalized = normalizeCode(code);
    if (!normalized) throw new Error('Masukkan SKU atau barcode produk.');
    const product = data.products.find((item) => item.sku === normalized || item.barcode === normalized);
    if (!product) throw new Error(`Produk dengan kode "${normalized}" tidak ditemukan.`);
    return product;
  }

  function openProductSearch(code) {
    const normalized = normalizeCode(code);
    if (!normalized) throw new Error('Masukkan SKU atau barcode produk.');
    stopCamera();
    closeAnimatedDialog(root.querySelector('#app-dialog'));
    window.location.hash = `#/products?q=${encodeURIComponent(normalized)}`;
  }

  async function startCamera() {
    const status = root.querySelector('#scanner-status');
    const video = root.querySelector('#barcode-camera');
    if (!status || !video) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      status.textContent = 'Kamera membutuhkan HTTPS atau localhost. Masukkan SKU atau barcode secara manual.';
      return;
    }
    if (!('BarcodeDetector' in window)) {
      status.textContent = 'Pemindaian kamera belum didukung browser ini. Masukkan SKU atau barcode secara manual.';
      return;
    }

    try {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      const formats = ['code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'qr_code'].filter((format) => supported.includes(format));
      if (!formats.length) {
        status.textContent = 'Browser tidak menyediakan format barcode yang didukung. Masukkan kode secara manual.';
        return;
      }
      const detector = new window.BarcodeDetector({ formats });
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      video.srcObject = cameraStream;
      await video.play();
      status.textContent = 'Arahkan kamera ke barcode atau QR Code produk.';

      const scan = async () => {
        if (!cameraStream || !root.querySelector('#app-dialog')?.open) {
          stopCamera();
          return;
        }
        try {
          const codes = await detector.detect(video);
          const code = codes.find((item) => item.rawValue)?.rawValue;
          if (code) {
            openProductSearch(code);
            return;
          }
        } catch (error) {
          status.textContent = `Pemindaian gagal: ${displayError(error)}`;
          stopCamera();
          return;
        }
        scanFrame = window.requestAnimationFrame(() => { void scan(); });
      };
      scanFrame = window.requestAnimationFrame(() => { void scan(); });
    } catch (error) {
      stopCamera();
      status.textContent = `Kamera tidak dapat digunakan: ${displayError(error)} Masukkan kode secara manual.`;
    }
  }

  async function handleClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const { action, id } = target.dataset;
    try {
      if (action === 'close-dialog') {
        stopCamera();
        return;
      }
      if (action === 'new-stock-opname') {
        openDialog(root, newOpnameForm());
      } else if (action === 'edit-stock-opname') {
        const opname = data.opnames.find((item) => item.id === id);
        if (!opname) throw new Error('Stock opname tidak ditemukan.');
        const opnameItems = data.opnameItems.filter((item) => item.opname_id === id);
        openDialog(root, opnameCountForm(opname, opnameItems));
        for (const item of opnameItems) {
          if (item.difference !== null && item.difference !== undefined) {
            const cell = root.querySelector(`.opname-difference[data-item-id="${CSS.escape(item.id)}"]`);
            rollNumberElement(cell, item.difference, { format: 'signed', duration: 360 });
          }
        }
      } else if (action === 'finalize-stock-opname') {
        const opname = data.opnames.find((item) => item.id === id);
        if (!opname) throw new Error('Stock opname tidak ditemukan.');
        const items = data.opnameItems.filter((item) => item.opname_id === id);
        if (items.some((item) => item.physical_stock === null || item.physical_stock === undefined)) {
          throw new Error('Isi jumlah fisik untuk semua produk sebelum menyelesaikan stock opname.');
        }
        if (!window.confirm(`Selesaikan ${opname.opname_number}? Penyesuaian stok akan dicatat ke riwayat dan tidak dapat dibatalkan.`)) return;
        setButtonMorphState(target, 'loading', 'Menyesuaikan…');
        try {
          const result = await finalizeStockOpname(id);
          setButtonMorphState(target, 'success', 'Tersesuaikan');
          await waitMs(700);
          await refresh();
          toast(root, `Stock opname selesai. ${result.adjustedCount} produk disesuaikan.`);
        } catch (err) {
          setButtonMorphState(target, 'idle');
          throw err;
        }
      } else if (action === 'cancel-stock-opname') {
        const opname = data.opnames.find((item) => item.id === id);
        if (!opname) throw new Error('Stock opname tidak ditemukan.');
        if (!window.confirm(`Batalkan ${opname.opname_number}? Stok tidak akan diubah dan draf tetap tersimpan sebagai riwayat.`)) return;
        const tbody = root.querySelector('#opname-table-body');
        const prevPositions = tbody ? captureFlipPositions(tbody) : null;
        await cancelStockOpname(id);
        await refresh();
        window.requestAnimationFrame(() => {
          const nextTbody = root.querySelector('#opname-table-body');
          if (nextTbody && prevPositions) playFlipAnimation(nextTbody, prevPositions);
        });
        toast(root, 'Draf stock opname dibatalkan tanpa mengubah stok.');
      } else if (action === 'product-code') {
        const product = data.products.find((item) => item.id === id);
        if (!product) throw new Error('Produk tidak ditemukan.');
        const dialog = root.querySelector('#app-dialog');
        await withViewTransition(target, 'product-code-transition', async () => {
          openDialog(root, productCodeDialog(product));
          if (dialog) dialog.style.viewTransitionName = 'product-code-transition';
          const code = product.barcode || product.sku;
          JsBarcode(root.querySelector('#product-barcode'), code, {
            format: 'CODE128',
            displayValue: true,
            font: 'Inter',
            fontSize: 13,
            margin: 8,
            height: 54,
          });
          await QRCode.toCanvas(root.querySelector('#product-qr'), code, {
            width: 140,
            margin: 1,
            errorCorrectionLevel: 'M',
          });
        });
        if (dialog) dialog.style.viewTransitionName = '';
      } else if (action === 'scan-product-code') {
        openDialog(root, scannerDialog());
        const dialog = root.querySelector('#app-dialog');
        dialog?.addEventListener('close', stopCamera, { once: true });
        dialog?.addEventListener('cancel', stopCamera, { once: true });
        await startCamera();
      } else if (action === 'print-product-code') {
        document.body.classList.add('printing-product-code');
        window.print();
      } else if (action === 'export-report-csv') {
        exportCsv(root, data);
        toast(root, 'Laporan CSV berhasil dibuat.');
      } else if (action === 'print-report') {
        document.body.classList.add('printing-report');
        window.print();
      }
    } catch (error) {
      console.error(`Aksi ${action} gagal:`, error);
      toast(root, displayError(error), true);
    }
  }

  root.addEventListener('click', (event) => {
    void handleClick(event);
  });

  root.addEventListener('submit', (event) => {
    const form = event.target;
    if (form.id === 'stock-opname-create-form') {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(form).entries());
      createStockOpname(values).then(async () => {
        closeAnimatedDialog(root.querySelector('#app-dialog'));
        await refresh();
        toast(root, 'Draf stock opname dibuat. Isi jumlah fisik untuk melanjutkan.');
      }).catch((error) => {
        console.error('Gagal membuat stock opname:', error);
        toast(root, displayError(error), true);
      });
    } else if (form.id === 'stock-opname-count-form') {
      event.preventDefault();
      const entries = [...form.querySelectorAll('.opname-physical-input')].map((input) => ({
        id: input.dataset.itemId,
        physical_stock: input.value,
        notes: form.querySelector(`input[name="item_notes"][data-item-id="${CSS.escape(input.dataset.itemId)}"]`)?.value ?? '',
      }));
      saveStockOpnameCounts(form.dataset.id, entries).then(async () => {
        closeAnimatedDialog(root.querySelector('#app-dialog'));
        await refresh();
        toast(root, 'Jumlah fisik dan selisih opname tersimpan.');
      }).catch((error) => {
        console.error('Gagal menyimpan hitungan stock opname:', error);
        toast(root, displayError(error), true);
      });
    } else if (form.id === 'manual-code-form') {
      event.preventDefault();
      try {
        const product = findProduct(new FormData(form).get('code'));
        openProductSearch(product.barcode || product.sku);
      } catch (error) {
        toast(root, displayError(error), true);
      }
    }
  });

  root.addEventListener('input', (event) => {
    if (event.target.matches('.opname-physical-input')) updateDifferences(root);
  });

  root.addEventListener('change', (event) => {
    if (event.target.matches('#report-kind, #report-category, #report-from, #report-to, #report-movement-type')) {
      refreshReportResults(root, data);
    }
  });

  window.addEventListener('hashchange', stopCamera);
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('printing-product-code', 'printing-report');
  });

  return {
    setData(nextData) {
      data = nextData;
    },
  };
}
