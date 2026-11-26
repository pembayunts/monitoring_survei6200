// ============================================================
// api/sksppi/pelatihan.js — Menu 3: Pelatihan SKSPPI
// Logika mengikuti Pelatihan.gs SKSPPI:
//   - Bahan ajar & info per tahun (sheet "Pelatihan")
//   - Jadwal pelatihan CRUD (sheet "Jadwal_Pelatihan")
//   - Laporan PDF per kab per tahun (sheet "Laporan_Pelatihan", file di Drive)
//
// GET  ?bahan=1&tahun=          -> info bahan ajar tahun itu
// GET  ?jadwal=1&tahun=         -> daftar jadwal
// GET  ?laporan=1&tahun=        -> daftar laporan
// POST { action: 'saveBahan' | 'addJadwal' | 'updateJadwal' | 'deleteJadwal' | 'uploadLaporan', ... }
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../shared/http.js';
import { readSheet, appendRow, updateCells, deleteRow } from '../shared/sheets-client.js';
import { getDashboardConfig } from '../shared/config.js';
import { cellToDateKey } from '../shared/dates.js';
import { uploadFile, trashFile } from '../shared/drive-client.js';
import { namaLaporanPelatihan } from '../shared/laporan-nama.js';
import { reqTahun, reqText, optText, reqKabKode, reqDate, reqEnum } from '../shared/validate.js';
import { cellsFor, rowFromHeaders, generateId, nowIso, findById } from '../shared/rows.js';

const KEY = 'sksppi';
const cfg = () => getDashboardConfig(KEY);
const kabList = () => cfg().kabupaten;
const MAX_PDF_BYTES = 3 * 1024 * 1024; // batas body Vercel (lihat catatan di SKLNPT pelatihan.js)

function jadwalRow(r) {
  const d = r.data;
  return {
    rowNumber: r.rowNumber,
    id: String(d.id ?? ''),
    tahun: String(d.tahun ?? ''),
    kode_kab: String(d.kode_kab ?? ''),
    nama_kab: String(d.nama_kab ?? ''),
    tanggal: cellToDateKey(d.tanggal),
    metode: String(d.metode || 'Offline'),
    keterangan: String(d.keterangan ?? ''),
  };
}

function laporanRow(r) {
  const d = r.data;
  return {
    rowNumber: r.rowNumber,
    id: String(d.id ?? ''),
    tahun: String(d.tahun ?? ''),
    kode_kab: String(d.kode_kab ?? ''),
    nama_kab: String(d.nama_kab ?? ''),
    file_name: String(d.file_name ?? ''),
    file_id: String(d.file_id ?? ''),
    file_url: String(d.file_url ?? ''),
  };
}

function validateJadwal(body) {
  const kode = reqKabKode(body.kode_kab, kabList());
  return {
    tahun: reqTahun(body.tahun),
    kode_kab: kode,
    nama_kab: kabList().find((k) => k.kode === kode).nama,
    tanggal: reqDate(body.tanggal, 'Tanggal pelaksanaan'),
    metode: reqEnum(body.metode || 'Offline', 'Metode', cfg().metodePelatihan),
    keterangan: optText(body.keterangan, 'Keterangan', 2000),
  };
}

async function saveBahan(body) {
  const tahun = reqTahun(body.tahun);
  const vals = {
    link_bahan_ajar: optText(body.link_bahan_ajar, 'Link bahan ajar', 500),
    deskripsi: optText(body.deskripsi, 'Deskripsi', 5000),
  };
  // Form Link Upload Laporan sudah dihapus dari tampilan. Kolomnya hanya diubah bila dikirim,
  // supaya nilai lama di database tidak ikut terhapus.
  if ('link_upload_laporan' in body) {
    vals.link_upload_laporan = optText(body.link_upload_laporan, 'Link upload laporan', 500);
  }
  const { headers, rows } = await readSheet(KEY, 'pelatihan');
  const existing = rows.find((r) => String(r.data.tahun) === tahun);
  if (existing) {
    await updateCells(KEY, 'pelatihan', existing.rowNumber, cellsFor(headers, { ...vals, updated_at: nowIso() }));
  } else {
    await appendRow(KEY, 'pelatihan', rowFromHeaders(headers, { id: generateId('LAT'), tahun, ...vals, updated_at: nowIso() }));
  }
}

async function jadwalAction(body) {
  const { headers, rows } = await readSheet(KEY, 'jadwalPelatihan');
  if (body.action === 'addJadwal') {
    const v = validateJadwal(body);
    await appendRow(KEY, 'jadwalPelatihan', rowFromHeaders(headers, { id: generateId('JDW'), ...v, updated_at: nowIso() }));
    return;
  }
  const row = findById(rows, body.id);
  if (body.action === 'updateJadwal') {
    const v = validateJadwal(body);
    await updateCells(KEY, 'jadwalPelatihan', row.rowNumber, cellsFor(headers, { ...v, updated_at: nowIso() }));
    return;
  }
  if (body.action === 'deleteJadwal') {
    await deleteRow(KEY, 'jadwalPelatihan', row.rowNumber);
    return;
  }
  throw new AppError(400, 'Aksi tidak dikenal.');
}

