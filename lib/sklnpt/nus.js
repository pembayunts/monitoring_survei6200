// ============================================================
// lib/sklnpt/nus.js
// Aturan penomoran NUS sampel SKLNPT. Fungsi murni (tanpa akses sheet)
// agar bisa diuji dan dipakai sama oleh tambah, hapus, dan migrasi.
//
// - Triwulan reguler (I–IV): aturan lama tidak berubah.
//     NUS baru = jumlah baris pada tahun + triwulan yang sama + 1.
//     Setelah hapus: diurutkan ulang 1, 2, 3, ... (sama dengan GAS).
// - SKLNPT Tambahan: mulai dari 145.
//     NUS baru = NUS terbesar pada grup + 1 (minimal 145).
//     Setelah hapus: TIDAK diurutkan ulang, agar NUS lain tidak berubah.
// ============================================================

export const TAMBAHAN = 'Tambahan';
export const NUS_TAMBAHAN_AWAL = 145;

export function isTambahan(triwulan) {
  return String(triwulan) === TAMBAHAN;
}

// nusList: daftar NUS (angka) yang sudah ada pada grup tahun + triwulan yang sama.
// jumlahBaris: jumlah baris pada grup (dipakai untuk triwulan reguler).
export function nextNus({ triwulan, nusList, jumlahBaris }) {
  if (isTambahan(triwulan)) {
    const terbesar = nusList.reduce((m, n) => (Number.isFinite(n) && n > m ? n : m), NUS_TAMBAHAN_AWAL - 1);
    return terbesar + 1;
  }
  return jumlahBaris + 1;
}

// Hasil pengurutan ulang setelah hapus: daftar { rowNumber, nusBaru } yang perlu ditulis.
// Hanya baris yang NUS-nya berbeda dari nilai baru yang dikembalikan.
// rows: [{ rowNumber, nus }] untuk satu grup, sudah urut menurut baris sheet.
export function renumberPlan({ triwulan, rows }) {
  if (isTambahan(triwulan)) return [];
  const out = [];
  rows.forEach((r, i) => {
    if (String(r.nus) !== String(i + 1)) out.push({ rowNumber: r.rowNumber, nusBaru: i + 1 });
  });
  return out;
}

// Migrasi satu kali: NUS Tambahan lama (1..n) dinomori ulang mulai 145, berurut menurut NUS lama.
// Mengembalikan daftar { rowNumber, nusLama, nusBaru }.
export function migrasiTambahanPlan(rows) {
  return [...rows]
    .sort((a, b) => Number(a.nus) - Number(b.nus) || a.rowNumber - b.rowNumber)
    .map((r, i) => ({ rowNumber: r.rowNumber, nusLama: r.nus, nusBaru: NUS_TAMBAHAN_AWAL + i }));
}
