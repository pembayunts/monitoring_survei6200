// ============================================================
// api/ping.js — GET /api/ping
// Cek ringan bahwa server aplikasi dapat dijangkau (tanpa akses Sheets/Drive).
// Dipakai layar loading untuk membedakan koneksi lambat/terputus dengan server bermasalah.
// ============================================================
import { allowMethods, sendOk } from '../lib/shared/http.js';

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET'])) return;
  return sendOk(res, { pong: Date.now() });
}
