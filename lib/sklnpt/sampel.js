// ============================================================
// api/sklnpt/sampel.js — Menu 2: Sampel SKLNPT
// Logika mengikuti Code.gs SKLNPT: getSampelData, getSampelStats,
// getNextNUS, addSampel, updateSampel, deleteSampelRow, renumberNUS.
//
// Kolom Sampel: 1 Tahun, 2 Triwulan, 3 NUS, 4 Kode, 5 Kabupaten, 6 namaLNPRT,
//               7 JenisLembaga, 8 StatusSampel, 9 Keterangan, 10 CreatedAt, 11 UpdatedAt
//
// GET  ?tahun=&triwulan=&kode=&search=   -> rows + statistik
// POST { action: 'add' | 'update' | 'delete', ... }
//      update/delete memakai rowNumber (nomor baris di sheet), seperti versi GAS.
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToIso } from '../shared/dates.js';
import { reqTahun, reqEnum, reqText, optText, reqKabKode, reqInt } from '../shared/validate.js';
import { nextNus as nextNusValue, renumberPlan, TAMBAHAN } from './nus.js';

const KEY = 'sklnpt';
const TRIWULAN = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];
// Triwulan Tambahan hanya untuk tahun 2026 (sama dengan triwulanList di frontend).
const triwulanUntuk = (tahun) => (String(tahun) === '2026' ? [...TRIWULAN, TAMBAHAN] : TRIWULAN);

function cfg() { return getDashboardConfig(KEY); }
const kabMonitoring = () => cfg().kabupaten.filter((k) => k.kode !== '6200');

function toRow(r) {
  const v = r.values;
  return {
    rowNumber: r.rowNumber,
    tahun: String(v[0] ?? ''),
    triwulan: String(v[1] ?? ''),
    nus: v[2] ?? '',
    kode: String(v[3] ?? ''),
    kabupaten: String(v[4] ?? ''),
    namaLNPRT: String(v[5] ?? ''),
    jenisLembaga: String(v[6] ?? ''),
    statusSampel: String(v[7] ?? ''),
    keterangan: String(v[8] ?? ''),
    createdAt: cellToIso(v[9]),
    updatedAt: cellToIso(v[10]),
  };
}

async function listSampel(q) {
  const { rows } = await readSheet(KEY, 'sampel');
  let data = rows.map(toRow);
  if (q.tahun) data = data.filter((r) => r.tahun === String(q.tahun));
  if (q.triwulan) data = data.filter((r) => r.triwulan === String(q.triwulan));
  if (q.kode) data = data.filter((r) => r.kode === String(q.kode));
  if (q.search) {
    const s = String(q.search).toLowerCase();
    data = data.filter((r) => r.namaLNPRT.toLowerCase().includes(s));
  }

  const byKab = {};
  const byJenis = {};
  data.forEach((r) => {
    byKab[r.kabupaten] = (byKab[r.kabupaten] || 0) + 1;
    byJenis[r.jenisLembaga] = (byJenis[r.jenisLembaga] || 0) + 1;
  });
  return { data, stats: { total: data.length, byKabupaten: byKab, byJenis } };
}

// NUS berikutnya per tahun + triwulan (aturan di nus.js). Reguler: sama dengan getNextNUS.
async function nextNus(tahun, triwulan) {
  const { rows } = await readSheet(KEY, 'sampel');
  const grup = rows.filter((r) => String(r.values[0]) === tahun && String(r.values[1]) === triwulan);
  return nextNusValue({ triwulan, nusList: grup.map((r) => Number(r.values[2])), jumlahBaris: grup.length });
}

// Setelah hapus: NUS reguler diurutkan ulang per tahun|triwulan (sama dengan renumberNUS).
// Tambahan tidak diurutkan ulang (lihat nus.js).
async function renumberNus() {
  const { rows } = await readSheet(KEY, 'sampel');
  const groups = {};
  rows.forEach((r) => {
    const key = `${r.values[0]}|${r.values[1]}`;
    (groups[key] = groups[key] || []).push(r);
  });
  for (const list of Object.values(groups)) {
    const triwulan = String(list[0].values[1]);
    const plan = renumberPlan({
      triwulan,
      rows: list.map((r) => ({ rowNumber: r.rowNumber, nus: r.values[2] })),
    });
    for (const p of plan) {
      await updateCells(KEY, 'sampel', p.rowNumber, [{ col: 3, value: p.nusBaru }]);
    }
  }
}

function validateSampel(body) {
  const tahun = reqTahun(body.tahun);
  const triwulan = reqEnum(body.triwulan, 'Triwulan', triwulanUntuk(tahun));
  return {
    tahun,
    triwulan,
    kode: reqKabKode(body.kode, kabMonitoring()),
    kabupaten: kabMonitoring().find((k) => k.kode === String(body.kode)).nama,
    namaLNPRT: reqText(body.namaLNPRT, 'Nama LNPRT'),
    jenisLembaga: reqEnum(body.jenisLembaga, 'Jenis LNPRT', cfg().jenisLembaga),
    statusSampel: reqEnum(body.statusSampel || 'Aktif', 'Status sampel', cfg().statusSampel),
    keterangan: optText(body.keterangan, 'Keterangan'),
  };
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const result = await listSampel(req.query);
      return sendOk(res, result);
    }

    const body = readBody(req);
    const now = new Date().toISOString();

    if (body.action === 'add') {
      const v = validateSampel(body);
      const nus = await nextNus(v.tahun, v.triwulan);
      await appendRow(KEY, 'sampel', [v.tahun, v.triwulan, nus, v.kode, v.kabupaten,
        v.namaLNPRT, v.jenisLembaga, v.statusSampel, v.keterangan, now, now]);
      return sendOk(res, { nus });
    }

    if (body.action === 'update') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      const v = validateSampel(body);
      const { rows } = await readSheet(KEY, 'sampel');
      const current = rows.find((r) => r.rowNumber === row);
      if (!current) throw new AppError(404, 'Data sampel tidak ditemukan. Silakan muat ulang halaman.');
      // NUS lama tetap (tidak berubah saat edit), sama dengan GAS
      await updateCells(KEY, 'sampel', row, [
        { col: 2, value: v.triwulan },
        { col: 4, value: v.kode },
        { col: 5, value: v.kabupaten },
        { col: 6, value: v.namaLNPRT },
        { col: 7, value: v.jenisLembaga },
        { col: 8, value: v.statusSampel },
        { col: 9, value: v.keterangan },
        { col: 11, value: now },
      ]);
      return sendOk(res, {});
    }

    if (body.action === 'delete') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      await deleteRow(KEY, 'sampel', row);
      await renumberNus();
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
