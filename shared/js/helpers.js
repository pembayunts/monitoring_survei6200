// ============================================================
// shared/js/helpers.js
// Fungsi bantu tampilan yang dipakai banyak menu.
// ============================================================

const BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

// Mencegah injeksi HTML saat teks dari database ditampilkan.
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Angka dengan pemisah ribuan format Indonesia (1234 -> "1.234").
export function formatAngka(n) {
  return Number(n || 0).toLocaleString('id-ID');
}

// Persen dengan jumlah desimal tertentu. SKLNPT pakai 0 desimal, SKSPPI 1 desimal.
export function formatPersen(n, digits = 0) {
  return `${Number(n || 0).toFixed(digits)}%`;
}

// "2025-01-10" -> "10 Januari 2025" (sama dengan formatTanggalFenomena_ di GAS).
export function formatTanggalIndo(tglStr) {
  if (!tglStr) return '';
  const d = new Date(`${tglStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(tglStr);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

// Persen dengan 2 angka di belakang koma dan pemisah koma (contoh: 85,25%).
export function formatPersen2(v) {
  return `${Number(v || 0).toFixed(2).replace('.', ',')}%`;
}

// Persentase asli dari realisasi dan target (tanpa pembulatan).
export function persenOf(realisasi, target) {
  return target > 0 ? (Number(realisasi) / Number(target)) * 100 : 0;
}

// Kelas warna badge berdasarkan persen capaian. Sama dengan legend peta:
// >= 100% hijau (Selesai), 1-99% kuning (Dalam Proses), 0% merah (Belum Dikerjakan).
export function badgeClassPersen(pct) {
  if (pct >= 100) return 'badge-success';
  if (pct > 0) return 'badge-warning';
  return 'badge-danger';
}
