// ============================================================
// lib/shared/filetypes.js
// Daftar format arsip yang diizinkan dan pemeriksaan isi file (tanda awal file).
// Ekstensi saja tidak cukup: isi file harus cocok dengan ekstensinya,
// dan file yang berisi program (MZ/ELF, atau teks dengan byte biner) ditolak.
// ============================================================
import { AppError } from './http.js';

const OLE = [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1]; // doc, xls, ppt lama
const ZIP = [0x50, 0x4B, 0x03, 0x04];                          // docx, xlsx, xlsm, pptx
const PDF = [0x25, 0x50, 0x44, 0x46];                          // %PDF
const PNG = [0x89, 0x50, 0x4E, 0x47];
const JPG = [0xFF, 0xD8, 0xFF];
const ZIP_EMPTY = [0x50, 0x4B, 0x05, 0x06];                    // arsip ZIP kosong
const RAR = [0x52, 0x61, 0x72, 0x21, 0x1A, 0x07];              // Rar! (RAR 4 dan RAR 5)

// kind dipakai untuk ikon di tampilan. text: true = berkas teks biasa (tanpa tanda awal biner).
export const ARSIP_TYPES = {
  pdf:  { mime: 'application/pdf', kind: 'pdf', sig: [PDF] },
  xls:  { mime: 'application/vnd.ms-excel', kind: 'excel', sig: [OLE] },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', kind: 'excel', sig: [ZIP] },
  xlsm: { mime: 'application/vnd.ms-excel.sheet.macroEnabled.12', kind: 'excel', sig: [ZIP] },
  csv:  { mime: 'text/csv', kind: 'excel', text: true },
  doc:  { mime: 'application/msword', kind: 'word', sig: [OLE] },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'word', sig: [ZIP] },
  ppt:  { mime: 'application/vnd.ms-powerpoint', kind: 'ppt', sig: [OLE] },
  pptx: { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', kind: 'ppt', sig: [ZIP] },
  png:  { mime: 'image/png', kind: 'image', sig: [PNG] },
  jpg:  { mime: 'image/jpeg', kind: 'image', sig: [JPG] },
  jpeg: { mime: 'image/jpeg', kind: 'image', sig: [JPG] },
  txt:  { mime: 'text/plain', kind: 'file', text: true },
  // arsip terkompres: hanya disimpan dan diunduh, isinya tidak pernah diekstrak
  zip:  { mime: 'application/zip', kind: 'zip', sig: [ZIP, ZIP_EMPTY] },
  rar:  { mime: 'application/vnd.rar', kind: 'rar', sig: [RAR] },
};

export const MAX_ARSIP_BYTES = 3 * 1024 * 1024;

// Nama file yang aman: hanya nama dasar, tanpa karakter kontrol atau pemisah path.
export function safeFilename(name) {
  const base = String(name || '').split(/[\\/]/).pop().replace(/[\u0000-\u001f<>:"|?*]/g, '_').trim();
  if (!base || base.length > 200) throw new AppError(400, 'Nama file tidak valid (maksimal 200 karakter).');
  return base;
}

export function extOf(filename) {
  const m = String(filename || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

// Memeriksa nama, ukuran, dan isi file. Mengembalikan { name, ext, mime, kind }.
export function validateArsipFile(filename, buffer) {
  const name = safeFilename(filename);
  const ext = extOf(name);
  const type = ARSIP_TYPES[ext];
  if (!type) {
    throw new AppError(400, `Format file .${ext || '?'} tidak diizinkan. Gunakan: ${Object.keys(ARSIP_TYPES).join(', ')}.`);
  }
  if (!buffer || buffer.length === 0) throw new AppError(400, 'File arsip kosong / tidak terbaca.');
  if (buffer.length > MAX_ARSIP_BYTES) throw new AppError(400, 'Ukuran file maksimal 3 MB.');

  const head = buffer.subarray(0, 8);
  // Program Windows (MZ) dan Linux (ELF) tidak pernah diterima, apa pun ekstensinya
  if ((head[0] === 0x4D && head[1] === 0x5A) || (head[0] === 0x7F && head[1] === 0x45 && head[2] === 0x4C && head[3] === 0x46)) {
    throw new AppError(400, 'File berisi program dan tidak diizinkan.');
  }
  if (type.text) {
    const sample = buffer.subarray(0, Math.min(buffer.length, 8192));
    if (sample.includes(0)) throw new AppError(400, `File .${ext} harus berupa teks, bukan file biner.`);
  } else if (!type.sig.some((s) => s.every((b, i) => head[i] === b))) {
    throw new AppError(400, `Isi file tidak sesuai dengan format .${ext}.`);
  }
  return { name, ext, mime: type.mime, kind: type.kind };
}
