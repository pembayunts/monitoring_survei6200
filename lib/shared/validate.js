// ============================================================
// api/shared/validate.js
// Validasi input di SERVER (sesuai master prompt bagian 11).
// Setiap fungsi melempar AppError(400) jika input tidak valid.
// ============================================================
import { AppError } from './http.js';

// Teks wajib. Hasil: teks yang sudah di-trim.
export function reqText(value, label, max = 255) {
  const s = String(value ?? '').trim();
  if (!s) throw new AppError(400, `${label} wajib diisi.`);
  if (s.length > max) throw new AppError(400, `${label} maksimal ${max} karakter.`);
  return s;
}

// Teks opsional.
export function optText(value, label, max = 1000) {
  const s = String(value ?? '').trim();
  if (s.length > max) throw new AppError(400, `${label} maksimal ${max} karakter.`);
  return s;
}

// Angka bulat >= 0 (kosong dianggap 0, sama dengan Number(x)||0 di GAS).
export function reqInt(value, label, { min = 0, max = 1e9 } = {}) {
  const n = value === '' || value == null ? 0 : Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < min || n > max) {
    throw new AppError(400, `${label} harus berupa angka bulat antara ${min} dan ${max}.`);
  }
  return n;
}

// Tahun 4 digit.
export function reqTahun(value, label = 'Tahun') {
  const s = String(value ?? '').trim();
  if (!/^\d{4}$/.test(s)) throw new AppError(400, `${label} tidak valid (harus 4 digit).`);
  return s;
}

// Tanggal "yyyy-MM-dd".
export function reqDate(value, label = 'Tanggal') {
  const s = String(value ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s))) {
    throw new AppError(400, `${label} tidak valid (format yyyy-mm-dd).`);
  }
  return s;
}

// Nilai harus salah satu dari daftar.
export function reqEnum(value, label, allowed) {
  const s = String(value ?? '').trim();
  if (!allowed.includes(s)) throw new AppError(400, `${label} tidak valid.`);
  return s;
}

// Kode kab/kota harus ada di daftar resmi (14 kab/kota atau 15 dengan provinsi).
export function reqKabKode(value, kabList) {
  const s = String(value ?? '').trim();
  if (!kabList.some((k) => k.kode === s)) throw new AppError(400, 'Kabupaten/kota tidak valid.');
  return s;
}

// Tautan opsional (mis. Link Fasih-SM): kosong dibolehkan; jika diisi harus URL http/https yang valid.
export function optUrl(value, label, max = 500) {
  const s = String(value ?? '').trim();
  if (!s) return '';
  if (s.length > max) throw new AppError(400, `${label} maksimal ${max} karakter.`);
  let u;
  try { u = new URL(s); } catch { throw new AppError(400, `${label} tidak valid. Gunakan alamat lengkap yang diawali https://`); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new AppError(400, `${label} harus memakai http atau https.`);
  return s;
}
