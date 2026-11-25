// ============================================================
// api/sklnpt/admin.js — Menu 4: Admin Kab/Kota SKLNPT
// Logika mengikuti Code.gs SKLNPT: getAdminData, addAdmin (maks. 2 admin
// per kab/kota per triwulan), updateAdmin, deleteAdmin.
//
// Kolom Admin: 1 Tahun, 2 Triwulan, 3 Kode, 4 Kabupaten, 5 NamaAdmin,
//              6 Email, 7 CreatedAt, 8 UpdatedAt
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToIso } from '../shared/dates.js';
import { reqTahun, reqEnum, reqText, reqKabKode, reqInt } from '../shared/validate.js';

const KEY = 'sklnpt';
const TRIWULAN = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];
// Triwulan Tambahan hanya untuk tahun 2026 (sama dengan frontend: triwulanList).
const triwulanUntuk = (tahun) => (String(tahun) === '2026' ? [...TRIWULAN, 'Tambahan'] : TRIWULAN);
const kabList = () => getDashboardConfig(KEY).kabupaten.filter((k) => k.kode !== '6200');

function toRow(r) {
  const v = r.values;
  return {
    rowNumber: r.rowNumber,
    tahun: String(v[0] ?? ''),
    triwulan: String(v[1] ?? ''),
    kode: String(v[2] ?? ''),
    kabupaten: String(v[3] ?? ''),
    namaAdmin: String(v[4] ?? ''),
    email: String(v[5] ?? ''),
    createdAt: cellToIso(v[6]),
    updatedAt: cellToIso(v[7]),
  };
}

function validateAdmin(body) {
  const kode = reqKabKode(body.kode, kabList());
  return {
    tahun: reqTahun(body.tahun),
    triwulan: reqEnum(body.triwulan, 'Triwulan', triwulanUntuk(reqTahun(body.tahun))),
    kode,
    kabupaten: kabList().find((k) => k.kode === kode).nama,
    namaAdmin: reqText(body.namaAdmin, 'Nama admin'),
    email: reqText(body.email, 'Email BPS', 150),
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const { rows } = await readSheet(KEY, 'admin');
      let data = rows.map(toRow);
      if (req.query.tahun) data = data.filter((r) => r.tahun === String(req.query.tahun));
      if (req.query.triwulan) data = data.filter((r) => r.triwulan === String(req.query.triwulan));
      return sendOk(res, { data });
    }

    const body = readBody(req);
    const now = new Date().toISOString();

    if (body.action === 'add') {
      const v = validateAdmin(body);
      const { rows } = await readSheet(KEY, 'admin');
      const existing = rows.filter((r) => String(r.values[0]) === v.tahun
        && String(r.values[1]) === v.triwulan && String(r.values[2]) === v.kode);
      if (existing.length >= 2) {
        throw new AppError(400, 'Maksimal 2 admin per kabupaten/kota sudah tercapai!');
      }
      await appendRow(KEY, 'admin', [v.tahun, v.triwulan, v.kode, v.kabupaten, v.namaAdmin, v.email, now, now]);
      return sendOk(res, {});
    }

    if (body.action === 'update') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      const v = validateAdmin(body);
      await updateCells(KEY, 'admin', row, [
        { col: 1, value: v.tahun },
        { col: 2, value: v.triwulan },
        { col: 3, value: v.kode },
        { col: 4, value: v.kabupaten },
        { col: 5, value: v.namaAdmin },
        { col: 6, value: v.email },
        { col: 8, value: now },
      ]);
      return sendOk(res, {});
    }

    if (body.action === 'delete') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      await deleteRow(KEY, 'admin', row);
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
