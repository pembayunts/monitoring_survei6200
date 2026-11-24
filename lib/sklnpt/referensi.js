// ============================================================
// api/sklnpt/referensi.js — Data referensi SKLNPT untuk semua menu.
// Berasal dari config/sklnpt.json (sumber tunggal, tidak tertanam di frontend).
// GET /api/sklnpt/referensi
// ============================================================
import { allowMethods, sendOk, sendError } from '../shared/http.js';
import { getDashboardConfig } from '../shared/config.js';

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET'])) return;
  try {
    const cfg = getDashboardConfig('sklnpt');
    const thisYear = new Date().getFullYear();
    const tahunOptions = [];
    for (let y = 2024; y <= Math.max(2026, thisYear); y++) tahunOptions.push(String(y));
    return sendOk(res, {
      kabupaten: cfg.kabupaten,                                   // termasuk Provinsi (untuk pelatihan)
      kabupatenMonitoring: cfg.kabupaten.filter((k) => k.kode !== '6200'),
      jenisLembaga: cfg.jenisLembaga,
      kodeAnomali: cfg.kodeAnomali,
      statusSampel: cfg.statusSampel,
      statusTindakLanjut: cfg.statusTindakLanjut,
      kategoriArsip: cfg.kategoriArsip,
      triwulan: cfg.triwulan,
      metodePelatihan: cfg.metodePelatihan,
      sampelTargetKab: cfg.sampelTargetKab,
      sampelTargetProvinsi: cfg.sampelTargetProvinsi,
      tahunOptions,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
