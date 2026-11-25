// ============================================================
// api/sksppi/administrasi.js — Menu 6: Administrasi SKSPPI
// Logika mengikuti Administrasi (Code.gs SKSPPI): getAdministrasiData,
// uploadAndSaveAdministrasi, deleteAdministrasi.
// Kolom Arsip_Administrasi: id, tahun, judul, kategori, keterangan, file_url, updated_at
//
// GET  ?tahun=                 -> daftar arsip (terbaru di atas)
// POST { action: 'upload', tahun, judul, kategori, keterangan, filename, base64 }
//      { action: 'delete', id }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToIso } from '../shared/dates.js';
import { uploadFile, trashFile, fileIdFromUrl } from '../shared/drive-client.js';
import { reqTahun, reqText, optText, reqEnum } from '../shared/validate.js';
import { rowFromHeaders, generateId, nowIso, findById } from '../shared/rows.js';
import { validateArsipFile } from '../shared/filetypes.js';

const KEY = 'sksppi';

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const { rows } = await readSheet(KEY, 'administrasi');
      let list = rows;
      if (req.query.tahun) list = list.filter((r) => String(r.data.tahun) === String(req.query.tahun));
      const data = list.map((r) => ({
        rowNumber: r.rowNumber,
        id: String(r.data.id ?? ''),
        tahun: String(r.data.tahun ?? ''),
        judul: String(r.data.judul ?? ''),
        kategori: String(r.data.kategori ?? ''),
        keterangan: String(r.data.keterangan ?? ''),
        file_url: String(r.data.file_url ?? ''),
        file_name: String(r.data.file_name ?? ''),
        updated_at: cellToIso(r.data.updated_at),
      })).sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0));
      return sendOk(res, { data });
    }

    const body = readBody(req);
    const { headers, rows } = await readSheet(KEY, 'administrasi');

    if (body.action === 'upload') {
      const tahun = reqTahun(body.tahun);
      const judul = reqText(body.judul, 'Judul arsip', 300);
      const kategori = reqEnum(body.kategori, 'Kategori', getDashboardConfig(KEY).kategoriArsip);
      const keterangan = optText(body.keterangan, 'Keterangan', 1000);
      const base64 = String(body.base64 || '').split(',').pop();
      if (!base64) throw new AppError(400, 'File arsip kosong / tidak terbaca.');
      const buffer = Buffer.from(base64, 'base64');
      const file = validateArsipFile(body.filename, buffer);

      const { url } = await uploadFile(KEY, { name: file.name, mimeType: file.mime, buffer, tujuan: 'arsip' });
      await appendRow(KEY, 'administrasi', rowFromHeaders(headers, {
        id: generateId('ADM'), tahun, judul, kategori, keterangan, file_url: url, file_name: file.name, updated_at: nowIso(),
      }));
      return sendOk(res, { url });
    }

    if (body.action === 'delete') {
      const row = findById(rows, body.id);
      const fileId = fileIdFromUrl(row.data.file_url);
      if (fileId) {
        try { await trashFile(fileId); } catch (e) { console.warn('File Drive tidak dapat dipindah ke Trash:', e.message); }
      }
      await deleteRow(KEY, 'administrasi', row.rowNumber);
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
