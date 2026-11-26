// ============================================================
// api/sklnpt/pelatihan.js — Menu 3: Jadwal Pelatihan SKLNPT
// Logika mengikuti Code.gs SKLNPT: getPelatihanData, addPelatihan,
// updatePelatihan, deletePelatihan, uploadLaporanToDrive, removeLaporanLink.
//
// Kolom Pelatihan: 1 Kode, 2 Kabupaten, 3 Tanggal, 4 Metode, 5 Keterangan,
//                  6 CreatedAt, 7 UpdatedAt, 8 LaporanUrl
//
// GET  ?tahun=&kode=
// POST { action: 'add' | 'update' | 'delete' | 'upload' | 'hapus-laporan', ... }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToIso, cellToDateKey } from '../shared/dates.js';
import { uploadFile, trashFile, fileIdFromUrl } from '../shared/drive-client.js';
import { namaLaporanPelatihan, tahunDari } from '../shared/laporan-nama.js';
import { reqText, optText, optUrl, reqEnum, reqDate, reqKabKode, reqInt, reqTahun } from '../shared/validate.js';

// Bahan ajar per tahun disimpan sebagai satu baris di sheet Pelatihan (kode BAHAN_AJAR_<tahun>).
// Keterangan di kolom E (keterangan), link di kolom link_bahan_ajar (dibuat otomatis bila belum ada).
const BAHAN_KODE = (tahun) => `BAHAN_AJAR_${tahun}`;
const LINK_HEADER = 'link_bahan_ajar';

async function bacaBahan(tahun) {
  const { headers, rows } = await readSheet(KEY, 'pelatihan');
  const iLink = headers.indexOf(LINK_HEADER);
  const r = rows.find((x) => String(x.values[0]) === BAHAN_KODE(tahun));
  return {
    deskripsi: r ? String(r.values[4] ?? '') : '',
    link_bahan_ajar: r && iLink >= 0 ? String(r.values[iLink] ?? '') : '',
  };
}

async function simpanBahan(body) {
  const tahun = reqTahun(body.tahun);
  const link = optUrl(body.link_bahan_ajar, 'Link bahan ajar');
  const deskripsi = optText(body.deskripsi, 'Keterangan bahan ajar', 2000);
  const { headers, rows } = await readSheet(KEY, 'pelatihan');
  let iLink = headers.indexOf(LINK_HEADER);
  if (iLink < 0) {
    iLink = headers.length;
    await updateCells(KEY, 'pelatihan', 1, [{ col: iLink + 1, value: LINK_HEADER }]);
  }
  const now = new Date().toISOString();
  const r = rows.find((x) => String(x.values[0]) === BAHAN_KODE(tahun));
  if (r) {
    await updateCells(KEY, 'pelatihan', r.rowNumber, [
      { col: 5, value: deskripsi }, { col: 7, value: now }, { col: iLink + 1, value: link }]);
  } else {
    const arr = new Array(Math.max(headers.length, iLink + 1)).fill('');
    arr[0] = BAHAN_KODE(tahun); arr[1] = 'Bahan ajar'; arr[4] = deskripsi; arr[5] = now; arr[6] = now; arr[iLink] = link;
    await appendRow(KEY, 'pelatihan', arr);
  }
}

const KEY = 'sklnpt';
const cfg = () => getDashboardConfig(KEY);
const kabPelatihan = () => cfg().kabupaten; // termasuk Provinsi

const MAX_PDF_BYTES = 3 * 1024 * 1024; // batas body Vercel ±4,5 MB; base64 menambah ±33%, jadi 3 MB

function toRow(r) {
  const v = r.values;
  return {
    rowNumber: r.rowNumber,
    kode: String(v[0] ?? ''),
    kabupaten: String(v[1] ?? ''),
    tanggal: cellToDateKey(v[2]),
    metode: String(v[3] ?? ''),
    keterangan: String(v[4] ?? ''),
    createdAt: cellToIso(v[5]),
    updatedAt: cellToIso(v[6]),
    laporanUrl: String(v[7] ?? ''),
  };
}

async function listPelatihan(q) {
  const { rows } = await readSheet(KEY, 'pelatihan');
  let data = rows.map(toRow).filter((r) => r.kode !== '');
  if (q.kode) data = data.filter((r) => r.kode === String(q.kode));
  if (q.tahun) data = data.filter((r) => r.tanggal.substring(0, 4) === String(q.tahun));
  return data;
}

