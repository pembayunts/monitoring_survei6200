// ============================================================
// api/sksppi/referensi.js — Data referensi SKSPPI untuk semua menu.
// Berasal dari config/sksppi.json. GET /api/sksppi/referensi
// ============================================================
import { allowMethods, sendOk, sendError } from '../shared/http.js';
import { getDashboardConfig } from '../shared/config.js';

export default async function handler(req, res) {
  if (!allowMethods(req, res, ['GET'])) return;
  try {
    const cfg = getDashboardConfig('sksppi');
    const current = new Date().getFullYear();
    // Sama dengan getTahunList() di GAS: tahun berjalan sampai 5 tahun ke belakang
    const tahunOptions = [];
    for (let y = current; y >= current - 5; y--) tahunOptions.push(String(y));
    return sendOk(res, {
      kabupaten: cfg.kabupaten,
      kbli: cfg.kbli,
      kolomKbliLama: cfg.kolomKbliLama,
      kolomKbliBaru: cfg.kolomKbliBaru,
      kbliLabelLama: cfg.kbliLabelLama,
      kbliLabelBaru: cfg.kbliLabelBaru,
      tahunKbliBaruMulai: cfg.tahunKbliBaruMulai,
      statusAnomali: cfg.statusAnomali,
      materiAnomali: cfg.materiAnomali,
      kategoriArsip: cfg.kategoriArsip,
      metodePelatihan: cfg.metodePelatihan,
      tahunOptions,
    });
  } catch (err) {
    return sendError(res, err);
  }
}
