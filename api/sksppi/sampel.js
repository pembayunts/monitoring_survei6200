// ============================================================
// api/sksppi/sampel.js — Menu 2: Sampel SKSPPI
// Logika mengikuti Sampel.gs SKSPPI:
//   - Alokasi KBLI per kab/kota (sheet "Sampel"), getSampelData, saveSampelRow
//   - Daftar sampel perusahaan (sheet "Daftar_Sampel"), CRUD dengan kolom id
//
// Kolom KBLI menurut tahun: >= 2026 memakai 20 kategori baru,
// tahun lama memakai 17 kategori (M,N dan R,S,T,U digabung).
//
// GET  ?tahun=                      -> alokasi per kab + daftar sampel tahun itu
// GET  ?daftar=1&tahun=&kode=       -> hanya daftar sampel
// POST { action: 'saveAlokasi', tahun, kode_kab, target, realisasi, catatan, kbliData }
//      { action: 'addDaftar' | 'updateDaftar' | 'deleteDaftar', ... }
//      { action: 'isi-id' }          -> mengisi id untuk baris Daftar_Sampel yang kosong
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { reqTahun, reqInt, reqText, optText, reqKabKode } from '../shared/validate.js';
import { cellsFor, rowFromHeaders, generateId, nowIso, requireIdColumn, findById, colOf } from '../shared/rows.js';

const KEY = 'sksppi';
const cfg = () => getDashboardConfig(KEY);
const kabList = () => cfg().kabupaten;

// Kolom KBLI aktif untuk tahun tertentu (sama dengan getKbliCols di GAS)
export function kbliColsFor(tahun) {
  return Number(tahun) >= cfg().tahunKbliBaruMulai ? cfg().kolomKbliBaru : cfg().kolomKbliLama;
}

// Pemetaan kode kategori usaha ke kolom KBLI (sama dengan logika di getSampelData)
function matchKbli(katUsaha, tahun) {
  let key = katUsaha;
  if (Number(tahun) < cfg().tahunKbliBaruMulai) {
    if (['M', 'N'].includes(katUsaha)) key = 'M,N';
    if (['R', 'S', 'T', 'U'].includes(katUsaha)) key = 'R,S,T,U';
  } else if (['T', 'U', 'V'].includes(katUsaha)) {
    key = 'T,U,V';
  }
  return key;
}

async function readDaftar() {
  // Jika sheet Daftar_Sampel belum ada / tidak bisa dibaca, GAS mengembalikan daftar kosong.
  try {
    return await readSheet(KEY, 'daftarSampel');
  } catch (e) {
    console.warn('Daftar_Sampel tidak dapat dibaca:', e.message);
    return { headers: [], rows: [], warning: 'Sheet Daftar_Sampel tidak dapat dibaca.' };
  }
}

function daftarRow(r) {
  const d = r.data;
  return {
    rowNumber: r.rowNumber,
    id: String(d.id ?? ''),
    tahun_survei: String(d.tahun_survey ?? ''),
    kode_kab: String(d.kode_kab ?? ''),
    nama_kab: String(d.nama_kab ?? ''),
    nomor_urut_sampel: d.nomor_urut_sampel ?? '',
    nama_usaha: String(d.nama_usaha ?? ''),
    kegiatan_utama_usaha: String(d.kegiatan_utama_usaha ?? ''),
    kode_kategori_usaha: String(d.kode_kategori_usaha ?? ''),
    kategori_lapangan_usaha: String(d.kategori_lapangan_usaha ?? ''),
    tahun_berdiri: d.tahun_berdiri ?? '',
    total_nilai_produksi_2024: Number(d.total_nilai_produksi_2024 || 0),
  };
}

async function getAlokasi(tahun) {
  const kbliCols = kbliColsFor(tahun);
  const { rows: sampelRows } = await readSheet(KEY, 'sampel');
  const byKode = {};
  sampelRows.filter((r) => String(r.data.tahun) === tahun).forEach((r) => { byKode[String(r.data.kode_kab)] = r.data; });

  const daftar = await readDaftar();
  const daftarTahun = daftar.rows.filter((r) => String(r.data.tahun_survey) === tahun);
  const realisasiMap = {};
  const realisasiKbli = {};
  daftarTahun.forEach((r) => {
    const kode = String(r.data.kode_kab || '');
    if (!kode) return;
    realisasiMap[kode] = (realisasiMap[kode] || 0) + 1;
    realisasiKbli[kode] = realisasiKbli[kode] || {};
    const key = matchKbli(String(r.data.kode_kategori_usaha || '').trim().toUpperCase(), tahun);
    realisasiKbli[kode][key] = (realisasiKbli[kode][key] || 0) + 1;
  });

  const rows = kabList().map((kab) => {
    const d = byKode[kab.kode] || {};
    const row = {
      kode_kab: kab.kode,
      nama_kab: kab.nama,
      target: Number(d.target || 0),
      realisasi: realisasiMap[kab.kode] || 0,
      realisasi_kbli: realisasiKbli[kab.kode] || {},
      catatan: String(d.catatan ?? ''),
    };
    kbliCols.forEach((k) => { row[k] = Number(d[k] || 0); });
    row._totalKBLI = kbliCols.reduce((s, k) => s + row[k], 0);
    row._valid = row._totalKBLI === row.target || row.target === 0;
    return row;
  });

  const kbliTotals = {};
  const kbliRealTotals = {};
  kbliCols.forEach((k) => {
    kbliTotals[k] = rows.reduce((s, r) => s + r[k], 0);
    kbliRealTotals[k] = rows.reduce((s, r) => s + (r.realisasi_kbli[k] || 0), 0);
  });

  return {
    kbliCols,
    rows,
    totalTarget: rows.reduce((s, r) => s + r.target, 0),
    totalRealisasi: rows.reduce((s, r) => s + r.realisasi, 0),
    kbliTotals,
    kbliRealTotals,
    daftarSampelRows: daftarTahun.map(daftarRow),
    warning: daftar.warning || null,
  };
}

