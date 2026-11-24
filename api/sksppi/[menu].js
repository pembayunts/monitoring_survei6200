// ============================================================
// api/sksppi/[menu].js — satu function untuk semua endpoint SKSPPI.
// URL: /api/sksppi/<menu>  (menu: monitoring, sampel, pelatihan, admin,
// anomali, administrasi, referensi)
// Dibuat satu file agar tidak melewati batas 12 function Vercel (Hobby).
// Logika tiap menu ada di lib/sksppi/<menu>.js.
// ============================================================
import { sendError } from '../../lib/shared/http.js';

const MENUS = {
  monitoring: () => import('../../lib/sksppi/monitoring.js'),
  sampel: () => import('../../lib/sksppi/sampel.js'),
  pelatihan: () => import('../../lib/sksppi/pelatihan.js'),
  admin: () => import('../../lib/sksppi/admin.js'),
  anomali: () => import('../../lib/sksppi/anomali.js'),
  administrasi: () => import('../../lib/sksppi/administrasi.js'),
  referensi: () => import('../../lib/sksppi/referensi.js'),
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
