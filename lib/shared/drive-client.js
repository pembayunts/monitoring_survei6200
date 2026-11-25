// ============================================================
// api/shared/drive-client.js
// Upload dan hapus file di Google Drive.
// Memakai OAuth akun pemilik folder (service account tidak punya
// kuota di My Drive — lihat audit R1 dan rancangan bagian 6).
// Link folder diambil dari environment variable, jadi bisa diganti
// kapan saja (lalu redeploy).
// ============================================================
import { google } from 'googleapis';
import { Readable } from 'node:stream';
import { parseGoogleId } from './ids.js';
import { getDashboardConfig } from './config.js';
import { AppError } from './http.js';

let driveApi = null;
export function getDriveApi() {
  if (driveApi) return driveApi;
  const clientId = process.env.OAUTH_CLIENT_ID;
  const clientSecret = process.env.OAUTH_CLIENT_SECRET;
  const refreshToken = process.env.OAUTH_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) {
    throw new AppError(500, 'Kredensial Google Drive belum diatur (OAUTH_CLIENT_ID / OAUTH_CLIENT_SECRET / OAUTH_REFRESH_TOKEN).');
  }
  const oauth = new google.auth.OAuth2(clientId, clientSecret);
  oauth.setCredentials({ refresh_token: refreshToken });
  driveApi = google.drive({ version: 'v3', auth: oauth });
  return driveApi;
}

// Folder tujuan per jenis dokumen: 'arsip' (Arsip Administrasi) atau 'laporan' (Laporan Petugas).
// Folder utama aplikasi tidak dipakai untuk upload, hanya untuk database spreadsheet.
export function driveFolderIdFor(key, tujuan) {
  const cfg = getDashboardConfig(key);
  // Override untuk lingkungan uji (mis. SKLNPT_FOLDER_ARSIP di Preview). Produksi tidak memakai env ini.
  const override = process.env[`${key.toUpperCase()}_FOLDER_${tujuan.toUpperCase()}`];
  const id = override || (cfg.driveFolders && cfg.driveFolders[tujuan]);
  if (!id) throw new AppError(500, `Folder Drive "${tujuan}" belum terdaftar untuk ${key}.`);
  return parseGoogleId(id, 'folder');
}

// Simpan file ke folder sesuai jenis dokumen (tujuan). Kembalikan id dan link.
export async function uploadFile(key, { name, mimeType, buffer, tujuan }) {
  const drive = getDriveApi();
  const res = await drive.files.create({
    // mimeType di requestBody dikunci ke tipe asli file. Tanpa ini Drive mengonversi
    // file Office (docx, xlsx, pptx, dst) menjadi Google Docs/Sheets/Slides.
    requestBody: { name, mimeType, parents: [driveFolderIdFor(key, tujuan)] },
    media: { mimeType, body: Readable.from(buffer) },
    fields: 'id, webViewLink',
  });
  return {
    fileId: res.data.id,
    url: res.data.webViewLink || `https://drive.google.com/file/d/${res.data.id}/view`,
  };
}

// Pindahkan file ke Tempat Sampah (tidak dihapus permanen, sama dengan setTrashed di GAS).
export async function trashFile(fileId) {
  const drive = getDriveApi();
  await drive.files.update({ fileId, requestBody: { trashed: true } });
}

// Ambil ID file dari link Drive (contoh: https://drive.google.com/file/d/<ID>/view).
export function fileIdFromUrl(url) {
  const m = String(url || '').match(/[-\w]{25,}/);
  return m ? m[0] : null;
}
