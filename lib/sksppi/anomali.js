// ============================================================
// api/sksppi/anomali.js — Menu 5: Anomali SKSPPI
// Logika mengikuti Anomali.gs SKSPPI: getAnomaliData (dengan KPI),
// saveAnomaliRow, deleteAnomaliRow, updateAnomaliStatus.
// Catatan: kolom link_fasih dipakai kode, tetapi hanya tersimpan jika
// kolomnya ada di sheet "Anomali" (audit T5).
//
// GET  ?tahun=&kode=            -> rows + kpi
// POST { action: 'add' | 'update' | 'delete' | 'status', id, ... }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { reqTahun, reqText, optText, optUrl, reqKabKode, reqEnum } from '../shared/validate.js';
import { cellsFor, rowFromHeaders, generateId, nowIso, findById, sortByKabOrder } from '../shared/rows.js';

const KEY = 'sksppi';
const cfg = () => getDashboardConfig(KEY);
const kabList = () => cfg().kabupaten;

function toRow(r) {
  const d = r.data;
  return {
    rowNumber: r.rowNumber,
    id: String(d.id ?? ''),
    tahun: String(d.tahun ?? ''),
    kode_kab: String(d.kode_kab ?? ''),
    nama_kab: String(d.nama_kab ?? ''),
    nama_perusahaan: String(d.nama_perusahaan ?? ''),
    link_fasih: String(d.link_fasih ?? ''),
    kategori: String(d.kategori ?? ''),
    materi: String(d.materi ?? ''),
    hasil_pengecekan: String(d.hasil_pengecekan ?? ''),
    status_tl: String(d.status_tl || 'Belum'),
    rincian_tl: String(d.rincian_tl ?? ''),
  };
}

function validateAnomali(body) {
  const kode = reqKabKode(body.kode_kab, kabList());
  return {
    tahun: reqTahun(body.tahun),
    kode_kab: kode,
    nama_kab: kabList().find((k) => k.kode === kode).nama,
    nama_perusahaan: reqText(body.nama_perusahaan, 'Nama perusahaan sampel', 300),
    link_fasih: optUrl(body.link_fasih, 'Link Fasih-SM'),
    kategori: optText(body.kategori, 'Kategori KBLI', 200),
    materi: reqEnum(body.materi, 'Materi (blok)', cfg().materiAnomali),
    hasil_pengecekan: optText(body.hasil_pengecekan, 'Hasil pengecekan', 5000),
    status_tl: reqEnum(body.status_tl || 'Belum', 'Status tindak lanjut', cfg().statusAnomali),
    rincian_tl: optText(body.rincian_tl, 'Rincian tindak lanjut', 5000),
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const { rows } = await readSheet(KEY, 'anomali');
      let list = rows;
      if (req.query.tahun) list = list.filter((r) => String(r.data.tahun) === String(req.query.tahun));
      if (req.query.kode) list = list.filter((r) => String(r.data.kode_kab) === String(req.query.kode));
      sortByKabOrder(list, kabList().map((k) => k.kode));
      const data = list.map((r, i) => ({ no: i + 1, ...toRow(r) }));
      const perusahaan = new Set(list.map((r) => r.data.nama_perusahaan)).size;
      const selesai = data.filter((r) => r.status_tl === 'Selesai').length;
      const total = data.length;
      return sendOk(res, {
        data,
        kpi: {
          uniquePerusahaan: perusahaan,
          totalAnomali: total,
          selesai,
          pctSelesai: total > 0 ? Math.round((selesai / total) * 100) : 0,
        },
      });
    }

    const body = readBody(req);
    const { headers, rows } = await readSheet(KEY, 'anomali');
    if (body.action === 'add') {
      const v = validateAnomali(body);
      await appendRow(KEY, 'anomali', rowFromHeaders(headers, { id: generateId('ANO'), ...v, updated_at: nowIso() }));
      return sendOk(res, {});
    }
    if (body.action === 'update') {
      const row = findById(rows, body.id);
      const v = validateAnomali(body);
      await updateCells(KEY, 'anomali', row.rowNumber, cellsFor(headers, { ...v, updated_at: nowIso() }));
      return sendOk(res, {});
    }
    if (body.action === 'status') {
      const row = findById(rows, body.id);
      const status = reqEnum(body.status_tl || 'Belum', 'Status tindak lanjut', cfg().statusAnomali);
      const rincian = optText(body.rincian_tl, 'Rincian tindak lanjut', 5000);
      await updateCells(KEY, 'anomali', row.rowNumber, cellsFor(headers, {
        status_tl: status, rincian_tl: rincian, updated_at: nowIso(),
      }));
      return sendOk(res, {});
    }
    if (body.action === 'delete') {
      const row = findById(rows, body.id);
      await deleteRow(KEY, 'anomali', row.rowNumber);
      return sendOk(res, {});
    }
    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
