// ============================================================
// shared/js/files.js
// Unggah arsip (berbagai format) dan tampilan tautan file dengan ikon.
// Validasi isi file tetap dilakukan di server (lib/shared/filetypes.js).
// ============================================================

// Batas ukuran dari sisi browser. Body request di Vercel dibatasi ±4,5 MB dan base64 menambah ±33%.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

// Ekstensi yang diizinkan untuk arsip (harus sama dengan lib/shared/filetypes.js)
export const ARSIP_ACCEPT = '.pdf,.xls,.xlsx,.xlsm,.csv,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.txt';
export const ARSIP_EXT = ['pdf', 'xls', 'xlsx', 'xlsm', 'csv', 'doc', 'docx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg', 'txt'];

const KIND_BY_EXT = {
  pdf: 'pdf', xls: 'excel', xlsx: 'excel', xlsm: 'excel', csv: 'excel',
  doc: 'word', docx: 'word', ppt: 'ppt', pptx: 'ppt',
  png: 'image', jpg: 'image', jpeg: 'image', txt: 'file',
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
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Ukuran file maksimal 4 MB.');
}

// Validasi khusus laporan PDF (dipakai menu Pelatihan dan Laporan).
export function validatePdf(file) {
  if (!file) throw new Error('Pilih file PDF terlebih dahulu.');
  if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) {
    throw new Error('File harus berformat PDF.');
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Ukuran file maksimal 4 MB.');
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

// Lencana ikon berwarna sesuai jenis file.
const BADGE = {
  pdf: { text: 'PDF', color: '#DC2626' },
  excel: { text: 'XLS', color: '#15803D' },
  word: { text: 'DOC', color: '#1D4ED8' },
  ppt: { text: 'PPT', color: '#EA580C' },
  image: { text: 'IMG', color: '#7C3AED' },
  file: { text: 'FILE', color: '#64748B' },
};

// Tautan "Lihat File" dengan ikon sesuai ekstensi. Kosong -> tanda strip.
export function fileLinkHtml(url, filename, escape) {
  if (!url) return '<span class="form-hint">-</span>';
  const b = BADGE[kindOf(filename)];
  const esc = escape || ((s) => String(s));
  return `<a class="file-link" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(filename || 'Lihat File')}">
    <span class="file-badge" style="background:${b.color}">${b.text}</span><span>Lihat File</span></a>`;
}
