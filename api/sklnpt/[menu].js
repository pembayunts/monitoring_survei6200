// ============================================================
// api/sklnpt/[menu].js — satu function untuk semua endpoint SKLNPT.
// URL: /api/sklnpt/<menu>  (menu: monitoring, sampel, pelatihan, admin,
// anomali, fenomena, administrasi, referensi)
// Dibuat satu file agar tidak melewati batas 12 function Vercel (Hobby).
// Logika tiap menu ada di lib/sklnpt/<menu>.js.
// ============================================================
import { sendError } from '../../lib/shared/http.js';

const MENUS = {
  monitoring: () => import('../../lib/sklnpt/monitoring.js'),
  sampel: () => import('../../lib/sklnpt/sampel.js'),
  pelatihan: () => import('../../lib/sklnpt/pelatihan.js'),
  admin: () => import('../../lib/sklnpt/admin.js'),
  anomali: () => import('../../lib/sklnpt/anomali.js'),
  fenomena: () => import('../../lib/sklnpt/fenomena.js'),
  administrasi: () => import('../../lib/sklnpt/administrasi.js'),
  referensi: () => import('../../lib/sklnpt/referensi.js'),
};

export default async function handler(req, res) {
  try {
    const load = MENUS[req.query.menu];
    if (!load) return res.status(404).json({ success: false, error: 'Endpoint tidak ditemukan.' });
    const mod = await load();
    return mod.default(req, res);
  } catch (err) {
    return sendError(res, err);
  }
}
