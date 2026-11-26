// SEMENTARA: menambah satu header di akhir sheet (tidak mengubah baris data). Dihapus setelah dipakai.
import { allowMethods, sendOk, sendError, readBody, AppError } from '../lib/shared/http.js';
import { readSheet, updateCells, columnLetter } from '../lib/shared/sheets-client.js';
import { getDriveApi } from '../lib/shared/drive-client.js';

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['POST'])) return;
  try {
    const body = readBody(req);
    if (body.action !== 'tambah-header-provinsi') throw new AppError(400, 'Aksi tidak dikenal.');
    const { headers } = await readSheet('sklnpt', 'anomaliProvinsi');
    if (headers.includes('link_fasih')) return sendOk(res, { sudahAda: true, headers });
    const col = headers.length + 1;
    await updateCells('sklnpt', 'anomaliProvinsi', 1, [{ col, value: 'link_fasih' }]);
    const after = await readSheet('sklnpt', 'anomaliProvinsi');
    return sendOk(res, { kolom: columnLetter(col), headersSesudah: after.headers });
  } catch (err) {
    return sendError(res, err);
  }
}
