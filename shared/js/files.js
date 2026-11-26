// ============================================================
// shared/js/files.js
// Unggah arsip (berbagai format) dan tampilan tautan file dengan ikon.
// Validasi isi file tetap dilakukan di server (lib/shared/filetypes.js).
// ============================================================
import { icon } from './icons.js';

// Batas ukuran dari sisi browser. Body request di Vercel dibatasi ±4,5 MB dan base64 menambah ±33%, sehingga batas 3 MB.
export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

// Ekstensi yang diizinkan untuk arsip (harus sama dengan lib/shared/filetypes.js)
export const ARSIP_ACCEPT = '.pdf,.xls,.xlsx,.xlsm,.csv,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.txt,.zip,.rar';
export const ARSIP_EXT = ['pdf', 'xls', 'xlsx', 'xlsm', 'csv', 'doc', 'docx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'txt', 'zip', 'rar'];

const KIND_BY_EXT = {
  pdf: 'pdf', xls: 'excel', xlsx: 'excel', xlsm: 'excel', csv: 'excel',
  doc: 'word', docx: 'word', ppt: 'ppt', pptx: 'ppt',
  png: 'image', jpg: 'image', jpeg: 'image', txt: 'file', zip: 'zip', rar: 'rar',
};

// Jenis ikon dari ekstensi nama file. Tidak dikenali -> 'file' (ikon umum).
export function kindOf(filename) {
  const m = String(filename || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return (m && KIND_BY_EXT[m[1]]) || 'file';
}

// Validasi sisi browser: ekstensi dan ukuran. Lempar Error jika tidak valid.
export function validateArsipFile(file) {
  if (!file) throw new Error('Pilih file terlebih dahulu.');
  const m = file.name.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (!m || !ARSIP_EXT.includes(m[1])) {
    throw new Error(`Format file tidak diizinkan. Gunakan: ${ARSIP_EXT.join(', ')}.`);
  }
  if (file.size === 0) throw new Error('File kosong.');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Ukuran file maksimal 3 MB.');
}

// Validasi khusus laporan PDF (dipakai menu Pelatihan dan Laporan).
export function validatePdf(file) {
  if (!file) throw new Error('Pilih file PDF terlebih dahulu.');
  if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) {
    throw new Error('File harus berformat PDF.');
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Ukuran file maksimal 3 MB.');
}

// Baca file sebagai data URL (base64). Hasil: "data:<mime>;base64,...."
export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

// Warna dan label ikon dokumen per format (ikon berbentuk berkas dengan label format).
const BADGE = {
  pdf: { text: 'PDF', color: '#DC2626', label: 'Dokumen PDF' },
  excel: { text: 'XLS', color: '#15803D', label: 'Lembar kerja Excel' },
  word: { text: 'DOC', color: '#1D4ED8', label: 'Dokumen Word' },
  ppt: { text: 'PPT', color: '#EA580C', label: 'Presentasi PowerPoint' },
  image: { text: 'IMG', color: '#7C3AED', label: 'Gambar' },
  zip: { text: 'ZIP', color: '#B45309', label: 'Arsip ZIP' },
  rar: { text: 'RAR', color: '#9333EA', label: 'Arsip RAR' },
  file: { text: 'TXT', color: '#64748B', label: 'Berkas' },
};

// Ikon berkas: badan kertas dengan lipatan dan pita berwarna berisi label format.
export function fileIconSvg(kind) {
  const b = BADGE[kind] || BADGE.file;
  return `<svg class="file-doc" viewBox="0 0 40 48" aria-hidden="true">
    <path class="file-doc-body" d="M4 3.5h22l10 10V44.5H4z"/>
    <path class="file-doc-fold" d="M26 3.5v10h10z"/>
    <rect class="file-doc-band" x="4" y="28" width="32" height="13" rx="3" style="fill:${b.color}"/>
    <text class="file-doc-text" x="20" y="37.2" text-anchor="middle">${b.text}</text>
  </svg>`;
}

// URL unduh langsung dari tautan Drive (view). Bila bukan format Drive, dipakai tautan asli.
export function downloadUrl(url) {
  const m = String(url || '').match(/\/d\/([^/?#]+)/) || String(url || '').match(/[?&]id=([^&]+)/);
  return m ? `https://drive.google.com/uc?export=download&id=${m[1]}` : url;
}

// Sel File: ikon sesuai format, nama file di sampingnya, serta tautan Lihat dan Unduh.
// Kosong -> tanda strip. Nama terlalu panjang dipotong (ellipsis) tanpa melebarkan tabel.
export function fileLinkHtml(url, filename, escape) {
  if (!url) return '<span class="form-hint">-</span>';
  const esc = escape || ((s) => String(s));
  // Nama kosong (arsip lama): tampilkan jenis file, bukan nama generik.
  const kind = filename ? kindOf(filename) : 'pdf';
  const nama = filename || 'Dokumen PDF';
  return `<span class="file-cell">
    <a class="file-icon-link" href="${esc(url)}" target="_blank" rel="noopener" title="Lihat ${esc(nama)}">${fileIconSvg(kind)}</a>
    <span class="file-info">
      <a class="file-name" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(nama)}">${esc(nama)}</a>
      <span class="file-acts">
        <a href="${esc(url)}" target="_blank" rel="noopener">${icon('file', 13)}Lihat</a>
        <a href="${esc(downloadUrl(url))}" target="_blank" rel="noopener">${icon('download', 13)}Unduh</a>
      </span>
    </span></span>`;
}
