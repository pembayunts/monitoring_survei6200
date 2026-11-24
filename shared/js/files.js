// ============================================================
// shared/js/files.js
// Membaca file PDF dari input <input type="file"> untuk dikirim ke API.
// ============================================================

// Batas ukuran dari sisi browser. Dibuat lebih kecil dari 5 MB GAS karena
// body request di Vercel dibatasi ±4,5 MB dan base64 menambah ±33% ukuran.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

// Validasi PDF dan ukuran. Lempar Error jika tidak valid.
export function validatePdf(file) {
  if (!file) throw new Error('Pilih file PDF terlebih dahulu.');
  if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) {
    throw new Error('File harus berformat PDF.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file maksimal 4 MB.');
  }
}

// Baca file sebagai data URL (base64). Hasil: "data:application/pdf;base64,...."
export function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}
