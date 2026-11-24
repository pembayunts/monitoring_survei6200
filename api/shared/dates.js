// ============================================================
// api/shared/dates.js
// Konversi nilai tanggal dari Google Sheets.
// Sheets mengembalikan tanggal sebagai angka "serial" (hari sejak 30 Des 1899).
// Di GAS, nilai yang sama terbaca sebagai objek Date; di sini dikonversi
// agar hasilnya sama.
// ============================================================
import { formatTanggalWIB } from './time.js';

const EPOCH_MS = Date.UTC(1899, 11, 30);

// Nilai sel -> objek Date (atau null jika kosong / tidak valid).
export function cellToDate(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return new Date(EPOCH_MS + v * 86400000);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Nilai sel -> "yyyy-MM-dd" (untuk tanggal pelatihan, fenomena, dsb).
export function cellToDateKey(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') return new Date(EPOCH_MS + Math.floor(v) * 86400000).toISOString().slice(0, 10);
  const s = String(v).trim();
  if (s.includes('|')) return s; // periode "tgl|tgl" (fenomena) dibiarkan utuh
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return s; // teks lain dikembalikan apa adanya (sama seperti data lama di GAS)
}

// Nilai sel timestamp -> teks "2026-11-24 08.30 WIB" (format tampilan "Terakhir Update").
export function cellToDisplayWIB(v) {
  const d = cellToDate(v);
  return d ? formatTanggalWIB(d) : '';
}

// Nilai sel timestamp -> ISO string (untuk perbandingan/sorting).
export function cellToIso(v) {
  const d = cellToDate(v);
  return d ? d.toISOString() : '';
}
