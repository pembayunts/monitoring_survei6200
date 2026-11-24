// ============================================================
// api/sklnpt/fenomena.js — Menu 6: Upload Fenomena SKLNPT
// Logika mengikuti Code.gs SKLNPT: getFenomenaData, addFenomena,
// updateFenomena, deleteFenomena.
//
// Kolom Fenomena: 1 Tahun, 2 Triwulan, 3 Kode, 4 Kabupaten, 5 TanggalFenomena
//   (format "yyyy-MM-dd" atau "yyyy-MM-dd|yyyy-MM-dd" untuk periode),
//   6 JenisLembaga, 7 JudulFenomena, 8 DeskripsiFenomena, 9 LinkBukti, 10 CreatedAt
//
// GET  ?tahun=&triwulan=&kode=&jenis=
// POST { action: 'add' | 'update' | 'delete', ... }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateRow, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToDateKey, cellToIso } from '../shared/dates.js';
import { formatTanggalIndo } from '../shared/time.js';
import { reqTahun, reqEnum, reqText, optText, reqKabKode, reqDate, reqInt } from '../shared/validate.js';

const KEY = 'sklnpt';
const TRIWULAN = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];
const cfg = () => getDashboardConfig(KEY);
const kabMonitoring = () => cfg().kabupaten.filter((k) => k.kode !== '6200');

function toRow(r) {
  const v = r.values;
  const raw = String(cellToDateKey(v[4]) || '');
  const [mulai = '', selesai = ''] = raw.split('|');
  const display = selesai
    ? `${formatTanggalIndo(mulai)} - ${formatTanggalIndo(selesai)}`
    : formatTanggalIndo(mulai);
  return {
    rowNumber: r.rowNumber,
    tahun: String(v[0] ?? ''),
    triwulan: String(v[1] ?? ''),
    kode: String(v[2] ?? ''),
    kabupaten: String(v[3] ?? ''),
    tanggalFenomena: raw,
    tanggalMulai: mulai,
    tanggalSelesai: selesai,
    tanggalDisplay: display,
    jenisLembaga: String(v[5] ?? ''),
    judulFenomena: String(v[6] ?? ''),
    deskripsiFenomena: String(v[7] ?? ''),
    linkBukti: String(v[8] ?? ''),
    createdAt: cellToIso(v[9]),
  };
}

function tanggalValue(body) {
  const mulai = reqDate(body.tanggalMulai, 'Tanggal mulai fenomena');
  const selesai = body.tanggalSelesai ? reqDate(body.tanggalSelesai, 'Tanggal selesai') : '';
  if (selesai && selesai < mulai) throw new AppError(400, 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
  return selesai ? `${mulai}|${selesai}` : mulai;
}

function validateFenomena(body) {
  const kode = reqKabKode(body.kode, kabMonitoring());
  return {
    tahun: reqTahun(body.tahun),
    triwulan: reqEnum(body.triwulan, 'Triwulan', TRIWULAN),
    kode,
    kabupaten: kabMonitoring().find((k) => k.kode === kode).nama,
    tanggal: tanggalValue(body),
    jenisLembaga: reqEnum(body.jenisLembaga, 'Jenis LNPRT', cfg().jenisLembaga),
    judul: reqText(body.judulFenomena, 'Judul fenomena'),
    deskripsi: optText(body.deskripsiFenomena, 'Deskripsi fenomena', 5000),
    link: optText(body.linkBukti, 'Link bukti', 500),
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const { rows } = await readSheet(KEY, 'fenomena');
      let data = rows.map(toRow);
      const q = req.query;
      if (q.tahun) data = data.filter((r) => r.tahun === String(q.tahun));
      if (q.triwulan) data = data.filter((r) => r.triwulan === String(q.triwulan));
      if (q.kode) data = data.filter((r) => r.kode === String(q.kode));
      if (q.jenis) data = data.filter((r) => r.jenisLembaga === String(q.jenis));
      return sendOk(res, { data });
    }

    const body = readBody(req);
    if (body.action === 'add') {
      const v = validateFenomena(body);
      await appendRow(KEY, 'fenomena', [v.tahun, v.triwulan, v.kode, v.kabupaten, v.tanggal,
        v.jenisLembaga, v.judul, v.deskripsi, v.link, new Date().toISOString()]);
      return sendOk(res, {});
    }

    if (body.action === 'update') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      const v = validateFenomena(body);
      // Kolom CreatedAt (10) tidak diubah, sama dengan GAS (menulis kolom 1-9)
      await updateRow(KEY, 'fenomena', row, [v.tahun, v.triwulan, v.kode, v.kabupaten, v.tanggal,
        v.jenisLembaga, v.judul, v.deskripsi, v.link]);
      return sendOk(res, {});
    }

    if (body.action === 'delete') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      await deleteRow(KEY, 'fenomena', row);
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
