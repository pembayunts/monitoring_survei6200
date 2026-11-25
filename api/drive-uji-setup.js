// ============================================================
// SEMENTARA: membuat salinan database uji (spreadsheet + folder) di Drive.
// Hanya menyalin (files.copy) dan membuat folder baru; file asli tidak diubah.
// Dihapus setelah database uji dibuat dan dicatat.
// ============================================================
import { allowMethods, sendOk, sendError, readBody, AppError } from '../lib/shared/http.js';
import { getDriveApi } from '../lib/shared/drive-client.js';
import { getDashboardConfig } from '../lib/shared/config.js';
import { parseGoogleId } from '../lib/shared/ids.js';

const FOLDER = 'application/vnd.google-apps.folder';

async function buatFolder(drive, name, parent) {
  const r = await drive.files.create({
    requestBody: { name, mimeType: FOLDER, ...(parent ? { parents: [parent] } : {}) },
    fields: 'id, name, webViewLink',
  });
  return r.data;
}

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['POST'])) return;
  try {
    const body = readBody(req);
    if (body.action !== 'salin') throw new AppError(400, 'Aksi tidak dikenal.');
    const drive = getDriveApi();
    const induk = await buatFolder(drive, 'UJI - Database Monitoring (salinan)', null);
    const hasil = { induk: { id: induk.id, url: induk.webViewLink } };
    for (const key of ['sklnpt', 'sksppi']) {
      const cfg = getDashboardConfig(key);
      const sumber = parseGoogleId(process.env[cfg.envSpreadsheet], 'spreadsheet');
      const salinan = await drive.files.copy({
        fileId: sumber,
        requestBody: { name: `UJI - Database ${key.toUpperCase()} (salinan)`, parents: [induk.id] },
        fields: 'id, name, webViewLink',
      });
      const arsip = await buatFolder(drive, `UJI - Arsip Administrasi ${key.toUpperCase()}`, induk.id);
      const laporan = await buatFolder(drive, `UJI - Laporan Petugas ${key.toUpperCase()}`, induk.id);
      hasil[key] = {
        spreadsheetSumber: sumber,
        spreadsheetUji: salinan.data.id,
        urlUji: salinan.data.webViewLink,
        arsipUji: arsip.id,
        laporanUji: laporan.id,
      };
    }
    return sendOk(res, hasil);
  } catch (err) {
    return sendError(res, err);
  }
}
