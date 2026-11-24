// ============================================================
// api/shared/rows.js
// Pembantu baris berbasis NAMA KOLOM (dipakai SKSPPI, yang di GAS
// mengakses kolom lewat header). Kolom yang tidak ada di sheet diabaikan,
// sama dengan set() di GAS yang hanya mengisi kolom yang ditemukan.
// ============================================================
import { AppError } from './http.js';

export const nowIso = () => new Date().toISOString();

// ID unik sederhana, sama dengan generateId() di GAS: "PREFIX_<timestamp>".
export function generateId(prefix) {
  return `${prefix || 'ID'}_${Date.now()}`;
}

// Nomor kolom (1-based) dari nama header; 0 jika tidak ada.
export function colOf(headers, name) {
  return headers.indexOf(name) + 1;
}

// Pasangan {col, value} untuk setiap field yang ada di header.
export function cellsFor(headers, obj) {
  const pairs = [];
  Object.entries(obj).forEach(([name, value]) => {
    const col = colOf(headers, name);
    if (col > 0) pairs.push({ col, value });
  });
  return pairs;
}

// Array baris lengkap (lebar = jumlah header) untuk appendRow.
export function rowFromHeaders(headers, obj) {
  const arr = new Array(headers.length).fill('');
  Object.entries(obj).forEach(([name, value]) => {
    const i = headers.indexOf(name);
    if (i >= 0) arr[i] = value;
  });
  return arr;
}

// Cari baris berdasarkan kolom id. Lempar error jika kolom id belum ada.
export function requireIdColumn(headers, sheetLabel) {
  if (colOf(headers, 'id') === 0) {
    throw new AppError(500, `Kolom "id" belum ada di sheet ${sheetLabel}. Tambahkan kolom id di kolom A (satu kali, secara manual).`);
  }
}

export function findById(rows, id) {
  const sid = String(id || '');
  if (!sid) throw new AppError(400, 'ID data tidak dikirim.');
  const row = rows.find((r) => String(r.data.id ?? '') === sid);
  if (!row) throw new AppError(404, 'Data tidak ditemukan. Silakan muat ulang halaman.');
  return row;
}

// Urutkan baris menurut urutan kab/kota resmi (sama dengan sort di GAS).
export function sortByKabOrder(rows, kabCodes, field = 'kode_kab') {
  const order = kabCodes.map(String);
  return rows.sort((a, b) => {
    const ia = order.indexOf(String(a.data[field]));
    const ib = order.indexOf(String(b.data[field]));
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}