function validatePelatihan(body) {
  const kode = reqKabKode(body.kode, kabPelatihan());
  return {
    kode,
    kabupaten: kabPelatihan().find((k) => k.kode === kode).nama,
    tanggal: reqDate(body.tanggal, 'Tanggal pelatihan'),
    metode: reqEnum(body.metode || 'Offline', 'Metode', cfg().metodePelatihan),
    keterangan: optText(body.keterangan, 'Keterangan'),
  };
}

async function uploadLaporan(body) {
  const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
  const filename = reqText(body.filename, 'Nama file', 200);
  if (!filename.toLowerCase().endsWith('.pdf')) throw new AppError(400, 'File harus berformat PDF.');
  const base64 = String(body.base64 || '').split(',').pop();
  if (!base64) throw new AppError(400, 'Data file kosong / tidak terbaca.');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_PDF_BYTES) throw new AppError(400, 'Ukuran file maksimal 3 MB.');

  const { rows } = await readSheet(KEY, 'pelatihan');
  const current = rows.find((r) => r.rowNumber === row);
  if (!current) throw new AppError(404, 'Jadwal pelatihan tidak ditemukan. Silakan muat ulang halaman.');
  // Nama akhir mengikuti standar: [Kode]_Laporan Pelatihan Petugas SKLNPT [Tahun].pdf
  const kode = String(current.values[0] || '');
  const tahun = tahunDari(cellToDateKey(current.values[2]), new Date().getFullYear());
  const name = namaLaporanPelatihan({ kode, modul: 'SKLNPT', tahun, ext: 'pdf' });

  const { url, fileId } = await uploadFile(KEY, {
    name,
    mimeType: 'application/pdf',
    buffer,
    tujuan: 'laporan',
  });
  const now = new Date().toISOString();
  await updateCells(KEY, 'pelatihan', row, [
    { col: 8, value: url },
    { col: 7, value: now },
  ]);
  return { url, fileId };
}

async function hapusLaporan(body) {
  const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
  const { rows } = await readSheet(KEY, 'pelatihan');
  const current = rows.find((r) => r.rowNumber === row);
  if (!current) throw new AppError(404, 'Jadwal pelatihan tidak ditemukan.');
  const fileId = fileIdFromUrl(current.values[7]);
  if (fileId) {
    try { await trashFile(fileId); } catch (e) { console.warn('File Drive tidak dapat dipindah ke Trash:', e.message); }
  }
  await updateCells(KEY, 'pelatihan', row, [
    { col: 8, value: '' },
    { col: 7, value: new Date().toISOString() },
  ]);
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      if (req.query.bahan) return sendOk(res, { data: await bacaBahan(reqTahun(req.query.tahun)) });
      const data = await listPelatihan(req.query);
      return sendOk(res, { data });
    }

    const body = readBody(req);
    const now = new Date().toISOString();

    if (body.action === 'saveBahan') {
      await simpanBahan(body);
      return sendOk(res, {});
    }

    if (body.action === 'add') {
      const v = validatePelatihan(body);
      await appendRow(KEY, 'pelatihan', [v.kode, v.kabupaten, v.tanggal, v.metode, v.keterangan, now, now]);
      return sendOk(res, {});
    }

    if (body.action === 'update') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      const v = validatePelatihan(body);
      await updateCells(KEY, 'pelatihan', row, [
        { col: 1, value: v.kode },
        { col: 2, value: v.kabupaten },
        { col: 3, value: v.tanggal },
        { col: 4, value: v.metode },
        { col: 5, value: v.keterangan },
        { col: 7, value: now },
      ]);
      return sendOk(res, {});
    }

    if (body.action === 'delete') {
      const row = reqInt(body.rowNumber, 'Nomor baris', { min: 2 });
      await deleteRow(KEY, 'pelatihan', row);
      return sendOk(res, {});
    }

    if (body.action === 'upload') {
      const result = await uploadLaporan(body);
      return sendOk(res, result);
    }

    if (body.action === 'hapus-laporan') {
      await hapusLaporan(body);
      return sendOk(res, {});
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