async function uploadLaporan(body) {
  const kodeKab = reqKabKode(body.kodeKab, kabList());
  const tahun = reqTahun(body.tahun);
  if (!String(body.fileName || '').toLowerCase().endsWith('.pdf')) throw new AppError(400, 'File harus berformat PDF.');
  // Nama akhir mengikuti standar, bukan nama asli dari pengguna
  const fileName = namaLaporanPelatihan({ kode: kodeKab, modul: 'SKSPPI', tahun, ext: 'pdf' });
  const base64 = String(body.base64 || '').split(',').pop();
  if (!base64) throw new AppError(400, 'Data upload belum lengkap.');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length > MAX_PDF_BYTES) throw new AppError(400, 'Ukuran file maksimal 3 MB.');

  const nama = kabList().find((k) => k.kode === kodeKab).nama;
  const { headers, rows } = await readSheet(KEY, 'laporanPelatihan');
  const existing = rows.find((r) => String(r.data.tahun) === tahun && String(r.data.kode_kab) === kodeKab);

  const { url, fileId } = await uploadFile(KEY, { name: fileName, mimeType: 'application/pdf', buffer, tujuan: 'laporan' });
  try {
    const now = nowIso();
    if (existing) {
      await updateCells(KEY, 'laporanPelatihan', existing.rowNumber, cellsFor(headers, {
        nama_kab: nama, file_name: fileName, file_id: fileId, file_url: url, updated_at: now,
      }));
    } else {
      await appendRow(KEY, 'laporanPelatihan', rowFromHeaders(headers, {
        id: generateId('LAP'), tahun, kode_kab: kodeKab, nama_kab: nama,
        file_name: fileName, file_id: fileId, file_url: url, updated_at: now,
      }));
    }
  } catch (err) {
    // Database gagal: hapus file baru agar tidak menjadi file yatim (sama dengan GAS)
    try { await trashFile(fileId); } catch { /* abaikan */ }
    throw err;
  }
  // File lama dipindah ke Trash hanya setelah database berhasil diperbarui
  const oldId = existing ? String(existing.data.file_id || '') : '';
  if (oldId && oldId !== fileId) {
    try { await trashFile(oldId); } catch { /* abaikan */ }
  }
  return { file_url: url, file_id: fileId, file_name: fileName };
}

// Hapus laporan PDF satu kab/kota pada satu tahun: file dipindah ke Trash, baris laporan dihapus.
async function hapusLaporan(body) {
  const tahun = reqTahun(body.tahun);
  const kodeKab = reqKabKode(body.kodeKab, kabList());
  const { rows } = await readSheet(KEY, 'laporanPelatihan');
  const existing = rows.find((r) => String(r.data.tahun) === tahun && String(r.data.kode_kab) === kodeKab);
  if (!existing) return;
  const fileId = String(existing.data.file_id || '');
  if (fileId) {
    try { await trashFile(fileId); } catch (e) { console.warn('File Drive tidak dapat dipindah ke Trash:', e.message); }
  }
  await deleteRow(KEY, 'laporanPelatihan', existing.rowNumber);
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET', 'POST'])) return;
  try {
    if (req.method === 'GET') {
      const tahun = reqTahun(req.query.tahun);
      if (req.query.bahan) {
        const { rows } = await readSheet(KEY, 'pelatihan');
        const r = rows.find((x) => String(x.data.tahun) === tahun);
        return sendOk(res, {
          data: r ? {
            id: String(r.data.id ?? ''), tahun,
            link_bahan_ajar: String(r.data.link_bahan_ajar ?? ''),
            link_upload_laporan: String(r.data.link_upload_laporan ?? ''),
            deskripsi: String(r.data.deskripsi ?? ''),
          } : null,
        });
      }
      if (req.query.jadwal) {
        const { rows } = await readSheet(KEY, 'jadwalPelatihan');
        return sendOk(res, { data: rows.filter((r) => String(r.data.tahun) === tahun).map(jadwalRow) });
      }
      if (req.query.laporan) {
        const { rows } = await readSheet(KEY, 'laporanPelatihan');
        return sendOk(res, { data: rows.filter((r) => String(r.data.tahun) === tahun).map(laporanRow) });
      }
      throw new AppError(400, 'Parameter tidak dikenal.');
    }

    const body = readBody(req);
    if (body.action === 'saveBahan') { await saveBahan(body); return sendOk(res, {}); }
    if (body.action === 'uploadLaporan') return sendOk(res, await uploadLaporan(body));
    if (body.action === 'hapusLaporan') { await hapusLaporan(body); return sendOk(res, {}); }
    await jadwalAction(body);
    return sendOk(res, {});
  } catch (err) {
    return sendError(res, err);
  }
}