async function saveAlokasi(body) {
  const tahun = reqTahun(body.tahun);
  const kode = reqKabKode(body.kode_kab, kabList());
  const nama = kabList().find((k) => k.kode === kode).nama;
  const target = reqInt(body.target, 'Target sampel');
  const realisasi = reqInt(body.realisasi, 'Realisasi', { max: 1e6 });
  const kbliCols = kbliColsFor(tahun);
  const kbliData = body.kbliData || {};

  const perKbli = {};
  kbliCols.forEach((k) => { perKbli[k] = reqInt(kbliData[k], `Alokasi KBLI ${k}`); });
  const total = kbliCols.reduce((s, k) => s + perKbli[k], 0);
  if (target > 0 && total !== target) {
    throw new AppError(400, `Total alokasi KBLI (${total}) tidak sama dengan Target (${target}). Harap periksa kembali.`);
  }

  const { headers, rows } = await readSheet(KEY, 'sampel');
  const existing = rows.find((r) => String(r.data.tahun) === tahun && String(r.data.kode_kab) === kode);
  const now = nowIso();
  const catatan = optText(body.catatan, 'Catatan', 2000);

  if (existing) {
    await updateCells(KEY, 'sampel', existing.rowNumber, cellsFor(headers, {
      target, realisasi, catatan, updated_at: now, ...perKbli,
    }));
  } else {
    await appendRow(KEY, 'sampel', rowFromHeaders(headers, {
      id: generateId('SAM'), tahun, kode_kab: kode, nama_kab: nama, target, realisasi,
      catatan, updated_at: now, ...perKbli,
    }));
  }
  return {};
}

// Validasi data satu sampel perusahaan (Daftar_Sampel)
function validateDaftar(body) {
  const kode = reqKabKode(body.kode_kab, kabList());
  return {
    tahun_survey: reqTahun(body.tahun_survey || body.tahun_survei),
    kode_kab: kode,
    nama_kab: kabList().find((k) => k.kode === kode).nama,
    nomor_urut_sampel: optText(body.nomor_urut_sampel, 'Nomor urut sampel', 50),
    nama_usaha: reqText(body.nama_usaha, 'Nama usaha/perusahaan', 300),
    kegiatan_utama_usaha: optText(body.kegiatan_utama_usaha, 'Kegiatan utama usaha', 300),
    kode_kategori_usaha: optText(body.kode_kategori_usaha, 'Kode kategori usaha', 20),
    kategori_lapangan_usaha: optText(body.kategori_lapangan_usaha, 'Kategori lapangan usaha', 300),
    tahun_berdiri: optText(body.tahun_berdiri, 'Tahun berdiri', 10),
    total_nilai_produksi_2024: Number(body.total_nilai_produksi_2024 || 0) || 0,
  };
}

async function daftarAction(body) {
  const { headers, rows } = await readDaftar().then((r) => {
    if (!r.headers.length) throw new AppError(500, 'Sheet Daftar_Sampel tidak ditemukan atau kosong.');
    return r;
  });
  requireIdColumn(headers, 'Daftar_Sampel');

  if (body.action === 'addDaftar') {
    const v = validateDaftar(body);
    await appendRow(KEY, 'daftarSampel', rowFromHeaders(headers, { id: generateId('DS'), ...v }));
    return {};
  }
  if (body.action === 'updateDaftar') {
    const row = findById(rows, body.id);
    const v = validateDaftar(body);
    await updateCells(KEY, 'daftarSampel', row.rowNumber, cellsFor(headers, v));
    return {};
  }
  if (body.action === 'deleteDaftar') {
    const row = findById(rows, body.id);
    await deleteRow(KEY, 'daftarSampel', row.rowNumber);
    return {};
  }
  if (body.action === 'isi-id') {
    const col = colOf(headers, 'id');
    let n = 0;
    for (const r of rows) {
      if (String(r.data.id ?? '').trim() === '') {
        await updateCells(KEY, 'daftarSampel', r.rowNumber, [{ col, value: generateId('DS') + '_' + n }]);
        n++;
      }
    }
    return { diisi: n };
  }
  throw new AppError(400, 'Aksi tidak dikenal.');
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const tahun = reqTahun(req.query.tahun);
      if (req.query.daftar) {
        const daftar = await readDaftar();
        let data = daftar.rows.filter((r) => String(r.data.tahun_survey) === tahun).map(daftarRow);
        if (req.query.kode) data = data.filter((r) => r.kode_kab === String(req.query.kode));
        return sendOk(res, { data, warning: daftar.warning || null });
      }
      return sendOk(res, await getAlokasi(tahun));
    }

    const body = readBody(req);
    if (body.action === 'saveAlokasi') return sendOk(res, await saveAlokasi(body));
    return sendOk(res, await daftarAction(body));
  } catch (err) {
    return sendError(res, err);
  }
}
