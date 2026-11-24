// ============================================================
// api/health.js — GET /api/health
// Cek koneksi ke kedua spreadsheet dan keberadaan semua sheet
// yang tercantum di config. Tidak menampilkan kredensial.
// ============================================================
import { allowMethods, sendOk, sendError } from '../lib/shared/http.js';
import { listSheetTitles } from '../lib/shared/sheets-client.js';
import { getDashboardConfig } from '../lib/shared/config.js';

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET'])) return;
  try {
    const result = {};
    for (const key of ['sklnpt', 'sksppi']) {
      const cfg = getDashboardConfig(key);
      const info = await listSheetTitles(key);
      const expected = Object.values(cfg.sheets);
      const missing = expected.filter((name) => !info.sheets.includes(name));
      result[key] = {
        spreadsheet: info.spreadsheetTitle,
        sheetTerdaftar: expected.length,
        sheetHilang: missing,
        status: missing.length ? 'ada sheet yang hilang' : 'ok',
      };
    }
    return sendOk(res, { result });
  } catch (err) {
    return sendError(res, err);
  }
}
