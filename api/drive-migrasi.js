// ============================================================
// SEMENTARA: migrasi satu kali file Drive dari folder utama ke folder jenis dokumen.
// Aksi: 'inventaris' (hanya membaca) dan 'pindah' (addParents/removeParents, tanpa hapus).
// Dihapus setelah migrasi selesai dan diverifikasi.
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../lib/shared/http.js';
import { getDriveApi } from '../lib/shared/drive-client.js';
import { readSheet } from '../lib/shared/sheets-client.js';
import { getDashboardConfig } from '../lib/shared/config.js';
import { parseGoogleId } from '../lib/shared/ids.js';

const SHEET_REF = {
  sklnpt: [['administrasi', 'arsip'], ['pelatihan', 'laporan']],
  sksppi: [['administrasi', 'arsip'], ['laporanPelatihan', 'laporan']],
};
const MAIN = (key) => parseGoogleId(process.env[getDashboardConfig(key).envDriveFolder], 'folder');
const DEST = (key, t) => parseGoogleId(getDashboardConfig(key).driveFolders[t], 'folder');

async function listFolder(drive, folderId) {
  const out = [];
  let pageToken;
  do {
    const r = await drive.files.list({
      q: `'${folderId}' in parents and trashed = false`,
      fields: 'nextPageToken, files(id, name, mimeType, parents, createdTime, size)',
      pageSize: 1000,
      pageToken,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true,
    });
    out.push(...r.data.files);
    pageToken = r.data.nextPageToken;
  } while (pageToken);
  return out;
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['POST'])) return;
  try {
    const body = readBody(req);
    const drive = getDriveApi();

    if (body.action === 'inventaris') {
      const hasil = {};
      for (const key of ['sklnpt', 'sksppi']) {
        const files = await listFolder(drive, MAIN(key));
        const ref = {};
        for (const [logical, tujuan] of SHEET_REF[key]) {
          const { rows } = await readSheet(key, logical);
          for (const r of rows) {
            for (const v of r.values) {
              const m = String(v ?? '').match(/\/d\/([-\w]{25,})/);
              if (m) ref[m[1]] = ref[m[1]] || `${logical}:${tujuan}`;
            }
          }
        }
        const tujuanInfo = {};
        for (const t of ['arsip', 'laporan']) {
          const d = await drive.files.get({ fileId: DEST(key, t), fields: 'id, name, mimeType, capabilities(canAddChildren)' });
          tujuanInfo[t] = { id: d.data.id, name: d.data.name, mime: d.data.mimeType, canAdd: d.data.capabilities && d.data.capabilities.canAddChildren };
        }
        hasil[key] = {
          mainFolder: MAIN(key),
          tujuan: tujuanInfo,
          files: files.map((f) => ({ id: f.id, name: f.name, mimeType: f.mimeType, parents: f.parents, createdTime: f.createdTime, size: f.size, ref: ref[f.id] || null })),
        };
      }
      return sendOk(res, hasil);
    }

    if (body.action === 'pindah') {
      const out = [];
      for (const it of body.plan || []) {
        const main = MAIN(it.key);
        const dest = DEST(it.key, it.tujuan);
        const f = await drive.files.get({ fileId: it.fileId, fields: 'id, name, mimeType, parents' });
        // Database spreadsheet (file utama) tidak pernah dipindah. Arsip Office yang dikonversi Drive
        // juga bertipe spreadsheet/dokumen, jadi hanya ID database yang dilindungi.
        const db = parseGoogleId(process.env[getDashboardConfig(it.key).envSpreadsheet], 'spreadsheet');
        if (it.fileId === db) { out.push({ id: it.fileId, lewati: 'database spreadsheet' }); continue; }
        if (!(f.data.parents || []).includes(main)) { out.push({ id: it.fileId, lewati: 'bukan di folder utama', parents: f.data.parents }); continue; }
        const u = await drive.files.update({ fileId: it.fileId, addParents: dest, removeParents: main, fields: 'id, name, parents' });
        out.push({ id: it.fileId, nama: u.data.name, pindah: true, parents: u.data.parents });
      }
      return sendOk(res, { out });
    }

    throw new AppError(400, 'Aksi tidak dikenal.');
  } catch (err) {
    return sendError(res, err);
  }
}
