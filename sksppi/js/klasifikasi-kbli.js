// ============================================================
// sksppi/js/klasifikasi-kbli.js
// Daftar klasifikasi usaha (KBLI) untuk dropdown dan tampilan kolom "Kode KBLI".
// Hanya tampilan (frontend). Kolom database tidak diubah.
// Tahun sampel < 2026 memakai klasifikasi lama; >= 2026 memakai klasifikasi baru.
// ============================================================

// Kode bergabung (mis. "M,N") disimpan apa adanya; backend sudah mengenalinya.
export const KBLI_LAMA = [
  { v: 'A', n: 'Pertanian' }, { v: 'B', n: 'Pertambangan' }, { v: 'C', n: 'Ind. Pengolahan' },
  { v: 'D', n: 'Listrik & Gas' }, { v: 'E', n: 'Air & Limbah' }, { v: 'F', n: 'Konstruksi' },
  { v: 'G', n: 'Perdagangan' }, { v: 'H', n: 'Transportasi' }, { v: 'I', n: 'Akomodasi' },
  { v: 'J', n: 'Informasi' }, { v: 'K', n: 'Jasa Keuangan' }, { v: 'L', n: 'Real Estate' },
  { v: 'M,N', n: 'Jasa Perusahaan' }, { v: 'O', n: 'Adm. Pemerintahan' }, { v: 'P', n: 'Pendidikan' },
  { v: 'Q', n: 'Kes. & Sosial' }, { v: 'R,S,T,U', n: 'Jasa Lainnya' },
];

export const KBLI_BARU = [
  { v: 'A', n: 'Pertanian' }, { v: 'B', n: 'Pertambangan' }, { v: 'C', n: 'Industri' },
  { v: 'D', n: 'Listrik & Gas' }, { v: 'E', n: 'Air & Limbah' }, { v: 'F', n: 'Konstruksi' },
  { v: 'G', n: 'Perdagangan' }, { v: 'H', n: 'Transportasi' }, { v: 'I', n: 'Akomodasi' },
  { v: 'J', n: 'Media & Konten' }, { v: 'K', n: 'Telekomunikasi & IT' }, { v: 'L', n: 'Jasa Keuangan' },
  { v: 'M', n: 'Real Estate' }, { v: 'N', n: 'Profesional & Ilmiah' }, { v: 'O', n: 'Adm. & Penunjang Usaha' },
  { v: 'P', n: 'Adm. Pemerintahan' }, { v: 'Q', n: 'Pendidikan' }, { v: 'R', n: 'Kesehatan & Sosial' },
  { v: 'S', n: 'Kesenian & Olahraga' }, { v: 'T,U,V', n: 'Jasa Lainnya' },
];

export function daftarKbli(tahun, tahunBaruMulai) {
  return Number(tahun) >= Number(tahunBaruMulai) ? KBLI_BARU : KBLI_LAMA;
}

// Opsi dropdown: "A - Pertanian", "T,U,V - Jasa Lainnya", dst.
export function kbliOptions(tahun, tahunBaruMulai) {
  return daftarKbli(tahun, tahunBaruMulai).map((k) => ({ value: k.v, label: `${k.v} - ${k.n}` }));
}

// Nilai dropdown yang cocok untuk kode tersimpan (mis. "N" pada tahun lama -> "M,N").
export function kbliValueFor(kode, tahun, tahunBaruMulai) {
  const k = String(kode || '').trim().toUpperCase();
  if (!k) return '';
  const hit = daftarKbli(tahun, tahunBaruMulai).find((x) => x.v === k || x.v.split(',').includes(k));
  return hit ? hit.v : k;
}

// Teks tampilan "M - Real Estate" untuk kolom Kode KBLI.
// Jika kode tidak dikenal, nama kategori dari data tersimpan (kategori_lapangan_usaha) dipakai.
export function kbliLabel(kode, tahun, tahunBaruMulai, namaTersimpan = '') {
  const v = kbliValueFor(kode, tahun, tahunBaruMulai);
  if (!v) return '—';
  const hit = daftarKbli(tahun, tahunBaruMulai).find((x) => x.v === v);
  if (hit) return `${hit.v} - ${hit.n}`;
  return namaTersimpan ? `${v} - ${namaTersimpan}` : v;
}

// Pemisahan saat menyimpan: "M - Real Estate" -> { kode: "M", nama: "Real Estate" }.
// Nilai yang dipilih dari dropdown adalah kode kelompok (mis. "R,S,T,U"); nama diambil dari daftar tahun itu.
// Jika pilihan adalah kode lama yang tidak ada di daftar, nama tersimpan dipertahankan.
export function pisahKbli(nilaiDropdown, tahun, tahunBaruMulai, namaTersimpan = '') {
  const kode = String(nilaiDropdown || '').trim();
  if (!kode) return { kode: '', nama: '' };
  const hit = daftarKbli(tahun, tahunBaruMulai).find((x) => x.v === kode);
  return { kode, nama: hit ? hit.n : namaTersimpan };
}
