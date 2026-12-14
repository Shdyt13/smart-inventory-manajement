import { icon } from './icons.js';
import { isLicenseConfigured } from '../services/license-service.js';

export function renderShowcasePage() {
  const buyHref = isLicenseConfigured() ? '#/license' : 'https://gendigital.id';
  const buyTarget = isLicenseConfigured() ? '' : 'target="_blank" rel="noreferrer"';

  return `
    <div class="showcase-stack">
      <section class="surface-card showcase-hero">
        <div class="showcase-hero-head">
          <div>
            <span class="section-kicker">SEBELUM &amp; SESUDAH MEMAKAI SMART INVENTORY</span>
            <h2>Kelola stok toko tanpa pusing, tanpa perlu mengerti teknis.</h2>
            <p>Geser pembanding di bawah untuk melihat perbedaan catatan buku/Excel yang sering selisih dibandingkan tampilan Smart Inventory yang rapi dan otomatis.</p>
          </div>
          <div class="magnetic-cta-group">
            <a class="button button-primary magnetic-cta motion-reduce:transform-none" href="#/dashboard" data-magnetic data-magnetic-strength="6">
              ${icon('grid')} Coba Demo
            </a>
            <a class="button button-secondary magnetic-cta motion-reduce:transform-none" href="${buyHref}" ${buyTarget} data-magnetic data-magnetic-strength="6">
              ${icon('shield')} Beli Lisensi
            </a>
          </div>
        </div>

        <div class="before-after-stage" data-before-after aria-label="Perbandingan pencatatan manual dan Smart Inventory Management">
          <div class="ba-panel ba-panel-after">
            <span class="ba-badge ba-badge-after">SESUDAH · SMART INVENTORY</span>
            <div class="ba-clean-grid">
              <div class="ba-clean-kpi"><small>Estimasi Modal Stok</small><strong>Rp 148.250.000</strong></div>
              <div class="ba-clean-kpi"><small>Total Barang Tersedia</small><strong>2.480 Pcs</strong></div>
              <div class="ba-clean-kpi"><small>Peringatan Stok Menipis</small><strong>3 Barang Perlu Dibeli</strong></div>
            </div>
            <div class="ba-mock-sheet">
              <div class="ba-clean-row"><span><strong>Kopi Arabika 250g</strong> · Kode: KOPI-250</span><span class="status-badge status-good">Aman · 120 Pcs</span></div>
              <div class="ba-clean-row"><span><strong>Gula Aren Cair 1L</strong> · Kode: GULA-01</span><span class="status-badge status-low">Menipis · 8 Botol</span></div>
              <div class="ba-clean-row"><span><strong>Cadangan Data Terakhir</strong> · File Aman</span><span class="status-badge status-good">Tersimpan &amp; Terkunci</span></div>
            </div>
          </div>

          <div class="ba-panel ba-panel-before" aria-hidden="true">
            <span class="ba-badge ba-badge-before">SEBELUM · CATATAN BUKU &amp; EXCEL MANUAL</span>
            <div class="ba-mock-sheet">
              <div class="ba-messy-row"><span>Buku Gudang Hal. 14: Kopi 250g <s>135</s> <s>112</s> ??</span><strong>Stok sering selisih</strong></div>
              <div class="ba-messy-row"><span>Stok_Final_v3_REVISI_FIX.xlsx</span><strong>Rumus sering error</strong></div>
              <div class="ba-messy-row"><span>Barang habis mendadak saat pelanggan pesan</span><strong>Tidak ada peringatan</strong></div>
              <div class="ba-messy-row"><span>Laptop rusak atau file terhapus</span><strong>Data hilang permanen</strong></div>
            </div>
          </div>

          <div class="ba-divider" aria-hidden="true"><div class="ba-divider-knob">⇄</div></div>
          <input class="before-after-range" type="range" min="5" max="95" value="52" aria-label="Geser perbandingan sebelum dan sesudah">
        </div>
      </section>

      <section class="spotlight-section motion-reduce:transition-none" data-spotlight aria-label="Keamanan data usaha Anda">
        <div class="spotlight-inner">
          <div>
            <span class="section-kicker">DATA USAHA ANDA, KENDALI PENUH ANDA</span>
            <h2>Aman di perangkat sendiri, tetap jalan tanpa internet.</h2>
            <p>Anda tidak perlu menyewa server bulanan atau khawatir data dagangan diintip pihak lain. Semua catatan usaha tetap milik Anda sepenuhnya.</p>
          </div>
          <div class="spotlight-grid">
            <article class="spotlight-card motion-reduce:transform-none">
              <span class="spotlight-chip">TANPA INTERNET</span>
              <strong>Tersimpan Langsung di Perangkat</strong>
              <p>Semua daftar barang, stok masuk, stok keluar, dan laporan tersimpan di laptop atau HP Anda. Tetap lancar dipakai walau Wi-Fi mati.</p>
            </article>
            <article class="spotlight-card motion-reduce:transform-none">
              <span class="spotlight-chip">TERKUNCI KATA SANDI</span>
              <strong>Cadangan Data Aman &amp; Mudah Dipindah</strong>
              <p>Simpan seluruh data usaha ke dalam satu file cadangan yang bisa dikunci kata sandi, lalu simpan di flashdisk atau Google Drive pribadi.</p>
            </article>
            <article class="spotlight-card motion-reduce:transform-none">
              <span class="spotlight-chip">PRIVASI PENUH</span>
              <strong>Tidak Dikirim ke Server Luar</strong>
              <p>Data produk, harga modal, dan kontak pemasok Anda tidak pernah dikirim otomatis ke server pengembang. Privasi bisnis tetap terjaga.</p>
            </article>
          </div>
        </div>
      </section>

      <section class="surface-card showcase-hero">
        <div>
          <span class="section-kicker">PANDUAN SINGKAT</span>
          <h2>Cara pakai dalam 3 langkah sederhana</h2>
          <p>Tidak perlu pelatihan panjang — cukup ikuti alur harian ini untuk menjaga stok usaha selalu akurat.</p>
        </div>
        <div class="quick-guide-grid">
          <article class="quick-guide-step">
            <span>1</span>
            <strong>Isi Daftar Barang</strong>
            <p>Klik <em>Isi Satuan Umum</em>, buat kategori, lalu masukkan nama produk, harga modal, dan jumlah stok saat ini.</p>
          </article>
          <article class="quick-guide-step">
            <span>2</span>
            <strong>Catat Stok Masuk &amp; Keluar</strong>
            <p>Setiap kali belanja barang atau ada penjualan, catat di menu <em>Stok Masuk &amp; Keluar</em>. Sisa stok otomatis terhitung.</p>
          </article>
          <article class="quick-guide-step">
            <span>3</span>
            <strong>Simpan Cadangan Rutin</strong>
            <p>Buka menu <em>Cadangkan Data</em> seminggu sekali untuk menyimpan salinan data usaha Anda ke tempat aman.</p>
          </article>
        </div>
      </section>
    </div>
  `;
}
