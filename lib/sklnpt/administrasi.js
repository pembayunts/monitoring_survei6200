// ============================================================
// api/sklnpt/administrasi.js — Menu 7: Arsip Administrasi SKLNPT
// Logika mengikuti Code.gs SKLNPT: getAdministrasiData,
// uploadAndSaveAdministrasi, deleteAdministrasi.
//
// Kolom Arsip_Administrasi: 1 Tahun, 2 JudulArsip, 3 Kategori,
//                           4 Keterangan, 5 FileUrl, 6 CreatedAt
//
// GET  ?tahun=
// POST { action: 'upload', tahun, judul, kategori, keterangan, filename, base64 }
//      { action: 'delete', rowNumber }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToIso } from '../shared/dates.js';
import { uploadFile, trashFile, fileIdFromUrl } from '../shared/drive-client.js';
import { reqTahun, reqEnum, reqText, optText, reqInt } from '../shared/validate.js';

const KEY = 'sklnpt';
const MAX_PDF_BYTES = 4 * 1024 * 1024; // batas body Vercel (lihat catatan di pelatihan.js)

function toRow(r) {
  const v = r.values;
  return {
    rowNumber: r.rowNumber,
    tahun: String(v[0] ?? ''),
    judul: String(v[1] ?? ''),
    kategori: String(v[2] ?? ''),
    keterangan: String(v[3] ?? ''),
    fileUrl: String(v[4] ?? ''),
    createdAt: cellToIso(v[5]),
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const { rows } = await readSheet(KEY, 'administrasi');
      let data = rows.map(toRow);
      if (req.query.tahun) data = data.filter((r) => r.tahun === String(req.query.tahun));
      // Terbaru di atas (sama dengan GAS)
      data.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      return sendOk(res, { data });
    }

    const body = readBody(req);

    if (body.action === 'upload') {
      const tahun = reqTahun(body.tahun);
      const judul = reqText(body.judul, 'Judul arsip', 300);
      const kategori = reqEnum(body.kategori, 'Kategori', getDashboardConfig(KEY).kategoriArsip);
      const keterangan = optText(body.keterangan, 'Keterangan', 1000);
      const filename = reqText(body.filename, 'Nama file', 200);
      if (!filename.toLowerCase().endsWith('.pdf')) throw new AppError(400, 'File arsip harus berformat PDF.');
      const base64 = String(body.base64 || '').split(',').pop();
      if (!base64) throw new AppError(400, 'File arsip kosong / tidak terbaca.');
      const buffer = Buffer.from(base64, 'base64');
      if (buffer.length > MAX_PDF_BYTES) throw new AppError(400, 'Ukuran file maksimal 4 MB.');

      const { url } = await uploadFile(KEY, { name: filename, mimeType: 'application/pdf', buffer });
      await appendRow(KEY, 'administrasi', [tahun, judul, kategori, keterangan, url, new Date().toISOString()]);
      return sendOk(res, { url });
    }

    if (body.action === 'delete') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      const { rows } = await readSheet(KEY, 'administrasi');
      const current = rows.find((r) => r.rowNumber === row);
      if (!current) throw new AppError(404, 'Data arsip tidak ditemukan. Silakan muat ulang halaman.');
      const fileId = fileIdFromUrl(current.values[4]);
      if (fileId) {
        try { await trashFile(fileId); } catch (e) { console.warn('File Drive tidak dapat dipindah ke Trash:', e.message); }
      }
      await deleteRow(KEY, 'administrasi', row);
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
