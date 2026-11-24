// ============================================================
// api/sksppi/admin.js — Menu 4: Admin SKSPPI
// Logika mengikuti Admin.gs SKSPPI: getAdminData, saveAdminRow, deleteAdminRow.
// Catatan: aturan "1 pegawai = 1 role" hanya tertulis di halaman asli dan
// tidak dicek di kode GAS; di sini juga tidak dicek (audit T10).
//
// GET  ?tahun=
// POST { action: 'add' | 'update' | 'delete', id, tahun, kode_kab, nama_admin, email }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { reqTahun, reqText, reqKabKode } from '../shared/validate.js';
import { cellsFor, rowFromHeaders, generateId, nowIso, findById, sortByKabOrder } from '../shared/rows.js';

const KEY = 'sksppi';
const kabList = () => getDashboardConfig(KEY).kabupaten;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateAdmin(body) {
  const kode = reqKabKode(body.kode_kab, kabList());
  const email = reqText(body.email, 'Email BPS', 150);
  if (!EMAIL_RE.test(email)) throw new AppError(400, 'Format email tidak valid.');
  return {
    tahun: reqTahun(body.tahun),
    kode_kab: kode,
    nama_kab: kabList().find((k) => k.kode === kode).nama,
    nama_admin: reqText(body.nama_admin, 'Nama admin'),
    email_admin: email,
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const { rows } = await readSheet(KEY, 'admin');
      let list = rows;
      if (req.query.tahun) list = list.filter((r) => String(r.data.tahun) === String(req.query.tahun));
      sortByKabOrder(list, kabList().map((k) => k.kode));
      const data = list.map((r) => ({
        rowNumber: r.rowNumber,
        id: String(r.data.id ?? ''),
        tahun: String(r.data.tahun ?? ''),
        kode_kab: String(r.data.kode_kab ?? ''),
        nama_kab: String(r.data.nama_kab ?? ''),
        nama_admin: String(r.data.nama_admin ?? ''),
        email: String(r.data.email_admin ?? ''),
      }));
      return sendOk(res, { data });
    }

    const body = readBody(req);
    const { headers, rows } = await readSheet(KEY, 'admin');
    if (body.action === 'add') {
      const v = validateAdmin(body);
      await appendRow(KEY, 'admin', rowFromHeaders(headers, { id: generateId('ADM'), ...v, updated_at: nowIso() }));
      return sendOk(res, {});
    }
    if (body.action === 'update') {
      const row = findById(rows, body.id);
      const v = validateAdmin(body);
      await updateCells(KEY, 'admin', row.rowNumber, cellsFor(headers, { ...v, updated_at: nowIso() }));
      return sendOk(res, {});
    }
    if (body.action === 'delete') {
      const row = findById(rows, body.id);
      await deleteRow(KEY, 'admin', row.rowNumber);
      return sendOk(res, {});
    }
    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
