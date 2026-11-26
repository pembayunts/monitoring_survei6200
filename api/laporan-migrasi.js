// ============================================================
// SEMENTARA: penyesuaian nama file laporan pelatihan lama ke standar baru.
// 'rencana' hanya membaca. 'terapkan' mengganti nama file (files.update name) dan
// memperbarui file_name di sheet SKSPPI. Tidak ada file yang dihapus atau dipindah.
// Dihapus setelah migrasi diverifikasi.
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../lib/shared/http.js';
import { getDriveApi } from '../lib/shared/drive-client.js';
import { readSheet, updateCells } from '../lib/shared/sheets-client.js';
import { getDashboardConfig } from '../lib/shared/config.js';
import { cellToDateKey } from '../lib/shared/dates.js';
import { parseGoogleId } from '../lib/shared/ids.js';
import { namaLaporanPelatihan, tahunDari } from '../lib/shared/laporan-nama.js';
import { fileIdFromUrl } from '../lib/shared/drive-client.js';

async function daftarSklnpt() {
  const { rows } = await readSheet('sklnpt', 'pelatihan');
  return rows
    .filter((r) => fileIdFromUrl(r.values[7]))
    .map((r) => ({
      modul: 'SKLNPT', sheet: 'pelatihan', rowNumber: r.rowNumber,
      fileId: fileIdFromUrl(r.values[7]),
      kode: String(r.values[0] || ''),
      tahun: tahunDari(cellToDateKey(r.values[2]), new Date().getFullYear()),
    }));
}

async function daftarSksppi() {
  const { headers, rows } = await readSheet('sksppi', 'laporanPelatihan');
  return rows
    .filter((r) => r.data.file_id)
    .map((r) => ({
      modul: 'SKSPPI', sheet: 'laporanPelatihan', rowNumber: r.rowNumber,
      fileId: String(r.data.file_id), kode: String(r.data.kode_kab), tahun: String(r.data.tahun),
      headers,
    }));
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['POST'])) return;
  try {
    const body = readBody(req);
    const drive = getDriveApi();
    const semua = [...(await daftarSklnpt()), ...(await daftarSksppi())];

    // Periksa nama standar bentrok di dalam modul yang sama (tahun & kode sama)
    const hitung = {};
    const rencana = [];
    for (const it of semua) {
      const name = namaLaporanPelatihan({ kode: it.kode, modul: it.modul, tahun: it.tahun, ext: 'pdf' });
      const k = `${it.modul}|${name}`;
      hitung[k] = (hitung[k] || 0) + 1;
      const f = await drive.files.get({ fileId: it.fileId, fields: 'id, name, mimeType, trashed' });
      rencana.push({ ...it, headers: undefined, namaBaru: name, namaLama: f.data.name, trashed: f.data.trashed, mime: f.data.mimeType });
    }
    const bentrok = Object.entries(hitung).filter(([, n]) => n > 1).map(([k, n]) => ({ nama: k, jumlah: n }));

    if (body.action === 'rencana') return sendOk(res, { jumlah: rencana.length, bentrok, rencana: rencana.map(({ modul, rowNumber, fileId, namaLama, namaBaru, trashed, mime }) => ({ modul, rowNumber, fileId, namaLama, namaBaru, trashed, mime })) });

    if (body.action === 'terapkan') {
      if (bentrok.length) throw new AppError(409, 'Ada nama standar yang bentrok; perbaiki dulu.');
      const hasil = [];
      for (const it of rencana) {
        if (it.trashed) { hasil.push({ fileId: it.fileId, lewati: 'di Trash' }); continue; }
        if (it.namaLama === it.namaBaru) { hasil.push({ fileId: it.fileId, lewati: 'sudah standar' }); continue; }
        await drive.files.update({ fileId: it.fileId, requestBody: { name: it.namaBaru }, fields: 'id, name' });
        if (it.modul === 'SKSPPI') {
          const { headers } = await readSheet('sksppi', 'laporanPelatihan');
          const col = headers.indexOf('file_name') + 1;
          if (col < 1) throw new AppError(500, 'Kolom file_name tidak ditemukan.');
          await updateCells('sksppi', 'laporanPelatihan', it.rowNumber, [{ col, value: it.namaBaru }]);
        }
        hasil.push({ fileId: it.fileId, nama: it.namaBaru, ok: true });
      }
      return sendOk(res, { hasil });
    }
    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
