// ============================================================
// lib/shared/laporan-nama.js
// Standar nama file Laporan Pelatihan Petugas (SKLNPT dan SKSPPI):
//   [Kode_Kabkot]_Laporan Pelatihan Petugas [SKLNPT|SKSPPI] [Tahun].[ekstensi]
// Contoh: 6201_Laporan Pelatihan Petugas SKSPPI 2026.pdf
// Nama asli dari pengguna tidak dipakai sebagai nama akhir.
// ============================================================
export function namaLaporanPelatihan({ kode, modul, tahun, ext = 'pdf' }) {
  const k = String(kode ?? '').trim();
  const t = String(tahun ?? '').trim();
  if (!/^\d{4}$/.test(k)) throw new Error('Kode kabupaten/kota tidak valid.');
  if (!['SKLNPT', 'SKSPPI'].includes(modul)) throw new Error('Modul laporan tidak dikenal.');
  if (!/^\d{4}$/.test(t)) throw new Error('Tahun laporan tidak valid.');
  return `${k}_Laporan Pelatihan Petugas ${modul} ${t}.${String(ext).toLowerCase()}`;
}

// Tahun dari tanggal (YYYY-MM-DD atau angka serial sudah dikonversi sebelumnya).
export function tahunDari(tanggal, cadangan) {
  const m = String(tanggal ?? '').match(/^(\d{4})/);
  return m ? m[1] : String(cadangan);
}
